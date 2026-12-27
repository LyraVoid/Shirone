import { expect, test } from "@playwright/test";
import { musicConfig } from "../../src/config/musicConfig";
import { defaultTestOptions, mountMusicClient } from "../fixtures/music-client";

test.skip(
	musicConfig.fullPlayer === false,
	"Full player disabled by configuration",
);

const playlist = defaultTestOptions.playlist.map((track, i) => ({
	...track,
	lyrics: i
		? undefined
		: Array.from({ length: 60 }, (_, j) => `[00:${j}]Test ${j}`).join("\n"),
}));

test("完整播放器共享进度、队列、焦点与站内导航状态", async ({ page }) => {
	await mountMusicClient(page, { ...defaultTestOptions, playlist }, true);
	const expand = page.locator(".music-expand");
	const player = page.locator("dialog.music-full");
	await page.getByRole("button", { name: "Play", exact: true }).click();
	await expand.click();
	await expect(
		player.getByRole("button", { name: "Pause", exact: true }),
	).toBeVisible();
	await player.locator(".line").nth(2).click();
	await expect(player.locator(".line[aria-current]")).toHaveText("Test 2");
	const toggle = player.locator(".music-player__playlist-toggle");
	const tabs = player.locator(".tabs button");
	for (const selected of [1, 0]) {
		await tabs.nth(selected).click();
		await expect(tabs.nth(selected)).toHaveAttribute("aria-pressed", "true");
		const half = await tabs
			.first()
			.evaluate((el) => `${el.clientHeight / 2}px`);
		await expect(tabs.nth(selected)).toHaveCSS("border-radius", half);
		await expect(tabs.nth(1 - selected)).toHaveCSS(
			"border-radius",
			selected === 0 ? `8px ${half} ${half} 8px` : `${half} 8px 8px ${half}`,
		);
	}
	await toggle.click();
	await player.locator(".music-player__playlist-item").nth(1).click();
	await expect(player.locator("h2")).toHaveText("Second track");
	await toggle.click();
	await expect(player.locator(".side")).toBeHidden();
	await toggle.click();
	await expect(player.locator(".side")).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(player).toHaveCount(0);
	await expect(expand).toBeFocused();
	await expect(page.locator(".music-player__metadata strong")).toHaveText(
		"Second track",
	);
	await page.waitForFunction(() => Boolean(window.swup?.hooks));
	await page.evaluate(() =>
		(
			window.swup as typeof window.swup & { navigate: (path: string) => void }
		).navigate("/archive/"),
	);
	await page.waitForURL("**/archive/");
	await expand.click();
	await expect(player.locator("h2")).toHaveText("Second track");
	expect(
		await page.evaluate(() =>
			(
				window as typeof window & { __musicAudioCreations: () => number }
			).__musicAudioCreations(),
		),
	).toBe(1);
});

test("desktop full player cover click cycles and stays in sync with sidebar across reopen", async ({
	page,
}) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await mountMusicClient(page, { ...defaultTestOptions, playlist }, true);
	const sidebarCover = page.locator(
		"#music-client-test-host [data-music-player] button.music-player__cover",
	);
	await sidebarCover.click();
	await expect(sidebarCover).toHaveAttribute(
		"data-cover-effect",
		"swaying-square",
	);

	await page.locator(".music-expand").click();
	const player = page.locator("dialog.music-full");
	const fullCover = player.locator(".art button.music-player__cover");
	await expect(fullCover).toBeVisible();
	await expect(fullCover).toHaveAttribute(
		"data-cover-effect",
		"swaying-square",
	);

	await expect(player.locator(".art .music-player__cover-hint")).toHaveCount(0);
	const overlay = fullCover.locator(".music-player__cover-overlay");
	await fullCover.hover();
	await expect(overlay).toHaveCSS("opacity", "1");
	expect(
		await overlay.evaluate((el) => {
			const coverEl = el.closest("button.music-player__cover");
			const coverRect = coverEl?.getBoundingClientRect();
			const rect = el.getBoundingClientRect();
			return (
				Boolean(el.closest("dialog.music-full")) &&
				!!coverRect &&
				Math.abs(rect.width - coverRect.width) < 1 &&
				Math.abs(rect.height - coverRect.height) < 1
			);
		}),
	).toBe(true);
	expect(
		await overlay.evaluate((el) => el.closest(".music-player__cover-media")),
	).toBeNull();

	await fullCover.click();
	await expect(fullCover).toHaveAttribute("data-cover-effect", "circle");
	await expect(sidebarCover).toHaveAttribute("data-cover-effect", "circle");

	for (let i = 0; i < 2; i++) await fullCover.click();
	await expect(fullCover).toHaveAttribute("data-cover-effect", "disc");
	await expect(sidebarCover).toHaveAttribute("data-cover-effect", "disc");
	await expect(player.locator(".art .music-player__disc-ring")).toHaveCount(1);
	await expect(
		player.getByRole("button", { name: "Play", exact: true }),
	).toBeVisible();

	await page.keyboard.press("Escape");
	await expect(player).toHaveCount(0);
	await page.locator(".music-expand").click();
	await expect(
		player.locator(".art button.music-player__cover"),
	).toHaveAttribute("data-cover-effect", "disc");
});

test("mobile full player keeps cover tap for lyrics while sidebar cover still cycles effect", async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.emulateMedia({ reducedMotion: "reduce" });
	await mountMusicClient(page, { ...defaultTestOptions, playlist }, true);
	const sidebarCover = page.locator(
		"#music-client-test-host [data-music-player] button.music-player__cover",
	);
	await sidebarCover.click();
	await expect(sidebarCover).toHaveAttribute(
		"data-cover-effect",
		"swaying-square",
	);

	await page.locator(".music-expand").click();
	const player = page.locator("dialog.music-full");
	await expect(player.locator(".art button.music-player__cover")).toHaveCount(
		0,
	);
	await expect(player.locator(".art .music-player__cover")).toHaveAttribute(
		"data-cover-effect",
		"swaying-square",
	);
	await player.locator(".to-lyrics").click();
	await expect(player.locator(".lines")).toBeVisible();
	await player.getByRole("button", { name: "Album cover" }).click();
	await expect(player.locator(".art")).toBeVisible();
});

test("手机封面切换歌词，队列抽屉独立关闭", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.emulateMedia({ reducedMotion: "reduce" });
	await mountMusicClient(page, { ...defaultTestOptions, playlist }, true);
	await page.locator(".music-expand").click();
	const player = page.locator("dialog.music-full");
	await player.locator(".to-lyrics").click();
	await expect(player.locator(".lines")).toBeVisible();
	await player.getByRole("button", { name: "Album cover" }).click();
	await expect(player.locator(".art")).toBeVisible();
	await player.locator(".music-player__playlist-toggle").click();
	const sheet = player.locator("dialog.sheet");
	await expect(sheet).toBeVisible();
	await sheet.locator(".music-player__playlist-item").nth(1).click();
	await page.keyboard.press("Escape");
	await expect(sheet).toBeHidden();
	await expect(player.locator("h2")).toHaveText("Second track");
	await expect(player.locator(".to-lyrics")).toHaveCount(0);
	expect(await player.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(
		0,
	);
	await player.locator(".m3-dialog__close-btn").click();
	await expect(player).toHaveCount(0);
});

for (const width of [1280, 390]) {
	test(`队列手动滚动后播放进度变化不抢回位置（${width}）`, async ({ page }) => {
		await page.setViewportSize({ width, height: 820 });
		await page.emulateMedia({ reducedMotion: "reduce" });
		const tracks = Array.from({ length: 30 }, (_, i) => ({
			...defaultTestOptions.playlist[0],
			id: `track-${i}`,
			title: `Track ${i}`,
		}));
		await mountMusicClient(
			page,
			{ ...defaultTestOptions, playlist: tracks },
			true,
		);
		await page.getByRole("button", { name: "Play", exact: true }).click();
		await page.locator(".music-expand").click();
		const player = page.locator("dialog.music-full");
		if (width === 390)
			await player.locator(".music-player__playlist-toggle").click();
		const list = player.locator("ol");
		await list.locator("button").nth(14).click();
		await expect
			.poll(() => list.evaluate((el) => el.scrollTop))
			.toBeGreaterThan(500);
		for (const position of [150, 1100]) {
			await list.evaluate((el, y) => {
				el.scrollTop = y;
			}, position);
			await player
				.locator(".music-player__progress input")
				.evaluate((el: HTMLInputElement, t) => {
					el.value = String(t);
					el.dispatchEvent(new Event("change", { bubbles: true }));
				}, position / 10);
			await expect(player.locator(".music-player__time-display")).toContainText(
				position === 150 ? "0:15" : "1:50",
			);
			expect(
				await list.evaluate(async (el) => {
					await new Promise(requestAnimationFrame);
					return el.scrollTop;
				}),
			).toBe(position);
		}
	});
}

test("高清封面只加载当前曲目，失败或未配置时保留普通图", async ({ page }) => {
	const cover = "/assets/music/cover/cl.webp";
	const tracks = [
		"/hd/one.webp",
		"/hd/error.webp",
		undefined,
		"/hd/slow.webp",
	].map((coverHD, i) => ({
		...defaultTestOptions.playlist[0],
		id: `hd-${i}`,
		cover,
		coverHD,
	}));
	const requests: string[] = [];
	const { promise, resolve } = Promise.withResolvers<void>();
	await page.route("**/hd/*.webp", async (route) => {
		const path = new URL(route.request().url()).pathname;
		requests.push(path);
		if (path.includes("slow")) await promise;
		if (path.includes("error")) return route.fulfill({ status: 404 });
		await route.fulfill({ path: "public/assets/music/cover/xryx.webp" });
	});
	await mountMusicClient(
		page,
		{ ...defaultTestOptions, playlist: tracks },
		true,
	);
	const sidebar = page.locator("[data-music-player]");
	await sidebar.locator(".music-player__playlist-toggle").click();
	await sidebar.locator("ol button").nth(2).click();
	expect(requests).toEqual([]);
	await page.locator(".music-expand").click();
	const player = page.locator("dialog.music-full");
	const items = player.locator("ol button");
	const hd = player.locator(".hd");
	async function seekWithoutReload(seconds: number) {
		const image = await hd.elementHandle();
		await player
			.locator(".music-player__progress input")
			.evaluate((el: HTMLInputElement, t) => {
				el.value = String(t);
				el.dispatchEvent(new Event("change", { bubbles: true }));
			}, seconds);
		await expect(player.locator(".music-player__time-display")).toContainText(
			`0:${seconds}`,
		);
		expect(await image.evaluate((el) => el.isConnected)).toBe(true);
	}
	await expect(player.locator(".art img")).toHaveCount(1);
	await items.nth(0).click();
	await expect(hd).toHaveCSS("opacity", "1");
	await expect(hd).toHaveCSS("position", "absolute");
	expect(await hd.boundingBox()).toEqual(
		await player.locator(".art .music-player__cover").boundingBox(),
	);
	await seekWithoutReload(15);
	await expect(hd).toHaveClass(/ready/);
	await expect(player.locator(".wash")).toHaveAttribute("src", cover);
	expect(requests).toEqual(["/hd/one.webp"]);
	await items.nth(1).click();
	await expect(hd).toHaveAttribute("hidden", "");
	await expect(player.locator(".art img").first()).toHaveAttribute(
		"src",
		cover,
	);
	await items.nth(3).click();
	await expect.poll(() => requests.length).toBe(3);
	await seekWithoutReload(30);
	await items.nth(2).click();
	resolve();
	await expect(hd).toHaveCount(0);
	await page.keyboard.press("Escape");
	await expect(player).toHaveCount(0);
	await sidebar.locator("ol button").nth(1).click();
	expect(requests).toEqual(["/hd/one.webp", "/hd/error.webp", "/hd/slow.webp"]);
});

test("在线缩略图仅在展开后切换高清尺寸", async ({ page }) => {
	const pic = "https://p3.music.126.net/test.jpg?param=90y90";
	const requests: string[] = [];
	const customApi =
		"https://catalog.example/music?server=:server&type=:type&id=:id";
	await page.route("https://catalog.example/music?*", (route) =>
		route.fulfill({
			json: [{ name: "Online", url: "https://example.org/song.mp3", pic }],
		}),
	);
	await page.route("https://p3.music.126.net/**", (route) => {
		requests.push(route.request().url());
		return route.fulfill({ path: "public/assets/music/cover/xryx.webp" });
	});
	await mountMusicClient(
		page,
		{
			...defaultTestOptions,
			provider: "mixed",
			meting: { id: "123", api: customApi },
		},
		true,
	);
	await page.locator(".music-player__playlist-toggle").click();
	await page
		.locator("ol .music-player__playlist-item")
		.filter({ hasText: "Online" })
		.click();
	await expect.poll(() => requests.length).toBeGreaterThan(0);
	expect(requests.every((url) => url === pic)).toBe(true);
	await page.locator(".music-expand").click();
	await expect(page.locator("dialog.music-full .hd")).toHaveCSS("opacity", "1");
	await expect(page.locator("dialog.music-full .hd")).toHaveCSS(
		"position",
		"absolute",
	);
	expect(requests.filter((url) => url !== pic)).toEqual([
		pic.replace("90y90", "480y480"),
	]);
});

test("resolves a NetEase redirect lazily and reuses it when reopened", async ({
	page,
}) => {
	const pic =
		"https://api.injahow.cn/meting/?server=netease&type=pic&id=109951169913752523";
	const cdn = "https://p3.music.126.net/sample/42.jpg?param=90y90";
	await page.addInitScript(
		({ pic, cdn }) => {
			const fetch = window.fetch;
			let headCalls = 0;
			Object.defineProperty(window, "coverHeadCalls", { get: () => headCalls });
			window.fetch = async (input, options) => {
				if (String(input) !== pic || options?.method !== "HEAD")
					return fetch(input, options);
				headCalls++;
				const response = new Response();
				Object.defineProperty(response, "url", { value: cdn });
				return response;
			};
		},
		{ pic, cdn },
	);
	await page.route("https://api.injahow.cn/meting/**", (route) =>
		route.request().url() === pic
			? route.fulfill({ path: "public/assets/music/cover/xryx.webp" })
			: route.fulfill({
					json: [{ name: "Online", url: "/music/mock.mp3", pic }],
				}),
	);
	await page.route("https://p3.music.126.net/**", (route) =>
		route.fulfill({
			headers: { "access-control-allow-origin": "*" },
			path: "public/assets/music/cover/xryx.webp",
		}),
	);
	await mountMusicClient(
		page,
		{
			...defaultTestOptions,
			provider: "meting",
			playlist: [],
			meting: { id: "123", preload: "metadata" },
		},
		true,
	);
	await expect(page.locator(".music-player__metadata strong")).toHaveText(
		"Online",
	);
	const headCalls = () =>
		page.evaluate(() => Reflect.get(window, "coverHeadCalls"));
	expect(await headCalls()).toBe(0);
	const player = page.locator("dialog.music-full");
	for (let i = 0; i < 2; i++) {
		await page.locator(".music-expand").click();
		await expect(player.locator(".hd")).toHaveClass(/ready/);
		await page.keyboard.press("Escape");
		await expect(player).toHaveCount(0);
	}
	expect(await headCalls()).toBe(1);
});

test("mobile artwork times out and stays paused behind lyrics and queue", async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.clock.install();
	const requestPaths: string[] = [];
	const pending = Promise.withResolvers<void>();
	await page.route("**/hd/mobile-*.webp", async (route) => {
		const path = new URL(route.request().url()).pathname;
		requestPaths.push(path);
		if (path.endsWith("slow.webp")) await pending.promise;
		await route
			.fulfill({ path: "public/assets/music/cover/xryx.webp" })
			.catch(() => {});
	});
	const tracks = playlist.map((track, index) => ({
		...track,
		cover: "/assets/music/cover/cl.webp",
		coverHD: `/hd/mobile-${index ? "next" : "slow"}.webp`,
	}));
	try {
		await mountMusicClient(
			page,
			{ ...defaultTestOptions, playlist: tracks },
			true,
		);
		await page.locator(".music-expand").click();
		const player = page.locator("dialog.music-full");
		await expect.poll(() => requestPaths.length).toBe(1);
		await page.clock.fastForward(8_001);
		await expect(player.locator(".hd")).toHaveAttribute("hidden", "");
		await player.locator(".to-lyrics").click();
		await expect(player.locator(".hd")).toHaveCount(0);
		await player.locator(".music-player__playlist-toggle").click();
		await player.locator("dialog.sheet ol button").nth(1).click();
		await expect(player.locator("h2")).toHaveText("Second track");
		await expect(player.locator(".hd")).toHaveCount(0);
		expect(requestPaths).toEqual(["/hd/mobile-slow.webp"]);
		await page.keyboard.press("Escape");
		await expect(player.locator(".hd")).toHaveClass(/ready/);
		expect(requestPaths).toEqual([
			"/hd/mobile-slow.webp",
			"/hd/mobile-next.webp",
		]);
	} finally {
		pending.resolve();
	}
});

test("封面布局延迟时仍加载高清图，手机开关队列保留已解码图片", async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await mountMusicClient(
		page,
		{
			...defaultTestOptions,
			playlist: [
				{
					...defaultTestOptions.playlist[0],
					cover: "/assets/music/cover/cl.webp",
					coverHD: "/assets/music/cover/xryx.webp",
				},
			],
		},
		true,
	);
	const style = await page.addStyleTag({
		content: "dialog.music-full .art {display:none}",
	});
	await page.locator(".music-expand").click();
	const player = page.locator("dialog.music-full");
	const hd = player.locator(".hd");
	await expect(hd).toHaveCount(1);
	await hd.evaluate(
		() =>
			new Promise((resolve) =>
				requestAnimationFrame(() => requestAnimationFrame(resolve)),
			),
	);
	await style.evaluate((el) => el.remove());
	await expect(hd).toHaveClass(/ready/, { timeout: 2500 });
	const image = await hd.elementHandle();
	await player.locator(".music-player__playlist-toggle").click();
	await expect(player.locator(".sheet")).toBeVisible();
	expect(await image.evaluate((el) => el.isConnected)).toBe(true);
	await page.keyboard.press("Escape");
	await expect(player.locator(".sheet")).toBeHidden();
	expect(await image.evaluate((el) => el.isConnected)).toBe(true);
});
