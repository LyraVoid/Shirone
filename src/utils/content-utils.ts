import { type CollectionEntry, getCollection } from "astro:content";
import {
	getPostDefaultSlug,
	isDisabledLocaleDirectoryEntry,
	resolveEntryLocaleInfo,
} from "@i18n/content-locale";
import { getSiteLocalization } from "@i18n/current";
import I18nKey from "@i18n/i18nKey";
import { type LocaleName, resolveLocaleName } from "@i18n/locale-aliases";
import { getCurrentLocaleCode } from "@i18n/locale-context";
import { localizedPathFor } from "@i18n/localization";
import { i18n } from "@i18n/translation";
import {
	comparePublicationEntries,
	validatePublicationMetadata,
} from "@utils/content-date";
import { assertMarkdownExtensionsVisible } from "@utils/markdown-extensions.mjs";
import { siteMarkdownProcessor } from "@utils/markdown-processor.mjs";
import { isEncryptedMoment } from "@utils/moment-encryption";
import { encryptProtectedContent } from "@utils/password-protection";
import {
	getPermalinkPath,
	hasCustomPermalink,
	initPostIdMap,
} from "@utils/permalink-utils";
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
import { permalinkConfig } from "@/config/permalinkConfig";
import type { ProtectedPayload } from "@/types/protectedContent";

/**
 * 加载系列实体目录（Astro 内容层会缓存集合加载，多次调用成本可忽略）。
 * 放在 content-utils 而不是 series-utils，是为了让 series-utils 保持纯函数、
 * 可在 node --test 下直接导入。
 */
export async function getSeriesCatalog(
	locale?: string,
): Promise<Map<string, SeriesEntity>> {
	const localization = getSiteLocalization();
	const entries = await getCollection("series");
	const catalog = new Map<string, SeriesEntity>();
	if (!localization.enabled) {
		for (const entry of entries) {
			if (isDisabledLocaleDirectoryEntry(entry, localization)) continue;
			const info = resolveEntryLocaleInfo(
				{ id: entry.id, filePath: entry.filePath, data: {} },
				localization,
			);
			catalog.set(info.relativeId.replace(/\.(md|mdx|markdown)$/i, ""), entry);
		}
		return catalog;
	}
	const target = resolveLocaleName(
		locale ?? getCurrentLocaleCode() ?? localization.defaultLocale,
	);
	const roots = new Map<string, SeriesEntity>();
	const localized = new Map<LocaleName, Map<string, SeriesEntity>>();
	for (const entry of entries) {
		const info = resolveEntryLocaleInfo(
			{ id: entry.id, filePath: entry.filePath, data: {} },
			localization,
		);
		const slug = info.relativeId.replace(/\.(md|mdx|markdown)$/i, "");
		if (!info.fromLocaleDir) {
			roots.set(slug, entry);
			continue;
		}
		let bySlug = localized.get(info.locale);
		if (!bySlug) {
			bySlug = new Map();
			localized.set(info.locale, bySlug);
		}
		bySlug.set(slug, entry);
	}
	const slugs = new Set<string>([
		...roots.keys(),
		...[...localized.values()].flatMap((bySlug) => [...bySlug.keys()]),
	]);
	for (const slug of slugs) {
		const entry =
			localized.get(target)?.get(slug) ??
			roots.get(slug) ??
			localized.get(localization.defaultLocale)?.get(slug) ??
			[...localized.values()].map((bySlug) => bySlug.get(slug)).find(Boolean);
		if (entry) catalog.set(slug, entry);
	}
	return catalog;
}

/** 已警告过的未知系列 slug：同一笔误在整次构建只提示一次 */
const warnedUnknownSeries = new Set<string>();

// // Retrieve posts and sort them by publication date
async function getRawSortedPosts(): Promise<CollectionEntry<"posts">[]> {
	const localization = getSiteLocalization();
	const rawPosts = await getCollection("posts", ({ data }) => {
		return import.meta.env.PROD ? data.draft !== true : true;
	});
	const allBlogPosts = localization.enabled
		? rawPosts
		: rawPosts.filter((entry) => !isDisabledLocaleDirectoryEntry(entry));

	for (const post of allBlogPosts) validatePublicationMetadata(post);
	const sorted = allBlogPosts.sort(comparePublicationEntries);

	// 系列默认分类（回退链）统一在这里落地：显示与聚合共用同一份「有效 category」。
	// 这里对集合条目 data 的写入是有意为之且幂等的（写入的即解析结果本身，
	// 二次解析不变），因此 permalink 的 %category%、PostMeta 与聚合计数保持一致。
	const seriesCatalogs = new Map<string, Map<string, SeriesEntity>>();
	const seriesCatalog = await getSeriesCatalog(localization.defaultLocale);
	seriesCatalogs.set(localization.defaultLocale, seriesCatalog);
	for (const post of sorted) {
		post.data.tags = [
			...new Set(post.data.tags.map((tag) => tag.trim()).filter(Boolean)),
		];
		const seriesSlug = normaliseSeriesSlug(post.data.series);
		const localeCode = localization.enabled
			? resolveEntryLocaleInfo(post, localization).locale
			: localization.defaultLocale;
		let catalog = seriesCatalogs.get(localeCode);
		if (!catalog) {
			catalog = await getSeriesCatalog(localeCode);
			seriesCatalogs.set(localeCode, catalog);
		}
		const seriesData = seriesSlug ? catalog.get(seriesSlug)?.data : undefined;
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

interface LocalePostSlice {
	all: CollectionEntry<"posts">[];
	listed: CollectionEntry<"posts">[];
	fullNavigation: PostNavigationMaps["full"];
	listedNavigation: PostNavigationMaps["listed"];
}

interface SitePostCatalog {
	localization: ReturnType<typeof getSiteLocalization>;
	all: CollectionEntry<"posts">[];
	listed: CollectionEntry<"posts">[];
	navigation: PostNavigationMaps;
	slices: Map<LocaleName, LocalePostSlice>;
	translationGroups: Map<string, Map<LocaleName, CollectionEntry<"posts">>>;
}

/** 生产构建期间的取数备忘（dev 下不走缓存，见 getSitePostCatalog） */
let siteCatalogPromise: Promise<SitePostCatalog> | null = null;

function slugPathFor(
	localization: SitePostCatalog["localization"],
	locale: LocaleName,
	sitePath: string,
): string {
	return localizedPathFor(localization, locale, sitePath);
}

function collectReservedPaths(
	localization: SitePostCatalog["localization"],
	seriesSlugs: Iterable<string>,
): Set<string> {
	const reserved = new Set<string>();
	const basePaths = [
		"/",
		"/archive/",
		"/tags/",
		"/categories/",
		"/series/",
		"/about/",
		"/rss/",
		"/atom/",
		"/rss.xml",
		"/atom.xml",
		"/llms.txt",
		"/llms-full.txt",
		"/404/",
	];
	const siteWide = [
		"/friends/",
		"/moments/",
		"/anime/",
		"/compass/",
		"/skills/",
		"/projects/",
		"/devices/",
		"/games/",
		"/timeline/",
		"/albums/",
	];
	const locales = localization.enabled
		? localization.locales
		: [localization.locales[0]];
	for (const locale of locales) {
		for (const path of basePaths) {
			reserved.add(
				stripTrailingSlash(localizedPathFor(localization, locale, path)),
			);
		}
		for (const slug of seriesSlugs) {
			reserved.add(
				stripTrailingSlash(
					localizedPathFor(localization, locale, `/series/${slug}/`),
				),
			);
		}
		if (locale.prefix === "/") {
			for (const path of siteWide) reserved.add(stripTrailingSlash(path));
		}
	}
	return reserved;
}

function stripTrailingSlash(path: string): string {
	return path.length > 1 ? path.replace(/\/+$/, "") : path;
}

async function loadSitePostCatalog(): Promise<SitePostCatalog> {
	const all = await getRawSortedPosts();
	const listed = selectListedPosts(all);
	const localization = getSiteLocalization();

	if (!localization.enabled) {
		const fullNavigation = buildPostNavigation(all.map(asNavigationShape));
		const listedNavigation = buildPostNavigation(listed.map(asNavigationShape));
		const slice: LocalePostSlice = {
			all,
			listed,
			fullNavigation,
			listedNavigation,
		};
		return {
			localization,
			all,
			listed,
			navigation: { full: fullNavigation, listed: listedNavigation },
			slices: new Map([[localization.defaultLocale, slice]]),
			translationGroups: new Map(),
		};
	}

	const seriesCatalog = await getSeriesCatalog(localization.defaultLocale);
	const reservedPaths = collectReservedPaths(
		localization,
		seriesCatalog.keys(),
	);

	// Translation groups + validation over every built entry (hidden included,
	// drafts already filtered in production).
	const allGroups = new Map<
		string,
		Map<LocaleName, CollectionEntry<"posts">>
	>();
	const infoByEntry = new Map<
		string,
		ReturnType<typeof resolveEntryLocaleInfo>
	>();
	for (const entry of all) {
		const info = resolveEntryLocaleInfo(entry, localization);
		infoByEntry.set(entry.id, info);
		const explicitKey = entry.data.translationKey?.trim() ?? "";
		let groupKey: string | null = null;
		if (explicitKey) {
			groupKey = `key:${explicitKey}`;
		} else if (info.fromLocaleDir) {
			const relative = info.relativeSourcePath
				.replaceAll("\\", "/")
				.replace(/\.(md|mdx|markdown)$/i, "");
			groupKey = `path:${relative}`;
		}
		if (!groupKey) continue;
		let members = allGroups.get(groupKey);
		if (!members) {
			members = new Map();
			allGroups.set(groupKey, members);
		}
		const existing = members.get(info.locale);
		if (existing) {
			throw new Error(
				`[localization] duplicate translation ${groupKey.startsWith("key:") ? `key "${groupKey.slice(4)}"` : `source path "${groupKey.slice(5)}"`} for locale "${info.locale}": "${existing.filePath ?? existing.id}" and "${entry.filePath ?? entry.id}"`,
			);
		}
		members.set(info.locale, entry);
	}

	// URL uniqueness across every generated post route (default slug, alias,
	// permalink) plus locale-prefix / reserved-route conflicts.
	const routeOwners = new Map<
		string,
		{ entry: CollectionEntry<"posts">; kind: string }
	>();
	const claimRoute = (
		siteRelativePath: string,
		entry: CollectionEntry<"posts">,
		kind: string,
		info: ReturnType<typeof resolveEntryLocaleInfo>,
	): void => {
		const normalised = stripTrailingSlash(siteRelativePath);
		const owner = routeOwners.get(normalised);
		if (owner && owner.entry.id !== entry.id) {
			throw new Error(
				`[localization] URL conflict for "${siteRelativePath}": post "${owner.entry.filePath ?? owner.entry.id}" (${owner.kind}) conflicts with post "${entry.filePath ?? entry.id}" (${kind})`,
			);
		}
		if (!owner) routeOwners.set(normalised, { entry, kind });
		if (reservedPaths.has(normalised)) {
			throw new Error(
				`[localization] URL conflict for "${siteRelativePath}": post "${entry.filePath ?? entry.id}" conflicts with a generated page route`,
			);
		}
		const firstSegment = normalised.replace(/^\/+/, "").split("/")[0] ?? "";
		if (/^\d+$/.test(firstSegment) && !normalised.includes("/", 1)) {
			throw new Error(
				`[localization] URL conflict for "${siteRelativePath}": post "${entry.filePath ?? entry.id}" conflicts with localized home pagination`,
			);
		}
		const localeHit = localization.bySegment.get(firstSegment);
		if (localeHit && localeHit.code !== info.locale) {
			throw new Error(
				`[localization] prefix conflict: post "${entry.filePath ?? entry.id}" (locale "${info.locale}") maps to "${siteRelativePath}", which falls under locale "${localeHit.code}" prefix "${localeHit.prefix}"`,
			);
		}
	};

	for (const entry of all) {
		const info = infoByEntry.get(entry.id);
		if (!info)
			throw new Error(`Missing locale information for post "${entry.id}"`);
		const defaultSlug = getPostDefaultSlug(entry, localization);
		claimRoute(
			slugPathFor(localization, info.locale, `/posts/${defaultSlug}/`),
			entry,
			"default slug",
			info,
		);
		if (entry.data.alias) {
			let alias = entry.data.alias.replace(/^\/+/, "").replace(/\/+$/, "");
			if (alias.startsWith("posts/")) alias = alias.replace(/^posts\//, "");
			if (alias && alias !== defaultSlug) {
				claimRoute(
					slugPathFor(localization, info.locale, `/posts/${alias}/`),
					entry,
					"alias",
					info,
				);
			}
		}
		if (hasCustomPermalink(entry) || permalinkConfig.enable) {
			claimRoute(
				slugPathFor(localization, info.locale, getPermalinkPath(entry)),
				entry,
				"permalink",
				info,
			);
		}
	}

	const slices = new Map<LocaleName, LocalePostSlice>();
	const locales = localization.locales.map((locale) => locale.code);
	for (const code of locales) {
		const localeAll = all.filter(
			(entry) => infoByEntry.get(entry.id)?.locale === code,
		);
		const localeListed = listed.filter(
			(entry) => infoByEntry.get(entry.id)?.locale === code,
		);
		slices.set(code, {
			all: localeAll,
			listed: localeListed,
			fullNavigation: buildPostNavigation(localeAll.map(asNavigationShape)),
			listedNavigation: buildPostNavigation(
				localeListed.map(asNavigationShape),
			),
		});
	}

	const translationGroups = new Map<
		string,
		Map<LocaleName, CollectionEntry<"posts">>
	>();
	const listedIds = new Set(listed.map((entry) => entry.id));
	for (const [key, members] of allGroups) {
		const publicMembers = new Map<LocaleName, CollectionEntry<"posts">>();
		for (const [locale, entry] of members) {
			if (listedIds.has(entry.id)) publicMembers.set(locale, entry);
		}
		if (publicMembers.size > 0) translationGroups.set(key, publicMembers);
	}

	const defaultSlice = slices.get(localization.defaultLocale);
	if (!defaultSlice)
		throw new Error(`Missing post catalog for "${localization.defaultLocale}"`);
	return {
		localization,
		all,
		listed,
		navigation: {
			full: defaultSlice.fullNavigation,
			listed: defaultSlice.listedNavigation,
		},
		slices,
		translationGroups,
	};
}

async function getSitePostCatalog(): Promise<SitePostCatalog> {
	if (import.meta.env.DEV) return loadSitePostCatalog();
	siteCatalogPromise ??= loadSitePostCatalog();
	return siteCatalogPromise;
}

function resolveCatalogLocale(locale?: string): LocaleName | undefined {
	const localization = getSiteLocalization();
	if (!localization.enabled) return undefined;
	if (locale) return resolveLocaleName(locale);
	const active = getCurrentLocaleCode();
	return active ? resolveLocaleName(active) : localization.defaultLocale;
}

/**
 * 构建期文章取数的单一入口。
 *
 * 相邻导航不再原地改写共享 entry 的 `data.next*` / `data.prev*` 字段（同一份 entry 同时喂列表页
 * 与文章页，两条链会互相覆盖），而是按链各算一张映射表，由页面按需取用。
 *
 * 生产构建里备忘化：侧栏标签/分类、统计、订阅源等会反复取数，而集合本身在构建期不变。
 * dev 下刻意不缓存，内容改动才能立刻生效（否则要重启开发服务器）。
 */
export async function getPostCatalog(locale?: string): Promise<PostCatalog> {
	const catalog = await getSitePostCatalog();
	if (!catalog.localization.enabled) {
		return {
			all: catalog.all,
			listed: catalog.listed,
			navigation: catalog.navigation,
		};
	}
	const defaultLocale = catalog.localization.defaultLocale;
	const slice =
		catalog.slices.get(resolveCatalogLocale(locale) ?? defaultLocale) ??
		catalog.slices.get(defaultLocale);
	if (!slice) throw new Error(`Missing post catalog for "${defaultLocale}"`);
	return {
		all: slice.all,
		listed: slice.listed,
		navigation: {
			full: slice.fullNavigation,
			listed: slice.listedNavigation,
		},
	};
}

/** Translation group (listed entries only) for an entry, or null. */
export async function getPostTranslationGroup(
	entry: CollectionEntry<"posts">,
): Promise<Map<LocaleName, CollectionEntry<"posts">> | null> {
	const catalog = await getSitePostCatalog();
	if (!catalog.localization.enabled) return null;
	const localization = catalog.localization;
	const info = resolveEntryLocaleInfo(entry, localization);
	const explicitKey = entry.data.translationKey?.trim() ?? "";
	let groupKey: string | null = null;
	if (explicitKey) {
		groupKey = `key:${explicitKey}`;
	} else if (info.fromLocaleDir) {
		groupKey = `path:${info.relativeSourcePath
			.replaceAll("\\", "/")
			.replace(/\.(md|mdx|markdown)$/i, "")}`;
	}
	if (!groupKey) return null;
	return catalog.translationGroups.get(groupKey) ?? null;
}

/** 列出版文章：首页/归档/系列/标签/分类/RSS/统计等一切对外入口的唯一取数口。 */
export async function getListedPosts(
	locale?: string,
): Promise<CollectionEntry<"posts">[]> {
	return (await getPostCatalog(locale)).listed;
}

export type PostForList = {
	slug: string;
	data: CollectionEntry<"posts">["data"];
	url?: string;
};

/** 列出版的列表投影（正文剥离、附上已解析的规范 URL）。 */
export async function getListedPostsList(
	locale?: string,
): Promise<PostForList[]> {
	const listed = await getListedPosts(locale);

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

export async function getTagSummary(locale?: string): Promise<{
	tags: Tag[];
	totalPosts: number;
}> {
	// 列出版：未列出（hidden）文章不应出现在标签云与归档筛选的计数里
	const listedPosts = await getListedPosts(locale);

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

export async function getTagList(locale?: string): Promise<Tag[]> {
	return (await getTagSummary(locale)).tags;
}

export type Category = {
	name: string;
	count: number;
	url: string;
};

export async function getCategoryList(locale?: string): Promise<Category[]> {
	// 列出版：有效分类已在 getRawSortedPosts 里按同一回退链（显式 category →
	// 系列默认分类 → 未分类）落库，这里不再重复解析，也不会统计未列出文章。
	const listedPosts = await getListedPosts(locale);
	const count: { [key: string]: number } = {};
	listedPosts.forEach((post: { data: { category: string | null } }) => {
		const categoryName = (post.data.category ?? "").trim();
		if (!categoryName) {
			const ucKey = i18n(I18nKey.uncategorized, locale);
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
			url: getCategoryUrl(c, locale),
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

export async function getSortedMoments(locale?: string): Promise<MomentItem[]> {
	const localization = getSiteLocalization();
	const rawEntries = await getCollection("moments", ({ data }) => {
		return import.meta.env.PROD ? data.draft !== true : true;
	});
	let entries = rawEntries;
	if (!localization.enabled) {
		entries = rawEntries.filter(
			(entry) => !isDisabledLocaleDirectoryEntry(entry),
		);
	} else {
		const target = resolveLocaleName(
			locale ?? getCurrentLocaleCode() ?? localization.defaultLocale,
		);
		entries = rawEntries.filter(
			(entry) =>
				resolveEntryLocaleInfo(
					{ id: entry.id, filePath: entry.filePath, data: entry.data },
					localization,
				).locale === target,
		);
	}

	const sorted = entries.sort(comparePublicationEntries);

	// This body is rendered here rather than by Astro, so make sure it gets the
	// same plugin-script extensions (see markdown-extensions.mjs).
	assertMarkdownExtensionsVisible(
		typeof __SHIRONE_MARKDOWN_DIGEST__ === "string"
			? __SHIRONE_MARKDOWN_DIGEST__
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
