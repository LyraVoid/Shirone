import { expect, test } from "@playwright/test";
import { lyricIndex, parseLyrics } from "../../src/utils/music/lyrics";
import { defaultTestOptions, mountMusicClient } from "../fixtures/music-client";

test("歌词时间、偏移、多时间戳及双语合并", () => {
	const lines = parseLyrics(
		"[ar:test]\n[offset:100]\n[00:05.10][00:09.100]A\n[00:01.1]B\n[00:01.10]乙",
		"[00:05]甲",
	);
	expect(lines).toEqual([
		{ time: 1, text: "B", translation: "乙" },
		{ time: 5, text: "A", translation: "甲" },
		{ time: 9, text: "A" },
	]);
	expect([0, 1, 4.99, 5, 10].map((t) => lyricIndex(lines, t))).toEqual([
		-1, 0, 0, 1, 2,
	]);
	expect(parseLyrics("[00:00]あいう（测试）")).toEqual([
		{ time: 0, text: "あいう", translation: "测试" },
	]);
	expect(lyricIndex(parseLyrics("line one\nline two"), 10)).toBe(-1);
});

const options = {
	...defaultTestOptions,
	playlist: defaultTestOptions.playlist.map((track, i) => ({
		...track,
		lyrics: i ? "纯文本歌词" : "/test.lrc",
	})),
};

test("手动浏览、方向提示、恢复跟随、切歌和列表互斥", async ({ page }) => {
	let calls = 0;
	await page.route("**/test.lrc", (route) => {
		calls++;
		return route.fulfill({
			contentType: "text/plain",
			body: Array.from(
				{ length: 18 },
				(_, i) => `[00:${i}]Line ${i}\n[00:${i}]翻译 ${i}`,
			).join("\n"),
		});
	});
	await mountMusicClient(page, options, true);
	const toggle = page.locator(".music-lyrics-toggle");
	const panel = page.locator("#sidebar-music-lyrics");
	const rows = panel.locator(".lines");
	expect(calls).toBe(0);
	await toggle.evaluate((el: HTMLElement) => el.click());
	await expect(rows.locator('[aria-current="true"]')).toContainText("翻译 0");
	await expect(rows).toHaveCSS("height", "192px");
	expect(await rows.evaluate((el) => el.scrollHeight)).toBeGreaterThan(900);
	const drawer = page.locator(".music-player__drawer");
	await expect(drawer).toHaveCSS("height", "192px");
	const list = page.locator(".music-player__playlist-toggle");
	for (let i = 0; i < 2; i++) {
		await list.click();
		await expect(toggle).toHaveAttribute("aria-expanded", "false");
		await expect(list).toHaveAttribute("aria-expanded", "true");
		await toggle.click();
		await expect(list).toHaveAttribute("aria-expanded", "false");
		await expect(toggle).toHaveAttribute("aria-expanded", "true");
		await expect(drawer).toHaveCSS("height", "192px");
	}
	await rows.locator(".line").nth(1).click();
	await expect(rows.locator('[aria-current="true"]')).toContainText("Line 1");
	await rows.hover();
	await page.mouse.wheel(0, 330);
	const follow = panel.getByRole("button", { name: "跟随播放" });
	await expect(follow).toBeVisible();
	await expect(follow.locator("svg")).toHaveCount(1);
	await follow.click();
	await expect.poll(() => rows.evaluate((el) => el.scrollTop)).toBeLessThan(80);
	await page.locator(".music-player__playlist-toggle").click();
	await expect(panel).toHaveAttribute("aria-hidden", "true");
	await toggle.evaluate((el: HTMLElement) => el.click());
	await expect(page.locator("#sidebar-music-playlist")).toHaveAttribute(
		"aria-hidden",
		"true",
	);
	await expect(rows.locator(".line")).toHaveCount(18);
	expect(calls).toBe(1);
	await page.getByRole("button", { name: "Next track" }).click();
	await expect(panel.locator("p.line")).toHaveText("纯文本歌词");
	await expect(panel.locator("button.line")).toHaveCount(0);
});

test("歌词展开可反向，减少动效时直接到位", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await mountMusicClient(
		page,
		{
			...defaultTestOptions,
			playlist: [options.playlist[1], defaultTestOptions.playlist[0]],
		},
		true,
	);
	const panel = page.locator("#sidebar-music-lyrics");
	const heights = await page
		.locator(".music-player__drawer")
		.evaluate(async (el) => {
			const button = document.querySelector<HTMLButtonElement>(
				".music-lyrics-toggle",
			);
			const frame = () =>
				new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
			const height = () => el.getBoundingClientRect().height;
			const start = height();
			button?.click();
			await Promise.resolve();
			const animation = el.getAnimations()[0];
			if (!animation) throw new Error("Missing drawer transition");
			animation.pause();
			animation.currentTime =
				Number(animation.effect?.getTiming().duration) / 4;
			const mid = height();
			button?.click();
			await frame();
			const reversed = height();
			return { start, mid, reversed };
		});
	expect(heights.start).toBe(0);
	expect(heights.mid).toBeGreaterThan(0);
	expect(heights.mid).toBeLessThan(192);
	expect(heights.reversed).toBeLessThan(192);
	await expect(panel).toHaveCSS("height", "0px");
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page
		.locator(".music-lyrics-toggle")
		.evaluate((el: HTMLElement) => el.click());
	await expect(panel).toContainText("纯文本歌词");
	expect(
		await page
			.locator(".music-player__drawer")
			.evaluate((el) =>
				Number.parseFloat(getComputedStyle(el).transitionDuration),
			),
	).toBeLessThan(0.001);
});

test("无歌词隐藏入口，切歌后自动收起", async ({ page }) => {
	await mountMusicClient(
		page,
		{
			...defaultTestOptions,
			playlist: [defaultTestOptions.playlist[0], options.playlist[1]],
		},
		true,
	);
	const toggle = page.locator(".music-lyrics-toggle");
	await expect(toggle).toBeHidden();
	await page.getByRole("button", { name: "Next track" }).click();
	await expect(toggle).toBeVisible();
	await toggle.evaluate((el: HTMLElement) => el.click());
	const panel = page.locator("#sidebar-music-lyrics");
	await expect(panel).toContainText("纯文本歌词");
	await page.getByRole("button", { name: "Next track" }).click();
	await expect(toggle).toBeHidden();
	await expect(panel).toHaveCSS("height", "0px");
});

test("在线歌单按需载入歌词，临时错误可重试", async ({ page }) => {
	const lrc = "https://music.example.test/api?type=lrc&id=32";
	let calls = 0;
	await page.route("**/meting/**", (route) =>
		route.fulfill({
			json: [
				{
					name: "Online",
					url: "https://music.example.test/api?type=url&id=32",
					lrc,
				},
			],
		}),
	);
	await page.route(lrc, (route) => {
		calls++;
		return route.fulfill(
			calls === 1
				? { status: 503 }
				: { json: { lyric: "[00:00]Test", tlyric: "[00:00]测试" } },
		);
	});
	await mountMusicClient(
		page,
		{
			...defaultTestOptions,
			provider: "mixed",
			playlist: [defaultTestOptions.playlist[0]],
			meting: { id: "123" },
		},
		true,
	);
	const toggle = page.locator(".music-lyrics-toggle");
	const panel = page.locator("#sidebar-music-lyrics");
	await expect(toggle).toBeHidden();
	await page.locator(".music-player__playlist-toggle").click();
	await page
		.locator(".music-player__playlist-item")
		.filter({ hasText: "Online" })
		.click();
	await expect(toggle).toBeVisible();
	expect(calls).toBe(0);
	await toggle.evaluate((el: HTMLElement) => el.click());
	await expect.poll(() => calls).toBe(1);
	await expect(toggle).toHaveAttribute("aria-expanded", "false");
	await toggle.evaluate((el: HTMLElement) => el.click());
	await expect(panel.locator("small")).toHaveText("测试");
	expect(calls).toBe(2);
});

test("外链音频按需加载部署子路径下的本站歌词", async ({ page }) => {
	const source = "https://audio.example.test/music/demo.mp3";
	const lyricsPath = "/blog/music/demo.lrc";
	const requests: string[] = [];
	await page.route("**/music/demo.lrc", (route) => {
		requests.push(new URL(route.request().url()).pathname);
		return route.fulfill({
			body: "[00:00]First fixture line\n[00:01]Second fixture line",
			contentType: "text/plain",
		});
	});
	await mountMusicClient(
		page,
		{
			...defaultTestOptions,
			provider: "custom",
			playlist: [
				{
					id: "remote",
					title: "Remote fixture",
					source,
					lyrics: "/music/demo.lrc",
				},
			],
		},
		true,
		"/blog/",
	);
	const toggle = page.locator(".music-lyrics-toggle");
	await expect(toggle).toBeVisible();
	expect(requests).toEqual([]);
	await toggle.evaluate((el: HTMLElement) => el.click());
	await expect(
		page.locator('#sidebar-music-lyrics [aria-current="true"]'),
	).toHaveText("First fixture line");
	expect(requests).toEqual([lyricsPath]);
});

test("空歌词响应关闭面板并隐藏入口", async ({ page }) => {
	await page.route("**/test.lrc", (route) =>
		route.fulfill({ body: "[ar:Test]\n[00:00]", contentType: "text/plain" }),
	);
	await mountMusicClient(page, options, true);
	const toggle = page.locator(".music-lyrics-toggle");
	await toggle.evaluate((el: HTMLElement) => el.click());
	await expect(toggle).toBeHidden();
	await expect(page.locator("#sidebar-music-lyrics")).toHaveAttribute(
		"aria-hidden",
		"true",
	);
});

test("快速切歌取消旧请求，保留新歌词", async ({ page }) => {
	let finish!: () => void;
	const waiting = new Promise<void>((resolve) => {
		finish = resolve;
	});
	await page.route("**/test.lrc", async (route) => {
		await waiting;
		await route.fulfill({ body: "[00:00]Old" });
	});
	await mountMusicClient(page, options, true);
	const request = page.waitForRequest("**/test.lrc");
	await page
		.locator(".music-lyrics-toggle")
		.evaluate((el: HTMLElement) => el.click());
	const pending = await request;
	const aborted = page.waitForEvent("requestfailed", (req) => req === pending);
	await page.getByRole("button", { name: "Next track" }).click();
	try {
		await aborted;
	} finally {
		finish();
	}
	await expect(page.locator("#sidebar-music-lyrics .line")).toHaveText(
		"纯文本歌词",
	);
});
