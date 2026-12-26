<script lang="ts">
import Dialog from "@components/atoms/overlay/Dialog.svelte";
import { EASING_EMPHASIZED, prefersReducedMotion } from "@utils/motion";
import { resolveOnlineCover } from "@utils/music/cover";
import { onMount, type Snippet, tick } from "svelte";
import type { TrackDescriptor } from "@/types/musicConfig";

let {
	open = $bindable(),
	artwork,
	transport,
	queue,
	words,
	labels,
	available,
	title,
	artist,
	track,
	origin,
	onempty,
	status,
	error,
}: {
	open: boolean;
	artwork: Snippet<[Snippet?, boolean?]>;
	transport: Snippet<[boolean, boolean, () => void]>;
	queue: Snippet;
	words: Snippet<[boolean, (retry: boolean) => void]>;
	labels: {
		playerTitle: string;
		queueTitle: string;
		lyricsTitle: string;
		coverTitle: string;
		close: string;
	};
	available: boolean;
	title: string;
	artist: string;
	track: TrackDescriptor | null;
	origin: HTMLElement | null;
	onempty: (retry: boolean) => void;
	status: string;
	error: string;
} = $props();

const narrow = window.matchMedia("(max-width: 46rem)");
let mobile = $state(narrow.matches);
let showWords = $state(false);
let showQueue = $state(false);
let compact = $state(false);
let stage = $state<HTMLElement>();
let sheet = $state<HTMLDialogElement>();
const reading = $derived(available && (mobile ? showWords : !showQueue));
const listing = $derived(mobile ? showQueue : !reading && !compact);
const trackId = $derived(track?.id);

onMount(() => {
	const resize = () => {
		mobile = narrow.matches;
		showQueue = false;
		showWords = false;
	};
	narrow.addEventListener("change", resize);
	return () => narrow.removeEventListener("change", resize);
});

$effect(() => {
	if (!stage) {
		compact = false;
		showQueue = false;
		showWords = false;
	}
	if (mobile || available) compact = false;
	if (!available) showWords = false;
});

$effect(() => {
	if (!mobile || !sheet) return;
	if (showQueue && open) sheet.showModal();
	else sheet.close();
});

$effect(() => {
	if (!listing || !open || !trackId) return;
	const container = stage;
	void tick().then(() => {
		if (!container || !listing || !open) return;
		const item = container.querySelector<HTMLElement>(
			'[aria-current="true"].music-player__playlist-item',
		);
		const list = item?.closest("ol");
		if (item && list)
			list.scrollTop +=
				item.getBoundingClientRect().top -
				list.getBoundingClientRect().top -
				(list.clientHeight - item.offsetHeight) / 2;
	});
});

let decodedTrackId = $state<string>();
const showCover = $derived(
	(open && !(mobile && showQueue)) || decodedTrackId === trackId,
);

function loadCover(node: HTMLImageElement, current: TrackDescriptor) {
	const controller = new AbortController();
	const { signal } = controller;
	const clearSource = () => {
		node.removeAttribute("srcset");
		node.removeAttribute("src");
	};
	const cancel = () => {
		controller.abort();
		clearSource();
	};
	let timeout: ReturnType<typeof setTimeout>;
	async function load(width: number) {
		const src =
			current.coverHD ??
			(current.metingCover && current.cover
				? await resolveOnlineCover(
						current.cover,
						width * window.devicePixelRatio,
						signal,
					)
				: undefined);
		if (signal.aborted || !src) return;
		if (current.coverHDSrcset) {
			node.sizes = `${width}px`;
			node.srcset = current.coverHDSrcset;
		}
		node.src = src;
		await node.decode();
		if (!signal.aborted) {
			node.classList.add("ready");
			decodedTrackId = current.id;
		}
	}
	const observer = new ResizeObserver(() => {
		const width = node.clientWidth;
		if (!width || signal.aborted) return;
		observer.disconnect();
		timeout = setTimeout(() => {
			node.hidden = true;
			cancel();
		}, 8_000);
		void load(width)
			.catch(() => {
				if (signal.aborted) return;
				node.hidden = true;
				clearSource();
			})
			.finally(() => clearTimeout(timeout));
	});
	observer.observe(node);
	return {
		destroy() {
			observer.disconnect();
			if (decodedTrackId === current.id) decodedTrackId = undefined;
			clearTimeout(timeout);
			cancel();
		},
	};
}

function animateCover(node: HTMLElement) {
	let animation: Animation | undefined;
	const frame = requestAnimationFrame(() => {
		const from = origin
			?.querySelector(".music-player__cover")
			?.getBoundingClientRect();
		if (
			!from?.width ||
			prefersReducedMotion() ||
			!node.closest("dialog")?.getAnimations().length
		)
			return;
		const to = node.getBoundingClientRect();
		if (!to.width) return;
		const dx = from.x + from.width / 2 - to.x - to.width / 2;
		const dy = from.y + from.height / 2 - to.y - to.height / 2;
		const small = `translate(${dx}px,${dy}px) scale(${from.width / to.width})`;
		node.style.setProperty("--from-cover", small);
		animation = node.animate([{ transform: small }, { transform: "none" }], {
			duration: 400,
			easing: EASING_EMPHASIZED,
		});
	});
	return {
		destroy: () => {
			cancelAnimationFrame(frame);
			animation?.cancel();
		},
	};
}

function toggleQueue() {
	if (!mobile && !available) {
		compact = !compact;
		return;
	}
	showQueue = !showQueue;
}
function empty(retry: boolean) {
	onempty(retry);
	showWords = false;
	showQueue = !mobile;
}
</script>

{#snippet highResolution()}
	{#if showCover && (track?.coverHD || track?.metingCover)}
		{#key trackId}
			<img class="hd" alt="" use:loadCover={track} />
		{/key}
	{/if}
{/snippet}

<Dialog bind:open title={labels.playerTitle} class="music-full">
	<div class="stage" class:compact bind:this={stage}>
		{#if track?.cover}
			{#key track.cover}<img class="wash" src={track.cover} alt="" />{/key}
		{/if}
		<div class="deck">
			<div class="visual">
				{#if mobile && reading}
					<div class="verses">{@render words(open,empty)}</div>
				{:else}
					<div class="art" use:animateCover>
						{@render artwork(highResolution, !mobile)}
						{#if mobile && available}<button class="to-lyrics" type="button" aria-label={labels.lyricsTitle} onclick={()=>showWords=true}></button>{/if}
					</div>
				{/if}
			</div>
			<div class="info">
				<h2>{title}</h2>
				<p>{artist}{track?.album ? ` · ${track.album}` : ""}</p>
			</div>
			{#if mobile && available}
				<button class="switch m3-state-layer" type="button" onclick={()=>showWords=!showWords}>{reading ? labels.coverTitle : labels.lyricsTitle}</button>
			{/if}
			<div class="transport">{@render transport(true,listing,toggleQueue)}</div>
		</div>
		{#if mobile}
			<dialog class="sheet" bind:this={sheet} aria-label={labels.queueTitle} onclose={()=>showQueue=false}>
				<header><strong>{labels.queueTitle}</strong><button class="switch m3-state-layer" type="button" onclick={()=>showQueue=false}>{labels.close}</button></header>
				<div id="full-music-playlist">{@render queue()}</div>
			</dialog>
		{:else}
			<section class="side" hidden={compact}>
				{#if available}
					<div class="tabs">
						<button type="button" class="m3-state-layer" aria-pressed={reading} onclick={()=>showQueue=false}>{labels.lyricsTitle}</button>
						<button type="button" class="m3-state-layer" aria-pressed={listing} onclick={()=>showQueue=true}>{labels.queueTitle}</button>
					</div>
				{:else}
					<h3>{labels.queueTitle}</h3>
				{/if}
				<div class="verses" hidden={!reading}>{#if reading}{@render words(open,empty)}{/if}</div>
				<div id="full-music-playlist" hidden={!listing}>{@render queue()}</div>
			</section>
		{/if}
		{#if error}<p class="music-player__error" role="alert">{error}</p>{:else}<span class="sr-only" role="status">{status}</span>{/if}
	</div>
</Dialog>

<style>
:global(html:has(dialog.music-full[open])) {
	overflow: hidden;
}
:global(dialog.m3-dialog.music-full) {
	width: min(62rem, 94vw);
	max-width: 96vw;
	max-height: 96dvh;
	background: var(--surface-container);
	isolation: isolate;
	transition: width var(--m3e-duration-medium) var(--m3e-easing-emphasized-decelerate);
	overflow: auto;
	overscroll-behavior: contain;
}
:global(.m3-dialog.music-full .m3-dialog__title) {
	font: var(--m3e-type-title-medium);
	color: var(--on-surface-variant);
}
.stage {
	display: grid;
	grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.08fr);
	gap: clamp(1rem, 4vw, 4rem);
	padding: var(--m3e-space-4);
	color: var(--on-surface);
	--music-drawer-height: clamp(18rem, 52dvh, 30rem);
}
.stage :global(.music-player__error) {grid-column: 1 / -1;}
.compact {
	grid-template-columns: minmax(0, 1fr);
}
.side[hidden] {
	display: none;
}
:global(dialog.m3-dialog.music-full:has(.compact)) {
	width: min(32rem, 94vw);
}
:global(.music-full.closing) .art {
	animation: fold var(--m3e-duration-medium)
		var(--m3e-easing-emphasized-accelerate) forwards;
}
@keyframes fold {
	to {
		transform: var(--from-cover, none);
	}
}
.stage :global(.music-player__playlist-item) {
	min-height: 4rem;
	padding-inline: var(--m3e-space-3);
	border-radius: var(--shape-corner-l);
}
.stage :global(.music-player__playlist-copy strong) {
	font: var(--m3e-type-title-medium);
}
.stage :global(.music-player__playlist-copy span) {
	font: var(--m3e-type-body-medium);
}
.stage :global(.music-player__playlist-item time) {
	font: var(--m3e-type-label-medium);
}
.wash {
	position: absolute;
	inset: 0;
	width: 100%;
	height: 100%;
	object-fit: cover;
	filter: blur(72px) saturate(1.4);
	mask-image: linear-gradient(125deg, currentColor, transparent 85%);
	opacity: 0.24;
	z-index: -1;
	pointer-events: none;
	animation: fade var(--m3e-duration-long) var(--m3e-easing-standard);
}
.deck,
.side {
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	min-width: 0;
	gap: var(--m3e-space-4);
}
.visual {
	display: grid;
	grid-template-columns: minmax(0, 1fr);
	place-items: center;
	width: 100%;
	min-height: 0;
}
.art {
	position: relative;
	width: min(100%, 36dvh, 20rem);
	aspect-ratio: 1;
}
.art :global(.music-player__cover) {
	width: 100%;
	height: 100%;
}
.art :global(.music-player__cover-media > svg) {
	width: 40%;
	height: 40%;
}
.art :global(.music-player__cover-overlay > svg) {
	width: 3rem;
	height: 3rem;
}
.hd {
	position: absolute;
	inset: 0;
	object-fit: contain;
	background: var(--secondary-container);
	opacity: 0;
	pointer-events: none;
}
@media (prefers-reduced-motion: no-preference) {
	:global(html:not(.motion-reduced)) .hd {
		transition: opacity var(--m3e-duration-medium) var(--m3e-easing-standard);
	}
}
.hd:global(.ready) {
	opacity: 1;
}
.to-lyrics {
	position: absolute;
	inset: 0;
	border-radius: var(--shape-corner-xl);
}
.info {
	width: 100%;
	text-align: center;
	overflow-wrap: anywhere;
}
h2 {
	font: var(--m3e-type-headline-small);
	font-weight: 650;
	display: -webkit-box;
	-webkit-line-clamp: 2;
	-webkit-box-orient: vertical;
	overflow: hidden;
}
p {
	font: var(--m3e-type-body-large);
	color: var(--on-surface-variant);
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}
.transport {
	width: min(100%, 24rem);
}
.transport :global(.music-player__controls) {
	margin-top: var(--m3e-space-2);
}
.transport :global(.music-player__time-display) {
	font: var(--m3e-type-label-large);
}
.tabs {
	display: flex;
	gap: 2px;
}
.tabs button,
.switch {
	--button-height: 2.75rem;
	min-height: var(--button-height);
	padding-inline: var(--m3e-space-4);
	background: var(--surface-container-highest);
	font: var(--m3e-type-label-large);
	border-radius: calc(var(--button-height) / 2);
}
.tabs button:first-child {
	border-start-end-radius: var(--shape-corner-s);
	border-end-end-radius: var(--shape-corner-s);
}
.tabs button:last-child {
	border-start-start-radius: var(--shape-corner-s);
	border-end-start-radius: var(--shape-corner-s);
}
.tabs button[aria-pressed="true"] {
	background: var(--secondary-container);
	color: var(--on-secondary-container);
	border-radius: calc(var(--button-height) / 2);
}
h3,
header {
	font: var(--m3e-type-title-medium);
}
.verses,
#full-music-playlist {
	width: 100%;
	height: var(--music-drawer-height);
	min-height: 0;
	animation: fade var(--m3e-duration-medium) var(--m3e-easing-standard);
}
.verses :global(.lines.timed) {
	padding-block: calc(var(--music-drawer-height) / 2 - 2.25rem);
}
.verses :global(.lyrics .line) {
	font: var(--m3e-type-title-large);
	min-height: 4.5rem;
	padding-block: var(--m3e-space-2);
}
.verses :global(.lyrics .line small) {
	font: var(--m3e-type-body-medium);
}
.sheet #full-music-playlist {
	height: auto;
}
.sheet {
	margin: auto 0 0;
	width: 100%;
	max-width: none;
	background: var(--surface-container-high);
	color: var(--on-surface);
	padding: var(--m3e-space-4);
	padding-bottom: max(1rem, env(safe-area-inset-bottom));
	border-radius: var(--shape-corner-xl) var(--shape-corner-xl) 0 0;
	--music-drawer-height: min(60dvh, 30rem);
	animation: rise var(--m3e-duration-medium)
		var(--m3e-easing-emphasized-decelerate);
}
.sheet::backdrop {
	background: color-mix(in srgb, var(--mc-scrim, var(--on-surface)) 32%, transparent);
}
header {
	display: flex;
	justify-content: space-between;
	align-items: center;
	margin-bottom: var(--m3e-space-3);
}
@keyframes fade {
	from {
		opacity: 0;
	}
}
@keyframes rise {
	from {
		transform: translateY(100%);
	}
}
@media (max-width: 46rem) {
	:global(dialog.m3-dialog.music-full) {
		width: 100%;
		height: 100dvh;
		max-height: 100dvh;
		max-width: 100%;
		border-radius: 0;
		padding: max(1rem, env(safe-area-inset-top)) 1rem
			max(1rem, env(safe-area-inset-bottom));
	}
	.stage {
		display: block;
		padding: 0;
		--music-drawer-height: clamp(12rem, calc(100dvh - 26rem), 55dvh);
	}
	.deck {
		min-height: calc(
			100dvh -
			6rem -
			env(safe-area-inset-bottom) -
			env(safe-area-inset-top)
		);
		gap: var(--m3e-space-3);
	}
	.visual {
		height: var(--music-drawer-height);
	}
	.art {
		width: min(84vw, var(--music-drawer-height), 22rem);
	}
	.verses :global(.lyrics .line) {
		font: var(--m3e-type-title-medium);
	}
}
</style>
