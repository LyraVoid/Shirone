import { getSiteLocalization } from "@i18n/current";
import type { LocaleName } from "@i18n/locale-aliases";
import { getListedPosts } from "./content-utils";
import { normaliseSeriesSlug } from "./series-utils";

/** Locales in which the series detail page actually has members (real page). */
export async function getSeriesAvailableLocales(
	slug: string,
): Promise<LocaleName[]> {
	const localization = getSiteLocalization();
	if (!localization.enabled) return [localization.defaultLocale];
	const result: LocaleName[] = [];
	for (const locale of localization.locales) {
		const posts = await getListedPosts(locale.code);
		if (posts.some((post) => normaliseSeriesSlug(post.data.series) === slug)) {
			result.push(locale.code);
		}
	}
	return result;
}

export async function getSeriesSlugsForLocale(
	locale: string,
	catalogSlugs: Iterable<string>,
): Promise<string[]> {
	const localization = getSiteLocalization();
	if (!localization.enabled) return [...catalogSlugs];
	const posts = await getListedPosts(locale);
	const present = new Set(
		posts.map((post) => normaliseSeriesSlug(post.data.series)).filter(Boolean),
	);
	return [...catalogSlugs].filter((slug) => present.has(slug));
}
