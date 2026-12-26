<script lang="ts">
/**
 * M3E Slider — M3 滑块原子（轨道/手柄对齐 M3 Slider token）。
 * 左右两段轨道共用同一张全宽底图（默认 active --primary / inactive --secondary-container，
 * track 可传入自定义 background-image 如色相 var(--color-selection-bar)）：按手柄位置切开
 * 6dp 断口，按压/键盘聚焦时断口 7dp 且 4×28dp 竖条手柄收窄为 2dp；右段底图按 -pos - gap
 * 偏移保证跨缝连续，轨道末端带 stop indicator 圆点（自定义底图上取 --surface）。
 * 指针捕获拖动经 wrapper 自绘 seek，原生 range input 只保留键盘/无障碍语义（方向键 /
 * PageUp / PageDown / Home / End，Shift+方向键 10× 步进）；双击调用 onReset 复位默认值。
 */
let {
	value = $bindable(50),
	min = 0,
	max = 100,
	step = 1,
	label = "",
	track = "",
	onReset,
	class: className = "",
}: {
	value?: number;
	min?: number;
	max?: number;
	step?: number;
	label?: string;
	track?: string;
	onReset?: () => void;
	class?: string;
} = $props();

// M3 Slider token：手柄宽 4dp、边缘 6dp 断口、轨道高 16dp、轨道内圆角 2dp / 外圆角 8dp
const GAP = 6;
const TICK_INSET = 8;

let wrapEl = $state<HTMLDivElement>();
let inputEl = $state<HTMLInputElement>();
let width = $state(0);
let pressed = $state(false);
let focused = $state(false);
let pointerFocus = false;

const clamp = (v: number, lo: number, hi: number) =>
	Math.min(hi, Math.max(lo, v));

function decimals(n: number): number {
	const text = String(n);
	if (text.includes("e-")) return Number(text.split("e-")[1]);
	const dot = text.indexOf(".");
	return dot < 0 ? 0 : text.length - dot - 1;
}

const fraction = $derived(
	max > min ? clamp((Number(value) - min) / (max - min), 0, 1) : 0,
);
const positionX = $derived(fraction * width);
const narrow = $derived(pressed || focused);
const trackGap = $derived(GAP + (narrow ? 1 : 2));
const tickX = $derived(Math.max(0, Math.min(width, width - TICK_INSET)));
const showTick = $derived(
	width > 0 && Math.abs(tickX - positionX) >= trackGap + 2,
);
const tickColor = $derived(
	track
		? "var(--surface)"
		: positionX > tickX
			? "var(--secondary-container)"
			: "var(--primary)",
);

function setValue(next: number) {
	const precision = Math.max(decimals(step), decimals(min));
	const stepped = clamp(+next.toFixed(precision), min, max);
	if (stepped !== value) value = stepped;
}

function seek(clientX: number) {
	const rect = wrapEl?.getBoundingClientRect();
	if (!rect?.width) return;
	const ratio = clamp((clientX - rect.left) / rect.width, 0, 1);
	const stepped = min + Math.round((ratio * (max - min)) / step) * step;
	setValue(stepped);
}

function endPress(event: PointerEvent) {
	if (
		event.currentTarget instanceof Element &&
		event.currentTarget.hasPointerCapture(event.pointerId)
	)
		event.currentTarget.releasePointerCapture(event.pointerId);
	pressed = false;
}

$effect(() => {
	const element = wrapEl;
	if (!element) return;
	const measure = () => {
		width = element.getBoundingClientRect().width;
	};
	const observer = new ResizeObserver(measure);
	observer.observe(element);
	measure();
	return () => observer.disconnect();
});

function onKeydown(event: KeyboardEvent) {
	if (event.key === "Tab") {
		pointerFocus = false;
		return;
	}
	if (event.key === "Home") {
		event.preventDefault();
		setValue(min);
		return;
	}
	if (event.key === "End") {
		event.preventDefault();
		setValue(max);
		return;
	}
	const direction =
		event.key === "ArrowLeft" || event.key === "ArrowDown"
			? -1
			: event.key === "ArrowRight" || event.key === "ArrowUp"
				? 1
				: 0;
	if (!event.shiftKey || !direction) return;
	event.preventDefault();
	setValue(value + direction * step * 10);
}
</script>

<div
    bind:this={wrapEl}
    class={`m3-slider${className ? ` ${className}` : ""}`}
    style={`--m3-slider-pos: ${positionX}px; --m3-slider-w: ${width}px; --m3-slider-gap: ${trackGap}px;${track ? ` --m3-slider-track: ${track};` : ""}`}
    onpointerdown={(event) => {
        pointerFocus = true;
        focused = false;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        pressed = true;
        inputEl?.focus();
        seek(event.clientX);
    }}
    onpointermove={(event) => {
        if (pressed) seek(event.clientX);
    }}
    onpointerup={endPress}
    onpointercancel={endPress}
    ondblclick={onReset}
>
    <input
        bind:this={inputEl}
        type="range"
        {min}
        {max}
        {step}
        bind:value
        aria-label={label}
        class="m3-slider__input"
        onfocus={() => {
            focused = !pointerFocus;
        }}
        onblur={() => {
            pointerFocus = false;
            focused = false;
        }}
        onkeydown={onKeydown}
    />
    <div class="m3-slider__track m3-slider__track--active" aria-hidden="true"></div>
    <div class="m3-slider__track m3-slider__track--inactive" aria-hidden="true"></div>
    {#if showTick}
        <span class="m3-slider__tick" style:background={tickColor} aria-hidden="true"></span>
    {/if}
    <span class={`m3-slider__thumb${narrow ? " m3-slider__thumb--narrow" : ""}`} aria-hidden="true"></span>
</div>

<style lang="stylus">
@property --m3-slider-gap
    syntax: "<length>"
    inherits: true
    initial-value: 8px

.m3-slider
    position: relative
    width: 100%
    height: 1.75rem
    flex-shrink: 0
    cursor: pointer
    touch-action: pan-y
    user-select: none
    -webkit-tap-highlight-color: transparent
    transition: --m3-slider-gap var(--m3e-duration-short) var(--m3e-easing-standard)

@media (pointer: coarse)
    .m3-slider
        height: 2.75rem

.m3-slider__input
    position: absolute
    inset: 0
    width: 100%
    height: 100%
    margin: 0
    opacity: 0
    appearance: none
    -webkit-appearance: none
    background: transparent
    pointer-events: none

.m3-slider__track
    position: absolute
    top: 0.375rem
    height: 1rem
    pointer-events: none
    background-size: var(--m3-slider-w, 0px) 100%
    background-repeat: no-repeat

@media (pointer: coarse)
    .m3-slider__track
        top: 0.875rem

.m3-slider__track--active
    left: 0
    width: unquote("max(0px, calc(var(--m3-slider-pos) - var(--m3-slider-gap)))")
    background-image: var(--m3-slider-track, linear-gradient(var(--primary), var(--primary)))
    border-radius: var(--shape-corner-s) 2px 2px var(--shape-corner-s)

.m3-slider__track--inactive
    left: unquote("min(var(--m3-slider-w, 0px), calc(var(--m3-slider-pos) + var(--m3-slider-gap)))")
    right: 0
    background-image: var(--m3-slider-track, linear-gradient(var(--secondary-container), var(--secondary-container)))
    background-position: unquote("calc(-1 * (var(--m3-slider-pos) + var(--m3-slider-gap))) 0")
    border-radius: 2px var(--shape-corner-s) var(--shape-corner-s) 2px

.m3-slider__tick
    position: absolute
    top: 0.875rem
    left: unquote("calc(var(--m3-slider-w, 0px) - 0.5rem)")
    width: 0.25rem
    height: 0.25rem
    margin: -0.125rem 0 0 -0.125rem
    border-radius: var(--shape-corner-full)
    pointer-events: none

@media (pointer: coarse)
    .m3-slider__tick
        top: 1.375rem

.m3-slider__thumb
    position: absolute
    top: 0
    left: var(--m3-slider-pos)
    width: 0.25rem
    height: 1.75rem
    margin-left: -0.125rem
    border-radius: var(--shape-corner-full)
    background: var(--primary)
    pointer-events: none
    transition:
        width var(--m3e-duration-short) var(--m3e-easing-standard),
        margin-left var(--m3e-duration-short) var(--m3e-easing-standard)

.m3-slider__thumb--narrow
    width: 0.125rem
    margin-left: -0.0625rem

@media (pointer: coarse)
    .m3-slider__thumb
        height: 2.75rem

.m3-slider:has(.m3-slider__input:focus-visible) .m3-slider__thumb
    outline: 3px solid var(--secondary)
    outline-offset: 2px
</style>
