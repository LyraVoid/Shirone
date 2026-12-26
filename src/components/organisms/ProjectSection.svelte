<script lang="ts">
/** 项目页主体（有机体）：实时搜索 + 按分类筛选（带 LoadingIndicator 过渡） + 瀑布流瓷砖网格。 */
import Card from "@components/atoms/display/Card.svelte";
import Icon from "@components/atoms/display/Icon.svelte";
import LoadingIndicator from "@components/atoms/feedback/LoadingIndicator.svelte";
import CollectionFilters from "@components/molecules/CollectionFilters.svelte";
import PageHeader from "@components/molecules/PageHeader.svelte";
import ProjectCard from "@components/molecules/ProjectCard.svelte";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import { packMasonry, setupMasonry } from "@utils/masonry";
import { onMount } from "svelte";
import type { ProjectCategory, ProjectItem } from "@/types/projectsConfig";

let {
	categories = [] as ProjectCategory[],
	items = [] as ProjectItem[],
	title = i18n(I18nKey.projects),
	subtitle = i18n(I18nKey.projectsBanner),
}: {
	categories?: ProjectCategory[];
	items?: ProjectItem[];
	title?: string;
	subtitle?: string;
} = $props();

let query = $state("");
let selectedCategory = $state("");
let initialized = false;
let gridEl: HTMLElement | undefined = $state();

/** 筛选过渡三段态：loading 展示指示器 → out 指示器淡出 → idle 列表 stagger 揭幕 */
type FilterPhase = "idle" | "loading" | "out";
let phase = $state<FilterPhase>("idle");
let phaseTimers: ReturnType<typeof setTimeout>[] = [];

const enabledItems = $derived(items.filter((item) => item.enable !== false));
const activeCategories = $derived(
	categories.filter((category) =>
		enabledItems.some((item) => item.category === category.key),
	),
);
const categoryItems = $derived(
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
			item.title,
			item.summary,
			item.category,
			item.phase,
			item.year ?? "",
			...item.technologies,
		].some((val) => val.toLowerCase().includes(normalized));
	});
});

/** 分类筛选：指示器展示 → 淡出 → 网格 stagger 揭幕 */
function onCategoryChange() {
	phaseTimers.forEach(clearTimeout);
	phase = "loading";
	phaseTimers = [
		setTimeout(() => (phase = "out"), 300),
		setTimeout(() => (phase = "idle"), 300 + 150),
	];
}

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

/** 瀑布流：复用文章列表的最短列打包（utils/masonry.ts）。
 * 有封面/无封面卡片高度天然混合，span 行数消除列间空洞；
 * ResizeObserver 处理换列数，过滤后的子项重建由 $effect 重排。 */
onMount(() => {
	const params = new URLSearchParams(window.location.search);
	selectedCategory = params.get("category") || "";
	query = params.get("q") || "";
	initialized = true;

	if (!gridEl) return;
	const grid = gridEl;
	const disconnect = setupMasonry(grid);
	void document.fonts?.ready.then(() => {
		if (grid.isConnected) packMasonry(grid);
	});
	return () => {
		disconnect();
		phaseTimers.forEach(clearTimeout);
	};
});

$effect(() => {
	// 依赖 filteredItems 与 phase：过滤完成回到 idle 状态后重新打包
	filteredItems;
	if (phase === "idle" && gridEl) {
		const grid = gridEl;
		requestAnimationFrame(() => packMasonry(grid));
	}
});
</script>

<Card color="var(--card-bg)" radius="l" class="projects-section px-3 py-4 sm:px-8 sm:py-6">
	<PageHeader
		icon="material-symbols:deployed-code-outline-rounded"
		{title}
		{subtitle}
	/>

	{#if enabledItems.length > 0}
		<CollectionFilters
			bind:query
			bind:category={selectedCategory}
			items={categoryItems.length > 1 ? categoryItems : []}
			label={i18n(I18nKey.projectCategories)}
			count={filteredItems.length ? `${filteredItems.length} ${i18n(I18nKey.projectsCounts)}` : ""}
			onchange={onCategoryChange}
		/>
	{/if}

	{#if phase !== "idle"}
		<!-- 筛选过渡：contained 指示器展示后淡出，再由网格 stagger 揭幕 -->
		<div
			class="projects-section__loading"
			class:projects-section__loading--out={phase === "out"}
		>
			<LoadingIndicator contained size={64} />
		</div>
	{:else if filteredItems.length > 0}
		{#key `${selectedCategory}|${query}`}
			<div
				class="projects-section__grid"
				aria-live="polite"
				bind:this={gridEl}
			>
				{#each filteredItems as project, index (project.key)}
					<ProjectCard {project} delay={Math.min(index, 7) * 45} />
				{/each}
			</div>
		{/key}
	{:else}
		<div class="projects-section__empty">
			<Icon icon="material-symbols:folder-off-outline-rounded" aria-hidden="true" />
			<span>{i18n(I18nKey.projectsNoResults)}</span>
		</div>
	{/if}
</Card>

<style lang="stylus">
@import "../../styles/breakpoints.styl"

.projects-section
	&__loading
		display: flex
		align-items: center
		justify-content: center
		min-height: 11rem
		padding-top: 1.5rem

		&--out
			animation: project-loading-out var(--m3e-duration-short) var(--m3e-easing-emphasized-accelerate) both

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

/* 指示器退场：淡出 + 轻微收拢（reduced-motion 由全局规则压至终态） */
@keyframes project-loading-out
	from
		opacity: 1
		transform: none
	to
		opacity: 0
		transform: scale(0.96)
</style>
