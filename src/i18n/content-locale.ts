import { siteConfig } from "../config/siteConfig.ts";
import { type LocaleName, resolveKnownLocaleName } from "./locale-aliases.ts";
import {
	localeByCode,
	matchLocalePrefix,
	type ResolvedLocalization,
	resolveCachedLocalization,
	stripBasePath,
} from "./localization.ts";

export interface LocalizedPostSource {
	id: string;
	filePath?: string;
	data?: {
		lang?: string;
		translationKey?: string;
		[key: string]: unknown;
	};
}

export interface EntryLocaleInfo {
	locale: LocaleName;
	/** Entry id with the locale directory segment removed (or the original id). */
	relativeId: string;
	/** Source path relative to the language directory, used for auto-linking. */
	relativeSourcePath: string;
	/** Whether the entry lives inside a configured language directory. */
	fromLocaleDir: boolean;
	/** The matched directory segment, if any. */
	dirSegment: string | null;
	/** Resolved locale directory name for this locale (e.g. `zh` or `en`). */
	dirName: string;
}

export function localeDirName(
	localization: ResolvedLocalization,
	locale: LocaleName,
): string {
	const def = localeByCode(localization, locale);
	return def.segment || def.code;
}

function sourcePathFromEntry(entry: LocalizedPostSource): string {
	const filePath = entry.filePath?.replaceAll("\\", "/");
	if (filePath) {
		const marker = "/posts/";
		const index = filePath.lastIndexOf(marker);
		if (index !== -1) return filePath.slice(index + marker.length);
	}
	return entry.id.replaceAll("\\", "/");
}

function matchLocaleDir(
	localization: ResolvedLocalization,
	segment: string,
): ResolvedLocalization["locales"][number] | null {
	const lower = segment.toLowerCase();
	for (const locale of localization.locales) {
		if (locale.dirNames.includes(lower)) return locale;
	}
	return null;
}

function strictLocaleFromLang(
	localization: ResolvedLocalization,
	lang: string,
	fileLabel: string,
): LocaleName {
	const known = resolveKnownLocaleName(lang);
	if (!known) {
		throw new Error(
			`[localization] post "${fileLabel}" declares unsupported lang "${lang}"; configured locales: ${localization.locales.map((locale) => locale.code).join(", ")}`,
		);
	}
	if (!localization.byCode.has(known)) {
		throw new Error(
			`[localization] post "${fileLabel}" declares unsupported lang "${lang}"; configured locales: ${localization.locales.map((locale) => locale.code).join(", ")}`,
		);
	}
	return known;
}

export function resolveEntryLocaleInfo(
	entry: LocalizedPostSource,
	localization: ResolvedLocalization = resolveCachedLocalization(siteConfig),
): EntryLocaleInfo {
	const fileLabel = entry.filePath ?? entry.id;
	const sourcePath = sourcePathFromEntry(entry);
	const firstSegment = entry.id.split("/")[0] ?? "";
	const dirLocale = matchLocaleDir(localization, firstSegment);
	const dirMatched =
		dirLocale !== null && entry.id.includes("/") ? dirLocale : null;

	if (!localization.enabled) {
		const defaultCode = localization.defaultLocale;
		const defaultDirs = localization.defaultLocaleDirs;
		const defaultDirMatched = Boolean(
			entry.id.includes("/") && defaultDirs?.has(firstSegment.toLowerCase()),
		);
		const sourceSegments = sourcePath.split("/");
		const relativeSourcePath =
			defaultDirMatched &&
			sourceSegments.length > 1 &&
			defaultDirs?.has(sourceSegments[0].toLowerCase())
				? sourceSegments.slice(1).join("/")
				: sourcePath;
		return {
			locale: defaultCode,
			relativeId: defaultDirMatched
				? entry.id.slice(firstSegment.length + 1)
				: entry.id,
			relativeSourcePath,
			fromLocaleDir: defaultDirMatched,
			dirSegment: defaultDirMatched ? firstSegment : null,
			dirName: localeDirName(localization, defaultCode),
		};
	}

	const declaredLang = entry.data?.lang?.trim() ?? "";
	let locale: LocaleName;
	if (dirMatched) {
		locale = dirMatched.code;
		if (declaredLang) {
			const langLocale = strictLocaleFromLang(
				localization,
				declaredLang,
				fileLabel,
			);
			if (langLocale !== dirMatched.code) {
				throw new Error(
					`[localization] post "${fileLabel}" is in language directory "${firstSegment}" (locale "${dirMatched.code}") but declares lang "${declaredLang}" (locale "${langLocale}")`,
				);
			}
		}
	} else if (declaredLang) {
		locale = strictLocaleFromLang(localization, declaredLang, fileLabel);
	} else {
		locale = localization.defaultLocale;
	}

	const relativeSourceSegments = sourcePath.split("/");
	let relativeSourcePath = sourcePath;
	if (
		dirMatched &&
		relativeSourceSegments.length > 1 &&
		matchLocaleDir(localization, relativeSourceSegments[0]) === dirMatched
	) {
		relativeSourcePath = relativeSourceSegments.slice(1).join("/");
	}
	const relativeId = dirMatched
		? entry.id.slice(firstSegment.length + 1)
		: entry.id;

	return {
		locale,
		relativeId,
		relativeSourcePath,
		fromLocaleDir: dirMatched !== null,
		dirSegment: dirMatched ? firstSegment : null,
		dirName: localeDirName(localization, locale),
	};
}

export function getPostDefaultSlug(
	entry: LocalizedPostSource,
	localization?: ResolvedLocalization,
): string {
	const info = resolveEntryLocaleInfo(entry, localization);
	return info.relativeId.replace(/\.(md|mdx|markdown)$/i, "");
}

export function getPostLocaleCode(entry: LocalizedPostSource): LocaleName {
	return resolveEntryLocaleInfo(entry).locale;
}

/** URL prefix/locale detection for a request pathname. */
export function resolveRequestLocale(pathname: string): {
	localization: ResolvedLocalization;
	locale: LocaleName;
	rest: string;
} {
	const localization = resolveCachedLocalization(siteConfig);
	const relative = stripBasePath(pathname, siteConfig.base ?? "/");
	const match = matchLocalePrefix(localization, relative);
	return { localization, locale: match.locale.code, rest: match.rest };
}

/**
 * Whether an entry belongs to a configured locale directory while
 * localization is disabled. Disabled builds keep legacy single-language
 * routes and must not surface translated content directories.
 */
export function isDisabledLocaleDirectoryEntry(
	entry: LocalizedPostSource,
	localization: ResolvedLocalization = resolveCachedLocalization(siteConfig),
): boolean {
	if (localization.enabled) return false;
	const slash = entry.id.indexOf("/");
	if (slash === -1) return false;
	const first = entry.id.slice(0, slash).toLowerCase();
	if (localization.defaultLocaleDirs?.has(first)) return false;
	return Boolean(localization.localeDirs?.has(first));
}
