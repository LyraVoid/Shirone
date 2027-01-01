import { getSiteLocalization } from "@i18n/current";
import { getPrefixedLocales } from "@i18n/localization";
import { localizeItem } from "@i18n/localized-content";
import {
	currentSiteOrigin,
	localizedAbsoluteHref,
	prefixedEndpointLocale,
} from "@utils/endpoint-localization";
import { buildAtomXml, getFeedPosts } from "@utils/feed";
import type { APIContext, GetStaticPaths } from "astro";
import { profileConfig, siteConfig } from "@/config";

export const getStaticPaths: GetStaticPaths = () => {
	const localization = getSiteLocalization();
	if (!localization.enabled) return [];
	return getPrefixedLocales(localization).map((locale) => ({
		params: { locale: locale.segment },
		props: { locale: locale.code },
	}));
};

export async function GET(context: APIContext): Promise<Response> {
	const { localization, localeDef } = prefixedEndpointLocale(context.params);
	const origin = currentSiteOrigin(context.site);
	const posts = await getFeedPosts(origin, localeDef.code);
	const siteUrl = localizedAbsoluteHref(
		localization,
		localeDef.code,
		"/",
		origin,
	);
	const feedUrl = localizedAbsoluteHref(
		localization,
		localeDef.code,
		"/atom.xml",
		origin,
	);

	const localizedSiteConfig = localizeItem(siteConfig, localeDef.code);
	const localizedProfileConfig = localizeItem(profileConfig, localeDef.code);
	const xml = buildAtomXml({
		title: localizedSiteConfig.title,
		subtitle: localizedSiteConfig.subtitle || "No description",
		lang: localeDef.htmlLang,
		author: localizedProfileConfig.name,
		siteUrl,
		feedUrl,
		items: posts,
	});

	return new Response(xml, {
		headers: {
			"Content-Type": "application/atom+xml; charset=utf-8",
		},
	});
}
