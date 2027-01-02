import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

/**
 * 文档级布局宽度稳定性与页面滚动条契约。
 *
 * 文档滚动条由 OverlayScrollbars 接管（`src/layouts/Layout.astro`）：原生滚动条
 * 槽位不再占据视口宽度，自定义滚动条以浮层形式贴在窗口右侧，因此长页与短页的
 * 初始包含块宽度都等于视口宽度，Swup 切页不会横移。`scroll-lock.ts` 同时锁定
 * OverlayScrollbars 视口和 `body` 内联样式，弹层期间滚轮与布局都必须保持不动。
 *
 * Playwright 默认注入 `--hide-scrollbars`，经典滚动条被隐藏时 OverlayScrollbars
 * 会判定原生滚动条为覆盖式并取消初始化，本契约就观察不到；因此这里必须关掉该
 * 默认参数。这是本 spec 唯一偏离全局配置的地方，其余（channel、baseURL、dev
 * server）继续沿用 `playwright.config.ts`。
 */
const CLASSIC_SCROLLBAR_LAUNCH = {
	launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] },
} as const;

// `launchOptions` 会强制新 worker，Playwright 只允许在文件顶层声明
test.use(CLASSIC_SCROLLBAR_LAUNCH);

const LONG_PAGE = "/archive/";
const SHORT_PAGE = "/categories/";

type GridGeometry = { width: number; left: number };
type GeometrySample = GridGeometry & { tag: string };

declare global {
	interface Window {
		__shironeScrollRelease?: () => void;
	}
}

async function waitForLayoutReady(page: Page) {
	await page.waitForFunction(() =>
		getComputedStyle(document.documentElement)
			.getPropertyValue("--mc-primary")
			.trim()
			.startsWith("#"),
	);
	await page.waitForFunction(() => !!document.getElementById("main-grid"));
	await page.waitForTimeout(300);
}

async function readGridGeometry(page: Page): Promise<GridGeometry> {
	return page.evaluate(() => {
		const grid = document.getElementById("main-grid");
		if (!grid) throw new Error("#main-grid is missing");
		const rect = grid.getBoundingClientRect();
		return { width: Math.round(rect.width), left: Math.round(rect.left) };
	});
}

async function hasNativeVerticalScrollbar(page: Page): Promise<boolean> {
	return page.evaluate(
		() => window.innerWidth - document.documentElement.clientWidth > 0,
	);
}

async function hasUsablePageScrollbar(page: Page): Promise<boolean> {
	return page.evaluate(() => {
		const scrollbar = document.querySelector("body > .os-scrollbar-vertical");
		return Boolean(
			scrollbar && !scrollbar.classList.contains("os-scrollbar-unusable"),
		);
	});
}

/** 站内导航并等到新页面就位（Swup 生命周期与 onload 动效都收敛） */
async function navigateTo(page: Page, path: string) {
	await page.evaluate((target) => window.swup?.navigate(target), path);
	await page.waitForFunction((target) => location.pathname === target, path);
	await page.waitForTimeout(600);
}

/** 页面内容是否装得下视口（装得下时 OverlayScrollbars 滚动条不可用） */
async function fitsViewport(page: Page): Promise<boolean> {
	return page.evaluate(
		() =>
			document.documentElement.scrollHeight <=
			document.documentElement.clientHeight,
	);
}

/** 顶部栏位于 `body` 内容盒内的常规流，可用来验证滚动锁的内边距补偿 */
async function readTopRowGeometry(page: Page): Promise<GridGeometry> {
	return page.evaluate(() => {
		const topRow = document.getElementById("top-row");
		if (!topRow) throw new Error("#top-row is missing");
		const rect = topRow.getBoundingClientRect();
		return { width: Math.round(rect.width), left: Math.round(rect.left) };
	});
}

/**
 * 记录一次 Swup 站内导航全过程的 `#main-grid` 几何。
 * 逐帧 + Swup 生命周期双采样：宽度偏移发生在钩子内（同步改 `hidden`），
 * 逐帧采样足以捕获持续数百毫秒的中间态。
 */
async function sampleGeometryDuringNavigate(
	page: Page,
	href: string,
): Promise<GeometrySample[]> {
	return page.evaluate(async (target) => {
		const grid = document.getElementById("main-grid");
		if (!grid) throw new Error("#main-grid is missing");
		const samples: GeometrySample[] = [];
		const record = (tag: string) => {
			const rect = grid.getBoundingClientRect();
			samples.push({
				tag,
				width: Math.round(rect.width),
				left: Math.round(rect.left),
			});
		};

		record("start");
		let running = true;
		const tick = () => {
			if (!running) return;
			record("frame");
			window.requestAnimationFrame(tick);
		};
		window.requestAnimationFrame(tick);
		for (const event of [
			"visit:start",
			"content:replace",
			"page:view",
			"visit:end",
		]) {
			document.addEventListener(
				`swup:${event}`,
				() => record(`swup:${event}`),
				{ once: true },
			);
		}

		window.swup?.navigate(target);
		await new Promise((resolve) => window.setTimeout(resolve, 1600));
		running = false;
		record("end");
		return samples;
	}, href);
}

function expectStableGeometry(samples: GeometrySample[], label: string) {
	expect(samples.length).toBeGreaterThan(1);
	const distinct = new Map<string, GeometrySample>();
	for (const sample of samples) {
		distinct.set(`${sample.width}x${sample.left}`, sample);
	}
	expect(
		[...distinct.values()].map(
			({ tag, width, left }) => `${tag}: width=${width} left=${left}`,
		),
		`${label} 期间 #main-grid 几何发生了跳变`,
	).toHaveLength(1);
}

async function openSolidPage(page: Page, path: string) {
	await page.addInitScript(() =>
		localStorage.setItem("wallpaper-mode", "none"),
	);
	await page.goto(path, { waitUntil: "domcontentloaded" });
	await waitForLayoutReady(page);
	await page.waitForFunction(() => Boolean(window.swup?.navigate));
}

test.describe("Layout width stability", () => {
	test("plays the entry after scrollbar setup and reveals the next Swup page", async ({
		page,
	}) => {
		await page.goto(LONG_PAGE);
		let releaseLayoutScript!: () => void;
		const layoutScriptReady = new Promise<void>((resolve) => {
			releaseLayoutScript = resolve;
		});
		await page.route(
			(url) =>
				url.pathname === "/src/layouts/Layout.astro" &&
				url.searchParams.get("type") === "script" &&
				url.searchParams.get("index") === "0",
			async (route) => {
				await layoutScriptReady;
				await route.continue();
			},
		);

		await page.reload({ waitUntil: "commit" });
		const navbar = page.locator("#navbar");
		try {
			await expect(navbar).toHaveCSS("animation-duration", "0.3s");
			await expect(navbar).toHaveCSS("animation-name", "none");
		} finally {
			releaseLayoutScript();
		}
		await expect(navbar).toHaveCSS("animation-name", "fade-in-up");
		await expect(navbar).toHaveCSS("opacity", "1");
		await page.waitForFunction(() => Boolean(window.swup?.navigate));
		await navbar.evaluate((element) =>
			element.setAttribute("data-test-shell", ""),
		);
		await navigateTo(page, SHORT_PAGE);
		await expect(page.locator("#navbar[data-test-shell]")).toHaveCount(1);
		await expect(page.locator("#swup-container")).toHaveAttribute(
			"data-current-page",
			"categories",
		);
		await expect(page.locator("#content-wrapper")).toHaveCSS("opacity", "1");
	});

	test("keeps one layout width whether or not the page scrolls", async ({
		page,
	}) => {
		await openSolidPage(page, SHORT_PAGE);
		test.skip(
			!(await fitsViewport(page)),
			`${SHORT_PAGE} 现在比视口高，缺少「短页」这一前提`,
		);

		await expect(page.locator("html")).toHaveCSS("scrollbar-gutter", "stable");
		const shortPage = await readGridGeometry(page);
		expect(
			await hasNativeVerticalScrollbar(page),
			`${SHORT_PAGE} 上残留了原生滚动条槽位`,
		).toBe(false);
		expect(
			await hasUsablePageScrollbar(page),
			`${SHORT_PAGE} 上出现了可用滚动条，缺少「短页不滚动」这一前提`,
		).toBe(false);

		await navigateTo(page, LONG_PAGE);
		test.skip(
			await fitsViewport(page),
			`${LONG_PAGE} 现在不比视口高，缺少「长页」这一前提`,
		);
		expect(
			await hasUsablePageScrollbar(page),
			`${LONG_PAGE} 上没有可用的 OverlayScrollbars 滚动条`,
		).toBe(true);
		expect(await hasNativeVerticalScrollbar(page)).toBe(false);

		expect(
			await readGridGeometry(page),
			`${SHORT_PAGE} 与 ${LONG_PAGE} 的布局宽度不一致，切页仍会横移`,
		).toEqual(shortPage);
	});

	test("keeps #main-grid width stable across long/short Swup navigation", async ({
		page,
	}) => {
		await openSolidPage(page, SHORT_PAGE);
		test.skip(
			!(await fitsViewport(page)),
			`${SHORT_PAGE} 现在比视口高，缺少「短页」这一前提`,
		);

		const toLong = await sampleGeometryDuringNavigate(page, LONG_PAGE);
		expectStableGeometry(toLong, `${SHORT_PAGE} -> ${LONG_PAGE}`);
		expect(new URL(page.url()).pathname).toBe(LONG_PAGE);

		test.skip(
			await fitsViewport(page),
			`${LONG_PAGE} 现在不比视口高，缺少「长页」这一前提`,
		);

		const toShort = await sampleGeometryDuringNavigate(page, SHORT_PAGE);
		expectStableGeometry(toShort, `${LONG_PAGE} -> ${SHORT_PAGE}`);
		expect(new URL(page.url()).pathname).toBe(SHORT_PAGE);
	});

	test("keeps the layout width when the wallpaper mode switches", async ({
		page,
	}) => {
		await openSolidPage(page, SHORT_PAGE);
		const solid = await readGridGeometry(page);

		await page.evaluate(() => {
			// @ts-expect-error 动态导入浏览器侧主题模块
			return import("/src/utils/setting-utils.ts").then((mod) => {
				mod.setWallpaperMode("banner");
			});
		});
		await page.waitForTimeout(400);
		const banner = await readGridGeometry(page);

		await page.evaluate(() => {
			// @ts-expect-error 动态导入浏览器侧主题模块
			return import("/src/utils/setting-utils.ts").then((mod) => {
				mod.setWallpaperMode("none");
			});
		});
		await page.waitForTimeout(400);
		const backToSolid = await readGridGeometry(page);

		expect(banner).toEqual(solid);
		expect(backToSolid).toEqual(solid);
	});

	/**
	 * 锁定页面滚动必须同时锁住 OverlayScrollbars 视口（滚轮不能滚动），
	 * 且保持布局几何不变；释放后恢复滚动能力。
	 */
	test("keeps the layout width and blocks wheel scrolling while the page is locked", async ({
		page,
	}) => {
		await openSolidPage(page, LONG_PAGE);
		test.skip(
			!(await hasUsablePageScrollbar(page)),
			"当前浏览器没有可用的页面滚动条",
		);

		const beforeGrid = await readGridGeometry(page);
		const beforeTopRow = await readTopRowGeometry(page);
		await page.evaluate(async () => {
			// @ts-expect-error 动态导入浏览器侧主题模块
			const mod = await import("/src/utils/scroll-lock.ts");
			window.__shironeScrollRelease = mod.lockPageScroll();
		});
		await page.waitForTimeout(200);
		await expect(page.locator("body")).toHaveCSS("overflow", "hidden");
		expect(
			await page
				.locator("html")
				.getAttribute("data-overlayscrollbars-viewport"),
		).toContain("overflowYHidden");
		expect(await readGridGeometry(page)).toEqual(beforeGrid);
		expect(await readTopRowGeometry(page)).toEqual(beforeTopRow);

		const scrollBefore = await page.evaluate(() => window.scrollY);
		await page.mouse.move(640, 450);
		await page.mouse.wheel(0, 600);
		await page.waitForTimeout(150);
		expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore);

		await page.evaluate(() => {
			window.__shironeScrollRelease?.();
			window.__shironeScrollRelease = undefined;
		});
		await page.waitForTimeout(200);
		await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");
		expect(
			await page
				.locator("html")
				.getAttribute("data-overlayscrollbars-viewport"),
		).toContain("overflowYScroll");
		expect(await readGridGeometry(page)).toEqual(beforeGrid);
		expect(await readTopRowGeometry(page)).toEqual(beforeTopRow);

		await page.mouse.wheel(0, 400);
		await expect
			.poll(() => page.evaluate(() => window.scrollY))
			.toBeGreaterThan(scrollBefore);
	});

	test("keeps the page locked until every overlay releases its scroll lock", async ({
		page,
	}) => {
		await openSolidPage(page, LONG_PAGE);
		const states = await page.evaluate(async () => {
			// @ts-expect-error 动态导入浏览器侧主题模块
			const mod = await import("/src/utils/scroll-lock.ts");
			const releaseFirst = mod.lockPageScroll();
			const releaseSecond = mod.lockPageScroll();
			releaseFirst();
			const afterFirstRelease = getComputedStyle(document.body).overflow;
			const afterFirstOverlay = document.documentElement.getAttribute(
				"data-overlayscrollbars-viewport",
			);
			releaseSecond();
			const afterSecondRelease = getComputedStyle(document.body).overflow;
			const afterSecondOverlay = document.documentElement.getAttribute(
				"data-overlayscrollbars-viewport",
			);
			return {
				afterFirstRelease,
				afterFirstOverlay,
				afterSecondRelease,
				afterSecondOverlay,
			};
		});
		expect(states.afterFirstRelease).toBe("hidden");
		expect(states.afterFirstOverlay).toContain("overflowYHidden");
		expect(states.afterSecondRelease).not.toBe("hidden");
		expect(states.afterSecondOverlay).toContain("overflowYScroll");
	});

	test("renders the page scrollbar over a full-width top app bar", async ({
		page,
	}) => {
		await openSolidPage(page, LONG_PAGE);
		test.skip(
			!(await hasUsablePageScrollbar(page)),
			"当前浏览器没有可用的页面滚动条",
		);

		const layout = await page.evaluate(() => {
			const navbar = document.getElementById("navbar");
			const scrollbar = document.querySelector("body > .os-scrollbar-vertical");
			const handle = scrollbar?.querySelector(".os-scrollbar-handle");
			if (!navbar || !scrollbar || !handle) {
				throw new Error("页面滚动条或顶栏缺失");
			}
			const scrollbarStyles = getComputedStyle(scrollbar);
			const handleStyles = getComputedStyle(handle);
			return {
				innerWidth: window.innerWidth,
				clientWidth: document.documentElement.clientWidth,
				navbarWidth: navbar.getBoundingClientRect().width,
				scrollbarWidth: scrollbar.getBoundingClientRect().width,
				handleWidth: handle.getBoundingClientRect().width,
				scrollbarZ: Number(scrollbarStyles.zIndex),
				navbarZ: Number(getComputedStyle(navbar).zIndex),
				handleBackground: handleStyles.backgroundColor,
			};
		});
		expect(layout.clientWidth).toBe(layout.innerWidth);
		expect(layout.navbarWidth).toBeCloseTo(layout.innerWidth, 0);
		expect(layout.scrollbarWidth).toBe(16);
		expect(layout.handleWidth).toBe(4);
		expect(layout.scrollbarZ).toBeGreaterThan(layout.navbarZ);
		expect(layout.handleBackground).not.toBe("rgba(0, 0, 0, 0)");

		await page.mouse.move(1200, 100);
		await page.mouse.move(1272, 100);
		await expect
			.poll(() =>
				page
					.locator("body > .os-scrollbar-vertical")
					.evaluate((el) => el.classList.contains("os-scrollbar-visible")),
			)
			.toBe(true);
		const handleBox = await page
			.locator("body > .os-scrollbar-vertical .os-scrollbar-handle")
			.boundingBox();
		if (!handleBox) throw new Error("Expected a draggable scrollbar handle");
		await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + 20);
		await page.mouse.down();
		await page.mouse.move(
			handleBox.x + handleBox.width / 2,
			handleBox.y + 120,
			{ steps: 8 },
		);
		await page.mouse.up();
		await expect
			.poll(() => page.evaluate(() => window.scrollY))
			.toBeGreaterThan(0);
	});
});
