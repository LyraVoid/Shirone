import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

async function waitForBoot(page: Page) {
	await page.waitForFunction(() => {
		return getComputedStyle(document.documentElement)
			.getPropertyValue("--mc-primary")
			.trim()
			.startsWith("#");
	});
}

async function switcherLinks(page: Page) {
	return page
		.locator(".language-switcher a[data-language]")
		.evaluateAll((els) =>
			els.map((el) => ({
				code: (el as HTMLElement).dataset.language,
				href: el.getAttribute("href"),
				fallback: (el as HTMLElement).dataset.languageFallback === "true",
				current: el.getAttribute("aria-current") === "page",
			})),
		);
}

test.describe("Localized static site", () => {
	test("localized home renders Chinese metadata and switcher", async ({
		page,
	}) => {
		await page.goto("/zh/", { waitUntil: "domcontentloaded" });
		await waitForBoot(page);
		await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
		await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
			"href",
			"https://shirone.mysqil.com/zh/",
		);
		const alternates = await page
			.locator('head link[rel="alternate"][hreflang]')
			.evaluateAll((els) =>
				els.map((el) => [el.getAttribute("hreflang"), el.getAttribute("href")]),
			);
		expect(alternates).toEqual(
			expect.arrayContaining([
				["en", "https://shirone.mysqil.com/"],
				["zh-CN", "https://shirone.mysqil.com/zh/"],
				["ja", "https://shirone.mysqil.com/ja/"],
				["x-default", "https://shirone.mysqil.com/"],
			]),
		);
		await expect(
			page.locator("#swup-container a[href^='/zh/posts/']").first(),
		).toBeVisible();
		await expect(
			page.locator('#swup-container a[href="/posts/hello-world/"]'),
		).toHaveCount(0);
	});

	test("missing translation falls back to target home without hreflang", async ({
		page,
	}) => {
		await page.goto("/zh/posts/zh-only/", { waitUntil: "domcontentloaded" });
		await waitForBoot(page);
		const alternates = await page
			.locator('head link[rel="alternate"][hreflang]')
			.evaluateAll((els) => els.map((el) => el.getAttribute("hreflang")));
		expect(alternates).toEqual(["zh-CN"]);
		const links = await switcherLinks(page);
		expect(links).toEqual([
			{ code: "en", href: "/", fallback: true, current: false },
			{
				code: "zh_CN",
				href: "/zh/posts/zh-only/",
				fallback: false,
				current: true,
			},
			{ code: "ja", href: "/ja/", fallback: true, current: false },
		]);
		await expect(
			page.locator('.language-switcher a[data-language="ja"]'),
		).not.toHaveAttribute("data-no-swup");
	});

	test("same-language navigation keeps Swup and resyncs switcher", async ({
		page,
	}) => {
		await page.goto("/zh/", { waitUntil: "domcontentloaded" });
		await waitForBoot(page);
		await page.waitForFunction(() => Boolean((window as any).swup?.hooks));
		await page.evaluate(() => {
			(window as any).__localizationSoftNav = "alive";
		});
		await page
			.locator('#swup-container a[href="/zh/posts/ni-hao-shi-jie/"]')
			.first()
			.click();
		await page.waitForURL("**/zh/posts/ni-hao-shi-jie/");
		await expect(page.locator("#swup-container")).toHaveAttribute(
			"data-current-page",
			"post",
		);
		expect(
			await page.evaluate(() => (window as any).__localizationSoftNav),
		).toBe("alive");
		await expect
			.poll(async () => (await switcherLinks(page)).map((link) => link.href))
			.toEqual([
				"/posts/hello-world/",
				"/zh/posts/ni-hao-shi-jie/",
				"/ja/posts/konnichiwa-sekai/",
			]);
		await page.goBack();
		await page.waitForURL(/\/zh\/$/);
		await expect
			.poll(async () => (await switcherLinks(page)).map((link) => link.href))
			.toEqual(["/", "/zh/", "/ja/"]);
		expect(
			await page.evaluate(() => (window as any).__localizationSoftNav),
		).toBe("alive");
	});

	test("cross-language links stay soft and refresh the localized shell", async ({
		page,
	}) => {
		await page.goto("/zh/posts/ni-hao-shi-jie/", {
			waitUntil: "domcontentloaded",
		});
		await waitForBoot(page);
		await page.waitForFunction(() => Boolean((window as any).swup?.hooks));
		await page.evaluate(() => {
			(window as any).__localizationCrossMarker = "before";
		});
		await page.locator(".language-switcher summary").click();
		await page.locator('.language-switcher a[data-language="ja"]').click();
		await page.waitForURL("**/ja/posts/konnichiwa-sekai/");
		await expect(page.locator("html")).toHaveAttribute("lang", "ja");
		expect(
			await page.evaluate(() => (window as any).__localizationCrossMarker),
		).toBe("before");
		await expect(page.locator("#swup-container")).toHaveAttribute(
			"data-current-page",
			"post",
		);
		await expect(page.locator("#swup-container")).toContainText(
			"こんにちは、多言語の世界",
		);
		await expect(
			page.locator('#navbar a[data-nav-key="friends"]'),
		).toContainText("フレンド");
		await expect(
			page.locator('#navbar a[data-nav-key="friends"]'),
		).toHaveAttribute("href", "/ja/friends/");
		await expect(page.locator("#sidebar")).toHaveAttribute(
			"aria-label",
			"サイドバー",
		);
		await expect(page.locator("script[data-i18n-dictionary]")).toHaveAttribute(
			"data-locale",
			"ja",
		);
		await expect(
			page.locator('.language-switcher a[data-language="ja"]'),
		).toHaveAttribute("aria-current", "page");
		await expect(
			page.locator('.language-switcher a[data-language="zh_CN"]'),
		).toHaveAttribute("href", "/zh/posts/ni-hao-shi-jie/");

		await page.locator(".language-switcher summary").click();
		await page.locator('.language-switcher a[data-language="en"]').click();
		await page.waitForURL("**/posts/hello-world/");
		await expect(page.locator("html")).toHaveAttribute("lang", "en");
		expect(
			await page.evaluate(() => (window as any).__localizationCrossMarker),
		).toBe("before");
		await expect(page.locator("#swup-container")).toContainText(
			"Hello, Multilingual World",
		);
		await expect(page.locator("#sidebar")).toHaveAttribute(
			"aria-label",
			"Sidebar",
		);
		await expect(page.locator("script[data-i18n-dictionary]")).toHaveAttribute(
			"data-locale",
			"en",
		);

		await page.goBack();
		await page.waitForURL("**/ja/posts/konnichiwa-sekai/");
		await expect(page.locator("html")).toHaveAttribute("lang", "ja");
		expect(
			await page.evaluate(() => (window as any).__localizationCrossMarker),
		).toBe("before");
		await expect(page.locator("#swup-container")).toContainText(
			"こんにちは、多言語の世界",
		);
		await expect(page.locator("#sidebar")).toHaveAttribute(
			"aria-label",
			"サイドバー",
		);
	});

	test("cross-language switch preserves scroll and layout while text plays a magic reveal", async ({
		page,
	}) => {
		await page.setViewportSize({ width: 1280, height: 900 });
		await page.goto("/zh/posts/guide/", { waitUntil: "domcontentloaded" });
		await waitForBoot(page);
		await page.waitForFunction(() => Boolean((window as any).swup?.hooks));
		await page.evaluate(() => window.scrollTo(0, 500));
		await page.waitForTimeout(200);
		const result = await page.evaluate(async () => {
			const scrollSamples: number[] = [];
			const gridTops: number[] = [];
			const navTops: number[] = [];
			let maxMagic = 0;
			let blurAnimations = 0;
			let topbarReady = true;
			let running = true;
			const sample = () => {
				const grid = document.getElementById("main-grid");
				const navbar = document.getElementById("navbar");
				if (!grid || !navbar) return;
				scrollSamples.push(Math.round(window.scrollY));
				gridTops.push(Math.round(grid.getBoundingClientRect().top));
				navTops.push(Math.round(navbar.getBoundingClientRect().top));
				topbarReady =
					topbarReady &&
					Boolean(document.getElementById("search-input-desktop")) &&
					Boolean(document.getElementById("scheme-switch")) &&
					Boolean(document.getElementById("display-settings-title")) &&
					Boolean(document.getElementById("sidebar-music-player"));
				maxMagic = Math.max(
					maxMagic,
					document.querySelectorAll("[data-locale-magic]").length,
				);
				for (const animation of document.getAnimations()) {
					const frames = animation.effect?.getKeyframes?.() ?? [];
					if (
						frames.some((frame) => String(frame.filter ?? "").includes("blur"))
					) {
						blurAnimations += 1;
					}
				}
			};
			const tick = () => {
				sample();
				if (running) requestAnimationFrame(tick);
			};
			requestAnimationFrame(tick);
			document
				.querySelector<HTMLElement>(".language-switcher summary")
				?.click();
			document
				.querySelector<HTMLAnchorElement>(
					'.language-switcher a[data-language="ja"]',
				)
				?.click();
			await new Promise((resolve) => setTimeout(resolve, 1600));
			running = false;
			return {
				scrollSamples,
				gridTops,
				navTops,
				maxMagic,
				blurAnimations,
				topbarReady,
				path: location.pathname,
				lang: document.documentElement.lang,
				mainEnter: document
					.getElementById("swup-container")
					?.classList.contains("locale-enter"),
				navbarOpacity: (() => {
					const currentNavbar = document.getElementById("navbar");
					return currentNavbar ? getComputedStyle(currentNavbar).opacity : "";
				})(),
			};
		});
		expect(result.path).toBe("/ja/posts/guide/");
		expect(result.lang).toBe("ja");
		expect(result.scrollSamples.length).toBeGreaterThan(1);
		expect(new Set(result.scrollSamples).size).toBe(1);
		expect(result.scrollSamples[0]).toBe(500);
		expect(new Set(result.gridTops).size).toBe(1);
		expect(new Set(result.navTops).size).toBe(1);
		expect(result.maxMagic).toBeGreaterThan(0);
		expect(result.blurAnimations).toBeGreaterThan(0);
		expect(result.mainEnter).toBe(true);
		expect(result.topbarReady).toBe(true);
		expect(result.navbarOpacity).toBe("1");
		await expect(page.locator("[data-locale-magic]")).toHaveCount(0);
	});

	test("cross-language switch skips magic text under reduced motion", async ({
		page,
	}) => {
		await page.emulateMedia({ reducedMotion: "reduce" });
		await page.setViewportSize({ width: 1280, height: 900 });
		await page.goto("/zh/posts/guide/", { waitUntil: "domcontentloaded" });
		await waitForBoot(page);
		await page.waitForFunction(() => Boolean((window as any).swup?.hooks));
		await page.evaluate(() => window.scrollTo(0, 500));
		await page.waitForTimeout(200);
		const maxMagic = await page.evaluate(async () => {
			let max = 0;
			let running = true;
			const tick = () => {
				max = Math.max(
					max,
					document.querySelectorAll("[data-locale-magic]").length,
				);
				if (running) requestAnimationFrame(tick);
			};
			requestAnimationFrame(tick);
			document
				.querySelector<HTMLElement>(".language-switcher summary")
				?.click();
			document
				.querySelector<HTMLAnchorElement>(
					'.language-switcher a[data-language="ja"]',
				)
				?.click();
			await new Promise((resolve) => setTimeout(resolve, 1200));
			running = false;
			return max;
		});
		await expect(page).toHaveURL(/\/ja\/posts\/guide\/$/);
		expect(maxMagic).toBe(0);
		expect(await page.evaluate(() => Math.round(window.scrollY))).toBe(500);
	});

	test("archive switcher preserves supported query/hash and drops others", async ({
		page,
	}) => {
		await page.goto(
			"/zh/archive/?category=%E6%8C%87%E5%8D%97&utm_source=x#section",
			{
				waitUntil: "domcontentloaded",
			},
		);
		await waitForBoot(page);
		await expect
			.poll(async () => (await switcherLinks(page)).map((link) => link.href))
			.toEqual([
				"/archive/?category=%E6%8C%87%E5%8D%97#section",
				"/zh/archive/?category=%E6%8C%87%E5%8D%97#section",
				"/ja/archive/?category=%E6%8C%87%E5%8D%97#section",
			]);
	});

	test("mobile switcher works without JavaScript", async ({ browser }) => {
		const context = await browser.newContext({
			javaScriptEnabled: false,
			viewport: { width: 390, height: 844 },
		});
		const page = await context.newPage();
		await page.goto("/zh/posts/zh-only/", { waitUntil: "domcontentloaded" });
		const summary = page.locator(".language-switcher summary");
		await expect(summary).toBeVisible();
		await summary.click();
		await expect(
			page.locator('.language-switcher a[data-language="en"]'),
		).toHaveAttribute("href", "/");
		await expect(
			page.locator('.language-switcher a[data-language="en"]'),
		).toHaveAttribute("hreflang", "en");
		await expect(
			page.locator('.language-switcher a[data-language="zh_CN"]'),
		).toHaveAttribute("aria-current", "page");
		await context.close();
	});

	test("language switcher sits right of search and stays usable while search expands", async ({
		page,
	}) => {
		await page.setViewportSize({ width: 1280, height: 900 });
		await page.goto("/", { waitUntil: "domcontentloaded" });
		await waitForBoot(page);
		const switcher = page.locator(".language-switcher");
		const shell = page.locator(".top-app-bar__search-shell");
		const switcherBox = await switcher.boundingBox();
		const shellBox = await shell.boundingBox();
		if (!switcherBox || !shellBox) {
			throw new Error("Expected visible switcher and search boxes");
		}
		expect(switcherBox.x).toBeGreaterThanOrEqual(
			shellBox.x + shellBox.width - 1,
		);

		await page.locator(".language-switcher summary").click();
		await expect(switcher).toHaveJSProperty("open", true);
		await shell.hover();
		await expect(shell).toHaveClass(/top-app-bar__search-shell--expanded/);
		await expect(switcher).not.toHaveClass(/language-switcher--occluded/);
		await expect(switcher).not.toHaveAttribute("inert", "");
		await expect(switcher).toHaveJSProperty("open", true);

		await page.mouse.move(640, 600);
		await expect(shell).not.toHaveClass(/top-app-bar__search-shell--expanded/);
		await page.locator(".language-switcher summary").click();
		await expect(switcher).not.toHaveJSProperty("open", true);
	});

	test("sitewide feature pages are localized with matching navigation", async ({
		page,
	}) => {
		await page.goto("/zh/friends/", { waitUntil: "domcontentloaded" });
		await waitForBoot(page);
		await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
		await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
			"href",
			"https://shirone.mysqil.com/zh/friends/",
		);
		await expect(page.locator("body")).toContainText("基于 Fuwari 的博客主题");
		await expect(
			page.locator('#navbar a[data-nav-key="friends"]'),
		).toHaveAttribute("href", "/zh/friends/");
		await expect(
			page.locator('.language-switcher a[data-language="en"]'),
		).toHaveAttribute("href", "/friends/");

		await page.goto("/ja/friends/", { waitUntil: "domcontentloaded" });
		await waitForBoot(page);
		await expect(page.locator("html")).toHaveAttribute("lang", "ja");
		await expect(page.locator("body")).toContainText(
			"Fuwari ベースのもう一つのブログテーマ",
		);
		await expect(
			page.locator('head link[rel="alternate"][hreflang="x-default"]'),
		).toHaveAttribute("href", "https://shirone.mysqil.com/friends/");
	});

	test("localized moments, series, albums and other feature data", async ({
		page,
	}) => {
		await page.goto("/zh/moments/", { waitUntil: "domcontentloaded" });
		await waitForBoot(page);
		await expect(page.locator("body")).toContainText("欢迎来到动态");
		await expect(
			page.locator('#swup-container a[href="/zh/about/"]').first(),
		).toHaveCount(1);

		await page.goto("/zh/series/markdown-syntax-guide/", {
			waitUntil: "domcontentloaded",
		});
		await waitForBoot(page);
		await expect(page.locator("body")).toContainText("Markdown 语法指南");
		await expect(
			page.locator('#swup-container a[href^="/zh/posts/"]').first(),
		).toBeVisible();

		await page.goto("/zh/albums/", { waitUntil: "domcontentloaded" });
		await waitForBoot(page);
		await expect(page.locator("body")).toContainText("一些可爱的图片");
		await expect(
			page.locator('#swup-container a[href="/zh/albums/AcgExample/"]'),
		).toHaveCount(1);

		await page.goto("/zh/albums/EncryptedExample/", {
			waitUntil: "domcontentloaded",
		});
		await waitForBoot(page);
		await expect(page.locator("body")).toContainText("受保护的图集");
		await expect(
			page.locator('#swup-container a[href="/zh/albums/"]').first(),
		).toBeVisible();

		for (const [path, expected] of [
			["/zh/anime/", "少女枪战"],
			["/zh/compass/", "写代码时常驻的站点"],
			["/zh/skills/", "带类型的应用代码"],
			["/zh/projects/", "围绕 M3E 组件系统"],
			["/zh/devices/", "用于开发、设计与重度渲染的主力工作站"],
			["/zh/games/", "超自然都市开放世界"],
			["/zh/timeline/", "Shirone 主题 M3E 架构大升级"],
		] as const) {
			await page.goto(path, { waitUntil: "domcontentloaded" });
			await waitForBoot(page);
			await expect(page.locator("body")).toContainText(expected);
		}
	});

	test("navigation labels and drawer follow the page locale", async ({
		page,
	}) => {
		await page.goto("/zh/projects/", { waitUntil: "domcontentloaded" });
		await waitForBoot(page);
		await expect(
			page.locator('#navbar a[data-nav-key="home"] span').last(),
		).toHaveText("主页");
		const more = page.locator(
			"#navbar nav [data-nav-group] > button.top-app-bar__nav-link",
		);
		await expect(more).toContainText("更多");
		await more.click();
		await expect(
			page.locator(
				'#navbar .top-app-bar__submenu-item[data-nav-key="timeline"]',
			),
		).toContainText("时间线");
		await expect(
			page.locator(
				'#navbar .top-app-bar__submenu-item[data-nav-key="projects"]',
			),
		).toContainText("项目");

		await page.goto("/ja/friends/", { waitUntil: "domcontentloaded" });
		await waitForBoot(page);
		await expect(
			page.locator('#navbar a[data-nav-key="friends"] span').last(),
		).toHaveText("フレンド");

		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto("/zh/friends/", { waitUntil: "domcontentloaded" });
		await waitForBoot(page);
		await page.locator("#nav-drawer-switch").click();
		const drawer = page.locator(".site-drawer");
		await expect(drawer).toContainText("友链");
		await expect(drawer).toContainText("更多");
	});

	test("cross-language navigation refreshes mobile drawer and announcement", async ({
		page,
	}) => {
		await page.setViewportSize({ width: 1280, height: 900 });
		await page.goto("/zh/", { waitUntil: "domcontentloaded" });
		await waitForBoot(page);
		await page.waitForFunction(() => Boolean((window as any).swup?.hooks));
		await expect(page.locator("#sidebar")).toContainText("成就伟业");
		await page.locator(".language-switcher summary").click();
		await page.locator('.language-switcher a[data-language="ja"]').click();
		await page.waitForURL("**/ja/");
		await expect(page.locator("html")).toHaveAttribute("lang", "ja");
		await expect(page.locator("#sidebar")).toContainText(
			"偉大なことを成し遂げる",
		);
		await expect(page.locator("#sidebar")).not.toContainText("成就伟业");

		await page.setViewportSize({ width: 390, height: 844 });
		await page.locator("#nav-drawer-switch").click();
		const drawer = page.locator(".site-drawer");
		await expect(drawer).toBeVisible();
		await expect(drawer).toContainText("ホーム");
		await expect(drawer).toContainText("アーカイブ");
		await expect(drawer).toContainText("フレンド");
		await expect(drawer).toContainText("プロジェクト");
		await expect(drawer).toContainText("概要");
		await expect(drawer).not.toContainText("友链");
		const footer = page.locator("#mobile-footer");
		await expect(footer).toContainText("無断転載を禁じます。");
		await expect(footer).toContainText("サイトマップ");
		await expect(page.locator("#content-wrapper footer")).toContainText(
			"無断転載を禁じます。",
		);
	});

	test("cross-language navigation refreshes context menu labels", async ({
		page,
	}) => {
		await page.setViewportSize({ width: 1280, height: 900 });
		await page.goto("/zh/posts/ni-hao-shi-jie/", {
			waitUntil: "domcontentloaded",
		});
		await waitForBoot(page);
		await page.waitForFunction(() => Boolean((window as any).swup?.hooks));
		await page.locator(".language-switcher summary").click();
		await page.locator('.language-switcher a[data-language="ja"]').click();
		await page.waitForURL("**/ja/posts/konnichiwa-sekai/");
		await expect(page.locator("html")).toHaveAttribute("lang", "ja");
		const paragraph = page.locator(".custom-md p").first();
		await paragraph.scrollIntoViewIfNeeded();
		await paragraph.evaluate((element) => {
			const range = document.createRange();
			range.selectNodeContents(element);
			const selection = window.getSelection();
			selection?.removeAllRanges();
			selection?.addRange(range);
		});
		await paragraph.click({ button: "right" });
		const menu = page.locator("[data-context-menu]");
		await expect(menu).toBeVisible();
		await expect(menu).toContainText("トップへ戻る");
		await expect(menu).not.toContainText("返回顶部");
		await page.keyboard.press("Escape");
	});

	test("active submenu item keeps readable tonal style over the banner", async ({
		page,
	}) => {
		await page.goto("/zh/projects/", { waitUntil: "domcontentloaded" });
		await waitForBoot(page);
		const more = page.locator(
			"#navbar nav [data-nav-group] > button.top-app-bar__nav-link",
		);
		await more.click();
		const item = page.locator(
			'#navbar .top-app-bar__submenu-item[data-nav-key="projects"]',
		);
		await expect(item).toHaveClass(/top-app-bar__nav-link--active/);
		const style = await item.evaluate((el) => {
			const computed = getComputedStyle(el);
			return { color: computed.color, background: computed.backgroundColor };
		});
		expect(style.color).not.toBe("rgb(255, 255, 255)");
		expect(style.background).not.toBe("rgba(255, 255, 255, 0.22)");
		const moreStyle = await more.evaluate((el) => {
			const computed = getComputedStyle(el);
			return { color: computed.color, background: computed.backgroundColor };
		});
		expect(moreStyle.color).toBe("rgb(255, 255, 255)");
	});

	test("localized 404 links stay inside the active locale", async ({
		page,
	}) => {
		await page.goto("/zh/404/", { waitUntil: "domcontentloaded" });
		await waitForBoot(page);
		await expect(
			page.locator('#swup-container a[href="/zh/"]').first(),
		).toBeVisible();
		await expect(
			page.locator('#swup-container a[href="/zh/archive/"]').first(),
		).toBeVisible();
	});

	test("same-locale navigation to a feature page stays soft", async ({
		page,
	}) => {
		await page.goto("/zh/", { waitUntil: "domcontentloaded" });
		await waitForBoot(page);
		await page.waitForFunction(() => Boolean((window as any).swup?.hooks));
		await page.evaluate(() => {
			(window as any).__featureSoftNav = "alive";
		});
		await page.locator('#navbar a[data-nav-key="friends"]').click();
		await page.waitForURL("**/zh/friends/");
		await expect(page.locator("#swup-container")).toHaveAttribute(
			"data-current-page",
			"friends",
		);
		expect(await page.evaluate(() => (window as any).__featureSoftNav)).toBe(
			"alive",
		);
		await expect(page.locator("body")).toContainText("基于 Fuwari 的博客主题");
	});

	test("unknown localized paths redirect to the matching localized 404", async ({
		page,
	}) => {
		await page.goto("/zh/does-not-exist/", { waitUntil: "domcontentloaded" });
		await page.waitForURL("**/zh/404/");
		await waitForBoot(page);
		await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
		await expect(page.locator("#swup-container h1")).toContainText("偏离");
		await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
			"content",
			"noindex",
		);

		await page.goto("/ja/does-not-exist/", { waitUntil: "domcontentloaded" });
		await page.waitForURL("**/ja/404/");
		await waitForBoot(page);
		await expect(page.locator("html")).toHaveAttribute("lang", "ja");

		await page.goto("/does-not-exist/", { waitUntil: "domcontentloaded" });
		await page.waitForTimeout(300);
		expect(new URL(page.url()).pathname).toBe("/does-not-exist/");
		await expect(page.locator("html")).toHaveAttribute("lang", "en");
	});

	test("localized pages pass an axe scan with the switcher open", async ({
		page,
	}) => {
		await page.goto("/zh/posts/ni-hao-shi-jie/", {
			waitUntil: "domcontentloaded",
		});
		await waitForBoot(page);
		await page.locator(".language-switcher summary").click();
		await page.waitForTimeout(300);
		const results = await new AxeBuilder({ page })
			.disableRules(["page-has-heading-one"])
			.analyze();
		expect(results.violations.map((violation) => violation.id)).toEqual([]);
	});
});
