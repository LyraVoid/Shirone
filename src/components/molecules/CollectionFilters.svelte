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
	items,
	label,
	count,
	onchange,
}: {
	query: string;
	category: string;
	items: ChipItem[];
	label: string;
	count: string;
	onchange: () => void;
} = $props();
</script>

<div class="collection-filters">
	<div class="collection-filters__search">
		<TextField type="search" bind:value={query} placeholder={i18n(I18nKey.search)} label={i18n(I18nKey.search)} hideLabel variant="outlined" class="!rounded-(--shape-corner-l)">
			<Icon slot="leading" icon="material-symbols:search-rounded" aria-hidden="true" />
			<svelte:fragment slot="trailing">
				{#if query}
					<IconButton icon="material-symbols:close-rounded" label={i18n(I18nKey.clear)} variant="standard" size="xsmall" onclick={() => (query = "")} />
				{/if}
			</svelte:fragment>
		</TextField>
	</div>
	<span class="collection-filters__count" aria-live="polite">{count}</span>
	{#if items.length}
		<div class="collection-filters__chips" role="group" aria-label={label}>
			<Chips {items} variant="filter" bind:value={category} {onchange} />
		</div>
	{/if}
</div>

<style lang="stylus">
.collection-filters
	display: flex
	flex-wrap: wrap
	align-items: center
	justify-content: space-between
	gap: var(--m3e-space-3)
	padding-bottom: var(--m3e-space-5)
	border-bottom: 1px solid var(--outline-variant)
	&__search
		flex: 1 1 14rem
		min-width: 0
		max-width: 32rem
		:global(input::-webkit-search-cancel-button)
			appearance: none
	&__count
		font: var(--m3e-type-body-small)
		color: var(--on-surface-variant)
		font-variant-numeric: tabular-nums
	&__chips
		width: 100%
</style>
