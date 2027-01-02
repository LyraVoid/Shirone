import { expect, test } from "@playwright/test";

/**
 * 分类/标签索引页锁定（pages/categories.astro + pages/tags.astro，纯 SSR 直出）。
 * 数据来自 utils/content-utils（getCategoryList / getTagList），断言基于默认数据集；
 * 站点默认语言为 en（siteConfig.lang），文案断言用英文。
 */

test("分类栏精确匹配名称，切换后仅当前分类高亮", async ({ page }) => {
	await page.goto("/archive/?category=NoSuchCategory");
	const bar = page.locator("#category-bar");
	await expect(bar.locator(".m3-chip--selected")).toHaveCount(0);
	for (const name of ["Guides", "Examples"]) {
		await bar.getByRole("link", { name, exact: true }).click();
		await expect(
			bar.locator('.m3-chip--selected[aria-current="page"]'),
		).toHaveAccessibleName(name);
		await expect(bar.locator("[aria-current]")).toHaveCount(1);
		const unselected = bar.locator("a:not([aria-current])");
		const adjacent = name === "Guides" ? unselected.last() : unselected.first();
		const inner = name === "Guides" ? "right" : "left";
		await expect(adjacent).toHaveCSS(`border-top-${inner}-radius`, "8px");
		await expect(bar.locator("a.m3-chip").first()).toHaveCSS(
			"border-top-left-radius",
			"20px",
		);
		await expect(bar.locator("a.m3-chip").last()).toHaveCSS(
			"border-top-right-radius",
			"20px",
		);
	}
});

test("分类栏缩窄时露出选中项，滚到边界后放行滚轮", async ({ page }) => {
	await page.goto("/archive/?category=Guides");
	const list = page.locator("#category-bar .category-bar-list");
	await expect(list.locator('[aria-current="page"]')).toBeVisible();
	await list.evaluate((el) => {
		el.style.maxWidth = "140px";
	});
	await expect
		.poll(() =>
			list.evaluate((el) => el.scrollLeft + el.clientWidth - el.scrollWidth),
		)
		.toBeCloseTo(0, 0);
	const wheel = (deltaY: number) =>
		list.evaluate(
			(el, deltaY) =>
				el.dispatchEvent(new WheelEvent("wheel", { deltaY, cancelable: true })),
			deltaY,
		);
	expect(await wheel(120)).toBe(true);
	expect(await wheel(-10000)).toBe(false);
	expect(await wheel(-120)).toBe(true);
});

test.describe("分类索引页 /categories/", () => {
	test.beforeEach(async ({ page }) => {
		await page.goto("/categories/");
	});

	test("渲染页头与全部分类行（规格表：名称 + 计数 + 归档过滤链接）", async ({
		page,
	}) => {
		await expect(page.locator(".page-header__title")).toHaveText("Categories");
		// 页头装饰图标：SSR 直出（astro-icon 构建期内联，非空）
		await expect(page.locator(".page-header__icon svg")).toHaveCount(1);
		await expect(
			page.locator(".page-header__icon svg path").first(),
		).toBeVisible();
		const rows = page.locator(".category-index__row");
		await expect(rows).toHaveCount(3);
		const first = rows.first();
		await expect(first.locator(".category-index__name")).toHaveText("Examples");
		// Cross-checked against the archive view rather than pinned: the category
		// gains posts as features are documented, and this count is the same
		// number `archive-filter.spec.ts` asserts by title.
		await expect(first.locator(".category-index__count")).toHaveText("8");
		await expect(first).toHaveAttribute("href", "/archive/?category=Examples");
		// 行内 MetaIcon 徽标（与 SiteStats 同视觉语言）
		await expect(first.locator(".m3-meta-icon svg")).toHaveCount(1);
		await expect(page.locator("#category-bar-region")).toBeHidden();
		await expect(
			page.locator('widget-layout[data-id="categories"]'),
		).toBeHidden();
		await expect(page.locator('widget-layout[data-id="tags"]')).toBeHidden();
		await expect(page.locator(".expand-btn")).toHaveCount(0);
		await expect(page.locator(".category-index__list")).toHaveCSS(
			"display",
			"grid",
		);
		await expect(page.locator(".category-index__list")).toHaveCSS(
			"grid-template-columns",
			/\d+(\.\d+)?px \d+(\.\d+)?px/,
		);
	});

	test("分类行可跳转到归档页对应过滤", async ({ page }) => {
		await page
			.locator(".category-index__row")
			.filter({ hasText: "Guides" })
			.click();
		await expect(page).toHaveURL(/[?&]category=Guides/);
		await expect(page.locator("#category-bar-region")).toBeVisible();
		await expect(
			page.locator('widget-layout[data-id="categories"]'),
		).toBeVisible();
		await expect(page.locator('widget-layout[data-id="tags"]')).toBeVisible();
	});

	test("移动端分类索引保持单列", async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.reload();
		await expect(page.locator(".category-index__list")).toHaveCSS(
			"grid-template-columns",
			/\d+(\.\d+)?px/,
		);
	});
});

test.describe("标签索引页 /tags/", () => {
	test.beforeEach(async ({ page }) => {
		await page.goto("/tags/");
	});

	test("渲染页头与全部标签 chip（名称 + 计数徽标 + 归档过滤链接）", async ({
		page,
	}) => {
		await expect(page.locator(".page-header__title")).toHaveText("Tags");
		// 页头装饰图标：SSR 直出（astro-icon 构建期内联，非空）
		await expect(page.locator(".page-header__icon svg")).toHaveCount(1);
		await expect(
			page.locator(".page-header__icon svg path").first(),
		).toBeVisible();
		const chips = page.locator(".tag-index__chip");
		await expect(chips).toHaveCount(29);
		const bloggingChip = chips.filter({ hasText: "Blogging" });
		await expect(bloggingChip).toBeVisible();
		await expect(bloggingChip.locator(".tag-index__count")).toHaveText("4");
		await expect(bloggingChip).toHaveAccessibleName("Blogging 4");
		await expect(bloggingChip).toHaveAttribute(
			"href",
			"/archive/?tag=Blogging",
		);
		await expect(page.locator("#category-bar-region")).toBeHidden();
		await expect(
			page.locator('widget-layout[data-id="categories"]'),
		).toBeHidden();
		await expect(page.locator('widget-layout[data-id="tags"]')).toBeHidden();
		await expect(page.locator(".expand-btn")).toHaveCount(0);
	});

	test("标签 chip 可跳转到归档页对应过滤", async ({ page }) => {
		await page.locator(".tag-index__chip").filter({ hasText: "Video" }).click();
		await expect(page).toHaveURL(/[?&]tag=Video/);
	});
});

test.describe("侧栏分类与标签入口", () => {
	test("标签超过展示上限时只显示预览和一个完整索引入口", async ({ page }) => {
		await page.goto("/");
		const tagsWidget = page.locator('widget-layout[data-id="tags"]');
		await expect(tagsWidget.locator(".m3-blog-taglist .m3-chip")).toHaveCount(
			6,
		);
		await expect(tagsWidget.locator(".expand-btn")).toHaveCount(0);
		const indexLink = tagsWidget.locator('.widget-index-link a[href="/tags/"]');
		await expect(indexLink).toHaveCount(1);
		await expect(indexLink).toHaveText(/View all tags/);
		await expect(indexLink).toHaveCSS("justify-content", "center");
		const [widgetBox, linkBox] = await Promise.all([
			tagsWidget.boundingBox(),
			indexLink.boundingBox(),
		]);
		if (!widgetBox || !linkBox) {
			throw new Error("Expected the tag widget and index link to be visible");
		}
		expect(
			Math.abs(
				widgetBox.x + widgetBox.width / 2 - (linkBox.x + linkBox.width / 2),
			),
		).toBeLessThanOrEqual(1);
	});
});
