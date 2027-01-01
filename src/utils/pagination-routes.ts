import type { CollectionEntry } from "astro:content";
import type { LocaleName } from "@i18n/locale-aliases";
import {
	localizedPathFor,
	type ResolvedLocalization,
} from "@i18n/localization";
import { url } from "./url-utils";

export function pageUrl(
	localization: ResolvedLocalization,
	locale: LocaleName,
	pageNum: number,
): string {
	return url(
		localizedPathFor(
			localization,
			locale,
			pageNum === 1 ? "/" : `/${pageNum}/`,
		),
	);
}

export interface PaginatedPageData {
	data: CollectionEntry<"posts">[];
	start: number;
	end: number;
	size: number;
	total: number;
	currentPage: number;
	lastPage: number;
	url: {
		current: string;
		next: string | undefined;
		prev: string | undefined;
		first: string | undefined;
		last: string | undefined;
	};
}

export interface PaginatedPathEntry {
	pageNum: number;
	page: PaginatedPageData;
}

export function buildPaginatedPaths(
	localization: ResolvedLocalization,
	locale: LocaleName,
	posts: CollectionEntry<"posts">[],
	pageSize: number,
): PaginatedPathEntry[] {
	const lastPage = Math.max(1, Math.ceil(posts.length / pageSize));
	const pages: PaginatedPathEntry[] = [];
	for (let pageNum = 1; pageNum <= lastPage; pageNum += 1) {
		const start = (pageNum - 1) * pageSize;
		const end = Math.min(start + pageSize, posts.length);
		pages.push({
			pageNum,
			page: {
				data: posts.slice(start, end),
				start,
				end: Math.max(start, end - 1),
				size: pageSize,
				total: posts.length,
				currentPage: pageNum,
				lastPage,
				url: {
					current: pageUrl(localization, locale, pageNum),
					next:
						pageNum < lastPage
							? pageUrl(localization, locale, pageNum + 1)
							: undefined,
					prev:
						pageNum > 1
							? pageUrl(localization, locale, pageNum - 1)
							: undefined,
					first: pageNum > 1 ? pageUrl(localization, locale, 1) : undefined,
					last:
						pageNum < lastPage
							? pageUrl(localization, locale, lastPage)
							: undefined,
				},
			},
		});
	}
	return pages;
}
