import { getSiteLocalization } from "@i18n/current";
import { localizedPathFor } from "@i18n/localization";
import {
	buildAlternates,
	buildLanguageLinks,
	type HreflangAlternate,
	type LanguageLink,
} from "./language-links";
import { url } from "./url-utils";

export interface LocalizedPageMeta {
	languageLinks: LanguageLink[];
	alternates: HreflangAlternate[];
	xDefault?: string;
	canonical?: string;
}

export function readSupportedQuery(
	searchParams: URLSearchParams,
	keys: readonly string[],
): Record<string, string> | null {
	const query: Record<string, string> = {};
	for (const key of keys) {
		const value = searchParams.get(key);
		if (value !== null && value !== "") query[key] = value;
	}
	return Object.keys(query).length > 0 ? query : null;
}

export interface BuildLocalizedPageMetaOptions {
	locale: string;
	/** Site-relative path without base, e.g. `/archive/`. */
	path: string;
	availableLocales?: Iterable<string>;
	query?: Record<string, string> | null;
	hash?: string;
	site?: string | URL;
}

export function buildLocalizedPageMeta(
	options: BuildLocalizedPageMetaOptions,
): LocalizedPageMeta {
	const localization = getSiteLocalization();
	if (!localization.enabled) {
		return { languageLinks: [], alternates: [] };
	}
	const available = options.availableLocales
		? new Set(options.availableLocales)
		: new Set(localization.locales.map((locale) => locale.code));
	const languageLinks = buildLanguageLinks({
		currentLocale: options.locale,
		sharedPath: options.path,
		availableLocales: available,
		query: options.query,
		hash: options.hash,
	});
	const entries = localization.locales
		.filter((locale) => available.has(locale.code))
		.map((locale) => ({
			locale: locale.code,
			href: url(localizedPathFor(localization, locale, options.path)),
		}));
	const { alternates, xDefault } = buildAlternates(entries);
	return {
		languageLinks,
		alternates,
		xDefault,
		canonical: url(
			localizedPathFor(localization, options.locale, options.path),
		),
	};
}
