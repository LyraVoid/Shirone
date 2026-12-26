<script lang="ts">
/**
 * M3E SegmentedButton — M3 分段按钮（单选 / 多选，官方 SegmentedButton +
 * MultiChoiceSegmentedButton）。
 * 互联式分段（M3E Connected Segmented）：2dp 段缝，首尾外端半圆、相邻侧
 * --shape-corner-s 小圆角，按压相邻侧收紧到 --shape-corner-xs，选中项变形成完整胶囊
 * + check 图标；未选中 surface-container-highest，选中 --secondary-container；
 * .m3-state-layer 挂在 input 的兄弟层上，避免鼠标点击后 :focus-within 叠色粘住，焦点环仅随
 * input:focus-visible 出现。
 * 单选：<SegmentedButton options={[{value,label}]} bind:value={spec} />
 * 多选：<SegmentedButton multiple options={...} bind:checkedValues={[]} />
 */
import Icon from "@components/atoms/display/Icon.svelte";

let {
	options = [],
	value = $bindable(""),
	checkedValues = $bindable([]),
	label = "",
	disabled = false,
	multiple = false,
}: {
	options: { value: string; label: string }[];
	/** 单选值（$bindable） */
	value?: string;
	/** 多选选中集（$bindable，multiple 时） */
	checkedValues?: string[];
	label?: string;
	disabled?: boolean;
	/** true = 多选（官方 MultiChoiceSegmentedButton） */
	multiple?: boolean;
} = $props();
</script>

<div class="m3-segmented" role="group" aria-label={label}>
    {#each options as opt (opt.value)}
        {@const selected = multiple ? checkedValues.includes(opt.value) : value === opt.value}
        <label class={`m3-segmented__item${selected ? " m3-segmented__item--on" : ""}`}>
            {#if multiple}
                <input
                    type="checkbox"
                    value={opt.value}
                    bind:group={checkedValues}
                    {disabled}
                    class="m3-segmented__input"
                />
            {:else}
                <input
                    type="radio"
                    name={label}
                    value={opt.value}
                    bind:group={value}
                    {disabled}
                    class="m3-segmented__input"
                />
            {/if}
            <span class="m3-segmented__surface m3-state-layer">
                {#if selected}
                    <span class="m3-segmented__check" aria-hidden="true">
                        <Icon icon="material-symbols:check"></Icon>
                    </span>
                {/if}
                <span class="m3-segmented__label">{opt.label}</span>
            </span>
        </label>
    {/each}
</div>

<style lang="stylus">
.m3-segmented
    display: flex
    gap: 2px /* M3E 互联分段：2dp 段缝，选中胶囊向缝隙外扩 */
    width: 100%

.m3-segmented__input
    position: absolute
    width: 1px
    height: 1px
    margin: 0
    opacity: 0
    overflow: hidden
    clip: rect(0 0 0 0)
    white-space: nowrap
    clip-path: inset(50%)

.m3-segmented__item
    flex: 1
    min-width: 0
    display: flex
    cursor: pointer
    user-select: none
    -webkit-tap-highlight-color: transparent

.m3-segmented__surface
    flex: 1
    min-width: 0
    display: flex
    align-items: center
    justify-content: center
    gap: var(--m3e-space-1)
    --segment-height: calc(3rem + var(--m3e-density, 0) * 8px)
    height: var(--segment-height)
    padding: 0 var(--m3e-space-3)
    /* 外圆角限制在半高，避免浏览器等比缩小内圆角。 */
    border-radius: calc(var(--segment-height) / 2)
    font: var(--m3e-type-label-large)
    color: var(--on-surface-variant)
    background: var(--surface-container-highest)
    --m3e-state-color: var(--on-surface)
    transition:
        border-radius var(--m3e-duration-medium) var(--m3e-easing-emphasized),
        background-color var(--m3e-duration-short) var(--m3e-easing-standard),
        color var(--m3e-duration-short) var(--m3e-easing-standard)

:where(.m3-segmented__item:not(:first-child)) .m3-segmented__surface
    border-top-left-radius: var(--shape-corner-s)
    border-bottom-left-radius: var(--shape-corner-s)

:where(.m3-segmented__item:not(:last-child)) .m3-segmented__surface
    border-top-right-radius: var(--shape-corner-s)
    border-bottom-right-radius: var(--shape-corner-s)

:where(.m3-segmented__item:not(:first-child):active) .m3-segmented__surface
    border-top-left-radius: var(--shape-corner-xs)
    border-bottom-left-radius: var(--shape-corner-xs)

:where(.m3-segmented__item:not(:last-child):active) .m3-segmented__surface
    border-top-right-radius: var(--shape-corner-xs)
    border-bottom-right-radius: var(--shape-corner-xs)

.m3-segmented__item--on .m3-segmented__surface
    border-radius: calc(var(--segment-height) / 2)
    background: var(--secondary-container)
    color: var(--on-secondary-container)
    --m3e-state-color: var(--on-secondary-container)

.m3-segmented__input:focus-visible ~ .m3-segmented__surface
    outline: 2px solid var(--primary)
    outline-offset: 2px

.m3-segmented__input:disabled ~ .m3-segmented__surface
    opacity: 0.38
    pointer-events: none

.m3-segmented__check
    display: inline-flex
    align-items: center
    justify-content: center
    flex-shrink: 0
    color: inherit
    animation: m3-segment-check-in var(--m3e-duration-medium) var(--m3e-easing-emphasized-decelerate)

    > :global(svg)
        width: 1rem
        height: 1rem

.m3-segmented__label
    min-width: 0
    overflow: hidden
    text-overflow: ellipsis
    white-space: nowrap

@keyframes m3-segment-check-in
    from
        opacity: 0
        transform: scale(0.5)
    to
        opacity: 1
        transform: scale(1)
</style>
