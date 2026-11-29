import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

/**
 * 源码模式的 posts schema 直接写在 `src/content.config.ts`，包模式经
 * `src/integration/collections.ts` 的 `postSchema` 再导出一份。`rules/project-rules.md`
 * §12 要求两边逐字段同步，而漏掉一个字段时本仓库的构建仍然正常——直到用户装了包。
 * 这里比较两个 schema 块里声明的字段名，把这种漂移挡在 CI 里。
 */

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const contentConfig = readFileSync(join(root, "src/content.config.ts"), "utf8");
const collectionsTs = readFileSync(
	join(root, "src/integration/collections.ts"),
	"utf8",
);

/** 截取 `start`（含）到其后第一个 `end`（不含）之间的文本。 */
function block(text, start, end) {
	const from = text.indexOf(start);
	const to = text.indexOf(end, from + start.length);
	assert.ok(from !== -1 && to !== -1, `cannot locate ${start} … ${end}`);
	return text.slice(from, to);
}

/** 收集块内 `字段名:` 形式的声明（嵌套对象里的字段一并收集，两边结构一致）。 */
function fieldNames(text) {
	return [
		...new Set(
			[...text.matchAll(/^\s+([A-Za-z_][A-Za-z0-9_]*)\s*:/gm)].map(
				(match) => match[1],
			),
		),
	].sort();
}

const sourceBlock = block(
	contentConfig,
	"const postsCollection",
	"const specCollection",
);
// 从 `schema: z.object({` 开始，跳过 `loader` / `schema` 这两个 defineCollection 键
const sourceFields = fieldNames(
	sourceBlock.slice(sourceBlock.indexOf("schema: z.object({")),
);
const packageFields = fieldNames(
	block(collectionsTs, "export const postSchema", "export const momentSchema"),
);

describe("posts schema parity", () => {
	it("declares the same frontmatter fields in both modes", () => {
		assert.deepEqual(
			packageFields,
			sourceFields,
			"src/integration/collections.ts postSchema drifted from src/content.config.ts",
		);
	});

	it("declares the unlisted-post switch in both modes", () => {
		assert.ok(
			sourceFields.includes("hidden"),
			"content.config.ts: posts schema lost the `hidden` field",
		);
		assert.ok(
			packageFields.includes("hidden"),
			"collections.ts: postSchema lost the `hidden` field",
		);
	});
});
