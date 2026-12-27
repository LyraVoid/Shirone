<script lang="ts">
/**
 * 游戏展示主体（有机体）：实时搜索 + 分类筛选 + 横屏卡片网格。
 * - 筛选状态与搜索词同步 URL（?category= / ?q=），刷新/分享/回退保留；
 * - 网格采用拉伸对齐（landscape 卡片同高等宽成行，页脚按钮对齐），
 *   与设备页的瀑布流打包刻意区分；
 * - 卡片为横屏封面主视觉的 GameCard。
 */
import Card from "@components/atoms/display/Card.svelte";
import Icon from "@components/atoms/display/Icon.svelte";
import CollectionFilters from "@components/molecules/CollectionFilters.svelte";
import GameCard from "@components/molecules/GameCard.svelte";
import PageHeader from "@components/molecules/PageHeader.svelte";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import { onMount } from "svelte";
import type { GameCategory, GameItem } from "@/types/gamesConfig";

let {
	categories = [] as GameCategory[],
	items = [] as GameItem[],
	title = i18n(I18nKey.games),
	subtitle = i18n(I18nKey.gamesBanner),
}: {
	categories?: GameCategory[];
	items?: GameItem[];
	title?: string;
	subtitle?: string;
} = $props();

let query = $state("");
let selectedCategory = $state("");
let initialized = false;

const enabledItems = $derived(items.filter((item) => item.enable !== false));
const activeCategories = $derived(
	categories.filter((category) =>
		enabledItems.some((item) => item.category === category.key),
	),
);

const categoryChipItems = $derived(
	activeCategories.map((category) => ({
		value: category.key,
		label: category.label,
		leadingIcon: category.icon ?? "",
	})),
);

const filteredItems = $derived.by(() => {
	const normalized = query.trim().toLowerCase();
	return enabledItems.filter((item) => {
		if (selectedCategory && item.category !== selectedCategory) return false;
		if (!normalized) return true;
		return [
			item.name,
			item.developer,
			item.platform ?? "",
			item.year ?? "",
			item.description,
			...(item.tags ?? []),
		].some((val) => val.toLowerCase().includes(normalized));
	});
});

// URL 参数同步（?category= / ?q=）
$effect(() => {
	const c = selectedCategory;
	const q = query;
	if (!initialized) return;
	const params = new URLSearchParams(window.location.search);
	params.delete("category");
	params.delete("q");
	if (c) params.set("category", c);
	if (q.trim()) params.set("q", q.trim());
	const qs = params.toString();
	history.replaceState(
		history.state,
		"",
		qs ? `?${qs}` : window.location.pathname,
	);
});

onMount(() => {
	const params = new URLSearchParams(window.location.search);
	selectedCategory = params.get("category") || "";
	query = params.get("q") || "";
	initialized = true;
});
</script>

<Card color="var(--card-bg)" radius="l" class="games-section px-3 py-4 sm:px-8 sm:py-6">
	<PageHeader
		icon="material-symbols:sports-esports-outline-rounded"
		{title}
		{subtitle}
	/>

	{#if enabledItems.length > 0}
		<CollectionFilters
			bind:query
			bind:category={selectedCategory}
			items={categoryChipItems}
			label={i18n(I18nKey.gamesCategoryLabel)}
			searchPlaceholder={i18n(I18nKey.gamesSearchPlaceholder)}
			count={`${filteredItems.length} ${i18n(I18nKey.gamesCounts)}`}
		/>
	{/if}

	{#if filteredItems.length > 0}
		{#key `${selectedCategory}|${query}`}
			<div class="games-section__grid">
				{#each filteredItems as game, index (game.id)}
					<GameCard {game} delay={Math.min(index, 7) * 45} />
				{/each}
			</div>
		{/key}
	{:else}
		<div class="games-section__empty" role="status">
			<Icon icon="material-symbols:sports-esports-outline-rounded" aria-hidden="true" />
			<span>{i18n(I18nKey.gamesNoResults)}</span>
		</div>
	{/if}
</Card>

<style lang="stylus">
@import "../../styles/breakpoints.styl"

.games-section
	&__empty
		display: flex
		flex-direction: column
		align-items: center
		justify-content: center
		gap: 0.875rem
		min-height: 12rem
		padding-top: 1.5rem
		color: var(--on-surface-variant)
		font: var(--m3e-type-body-large)

		> :global(svg)
			width: 2.75rem
			height: 2.75rem
			color: var(--outline)

	/* 横屏卡片网格：单列移动端起步，≥md 两列以上等高成行 */
	&__grid
		display: grid
		grid-template-columns: minmax(0, 1fr)
		gap: var(--m3e-space-4)
		margin-top: var(--m3e-space-5)
		align-items: stretch

		@media (min-width: bp-md)
			grid-template-columns: repeat(auto-fill, minmax(min(100%, 18rem), 1fr))
</style>
