<script lang="ts">
/**
 * 月度文章历交互视图（Calendar.astro 的水合岛）。
 * 单月视图 + 切月 + 点击有文日展开当日文章；月/周名称由 Intl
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

function shiftMonth(delta: number) {
	if (activeMonths.length > 0) {
		const target = delta < 0 ? prevMonthKey : nextMonthKey;
		if (!target) return;
		const [y, m] = target.split("-").map(Number);
		year = y;
		month = m - 1;
		selectedDate = null;
		return;
	}
	const next = new Date(year, month + delta, 1);
	year = next.getFullYear();
	month = next.getMonth();
	selectedDate = null;
}

function backToToday() {
	year = today.getFullYear();
	month = today.getMonth();
	selectedDate = null;
}

function toggleDay(cell: DayCell) {
	if (cell.posts.length === 0) return;
	selectedDate = selectedDate === cell.key ? null : cell.key;
}
</script>

<div class="m3-calendar" data-calendar-state={dataState}>
	<header class="m3-calendar__bar">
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
			class:m3-calendar__title--clickable={!isCurrentMonth}
			title={isCurrentMonth ? undefined : backTodayLabel}
			aria-label={isCurrentMonth ? monthTitle : `${monthTitle}（${backTodayLabel}）`}
			onclick={() => {
				if (!isCurrentMonth) backToToday();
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
	</header>

	<div class="m3-calendar__weekdays" aria-hidden="true">
		{#each weekdays as weekday}
			<span class="m3-calendar__weekday">{weekday}</span>
		{/each}
	</div>

	{#key `${year}-${month}`}
		<div class="m3-calendar__grid" use:reveal={{ duration: 200 }}>
			{#each cells as cell}
				{#if cell === null}
					<span class="m3-calendar__blank" aria-hidden="true"></span>
				{:else}
					<button
						type="button"
						class={`m3-calendar__day${cell.posts.length > 0 ? " m3-calendar__day--has-posts" : ""}${isTodayCell(cell) ? " m3-calendar__day--today" : ""}${cell.key === selectedDate ? " m3-calendar__day--selected" : ""}`}
						disabled={cell.posts.length === 0}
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
					<a href={post.url}>{post.title}</a>
					<span class="m3-calendar__post-date">{post.date.slice(5)}</span>
				</li>
			{/each}
		</ul>
	</div>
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

		&__title
			flex: 1
			min-width: 0
			margin: 0
			padding: 0.25rem 0.5rem
			border: none
			border-radius: var(--shape-corner-s)
			background: transparent
			text-align: center
			font: var(--m3e-type-title-small)
			font-weight: 600
			color: var(--on-surface)
			white-space: nowrap
			transition:
				color var(--m3e-duration-short) var(--m3e-easing-standard),
				background-color var(--m3e-duration-short) var(--m3e-easing-standard)

			&--clickable
				color: var(--primary)
				cursor: pointer

				&:hover
					background: var(--btn-plain-bg-hover)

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
			border-radius: var(--shape-corner-s)
			background: transparent
			font: var(--m3e-type-label-large)
			font-variant-numeric: tabular-nums
			color: var(--on-surface-variant)
			cursor: default
			transition: background-color var(--m3e-duration-short) var(--m3e-easing-standard)

			&--has-posts
				/* 淡 tint 状态层（primary 12%）：比实底 container 柔和得多，
				   有文日的视觉层级应低于今天（实底 primary）；数字保持
				   on-surface（primary 浅色系在白底卡片上对比度不足），
				   识别靠淡底 + 加粗；hover 加深 tint 一档 */
				background: unquote("color-mix(in oklab, var(--primary) 12%, transparent)")
				color: var(--on-surface)
				font-weight: 600
				cursor: pointer

				&:hover
					background: unquote("color-mix(in oklab, var(--primary) 20%, transparent)")

			&--today
				background: var(--primary)
				color: var(--on-primary)
				font-weight: 700

				&:hover
					filter: brightness(1.06)

			&--selected
				/* 选中强调：box-shadow 内描边跟随 corner-s 圆角
				   （outline 不跟圆角，会画出突兀的方框） */
				box-shadow: inset 0 0 0 2px var(--outline)

			&:disabled
				opacity: 0.55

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
			display: flex
			align-items: baseline
			gap: 0.5rem
			padding: 0.25rem 0.5rem
			border-radius: var(--shape-corner-s)
			transition: background-color var(--m3e-duration-short) var(--m3e-easing-standard)

			&:hover
				background: var(--btn-plain-bg-hover)

			a
				min-width: 0
				flex: 1
				overflow: hidden
				text-overflow: ellipsis
				white-space: nowrap
				font: var(--m3e-type-body-medium)
				color: var(--on-surface)
				text-decoration: none
				transition: color var(--m3e-duration-short) var(--m3e-easing-standard)

			&:hover a
				color: var(--primary)

		&__post-date
			flex-shrink: 0
			font: var(--m3e-type-label-medium)
			color: var(--on-surface-variant)
			font-variant-numeric: tabular-nums
</style>
