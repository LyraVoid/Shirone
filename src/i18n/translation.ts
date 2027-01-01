// 循环依赖规避：navBarConfig 等配置消费 i18n，本模块只允许从具体文件导入 siteConfig 与 i18nConfig，
// 禁止走 @/config barrel（见 src/config/README.md）
import { i18nConfig } from "../config/i18nConfig.ts";
import { siteConfig } from "../config/siteConfig.ts";
import {
	getActiveTranslation,
	getFallbackTranslation,
	getTranslationForLocale,
} from "./active-locale.ts";
import type I18nKey from "./i18nKey.ts";
import { resolveLocaleName } from "./locale-aliases.ts";
import { getCurrentLocaleCode } from "./locale-context.ts";

export type Translation = {
	[K in I18nKey]: string;
};

function findOverride(
	lang: string,
): Partial<Record<I18nKey | string, string>> | undefined {
	if (!i18nConfig || typeof i18nConfig !== "object") return undefined;
	const candidates = [
		lang,
		lang.toLowerCase(),
		lang.replaceAll("-", "_"),
		lang.replaceAll("-", "_").toLowerCase(),
		lang.replaceAll("_", "-"),
		lang.replaceAll("_", "-").toLowerCase(),
	];
	for (const candidate of candidates) {
		const exact = i18nConfig[candidate];
		if (exact && typeof exact === "object") return exact;
	}
	for (const candidate of candidates) {
		const found = Object.entries(i18nConfig).find(
			([key]) => key.toLowerCase() === candidate.toLowerCase(),
		);
		if (found?.[1] && typeof found[1] === "object") return found[1];
	}
	return undefined;
}

export function createTranslator(locale?: string): (key: I18nKey) => string {
	const activeLocale = locale ?? siteConfig.lang ?? "en";
	return (key: I18nKey) => {
		const customVal = findOverride(activeLocale)?.[key];
		if (typeof customVal === "string") return customVal;
		const translation = getTranslationForLocale(
			resolveLocaleName(activeLocale),
		);
		return translation[key] ?? getFallbackTranslation(key);
	};
}

export function i18n(key: I18nKey, locale?: string): string {
	const activeLocale =
		locale ?? getCurrentLocaleCode() ?? siteConfig.lang ?? "en";
	const customVal = findOverride(activeLocale)?.[key];
	if (typeof customVal === "string") return customVal;
	const translation = getTranslationForLocale(resolveLocaleName(activeLocale));
	return translation[key] ?? getFallbackTranslation(key);
}

export function getActiveTranslationSafe(): Translation {
	const localeCode = getCurrentLocaleCode();
	if (!localeCode) return getActiveTranslation();
	return getTranslationForLocale(resolveLocaleName(localeCode));
}
