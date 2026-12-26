/**
 * Memos -> MomentItem adapter (runtime on-demand plane).
 *
 * Follows docs/remote-data-system.md:
 * - Explicit timeout (8s) linked with caller AbortSignal (aborted on unmount / Swup navigation);
 * - In-flight request deduplication shared across concurrent callers;
 * - Response status, Content-Type, and 512 KB size budget validation;
 * - Whitelist field sanitization and HTML escaping (no raw remote HTML injection);
 * - URL query parameter redaction before diagnostic logging.
 */

import type { ResolvedMemosMomentsOptions } from "../types/momentsConfig.ts";
import type {
	MomentImage,
	MomentItem,
	PublicMomentItem,
} from "./content-utils.ts";

const REQUEST_TIMEOUT_MS = 8000;
const MAX_RESPONSE_BYTES = 512 * 1024;
const RETRY_DELAY_MS = 350;
const SENSITIVE_QUERY_KEY =
	/^(?:access_?token|token|secret|password|passwd|api_?key|key)$/i;

export type RawMemosAttachment = {
	name?: unknown;
	filename?: unknown;
	type?: unknown;
	mimeType?: unknown;
	mediaType?: unknown;
	externalLink?: unknown;
};

export type RawMemo = {
	name?: unknown;
	state?: unknown;
	createTime?: unknown;
	displayTime?: unknown;
	content?: unknown;
	visibility?: unknown;
	tags?: unknown;
	pinned?: unknown;
	attachments?: unknown;
	resources?: unknown;
	location?: unknown;
};

type MemosResponse = { memos?: unknown };

type InFlightEntry = {
	promise: Promise<PublicMomentItem[]>;
	abort: () => void;
	consumers: number;
};

const inFlight = new Map<string, InFlightEntry>();

function asString(value: unknown): string {
	return typeof value === "string" ? value : "";
}

function asStringArray(value: unknown): string[] {
	if (!Array.isArray(value)) return [];
	const seen = new Set<string>();
	const result: string[] = [];
	for (const item of value) {
		if (typeof item !== "string") continue;
		const trimmed = item.trim();
		if (!trimmed || seen.has(trimmed)) continue;
		seen.add(trimmed);
		result.push(trimmed);
	}
	return result;
}

function escapeHtml(input: string): string {
	return input
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}

function parseHttpUrl(value: string): string | null {
	const trimmed = value.trim();
	if (!trimmed) return null;
	try {
		const parsed = new URL(trimmed);
		if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
			return null;
		}
		return parsed.toString();
	} catch {
		return null;
	}
}

/** 脱敏 URL 中的凭据类查询参数，供错误日志安全输出。 */
export function sanitizeUrlForLog(rawUrl: string): string {
	try {
		const parsed = new URL(rawUrl);
		for (const key of Array.from(parsed.searchParams.keys())) {
			if (SENSITIVE_QUERY_KEY.test(key)) {
				parsed.searchParams.set(key, "[redacted]");
			}
		}
		return parsed.toString();
	} catch {
		return rawUrl.replace(
			/([?&](?:access_?token|token|secret|password|passwd|api_?key|key)=)[^&#]*/gi,
			"$1[redacted]",
		);
	}
}

/**
 * 纯文本 / Markdown 链接子集 -> 安全 HTML（仅放行 http/https 链接）。
 * 单次扫描同时处理 `[label](url)` 与裸链接，避免二次替换破坏已生成的属性。
 */
export function memosContentToHtml(content: string): string {
	const escaped = escapeHtml(content.trim());
	const linked = escaped.replace(
		/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(^|[\s(])(https?:\/\/[^\s<)]+)/g,
		(
			_match,
			label: string | undefined,
			mdHref: string | undefined,
			prefix: string | undefined,
			bareHref: string | undefined,
		) => {
			if (label !== undefined && mdHref !== undefined) {
				return `<a href="${mdHref}" target="_blank" rel="noopener noreferrer">${label}</a>`;
			}
			return `${prefix ?? ""}<a href="${bareHref ?? ""}" target="_blank" rel="noopener noreferrer">${bareHref ?? ""}</a>`;
		},
	);
	return linked.replace(/\r?\n/g, "<br />");
}

function toAttachments(raw: unknown): RawMemosAttachment[] {
	if (!Array.isArray(raw)) return [];
	return raw.filter(
		(item): item is RawMemosAttachment =>
			Boolean(item) && typeof item === "object",
	);
}

/** 附件 -> 图片列表（优先使用合法 http(s) externalLink，否则拼接 `<assetBase>/o/r/<id>/<filename>`）。 */
function toImages(memo: RawMemo, assetBaseUrl: string): MomentImage[] {
	const attachments = [
		...toAttachments(memo.attachments),
		...toAttachments(memo.resources),
	];
	const images: MomentImage[] = [];
	const seen = new Set<string>();
	for (const attachment of attachments) {
		const mime = asString(
			attachment.type ?? attachment.mimeType ?? attachment.mediaType,
		);
		if (!mime.startsWith("image/")) continue;
		const filename = asString(attachment.filename).trim();
		const externalUrl = parseHttpUrl(asString(attachment.externalLink));
		let src = externalUrl ?? "";
		if (!src) {
			const resourceId = asString(attachment.name)
				.trim()
				.replace(/^(?:attachments|resources)\//, "");
			if (!filename || !resourceId || !assetBaseUrl) continue;
			src = `${assetBaseUrl}/o/r/${encodeURIComponent(resourceId)}/${encodeURIComponent(filename)}`;
		}
		if (seen.has(src)) continue;
		seen.add(src);
		images.push({
			src,
			alt: filename,
		});
	}
	return images;
}

/** 单条 memo -> PublicMomentItem；非公开、已归档或关键字段缺失时返回 null。 */
export function transformMemo(
	memo: RawMemo,
	assetBaseUrl: string,
): PublicMomentItem | null {
	if (asString(memo.state) !== "NORMAL") return null;
	if (asString(memo.visibility) !== "PUBLIC") return null;

	const rawId = asString(memo.name)
		.trim()
		.replace(/^memos\//, "");
	const published =
		asString(memo.displayTime).trim() || asString(memo.createTime).trim();
	if (!rawId || !published || !Number.isFinite(Date.parse(published))) {
		return null;
	}

	const content = asString(memo.content);
	const locationRaw = memo.location;
	const location =
		locationRaw && typeof locationRaw === "object"
			? asString((locationRaw as { placeholder?: unknown }).placeholder).trim()
			: "";
	const tags = asStringArray(memo.tags);

	return {
		id: `memos-${rawId}`,
		published,
		html: memosContentToHtml(content),
		pinned: memo.pinned === true,
		location,
		mood: "",
		filterTags: tags,
		tags,
		images: toImages(memo, assetBaseUrl),
		encrypted: false,
		passwordHint: "",
		payload: null,
	};
}

function compareMoments(a: MomentItem, b: MomentItem): number {
	if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
	return Date.parse(b.published) - Date.parse(a.published);
}

/** 合并本地与远端动态，按 id 去重后置顶优先、时间倒序排列。 */
export function mergeMoments(
	local: readonly MomentItem[],
	remote: readonly MomentItem[],
): MomentItem[] {
	const merged: MomentItem[] = [];
	const seen = new Set<string>();
	for (const item of [...local, ...remote]) {
		if (seen.has(item.id)) continue;
		seen.add(item.id);
		merged.push(item);
	}
	return merged.sort(compareMoments);
}

class NonRetryableMemosError extends Error {}

async function fetchOnce(
	endpoint: URL,
	assetBaseUrl: string,
	signal: AbortSignal,
): Promise<PublicMomentItem[]> {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
	const onAbort = () => controller.abort();
	if (signal.aborted) {
		clearTimeout(timer);
		throw new DOMException("The operation was aborted.", "AbortError");
	}
	signal.addEventListener("abort", onAbort, { once: true });

	try {
		const response = await fetch(endpoint, {
			signal: controller.signal,
			credentials: "omit",
			headers: { Accept: "application/json" },
		});
		if (!response.ok) {
			const message = `Memos responded ${response.status} for ${sanitizeUrlForLog(endpoint.toString())}`;
			if (response.status >= 400 && response.status < 500) {
				throw new NonRetryableMemosError(message);
			}
			throw new Error(message);
		}
		const contentType = response.headers.get("content-type") ?? "";
		if (!contentType.toLowerCase().includes("application/json")) {
			throw new NonRetryableMemosError(
				`Memos returned a non-JSON payload for ${sanitizeUrlForLog(endpoint.toString())}`,
			);
		}
		const text = await response.text();
		if (new TextEncoder().encode(text).byteLength > MAX_RESPONSE_BYTES) {
			throw new NonRetryableMemosError(
				"Memos payload exceeds the 512 KB size budget",
			);
		}
		const payload = JSON.parse(text) as MemosResponse;
		const rawMemos = Array.isArray(payload.memos) ? payload.memos : [];
		const moments: PublicMomentItem[] = [];
		for (const raw of rawMemos) {
			if (!raw || typeof raw !== "object") continue;
			const moment = transformMemo(raw as RawMemo, assetBaseUrl);
			if (moment) moments.push(moment);
		}
		return moments.sort(compareMoments);
	} finally {
		clearTimeout(timer);
		signal.removeEventListener("abort", onAbort);
	}
}

function waitForBackoff(delayMs: number, signal: AbortSignal): Promise<void> {
	return new Promise((resolve, reject) => {
		if (signal.aborted) {
			reject(new DOMException("The operation was aborted.", "AbortError"));
			return;
		}
		const timer = setTimeout(() => {
			signal.removeEventListener("abort", onAbort);
			resolve();
		}, delayMs);
		const onAbort = () => {
			clearTimeout(timer);
			reject(new DOMException("The operation was aborted.", "AbortError"));
		};
		signal.addEventListener("abort", onAbort, { once: true });
	});
}

async function requestMemosWithRetry(
	options: ResolvedMemosMomentsOptions,
	signal: AbortSignal,
): Promise<PublicMomentItem[]> {
	const endpoint = new URL(options.apiUrl);
	endpoint.searchParams.set("pageSize", String(options.pageSize));
	if (options.filter) endpoint.searchParams.set("filter", options.filter);

	try {
		return await fetchOnce(endpoint, options.assetBaseUrl, signal);
	} catch (error) {
		if (
			signal.aborted ||
			error instanceof NonRetryableMemosError ||
			(error instanceof DOMException && error.name === "AbortError")
		) {
			throw error;
		}
		await waitForBackoff(RETRY_DELAY_MS, signal);
		return await fetchOnce(endpoint, options.assetBaseUrl, signal);
	}
}

/**
 * 拉取并转换 Memos 动态。相同参数的并发调用共享同一个请求；
 * 当所有订阅方均中止时自动中止底层网络请求。
 */
export function fetchMemosMoments(
	options: ResolvedMemosMomentsOptions,
	signal?: AbortSignal,
): Promise<PublicMomentItem[]> {
	if (signal?.aborted) {
		return Promise.reject(
			new DOMException("The operation was aborted.", "AbortError"),
		);
	}

	const key = `${options.apiUrl}|${options.assetBaseUrl}|${options.pageSize}|${options.filter}`;
	let entry = inFlight.get(key);
	if (!entry) {
		const sharedController = new AbortController();
		const promise = requestMemosWithRetry(
			options,
			sharedController.signal,
		).finally(() => {
			inFlight.delete(key);
		});
		entry = {
			promise,
			abort: () => sharedController.abort(),
			consumers: 0,
		};
		inFlight.set(key, entry);
	}

	entry.consumers += 1;
	const activeEntry = entry;

	return new Promise<PublicMomentItem[]>((resolve, reject) => {
		let settled = false;
		const releaseConsumer = () => {
			activeEntry.consumers = Math.max(0, activeEntry.consumers - 1);
			if (activeEntry.consumers === 0) {
				activeEntry.abort();
			}
		};
		const onAbort = () => {
			if (settled) return;
			settled = true;
			releaseConsumer();
			reject(new DOMException("The operation was aborted.", "AbortError"));
		};
		signal?.addEventListener("abort", onAbort, { once: true });

		activeEntry.promise.then(
			(value) => {
				if (settled) return;
				settled = true;
				signal?.removeEventListener("abort", onAbort);
				resolve(value);
			},
			(error) => {
				if (settled) return;
				settled = true;
				signal?.removeEventListener("abort", onAbort);
				reject(error);
			},
		);
	});
}
