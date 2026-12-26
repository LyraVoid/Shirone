import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { runFontSubsetting } from "../src/integration/fonts.ts";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const fontAsset = (name) =>
	join(REPO_ROOT, "node_modules", "@fontsource", "outfit", "files", name);

const root = mkdtempSync(join(tmpdir(), "shirones-font-cache-"));
test.after(() => rmSync(root, { recursive: true, force: true }));

for (const dir of [
	join(root, "project"),
	join(root, "cache"),
	join(root, "src", "config"),
	join(root, "src", "data"),
	join(root, "src", "i18n"),
]) {
	mkdirSync(dir, { recursive: true });
}

const fontFile = join(root, "project", "test.woff2");
const secondFont = join(root, "project", "other", "test.woff2");
mkdirSync(dirname(secondFont));

function makePaths() {
	return {
		projectRoot: join(root, "project"),
		packageRoot: root,
		packageSrc: join(root, "src"),
		configDir: join(root, "src", "config"),
		dataDir: join(root, "src", "data"),
		contentDir: join(root, "src", "content"),
		scriptsDir: join(root, "src", "scripts"),
		cacheDir: join(root, "cache"),
		isThemeRepo: false,
	};
}

function makeLogger() {
	const messages = [];
	return {
		messages,
		info(message) {
			this.messages.push(message);
		},
		warn(message) {
			this.messages.push(message);
		},
	};
}

function makeFontConfig() {
	return {
		fontFamilies: [
			{
				source: "local",
				variants: [
					{ file: "test.woff2", weight: 400 },
					{ file: "other/test.woff2", weight: 700 },
				],
			},
		],
		subsetting: {
			enable: true,
			includeContent: false,
			includeI18n: false,
			includeConfig: false,
			includeCommon: true,
		},
	};
}

async function runSubsetting() {
	const logger = makeLogger();
	const { outputs } = await runFontSubsetting(
		makePaths(),
		makeFontConfig(),
		"",
		logger,
	);
	return { logger, outputs };
}
function lastMessage(logger) {
	return logger.messages[logger.messages.length - 1];
}

test("font subsetting reuses the cache only while the source file matches", async () => {
	cpSync(fontAsset("outfit-latin-400-normal.woff2"), fontFile);
	cpSync(fontAsset("outfit-latin-700-normal.woff2"), secondFont);

	const first = await runSubsetting();
	const firstPath = first.outputs.get("test.woff2");
	const secondPath = first.outputs.get("other/test.woff2");
	assert.notEqual(firstPath, secondPath);
	assert.notDeepEqual(readFileSync(firstPath), readFileSync(secondPath));
	assert.ok(
		!lastMessage(first.logger).includes("reused cached subset"),
		first.logger.messages.join("\n"),
	);

	const second = await runSubsetting();
	assert.match(lastMessage(second.logger), /reused cached subset/);
	const cachedOutput = readFileSync(second.outputs.get("test.woff2")).toString(
		"hex",
	);

	cpSync(fontAsset("outfit-latin-700-normal.woff2"), fontFile);
	const third = await runSubsetting();
	assert.notEqual(third.outputs.get("test.woff2"), firstPath);
	assert.notEqual(
		readFileSync(third.outputs.get("test.woff2")).toString("hex"),
		cachedOutput,
	);
});
