import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import {
	excludeNoIndexPagesFromSitemap,
	htmlDeclaresNoIndex,
} from "../src/integration/sitemap.ts";

const NOINDEX_HTML = `<!doctype html><html><head><meta name="robots" content="noindex, nofollow"><title>x</title></head><body></body></html>`;
const INDEXABLE_HTML =
	"<!doctype html><html><head><title>x</title></head><body></body></html>";
const CONTENT_FIRST_NOINDEX = `<meta content="noindex" name="robots" />`;

function sitemap(...urls) {
	const entries = urls
		.map((url) => `  <url>\n    <loc>${url}</loc>\n  </url>`)
		.join("\n");
	return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}

const tempDirs = [];

async function tempDir() {
	const dir = await mkdtemp(join(tmpdir(), "shirone-sitemap-"));
	tempDirs.push(dir);
	return dir;
}

async function writePage(dir, pathname, html) {
	const segments = pathname.split("/").filter(Boolean);
	const target = join(dir, ...segments);
	await mkdir(target, { recursive: true });
	await writeFile(join(target, "index.html"), html, "utf8");
}

after(async () => {
	await Promise.all(
		tempDirs.map((dir) => rm(dir, { recursive: true, force: true })),
	);
});

describe("htmlDeclaresNoIndex", () => {
	it("识别 robots meta 里的 noindex", () => {
		assert.equal(htmlDeclaresNoIndex(NOINDEX_HTML), true);
		assert.equal(htmlDeclaresNoIndex(CONTENT_FIRST_NOINDEX), true);
	});

	it("普通页面与缺少 robots 名称的 noindex meta 都不算", () => {
		assert.equal(htmlDeclaresNoIndex(INDEXABLE_HTML), false);
		assert.equal(
			htmlDeclaresNoIndex('<meta name="description" content="noindex" />'),
			false,
		);
		assert.equal(
			htmlDeclaresNoIndex('<meta name="robots" content="index, follow" />'),
			false,
		);
	});
});

describe("excludeNoIndexPagesFromSitemap", () => {
	it("只剔除 noindex 页面对应的 URL 条目", async () => {
		const dir = await tempDir();
		await writePage(dir, "/", INDEXABLE_HTML);
		await writePage(dir, "/posts/public/", INDEXABLE_HTML);
		await writePage(dir, "/posts/hidden/", NOINDEX_HTML);
		const sitemapPath = join(dir, "sitemap-0.xml");
		await writeFile(
			sitemapPath,
			sitemap(
				"https://example.com/",
				"https://example.com/posts/public/",
				"https://example.com/posts/hidden/",
			),
			"utf8",
		);

		const result = await excludeNoIndexPagesFromSitemap(
			dir,
			[
				{ pathname: "" },
				{ pathname: "posts/public/" },
				{ pathname: "posts/hidden/" },
			],
			"/",
		);

		assert.deepEqual(result, { removed: 1, sitemaps: 1 });
		const xml = await readFile(sitemapPath, "utf8");
		assert.match(xml, /https:\/\/example\.com\/posts\/public\//);
		assert.match(xml, /https:\/\/example\.com\/<\/loc>/);
		assert.doesNotMatch(xml, /posts\/hidden/);
	});

	it("子路径部署时按 base 前缀映射回产物路径", async () => {
		const dir = await tempDir();
		await writePage(dir, "/posts/hidden/", NOINDEX_HTML);
		const sitemapPath = join(dir, "sitemap-0.xml");
		await writeFile(
			sitemapPath,
			sitemap("https://example.com/blog/posts/hidden/"),
			"utf8",
		);

		const result = await excludeNoIndexPagesFromSitemap(
			dir,
			[{ pathname: "posts/hidden/" }],
			"/blog/",
		);

		assert.deepEqual(result, { removed: 1, sitemaps: 1 });
		assert.doesNotMatch(await readFile(sitemapPath, "utf8"), /posts\/hidden/);
	});

	it("matches encoded sitemap URLs to decoded output paths under a base", async () => {
		const dir = await tempDir();
		await writePage(dir, "/posts/隐藏别名/", NOINDEX_HTML);
		await writePage(dir, "/posts/公开别名/", INDEXABLE_HTML);
		const sitemapPath = join(dir, "sitemap-0.xml");
		const hidden = `https://example.com/blog/posts/${encodeURIComponent("隐藏别名")}/`;
		const listed = `https://example.com/blog/posts/${encodeURIComponent("公开别名")}/`;
		await writeFile(sitemapPath, sitemap(hidden, listed), "utf8");
		assert.deepEqual(
			await excludeNoIndexPagesFromSitemap(
				dir,
				[{ pathname: "posts/隐藏别名/" }, { pathname: "posts/公开别名/" }],
				"/blog/",
			),
			{ removed: 1, sitemaps: 1 },
		);
		const xml = await readFile(sitemapPath, "utf8");
		assert.ok(!xml.includes(hidden));
		assert.ok(xml.includes(listed));
	});

	it("sitemap-index.xml 里的 sitemap 条目不受影响", async () => {
		const dir = await tempDir();
		await writePage(dir, "/posts/hidden/", NOINDEX_HTML);
		await writeFile(
			join(dir, "sitemap-0.xml"),
			sitemap("https://example.com/posts/hidden/"),
			"utf8",
		);
		const indexXml = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <sitemap>\n    <loc>https://example.com/sitemap-0.xml</loc>\n  </sitemap>\n</sitemapindex>\n`;
		await writeFile(join(dir, "sitemap-index.xml"), indexXml, "utf8");

		const result = await excludeNoIndexPagesFromSitemap(dir, [
			{ pathname: "posts/hidden/" },
		]);

		assert.deepEqual(result, { removed: 1, sitemaps: 1 });
		assert.equal(
			await readFile(join(dir, "sitemap-index.xml"), "utf8"),
			indexXml,
		);
	});

	it("没有 sitemap 时不做任何事", async () => {
		const dir = await tempDir();
		await writePage(dir, "/posts/hidden/", NOINDEX_HTML);
		assert.deepEqual(
			await excludeNoIndexPagesFromSitemap(dir, [
				{ pathname: "posts/hidden/" },
			]),
			{ removed: 0, sitemaps: 0 },
		);
	});

	it("页面都不带 noindex 时原样保留 sitemap", async () => {
		const dir = await tempDir();
		await writePage(dir, "/posts/public/", INDEXABLE_HTML);
		const sitemapPath = join(dir, "sitemap-0.xml");
		const xml = sitemap("https://example.com/posts/public/");
		await writeFile(sitemapPath, xml, "utf8");

		assert.deepEqual(
			await excludeNoIndexPagesFromSitemap(dir, [
				{ pathname: "posts/public/" },
			]),
			{ removed: 0, sitemaps: 0 },
		);
		assert.equal(await readFile(sitemapPath, "utf8"), xml);
	});

	it("构建格式为单文件页面时也能匹配", async () => {
		const dir = await tempDir();
		await writeFile(join(dir, "about.html"), NOINDEX_HTML, "utf8");
		const sitemapPath = join(dir, "sitemap-0.xml");
		await writeFile(sitemapPath, sitemap("https://example.com/about"), "utf8");

		const result = await excludeNoIndexPagesFromSitemap(dir, [
			{ pathname: "about" },
		]);

		assert.deepEqual(result, { removed: 1, sitemaps: 1 });
		assert.doesNotMatch(await readFile(sitemapPath, "utf8"), /\/about/);
	});
});
