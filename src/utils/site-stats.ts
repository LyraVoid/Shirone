/**
 * 站点统计取数（SideBar stats widget 消费）。
 * 模块级备忘化：构建期多个页面渲染共享一次汇总（总字数需要对全部
 * 文章跑 render 提取 remark 字数，不做缓存会逐页重复开销）。
 */
import { render } from "astro:content";
import { momentsConfig } from "../config/momentsConfig.ts";
import { seriesConfig } from "../config/seriesConfig.ts";
import { getSiteLocalization } from "../i18n/current.ts";
import {
	getCategoryList,
	getListedPosts,
	getSeriesCatalog,
	getSortedMoments,
	getTagList,
} from "./content-utils";
import { normaliseSeriesSlug } from "./series-utils.ts";

export interface SiteStats {
	posts: number;
	moments: number;
	categories: number;
	tags: number;
	/** 系列实体数 */
	series: number;
	/** 全部文章 remark 字数之和 */
	words: number;
	/** 运行天数：以最早一篇文章的发布日为起点（无文章则 0） */
	days: number;
	/** 最近更新：全站最新一篇的发布/更新日（ISO 字符串；无文章为 null） */
	lastActivity: string | null;
}

const DAY_MS = 86_400_000;

const cache = new Map<string, SiteStats>();

export async function getSiteStats(locale?: string): Promise<SiteStats> {
	const localization = getSiteLocalization();
	const cacheKey = localization.enabled
		? (locale ?? localization.defaultLocale)
		: "default";
	const cached = cache.get(cacheKey);
	if (cached) return cached;
	const localeArg = localization.enabled ? cacheKey : undefined;

	const [posts, moments, categories, tags, seriesCatalog] = await Promise.all([
		// 列出版：未列出（hidden）文章不计入篇数、总字数、运行天数与最近更新
		getListedPosts(localeArg),
		// 功能关闭时不查集合（SiteStats 也不产出动态行）
		momentsConfig.enable ? getSortedMoments(localeArg) : Promise.resolve([]),
		getCategoryList(localeArg),
		getTagList(localeArg),
		// 功能关闭时不查集合（SiteStats 也不产出系列行）
		seriesConfig.enable ? getSeriesCatalog(localeArg) : Promise.resolve(null),
	]);

	// 总字数、最早发布日与最近更新日来自同一批文章，一次遍历
	let words = 0;
	let earliest = Number.POSITIVE_INFINITY;
	let latestActivity = 0;
	for (const post of posts) {
		const { remarkPluginFrontmatter } = await render(post);
		words += remarkPluginFrontmatter.words ?? 0;
		const published = new Date(post.data.published).getTime();
		if (published < earliest) earliest = published;
		const updated = post.data.updated
			? new Date(post.data.updated).getTime()
			: 0;
		latestActivity = Math.max(latestActivity, published, updated);
	}

	const seriesCount = seriesCatalog
		? localization.enabled
			? new Set(
					posts
						.map((post) => normaliseSeriesSlug(post.data.series))
						.filter(Boolean),
				).size
			: seriesCatalog.size
		: 0;

	const stats: SiteStats = {
		posts: posts.length,
		moments: moments.length,
		categories: categories.length,
		tags: tags.length,
		series: seriesCount,
		words,
		days: Number.isFinite(earliest)
			? Math.max(0, Math.floor((Date.now() - earliest) / DAY_MS))
			: 0,
		lastActivity:
			latestActivity > 0 ? new Date(latestActivity).toISOString() : null,
	};
	cache.set(cacheKey, stats);
	return stats;
}
