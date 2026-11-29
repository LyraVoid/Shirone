import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const read = (relative) =>
	readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");

test("search guards result writes with an incrementing request token", () => {
	const source = read("../src/components/organisms/Search.svelte");
	assert.match(source, /let searchToken = 0;/);
	assert.match(source, /const token = \+\+searchToken;/);
	// 慢的旧响应不得写入 result / 清除 isSearching
	assert.match(source, /if \(token !== searchToken\) return;/);
	assert.match(source, /if \(token === searchToken\) isSearching = false;/);
});
test("clearing the query invalidates pending search responses", () => {
	const source = read("../src/components/organisms/Search.svelte");
	// 清空分支必须推进 searchToken：否则在途响应（token === searchToken）
	// 仍会晚到并覆盖 result = []，造成"清空后旧结果闪现"
	const clear = source.match(/if \(!keyword\) \{[\s\S]*?\n\t\}/);
	assert.ok(clear, "missing !keyword clear branch");
	assert.match(clear[0], /searchToken\+\+/);
});

test("swup:enable fallback listeners are registered at most once", () => {
	const files = [
		"../src/layouts/Layout.astro",
		"../src/components/organisms/CategoryBar.astro",
	];
	for (const file of files) {
		const source = read(file);
		assert.match(
			source,
			/addEventListener\(\s*['"]swup:enable['"],[\s\S]{0,300}?\{ once: true \}/,
			`${file} misses { once: true } on its swup:enable fallback`,
		);
	}
});
