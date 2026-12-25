import { expect, test } from "@playwright/test";
import { registerPersistentShellSync } from "./feature-page";

const TOTAL_COUNT = 5;
const MILESTONE_COUNT = 1;

test.describe("时间线页", () => {
	test.beforeEach(async ({ page }) => {
		await page.goto("/timeline/");
		await expect(page.locator(".timeline-card")).toHaveCount(TOTAL_COUNT);
	});

	test("渲染时间线事件与元数据", async ({ page }) => {
		await expect(page.locator("#swup-container")).toHaveAttribute(
			"data-current-page",
			"timeline",
		);
		await expect(page.locator(".page-header__title")).toHaveText("Timeline");
		await expect(page.locator(".timeline-section__count")).toHaveText(
			`${TOTAL_COUNT} milestones`,
		);

		const featuredItem = page.locator(".timeline-card--featured").first();
		await expect(featuredItem).toBeVisible();
		await expect(
			featuredItem.locator(".timeline-card__featured"),
		).toBeVisible();
		const surfaces = await page
			.locator(".timeline-card__body")
			.evaluateAll((cards) =>
				cards.map((card) => {
					const { backgroundColor, borderRadius, borderTopWidth } =
						getComputedStyle(card);
					return { backgroundColor, borderRadius, borderTopWidth };
				}),
			);
		expect(surfaces[0].backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
		expect(surfaces[0].borderRadius).not.toBe("0px");
		expect(surfaces[0].borderTopWidth).toBe("1px");
		expect(surfaces).toEqual(Array(TOTAL_COUNT).fill(surfaces[0]));
		await expect(featuredItem.locator(".timeline-card__title")).toContainText(
			"Shirone Theme M3E Major Architecture Upgrade",
		);
	});

	test("分类 chips 可筛选并再次点击恢复全部", async ({ page }) => {
		const milestoneChip = page.getByRole("button", {
			name: "Milestones",
			exact: true,
		});
		await milestoneChip.click();
		await expect(milestoneChip).toHaveAttribute("aria-pressed", "true");
		await expect(page.locator(".timeline-card")).toHaveCount(MILESTONE_COUNT);

		await milestoneChip.click();
		await expect(milestoneChip).toHaveAttribute("aria-pressed", "false");
		await expect(page.locator(".timeline-card")).toHaveCount(TOTAL_COUNT);
	});

	test("侧栏页面过滤与直接加载导航高亮正确", async ({ page }) => {
		await expect(
			page.locator('widget-layout[data-id="categories"]'),
		).toBeVisible();
		await expect(page.locator('widget-layout[data-id="tags"]')).toBeVisible();
		await expect(
			page.locator('[data-nav-key="timeline"]').first(),
		).toHaveAttribute("aria-current", "page");
	});
});

test.describe("时间线页 Swup 导航", () => {
	test.use({ viewport: { width: 1280, height: 900 } });

	registerPersistentShellSync("从持久顶栏进入后同步页面、导航与侧栏状态", {
		key: "timeline",
		fromPath: "/skills/",
		toPath: /\/timeline\/$/,
		cardSelector: "timeline-card",
		cardCount: TOTAL_COUNT,
	});
});
