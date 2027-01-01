import { getSiteLocalization } from "@i18n/current";
import {
	localeByCode,
	localizedPathFor,
	type ResolvedLocale,
	type ResolvedLocalization,
} from "@i18n/localization";
import { siteConfig } from "@/config/siteConfig";
import { localizeItem } from "../i18n/localized-content.ts";
import type { LocalizedOverrides } from "../types/localizedContent.ts";
import { url } from "./url-utils";

export function redirectResponse(location: string): Response {
	return new Response(null, {
		status: 301,
		headers: { Location: location },
	});
}

export function rootEndpointLocale(siteRelativePath: string): {
	localization: ResolvedLocalization;
	localeDef?: ResolvedLocale;
	redirect?: string;
} {
	const localization = getSiteLocalization();
	if (!localization.enabled) return { localization };
	if (localization.prefixDefaultLocale) {
		return {
			localization,
			redirect: url(
				localizedPathFor(
					localization,
					localization.defaultLocale,
					siteRelativePath,
				),
			),
		};
	}
	return {
		localization,
		localeDef: localeByCode(localization, localization.defaultLocale),
	};
}

export function prefixedEndpointLocale(params: {
	locale?: string | undefined;
}): {
	localization: ResolvedLocalization;
	localeDef: ResolvedLocale;
} {
	const localization = getSiteLocalization();
	const segment = Array.isArray(params.locale)
		? params.locale[0]
		: (params.locale ?? "");
	const localeDef =
		localization.bySegment.get(segment) ??
		localeByCode(localization, localization.defaultLocale);
	return { localization, localeDef };
}

export function localizedAbsoluteHref(
	localization: ResolvedLocalization,
	locale: string,
	siteRelativePath: string,
	origin: URL | string,
): string {
	return new URL(
		url(localizedPathFor(localization, locale, siteRelativePath)),
		origin,
	).href;
}

/** Base-aware origin + base URL without trailing slash, for llms absolute paths. */
export function siteBaseUrl(origin: URL | string): string {
	const basePath = url("/");
	return new URL(basePath, origin).href.replace(/\/$/, "");
}

export interface LlmsLinkLike {
	url: string;
	title: string;
	description?: string;
	i18n?: LocalizedOverrides;
}

export interface LlmsConfigLike {
	corePages?: LlmsLinkLike[];
	customSections?: Array<{
		title: string;
		description?: string;
		items?: LlmsLinkLike[];
		i18n?: LocalizedOverrides;
	}>;
	[key: string]: unknown;
}

export function localizeLlmsConfig<T extends LlmsConfigLike>(
	config: T,
	localization: ResolvedLocalization,
	locale: string,
): T {
	if (!localization.enabled) return config;
	const localizeUrl = (value: string): string => {
		if (!value.startsWith("/") || value.startsWith("//")) return value;
		return localizedPathFor(localization, locale, value);
	};
	return {
		...config,
		corePages: config.corePages?.map((page) => ({
			...localizeItem(page, locale),
			url: localizeUrl(page.url),
		})),
		customSections: config.customSections?.map((section) => ({
			...localizeItem(section, locale),
			items: section.items?.map((item) => ({
				...localizeItem(item, locale),
				url: localizeUrl(item.url),
			})),
		})),
	};
}

export function currentSiteOrigin(contextSite: URL | undefined): URL {
	return contextSite ?? new URL(siteConfig.site);
}
