import type { ResolvedLocale, ResolvedLocalization } from "@i18n/localization";
import { localizedPathFor } from "@i18n/localization";
import { getListedPosts } from "@utils/content-utils";
import {
	currentSiteOrigin,
	localizeLlmsConfig,
	siteBaseUrl,
} from "@utils/endpoint-localization";
import { generateLlmsFullTxt, generateLlmsTxt } from "@utils/llms-utils";
import { isEncryptedPost } from "@utils/post-encryption";
import { url } from "@utils/url-utils";
import type { APIContext } from "astro";
import { llmsConfig, profileConfig, siteConfig } from "@/config";
import { isSitemapPageAllowed } from "@/config/sitemapFilter";
import { localizeItem } from "../i18n/localized-content.ts";

function publicPostsFilter<
	T extends {
		data: {
			encrypted?: boolean;
			password?: string | number;
			draft?: boolean;
			hidden?: boolean;
			tags?: string[];
			category?: string | null;
		};
	},
>(posts: T[]): T[] {
	return posts.filter((post) => {
		if (isEncryptedPost(post.data)) return false;
		if (post.data.draft) return false;
		if (
			llmsConfig.excludeTags?.length &&
			post.data.tags?.some((tag) => llmsConfig.excludeTags?.includes(tag))
		) {
			return false;
		}
		if (
			llmsConfig.excludeCategories?.length &&
			post.data.category &&
			llmsConfig.excludeCategories.includes(post.data.category)
		) {
			return false;
		}
		return true;
	});
}

function localizedCorePages(
	localization: ResolvedLocalization,
	localeCode: string,
	origin: URL,
) {
	const localized = localizeLlmsConfig(
		{
			corePages: llmsConfig.corePages,
			customSections: llmsConfig.customSections,
		},
		localization,
		localeCode,
	);
	return {
		corePages: localized.corePages?.filter((page) => {
			if (/^https?:\/\//.test(page.url)) {
				const link = new URL(page.url, origin);
				return link.origin !== origin.origin;
			}
			const absolute = new URL(url(page.url), origin);
			return isSitemapPageAllowed(absolute.pathname, url("/"));
		}),
		customSections: localized.customSections,
	};
}

export async function llmsTxtResponse(
	context: APIContext,
	localization: ResolvedLocalization,
	localeDef?: ResolvedLocale,
): Promise<Response> {
	if (!llmsConfig.enable) return new Response(null, { status: 404 });
	const origin = currentSiteOrigin(context.site);
	const siteUrl = siteBaseUrl(origin);
	const localeCode = localeDef?.code ?? localization.defaultLocale;
	const allPosts = await getListedPosts(localeDef?.code);
	const publicPosts = publicPostsFilter(allPosts);
	const localizedLinks = localizedCorePages(localization, localeCode, origin);
	const siteSummary =
		llmsConfig.siteSummary ||
		localizeItem(siteConfig, localeCode).subtitle ||
		localizeItem(profileConfig, localeCode).bio ||
		localizeItem(siteConfig, localeCode).title;
	const content = generateLlmsTxt({
		posts: publicPosts,
		baseUrl: siteUrl,
		config: {
			...llmsConfig,
			corePages: localizedLinks.corePages,
			customSections: localizedLinks.customSections,
		},
		siteTitle: localizeItem(siteConfig, localeCode).title,
		siteSummary,
		language: localization.enabled
			? (localeDef?.htmlLang ?? siteConfig.lang.replace("_", "-"))
			: undefined,
		fullTextUrl:
			localization.enabled && localeDef
				? localizedPathFor(localization, localeDef, "/llms-full.txt")
				: undefined,
	});
	return new Response(content, {
		headers: {
			"Content-Type": "text/markdown; charset=utf-8",
			"Cache-Control": "public, max-age=86400",
		},
	});
}

export async function llmsFullTxtResponse(
	context: APIContext,
	localization: ResolvedLocalization,
	localeDef?: ResolvedLocale,
): Promise<Response> {
	if (!llmsConfig.enable || !llmsConfig.generateFull) {
		return new Response(null, { status: 404 });
	}
	const origin = currentSiteOrigin(context.site);
	const siteUrl = siteBaseUrl(origin);
	const localeCode = localeDef?.code ?? localization.defaultLocale;
	const allPosts = await getListedPosts(localeDef?.code);
	const publicPosts = publicPostsFilter(allPosts);
	const content = generateLlmsFullTxt({
		posts: publicPosts,
		baseUrl: siteUrl,
		config: llmsConfig,
		siteTitle: localizeItem(siteConfig, localeCode).title,
		language: localization.enabled
			? (localeDef?.htmlLang ?? siteConfig.lang.replace("_", "-"))
			: undefined,
	});
	return new Response(content, {
		headers: {
			"Content-Type": "text/markdown; charset=utf-8",
			"Cache-Control": "public, max-age=86400",
		},
	});
}
