<script lang="ts">
import Button from "@components/atoms/action/Button.svelte";
import IconButton from "@components/atoms/action/IconButton.svelte";
import Tabs from "@components/atoms/navigation/Tabs.svelte";
import AlertDialog from "@components/atoms/overlay/AlertDialog.svelte";
import SegmentedButton from "@components/atoms/selection/SegmentedButton.svelte";
import Slider from "@components/atoms/selection/Slider.svelte";
import Switch from "@components/atoms/selection/Switch.svelte";
import { TEXTURE_SCALE_MAX, TEXTURE_SCALE_MIN } from "@constants/constants.ts";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import Icon from "@iconify/svelte";
import {
	defaultMode,
	flipToMode,
	getStoredMode,
	LAYOUT_MODE_CHANGE_EVENT,
	storeMode,
} from "@utils/layout-mode";
import {
	MC_SPECS,
	MC_STYLES,
	type McSpec,
	type McStyle,
} from "@utils/mc-types";
import { bindOverlay, lockPageScroll } from "@utils/overlay";
import {
	getDefaultHue,
	getDefaultTextureOpacity,
	getDefaultTexturePreset,
	getDefaultTextureScale,
	getHue,
	getMotionPreference,
	getStoredTextureOpacity,
	getStoredTexturePreset,
	getStoredTextureScale,
	getStoredWallpaperMode,
	setHue,
	setMotionPreference,
	setTextureOpacity,
	setTexturePreset,
	setTextureScale,
	setWallpaperMode,
} from "@utils/setting-utils";
import {
	getSpec,
	getStyle,
	loadSchemeEngine,
	setSpec,
	setStyle,
	warnSchemeEngineUnavailable,
} from "@utils/theme-utils";
import { onMount } from "svelte";
import {
	getDefaultSpec,
	getDefaultStyle,
	resolveDisplaySettings,
	siteConfig,
} from "@/config";
import type { WallpaperMode } from "@/types/config";
import type { PostListMode } from "@/types/postListConfig";
import type { TexturePreset } from "@/types/textureConfig";

let { class: className = "" }: { class?: string } = $props();

function portal(node: HTMLElement) {
	document.body.appendChild(node);
	return {
		destroy: () => node.remove(),
	};
}

const displayConfig = resolveDisplaySettings();

const defaultHue = getDefaultHue();
const defaultStyle = getDefaultStyle() as McStyle;
const defaultSpec = getDefaultSpec() as McSpec;
let hue = $state(getHue());
let style = $state<McStyle>(getStyle());
let spec = $state<McSpec>(getSpec());
let dark = $state(
	typeof document !== "undefined" &&
		document.documentElement.classList.contains("dark"),
);
let panelOpen = $state(false);
let resetDialogOpen = $state(false);
let activeTab = $state("color");
let bodyEl = $state<HTMLDivElement>();
let panelEl = $state<HTMLDivElement>();

let motionReduced = $state(false);
// 九宫格色卡在面板首次打开前不计算（9 次配色解算只在用户真正查看时发生）
let panelOpened = $state(false);
// 配色引擎（约 80 KB）不进首屏：面板首次打开时才加载，到达前色卡留空
let schemeEngine = $state<Awaited<ReturnType<typeof loadSchemeEngine>> | null>(
	null,
);
let schemeEngineRequested = false;
// 加载失败（断网、部署后旧文件已不存在）时色卡继续留空，下次打开面板再试一次
function requestSchemeEngine() {
	if (schemeEngine || schemeEngineRequested) return;
	schemeEngineRequested = true;
	void loadSchemeEngine()
		.then((engine) => {
			schemeEngine = engine;
		}, warnSchemeEngineUnavailable)
		.finally(() => {
			schemeEngineRequested = false;
		});
}

// 文章列表布局（list/grid）：初始值取访客偏好，变化时存储 + FLIP 重排
const defaultLayoutMode = defaultMode();
let postListMode = $state<PostListMode>(getStoredMode());
let lastAppliedMode = postListMode;
const defaultWallpaperMode = siteConfig.wallpaperMode.defaultMode;
let wallpaperMode = $state<WallpaperMode>(getStoredWallpaperMode());
let lastAppliedWallpaperMode = wallpaperMode;

// 背景纹理预设、浓度与尺寸
const defaultTexturePreset = getDefaultTexturePreset();
const defaultTextureOpacity = getDefaultTextureOpacity();
const defaultTextureScale = getDefaultTextureScale();
let texturePreset = $state<TexturePreset>(getStoredTexturePreset());
let lastAppliedTexturePreset = texturePreset;
let textureOpacity = $state<number>(getStoredTextureOpacity());
let textureScale = $state<number>(getStoredTextureScale());

const textureOptions: { value: TexturePreset; labelKey: I18nKey }[] = [
	{ value: "none", labelKey: I18nKey.texturePresetNone },
	{ value: "starlight", labelKey: I18nKey.texturePresetStarlight },
	{ value: "cyber-dots", labelKey: I18nKey.texturePresetCyberDots },
	{ value: "topography", labelKey: I18nKey.texturePresetTopography },
	{ value: "geometric", labelKey: I18nKey.texturePresetGeometric },
	{ value: "sakura", labelKey: I18nKey.texturePresetSakura },
];

const panelTabs = $derived(
	[
		{
			value: "color",
			label: i18n(I18nKey.displayTabColor),
			enabled: true,
		},
		{
			value: "background",
			label: i18n(I18nKey.displayTabBackground),
			enabled: Boolean(displayConfig.wallpaperMode || displayConfig.texture),
		},
		{
			value: "layout",
			label: i18n(I18nKey.displayTabLayout),
			enabled: Boolean(displayConfig.layoutMode || displayConfig.reduceMotion),
		},
	]
		.filter((t) => t.enabled)
		.map(({ value, label }) => ({ value, label })),
);

const resolvedActiveTab = $derived(
	panelTabs.some((t) => t.value === activeTab)
		? activeTab
		: (panelTabs[0]?.value ?? ""),
);

function getPanel(): HTMLElement | null {
	return panelEl ?? document.getElementById("display-setting");
}

function syncPanelOpen(open: boolean) {
	panelOpen = open;
	const trigger = document.getElementById("display-settings-switch");
	trigger?.setAttribute("aria-controls", "display-setting");
	trigger?.setAttribute("aria-haspopup", "dialog");
	trigger?.setAttribute("aria-expanded", String(open));
}

function closePanel(restoreFocus = true) {
	getPanel()?.classList.add("float-panel-closed");
	if (restoreFocus) {
		document.getElementById("display-settings-switch")?.focus();
	}
}

let focusFrame = 0;

function schedulePanelFocus() {
	cancelAnimationFrame(focusFrame);
	focusFrame = requestAnimationFrame(() => {
		focusFrame = requestAnimationFrame(() => {
			if (panelOpen) getPanel()?.focus({ preventScroll: true });
		});
	});
}

function handleGridKeydown(event: KeyboardEvent) {
	const deltas: Record<string, number> = {
		ArrowRight: 1,
		ArrowLeft: -1,
		ArrowDown: 3,
		ArrowUp: -3,
	};
	const group = event.currentTarget as HTMLElement;
	const items = Array.from(
		group.querySelectorAll<HTMLButtonElement>('[role="radio"]'),
	);
	const index = items.indexOf(document.activeElement as HTMLButtonElement);
	if (index < 0) return;
	let next = -1;
	if (event.key in deltas)
		next = (index + deltas[event.key] + items.length) % items.length;
	else if (event.key === "Home") next = 0;
	else if (event.key === "End") next = items.length - 1;
	if (next < 0) return;
	event.preventDefault();
	items[next].focus();
	items[next].click();
}

// 明暗切换时重算色卡（LightDarkSwitch 改 <html> 的 class）
onMount(() => {
	const observer = new MutationObserver(() => {
		dark = document.documentElement.classList.contains("dark");
	});
	observer.observe(document.documentElement, {
		attributes: true,
		attributeFilter: ["class"],
	});
	motionReduced = getMotionPreference();
	const panel = getPanel();
	const compactViewport = window.matchMedia("(max-width: 639.98px)");
	let releasePanelOverlay: (() => void) | null = null;
	let unlockScroll: (() => void) | null = null;
	// 引擎到手之前一直观察：每次打开面板都会再请求一次，直到加载成功
	let panelWasOpen = false;
	const syncScrollLock = () => {
		const shouldLock = panelOpen && compactViewport.matches;
		if (shouldLock && !unlockScroll) {
			unlockScroll = lockPageScroll();
		} else if (!shouldLock && unlockScroll) {
			unlockScroll();
			unlockScroll = null;
		}
	};
	const onPanelClassChange = () => {
		const open = !panel?.classList.contains("float-panel-closed");
		syncPanelOpen(open);
		if (open && !panelWasOpen) {
			panelOpened = true;
			requestSchemeEngine();
			schedulePanelFocus();
		}
		if (open && panel && !releasePanelOverlay) {
			releasePanelOverlay = bindOverlay({
				container: panel,
				onEscape: () => closePanel(),
				capture: true,
				stopEscapePropagation: true,
			});
		} else if (!open && releasePanelOverlay) {
			releasePanelOverlay();
			releasePanelOverlay = null;
		}
		syncScrollLock();
		if (!open) resetDialogOpen = false;
		if (!open && panelWasOpen) cancelAnimationFrame(focusFrame);
		panelWasOpen = open;
	};
	const panelObserver = new MutationObserver(onPanelClassChange);
	if (panel) {
		panelObserver.observe(panel, {
			attributes: true,
			attributeFilter: ["class"],
		});
		onPanelClassChange();
	}
	const onSwupVisit = () => {
		if (!panelOpen) return;
		const panel = getPanel();
		const active = document.activeElement;
		const focusInside = Boolean(
			panel && active instanceof Node && panel.contains(active),
		);
		closePanel(focusInside);
	};
	compactViewport.addEventListener("change", syncScrollLock);
	document.addEventListener("swup:visit:start", onSwupVisit);
	return () => {
		observer.disconnect();
		panelObserver.disconnect();
		compactViewport.removeEventListener("change", syncScrollLock);
		releasePanelOverlay?.();
		unlockScroll?.();
		cancelAnimationFrame(focusFrame);
		document.removeEventListener("swup:visit:start", onSwupVisit);
	};
});

/** 完整重置：色相 / 配色风格 / Color Spec / 列表布局 / 页面背景 / 背景纹理 / 动效偏好全部还原为站点默认 */
function confirmReset() {
	hue = defaultHue;
	style = defaultStyle;
	spec = defaultSpec;
	postListMode = defaultLayoutMode;
	wallpaperMode = defaultWallpaperMode;
	texturePreset = defaultTexturePreset;
	textureOpacity = defaultTextureOpacity;
	textureScale = defaultTextureScale;
	motionReduced = false;
}

function handleConfirmReset() {
	confirmReset();
	resetDialogOpen = false;
	requestAnimationFrame(() => {
		if (panelOpen) getPanel()?.focus({ preventScroll: true });
	});
}

/** 是否有可重置的偏离（控制 Reset 按钮禁用态） */
const isDirty = $derived(
	hue !== defaultHue ||
		style !== defaultStyle ||
		spec !== defaultSpec ||
		postListMode !== defaultLayoutMode ||
		wallpaperMode !== defaultWallpaperMode ||
		texturePreset !== defaultTexturePreset ||
		textureOpacity !== defaultTextureOpacity ||
		textureScale !== defaultTextureScale ||
		motionReduced,
);

$effect(() => {
	if (hue || hue === 0) setHue(hue);
});
$effect(() => {
	setStyle(style);
});
$effect(() => {
	setSpec(spec);
});
$effect(() => {
	setMotionPreference(motionReduced);
});
$effect(() => {
	if (wallpaperMode === lastAppliedWallpaperMode) return;
	lastAppliedWallpaperMode = wallpaperMode;
	setWallpaperMode(wallpaperMode);
});
$effect(() => {
	if (texturePreset === lastAppliedTexturePreset) return;
	lastAppliedTexturePreset = texturePreset;
	setTexturePreset(texturePreset);
});
$effect(() => {
	setTextureOpacity(textureOpacity);
});
$effect(() => {
	setTextureScale(textureScale);
});
$effect(() => {
	if (postListMode === lastAppliedMode) return;
	lastAppliedMode = postListMode;
	storeMode(postListMode);
	// 全局广播：番剧页等其它消费方（.anime-list）跟随切换并各自 FLIP
	window.dispatchEvent(
		new CustomEvent(LAYOUT_MODE_CHANGE_EVENT, {
			detail: { layout: postListMode },
		}),
	);
	// 首页才有 #post-list；其它页面仅存储偏好 + 事件同步，下次进首页生效
	const container = document.getElementById("post-list");
	if (container) flipToMode(container, postListMode);
});

function styleKey(s: McStyle): I18nKey {
	switch (s) {
		case "tonalSpot":
			return I18nKey.styleTonalSpot;
		case "vibrant":
			return I18nKey.styleVibrant;
		case "content":
			return I18nKey.styleContent;
		case "expressive":
			return I18nKey.styleExpressive;
		case "rainbow":
			return I18nKey.styleRainbow;
		case "fruitSalad":
			return I18nKey.styleFruitSalad;
		case "monochrome":
			return I18nKey.styleMonochrome;
		case "neutral":
			return I18nKey.styleNeutral;
		case "fidelity":
			return I18nKey.styleFidelity;
	}
}

/** 某个风格在当前色相/明暗/规范下的 primary/secondary/tertiary */
function styleColors(s: McStyle, h: number, d: boolean, sp: McSpec) {
	if (!schemeEngine) return null;
	const scheme = schemeEngine.resolveScheme(h, d, s, sp);
	return {
		primary: scheme.primary ?? "#888",
		secondary: scheme.secondary ?? "#888",
		tertiary: scheme.tertiary ?? "#888",
	};
}

/** 9 个风格的色卡预览（3×3 网格） */
const stylePreviews = $derived(
	MC_STYLES.map((s) => ({
		style: s,
		label: i18n(styleKey(s)),
		colors: panelOpened ? styleColors(s, hue, dark, spec) : null,
	})),
);
</script>

{#snippet textureArt(preset: TexturePreset)}
    {#if preset === "starlight"}
        <svg class="ds-tex-svg" viewBox="0 0 130 56" fill="none" aria-hidden="true">
            <path d="M22 6 Q22 17 11 17 Q22 17 22 28 Q22 17 33 17 Q22 17 22 6 Z" fill="currentColor" opacity="0.95" />
            <path d="M88 30 Q88 38 80 38 Q88 38 88 46 Q88 38 96 38 Q88 38 88 30 Z" fill="currentColor" opacity="0.8" />
            <path d="M60 8v12M54 14h12M112 8v9M107.5 12.5h9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity="0.85" />
            <circle cx="44" cy="42" r="1.8" fill="currentColor" opacity="0.75" />
            <circle cx="104" cy="20" r="1.5" fill="currentColor" opacity="0.65" />
            <circle cx="124" cy="44" r="1.8" fill="currentColor" opacity="0.6" />
            <circle cx="10" cy="46" r="1.4" fill="currentColor" opacity="0.55" />
        </svg>
    {:else if preset === "cyber-dots"}
        <svg class="ds-tex-svg" viewBox="0 0 130 56" fill="none" aria-hidden="true">
            <circle cx="14" cy="14" r="1.9" fill="currentColor" />
            <circle cx="52" cy="10" r="1.5" fill="currentColor" opacity="0.85" />
            <circle cx="96" cy="16" r="1.9" fill="currentColor" />
            <circle cx="118" cy="42" r="1.5" fill="currentColor" opacity="0.85" />
            <circle cx="26" cy="44" r="1.5" fill="currentColor" opacity="0.85" />
            <circle cx="74" cy="38" r="1.9" fill="currentColor" />
            <circle cx="42" cy="30" r="1.1" fill="currentColor" opacity="0.7" />
            <path d="M70 21v10M65 26h10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
            <path d="M12 48H6v-6M122 8h-6v6" stroke="currentColor" stroke-width="1.4" opacity="0.7" />
        </svg>
    {:else if preset === "topography" || preset === "geometric"}
        <span class={`ds-tex-art ds-tex-art--${preset}`}></span>
    {:else if preset === "sakura"}
        <svg class="ds-tex-svg" viewBox="0 0 130 56" fill="none" aria-hidden="true">
            <g transform="translate(24, 24) rotate(25) scale(1.05)"><path d="M 0 0 C -5 -8 -8 -16 -3 -22 C -1 -24 0 -22.5 0 -21 C 0 -22.5 1 -24 3 -22 C 8 -16 5 -8 0 0 Z" fill="currentColor" opacity="0.95" /></g>
            <g transform="translate(72, 16) rotate(-35) scale(0.85)"><path d="M 0 0 C -5 -8 -8 -16 -3 -22 C -1 -24 0 -22.5 0 -21 C 0 -22.5 1 -24 3 -22 C 8 -16 5 -8 0 0 Z" fill="currentColor" opacity="0.8" /></g>
            <g transform="translate(106, 30) rotate(65) scale(1)"><path d="M 0 0 C -5 -8 -8 -16 -3 -22 C -1 -24 0 -22.5 0 -21 C 0 -22.5 1 -24 3 -22 C 8 -16 5 -8 0 0 Z" fill="currentColor" opacity="0.9" /></g>
            <g transform="translate(48, 48) rotate(-15) scale(0.9)"><path d="M 0 0 C -5 -8 -8 -16 -3 -22 C -1 -24 0 -22.5 0 -21 C 0 -22.5 1 -24 3 -22 C 8 -16 5 -8 0 0 Z" fill="currentColor" opacity="0.85" /></g>
            <g transform="translate(88, 50) rotate(40) scale(0.8)"><path d="M 0 0 C -5 -8 -8 -16 -3 -22 C -1 -24 0 -22.5 0 -21 C 0 -22.5 1 -24 3 -22 C 8 -16 5 -8 0 0 Z" fill="currentColor" opacity="0.75" /></g>
            <g transform="translate(124, 14) rotate(-55) scale(0.75)"><path d="M 0 0 C -5 -8 -8 -16 -3 -22 C -1 -24 0 -22.5 0 -21 C 0 -22.5 1 -24 3 -22 C 8 -16 5 -8 0 0 Z" fill="currentColor" opacity="0.7" /></g>
            <circle cx="60" cy="38" r="1.6" fill="currentColor" opacity="0.55" />
            <circle cx="14" cy="46" r="1.4" fill="currentColor" opacity="0.5" />
        </svg>
    {/if}
{/snippet}

<div
    class="ds-scrim"
    class:ds-scrim--open={panelOpen}
    aria-hidden="true"
    onclick={() => closePanel()}
    use:portal
></div>

<div
    bind:this={panelEl}
    id="display-setting"
    role="dialog"
    aria-modal="true"
    aria-label={i18n(I18nKey.displaySettings)}
    tabindex="-1"
    inert={!panelOpen}
    class="float-panel float-panel-closed display-settings-panel {className}"
    use:portal
>
    <div class="ds-handle" aria-hidden="true"></div>
    <div class="ds-header">
        <span id="display-settings-title" class="ds-header-title">{i18n(I18nKey.displaySettings)}</span>
        <IconButton
            icon="material-symbols:close-rounded"
            label={i18n(I18nKey.close)}
            size="small"
            onclick={() => closePanel()}
        />
    </div>

    {#if panelTabs.length > 1}
        <div class="ds-tabs">
            <Tabs
                items={panelTabs}
                bind:value={activeTab}
                variant="pill"
                idPrefix="display-settings"
                ariaLabelledby="display-settings-title"
                onchange={() => bodyEl?.scrollTo({ top: 0 })}
            />
        </div>
    {/if}

    <div class="ds-body m3-scroll-contain" bind:this={bodyEl}>
    {#each panelTabs as tab (tab.value)}
    <div
        class="ds-tabpanel"
        role={panelTabs.length > 1 ? "tabpanel" : undefined}
        id={panelTabs.length > 1 ? `display-settings-panel-${tab.value}` : undefined}
        aria-labelledby={panelTabs.length > 1 ? `display-settings-tab-${tab.value}` : undefined}
        hidden={panelTabs.length > 1 && resolvedActiveTab !== tab.value}
    >
    {#if resolvedActiveTab === tab.value}
    {#if tab.value === "color"}
    <div class="ds-group">
        <div class="ds-seg">
            <div class="ds-field">
                <span class="ds-field-icon" aria-hidden="true"><Icon icon="material-symbols:palette-outline-rounded" /></span>
                <span>{i18n(I18nKey.themeColor)}</span>
                <span class="ds-field-value">{hue}°</span>
            </div>
            <Slider
                bind:value={hue}
                min={0}
                max={360}
                step={1}
                track="var(--color-selection-bar)"
                onReset={() => (hue = defaultHue)}
                label={i18n(I18nKey.themeColor)}
            />
        </div>

        {#if displayConfig.colorStyle}
            <div class="ds-seg">
                <div class="ds-field">
                    <span class="ds-field-icon" aria-hidden="true"><Icon icon="material-symbols:style-rounded" /></span>
                    <span>{i18n(I18nKey.colorStyle)}</span>
                </div>
                <div class="ds-grid" role="radiogroup" aria-label={i18n(I18nKey.colorStyle)} onkeydown={handleGridKeydown}>
                    {#each stylePreviews as p (p.style)}
                        <button
                            type="button"
                            role="radio"
                            aria-checked={style === p.style}
                            tabindex={style === p.style ? 0 : -1}
                            title={p.label}
                            aria-label={p.label}
                            class={`m3-style-cell m3-state-layer${style === p.style ? " m3-style-cell--on" : ""}`}
                            onclick={() => (style = p.style)}
                        >
                            <span class="m3-style-cell__dots">
                                <span class="m3-style-cell__dot" style={p.colors && `background: ${p.colors.primary}`}></span>
                                <span class="m3-style-cell__dot" style={p.colors && `background: ${p.colors.secondary}`}></span>
                                <span class="m3-style-cell__dot" style={p.colors && `background: ${p.colors.tertiary}`}></span>
                            </span>
                            <span class="m3-style-cell__name">{p.label}</span>
                        </button>
                    {/each}
                </div>
            </div>
        {/if}

        {#if displayConfig.colorSpec}
            <div class="ds-seg">
                <div class="ds-field">
                    <span class="ds-field-icon" aria-hidden="true"><Icon icon="material-symbols:contrast" /></span>
                    <span>{i18n(I18nKey.colorSpec)}</span>
                </div>
                <SegmentedButton
                    options={MC_SPECS.map((s) => ({
                        value: s,
                        label: s === "2021" ? i18n(I18nKey.spec2021) : i18n(I18nKey.spec2025),
                    }))}
                    bind:value={spec}
                    label={i18n(I18nKey.colorSpec)}
                />
            </div>
        {/if}
    </div>

    {:else if tab.value === "background"}
    {#if displayConfig.wallpaperMode || displayConfig.texture}
        <div class="ds-group">
            {#if displayConfig.wallpaperMode}
                <div class="ds-seg">
                    <div class="ds-field">
                        <span class="ds-field-icon" aria-hidden="true"><Icon icon="material-symbols:wallpaper-rounded" /></span>
                        <span>{i18n(I18nKey.wallpaperMode)}</span>
                    </div>
                    <SegmentedButton
                        options={[
                            { value: "none", label: i18n(I18nKey.wallpaperModeNone) },
                            { value: "banner", label: i18n(I18nKey.wallpaperModeBanner) },
                        ]}
                        bind:value={wallpaperMode}
                        label={i18n(I18nKey.wallpaperMode)}
                    />
                </div>
            {/if}

            {#if displayConfig.texture}
                <div class="ds-seg">
                    <div class="ds-field">
                        <span class="ds-field-icon" aria-hidden="true"><Icon icon="material-symbols:texture" /></span>
                        <span>{i18n(I18nKey.texturePreset)}</span>
                    </div>
                    <div class="ds-grid" role="radiogroup" aria-label={i18n(I18nKey.texturePreset)} onkeydown={handleGridKeydown}>
                        {#each textureOptions as opt (opt.value)}
                            <button
                                type="button"
                                role="radio"
                                aria-checked={texturePreset === opt.value}
                                tabindex={texturePreset === opt.value ? 0 : -1}
                                title={i18n(opt.labelKey)}
                                aria-label={i18n(opt.labelKey)}
                                class={`m3-style-cell ds-tex-cell m3-state-layer${texturePreset === opt.value ? " m3-style-cell--on" : ""}`}
                                onclick={() => (texturePreset = opt.value)}
                            >
                                <span class="ds-tex-preview" aria-hidden="true">
                                    {#if opt.value === "none"}
                                        <span class="ds-tex-none-icon"><Icon icon="material-symbols:block" /></span>
                                    {:else}
                                        {@render textureArt(opt.value)}
                                    {/if}
                                </span>
                                <span class="m3-style-cell__name">{i18n(opt.labelKey)}</span>
                            </button>
                        {/each}
                    </div>
                </div>

                {#if texturePreset !== "none"}
                    <div class="ds-seg">
                        <div class="ds-field">
                            <span class="ds-field-icon" aria-hidden="true"><Icon icon="material-symbols:open-in-full-rounded" /></span>
                            <span>{i18n(I18nKey.textureScale)}</span>
                            <span class="ds-field-value">{textureScale.toFixed(1)}×</span>
                        </div>
                        <Slider
                            bind:value={() => textureScale, (v) => (textureScale = Math.round(v * 10) / 10)}
                            min={TEXTURE_SCALE_MIN}
                            max={TEXTURE_SCALE_MAX}
                            step={0.1}
                            onReset={() => (textureScale = defaultTextureScale)}
                            label={i18n(I18nKey.textureScale)}
                        />
                    </div>
                    <div class="ds-seg">
                        <div class="ds-field">
                            <span class="ds-field-icon" aria-hidden="true"><Icon icon="material-symbols:invert-colors" /></span>
                            <span>{i18n(I18nKey.textureOpacity)}</span>
                            <span class="ds-field-value">{Math.round(textureOpacity * 100)}%</span>
                        </div>
                        <Slider
                            bind:value={() => Math.round(textureOpacity * 100), (v) => (textureOpacity = v / 100)}
                            min={5}
                            max={25}
                            step={1}
                            onReset={() => (textureOpacity = defaultTextureOpacity)}
                            label={i18n(I18nKey.textureOpacity)}
                        />
                    </div>
                {/if}
            {/if}
        </div>
    {/if}
    {:else if tab.value === "layout"}
    {#if displayConfig.layoutMode || displayConfig.reduceMotion}
        <div class="ds-group">
            {#if displayConfig.layoutMode}
                <div class="ds-seg">
                    <div class="ds-field">
                        <span class="ds-field-icon" aria-hidden="true"><Icon icon="material-symbols:view-agenda-outline-rounded" /></span>
                        <span>{i18n(I18nKey.layoutMode)}</span>
                    </div>
                    <SegmentedButton
                        options={[
                            { value: "list", label: i18n(I18nKey.layoutList) },
                            { value: "grid", label: i18n(I18nKey.layoutGrid) },
                        ]}
                        bind:value={postListMode}
                        label={i18n(I18nKey.layoutMode)}
                    />
                </div>
            {/if}

            {#if displayConfig.reduceMotion}
                <div class="ds-seg ds-seg--row">
                    <div class="ds-field">
                        <span class="ds-field-icon" aria-hidden="true"><Icon icon="material-symbols:motion-photos-off" /></span>
                        <span>{i18n(I18nKey.reduceMotion)}</span>
                    </div>
                    <Switch bind:checked={motionReduced} label={i18n(I18nKey.reduceMotion)} icons />
                </div>
            {/if}
        </div>
    {/if}
    {/if}
    {/if}
    </div>
    {/each}
    </div>

    <div class="ds-footer">
        <div class="ds-reset-row">
            <Button
                variant="tonal"
                full
                icon="material-symbols:restart-alt-rounded"
                label={i18n(I18nKey.resetToDefault)}
                ariaLabel={i18n(I18nKey.resetToDefault)}
                disabled={!isDirty}
                onclick={() => (resetDialogOpen = true)}
            />
        </div>
    </div>
</div>

<div id="display-reset-confirm" use:portal>
    <AlertDialog
        bind:open={resetDialogOpen}
        title={i18n(I18nKey.resetConfirmTitle)}
        text={i18n(I18nKey.resetConfirmMessage)}
    >
        {#snippet dismissButton()}
            <Button
                variant="text"
                label={i18n(I18nKey.cancel)}
                onclick={() => (resetDialogOpen = false)}
            />
        {/snippet}
        {#snippet confirmButton()}
            <Button
                variant="text"
                label={i18n(I18nKey.reset)}
                onclick={handleConfirmReset}
            />
        {/snippet}
    </AlertDialog>
</div>

<style lang="stylus">
.ds-scrim
    display: none

.display-settings-panel
    position: fixed
    top: calc(4rem + var(--m3e-space-2))
    right: unquote("calc(max(0px, (100% - var(--page-width)) / 2) + var(--m3e-space-4))")
    z-index: 56
    display: flex
    flex-direction: column
    width: 20rem
    max-width: calc(100vw - var(--m3e-space-8))
    max-height: calc(100dvh - 5rem)
    box-sizing: border-box
    background: var(--surface-container)
    color: var(--on-surface)
    border-radius: var(--shape-corner-l)
    box-shadow: var(--m3e-elevation-2)
    padding: var(--m3e-space-2) var(--m3e-space-3) var(--m3e-space-3)
    overflow: hidden
    translate: 0 0
    transform: translateY(0)
    opacity: 1
    visibility: visible
    transition:
        opacity var(--m3e-duration-medium) var(--m3e-easing-emphasized-decelerate),
        transform var(--m3e-duration-long) var(--m3e-easing-emphasized-decelerate),
        visibility 0s

    &:focus
        outline: none

    &.float-panel-closed
        transform: translateY(calc(-1 * var(--m3e-space-2)))
        opacity: 0
        visibility: hidden
        pointer-events: none
        transition:
            opacity var(--m3e-duration-short) var(--m3e-easing-emphasized-accelerate),
            transform var(--m3e-duration-short) var(--m3e-easing-emphasized-accelerate),
            visibility 0s var(--m3e-duration-short)

.ds-handle
    display: none

.ds-header
    display: flex
    align-items: center
    justify-content: space-between
    flex-shrink: 0
    gap: var(--m3e-space-2)
    margin-bottom: var(--m3e-space-1)

.ds-tabs
    flex-shrink: 0

.ds-body
    flex: 1
    min-height: 0
    overflow-y: auto
    overscroll-behavior: contain
    padding-top: var(--m3e-space-2)
    scrollbar-width: thin
    scrollbar-color: var(--scrollbar-bg) transparent

    &::-webkit-scrollbar
        width: 0.375rem

    &::-webkit-scrollbar-track
        background: transparent

    &::-webkit-scrollbar-thumb
        background: var(--scrollbar-bg)
        border-radius: var(--shape-corner-full)

.ds-header-title
    font: var(--m3e-type-title-medium)
    color: var(--on-surface)

/* M3E 连体分段列表：2dp 段缝、4dp 内圆角、组首尾 16dp 外圆角 */
.ds-group
    display: flex
    flex-direction: column
    gap: 2px

.ds-seg
    display: flex
    flex-direction: column
    gap: var(--m3e-space-3)
    padding: var(--m3e-space-4)
    border-radius: var(--shape-corner-xs)
    background: var(--surface-container-high)

.ds-group > .ds-seg:first-child
    border-radius: var(--shape-corner-l) var(--shape-corner-l) var(--shape-corner-xs) var(--shape-corner-xs)

.ds-group > .ds-seg:last-child
    border-radius: var(--shape-corner-xs) var(--shape-corner-xs) var(--shape-corner-l) var(--shape-corner-l)

.ds-seg--row
    flex-direction: row
    align-items: center
    justify-content: space-between
    gap: var(--m3e-space-2)

.ds-field
    display: flex
    align-items: center
    gap: var(--m3e-space-2)
    font: var(--m3e-type-label-large)
    color: var(--on-surface)

.ds-seg--row .ds-field
    min-width: 0
    flex: 1

.ds-field-icon
    display: inline-flex
    flex-shrink: 0
    color: var(--on-surface-variant)

    :global(svg)
        width: 1.25rem
        height: 1.25rem

.ds-field-value
    margin-left: auto
    font: var(--m3e-type-body-medium)
    color: var(--on-surface-variant)

.ds-grid
    display: grid
    grid-template-columns: repeat(3, minmax(0, 1fr))
    gap: var(--m3e-space-2)

.m3-style-cell
    display: flex
    flex-direction: column
    align-items: center
    justify-content: center
    gap: var(--m3e-space-2)
    min-width: 0
    padding: var(--m3e-space-3) var(--m3e-space-1)
    border: none
    border-radius: var(--shape-corner-l)
    background: var(--surface-container-highest)
    color: var(--on-surface-variant)
    font: var(--m3e-type-label-small)
    cursor: pointer
    user-select: none
    --m3e-state-color: var(--on-surface)
    transition:
        border-radius var(--m3e-duration-medium) var(--m3e-easing-emphasized),
        background-color var(--m3e-duration-short) var(--m3e-easing-standard),
        color var(--m3e-duration-short) var(--m3e-easing-standard)

    &:active
        border-radius: var(--shape-corner-s)

.m3-style-cell--on
    background: var(--secondary-container)
    color: var(--on-secondary-container)
    border-radius: var(--shape-corner-xl)
    font-weight: 600
    --m3e-state-color: var(--on-secondary-container)

.m3-style-cell__dots
    display: flex
    width: 2.75rem
    height: 1.375rem
    border-radius: var(--shape-corner-full)
    overflow: hidden
    box-shadow: inset 0 0 0 1px var(--outline-variant)
    flex-shrink: 0

.m3-style-cell__dot
    flex: 1
    height: 100%
    display: block

.m3-style-cell__name
    max-width: 100%
    overflow: hidden
    text-overflow: ellipsis
    white-space: nowrap

.ds-tex-cell
    padding: var(--m3e-space-2) var(--m3e-space-1)
    font: var(--m3e-type-label-medium)

.ds-tex-preview
    display: flex
    align-items: center
    justify-content: center
    width: 100%
    height: 2.75rem
    padding: var(--m3e-space-1)
    box-sizing: border-box
    border-radius: var(--shape-corner-m)
    background: var(--surface-container-lowest)
    overflow: hidden
    transition: border-radius var(--m3e-duration-medium) var(--m3e-easing-emphasized)

.m3-style-cell--on .ds-tex-preview
    border-radius: var(--shape-corner-full)

.ds-tex-svg
    display: block
    width: 100%
    height: 100%
    color: var(--primary)
    opacity: 0.85

.ds-tex-art
    display: block
    width: 100%
    height: 100%
    background: var(--primary)
    opacity: 0.85
    -webkit-mask-repeat: repeat
    mask-repeat: repeat
    -webkit-mask-position: center
    mask-position: center
    -webkit-mask-size: var(--ds-tex-mask-size)
    mask-size: var(--ds-tex-mask-size)

.ds-tex-art--topography
    -webkit-mask-image: var(--m3e-tex-mask-topography)
    mask-image: var(--m3e-tex-mask-topography)
    --ds-tex-mask-size: 64px 64px

.ds-tex-art--geometric
    -webkit-mask-image: var(--m3e-tex-mask-geometric)
    mask-image: var(--m3e-tex-mask-geometric)
    --ds-tex-mask-size: 64px 13px

.ds-tex-none-icon
    display: inline-flex

    :global(svg)
        width: 1.5rem
        height: 1.5rem
        color: var(--on-surface-variant)

.ds-footer
    flex-shrink: 0
    padding-top: var(--m3e-space-2)

.ds-reset-row
    display: flex
    padding: var(--m3e-space-3) var(--m3e-space-4)
    border-radius: var(--shape-corner-l)
    background: var(--surface-container-high)

@media (max-width: 639.98px)
    .ds-scrim
        position: fixed
        inset: 0
        width: 100vw
        z-index: 55
        display: block
        background: unquote("color-mix(in oklab, var(--mc-scrim, var(--mc-shadow)) 32%, transparent)")
        opacity: 0
        visibility: hidden
        pointer-events: none
        transition:
            opacity var(--m3e-duration-medium) var(--m3e-easing-standard),
            visibility 0s var(--m3e-duration-medium)

        &--open
            opacity: 1
            visibility: visible
            pointer-events: auto
            transition-delay: 0s

    .display-settings-panel
        position: fixed
        top: auto
        left: 0
        right: auto
        bottom: 0
        z-index: 56
        width: 100vw
        max-width: none
        max-height: unquote("min(85dvh, calc(100dvh - env(safe-area-inset-top) - var(--m3e-space-8)))")
        border-radius: var(--shape-corner-xl) var(--shape-corner-xl) 0 0
        background: var(--surface-container-low)
        box-shadow: var(--m3e-elevation-2)
        padding: var(--m3e-space-1) var(--m3e-space-4) calc(var(--m3e-space-3) + env(safe-area-inset-bottom))

        &.float-panel-closed
            transform: translateY(100%)
            opacity: 1
            visibility: hidden
            transition:
                transform var(--m3e-duration-medium) var(--m3e-easing-emphasized-accelerate),
                visibility 0s var(--m3e-duration-medium)

    .ds-handle
        display: block
        flex-shrink: 0
        width: 2rem
        height: 0.25rem
        margin: var(--m3e-space-3) auto var(--m3e-space-1)
        border-radius: var(--shape-corner-full)
        background: var(--on-surface-variant)
        opacity: 0.4

    .ds-header
        margin-bottom: var(--m3e-space-2)

    .ds-header-title
        font: var(--m3e-type-title-large)

    .ds-body
        padding-top: var(--m3e-space-3)

@media (min-width: 640px)
    .ds-header
        padding-inline-start: var(--m3e-space-1)

@media (prefers-reduced-motion: reduce)
    .display-settings-panel, .ds-scrim
        transition: none
</style>
