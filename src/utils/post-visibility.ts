/**
 * 「未列出」文章（frontmatter `hidden: true`）的纯逻辑：判定、列表分区与相邻导航。
 *
 * 与 series-utils 同一约定：不导入 astro:content、站点配置或 URL 解析器，
 * 因此可以在 `node --test` 下直接导入；取数、副作用与 URL 解析留在 content-utils。
 *
 * 语义（完整说明见 docs/hidden-posts.md）：
 * - 未列出文章的页面照常生成，直链 200 可访问；
 * - 它不进入任何列表与聚合入口（首页分页、归档、标签/分类计数、系列页与侧栏、
 *   日历、站点统计、RSS/Atom、llms.txt、站内搜索、sitemap）；
 * - 公开文章页的上一篇/下一篇与系列卡永远不会指向未列出文章；
 * - 未列出文章自己的页面保留完整相邻导航（作者/知情访问者视角）。
 */

/** 判定「未列出」所需的最小形状：集合条目与 PostForList 都满足。 */
export interface PostVisibilityShape {
	data: { hidden?: boolean };
}

/** 构建相邻导航所需的最小形状；`url` 由调用方用 url-utils 解析后传入。 */
export interface PostNavigationShape {
	id: string;
	data: { title: string };
	url: string;
}

export interface PostNavLink {
	slug: string;
	title: string;
	url: string;
}

/** 一篇文章在阅读顺序里的两个邻居。 */
export interface PostNavigation {
	/** 更早发布的相邻文章 */
	prev: PostNavLink | null;
	/** 更新发布的相邻文章 */
	next: PostNavLink | null;
}

/** 两条阅读链：`full` 含未列出文章，`listed` 只含列出版。 */
export interface PostNavigationMaps {
	full: ReadonlyMap<string, PostNavigation>;
	listed: ReadonlyMap<string, PostNavigation>;
}

/** 链首/链尾或缺省时的空导航。 */
export const emptyNavigation: PostNavigation = Object.freeze({
	prev: null,
	next: null,
});

/** 系列邻居优先；系列边界缺少一侧时回退到全站时间导航。 */
export function preferSeriesNavigation(
	global: PostNavigation,
	series: PostNavigation | null,
): PostNavigation {
	return {
		prev: series?.prev ?? global.prev,
		next: series?.next ?? global.next,
	};
}

/** 该文章是否设置了 `hidden: true`（未列出）。 */
export function isHiddenPost(post: PostVisibilityShape): boolean {
	return post.data.hidden === true;
}

/** 该文章是否进入对外列表与聚合入口。 */
export function isListedPost(post: PostVisibilityShape): boolean {
	return !isHiddenPost(post);
}

/** 从一组文章里取出列出版，保持传入顺序。 */
export function selectListedPosts<T extends PostVisibilityShape>(
	posts: readonly T[],
): T[] {
	return posts.filter(isListedPost);
}

function toNavLink(post: PostNavigationShape): PostNavLink {
	return { slug: post.id, title: post.data.title, url: post.url };
}

/**
 * 按给定顺序（站内约定：新 → 旧）构建相邻导航。
 * `prev` 指向排序里的下一条（更早），`next` 指向排序里的上一条（更新），
 * 与文章页脚左右箭头方向一致。
 */
export function buildPostNavigation(
	posts: readonly PostNavigationShape[],
): Map<string, PostNavigation> {
	const navigation = new Map<string, PostNavigation>();
	posts.forEach((post, index) => {
		const newer = posts[index - 1];
		const older = posts[index + 1];
		navigation.set(post.id, {
			prev: older ? toNavLink(older) : null,
			next: newer ? toNavLink(newer) : null,
		});
	});
	return navigation;
}

/**
 * 给一篇文章挑选导航链：未列出文章用全量链，公开文章用列出版链。
 * 这样公开页面永远不会链接到未列出文章，而隐藏页仍能前后连贯地阅读。
 */
export function navigationForPost(
	post: PostVisibilityShape & { id: string },
	navigation: PostNavigationMaps,
): PostNavigation {
	const chain = isHiddenPost(post) ? navigation.full : navigation.listed;
	return chain.get(post.id) ?? emptyNavigation;
}
