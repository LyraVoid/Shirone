<script lang="ts">
/**
 * 月度文章历交互视图（Calendar.astro 的水合岛）。
 * 月视图与年度发文概览 + 点击有文日展开当日文章；月/周名称由 Intl
 * 按站点 locale 生成，文章计数短语在组件内取 i18n（与侧栏同一来源）。
 * 动效：切月网格 reveal 淡入、文章列表 collapse 展开（motion.ts
 * 原语，reduced-motion 自动瞬切）。
 * 数据：传入 `dataUrl` 时水合后拉取一次全站共享的日历 JSON；拉取完成前
 * （以及禁用脚本时）网格照常显示，没有有文日标记，切月按钮禁用；
 * 拉取失败时切月退化为逐月。
 */
import IconButton from "@components/atoms/action/IconButton.svelte";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import type { CalendarData, CalendarPost } from "@utils/calendar-data";
import { createGregorianDateFormatter } from "@utils/locale-utils";
import { collapse, reveal } from "@utils/motion";

interface Props {
	/** BCP47 locale（由 siteConfig.lang 换算，Intl 用） */
	locale: string;
	startOfWeek: "mon" | "sun";
	/** 日历数据 JSON 的地址；提供时在水合后拉取并替换下面两项 */
	dataUrl?: string;
	/** dateKey（YYYY-MM-DD）→ 当日文章（未提供 dataUrl 时的直传数据） */
	postsByDate?: Record<string, CalendarPost[]>;
	/** 有文章月份列表（升序 YYYY-MM），跳月导航用 */
	activeMonths?: string[];
	backTodayLabel: string;
	prevMonthLabel: string;
	nextMonthLabel: string;
}

let {
	locale,
	startOfWeek = "mon",
	dataUrl,
	postsByDate: initialPostsByDate = {},
	activeMonths: initialActiveMonths = [],
	backTodayLabel,
	prevMonthLabel,
	nextMonthLabel,
}: Props = $props();

/** 数据文件很小；这么久还没到就当作取不到 */
const DATA_TIMEOUT_MS = 8000;

let loaded = $state<CalendarData | null>(null);
const postsByDate = $derived(loaded?.postsByDate ?? initialPostsByDate);
const activeMonths = $derived(loaded?.activeMonths ?? initialActiveMonths);
/** "ready" 表示有文日标记与跳月导航已是最终数据（测试与样式可据此等待） */
let dataState = $state<"idle" | "loading" | "ready" | "error">("idle");

// 只在浏览器执行（$effect 不参与 SSR）。`no-cache` 让浏览器每次带条件请求
// 重新验证：文件名不带内容哈希（带了就得把哈希写进每个页面，等于又把
// 全站数据的变化扩散到所有页面），所以不能依赖长缓存。
$effect(() => {
	if (!dataUrl) {
		dataState = "ready";
		return;
	}
	const controller = new AbortController();
	// 切月按钮在数据到达前是禁用的，所以请求不能无限期挂着：超时按失败处理，
	// 日历退化为逐月切换。
	let timedOut = false;
	const timer = setTimeout(() => {
		timedOut = true;
		controller.abort();
	}, DATA_TIMEOUT_MS);
	dataState = "loading";
	fetch(dataUrl, { cache: "no-cache", signal: controller.signal })
		.then((response) => {
			if (!response.ok) throw new Error(`HTTP ${response.status}`);
			return response.json() as Promise<CalendarData>;
		})
		.then((data) => {
			loaded = data;
			dataState = "ready";
		})
		.catch((error: unknown) => {
			// 组件卸载引起的中止不是失败；超时引起的中止是
			if (controller.signal.aborted && !timedOut) return;
			dataState = "error";
			console.warn(
				"[calendar] failed to load post data:",
				timedOut ? `no answer within ${DATA_TIMEOUT_MS} ms` : error,
			);
		})
		.finally(() => clearTimeout(timer));
	return () => {
		clearTimeout(timer);
		controller.abort();
	};
});

const today = new Date();
let year = $state(today.getFullYear());
let month = $state(today.getMonth());
let direction = $state(0);
let selectedDate = $state<string | null>(null);

const monthTitle = $derived(
	createGregorianDateFormatter(locale, {
		year: "numeric",
		month: "long",
	}).format(new Date(year, month, 1)),
);

const dateLabelFormatter = $derived(
	createGregorianDateFormatter(locale, { dateStyle: "full" }),
);

function formatDateLabel(key: string): string {
	const [dateYear, dateMonth, day] = key.split("-").map(Number);
	return dateLabelFormatter.format(new Date(dateYear, dateMonth - 1, day, 12));
}

// 周名：2021-01-03 是周日，由此锚定一周 7 天（Intl weekday short）
const weekStartOffset = $derived(startOfWeek === "mon" ? 1 : 0);
const weekdays = $derived(
	Array.from({ length: 7 }, (_, i) => {
		const day = (i + weekStartOffset) % 7;
		return createGregorianDateFormatter(locale, { weekday: "short" }).format(
			new Date(2021, 0, 3 + day),
		);
	}),
);

const pad = (n: number) => String(n).padStart(2, "0");
const dateKey = (y: number, m: number, d: number) =>
	`${y}-${pad(m + 1)}-${pad(d)}`;

interface DayCell {
	day: number;
	key: string;
	posts: CalendarPost[];
}

function formatDayAccessibleName(cell: DayCell): string {
	const parts = [String(cell.day), formatDateLabel(cell.key)];
	if (cell.posts.length > 0) {
		const countLabel =
			cell.posts.length === 1 ? I18nKey.postCount : I18nKey.postsCount;
		parts.push(`${cell.posts.length} ${i18n(countLabel)}`);
	}
	return parts.join(", ");
}

const cells = $derived.by(() => {
	const first = new Date(year, month, 1).getDay();
	const daysInMonth = new Date(year, month + 1, 0).getDate();
	const leading = (first - weekStartOffset + 7) % 7;
	const result: (DayCell | null)[] = Array.from(
		{ length: leading },
		() => null,
	);
	for (let d = 1; d <= daysInMonth; d++) {
		const key = dateKey(year, month, d);
		result.push({ day: d, key, posts: postsByDate[key] ?? [] });
	}
	return result;
});

const selectedPosts = $derived(
	selectedDate ? (postsByDate[selectedDate] ?? []) : [],
);
const listOpen = $derived(selectedPosts.length > 0);

const isCurrentMonth = $derived(
	year === today.getFullYear() && month === today.getMonth(),
);

function isTodayCell(cell: DayCell): boolean {
	return (
		cell.key === dateKey(today.getFullYear(), today.getMonth(), today.getDate())
	);
}

let overview = $state(false);
let overviewYear = $state(today.getFullYear());
const monthlyCounts = $derived.by(() => {
	const counts = new Map<string, number>();
	for (const [date, posts] of Object.entries(postsByDate)) {
		const key = date.slice(0, 7);
		counts.set(key, (counts.get(key) ?? 0) + posts.length);
	}
	return counts;
});
const years = $derived(
	[...new Set(activeMonths.map((key) => Number(key.slice(0, 4))))].reverse(),
);
const monthNames = $derived.by(() => {
	const formatter = createGregorianDateFormatter(locale, { month: "short" });
	return Array.from({ length: 12 }, (_, i) =>
		formatter.format(new Date(2024, i, 1)),
	);
});
const counts = $derived(
	monthNames.map(
		(_, i) => monthlyCounts.get(`${overviewYear}-${pad(i + 1)}`) ?? 0,
	),
);
const total = $derived(counts.reduce((sum, n) => sum + n, 0));
const peak = $derived(Math.max(1, ...counts));
let calendar = $state<HTMLDivElement>();
const overviewButton = $derived(
	calendar
		?.closest("widget-layout")
		?.querySelector<HTMLButtonElement>(".calendar-overview"),
);

function toggleOverview() {
	if (!overview) overviewYear = years.includes(year) ? year : years[0];
	overview = !overview;
}

$effect(() => {
	const button = overviewButton;
	if (!button || !years.length) return;
	button.hidden = false;
	button.addEventListener("click", toggleOverview);
	return () => {
		button.hidden = true;
		button.removeEventListener("click", toggleOverview);
	};
});

$effect(() => {
	overviewButton?.setAttribute("aria-expanded", String(overview));
});

const currentMonthKey = $derived(`${year}-${pad(month + 1)}`);

// 相邻有文月：prev/next 跳过空月——博客日历的信息单元是「有文章的
// 月份」，空月没有可浏览的内容；无文章数据时退化为逐月 ±1。
const prevMonthKey = $derived.by(() => {
	let best: string | null = null;
	for (const key of activeMonths) {
		if (key < currentMonthKey) best = key;
		else break;
	}
	return best;
});
const nextMonthKey = $derived.by(() => {
	for (const key of activeMonths) {
		if (key > currentMonthKey) return key;
	}
	return null;
});
// 数据还没到：此时不知道哪些月份有文章，切月按钮先禁用——否则会出现
// 「数据到达前能点、点了是逐月，到达后又变成跳月或禁用」的前后不一致。
// 请求失败（error）不算等待中：退化为逐月切换，日历仍然可用。
const dataPending = $derived(
	Boolean(dataUrl) && (dataState === "idle" || dataState === "loading"),
);
// 边界禁用：有文月存在且相邻方向没有更多有文月
const canPrev = $derived(
	!dataPending && (activeMonths.length === 0 || prevMonthKey !== null),
);
const canNext = $derived(
	!dataPending && (activeMonths.length === 0 || nextMonthKey !== null),
);

function showMonth(y: number, m: number) {
	direction = y * 12 + m < year * 12 + month ? -1 : 1;
	year = y;
	month = m;
	selectedDate = null;
	if (overview) {
		overview = false;
		overviewButton?.focus({ preventScroll: true });
	}
}

function shiftMonth(delta: number) {
	if (activeMonths.length > 0) {
		const target = delta < 0 ? prevMonthKey : nextMonthKey;
		if (!target) return;
		const [y, m] = target.split("-").map(Number);
		showMonth(y, m - 1);
		return;
	}
	const next = new Date(year, month + delta, 1);
	showMonth(next.getFullYear(), next.getMonth());
}

function toggleDay(cell: DayCell) {
	if (cell.posts.length === 0) return;
	selectedDate = selectedDate === cell.key ? null : cell.key;
}
</script>

<div bind:this={calendar} class="m3-calendar" data-calendar-state={dataState}>
	<header class="m3-calendar__bar">
		{#if overview}
			<span class="m3-calendar__summary" aria-live="polite">
				{overviewYear}
				<small>{total} {i18n(total === 1 ? I18nKey.postCount : I18nKey.postsCount)}</small>
			</span>
		{:else}
			<IconButton
				variant="standard"
				size="xsmall"
				icon="material-symbols:chevron-left-rounded"
				label={prevMonthLabel}
				disabled={!canPrev}
				onclick={() => shiftMonth(-1)}
			/>
			<button
				type="button"
				class="m3-calendar__title"
				class:m3-state-layer={!isCurrentMonth}
				disabled={isCurrentMonth}
				title={isCurrentMonth ? undefined : backTodayLabel}
				aria-label={isCurrentMonth ? monthTitle : `${monthTitle}（${backTodayLabel}）`}
				onclick={() => {
					showMonth(today.getFullYear(), today.getMonth());
				}}
			>
				{monthTitle}
			</button>
			<IconButton
				variant="standard"
				size="xsmall"
				icon="material-symbols:chevron-right-rounded"
				label={nextMonthLabel}
				disabled={!canNext}
				onclick={() => shiftMonth(1)}
			/>
		{/if}
	</header>

	{#if overview}
		<div class="m3-calendar__years">
			{#each years as y}
				<button type="button" class="m3-state-layer" aria-pressed={y === overviewYear} onclick={() => overviewYear = y}>{y}</button>
			{/each}
		</div>
		{#key overviewYear}
			<div class="m3-calendar__months" use:reveal>
				{#each counts as count, i}
					<button type="button" disabled={!count} class:m3-state-layer={count > 0}
						style:--heat={`${12 + Math.round(28 * count / peak)}%`}
						aria-label={`${monthNames[i]} ${overviewYear}, ${count} ${i18n(count === 1 ? I18nKey.postCount : I18nKey.postsCount)}`}
						onclick={() => showMonth(overviewYear, i)}>
						{monthNames[i]}
						{#if count}<strong>{count}</strong>{/if}
					</button>
				{/each}
			</div>
		{/key}
	{:else}
		<div class="m3-calendar__weekdays" aria-hidden="true">
			{#each weekdays as weekday}
				<span class="m3-calendar__weekday">{weekday}</span>
			{/each}
		</div>

		{#key `${year}-${month}`}
			<div class="m3-calendar__grid" use:reveal={{ duration: 200, fromX: direction * 0.75 }}>
				{#each cells as cell}
					{#if cell === null}
						<span class="m3-calendar__blank" aria-hidden="true"></span>
					{:else}
						<button
							type="button"
							class={`m3-calendar__day${cell.posts.length > 0 ? " m3-calendar__day--has-posts m3-state-layer" : ""}${isTodayCell(cell) ? " m3-calendar__day--today" : ""}${cell.key === selectedDate ? " m3-calendar__day--selected" : ""}`}
							disabled={cell.posts.length === 0}
							aria-expanded={cell.posts.length ? cell.key === selectedDate : undefined}
							aria-current={isTodayCell(cell) ? "date" : undefined}
							aria-label={formatDayAccessibleName(cell)}
							onclick={() => toggleDay(cell)}
						>
							{cell.day}
						</button>
					{/if}
				{/each}
			</div>
		{/key}

		<div class="m3-calendar__panel" use:collapse={{ open: listOpen }}>
			<ul class="m3-calendar__posts">
				{#each selectedPosts as post}
					<li class="m3-calendar__post">
						<a class="m3-state-layer" href={post.url}>
							<span>{post.title}</span>
						<span class="m3-calendar__post-date">{post.date.slice(5)}</span>
						</a>
					</li>
				{/each}
			</ul>
		</div>
	{/if}
</div>

<style lang="stylus">
	.m3-calendar
		display: flex
		flex-direction: column
		gap: 0.5rem

		&__bar
			display: flex
			align-items: center
			gap: 0.25rem

		&__summary
			flex: 1
			font: var(--m3e-type-title-medium)
			color: var(--on-surface)
			small
				margin-inline-start: var(--m3e-space-2)
				font: var(--m3e-type-label-medium)
				color: var(--on-surface-variant)

		&__years, &__months
			display: grid
			grid-template-columns: repeat(4, minmax(0, 1fr))
			gap: var(--m3e-space-1)
			button
				min-height: var(--m3e-space-8)
				font: var(--m3e-type-label-large)
				font-variant-numeric: tabular-nums
				color: var(--on-surface-variant)
				border-radius: var(--shape-corner-full)
				cursor: pointer
				&[aria-pressed=true]
					background: var(--primary)
					color: var(--on-primary)

		&__years
			max-height: 6.5rem
			overflow-y: auto
			scrollbar-width: thin

		&__months
			grid-template-columns: repeat(3, minmax(0, 1fr))
			button
				display: flex
				align-items: center
				justify-content: center
				gap: var(--m3e-space-1)
				flex-wrap: wrap
				min-height: var(--m3e-space-10)
				border-radius: var(--shape-corner-m)
				background: var(--surface-container-low)
				&:enabled
					background: unquote("color-mix(in srgb, var(--primary) var(--heat), var(--surface-container))")
					color: var(--on-surface)
				&:disabled
					cursor: default
				strong
					display: inline-grid
					place-items: center
					min-width: var(--m3e-space-5)
					min-height: var(--m3e-space-5)
					padding-inline: var(--m3e-space-1)
					border-radius: var(--shape-corner-s)
					background: var(--card-bg)
					color: var(--primary)
					font: var(--m3e-type-label-medium)
					font-weight: 700

		&__title
			flex: 1
			min-width: 0
			margin: 0
			padding: var(--m3e-space-1)
			border: none
			border-radius: var(--shape-corner-full)
			background: transparent
			text-align: center
			font: var(--m3e-type-title-medium)
			color: var(--on-surface)
			overflow-wrap: anywhere
			&:enabled
				color: var(--primary)
				cursor: pointer

		&__weekdays
			display: grid
			grid-template-columns: repeat(7, 1fr)
			gap: 0.25rem

		&__weekday
			text-align: center
			font: var(--m3e-type-label-medium)
			color: var(--on-surface-variant)

		&__grid
			display: grid
			grid-template-columns: repeat(7, 1fr)
			gap: 0.25rem

		&__blank
			aspect-ratio: 1

		&__day
			aspect-ratio: 1
			display: flex
			align-items: center
			justify-content: center
			border: none
			border-radius: var(--shape-corner-full)
			padding: 0
			font: var(--m3e-type-label-large)
			font-variant-numeric: tabular-nums
			background: transparent
			color: var(--on-surface-variant)
			cursor: default

			&--has-posts
				color: var(--on-surface)
				font-weight: 600
				cursor: pointer
				&::after
					content: ""
					position: absolute
					bottom: 8%
					width: var(--m3e-space-1)
					aspect-ratio: 1
					border-radius: var(--shape-corner-full)
					background: var(--primary)

			&--today
				box-shadow: inset 0 0 0 1px var(--primary)
				color: var(--primary)
				font-weight: 700

			&--selected
				background: var(--primary)
				color: var(--on-primary)
				--m3e-state-color: var(--on-primary)
				&::after
					background: currentColor

		&__panel
			overflow: hidden

		&__posts
			list-style: none
			margin: 0
			padding: 0.25rem 0 0
			display: flex
			flex-direction: column
			gap: 0.125rem
			max-height: 9.5rem
			overflow-y: auto
			overscroll-behavior: contain
			scrollbar-width: thin
			scrollbar-color: var(--scrollbar-bg) transparent

			&::-webkit-scrollbar
				width: var(--m3e-space-2)

			&::-webkit-scrollbar-track
				background: transparent

			&::-webkit-scrollbar-thumb
				background: var(--scrollbar-bg)
				border-radius: var(--shape-corner-full)

				&:hover
					background: var(--scrollbar-bg-hover)

				&:active
					background: var(--scrollbar-bg-active)

		&__post
			a
				display: flex
				align-items: baseline
				gap: var(--m3e-space-2)
				padding: var(--m3e-space-2) var(--m3e-space-3)
				border-radius: var(--shape-corner-xs)
				background: var(--surface-container)
				font: var(--m3e-type-body-medium)
				color: var(--on-surface)
				text-decoration: none
				outline-offset: -2px
				span:first-child
					flex: 1
					min-width: 0
					overflow: hidden
					text-overflow: ellipsis
					white-space: nowrap
			&:first-child a
				border-top-left-radius: var(--shape-corner-l)
				border-top-right-radius: var(--shape-corner-l)
			&:last-child a
				border-bottom-left-radius: var(--shape-corner-l)
				border-bottom-right-radius: var(--shape-corner-l)

		&__post-date
			flex-shrink: 0
			font: var(--m3e-type-label-medium)
			color: var(--on-surface-variant)
			font-variant-numeric: tabular-nums
</style>
