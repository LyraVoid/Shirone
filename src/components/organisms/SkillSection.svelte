<script lang="ts">
/** 技能页主体（有机体）：配置数据筛选与技能卡片编排。 */
import Chips from "@components/atoms/action/Chips.svelte";
import Card from "@components/atoms/display/Card.svelte";
import PageHeader from "@components/molecules/PageHeader.svelte";
import SkillCard from "@components/molecules/SkillCard.svelte";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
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
</script>

<Card color="var(--card-bg)" radius="l" class="skills-section px-3 py-4 sm:px-8 sm:py-6">
	<PageHeader
		icon="material-symbols:workspaces-outline-rounded"
		{title}
		{subtitle}
	/>

	<div class="skills-section__tools">
		{#if categoryItems.length > 1}
			<div class="skills-section__filters" role="group" aria-label={i18n(I18nKey.skillCategories)}>
				<Chips items={categoryItems} variant="filter" bind:value={selectedCategory} />
			</div>
		{/if}
		<span class="skills-section__count" aria-live="polite">{filteredItems.length} {i18n(I18nKey.skillsCounts)}</span>
	</div>

	<div class="skills-section__grid">
		{#each filteredItems as skill, index (skill.name)}
			<SkillCard {skill} delay={Math.min(index, 7) * 45} />
		{/each}
	</div>
</Card>

<style lang="stylus">
.skills-section
	&__tools
		display: flex
		align-items: center
		justify-content: space-between
		gap: var(--m3e-space-3)
		margin-bottom: var(--m3e-space-4)

	&__filters
		min-width: 0

	&__count
		flex: none
		font-variant-numeric: tabular-nums
		color: var(--on-surface-variant)
		font: var(--m3e-type-body-small)

	&__grid
		display: grid
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr))
		gap: var(--m3e-space-4)
</style>
