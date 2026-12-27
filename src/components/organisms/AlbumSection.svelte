<script lang="ts">
import Card from "@components/atoms/display/Card.svelte";
import AlbumCard from "@components/molecules/AlbumCard.svelte";
import CollectionFilters from "@components/molecules/CollectionFilters.svelte";
import PageHeader from "@components/molecules/PageHeader.svelte";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import Icon from "@iconify/svelte";
import { createListHistory } from "@utils/list-history";
import { onMount } from "svelte";
import type { AlbumIndexItem } from "@/types/album";

let {
	albums = [] as AlbumIndexItem[],
	title = i18n(I18nKey.albums),
	subtitle = i18n(I18nKey.albumsBanner),
}: {
	albums?: AlbumIndexItem[];
	title?: string;
	subtitle?: string;
} = $props();
let query = $state("");
let selectedTag = $state("");

const tagItems = $derived(
	Array.from(new Set(albums.flatMap((album) => album.tags)))
		.sort((a, b) => a.localeCompare(b))
		.map((tag) => ({ value: tag, label: tag })),
);

const filtered = $derived.by(() => {
	const normalized = query.trim().toLowerCase();
	return albums.filter((album) => {
		if (selectedTag && !album.tags.includes(selectedTag)) return false;
		if (!normalized) return true;
		return [album.title, album.description, album.location, ...album.tags]
			.join(" ")
			.toLowerCase()
			.includes(normalized);
	});
});

const listHistory = createListHistory({
	read: (params) => {
		query = params.get("q") || "";
		selectedTag = params.get("tag") || "";
	},
	write: (params) => {
		params.delete("q");
		params.delete("tag");
		if (query.trim()) params.set("q", query.trim());
		if (selectedTag) params.set("tag", selectedTag);
	},
	element: () => document.querySelector<HTMLElement>(".album-section"),
});

function setQuery(value: string) {
	query = value;
	listHistory.replace();
}

function setTag(value: string) {
	selectedTag = value;
	listHistory.replace();
}

onMount(() => {
	const disconnect = listHistory.connect();
	listHistory.replace();
	return disconnect;
});
</script>

<Card color="var(--card-bg)" radius="l" class="album-section px-3 py-4 sm:px-8 sm:py-6">
	<PageHeader
		icon="material-symbols:photo-library-outline-rounded"
		{title}
		{subtitle}
	/>

	{#if albums.length > 0}
		<CollectionFilters
			bind:query={() => query, setQuery}
			bind:category={() => selectedTag, setTag}
			items={tagItems}
			label={i18n(I18nKey.albumsFilterLabel)}
			count={`${filtered.length} ${i18n(filtered.length === 1 ? I18nKey.albumsCount : I18nKey.albumsCounts)}`}
		/>
	{/if}

	{#if filtered.length > 0}
		{#key `${selectedTag}|${query}`}
			<div class="album-section__grid">
				{#each filtered as album, index (album.id)}
					<div class="album-section__item" style={`--album-delay: ${Math.min(index, 7) * 45}ms`}>
						<AlbumCard {album} />
					</div>
				{/each}
			</div>
		{/key}
	{:else}
		<div class="album-section__empty" role="status">
			<Icon icon="material-symbols:search-off-rounded" aria-hidden="true" />
			<span>{albums.length === 0 ? i18n(I18nKey.noData) : i18n(I18nKey.albumsNoResults)}</span>
		</div>
	{/if}
</Card>

<style lang="stylus">
@import "../../styles/breakpoints.styl"

.album-section
	display: block
	&__grid
		display: grid
		grid-template-columns: repeat(1, minmax(0, 1fr))
		gap: var(--m3e-space-4)
		padding-top: var(--m3e-space-5)
		@media (min-width: bp-sm)
			grid-template-columns: repeat(2, minmax(0, 1fr))
		/* 1200px 三列阈值：设计专用，非 Tailwind 断点 */
		@media (min-width: 75rem)
			grid-template-columns: repeat(3, minmax(0, 1fr))
	&__item
		display: grid
		min-width: 0
		animation: album-card-in var(--m3e-duration-long) var(--m3e-easing-emphasized-decelerate) both
		animation-delay: var(--album-delay)
	&__empty
		display: grid
		place-items: center
		gap: 0.75rem
		min-height: 12rem
		padding-top: 1.5rem
		color: var(--on-surface-variant)
		font: var(--m3e-type-body-medium)
		> :global(svg)
			width: 2rem
			height: 2rem

@keyframes album-card-in
	from
		opacity: 0
		transform: translateY(0.5rem)
	to
		opacity: 1
		transform: translateY(0)

:global(html.motion-reduced) .album-section__item
	animation: none

@media (prefers-reduced-motion: reduce)
	.album-section__item
		animation: none
</style>
