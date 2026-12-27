export interface LyricLine {
	time: number | null;
	text: string;
	translation?: string;
}

export function parseLyrics(text: string, translation = ""): LyricLine[] {
	const timed = new Map<number, LyricLine>();
	const plain: LyricLine[] = [];
	for (const [index, source] of [text, translation].entries()) {
		const offset = Number(source.match(/\[offset:([+-]?\d+)\]/i)?.[1] ?? 0);
		let row = 0;
		for (const raw of source.split(/\r?\n/)) {
			const line = raw.trim();
			if (!line || /^\[[a-z]+:/i.test(line)) continue;
			const stamp = /\[(\d{1,4}):([0-5]?\d)(?:[.:](\d{1,3}))?\]/g;
			const content = line.replace(stamp, "").trim();
			if (!content) continue;
			const times = [...line.matchAll(stamp)];
			const bilingual =
				!index && /[ぁ-ヿ]/u.test(content)
					? content.match(
							/^(.+?)[（(]([^（）()ぁ-ヿ]*\p{Script=Han}[^（）()ぁ-ヿ]*)[)）]$/u,
						)
					: null;
			if (!times.length) {
				if (!index) plain.push({ time: null, text: content });
				else if (plain[row]) plain[row].translation = content;
				row++;
			}
			for (const [, minutes, seconds, fraction = ""] of times) {
				const time = Math.max(
					0,
					Number(minutes) * 60000 +
						Number(seconds) * 1000 +
						Number(fraction.padEnd(3, "0")) -
						offset,
				);
				const existing = timed.get(time);
				if (!existing && !index)
					timed.set(
						time,
						bilingual
							? {
									time: time / 1000,
									text: bilingual[1].trim(),
									translation: bilingual[2].trim(),
								}
							: { time: time / 1000, text: content },
					);
				else if (existing && existing.text !== content)
					existing.translation = content;
			}
		}
	}
	return timed.size
		? [...timed.values()].sort((a, b) => (a.time ?? 0) - (b.time ?? 0))
		: plain;
}

export function lyricIndex(lines: LyricLine[], time: number): number {
	if (lines[0]?.time == null) return -1;
	let start = 0;
	let end = lines.length;
	while (start < end) {
		const mid = (start + end) >>> 1;
		if ((lines[mid].time ?? 0) <= time) start = mid + 1;
		else end = mid;
	}
	return start - 1;
}

const cache = new Map<string, string>();

export async function readLyrics(
	source: string | undefined,
	base: string,
	signal: AbortSignal,
): Promise<string> {
	if (!source) return "";
	const remote = /^https:\/\//i.test(source);
	if (!remote && /^(?:[a-z]+:)?\/\//i.test(source)) return "";
	if (!remote && (source.includes("\n") || !/\.lrc(?:[?#].*)?$/i.test(source)))
		return source;
	const url = remote
		? new URL(source)
		: new URL(
				source.replace(/^\//, ""),
				new URL(`${base.replace(/\/$/, "")}/`, location.origin),
			);
	if (
		url.username ||
		url.password ||
		(!remote &&
			(url.origin !== location.origin ||
				!url.pathname.toLowerCase().endsWith(".lrc")))
	)
		return "";
	const cached = cache.get(url.href);
	if (cached) return cached;
	const response = await fetch(url, {
		signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
		credentials: "omit",
		referrerPolicy: "no-referrer",
		redirect: "error",
	});
	if (!response.ok && response.status !== 404)
		throw new Error(`Lyrics HTTP ${response.status}`);
	if (!response.ok) return "";
	let text = (await response.text()).trim();
	if (!text || text.startsWith("<") || text === "null" || text === "[]")
		return "";
	const timed = /\[\d{1,4}:\d{1,2}(?:[.:]\d{1,3})?\]/.test(text);
	if (
		text.startsWith("{") ||
		(!timed &&
			response.headers.get("content-type")?.includes("application/json"))
	) {
		const data = JSON.parse(text);
		const lyric = data?.lrc?.lyric ?? data?.lyric ?? data?.lrc;
		const translation = data?.tlyric?.lyric ?? data?.tlyric;
		if (typeof lyric !== "string" || !lyric.trim()) return "";
		text = typeof translation === "string" ? `${lyric}\n${translation}` : lyric;
	}
	if (
		remote &&
		/^(?:error|not found|no lyrics|暂无歌词|纯音乐，请欣赏)[:：.!。 ]*$/i.test(
			text,
		)
	)
		return "";
	if (cache.size >= 32) cache.delete(cache.keys().next().value ?? "");
	cache.set(url.href, text);
	return text;
}
