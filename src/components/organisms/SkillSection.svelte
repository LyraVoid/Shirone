<script lang="ts">
/** 技能页主体（有机体）：配置数据筛选与技能卡片编排。 */
import Card from "@components/atoms/display/Card.svelte";
import CollectionFilters from "@components/molecules/CollectionFilters.svelte";
import EmptyState from "@components/molecules/EmptyState.svelte";
import PageHeader from "@components/molecules/PageHeader.svelte";
import SkillCard from "@components/molecules/SkillCard.svelte";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import { createListHistory } from "@utils/list-history";
import { onMount } from "svelte";
import type { SkillCategory, SkillItem } from "@/types/skillsConfig";

let {
	categories = [] as SkillCategory[],
	items = [] as SkillItem[],
	title = i18n(I18nKey.skills),
	subtitle = i18n(I18nKey.skillsBanner),
}: {
	categories?: SkillCategory[];
	items?: SkillItem[];
	title?: string;
	subtitle?: string;
} = $props();

let selectedCategory = $state("");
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
const filteredItems = $derived(
	selectedCategory
		? enabledItems.filter((item) => item.category === selectedCategory)
		: enabledItems,
);

function countLabel(count: number) {
	return `${count} ${i18n(count === 1 ? I18nKey.skillsCount : I18nKey.skillsCounts)}`;
}

const listHistory = createListHistory({
	read: (params) => {
		selectedCategory = params.get("category") || "";
	},
	write: (params) => {
		params.delete("category");
		if (selectedCategory) params.set("category", selectedCategory);
	},
	element: () => document.querySelector<HTMLElement>(".skills-section"),
});

function setCategory(value: string) {
	selectedCategory = value;
	listHistory.replace();
}

onMount(() => {
	const disconnect = listHistory.connect();
	listHistory.replace();
	return disconnect;
});
</script>

<Card color="var(--card-bg)" radius="l" class="skills-section px-3 py-4 sm:px-8 sm:py-6">
	<PageHeader
		icon="material-symbols:workspaces-outline-rounded"
		{title}
		{subtitle}
	/>

	{#if enabledItems.length === 0}
		<EmptyState icon="material-symbols:workspaces-outline-rounded" label={i18n(I18nKey.noData)} />
	{:else}
		<CollectionFilters
			showSearch={false}
			bind:category={() => selectedCategory, setCategory}
			items={categoryItems.length > 1 ? categoryItems : []}
			label={i18n(I18nKey.skillCategories)}
			count={countLabel(filteredItems.length)}
		/>
		{#if filteredItems.length > 0}
			<div class="skills-section__grid">
				{#each filteredItems as skill, index (skill.name)}
					<SkillCard {skill} delay={Math.min(index, 7) * 45} />
				{/each}
			</div>
		{:else}
			<EmptyState
				icon="material-symbols:search-off-outline-rounded"
				label={i18n(I18nKey.skillsNoResults)}
			/>
		{/if}
	{/if}
</Card>

<style lang="stylus">
.skills-section
	&__grid
		display: grid
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr))
		gap: var(--m3e-space-4)
		padding-top: var(--m3e-space-5)

</style>
