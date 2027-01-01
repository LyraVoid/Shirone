import { AsyncLocalStorage } from "node:async_hooks";

export interface LocaleContext {
	/** Canonical dictionary code, e.g. `zh_CN`. */
	locale: string;
	/** BCP 47 tag for `<html lang>`, e.g. `zh-CN`. */
	htmlLang?: string;
}

const storage = new AsyncLocalStorage<LocaleContext>();

export function runWithLocaleContext<T>(
	context: LocaleContext,
	callback: () => T,
): T {
	return storage.run(context, callback);
}

export function getLocaleContext(): LocaleContext | undefined {
	return storage.getStore();
}

export function getCurrentLocaleCode(): string | undefined {
	return storage.getStore()?.locale;
}
