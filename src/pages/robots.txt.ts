import { url } from "@utils/url-utils";
import type { APIRoute } from "astro";
import { siteConfig } from "@/config";

export const GET: APIRoute = ({ site }) => {
	const origin = site ?? new URL(siteConfig.site);
	const sitemapHref = new URL(url("/sitemap-index.xml"), origin).href;
	const robotsTxt = `
User-agent: *
Allow: /

Sitemap: ${sitemapHref}
`.trim();
	return new Response(robotsTxt, {
		headers: {
			"Content-Type": "text/plain; charset=utf-8",
		},
	});
};
