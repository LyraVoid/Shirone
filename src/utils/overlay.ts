import { lockPageScroll } from "./scroll-lock";

export { lockPageScroll } from "./scroll-lock";

const FOCUSABLE_SELECTOR = [
	"a[href]",
	"area[href]",
	"button:not([disabled])",
	"input:not([disabled])",
	"select:not([disabled])",
	"textarea:not([disabled])",
	"iframe",
	"object",
	"embed",
	"audio[controls]",
	"video[controls]",
	'[contenteditable]:not([contenteditable="false"])',
	'[tabindex]:not([tabindex="-1"])',
].join(", ");

const activeOverlays: symbol[] = [];
const handledKeydowns = new WeakSet<KeyboardEvent>();

export function getFocusableElements(container: HTMLElement): HTMLElement[] {
	return Array.from(
		container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
	).filter(
		(element) =>
			!element.closest("[inert]") &&
			element.tabIndex >= 0 &&
			element.getClientRects().length > 0 &&
			getComputedStyle(element).visibility !== "hidden",
	);
}

export function trapFocus(event: KeyboardEvent, container: HTMLElement): void {
	if (event.key !== "Tab") return;
	const focusable = getFocusableElements(container);
	if (!focusable.length) {
		event.preventDefault();
		container.focus({ preventScroll: true });
		return;
	}
	const first = focusable[0];
	const last = focusable[focusable.length - 1];
	const active = document.activeElement;
	const outside = !container.contains(active) || active === container;
	if (event.shiftKey) {
		if (outside || active === first) {
			event.preventDefault();
			last.focus();
		}
		return;
	}
	if (outside || active === last) {
		event.preventDefault();
		first.focus();
	}
}

export interface OverlayOptions {
	container: HTMLElement;
	onEscape: () => void;
	lockScroll?: boolean;
	capture?: boolean;
	stopEscapePropagation?: boolean;
}

export function bindOverlay(options: OverlayOptions): () => void {
	const {
		container,
		onEscape,
		lockScroll = false,
		capture = false,
		stopEscapePropagation = false,
	} = options;
	const token = Symbol("overlay");
	activeOverlays.push(token);
	const unlockScroll = lockScroll ? lockPageScroll() : null;
	const onKeydown = (event: KeyboardEvent): void => {
		if (activeOverlays[activeOverlays.length - 1] !== token) return;
		if (handledKeydowns.has(event)) return;
		handledKeydowns.add(event);
		if (event.key === "Escape") {
			event.preventDefault();
			if (stopEscapePropagation) event.stopPropagation();
			onEscape();
			return;
		}
		trapFocus(event, container);
	};
	document.addEventListener("keydown", onKeydown, capture);
	return () => {
		document.removeEventListener("keydown", onKeydown, capture);
		const index = activeOverlays.indexOf(token);
		if (index >= 0) activeOverlays.splice(index, 1);
		unlockScroll?.();
	};
}
