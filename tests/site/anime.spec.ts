import { expect, test } from "@playwright/test";

/**
 * 番剧页功能锁定（pages/anime.astro -> organisms/AnimeSection.svelte，client:visible）。
 * 交互语言与友链/动态页同构：PageHeader 页内大标题（装饰图标）、
 * 官方 Chips 状态筛选原子（单选、再点取消）、筛选状态 URL 同步（?status=）、
 * 本地筛选即时更新，结果分页。
 * 布局偏好独立存储（localStorage `shirone:anime-layout-mode`）：grid 海报网格 / list 横向卡。
 * 数据来自 src/data/anime.ts（经 utils/anime-data.getAnimeList 稳定顺序），
 * 断言基于 Mizuki 迁移数据集（5 条：watching×3/completed/planned，带真实封面与
 * Bilibili 外链）；站点默认语言为 en（siteConfig.lang），文案断言用英文。
 */

const ANIME_COUNT = 5;

test.describe("番剧页", () => {
	test.beforeEach(async ({ page }) => {
		// 卡片级断言跑在确定布局下：预置番剧页独立的 grid 偏好。
		await page.addInitScript(() =>
			localStorage.setItem("shirone:anime-layout-mode", "grid"),
		);
		await page.goto("/anime/");
		await expect(page.locator(".anime-card")).toHaveCount(ANIME_COUNT);
	});

	test("渲染番剧卡片（状态 pill / 评分 / 真实封面 / 进度条）", async ({
		page,
	}) => {
		const first = page.locator(".anime-card").first();
		await expect(first).toHaveAttribute("data-status", "completed");
		await expect(first.locator(".anime-card__title")).toHaveText(
			"Lycoris Recoil",
		);
		// 状态 tonal badge（i18n 文案 + 成对 container 语义色）
		await expect(first.locator(".anime-card__status")).toHaveText("Completed");
		await expect(first.locator(".anime-card__status")).toHaveCSS(
			"background-color",
			/rgb\(/,
		);
		// 评分 scrim badge（封面右上，star + 数字）
		await expect(first.locator(".anime-card__rating")).toContainText("9.8");
		// 迁移数据带真实封面与外链：封面 img + 可点 <a> + 悬停播放层
		await expect(first.locator(".anime-card__cover-img")).toHaveCount(1);
		await expect(first.locator("a.anime-card__cover")).toHaveCount(1);
		await expect(first.locator("a.anime-card__cover")).toHaveAttribute(
			"href",
			/https:\/\/(www\.bilibili\.com\/bangumi\/media\/md28338623|bgm\.tv\/subject\/364450)/,
		);
		await expect(first.locator(".anime-card__play")).toHaveCount(1);
		// completed 卡不渲染进度条；watching 卡渲染 determinate 进度 + watched/total
		await expect(first.locator(".m3-progress--linear")).toHaveCount(0);
		const watching = page
			.locator('.anime-card[data-status="watching"]')
			.first();
		await expect(watching.locator(".anime-card__title")).toHaveText(
			/The Secret of the Magic Girl|Yowamushi Pedal/,
		);
		const wave = watching.locator(".m3-progress--linear.m3-progress--wavy");
		await expect(wave.locator("path")).toHaveAttribute(
			"stroke-linecap",
			"round",
		);
		await expect(wave.locator(".m3-progress__stop")).toBeVisible();
		const gap = await wave.evaluate((el) => {
			const path = el.querySelector("path");
			const track = el.querySelector("line");
			if (!path || !track) throw new Error("Missing wave or track");
			const length = Number.parseFloat(
				path.getAttribute("stroke-dasharray") ?? "",
			);
			const start = -Number(path.getAttribute("stroke-dashoffset"));
			return (
				track.x1.baseVal.value -
				start -
				length -
				Number(path.getAttribute("stroke-width"))
			);
		});
		expect(gap).toBeCloseTo(4);
		await expect(watching.locator(".anime-card__progress-text")).toHaveText(
			"8/12",
		);
		// 元信息行与题材弱标签
		await expect(first.locator(".anime-card__meta")).toHaveText(
			"2022 · A-1 Pictures",
		);
		await expect(first.locator(".anime-card__genre").first()).toHaveText(
			"#Action",
		);
	});

	test("页头与站点统一视觉结构（PageHeader + 状态筛选 chips）", async ({
		page,
	}) => {
		await expect(page.locator(".page-header")).toHaveCount(1);
		await expect(page.locator(".page-header__title")).toHaveText("Anime");
		const section = page.locator(".m3-card.anime-section");
		await expect(section.locator(".page-header__icon svg")).toBeVisible();
		await expect(section.locator(".anime-section__tools")).toBeVisible();
		await expect(section.locator(".anime-list")).toBeVisible();
		// 官方 Chips 原子（filter 形态 + 状态前置图标），只列数据中出现的状态
		const chips = page.locator(
			".anime-section .collection-filters__chips .m3-chip--filter",
		);
		await expect(chips).toHaveCount(3);
		await expect(
			page.locator(".anime-section .collection-filters__count"),
		).toHaveText("5 anime");
	});

	test("单选状态筛选（再点取消恢复全部，aria-pressed 同步 + URL ?status=）", async ({
		page,
	}) => {
		const watchingChip = page.getByRole("button", {
			name: "Watching",
			exact: true,
		});
		await watchingChip.click();
		await expect(watchingChip).toHaveAttribute("aria-pressed", "true");
		await expect(page).toHaveURL(/[?&]status=watching/);
		await expect(page.locator(".anime-card")).toHaveCount(3);
		await expect(
			page.locator(".anime-section .collection-filters__count"),
		).toHaveText("3 anime");
		await watchingChip.click();
		await expect(watchingChip).toHaveAttribute("aria-pressed", "false");
		await expect(page.locator(".anime-card")).toHaveCount(ANIME_COUNT);
		// 取消筛选后 URL 参数移除
		await expect(page).not.toHaveURL(/status=/);
	});

	test("深链恢复筛选（?status=completed）与空态", async ({ page }) => {
		await page.goto("/anime/?status=completed");
		const completedChip = page.getByRole("button", {
			name: "Completed",
			exact: true,
		});
		await expect(completedChip).toHaveAttribute("aria-pressed", "true");
		await expect(page.locator(".anime-card")).toHaveCount(1);
		await expect(page.locator(".anime-card__title")).toHaveText(
			"Lycoris Recoil",
		);
		// 未知状态值 → 空态文案
		await page.goto("/anime/?status=nonsense");
		await expect(page.locator(".anime-section .empty-state")).toBeVisible();
		await expect(page.locator(".anime-section .empty-state")).toContainText(
			"No anime matched your filter",
		);
	});

	test("本地状态筛选立即揭幕，不伪造网络等待", async ({ page }) => {
		await page.getByRole("button", { name: "Planned", exact: true }).click();
		await expect(page.locator(".anime-card")).toHaveCount(1);
		await expect(page.locator(".anime-card__title")).toHaveText(
			"Is the Order a Rabbit?",
		);
		await expect(page.locator(".anime-section .m3-loading")).toHaveCount(0);
	});

	test("grid 布局：海报网格按容器宽度分档列数", async ({ page }) => {
		await expect(page.locator(".anime-list")).toHaveClass(/anime-list--grid/);
		// 主栏受侧栏挤压（1280 视口下内容宽 ≈ 500-600px → 3 列档），列数 ≥ 2
		const columns = await page
			.locator(".anime-list")
			.evaluate(
				(el) => getComputedStyle(el).gridTemplateColumns.split(" ").length,
			);
		expect(columns).toBeGreaterThanOrEqual(2);
	});

	test("窄屏下工具栏和海报网格不超出页面卡片", async ({ page }) => {
		await page.setViewportSize({ width: 360, height: 800 });
		const section = page.locator(".m3-card.anime-section");
		await expect(section).toBeVisible();
		expect(
			await section.evaluate((el) => el.scrollWidth - el.clientWidth),
		).toBeLessThanOrEqual(1);
	});

	test("实时搜索过滤与清除（URL ?q= 同步）", async ({ page }) => {
		const searchInput = page.locator(
			".anime-section .collection-filters__search input",
		);
		await expect(searchInput).toBeVisible();
		await searchInput.fill("Lycoris");
		await expect(page.locator(".anime-card")).toHaveCount(1);
		await expect(page.locator(".anime-card__title")).toHaveText(
			"Lycoris Recoil",
		);
		await expect(page).toHaveURL(/[?&]q=Lycoris/);

		// 清除搜索恢复全部
		const clearBtn = page.locator(
			".anime-section .collection-filters__search button",
		);
		await clearBtn.click();
		await expect(page.locator(".anime-card")).toHaveCount(ANIME_COUNT);
		await expect(page).not.toHaveURL(/q=/);
	});

	test("筛选 URL 更新保留 Swup history state", async ({ page }) => {
		await page.goto("/anime/", { waitUntil: "networkidle" });
		await page.evaluate(() => {
			history.replaceState({ ...history.state, regressionMarker: "kept" }, "");
		});
		await page
			.locator(".anime-section .collection-filters__chips button")
			.first()
			.click();
		await expect
			.poll(() => page.evaluate(() => history.state?.regressionMarker))
			.toBe("kept");
	});

	test("工具栏快捷切换布局（List / Grid 互切与独立状态持久化）", async ({
		page,
	}) => {
		const listBtn = page.locator(
			'.anime-section .m3-button-group__item[aria-label="List"]',
		);
		const gridBtn = page.locator(
			'.anime-section .m3-button-group__item[aria-label="Grid"]',
		);

		// 默认 grid 海报网格
		await expect(page.locator(".anime-list")).toHaveClass(/anime-list--grid/);
		await expect(gridBtn).toHaveAttribute("aria-pressed", "true");

		// 切换到 list 横向卡片
		await listBtn.click();
		await expect(page.locator(".anime-list")).toHaveClass(/anime-list--list/);
		await expect(listBtn).toHaveAttribute("aria-pressed", "true");
		expect(
			await page.evaluate(() =>
				localStorage.getItem("shirone:anime-layout-mode"),
			),
		).toBe("list");

		// 切换回 grid 海报网格
		await gridBtn.click();
		await expect(page.locator(".anime-list")).toHaveClass(/anime-list--grid/);
		await expect(gridBtn).toHaveAttribute("aria-pressed", "true");
		expect(
			await page.evaluate(() =>
				localStorage.getItem("shirone:anime-layout-mode"),
			),
		).toBe("grid");
	});
});

/* 番剧页专属布局形态测试：默认 grid 海报网格 / 切换 list 横向卡片 */
test.describe("番剧页布局形态（独立偏好）", () => {
	test("list 布局：横向卡片（封面固定宽 + 正文铺开）", async ({ page }) => {
		await page.addInitScript(() =>
			localStorage.setItem("shirone:anime-layout-mode", "list"),
		);
		await page.goto("/anime/");
		await expect(page.locator(".anime-card")).toHaveCount(ANIME_COUNT);
		await expect(page.locator(".anime-list")).toHaveClass(/anime-list--list/);
		const first = page.locator(".anime-card").first();
		await expect(first).toHaveCSS("flex-direction", "row");
		// 1280 视口 ≥ 768px 断点 → 11rem 封面（8.5rem 为小屏档）
		await expect(first.locator(".anime-card__cover")).toHaveCSS(
			"width",
			"176px",
		);
		// 正文铺开：标题/描述/进度在同一横排右侧
		await expect(first.locator(".anime-card__body")).toHaveCSS(
			"justify-content",
			"space-between",
		);
	});

	test("默认布局为 grid 海报网格", async ({ page }) => {
		await page.goto("/anime/");
		await expect(page.locator(".anime-card")).toHaveCount(ANIME_COUNT);
		await expect(page.locator(".anime-list")).toHaveClass(/anime-list--grid/);
	});
});
