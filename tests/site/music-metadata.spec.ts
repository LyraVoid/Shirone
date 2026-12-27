import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { resolveMusicOptions } from "../../src/config/musicConfig";
import { enrichTrack } from "../../src/utils/music/local-metadata";
import { sidecarLyrics } from "../../src/utils/music/lyric-source";

const config = {
	enable: true,
	defaultVolume: 0.5,
	defaultMode: "sequence",
	tracks: [{ source: "/songs/Test%20track.mp3?v=1" }],
} as const;

function taggedFile(cover: Buffer) {
	function tag(name: string, bytes: Buffer) {
		const header = Buffer.alloc(10);
		header.write(name);
		header.writeUInt32BE(bytes.length, 4);
		return Buffer.concat([header, bytes]);
	}
	const tags = Buffer.concat([
		tag("TIT2", Buffer.from("\x00Title")),
		tag("TPE1", Buffer.from("\x00Artist")),
		tag("TALB", Buffer.from("\x00Album")),
		tag("USLT", Buffer.from("\x00eng\x00Sample text")),
		tag(
			"APIC",
			Buffer.concat([Buffer.from("\x00image/png\x00\x03\x00"), cover]),
		),
	]);
	const header = Buffer.from("ID3\x03\x00\x00\x00\x00\x00\x00");
	header[8] = tags.length >> 7;
	header[9] = tags.length & 127;
	const silence = Buffer.alloc(417);
	silence.set([255, 251, 144, 0]);
	return Buffer.concat([header, tags, ...Array(10).fill(silence)]);
}

test("source-only local tracks require opt-in and keep a stable ID", () => {
	expect(resolveMusicOptions(config)).toBeNull();
	for (const provider of ["local", "custom", "mixed"] as const) {
		const options = resolveMusicOptions({
			...config,
			provider,
			parseMetadata: true,
			tracks: [
				...config.tracks,
				{ source: "songs/Test%20track.mp3?v=2" },
				{ source: "https://example.org/song.mp3" },
			],
		});
		expect(options?.playlist).toEqual([
			expect.objectContaining({
				id: "local:/songs/Test%20track.mp3",
				title: "Test track",
				source: config.tracks[0].source,
			}),
		]);
	}
});

test("local tags, embedded thumbnail, overrides, cache invalidation and fallback", async () => {
	const root = pathToFileURL(`${test.info().outputDir}/`);
	const dirs = {
		publicDir: new URL("public/", root),
		cacheDir: new URL("cache/", root),
		outDir: new URL("dist/", root),
		base: "/blog/",
	};
	await mkdir(new URL("songs/", dirs.publicDir), { recursive: true });
	const file = new URL("songs/Test%20track.mp3", dirs.publicDir);
	const picture = await sharp({
		create: { width: 8, height: 8, channels: 3, background: "red" },
	})
		.png()
		.toBuffer();
	await writeFile(file, taggedFile(picture));
	const track = resolveMusicOptions({ ...config, parseMetadata: true })
		?.playlist[0];
	if (!track) throw new Error("Missing local track");
	const automatic = await enrichTrack(track, undefined, dirs);
	expect(automatic).toMatchObject({
		title: "Title",
		artist: "Artist",
		album: "Album",
		duration: expect.closeTo(0.261, 2),
	});
	expect(automatic.cover).toMatch(/^\/blog\/_astro\/music\/.+\.webp$/);
	if (!automatic.cover) throw new Error("Missing artwork");
	const bytes = await readFile(
		new URL(automatic.cover.slice(dirs.base.length), dirs.outDir),
	);
	expect(await sharp(bytes).metadata()).toMatchObject({
		format: "webp",
		width: 128,
		height: 128,
	});
	const manual = {
		...track,
		title: "Manual",
		artist: "Name",
		duration: 42,
		cover: "/custom.webp",
		album: "Custom",
	};
	expect(await enrichTrack(manual, manual.title, dirs)).toEqual(manual);
	expect(await readdir(new URL("music/", dirs.cacheDir))).toHaveLength(1);
	expect(automatic.lyrics).toBeUndefined();
	expect(
		(await enrichTrack(track, undefined, { ...dirs, showLyrics: true })).lyrics,
	).toBe("Sample text");
	expect(await sidecarLyrics(track.source, dirs.publicDir)).toBeUndefined();
	await writeFile(
		new URL("songs/Test%20track.lrc", dirs.publicDir),
		"[00:01]A",
	);
	expect(await sidecarLyrics(track.source, dirs.publicDir)).toBe(
		"/songs/Test%20track.lrc",
	);
	for (const source of [
		"//example.org/x.mp3",
		"https://example.org/x.mp3",
		"/%2e%2e/private.mp3",
		"/missing.mp3",
	]) {
		const input = { ...track, source };
		expect(await enrichTrack(input, undefined, dirs)).toBe(input);
	}
	await writeFile(file, "invalid");
	expect(await enrichTrack(track, undefined, dirs)).toEqual(track);
});
