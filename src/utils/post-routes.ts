import type { CollectionEntry } from "astro:content";
import { getPostDefaultSlug } from "@i18n/content-locale";
import { getSiteLocalization } from "@i18n/current";
import type { LocaleName } from "@i18n/locale-aliases";
import { discoverArticles } from "@utils/article-discovery";
import { getPublishedInstant } from "@utils/content-date";
import {
	getPostCatalog,
	getSeriesCatalog,
	type PostForList,
} from "@utils/content-utils";
import {
	generatePermalinkSlug,
	hasCustomPermalink,
} from "@utils/permalink-utils";
import {
	isHiddenPost,
	navigationForPost,
	type PostNavigation,
	preferSeriesNavigation,
} from "@utils/post-visibility";
import {
	buildSeriesContexts,
	type SeriesPostContext,
	toSeriesNavigation,
} from "@utils/series-utils";
import { getPostUrl, getPostUrlBySlug } from "@utils/url-utils";
import {
	articleConfig,
	resolveArticleDiscoveryOptions,
	seriesConfig,
} from "@/config";
import { permalinkConfig } from "@/config/permalinkConfig";

export interface PostRouteProps {
	[key: string]: unknown;
	entry: CollectionEntry<"posts">;
	locale: LocaleName;
	navigation: PostNavigation;
	discovery: { related: PostForList[]; random: PostForList[] };
	series: SeriesPostContext | null;
}

async function buildRoutePropsForEntries(
	entries: CollectionEntry<"posts">[],
	listed: CollectionEntry<"posts">[],
	navigation: Awaited<ReturnType<typeof getPostCatalog>>["navigation"],
	locale: LocaleName,
): Promise<Map<string, PostRouteProps>> {
	const seriesCatalog = seriesConfig.enable
		? await getSeriesCatalog(locale)
		: null;
	const buildContexts = (
		source: CollectionEntry<"posts">[],
	): Map<string, SeriesPostContext> =>
		seriesCatalog
			? buildSeriesContexts({
					catalog: seriesCatalog,
					posts: source.map((entry) => ({
						slug: entry.id,
						title: entry.data.title,
						published: getPublishedInstant(entry.data),
						series: entry.data.series,
						seriesOrder: entry.data.seriesOrder,
						url: getPostUrl(entry),
					})),
				})
			: new Map<string, SeriesPostContext>();
	const seriesContextsFull = buildContexts(entries);
	const seriesContextsListed = buildContexts(listed);
	const discoveryCandidates = listed.map((entry) => ({
		slug: entry.id,
		data: entry.data,
	}));
	const discoveryOptions = resolveArticleDiscoveryOptions(articleConfig);
	const propsById = new Map<string, PostRouteProps>();
	for (const entry of entries) {
		const discovery = discoveryOptions
			? discoverArticles(
					{ slug: entry.id, data: entry.data },
					discoveryCandidates,
					discoveryOptions.relatedCount,
					discoveryOptions.randomCount,
				)
			: { related: [], random: [] };
		const postNavigation = navigationForPost(entry, navigation);
		const series =
			(isHiddenPost(entry) ? seriesContextsFull : seriesContextsListed).get(
				entry.id,
			) ?? null;
		const resolvedNavigation = preferSeriesNavigation(
			postNavigation,
			toSeriesNavigation(series, (slug) => getPostUrlBySlug(slug, locale)),
		);
		propsById.set(entry.id, {
			entry,
			locale,
			navigation: resolvedNavigation,
			discovery,
			series,
		});
	}
	return propsById;
}

export async function buildPostSlugPaths(
	localeArg?: string,
): Promise<Array<{ params: { slug: string }; props: PostRouteProps }>> {
	const localization = getSiteLocalization();
	const locale = localization.enabled
		? (localeArg ?? localization.defaultLocale)
		: localization.defaultLocale;
	const { all, listed, navigation } = await getPostCatalog(
		localization.enabled ? locale : undefined,
	);
	const propsById = await buildRoutePropsForEntries(
		all,
		listed,
		navigation,
		locale as LocaleName,
	);
	const paths: Array<{ params: { slug: string }; props: PostRouteProps }> = [];
	for (const entry of all) {
		const props = propsById.get(entry.id);
		if (!props) throw new Error(`Missing route props for post "${entry.id}"`);
		const defaultSlug = getPostDefaultSlug(entry);
		paths.push({ params: { slug: defaultSlug }, props });
		if (entry.data.alias) {
			let alias = entry.data.alias.replace(/^\/+/, "").replace(/\/+$/, "");
			if (alias.startsWith("posts/")) {
				alias = alias.replace(/^posts\//, "");
			}
			if (alias && alias !== defaultSlug) {
				paths.push({ params: { slug: alias }, props });
			}
		}
	}
	return paths;
}

export async function buildPermalinkPaths(): Promise<
	Array<{ params: { permalink: string }; props: PostRouteProps }>
> {
	const localization = getSiteLocalization();
	const locales = localization.enabled
		? localization.locales
		: [localization.locales[0]];
	const paths: Array<{ params: { permalink: string }; props: PostRouteProps }> =
		[];
	for (const localeDef of locales) {
		const { all, listed, navigation } = await getPostCatalog(
			localization.enabled ? localeDef.code : undefined,
		);
		const propsById = await buildRoutePropsForEntries(
			all,
			listed,
			navigation,
			localeDef.code,
		);
		for (const entry of all) {
			if (!(hasCustomPermalink(entry) || permalinkConfig.enable)) continue;
			const props = propsById.get(entry.id);
			if (!props) throw new Error(`Missing route props for post "${entry.id}"`);
			const slug = generatePermalinkSlug(entry);
			const permalink = localeDef.segment
				? `${localeDef.segment}/${slug}`
				: slug;
			paths.push({
				params: { permalink },
				props,
			});
		}
	}
	return paths;
}
