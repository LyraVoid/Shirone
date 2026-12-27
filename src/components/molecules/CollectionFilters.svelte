<script lang="ts">
import Chips, { type ChipItem } from "@components/atoms/action/Chips.svelte";
import IconButton from "@components/atoms/action/IconButton.svelte";
import Icon from "@components/atoms/display/Icon.svelte";
import TextField from "@components/atoms/input/TextField.svelte";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";

let {
	query = $bindable(""),
	category = $bindable(""),
	items = [] as ChipItem[],
	label = "",
	count = "",
	showSearch = true,
	searchPlaceholder = i18n(I18nKey.search),
	onchange,
	children,
}: {
	query?: string;
	category?: string;
	items?: ChipItem[];
	label?: string;
	count?: string;
	showSearch?: boolean;
	searchPlaceholder?: string;
	onchange?: () => void;
	children?: import("svelte").Snippet;
} = $props();
</script>

<div class="collection-filters">
	{#if showSearch || children}
		<div class="collection-filters__top">
			{#if showSearch}
				<div class="collection-filters__search">
					<TextField
						type="search"
						bind:value={query}
						placeholder={searchPlaceholder}
						label={searchPlaceholder}
						hideLabel
						variant="outlined"
					>
						<Icon slot="leading" icon="material-symbols:search-rounded" aria-hidden="true" />
						<svelte:fragment slot="trailing">
							{#if query}
								<IconButton
									icon="material-symbols:close-rounded"
									label={i18n(I18nKey.clear)}
									variant="standard"
									size="xsmall"
									onclick={() => (query = "")}
								/>
							{/if}
						</svelte:fragment>
					</TextField>
				</div>
			{/if}
			{@render children?.()}
		</div>
	{/if}
	{#if items.length || count}
		<div class="collection-filters__bottom">
			{#if items.length}
				<div class="collection-filters__chips" role="group" aria-label={label}>
					<Chips {items} variant="filter" bind:value={category} {onchange} />
				</div>
			{/if}
			{#if count}
				<span class="collection-filters__count" aria-live="polite" aria-atomic="true">{count}</span>
			{/if}
		</div>
	{/if}
</div>

<style lang="stylus">
.collection-filters
	display: flex
	flex-direction: column
	gap: var(--m3e-space-3)
	padding-bottom: var(--m3e-space-5)
	border-bottom: 1px solid var(--outline-variant)
	&__top
		display: flex
		flex-wrap: wrap
		align-items: center
		gap: var(--m3e-space-3)
	&__search
		flex: 1 1 14rem
		min-width: 0
		max-width: 32rem
	&__bottom
		display: flex
		flex-wrap: wrap
		align-items: center
		gap: var(--m3e-space-3)
	&__chips
		flex: 0 1 auto
		min-width: 0
		max-width: 100%
	&__count
		margin: 0
		margin-inline-start: auto
		flex: none
		font: var(--m3e-type-body-small)
		color: var(--on-surface-variant)
		font-variant-numeric: tabular-nums
</style>
