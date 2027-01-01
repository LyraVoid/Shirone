import rss from "@astrojs/rss";
import { getSiteLocalization } from "@i18n/current";
import { getPrefixedLocales } from "@i18n/localization";
import { localizeItem } from "@i18n/localized-content";
import {
	currentSiteOrigin,
	localizedAbsoluteHref,
	prefixedEndpointLocale,
} from "@utils/endpoint-localization";
import { escapeXml, getFeedPosts } from "@utils/feed";
import type { APIContext, GetStaticPaths } from "astro";
import { siteConfig } from "@/config";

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
	const siteHome = localizedAbsoluteHref(
		localization,
		localeDef.code,
		"/",
		origin,
	);

	const localizedSiteConfig = localizeItem(siteConfig, localeDef.code);
	return rss({
		title: localizedSiteConfig.title,
		description: localizedSiteConfig.subtitle || "No description",
		site: siteHome,
		items: posts.map((post) => ({
			title: post.title,
			pubDate: post.pubDate,
			description: post.description,
			link: post.link,
			content: post.contentHtml,
		})),
		customData: `<language>${escapeXml(localeDef.htmlLang)}</language>`,
	});
}
