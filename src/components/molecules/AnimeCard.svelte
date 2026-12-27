<script lang="ts">
import Icon from "@components/atoms/display/Icon.svelte";
import Skeleton from "@components/atoms/display/Skeleton.svelte";
import ProgressIndicator from "@components/atoms/feedback/ProgressIndicator.svelte";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import { ANIME_STATUS_META } from "@utils/anime/status";
import { imageFeedback } from "@utils/image-feedback";
import { reveal } from "@utils/motion";
import { url } from "@utils/url-utils";
import type { AnimeItem } from "@/data/anime";

let { anime, delay = 0 }: { anime: AnimeItem; delay?: number } = $props();

const statusMeta = $derived(ANIME_STATUS_META[anime.status]);
const isWatching = $derived(
	anime.status === "watching" && anime.progress !== undefined,
);
const progressRatio = $derived(
	anime.progress && anime.progress.total > 0
		? Math.min(anime.progress.watched / anime.progress.total, 1)
		: 0,
);
const metaLine = $derived(
	[anime.year, anime.studio].filter(Boolean).join(" · "),
);
</script>

<article
	class="anime-card"
	data-status={anime.status}
	data-ssr-shown={typeof document === "undefined" ? "" : undefined}
	style={`--anime-status-bg: ${statusMeta.containerColor}; --anime-status-fg: ${statusMeta.onContainerColor};`}
	use:reveal={{ delay }}
>
	{#snippet coverContent()}
		{#if anime.cover}
			<img
				class="anime-card__cover-img"
				src={url(anime.cover)}
				alt={anime.title}
				loading="lazy"
				referrerpolicy="no-referrer"
				use:imageFeedback={anime.cover}
			/>
			<span class="anime-card__loading" aria-hidden="true">
				<Skeleton width="100%" height="100%" radius="0" />
			</span>
		{/if}
		<span class="anime-card__placeholder" aria-hidden="true">
			<Icon icon="material-symbols:live-tv-outline-rounded" />
		</span>
		<span class="anime-card__scrim" aria-hidden="true"></span>
		{#if anime.link}
			<span class="anime-card__play" aria-hidden="true">
				<span class="anime-card__play-disc">
					<Icon icon="material-symbols:play-arrow-rounded" />
				</span>
			</span>
		{/if}
		<span class="anime-card__rating">
			<Icon icon="material-symbols:star-rounded" aria-hidden="true" />
			<span>{anime.rating}</span>
		</span>
	{/snippet}

	{#if anime.link}
		<a
			class="anime-card__cover"
			href={anime.link}
			target="_blank"
			rel="noopener noreferrer"
			aria-label={`${anime.title} · ${i18n(I18nKey.ratingLabel)} ${anime.rating}`}
		>
			{#if !anime.cover}
				<span class="sr-only">{anime.title}</span>
			{/if}
			{@render coverContent()}
		</a>
	{:else}
		<div class="anime-card__cover">
			{@render coverContent()}
		</div>
	{/if}

	<div class="anime-card__body">
		<span class="anime-card__status">
			<Icon icon={statusMeta.icon} aria-hidden="true" />
			<span>{i18n(statusMeta.key)}</span>
		</span>

		<h2 class="anime-card__title" title={anime.title}>{anime.title}</h2>

		{#if isWatching && anime.progress}
			<div class="anime-card__progress">
				<span class="anime-card__progress-track">
					<ProgressIndicator
						progress={progressRatio}
						wavy
						color={statusMeta.color}
						label={`${anime.progress.watched}/${anime.progress.total}`}
					/>
				</span>
				<span class="anime-card__progress-text">{anime.progress.watched}/{anime.progress.total}</span>
			</div>
		{/if}

		{#if anime.description}
			<p class="anime-card__desc">{anime.description}</p>
		{/if}

		{#if metaLine}
			<p class="anime-card__meta">{metaLine}</p>
		{/if}

		{#if anime.genres.length > 0}
			<div class="anime-card__genres">
				{#each anime.genres as genre (genre)}
					<span class="anime-card__genre">#{genre}</span>
				{/each}
			</div>
		{/if}
	</div>
</article>

<style lang="stylus">
.anime-card
	position: relative
	display: flex
	flex-direction: column
	box-sizing: border-box
	overflow: hidden
	border-radius: var(--shape-corner-l)
	background: var(--card-bg)
	border: 1px solid var(--outline-variant)
	transition:
		background-color var(--m3e-duration-medium) var(--m3e-easing-standard),
		box-shadow var(--m3e-duration-medium) var(--m3e-easing-emphasized-decelerate),
		transform var(--m3e-duration-medium) var(--m3e-easing-emphasized-decelerate)

	&:has(a.anime-card__cover:hover)
		background: unquote("color-mix(in oklab, var(--on-surface) 2%, var(--card-bg))")
		box-shadow: var(--m3e-elevation-1)
		transform: translateY(-2px)

	&:has(a.anime-card__cover:focus-visible)
		outline: 2px solid var(--primary)
		outline-offset: 2px

	&__cover
		position: relative
		display: block
		aspect-ratio: 2 / 3
		overflow: hidden
		background: linear-gradient(160deg,
			unquote("color-mix(in oklab, var(--primary) 14%, var(--surface-container-high))"),
			var(--surface-container-highest))
		text-decoration: none

	a.anime-card__cover:focus-visible
		outline: none

	&__cover-img
		display: block
		width: 100%
		height: 100%
		object-fit: cover
		transition: transform var(--m3e-duration-long) var(--m3e-easing-emphasized-decelerate), opacity var(--m3e-duration-short) var(--m3e-easing-standard)
		&:global([data-image-state="pending"]), &:global([data-image-state="error"])
			opacity: 0
		a.anime-card__cover:hover &
			transform: scale(1.04)

	&__scrim
		position: absolute
		inset: 0
		pointer-events: none
		background: linear-gradient(180deg, rgba(0, 0, 0, 0.28) 0%, transparent 26%, transparent 70%, rgba(0, 0, 0, 0.2) 100%)

	&__play
		position: absolute
		inset: 0
		display: flex
		align-items: center
		justify-content: center
		background: unquote("color-mix(in srgb, #000 32%, transparent)")
		opacity: 0
		transition: opacity var(--m3e-duration-medium) var(--m3e-easing-emphasized-decelerate)
		pointer-events: none

	&__play-disc
		display: flex
		align-items: center
		justify-content: center
		width: 3.5rem
		height: 3.5rem
		border-radius: var(--shape-corner-l)
		background: var(--primary-container)
		color: var(--on-primary-container)
		box-shadow: var(--m3e-elevation-2)
		transform: scale(0.75) rotate(-10deg)
		transition:
			border-radius var(--m3e-duration-long) var(--m3e-easing-emphasized),
			transform var(--m3e-duration-long) var(--m3e-easing-emphasized-decelerate)
		> :global(svg)
			width: 1.75rem
			height: 1.75rem

	a.anime-card__cover:hover &__play,
	a.anime-card__cover:focus-visible &__play
		opacity: 1

	a.anime-card__cover:hover &__play-disc,
	a.anime-card__cover:focus-visible &__play-disc
		border-radius: var(--shape-corner-full)
		transform: scale(1) rotate(0deg)

	&__placeholder
		position: absolute
		inset: 0
		display: flex
		align-items: center
		justify-content: center
		color: unquote("color-mix(in oklab, var(--primary) 45%, var(--on-surface-variant))")
		> :global(svg)
			width: 2.5rem
			height: 2.5rem

	&__cover:has(:global(img:not([data-image-state="error"]))) .anime-card__placeholder
		display: none

	&__loading
		display: none
		position: absolute
		inset: 0
		pointer-events: none

	&__cover:has(:global(img[data-image-state="pending"])) .anime-card__loading
		display: block

	&__rating
		position: absolute
		top: var(--m3e-space-2)
		right: var(--m3e-space-2)
		z-index: 2
		display: inline-flex
		align-items: center
		gap: 0.125rem
		padding: 0.25rem 0.5rem
		border-radius: var(--shape-corner-s)
		background: unquote("color-mix(in srgb, #000 62%, transparent)")
		backdrop-filter: blur(0.5rem)
		-webkit-backdrop-filter: blur(0.5rem)
		color: #fff
		font: var(--m3e-type-label-medium)
		font-variant-numeric: tabular-nums
		> :global(svg)
			width: 0.875rem
			height: 0.875rem
			color: var(--tertiary)

	&__body
		display: flex
		flex-direction: column
		flex: 1
		min-width: 0
		gap: var(--m3e-space-2)
		padding: var(--m3e-space-3) var(--m3e-space-4) var(--m3e-space-4)

	&__status
		display: inline-flex
		align-self: flex-start
		align-items: center
		gap: 0.25rem
		padding: 0.1875rem 0.625rem
		border-radius: var(--shape-corner-full)
		background: var(--anime-status-bg)
		color: var(--anime-status-fg)
		font: var(--m3e-type-label-medium)
		> :global(svg)
			width: 0.875rem
			height: 0.875rem

	&__title
		margin: 0
		color: var(--on-surface)
		font: var(--m3e-type-title-medium)
		display: -webkit-box
		-webkit-line-clamp: 2
		-webkit-box-orient: vertical
		overflow: hidden

	&__desc
		margin: 0
		color: var(--on-surface-variant)
		font: var(--m3e-type-body-small)
		line-height: 1.45
		display: -webkit-box
		-webkit-line-clamp: 2
		-webkit-box-orient: vertical
		overflow: hidden

	&__progress
		display: flex
		align-items: center
		gap: var(--m3e-space-3)
		padding: var(--m3e-space-1) 0 0

	&__progress-track
		flex: 1
		min-width: 0

	&__progress-text
		flex-shrink: 0
		color: var(--on-surface-variant)
		font: var(--m3e-type-label-medium)
		font-variant-numeric: tabular-nums

	&__meta
		margin: auto 0 0
		color: var(--on-surface-variant)
		font: var(--m3e-type-body-small)
		white-space: nowrap
		overflow: hidden
		text-overflow: ellipsis

	&__genres
		display: flex
		flex-wrap: wrap
		gap: var(--m3e-space-1)

	&__genre
		padding: 0.125rem 0.5rem
		border-radius: var(--shape-corner-xs)
		background: var(--surface-container-high)
		color: var(--on-surface-variant)
		font: var(--m3e-type-label-small)

:global(html.motion-reduced) .anime-card,
:global(html.motion-reduced) .anime-card__cover-img,
:global(html.motion-reduced) .anime-card__play-disc
	transition: none
	transform: none

@media (prefers-reduced-motion: reduce)
	.anime-card,
	.anime-card__cover-img,
	.anime-card__play-disc
		transition: none
		transform: none
</style>
