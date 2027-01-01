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

const CLIENT_DICTIONARY_SOURCE = `function readDictionary(){
	if (typeof document === "undefined") return null;
	const node = document.querySelector("script[data-i18n-dictionary]");
	if (!node) return null;
	return node;
}
let cachedNode = null;
let cachedData = null;
function currentData(){
	const node = readDictionary();
	if (!node) return null;
	if (node !== cachedNode) {
		cachedNode = node;
		try {
			cachedData = JSON.parse(node.textContent || "{}");
		} catch {
			cachedData = null;
		}
	}
	return cachedData;
}
export function getActiveTranslation(){
	return currentData()?.translation || {};
}
export function getTranslationForLocale(){
	return currentData()?.translation || {};
}
export function getFallbackTranslation(key){
	const fallback = currentData()?.fallback;
	return fallback && Object.hasOwn(fallback, key) ? fallback[key] : key;
}
`;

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
		load(id, options) {
			const queryStart = id.indexOf("?");
			const path = queryStart === -1 ? id : id.slice(0, queryStart);
			if (normalisePath(path) !== target) return null;
			const environmentName = (
				this as unknown as {
					environment?: { name?: string };
				}
			).environment?.name;
			const isClient =
				environmentName === "client" ||
				(environmentName === undefined && options?.ssr === false);
			if (isClient) return CLIENT_DICTIONARY_SOURCE;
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
