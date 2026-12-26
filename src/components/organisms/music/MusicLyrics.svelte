<script lang="ts">
import Icon from "@components/atoms/display/Icon.svelte";
import { prefersReducedMotion } from "@utils/motion";
import {
	type LyricLine,
	lyricIndex,
	parseLyrics,
	readLyrics,
} from "@utils/music/lyrics";
import { tick } from "svelte";
import type { TrackDescriptor } from "@/types/musicConfig";

let {
	open,
	onempty,
	source,
	track,
	time,
	seek,
	labels,
	loading,
}: {
	open: boolean;
	onempty: (retry: boolean) => void;
	source: string;
	track: TrackDescriptor | null;
	time: number;
	seek: (seconds: number) => void;
	labels: {
		follow: string;
		base: string;
		byId?: Record<string, { lyrics?: string; translation?: string }>;
	};
	loading: string;
} = $props();

let lines = $state.raw<LyricLine[]>([]);
let busy = $state(false);
let viewport = $state<HTMLDivElement>();
let manual = $state(false);
let firstPosition = true;
let direction = $state(0);
let timer: ReturnType<typeof setTimeout>;
const active = $derived(lyricIndex(lines, time));
const translation = $derived(
	track && (labels.byId?.[track.id]?.translation ?? track.translation),
);

$effect(() => {
	if (!open || !source) return;
	const controller = new AbortController();
	const { signal } = controller;
	manual = false;
	direction = 0;
	lines = [];
	firstPosition = true;
	busy = true;
	const read = (value?: string | null) =>
		readLyrics(value?.trim(), labels.base, signal);
	void Promise.all([read(source), read(translation).catch(() => "")]).then(
		([text, translated]) => {
			if (signal.aborted) return;
			lines = parseLyrics(text, translated);
			busy = false;
			if (!lines.length) onempty(false);
		},
		() => {
			if (!signal.aborted) {
				busy = false;
				onempty(true);
			}
		},
	);
	return () => {
		controller.abort();
		clearTimeout(timer);
	};
});

function target() {
	const row = viewport?.children[active] as HTMLElement | undefined;
	if (!row || !viewport) return 0;
	return row.offsetTop + (row.offsetHeight - viewport.clientHeight) / 2;
}

function measure() {
	if (!manual || !viewport || active < 0) {
		direction = 0;
		return;
	}
	const distance = target() - viewport.scrollTop;
	direction = Math.abs(distance) < 20 ? 0 : Math.sign(distance);
}

function browse() {
	if (lines[0]?.time == null) return;
	manual = true;
	clearTimeout(timer);
	timer = setTimeout(resume, 4000);
}

function resume() {
	clearTimeout(timer);
	manual = false;
	direction = 0;
}

$effect(() => {
	if (!open || !viewport || !lines.length) return;
	const index = active;
	if (manual) {
		measure();
		return;
	}
	let canceled = false;
	void tick().then(() => {
		if (!viewport || canceled) return;
		viewport.scrollTo({
			top: index < 0 ? 0 : target(),
			behavior: firstPosition || prefersReducedMotion() ? "instant" : "smooth",
		});
		firstPosition = false;
	});
	return () => {
		canceled = true;
	};
});
</script>

<div class="lyrics">
	{#if busy}
		<span role="status">{loading}</span>
	{:else if lines.length}
		<div class="lines" class:timed={lines[0].time !== null} bind:this={viewport} onscroll={measure} onwheel={browse} ontouchmove={browse}>
			{#each lines as line, i}
				{#if line.time !== null}
					<button type="button" class="line m3-state-layer" aria-current={active === i ? "true" : undefined}
						onfocus={(e)=>{if(e.currentTarget.matches(":focus-visible")) browse()}}
						onclick={()=>{resume();seek(line.time ?? 0)}}>
						<span>{line.text}</span>
						{#if line.translation}<small>{line.translation}</small>{/if}
					</button>
				{:else}
					<p class="line">{line.text}{#if line.translation}<small>{line.translation}</small>{/if}</p>
				{/if}
			{/each}
		</div>
		{#if direction}
			<button type="button" class="follow m3-state-layer" class:below={direction>0} aria-label={labels.follow} title={labels.follow} onclick={resume}>
				<Icon icon="material-symbols:arrow-upward-rounded" />
			</button>
		{/if}
	{/if}
</div>

<style>
.lyrics {
	position: relative;
	display: grid;
	place-items: center;
	height: var(--music-drawer-height, 12rem);
	min-width: 0;
	grid-template-rows: minmax(0, 1fr);
	grid-template-columns: minmax(0, 1fr);
	color: var(--on-surface-variant);
	font: var(--m3e-type-body-medium);
}
.lines {
	position: relative;
	width: 100%;
	height: 100%;
	max-height: var(--music-drawer-height, 12rem);
	min-height: 0;
	overflow-y: auto;
	overflow-x: hidden;
	overscroll-behavior: contain;
	scrollbar-width: none;
	padding-block: var(--m3e-space-3);
	mask-image: linear-gradient(
		transparent,
		currentColor 12%,
		currentColor 88%,
		transparent
	);
	animation: appear var(--m3e-duration-short)
		var(--m3e-easing-emphasized-decelerate);
}
.timed {
	padding-block: calc(var(--music-drawer-height, 12rem) / 2 - 1.625rem);
}
.line {
	display: grid;
	align-content: center;
	gap: 2px;
	width: 100%;
	min-height: 3.25rem;
	margin: 0;
	padding: var(--m3e-space-1) var(--m3e-space-3);
	border-radius: var(--shape-corner-m);
	overflow-wrap: anywhere;
	text-align: center;
	color: inherit;
	font: var(--m3e-type-body-medium);
	transition: color var(--m3e-duration-medium) var(--m3e-easing-standard);
}
.line:focus:not(:focus-visible, :hover, :active)::before {
	opacity: 0;
}
.line span {
	transition: transform var(--m3e-duration-medium)
		var(--m3e-easing-emphasized-decelerate);
}
.line small {
	font: var(--m3e-type-body-small);
}
.line[aria-current] {
	color: var(--primary);
}
.line[aria-current] span {
	font-weight: 700;
	transform: scale(1.07);
}
.follow {
	position: absolute;
	right: var(--m3e-space-1);
	top: var(--m3e-space-2);
	display: grid;
	place-items: center;
	width: 2.5rem;
	height: 2.5rem;
	border-radius: 50%;
	background: var(--secondary-container);
	color: var(--on-secondary-container);
	font-size: 1.25rem;
	animation: appear var(--m3e-duration-short)
		var(--m3e-easing-emphasized-decelerate);
}
.below {
	top: auto;
	bottom: var(--m3e-space-2);
}
.below :global(svg) {
	transform: rotate(180deg);
}
@keyframes appear {
	from {
		opacity: 0;
		translate: 0 var(--m3e-space-1);
	}
}
</style>
