import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { auditArtifacts } from "../scripts/check-localization-disabled.mjs";
import { en } from "../src/i18n/languages/en.ts";

const dictionary = JSON.stringify({ translation: en, fallback: {} }).replace(
	/</g,
	"\\u003c",
);

function fixture(files) {
	const root = mkdtempSync(join(tmpdir(), "shirone-localization-audit-"));
	for (const [name, content] of Object.entries(files)) {
		const path = join(root, name);
		mkdirSync(join(path, ".."), { recursive: true });
		writeFileSync(path, content);
	}
	return root;
}

describe("disabled localization artifact audit", () => {
	it("accepts default-only markup and dictionaries", () => {
		const clean = fixture({
			"index.html": `<html lang="en"><head><script type="application/json" data-i18n-dictionary data-locale="en">${dictionary}</script></head><body><main>ok</main></body></html>`,
			"_astro/app.js": 'console.log("ok");',
			"_astro/app.css": ".ok { color: red; }",
		});
		try {
			assert.deepEqual(auditArtifacts(clean), {
				violations: [],
				counts: { html: 1, js: 1, css: 1 },
			});
		} finally {
			rmSync(clean, { recursive: true, force: true });
		}
	});

	it("rejects localization leftovers and extra locales", () => {
		const broken = fixture({
			"404.html":
				'<link rel="alternate" hreflang="zh-CN" href="/zh/404/"><script>const localeRedirects = {"zh":"/zh/404/"};</script>',
			"index.html": `<div class="language-switcher"></div><div id="site-drawer-shell"></div><div class="locale-enter" data-locale-magic="true"></div><script type="application/json" data-i18n-dictionary data-locale="ja">${dictionary}</script>`,
			"zh/index.html": "<html></html>",
			"_astro/app.js": 'const x = "サイドバー"; const y = "fromLanguages";',
			"_astro/app.css":
				".language-switcher, .locale-enter, html.locale-switching { display: none; }",
			"pagefind/pagefind-entry.json": '{"languages":{"en":{},"ja":{}}}',
		});
		try {
			const text = auditArtifacts(broken).violations.join("\n");
			assert.match(text, /locale directory emitted: zh\//);
			assert.match(text, /HTML marker hreflang=/);
			assert.match(text, /HTML marker localeRedirects/);
			assert.match(text, /HTML marker language-switcher/);
			assert.match(text, /HTML marker id="site-drawer-shell"/);
			assert.match(text, /HTML marker locale-enter/);
			assert.match(text, /dictionary locale is not en/);
			assert.match(text, /non-default locale strings/);
			assert.match(text, /JS marker/);
			assert.match(text, /CSS marker/);
			assert.match(text, /\.locale-enter/);
			assert.match(text, /\.locale-switching/);
			assert.match(text, /expected only en/);
		} finally {
			rmSync(broken, { recursive: true, force: true });
		}
	});
});
