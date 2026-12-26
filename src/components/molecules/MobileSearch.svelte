<script lang="ts">
import IconButton from "@components/atoms/action/IconButton.svelte";
import Skeleton from "@components/atoms/display/Skeleton.svelte";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import Icon from "@iconify/svelte";

type SearchStatus = "idle" | "loading" | "results" | "empty" | "error";

let {
	open = false,
	query = $bindable(""),
	status = "idle",
	results = [],
	onclose,
	onretry,
	onresultclick,
}: {
	open?: boolean;
	query?: string;
	status?: SearchStatus;
	results?: { url: string; title: string; excerpt: string }[];
	onclose?: () => void;
	onretry?: () => void;
	onresultclick?: () => void;
} = $props();

let rootEl: HTMLElement | undefined = $state();
let inputEl: HTMLInputElement | undefined = $state();

function portal(node: HTMLElement) {
	document.body.appendChild(node);
	return {
		destroy: () => node.remove(),
	};
}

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

$effect(() => {
	if (!open) return;
	let cancelled = false;
	let frame = requestAnimationFrame(() => {
		frame = requestAnimationFrame(() => {
			if (!cancelled) inputEl?.focus();
		});
	});
	return () => {
		cancelled = true;
		cancelAnimationFrame(frame);
	};
});

function handleKeydown(event: KeyboardEvent) {
	if (!open) return;
	if (event.key === "Escape") {
		event.preventDefault();
		onclose?.();
		return;
	}
	if (event.key !== "Tab") return;
	const focusables = rootEl?.querySelectorAll<HTMLElement>(
		"a[href]:not([inert] *), button:not([disabled], [inert] *), input:not([disabled], [inert] *)",
	);
	if (!focusables?.length) return;
	const first = focusables[0];
	const last = focusables[focusables.length - 1];
	const active = document.activeElement;
	if (!rootEl?.contains(active) || active === (event.shiftKey ? first : last)) {
		event.preventDefault();
		(event.shiftKey ? last : first).focus();
	}
}

function clearQuery() {
	query = "";
	inputEl?.focus();
}
</script>

<svelte:window onkeydown={handleKeydown} />

<section
	bind:this={rootEl}
	use:portal
	id="mobile-search"
	class={`mobile-search${open ? " mobile-search--open" : ""}`}
	role="dialog"
	aria-modal="true"
	aria-label={i18n(I18nKey.search)}
	inert={!open}
>
	<div class="mobile-search__header">
		<IconButton
			icon="material-symbols:arrow-back"
			label={i18n(I18nKey.searchBack)}
			size="medium"
			onclick={() => onclose?.()}
		/>
		<div class="mobile-search__field">
			<Icon icon="material-symbols:search" aria-hidden="true" />
			<input
				bind:this={inputEl}
				bind:value={query}
				class="mobile-search__input"
				type="search"
				inputmode="search"
				enterkeyhint="search"
				autocomplete="off"
				placeholder={i18n(I18nKey.search)}
				aria-label={i18n(I18nKey.search)}
			/>
			{#if query}
				<IconButton
					icon="material-symbols:close-rounded"
					label={i18n(I18nKey.clear)}
					size="medium"
					onclick={clearQuery}
				/>
			{/if}
		</div>
	</div>

	<p class="sr-only" role="status" aria-live="polite" aria-atomic="true">
		{announcement}
	</p>

	<div class="mobile-search__body">
		<div class="mobile-search__content">
			{#if status === "loading"}
				<div class="mobile-search__loading">
					<p class="mobile-search__loading-label">
						{i18n(I18nKey.searchLoading)}
					</p>
					{#each [0, 1, 2] as row (row)}
						<div class="mobile-search__skeleton-row" aria-hidden="true">
							<Skeleton variant="text" width="55%" height="1rem" />
							<Skeleton variant="text" width="92%" height="0.75rem" />
							<Skeleton variant="text" width="74%" height="0.75rem" />
						</div>
					{/each}
				</div>
			{:else if status === "error"}
				<div class="mobile-search__state">
					<span class="mobile-search__state-icon mobile-search__state-icon--action">
						<IconButton
							label={i18n(I18nKey.retry)}
							title={i18n(I18nKey.retry)}
							size="medium"
							onclick={() => onretry?.()}
						>
							<Icon icon="material-symbols:error-outline-rounded" />
						</IconButton>
					</span>
					<p class="mobile-search__state-text">{i18n(I18nKey.searchError)}</p>
				</div>
			{:else if status === "empty"}
				<div class="mobile-search__state">
					<span class="mobile-search__state-icon" aria-hidden="true">
						<Icon icon="material-symbols:search-off-rounded" />
					</span>
					<p class="mobile-search__state-text">
						{i18n(I18nKey.searchNoResults)}
					</p>
				</div>
			{:else if status === "results"}
				<ul class="mobile-search__results">
					{#each results as item, index (index)}
						<li>
							<a
								class="mobile-search__result m3-state-layer"
								href={item.url}
								onclick={() => onresultclick?.()}
							>
								<span class="mobile-search__result-text">
									<span class="mobile-search__result-title">{item.title}</span>
									<span class="mobile-search__result-excerpt">
										{@html item.excerpt}
									</span>
								</span>
								<span class="mobile-search__result-arrow" aria-hidden="true">
									<Icon icon="material-symbols:chevron-right-rounded" />
								</span>
							</a>
						</li>
					{/each}
				</ul>
			{:else}
				<div class="mobile-search__state">
					<span class="mobile-search__state-icon" aria-hidden="true">
						<Icon icon="material-symbols:search-rounded" />
					</span>
					<p class="mobile-search__state-text">{i18n(I18nKey.searchIdle)}</p>
				</div>
			{/if}
		</div>
	</div>
</section>

<style lang="stylus">
.mobile-search
	position: fixed
	top: 0
	left: 0
	width: 100vw
	height: 100dvh
	z-index: 70
	display: flex
	flex-direction: column
	box-sizing: border-box
	background: var(--surface)
	color: var(--on-surface)
	visibility: hidden
	pointer-events: none
	opacity: 0
	transition: opacity var(--m3e-duration-medium) var(--m3e-easing-emphasized-accelerate), visibility 0s var(--m3e-duration-medium)

	&--open
		visibility: visible
		pointer-events: auto
		opacity: 1
		transition: opacity var(--m3e-duration-long) var(--m3e-easing-emphasized-decelerate), visibility 0s

	&__header
		display: flex
		align-items: center
		flex: none
		gap: var(--m3e-space-2)
		padding: calc(env(safe-area-inset-top) + var(--m3e-space-2)) max(var(--m3e-space-3), env(safe-area-inset-right)) var(--m3e-space-2) max(var(--m3e-space-3), env(safe-area-inset-left))
		border-bottom: 1px solid var(--outline-variant)

	&__field
		display: flex
		align-items: center
		flex: 1
		gap: var(--m3e-space-2)
		min-width: 0
		height: 3.5rem
		box-sizing: border-box
		padding-left: var(--m3e-space-4)
		padding-right: var(--m3e-space-1)
		border-radius: var(--shape-corner-full)
		background: var(--surface-container-high)
		color: var(--on-surface)

		> :global(svg)
			width: 1.5rem
			height: 1.5rem
			flex: none
			color: var(--on-surface-variant)

	&__input
		flex: 1
		min-width: 0
		height: 100%
		padding: 0
		border: none
		background: transparent
		color: var(--on-surface)
		font: var(--m3e-type-body-large)
		outline: none
		caret-color: var(--primary)

		&::placeholder
			color: var(--on-surface-variant)

		&::-webkit-search-cancel-button
			appearance: none

	&__body
		flex: 1
		min-height: 0
		overflow-y: auto
		overscroll-behavior: contain
		padding: var(--m3e-space-3) max(var(--m3e-space-3), env(safe-area-inset-right)) calc(env(safe-area-inset-bottom) + var(--m3e-space-4)) max(var(--m3e-space-3), env(safe-area-inset-left))

	&__content
		width: 100%
		max-width: 48rem
		margin: 0 auto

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

	&__results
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

:global(html:has(.mobile-search--open))
	overflow: hidden
	scrollbar-gutter: auto

@media (prefers-reduced-motion: reduce)
	.mobile-search
		transition: none
</style>
