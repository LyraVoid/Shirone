import { createHash } from "node:crypto";
import { mkdir, readFile, realpath, stat, writeFile } from "node:fs/promises";
import { join, sep } from "node:path";
import { getCover, parseFile } from "music-metadata";
import sharp from "sharp";
import type { TrackDescriptor } from "../../types/musicConfig.ts";

interface Metadata {
	title?: string;
	artist?: string;
	album?: string;
	duration?: number;
	artwork?: string;
	lyrics?: string;
}

interface Directories {
	publicDir: URL;
	cacheDir: URL;
	outDir?: URL;
	base: string;
	showLyrics?: boolean;
}

const pending = new Map<string, Promise<Metadata>>();

async function extract(
	file: string,
	cache: URL,
	showLyrics?: boolean,
): Promise<Metadata> {
	try {
		return JSON.parse(await readFile(cache, "utf8"));
	} catch {
		const { common, format } = await parseFile(file, { duration: true });
		const metadata: Metadata = {
			title: common.title?.trim() || undefined,
			artist: common.artist?.trim() || undefined,
			album: common.album?.trim() || undefined,
			duration:
				format.duration && format.duration > 0 ? format.duration : undefined,
		};
		if (showLyrics) {
			const tags = common.lyrics ?? [];
			const timed = tags.find(
				(tag) => tag.timeStampFormat === 2 && tag.syncText?.length,
			);
			metadata.lyrics =
				timed?.syncText
					.map(({ timestamp, text }) => {
						if (timestamp == null) return text;
						return `[${Math.floor(timestamp / 60000)}:${String(Math.floor(timestamp / 1000) % 60).padStart(2, "0")}.${String(timestamp % 1000).padStart(3, "0")}]${text}`;
					})
					.join("\n") || tags.find((tag) => tag.text?.trim())?.text;
		}
		const picture = getCover({ common, tracks: [] });
		if (picture) {
			try {
				const bytes = await sharp(picture.data, {
					limitInputPixels: 40_000_000,
				})
					.resize(128, 128)
					.webp({ quality: 68 })
					.toBuffer();
				metadata.artwork = bytes.toString("base64");
			} catch {
				console.warn(`[music] Invalid embedded artwork: ${file}`);
			}
		}
		await mkdir(new URL(".", cache), { recursive: true });
		await writeFile(cache, JSON.stringify(metadata));
		return metadata;
	}
}

const published = new Map<string, Promise<void>>();

async function publishCover(
	dir: URL,
	key: string,
	artwork: string,
): Promise<void> {
	await mkdir(dir, { recursive: true });
	await writeFile(new URL(`${key}.webp`, dir), artwork, "base64");
}

export async function enrichTrack(
	track: TrackDescriptor,
	manualTitle: string | undefined,
	dirs: Directories,
): Promise<TrackDescriptor> {
	if (!/^\/(?!\/)/.test(track.source)) return track;
	try {
		const path = decodeURIComponent(track.source.split(/[?#]/)[0]);
		if (path.includes("\\") || path.split("/").includes("..")) return track;
		const root = await realpath(dirs.publicDir);
		const file = await realpath(join(root, path));
		if (!file.startsWith(root + sep)) return track;
		const info = await stat(file);
		if (!info.isFile()) return track;
		const key = createHash("sha256")
			.update(
				JSON.stringify([
					file,
					info.size,
					info.mtimeMs,
					info.ctimeMs,
					!!dirs.showLyrics,
				]),
			)
			.digest("hex");
		const cache = new URL(`music/${key}.json`, dirs.cacheDir);
		let result = pending.get(cache.href);
		if (!result) {
			result = extract(file, cache, dirs.showLyrics);
			pending.set(cache.href, result);
		}
		const metadata = await result;
		let cover = track.cover;
		if (!cover && metadata.artwork) {
			if (dirs.outDir) {
				const dir = new URL("_astro/music/", dirs.outDir);
				const url = new URL(`${key}.webp`, dir);
				if (!published.has(url.href))
					published.set(url.href, publishCover(dir, key, metadata.artwork));
				await published.get(url.href);
				cover = `${dirs.base.replace(/\/$/, "")}/_astro/music/${key}.webp`;
			} else {
				cover = `data:image/webp;base64,${metadata.artwork}`;
			}
		}
		return {
			...track,
			...(metadata.lyrics && { lyrics: metadata.lyrics }),
			title: manualTitle?.trim() || metadata.title || track.title,
			artist: track.artist ?? metadata.artist,
			album: track.album ?? metadata.album,
			duration: track.duration ?? metadata.duration,
			cover,
		};
	} catch {
		console.warn(
			`[music] Cannot read metadata: ${track.source.split(/[?#]/)[0]}`,
		);
		return track;
	}
}
