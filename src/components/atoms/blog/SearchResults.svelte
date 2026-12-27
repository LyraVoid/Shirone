<script lang="ts">
import IconButton from "@components/atoms/action/IconButton.svelte";
import Skeleton from "@components/atoms/display/Skeleton.svelte";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import Icon from "@iconify/svelte";
import type { SearchResultItem, SearchStatus } from "@/types/search";

let {
	status = "idle",
	results = [],
	onretry,
	onresultclick,
}: {
	status?: SearchStatus;
	results?: SearchResultItem[];
	onretry?: () => void;
	onresultclick?: () => void;
} = $props();

const announcement = $derived(
	status === "loading"
		? i18n(I18nKey.searchLoading)
		: status === "empty"
			? i18n(I18nKey.searchNoResults)
			: status === "error"
				? i18n(I18nKey.searchError)
				: status === "results"
					? i18n(I18nKey.searchResultsCount).replace(
							"{count}",
							String(results.length),
						)
					: "",
);
</script>

<div class="search-results">
	<p class="sr-only" role="status" aria-live="polite" aria-atomic="true">
		{announcement}
	</p>
	{#if status === "loading"}
		<div class="search-results__loading">
			<p class="search-results__loading-label">
				{i18n(I18nKey.searchLoading)}
			</p>
			{#each [0, 1, 2] as row (row)}
				<div class="search-results__skeleton-row" aria-hidden="true">
					<Skeleton variant="text" width="55%" height="1rem" />
					<Skeleton variant="text" width="92%" height="0.75rem" />
					<Skeleton variant="text" width="74%" height="0.75rem" />
				</div>
			{/each}
		</div>
	{:else if status === "error"}
		<div class="search-results__state">
			<span class="search-results__state-icon search-results__state-icon--action">
				<IconButton
					label={i18n(I18nKey.retry)}
					title={i18n(I18nKey.retry)}
					size="medium"
					onclick={() => onretry?.()}
				>
					<Icon icon="material-symbols:error-outline-rounded" />
				</IconButton>
			</span>
			<p class="search-results__state-text">{i18n(I18nKey.searchError)}</p>
		</div>
	{:else if status === "empty"}
		<div class="search-results__state">
			<span class="search-results__state-icon" aria-hidden="true">
				<Icon icon="material-symbols:search-off-rounded" />
			</span>
			<p class="search-results__state-text">{i18n(I18nKey.searchNoResults)}</p>
		</div>
	{:else if status === "results"}
		<ul class="search-results__list">
			{#each results as item, index (index)}
				<li>
					<a
						class="search-results__result m3-state-layer"
						href={item.url}
						onclick={() => onresultclick?.()}
					>
						<span class="search-results__result-text">
							<span class="search-results__result-title">{item.title}</span>
							<span class="search-results__result-excerpt">
								{@html item.excerpt}
							</span>
						</span>
						<span class="search-results__result-arrow" aria-hidden="true">
							<Icon icon="material-symbols:chevron-right-rounded" />
						</span>
					</a>
				</li>
			{/each}
		</ul>
	{:else}
		<div class="search-results__state">
			<span class="search-results__state-icon" aria-hidden="true">
				<Icon icon="material-symbols:search-rounded" />
			</span>
			<p class="search-results__state-text">{i18n(I18nKey.searchIdle)}</p>
		</div>
	{/if}
</div>

<style lang="stylus">
.search-results
	&__state
		display: flex
		flex-direction: column
		align-items: center
		gap: var(--m3e-space-3)
		padding: var(--m3e-space-10) var(--m3e-space-6)
		text-align: center

	&__state-icon
		display: inline-flex
		align-items: center
		justify-content: center
		width: 3.5rem
		height: 3.5rem
		border-radius: var(--shape-corner-full)
		background: var(--surface-container-high)
		color: var(--on-surface-variant)

		> :global(svg)
			width: 1.75rem
			height: 1.75rem

	&__state-icon--action
		:global(svg)
			width: 1.75rem
			height: 1.75rem

	&__state-text
		margin: 0
		font: var(--m3e-type-body-large)
		color: var(--on-surface-variant)

	&__loading
		display: flex
		flex-direction: column
		gap: var(--m3e-space-2)
		padding-top: var(--m3e-space-1)

	&__loading-label
		margin: 0
		padding: var(--m3e-space-1) var(--m3e-space-4)
		font: var(--m3e-type-body-medium)
		color: var(--on-surface-variant)

	&__skeleton-row
		display: flex
		flex-direction: column
		gap: var(--m3e-space-2)
		padding: var(--m3e-space-3) var(--m3e-space-4)
		border-radius: var(--shape-corner-l)

	&__list
		display: flex
		flex-direction: column
		gap: var(--m3e-space-1)
		margin: 0
		padding: 0
		list-style: none

	&__result
		display: flex
		align-items: flex-start
		gap: var(--m3e-space-3)
		min-height: 3.5rem
		box-sizing: border-box
		padding: var(--m3e-space-3) var(--m3e-space-4)
		border-radius: var(--shape-corner-l)
		color: var(--on-surface)
		text-decoration: none
		--m3e-state-color: var(--on-surface)

	&__result-text
		display: flex
		flex-direction: column
		flex: 1
		gap: var(--m3e-space-1)
		min-width: 0

	&__result-title
		font: var(--m3e-type-title-medium)
		font-weight: 600
		color: var(--on-surface)
		overflow-wrap: anywhere

	&__result-excerpt
		font: var(--m3e-type-body-medium)
		color: var(--on-surface-variant)
		overflow-wrap: anywhere

		:global(mark)
			background: transparent
			color: var(--primary)
			font-weight: 600

	&__result-arrow
		display: inline-flex
		align-items: center
		flex: none
		height: 1.5rem
		color: var(--primary)

		> :global(svg)
			width: 1.25rem
			height: 1.25rem
</style>
