import { expect, type Locator, type Page, test } from "@playwright/test";

const GITHUB_MOCK = {
	description: "A static blog template built with Astro.",
	language: "TypeScript",
	stargazers_count: 4860,
	forks_count: 1243,
	owner: {
		avatar_url:
			"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><rect width='24' height='24' rx='12' fill='%236366f1'/></svg>",
	},
	license: { spdx_id: "MIT" },
};

async function applyTheme(page: Page, theme: string) {
	await page.evaluate((value) => localStorage.setItem("theme", value), theme);
	await page.reload();
	await expect(page.locator("html")).toHaveClass(
		theme === "dark" ? /\bdark\b/ : /^(?!.*\bdark\b)/,
	);
	await page.waitForFunction(() =>
		getComputedStyle(document.documentElement)
			.getPropertyValue("--mc-primary")
			.startsWith("#"),
	);
}

/** WCAG contrast ratio between an element's background and its card's. */
async function contrastWithCard(locator: Locator) {
	await locator.scrollIntoViewIfNeeded();
	return locator.evaluate(async (element) => {
		const card = element.closest(".m3-card");
		if (!card) throw new Error("The element must sit on a card");
		await Promise.all(
			[...element.getAnimations(), ...card.getAnimations()].map((animation) =>
				animation.finished.catch(() => undefined),
			),
		);
		const context = document
			.createElement("canvas")
			.getContext("2d", { willReadFrequently: true });
		if (!context) throw new Error("Canvas 2D is unavailable");
		const luminance = (color: string) => {
			context.clearRect(0, 0, 1, 1);
			context.fillStyle = color;
			context.fillRect(0, 0, 1, 1);
			const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].map(
				(channel) => {
					const value = channel / 255;
					return value <= 0.04045
						? value / 12.92
						: ((value + 0.055) / 1.055) ** 2.4;
				},
			);
			return 0.2126 * r + 0.7152 * g + 0.0722 * b;
		};
		const [fill, host] = [element, card].map((node) =>
			luminance(getComputedStyle(node).backgroundColor),
		);
		return (Math.max(fill, host) + 0.05) / (Math.min(fill, host) + 0.05);
	});
}

test.describe("MDX Support and M3E Integration", () => {
	test.use({ viewport: { width: 1280, height: 900 } });

	test.beforeEach(async ({ page }) => {
		await page.route("https://api.github.com/**", (route) =>
			route.fulfill({
				status: 200,
				contentType: "application/json",
				body: JSON.stringify(GITHUB_MOCK),
			}),
		);
	});

	test("direct navigation renders MDX article with metadata, TOC and M3E components", async ({
		page,
	}) => {
		await page.goto("/posts/mdx-showcase/", { waitUntil: "networkidle" });
		await page.waitForTimeout(600);

		// 验证标题与元数据
		// `#post-container` no longer exists; the article body is wrapped in
		// `#content-wrapper`.
		const title = page.locator(
			"#content-wrapper [data-pagefind-meta='title']",
		);
		await expect(title).toContainText(
			"MDX Integration and M3E Atomic Components",
		);

		// 验证 M3E 展示型组件（纯 SSR 输出）
		const filledCards = page.locator(".m3-card.m3-card--filled");
		await expect(filledCards.first()).toBeVisible();

		const accentBars = page.locator(".m3-accent-bar");
		await expect(accentBars.first()).toBeVisible();

		const badges = page.locator(".m3-badge");
		await expect(badges.first()).toBeVisible();

		const skeletons = page.locator(".m3-skeleton");
		await expect(skeletons.first()).toBeVisible();

		// 验证 Svelte 5 客户端水合岛（交互型与反馈原子）
		const buttons = page.locator("#swup-container .m3-button");
		await expect(buttons.first()).toBeVisible();

		const loadingIndicators = page.locator(".m3-loading");
		await expect(loadingIndicators.first()).toBeVisible();

		const chips = page.locator(".m3-chip");
		await expect(chips.first()).toBeVisible();

		const segmentedButtons = page.locator(".m3-segmented");
		await expect(segmentedButtons.first()).toBeVisible();

		const checkboxes = page.locator(".m3-checkbox");
		await expect(checkboxes.first()).toBeVisible();

		const textFields = page.locator(".m3-text-field");
		await expect(textFields.first()).toBeVisible();

		const switchInput = page
			.locator("#swup-container .m3-switch__input")
			.first();
		await switchInput.scrollIntoViewIfNeeded();
		await page.waitForTimeout(300);
		await expect(switchInput).toBeVisible();
		await expect(switchInput).toBeChecked();

		// 测试开关交互
		await switchInput.click({ force: true });
		await expect(switchInput).not.toBeChecked();

		// 验证进度指示器
		const progress = page.locator(".m3-progress");
		await expect(progress.first()).toBeVisible();

		// 验证 Markdown 扩展指令（Admonition, KaTeX）
		const admonition = page.locator(".admonition");
		await expect(admonition.first()).toBeVisible();

		const githubCard = page.locator(".card-github").first();
		await expect(githubCard).toHaveCSS("display", "block");
		await expect(githubCard).toHaveCSS("text-decoration-line", "none");

		const katex = page.locator(".katex");
		await expect(katex.first()).toBeVisible();

		const mermaid = page.locator(".markdown-mermaid");
		await expect(mermaid).toHaveAttribute("data-mermaid-state", "ready", {
			timeout: 10_000,
		});
		await expect(mermaid.locator("[data-mermaid-svg]")).toHaveCount(1);
	});

	test("Swup client-side navigation smoothly loads MDX post and hydrates islands", async ({
		page,
	}) => {
		// 该文章已不在首页列表里；/archive/ 是唯一稳定列出它的入口。
		await page.goto("/archive/", { waitUntil: "networkidle" });
		await page.waitForTimeout(500);

		// 点击跳转到 MDX 演示文章
		const mdxPostLink = page.locator('a[href*="/posts/mdx-showcase/"]').first();
		await expect(mdxPostLink).toBeVisible();
		await mdxPostLink.click();

		// 等待 Swup 页面过渡完成并进入文章页
		await expect(page).toHaveURL(/\/posts\/mdx-showcase\/?/);
		await page.waitForTimeout(600);

		// 验证文章正文与水合状态
		const switchInput = page
			.locator("#swup-container .m3-switch__input")
			.first();
		await switchInput.scrollIntoViewIfNeeded();
		await page.waitForTimeout(400);
		await expect(switchInput).toBeVisible();
		await expect(switchInput).toBeChecked();

		await switchInput.click({ force: true });
		await expect(switchInput).not.toBeChecked();
	});

	test("markdown details stay within the reading column on narrow screens", async ({
		page,
	}) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto("/posts/mdx-showcase/", { waitUntil: "networkidle" });
		await page.waitForFunction(
			() =>
				getComputedStyle(document.documentElement)
					.getPropertyValue("--mc-primary")
					.trim().length > 0,
		);

		const markdown = page.locator(".custom-md").first();
		await markdown.evaluate((root) => {
			const fixture = document.createElement("div");
			fixture.dataset.markdownDetailFixture = "true";
			fixture.style.width = "15rem";

			const paragraph = document.createElement("p");
			const link = document.createElement("a");
			link.href = "#responsive-link";
			link.textContent = `https://example.com/${"unbroken-segment-".repeat(12)}`;
			paragraph.append(link);

			const image = document.createElement("img");
			image.alt = "Responsive test fixture";
			image.width = 1200;
			image.height = 400;
			image.src =
				"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1200' height='400'/%3E";

			fixture.append(paragraph, image);
			root.prepend(fixture);
		});

		const fixture = page.locator("[data-markdown-detail-fixture]");
		const longLink = fixture.locator("a");
		await expect(longLink).toHaveCSS("display", "inline");
		const linkLineCount = await longLink.evaluate(
			(element) => element.getClientRects().length,
		);
		expect(linkLineCount).toBeGreaterThan(1);

		const image = fixture.locator("img");
		await expect(image).toHaveCSS("display", "block");
		await expect(image).toHaveCSS("max-width", "100%");
		const imageFits = await image.evaluate(
			(element) =>
				element.getBoundingClientRect().width <=
				(element.parentElement?.getBoundingClientRect().width ?? 0),
		);
		expect(imageFits).toBe(true);

		const nestedTocItem = page
			.locator('.m3-blog-toc__item[data-toc-depth="3"]')
			.first();
		await expect(nestedTocItem).toHaveCSS("padding-left", "24px");
		await expect(nestedTocItem).toHaveCSS("margin-left", "0px");

		const tableScroller = page.locator(".markdown-table-scroll").first();
		await expect(tableScroller).toHaveAttribute("tabindex", "0");
		await expect(tableScroller.locator("table")).toHaveCSS("margin-top", "0px");
		await expect(tableScroller.locator("th").first()).toHaveCSS(
			"padding-left",
			"16px",
		);
		await expect(tableScroller.locator("td").first()).toHaveCSS(
			"padding-left",
			"16px",
		);
		const tableScrollsHorizontally = await tableScroller.evaluate(
			(element) => element.scrollWidth > element.clientWidth,
		);
		expect(tableScrollsHorizontally).toBe(true);
		await tableScroller.focus();
		await page.keyboard.press("ArrowRight");
		await expect
			.poll(() => tableScroller.evaluate((element) => element.scrollLeft))
			.toBeGreaterThan(0);

		const formula = page.locator(".katex-display").first();
		await formula.scrollIntoViewIfNeeded();
		const formulaContainer = page
			.locator(".katex-display-container:has(.katex-display)")
			.first();
		await expect(formulaContainer).toBeAttached();
		await expect(formulaContainer).toHaveCSS("max-width", /.+/);
		const formulaFits = await formulaContainer.evaluate(
			(element) =>
				element.getBoundingClientRect().right <=
				(element.parentElement?.getBoundingClientRect().right ?? 0) + 1,
		);
		expect(formulaFits).toBe(true);

		const githubCard = page.locator(".card-github").first();
		await expect(githubCard).not.toHaveClass(/fetch-waiting/);
		await expect(githubCard).toHaveClass(/m3-state-layer/);
		await expect(githubCard).toHaveCSS("border-top-width", "0px");
		const githubCardSurface = await githubCard.evaluate((element) => ({
			background: getComputedStyle(element).backgroundColor,
			token: getComputedStyle(document.documentElement)
				.getPropertyValue("--license-block-bg")
				.trim(),
		}));
		expect(githubCardSurface.background.replaceAll(" ", "")).toBe(
			githubCardSurface.token.replaceAll(" ", ""),
		);
		await expect(githubCard).toHaveCSS("scale", "none");
		await githubCard.hover();
		await expect
			.poll(() =>
				githubCard.evaluate((element) => getComputedStyle(element).boxShadow),
			)
			.not.toBe("none");
	});

	test("does not render an expand action for a table that fits", async ({
		page,
	}) => {
		await page.goto("/posts/mdx-showcase/", { waitUntil: "domcontentloaded" });
		await expect(page.locator(".custom-md")).toBeVisible();

		await page.evaluate(async () => {
			const host = document.createElement("div");
			host.id = "narrow-table-fixture";
			host.innerHTML = `
				<div class="markdown-table-scroll" tabindex="0">
					<table>
						<thead><tr><th>Key</th><th>Value</th></tr></thead>
						<tbody><tr><td>theme</td><td>auto</td></tr></tbody>
					</table>
				</div>
			`;
			document.querySelector(".custom-md")?.append(host);
			const { initMarkdownTablePreviews } = await import(
				"/src/utils/markdown-table-preview.ts"
			);
			initMarkdownTablePreviews(document);
		});

		const fixture = page.locator("#narrow-table-fixture");
		await expect(fixture.locator(".markdown-table-preview")).toHaveCount(1);
		await page.waitForFunction(() => {
			const scroller = document.querySelector<HTMLElement>(
				"#narrow-table-fixture .markdown-table-scroll",
			);
			return (
				scroller !== null &&
				scroller.clientWidth > 0 &&
				scroller.scrollWidth <= scroller.clientWidth
			);
		});
		await page.evaluate(
			() =>
				new Promise((resolve) =>
					requestAnimationFrame(() => requestAnimationFrame(resolve)),
				),
		);
		await expect(
			fixture.locator(".m3-markdown-table-viewer__action"),
		).toHaveCount(0);
		await fixture.hover();
		await expect(
			fixture.locator(".m3-markdown-table-viewer__action"),
		).toHaveCount(0);
	});

	test("previews an overflowing table and restores it on close and Swup navigation", async ({
		page,
	}) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.emulateMedia({ reducedMotion: "reduce" });
		await page.goto("/posts/mdx-showcase/", { waitUntil: "domcontentloaded" });
		const scroller = page.locator(".markdown-table-scroll").first();
		const action = page.locator(".m3-markdown-table-viewer__action").first();
		const trigger = page
			.locator(".markdown-table-preview")
			.first()
			.getByRole("button", { name: "Expand table" });
		const dialog = page.getByRole("dialog", { name: "Table preview" });

		await expect(trigger).toHaveText("");
		await expect(action).toHaveCSS("opacity", "0");
		await expect(action).toHaveCSS("pointer-events", "none");
		await scroller.hover();
		await expect(action).toHaveCSS("opacity", "1");
		const { endInset, blockOffset, fullWidth } = await trigger.evaluate(
			(button) => {
				const frame = button.closest(".markdown-table-preview");
				const scroller = frame?.querySelector(".markdown-table-scroll");
				if (!scroller) throw new Error("The table scroll container is missing");
				const tableBounds = scroller.getBoundingClientRect();
				const buttonBounds = button.getBoundingClientRect();
				return {
					endInset: tableBounds.right - buttonBounds.right,
					blockOffset: buttonBounds.top - tableBounds.top,
					fullWidth: scroller.clientWidth === frame?.clientWidth,
				};
			},
		);
		expect(endInset).toBeGreaterThanOrEqual(0);
		expect(endInset).toBeLessThan(16);
		expect(blockOffset).toBeGreaterThanOrEqual(0);
		expect(blockOffset).toBeLessThan(16);
		expect(fullWidth).toBe(true);
		await page.mouse.move(0, 0);
		await expect(action).toHaveCSS("opacity", "0");
		await trigger.focus();
		await expect(action).toHaveCSS("opacity", "1");

		const scrollLeft = await scroller.evaluate((element) => {
			element.scrollLeft = 80;
			element.querySelector("table")?.setAttribute("data-preview-original", "");
			return element.scrollLeft;
		});
		expect(scrollLeft).toBeGreaterThan(0);
		await trigger.press("Enter");
		await expect(dialog).toBeVisible();
		const viewport = dialog.getByRole("region", { name: "Table preview" });
		const table = viewport.getByRole("table");
		await expect(table).toHaveAttribute("data-preview-original", "");
		await expect(table.getByRole("cell").first()).toHaveCSS(
			"white-space",
			"normal",
		);
		await expect(scroller.getByRole("table")).toHaveCount(0);

		await page.keyboard.press("Escape");
		await expect(dialog).toHaveCount(0);
		await expect(trigger).toBeFocused();
		await expect(scroller.getByRole("table")).toHaveAttribute(
			"data-preview-original",
			"",
		);
		expect(await scroller.evaluate((element) => element.scrollLeft)).toBe(
			scrollLeft,
		);

		await trigger.click();
		await expect(dialog).toBeVisible();
		await page.waitForFunction(() => Boolean(window.swup?.navigate));
		await page.evaluate(() => window.swup?.navigate("/archive/"));
		await expect(page).toHaveURL(/\/archive\//);
		await expect(dialog).toHaveCount(0);
		await page.evaluate(() => window.swup?.navigate("/posts/mdx-showcase/"));
		await scroller.hover();
		await expect(action).toHaveCSS("opacity", "1");
		await trigger.click();
		await expect(dialog.getByRole("table")).toBeVisible();
	});

	test.describe("touch input", () => {
		test.use({
			viewport: { width: 390, height: 844 },
			hasTouch: true,
			isMobile: true,
		});

		test("keeps the expand trigger visible without hover and opens on tap", async ({
			page,
		}) => {
			await page.goto("/posts/mdx-showcase/", {
				waitUntil: "domcontentloaded",
			});
			const frame = page.locator(".markdown-table-preview").first();
			const action = frame.locator(".m3-markdown-table-viewer__action");
			// No hover on a coarse pointer, so the reveal rule must not apply and the
			// trigger keeps a full touch target.
			await expect(action).toHaveCSS("opacity", "1");
			await expect(action).toHaveCSS("pointer-events", "auto");
			const trigger = frame.getByRole("button", { name: "Expand table" });
			await expect(trigger).toHaveAttribute("aria-haspopup", "dialog");
			const box = await trigger.boundingBox();
			expect(box?.width ?? 0).toBeGreaterThanOrEqual(48);
			expect(box?.height ?? 0).toBeGreaterThanOrEqual(48);

			await trigger.tap();
			await expect(
				page.getByRole("dialog", { name: "Table preview" }),
			).toBeVisible();
		});
	});

	test("filled text field stays distinguishable from the article card in light and dark modes", async ({
		page,
	}) => {
		await page.goto("/posts/mdx-showcase/");
		const field = page.locator(".m3-text-field--filled").first();
		for (const theme of ["light", "dark"]) {
			await applyTheme(page, theme);
			// Dark cards already use surface-container-high; container-highest is
			// only ~1.08:1 above it in the 2025 scheme, which still reads as one surface.
			expect(await contrastWithCard(field)).toBeGreaterThan(1.1);
		}
	});

	test("inline code chips stay distinguishable from the article card in light and dark modes", async ({
		page,
	}) => {
		await page.goto("/posts/mdx-showcase/");
		const code = page
			.getByRole("heading", { name: /Input Controls/ })
			.locator("code");
		for (const theme of ["light", "dark"]) {
			await applyTheme(page, theme);
			// Light chips sit ~1.10:1 against the white card; dark chips used to share
			// surface-container-high with the card and read as bare text.
			expect(await contrastWithCard(code)).toBeGreaterThan(1.05);
		}
	});

	test("RSS feed contains cleaned MDX content without raw exports or JSX leaks", async ({
		page,
	}) => {
		const response = await page.goto("/rss.xml");
		expect(response?.status()).toBe(200);

		const text = await response?.text();
		expect(text).toContain(
			"<title>MDX Integration and M3E Atomic Components</title>",
		);
		// 确保不包含裸露的 export 声明和 import 语句
		expect(text).not.toContain("export const authorInfo");
		expect(text).not.toContain('import Button from "@components');
	});
});
