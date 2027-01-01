import { resolveLocaleName } from "./locale-aliases.ts";

export interface LocaleContext {
	locale: string;
	htmlLang?: string;
}

export function runWithLocaleContext<T>(
	_context: LocaleContext,
	callback: () => T,
): T {
	return callback();
}

export function getLocaleContext(): LocaleContext | undefined {
	if (typeof document === "undefined") return undefined;
	const lang = document.documentElement.lang;
	if (!lang) return undefined;
	return {
		locale: resolveLocaleName(lang.replaceAll("-", "_")),
		htmlLang: lang,
	};
}

export function getCurrentLocaleCode(): string | undefined {
	return getLocaleContext()?.locale;
}
