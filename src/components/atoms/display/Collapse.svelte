<script lang="ts">
import { collapse } from "@utils/motion";
import type { Snippet } from "svelte";

let {
	open,
	animate = true,
	class: className = "",
	children,
}: {
	open: boolean;
	animate?: boolean;
	class?: string;
	children: Snippet;
} = $props();
</script>

<div class={className} inert={!open} use:collapse={{ open, animate }}>
	{@render children()}
</div>

<style>
	div[inert] {
		height: 0;
		overflow: hidden;
	}
</style>
