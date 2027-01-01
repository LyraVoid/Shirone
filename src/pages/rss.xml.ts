import rss from "@astrojs/rss";
import { localizeItem } from "@i18n/localized-content";
import {
	currentSiteOrigin,
	localizedAbsoluteHref,
	rootEndpointLocale,
} from "@utils/endpoint-localization";
import { escapeXml, getFeedPosts } from "@utils/feed";
import { url } from "@utils/url-utils";
import type { APIContext } from "astro";
import { siteConfig } from "@/config";

export async function GET(context: APIContext): Promise<Response> {
	const { localization, localeDef, redirect } = rootEndpointLocale("/rss.xml");
	if (redirect) {
		return new Response(null, { status: 301, headers: { Location: redirect } });
	}
	const origin = currentSiteOrigin(context.site);
	const posts = await getFeedPosts(origin, localeDef?.code);
	const siteHome = localeDef
		? localizedAbsoluteHref(localization, localeDef.code, "/", origin)
		: new URL(url("/"), origin).href;
	const language = localeDef?.htmlLang ?? siteConfig.lang;
	const localizedSiteConfig = localizeItem(siteConfig, localeDef?.code);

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
		customData: `<language>${escapeXml(language)}</language>`,
	});
}
