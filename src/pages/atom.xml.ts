import { getSiteLocalization } from "@i18n/current";
import { localizedPathFor } from "@i18n/localization";
import { localizeItem } from "@i18n/localized-content";
import {
	currentSiteOrigin,
	rootEndpointLocale,
} from "@utils/endpoint-localization";
import { buildAtomXml, getFeedPosts } from "@utils/feed";
import { url } from "@utils/url-utils";
import type { APIContext } from "astro";
import { profileConfig, siteConfig } from "@/config";

export async function GET(context: APIContext): Promise<Response> {
	const { localeDef, redirect } = rootEndpointLocale("/atom.xml");
	if (redirect) {
		return new Response(null, { status: 301, headers: { Location: redirect } });
	}
	const origin = currentSiteOrigin(context.site);
	const posts = await getFeedPosts(origin, localeDef?.code);
	const localization = getSiteLocalization();
	const siteUrl = new URL(
		url(localeDef ? localizedPathFor(localization, localeDef, "/") : "/"),
		origin,
	).href;
	const feedUrl = new URL(
		url(
			localeDef
				? localizedPathFor(localization, localeDef, "/atom.xml")
				: "/atom.xml",
		),
		origin,
	).href;

	const localizedSiteConfig = localizeItem(siteConfig, localeDef?.code);
	const localizedProfileConfig = localizeItem(profileConfig, localeDef?.code);
	const xml = buildAtomXml({
		title: localizedSiteConfig.title,
		subtitle: localizedSiteConfig.subtitle || "No description",
		lang: localeDef?.htmlLang ?? siteConfig.lang,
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
