<script lang="ts">
/**
 * 设备展示主体（有机体）：实时搜索 + 场景分类筛选 + 瀑布流柔性网格。
 * - 筛选状态与搜索词同步 URL（?category= / ?q=），刷新/分享/回退保留；
 * - 瀑布流复用文章列表的最短列打包（utils/masonry.ts），ResizeObserver 处理换列。
 */
import Card from "@components/atoms/display/Card.svelte";
import Icon from "@components/atoms/display/Icon.svelte";
import CollectionFilters from "@components/molecules/CollectionFilters.svelte";
import DeviceCard from "@components/molecules/DeviceCard.svelte";
import PageHeader from "@components/molecules/PageHeader.svelte";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import { createListHistory } from "@utils/list-history";
import { packMasonry, setupMasonry } from "@utils/masonry";
import { onMount } from "svelte";
import type { DeviceCategory, DeviceItem } from "@/types/devicesConfig";

let {
	categories = [] as DeviceCategory[],
	items = [] as DeviceItem[],
	title = i18n(I18nKey.devices),
	subtitle = i18n(I18nKey.devicesBanner),
}: {
	categories?: DeviceCategory[];
	items?: DeviceItem[];
	title?: string;
	subtitle?: string;
} = $props();

let query = $state("");
let selectedCategory = $state("");
let gridEl: HTMLElement | undefined = $state();

const enabledItems = $derived(items.filter((item) => item.enable !== false));
const activeCategories = $derived(
	categories.filter((category) =>
		enabledItems.some((item) => item.category === category.key),
	),
);

/** 场景分类筛选：仅展示存在设备的分类（无“全部”按钮，空选=全部） */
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
			item.brand,
			item.specs,
			item.description,
			item.year ?? "",
		].some((val) => val.toLowerCase().includes(normalized));
	});
});

const listHistory = createListHistory({
	read: (params) => {
		query = params.get("q") || "";
		selectedCategory = params.get("category") || "";
	},
	write: (params) => {
		params.delete("q");
		params.delete("category");
		if (query.trim()) params.set("q", query.trim());
		if (selectedCategory) params.set("category", selectedCategory);
	},
	element: () => document.querySelector<HTMLElement>(".devices-section"),
});

function setQuery(value: string) {
	query = value;
	listHistory.replace();
}

function setCategory(value: string) {
	selectedCategory = value;
	listHistory.replace();
}

onMount(() => {
	const disconnect = listHistory.connect();
	listHistory.replace();
	return disconnect;
});

$effect(() => {
	filteredItems;
	const grid = gridEl;
	if (!grid) return;
	const disconnect = setupMasonry(grid);
	const repack = () => {
		if (grid.isConnected) packMasonry(grid);
	};
	void document.fonts?.ready.then(repack);
	const frame = requestAnimationFrame(repack);
	return () => {
		cancelAnimationFrame(frame);
		disconnect();
	};
});
</script>

<Card color="var(--card-bg)" radius="l" class="devices-section px-3 py-4 sm:px-8 sm:py-6">
	<PageHeader
		icon="material-symbols:devices-rounded"
		{title}
		{subtitle}
	/>

	{#if enabledItems.length > 0}
		<CollectionFilters
			bind:query={() => query, setQuery}
			bind:category={() => selectedCategory, setCategory}
			items={categoryChipItems.length > 1 ? categoryChipItems : []}
			label={i18n(I18nKey.devicesCategoryLabel)}
			searchPlaceholder={i18n(I18nKey.devicesSearchPlaceholder)}
			count={`${filteredItems.length} ${i18n(filteredItems.length === 1 ? I18nKey.devicesCount : I18nKey.devicesCounts)}`}
		/>
	{/if}

	{#if filteredItems.length > 0}
		{#key `${selectedCategory}|${query}`}
			<div class="devices-section__grid" bind:this={gridEl}>
				{#each filteredItems as device, index (device.id)}
					<DeviceCard {device} delay={Math.min(index, 7) * 45} />
				{/each}
			</div>
		{/key}
	{:else}
		<div class="devices-section__empty" role="status">
			<Icon icon="material-symbols:devices-off-outline-rounded" aria-hidden="true" />
			<span>{enabledItems.length === 0 ? i18n(I18nKey.noData) : i18n(I18nKey.devicesNoResults)}</span>
		</div>
	{/if}
</Card>

<style lang="stylus">
@import "../../styles/breakpoints.styl"

.devices-section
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

	&__grid
		display: grid
		grid-template-columns: minmax(0, 1fr)
		gap: var(--m3e-space-3)
		margin-top: var(--m3e-space-5)

		/* 瀑布流：仅 ≥md（本断点内即使只排得下 1 列，packMasonry 也会写
		   grid-row-end span，否则卡片只占 1 行 8px 会重叠）。
		   约定与 PostPage/masonry.ts 同步：auto-rows 8px、row-gap 0、
		   行距 16px 烘焙进 span（column-gap 与 ROW_GAP 同值） */
		@media (min-width: bp-md)
			grid-template-columns: repeat(auto-fill, minmax(min(100%, 18rem), 1fr))
			align-items: start
			grid-auto-rows: 8px
			row-gap: 0
			column-gap: var(--m3e-space-4)
</style>
