<script lang="ts">
/**
 * 全站导航抽屉（M3 ModalNavigationDrawer 应用，自包含实现，不改原子）。
 * 顶部栏菜单按钮派发 site-drawer:toggle 事件开合；内容：
 *   一级导航（navBarConfig）+ 配置驱动的可折叠导航分组。
 * 链接由 Swup 自动接管，点击后收起抽屉；高亮与当前路由/分类筛选同步。
 */

import IconButton from "@components/atoms/action/IconButton.svelte";
import Avatar from "@components/atoms/display/Avatar.svelte";
import Collapse from "@components/atoms/display/Collapse.svelte";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import Icon from "@iconify/svelte";
import { resolveNavBarLinks, resolvePageKey } from "@utils/nav-utils";
import { url } from "@utils/url-utils";
import { onMount, tick } from "svelte";
import { aboutConfig, navBarConfig, profileConfig, siteConfig } from "@/config";

let { avatar, illustration }: { avatar: string; illustration: string } =
	$props();
let visited = $state(false);

let open = $state(false);
let trigger: HTMLElement | null = null;
let activePrimary = $state("");
const openGroups = $state<Record<string, boolean>>({});

const links = resolveNavBarLinks(navBarConfig.links);

const primaryItems = links.map((link) => {
	const key = link.name.toLowerCase();
	return {
		value: key,
		label: link.name,
		icon: link.icon,
		href: link.url ? (link.external ? link.url : url(link.url)) : undefined,
		external: !!link.external,
		pageKey: link.pageKey ?? "",
		children: link.children?.map((child) => ({
			value: child.name.toLowerCase(),
			label: child.name,
			icon: child.icon,
			href: child.url
				? child.external
					? child.url
					: url(child.url)
				: undefined,
			external: !!child.external,
			pageKey: child.pageKey ?? "",
		})),
	};
});

function syncFromRoute() {
	const pageKey = resolvePageKey(new URL(window.location.href));
	activePrimary = "";
	for (const item of primaryItems) {
		if (item.pageKey && item.pageKey === pageKey) {
			activePrimary = item.value;
			break;
		}
		const activeChild = item.children?.find(
			(child) => child.pageKey && child.pageKey === pageKey,
		);
		if (activeChild) {
			activePrimary = activeChild.value;
			openGroups[item.value] = true;
			break;
		}
	}
}

// 点击链接后收起抽屉；外部链接不改变路由，高亮已由路由同步维护
function handleNavClick() {
	closeDrawer();
}

function closeDrawer() {
	open = false;
	trigger?.focus();
	trigger = null;
}

async function toggleGroup(group: string, button: HTMLButtonElement) {
	openGroups[group] = !openGroups[group];
	if (!openGroups[group]) return;
	await tick();
	const animations = button.nextElementSibling?.getAnimations() ?? [];
	await Promise.allSettled(animations.map((animation) => animation.finished));
	requestAnimationFrame(() => {
		if (open && openGroups[group])
			button.parentElement?.scrollIntoView({ block: "nearest" });
	});
}

onMount(() => {
	syncFromRoute();
	const onToggle = () => {
		if (open) {
			closeDrawer();
			return;
		}
		trigger =
			document.activeElement instanceof HTMLElement
				? document.activeElement
				: null;
		visited = true;
		open = true;
		void tick().then(() => {
			if (open)
				drawerEl
					?.querySelector<HTMLElement>("a[href], button:not([disabled])")
					?.focus();
		});
	};
	const onKey = (e: KeyboardEvent) => {
		if (!open) return;
		if (e.key === "Escape") {
			closeDrawer();
			return;
		}
		if (e.key !== "Tab") return;
		const items = drawerEl?.querySelectorAll<HTMLElement>(
			"a[href]:not([inert] *), button:not([disabled], [inert] *)",
		);
		if (!items?.length) return;
		const first = items[0];
		const last = items[items.length - 1];
		const active = document.activeElement;
		if (!drawerEl?.contains(active) || active === (e.shiftKey ? first : last)) {
			e.preventDefault();
			(e.shiftKey ? last : first).focus();
		}
	};
	document.addEventListener("site-drawer:toggle", onToggle);
	document.addEventListener("swup:content:replace", syncFromRoute);
	window.addEventListener("keydown", onKey);
	return () => {
		document.removeEventListener("site-drawer:toggle", onToggle);
		document.removeEventListener("swup:content:replace", syncFromRoute);
		window.removeEventListener("keydown", onKey);
	};
});

let drawerEl: HTMLElement | undefined = $state();
</script>

<div
	class="site-drawer"
	class:site-drawer--open={open}
	inert={!open}
>
	<div class="site-drawer__scrim" aria-hidden="true" onclick={closeDrawer}></div>
	<div
		bind:this={drawerEl}
		class="site-drawer__panel"
		role="dialog"
		aria-modal="true"
		aria-label={siteConfig.title}
	>
		<div class="site-drawer__brand">
			<IconButton icon="material-symbols:close-rounded" label={i18n(I18nKey.close)} onclick={closeDrawer} />
			{#snippet portrait()}
				<Avatar src={visited ? avatar : ""} alt={profileConfig.name} size={104} />
			{/snippet}
			{#if aboutConfig.enable}
				<a class="site-drawer__portrait m3-state-layer" aria-label={i18n(I18nKey.goToAboutPage)} href={url("/about/")} onclick={handleNavClick}>
					{@render portrait()}
				</a>
			{:else}
				<div class="site-drawer__portrait">{@render portrait()}</div>
			{/if}
			<div class="site-drawer__title">{profileConfig.name || siteConfig.title}</div>
			{#if profileConfig.links.length}
				<div class="site-drawer__links">
					{#each profileConfig.links as link}
						<IconButton href={link.url} target="_blank" rel="me noopener noreferrer" label={link.name} title={link.name} icon={link.icon} onclick={closeDrawer} />
					{/each}
				</div>
			{/if}
		</div>

		<nav class="site-drawer__nav" aria-label={i18n(I18nKey.navigationDrawer)}>
			{#each primaryItems as item (item.value)}
				{#if item.children}
					<div class="site-drawer__group">
						<button type="button" class="site-drawer__group-head m3-state-layer" class:site-drawer__item--active={!openGroups[item.value] && item.children.some((child) => activePrimary === child.value)} onclick={(event) => toggleGroup(item.value, event.currentTarget)} aria-expanded={openGroups[item.value] ?? false}>
							{#if item.icon}<span class="site-drawer__item-icon" aria-hidden="true"><Icon icon={item.icon} /></span>{/if}
							<span class="site-drawer__item-label">{item.label}</span>
							<span class="site-drawer__group-arrow" aria-hidden="true"><Icon icon="material-symbols:keyboard-arrow-down" /></span>
						</button>
						<Collapse open={openGroups[item.value] ?? false} animate={open}>
							<div class="site-drawer__group-body">
								{#each item.children as child (child.value)}
									<a href={child.href} class="site-drawer__item m3-state-layer site-drawer__item--child" class:site-drawer__item--active={activePrimary === child.value} aria-current={activePrimary === child.value ? "page" : undefined} target={child.external ? "_blank" : undefined} rel={child.external ? "noopener noreferrer" : undefined} onclick={handleNavClick}>
										{#if child.icon}<span class="site-drawer__item-icon" aria-hidden="true"><Icon icon={child.icon} /></span>{/if}
										<span class="site-drawer__item-label">{child.label}</span>
										{#if child.external}<Icon icon="material-symbols:open-in-new-rounded" aria-hidden="true" />{/if}
									</a>
								{/each}
							</div>
						</Collapse>
					</div>
				{:else if item.href}
					<a href={item.href} class="site-drawer__item m3-state-layer" class:site-drawer__item--active={activePrimary === item.value} aria-current={activePrimary === item.value ? "page" : undefined} target={item.external ? "_blank" : undefined} rel={item.external ? "noopener noreferrer" : undefined} onclick={handleNavClick}>
						{#if item.icon}<span class="site-drawer__item-icon" aria-hidden="true"><Icon icon={item.icon} /></span>{/if}
						<span class="site-drawer__item-label">{item.label}</span>
						{#if item.external}<Icon icon="material-symbols:open-in-new-rounded" aria-hidden="true" />{/if}
					</a>
				{/if}
			{/each}
		</nav>
		{#if visited && illustration}
			<img class="site-drawer__illustration" src={illustration} alt="" loading="lazy" onerror={(event) => ((event.currentTarget as HTMLElement).hidden = true)} />
		{/if}
	</div>
</div>

<style lang="stylus">
.site-drawer
	position: fixed
	inset: 0
	z-index: 60
	visibility: hidden
	pointer-events: none
	transition: visibility 0s var(--m3e-duration-medium)

	&--open
		visibility: visible
		pointer-events: auto
		transition-delay: 0s

	&__scrim
		position: absolute
		inset: 0
		background: unquote("color-mix(in oklab, var(--mc-scrim, var(--mc-shadow)) 32%, transparent)")
		opacity: 0
		transition: opacity var(--m3e-duration-medium) var(--m3e-easing-standard)

	&--open &__scrim
		opacity: 1

	/* 面板：360dp 宽、surface-container-low、右侧超大圆角，左侧滑入 */
	&__panel
		position: absolute
		top: 0
		bottom: 0
		left: 0
		display: flex
		flex-direction: column
		width: 360px
		max-width: calc(100vw - 56px)
		box-sizing: border-box
		background: var(--surface-container-low)
		color: var(--on-surface)
		border-radius: 0 var(--shape-corner-xl) var(--shape-corner-xl) 0
		box-shadow: var(--m3e-elevation-4)
		padding: env(safe-area-inset-top) 0 env(safe-area-inset-bottom) env(safe-area-inset-left)
		overflow-y: auto
		overscroll-behavior: contain
		transform: translateX(-100%)
		transition: transform var(--m3e-duration-medium) var(--m3e-easing-emphasized-accelerate)

	&--open &__panel
		transform: translateX(0)
		transition: transform var(--m3e-duration-long) var(--m3e-easing-emphasized-decelerate)

	&__brand
		position: relative
		display: flex
		flex-direction: column
		align-items: center
		flex: none
		gap: var(--m3e-space-2)
		padding: var(--m3e-space-6) var(--m3e-space-4) var(--m3e-space-3)
		background: unquote("linear-gradient(var(--surface-container-high), var(--surface-container-low))")

		> :global(button)
			position: absolute
			top: var(--m3e-space-2)
			right: var(--m3e-space-2)

		:global(.m3-icon-button)
			min-width: 48px
			min-height: 48px

	&__portrait
		border-radius: var(--shape-corner-full)
		box-shadow: 0 0 0 var(--m3e-space-1) var(--surface-bright)

	&__title
		font: var(--m3e-type-title-large)
		font-weight: 600
		text-align: center
		overflow-wrap: anywhere

	&__links
		display: flex
		flex-wrap: wrap
		justify-content: center
		gap: var(--m3e-space-1)

	&__nav
		flex: none
		margin: 0 var(--m3e-space-4)
		border-top: 1px solid var(--outline-variant)
		padding-block: var(--m3e-space-3)

	&__illustration
		flex: 0 1 28dvh
		min-height: 16dvh
		margin-top: auto
		width: 100%
		max-height: 28dvh
		object-fit: contain
		object-position: bottom

	/* 一级与二级共用选中胶囊；收起后由分组头代为指示当前页。 */
	&__item, &__group-head
		display: flex
		align-items: center
		gap: var(--m3e-space-6)
		width: 100%
		min-height: 56px
		box-sizing: border-box
		padding: var(--m3e-space-2) var(--m3e-space-4)
		border-radius: var(--shape-corner-full)
		background: transparent
		color: var(--on-surface)
		text-align: start
		text-decoration: none
		cursor: pointer
		transition: border-radius var(--m3e-duration-short) var(--m3e-easing-standard)

		&:focus-visible
			outline-offset: -3px

	&__item-icon, &__group-arrow
		display: flex
		flex: none
		color: var(--on-surface-variant)
		font-size: var(--m3e-space-6)

	&__item-label
		flex: 1
		min-width: 0
		font: var(--m3e-type-title-medium)
		overflow-wrap: anywhere

	&__item--active
		background: var(--secondary-container)
		color: var(--on-secondary-container)

	&__item--active &__item-icon, &__item--active &__group-arrow
		color: inherit

	/* 分组展开时箭头旋转，组头和缩进的子项共用一层表面。 */
	&__group:has(> [aria-expanded=true])
		background: var(--surface-container)
		border-radius: var(--shape-corner-xl)

	&__group-arrow
		transition: transform var(--m3e-duration-medium) var(--m3e-easing-emphasized)

	&__group-head[aria-expanded=true] &__group-arrow
		transform: rotate(180deg)

	&__group-body
		padding: 0 var(--m3e-space-2) var(--m3e-space-2)

	&__item--child
		min-height: 48px
		padding-inline-start: var(--m3e-space-6)
		gap: var(--m3e-space-4)

	&__item--child &__item-icon
		font-size: var(--m3e-space-5)

	&__item--child &__item-label
		font: var(--m3e-type-title-small)

	&__item:active, &__group-head:active
		border-radius: var(--shape-corner-m)

	&__item--active &__item-label
		font-weight: 700

:global(html:has(.site-drawer--open))
	overflow: hidden

@media (prefers-reduced-motion: reduce)
	.site-drawer, .site-drawer__panel, .site-drawer__scrim, .site-drawer__group-arrow, .site-drawer__item, .site-drawer__group-head
		transition: none
</style>
