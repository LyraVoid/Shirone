/**
 * 页面滚动锁（含滚动条宽度补偿）。
 *
 * 锁定 `body` 滚动有时会让经典滚动条消失，页面布局宽度随即增加一个滚动条宽度
 * （Windows Chrome 实测 15px），`body` 内容盒内的常规流元素都会横移。这里在
 * 锁定期间补上等宽的 `padding-inline-end`，解锁时原样还原。
 *
 * 四个关键约束：
 * 1. 是否补偿取决于「锁定后布局宽度有没有真的变宽」，而不是 `innerWidth` 与
 *    `documentElement.clientWidth` 的差：在 `html { scrollbar-gutter: stable }`
 *    （见 `src/styles/main.css`）下，滚动条消失后该差值会变成 0，但槽位仍然
 *    预留、布局宽度根本没变，此时补偿反而会把常规流元素白窄 15px。因此这里用
 *    `body` 的 border box 宽度锁定前后各测一次，只在真的变宽时补偿等量内边距。
 * 2. 补偿只覆盖 `body` 内容盒内的常规流元素（例如 `#top-row` 顶部栏）。
 *    `#main-layout` 是相对初始包含块定位的绝对定位容器，`body` 内边距影响不到它，
 *    它的宽度只能靠上面的槽位预留保证。
 * 3. OverlayScrollbars 接管 `body` 后实际滚动视口是 `html`，仅设置
 *    `body.style.overflow` 不能阻止滚轮；存在实例时同步收窄其 overflow，
 *    释放时恢复原配置。
 * 4. 多个弹层可同时持锁：首个锁记录原始内联样式与实例配置，最后一个锁释放时
 *    才原样还原。
 */

import { OverlayScrollbars } from "overlayscrollbars";

export type ScrollLockRelease = () => void;

let activeLocks = 0;
let previousOverflow = "";
let previousPaddingInlineEnd = "";
let previousOverlayOverflow: { x: string; y: string } | null = null;
let activeOverlayScrollbars: ReturnType<typeof OverlayScrollbars> | null = null;

/**
 * 锁定页面滚动，返回解锁函数（幂等）。
 * 多次调用共享同一把锁，直到所有解锁函数都调用后才恢复原始内联样式。
 */
export function lockPageScroll(): ScrollLockRelease {
	const body = document.body;
	if (activeLocks === 0) {
		previousOverflow = body.style.overflow;
		previousPaddingInlineEnd = body.style.paddingInlineEnd;

		const widthBefore = body.getBoundingClientRect().width;
		body.style.overflow = "hidden";
		const growth = Math.round(body.getBoundingClientRect().width - widthBefore);

		// 只有布局真的变宽（滚动条确实消失且槽位未预留）才补偿
		if (growth > 0) {
			const currentPadding =
				Number.parseFloat(getComputedStyle(body).paddingInlineEnd) || 0;
			body.style.paddingInlineEnd = `${currentPadding + growth}px`;
		}

		const overlayScrollbars = OverlayScrollbars(body);
		if (overlayScrollbars) {
			const overflow = overlayScrollbars.options().overflow;
			activeOverlayScrollbars = overlayScrollbars;
			previousOverlayOverflow = { x: overflow.x, y: overflow.y };
			overlayScrollbars.options({ overflow: { x: "hidden", y: "hidden" } });
		}
	}
	activeLocks += 1;

	let released = false;
	return () => {
		if (released) return;
		released = true;
		activeLocks -= 1;
		if (activeLocks > 0) return;
		if (activeOverlayScrollbars && previousOverlayOverflow) {
			activeOverlayScrollbars.options({
				overflow: {
					x: previousOverlayOverflow.x as "scroll" | "hidden" | "visible",
					y: previousOverlayOverflow.y as "scroll" | "hidden" | "visible",
				},
			});
		}
		activeOverlayScrollbars = null;
		previousOverlayOverflow = null;
		body.style.overflow = previousOverflow;
		body.style.paddingInlineEnd = previousPaddingInlineEnd;
	};
}
