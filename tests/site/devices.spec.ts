import { expect, test } from "@playwright/test";
import { registerPersistentShellSync } from "./feature-page";

const DEVICE_COUNT = 5;

test.describe("设备展示页", () => {
	test.beforeEach(async ({ page }) => {
		await page.goto("/devices/");
		await expect(page.locator(".device-card")).toHaveCount(DEVICE_COUNT);
	});

	test("渲染页面标题、设备卡片与状态/规格信息", async ({ page }) => {
		await expect(page.locator("#swup-container")).toHaveAttribute(
			"data-current-page",
			"devices",
		);
		await expect(page.locator(".page-header__title")).toHaveText("My Devices");
		await expect(page.locator(".collection-filters__count")).toHaveText(
			"5 devices",
		);

		const macbook = page.locator('[data-device="macbook-pro-16"]');
		await expect(macbook.locator("h2")).toHaveText('MacBook Pro 16"');
		await expect(macbook.locator(".device-card__brand")).toHaveText("Apple");
		await expect(macbook.locator('[data-status="active"]')).toContainText(
			"Active",
		);
		const specs = macbook.locator(".device-card__footer .device-card__specs");
		await expect(specs).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
		await expect(specs).toContainText("M3 Max / 64GB / 2TB");
		await expect(macbook).toHaveClass(/device-card--featured/);
		await expect(
			macbook.locator('.collection-card__subtitle [data-status="active"]'),
		).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
		await expect(macbook.locator(".device-card__featured svg")).toBeVisible();
		await expect(
			macbook.getByRole("link", { name: "View details" }),
		).toHaveAttribute("href", "https://www.apple.com/macbook-pro/");

		// 无图片设备：渲染图标瓷砖形态（不渲染媒体区）
		const iphone = page.locator('[data-device="iphone-16-pro"]');
		await expect(iphone.locator(".device-card__icon")).toBeVisible();
		await expect(iphone.locator(".device-card__media")).toHaveCount(0);

		// 备用状态（backup）正确渲染
		const ipad = page.locator('[data-device="ipad-pro-11"]');
		await expect(ipad.locator('[data-status="backup"]')).toContainText(
			"Backup",
		);
	});

	test("直接加载时导航高亮与侧栏页面过滤正确", async ({ page }) => {
		await expect(
			page.locator('[data-nav-key="devices"]').first(),
		).toHaveAttribute("aria-current", "page");
		await expect(
			page.locator('widget-layout[data-id="categories"]'),
		).toBeVisible();
		await expect(page.locator('widget-layout[data-id="tags"]')).toBeVisible();
	});

	test("场景分类筛选同步剩余设备与计数（含 LoadingIndicator 过渡）", async ({
		page,
	}) => {
		await page
			.getByRole("button", { name: "Mobile & EDC", exact: true })
			.click();
		await expect(
			page.locator(".devices-section__loading .m3-loading--contained"),
		).toBeVisible();
		await expect(page.locator(".device-card")).toHaveCount(2);
		await expect(page.locator(".collection-filters__count")).toHaveText(
			"2 devices",
		);
		await expect(page.locator('[data-device="iphone-16-pro"]')).toBeVisible();
		await expect(page.locator('[data-device="ipad-pro-11"]')).toBeVisible();
		await expect(page.locator('[data-device="macbook-pro-16"]')).toHaveCount(0);
		await expect(page.locator(".devices-section__loading")).toHaveCount(0);

		// 再次点击已选分类取消筛选，恢复全部
		await page
			.getByRole("button", { name: "Mobile & EDC", exact: true })
			.click();
		await expect(page.locator(".device-card")).toHaveCount(DEVICE_COUNT);
	});

	test("搜索无结果时展示空状态反馈", async ({ page }) => {
		const searchInput = page.locator(".collection-filters__search input");
		await searchInput.fill("Unknown9999");
		await expect(page.locator(".device-card")).toHaveCount(0);
		await expect(page.locator(".devices-section__empty")).toContainText(
			"No devices matched your filters",
		);
	});

	test("实时搜索过滤与清除（URL ?q= 同步）", async ({ page }) => {
		const searchInput = page.locator(".collection-filters__search input");
		await expect(searchInput).toBeVisible();
		await searchInput.fill("MacBook");
		await expect(page.locator(".device-card")).toHaveCount(1);
		await expect(page.locator('[data-device="macbook-pro-16"]')).toBeVisible();
		await expect(page).toHaveURL(/[?&]q=MacBook/);

		// 清除搜索恢复全部
		const clearBtn = page.locator(".collection-filters__search button");
		await clearBtn.click();
		await expect(page.locator(".device-card")).toHaveCount(DEVICE_COUNT);
		await expect(page).not.toHaveURL(/q=/);
	});

	test("URL 参数刷新后恢复筛选状态", async ({ page }) => {
		await page
			.getByRole("button", { name: "Audio & Visual", exact: true })
			.click();
		await expect(page).toHaveURL(/[?&]category=audio/);
		await expect(page.locator(".device-card")).toHaveCount(1);
		await expect(page.locator('[data-device="sony-wh1000xm5"]')).toBeVisible();

		// 刷新后恢复同一次筛选
		await page.reload();
		await expect(page.locator(".device-card")).toHaveCount(1);
		await expect(page.locator('[data-device="sony-wh1000xm5"]')).toBeVisible();
		await expect(
			page.getByRole("button", { name: "Audio & Visual", exact: true }),
		).toHaveAttribute("aria-pressed", "true");
	});

	// 与 projects.spec.ts 同因：≥md 网格把 16px 行距烘焙进 span
	// （grid-auto-rows: 8px + row-gap: 0），单列时不写 span 就会重叠。
	test("窄桌面单列下卡片不重叠", async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 900 });
		const cards = page.locator(".device-card");

		await expect
			.poll(() =>
				page
					.locator(".devices-section__grid")
					.evaluate(
						(element) =>
							getComputedStyle(element)
								.gridTemplateColumns.split(" ")
								.filter(Boolean).length,
					),
			)
			.toBe(1);

		await expect
			.poll(() =>
				page
					.locator(".devices-section__grid")
					.evaluate((element) => getComputedStyle(element).gridAutoRows),
			)
			.not.toBe("auto");

		await expect
			.poll(() =>
				cards.evaluateAll((elements) =>
					elements.every(
						(element) => (element as HTMLElement).style.gridRowEnd !== "",
					),
				),
			)
			.toBe(true);

		const boxes = await cards.evaluateAll((elements) =>
			elements.map((element) => {
				const rect = element.getBoundingClientRect();
				return { top: rect.top, bottom: rect.bottom };
			}),
		);
		for (let index = 1; index < boxes.length; index += 1) {
			expect(
				boxes[index].top,
				`第 ${index + 1} 张卡片叠到了第 ${index} 张上`,
			).toBeGreaterThanOrEqual(boxes[index - 1].bottom);
		}
	});
});

test.describe("设备展示页 Swup 导航", () => {
	test.use({ viewport: { width: 1280, height: 900 } });

	registerPersistentShellSync("从持久顶栏进入后同步页面、导航与侧栏状态", {
		key: "devices",
		fromPath: "/skills/",
		toPath: /\/devices\/$/,
		cardSelector: "device-card",
		cardCount: DEVICE_COUNT,
	});
});
