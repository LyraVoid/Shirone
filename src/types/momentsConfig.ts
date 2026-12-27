import type { PageMeta } from "./pageMeta.ts";

export type MomentsProvider = "local" | "memos" | "mixed";

export interface MemosMomentsConfig {
	/** Memos 公开 API 地址：26.x 为 https://memo.example.com/api/memos，0.30/0.31 为 https://memo.example.com/api/v1/memos（仅公开读取，禁止携带 token 等凭据参数） */
	readonly apiUrl?: string;
	/** 资源基地址，用于拼接附件图片；留空则从 apiUrl 自动推导 */
	readonly assetBaseUrl?: string;
	/** 单次拉取条数（1–200，默认 50） */
	readonly pageSize?: number;
	/** 附加的 Memos filter 表达式，留空则只按客户端 PUBLIC / NORMAL / 顶层过滤 */
	readonly filter?: string;
	/** 拉取失败时是否回退展示本地动态（仅 provider 为 memos 时生效，默认 true） */
	readonly fallbackToLocal?: boolean;
}

export interface ResolvedMemosMomentsOptions {
	readonly mode: "replace" | "mixed";
	readonly apiUrl: string;
	readonly assetBaseUrl: string;
	readonly pageSize: number;
	readonly filter: string;
	readonly fallbackToLocal: boolean;
}

export interface MomentsConfig extends PageMeta {
	/** 数据源模式：local（默认，仅本地 src/content/moments） | memos（运行时拉取 Memos） | mixed（本地与 Memos 合并） */
	readonly provider?: MomentsProvider;
	/** Memos 公开 API 配置（provider 为 memos 或 mixed 时生效） */
	readonly memos?: MemosMomentsConfig;
}
