import { expect, test } from "@playwright/test";
import { aboutConfig } from "../../src/config/aboutConfig";
import { albumsConfig } from "../../src/config/albumsConfig";
import { animeConfig } from "../../src/config/animeConfig";
import { compassConfig } from "../../src/config/compassConfig";
import { devicesConfig } from "../../src/config/devicesConfig";
import { friendsConfig } from "../../src/config/friendsConfig";
import { momentsConfig } from "../../src/config/momentsConfig";
import { projectsConfig } from "../../src/config/projectsConfig";
import { skillsConfig } from "../../src/config/skillsConfig";
import { timelineConfig } from "../../src/config/timelineConfig";

/**
 * 功能开关 → 对应导航路由（与 `src/config/navBarConfig.ts` 的裁剪表同源）。
 * 关闭的功能页面会重定向 `/404/`，导航入口必须一并消失，因此这里按开关断言。
 */
const featureRoutes: Array<[string, boolean, string]> = [
	["friends", friendsConfig.enable, "/friends/"],
	["moments", momentsConfig.enable, "/moments/"],
	["anime", animeConfig.enable, "/anime/"],
	["compass", compassConfig.enable, "/compass/"],
	["albums", albumsConfig.enable, "/albums/"],
	["timeline", timelineConfig.enable, "/timeline/"],
	["projects", projectsConfig.enable, "/projects/"],
	["devices", devicesConfig.enable, "/devices/"],
	["skills", skillsConfig.enable, "/skills/"],
	["about", aboutConfig.enable, "/about/"],
];

test.describe("top app bar content alignment", () => {
	test("centers navigation within the available space without overlap", async ({
		page,
	}) => {
		await page.goto("/", { waitUntil: "domcontentloaded" });

		const content = page.locator("#navbar > div").first();
		const title = content.locator(":scope > a");
		const nav = content.locator(":scope > nav");
		const actions = content.locator(":scope > .top-app-bar__actions");

		await expect(title).toHaveText("Shirone");
		await expect(nav).toBeVisible();
		await expect(nav).not.toHaveClass(/lg:absolute/);

		const geometry = await Promise.all([
			title.boundingBox(),
			nav.boundingBox(),
			actions.boundingBox(),
		]);
		const [brandBox, navBox, actionsBox] = geometry;
		if (!brandBox || !navBox || !actionsBox) {
			throw new Error("Expected visible top bar geometry boxes");
		}
		expect(navBox.x).toBeGreaterThanOrEqual(brandBox.x + brandBox.width - 1);
		expect(navBox.x + navBox.width).toBeLessThanOrEqual(actionsBox.x + 1);
		const availableCenter = (brandBox.x + brandBox.width + actionsBox.x) / 2;
		expect(navBox.x + navBox.width / 2).toBeCloseTo(availableCenter, 0);
	});

	test("styles active links as tonal pills, collapsible search and menus with 24px corners", async ({
		page,
	}) => {
		await page.goto("/", { waitUntil: "domcontentloaded" });
		const activeLink = page
			.locator('#navbar nav a[aria-current="page"]')
			.first();
		const style = await activeLink.evaluate((el) => {
			const cs = getComputedStyle(el);
			return {
				radius: cs.borderTopLeftRadius,
				bg: cs.backgroundColor,
				after: getComputedStyle(el, "::after").content,
			};
		});
		expect(style.radius).toBe("999px");
		expect(style.bg).not.toBe("rgba(0, 0, 0, 0)");
		expect(style.after).toBe("none");

		const searchShell = page.locator(".top-app-bar__search-shell");
		const input = page.locator("#search-input-desktop");
		await expect(searchShell).not.toHaveClass(
			/top-app-bar__search-shell--expanded/,
		);
		await searchShell.click();
		await expect(searchShell).toHaveClass(
			/top-app-bar__search-shell--expanded/,
		);
		await input.fill("guide");
		await input.blur();
		await page.waitForTimeout(400);
		await expect(searchShell).not.toHaveClass(
			/top-app-bar__search-shell--expanded/,
		);

		await page.setViewportSize({ width: 1024, height: 800 });
		await expect(searchShell).toBeVisible();
		const compactActions = page.locator(".top-app-bar__actions");
		const compactGeometry = await Promise.all([
			page.locator("#navbar > div > a").first().boundingBox(),
			compactActions.boundingBox(),
			page.locator("#navbar > div").first().boundingBox(),
		]);
		const [compactBrand, compactActionsBox, compactInner] = compactGeometry;
		if (!compactBrand || !compactActionsBox || !compactInner) {
			throw new Error("Expected compact top bar geometry");
		}
		expect(compactActionsBox.x + compactActionsBox.width).toBeCloseTo(
			compactInner.x + compactInner.width - 16,
			0,
		);
		expect(compactActionsBox.x).toBeGreaterThan(
			compactBrand.x + compactBrand.width + 60,
		);
		await page.setViewportSize({ width: 1280, height: 900 });
		await page.mouse.move(640, 600);
		await expect(searchShell).not.toHaveClass(
			/top-app-bar__search-shell--expanded/,
		);

		const categoryBar = page.locator("#category-bar");
		await expect(categoryBar.locator('a[href="/"]')).toHaveCount(0);
		await expect(categoryBar.locator('a[href="/archive/"]')).toHaveCount(0);
		expect(
			await categoryBar.locator('a[href*="category="]').count(),
		).toBeGreaterThan(0);

		const moreTrigger = page.locator(
			"#navbar nav [data-nav-group] > button[aria-controls]",
		);
		await expect(moreTrigger).not.toHaveAttribute("aria-haspopup", "menu");
		await moreTrigger.click();
		await expect(moreTrigger).toHaveAttribute("aria-expanded", "true");
		const submenuId = await moreTrigger.getAttribute("aria-controls");
		expect(submenuId).toBeTruthy();
		const submenu = page.locator(`#${submenuId}`);
		await expect(submenu).toBeVisible();
		await expect(submenu).not.toHaveAttribute("role", "menu");
		await expect(submenu.locator('[role="menuitem"]')).toHaveCount(0);
		const menuRadius = await submenu.evaluate(
			(el) => getComputedStyle(el).borderTopLeftRadius,
		);
		expect(menuRadius).toBe("24px");
		await submenu.locator("a").first().focus();
		await page.keyboard.press("Escape");
		await expect(moreTrigger).toHaveAttribute("aria-expanded", "false");
		await expect(submenu).toBeHidden();
		await expect(moreTrigger).toBeFocused();

		await moreTrigger.click();
		await expect(moreTrigger).toHaveAttribute("aria-expanded", "true");
		await expect(submenu).toBeVisible();
		await moreTrigger.click();
		await expect(moreTrigger).toHaveAttribute("aria-expanded", "false");
		await expect(submenu).toBeHidden();
	});

	test("fades navigation groups overlapped by the expanded search shell", async ({
		page,
	}) => {
		await page.goto("/", { waitUntil: "domcontentloaded" });
		const shell = page.locator(".top-app-bar__search-shell");
		await expect(shell).toBeVisible();
		const navGroups = page.locator(".top-app-bar__nav [data-nav-group]");
		const more = navGroups.last();
		const albums = navGroups.nth(-2);

		await expect(more).not.toHaveClass(/top-app-bar__nav-group--occluded/);
		await shell.click();
		await expect(shell).toHaveClass(/top-app-bar__search-shell--expanded/);
		await expect(more).toHaveClass(/top-app-bar__nav-group--occluded/);
		await expect(more).toHaveAttribute("inert", "");
		await expect(more).toHaveCSS("opacity", "0");
		await expect(albums).not.toHaveClass(/top-app-bar__nav-group--occluded/);
		await expect(albums).toHaveCSS("opacity", "1");

		await page.setViewportSize({ width: 1440, height: 900 });
		await expect(more).not.toHaveClass(/top-app-bar__nav-group--occluded/);
		await expect(more).not.toHaveAttribute("inert");
		await page.setViewportSize({ width: 1280, height: 900 });
		await expect(more).toHaveClass(/top-app-bar__nav-group--occluded/);
		await expect(more).toHaveAttribute("inert", "");

		await page.mouse.move(640, 600, { steps: 4 });
		await expect(shell).not.toHaveClass(/top-app-bar__search-shell--expanded/);
		await expect(more).not.toHaveClass(/top-app-bar__nav-group--occluded/);
		await expect(more).not.toHaveAttribute("inert");
		await expect(more).toHaveCSS("opacity", "1");
	});

	test("adapts the collapsible search over the banner wallpaper", async ({
		page,
	}) => {
		await page.addInitScript(() => {
			localStorage.setItem("wallpaper-mode", "banner");
			localStorage.setItem("theme", "dark");
		});
		await page.goto("/", { waitUntil: "domcontentloaded" });
		await page.waitForFunction(
			() => document.body.dataset.bannerVisible === "true",
		);
		await page.waitForFunction(() =>
			document
				.getElementById("navbar")
				?.classList.contains("top-app-bar--transparent"),
		);
		const shell = page.locator(".top-app-bar__search-shell");
		await expect(shell).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
		await shell.click();
		await expect(shell).toHaveClass(/top-app-bar__search-shell--expanded/);
		await expect
			.poll(() =>
				shell.evaluate((el) => {
					const cs = getComputedStyle(el);
					return (
						cs.backgroundColor.startsWith("rgba(255, 255, 255") &&
						cs.color === "rgb(255, 255, 255)" &&
						cs.backdropFilter === "none"
					);
				}),
			)
			.toBe(true);
	});

	test("expands desktop search on hover and shows results while typing", async ({
		page,
	}) => {
		await page.goto("/", { waitUntil: "domcontentloaded" });
		const shell = page.locator(".top-app-bar__search-shell");
		const input = page.locator("#search-input-desktop");
		await expect(shell).not.toHaveClass(/top-app-bar__search-shell--expanded/);
		await shell.hover();
		await expect(shell).toHaveClass(/top-app-bar__search-shell--expanded/);
		await expect(input).toBeFocused();
		await input.fill("guide");
		await expect(page.locator("#search-panel")).not.toHaveClass(
			/float-panel-closed/,
		);
		await page.mouse.move(640, 600);
		await expect(shell).not.toHaveClass(/top-app-bar__search-shell--expanded/);
		await expect(input).not.toBeFocused();
		await expect(page.locator("#search-panel")).toHaveClass(
			/float-panel-closed/,
		);
		await shell.hover();
		await expect(shell).toHaveClass(/top-app-bar__search-shell--expanded/);
		await expect(input).toBeFocused();
	});

	test("styles the theme switch menu with standard M3E menu geometry", async ({
		page,
	}) => {
		await page.addInitScript(() => localStorage.setItem("theme", "dark"));
		await page.goto("/", { waitUntil: "domcontentloaded" });
		await page.waitForFunction(() =>
			getComputedStyle(document.documentElement)
				.getPropertyValue("--mc-primary")
				.trim()
				.startsWith("#"),
		);
		const trigger = page.locator("#scheme-switch");
		await trigger.click();
		const menu = page.locator('#navbar .m3-menu[role="menu"]').first();
		await expect(menu).toBeVisible();
		await expect
			.poll(async () => {
				const [t, m] = await Promise.all([
					trigger.boundingBox(),
					menu.boundingBox(),
				]);
				if (!t || !m) return Number.POSITIVE_INFINITY;
				return Math.abs(m.x + m.width - (t.x + t.width));
			})
			.toBeLessThanOrEqual(1);
		const geometry = await Promise.all([
			trigger.boundingBox(),
			menu.boundingBox(),
		]);
		const [triggerBox, menuBox] = geometry;
		if (!triggerBox || !menuBox) {
			throw new Error("Expected theme menu geometry");
		}
		expect(menuBox.y).toBeGreaterThanOrEqual(triggerBox.y + triggerBox.height);

		const styles = await menu.evaluate((el) => {
			const items = [...el.querySelectorAll<HTMLElement>(".m3-menu-item")];
			const selected = items.find((item) =>
				item.classList.contains("selected"),
			);
			const idle = items.find((item) => !item.classList.contains("selected"));
			if (!selected || !idle) return null;
			const menuCs = getComputedStyle(el);
			const selCs = getComputedStyle(selected);
			const idleCs = getComputedStyle(idle);
			return {
				menuRadius: menuCs.borderTopLeftRadius,
				selectedRadius: selCs.borderTopLeftRadius,
				selectedBottomRadius: selCs.borderBottomRightRadius,
				selectedBg: selCs.backgroundColor,
				idlePaddingLeft: idleCs.paddingLeft,
				checked: selected.getAttribute("aria-checked"),
				role: selected.getAttribute("role"),
			};
		});
		expect(styles).not.toBeNull();
		expect(styles?.menuRadius).toBe("24px");
		expect(styles?.selectedRadius).toBe("999px");
		expect(styles?.selectedBottomRadius).toBe("999px");
		expect(styles?.selectedBg).not.toBe("rgba(0, 0, 0, 0)");
		expect(styles?.idlePaddingLeft).toBe("16px");
		expect(styles?.role).toBe("menuitemradio");
		expect(styles?.checked).toBe("true");

		const items = menu.getByRole("menuitemradio");
		await expect(items.first()).toBeFocused();
		await page.keyboard.press("ArrowDown");
		await expect(items.nth(1)).toBeFocused();
		await page.keyboard.press("End");
		await expect(items.last()).toBeFocused();
		await page.keyboard.press("Home");
		await expect(items.first()).toBeFocused();
		await page.keyboard.press("Escape");
		await expect(menu).toBeHidden();
		await expect(trigger).toBeFocused();

		await trigger.click();
		await expect(menu).toBeVisible();
		await menu.getByRole("menuitemradio", { name: "Light" }).click();
		await expect(page.locator("html")).not.toHaveClass(/dark/);
		await expect(menu).toBeHidden();
	});
});

test.describe("navigation feature gating", () => {
	test("lists exactly the enabled feature pages in the top bar", async ({
		page,
	}) => {
		await page.goto("/", { waitUntil: "domcontentloaded" });

		for (const [feature, enabled, href] of featureRoutes) {
			await expect(
				page.locator(`#navbar nav a[href="${href}"]`),
				`top bar entry for ${feature}`,
			).toHaveCount(enabled ? 1 : 0);
		}
	});

	test("keeps the mobile drawer free of dead feature links", async ({
		page,
	}) => {
		// 抽屉只在窄屏出现，展开分组后检查可交互的导航入口。
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto("/", { waitUntil: "domcontentloaded" });
		await page.locator("#nav-drawer-switch").click();

		const groupHeads = page.locator(".site-drawer__group-head");
		for (let index = 0; index < (await groupHeads.count()); index += 1) {
			await groupHeads.nth(index).click();
		}

		for (const [feature, enabled, href] of featureRoutes) {
			await expect(
				page.locator(`.site-drawer__nav a[href="${href}"]`),
				`drawer entry for ${feature}`,
			).toHaveCount(enabled ? 1 : 0);
			if (feature === "about") {
				await expect(
					page.locator(`.site-drawer__brand a[href="${href}"]`),
				).toHaveCount(enabled ? 1 : 0);
			}
		}
	});
});
