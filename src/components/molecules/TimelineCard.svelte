<script lang="ts">
import Icon from "@components/atoms/display/Icon.svelte";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import { reveal } from "@utils/motion";
import type { TimelineItem } from "@/types/timelineConfig";

let {
	item,
	categoryLabel = "",
	categoryIcon = "",
	delay = 0,
}: {
	item: TimelineItem;
	categoryLabel?: string;
	categoryIcon?: string;
	delay?: number;
} = $props();

const markerIcon = $derived(
	item.icon || categoryIcon || "material-symbols:flag-rounded",
);
</script>

<article
	class={`timeline-card ${item.featured ? "timeline-card--featured" : ""}`}
	data-ssr-shown={typeof document === "undefined" ? "" : undefined}
	use:reveal={{ delay }}
>
	<div class="timeline-card__meta">
		<span class="timeline-card__date">{item.date}</span>
		{#if categoryLabel}
			<span class="timeline-card__category">{categoryLabel}</span>
		{/if}
	</div>
	<div class="timeline-card__rail" aria-hidden="true">
		<span class="timeline-card__marker"><Icon icon={markerIcon} /></span>
	</div>
	<div class="timeline-card__body">
		<div class="timeline-card__heading">
			<h2 class="timeline-card__title">{item.title}</h2>
			{#if item.featured}
				<span class="timeline-card__featured" title={i18n(I18nKey.timelineFeatured)}>
					<Icon icon="material-symbols:star-rounded" aria-hidden="true" />
					<span class="sr-only">{i18n(I18nKey.timelineFeatured)}</span>
				</span>
			{/if}
			{#if item.subtitle || item.location}
				<div class="timeline-card__sub-row">
					{#if item.subtitle}
						<span class="timeline-card__subtitle">
							<Icon icon="material-symbols:domain-rounded" aria-hidden="true" />
							<span>{item.subtitle}</span>
						</span>
					{/if}
					{#if item.location}
						<span class="timeline-card__location">
							<Icon icon="material-symbols:location-on-outline-rounded" aria-hidden="true" />
							<span>{item.location}</span>
						</span>
					{/if}
				</div>
			{/if}
		</div>

		{#if item.description}
			<p class="timeline-card__description">{item.description}</p>
		{/if}

		{#if item.highlights && item.highlights.length > 0}
			<ul class="timeline-card__highlights">
				{#each item.highlights as highlight}
					<li>{highlight}</li>
				{/each}
			</ul>
		{/if}

		{#if item.tags && item.tags.length > 0}
			<ul class="timeline-card__tags" aria-label={i18n(I18nKey.tags)}>
				{#each item.tags as tag}
					<li>{tag}</li>
				{/each}
			</ul>
		{/if}

		{#if item.links && item.links.length > 0}
			<div class="timeline-card__actions">
				{#each item.links as link}
					<a
						href={link.url}
						target="_blank"
						rel="noopener noreferrer"
						class="timeline-card__link m3-state-layer m3-hit-target"
					>
						<Icon
							icon={link.icon ?? "material-symbols:open-in-new-rounded"}
							aria-hidden="true"
						/>
						<span>{link.label}</span>
					</a>
				{/each}
			</div>
		{/if}
	</div>
</article>

<style lang="stylus">
@import "../../styles/breakpoints.styl"

.timeline-card
	--marker: 2.75rem
	--inset: var(--m3e-space-5)
	display: grid
	grid-template-columns: 8rem var(--marker) minmax(0, 1fr)
	column-gap: var(--m3e-space-4)
	overflow-wrap: anywhere
	color: var(--on-surface-variant)
	font: var(--m3e-type-body-medium)

	&__meta
		display: flex
		flex-direction: column
		align-items: flex-end
		text-align: end
		padding-top: var(--inset)
		gap: var(--m3e-space-1)
		font: var(--m3e-type-label-medium)

	&__date
		font: var(--m3e-type-title-medium)
		font-weight: 600
		font-variant-numeric: tabular-nums
		color: var(--primary)
		text-wrap: balance

	&__rail
		position: relative
		display: flex
		justify-content: center
		padding-top: var(--m3e-space-3)

	&:not(:last-child) &__rail::after
		content: ""
		position: absolute
		top: calc(var(--marker) + var(--m3e-space-5))
		bottom: calc(-1 * var(--m3e-space-1))
		width: 2px
		border-radius: var(--shape-corner-full)
		background: var(--outline-variant)

	&__marker
		display: grid
		place-items: center
		width: var(--marker)
		height: var(--marker)
		border-radius: var(--shape-corner-full)
		background: var(--surface-container-highest)
		> :global(svg)
			width: 50%
			height: 50%

	&--featured &__marker
		border-radius: var(--shape-corner-l) var(--shape-corner-l) var(--shape-corner-s) var(--shape-corner-l)
		background: var(--primary)
		color: var(--on-primary)

	&__body
		display: flex
		flex-direction: column
		gap: var(--m3e-space-3)
		padding: var(--inset)
		min-width: 0
		border: 1px solid var(--outline-variant)
		border-radius: var(--shape-corner-l)
		background: var(--card-bg)

	&:not(:last-child) &__body
		margin-bottom: var(--m3e-space-4)

	&__heading
		display: grid
		grid-template-columns: minmax(0, 1fr) auto
		gap: var(--m3e-space-1) var(--m3e-space-2)

	&__title
		margin: 0
		color: var(--on-surface)
		font: var(--m3e-type-title-large)
		font-weight: 600
		text-wrap: balance

	&__featured
		color: var(--tertiary)
		> :global(svg)
			width: 1.125rem
			height: 1.125rem
			margin-top: var(--m3e-space-1)

	&__sub-row, &__tags, &__actions
		display: flex
		flex-wrap: wrap
		gap: var(--m3e-space-1) var(--m3e-space-3)
		font: var(--m3e-type-body-small)

	&__sub-row
		grid-column: 1 / -1

	&__subtitle, &__location, &__link
		display: inline-flex
		align-items: center
		gap: var(--m3e-space-1)
		> :global(svg)
			flex: none
			width: 1rem
			height: 1rem

	&__description, &__highlights, &__tags
		margin: 0

	&__highlights
		display: grid
		gap: var(--m3e-space-1)
		padding-inline-start: var(--m3e-space-5)
		list-style: disc
		li::marker
			color: var(--primary)

	&__tags
		padding: 0
		list-style: none
		gap: var(--m3e-space-2)
		li:not(:last-child)::after
			content: "·"
			margin-inline-start: var(--m3e-space-2)

	&__link
		position: relative
		min-height: var(--m3e-space-10)
		padding-inline: var(--m3e-space-3)
		margin-inline-start: calc(-1 * var(--m3e-space-3))
		border-radius: var(--shape-corner-full)
		font: var(--m3e-type-label-large)
		color: var(--primary)
		--m3e-state-color: var(--primary)

	@media (max-width: bp-sm - 1px)
		--marker: 2rem
		--inset: var(--m3e-space-4)
		grid-template-columns: var(--marker) minmax(0, 1fr)
		column-gap: var(--m3e-space-2)
		&__rail
			grid-area: 1 / 1 / 3 / 2
		&__meta
			flex-direction: row
			flex-wrap: wrap
			align-items: baseline
			text-align: start
			gap: var(--m3e-space-1) var(--m3e-space-3)
			padding: var(--inset) 0 var(--m3e-space-2) var(--inset)
		&__title
			font: var(--m3e-type-title-medium)
			font-weight: 600
		&:not(:last-child) &__body
			margin-bottom: var(--m3e-space-2)
</style>
