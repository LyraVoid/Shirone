<script lang="ts">
import Button from "@components/atoms/action/Button.svelte";
import Icon from "@components/atoms/display/Icon.svelte";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import { reveal } from "@utils/motion";
import type { GameItem, GameStatus } from "@/types/gamesConfig";

let { game, delay = 0 }: { game: GameItem; delay?: number } = $props();

let coverFailed = $state(false);

const statusMeta: Record<GameStatus, { key: I18nKey; icon: string }> = {
	playing: {
		key: I18nKey.gamesStatusPlaying,
		icon: "material-symbols:play-circle-outline-rounded",
	},
	completed: {
		key: I18nKey.gamesStatusCompleted,
		icon: "material-symbols:trophy-outline-rounded",
	},
	backlog: {
		key: I18nKey.gamesStatusBacklog,
		icon: "material-symbols:hourglass-empty-rounded",
	},
	wishlist: {
		key: I18nKey.gamesStatusWishlist,
		icon: "material-symbols:bookmark-outline-rounded",
	},
};

const meta = $derived(statusMeta[game.status]);
const showCover = $derived(Boolean(game.cover) && !coverFailed);
</script>

<article
	class={`collection-card game-card ${showCover ? "game-card--with-cover" : "game-card--no-cover"} ${game.featured ? "game-card--featured" : ""}`}
	data-game={game.id}
	data-ssr-shown={typeof document === "undefined" ? "" : undefined}
	use:reveal={{ delay }}
>
	<div class="game-card__banner collection-card__media">
		{#if showCover}
			<img
				class="game-card__cover"
				src={game.cover}
				alt={game.name}
				loading="lazy"
				decoding="async"
				onerror={() => (coverFailed = true)}
			/>
		{:else}
			<span class="game-card__banner-icon" aria-hidden="true">
				<Icon icon={game.icon ?? "material-symbols:sports-esports-outline-rounded"} />
			</span>
		{/if}
	</div>

	<div class="game-card__body collection-card__body">
		<div class="collection-card__header">
			<div class="collection-card__heading">
				<h2 class="game-card__title">{game.name}</h2>
				<div class="collection-card__subtitle">
					<span class="game-card__developer">{game.developer}</span>
					<span class="game-card__status collection-card__status" data-status={game.status}>
						<Icon icon={meta.icon} aria-hidden="true" />
						{i18n(meta.key)}
					</span>
				</div>
			</div>
			{#if game.featured}
				<span class="game-card__featured collection-card__featured" title={i18n(I18nKey.gamesFeatured)}>
					<Icon icon="material-symbols:star-rounded" aria-hidden="true" />
					<span class="sr-only">{i18n(I18nKey.gamesFeatured)}</span>
				</span>
			{/if}
		</div>
		<div class="game-card__meta collection-card__row">
			{#if game.rating !== undefined}
				<span class="game-card__rating">
					<span class="sr-only">{i18n(I18nKey.ratingLabel)}</span>
					<Icon icon="material-symbols:star-rounded" aria-hidden="true" />
					<span>{game.rating.toFixed(1)}</span>
				</span>
			{/if}
			{#if game.hours !== undefined}
				<span class="game-card__hours">
					<Icon icon="material-symbols:timer-outline-rounded" aria-hidden="true" />
					{game.hours}
					{i18n(I18nKey.gamesHours)}
				</span>
			{/if}
			{#if game.platform}
				<span class="game-card__platform">
					<Icon icon="material-symbols:sports-esports-outline-rounded" aria-hidden="true" />
					{game.platform}
				</span>
			{/if}
			{#if game.year}
				<span class="game-card__year">{game.year}</span>
			{/if}
		</div>

		<p class="game-card__description">{game.description}</p>

		{#if game.tags && game.tags.length > 0}
			<ul class="game-card__tags collection-card__row" aria-label={i18n(I18nKey.tags)}>
				{#each game.tags as tag}
					<li class="game-card__tag collection-card__tag">{tag}</li>
				{/each}
			</ul>
		{/if}

		{#if game.link}
			<div class="game-card__footer collection-card__row collection-card__footer">
				<Button
					variant="text"
					size="xsmall"
					icon="material-symbols:arrow-outward-rounded"
					label={i18n(I18nKey.gamesViewDetails)}
					href={game.link}
					target="_blank"
					rel="noopener noreferrer"
				/>
			</div>
		{/if}
	</div>
</article>

<style lang="stylus">
@import "../../styles/collection-card.styl"

.game-card
	&__cover
		object-fit: cover
	&__banner-icon
		font: var(--m3e-type-display-large)
		color: var(--primary)
	&__meta > span
		display: inline-flex
		align-items: center
		gap: var(--m3e-space-1)
		> :global(svg)
			color: var(--primary)
	&__year
		margin-inline-start: auto
	&__tags
		margin: 0
		padding: 0
		list-style: none
</style>
