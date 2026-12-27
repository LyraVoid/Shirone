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
	await expect(page.locator("#search-switch")).toBeVisible();
}

async function openMobileSearch(page: Page) {
	await page.locator("#search-switch").click();
	const dialog = page.locator("#mobile-search");
	await expect(dialog).toHaveClass(/mobile-search--open/);
	await expect(dialog.locator(".mobile-search__input")).toBeFocused();
	return dialog;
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

test.describe("mobile search experience", () => {
	test.use({ viewport: { width: 390, height: 844 } });

	test("opens a fullscreen dialog focused on the input and returns focus on close", async ({
		page,
	}) => {
		await openHome(page);
		const trigger = page.locator("#search-switch");
		await expect(trigger).toHaveAttribute("aria-expanded", "false");
		await expect(trigger).toHaveAttribute("aria-controls", "mobile-search");

		const dialog = await openMobileSearch(page);
		await expect(trigger).toHaveAttribute("aria-expanded", "true");
		await expect(dialog).toHaveAttribute("role", "dialog");
		await expect(dialog).toHaveAttribute("aria-modal", "true");
		await expect(dialog).toHaveAccessibleName("Search");
		await expect(
			dialog.getByText("Type to search posts", { exact: true }),
		).toBeVisible();
		expect(
			await page.evaluate(
				() => getComputedStyle(document.documentElement).overflow,
			),
		).toBe("hidden");

		const box = await dialog.boundingBox();
		if (!box) throw new Error("Expected mobile search dialog box");
		expect(box.x).toBe(0);
		expect(box.y).toBe(0);
		expect(box.width).toBe(390);
		expect(box.height).toBe(844);

		const back = dialog.getByRole("button", { name: "Back" });
		const backBox = await back.boundingBox();
		if (!backBox) throw new Error("Expected back button box");
		expect(backBox.width).toBeGreaterThanOrEqual(48);
		expect(backBox.height).toBeGreaterThanOrEqual(48);

		await back.click();
		await expect(dialog).not.toHaveClass(/mobile-search--open/);
		await expect(trigger).toBeFocused();
		await expect(trigger).toHaveAttribute("aria-expanded", "false");
		expect(
			await page.evaluate(
				() => getComputedStyle(document.documentElement).overflow,
			),
		).not.toBe("hidden");
	});

	test("traps Tab focus inside the dialog and closes on Escape", async ({
		page,
	}) => {
		await openHome(page);
		const dialog = await openMobileSearch(page);
		const input = dialog.locator(".mobile-search__input");
		const back = dialog.getByRole("button", { name: "Back" });

		await page.keyboard.press("Shift+Tab");
		await expect(back).toBeFocused();
		await page.keyboard.press("Shift+Tab");
		await expect(input).toBeFocused();
		await page.keyboard.press("Tab");
		await expect(back).toBeFocused();
		await page.keyboard.press("Tab");
		await expect(input).toBeFocused();

		await page.keyboard.press("Escape");
		await expect(dialog).not.toHaveClass(/mobile-search--open/);
		await expect(page.locator("#search-switch")).toBeFocused();
	});

	test("shows loading, results with highlights, empty and retryable error states", async ({
		page,
	}) => {
		await openHome(page);
		await installPagefindMock(page, { delay: 350 });
		const dialog = await openMobileSearch(page);
		const input = dialog.locator(".mobile-search__input");

		await input.fill("guide");
		await expect(dialog.locator(".search-results__loading-label")).toHaveText(
			"Searching…",
		);
		await expect(dialog.getByRole("link", { name: /Guide/ })).toBeVisible();
		const excerptMark = dialog
			.getByRole("link", { name: /Guide/ })
			.locator("mark");
		await expect(excerptMark).toHaveText("guide");
		await expect(excerptMark).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");

		await setMockState(page, { delay: 0 });
		await input.fill("no-such-post");
		await expect(dialog.locator(".search-results__state-text")).toHaveText(
			"No results found",
		);

		await setMockState(page, { mode: "error" });
		await input.fill("guide");
		await expect(dialog.locator(".search-results__state-text")).toHaveText(
			"Search is unavailable right now",
		);
		await setMockState(page, { mode: "results" });
		await dialog.getByRole("button", { name: "Retry" }).click();
		await expect(dialog.getByRole("link", { name: /Guide/ })).toBeVisible();
	});

	test("closes and returns focus after navigating from a result", async ({
		page,
	}) => {
		await openHome(page);
		await installPagefindMock(page);
		await page.waitForFunction(() => Boolean(window.swup?.hooks));
		await page.evaluate(() => {
			(
				window as typeof window & { __searchSoftNavProbe?: string }
			).__searchSoftNavProbe = "alive";
		});

		const dialog = await openMobileSearch(page);
		await dialog.locator(".mobile-search__input").fill("archive");
		const result = dialog.getByRole("link", { name: /Archive/ });
		await expect(result).toBeVisible();
		await result.click();
		await page.waitForURL("**/archive/");
		await expect(dialog).not.toHaveClass(/mobile-search--open/);
		await expect(page.locator("#search-switch")).toBeFocused();
		expect(
			await page.evaluate(
				() =>
					(window as typeof window & { __searchSoftNavProbe?: string })
						.__searchSoftNavProbe,
			),
		).toBe("alive");
	});

	test("closes and returns focus on Swup route change", async ({ page }) => {
		await openHome(page);
		await installPagefindMock(page);
		await page.waitForFunction(() => Boolean(window.swup?.hooks));

		const dialog = await openMobileSearch(page);
		await dialog.locator(".mobile-search__input").fill("guide");
		await expect(dialog.getByRole("link", { name: /Guide/ })).toBeVisible();

		await page.evaluate(() => window.swup?.navigate("/archive/"));
		await page.waitForFunction(
			() =>
				document.getElementById("swup-container")?.dataset.currentPage ===
				"archive",
		);
		await expect(dialog).not.toHaveClass(/mobile-search--open/);
		await expect(page.locator("#search-switch")).toBeFocused();
		await expect(dialog.locator(".mobile-search__input")).toHaveValue("");
	});
});

test.describe("mobile search small viewport and themes", () => {
	test.use({ viewport: { width: 320, height: 600 } });

	test("fits 320x600 with touch targets and no horizontal overflow", async ({
		page,
	}) => {
		await openHome(page);
		await installPagefindMock(page);
		const trigger = page.locator("#search-switch");
		const triggerBox = await trigger.boundingBox();
		if (!triggerBox) throw new Error("Expected search trigger box");
		expect(triggerBox.width).toBeGreaterThanOrEqual(48);
		expect(triggerBox.height).toBeGreaterThanOrEqual(48);

		const dialog = await openMobileSearch(page);
		const input = dialog.locator(".mobile-search__input");
		await input.fill("guide");
		const result = dialog.getByRole("link", { name: /Guide/ });
		await expect(result).toBeVisible();
		const resultBox = await result.boundingBox();
		if (!resultBox) throw new Error("Expected result box");
		expect(resultBox.height).toBeGreaterThanOrEqual(48);
		expect(resultBox.width).toBeLessThanOrEqual(320);
		expect(
			await page.evaluate(
				() => document.documentElement.scrollWidth <= window.innerWidth,
			),
		).toBe(true);

		const clear = dialog.getByRole("button", { name: "Clear" });
		const clearBox = await clear.boundingBox();
		if (!clearBox) throw new Error("Expected clear button box");
		expect(clearBox.width).toBeGreaterThanOrEqual(48);
		expect(clearBox.height).toBeGreaterThanOrEqual(48);
		await clear.click();
		await expect(input).toHaveValue("");
		await expect(input).toBeFocused();
	});

	test("uses theme tokens in dark mode and over the banner top bar", async ({
		page,
	}) => {
		await page.addInitScript(() => {
			localStorage.setItem("theme", "dark");
		});
		await openHome(page);
		await openMobileSearch(page);
		const colors = await page.evaluate(() => {
			const dialog = document.getElementById("mobile-search");
			const probe = document.createElement("div");
			probe.style.background = "var(--surface)";
			probe.style.color = "var(--on-surface)";
			document.body.appendChild(probe);
			const result = {
				dialogBg: getComputedStyle(dialog as HTMLElement).backgroundColor,
				probeBg: getComputedStyle(probe).backgroundColor,
				dialogColor: getComputedStyle(dialog as HTMLElement).color,
				probeColor: getComputedStyle(probe).color,
			};
			probe.remove();
			return result;
		});
		expect(colors.dialogBg).toBe(colors.probeBg);
		expect(colors.dialogColor).toBe(colors.probeColor);
	});

	test("keeps theme foreground over the transparent banner top bar", async ({
		page,
	}) => {
		await page.addInitScript(() => {
			localStorage.setItem("wallpaper-mode", "banner");
		});
		await openHome(page);
		await page.waitForFunction(
			() => document.body.dataset.bannerVisible === "true",
		);
		await page.waitForFunction(() =>
			document
				.getElementById("navbar")
				?.classList.contains("top-app-bar--transparent"),
		);
		await openMobileSearch(page);
		const matches = await page.evaluate(() => {
			const dialog = document.getElementById("mobile-search") as HTMLElement;
			const input = dialog.querySelector<HTMLInputElement>(
				".mobile-search__input",
			);
			const probe = document.createElement("div");
			probe.style.color = "var(--on-surface)";
			document.body.appendChild(probe);
			const expectedColor = getComputedStyle(probe).color;
			probe.remove();
			return {
				dialogColor: getComputedStyle(dialog).color,
				inputColor: input ? getComputedStyle(input).color : "",
				expectedColor,
			};
		});
		expect(matches.dialogColor).toBe(matches.expectedColor);
		expect(matches.inputColor).toBe(matches.expectedColor);
		expect(matches.expectedColor).not.toBe("rgb(255, 255, 255)");
	});

	test("settles immediately with reduced motion", async ({ page }) => {
		await page.emulateMedia({ reducedMotion: "reduce" });
		await openHome(page);
		const dialog = await openMobileSearch(page);
		await page.keyboard.press("Escape");
		await page.waitForTimeout(30);
		await expect(dialog).toBeHidden();
	});
});

test.describe("desktop search stays unchanged", () => {
	test("does not expose the mobile dialog on desktop", async ({ page }) => {
		await page.goto("/", { waitUntil: "domcontentloaded" });
		await expect(page.locator("#search-switch")).toBeHidden();
		await expect(page.locator("#mobile-search")).toBeHidden();
		await expect(page.locator("#mobile-search")).toHaveAttribute("inert", "");
		const input = page.locator("#search-input-desktop");
		await page.locator(".top-app-bar__search-shell").click();
		await input.fill("guide");
		await expect(page.locator("#search-panel")).not.toHaveClass(
			/float-panel-closed/,
		);
		await expect(
			page.locator("#search-panel").getByText("This Is a Fake Search Result"),
		).toBeVisible();
	});
});
