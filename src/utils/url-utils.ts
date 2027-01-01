import { permalinkConfig } from "../config/permalinkConfig.ts";
import {
	getPostDefaultSlug,
	resolveEntryLocaleInfo,
} from "../i18n/content-locale.ts";
import { getActiveLocaleCode, getSiteLocalization } from "../i18n/current.ts";
import type I18nKey from "../i18n/i18nKey.ts";
import { localizedPathFor } from "../i18n/localization.ts";
import { i18n } from "../i18n/translation.ts";
import {
	getPermalinkPath,
	hasCustomPermalink,
	type PostLikeForPermalink,
} from "./permalink-utils.ts";

function postLocalePath(locale: string | undefined, sitePath: string): string {
	const localization = getSiteLocalization();
	const resolved = localization.enabled
		? (locale ?? getActiveLocaleCode())
		: localization.defaultLocale;
	return localizedPathFor(localization, resolved, sitePath);
}

export function localizedPath(path: string, locale?: string): string {
	return postLocalePath(locale, path);
}

export function localizedUrl(path: string, locale?: string): string {
	return url(postLocalePath(locale, path));
}

/**
 * 移除文件扩展名（.md, .mdx, .markdown）
 */
export function removeFileExtension(id: string): string {
	return id.replace(/\.(md|mdx|markdown)$/i, "");
}

export function pathsEqual(path1: string, path2: string): boolean {
	const normalizedPath1 = path1.replace(/^\/|\/$/g, "").toLowerCase();
	const normalizedPath2 = path2.replace(/^\/|\/$/g, "").toLowerCase();
	return normalizedPath1 === normalizedPath2;
}

function joinUrl(...parts: string[]): string {
	const joined = parts.join("/");
	return joined.replace(/\/+/g, "/");
}

export function getPostUrlBySlug(slug: string, locale?: string): string {
	const info = resolveEntryLocaleInfo({ id: slug });
	let slugWithoutExt = removeFileExtension(info.relativeId)
		.replace(/^\/+/, "")
		.replace(/\/+$/, "");
	if (slugWithoutExt.startsWith("posts/")) {
		slugWithoutExt = slugWithoutExt.replace(/^posts\//, "");
	}
	return url(
		postLocalePath(locale ?? info.locale, `/posts/${slugWithoutExt}/`),
	);
}

export function getPostUrlByAlias(alias: string, locale?: string): string {
	let cleanAlias = alias.replace(/^\/+/, "").replace(/\/+$/, "");
	if (cleanAlias.startsWith("posts/")) {
		cleanAlias = cleanAlias.replace(/^posts\//, "");
	}
	return url(postLocalePath(locale, `/posts/${cleanAlias}/`));
}

export function getPostUrl(
	post:
		| PostLikeForPermalink
		| {
				id?: string;
				slug?: string;
				url?: string;
				data?: {
					alias?: string;
					permalink?: string;
					published?: Date;
					publishedAt?: Date;
					category?: string | null;
					draft?: boolean;
					lang?: string;
					translationKey?: string;
				};
		  },
): string {
	if ("url" in post && typeof post.url === "string" && post.url.length > 0) {
		return post.url;
	}

	const entryLike = {
		id:
			(post as { id?: string; slug?: string }).id ??
			(post as { id?: string; slug?: string }).slug ??
			"",
		filePath: (post as { filePath?: string }).filePath,
		data: post.data,
	};
	const info = resolveEntryLocaleInfo(entryLike);

	if (hasCustomPermalink(post) || permalinkConfig.enable) {
		return url(
			postLocalePath(
				info.locale,
				getPermalinkPath(post as PostLikeForPermalink),
			),
		);
	}

	if (post.data?.alias && post.data.alias.trim().length > 0) {
		return getPostUrlByAlias(post.data.alias, info.locale);
	}

	const defaultSlug = getPostDefaultSlug(entryLike);
	return url(postLocalePath(info.locale, `/posts/${defaultSlug}/`));
}

export function getTagUrl(tag: string, locale?: string): string {
	if (!tag) return localizedUrl("/archive/", locale);
	return localizedUrl(
		`/archive/?tag=${encodeURIComponent(tag.trim())}`,
		locale,
	);
}

export function getCategoryUrl(
	category: string | null,
	locale?: string,
): string {
	if (
		!category ||
		category.trim() === "" ||
		category.trim().toLowerCase() ===
			i18n("uncategorized" as I18nKey, locale).toLowerCase()
	)
		return localizedUrl("/archive/?uncategorized=true", locale);
	return localizedUrl(
		`/archive/?category=${encodeURIComponent(category.trim())}`,
		locale,
	);
}

export function getSeriesUrl(series: string, locale?: string): string {
	if (!series?.trim()) return localizedUrl("/series/", locale);
	return localizedUrl(`/series/${encodeURIComponent(series.trim())}/`, locale);
}

export function getDir(path: string): string {
	const lastSlashIndex = path.lastIndexOf("/");
	if (lastSlashIndex < 0) {
		return "/";
	}
	return path.substring(0, lastSlashIndex + 1);
}

export function url(path: string, baseUrlOverride?: string): string {
	if (!path) {
		return baseUrlOverride ?? import.meta.env?.BASE_URL ?? "/";
	}
	if (
		path.startsWith("http://") ||
		path.startsWith("https://") ||
		path.startsWith("data:") ||
		path.startsWith("#") ||
		path.startsWith("mailto:") ||
		path.startsWith("tel:") ||
		path.startsWith("javascript:")
	) {
		return path;
	}
	const baseUrl = baseUrlOverride ?? import.meta.env?.BASE_URL ?? "/";
	const normalizedBase = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
	const normalizedPath = path.startsWith("/") ? path : `/${path}`;

	if (
		normalizedBase !== "/" &&
		(normalizedPath === baseUrl || normalizedPath.startsWith(normalizedBase))
	) {
		return normalizedPath;
	}
	return joinUrl("", baseUrl, path);
}

/**
 * 将相对路径或绝对路径解析为完整的绝对 URL（附带域名与 base 路径）。
 * 针对已包含协议的外部 URL 或 Data URL 原样返回；
 * 若未提供 baseOrigin 则回退为带 base 的相对路径。
 */
export function toAbsoluteUrl(
	path: string,
	baseOrigin?: string | URL,
	baseUrlOverride?: string,
): string {
	if (!path) return "";
	if (
		path.startsWith("http://") ||
		path.startsWith("https://") ||
		path.startsWith("data:")
	) {
		return path;
	}
	const pathWithBase = url(path, baseUrlOverride);
	if (!baseOrigin) return pathWithBase;
	try {
		return new URL(pathWithBase, baseOrigin).href;
	} catch {
		return pathWithBase;
	}
}
