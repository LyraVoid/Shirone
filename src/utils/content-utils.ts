import { type CollectionEntry, getCollection } from "astro:content";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import {
	comparePublicationEntries,
	validatePublicationMetadata,
} from "@utils/content-date";
import { assertMarkdownExtensionsVisible } from "@utils/markdown-extensions.mjs";
import { siteMarkdownProcessor } from "@utils/markdown-processor.mjs";
import { isEncryptedMoment } from "@utils/moment-encryption";
import { encryptProtectedContent } from "@utils/password-protection";
import { initPostIdMap } from "@utils/permalink-utils";
import {
	buildPostNavigation,
	type PostNavigationMaps,
	type PostNavigationShape,
	selectListedPosts,
} from "@utils/post-visibility";
import {
	findUnknownSeriesSlugs,
	normaliseSeriesSlug,
	resolveSeriesPostCategory,
	type SeriesEntity,
} from "@utils/series-utils";
import { getCategoryUrl, getPostUrl, url } from "@utils/url-utils";
import type { ProtectedPayload } from "@/types/protectedContent";

/**
 * 加载系列实体目录（Astro 内容层会缓存集合加载，多次调用成本可忽略）。
 * 放在 content-utils 而不是 series-utils，是为了让 series-utils 保持纯函数、
 * 可在 node --test 下直接导入。
 */
export async function getSeriesCatalog(): Promise<Map<string, SeriesEntity>> {
	const entries = await getCollection("series");
	const catalog = new Map<string, SeriesEntity>();
	for (const entry of entries) {
		catalog.set(entry.id, entry);
	}
	return catalog;
}

/** 已警告过的未知系列 slug：同一笔误在整次构建只提示一次 */
const warnedUnknownSeries = new Set<string>();

// // Retrieve posts and sort them by publication date
async function getRawSortedPosts(): Promise<CollectionEntry<"posts">[]> {
	const allBlogPosts = await getCollection("posts", ({ data }) => {
		return import.meta.env.PROD ? data.draft !== true : true;
	});

	for (const post of allBlogPosts) validatePublicationMetadata(post);
	const sorted = allBlogPosts.sort(comparePublicationEntries);

	// 系列默认分类（回退链）统一在这里落地：显示与聚合共用同一份「有效 category」。
	// 这里对集合条目 data 的写入是有意为之且幂等的（写入的即解析结果本身，
	// 二次解析不变），因此 permalink 的 %category%、PostMeta 与聚合计数保持一致。
	const seriesCatalog = await getSeriesCatalog();
	for (const post of sorted) {
		post.data.tags = [
			...new Set(post.data.tags.map((tag) => tag.trim()).filter(Boolean)),
		];
		const seriesSlug = normaliseSeriesSlug(post.data.series);
		const seriesData = seriesSlug
			? seriesCatalog.get(seriesSlug)?.data
			: undefined;
		post.data.category = resolveSeriesPostCategory(
			post.data.category,
			seriesData,
		);
	}

	// 引用未知系列的笔误：宽容忽略，但给出一次性构建期警告（dev/build 日志可见）
	for (const ref of findUnknownSeriesSlugs(
		sorted.map((post) => ({ slug: post.id, series: post.data.series })),
		seriesCatalog,
	)) {
		if (!warnedUnknownSeries.has(ref.slug)) {
			warnedUnknownSeries.add(ref.slug);
			console.warn(
				`[series] post "${ref.postSlug}" references unknown series "${ref.slug}" — series card and default-category fallback are skipped`,
			);
		}
	}

	initPostIdMap(sorted);
	return sorted;
}

/** 已解析的文章集合：`all` 供路由生成，`listed` 供一切对外入口。 */
export interface PostCatalog {
	/** 全量（生产构建已剔除 draft，仍包含 hidden） */
	all: CollectionEntry<"posts">[];
	/** 列出版（hidden 已剔除），顺序与 all 一致 */
	listed: CollectionEntry<"posts">[];
	/** 两条相邻导航链，见 utils/post-visibility.ts */
	navigation: PostNavigationMaps;
}

function asNavigationShape(
	post: CollectionEntry<"posts">,
): PostNavigationShape {
	return { id: post.id, data: post.data, url: getPostUrl(post) };
}

/** 生产构建期间的取数备忘（dev 下不走缓存，见 getPostCatalog） */
let postCatalogPromise: Promise<PostCatalog> | null = null;

/**
 * 构建期文章取数的单一入口。
 *
 * 相邻导航不再原地改写共享 entry 的 `data.next*` / `data.prev*` 字段（同一份 entry 同时喂列表页
 * 与文章页，两条链会互相覆盖），而是按链各算一张映射表，由页面按需取用。
 *
 * 生产构建里备忘化：侧栏标签/分类、统计、订阅源等会反复取数，而集合本身在构建期不变。
 * dev 下刻意不缓存，内容改动才能立刻生效（否则要重启开发服务器）。
 */
export function getPostCatalog(): Promise<PostCatalog> {
	if (import.meta.env.DEV) return loadPostCatalog();
	postCatalogPromise ??= loadPostCatalog();
	return postCatalogPromise;
}

async function loadPostCatalog(): Promise<PostCatalog> {
	const all = await getRawSortedPosts();
	const listed = selectListedPosts(all);
	return {
		all,
		listed,
		navigation: {
			full: buildPostNavigation(all.map(asNavigationShape)),
			listed: buildPostNavigation(listed.map(asNavigationShape)),
		},
	};
}

/** 列出版文章：首页/归档/系列/标签/分类/RSS/统计等一切对外入口的唯一取数口。 */
export async function getListedPosts(): Promise<CollectionEntry<"posts">[]> {
	return (await getPostCatalog()).listed;
}

export type PostForList = {
	slug: string;
	data: CollectionEntry<"posts">["data"];
	url?: string;
};

/** 列出版的列表投影（正文剥离、附上已解析的规范 URL）。 */
export async function getListedPostsList(): Promise<PostForList[]> {
	const listed = await getListedPosts();

	return listed.map((post) => ({
		slug: post.id,
		data: post.data,
		url: getPostUrl(post),
	}));
}

export type Tag = {
	name: string;
	count: number;
};

export async function getTagSummary(): Promise<{
	tags: Tag[];
	totalPosts: number;
}> {
	// 列出版：未列出（hidden）文章不应出现在标签云与归档筛选的计数里
	const listedPosts = await getListedPosts();

	const countMap = new Map<string, number>();
	let totalPosts = 0;
	listedPosts.forEach((post: { data: { tags: string[] } }) => {
		if (post.data.tags.length) totalPosts += 1;
		post.data.tags.forEach((tag: string) => {
			countMap.set(tag, (countMap.get(tag) ?? 0) + 1);
		});
	});

	// sort tags
	const tags = Array.from(countMap, ([name, count]) => ({ name, count })).sort(
		(a, b) => {
			return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
		},
	);
	return { tags, totalPosts };
}

export async function getTagList(): Promise<Tag[]> {
	return (await getTagSummary()).tags;
}

export type Category = {
	name: string;
	count: number;
	url: string;
};

export async function getCategoryList(): Promise<Category[]> {
	// 列出版：有效分类已在 getRawSortedPosts 里按同一回退链（显式 category →
	// 系列默认分类 → 未分类）落库，这里不再重复解析，也不会统计未列出文章。
	const listedPosts = await getListedPosts();
	const count: { [key: string]: number } = {};
	listedPosts.forEach((post: { data: { category: string | null } }) => {
		const categoryName = (post.data.category ?? "").trim();
		if (!categoryName) {
			const ucKey = i18n(I18nKey.uncategorized);
			count[ucKey] = count[ucKey] ? count[ucKey] + 1 : 1;
			return;
		}

		count[categoryName] = count[categoryName] ? count[categoryName] + 1 : 1;
	});

	const lst = Object.keys(count).sort((a, b) => {
		return a.toLowerCase().localeCompare(b.toLowerCase());
	});

	const ret: Category[] = [];
	for (const c of lst) {
		ret.push({
			name: c,
			count: count[c],
			url: getCategoryUrl(c),
		});
	}
	return ret;
}

// // Moments (动态)：构建期渲染为序列化条目，供页面以 props 传给 Svelte 岛
export type MomentImage = {
	src: string;
	alt: string;
	/** Responsive list thumbnail; the original src remains the viewer/lightbox source. */
	thumbnailSrc?: string;
	thumbnailSrcset?: string;
};

type MomentItemBase = {
	id: string;
	/** ISO 字符串（Date 无法跨岛序列化） */
	published: string;
	/** 正文 HTML（站点统一 markdown 插件链渲染） */
	html: string;
	pinned: boolean;
	location: string;
	/** 心情 Iconify 图标名 */
	mood: string;
	/** 标签筛选使用的公开元数据；加密动态的展示标签仍保留在密文中。 */
	filterTags: string[];
	tags: string[];
	images: MomentImage[];
};

export type MomentProtectedContent = Pick<
	MomentItemBase,
	"html" | "location" | "mood" | "tags" | "images"
>;

export type PublicMomentItem = MomentItemBase & {
	encrypted: false;
	passwordHint: "";
	payload: null;
};

export type ProtectedMomentItem = MomentItemBase & {
	encrypted: true;
	passwordHint: string;
	payload: ProtectedPayload;
};

export type MomentItem = PublicMomentItem | ProtectedMomentItem;

/** 渲染器按需创建并缓存（插件加载较重，全构建期只跑一次） */
let momentsRendererPromise: ReturnType<
	typeof siteMarkdownProcessor.createRenderer
> | null = null;

const MOMENT_THUMBNAIL_WIDTHS = [192, 384, 640] as const;

function withMomentThumbnails(image: MomentImage): MomentImage {
	const resolvedSrc = image.src.startsWith("/") ? url(image.src) : image.src;
	const match = image.src.match(/^\/images\/moments\/(.+)\.([^./]+)$/i);
	if (!match) {
		return {
			...image,
			src: resolvedSrc,
			thumbnailSrc: image.thumbnailSrc
				? image.thumbnailSrc.startsWith("/")
					? url(image.thumbnailSrc)
					: image.thumbnailSrc
				: resolvedSrc,
		};
	}
	const [, relativePath] = match;
	const candidates = MOMENT_THUMBNAIL_WIDTHS.map((width) => ({
		width,
		src: url(`/assets/moments/thumbnails/${relativePath}-${width}.webp`),
	}));
	return {
		...image,
		src: resolvedSrc,
		thumbnailSrc: candidates.find(({ width }) => width === 384)?.src,
		thumbnailSrcset: candidates
			.map(({ src, width }) => `${src} ${width}w`)
			.join(", "),
	};
}

export async function getSortedMoments(): Promise<MomentItem[]> {
	const entries = await getCollection("moments", ({ data }) => {
		return import.meta.env.PROD ? data.draft !== true : true;
	});

	const sorted = entries.sort(comparePublicationEntries);

	// This body is rendered here rather than by Astro, so make sure it gets the
	// same plugin-script extensions (see markdown-extensions.mjs).
	assertMarkdownExtensionsVisible(
		typeof __SHIRONES_MARKDOWN_DIGEST__ === "string"
			? __SHIRONES_MARKDOWN_DIGEST__
			: undefined,
	);
	momentsRendererPromise ??= siteMarkdownProcessor.createRenderer({});
	const renderer = await momentsRendererPromise;

	return Promise.all(
		sorted.map(async (entry) => {
			const renderFrontmatter = {
				...(entry.data as unknown as Record<string, unknown>),
			};
			delete renderFrontmatter.password;
			const { code } = await renderer.render(entry.body ?? "", {
				frontmatter: renderFrontmatter,
			});
			const content: MomentProtectedContent = {
				html: code,
				location: entry.data.location,
				mood: entry.data.mood,
				tags: entry.data.tags,
				images: entry.data.images.map(withMomentThumbnails),
			};
			if (isEncryptedMoment(entry.data)) {
				const scope = `moment:${entry.id}`;
				const payload = await encryptProtectedContent(
					JSON.stringify(content),
					String(entry.data.password),
					scope,
					"application/json",
				);
				return {
					id: entry.id,
					published: new Date(entry.data.published).toISOString(),
					html: "",
					pinned: entry.data.pinned,
					location: "",
					mood: "",
					filterTags: entry.data.tags,
					tags: [],
					images: [],
					encrypted: true,
					passwordHint: entry.data.passwordHint,
					payload,
				} satisfies ProtectedMomentItem;
			}
			return {
				id: entry.id,
				published: new Date(entry.data.published).toISOString(),
				...content,
				filterTags: content.tags,
				pinned: entry.data.pinned,
				encrypted: false,
				passwordHint: "",
				payload: null,
			} satisfies PublicMomentItem;
		}),
	);
}
