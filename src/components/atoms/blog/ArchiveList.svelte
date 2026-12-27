<script lang="ts">
import Icon from "@components/atoms/display/Icon.svelte";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import { collapse } from "@utils/motion";

export interface ArchiveItem {
	title: string;
	href: string;
	/** 展示日期（如 "08-13"） */
	date: string;
	category?: string;
	tags?: string[];
}
export interface ArchiveGroup {
	/** 折叠状态键（组内唯一）：年份 / 分类名 / 标签名 */
	id: string;
	/** 头部主文本：年份数字 / 分类名 / #标签名 */
	title: string;
	items: ArchiveItem[];
}

let {
	groups = [],
	/** 单复数文案回调；默认按当前语言 postCount/postsCount 生成 */
	countLabel = (count: number) =>
		`${count} ${i18n(count === 1 ? I18nKey.postCount : I18nKey.postsCount)}`,
	/** none 全部展开 / firstExpanded 多于一排时仅首年展开 */
	collapsedByDefault = "firstExpanded" as "none" | "firstExpanded",
	/** 由上层持久化后恢复的折叠状态 */
	restoredCollapsed = undefined as Record<string, boolean> | undefined,
	onCollapsedChange = undefined as
		| ((collapsed: Record<string, boolean>) => void)
		| undefined,
	class: className = "",
}: {
	groups?: ArchiveGroup[];
	countLabel?: (count: number) => string;
	collapsedByDefault?: "none" | "firstExpanded";
	restoredCollapsed?: Record<string, boolean>;
	onCollapsedChange?: (collapsed: Record<string, boolean>) => void;
	class?: string;
} = $props();

function createCollapsedState(nextGroups: ArchiveGroup[]) {
	const collapseAllButFirst =
		collapsedByDefault === "firstExpanded" && nextGroups.length > 1;
	const next: Record<string, boolean> = {};
	nextGroups.forEach((group, index) => {
		next[group.id] =
			restoredCollapsed?.[group.id] ?? (collapseAllButFirst && index > 0);
	});
	return next;
}

let collapsed = $state<Record<string, boolean>>(createCollapsedState(groups));
let previousGroups = groups;
let previousRestoredCollapsed = restoredCollapsed;
let animatedGroupId = $state<string | null>(null);

// 数据重组或持久状态恢复时直接落到终态；只有用户点击的组播放动画。
$effect(() => {
	if (
		groups === previousGroups &&
		restoredCollapsed === previousRestoredCollapsed
	) {
		return;
	}
	previousGroups = groups;
	previousRestoredCollapsed = restoredCollapsed;
	animatedGroupId = null;
	collapsed = createCollapsedState(groups);
});

function groupDomId(prefix: string, id: string) {
	return `${prefix}-${id.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
}

function toggleGroup(id: string) {
	animatedGroupId = id;
	collapsed[id] = !collapsed[id];
	onCollapsedChange?.({ ...collapsed });
}
</script>

<div class="m3-blog-archive {className}">
	{#each groups as g (g.id)}
		<section
			class="m3-blog-archive__group"
			aria-labelledby={groupDomId("archive-group", g.id)}
		>
			<h2 class="m3-blog-archive__heading">
				<button
					id={groupDomId("archive-group", g.id)}
					type="button"
					class="m3-blog-archive__header m3-state-layer"
					aria-expanded={!collapsed[g.id]}
					aria-controls={groupDomId("archive-body", g.id)}
					onclick={() => toggleGroup(g.id)}
				>
					<span class="m3-blog-archive__group-title">{g.title}</span>
					<span class="m3-blog-archive__count">{countLabel(g.items.length)}</span>
					<span
						class="m3-blog-archive__chevron"
						class:m3-blog-archive__chevron--open={!collapsed[g.id]}
						aria-hidden="true"
					>
						<Icon icon="material-symbols:keyboard-arrow-down" />
					</span>
				</button>
			</h2>
			<div
				id={groupDomId("archive-body", g.id)}
				class="m3-blog-archive__body"
				class:m3-blog-archive__body--collapsed={collapsed[g.id]}
				inert={collapsed[g.id]}
				use:collapse={{
					open: !collapsed[g.id],
					animate: animatedGroupId === g.id,
					resetKey: groups,
				}}
			>
				<ul class="m3-blog-archive__list">
					{#each g.items as it (it.href)}
						<li>
							<a class="m3-blog-archive__item m3-state-layer" href={it.href}>
								<span class="m3-blog-archive__date">{it.date}</span>
								<span class="m3-blog-archive__title">
									<span class="m3-blog-archive__title-text">{it.title}</span>
									{#if it.category || it.tags?.length}
										<span class="m3-blog-archive__meta">
											{#if it.category}
												<span class="m3-blog-archive__cat">{it.category}</span>
											{/if}
											{#if it.tags?.length}
												<span class="m3-blog-archive__tags">{it.tags.map((tag) => `#${tag}`).join(" ")}</span>
											{/if}
										</span>
									{/if}
								</span>
							</a>
						</li>
					{/each}
				</ul>
			</div>
		</section>
	{/each}
</div>

<style lang="stylus">
.m3-blog-archive
	&__group
		background: var(--card-bg)
		border: 1px solid var(--outline-variant)
		border-radius: var(--shape-corner-l)
		& + &
			margin-top: var(--m3e-space-4)

	&__heading
		margin: 0
		font: inherit

	&__body
		overflow: hidden
		&--collapsed
			height: 0

	&__header, &__item
		display: flex
		align-items: center
		gap: var(--m3e-space-3)
		width: 100%
		box-sizing: border-box
		padding: var(--m3e-space-3) var(--m3e-space-4)
		color: var(--on-surface)
		--m3e-state-color: var(--primary)
		&:focus-visible
			outline: 2px solid var(--primary)
			outline-offset: -2px

	&__header
		background: transparent
		border: none
		border-radius: var(--shape-corner-l)
		cursor: pointer
		text-align: start
		&[aria-expanded="true"]
			color: var(--primary)
			border-radius: var(--shape-corner-l) var(--shape-corner-l) 0 0

	&__group-title
		flex: 1
		min-width: 0
		overflow-wrap: anywhere
		font: var(--m3e-type-title-large)
		font-weight: 600

	&__count, &__date, &__meta
		font: var(--m3e-type-body-small)
		color: var(--on-surface-variant)
		font-variant-numeric: tabular-nums

	&__chevron
		display: grid
		place-items: center
		flex: none
		width: 2rem
		height: 2rem
		border-radius: var(--shape-corner-full)
		transition: transform var(--m3e-duration-short) var(--m3e-easing-emphasized-decelerate)
		> :global(svg)
			width: 1.25rem
			height: 1.25rem
		&--open
			background: var(--secondary-container)
			color: var(--on-secondary-container)
			transform: rotate(180deg)

	&__list
		list-style: none
		margin: 0
		padding: 0
		li
			margin-inline: var(--m3e-space-4)
			border-top: 1px solid var(--outline-variant)

	&__item
		text-decoration: none
		min-height: 3rem
		padding-inline: var(--m3e-space-2)
		margin-inline: calc(-1 * var(--m3e-space-2))
		width: calc(100% + var(--m3e-space-4))
		border-radius: var(--shape-corner-s)
		&:hover, &:focus-visible
			color: var(--primary)

	&__date
		flex: none
		white-space: nowrap

	&__title
		display: grid
		min-width: 0
		gap: var(--m3e-space-1)
		font: var(--m3e-type-title-medium)
		overflow-wrap: anywhere

	&__meta
		display: flex
		gap: var(--m3e-space-2)
		min-width: 0

	&__cat, &__tags
		overflow: hidden
		text-overflow: ellipsis
		white-space: nowrap

	&__cat
		flex-shrink: 0
		max-width: 100%

	/* 480px 以下归档行纵向堆叠阈值 */
	@media (max-width: 30rem)
		&__item
			flex-direction: column
			align-items: stretch
			gap: var(--m3e-space-1)
</style>
