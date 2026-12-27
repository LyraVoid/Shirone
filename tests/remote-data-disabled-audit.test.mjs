import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
	auditArtifacts,
	stripNonMarkup,
} from "../scripts/check-remote-data-disabled.mjs";

function fixture(files) {
	const root = mkdtempSync(join(tmpdir(), "shirone-disabled-audit-"));
	for (const [name, content] of Object.entries(files)) {
		const path = join(root, name);
		mkdirSync(join(path, ".."), { recursive: true });
		writeFileSync(path, content);
	}
	return root;
}

describe("disabled remote-data artifact audit", () => {
	it("allows feature names inside code samples but rejects runtime artifacts", () => {
		const clean = fixture({
			"index.html":
				'<pre data-language="markdown">data-music-player twikoo giscus waline</pre><main>ok</main>',
			"_astro/app.js": 'console.log("ok");',
			"_astro/musicConfig.abc123.js": "export const music = { enable: false };",
			"_astro/app.css": ".ok { color: red; }",
		});
		try {
			assert.deepEqual(auditArtifacts(clean), {
				violations: [],
				counts: { html: 1, js: 2, css: 1 },
			});
		} finally {
			rmSync(clean, { recursive: true, force: true });
		}

		const broken = fixture({
			"index.html":
				'<div data-music-player></div><script src="https://cdn.jsdelivr.net/npm/twikoo@1.7.19/dist/twikoo.min.js"></script>',
			"_astro/MusicSidebarClient.abc.js": "const x = 1;",
			"_astro/Twikoo.astro_script.js": "const x = 1;",
			"_astro/app.js": 'document.querySelector("[data-shirone-umami]");',
			"_astro/app.css": ".music-player { display: block; }",
		});
		try {
			const { violations } = auditArtifacts(broken);
			const text = violations.join("\n");
			assert.match(text, /HTML marker data-music-player/);
			assert.match(
				text,
				/feature URL https:\/\/cdn\.jsdelivr\.net\/npm\/twikoo/,
			);
			assert.match(text, /music bundle/);
			assert.match(text, /comment provider bundle/);
			assert.match(text, /JS marker/);
			assert.match(text, /CSS marker/);
		} finally {
			rmSync(broken, { recursive: true, force: true });
		}
	});

	it("strips preformatted code blocks before checking markup", () => {
		assert.equal(
			stripNonMarkup("<p>a</p><pre><span>data-music-player</span></pre>"),
			"<p>a</p>",
		);
		assert.equal(
			stripNonMarkup("<code>waline</code><div>waline</div>"),
			"<div>waline</div>",
		);
	});
});
