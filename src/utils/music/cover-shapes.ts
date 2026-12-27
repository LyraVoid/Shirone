export const MUSIC_COVER_EFFECTS = [
	"rotating-cookie",
	"swaying-square",
	"circle",
	"rounded-square",
	"disc",
	"slanted",
] as const;

export type MusicCoverEffect =
	| "rotating-cookie"
	| "swaying-square"
	| "circle"
	| "rounded-square"
	| "disc"
	| "slanted";

export function isMusicCoverEffect(value: unknown): value is MusicCoverEffect {
	return (
		typeof value === "string" &&
		(MUSIC_COVER_EFFECTS as readonly string[]).includes(value)
	);
}

export function nextMusicCoverEffect(
	current: MusicCoverEffect,
): MusicCoverEffect {
	const index = MUSIC_COVER_EFFECTS.indexOf(current);
	return MUSIC_COVER_EFFECTS[(index + 1) % MUSIC_COVER_EFFECTS.length];
}

export const CIRCLE_COVER_PATH = "M1 .5A.5 .5 0 1 1 0 .5A.5 .5 0 1 1 1 .5Z";

type Point = readonly [number, number];

function filletedPolygon(vertices: readonly Point[], radius: number): string {
	const fmt = (value: number) => Number(value.toFixed(4));
	const tangents = vertices.map((vertex, i) => {
		const prev = vertices[(i + vertices.length - 1) % vertices.length];
		const next = vertices[(i + 1) % vertices.length];
		const d1: Point = [vertex[0] - prev[0], vertex[1] - prev[1]];
		const d2: Point = [next[0] - vertex[0], next[1] - vertex[1]];
		const l1 = Math.hypot(d1[0], d1[1]);
		const l2 = Math.hypot(d2[0], d2[1]);
		const u1: Point = [d1[0] / l1, d1[1] / l1];
		const u2: Point = [d2[0] / l2, d2[1] / l2];
		const phi = Math.acos(
			Math.max(-1, Math.min(1, -(u1[0] * u2[0] + u1[1] * u2[1]))),
		);
		const t = radius / Math.tan(phi / 2);
		return {
			start: [vertex[0] - u1[0] * t, vertex[1] - u1[1] * t] as Point,
			end: [vertex[0] + u2[0] * t, vertex[1] + u2[1] * t] as Point,
		};
	});
	let d = `M${fmt(tangents[0].end[0])} ${fmt(tangents[0].end[1])}`;
	for (let i = 1; i <= tangents.length; i++) {
		const corner = tangents[i % tangents.length];
		d += `L${fmt(corner.start[0])} ${fmt(corner.start[1])}A${radius} ${radius} 0 0 1 ${fmt(corner.end[0])} ${fmt(corner.end[1])}`;
	}
	return `${d}Z`;
}

export const SLANTED_COVER_PATH: string = filletedPolygon(
	[
		[0.203, 0.04],
		[1.018, 0.04],
		[0.797, 0.96],
		[-0.018, 0.96],
	],
	0.14,
);
