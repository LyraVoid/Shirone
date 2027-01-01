import { siteConfig } from "../config/siteConfig.ts";
import { getCurrentLocaleCode } from "./locale-context.ts";
import {
	localeByCode,
	localizedPathFor,
	matchLocalePrefix,
	type PathLocaleMatch,
	type ResolvedLocale,
	type ResolvedLocalization,
	resolveCachedLocalization,
	stripBasePath,
} from "./localization.ts";

export function getSiteLocalization(): ResolvedLocalization {
	return resolveCachedLocalization(siteConfig);
}

export function getActiveLocale(): ResolvedLocale {
	const localization = getSiteLocalization();
	if (!localization.enabled) {
		return localeByCode(localization, localization.defaultLocale);
	}
	return localeByCode(localization, getCurrentLocaleCode());
}

export function getActiveLocaleCode(): string {
	return getActiveLocale().code;
}

export function getActiveHtmlLang(): string {
	const localization = getSiteLocalization();
	if (!localization.enabled) return siteConfig.lang.replace("_", "-");
	return getActiveLocale().htmlLang;
}

export function localizedPath(
	siteRelativePath: string,
	localeCode?: string,
): string {
	const localization = getSiteLocalization();
	return localizedPathFor(
		localization,
		localeCode ??
			(localization.enabled
				? getActiveLocaleCode()
				: localization.defaultLocale),
		siteRelativePath,
	);
}

export function resolveUrlLocale(
	localization: ResolvedLocalization,
	pathname: string,
): PathLocaleMatch {
	const base = siteConfig.base ?? "/";
	const relative = stripBasePath(pathname, base);
	return matchLocalePrefix(localization, relative);
}

export function getRoutePath(pathname: string): string {
	const localization = getSiteLocalization();
	const base = siteConfig.base ?? "/";
	const relative = stripBasePath(pathname, base);
	if (!localization.enabled) return relative;
	return matchLocalePrefix(localization, relative).rest;
}
