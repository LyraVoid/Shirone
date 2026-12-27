import { expect, test } from "@playwright/test";
import { musicConfig, resolveMusicOptions } from "../../src/config/musicConfig";
import I18nKey from "../../src/i18n/i18nKey";
import { en } from "../../src/i18n/languages/en";
import { es } from "../../src/i18n/languages/es";
import { id } from "../../src/i18n/languages/id";
import { ja } from "../../src/i18n/languages/ja";
import { ko } from "../../src/i18n/languages/ko";
import { th } from "../../src/i18n/languages/th";
import { tr } from "../../src/i18n/languages/tr";
import { vi } from "../../src/i18n/languages/vi";
import { zh_CN } from "../../src/i18n/languages/zh_CN";
import { zh_TW } from "../../src/i18n/languages/zh_TW";
import { i18n } from "../../src/i18n/translation";
import { MUSIC_COVER_EFFECTS } from "../../src/utils/music/cover-shapes";
import {
	defaultTestOptions,
	mountMusicClient,
	remountMusicClient,
} from "../fixtures/music-client";

const translations = [en, es, id, ja, ko, th, tr, vi, zh_CN, zh_TW];
const musicKeys = [
	I18nKey.musicPlayerTitle,
	I18nKey.musicViewError,
	I18nKey.musicExpand,
	I18nKey.musicQueue,
	I18nKey.musicCover,
	I18nKey.musicCoverEffect,
	I18nKey.musicEffectCookie,
	I18nKey.musicEffectSwayingSquare,
	I18nKey.musicEffectCircle,
	I18nKey.musicEffectRoundedSquare,
	I18nKey.musicEffectDisc,
	I18nKey.musicEffectSlanted,
	I18nKey.musicLyrics,
	I18nKey.musicFollowLyrics,
	I18nKey.musicPrevious,
	I18nKey.musicPlay,
	I18nKey.musicPause,
	I18nKey.musicNext,
	I18nKey.musicMute,
	I18nKey.musicUnmute,
	I18nKey.musicPlaybackMode,
	I18nKey.musicModeSequence,
	I18nKey.musicModeRepeatOne,
	I18nKey.musicModeShuffle,
	I18nKey.musicProgress,
	I18nKey.musicVolume,
	I18nKey.musicShowPlaylist,
	I18nKey.musicHidePlaylist,
	I18nKey.musicEmpty,
	I18nKey.musicLoading,
	I18nKey.musicNotRequested,
	I18nKey.musicNowPlaying,
	I18nKey.musicErrorEmptyPlaylist,
	I18nKey.musicErrorSourceUnavailable,
	I18nKey.musicErrorAutoplayBlocked,
	I18nKey.musicErrorInvalidTrack,
];

function placeholders(value: string): string[] {
	return [...value.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]).sort();
}

test.describe("music sidebar architecture", () => {
	test("full player respects the site setting and loads only on demand", async ({
		page,
	}) => {
		test.skip(!resolveMusicOptions(musicConfig), "Music disabled");
		const requests: string[] = [];
		page.on("request", (request) => {
			if (request.url().includes("MusicFull")) requests.push(request.url());
		});
		await page.goto("/", { waitUntil: "networkidle" });
		const player = page.locator("[data-music-player]");
		await expect(player).toHaveCount(1);
		await expect(page.locator(".music-expand")).toHaveCount(
			musicConfig.fullPlayer === false ? 0 : 1,
		);
		await expect(page.locator("dialog.music-full")).toHaveCount(0);
		expect(requests).toEqual([]);
		if (musicConfig.fullPlayer === false) {
			await expect(
				player.locator(".music-player__cover img"),
			).not.toHaveAttribute("srcset", / (?:[2-9]\d{2}|1[3-9]\d)w/);
			await player.locator(".music-player__playlist-toggle").click();
			await expect(player.locator("#sidebar-music-playlist")).toHaveAttribute(
				"aria-hidden",
				"false",
			);
			expect(requests).toEqual([]);
			return;
		}
		const expand = page.locator(".music-expand");
		await expand.click();
		const dialog = page.locator("dialog.music-full");
		await expect(dialog).toHaveCSS("position", "fixed");
		await expect(dialog.locator(".m3-dialog__header")).toHaveCSS(
			"display",
			"flex",
		);
		await page.keyboard.press("Escape");
		await expect(dialog).toHaveCount(0);
		await expect(expand).toBeFocused();
	});
	test("all ten locales provide complete music copy with matching placeholders", () => {
		for (const key of musicKeys) {
			const expected = placeholders(en[key] as string);
			for (const dictionary of translations) {
				const value = dictionary[key];
				expect(typeof value).toBe("string");
				expect((value as string).trim().length).toBeGreaterThan(0);
				expect(placeholders(value as string)).toEqual(expected);
			}
		}
	});

	test("default-disabled site emits zero music DOM, CSS, JS chunks, and media requests", async ({
		page,
	}) => {
		test.skip(
			resolveMusicOptions(musicConfig) !== null,
			"Music feature is enabled in local configuration",
		);
		const requests: string[] = [];

		page.on("request", (request) => {
			const url = request.url();
			if (
				/\.(?:mp3|m4a|ogg|wav|lrc)(?:\?|$)/i.test(url) ||
				/\/assets\/music\//i.test(url) ||
				/MusicSidebar/i.test(url) ||
				/music-player/i.test(url) ||
				/music-sidebar/i.test(url) ||
				/music\.[a-zA-Z\d_-]+\.js/i.test(url)
			) {
				requests.push(url);
			}
		});
		await page.goto("/", { waitUntil: "networkidle" });
		await expect(page.locator("[data-music-player]")).toHaveCount(0);
		await expect(page.locator('[data-id="sidebar-music-player"]')).toHaveCount(
			0,
		);
		await expect(page.locator("#sidebar-music-player")).toHaveCount(0);
		expect(requests).toEqual([]);

		const hasMusicStyles = await page.evaluate(() => {
			for (const sheet of Array.from(document.styleSheets)) {
				try {
					for (const rule of Array.from(sheet.cssRules || [])) {
						if (rule.cssText?.includes("music-player")) {
							return true;
						}
					}
				} catch {
					// cross-origin stylesheets
				}
			}
			return false;
		});
		expect(hasMusicStyles).toBe(false);
	});

	test("mixed provider does not request Meting before playback or playlist intent", async ({
		page,
	}) => {
		test.skip(
			!resolveMusicOptions(musicConfig) || musicConfig.provider !== "mixed",
			"Local configuration is not using the mixed provider",
		);
		let metingRequests = 0;
		await page.route("**/meting/**", async (route) => {
			metingRequests += 1;
			await route.fulfill({
				status: 200,
				contentType: "application/json",
				body: "[]",
			});
		});

		await page.goto("/", { waitUntil: "networkidle" });
		expect(metingRequests).toBe(0);
		await page
			.locator("[data-music-player] .music-player__playlist-toggle")
			.click();
		await expect.poll(() => metingRequests).toBe(1);
	});

	test("local covers are emitted as optimized Astro assets", async ({
		page,
	}) => {
		test.skip(
			!resolveMusicOptions(musicConfig) ||
				(musicConfig.provider !== "local" && musicConfig.provider !== "mixed"),
			"Local configuration is not using local tracks",
		);

		await page.goto("/");
		const cover = page.locator("[data-music-player] .music-player__cover img");
		const src = await cover.getAttribute("src");
		const srcset = await cover.getAttribute("srcset");
		expect(src).toMatch(/^\/(?:_astro\/|_image\/\?)/);
		expect(src).not.toContain("/assets/music/cover/");
		expect(srcset).toContain(" 64w, ");
		expect(srcset).toContain(" 128w");
		await expect(cover).toHaveAttribute("sizes", "52px");
	});

	test("real sidebar cover button cycles localized effects and persists across Swup", async ({
		page,
	}) => {
		test.skip(!resolveMusicOptions(musicConfig), "Music disabled");
		await page.goto("/", { waitUntil: "networkidle" });
		const initial =
			resolveMusicOptions(musicConfig)?.coverEffect ?? "rotating-cookie";
		const names: Record<string, I18nKey> = {
			"rotating-cookie": I18nKey.musicEffectCookie,
			"swaying-square": I18nKey.musicEffectSwayingSquare,
			circle: I18nKey.musicEffectCircle,
			"rounded-square": I18nKey.musicEffectRoundedSquare,
			disc: I18nKey.musicEffectDisc,
			slanted: I18nKey.musicEffectSlanted,
		};
		const cover = page.locator(
			"[data-music-player] button.music-player__cover",
		);
		const expectedLabel = (effect: string) =>
			i18n(I18nKey.musicCoverEffect).replace("{effect}", i18n(names[effect]));
		await expect(cover).toHaveAttribute("data-cover-effect", initial);
		await expect(cover).toHaveAttribute("aria-label", expectedLabel(initial));

		const startIndex = MUSIC_COVER_EFFECTS.indexOf(initial);
		for (let step = 1; step <= MUSIC_COVER_EFFECTS.length; step++) {
			await cover.click();
			const next =
				MUSIC_COVER_EFFECTS[(startIndex + step) % MUSIC_COVER_EFFECTS.length];
			await expect(cover).toHaveAttribute("data-cover-effect", next);
			await expect(cover).toHaveAttribute("aria-label", expectedLabel(next));
		}
		await expect(cover).toHaveAttribute("data-cover-effect", initial);

		await cover.click();
		const afterClick = await cover.getAttribute("data-cover-effect");
		await page.waitForFunction(() => Boolean(window.swup?.hooks));
		await page.evaluate(() => {
			(
				window.swup as typeof window.swup & { navigate: (url: string) => void }
			).navigate("/archive/");
		});
		await page.waitForFunction(
			() =>
				document.getElementById("swup-container")?.dataset.currentPage ===
				"archive",
		);
		await expect(
			page.locator("[data-music-player] button.music-player__cover"),
		).toHaveAttribute("data-cover-effect", afterClick ?? "");
	});
});

test.describe("music sidebar client", () => {
	test.beforeEach(async ({ page }) => {
		await mountMusicClient(page);
	});

	test("exposes labeled commands and native range semantics", async ({
		page,
	}) => {
		await expect(
			page.getByRole("button", { name: "Previous track" }),
		).toBeVisible();
		await expect(
			page.getByRole("button", { name: "Play", exact: true }),
		).toBeVisible();
		await expect(
			page.getByRole("button", { name: "Next track" }),
		).toBeVisible();
		await expect(page.getByRole("button", { name: "Mute" })).toBeVisible();
		await expect(
			page.getByRole("button", { name: "Playback mode: Sequence" }),
		).not.toHaveAttribute("aria-pressed");
		const playlistPanel = page.locator("#sidebar-music-playlist");
		await expect(playlistPanel).toHaveAttribute("inert", "");
		await expect(playlistPanel).toHaveAttribute("aria-hidden", "true");
		await expect(
			page.getByRole("button", { name: /Second track/ }),
		).toHaveCount(0);

		const progress = page.getByRole("slider", { name: /Progress:/ });
		await expect(progress).toHaveAttribute("min", "0");
		await expect(progress).toHaveAttribute("max", "180");
		await progress.focus();
		await expect(page.locator(".music-player__progress-control")).toHaveCSS(
			"outline-style",
			"solid",
		);
		const volume = page.getByRole("slider", { name: "Volume: 70%" });
		await volume.focus();
		await page.keyboard.press("ArrowLeft");
		await expect(page.getByRole("slider", { name: "Volume: 69%" })).toHaveValue(
			"0.69",
		);
	});

	test("plays, switches tracks, cycles modes, and announces only state changes", async ({
		page,
	}) => {
		await page.getByRole("button", { name: "Play", exact: true }).click();
		await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
		await expect(
			page.locator('[data-music-player] [aria-live="polite"]'),
		).toHaveText("Now playing: First track");
		await page.getByRole("button", { name: "Next track" }).click();
		await expect(page.locator(".music-player__metadata strong")).toHaveText(
			"Second track",
		);
		await expect(
			page.locator('[data-music-player] [aria-live="polite"]'),
		).toHaveText("Now playing: Second track");
		await page.getByRole("button", { name: "Playback mode: Sequence" }).click();
		await expect(
			page.getByRole("button", { name: "Playback mode: Repeat one" }),
		).toBeVisible();
	});

	test("expands the playlist without changing the host width", async ({
		page,
	}) => {
		const host = page.locator("#music-client-test-host");
		const widthBefore = await host.evaluate(
			(element) => element.getBoundingClientRect().width,
		);
		const toggle = page.locator(".music-player__playlist-toggle");
		await toggle.click();
		await expect(toggle).toHaveAttribute("aria-expanded", "true");
		await expect(page.locator(".music-player__playlist")).toHaveCSS(
			"scrollbar-width",
			"none",
		);
		await expect(toggle).toHaveAttribute(
			"aria-controls",
			"sidebar-music-playlist",
		);
		await expect(page.locator("#sidebar-music-playlist")).not.toHaveAttribute(
			"inert",
		);
		await expect(page.locator("#sidebar-music-playlist")).toHaveAttribute(
			"aria-hidden",
			"false",
		);
		await expect(
			page.getByRole("button", { name: /Second track/ }),
		).toBeVisible();
		const widthAfter = await host.evaluate(
			(element) => element.getBoundingClientRect().width,
		);
		expect(widthAfter).toBe(widthBefore);
		await page.getByRole("button", { name: /Second track/ }).click();
		await expect(
			page.getByRole("button", { name: /Second track/ }),
		).toHaveAttribute("aria-current", "true");
	});

	for (const [coverEffect, shape, duration] of [
		["rotating-cookie", "path", "30s"],
		["swaying-square", "rect", "8s"],
	] as const) {
		test(`${coverEffect} moves only the clip during playback`, async ({
			page,
		}) => {
			await page.emulateMedia({ reducedMotion: "no-preference" });
			await remountMusicClient(page, { ...defaultTestOptions, coverEffect });
			const clip = page.locator(`.music-player__clip ${shape}`);
			const cover = page.locator(".music-player__cover");
			await expect(cover.locator(".music-player__cover-inner")).not.toHaveCSS(
				"clip-path",
				"none",
			);
			await expect(clip).toHaveCSS("animation-duration", duration);
			const geometry = shape === "path" ? "d" : "rx";
			const outline = () =>
				clip.evaluate(
					(el, prop) => getComputedStyle(el).getPropertyValue(prop),
					geometry,
				);
			const circle = await outline();
			await clip.evaluate((el, prop) => {
				el.addEventListener("transitionend", (event) => {
					if ((event as TransitionEvent).propertyName === prop) {
						el.setAttribute(
							"data-transitions",
							String(Number(el.getAttribute("data-transitions")) + 1),
						);
					}
				});
			}, geometry);
			await expect(clip).toHaveCSS("animation-play-state", "paused");
			await page.getByRole("button", { name: "Play", exact: true }).click();
			await expect(clip).toHaveCSS("animation-play-state", "running");
			await expect(clip).toHaveAttribute("data-transitions", "1");
			expect(await outline()).not.toBe(circle);
			await expect(cover).toHaveCSS("transform", "none");
			await page.getByRole("button", { name: "Pause", exact: true }).click();
			await expect(clip).toHaveCSS("animation-play-state", "paused");
			await expect(clip).toHaveAttribute("data-transitions", "2");
			expect(await outline()).toBe(circle);
			await page.emulateMedia({ reducedMotion: "reduce" });
			await expect(clip).toHaveCSS("animation-name", "none");
		});
	}

	test("manual transport advances in repeat-one mode", async ({ page }) => {
		await page.getByRole("button", { name: "Playback mode: Sequence" }).click();
		await page.getByRole("button", { name: "Next track" }).click();
		await expect(page.locator(".music-player__metadata strong")).toHaveText(
			"Second track",
		);
		await page.getByRole("button", { name: "Previous track" }).click();
		await expect(page.locator(".music-player__metadata strong")).toHaveText(
			"First track",
		);
		await expect(
			page.getByRole("button", { name: "Playback mode: Repeat one" }),
		).toBeVisible();
	});

	test("reduced motion removes cover animation", async ({ page }) => {
		await page.emulateMedia({ reducedMotion: "reduce" });
		await page.getByRole("button", { name: "Play", exact: true }).click();
		await expect(page.locator(".music-player__clip--playing path")).toHaveCSS(
			"animation-name",
			"none",
		);
	});

	test("sidebar cover click cycles all effects, wraps, and gives avatar-style overlay feedback", async ({
		page,
	}) => {
		await page.emulateMedia({ reducedMotion: "no-preference" });
		const root = page.locator("#music-client-test-host");
		const cover = root.locator("button.music-player__cover");
		const clip = root.locator(".music-player__clip");
		const sequence = [
			["swaying-square", "Swaying square"],
			["circle", "Circle"],
			["rounded-square", "Rounded square"],
			["disc", "Spinning record"],
			["slanted", "Slanted"],
			["rotating-cookie", "Rotating cookie"],
		] as const;

		await expect(cover).toHaveAttribute("data-cover-effect", "rotating-cookie");
		await expect(cover).toHaveAttribute(
			"aria-label",
			"Switch cover effect (current: Rotating cookie)",
		);
		await expect(
			root.locator(".music-player__cover-hint, .music-player__cover-badge"),
		).toHaveCount(0);

		const surface = cover.locator(".music-player__cover-inner");
		const overlay = cover.locator(".music-player__cover-overlay");
		await expect(overlay).toHaveAttribute("aria-hidden", "true");
		await expect(overlay).toHaveText("");
		expect(
			await overlay.evaluate((el) => el.closest(".music-player__cover-media")),
		).toBeNull();
		await expect(
			surface.locator(":scope > .music-player__cover-overlay"),
		).toHaveCount(1);
		await expect(overlay).toHaveCSS("opacity", "0");

		await cover.hover();
		await expect(overlay).toHaveCSS("opacity", "1");
		await expect(overlay).toHaveCSS("background-color", "rgba(0, 0, 0, 0.3)");

		await cover.dispatchEvent("pointerdown", { pointerType: "touch" });
		await expect(cover).toHaveAttribute("data-pressed", "");
		await expect(overlay).toHaveCSS("background-color", "rgba(0, 0, 0, 0.5)");
		await expect(cover).toHaveAttribute("data-cover-effect", "rotating-cookie");
		await cover.dispatchEvent("pointerup", { pointerType: "touch" });
		await expect(cover).not.toHaveAttribute("data-pressed");

		await page.mouse.move(0, 0);
		await expect(overlay).toHaveCSS("opacity", "0");

		for (const [effect, name] of sequence.slice(0, 4)) {
			await cover.click();
			await expect(cover).toHaveAttribute("data-cover-effect", effect);
			await expect(clip).toHaveAttribute("data-cover-effect", effect);
			await expect(cover).toHaveAttribute(
				"aria-label",
				`Switch cover effect (current: ${name})`,
			);
		}

		await page.keyboard.press("Shift");
		await cover.focus();
		await expect(cover).toHaveCSS("outline-style", "solid");
		await expect(overlay).toHaveCSS("opacity", "1");
		await page.keyboard.press("Enter");
		await expect(cover).toHaveAttribute("data-cover-effect", "slanted");
		await page.keyboard.press("Space");
		await expect(cover).toHaveAttribute("data-cover-effect", "rotating-cookie");

		await remountMusicClient(page, {
			...defaultTestOptions,
			coverEffect: "slanted",
		});
		const remounted = page.locator(
			"#music-client-test-host button.music-player__cover",
		);
		await expect(remounted).toHaveAttribute("data-cover-effect", "slanted");
		await remounted.click();
		await expect(remounted).toHaveAttribute(
			"data-cover-effect",
			"rotating-cookie",
		);
	});

	for (const [coverEffect, tag] of [
		["circle", "path"],
		["rounded-square", "rect"],
		["slanted", "path"],
	] as const) {
		test(`${coverEffect} stays static with unchanged outline during playback`, async ({
			page,
		}) => {
			await page.emulateMedia({ reducedMotion: "no-preference" });
			await remountMusicClient(page, { ...defaultTestOptions, coverEffect });
			const clip = page.locator(`.music-player__clip ${tag}`);
			const cover = page.locator(".music-player__cover");
			const geometry = tag === "path" ? "d" : "rx";
			const readOutline = () =>
				clip.evaluate(
					(el, prop) => getComputedStyle(el).getPropertyValue(prop),
					geometry,
				);

			await expect(cover).toHaveAttribute("data-cover-effect", coverEffect);
			await expect(cover.locator(".music-player__cover-inner")).not.toHaveCSS(
				"clip-path",
				"none",
			);
			await expect(cover).toHaveCSS("transform", "none");
			await expect(clip).toHaveCSS("animation-name", "none");
			const initial = await readOutline();
			if (coverEffect === "rounded-square") {
				expect(Number.parseFloat(initial)).toBeCloseTo(0.3, 5);
			}
			if (coverEffect === "slanted") {
				expect(initial).toContain("A");
			}
			await page.getByRole("button", { name: "Play", exact: true }).click();
			await expect(
				page.getByRole("button", { name: "Pause", exact: true }),
			).toBeVisible();
			expect(await readOutline()).toBe(initial);
			await expect(cover).toHaveCSS("transform", "none");
			await page.getByRole("button", { name: "Pause", exact: true }).click();
			expect(await readOutline()).toBe(initial);
		});
	}

	test("disc spins cover media with synced layers, opens center hole on play and closes on pause", async ({
		page,
	}) => {
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await remountMusicClient(page, {
			...defaultTestOptions,
			coverEffect: "disc",
			playlist: defaultTestOptions.playlist.map((track) => ({
				...track,
				cover: "/assets/music/cover/cl.webp",
			})),
		});
		const cover = page.locator("#music-client-test-host .music-player__cover");
		const inner = cover.locator(".music-player__cover-inner");
		const rotor = cover.locator(".music-player__cover-media");
		const hole = page.locator(".music-player__disc-hole");
		const ring = cover.locator(".music-player__disc-ring");
		const transform = () =>
			rotor.evaluate((el) => getComputedStyle(el).transform);
		const radius = () =>
			hole.evaluate((el) => getComputedStyle(el).getPropertyValue("r"));

		await expect(inner).not.toHaveCSS("mask-image", "none");
		await expect(rotor).toHaveCSS("animation-name", "music-disc-spin");
		await expect(rotor).toHaveCSS("animation-duration", "20s");
		await expect(rotor).toHaveCSS("animation-play-state", "paused");
		expect(Number.parseFloat(await radius())).toBe(0);
		await expect(ring).toHaveCSS("opacity", "0");

		await page.getByRole("button", { name: "Play", exact: true }).click();
		await expect(rotor).toHaveCSS("animation-play-state", "running");
		await expect.poll(radius).toBe("0.03px");
		await expect(ring).toHaveCSS("opacity", "1");
		await expect(cover).toHaveCSS("transform", "none");
		const spinningMatrix = await transform();
		await expect.poll(transform).not.toBe(spinningMatrix);
		const beforePause = await transform();
		expect(beforePause).not.toBe("none");

		await page.getByRole("button", { name: "Pause", exact: true }).click();
		await expect(rotor).toHaveCSS("animation-play-state", "paused");
		await expect.poll(radius).toBe("0px");
		await expect(ring).toHaveCSS("opacity", "0");
		const frozen = await transform();
		await page.waitForTimeout(150);
		expect(await transform()).toBe(frozen);
		expect(frozen).not.toBe("none");

		await page.getByRole("button", { name: "Play", exact: true }).click();
		await expect(rotor).toHaveCSS("animation-play-state", "running");
		await cover.click();
		await expect(cover).toHaveAttribute("data-cover-effect", "slanted");
		await expect(inner).toHaveCSS("mask-image", "none");
		await expect(cover.locator(".music-player__disc-ring")).toHaveCount(0);
		await expect(rotor).toHaveCSS("animation-name", "none");
	});

	test("disc and rotating covers stop all motion under system and site reduced motion", async ({
		page,
	}) => {
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await remountMusicClient(page, {
			...defaultTestOptions,
			coverEffect: "disc",
		});
		await page.getByRole("button", { name: "Play", exact: true }).click();
		const rotor = page.locator(
			"#music-client-test-host .music-player__cover-media",
		);
		await expect(rotor).toHaveCSS("animation-name", "music-disc-spin");

		await page.evaluate(() =>
			document.documentElement.classList.add("motion-reduced"),
		);
		await expect(rotor).toHaveCSS("animation-name", "none");
		await expect(page.locator(".music-player__disc-hole")).toHaveCSS(
			"transition-property",
			"none",
		);

		await page.evaluate(() =>
			document.documentElement.classList.remove("motion-reduced"),
		);
		await expect(rotor).toHaveCSS("animation-name", "music-disc-spin");
		await page.emulateMedia({ reducedMotion: "reduce" });
		await expect(rotor).toHaveCSS("animation-name", "none");
	});

	test("keeps one runtime audio object across Swup navigation", async ({
		page,
	}) => {
		await page.getByRole("button", { name: "Play", exact: true }).click();
		await page.getByRole("button", { name: "Next track" }).click();
		await page.waitForFunction(() => Boolean(window.swup?.hooks));
		await page.evaluate(() => {
			(
				window.swup as typeof window.swup & {
					navigate: (url: string) => void;
				}
			).navigate("/archive/");
		});
		await page.waitForFunction(
			() =>
				document.getElementById("swup-container")?.dataset.currentPage ===
				"archive",
		);
		await expect(
			page.locator("#music-client-test-host .music-player__metadata strong"),
		).toHaveText("Second track");
		const creations = await page.evaluate(() =>
			(
				window as typeof window & {
					__musicAudioCreations?: () => number;
				}
			).__musicAudioCreations?.(),
		);
		expect(creations).toBe(1);
	});

	test("meting mode waits for user intent before fetching and hydrates the playlist", async ({
		page,
	}) => {
		let metingRequests = 0;
		await page.route("**/meting/**", async (route) => {
			metingRequests += 1;
			await route.fulfill({
				status: 200,
				contentType: "application/json",
				body: JSON.stringify([
					{
						id: 9901,
						name: "Remote Anime Song",
						artist: "Remote Singer",
						url: "https://example.com/remote.mp3",
						pic: "https://example.com/remote.jpg",
						duration: 195000,
					},
					{
						id: 9902,
						name: "Second Remote Song",
						artist: "Another Singer",
						url: "https://example.com/second.mp3",
						duration: 210000,
					},
				]),
			});
		});

		await remountMusicClient(page, {
			provider: "meting",
			playlist: [],
			meting: { id: "test-meting-id", server: "netease", type: "playlist" },
			defaultVolume: 0.7,
			defaultMode: "sequence",
		});

		expect(metingRequests).toBe(0);
		// 未交互前：不谎报「正在加载」，显示「尚未请求」占位（issue #58）。
		await expect(
			page.locator("#music-client-test-host .music-player__metadata strong"),
		).toHaveText("Not requested yet");
		const toggle = page.locator(".music-player__playlist-toggle");
		await toggle.click();
		await expect(
			page.locator("#music-client-test-host .music-player__metadata strong"),
		).toHaveText("Remote Anime Song", { timeout: 5000 });
		await expect(
			page.locator("#music-client-test-host .music-player__metadata > span"),
		).toHaveText("Remote Singer");

		expect(metingRequests).toBe(1);
		await expect(page.locator("#sidebar-music-playlist")).toBeVisible();
		await expect(
			page.getByRole("button", { name: /Second Remote Song/ }),
		).toBeVisible();
	});

	test("meting preload=metadata fetches when the widget enters the viewport, without interaction", async ({
		page,
	}) => {
		let metingRequests = 0;
		await page.route("**/meting/**", async (route) => {
			metingRequests += 1;
			await route.fulfill({
				status: 200,
				contentType: "application/json",
				body: JSON.stringify([
					{
						id: 9901,
						name: "Remote Anime Song",
						artist: "Remote Singer",
						url: "https://example.com/remote.mp3",
						pic: "https://example.com/remote.jpg",
						duration: 195000,
					},
				]),
			});
		});

		await remountMusicClient(page, {
			provider: "meting",
			playlist: [],
			meting: {
				id: "test-meting-id",
				server: "netease",
				type: "playlist",
				preload: "metadata",
			},
			defaultVolume: 0.7,
			defaultMode: "sequence",
		});

		// 无任何交互：进入视口即预取元数据（仅元信息，音频不预取），卡片直接显示第一首曲目
		await expect(
			page.locator("#music-client-test-host .music-player__metadata strong"),
		).toHaveText("Remote Anime Song", { timeout: 5000 });
		await expect(
			page.locator("#music-client-test-host .music-player__metadata > span"),
		).toHaveText("Remote Singer");
		expect(metingRequests).toBe(1);

		// 预取后展开播放列表不重复请求（initialize 幂等）
		await page.locator(".music-player__playlist-toggle").click();
		await expect.poll(() => metingRequests).toBe(1);
	});

	test("custom mode renders user defined tracks directly without network delay", async ({
		page,
	}) => {
		await remountMusicClient(page, {
			provider: "custom",
			playlist: [
				{
					id: "custom-track-1",
					title: "Custom User Melody",
					artist: "Indie Artist",
					source: "/audio/custom.mp3",
					duration: 150,
				},
			],
			defaultVolume: 0.8,
			defaultMode: "shuffle",
		});

		await expect(
			page.locator("#music-client-test-host .music-player__metadata strong"),
		).toHaveText("Custom User Melody");
		await expect(
			page.locator("#music-client-test-host .music-player__metadata > span"),
		).toHaveText("Indie Artist");
	});
});
