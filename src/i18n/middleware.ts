import { siteConfig } from "../config/siteConfig.ts";
import { runWithLocaleContext } from "./locale-context.ts";
import {
	matchLocalePrefix,
	resolveLocalization,
	stripBasePath,
} from "./localization.ts";
import { createTranslator } from "./translation.ts";

export async function onRequest(
	context: {
		url: URL;
		locals: Record<string, unknown>;
	},
	next: () => Promise<Response>,
): Promise<Response> {
	const localization = resolveLocalization(siteConfig);
	if (!localization.enabled) return next();
	const relative = stripBasePath(context.url.pathname, siteConfig.base ?? "/");
	const { locale } = matchLocalePrefix(localization, relative);
	context.locals.locale = locale.code;
	context.locals.htmlLang = locale.htmlLang;
	context.locals.t = createTranslator(locale.code);
	context.locals.localizationEnabled = true;
	return runWithLocaleContext(
		{ locale: locale.code, htmlLang: locale.htmlLang },
		() => next(),
	);
}
