import { siteConfig } from "../config/siteConfig.ts";
import type {
	LocalizableItem,
	LocalizedOverrides,
} from "../types/localizedContent.ts";
import { resolveKnownLocaleName, resolveLocaleName } from "./locale-aliases.ts";
import { getCurrentLocaleCode } from "./locale-context.ts";
import { resolveCachedLocalization } from "./localization.ts";

export type {
	LocalizableItem,
	LocalizedOverrides,
} from "../types/localizedContent.ts";

function normaliseLocaleKey(value: string): string {
	const known = resolveKnownLocaleName(value);
	if (known) return known.toLowerCase();
	return value.trim().toLowerCase().replaceAll("-", "_");
}

function pickLocaleOverride(
	overrides: LocalizedOverrides,
	locale?: string,
): Record<string, unknown> | undefined {
	const localization = resolveCachedLocalization(siteConfig);
	if (!localization.enabled) return undefined;
	const raw = locale ?? getCurrentLocaleCode();
	if (!raw) return undefined;
	const known = resolveKnownLocaleName(raw) ?? resolveLocaleName(raw);
	const keys = new Set([
		normaliseLocaleKey(raw),
		known.toLowerCase(),
		known.replace("_", "-").toLowerCase(),
	]);
	for (const [key, value] of Object.entries(overrides)) {
		if (keys.has(normaliseLocaleKey(key))) return value;
	}
	return undefined;
}

/** Merge an item's optional `i18n` override for the active/explicit locale. */
export function localizeItem<T extends LocalizableItem>(
	item: T,
	locale?: string,
): Omit<T, "i18n"> {
	const { i18n, ...base } = item;
	if (!i18n) return base as Omit<T, "i18n">;
	const override = pickLocaleOverride(i18n, locale);
	if (!override) return base as Omit<T, "i18n">;
	return { ...base, ...override } as Omit<T, "i18n">;
}

/** Map `localizeItem` over a list while keeping its order. */
export function localizeItems<T extends LocalizableItem>(
	items: readonly T[],
	locale?: string,
): Omit<T, "i18n">[] {
	return items.map((item) => localizeItem(item, locale));
}

/** Read one optionally localized field from a config/item with `i18n` overrides. */
export function localizeField<T>(
	item: LocalizableItem,
	key: string,
	fallback: T,
	locale?: string,
): T {
	if (!item.i18n) return fallback;
	const override = pickLocaleOverride(item.i18n, locale);
	if (!override || !(key in override)) return fallback;
	return override[key] as T;
}
