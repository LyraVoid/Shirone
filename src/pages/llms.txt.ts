import { getListedPosts } from "@utils/content-utils";
import { generateLlmsTxt } from "@utils/llms-utils";
import { isEncryptedPost } from "@utils/post-encryption";
import type { APIContext, APIRoute } from "astro";
import { llmsConfig, profileConfig, siteConfig } from "@/config";
import { isSitemapPageAllowed } from "@/config/sitemapFilter";

export const GET: APIRoute = async (context: APIContext) => {
	if (!llmsConfig.enable) {
		return new Response("Not Found", { status: 404 });
	}

	const siteUrl = (
		context.site?.href ??
		siteConfig.site ??
		"https://shirone.mysqil.com"
	).replace(/\/$/, "");
	// 列出版：未列出（hidden）文章不进 llms.txt
	const allPosts = await getListedPosts();

	// 严格安全与隐私过滤：排除加密文章、草稿以及黑名单标签/分类
	const publicPosts = allPosts.filter((post) => {
		if (isEncryptedPost(post.data)) return false;
		if (post.data.draft) return false;
		if (
			llmsConfig.excludeTags?.length &&
			post.data.tags?.some((t) => llmsConfig.excludeTags?.includes(t))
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

	const siteSummary =
		llmsConfig.siteSummary ||
		siteConfig.subtitle ||
		profileConfig.bio ||
		siteConfig.title;

	const content = generateLlmsTxt({
		posts: publicPosts,
		baseUrl: siteUrl,
		config: {
			...llmsConfig,
			corePages: llmsConfig.corePages?.filter((page) => {
				const link = new URL(page.url, `${siteUrl}/`);
				return (
					link.origin !== new URL(siteUrl).origin ||
					isSitemapPageAllowed(link.pathname, import.meta.env.BASE_URL)
				);
			}),
		},
		siteTitle: siteConfig.title,
		siteSummary,
	});

	return new Response(content, {
		headers: {
			"Content-Type": "text/markdown; charset=utf-8",
			"Cache-Control": "public, max-age=86400",
		},
	});
};
