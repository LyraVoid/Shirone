import type { CollectionEntry } from "astro:content";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import { siteConfig } from "@/config/siteConfig";
import { getSiteLocalization } from "@/i18n/current";
import type { LocaleName } from "@/i18n/locale-aliases";
import {
	localeByCode,
	localizedPathFor,
	type ResolvedLocale,
} from "@/i18n/localization";
import { getPostUrl, url } from "./url-utils";

export interface LanguageLink {
	code: LocaleName;
	htmlLang: string;
	label: string;
	href: string;
	current: boolean;
	fallback: boolean;
}

export interface HreflangAlternate {
	hreflang: string;
	href: string;
}

export interface LanguageAlternates {
	alternates: HreflangAlternate[];
	xDefault?: string;
}

const LOCALE_NAME_KEYS: Record<LocaleName, I18nKey> = {
	en: I18nKey.languageNameEn,
	zh_CN: I18nKey.languageNameZhCN,
	zh_TW: I18nKey.languageNameZhTW,
	ja: I18nKey.languageNameJa,
	ko: I18nKey.languageNameKo,
	es: I18nKey.languageNameEs,
	th: I18nKey.languageNameTh,
	vi: I18nKey.languageNameVi,
	tr: I18nKey.languageNameTr,
	id: I18nKey.languageNameId,
};

export function localeDisplayName(code: LocaleName): string {
	return i18n(LOCALE_NAME_KEYS[code] ?? I18nKey.languageNameEn);
}

export function localizedHomeHref(locale: ResolvedLocale | string): string {
	const localization = getSiteLocalization();
	const def =
		typeof locale === "string" ? localeByCode(localization, locale) : locale;
	return url(localizedPathFor(localization, def, "/"));
}

export function absoluteLocalizedUrl(
	locale: string,
	siteRelativePath: string,
	site?: string | URL,
): string {
	const localization = getSiteLocalization();
	const path = url(localizedPathFor(localization, locale, siteRelativePath));
	return new URL(path, site ?? siteConfig.site).href;
}

export function absoluteUrlFor(
	pathWithBase: string,
	site?: string | URL,
): string {
	return new URL(pathWithBase, site ?? siteConfig.site).href;
}

function appendQueryAndHash(
	href: string,
	query?: Record<string, string> | null,
	hash?: string,
): string {
	let next = href;
	if (query && Object.keys(query).length > 0) {
		const params = new URLSearchParams();
		for (const [key, value] of Object.entries(query)) {
			if (value) params.set(key, value);
		}
		const serialized = params.toString();
		if (serialized) next += `?${serialized}`;
	}
	if (hash) {
		next += hash.startsWith("#") ? hash : `#${hash}`;
	}
	return next;
}

export interface BuildLanguageLinksOptions {
	currentLocale: string;
	/** Explicit base-included hrefs by locale (e.g. real post translations). */
	hrefByLocale?: Map<string, string> | Record<string, string>;
	/** Shared site-relative path for generic localized pages. */
	sharedPath?: string;
	/** Locales where the shared page really exists. */
	availableLocales?: Iterable<string>;
	/** Supported query values for the target page. */
	query?: Record<string, string> | null;
	/** Supported hash for the target page. */
	hash?: string;
}

export function buildLanguageLinks(
	options: BuildLanguageLinksOptions,
): LanguageLink[] {
	const localization = getSiteLocalization();
	if (!localization.enabled) return [];
	const hrefMap =
		options.hrefByLocale instanceof Map
			? options.hrefByLocale
			: options.hrefByLocale
				? new Map(Object.entries(options.hrefByLocale))
				: null;
	const available = options.availableLocales
		? new Set(options.availableLocales)
		: null;
	return localization.locales.map((locale) => {
		const current = locale.code === options.currentLocale;
		let href: string | null = null;
		if (hrefMap) {
			href = hrefMap.get(locale.code) ?? null;
		} else if (
			options.sharedPath !== undefined &&
			(!available || available.has(locale.code))
		) {
			href = url(localizedPathFor(localization, locale, options.sharedPath));
		}
		if (href === null) {
			return {
				code: locale.code,
				htmlLang: locale.htmlLang,
				label: localeDisplayName(locale.code),
				href: localizedHomeHref(locale),
				current,
				fallback: !current,
			};
		}
		return {
			code: locale.code,
			htmlLang: locale.htmlLang,
			label: localeDisplayName(locale.code),
			href: appendQueryAndHash(href, options.query, options.hash),
			current,
			fallback: false,
		};
	});
}

export interface AlternateEntry {
	locale: string;
	/** Base-included href (absolute path is also accepted). */
	href: string;
}

export function buildAlternates(
	entries: AlternateEntry[],
	options: { includeXDefault?: boolean } = {},
): LanguageAlternates {
	const localization = getSiteLocalization();
	if (!localization.enabled) return { alternates: [] };
	const seen = new Set<string>();
	const alternates: HreflangAlternate[] = [];
	let xDefault: string | undefined;
	for (const entry of entries) {
		const locale = localeByCode(localization, entry.locale);
		if (seen.has(locale.code)) continue;
		seen.add(locale.code);
		const href = absoluteUrlFor(entry.href);
		alternates.push({ hreflang: locale.htmlLang, href });
		if (locale.code === localization.defaultLocale) xDefault = href;
	}
	if (options.includeXDefault === false) xDefault = undefined;
	return { alternates, xDefault };
}

/** Language links + hreflang for a post page. */
export function buildPostLanguageLinks(
	entry: CollectionEntry<"posts">,
	group: Map<LocaleName, CollectionEntry<"posts">> | null,
	currentLocale: string,
): { links: LanguageLink[]; alternates: LanguageAlternates } {
	const hrefByLocale = new Map<string, string>();
	hrefByLocale.set(currentLocale, getPostUrl(entry));
	if (group) {
		for (const [locale, translated] of group) {
			hrefByLocale.set(locale, getPostUrl(translated));
		}
	}
	const links = buildLanguageLinks({ currentLocale, hrefByLocale });
	const alternates =
		group && group.size > 0
			? buildAlternates(
					[...group].map(([locale, translated]) => ({
						locale,
						href: getPostUrl(translated),
					})),
				)
			: { alternates: [] };
	return { links, alternates };
}
