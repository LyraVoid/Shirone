<script lang="ts">
import Icon from "@components/atoms/display/Icon.svelte";
import type { Snippet } from "svelte";

let {
	icon = "",
	label,
	class: className = "",
	children,
}: {
	icon?: string;
	label: string;
	class?: string;
	children?: Snippet;
} = $props();
</script>

<div class="empty-state {className}" role="status">
	{#if icon}
		<span class="empty-state__icon" aria-hidden="true">
			<Icon {icon} />
		</span>
	{/if}
	<span class="empty-state__label">{label}</span>
	{@render children?.()}
</div>

<style lang="stylus">
.empty-state
	display: flex
	flex-direction: column
	align-items: center
	justify-content: center
	gap: var(--m3e-space-3)
	min-height: 11rem
	padding-top: var(--m3e-space-6)
	color: var(--on-surface-variant)
	font: var(--m3e-type-body-large)
	text-align: center

	&__icon
		display: inline-flex
		flex-shrink: 0

		> :global(svg)
			width: 2.5rem
			height: 2.5rem

	&__label
		overflow-wrap: anywhere
</style>
