import type {
	MomentsConfig,
	MomentsProvider,
	ResolvedMemosMomentsOptions,
} from "../types/momentsConfig.ts";
import { withUserConfig } from "../utils/config-overlay.ts";

/**
 * 动态页配置单一真源。
 * 遵循「零额外负担」原则：默认仅使用构建期本地动态（provider: "local"），
 * 不产生任何外部网络请求，也不会加载远端适配器代码。
 *
 * 三种数据源模式（provider）：
 * 1. "local"（默认）：仅展示 `src/content/moments/` 本地动态；
 * 2. "memos"：客户端按需拉取 Memos 公开 API（失败可按 `fallbackToLocal` 回退本地）；
 * 3. "mixed"：首屏立即展示本地动态，后台拉取 Memos 并与本地条目按置顶 + 时间合并排序。
 */
export const momentsConfig: MomentsConfig = withUserConfig("moments", {
	enable: true,
	title: "$t:moments",
	description: "$t:momentsBanner",
	provider: "local",
	memos: {
		apiUrl: "",
		assetBaseUrl: "",
		pageSize: 50,
		filter: "",
		fallbackToLocal: true,
	},
});

const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 200;
const SENSITIVE_QUERY_KEY =
	/^(?:access_?token|token|secret|password|passwd|api_?key|key)$/i;

function parseHttpUrl(value: string | undefined): URL | null {
	const trimmed = value?.trim();
	if (!trimmed) return null;
	try {
		const parsed = new URL(trimmed);
		if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
			return null;
		}
		return parsed;
	} catch {
		return null;
	}
}

/**
 * 运行时拉取在浏览器执行，apiUrl 会随 island props 序列化进 HTML。
 * 拒绝内嵌 basic auth 或凭据类查询参数，防止把私密 token 发布给所有访客。
 */
function hasEmbeddedCredentials(url: URL): boolean {
	if (url.username || url.password) return true;
	for (const key of url.searchParams.keys()) {
		if (SENSITIVE_QUERY_KEY.test(key)) return true;
	}
	return false;
}

/** 从 apiUrl 推导资源基地址：同时剥离 26.x 的 /api/memos 与 0.30/0.31 的 /api/v1/memos */
function deriveAssetBase(apiUrl: URL): string {
	const path = apiUrl.pathname.replace(/\/api(?:\/v1)?\/memos\/?$/, "");
	return `${apiUrl.origin}${path}`.replace(/\/$/, "");
}

/**
 * 解析并校验 Memos 远端拉取参数。
 * 未开启页面、provider 为 local 或 apiUrl 缺失/非法时返回 null（完全短路为零额外负担的本地模式）。
 */
export function resolveMomentsMemosOptions(
	config: MomentsConfig,
): ResolvedMemosMomentsOptions | null {
	if (!config.enable) return null;

	const provider: MomentsProvider = config.provider ?? "local";
	if (provider !== "memos" && provider !== "mixed") return null;

	const memos = config.memos;
	const parsedApi = parseHttpUrl(memos?.apiUrl);
	if (!parsedApi || hasEmbeddedCredentials(parsedApi)) return null;

	const rawAssetBase = memos?.assetBaseUrl?.trim() ?? "";
	let assetBaseUrl = "";
	if (rawAssetBase) {
		const parsedAssetBase = parseHttpUrl(rawAssetBase);
		assetBaseUrl =
			parsedAssetBase && !hasEmbeddedCredentials(parsedAssetBase)
				? `${parsedAssetBase.origin}${parsedAssetBase.pathname}`.replace(
						/\/$/,
						"",
					)
				: "";
	} else {
		assetBaseUrl = deriveAssetBase(parsedApi);
	}

	const rawPageSize = memos?.pageSize;
	const pageSize =
		typeof rawPageSize === "number" && Number.isFinite(rawPageSize)
			? Math.min(MAX_PAGE_SIZE, Math.max(1, Math.trunc(rawPageSize)))
			: DEFAULT_PAGE_SIZE;

	return Object.freeze({
		mode: provider === "mixed" ? "mixed" : "replace",
		apiUrl: parsedApi.toString(),
		assetBaseUrl,
		pageSize,
		filter: memos?.filter?.trim() ?? "",
		fallbackToLocal:
			provider === "mixed" ? true : memos?.fallbackToLocal !== false,
	});
}
