<script lang="ts">
/**
 * M3E SearchBar — 导航栏折叠式胶囊搜索条分子。
 * 折叠时为 40px 图标按钮，鼠标移入或点击后展开为
 * w-48 胶囊输入条并聚焦触发搜索，失焦延迟自动折叠。value / expanded 可双向绑定，
 * 展开折叠交互细节全部内聚在此，Search 有机体只负责搜索与结果面板。
 */
import Icon from "@iconify/svelte";

let {
	value = $bindable(""),
	expanded = $bindable(false),
	id = "search-input",
	name = "search",
	placeholder = "",
	onfocus = () => {},
	oncollapse = () => {},
}: {
	value?: string;
	expanded?: boolean;
	id?: string;
	name?: string;
	placeholder?: string;
	onfocus?: () => void;
	oncollapse?: () => void;
} = $props();

let blurTimer: ReturnType<typeof setTimeout>;
let pointerX = -1;
let pointerY = -1;

const expand = (): void => {
	expanded = true;
	setTimeout(() => {
		const input = document.getElementById(id) as HTMLInputElement;
		input?.focus();
	}, 0);
};

const getSearchRects = (): {
	shell: DOMRect;
	panel?: DOMRect;
} | null => {
	const shell = document
		.getElementById(id)
		?.closest<HTMLElement>(".top-app-bar__search-shell");
	if (!shell) return null;
	const panel = document.getElementById("search-panel");
	const panelOpen = panel && !panel.classList.contains("float-panel-closed");
	return {
		shell: shell.getBoundingClientRect(),
		panel: panelOpen ? panel.getBoundingClientRect() : undefined,
	};
};

const containsPoint = (rect: DOMRect): boolean =>
	pointerX >= rect.left &&
	pointerX <= rect.right &&
	pointerY >= rect.top &&
	pointerY <= rect.bottom;

const isPointerOnSearchContent = (): boolean => {
	const rects = getSearchRects();
	if (!rects?.panel) return false;
	const { shell, panel } = rects;
	return (
		containsPoint(panel) ||
		(pointerX >= panel.left &&
			pointerX <= panel.right &&
			pointerY >= shell.bottom &&
			pointerY <= panel.top)
	);
};

const isPointerOverSearch = (): boolean => {
	const rects = getSearchRects();
	if (!rects) return false;
	return containsPoint(rects.shell) || isPointerOnSearchContent();
};

const isFocusInPanel = (): boolean => {
	const active = document.activeElement;
	const panel = document.getElementById("search-panel");
	return Boolean(panel && active instanceof Node && panel.contains(active));
};

const scheduleCollapse = (): void => {
	clearTimeout(blurTimer);
	blurTimer = setTimeout(() => {
		if (isFocusInPanel() || isPointerOnSearchContent()) return;
		expanded = false;
		oncollapse();
	}, 200);
};

// 失焦后延迟折叠，允许搜索结果点击先执行
const handleBlur = (): void => {
	scheduleCollapse();
};

const handleFocus = (): void => {
	clearTimeout(blurTimer);
	onfocus();
};

const focusInput = (): void => {
	(document.getElementById(id) as HTMLInputElement | null)?.focus();
};

const handleMouseEnter = (event: MouseEvent): void => {
	pointerX = event.clientX;
	pointerY = event.clientY;
	clearTimeout(blurTimer);
	if (!expanded) expand();
	else focusInput();
};

const handleMouseLeave = (): void => {
	if (!expanded) return;
	(document.getElementById(id) as HTMLInputElement | null)?.blur();
};

$effect(() => {
	if (!expanded) return;
	const handlePointerMove = (event: PointerEvent): void => {
		pointerX = event.clientX;
		pointerY = event.clientY;
		if (isPointerOverSearch()) {
			clearTimeout(blurTimer);
			return;
		}
		if (isFocusInPanel()) return;
		scheduleCollapse();
	};
	document.addEventListener("pointermove", handlePointerMove, {
		passive: true,
	});
	return () => {
		document.removeEventListener("pointermove", handlePointerMove);
		clearTimeout(blurTimer);
	};
});
</script>

<div class="hidden lg:block relative w-10 h-10 shrink-0">
    <div
        class="m3-state-layer absolute right-0 top-0 flex items-center overflow-hidden rounded-full h-10 top-app-bar__search-shell
               {expanded ? 'top-app-bar__search-shell--expanded w-48 bg-(--surface-container-high)' : 'w-10 bg-transparent'}"
        style="transition: width var(--m3e-duration-medium) var(--m3e-easing-emphasized-decelerate), background-color var(--m3e-duration-short) var(--m3e-easing-standard);"
        onclick={() => {
            if (!expanded) expand();
        }}
        onmouseenter={handleMouseEnter}
        onmouseleave={handleMouseLeave}
    >
        <Icon
            icon="material-symbols:search"
            class="pointer-events-none shrink-0 text-[1.25rem] transition-colors duration-[var(--m3e-duration-short)]
                   {expanded
                       ? 'ml-3 text-[var(--on-surface-variant)]'
                       : 'mx-auto text-[var(--on-surface)]'}"
        ></Icon>
        <input
            {id}
            {name}
            {placeholder}
            bind:value
            tabindex={expanded ? 0 : -1}
            onfocus={handleFocus}
            onblur={handleBlur}
            class="h-full bg-transparent outline-0 text-(--on-surface) caret-(--primary) transition-opacity duration-[var(--m3e-duration-short)]
                   {expanded ? 'w-32 pl-2 opacity-100' : 'w-0 opacity-0'}"
        />
    </div>
</div>
