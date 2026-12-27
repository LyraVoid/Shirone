<script lang="ts">
/**
 * 站点罗盘页主体（有机体）：页头 + 搜索/分组筛选 + 分组陈列。
 * 数据由页面层构建期传入（本地数据源，零运行时请求）。
 * 筛选与站内 friends/moments/anime 同一交互语言：
 * - 分组 chips 单选过滤（再点取消恢复全部）与搜索即时过滤（label/note/域名）；
 * - 状态同步 URL（?q= / ?group=），刷新/分享/回退保留；
 * - 分组筛选与搜索可叠加。
 * 分组标题用站内 SectionTitle 语言（归档/日历同款），不引入额外装置。
 */
import Card from "@components/atoms/display/Card.svelte";
import Icon from "@components/atoms/display/Icon.svelte";
import CollectionFilters from "@components/molecules/CollectionFilters.svelte";
import CompassTile from "@components/molecules/CompassTile.svelte";
import PageHeader from "@components/molecules/PageHeader.svelte";
import SectionTitle from "@components/molecules/SectionTitle.svelte";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import { onMount } from "svelte";
import type { CompassShelf } from "../../data/compass";

let {
	shelves = [] as CompassShelf[],
	title = i18n(I18nKey.compass),
	subtitle = i18n(I18nKey.compassBanner),
}: {
	shelves?: CompassShelf[];
	title?: string;
	subtitle?: string;
} = $props();

let query = $state("");
let selectedGroup = $state("");
let initialized = false;

/** 分组筛选 chips（filter 单选，再点取消；分组图标作前置） */
const groupItems = $derived(
	shelves.map((shelf) => ({
		value: shelf.key,
		label: shelf.name,
		leadingIcon: shelf.icon ?? "",
	})),
);

function hostOf(href: string): string {
	try {
		return new URL(href).hostname;
	} catch {
		return href;
	}
}

/** 过滤：分组命中 + 搜索命中（label/note/域名）；整组无命中则组不渲染 */
const filteredShelves = $derived.by(() => {
	const normalizedQuery = query.trim().toLowerCase();
	return shelves
		.filter((shelf) => !selectedGroup || shelf.key === selectedGroup)
		.map((shelf) => ({
			...shelf,
			entries: normalizedQuery
				? shelf.entries.filter((entry) =>
						[entry.label, entry.note ?? "", hostOf(entry.href)]
							.join(" ")
							.toLowerCase()
							.includes(normalizedQuery),
					)
				: shelf.entries,
		}))
		.filter((shelf) => shelf.entries.length > 0);
});

const totalCount = $derived(
	filteredShelves.reduce((sum, shelf) => sum + shelf.entries.length, 0),
);

// 筛选状态同步到 URL（?q= / ?group=），刷新/分享/回退保留
$effect(() => {
	const q = query;
	const g = selectedGroup;
	if (!initialized) return;
	const params = new URLSearchParams(window.location.search);
	params.delete("q");
	params.delete("group");
	if (q) params.set("q", q);
	if (g) params.set("group", g);
	const qs = params.toString();
	history.replaceState(
		history.state,
		"",
		qs ? `?${qs}` : window.location.pathname,
	);
});

onMount(() => {
	const params = new URLSearchParams(window.location.search);
	query = params.get("q") || "";
	selectedGroup = params.get("group") || "";
	initialized = true;
});
</script>

<Card color="var(--card-bg)" radius="l" class="compass-section px-3 py-4 sm:px-8 sm:py-6">
	<PageHeader
		icon="material-symbols:explore-rounded"
		{title}
		{subtitle}
	/>

	{#if shelves.length > 0}
		<CollectionFilters
			bind:query
			bind:category={selectedGroup}
			items={groupItems.length > 1 ? groupItems : []}
			label={i18n(I18nKey.compassFilterLabel)}
			count={totalCount === 1 ? "" : `${totalCount} ${i18n(I18nKey.compassCounts)}`}
		/>
	{/if}

	{#if filteredShelves.length > 0}
		{#key `${selectedGroup}|${query}`}
			{#each filteredShelves as shelf (shelf.key)}
				<section class="compass-shelf" data-shelf={shelf.key}>
					<SectionTitle title={shelf.name} subtitle={shelf.blurb} icon={shelf.icon} />
					<div class="compass-shelf__grid">
						{#each shelf.entries as entry, i (entry.href)}
							<CompassTile {entry} delay={Math.min(i, 7) * 45} />
						{/each}
					</div>
				</section>
			{/each}
		{/key}
	{:else}
		<div class="compass-section__empty" role="status">
			<Icon icon="material-symbols:search-off-outline-rounded" aria-hidden="true" />
			<span>{i18n(I18nKey.compassNoResults)}</span>
		</div>
	{/if}
</Card>

<style lang="stylus">
.compass-section
	&__empty
		display: flex
		flex-direction: column
		align-items: center
		justify-content: center
		gap: var(--m3e-space-3)
		min-height: 11rem
		padding-top: var(--m3e-space-6)
		color: var(--on-surface-variant)
		font: var(--m3e-type-body-large)
		> :global(svg)
			width: 2.5rem
			height: 2.5rem

/* 分组：间距 + 站内 SectionTitle 标题行（自带 margin-bottom） */
.compass-shelf
	margin-top: var(--m3e-space-6)

.compass-shelf__grid
	display: grid
	grid-template-columns: repeat(auto-fill, minmax(min(100%, 11rem), 1fr))
	gap: var(--m3e-space-3)

	@media (max-width: 39.99rem)
		grid-template-columns: repeat(2, minmax(0, 1fr))
		gap: var(--m3e-space-2)
</style>
