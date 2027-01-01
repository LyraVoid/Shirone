import { getSiteLocalization } from "@i18n/current";
import { getPrefixedLocales } from "@i18n/localization";
import { prefixedEndpointLocale } from "@utils/endpoint-localization";
import { llmsFullTxtResponse } from "@utils/llms-endpoints";
import type { APIContext, APIRoute, GetStaticPaths } from "astro";

export const getStaticPaths: GetStaticPaths = () => {
	const localization = getSiteLocalization();
	if (!localization.enabled) return [];
	return getPrefixedLocales(localization).map((locale) => ({
		params: { locale: locale.segment },
		props: { locale: locale.code },
	}));
};

export const GET: APIRoute = async (context: APIContext) => {
	const { localization, localeDef } = prefixedEndpointLocale(context.params);
	return llmsFullTxtResponse(context, localization, localeDef);
};
