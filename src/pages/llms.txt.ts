import { rootEndpointLocale } from "@utils/endpoint-localization";
import { llmsTxtResponse } from "@utils/llms-endpoints";
import type { APIContext, APIRoute } from "astro";

export const GET: APIRoute = async (context: APIContext) => {
	const { localization, localeDef, redirect } = rootEndpointLocale("/llms.txt");
	if (redirect) {
		return new Response(null, { status: 301, headers: { Location: redirect } });
	}
	return llmsTxtResponse(context, localization, localeDef);
};
