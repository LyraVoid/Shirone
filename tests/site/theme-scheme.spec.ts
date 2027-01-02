import { expect, test } from "@playwright/test";

test("the checked switch has equal end and vertical insets", async ({
	page,
}) => {
	await page.goto("/");
	await page.locator("#display-settings-switch").click();
	await page.getByRole("tab", { name: "Layout", exact: true }).click();
	const control = page.locator("#display-setting .m3-switch");
	const input = control.getByRole("checkbox");
	if (!(await input.isChecked())) await control.click();
	await expect(input).toBeChecked();
	await expect
		.poll(() =>
			control.evaluate((element) => {
				const track = element
					.querySelector(".m3-switch__track")
					?.getBoundingClientRect();
				const thumb = element
					.querySelector(".m3-switch__thumb")
					?.getBoundingClientRect();
				if (!track || !thumb) return false;
				const inset = track.right - thumb.right;
				return (
					inset > 0 && Math.abs(inset - (track.height - thumb.height) / 2) < 0.1
				);
			}),
		)
		.toBe(true);
});

test("display settings still initialize when browser storage is blocked", async ({
	page,
}) => {
	const errors: string[] = [];
	page.on("pageerror", (error) => errors.push(error.stack ?? error.message));
	await page.addInitScript(() => {
		Object.defineProperty(window, "localStorage", {
			get() {
				throw new Error("storage blocked by test");
			},
		});
	});
	await page.goto("/");
	await page.locator("#display-settings-switch").click();
	await expect(
		page.locator("#display-setting .m3-style-cell__dot").first(),
	).toHaveAttribute("style", /background:\s*(#|rgb)/);
	expect(
		errors.filter(
			(error) =>
				error.includes("storage blocked by test") &&
				!error.includes("astro/runtime/client/dev-toolbar/"),
		),
	).toEqual([]);
});

/**
 * The site-default scheme ships as static CSS (Layout.astro), so a visitor on
 * the default hue/style/spec must never get inline `--mc-*` overrides — not even
 * transiently during init() (e.g. a theme pass that runs before `--hue` is set).
 */
for (const theme of ["light", "dark"]) {
	test(`default ${theme} load writes no inline --mc-* overrides`, async ({
		page,
	}) => {
		await page.addInitScript((theme) => {
			localStorage.setItem("theme", theme);
			const seen: string[] = [];
			(window as unknown as { __rootStyles: string[] }).__rootStyles = seen;
			new MutationObserver((records) => {
				for (const record of records) seen.push(record.oldValue ?? "");
			}).observe(document.documentElement, {
				attributes: true,
				attributeFilter: ["style"],
				attributeOldValue: true,
			});
		}, theme);
		await page.goto("/", { waitUntil: "load" });

		const result = await page.evaluate(() => {
			const root = document.documentElement;
			return {
				dark: root.classList.contains("dark"),
				primary: getComputedStyle(root).getPropertyValue("--mc-primary").trim(),
				styles: [
					...(window as unknown as { __rootStyles: string[] }).__rootStyles,
					root.getAttribute("style") ?? "",
				],
			};
		});
		expect(result.dark).toBe(theme === "dark");
		expect(result.primary).toMatch(/^#/);
		expect(result.styles.filter((s) => s.includes("--mc-"))).toEqual([]);
	});
}

/**
 * The color engine (`mc-utils`, about 80 KB) is not part of the first load:
 * the default scheme is static CSS and a visitor's own scheme is restored from
 * the cache `theme-utils` keeps in localStorage.
 */
test.describe("color engine loading", () => {
	const isEngineRequest = (url: string) => /mc-utils/.test(url);

	test("a default visit does not download the engine until the display settings open", async ({
		page,
	}) => {
		const engineRequests: string[] = [];
		page.on("request", (request) => {
			if (isEngineRequest(request.url())) engineRequests.push(request.url());
		});
		await page.goto("/", { waitUntil: "networkidle" });
		expect(engineRequests).toEqual([]);

		await page.locator("#display-settings-switch").click();
		await expect(page.locator("#display-setting")).not.toHaveClass(
			/float-panel-closed/,
		);
		// The style swatches need the engine; they fill in once it has loaded.
		await expect(
			page.locator("#display-setting .m3-style-cell__dot").first(),
		).toHaveAttribute("style", /background:\s*(#|rgb)/);
		expect(engineRequests.length).toBeGreaterThan(0);
	});

	test("a failed engine download is reported once and retried when the display settings open again", async ({
		page,
	}) => {
		const pageErrors: string[] = [];
		page.on("pageerror", (error) => pageErrors.push(error.message));
		const warnings: string[] = [];
		page.on("console", (message) => {
			if (message.type() === "warning") warnings.push(message.text());
		});
		let blocked = true;
		await page.route(
			(url) => isEngineRequest(url.href),
			(route) => (blocked ? route.abort() : route.continue()),
		);
		await page.goto("/", { waitUntil: "networkidle" });

		const toggle = page.locator("#display-settings-switch");
		const panel = page.locator("#display-setting");
		const swatch = panel.locator(".m3-style-cell__dot").first();
		const engineWarnings = () =>
			warnings.filter((text) => text.includes("color engine")).length;

		await toggle.click();
		await expect(panel).not.toHaveClass(/float-panel-closed/);
		await expect.poll(engineWarnings).toBe(1);
		await expect(swatch).not.toHaveAttribute("style", /background:\s*(#|rgb)/);

		// The engine is reachable again: closing and reopening the panel asks
		// for it a second time.
		blocked = false;
		await toggle.click();
		await expect(panel).toHaveClass(/float-panel-closed/);
		await toggle.click();
		await expect(swatch).toHaveAttribute("style", /background:\s*(#|rgb)/);
		expect(engineWarnings()).toBe(1);
		// An unhandled rejection would arrive here as a page error.
		expect(pageErrors).toEqual([]);
	});

	test("retries applying the same custom scheme after the engine request fails", async ({
		page,
	}) => {
		let blocked = true;
		let requests = 0;
		await page.route(
			(url) => isEngineRequest(url.href),
			(route) => {
				requests++;
				return blocked ? route.abort() : route.continue();
			},
		);
		await page.addInitScript(() => localStorage.setItem("hue", "120"));
		const failure = page.waitForEvent("console", {
			predicate: (message) =>
				message.text().includes("failed to load the color engine"),
		});
		await page.goto("/", { waitUntil: "networkidle" });
		await failure;
		expect(requests).toBe(1);

		blocked = false;
		await page.evaluate(async (moduleUrl) => {
			const { applyCurrentScheme } = await import(moduleUrl);
			applyCurrentScheme();
		}, "/src/utils/theme-utils.ts");
		await expect
			.poll(() =>
				page.evaluate(() =>
					document.documentElement.style.getPropertyValue("--mc-primary"),
				),
			)
			.toMatch(/^#/);
		expect(requests).toBe(2);
	});

	test("a visitor's own scheme is stored, then restored before load without the engine", async ({
		page,
	}) => {
		// First visit: pick a hue that is not the site default.
		await page.goto("/", { waitUntil: "networkidle" });
		const defaultPrimary = await page.evaluate(() =>
			getComputedStyle(document.documentElement)
				.getPropertyValue("--mc-primary")
				.trim(),
		);
		await page.evaluate(() => localStorage.setItem("hue", "120"));
		await page.reload({ waitUntil: "networkidle" });
		await expect
			.poll(() =>
				page.evaluate(() =>
					document.documentElement.style.getPropertyValue("--mc-primary"),
				),
			)
			.toMatch(/^#/);
		const stored = await page.evaluate(() => ({
			primary: document.documentElement.style.getPropertyValue("--mc-primary"),
			cache: JSON.parse(localStorage.getItem("mc-scheme-cache") ?? "null"),
		}));
		expect(stored.primary).not.toBe(defaultPrimary);
		expect(stored.cache.key).toBe("120|tonalSpot|2025");
		const mode = (await page.evaluate(() =>
			document.documentElement.classList.contains("dark"),
		))
			? "dark"
			: "light";
		expect(stored.cache[mode]["--mc-primary"]).toBe(stored.primary);

		// Second visit: the engine is unreachable and every script that could
		// apply the scheme later is held back, so only the inline script in
		// <head> can have set the colors.
		const engineRequests: string[] = [];
		await page.route(
			(url) => isEngineRequest(url.href),
			(route) => {
				engineRequests.push(route.request().url());
				return route.abort();
			},
		);
		await page.addInitScript(() => {
			document.addEventListener("DOMContentLoaded", () => {
				(window as unknown as { __primaryAtParse: string }).__primaryAtParse =
					document.documentElement.style.getPropertyValue("--mc-primary");
			});
		});
		await page.reload({ waitUntil: "networkidle" });
		const restored = await page.evaluate(() => ({
			atParse: (window as unknown as { __primaryAtParse: string })
				.__primaryAtParse,
			now: document.documentElement.style.getPropertyValue("--mc-primary"),
		}));
		expect(restored.atParse).toBe(stored.primary);
		expect(restored.now).toBe(stored.primary);
		expect(engineRequests).toEqual([]);
	});

	test("a stored scheme for other settings is ignored", async ({ page }) => {
		await page.addInitScript(() => {
			localStorage.setItem("hue", "200");
			localStorage.setItem(
				"mc-scheme-cache",
				JSON.stringify({
					v: 1,
					key: "120|tonalSpot|2025",
					light: { "--mc-primary": "#010203" },
					dark: { "--mc-primary": "#010203" },
				}),
			);
		});
		await page.goto("/", { waitUntil: "networkidle" });
		await expect
			.poll(() =>
				page.evaluate(() =>
					document.documentElement.style.getPropertyValue("--mc-primary"),
				),
			)
			.toMatch(/^#(?!010203)/);
		const cache = await page.evaluate(() =>
			JSON.parse(localStorage.getItem("mc-scheme-cache") ?? "null"),
		);
		expect(cache.key).toBe("200|tonalSpot|2025");
	});
});

test("display settings panel inert/aria wiring, Escape close and keyboard radio grid", async ({
	page,
}) => {
	await page.goto("/", { waitUntil: "domcontentloaded" });
	const trigger = page.locator("#display-settings-switch");
	const panel = page.locator("#display-setting");

	await expect(trigger).toHaveAttribute("aria-expanded", "false");
	await expect(trigger).toHaveAttribute("aria-controls", "display-setting");
	await expect(panel).toHaveAttribute("inert", "");

	await trigger.click();
	await expect(panel).not.toHaveAttribute("inert");
	await expect(trigger).toHaveAttribute("aria-expanded", "true");

	const styleGroup = page.getByRole("radiogroup", { name: "Color Style" });
	const checkedStyle = styleGroup.locator('button[aria-checked="true"]');
	const initialLabel = await checkedStyle.getAttribute("aria-label");
	await checkedStyle.focus();
	await page.keyboard.press("ArrowRight");
	await expect(
		styleGroup.locator('button[aria-checked="true"]'),
	).not.toHaveAttribute("aria-label", initialLabel ?? "");
	const focusedLabel = await page.evaluate(() =>
		document.activeElement?.getAttribute("aria-label"),
	);
	expect(focusedLabel).not.toBe(initialLabel);

	await page.keyboard.press("Escape");
	await expect(panel).toHaveClass(/float-panel-closed/);
	await expect(trigger).toHaveAttribute("aria-expanded", "false");
	await expect(trigger).toBeFocused();
	await expect(panel).toHaveAttribute("inert", "");

	// 引擎加载后再次打开：inert 必须解除且控件可点击（观察器不能提前断开）
	await expect(panel.locator(".m3-style-cell__dot").first()).toHaveAttribute(
		"style",
		/background:/,
	);
	await trigger.click();
	await expect(panel).not.toHaveAttribute("inert");
	await expect(trigger).toHaveAttribute("aria-expanded", "true");
	const targetStyle = styleGroup
		.locator('button[role="radio"]:not([aria-checked="true"])')
		.first();
	const targetStyleName = await targetStyle.getAttribute("aria-label");
	await targetStyle.click();
	await expect(
		styleGroup.getByRole("radio", { name: targetStyleName ?? "" }),
	).toHaveAttribute("aria-checked", "true");
	await page.keyboard.press("Escape");
	await expect(panel).toHaveClass(/float-panel-closed/);

	// Swup 软导航后持久外壳面板仍只有一份且状态同步不漂移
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
	await page.evaluate(() => {
		(window as unknown as { __panelProbe?: string }).__panelProbe = "alive";
		(
			window as unknown as { swup: { navigate: (url: string) => void } }
		).swup.navigate("/archive/");
	});
	await page.waitForFunction(
		() =>
			document.getElementById("swup-container")?.dataset.currentPage ===
			"archive",
	);
	expect(
		await page.evaluate(
			() => (window as unknown as { __panelProbe?: string }).__panelProbe,
		),
	).toBe("alive");
	await expect(page.locator("#display-setting")).toHaveCount(1);
	await trigger.click();
	await expect(trigger).toHaveAttribute("aria-expanded", "true");
	await trigger.click();
	await expect(trigger).toHaveAttribute("aria-expanded", "false");
});

test("display settings reset is disabled at defaults and restores every setting", async ({
	page,
}) => {
	await page.goto("/", { waitUntil: "domcontentloaded" });
	await page.locator("#display-settings-switch").click();

	const resetBtn = page
		.locator("#display-setting")
		.getByRole("button", { name: "Reset to Default" });
	await expect(resetBtn).toBeVisible();
	await expect(resetBtn).toBeDisabled();

	const hueSlider = page
		.locator("#display-setting")
		.getByRole("slider", { name: "Theme Color" });
	const initialHueText = await page
		.locator("#display-setting .ds-field-value")
		.first()
		.textContent();
	await hueSlider.focus();
	await page.keyboard.press("ArrowRight");
	await expect(
		page.locator("#display-setting .ds-field-value").first(),
	).not.toHaveText(initialHueText ?? "");

	await page.getByRole("tab", { name: "Layout", exact: true }).click();
	const motionSwitch = page.locator("#display-setting .m3-switch");
	await motionSwitch.click();
	await expect(motionSwitch.getByRole("checkbox")).toBeChecked();
	await expect(resetBtn).toBeEnabled();

	await resetBtn.click();
	const dialog = page.getByRole("alertdialog", {
		name: "Reset theme settings?",
	});
	await expect(dialog).toBeVisible();
	await dialog.getByRole("button", { name: "Reset", exact: true }).click();
	await expect(dialog).toBeHidden();
	await expect(page.locator("#display-setting")).toBeFocused();
	await expect(motionSwitch.getByRole("checkbox")).not.toBeChecked();
	await page.getByRole("tab", { name: "Colors", exact: true }).click();
	await expect(
		page.locator("#display-setting .ds-field-value").first(),
	).toHaveText(initialHueText ?? "");
	await expect(resetBtn).toBeDisabled();
});

test("display settings reset confirmation cancels safely and stays above the panel", async ({
	page,
}) => {
	await page.goto("/", { waitUntil: "domcontentloaded" });
	await page.locator("#display-settings-switch").click();
	const panel = page.locator("#display-setting");
	const resetBtn = panel.getByRole("button", { name: "Reset to Default" });
	const hueSlider = panel.getByRole("slider", { name: "Theme Color" });
	const hueValue = panel.locator(".ds-field-value").first();
	const initialHueText = await hueValue.textContent();
	await hueSlider.focus();
	await page.keyboard.press("ArrowRight");
	await expect(hueValue).not.toHaveText(initialHueText ?? "");

	await resetBtn.click();
	const dialog = page.getByRole("alertdialog", {
		name: "Reset theme settings?",
	});
	await expect(dialog).toBeVisible();
	await expect(dialog).toHaveAccessibleDescription(
		"This will restore all display settings to the site defaults.",
	);
	await expect(dialog).toBeFocused();

	await page.keyboard.press("Tab");
	await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
	await page.keyboard.press("Tab");
	await expect(
		dialog.getByRole("button", { name: "Reset", exact: true }),
	).toBeFocused();
	await page.keyboard.press("Shift+Tab");
	await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();

	await page.keyboard.press("Escape");
	await expect(dialog).toBeHidden();
	await expect(panel).not.toHaveClass(/float-panel-closed/);
	await expect(resetBtn).toBeFocused();
	await expect(hueValue).not.toHaveText(initialHueText ?? "");

	await resetBtn.click();
	await expect(dialog).toBeVisible();
	await dialog.getByRole("button", { name: "Cancel" }).click();
	await expect(dialog).toBeHidden();
	await expect(resetBtn).toBeFocused();
	await expect(hueValue).not.toHaveText(initialHueText ?? "");
});

test("display settings tab labels render and fit in a non-default locale", async ({
	page,
}) => {
	await page.route(
		(url) => url.pathname === "/",
		async (route) => {
			const response = await route.fetch();
			const body = (await response.text()).replace(
				'<html lang="en"',
				'<html lang="id"',
			);
			await route.fulfill({ response, body });
		},
	);
	await page.goto("/", { waitUntil: "domcontentloaded" });
	await page.locator("#display-settings-switch").click();
	await expect(page.getByRole("tab", { name: "Warna" })).toBeVisible();

	for (const name of ["Warna", "Latar", "Tata letak"]) {
		const tab = page.getByRole("tab", { name, exact: true });
		await tab.click();
		const label = tab.locator(".m3-tabs__tab-label");
		await expect(label).toBeVisible();
		const fits = await label.evaluate(
			(el) => el.scrollWidth <= el.clientWidth + 1,
		);
		expect(fits, `tab label "${name}" should not be truncated`).toBe(true);
	}
});
