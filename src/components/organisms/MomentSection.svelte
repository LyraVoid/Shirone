<script lang="ts">
/**
 * 动态页主体（有机体）：页头 + 搜索/标签筛选 + 动态流 + 加载更多。
 * 数据由页面层构建期渲染后以 props 传入（零运行时请求）；
 * 筛选状态同步 URL（?q= / ?tag=），与友链页同一交互语言。
 */
import Button from "@components/atoms/action/Button.svelte";
import Card from "@components/atoms/display/Card.svelte";
import Icon from "@components/atoms/display/Icon.svelte";
import CollectionFilters from "@components/molecules/CollectionFilters.svelte";
import MomentCard, {
	type MomentAuthor,
} from "@components/molecules/MomentCard.svelte";
import PageHeader from "@components/molecules/PageHeader.svelte";
import ProtectedMoment from "@components/organisms/ProtectedMoment.svelte";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import type { MomentItem } from "@utils/content-utils";
import { initFancybox } from "@utils/fancybox-handler";
import { createListHistory } from "@utils/list-history";
import { onMount } from "svelte";

let {
	moments = [] as MomentItem[],
	author = { name: "", avatar: "", url: "/about/" } as MomentAuthor,
	title = i18n(I18nKey.moments),
	subtitle = i18n(I18nKey.momentsBanner),
}: {
	moments?: MomentItem[];
	author?: MomentAuthor;
	title?: string;
	subtitle?: string;
} = $props();

const MOMENTS_PAGE_SIZE = 10;

let query = $state("");
let selectedTag = $state("");
let shownCount = $state(MOMENTS_PAGE_SIZE);

const tagItems = $derived(
	Array.from(new Set(moments.flatMap((moment) => moment.filterTags)))
		.sort((a, b) => a.localeCompare(b))
		.map((tag) => ({ value: tag, label: tag })),
);

/** HTML → 纯文本（搜索用），构建一次避免每键重复解析 */
const searchTexts = $derived.by(() => {
	const map = new Map<string, string>();
	for (const moment of moments) {
		const plain = moment.html.replace(/<[^>]+>/g, " ");
		map.set(
			moment.id,
			[plain, moment.location, ...moment.tags].join(" ").toLowerCase(),
		);
	}
	return map;
});

const filtered = $derived.by(() => {
	const normalizedQuery = query.trim().toLowerCase();

	return moments.filter((moment) => {
		if (selectedTag && !moment.filterTags.includes(selectedTag)) return false;
		if (!normalizedQuery) return true;
		return (searchTexts.get(moment.id) ?? "").includes(normalizedQuery);
	});
});

const visibleMoments = $derived(filtered.slice(0, shownCount));
const hasMore = $derived(filtered.length > shownCount);

function countLabel(count: number) {
	return `${count} ${i18n(count === 1 ? I18nKey.momentsCount : I18nKey.momentsCounts)}`;
}

const listHistory = createListHistory({
	read: (params) => {
		query = params.get("q") || "";
		selectedTag = params.get("tag") || "";
		shownCount = MOMENTS_PAGE_SIZE;
	},
	write: (params) => {
		params.delete("q");
		params.delete("tag");
		if (query) params.set("q", query);
		if (selectedTag) params.set("tag", selectedTag);
	},
	element: () => document.querySelector<HTMLElement>(".moment-section"),
});

function setQuery(value: string) {
	query = value;
	shownCount = MOMENTS_PAGE_SIZE;
	listHistory.replace();
}

function setTag(value: string) {
	selectedTag = value;
	shownCount = MOMENTS_PAGE_SIZE;
	listHistory.replace();
}

onMount(() => {
	const disconnect = listHistory.connect();
	listHistory.replace();
	// 图片灯箱：client:only 岛挂载晚于全局 init，此处确保 [data-fancybox] 已绑定
	initFancybox();
	return disconnect;
});
</script>

<Card color="var(--card-bg)" radius="l" class="moment-section px-3 py-4 sm:px-8 sm:py-6">
	<PageHeader
		icon="material-symbols:auto-awesome-outline-rounded"
		{title}
		{subtitle}
	/>

	{#if moments.length > 0}
		<CollectionFilters
			bind:query={() => query, setQuery}
			bind:category={() => selectedTag, setTag}
			items={tagItems}
			label={i18n(I18nKey.momentsFilterLabel)}
			count={countLabel(filtered.length)}
		/>
	{/if}

	{#if visibleMoments.length > 0}
		{#key `${query}|${selectedTag}`}
			<div class="moment-section__list">
				{#each visibleMoments as moment, i (moment.id)}
					{#if moment.encrypted}
						<ProtectedMoment {moment} {author} delay={Math.min(i, 7) * 45} />
					{:else}
						<MomentCard {moment} {author} delay={Math.min(i, 7) * 45} />
					{/if}
				{/each}
			</div>
		{/key}
		{#if hasMore}
			<div class="moment-section__more">
				<Button
					variant="tonal"
					icon="material-symbols:expand-more-rounded"
					label={i18n(I18nKey.loadMore)}
					onclick={() => (shownCount += MOMENTS_PAGE_SIZE)}
				/>
			</div>
		{/if}
	{:else}
		<div class="moment-section__empty" role="status">
			<Icon icon="material-symbols:search-off-outline-rounded" aria-hidden="true" />
			<span>{moments.length === 0 ? i18n(I18nKey.noData) : i18n(I18nKey.momentsNoResults)}</span>
		</div>
	{/if}
</Card>

<style lang="stylus">
.moment-section
	display: block

	&__list
		display: grid
		/* 显式下限 0：长链接等不可断 token 的 min-content 不得撑宽网格轨道 */
		grid-template-columns: minmax(0, 1fr)
		gap: var(--m3e-space-4)
		padding-top: var(--m3e-space-5)

	&__more
		display: flex
		justify-content: center
		margin-top: 1.25rem

	&__empty
		display: flex
		flex-direction: column
		align-items: center
		justify-content: center
		gap: 0.75rem
		min-height: 11rem
		padding-top: 1.5rem
		color: var(--on-surface-variant)
		font: var(--m3e-type-body-large)
		> :global(svg)
			width: 2.5rem
			height: 2.5rem
</style>
