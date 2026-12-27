import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { collectSiteText } from "../src/integration/fonts.ts";

const root = mkdtempSync(join(tmpdir(), "shirone-font-locale-"));
test.after(() => rmSync(root, { recursive: true, force: true }));

const i18nDir = join(root, "src", "i18n", "languages");
mkdirSync(i18nDir, { recursive: true });
writeFileSync(join(i18nDir, "en.ts"), 'export const en = { hi: "Hello €" };\n');
writeFileSync(
	join(i18nDir, "zh_CN.ts"),
	'export const zh_CN = { hi: "你好世界" };\n',
);
writeFileSync(
	join(i18nDir, "ja.ts"),
	'export const ja = { hi: "こんにちは" };\n',
);

const paths = {
	projectRoot: root,
	packageRoot: root,
	packageSrc: join(root, "src"),
	configDir: join(root, "src", "config"),
	dataDir: join(root, "src", "data"),
	contentDir: join(root, "src", "content"),
	scriptsDir: join(root, "src", "scripts"),
	cacheDir: join(root, "cache"),
	isThemeRepo: false,
};

const fontConfig = {
	subsetting: {
		enable: true,
		includeCommon: false,
		includeContent: false,
		includeI18n: true,
		includeConfig: false,
	},
};

test("font subset text scans the active locale and English fallback only", async () => {
	const en = await collectSiteText(paths, fontConfig, "", "en");
	assert.ok(en.includes("€"));
	assert.ok(!en.includes("你"));
	assert.ok(!en.includes("こ"));

	const zh = await collectSiteText(paths, fontConfig, "", "zh_CN");
	assert.ok(zh.includes("你"));
	assert.ok(zh.includes("€"));
	assert.ok(!zh.includes("こ"));
});

test("font subset text scans every dictionary when the active file is missing", async () => {
	const ko = await collectSiteText(paths, fontConfig, "", "ko");
	assert.ok(ko.includes("€"));
	assert.ok(ko.includes("你"));
	assert.ok(ko.includes("こ"));
});
