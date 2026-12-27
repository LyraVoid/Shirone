export interface LyricLine {
	time: number | null;
	text: string;
	translation?: string;
}

function splitBilingual(
	content: string,
): { text: string; translation: string } | null {
	const last = content[content.length - 1];
	if (last !== ")" && last !== "）") return null;
	let depth = 0;
	let start = -1;
	for (let i = content.length - 1; i >= 0; i -= 1) {
		const char = content[i];
		if (char === ")" || char === "）") depth += 1;
		else if (char === "(" || char === "（") {
			depth -= 1;
			if (depth === 0) {
				start = i;
				break;
			}
		}
	}
	if (start <= 0) return null;
	const text = content.slice(0, start).trim();
	const translation = content.slice(start + 1, -1).trim();
	if (
		!text ||
		!translation ||
		!/\p{Script=Han}/u.test(translation) ||
		/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(translation) ||
		!/[^\p{Script=Han}\s\p{P}\p{S}\d]/u.test(text)
	)
		return null;
	return { text, translation };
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
			const bilingual = !index ? splitBilingual(content) : null;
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
									text: bilingual.text,
									translation: bilingual.translation,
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
const LRC_STAMP = /\[\d{1,4}:[0-5]?\d(?:[.:]\d{1,3})?\]/;
const NO_LYRIC_LINE =
	/^(?:error|not found|no lyrics(?: found)?|暂无歌词|纯音乐|这似乎是一首纯音乐呢?[，,]?\s*请尽[情兴]欣赏它吧|(?:此|该|本)?歌曲?(?:为|是)?(?:没有填词的)?纯音乐[，,]?\s*请(?:您)?(?:尽情)?欣赏|纯音乐[，,]?\s*请(?:您)?(?:尽情)?欣赏)[:：.!。！ ]*$/i;

function decodeEntities(text: string): string {
	const fromCode = (code: number, fallback: string): string =>
		Number.isInteger(code) && code > 0 && code <= 0x10ffff
			? String.fromCodePoint(code)
			: fallback;
	return text
		.replace(/&nbsp;/gi, " ")
		.replace(/&lt;/gi, "<")
		.replace(/&gt;/gi, ">")
		.replace(/&quot;/gi, '"')
		.replace(/&apos;|&#39;/gi, "'")
		.replace(/&#x([0-9a-f]+);/gi, (match, code: string) =>
			fromCode(Number.parseInt(code, 16), match),
		)
		.replace(/&#(\d+);/g, (match, code: string) =>
			fromCode(Number.parseInt(code, 10), match),
		)
		.replace(/&amp;/gi, "&");
}

function decodeBase64Lyric(raw: string): string | null {
	const compact = raw.replace(/\s+/g, "");
	if (compact.length < 8 || !/^[A-Za-z0-9+/]+={0,2}$/.test(compact))
		return null;
	try {
		const padded = compact.padEnd(
			compact.length + ((4 - (compact.length % 4)) % 4),
			"=",
		);
		const binary = atob(padded);
		const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
		const decoded = new TextDecoder().decode(bytes);
		const hasControl = [...decoded].some((char) => {
			const code = char.charCodeAt(0);
			return code < 32 && code !== 9 && code !== 10 && code !== 13;
		});
		if (!decoded || decoded.includes("\uFFFD") || hasControl) return null;
		return LRC_STAMP.test(decoded) ||
			/[\u2E80-\u9FFF\uAC00-\uD7AF\u3040-\u30FF]|\r?\n/.test(decoded)
			? decoded
			: null;
	} catch {
		return null;
	}
}

function readLyricField(value: unknown): string {
	if (typeof value === "string") {
		const raw = value.trim();
		if (!raw) return "";
		const decoded = LRC_STAMP.test(raw) ? raw : (decodeBase64Lyric(raw) ?? raw);
		return decodeEntities(decoded).trim();
	}
	if (value && typeof value === "object") {
		const record = value as Record<string, unknown>;
		return (
			readLyricField(record.lyric) ||
			readLyricField(record.lrc) ||
			readLyricField(record.content)
		);
	}
	return "";
}

function unwrapJsonp(text: string): string {
	const match = text.match(/^[a-zA-Z_$][\w$]*\s*\(([\s\S]*)\)\s*;?$/);
	return match ? match[1].trim() : text;
}

function isNoLyricText(text: string): boolean {
	const lines = text
		.split(/\r?\n/)
		.map((line) =>
			line
				.replace(/^\[[a-z]+:[^\]]*\]/i, "")
				.replace(/\[\d{1,4}:[0-5]?\d(?:[.:]\d{1,3})?\]/g, "")
				.trim(),
		)
		.filter(Boolean);
	return lines.every((line) => NO_LYRIC_LINE.test(line));
}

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
	let text = (await response.text()).replace(/^\uFEFF/, "").trim();
	if (!text || text.startsWith("<") || text === "null" || text === "[]")
		return "";
	const jsonp = unwrapJsonp(text);
	const timed = LRC_STAMP.test(text);
	if (
		jsonp.startsWith("{") ||
		(!timed &&
			response.headers.get("content-type")?.includes("application/json"))
	) {
		const data = JSON.parse(jsonp) as unknown;
		const root =
			data && typeof data === "object" ? (data as Record<string, unknown>) : {};
		const nested =
			root.data && typeof root.data === "object"
				? (root.data as Record<string, unknown>)
				: root;
		const lyric =
			readLyricField(root.lrc) ||
			readLyricField(root.lyric) ||
			readLyricField(nested.lrc) ||
			readLyricField(nested.lyric);
		if (!lyric) return "";
		const translation =
			readLyricField(root.tlyric) ||
			readLyricField(root.trans) ||
			readLyricField(root.translation) ||
			readLyricField(nested.tlyric) ||
			readLyricField(nested.trans) ||
			readLyricField(nested.translation);
		text = translation ? `${lyric}\n${translation}` : lyric;
	} else if (!timed) {
		text = decodeBase64Lyric(text) ?? text;
	}
	if (remote) {
		text = decodeEntities(text).trim();
		if (!text || isNoLyricText(text)) return "";
	}
	if (cache.size >= 32) cache.delete(cache.keys().next().value ?? "");
	cache.set(url.href, text);
	return text;
}
