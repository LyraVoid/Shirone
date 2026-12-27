import { expect, type Page, test } from "@playwright/test";
import {
	momentsConfig,
	resolveMomentsMemosOptions,
} from "../../src/config/momentsConfig";

const MEMOS_ORIGIN = "https://memos.example.com";
const MEMOS_ROUTE = /^https:\/\/memos\.example\.com\//;
const enabled = resolveMomentsMemosOptions(momentsConfig) !== null;

const PNG_1X1 = Buffer.from(
	"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
	"base64",
);

async function revealMomentsIsland(page: Page) {
	await page.locator(".moment-section").scrollIntoViewIfNeeded();
}

test.describe("Moments local default", () => {
	test.skip(enabled, "Requires the default local moments provider");

	test("loads local moments without requesting Memos or its adapter chunk", async ({
		page,
	}) => {
		const remoteRequests: string[] = [];
		page.on("request", (request) => {
			const url = request.url();
			if (/memos\.example\.com|memos-utils/i.test(url)) {
				remoteRequests.push(url);
			}
		});

		await page.goto("/moments/");
		await expect(page.locator(".moment-card")).toHaveCount(6);
		await revealMomentsIsland(page);
		await expect(page.locator(".moment-section")).toBeVisible();
		await page.waitForTimeout(300);
		expect(remoteRequests).toEqual([]);
	});
});

test.describe("Moments with Memos provider", () => {
	test.skip(!enabled, "Requires the moments-memos content fixture");

	test("renders only public top-level memos with safe HTML and calendar attachment URLs", async ({
		page,
	}) => {
		const pageErrors: Error[] = [];
		page.on("pageerror", (error) => pageErrors.push(error));

		await page.route(MEMOS_ROUTE, async (route) => {
			const url = route.request().url();
			if (url.startsWith(`${MEMOS_ORIGIN}/file/attachments/`)) {
				await route.fulfill({
					status: 200,
					contentType: "image/png",
					body: PNG_1X1,
				});
				return;
			}
			expect(url).toContain("pageSize=50");
			await route.fulfill({
				status: 200,
				contentType: "application/json",
				body: JSON.stringify({
					memos: [
						{
							name: "memos/older",
							state: "NORMAL",
							visibility: "PUBLIC",
							createTime: "2026-10-01T08:00:00Z",
							content: "Older public note",
							tags: ["life"],
						},
						{
							name: "memos/pinned",
							state: "NORMAL",
							visibility: "PUBLIC",
							createTime: "2026-09-01T08:00:00Z",
							pinned: true,
							content: "Pinned <b>safe</b> and [bad](javascript:alert(1))",
							tags: ["life", "dev"],
							attachments: [
								{
									name: "attachments/att-1",
									filename: "pic 1.png",
									type: "image/png",
								},
							],
						},
						{
							name: "memos/secret",
							state: "NORMAL",
							visibility: "PRIVATE",
							createTime: "2026-10-03T08:00:00Z",
							content: "PRIVATE_SENTINEL",
						},
						{
							name: "memos/archived",
							state: "ARCHIVED",
							visibility: "PUBLIC",
							createTime: "2026-10-04T08:00:00Z",
							content: "ARCHIVED_SENTINEL",
						},
						{
							name: "memos/reply",
							parent: "memos/pinned",
							state: "NORMAL",
							visibility: "PUBLIC",
							createTime: "2026-10-05T08:00:00Z",
							content: "REPLY_SENTINEL",
						},
					],
				}),
			});
		});

		await page.goto("/moments/");
		await revealMomentsIsland(page);

		const cards = page.locator(".moment-card");
		await expect(cards).toHaveCount(2);
		await expect(cards.first()).toHaveAttribute("id", "moment-memos-pinned");

		const pinnedContent = page.locator(
			"#moment-memos-pinned .moment-card__content",
		);
		await expect(pinnedContent).toContainText("<b>safe</b>");
		await expect(pinnedContent.locator("b")).toHaveCount(0);
		await expect(page.locator('a[href^="javascript:"]')).toHaveCount(0);
		await expect(page.locator(".moment-section")).not.toContainText(
			/PRIVATE_SENTINEL|ARCHIVED_SENTINEL|REPLY_SENTINEL/,
		);

		const image = page
			.locator('#moment-memos-pinned img[src*="file/attachments/"]')
			.first();
		await expect(image).toBeVisible();
		await expect
			.poll(() => image.evaluate((el) => (el as HTMLImageElement).naturalWidth))
			.toBeGreaterThan(0);

		const search = page.locator('.moment-section input[type="search"]');
		await search.fill("Older");
		await expect(cards).toHaveCount(1);
		await expect(cards.first()).toHaveAttribute("id", "moment-memos-older");
		await search.fill("");
		await expect(cards).toHaveCount(2);
		expect(pageErrors).toEqual([]);
	});

	test("shows an error with retry on failure and recovers on retry", async ({
		page,
	}) => {
		const pageErrors: Error[] = [];
		page.on("pageerror", (error) => pageErrors.push(error));

		let fail = true;
		let requests = 0;
		await page.route(MEMOS_ROUTE, async (route) => {
			requests += 1;
			if (fail) {
				await route.fulfill({ status: 503, body: "Service unavailable" });
				return;
			}
			await route.fulfill({
				status: 200,
				contentType: "application/json",
				body: JSON.stringify({
					memos: [
						{
							name: "memos/recovered",
							state: "NORMAL",
							visibility: "PUBLIC",
							createTime: "2026-10-02T08:00:00Z",
							content: "Recovered memo",
						},
					],
				}),
			});
		});

		await page.goto("/moments/");
		await revealMomentsIsland(page);

		await expect(page.getByText("Failed to load moments")).toBeVisible();
		expect(requests).toBe(2);
		const retry = page.getByRole("button", { name: "Retry", exact: true });
		await expect(retry).toBeVisible();
		await expect(
			page.locator(".empty-state svg path").first(),
		).toBeAttached();

		fail = false;
		await retry.click();
		await expect(page.getByText("Failed to load moments")).toHaveCount(0);
		await expect(page.locator(".moment-card")).toHaveCount(1);
		await expect(page.locator("#moment-memos-recovered")).toContainText(
			"Recovered memo",
		);
		expect(requests).toBe(3);
		expect(pageErrors).toEqual([]);
	});

	test("aborts in-flight Memos requests when Swup navigates away", async ({
		page,
	}) => {
		const pageErrors: Error[] = [];
		page.on("pageerror", (error) => pageErrors.push(error));

		await page.addInitScript(() => {
			const state = window as unknown as { __memosSignals: AbortSignal[] };
			state.__memosSignals = [];
			const originalFetch = window.fetch.bind(window);
			window.fetch = (input, init) => {
				if (String(input).includes("memos.example.com") && init?.signal) {
					state.__memosSignals.push(init.signal);
				}
				return originalFetch(input, init);
			};
		});

		let resolveGate = () => {};
		const gate = new Promise<void>((resolve) => {
			resolveGate = resolve;
		});
		await page.route(MEMOS_ROUTE, async (route) => {
			await gate;
			await route
				.fulfill({
					status: 200,
					contentType: "application/json",
					body: JSON.stringify({
						memos: [
							{
								name: "memos/late",
								state: "NORMAL",
								visibility: "PUBLIC",
								createTime: "2026-10-02T08:00:00Z",
								content: "Late response",
							},
						],
					}),
				})
				.catch(() => {});
		});

		await page.goto("/");
		await expect
			.poll(() => page.evaluate(() => Boolean(window.swup)))
			.toBe(true);
		await page.evaluate(() => window.swup?.navigate("/moments/"));
		await expect(page).toHaveURL(/\/moments\/$/);
		await page.locator(".moment-section").scrollIntoViewIfNeeded();

		await expect
			.poll(() =>
				page.evaluate(
					() =>
						(window as unknown as { __memosSignals: AbortSignal[] })
							.__memosSignals.length,
				),
			)
			.toBeGreaterThan(0);

		await page.evaluate(() => window.swup?.navigate("/about/"));
		await expect(page).toHaveURL(/\/about\/$/);

		await expect
			.poll(() =>
				page.evaluate(() =>
					(
						window as unknown as { __memosSignals: AbortSignal[] }
					).__memosSignals.every((signal) => signal.aborted),
				),
			)
			.toBe(true);

		resolveGate();
		await page.waitForTimeout(300);
		expect(pageErrors).toEqual([]);
		await expect(page).toHaveURL(/\/about\/$/);
	});
});
