<script lang="ts">
import Button from "@components/atoms/action/Button.svelte";
import Icon from "@components/atoms/display/Icon.svelte";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import { reveal } from "@utils/motion";
import type { DeviceItem, DeviceStatus } from "@/types/devicesConfig";

let { device, delay = 0 }: { device: DeviceItem; delay?: number } = $props();

let coverFailed = $state(false);

const statusMeta: Record<DeviceStatus, { key: I18nKey; icon: string }> = {
	active: {
		key: I18nKey.devicesStatusActive,
		icon: "material-symbols:check-circle-outline-rounded",
	},
	backup: {
		key: I18nKey.devicesStatusBackup,
		icon: "material-symbols:inventory-2-outline-rounded",
	},
	archived: {
		key: I18nKey.devicesStatusArchived,
		icon: "material-symbols:history-rounded",
	},
	wishlist: {
		key: I18nKey.devicesStatusWishlist,
		icon: "material-symbols:bookmark-outline-rounded",
	},
};

const meta = $derived(statusMeta[device.status]);
const showImage = $derived(Boolean(device.image) && !coverFailed);

// The page pre-lays out the grid before hydration and marks it with
// data-ssr-shown (see pages/devices.astro). Those cards are already on screen,
// so replaying the entrance animation would hide them and fade them in
// again. Grids rebuilt by filtering or search are not marked and animate.
function revealCard(node: HTMLElement, params: { delay: number }) {
	if (node.parentElement?.hasAttribute("data-ssr-shown")) return;
	return reveal(node, params);
}
</script>

<article
	class={`collection-card device-card ${showImage ? "device-card--with-image" : "device-card--without-image"} ${device.featured ? "device-card--featured" : ""}`}
	data-device={device.id}
	use:revealCard={{ delay }}
>
	{#if showImage}
		<div class="device-card__media collection-card__media">
			<img
				src={device.image}
				alt={device.name}
				loading="lazy"
				decoding="async"
				onerror={() => (coverFailed = true)}
			/>
		</div>
	{/if}

	<div class="device-card__body collection-card__body">
		<div class="device-card__header collection-card__header">
			{#if !showImage}
				<span class="device-card__icon collection-card__icon" aria-hidden="true">
					<Icon icon={device.icon ?? "material-symbols:devices-rounded"} />
				</span>
			{/if}

			<div class="collection-card__heading">
				<h2 class="device-card__title">{device.name}</h2>
				<div class="collection-card__subtitle">
					<span class="device-card__brand">{device.brand}</span>
					{#if device.year}
						<span class="device-card__year">{device.year}</span>
					{/if}
					<span class="device-card__status collection-card__status" data-status={device.status}>
						<Icon icon={meta.icon} aria-hidden="true" />
						{i18n(meta.key)}
					</span>
				</div>
			</div>
			{#if device.featured}
				<span class="device-card__featured collection-card__featured" title={i18n(I18nKey.devicesFeatured)}>
					<Icon icon="material-symbols:star-rounded" aria-hidden="true" />
					<span class="sr-only">{i18n(I18nKey.devicesFeatured)}</span>
				</span>
			{/if}
		</div>

		<p class="device-card__description">{device.description}</p>

		{#if device.specs || device.link}
			<div class="device-card__footer collection-card__row collection-card__footer">
				{#if device.specs}
					<span class="device-card__specs">{device.specs}</span>
				{/if}
				{#if device.link}
					<Button
						variant="text"
						size="xsmall"
						icon="material-symbols:arrow-outward-rounded"
						label={i18n(I18nKey.devicesViewSpecs)}
						href={device.link}
						target="_blank"
						rel="noopener noreferrer"
					/>
				{/if}
			</div>
		{/if}
	</div>
</article>

<style lang="stylus">
@import "../../styles/collection-card.styl"

.device-card
	&__media img
		object-fit: contain
	&__specs
		margin-inline-end: auto
</style>
