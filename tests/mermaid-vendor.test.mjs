import assert from "node:assert/strict";
import {
	existsSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
	copyMermaidVendor,
	MERMAID_VENDOR_CHUNKS,
	MERMAID_VENDOR_ENTRY,
	mermaidVendorDirName,
	mermaidVendorUrl,
	resolveMermaidVendor,
	shironesMermaidVendor,
} from "../src/integration/vite/mermaid-vendor.ts";

const src = fileURLToPath(new URL("../src", import.meta.url));
const loaderPath = join(src, "utils", "mermaid-loader.ts");

/** Relative module specifiers in a minified ES module. */
function relativeImports(code) {
	return Array.from(
		code.matchAll(/(?:from|import)\s*\(?\s*["'](\.{1,2}\/[^"'\s]+)["']/g),
		(match) => match[1],
	);
}

describe("resolveMermaidVendor", () => {
	it("finds the installed browser build", () => {
		const vendor = resolveMermaidVendor();
		assert.ok(vendor, "mermaid's browser build was not found");
		assert.match(vendor.version, /^\d+\.\d+\.\d+/);
		assert.ok(existsSync(join(vendor.distDir, MERMAID_VENDOR_ENTRY)));
	});

	it("returns null when the package cannot be resolved", () => {
		const elsewhere = new URL("file:///shirones-no-such-root/index.mjs").href;
		assert.equal(resolveMermaidVendor(elsewhere), null);
	});
});

describe("mermaidVendorUrl", () => {
	it("puts the copy in the assets directory, under the base", () => {
		assert.equal(
			mermaidVendorUrl({ base: "/", assets: "_astro" }, "12.3.0"),
			"/_astro/mermaid-12.3.0/mermaid.esm.min.js",
		);
		assert.equal(
			mermaidVendorUrl({ base: "/blog/", assets: "_astro" }, "12.3.0"),
			"/blog/_astro/mermaid-12.3.0/mermaid.esm.min.js",
		);
		assert.equal(
			mermaidVendorUrl({ base: "/blog", assets: "/static/" }, "12.3.0"),
			"/blog/static/mermaid-12.3.0/mermaid.esm.min.js",
		);
	});

	it("lets an assets prefix replace the base, as Astro does for chunks", () => {
		assert.equal(
			mermaidVendorUrl(
				{
					base: "/blog/",
					assets: "_astro",
					assetsPrefix: "https://cdn.example.com/",
				},
				"12.3.0",
			),
			"https://cdn.example.com/_astro/mermaid-12.3.0/mermaid.esm.min.js",
		);
		assert.equal(
			mermaidVendorUrl(
				{
					base: "/",
					assets: "_astro",
					assetsPrefix: {
						css: "https://css.example.com",
						js: "https://js.example.com",
						fallback: "https://cdn.example.com",
					},
				},
				"12.3.0",
			),
			"https://js.example.com/_astro/mermaid-12.3.0/mermaid.esm.min.js",
		);
	});

	it("keeps an unusual version string inside one path segment", () => {
		assert.equal(mermaidVendorDirName("12.3.0-rc.1"), "mermaid-12.3.0-rc.1");
		assert.equal(mermaidVendorDirName("1.0.0+a/b"), "mermaid-1.0.0_a_b");
	});
});

describe("shirones:mermaid-vendor", () => {
	const paths = { packageSrc: src };
	const vendor = { version: "12.3.0", distDir: "/unused" };
	const target = () => ({ base: "/blog/", assets: "_astro" });

	it("replaces the loader with an import of the published copy", () => {
		const plugin = shironesMermaidVendor(paths, vendor, target);
		assert.equal(plugin.apply, "build");
		const code = plugin.load(loaderPath);
		assert.match(
			code,
			/import\(\/\* @vite-ignore \*\/ "\/blog\/_astro\/mermaid-12\.3\.0\/mermaid\.esm\.min\.js"\)/,
		);
		assert.match(code, /export async function loadMermaid\(\)/);
		assert.doesNotMatch(code, /import\("mermaid"\)/);
	});

	it("matches the loader through a query suffix and Windows separators", () => {
		const plugin = shironesMermaidVendor(paths, vendor, target);
		assert.ok(plugin.load(`${loaderPath}?v=1`));
		assert.ok(plugin.load(loaderPath.replaceAll("/", "\\")));
	});

	it("reads the target when the module is loaded, not before", () => {
		let current = { base: "/", assets: "_astro" };
		const plugin = shironesMermaidVendor(paths, vendor, () => current);
		current = { base: "/late/", assets: "_astro" };
		assert.match(
			plugin.load(loaderPath),
			/"\/late\/_astro\/mermaid-12\.3\.0\//,
		);
	});

	it("leaves every other module, and a missing browser build, alone", () => {
		const plugin = shironesMermaidVendor(paths, vendor, target);
		assert.equal(plugin.load(join(src, "utils", "mermaid.ts")), null);
		const without = shironesMermaidVendor(paths, null, target);
		assert.equal(without.load(loaderPath), null);
	});

	it("has a general loader to replace, exporting the same function", () => {
		const code = readFileSync(loaderPath, "utf8");
		assert.match(code, /export async function loadMermaid\(\)/);
		assert.match(code, /import\("mermaid"\)/);
	});

	it("is the only runtime import of mermaid in the theme", () => {
		// A second import would put the library back into the bundle.
		const offenders = [];
		const walk = (directory) => {
			for (const entry of readdirSync(directory, { withFileTypes: true })) {
				const path = join(directory, entry.name);
				if (entry.isDirectory()) walk(path);
				else if (/\.(ts|mjs|js|svelte|astro)$/.test(entry.name)) {
					if (path === loaderPath) continue;
					const code = readFileSync(path, "utf8");
					if (
						/import\(\s*["']mermaid["']\s*\)/.test(code) ||
						/^import\s+(?!type\b)[^;]*from\s+["']mermaid["']/m.test(code)
					) {
						offenders.push(path);
					}
				}
			}
		};
		walk(src);
		assert.deepEqual(offenders, []);
	});
});

describe("copyMermaidVendor", () => {
	const directory = mkdtempSync(join(tmpdir(), "shirone-mermaid-"));
	after(() => rmSync(directory, { recursive: true, force: true }));

	it("copies a tree in which every relative import resolves", async () => {
		const vendor = resolveMermaidVendor();
		assert.ok(vendor);
		const count = await copyMermaidVendor(vendor, directory);
		const root = join(directory, mermaidVendorDirName(vendor.version));
		const chunks = join(root, MERMAID_VENDOR_CHUNKS);
		const files = [
			join(root, "mermaid.esm.min.js"),
			...readdirSync(chunks).map((name) => join(chunks, name)),
		];
		assert.equal(files.length, count);
		assert.ok(count > 1, "no chunks were copied");

		// This is what breaks if a Mermaid release moves its files: the browser
		// would get a 404 that no dev-server test can see.
		let checked = 0;
		for (const file of files) {
			assert.ok(file.endsWith(".js"), `${file} is not a module`);
			for (const specifier of relativeImports(readFileSync(file, "utf8"))) {
				assert.ok(specifier.endsWith(".js"), `${file} imports ${specifier}`);
				const imported = resolve(dirname(file), specifier);
				assert.ok(existsSync(imported), `${file} imports missing ${specifier}`);
				checked++;
			}
		}
		assert.ok(checked > 0, "found no imports to check");
	});

	it("leaves source maps behind", async () => {
		const vendor = resolveMermaidVendor();
		const root = join(directory, mermaidVendorDirName(vendor.version));
		const names = readdirSync(join(root, MERMAID_VENDOR_CHUNKS));
		assert.equal(names.filter((name) => name.endsWith(".map")).length, 0);
	});

	// copyMermaidVendor copies the `.mjs` files of one flat directory. A
	// release that adds a subdirectory, or a file the modules fetch at run time
	// (wasm, a stylesheet, a worker), needs the copy to change with it; the
	// two tests below fail then, instead of a browser getting a 404.
	it("finds nothing but modules and source maps to copy", () => {
		const vendor = resolveMermaidVendor();
		const unexpected = readdirSync(
			join(vendor.distDir, MERMAID_VENDOR_CHUNKS),
			{ withFileTypes: true },
		)
			.filter((entry) => !entry.isFile() || !/\.mjs(\.map)?$/.test(entry.name))
			.map((entry) => entry.name);
		assert.deepEqual(unexpected, []);
	});

	it("copies no module that locates a file relative to itself", () => {
		const vendor = resolveMermaidVendor();
		const root = join(directory, mermaidVendorDirName(vendor.version));
		const chunks = join(root, MERMAID_VENDOR_CHUNKS);
		const files = [
			join(root, "mermaid.esm.min.js"),
			...readdirSync(chunks).map((name) => join(chunks, name)),
		];
		for (const file of files) {
			assert.doesNotMatch(
				readFileSync(file, "utf8"),
				/import\.meta\.url/,
				`${file} resolves something against its own URL`,
			);
		}
	});

	it("has no bare imports left for a browser to choke on", () => {
		const vendor = resolveMermaidVendor();
		const entry = readFileSync(
			join(vendor.distDir, MERMAID_VENDOR_ENTRY),
			"utf8",
		);
		// The lookbehind skips string contents such as the CSS keyword "@import".
		assert.doesNotMatch(
			entry,
			/(?<![\w$@."'])(?:from|import)\s*\(?\s*"[^./"][^"]*"/,
		);
	});
});
