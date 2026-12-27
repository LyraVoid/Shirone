import { expect, test } from "@playwright/test";

/**
 * FAB 悬浮导航体系测试：
 * - 桌面端 (>= 1024px)：悬浮 TOC 隐藏 (lg:hidden)，返回顶部滚动后显示
 * - 移动端 (< 768px)：悬浮 TOC 显示，点击展开 M3 目录卡片，ESC 键退出，点击标题平滑跳转并关闭
 * - 平板端 (768px ~ 1023px)：悬浮 TOC 正常显示
 * - 零额外负担：评论系统未启用时，页面中不输出评论 FAB 按钮 (#fab-comment-btn)
 */
test.describe("FAB Navigation System", () => {
	for (const [width, height, theme] of [
		[320, 600, "light"],
		[390, 844, "dark"],
	] as const) {
		test(`目录隔离背景、循环焦点并在关闭后归还焦点 ${width} ${theme}`, async ({
			page,
		}) => {
			await page.setViewportSize({ width, height });
			await page.emulateMedia({ reducedMotion: "reduce" });
			await page.addInitScript(
				(mode) => localStorage.setItem("theme", mode),
				theme,
			);
			await page.goto("/posts/guide/", { waitUntil: "networkidle" });
			await page.waitForFunction(
				() =>
					getComputedStyle(document.documentElement)
						.getPropertyValue("--mc-primary")
						.trim() &&
					[
						...document.querySelectorAll<HTMLElement>(".onload-animation"),
					].every(
						(el) => !el.offsetParent || getComputedStyle(el).opacity === "1",
					),
			);
			const trigger = page.locator("#fab-toc-btn button");
			const panel = page.locator("#floating-toc-panel");
			const close = page.locator("#floating-toc-close-btn");
			const links = panel.locator("a");
			await expect(panel).toHaveAttribute("inert", "");
			await trigger.press("Enter");
			await expect(close).toBeFocused();
			await expect(close).toHaveCSS("outline-style", "solid");
			await expect(panel).toHaveAttribute("aria-hidden", "false");
			await expect(trigger).toHaveAttribute("aria-expanded", "true");
			await expect(panel).toHaveCSS("animation-name", "none");
			expect(
				await page.evaluate(() => getComputedStyle(document.body).overflow),
			).toBe("hidden");
			await expect(close).toHaveCSS("width", "48px");
			await expect(links.first()).toHaveCSS("min-height", "48px");
			const box = await panel.boundingBox();
			const triggerBox = await trigger.boundingBox();
			if (!box || !triggerBox) throw new Error("Missing TOC or trigger bounds");
			expect(
				Math.min(box.x, box.y, width - box.x - box.width),
			).toBeGreaterThanOrEqual(12);
			expect(box.y + box.height).toBeLessThan(triggerBox.y);
			await page
				.locator("#fab-reading-btn button")
				.evaluate((el) => el.focus());
			await expect(close).toBeFocused();
			await page.keyboard.press("Shift+Tab");
			await expect(links.last()).toBeFocused();
			await page.keyboard.press("Tab");
			await expect(close).toBeFocused();
			await page.keyboard.press("Tab");
			await expect(links.first()).toBeFocused();
			await page.keyboard.press("Escape");
			await expect(trigger).toBeFocused();
			expect(
				await page.evaluate(() => getComputedStyle(document.body).overflow),
			).not.toBe("hidden");
			await trigger.click();
			await expect(close).toBeFocused();
			await expect
				.poll(() =>
					close.evaluate((el) => getComputedStyle(el, "::before").opacity),
				)
				.toBe("0");
			await close.click();
			await expect(trigger).toBeFocused();
			await trigger.click();
			const home = await page.locator("#fab-home-btn button").boundingBox();
			if (!home) throw new Error("Missing background FAB bounds");
			await page.mouse.click(home.x + 10, home.y + 10);
			await expect(page).toHaveURL(/\/posts\/guide\/$/);
			await expect(trigger).toBeFocused();
			await expect(trigger).toHaveAttribute("aria-expanded", "false");
			await expect(panel).toHaveAttribute("aria-hidden", "true");
			await expect(panel).toHaveAttribute("inert", "");
		});
	}

	test("阅读模式保持段落位置，目录优先处理 Escape", async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto("/posts/guide/", { waitUntil: "networkidle" });
		const heading = page.locator(".markdown-content h2").first();
		await heading.evaluate((el) =>
			window.scrollBy(0, el.getBoundingClientRect().top - 295),
		);
		const entry = page.getByRole("button", {
			name: "Immersive reading",
			exact: true,
		});
		await entry.click();
		await expect(page.locator("#sidebar")).toBeHidden();
		await expect(page.locator("#top-row")).toBeHidden();
		await expect(page.locator("#main-grid")).toHaveCSS("max-width", "768px");
		await expect(page.locator("#reading-exit")).toBeFocused();
		await page.keyboard.press("Shift+Tab");
		await expect(page.locator("#reading-width")).toBeFocused();
		await page.keyboard.press("Space");
		await expect(page.locator("#reading-width")).toHaveAttribute(
			"aria-pressed",
			"true",
		);
		await expect(page.locator("#main-grid")).toHaveCSS("max-width", "1024px");
		await page.locator("#fab-toc-btn button").click();
		await expect(page.locator("#floating-toc-tree a").first()).toBeVisible();
		await page.keyboard.press("Escape");
		await expect(page.locator("#floating-toc-panel")).toBeHidden();
		await expect(page.locator("#fab-toc-btn button")).toBeFocused();
		await expect(page.locator("#reading-exit")).toBeVisible();
		await page.keyboard.press("Escape");
		await expect(entry).toBeFocused();
		await expect(page.locator("#sidebar")).toBeVisible();
		await expect
			.poll(() => heading.evaluate((el) => el.getBoundingClientRect().top))
			.toBeCloseTo(295, -1);
	});

	test("手机连续阅读时保留模式并更新目录，离开文章后恢复布局", async ({
		page,
	}) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto("/", { waitUntil: "networkidle" });
		const entry = page.locator("#fab-reading-btn button");
		await expect(entry).toBeHidden();
		await page.evaluate(() => window.swup?.navigate("/posts/guide/"));
		await entry.click();
		await expect(page.locator("#reading-width")).toBeHidden();
		await page.mouse.wheel(0, 700);
		await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100);
		await expect(page.locator("#reading-exit")).toBeVisible();
		await expect(page.locator("#reading-exit")).toHaveCSS("width", "48px");
		await page.locator("#fab-toc-btn button").click();
		await expect(page.locator("#floating-toc-close-btn")).toBeFocused();
		await page.evaluate(() => window.swup?.navigate("/posts/expressive-code/"));
		await page.waitForURL("**/posts/expressive-code/");
		await expect(page.locator("#floating-toc-panel")).toHaveAttribute(
			"inert",
			"",
		);
		await expect(page.locator("dialog:modal")).toHaveCount(0);
		await expect(page.locator("#floating-toc-tree a").first()).toHaveAttribute(
			"href",
			"#expressive-code",
		);
		await expect(page.locator("#reading-exit")).toBeVisible();
		await page.evaluate(() => window.swup?.navigate("/archive/"));
		await expect(page.locator("body")).not.toHaveAttribute("data-reading");
		await expect(page.locator("#navbar")).toBeVisible();
		await expect(entry).toBeHidden();
	});

	test("桌面切换文章保留宽版阅读", async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto("/posts/guide/", { waitUntil: "networkidle" });
		await page.locator("#fab-reading-btn button").click();
		await page.locator("#reading-width").click();
		await page.locator(".post-nav").first().click();
		await page.waitForURL((url) => url.pathname !== "/posts/guide/");
		await expect(page.locator("#reading-width")).toHaveAttribute(
			"aria-pressed",
			"true",
		);
		await expect(page.locator("#main-grid")).toHaveCSS("max-width", "1024px");
	});
	test("Desktop: Floating TOC is hidden on desktop, BackToTop behaves correctly on scroll", async ({
		page,
	}) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto("/posts/guide/", { waitUntil: "networkidle" });

		// 桌面端悬浮 TOC 必须处于隐藏状态 (lg:hidden)
		const tocBtn = page.locator("#fab-toc-btn");
		await expect(tocBtn).toBeHidden();

		// 默认 commentConfig.enable: false 时，根据零额外负担原则，不渲染评论按钮
		const commentBtn = page.locator("#fab-comment-btn");
		await expect(commentBtn).toHaveCount(0);

		// 初始状态下 BackToTop 不占据布局
		const topBtn = page.locator("#fab-top-btn");
		await expect(topBtn).toBeHidden();

		// 滚动越过 Banner 后 BackToTop 浮现
		await page.evaluate(() => window.scrollTo(0, 800));
		await page.waitForTimeout(300);
		await expect(topBtn).toBeVisible();

		// 点击 BackToTop 返回顶部
		await topBtn.click();
		await page.waitForTimeout(500);
		const scrollY = await page.evaluate(() => window.scrollY);
		expect(scrollY).toBeLessThanOrEqual(50);
	});

	test("Mobile: Floating TOC is visible, opens modal, supports ESC and heading jumps", async ({
		page,
	}) => {
		await page.setViewportSize({ width: 375, height: 667 });
		await page.goto("/posts/guide/", { waitUntil: "networkidle" });

		const tocBtn = page.locator("#fab-toc-btn");
		await expect(tocBtn).toBeVisible();
		const homeBtn = page.locator("#fab-home-btn");
		await expect(homeBtn).toBeVisible();

		// 点击打开 TOC 弹窗
		await tocBtn.click();
		const panel = page.locator("#floating-toc-panel");
		await expect(panel).toHaveClass(/is-open/);

		// 按 Escape 键关闭
		await page.keyboard.press("Escape");
		await expect(panel).not.toHaveClass(/is-open/);

		// 再次打开并点击目录项跳转
		await tocBtn.click();
		await expect(panel).toHaveClass(/is-open/);

		const firstHeadingLink = page.locator("#floating-toc-tree a").first();
		await expect(firstHeadingLink).toBeVisible();
		await firstHeadingLink.click();

		// 点击后自动收起
		await expect(panel).not.toHaveClass(/is-open/);
		await expect(page).toHaveURL(/#1-creating-a-new-post/);
	});

	test("Mobile: Home action stays hidden on the home page", async ({
		page,
	}) => {
		await page.setViewportSize({ width: 375, height: 667 });
		await page.goto("/", { waitUntil: "domcontentloaded" });
		await expect(page.locator("#fab-home-btn")).toBeHidden();
	});

	test("Mobile: controls hide on downward scroll and reset after navigation", async ({
		page,
	}) => {
		await page.setViewportSize({ width: 375, height: 667 });
		await page.goto("/posts/guide/", { waitUntil: "networkidle" });
		const controls = page.locator("#floating-controls");

		await page.evaluate(() => window.scrollTo(0, 800));
		await expect(controls).toHaveClass(/fab-scroll-hidden/);
		await expect(controls).toHaveAttribute("inert", "");
		await expect(controls).toHaveAttribute("aria-hidden", "true");
		await page.evaluate(() => window.scrollBy(0, -120));
		await expect(controls).not.toHaveClass(/fab-scroll-hidden/);
		await expect(controls).not.toHaveAttribute("inert", "");
		await expect(controls).not.toHaveAttribute("aria-hidden", "true");

		await page.evaluate(() => window.scrollTo(0, 900));
		await expect(controls).toHaveClass(/fab-scroll-hidden/);
		await page.evaluate(() => window.swup?.navigate("/posts/expressive-code/"));
		await page.waitForURL("**/posts/expressive-code/");
		await expect(controls).not.toHaveClass(/fab-scroll-hidden/);
	});

	test("Mobile: browser chrome collapse hides controls without a scroll delta", async ({
		page,
	}) => {
		await page.addInitScript(() => {
			class TestVisualViewport extends EventTarget {
				width = 375;
				height = 560;
				offsetTop = 0;
			}
			Object.defineProperty(window, "visualViewport", {
				configurable: true,
				value: new TestVisualViewport(),
			});
		});
		await page.setViewportSize({ width: 375, height: 667 });
		await page.goto("/posts/guide/", { waitUntil: "networkidle" });
		const controls = page.locator("#floating-controls");
		await page.evaluate(() => window.scrollTo(0, 800));
		await page.waitForFunction(() =>
			document
				.getElementById("floating-controls")
				?.classList.contains("fab-scroll-hidden"),
		);
		await page.evaluate(() => window.scrollBy(0, -120));
		await page.waitForFunction(
			() =>
				window.scrollY < 800 &&
				!document
					.getElementById("floating-controls")
					?.classList.contains("fab-scroll-hidden"),
		);
		await expect(controls).not.toHaveClass(/fab-scroll-hidden/);

		await page.evaluate(() => {
			const viewport = window.visualViewport as VisualViewport & {
				height: number;
			};
			viewport.height = 640;
			viewport.dispatchEvent(new Event("resize"));
		});
		await expect(controls).toHaveClass(/fab-scroll-hidden/);
	});

	test("Dark mode: FAB keeps tonal contrast over dark surfaces", async ({
		page,
	}) => {
		await page.setViewportSize({ width: 375, height: 667 });
		await page.addInitScript(() => localStorage.setItem("theme", "dark"));
		await page.goto("/posts/guide/", { waitUntil: "networkidle" });
		await expect(page.locator("html")).toHaveClass(/dark/);

		const colors = await page
			.locator("#fab-toc-btn button")
			.evaluate((button) => {
				const style = getComputedStyle(button);
				const root = getComputedStyle(document.documentElement);
				return {
					background: style.backgroundColor,
					foreground: style.color,
					card: root.getPropertyValue("--card-bg").trim(),
					page: root.getPropertyValue("--page-bg").trim(),
				};
			});

		expect(colors.background).not.toBe(colors.card);
		expect(colors.background).not.toBe(colors.page);
		expect(colors.background).not.toBe(colors.foreground);
	});

	test("Tablet: Floating TOC is visible on tablet viewport", async ({
		page,
	}) => {
		await page.setViewportSize({ width: 820, height: 1180 });
		await page.goto("/posts/guide/", { waitUntil: "networkidle" });

		const tocBtn = page.locator("#fab-toc-btn");
		await expect(tocBtn).toBeVisible();
	});

	test("Mobile: Floating TOC follows Swup article navigation", async ({
		page,
	}) => {
		await page.setViewportSize({ width: 375, height: 667 });
		await page.goto("/posts/guide/", { waitUntil: "networkidle" });
		await page.waitForFunction(() => Boolean(window.swup?.hooks));

		await page.evaluate(() => window.swup?.navigate("/posts/expressive-code/"));
		await page.waitForURL("**/posts/expressive-code/");
		await expect(page.locator("#swup-container")).toHaveAttribute(
			"data-current-page",
			"post",
		);
		await expect(page.locator("#floating-toc-tree a").first()).toHaveAttribute(
			"href",
			"#expressive-code",
		);
	});
});
