import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";

/**
 * 从已生成的 sitemap 里剔除声明了 `noindex` 的页面。
 *
 * 为什么需要这一步：`@astrojs/sitemap` 只在配置阶段拿到一个同步的 URL 过滤器，
 * 而「是否未列出」是内容集合里的 frontmatter，配置期拿不到。于是改为在 build:done
 * 读回产物：页面 HTML 里带 `<meta name="robots" content="...noindex...">` 就说明
 * 它不应出现在 sitemap 里（未列出文章正是这样标记的）。
 *
 * 这也是一般性规则：把 noindex 页面提交进 sitemap 会让搜索引擎报
 * "Submitted URL marked noindex"，属于自相矛盾的信号。
 */

const META_TAG = /<meta\b[^>]*>/gi;
const ROBOTS_NAME = /\bname\s*=\s*["']robots["']/i;
const NOINDEX = /\bcontent\s*=\s*["'][^"']*\bnoindex\b[^"']*["']/i;
const SITEMAP_FILE = /^sitemap.*\.xml$/i;
const URL_BLOCK = /<url>[\s\S]*?<\/url>/g;
const LOC = /<loc>([\s\S]*?)<\/loc>/;

/** 该 HTML 是否通过 `<meta name="robots">` 声明了 noindex。 */
export function htmlDeclaresNoIndex(html: string): boolean {
	for (const [tag] of html.matchAll(META_TAG)) {
		if (ROBOTS_NAME.test(tag) && NOINDEX.test(tag)) return true;
	}
	return false;
}

/** 统一成 `/a/b` 形式（根为 `/`），便于页面 pathname 与 sitemap URL 比较。 */
function normalisePathname(value: string): string {
	const trimmed = value.replace(/^\/+/, "").replace(/\/+$/, "");
	return trimmed ? `/${trimmed}` : "/";
}

function pathnameKey(pathname: string, encoded = false): string {
	return normalisePathname(pathname)
		.split("/")
		.map((segment) => {
			if (encoded) {
				try {
					return encodeURIComponent(decodeURIComponent(segment));
				} catch {
					return segment;
				}
			}
			return encodeURIComponent(segment);
		})
		.join("/");
}

/** 页面 pathname 在产物目录里的候选文件（directory / file 两种构建格式）。 */
function pageFileCandidates(outDir: string, pathname: string): string[] {
	const trimmed = pathname.replace(/^\/+/, "").replace(/\/+$/, "");
	if (!trimmed) return [join(outDir, "index.html")];
	return [join(outDir, `${trimmed}.html`), join(outDir, trimmed, "index.html")];
}

/** sitemap 的绝对 URL → 站点内 pathname（去掉部署 base）。 */
function sitemapPathname(loc: string, base: string): string {
	let pathname: string;
	try {
		pathname = new URL(loc).pathname;
	} catch {
		pathname = loc;
	}
	pathname = pathnameKey(pathname, true);
	const normalisedBase = pathnameKey(base, true);
	if (
		normalisedBase !== "/" &&
		(pathname === normalisedBase || pathname.startsWith(`${normalisedBase}/`))
	) {
		pathname = pathname.slice(normalisedBase.length) || "/";
	}
	return normalisePathname(pathname);
}

export interface SitemapExclusionResult {
	/** 被剔除的 <url> 条目数 */
	removed: number;
	/** 实际被改写的 sitemap 文件数 */
	sitemaps: number;
}

/**
 * 读回 sitemap 里每个 URL 对应的页面 HTML，凡是声明 noindex 的，把该 URL 条目
 * 从 `sitemap*.xml` 里删掉。目录里没有 sitemap 时什么都不做。
 *
 * `pages` 就是 `astro:build:done` 提供的页面清单（只读取 sitemap 收录的页面，
 * 不碰 404、feed 等其它产物）；`base` 用于把 sitemap 的绝对 URL 映射回产物路径
 * （子路径部署时 sitemap URL 带 base，产物不带）。
 */
export async function excludeNoIndexPagesFromSitemap(
	outDir: string,
	pages: readonly { pathname: string }[],
	base = "/",
): Promise<SitemapExclusionResult> {
	const sitemapFiles = (await readdir(outDir)).filter((name) =>
		SITEMAP_FILE.test(name),
	);
	if (sitemapFiles.length === 0) return { removed: 0, sitemaps: 0 };

	const sitemaps = new Map<string, string>();
	const submitted = new Set<string>();
	for (const name of sitemapFiles) {
		const file = join(outDir, name);
		const xml = await readFile(file, "utf8");
		sitemaps.set(file, xml);
		for (const [block] of xml.matchAll(URL_BLOCK)) {
			const loc = LOC.exec(block)?.[1]?.trim();
			if (loc) submitted.add(sitemapPathname(loc, base));
		}
	}
	if (submitted.size === 0) return { removed: 0, sitemaps: 0 };

	// 只读取 sitemap 收录的页面：产物里其它 HTML（404 存根、示例页等）与 sitemap 无关
	const pageFiles = new Map<string, string[]>();
	for (const page of pages) {
		const pathname = pathnameKey(page.pathname);
		if (!submitted.has(pathname) || pageFiles.has(pathname)) continue;
		pageFiles.set(pathname, pageFileCandidates(outDir, page.pathname));
	}

	const noIndexPages = new Set<string>();
	for (const [pathname, candidates] of pageFiles) {
		for (const candidate of candidates) {
			let html: string;
			try {
				html = await readFile(candidate, "utf8");
			} catch {
				continue;
			}
			if (htmlDeclaresNoIndex(html)) noIndexPages.add(pathname);
			break;
		}
	}
	if (noIndexPages.size === 0) return { removed: 0, sitemaps: 0 };

	let removed = 0;
	let written = 0;
	for (const [file, xml] of sitemaps) {
		let changed = false;
		const next = xml.replace(URL_BLOCK, (block) => {
			const loc = LOC.exec(block)?.[1]?.trim();
			if (!loc || !noIndexPages.has(sitemapPathname(loc, base))) return block;
			removed += 1;
			changed = true;
			return "";
		});
		if (!changed) continue;
		await writeFile(file, next.replace(/\n{2,}/g, "\n"), "utf8");
		written += 1;
	}

	return { removed, sitemaps: written };
}

/**
 * 包装成 Astro 集成：必须排在 `@astrojs/sitemap` 之后，才能在它写完文件后读回产物。
 */
export function sitemapNoIndexExclusion(
	options: { base?: string } = {},
): AstroIntegration {
	return {
		name: "shirones:sitemap-noindex",
		hooks: {
			"astro:build:done": async ({ dir, pages, logger }) => {
				try {
					const result = await excludeNoIndexPagesFromSitemap(
						fileURLToPath(dir),
						pages,
						options.base ?? "/",
					);
					if (result.removed > 0) {
						logger.info(
							`excluded ${result.removed} noindex URL(s) from ${result.sitemaps} sitemap file(s)`,
						);
					}
				} catch (error) {
					// sitemap 里多一条 noindex 页面不是致命问题，但要让它可见。
					logger.warn(
						`could not filter noindex pages out of the sitemap: ${
							error instanceof Error ? error.message : String(error)
						}`,
					);
				}
			},
		},
	};
}
