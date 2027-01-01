import { getSiteLocalization } from "@i18n/current";
import { getPrefixedLocales } from "@i18n/localization";
import {
	CALENDAR_DATA_NAME,
	getCalendarData,
	isCalendarWidgetEnabled,
} from "@utils/calendar-data";
import type { APIRoute, GetStaticPaths } from "astro";

export const getStaticPaths: GetStaticPaths = () => {
	const localization = getSiteLocalization();
	if (!localization.enabled || !isCalendarWidgetEnabled()) return [];
	return getPrefixedLocales(localization).map((locale) => ({
		params: { locale: locale.segment, name: CALENDAR_DATA_NAME },
		props: { locale: locale.code },
	}));
};

export const GET: APIRoute = async ({ params, props }) => {
	if (params.name !== CALENDAR_DATA_NAME || !isCalendarWidgetEnabled()) {
		return new Response("Not Found", { status: 404 });
	}
	const locale = (props as { locale?: string }).locale;
	return new Response(JSON.stringify(await getCalendarData(locale)), {
		headers: { "Content-Type": "application/json; charset=utf-8" },
	});
};
