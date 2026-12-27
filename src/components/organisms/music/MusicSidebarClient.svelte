<script lang="ts">
import loadFullPlayer from "virtual:shirone-full-player";
import IconButton from "@components/atoms/action/IconButton.svelte";
import Icon from "@components/atoms/display/Icon.svelte";
import ProgressIndicator from "@components/atoms/feedback/ProgressIndicator.svelte";
import Tooltip from "@components/atoms/overlay/Tooltip.svelte";
import {
	CIRCLE_COVER_PATH,
	type MusicCoverEffect,
	nextMusicCoverEffect,
	SLANTED_COVER_PATH,
} from "@utils/music/cover-shapes";
import { onMount, type Snippet, untrack } from "svelte";
import type { ResolvedMusicOptions } from "@/config/musicConfig";
import type {
	MusicErrorCode,
	MusicRuntime,
	MusicSnapshot,
	PlaybackMode,
} from "@/types/musicConfig";

interface Labels {
	full?: {
		viewError: string;
		playerTitle: string;
		lyricsTitle: string;
		queueTitle: string;
		coverTitle: string;
		close: string;
	};
	lyrics?: {
		follow: string;
		base: string;
		byId?: Record<string, { lyrics?: string; translation?: string }>;
	};
	previous: string;
	play: string;
	pause: string;
	next: string;
	mute: string;
	unmute: string;
	playbackMode: string;
	modeSequence: string;
	modeRepeatOne: string;
	modeShuffle: string;
	progress: string;
	volume: string;
	coverEffect: string;
	coverEffectNames: Record<MusicCoverEffect, string>;
	showPlaylist: string;
	hidePlaylist: string;
	empty: string;
	loading: string;
	notRequested: string;
	nowPlaying: string;
	errors: Record<MusicErrorCode, string>;
}

interface Props {
	options: ResolvedMusicOptions;
	labels: Labels;
}

let { options, labels }: Props = $props();
let runtime = $state<MusicRuntime | null>(null);
const hasInitialTracks = options.playlist.length > 0;
const hasMeting =
	(options.provider === "meting" || options.provider === "mixed") &&
	Boolean(options.meting?.id);

let snapshot = $state<MusicSnapshot>({
	playlist: options.playlist,
	currentIndex: hasInitialTracks ? 0 : -1,
	currentTrack: options.playlist[0] ?? null,
	status: "idle",
	currentTime: 0,
	duration: options.playlist[0]?.duration ?? 0,
	volume: options.defaultVolume,
	muted: false,
	mode: options.defaultMode,
	error: hasInitialTracks || hasMeting ? null : "empty-playlist",
});
let failedOpen = $state(false);
let fullOpen = $state(false);
let fullModule = $state.raw<typeof import("./MusicFull.svelte")>();
let drawer = $state<"lyrics" | "playlist" | null>(null);
const playlistOpen = $derived(drawer === "playlist");
const lyricsOpen = $derived(drawer === "lyrics");
let lyricPanel = $state.raw<typeof import("./MusicLyrics.svelte") | null>(null);
let lyricButton = $state<HTMLButtonElement | null>(null);
let playerEl = $state<HTMLElement | null>(null);
let coverEffect = $state<MusicCoverEffect>(
	untrack(() => options.coverEffect) ?? "rotating-cookie",
);
const clipId = $props.id();
const discMaskId = `${clipId}-disc-mask`;
const playlistId = "sidebar-music-playlist";

const modeLabels: Record<PlaybackMode, string> = {
	sequence: labels.modeSequence,
	"repeat-one": labels.modeRepeatOne,
	shuffle: labels.modeShuffle,
};
const modeIcons: Record<PlaybackMode, string> = {
	sequence: "material-symbols:repeat-rounded",
	"repeat-one": "material-symbols:repeat-one-rounded",
	shuffle: "material-symbols:shuffle-rounded",
};

const playing = $derived(snapshot.status === "playing");
const loading = $derived(snapshot.status === "loading");
const hasTracks = $derived(snapshot.playlist.length > 0);
// meting 源配置了但尚未发起过请求：此时既不是「正在加载」也不是「歌单为空」，
// 显示「尚未请求」占位，不能把「尚未请求」谎报成「正在加载」（见 issue #58）。
const notYetRequested = $derived(
	hasMeting &&
		!hasTracks &&
		snapshot.status === "idle" &&
		snapshot.error === null,
);
const currentTitle = $derived(
	snapshot.currentTrack?.title ??
		(loading
			? labels.loading
			: notYetRequested
				? labels.notRequested
				: labels.empty),
);
const currentArtist = $derived(
	snapshot.currentTrack?.artist ?? (loading ? "..." : "—"),
);

const modeLabel = $derived(modeLabels[snapshot.mode]);
const modeIcon = $derived(modeIcons[snapshot.mode]);
const duration = $derived(Math.max(0, snapshot.duration));
let draggingSeek = $state(false);
let dragTime = $state<number | null>(null);

const currentEffectiveTime = $derived(
	draggingSeek && dragTime !== null ? dragTime : snapshot.currentTime,
);
const progressMax = $derived(duration > 0 ? duration : 1);
const progressRatio = $derived(
	duration > 0 ? Math.min(Math.max(currentEffectiveTime / duration, 0), 1) : 0,
);
const displayTime = $derived(formatTime(currentEffectiveTime));
const displayDuration = $derived(formatTime(duration));
const progressLabel = $derived(
	labels.progress
		.replace("{current}", displayTime)
		.replace("{duration}", displayDuration),
);
const volumeLabel = $derived(
	labels.volume.replace("{volume}", String(Math.round(snapshot.volume * 100))),
);
const coverEffectLabel = $derived(
	labels.coverEffect.replace(
		"{effect}",
		labels.coverEffectNames[coverEffect] ?? coverEffect,
	),
);
const liveMessage = $derived.by(() => {
	if (snapshot.error && snapshot.status === "error")
		return labels.errors[snapshot.error];
	if (snapshot.status === "loading") return labels.loading;
	if (snapshot.currentTrack && snapshot.status === "playing") {
		return labels.nowPlaying.replace("{title}", snapshot.currentTrack.title);
	}
	return "";
});

let emptySources = $state.raw(new Set<string>());
const lyricSource = $derived(
	snapshot.currentTrack &&
		(
			labels.lyrics?.byId?.[snapshot.currentTrack.id]?.lyrics ??
			snapshot.currentTrack.lyrics
		)?.trim(),
);
const available = $derived(
	!!labels.lyrics && !!lyricSource && !emptySources.has(lyricSource),
);
$effect(() => {
	if (!available && lyricsOpen) drawer = null;
	if (lyricButton) lyricButton.hidden = !available;
	lyricButton?.setAttribute("aria-expanded", String(lyricsOpen));
});

function closeEmptyLyrics(retry: boolean): void {
	if (!retry && lyricSource)
		emptySources = new Set(emptySources).add(lyricSource);
	if (lyricsOpen) drawer = null;
}

function toggleLyrics(): void {
	if (!available) return;
	drawer = lyricsOpen ? null : "lyrics";
}

$effect(() => {
	if ((lyricsOpen || fullOpen) && available && !lyricPanel)
		void import("./MusicLyrics.svelte")
			.then((module) => {
				lyricPanel = module;
			})
			.catch(() => {
				if (lyricsOpen) drawer = null;
				if (fullOpen) failedOpen = true;
			});
});

onMount(() => {
	const expand =
		loadFullPlayer && labels.full
			? playerEl
					?.closest("widget-layout")
					?.querySelector<HTMLButtonElement>(".music-expand")
			: null;
	async function openPlayer() {
		if (!loadFullPlayer || expand?.ariaBusy === "true") return;
		failedOpen = false;
		expand?.setAttribute("aria-busy", "true");
		try {
			fullModule ??= await loadFullPlayer();
			if (!active) return;
			fullOpen = true;
			void runtime?.initialize();
		} catch {
			failedOpen = true;
		} finally {
			expand?.removeAttribute("aria-busy");
		}
	}
	expand?.addEventListener("click", openPlayer);
	if (labels.lyrics) {
		lyricButton =
			playerEl
				?.closest("widget-layout")
				?.querySelector<HTMLButtonElement>(".music-lyrics-toggle") ?? null;
		lyricButton?.addEventListener("click", toggleLyrics);
	}
	let unsubscribe = () => {};
	let active = true;
	let viewportObserver: IntersectionObserver | null = null;
	void import("@utils/music").then(({ getMusicRuntime }) => {
		if (!active) return;
		runtime = getMusicRuntime(options);
		unsubscribe = runtime.subscribe((next) => {
			snapshot = next;
		});
		// preload: "metadata" —— 组件进入视口时预取歌单元数据（仅元信息，不预取音频）。
		// 未配置/配置 "none" 时保持按需：等用户播放或展开播放列表才请求。
		if (
			hasMeting &&
			!hasInitialTracks &&
			options.meting?.preload === "metadata" &&
			playerEl &&
			typeof IntersectionObserver !== "undefined"
		) {
			viewportObserver = new IntersectionObserver(
				(entries) => {
					for (const entry of entries) {
						if (entry.isIntersecting) {
							viewportObserver?.disconnect();
							viewportObserver = null;
							void runtime?.initialize();
						}
					}
				},
				{ rootMargin: "0px", threshold: 0 },
			);
			viewportObserver.observe(playerEl);
		}
	});
	return () => {
		expand?.removeEventListener("click", openPlayer);
		lyricButton?.removeEventListener("click", toggleLyrics);
		active = false;
		viewportObserver?.disconnect();
		viewportObserver = null;
		unsubscribe();
	};
});

function formatTime(value: number): string {
	if (!Number.isFinite(value) || value < 0) return "0:00";
	const seconds = Math.floor(value);
	return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function cycleMode(): void {
	const modes: PlaybackMode[] = ["sequence", "repeat-one", "shuffle"];
	const index = modes.indexOf(snapshot.mode);
	runtime?.setMode(modes[(index + 1) % modes.length]);
}

function togglePlaylist(): void {
	drawer = playlistOpen ? null : "playlist";
	if (playlistOpen) void runtime?.initialize();
}

function cycleCoverEffect(): void {
	coverEffect = nextMusicCoverEffect(coverEffect);
}

function onCoverPointerDown(event: PointerEvent): void {
	if (event.pointerType === "touch")
		(event.currentTarget as HTMLElement).dataset.pressed = "";
}

function onCoverPointerRelease(event: PointerEvent): void {
	delete (event.currentTarget as HTMLElement).dataset.pressed;
}

function onProgressPointerDown(): void {
	draggingSeek = true;
}

function onProgressInput(event: Event): void {
	const val = Number((event.currentTarget as HTMLInputElement).value);
	dragTime = Number.isFinite(val) ? Math.max(0, val) : null;
}

function onProgressChange(event: Event): void {
	const val = Number((event.currentTarget as HTMLInputElement).value);
	cancelSeek();
	if (Number.isFinite(val)) {
		runtime?.seek(Math.max(0, val));
	}
}

function cancelSeek(): void {
	draggingSeek = false;
	dragTime = null;
}

function setVolume(event: Event): void {
	runtime?.setVolume(Number((event.currentTarget as HTMLInputElement).value));
}
</script>

	<div class="music-player" data-music-player bind:this={playerEl}>
		<div class="music-player__track">
			<svg width="0" height="0" class="music-player__clip" class:music-player__clip--playing={playing} data-cover-effect={coverEffect} aria-hidden="true">
				<clipPath id={clipId} clipPathUnits="objectBoundingBox">
					{#if coverEffect === "swaying-square"}
						<rect x="0" y="0" width="1" height="1" rx=".5" />
					{:else if coverEffect === "rounded-square"}
						<rect x="0" y="0" width="1" height="1" rx=".3" />
					{:else if coverEffect === "slanted"}
						<path d={SLANTED_COVER_PATH} />
					{:else}
						<path d={CIRCLE_COVER_PATH} />
					{/if}
				</clipPath>
				<mask id={discMaskId} maskUnits="objectBoundingBox" maskContentUnits="objectBoundingBox" x="-0.05" y="-0.05" width="1.1" height="1.1">
					<circle cx="0.5" cy="0.5" r="0.52" fill="white" />
					<circle class="music-player__disc-hole" cx="0.5" cy="0.5" r="0" fill="black" />
				</mask>
			</svg>
			{@render artwork()}
			<div class="music-player__metadata">
				<strong title={currentTitle}>{currentTitle}</strong>
				<span title={currentArtist}>{currentArtist}</span>
			</div>
		</div>
		{@render transport(false, playlistOpen, togglePlaylist)}

		<div class="music-player__drawer" data-open={drawer !== null}>
			{#if labels.lyrics}
				<div id="sidebar-music-lyrics" class="music-player__panel" inert={!lyricsOpen} aria-hidden={!lyricsOpen}>
					{@render words(lyricsOpen && !fullOpen, closeEmptyLyrics)}
				</div>
			{/if}
			<div
				id={playlistId}
				class="music-player__panel"
				inert={!playlistOpen}
				aria-hidden={!playlistOpen}
			>
				{@render queue()}
			</div>
		</div>
	{#if failedOpen && labels.full}
		<p role="alert" class="music-player__error">{labels.full.viewError}</p>
	{:else if snapshot.error && snapshot.status === "error"}
		<p class="music-player__error">{labels.errors[snapshot.error]}</p>
	{/if}
	<p class="sr-only" aria-live="polite" aria-atomic="true">{liveMessage}</p>
</div>

{#snippet coverContent(overlay?: Snippet)}
	<span class="music-player__cover-media">
		{#if snapshot.currentTrack?.cover}
			<img
				src={snapshot.currentTrack.cover}
				srcset={snapshot.currentTrack.coverSrcset}
				sizes={snapshot.currentTrack.coverSizes}
				width={snapshot.currentTrack.coverWidth}
				height={snapshot.currentTrack.coverHeight}
				alt=""
				loading={overlay ? "eager" : "lazy"}
				decoding="async"
			/>
		{:else}
			<Icon icon="material-symbols:music-note-rounded" aria-hidden="true" />
		{/if}
		{@render overlay?.()}
	</span>
	{#if coverEffect === "disc"}
		<span class="music-player__disc-ring" aria-hidden="true"></span>
	{/if}
{/snippet}

{#snippet artwork(overlay?: Snippet, interactive = true)}
	{#if interactive}
		<button
			type="button"
			class="music-player__cover"
			class:music-player__cover--playing={playing}
			data-cover-effect={coverEffect}
			data-clickable="true"
			aria-label={coverEffectLabel}
			onclick={cycleCoverEffect}
			onpointerdown={onCoverPointerDown}
			onpointerup={onCoverPointerRelease}
			onpointercancel={onCoverPointerRelease}
			onpointerleave={onCoverPointerRelease}
		>
			<span
				class="music-player__cover-inner"
				style:clip-path={`url(#${clipId})`}
				style:--music-disc-mask={coverEffect === "disc" ? `url(#${discMaskId})` : "none"}
			>
				{@render coverContent(overlay)}
				<span class="music-player__cover-overlay" aria-hidden="true">
					<Icon icon="material-symbols:shapes-rounded" aria-hidden="true" />
				</span>
			</span>
		</button>
	{:else}
		<div
			class="music-player__cover"
			class:music-player__cover--playing={playing}
			data-cover-effect={coverEffect}
			style:clip-path={`url(#${clipId})`}
			style:--music-disc-mask={coverEffect === "disc" ? `url(#${discMaskId})` : "none"}
		>
			{@render coverContent(overlay)}
		</div>
	{/if}
{/snippet}

{#snippet transport(large: boolean, queueOpen: boolean, toggleQueue: () => void)}
		<div class="music-player__submeta">
			<div class="music-player__time-display" aria-hidden="true">
				<span>{displayTime}</span>
				<span class="music-player__time-separator">/</span>
				<span>{displayDuration}</span>
			</div>
			<div class="music-player__volume-inline">
				<Tooltip label={snapshot.muted ? labels.unmute : labels.mute} placement="top">
					<IconButton
						icon="material-symbols:volume-up-rounded"
						checkedIcon="material-symbols:volume-off-rounded"
						label={snapshot.muted ? labels.unmute : labels.mute}
						size={large ? "small" : "xsmall"}
						toggle
						checked={snapshot.muted}
						onclick={() => runtime?.setMuted(!snapshot.muted)}
					/>
				</Tooltip>
				<div class="music-player__volume-slider-wrap">
					<input
						type="range"
						min="0"
						max="1"
						step="0.01"
						value={snapshot.volume}
						aria-label={volumeLabel}
						oninput={setVolume}
						class="music-player__volume-slider"
						style={`--vol-pct: ${Math.round(snapshot.volume * 100)}%`}
					/>
				</div>
			</div>
		</div>
	<div class="music-player__progress">
		<div class="music-player__progress-control">
			<ProgressIndicator
				variant="linear"
				wavy
				progress={progressRatio}
				amplitude={playing ? 1 : 0}
				label={progressLabel}
				ariaHidden
				showStop={false}
				showThumb
				class="music-player__progress-visual"
			/>
			<input
				type="range"
				min="0"
				max={progressMax}
				step="0.1"
				value={Math.min(currentEffectiveTime, progressMax)}
				disabled={duration <= 0 || !hasTracks}
				aria-label={progressLabel}
				onpointerdown={onProgressPointerDown}
				onpointerup={onProgressChange}
				onpointercancel={cancelSeek}
				oninput={onProgressInput}
				onchange={onProgressChange}
			/>
		</div>
	</div>

	<div class="music-player__controls">
		<Tooltip label={modeLabel} placement="top">
			<IconButton
				icon={modeIcon}
				label={`${labels.playbackMode}: ${modeLabel}`}
				size={large ? "small" : "xsmall"}
				disabled={!hasTracks}
				onclick={cycleMode}
			/>
		</Tooltip>
		<Tooltip label={labels.previous} placement="top">
			<IconButton
				icon="material-symbols:skip-previous-rounded"
				label={labels.previous}
				size="small"
				disabled={!hasTracks}
				onclick={() => void runtime?.previous()}
			/>
		</Tooltip>
		<Tooltip label={playing ? labels.pause : labels.play} placement="top">
			<IconButton
				icon="material-symbols:play-arrow-rounded"
				checkedIcon="material-symbols:pause-rounded"
				label={playing ? labels.pause : labels.play}
				variant="filled"
				size="medium"
				toggle
				checked={playing}
				disabled={!hasTracks && !hasMeting}
				onclick={() => void runtime?.toggle()}
			/>
		</Tooltip>
		<Tooltip label={labels.next} placement="top">
			<IconButton
				icon="material-symbols:skip-next-rounded"
				label={labels.next}
				size="small"
				disabled={!hasTracks}
				onclick={() => void runtime?.next()}
			/>
		</Tooltip>
		<Tooltip label={queueOpen ? labels.hidePlaylist : labels.showPlaylist} placement="top">
			<IconButton
				icon="material-symbols:queue-music-rounded"
				label={queueOpen ? labels.hidePlaylist : labels.showPlaylist}
				size={large ? "small" : "xsmall"}
				class="music-player__playlist-toggle"
				ariaExpanded={queueOpen}
				ariaControls={large ? "full-music-playlist" : playlistId}
				disabled={!hasTracks && !hasMeting}
				onclick={toggleQueue}
			/>
		</Tooltip>
	</div>
{/snippet}

{#snippet queue()}
	{#if hasTracks}
		<ol class="music-player__playlist">
			{#each snapshot.playlist as track, index (track.id)}
				<li>
					<button
						type="button"
						class={`music-player__playlist-item m3-state-layer${index === snapshot.currentIndex ? " music-player__playlist-item--current" : ""}`}
						aria-current={index === snapshot.currentIndex ? "true" : undefined}
						onclick={() => void runtime?.select(index)}
					>
						<span class="music-player__playlist-index" aria-hidden="true">
							{#if index === snapshot.currentIndex && playing}
								<Icon icon="material-symbols:play-arrow-rounded" />
							{:else}
								{index + 1}
							{/if}
						</span>
						<span class="music-player__playlist-copy">
							<strong>{track.title}</strong>
							{#if track.artist}<span>{track.artist}</span>{/if}
						</span>
						{#if track.duration}
							<time>{formatTime(track.duration)}</time>
						{/if}
					</button>
				</li>
			{/each}
		</ol>
	{:else}
		<p class="music-player__empty">{loading ? labels.loading : labels.empty}</p>
	{/if}
{/snippet}

{#snippet words(open: boolean, onempty: (retry:boolean)=>void)}
	{#if lyricPanel && labels.lyrics}
		{@const Panel = lyricPanel.default}
		<Panel
			{open}
			{onempty}
			source={lyricSource ?? ""}
			track={snapshot.currentTrack}
			time={currentEffectiveTime}
			seek={(t) => runtime?.seek(t)}
			labels={labels.lyrics}
			loading={labels.loading}
		/>
	{:else if open}
		<p class="music-player__empty">{labels.loading}</p>
	{/if}
{/snippet}

{#if fullModule && labels.full}
	{@const Full = fullModule.default}
	<Full bind:open={fullOpen} {artwork} {transport} {queue} {words} labels={labels.full} available={available && !failedOpen}
		title={currentTitle} artist={currentArtist} track={snapshot.currentTrack}
		origin={playerEl} onempty={closeEmptyLyrics} status={liveMessage} error={failedOpen ? labels.full.viewError : snapshot.error && snapshot.status === "error" ? labels.errors[snapshot.error] : ""} />
{/if}
