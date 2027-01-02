import { expect, type Page, test } from "@playwright/test";

type MockState = { mode: "results" | "empty" | "error"; delay: number };

async function openHome(page: Page) {
	await page.goto("/", { waitUntil: "domcontentloaded" });
	await page.waitForFunction(() =>
		getComputedStyle(document.documentElement)
			.getPropertyValue("--mc-primary")
			.trim()
			.startsWith("#"),
	);
	await page.waitForFunction(() => {
		const els = [...document.querySelectorAll(".onload-animation")];
		return els.every((el) => {
			if ((el as HTMLElement).offsetParent === null) return true;
			return getComputedStyle(el).opacity === "1";
		});
	});
	await expect(page.locator(".top-app-bar__search-shell")).toBeVisible();
}

async function openDesktopSearch(page: Page) {
	await page.locator(".top-app-bar__search-shell").click();
	const input = page.locator("#search-input-desktop");
	await expect(input).toBeFocused();
	return input;
}

async function installPagefindMock(
	page: Page,
	initial: Partial<MockState> = {},
) {
	await page.evaluate((options) => {
		const state: MockState = { mode: "results", delay: 0, ...options };
		(window as typeof window & { __searchMock?: MockState }).__searchMock =
			state;
		window.pagefind = {
			search: async (query: string) => {
				const current = (window as typeof window & { __searchMock?: MockState })
					.__searchMock;
				if (current?.delay) {
					await new Promise((resolve) => setTimeout(resolve, current.delay));
				}
				if (current?.mode === "error") {
					throw new Error("mock search failure");
				}
				if (!query.trim() || current?.mode === "empty") {
					return { results: [] };
				}
				const term = query.trim().toLowerCase();
				const items = [
					{
						url: "/posts/guide/",
						meta: { title: "Guide" },
						excerpt: "A <mark>guide</mark> excerpt",
					},
					{
						url: "/archive/",
						meta: { title: "Archive" },
						excerpt: "Browse the <mark>archive</mark>",
					},
				].filter((item) =>
					`${item.meta.title} ${item.excerpt}`.toLowerCase().includes(term),
				);
				return {
					results: items.map((item) => ({ data: async () => item })),
				};
			},
		};
	}, initial);
}

async function setMockState(page: Page, patch: Partial<MockState>) {
	await page.evaluate((next) => {
		const state = (window as typeof window & { __searchMock?: MockState })
			.__searchMock;
		if (state) Object.assign(state, next);
	}, patch);
}

test.describe("desktop search panel", () => {
	test.use({ viewport: { width: 1280, height: 900 } });

	test("shows loading, results below the top bar, empty and retryable error states", async ({
		page,
	}) => {
		await openHome(page);
		await installPagefindMock(page, { delay: 350 });
		const input = await openDesktopSearch(page);
		const panel = page.locator("#search-panel");

		await input.fill("guide");
		await expect(panel).not.toHaveClass(/float-panel-closed/);
		await expect(panel).not.toHaveAttribute("inert");
		await expect(panel.locator(".search-results__loading-label")).toHaveText(
			"Searching…",
		);
		await expect(panel.getByRole("link", { name: /Guide/ })).toBeVisible();
		const mark = panel.getByRole("link", { name: /Guide/ }).locator("mark");
		await expect(mark).toHaveText("guide");
		await expect(mark).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");

		const panelBox = await panel.boundingBox();
		const navBox = await page.locator("#navbar > div").first().boundingBox();
		if (!panelBox || !navBox) throw new Error("Expected search panel geometry");
		expect(panelBox.y).toBeGreaterThanOrEqual(navBox.y + navBox.height);
		expect(panelBox.x).toBeGreaterThanOrEqual(0);
		expect(panelBox.x + panelBox.width).toBeLessThanOrEqual(1280);
		expect(panelBox.width).toBeLessThan(1280);
		expect(panelBox.height).toBeLessThan(900);

		await setMockState(page, { delay: 0 });
		await input.fill("no-such-post");
		await expect(panel.locator(".search-results__state-text")).toHaveText(
			"No results found",
		);
		await expect(panel).not.toHaveClass(/float-panel-closed/);

		await setMockState(page, { mode: "error" });
		await input.fill("guide");
		await expect(panel.locator(".search-results__state-text")).toHaveText(
			"Search is unavailable right now",
		);
		await setMockState(page, { mode: "results" });
		await panel.getByRole("button", { name: "Retry" }).click();
		await expect(panel.getByRole("link", { name: /Guide/ })).toBeVisible();
	});

	test("keeps results reachable by Tab and closes on Escape with focus returned", async ({
		page,
	}) => {
		await openHome(page);
		await installPagefindMock(page);
		const input = await openDesktopSearch(page);
		const panel = page.locator("#search-panel");
		const shell = page.locator(".top-app-bar__search-shell");

		await input.fill("guide");
		const result = panel.getByRole("link", { name: /Guide/ });
		await expect(result).toBeVisible();
		await expect(input).toBeFocused();

		await page.keyboard.press("Tab");
		await expect(result).toBeFocused();
		await page.waitForTimeout(300);
		await expect(panel).not.toHaveClass(/float-panel-closed/);
		await expect(shell).toHaveClass(/top-app-bar__search-shell--expanded/);

		await page.keyboard.press("Escape");
		await expect(panel).toHaveClass(/float-panel-closed/);
		await expect(panel).toHaveAttribute("inert", "");
		await expect(input).toBeFocused();
		await expect(input).toHaveValue("");
	});

	test("closes and clears state after result navigation and Swup navigation", async ({
		page,
	}) => {
		await openHome(page);
		await installPagefindMock(page);
		await page.waitForFunction(() => Boolean(window.swup?.hooks));
		await page.evaluate(() => {
			(
				window as typeof window & { __desktopSearchProbe?: string }
			).__desktopSearchProbe = "alive";
		});
		const input = await openDesktopSearch(page);
		const panel = page.locator("#search-panel");

		await input.fill("archive");
		const result = panel.getByRole("link", { name: /Archive/ });
		await expect(result).toBeVisible();
		await result.click();
		await page.waitForURL("**/archive/");
		await page.waitForFunction(
			() => !document.documentElement.hasAttribute("aria-busy"),
		);
		await expect(panel).toHaveClass(/float-panel-closed/);
		await expect(panel).toHaveAttribute("inert", "");
		await expect(input).toHaveValue("");
		await expect(page.locator(".top-app-bar__search-shell")).not.toHaveClass(
			/top-app-bar__search-shell--expanded/,
		);
		expect(
			await page.evaluate(
				() =>
					(window as typeof window & { __desktopSearchProbe?: string })
						.__desktopSearchProbe,
			),
		).toBe("alive");

		const inputAgain = await openDesktopSearch(page);
		await inputAgain.fill("guide");
		await expect(panel.getByRole("link", { name: /Guide/ })).toBeVisible();
		await page.evaluate(() => window.swup?.navigate("/"));
		await page.waitForFunction(
			() =>
				document.getElementById("swup-container")?.dataset.currentPage ===
				"home",
		);
		await expect(panel).toHaveClass(/float-panel-closed/);
		await expect(panel).toHaveAttribute("inert", "");
		await expect(inputAgain).toHaveValue("");
		await expect(page.locator(".top-app-bar__search-shell")).not.toHaveClass(
			/top-app-bar__search-shell--expanded/,
		);
	});

	test("closes on outside click and keeps the top-bar search interaction", async ({
		page,
	}) => {
		await openHome(page);
		await installPagefindMock(page);
		const input = await openDesktopSearch(page);
		const panel = page.locator("#search-panel");
		const shell = page.locator(".top-app-bar__search-shell");

		await input.fill("guide");
		await expect(panel.getByRole("link", { name: /Guide/ })).toBeVisible();
		await page.mouse.click(20, 700);
		await expect(panel).toHaveClass(/float-panel-closed/);
		await expect(panel).toHaveAttribute("inert", "");
		await expect(input).not.toBeFocused();
		await expect(shell).not.toHaveClass(/top-app-bar__search-shell--expanded/);

		await shell.hover();
		await expect(shell).toHaveClass(/top-app-bar__search-shell--expanded/);
		await expect(input).toBeFocused();
		await input.fill("guide");
		await expect(panel.getByRole("link", { name: /Guide/ })).toBeVisible();
		await page.mouse.move(640, 600);
		await expect(shell).not.toHaveClass(/top-app-bar__search-shell--expanded/);
		await expect(input).not.toBeFocused();
		await expect(panel).toHaveClass(/float-panel-closed/);
	});

	test("keeps the panel open while hovering results and clears collapsed search", async ({
		page,
	}) => {
		await openHome(page);
		await installPagefindMock(page);
		const input = await openDesktopSearch(page);
		const panel = page.locator("#search-panel");
		const shell = page.locator(".top-app-bar__search-shell");

		await input.fill("guide");
		await expect(panel.getByRole("link", { name: /Guide/ })).toBeVisible();
		const shellBox = await shell.boundingBox();
		const panelBox = await panel.boundingBox();
		if (!shellBox || !panelBox) {
			throw new Error("Expected search shell and panel geometry");
		}

		await page.mouse.move(
			shellBox.x + shellBox.width / 2,
			shellBox.y + shellBox.height / 2,
		);
		await page.mouse.move(
			panelBox.x + panelBox.width / 2,
			panelBox.y + panelBox.height / 2,
			{ steps: 8 },
		);
		await page.waitForTimeout(450);
		await expect(panel).not.toHaveClass(/float-panel-closed/);
		await expect(shell).toHaveClass(/top-app-bar__search-shell--expanded/);
		await expect(input).toHaveValue("guide");

		await page.mouse.move(20, 700, { steps: 8 });
		await expect(panel).toHaveClass(/float-panel-closed/);
		await expect(shell).not.toHaveClass(/top-app-bar__search-shell--expanded/);
		await expect(input).toHaveValue("");

		await shell.hover();
		await expect(shell).toHaveClass(/top-app-bar__search-shell--expanded/);
		await expect(input).toBeFocused();
		await expect(input).toHaveValue("");
		await page.waitForTimeout(350);
		await expect(panel).toHaveClass(/float-panel-closed/);
	});
});
