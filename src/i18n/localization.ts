import type { LocalizationConfig, SiteConfig } from "../types/config.ts";
import {
	LOCALE_NAMES,
	type LocaleName,
	resolveKnownLocaleName,
	resolveLocaleName,
} from "./locale-aliases.ts";

export interface ResolvedLocale {
	/** Dictionary code, e.g. `zh_CN`. */
	code: LocaleName;
	/** BCP 47 tag used by `<html lang>` and `hreflang`, e.g. `zh-CN`. */
	htmlLang: string;
	/** URL prefix with leading and trailing slash, e.g. `/zh/` or `/`. */
	prefix: string;
	/** First prefix path segment without slashes, empty for the root locale. */
	segment: string;
	/** Directory names accepted under `content/posts/` for this locale. */
	dirNames: string[];
	isDefault: boolean;
}

export interface ResolvedLocalization {
	enabled: boolean;
	defaultLocale: LocaleName;
	prefixDefaultLocale: boolean;
	locales: ResolvedLocale[];
	byCode: Map<LocaleName, ResolvedLocale>;
	bySegment: Map<string, ResolvedLocale>;
	/** Configured language directories remembered while localization is off. */
	localeDirs?: ReadonlySet<string>;
	/** Configured directories that belong to the default locale while off. */
	defaultLocaleDirs?: ReadonlySet<string>;
}

const RESERVED_PREFIXES = new Set([
	"archive",
	"categories",
	"tags",
	"series",
	"about",
	"posts",
	"rss",
	"atom",
	"robots.txt",
	"sitemap-index.xml",
	"sitemap-0.xml",
	"llms.txt",
	"llms-full.txt",
	"_astro",
	"pagefind",
	"404",
]);

export function htmlLangForLocale(code: string): string {
	return resolveLocaleName(code).replace("_", "-");
}

function normalizePrefix(value: string, code: string): string {
	if (typeof value !== "string") {
		throw new Error(`[localization] locale "${code}" has a non-string prefix`);
	}
	const trimmed = value.trim();
	if (trimmed === "" || trimmed === "/") return "/";
	const segments = trimmed.split("/").filter(Boolean);
	if (segments.length !== 1) {
		throw new Error(
			`[localization] locale "${code}" has invalid prefix "${value}": expected a single path segment such as "/zh/"`,
		);
	}
	const segment = segments[0];
	if (!/^[A-Za-z0-9][A-Za-z0-9._~-]*$/.test(segment)) {
		throw new Error(
			`[localization] locale "${code}" has invalid prefix "${value}": the prefix may contain only URL-safe characters`,
		);
	}
	if (RESERVED_PREFIXES.has(segment.toLowerCase())) {
		throw new Error(
			`[localization] locale "${code}" prefix "/${segment}/" conflicts with the site-wide route "/${segment}/"`,
		);
	}
	return `/${segment}/`;
}

function dirNamesForLocale(code: LocaleName, segment: string): string[] {
	const names = new Set<string>();
	if (segment) names.add(segment.toLowerCase());
	names.add(code.toLowerCase());
	names.add(code.replace("_", "-").toLowerCase());
	if (code === "zh_CN") names.add("zh");
	return [...names];
}

function configuredLocaleDirs(
	raw: LocalizationConfig | undefined,
	defaultLocale: LocaleName,
): { dirs: Set<string>; defaultDirs: Set<string> } {
	const dirs = new Set<string>();
	const defaultDirs = new Set<string>();
	if (!raw?.locales) return { dirs, defaultDirs };
	for (const [sourceKey, prefixValue] of Object.entries(raw.locales)) {
		const known = resolveKnownLocaleName(sourceKey);
		if (!known) continue;
		const names = dirNamesForLocale(known, "");
		for (const name of names) dirs.add(name);
		if (known === defaultLocale) {
			for (const name of names) defaultDirs.add(name);
		}
		if (typeof prefixValue === "string") {
			const segment = prefixValue.split("/").filter(Boolean)[0];
			if (segment) {
				dirs.add(segment.toLowerCase());
				if (known === defaultLocale) defaultDirs.add(segment.toLowerCase());
			}
		}
	}
	return { dirs, defaultDirs };
}

function disabledLocalization(
	defaultLocale: LocaleName,
	raw?: LocalizationConfig,
): ResolvedLocalization {
	const { dirs, defaultDirs } = configuredLocaleDirs(raw, defaultLocale);
	const defaultDirNames = new Set(dirNamesForLocale(defaultLocale, ""));
	for (const name of defaultDirs) defaultDirNames.add(name);
	const locale: ResolvedLocale = {
		code: defaultLocale,
		htmlLang: defaultLocale.replace("_", "-"),
		prefix: "/",
		segment: "",
		dirNames: [...defaultDirNames],
		isDefault: true,
	};
	return {
		enabled: false,
		defaultLocale,
		prefixDefaultLocale: false,
		locales: [locale],
		byCode: new Map([[defaultLocale, locale]]),
		bySegment: new Map(),
		localeDirs: dirs,
		defaultLocaleDirs: defaultDirs,
	};
}

/**
 * Validate and resolve `siteConfig.localization`.
 *
 * Missing, disabled, or single-locale configurations stay on the legacy
 * monolingual path. Every conflict names both parties in the thrown error.
 */
export function resolveLocalization(
	config: Pick<SiteConfig, "lang" | "localization">,
): ResolvedLocalization {
	const raw: LocalizationConfig | undefined = config.localization;
	const defaultLocale = resolveLocaleName(config.lang);
	if (!raw || raw.enable !== true) {
		return disabledLocalization(defaultLocale, raw);
	}
	const entries = Object.entries(raw.locales ?? {});
	if (entries.length === 0) return disabledLocalization(defaultLocale, raw);

	const seenCodes = new Map<LocaleName, string>();
	const normalized: Array<{
		code: LocaleName;
		prefix: string;
		sourceKey: string;
	}> = [];
	for (const [sourceKey, prefixValue] of entries) {
		const known = resolveKnownLocaleName(sourceKey);
		if (!known) {
			throw new Error(
				`[localization] unknown locale "${sourceKey}" in localization.locales; supported locales: ${LOCALE_NAMES.join(", ")}`,
			);
		}
		const code = known;
		const previous = seenCodes.get(code);
		if (previous !== undefined) {
			throw new Error(
				`[localization] locale "${sourceKey}" conflicts with "${previous}": both resolve to "${code}"`,
			);
		}
		seenCodes.set(code, sourceKey);
		if (typeof prefixValue !== "string") {
			throw new Error(
				`[localization] locale "${sourceKey}" must map to a URL prefix string`,
			);
		}
		normalized.push({
			code,
			prefix: normalizePrefix(prefixValue, sourceKey),
			sourceKey,
		});
	}

	if (normalized.length <= 1) {
		return disabledLocalization(defaultLocale, raw);
	}

	const prefixOwners = new Map<string, string>();
	for (const entry of normalized) {
		const existing = prefixOwners.get(entry.prefix);
		if (existing !== undefined) {
			throw new Error(
				`[localization] locales "${existing}" and "${entry.sourceKey}" both use prefix "${entry.prefix}"`,
			);
		}
		prefixOwners.set(entry.prefix, entry.sourceKey);
	}
	const prefixes = normalized.map((entry) => entry.prefix).sort();
	for (let i = 0; i < prefixes.length; i += 1) {
		for (let j = i + 1; j < prefixes.length; j += 1) {
			if (prefixes[i] === "/") continue;
			if (prefixes[j].startsWith(prefixes[i])) {
				throw new Error(
					`[localization] prefix "${prefixes[i]}" (locale "${prefixOwners.get(prefixes[i])}") conflicts with nested prefix "${prefixes[j]}" (locale "${prefixOwners.get(prefixes[j])}")`,
				);
			}
		}
	}

	const defaultEntry = normalized.find((entry) => entry.code === defaultLocale);
	if (!defaultEntry) {
		throw new Error(
			`[localization] default locale "${defaultLocale}" from siteConfig.lang is missing from localization.locales (configured: ${normalized.map((entry) => entry.code).join(", ")})`,
		);
	}
	const prefixDefaultLocale = raw.prefixDefaultLocale === true;
	if (prefixDefaultLocale && defaultEntry.prefix === "/") {
		throw new Error(
			`[localization] default locale "${defaultLocale}" uses prefix "/" but prefixDefaultLocale is true`,
		);
	}
	if (!prefixDefaultLocale && defaultEntry.prefix !== "/") {
		throw new Error(
			`[localization] default locale "${defaultLocale}" uses prefix "${defaultEntry.prefix}" but prefixDefaultLocale is false`,
		);
	}

	const locales: ResolvedLocale[] = normalized.map((entry) => {
		const segment = entry.prefix === "/" ? "" : entry.prefix.slice(1, -1);
		return {
			code: entry.code,
			htmlLang: htmlLangForLocale(entry.code),
			prefix: entry.prefix,
			segment,
			dirNames: dirNamesForLocale(entry.code, segment),
			isDefault: entry.code === defaultLocale,
		};
	});
	const byCode = new Map(locales.map((locale) => [locale.code, locale]));
	const bySegment = new Map(
		locales
			.filter((locale) => locale.segment)
			.map((locale) => [locale.segment, locale]),
	);
	return {
		enabled: true,
		defaultLocale,
		prefixDefaultLocale,
		locales,
		byCode,
		bySegment,
	};
}

const localizationCache = new WeakMap<object, ResolvedLocalization>();

/** Cached resolution for the active `siteConfig` object. */
export function resolveCachedLocalization(
	config: Pick<SiteConfig, "lang" | "localization">,
): ResolvedLocalization {
	const cached = localizationCache.get(config);
	if (cached) return cached;
	const resolved = resolveLocalization(config);
	localizationCache.set(config, resolved);
	return resolved;
}

export function localeByCode(
	localization: ResolvedLocalization,
	code: string | undefined,
): ResolvedLocale {
	if (code) {
		const normalized = resolveLocaleName(code);
		const hit = localization.byCode.get(normalized);
		if (hit) return hit;
	}
	return localization.byCode.get(localization.defaultLocale) as ResolvedLocale;
}

export function localizedPathFor(
	localization: ResolvedLocalization,
	locale: ResolvedLocale | string | undefined,
	siteRelativePath: string,
): string {
	const resolvedLocale =
		typeof locale === "string" || locale === undefined
			? localeByCode(localization, locale)
			: locale;
	const path = siteRelativePath.startsWith("/")
		? siteRelativePath
		: `/${siteRelativePath}`;
	if (resolvedLocale.prefix === "/") return path;
	if (path === "/") return resolvedLocale.prefix;
	return `${resolvedLocale.prefix}${path.slice(1)}`;
}

export interface PathLocaleMatch {
	locale: ResolvedLocale;
	rest: string;
	matchedPrefix: boolean;
}

/**
 * Match a site-relative pathname (base already stripped) against configured
 * locale prefixes. Returns the default locale when nothing matches.
 */
export function matchLocalePrefix(
	localization: ResolvedLocalization,
	pathname: string,
): PathLocaleMatch {
	const normalized = pathname.startsWith("/") ? pathname : `/${pathname}`;
	if (localization.enabled) {
		// Longest prefix first; nested prefixes are rejected by validation, this
		// keeps the helper safe for hand-built objects in tests.
		const sorted = [...localization.locales]
			.filter((locale) => locale.prefix !== "/")
			.sort((a, b) => b.prefix.length - a.prefix.length);
		for (const locale of sorted) {
			if (
				normalized === locale.prefix.slice(0, -1) ||
				normalized.startsWith(locale.prefix)
			) {
				const rest = normalized.slice(locale.prefix.length - 1) || "/";
				return {
					locale,
					rest: rest.startsWith("/") ? rest : `/${rest}`,
					matchedPrefix: true,
				};
			}
		}
	}
	const defaultLocale =
		localization.byCode.get(localization.defaultLocale) ??
		localization.locales[0];
	return { locale: defaultLocale, rest: normalized, matchedPrefix: false };
}

export function stripBasePath(
	pathname: string,
	base: string | undefined,
): string {
	const baseSegments = (base ?? "/").split("/").filter(Boolean);
	if (baseSegments.length === 0) return pathname;
	const normalizedBase = `/${baseSegments.join("/")}`;
	if (pathname === normalizedBase) return "/";
	if (pathname.startsWith(`${normalizedBase}/`)) {
		return pathname.slice(normalizedBase.length) || "/";
	}
	return pathname;
}

export function getPrefixedLocales(
	localization: ResolvedLocalization,
): ResolvedLocale[] {
	if (!localization.enabled) return [];
	return localization.locales.filter((locale) => locale.segment !== "");
}

export function getRootRedirectPath(
	localization: ResolvedLocalization,
	siteRelativePath: string,
): string | undefined {
	if (!localization.enabled || !localization.prefixDefaultLocale) {
		return undefined;
	}
	return localizedPathFor(
		localization,
		localization.defaultLocale,
		siteRelativePath,
	);
}
