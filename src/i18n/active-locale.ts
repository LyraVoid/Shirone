/**
 * The dictionary of the configured site language.
 *
 * This file is the general implementation: it can answer for any language, at
 * the cost of importing all of them. It is what runs in `astro dev` (so a
 * change to `siteConfig.lang` takes effect without a restart) and wherever
 * the theme's modules are loaded outside Vite.
 *
 * In `astro build` the integration replaces this module with one that imports
 * only the configured language (`src/integration/vite/active-locale.ts`) — or,
 * when localization is enabled, only the enabled dictionaries. The languages
 * are fixed at build time, so the other dictionaries would otherwise be dead
 * weight in every visitor's first load.
 */
import { siteConfig } from "../config/siteConfig.ts";
import { en } from "./languages/en.ts";
import type { LocaleName } from "./locale-aliases.ts";
import { getTranslation } from "./locales.ts";
import type { Translation } from "./translation.ts";

export function getActiveTranslation(): Translation {
	return getTranslation(siteConfig.lang || "en");
}

export function getTranslationForLocale(locale: LocaleName): Translation {
	return getTranslation(locale);
}

export function getFallbackTranslation(key: keyof Translation): string {
	return en[key] ?? key;
}
