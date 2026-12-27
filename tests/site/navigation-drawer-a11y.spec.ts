import { expect, test } from "@playwright/test";

test.describe("navigation drawer dialog semantics", () => {
	test.beforeEach(async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto("/", { waitUntil: "domcontentloaded" });
	});

	test("opens as a modal dialog with focus moved inside", async ({ page }) => {
		const trigger = page.locator("#nav-drawer-switch");
		await trigger.click();

		const wrapper = page.locator(".site-drawer");
		const dialog = page.locator(".site-drawer__panel");
		await expect(wrapper).toHaveClass(/site-drawer--open/);
		await expect(dialog).toHaveAttribute("aria-modal", "true");
		await expect(dialog.locator("a[href], button").first()).toBeFocused();
		expect(
			await page.evaluate(() => getComputedStyle(document.body).overflow),
		).toBe("hidden");
	});

	test("reveals grouped links on short screens and closes from the header", async ({
		page,
	}) => {
		await page.setViewportSize({ width: 320, height: 600 });
		const trigger = page.locator("#nav-drawer-switch");
		await trigger.click();
		const group = page.locator(".site-drawer__group-head").first();
		await group.click({ position: { x: 16, y: 24 } });
		await expect(group).toHaveAttribute("aria-expanded", "true");
		await expect(
			page.locator(".site-drawer__item--child").first(),
		).toBeInViewport({ ratio: 1 });
		await group.click({ position: { x: 16, y: 24 } });
		await expect(group).toHaveAttribute("aria-expanded", "false");
		await expect(
			page.locator(".site-drawer__group-head + div").first(),
		).toHaveCSS("height", "0px");
		await page.locator(".site-drawer__brand button").click();
		await expect(page.locator(".site-drawer__panel")).toBeHidden();
		await expect(trigger).toBeFocused();
	});

	test("returns focus to the trigger on Escape and scrim close", async ({
		page,
	}) => {
		const trigger = page.locator("#nav-drawer-switch");
		const wrapper = page.locator(".site-drawer");

		await trigger.click();
		await expect(wrapper).toHaveClass(/site-drawer--open/);

		await page.keyboard.press("Escape");
		await expect(wrapper).not.toHaveClass(/site-drawer--open/);
		await expect(trigger).toBeFocused();
		expect(
			await page.evaluate(() => getComputedStyle(document.body).overflow),
		).not.toBe("hidden");

		await trigger.click();
		await expect(wrapper).toHaveClass(/site-drawer--open/);
		await page
			.locator(".site-drawer__scrim")
			.click({ position: { x: 372, y: 400 } });
		await expect(wrapper).not.toHaveClass(/site-drawer--open/);
		await expect(trigger).toBeFocused();
	});

	test("traps Tab focus inside the open drawer", async ({ page }) => {
		await page.locator("#nav-drawer-switch").click();
		const dialog = page.locator(".site-drawer__panel");
		await expect(dialog).toHaveAttribute("aria-modal", "true");

		const focusables = dialog.locator(
			"a[href]:not([inert] *), button:not([disabled])",
		);
		const count = await focusables.count();
		expect(count).toBeGreaterThan(1);

		await focusables.nth(count - 1).focus();
		await page.keyboard.press("Tab");
		await expect(focusables.first()).toBeFocused();

		await page.keyboard.press("Shift+Tab");
		await expect(focusables.nth(count - 1)).toBeFocused();
	});
	test("syncs active item and focus contract after Swup navigation", async ({
		page,
	}) => {
		const trigger = page.locator("#nav-drawer-switch");
		const wrapper = page.locator(".site-drawer");

		await trigger.click();
		await expect(wrapper).toHaveClass(/site-drawer--open/);
		await page.locator('.site-drawer__item[href="/archive/"]').click();
		await page.waitForURL("**/archive/");
		await expect(
			page.locator('.site-drawer__item[aria-current="page"]'),
		).toHaveAttribute("href", "/archive/");

		await trigger.click();
		await expect(wrapper).toHaveClass(/site-drawer--open/);
		await expect(
			page.locator(".site-drawer__panel").locator("a[href], button").first(),
		).toBeFocused();
		await page.keyboard.press("Escape");
		await expect(wrapper).not.toHaveClass(/site-drawer--open/);
		await expect(trigger).toBeFocused();
	});
});
