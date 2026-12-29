import assert from "node:assert/strict";
import { test } from "node:test";

import { siteMarkdownProcessor } from "../../../../src/utils/markdown-processor.mjs";

const renderer = await siteMarkdownProcessor.createRenderer({});

async function render(markdown) {
	return renderer.render(markdown);
}

/** The rendered HTML must not leak the literal `**` marker. */
function assertNoLiteralMarkers(html) {
	assert.doesNotMatch(
		html,
		/\*\*/,
		`output still contains a literal "**":\n${html}`,
	);
}

test("bold stays intact when a full-width right bracket closes it", async () => {
	const { code } = await render("这是一个**示例术语（ABC）**说明文本。");
	assertNoLiteralMarkers(code);
	assert.match(code, /<strong>示例术语（ABC）<\/strong>/);
});

test("two adjacent bold spans do not mispair with the text between them", async () => {
	const { code } = await render(
		"分别介绍了**概念甲（A）**和**概念乙（B）**两种方案。",
	);
	assertNoLiteralMarkers(code);
	assert.match(
		code,
		/<strong>概念甲（A）<\/strong>和<strong>概念乙（B）<\/strong>/,
	);
	// The text between the two spans must not be swallowed into a bold pair.
	assert.doesNotMatch(code, /<strong>和<\/strong>/);
});

test("bold stays intact next to CJK corner quotes", async () => {
	const { code } = await render("点击下方的**「下一步」**按钮继续操作。");
	assertNoLiteralMarkers(code);
	assert.match(code, /<strong>「下一步」<\/strong>/);
});

test("bold stays intact next to CJK curly quotes", async () => {
	const { code } = await render("两者必须对**“目标格式与取值范围”**达成一致。");
	assertNoLiteralMarkers(code);
	assert.match(code, /<strong>“目标格式与取值范围”<\/strong>/);
});

test("bold stays intact when it opens with a full-width left bracket", async () => {
	const { code } = await render(
		"三维坐标通常记作**（层，行，列）**：用于定位元素。",
	);
	assertNoLiteralMarkers(code);
	assert.match(code, /<strong>（层，行，列）<\/strong>/);
});

test("bold stays intact when a CJK question mark closes it", async () => {
	const { code } = await render("**为什么这里会失效？**因为闭合符无法识别。");
	assertNoLiteralMarkers(code);
	assert.match(code, /<strong>为什么这里会失效？<\/strong>/);
});

test("italic follows the same CJK punctuation boundary rules", async () => {
	const { code } = await render("这是*示例（ABC）*说明文本。");
	assertNoLiteralMarkers(code);
	assert.match(code, /<em>示例（ABC）<\/em>/);
});

test("GFM strikethrough follows the same CJK punctuation boundary rules", async () => {
	const { code } = await render("这是~~示例（ABC）~~说明文本。");
	assertNoLiteralMarkers(code);
	assert.match(code, /<del>示例（ABC）<\/del>/);
});

test("bold inside a ==marker== keeps working with CJK punctuation", async () => {
	const { code } = await render("==**术语（A）**==");
	assertNoLiteralMarkers(code);
	assert.match(code, /<strong>术语（A）<\/strong>/);
});

test("bold keeps working next to inline code", async () => {
	const { code } = await render("使用 `npm` 与**术语（A）**两种方案。");
	assertNoLiteralMarkers(code);
	assert.match(code, /<code>npm<\/code>/);
	assert.match(code, /<strong>术语（A）<\/strong>/);
});

test("bold keeps working next to math expressions", async () => {
	const { code } = await render("坐标记作 $x$，加粗**术语（A）**说明。");
	assertNoLiteralMarkers(code);
	assert.match(code, /<strong>术语（A）<\/strong>/);
});

test("plain ASCII emphasis is unchanged", async () => {
	const { code } = await render("This is **bold** and *italic* text.");
	assert.match(code, /<strong>bold<\/strong>/);
	assert.match(code, /<em>italic<\/em>/);
});
