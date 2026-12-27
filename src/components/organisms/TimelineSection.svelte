<script lang="ts">
import Chips from "@components/atoms/action/Chips.svelte";
import Card from "@components/atoms/display/Card.svelte";
import Icon from "@components/atoms/display/Icon.svelte";
import PageHeader from "@components/molecules/PageHeader.svelte";
import TimelineCard from "@components/molecules/TimelineCard.svelte";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import type { TimelineCategory, TimelineItem } from "@/types/timelineConfig";

let {
	categories = [] as TimelineCategory[],
	items = [] as TimelineItem[],
	title = i18n(I18nKey.timeline),
	subtitle = i18n(I18nKey.timelineBanner),
}: {
	categories?: TimelineCategory[];
	items?: TimelineItem[];
	title?: string;
	subtitle?: string;
} = $props();

let selectedCategory = $state("");

const enabledItems = $derived(items.filter((item) => item.enable !== false));

const categoryMap = $derived(
	new Map(categories.map((c) => [c.key, { label: c.label, icon: c.icon }])),
);

const activeCategories = $derived(
	categories.filter((category) =>
		enabledItems.some((item) => item.category === category.key),
	),
);

const categoryChips = $derived(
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

<Card color="var(--card-bg)" radius="l" class="timeline-section px-3 py-4 sm:px-8 sm:py-6">
	<PageHeader
		icon="material-symbols:timeline-rounded"
		{title}
		{subtitle}
	/>

	{#if enabledItems.length > 0}
		<div class="timeline-section__tools">
			{#if categoryChips.length > 1}
				<div
					class="timeline-section__chips"
					role="group"
					aria-label={i18n(I18nKey.timelineCategories)}
				>
					<Chips items={categoryChips} variant="filter" bind:value={selectedCategory} />
				</div>
			{/if}

			<p class="timeline-section__count" aria-live="polite">
				{filteredItems.length} {i18n(filteredItems.length === 1 ? I18nKey.timelineCount : I18nKey.timelineCounts)}
			</p>
		</div>
	{/if}

	{#if filteredItems.length > 0}
		<div class="timeline-section__list">
			{#each filteredItems as item, index (`${item.date}|${item.title}|${index}`)}
				{@const cat = item.category ? categoryMap.get(item.category) : undefined}
				<TimelineCard
					{item}
					categoryLabel={cat?.label}
					categoryIcon={cat?.icon}
					delay={Math.min(index, 7) * 45}
				/>
			{/each}
		</div>
	{:else}
		<div class="timeline-section__empty">
			<Icon icon="material-symbols:event-busy-outline-rounded" aria-hidden="true" />
			<span>{enabledItems.length === 0 ? i18n(I18nKey.noData) : i18n(I18nKey.timelineNoResults)}</span>
		</div>
	{/if}
</Card>

<style lang="stylus">
.timeline-section
	&__tools
		display: flex
		align-items: center
		flex-wrap: wrap
		gap: var(--m3e-space-3)
		padding-bottom: var(--m3e-space-5)
		border-bottom: 1px solid var(--outline-variant)

	&__count
		margin: 0
		margin-inline-start: auto
		color: var(--on-surface-variant)
		font: var(--m3e-type-body-small)

	&__list
		container-type: inline-size
		margin-top: var(--m3e-space-6)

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
</style>
