import type { MusicTrackInput } from "../../types/musicConfig.ts";

export const ABSOLUTE_MEDIA_SOURCE: RegExp = /^(?:https?:)?\/\//i;
const UNSAFE_SCHEME = /^[a-z][a-z\d+.-]*:/i;

export function normalizeMediaSource(value: string): string | null {
	const source = value.trim();
	if (!source) return null;
	if (ABSOLUTE_MEDIA_SOURCE.test(source) || source.startsWith("/")) {
		return source;
	}
	if (UNSAFE_SCHEME.test(source)) return null;
	return `/${source.replace(/^\.\//, "")}`;
}

export function musicTrackId(
	track: MusicTrackInput,
	parseMetadata = false,
): string {
	const source = normalizeMediaSource(track.source);
	return (
		track.id?.trim() ||
		(parseMetadata && source && !ABSOLUTE_MEDIA_SOURCE.test(source)
			? `local:${source.split(/[?#]/)[0]}`
			: "")
	);
}
