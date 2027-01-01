/**
 * Narrow `src/i18n/active-locale.ts` to the configured language(s) in builds.
 *
 * Monolingual builds keep only the site dictionary (about 15 KB instead of
 * about 155 KB before compression). When localization is enabled, only the
 * dictionaries listed in `siteConfig.localization.locales` are bundled.
 * Build only: the dev server keeps the general module, so editing
 * `siteConfig.lang` or the locale list there does not need a restart.
 */

import { join } from "node:path";
import type { Plugin } from "vite";
import { en } from "../../i18n/languages/en.ts";
import {
	type LocaleName,
	resolveLocaleName,
} from "../../i18n/locale-aliases.ts";
import { getTranslation } from "../../i18n/locales.ts";
import { normalisePath } from "../resolve/paths.ts";
import type { ResolvedShironePaths } from "../types.ts";

function missingFallback(locales: readonly LocaleName[]): string {
	const fallback: Record<string, string> = {};
	for (const locale of locales) {
		const translation = getTranslation(locale);
		for (const [key, value] of Object.entries(en)) {
			if (
				typeof translation[key as keyof typeof translation] !== "string" &&
				fallback[key] === undefined
			) {
				fallback[key] = value;
			}
		}
	}
	return JSON.stringify(fallback);
}

export function shironeActiveLocale(
	paths: ResolvedShironePaths,
	/** `siteConfig.lang` as the integration loaded it. */
	lang: string | undefined,
	/** Enabled dictionaries for multilingual builds, if any. */
	enabledLocales?: readonly string[],
): Plugin {
	const target = normalisePath(
		join(paths.packageSrc, "i18n", "active-locale.ts"),
	);
	const locale = resolveLocaleName(lang);
	const multilingual = (enabledLocales?.length ?? 0) > 1;
	const locales = multilingual
		? ([
				...new Set(enabledLocales!.map((code) => resolveLocaleName(code))),
			] as LocaleName[])
		: [locale];
	const fallback = missingFallback(locales);

	return {
		name: "shirone:active-locale",
		enforce: "pre",
		apply: "build",
		load(id) {
			const queryStart = id.indexOf("?");
			const path = queryStart === -1 ? id : id.slice(0, queryStart);
			if (normalisePath(path) !== target) return null;
			if (!multilingual) {
				// A relative specifier, so it resolves from the replaced file and
				// passes through the override system like any other theme import.
				return (
					`import { ${locale} } from "./languages/${locale}.ts";\n` +
					`export function getActiveTranslation() {\n\treturn ${locale};\n}\n` +
					`export function getTranslationForLocale() {\n\treturn ${locale};\n}\n` +
					`const fallback = ${fallback};\n` +
					"export function getFallbackTranslation(key) {\n\treturn Object.hasOwn(fallback, key) ? fallback[key] : key;\n}\n"
				);
			}
			const imports = locales
				.map((name) => `import { ${name} } from "./languages/${name}.ts";\n`)
				.join("");
			const map = locales.map((name) => `${name}: ${name}`).join(", ");
			return (
				`${imports}` +
				`const dictionaries = { ${map} };\n` +
				`const defaultLocale = ${JSON.stringify(locale)};\n` +
				"export function getTranslationForLocale(code) {\n" +
				"\treturn dictionaries[code] ?? dictionaries[defaultLocale];\n}\n" +
				"export function getActiveTranslation() {\n" +
				"\treturn dictionaries[defaultLocale];\n}\n" +
				`const fallback = ${fallback};\n` +
				"export function getFallbackTranslation(key) {\n\treturn Object.hasOwn(fallback, key) ? fallback[key] : key;\n}\n"
			);
		},
	};
}
