<script lang="ts">
import SearchResults from "@components/atoms/blog/SearchResults.svelte";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import type { SearchResultItem, SearchStatus } from "@/types/search";

let {
	results = [],
	status = "idle",
	open = true,
	id = "",
	class: className = "",
	onretry,
	onresultclick,
}: {
	results?: SearchResultItem[];
	status?: SearchStatus;
	open?: boolean;
	id?: string;
	class?: string;
	onretry?: () => void;
	onresultclick?: () => void;
} = $props();
</script>

<div
	class="m3-blog-searchpanel {className}"
	{id}
	role="region"
	aria-label={i18n(I18nKey.search)}
	inert={!open}
>
	<SearchResults {status} {results} {onretry} {onresultclick} />
</div>

<style lang="stylus">
.m3-blog-searchpanel
	display: flex
	flex-direction: column
	width: unquote("min(30rem, calc(100vw - 1.5rem))")
	min-width: 0
	max-width: calc(100vw - 1.5rem)
	box-sizing: border-box
	padding: var(--m3e-space-2)
	border-radius: var(--shape-corner-l)
	background: var(--float-panel-bg)
	color: var(--on-surface)
	box-shadow: var(--m3e-elevation-3)
	max-height: unquote("min(36rem, calc(100dvh - 5.5rem))")
	overflow-y: auto
	overflow-x: hidden
	overscroll-behavior: contain
</style>
