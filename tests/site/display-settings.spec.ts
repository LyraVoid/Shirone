import { expect, type Locator, type Page, test } from "@playwright/test";

async function openHome(page: Page) {
	await page.goto("/", { waitUntil: "domcontentloaded" });
	await page.locator("#display-setting").waitFor({ state: "attached" });
	await page.waitForFunction(() =>
		getComputedStyle(document.documentElement)
			.getPropertyValue("--mc-primary")
			.trim()
			.startsWith("#"),
	);
}

async function openSettings(page: Page) {
	await page.locator("#display-settings-switch").click();
	const panel = page.locator("#display-setting");
	await expect(panel).not.toHaveClass(/float-panel-closed/);
	await expect(panel).not.toHaveAttribute("inert");
	await expect(page.locator("#display-settings-switch")).toHaveAttribute(
		"aria-expanded",
		"true",
	);
	return panel;
}

async function waitForPanelSettled(panel: Locator) {
	await expect
		.poll(() =>
			panel.evaluate((el) => {
				const value = getComputedStyle(el).transform;
				if (value === "none") return 0;
				const offset = new DOMMatrix(value).m42;
				return Math.abs(offset) < 0.1 ? 0 : offset;
			}),
		)
		.toBe(0);
}

async function focusableCount(page: Page) {
	return page.evaluate(() => {
		const panel = document.getElementById("display-setting");
		if (!panel) return 0;
		return Array.from(
			panel.querySelectorAll<HTMLElement>(
				'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
			),
		).filter(
			(el) =>
				!el.closest("[inert]") &&
				el.tabIndex >= 0 &&
				el.getClientRects().length > 0 &&
				getComputedStyle(el).visibility !== "hidden",
		).length;
	});
}

test.describe("mobile display settings bottom sheet", () => {
	test.use({ viewport: { width: 390, height: 844 } });

	test("opens from the bottom, traps focus, locks scroll, and restores focus on close", async ({
		page,
	}) => {
		await openHome(page);
		const trigger = page.locator("#display-settings-switch");
		const panel = await openSettings(page);
		const scrim = page.locator(".ds-scrim");

		await expect(panel).toBeFocused();
		await waitForPanelSettled(panel);
		await expect(panel).toHaveAttribute("aria-modal", "true");
		await expect(panel).toHaveCSS("position", "fixed");
		await expect(scrim).toHaveClass(/ds-scrim--open/);
		await expect(scrim).toBeVisible();
		await expect
			.poll(() =>
				page.evaluate(
					() => getComputedStyle(document.documentElement).overflow,
				),
			)
			.toBe("hidden");

		const box = await panel.boundingBox();
		if (!box) throw new Error("Expected display settings panel geometry");
		expect(box.x).toBeCloseTo(0, 0);
		expect(box.width).toBeCloseTo(390, 0);
		expect(box.y + box.height).toBeCloseTo(844, 0);
		expect(box.y).toBeGreaterThan(0);
		await expect(panel).toHaveCSS("border-top-left-radius", "28px");
		await expect(panel).toHaveCSS("border-bottom-left-radius", "0px");

		const count = await focusableCount(page);
		expect(count).toBeGreaterThan(1);

		await page.keyboard.press("Tab");
		await expect(panel.getByRole("button", { name: "Close" })).toBeFocused();
		await page.evaluate(() => {
			const panel = document.getElementById("display-setting");
			if (!panel) return;
			const items = Array.from(
				panel.querySelectorAll<HTMLElement>(
					'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
				),
			).filter(
				(el) =>
					!el.closest("[inert]") &&
					el.tabIndex >= 0 &&
					el.getClientRects().length > 0 &&
					getComputedStyle(el).visibility !== "hidden",
			);
			items[items.length - 1]?.focus();
		});
		await page.keyboard.press("Tab");
		await expect(panel.getByRole("button", { name: "Close" })).toBeFocused();
		await page.keyboard.press("Shift+Tab");
		await expect
			.poll(() =>
				page.evaluate(() => {
					const panel = document.getElementById("display-setting");
					const active = document.activeElement;
					return Boolean(
						panel &&
							active instanceof HTMLElement &&
							panel.contains(active) &&
							active !== panel,
					);
				}),
			)
			.toBe(true);

		await page.keyboard.press("Escape");
		await expect(panel).toHaveClass(/float-panel-closed/);
		await expect(panel).toHaveAttribute("inert", "");
		await expect(trigger).toHaveAttribute("aria-expanded", "false");
		await expect(trigger).toBeFocused();
		await expect(scrim).not.toHaveClass(/ds-scrim--open/);
		await expect
			.poll(() =>
				page.evaluate(
					() => getComputedStyle(document.documentElement).overflow,
				),
			)
			.not.toBe("hidden");

		await trigger.click();
		await expect(panel).not.toHaveClass(/float-panel-closed/);
		await scrim.click({ position: { x: 8, y: 8 } });
		await expect(panel).toHaveClass(/float-panel-closed/);
		await expect(trigger).toBeFocused();

		await trigger.click();
		await expect(panel).not.toHaveClass(/float-panel-closed/);
		await panel.getByRole("button", { name: "Close" }).click();
		await expect(panel).toHaveClass(/float-panel-closed/);
		await expect(trigger).toBeFocused();
	});

	test("fits a 320x600 screen with scrollable content", async ({ page }) => {
		await page.setViewportSize({ width: 320, height: 600 });
		await openHome(page);
		const panel = await openSettings(page);
		await waitForPanelSettled(panel);
		const box = await panel.boundingBox();
		if (!box) throw new Error("Expected display settings panel geometry");
		expect(box.width).toBeCloseTo(320, 0);
		expect(box.y + box.height).toBeCloseTo(600, 0);
		expect(box.height).toBeLessThanOrEqual(510.5);
		await expect(panel).toHaveCSS("overflow-y", "hidden");
		const body = panel.locator(".ds-body");
		await expect(body).toHaveCSS("overflow-y", "auto");
		const scrollable = await body.evaluate(
			(el) => el.scrollHeight > el.clientHeight,
		);
		expect(scrollable).toBe(true);
		const tabs = panel.getByRole("tab");
		for (const tab of await tabs.all()) {
			const target = await tab.boundingBox();
			expect(target?.height).toBeGreaterThanOrEqual(48);
			expect(target?.width).toBeGreaterThanOrEqual(48);
		}
	});

	test("keeps the focused tab visible when labels overflow", async ({
		page,
	}) => {
		await openHome(page);
		const panel = await openSettings(page);
		await waitForPanelSettled(panel);
		const tablist = panel.getByRole("tablist", { name: "Display Settings" });
		await tablist.evaluate((el) => el.style.setProperty("width", "144px"));
		const first = tablist.getByRole("tab").first();
		const last = tablist.getByRole("tab").last();
		await first.focus();
		await first.press("End");
		await expect(last).toBeFocused();
		await expect(last).toHaveAttribute("aria-selected", "true");
		await expect(last).toBeInViewport({ ratio: 1 });
		const content = panel.getByRole("tabpanel", { name: "Layout" });
		await expect(content).toBeVisible();
		await expect(content).toHaveAttribute(
			"id",
			"display-settings-panel-layout",
		);
		await expect(last).toHaveAttribute(
			"aria-controls",
			"display-settings-panel-layout",
		);
		await last.press("Home");
		await expect(first).toBeFocused();
		await expect(first).toBeInViewport({ ratio: 1 });
	});

	test("does not request the color engine before first open", async ({
		page,
	}) => {
		const engineRequests: string[] = [];
		page.on("request", (request) => {
			if (/mc-utils/.test(request.url())) engineRequests.push(request.url());
		});
		await openHome(page);
		await page.waitForLoadState("networkidle");
		expect(engineRequests).toEqual([]);
		await openSettings(page);
		await expect.poll(() => engineRequests.length).toBeGreaterThan(0);
	});

	test("respects reduced motion", async ({ page }) => {
		await page.emulateMedia({ reducedMotion: "reduce" });
		await openHome(page);
		const panel = await openSettings(page);
		await expect(panel).toHaveCSS("transition-duration", "1e-05s");
		await expect(page.locator(".ds-scrim")).toHaveCSS(
			"transition-duration",
			"1e-05s",
		);
	});
});

test.describe("desktop display settings popover", () => {
	test.use({ viewport: { width: 1280, height: 900 } });

	test("anchors below the top bar with focus management and outside close", async ({
		page,
	}) => {
		await openHome(page);
		const trigger = page.locator("#display-settings-switch");
		const panel = await openSettings(page);

		await expect(panel).toBeFocused();
		await waitForPanelSettled(panel);
		await expect(panel).toHaveAttribute("aria-modal", "true");
		await expect(panel).toHaveCSS("position", "fixed");
		await expect(page.locator(".ds-scrim")).toBeHidden();

		const panelBox = await panel.boundingBox();
		const navBox = await page.locator("#navbar > div").first().boundingBox();
		if (!panelBox || !navBox)
			throw new Error("Expected display settings popover geometry");
		expect(panelBox.y).toBeGreaterThanOrEqual(navBox.y + navBox.height);
		expect(panelBox.x + panelBox.width).toBeCloseTo(
			navBox.x + navBox.width - 16,
			0,
		);
		expect(panelBox.width).toBeCloseTo(320, 0);
		expect(panelBox.height).toBeLessThan(900);

		const count = await focusableCount(page);
		expect(count).toBeGreaterThan(1);
		await page.keyboard.press("Tab");
		await expect(panel.getByRole("button", { name: "Close" })).toBeFocused();
		await page.keyboard.press("Shift+Tab");
		await expect
			.poll(() =>
				page.evaluate(() => {
					const panel = document.getElementById("display-setting");
					const active = document.activeElement;
					return Boolean(
						panel &&
							active instanceof HTMLElement &&
							panel.contains(active) &&
							active !== panel,
					);
				}),
			)
			.toBe(true);

		await page.keyboard.press("Escape");
		await expect(panel).toHaveClass(/float-panel-closed/);
		await expect(trigger).toBeFocused();

		await trigger.click();
		await expect(panel).not.toHaveClass(/float-panel-closed/);
		await page.evaluate(() => document.body.click());
		await expect(panel).toHaveClass(/float-panel-closed/);
		await expect(trigger).toHaveAttribute("aria-expanded", "false");
	});

	test("applies and persists a setting without reloading the page", async ({
		page,
	}) => {
		await openHome(page);
		const panel = await openSettings(page);
		await expect(panel.locator(".m3-style-cell__dot").first()).toHaveAttribute(
			"style",
			/background:\s*(#|rgb)/,
		);
		const hueSlider = panel.getByRole("slider", { name: "Theme Color" });
		const hueValue = panel.locator(".ds-field-value").first();
		const initialHueText = await hueValue.textContent();
		await hueSlider.focus();
		await page.keyboard.press("ArrowRight");
		await expect(hueValue).not.toHaveText(initialHueText ?? "");
		const hueText = await hueValue.textContent();
		const hue = Number.parseInt(hueText ?? "", 10);
		expect(Number.isNaN(hue)).toBe(false);
		await expect
			.poll(() => page.evaluate(() => localStorage.getItem("hue")))
			.toBe(String(hue));
		await expect
			.poll(() =>
				page.evaluate(() =>
					document.documentElement.style.getPropertyValue("--mc-primary"),
				),
			)
			.toMatch(/^#/);
		const primary = await page.evaluate(() =>
			document.documentElement.style.getPropertyValue("--mc-primary"),
		);

		await page.reload({ waitUntil: "domcontentloaded" });
		await page.locator("#display-setting").waitFor({ state: "attached" });
		await expect
			.poll(() =>
				page.evaluate(() =>
					document.documentElement.style.getPropertyValue("--mc-primary"),
				),
			)
			.toBe(primary);
		await page.locator("#display-settings-switch").click();
		await expect(
			page.locator("#display-setting .ds-field-value").first(),
		).toHaveText(hueText ?? "");
	});

	test("stays single and closed after Swup navigation", async ({ page }) => {
		await openHome(page);
		const trigger = page.locator("#display-settings-switch");
		const panel = await openSettings(page);
		await expect
			.poll(() =>
				page.evaluate(() =>
					Boolean(
						(
							window as unknown as {
								swup?: { navigate?: unknown };
							}
						).swup?.navigate,
					),
				),
			)
			.toBe(true);
		await page.evaluate(
			() =>
				new Promise<void>((resolve) => {
					document.addEventListener("swup:visit:end", () => resolve(), {
						once: true,
					});
					(
						window as unknown as { swup: { navigate: (url: string) => void } }
					).swup.navigate("/archive/");
				}),
		);
		await page.waitForFunction(
			() =>
				document.getElementById("swup-container")?.dataset.currentPage ===
				"archive",
		);
		await expect(page.locator("#display-setting")).toHaveCount(1);
		await expect(panel).toHaveClass(/float-panel-closed/);
		await expect(panel).toHaveAttribute("inert", "");
		await expect(trigger).toHaveAttribute("aria-expanded", "false");
		await trigger.click();
		await expect(panel).not.toHaveClass(/float-panel-closed/);
		await expect(panel).toBeFocused();
		await page.keyboard.press("Escape");
		await expect(panel).toHaveClass(/float-panel-closed/);
		await expect(trigger).toBeFocused();
	});
});
