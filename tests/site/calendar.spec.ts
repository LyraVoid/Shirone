import { expect, test } from "@playwright/test";

/**
 * 侧栏日历 widget 回归：
 * - 渲染：单月网格 7 列、今天 aria-current、有文日填色标记；
 * - 切月与回今天；
 * - 点击有文日展开/收起当日文章（collapse，列表为文章链接）；
 * - reduced-motion 瞬切。
 * 站点 demo 数据：2024-05-01 有文章（markdown-extended），其余月份无文，
 * 因此「切到 2024-05」既验证切月也验证有文日标记。
 */
test.describe("sidebar calendar widget", () => {
	test.use({ viewport: { width: 1280, height: 900 } });

	test("Gregorian locales keep the ISO calendar title and day labels aligned", async ({
		page,
	}) => {
		await page.goto("/");
		await page.evaluate(async () => {
			const { mountCalendarProbe } = await import(
				"/tests/site/fixtures/component-probes.ts"
			);
			for (const [id, locale] of [
				["calendar-probe-fa", "fa-IR"],
				["calendar-probe-ar", "ar-EG"],
			] as const) {
				const host = document.createElement("div");
				host.id = id;
				document.body.append(host);
				mountCalendarProbe(host, locale);
			}
		});

		const today = await page.evaluate(() => ({
			year: String(new Date().getFullYear()),
			day: String(new Date().getDate()),
		}));
		for (const id of ["calendar-probe-fa", "calendar-probe-ar"]) {
			const probe = page.locator(`#${id}`);
			await expect(probe.locator(".m3-calendar__title")).toContainText(
				today.year,
			);
			const todayLabel = await probe
				.locator('.m3-calendar__day[aria-current="date"]')
				.getAttribute("aria-label");
			expect(todayLabel).toContain(today.day);
			expect(todayLabel).toContain(today.year);
			expect(todayLabel).not.toMatch(/[٠-٩۰-۹]/);
		}
	});

	async function openHome(page: import("@playwright/test").Page) {
		await page.goto("/", { waitUntil: "networkidle" });
		await calendar(page).scrollIntoViewIfNeeded();
		// 文章数据在水合后拉取（/widget-data/calendar.json），等它就绪再断言
		await expect(
			calendar(page).locator('.m3-calendar[data-calendar-state="ready"]'),
		).toBeVisible();
		await page.waitForTimeout(800);
	}

	function calendar(page: import("@playwright/test").Page) {
		return page.locator('widget-layout[data-id="calendar"]');
	}

	function prevBtn(page: import("@playwright/test").Page) {
		return calendar(page).locator('[aria-label="Previous month"]');
	}

	function title(page: import("@playwright/test").Page) {
		return calendar(page).locator(".m3-calendar__title");
	}

	/** 连点 prev 切到目标标题（如 "May 2024"） */
	async function gotoMonth(
		page: import("@playwright/test").Page,
		target: string,
		maxClicks = 40,
	) {
		for (let i = 0; i < maxClicks; i++) {
			if ((await title(page).textContent())?.trim() === target) return;
			await prevBtn(page).click();
			await page.waitForTimeout(30);
		}
		throw new Error(`month ${target} not reached`);
	}

	test("loads post data from one shared file instead of the page HTML", async ({
		page,
	}) => {
		const dataRequests: string[] = [];
		page.on("request", (request) => {
			if (request.url().includes("/widget-data/calendar.json")) {
				dataRequests.push(request.url());
			}
		});
		const response = await page.goto("/", { waitUntil: "networkidle" });
		// 页面 HTML 不再携带全站文章列表：日历岛屿的 props 里只有数据地址，
		// 没有任何一篇文章的地址（按数据文件的内容断言，不依赖 prop 的名字）。
		const html = (await response?.text()) ?? "";
		const island =
			html.match(/<astro-island\b[^>]*CalendarView[^>]*>/)?.[0] ?? "";
		expect(island).toContain("/widget-data/calendar.json");
		const data = (await (
			await page.request.get("/widget-data/calendar.json")
		).json()) as { postsByDate: Record<string, { url: string }[]> };
		const postUrls = Object.values(data.postsByDate).flatMap((posts) =>
			posts.map((post) => post.url),
		);
		expect(postUrls.length).toBeGreaterThan(0);
		for (const postUrl of postUrls) expect(island).not.toContain(postUrl);

		await calendar(page).scrollIntoViewIfNeeded();
		await expect(
			calendar(page).locator('.m3-calendar[data-calendar-state="ready"]'),
		).toBeVisible();
		expect(dataRequests).toHaveLength(1);
	});

	test("disables month navigation until the post data has arrived", async ({
		page,
	}) => {
		let release: () => void = () => {};
		const held = new Promise<void>((resolve) => {
			release = resolve;
		});
		await page.route("**/widget-data/calendar.json", async (route) => {
			await held;
			await route.continue();
		});
		await page.goto("/");
		await calendar(page).scrollIntoViewIfNeeded();
		await expect(
			calendar(page).locator('.m3-calendar[data-calendar-state="loading"]'),
		).toBeVisible();
		const nextBtn = calendar(page).locator('[aria-label="Next month"]');
		await expect(prevBtn(page)).toBeDisabled();
		await expect(nextBtn).toBeDisabled();

		release();
		await expect(
			calendar(page).locator('.m3-calendar[data-calendar-state="ready"]'),
		).toBeVisible();
		// 示例数据：当前月之后没有有文月，之前有
		await expect(prevBtn(page)).toBeEnabled();
		await expect(nextBtn).toBeDisabled();
	});

	test("stops waiting for a data file that never answers", async ({ page }) => {
		await page.clock.install();
		// Never fulfilled: the request stays pending for the whole test.
		await page.route("**/widget-data/calendar.json", () => {});
		await page.goto("/");
		await calendar(page).scrollIntoViewIfNeeded();
		await expect(
			calendar(page).locator('.m3-calendar[data-calendar-state="loading"]'),
		).toBeVisible();
		await expect(prevBtn(page)).toBeDisabled();

		// 超时后按失败处理：按钮解除禁用，退化为逐月切换
		await page.clock.fastForward(9000);
		await expect(
			calendar(page).locator('.m3-calendar[data-calendar-state="error"]'),
		).toBeVisible();
		const initial = (await title(page).textContent())?.trim();
		await prevBtn(page).click();
		await expect(title(page)).not.toHaveText(initial ?? "");
		await page.unrouteAll({ behavior: "ignoreErrors" });
	});

	test("keeps the month grid usable when the data file cannot be loaded", async ({
		page,
	}) => {
		await page.route("**/widget-data/calendar.json", (route) => route.abort());
		await page.goto("/", { waitUntil: "networkidle" });
		await calendar(page).scrollIntoViewIfNeeded();
		await expect(
			calendar(page).locator('.m3-calendar[data-calendar-state="error"]'),
		).toBeVisible();

		// 没有数据：无有文日标记，切月退化为逐月，网格与回今天照常
		await expect(
			calendar(page).locator(".m3-calendar__day--has-posts"),
		).toHaveCount(0);
		const initial = (await title(page).textContent())?.trim();
		await prevBtn(page).click();
		await expect(title(page)).not.toHaveText(initial ?? "");
		await title(page).click();
		await expect(title(page)).toHaveText(initial ?? "");
	});

	test("renders month grid with today highlighted", async ({ page }) => {
		await openHome(page);

		await expect(title(page)).toBeVisible();
		// 日格数量对齐当前月份总天数
		const today = new Date();
		const daysInCurrentMonth = new Date(
			today.getFullYear(),
			today.getMonth() + 1,
			0,
		).getDate();
		await expect(calendar(page).locator(".m3-calendar__day")).toHaveCount(
			daysInCurrentMonth,
		);
		// 今天：aria-current="date"
		await expect(
			calendar(page).locator(".m3-calendar__day--today"),
		).toHaveAttribute("aria-current", "date");
		const current = calendar(page).locator('[aria-current="date"]');
		await expect(current).toHaveCSS("opacity", "1");
		await expect(current).not.toHaveCSS("box-shadow", "none");
	});

	test("年度概览按发文年份筛选，可直达月份并保留选中日", async ({ page }) => {
		await openHome(page);
		const widget = calendar(page);
		const overview = widget
			.locator(".widget-layout__header")
			.getByRole("button", { name: "Year overview" });
		await overview.click();
		await widget.getByRole("button", { name: "2024" }).click();
		await expect(widget.locator(".m3-calendar__months button")).toHaveCount(12);
		await expect(
			widget.getByRole("button", { name: "Jan 2024" }),
		).toBeDisabled();
		await widget.getByRole("button", { name: "May 2024" }).click();
		await expect(title(page)).toHaveText("May 2024");
		await expect(overview).toBeFocused();
		await widget.locator(".m3-calendar__day--has-posts").first().click();
		await overview.click();
		await overview.click();
		await expect(widget.locator(".m3-calendar__post a").first()).toBeVisible();
	});

	test("navigates months and returns to today via title", async ({ page }) => {
		await openHome(page);

		const initial = (await title(page).textContent())?.trim();
		await prevBtn(page).click();
		await page.waitForTimeout(300);
		expect((await title(page).textContent())?.trim()).not.toBe(initial);
		// 非当前月：标题可点击回今天
		await title(page).click();
		await page.waitForTimeout(300);
		expect((await title(page).textContent())?.trim()).toBe(initial);
	});

	test("prev/next skip empty months and disable at boundaries", async ({
		page,
	}) => {
		await openHome(page);

		// 当前月无文：一次 prev 直达最近有文月（2026-12）
		await prevBtn(page).click();
		await page.waitForTimeout(300);
		expect((await title(page).textContent())?.trim()).toBe("December 2026");
		// 2026-12 之后无有文月：next 禁用
		await expect(
			calendar(page).locator('[aria-label="Next month"]'),
		).toBeDisabled();

		// 继续 prev：2026-08 → 2026-07 → 2024-05 → 2024-04 → 2023-10 → 2023-08 → 2022-07
		for (const expected of [
			"August 2026",
			"July 2026",
			"May 2024",
			"April 2024",
			"October 2023",
			"August 2023",
			"July 2022",
		]) {
			await prevBtn(page).click();
			await page.waitForTimeout(250);
			expect((await title(page).textContent())?.trim()).toBe(expected);
		}
		// 最早有文月：prev 禁用
		await expect(
			calendar(page).locator('[aria-label="Previous month"]'),
		).toBeDisabled();
	});

	test("expands and collapses post list on post-day click", async ({
		page,
	}) => {
		await openHome(page);
		await gotoMonth(page, "May 2024");

		const postDay = calendar(page)
			.locator(".m3-calendar__day--has-posts")
			.first();
		await expect(postDay).toBeVisible();
		await expect(postDay).toHaveAttribute(
			"aria-label",
			"1, Wednesday, May 1, 2024, 1 post",
		);

		// 展开：panel 高度 > 0，文章链接出现
		await postDay.click();
		await expect(postDay).toHaveAttribute("aria-expanded", "true");
		await expect(
			calendar(page).locator(".m3-calendar__post a"),
		).toHaveAttribute("href", "/posts/markdown-extended/");
		await page.waitForTimeout(400);
		const openHeight = await calendar(page)
			.locator(".m3-calendar__panel")
			.evaluate((el) => el.getBoundingClientRect().height);
		expect(openHeight).toBeGreaterThan(0);

		// 收起：panel 归零
		await postDay.click();
		await expect(postDay).toHaveAttribute("aria-expanded", "false");
		await page.waitForTimeout(400);
		const closedHeight = await calendar(page)
			.locator(".m3-calendar__panel")
			.evaluate((el) => el.getBoundingClientRect().height);
		expect(closedHeight).toBeLessThanOrEqual(4); // 顶部 padding 4px 残留
	});

	test("uses the localized plural post count in day accessible names", async ({
		page,
	}) => {
		await openHome(page);
		await gotoMonth(page, "August 2026");

		const postDay = calendar(page).getByRole("button", {
			name: "28, Friday, August 28, 2026, 6 posts",
		});
		await expect(postDay).toBeVisible();
	});

	test("reduced motion toggles instantly", async ({ page }) => {
		await page.emulateMedia({ reducedMotion: "reduce" });
		await openHome(page);
		await gotoMonth(page, "May 2024");

		const postDay = calendar(page)
			.locator(".m3-calendar__day--has-posts")
			.first();
		await postDay.click();
		// 瞬切：无 240ms 高度过渡等待，文章立即可见
		await expect(calendar(page).locator(".m3-calendar__post a")).toHaveCount(1);
	});
});
