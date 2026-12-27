<script lang="ts">
import ToggleButton from "@components/atoms/action/ToggleButton.svelte";
import Card from "@components/atoms/display/Card.svelte";
import Icon from "@components/atoms/display/Icon.svelte";
import AnimeCard from "@components/molecules/AnimeCard.svelte";
import CollectionFilters from "@components/molecules/CollectionFilters.svelte";
import ListPagination from "@components/molecules/ListPagination.svelte";
import PageHeader from "@components/molecules/PageHeader.svelte";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import { ANIME_STATUS_META } from "@utils/anime/status";
import { createListHistory } from "@utils/list-history";
import { flipFromRect } from "@utils/motion";
import { normalizePage, normalizePageSize } from "@utils/pagination";
import { onMount } from "svelte";
import type { AnimeItem } from "../../data/anime";

export type AnimeLayoutMode = "grid" | "list";

let {
	animes = [] as AnimeItem[],
	title = i18n(I18nKey.anime),
	subtitle = i18n(I18nKey.animeBanner),
	pageSize = 12,
}: {
	animes?: AnimeItem[];
	title?: string;
	subtitle?: string;
	pageSize?: number;
} = $props();

const ANIME_LAYOUT_KEY = "shirone:anime-layout-mode";

let query = $state("");
let selectedStatus = $state("");
let page = $state(1);
let mounted = $state(false);
let toolsEl = $state<HTMLElement | null>(null);

let listMode = $state<AnimeLayoutMode>("grid");
let listEl = $state<HTMLElement | null>(null);

const LIST_MODE_CLASS: Record<AnimeLayoutMode, string> = {
	grid: "anime-list--grid",
	list: "anime-list--list",
};

const statusItems = $derived(
	Array.from(new Set(animes.map((anime) => anime.status))).map((status) => ({
		value: status,
		label: i18n(ANIME_STATUS_META[status].key),
		leadingIcon: ANIME_STATUS_META[status].icon,
	})),
);

const filtered = $derived.by(() => {
	const normalizedQuery = query.trim().toLowerCase();
	return animes.filter((anime) => {
		if (selectedStatus && anime.status !== selectedStatus) return false;
		if (!normalizedQuery) return true;
		return [
			anime.title,
			anime.description ?? "",
			anime.studio ?? "",
			anime.year,
			...anime.genres,
		].some((val) => val.toLowerCase().includes(normalizedQuery));
	});
});

const size = $derived(normalizePageSize(pageSize));
const totalPages = $derived(Math.ceil(filtered.length / size));
const currentPage = $derived(normalizePage(page, totalPages));
const visibleItems = $derived(
	filtered.slice((currentPage - 1) * size, currentPage * size),
);

function countLabel(count: number) {
	return `${count} ${i18n(I18nKey.animeCounts)}`;
}

const listHistory = createListHistory({
	read: (params) => {
		query = params.get("q") || "";
		selectedStatus = params.get("status") || "";
		page = normalizePage(params.get("page"), totalPages);
	},
	write: (params) => {
		for (const key of ["q", "status", "page"]) params.delete(key);
		if (query.trim()) params.set("q", query.trim());
		if (selectedStatus) params.set("status", selectedStatus);
		if (currentPage > 1) params.set("page", String(currentPage));
	},
	element: () => toolsEl,
});
function setQuery(value: string) {
	query = value;
	page = 1;
	listHistory.replace();
}
function setFilter(value: string) {
	selectedStatus = value;
	page = 1;
	listHistory.replace();
}
function changePage(value: number) {
	const next = normalizePage(value, totalPages);
	if (next === currentPage) return;
	page = next;
	listHistory.push();
	listHistory.scroll();
}

function readStoredLayoutMode(): AnimeLayoutMode {
	try {
		const stored = localStorage.getItem(ANIME_LAYOUT_KEY);
		if (stored === "list" || stored === "grid") return stored;
	} catch {
		/* Ignore local storage access failure */
	}
	return "grid";
}

function switchLayoutMode(mode: AnimeLayoutMode) {
	if (mode === listMode) return;
	const cards = Array.from(
		listEl?.querySelectorAll<HTMLElement>(".anime-card") ?? [],
	);
	const before = cards.map((card) => card.getBoundingClientRect());
	listMode = mode;
	try {
		localStorage.setItem(ANIME_LAYOUT_KEY, mode);
	} catch {
		/* Ignore local storage access failure */
	}
	requestAnimationFrame(() => {
		cards.forEach((card, index) => {
			flipFromRect(card, before[index], 400);
		});
	});
}

onMount(() => {
	mounted = true;
	listMode = readStoredLayoutMode();
	const disconnect = listHistory.connect();
	listHistory.replace();
	return disconnect;
});
</script>

<Card color="var(--card-bg)" radius="l" class="anime-section px-8 py-6">
	<PageHeader
		icon="material-symbols:live-tv-outline-rounded"
		{title}
		{subtitle}
	/>

	{#if animes.length > 0}
		<div class="anime-section__tools" bind:this={toolsEl} tabindex="-1">
			<CollectionFilters
				bind:query={() => query, setQuery}
				bind:category={() => selectedStatus, setFilter}
				items={statusItems.length > 1 ? statusItems : []}
				label={i18n(I18nKey.animeFilterLabel)}
				count={countLabel(filtered.length)}
			>
				<div class="anime-section__layout-switch" role="group" aria-label={i18n(I18nKey.layoutMode)}>
					<ToggleButton
						controlled
						checked={listMode === "grid"}
						ariaLabel={i18n(I18nKey.layoutGrid)}
						class="anime-section__layout-btn anime-section__layout-btn--first"
						onclick={() => switchLayoutMode("grid")}
					>
						<Icon icon="material-symbols:grid-view-rounded" aria-hidden="true" />
					</ToggleButton>
					<ToggleButton
						controlled
						checked={listMode === "list"}
						ariaLabel={i18n(I18nKey.layoutList)}
						class="anime-section__layout-btn anime-section__layout-btn--last"
						onclick={() => switchLayoutMode("list")}
					>
						<Icon icon="material-symbols:view-list-rounded" aria-hidden="true" />
					</ToggleButton>
				</div>
			</CollectionFilters>
		</div>
	{/if}

	{#if visibleItems.length > 0}
		{#key JSON.stringify([query, selectedStatus, currentPage])}
			<div class="anime-list {LIST_MODE_CLASS[listMode]}" bind:this={listEl}>
				{#each visibleItems as anime, i (anime.title)}
					<AnimeCard {anime} delay={Math.min(i, 3) * 25} />
				{/each}
			</div>
		{/key}
		{#if !mounted && filtered.length > size}
			<noscript>
				<div class="anime-list anime-list--grid">
					{#each filtered.slice(size) as anime (anime.title)}
						<AnimeCard {anime} />
					{/each}
				</div>
			</noscript>
		{/if}
	{:else}
		<div class="anime-section__empty" role="status">
			<span class="anime-section__empty-icon" aria-hidden="true">
				{#if animes.length === 0}
					<Icon icon="material-symbols:tv-off-outline-rounded" aria-hidden="true" />
				{:else}
					<Icon icon="material-symbols:search-off-outline-rounded" aria-hidden="true" />
				{/if}
			</span>
			<span>{animes.length === 0 ? i18n(I18nKey.animeSyncEmpty) : i18n(I18nKey.animeNoResults)}</span>
		</div>
	{/if}
	{#if totalPages > 1}
		<div class="anime-section__pagination">
			<ListPagination {currentPage} {totalPages} onpagechange={changePage} />
		</div>
	{/if}
</Card>

<style lang="stylus">
@import "../../styles/breakpoints.styl"

:global(.anime-section.m3-card)
	@media (max-width: bp-sm - 1px)
		padding: var(--m3e-space-4) var(--m3e-space-3)

.anime-section
	&__tools
		outline: none

	&__layout-switch
		display: inline-flex
		flex-shrink: 0
		align-items: center
		gap: 2px

		:global(.anime-section__layout-btn)
			width: 2.75rem
			min-height: 2.75rem
			padding: 0
			border-radius: 50%
			background: var(--surface-container-highest)
			color: var(--on-surface-variant)

		:global(.anime-section__layout-btn.m3-toggle-button--checked)
			background: var(--primary)
			color: var(--on-primary)

		:global(.anime-section__layout-btn--first:not(.m3-toggle-button--checked))
			border-radius: 50% var(--shape-corner-s) var(--shape-corner-s) 50%

		:global(.anime-section__layout-btn--last:not(.m3-toggle-button--checked))
			border-radius: var(--shape-corner-s) 50% 50% var(--shape-corner-s)

	&__pagination
		margin-top: var(--m3e-space-6)
		min-height: 3rem

	&__empty
		display: flex
		flex-direction: column
		align-items: center
		justify-content: center
		gap: var(--m3e-space-4)
		min-height: 12rem
		padding-top: var(--m3e-space-6)
		color: var(--on-surface-variant)
		font: var(--m3e-type-body-large)

	&__empty-icon
		display: inline-flex
		align-items: center
		justify-content: center
		width: 4.5rem
		height: 4.5rem
		border-radius: var(--shape-corner-xl)
		background: var(--surface-container-high)
		color: var(--on-surface-variant)
		> :global(svg)
			width: 2.25rem
			height: 2.25rem

.anime-list--grid, .anime-list--list
	padding-top: var(--m3e-space-5)
	gap: var(--m3e-space-4)

	@media (max-width: bp-sm - 1px)
		gap: var(--m3e-space-3)


.anime-list--grid
	display: grid
	grid-template-columns: repeat(2, minmax(0, 1fr))

	@media (min-width: bp-sm)
		grid-template-columns: repeat(3, minmax(0, 1fr))

	@media (min-width: bp-lg)
		grid-template-columns: repeat(4, minmax(0, 1fr))

.anime-list--list
	display: grid
	grid-template-columns: 1fr

	@media (min-width: 88rem)
		grid-template-columns: repeat(2, minmax(0, 1fr))

	:global(.anime-card)
		flex-direction: row
		border-radius: var(--shape-corner-l)

	:global(.anime-card__cover)
		width: 8.5rem
		flex-shrink: 0
		border-radius: var(--shape-corner-m)
		margin: var(--m3e-space-2) 0 var(--m3e-space-2) var(--m3e-space-2)

		@media (min-width: 48rem)
			width: 11rem

	:global(.anime-card__body)
		flex: 1
		min-width: 0
		padding: var(--m3e-space-4)
		justify-content: space-between

	:global(.anime-card__desc)
		-webkit-line-clamp: 3
</style>
