import { expect, test } from "@playwright/test";

test("封面失败后原位重试，恢复响应式图片", async ({ page }) => {
	await page.route("**/*", (route) =>
		route.request().resourceType() === "image"
			? route.abort()
			: route.continue(),
	);
	await page.goto("/posts/guide/");
	const cover = page.locator("#post-cover");
	const retry = cover.getByRole("button", { name: "Retry" });
	await expect(retry).toBeVisible();
	const height = await cover.evaluate((el) => el.clientHeight);
	await retry.click();
	await expect(retry).toBeEnabled();
	await expect(cover.locator(".image-fallback")).toHaveCount(1);
	await page.unroute("**/*");
	await retry.click();
	await expect(cover.locator(".image-fallback")).toHaveCount(0);
	await expect(cover.locator("picture img")).toBeVisible();
	expect(await cover.evaluate((el) => el.clientHeight)).toBe(height);
});

test("站内导航后正文图片可重试，不自动重复请求", async ({ page }) => {
	await page.goto("/", { waitUntil: "networkidle" });
	await page.evaluate(() => window.swup?.navigate("/posts/guide/"));
	const content = page.locator(".markdown-content").first();
	let requests = 0;
	await page.route("**/retry-image.svg", (route) => {
		requests++;
		return requests === 1
			? route.abort()
			: route.fulfill({
					contentType: "image/svg+xml",
					body: '<svg xmlns="http://www.w3.org/2000/svg" width="360" height="180"/>',
				});
	});
	await content.evaluate((el) => {
		const image = new Image(360, 180);
		image.alt = "Layout diagram";
		image.src = "/retry-image.svg";
		el.prepend(image);
	});
	await expect(content.locator(".image-fallback")).toContainText(
		"Layout diagram",
	);
	await content.getByRole("button", { name: "Retry", exact: true }).click();
	await expect(content.locator(".image-fallback")).toHaveCount(0);
	await expect(content.getByAltText("Layout diagram")).toBeVisible();
	expect(requests).toBe(2);
});

test("动态查看器失败后结束加载，保留原图入口", async ({ page }) => {
	await page.route("**/images/moments/girls-roll/roll-2.webp", (route) =>
		route.abort(),
	);
	await page.goto("/moments/");
	await page
		.getByRole("button", {
			name: "Open image 2: Girl wallpaper two",
			exact: true,
		})
		.click();
	const stage = page.locator(".moment-viewer__stage-btn");
	await expect(stage.locator(".image-fallback")).toBeVisible();
	await expect(
		stage.locator(".moment-viewer__stage-loading, button"),
	).toHaveCount(0);
	await expect(stage).toBeEnabled();
});
