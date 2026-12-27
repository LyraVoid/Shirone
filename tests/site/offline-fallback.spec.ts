import { expect, test } from "@playwright/test";

test.describe("offline fallback", () => {
	test("renders primary pages with external network blocked and no page errors", async ({
		page,
	}) => {
		const errors: string[] = [];
		const blocked: string[] = [];
		page.on("pageerror", (error) => errors.push(error.message));
		await page.route("**/*", (route) => {
			const url = new URL(route.request().url());
			if (url.hostname === "localhost" || url.hostname === "127.0.0.1") {
				return route.continue();
			}
			blocked.push(url.href);
			return route.abort();
		});
		page.on("dialog", (dialog) => dialog.dismiss());

		await page.goto("/about/", { waitUntil: "domcontentloaded" });
		await expect(page.locator("#swup-container")).toBeVisible();
		const card = page.locator("#swup-container .card-github").first();
		await expect(card).toBeVisible();
		await expect(card).toHaveAttribute("data-github-state", "error");
		await expect(card).toHaveAttribute(
			"href",
			"https://github.com/LyraVoid/Shirone",
		);

		await page.goto("/posts/guide/", { waitUntil: "domcontentloaded" });
		await expect(page.locator("#content-wrapper")).toContainText(
			"Shirone Authoring & Usage Guide",
		);

		await page.goto("/", { waitUntil: "domcontentloaded" });
		await expect(page.locator("#navbar")).toBeVisible();
		await expect(page.locator("#search-switch")).toBeAttached();
		expect(blocked.some((url) => url.includes("api.github.com"))).toBe(true);
		expect(errors).toEqual([]);
	});
});
