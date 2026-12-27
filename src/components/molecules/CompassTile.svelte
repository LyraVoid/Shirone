<script lang="ts">
import Icon from "@components/atoms/display/Icon.svelte";
import { reveal } from "@utils/motion";
import type { CompassEntry } from "@/data/compass";

let {
	entry,
	/** stagger 入场延迟 ms（由分组传入：第 i 项 i × step） */
	delay = 0,
}: { entry: CompassEntry; delay?: number } = $props();

/** 图片 URL 加载失败 → 降级首字母块 */
let imgFailed = $state(false);

/** 图标形态判定（优先级：自定义图片 > Iconify 名 > icon 图片 URL > 首字母） */
const iconKind = $derived(
	entry.image
		? "image"
		: /^[\w-]+:[\w-]+$/.test(entry.icon ?? "")
			? "iconify"
			: /^https?:\/\//.test(entry.icon ?? "") || /^\//.test(entry.icon ?? "")
				? "image"
				: "letter",
);

/** 图片形态的 src：image 优先，回退 icon 的图片 URL */
const imageSrc = $derived(entry.image || entry.icon || "");

const letter = $derived((entry.label.charAt(0) || "?").toUpperCase());

const host = $derived.by(() => {
	try {
		return new URL(entry.href).hostname.replace(/^www\./, "");
	} catch {
		return entry.href;
	}
});
</script>

<article class="compass-tile" data-ssr-shown={typeof document === "undefined" ? "" : undefined} use:reveal={{ delay }}>
	<a
		class="compass-tile__link m3-state-layer"
		href={entry.href}
		target="_blank"
		rel="noopener noreferrer"
	>
		<span class="compass-tile__icon" aria-hidden="true">
			{#if iconKind === "image" && !imgFailed}
				<img
					src={imageSrc}
					alt=""
					loading="lazy"
					referrerpolicy="no-referrer"
					onerror={() => (imgFailed = true)}
				/>
			{:else if iconKind === "iconify"}
				<Icon icon={entry.icon!} />
			{:else}
				<span class="compass-tile__letter">{letter}</span>
			{/if}
		</span>
		<Icon icon="material-symbols:arrow-outward-rounded" class="size-4 text-(--on-surface-variant)" aria-hidden="true" />
		<span class="compass-tile__label">{entry.label}</span>
		<span class="compass-tile__note">{entry.note || host}</span>
	</a>
</article>

<style lang="stylus">
.compass-tile
	min-width: 0

	&__link
		display: grid
		grid-template-columns: minmax(0, 1fr) auto
		align-content: start
		gap: var(--m3e-space-1)
		height: 100%
		padding: var(--m3e-space-3)
		background: var(--card-bg)
		border: 1px solid var(--outline-variant)
		border-radius: var(--shape-corner-l)
		text-decoration: none
		--m3e-state-color: var(--primary)
		transition: border-color var(--m3e-duration-short) var(--m3e-easing-standard), box-shadow var(--m3e-duration-short) var(--m3e-easing-standard)
		&:hover
			border-color: var(--primary)
			box-shadow: var(--m3e-elevation-1)
		&:focus-visible
			outline: 2px solid var(--primary)
			outline-offset: 2px

	&__icon
		display: grid
		place-items: center
		width: 2.75rem
		height: 2.75rem
		margin-bottom: var(--m3e-space-2)
		padding: var(--m3e-space-2)
		border-radius: var(--shape-corner-m)
		background: var(--secondary-container)
		color: var(--on-secondary-container)
		font: var(--m3e-type-title-medium)
		transition: border-radius var(--m3e-duration-medium) var(--m3e-easing-emphasized-decelerate)
		.compass-tile__link:is(:hover, :focus-visible) &
			border-radius: var(--shape-corner-full)
		> :global(svg)
			width: 1.5rem
			height: 1.5rem
		> img
			width: 100%
			height: 100%
			object-fit: contain
			border-radius: var(--shape-corner-s)

	&__label, &__note
		grid-column: 1 / -1
		overflow-wrap: anywhere

	&__label
		color: var(--on-surface)
		font: var(--m3e-type-title-medium)
		font-weight: 600

	&__note
		color: var(--on-surface-variant)
		font: var(--m3e-type-body-small)
</style>
