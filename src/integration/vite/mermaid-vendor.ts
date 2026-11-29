/**
 * Publish Mermaid's own browser build instead of bundling the library.
 *
 * Mermaid ships a self-contained, minified ES-module build
 * (`dist/mermaid.esm.min.mjs` plus `dist/chunks/mermaid.esm.min/`). A
 * production build copies those files into the assets directory, under a
 * directory named after the Mermaid version, and replaces
 * `src/utils/mermaid-loader.ts` with a module that imports the copy by URL.
 * Vite then has nothing of Mermaid to bundle or minify.
 *
 * The files sit next to the hashed chunks on purpose: whatever caching and CDN
 * rules a deployment applies to that directory already fit them, and the
 * version in the path changes whenever the content does.
 *
 * Build only. The dev server keeps the general loader, which Vite pre-bundles.
 */

import { existsSync, readFileSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import type { Plugin } from "vite";
import { normalisePath } from "../resolve/paths.ts";
import type { ResolvedShironesPaths } from "../types.ts";

/** Entry file of Mermaid's browser build, relative to the package's `dist/`. */
export const MERMAID_VENDOR_ENTRY = "mermaid.esm.min.mjs";
/** Directory the entry imports its chunks from, relative to `dist/`. */
export const MERMAID_VENDOR_CHUNKS = "chunks/mermaid.esm.min";
const MERMAID_PUBLISHED_ENTRY = "mermaid.esm.min.js";

export interface MermaidVendor {
	version: string;
	/** Absolute path of Mermaid's `dist/` directory. */
	distDir: string;
}

/** The part of the Astro config that decides where assets are served from. */
export interface MermaidVendorTarget {
	base: string;
	/** `build.assets`, `_astro` by default. */
	assets: string;
	/** `build.assetsPrefix`, in either of the two forms Astro accepts. */
	assetsPrefix?: string | Record<string, string>;
}

/**
 * Locate the installed Mermaid package. `null` when the browser build is not
 * where it is expected; the caller then leaves the library to the bundler.
 */
export function resolveMermaidVendor(
	fromUrl: string = import.meta.url,
): MermaidVendor | null {
	try {
		// The theme's own dependency: resolved from this file, so it is found
		// in package mode too, where the project root cannot see it.
		const manifestPath = createRequire(fromUrl).resolve("mermaid/package.json");
		const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
			version?: unknown;
		};
		const distDir = join(dirname(manifestPath), "dist");
		if (typeof manifest.version !== "string" || manifest.version === "") {
			return null;
		}
		if (!existsSync(join(distDir, MERMAID_VENDOR_ENTRY))) return null;
		if (!existsSync(join(distDir, MERMAID_VENDOR_CHUNKS))) return null;
		return { version: manifest.version, distDir };
	} catch {
		return null;
	}
}

/** Name of the directory the copy lives in, inside the assets directory. */
export function mermaidVendorDirName(version: string): string {
	return `mermaid-${version.replace(/[^\w.-]/g, "_")}`;
}

/** URL the browser imports the copied entry file from. */
export function mermaidVendorUrl(
	target: MermaidVendorTarget,
	version: string,
): string {
	const prefix =
		typeof target.assetsPrefix === "string"
			? target.assetsPrefix
			: (target.assetsPrefix?.js ?? target.assetsPrefix?.fallback);
	// An assets prefix replaces the base, as it does for Astro's own chunks.
	const root = (prefix ?? target.base ?? "/").replace(/\/+$/, "");
	const assets = target.assets.replace(/^\/+|\/+$/g, "");
	return `${root}/${assets}/${mermaidVendorDirName(version)}/${MERMAID_PUBLISHED_ENTRY}`;
}

/**
 * Replace `src/utils/mermaid-loader.ts` in production builds.
 *
 * `getTarget` is called when the module is loaded, not when the plugin is
 * created, so it sees the final Astro config.
 */
export function shironesMermaidVendor(
	paths: ResolvedShironesPaths,
	vendor: MermaidVendor | null,
	getTarget: () => MermaidVendorTarget,
): Plugin {
	const loader = normalisePath(
		join(paths.packageSrc, "utils", "mermaid-loader.ts"),
	);

	return {
		name: "shirones:mermaid-vendor",
		enforce: "pre",
		apply: "build",
		load(id) {
			if (!vendor) return null;
			const queryStart = id.indexOf("?");
			const path = queryStart === -1 ? id : id.slice(0, queryStart);
			if (normalisePath(path) !== loader) return null;
			const url = mermaidVendorUrl(getTarget(), vendor.version);
			return (
				"export async function loadMermaid() {\n" +
				`\tconst { default: mermaid } = await import(/* @vite-ignore */ ${JSON.stringify(url)});\n` +
				"\treturn mermaid;\n" +
				"}\n"
			);
		},
	};
}

/**
 * Copy the browser build into `<assetsDir>/mermaid-<version>/`, keeping the
 * layout the entry file's relative imports expect. Source maps stay behind.
 * Returns the number of files written.
 */
export async function copyMermaidVendor(
	vendor: MermaidVendor,
	assetsDir: string,
): Promise<number> {
	const outDir = join(assetsDir, mermaidVendorDirName(vendor.version));
	const chunksOut = join(outDir, MERMAID_VENDOR_CHUNKS);
	await mkdir(chunksOut, { recursive: true });

	const publishModule = async (source: string, destination: string) => {
		const code = await readFile(source, "utf8");
		// Some static hosts do not serve .mjs with a JavaScript MIME type.
		const rewritten = code.replace(
			/(\b(?:from|import)\s*\(?\s*["']\.{1,2}\/[^"'\s]+)\.mjs(["'])/g,
			"$1.js$2",
		);
		await writeFile(destination, rewritten);
	};
	await publishModule(
		join(vendor.distDir, MERMAID_VENDOR_ENTRY),
		join(outDir, MERMAID_PUBLISHED_ENTRY),
	);
	let count = 1;

	const chunksIn = join(vendor.distDir, MERMAID_VENDOR_CHUNKS);
	for (const entry of await readdir(chunksIn, { withFileTypes: true })) {
		if (!entry.isFile() || !entry.name.endsWith(".mjs")) continue;
		await publishModule(
			join(chunksIn, entry.name),
			join(chunksOut, entry.name.replace(/\.mjs$/, ".js")),
		);
		count++;
	}
	return count;
}
