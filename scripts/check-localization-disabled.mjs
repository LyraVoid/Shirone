#!/usr/bin/env node
/**
 * Builds with tests/fixtures/content/localization-disabled and audits the
 * output for localization artifacts that must not exist when the feature is off.
 */
import { execFileSync } from "node:child_process";
import {
	existsSync,
	readdirSync,
	readFileSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { dirname, extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { en } from "../src/i18n/languages/en.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FIXTURE = "tests/fixtures/content/localization-disabled";
const USER_CONFIG = "src/user/user-config.ts";
const OUT_DIR = ".shirone/verify/localization-disabled-dist";

const HTML_MARKERS = [
	"language-switcher",
	"hreflang=",
	"data-language-switcher-data",
	"localeRedirects",
	'id="site-drawer-shell"',
	'id="context-menu-shell"',
	'id="mobile-footer"',
	"data-home-href",
	"locale-switching",
	"locale-enter",
	"data-locale-magic",
	"runLocaleTextMagic",
];

const JS_MARKERS = [/fromLanguages/, /site-drawer-shell/];
const LOCALE_SENTINELS = /サイドバー|侧栏|表示設定|文章目录/;
const CSS_MARKERS = [/\.language-switcher/, /\.locale-switching/, /\.locale-enter/];

export function stripNonMarkup(html) {
	return html
		.replace(/<!--[\s\S]*?-->/g, "")
		.replace(/<pre\b[^>]*>[\s\S]*?<\/pre>/gi, "")
		.replace(/<code\b[^>]*>[\s\S]*?<\/code>/gi, "");
}

function walk(directory) {
	const files = [];
	for (const entry of readdirSync(directory)) {
		const path = join(directory, entry);
		if (statSync(path).isDirectory()) files.push(...walk(path));
		else files.push(path);
	}
	return files;
}

function expectedDictionary() {
	return {
		translation: en,
		fallback: {},
	};
}

export function auditArtifacts(distDir) {
	if (!existsSync(distDir)) {
		throw new Error(`Disabled build output not found: ${distDir}`);
	}
	const violations = [];
	const counts = { html: 0, js: 0, css: 0 };
	const expected = expectedDictionary();
	for (const segment of ["zh", "ja"]) {
		if (existsSync(join(distDir, segment))) {
			violations.push(`locale directory emitted: ${segment}/`);
		}
	}
	for (const file of walk(distDir)) {
		const rel = relative(distDir, file).split(sep).join("/");
		const ext = extname(file).toLowerCase();
		if (ext === ".html") {
			counts.html += 1;
			const raw = readFileSync(file, "utf8");
			const markup = stripNonMarkup(raw);
			for (const marker of HTML_MARKERS) {
				if (markup.includes(marker)) {
					violations.push(`${rel}: HTML marker ${marker}`);
				}
			}
			const dictionaries = [
				...raw.matchAll(
					/<script\b[^>]*\bdata-i18n-dictionary\b[^>]*>([\s\S]*?)<\/script>/gi,
				),
			];
			if (dictionaries.length !== 1) {
				violations.push(
					`${rel}: expected one dictionary script, found ${dictionaries.length}`,
				);
			}
			for (const match of dictionaries) {
				const tag = match[0].slice(0, match[0].indexOf(">") + 1);
				if (!/\bdata-locale="en"/.test(tag)) {
					violations.push(`${rel}: dictionary locale is not en`);
				}
				try {
					const parsed = JSON.parse(match[1]);
					if (
						JSON.stringify(parsed.translation) !==
							JSON.stringify(expected.translation) ||
						JSON.stringify(parsed.fallback ?? {}) !==
							JSON.stringify(expected.fallback)
					) {
						violations.push(`${rel}: dictionary is not the default locale only`);
					}
				} catch {
					violations.push(`${rel}: dictionary JSON invalid`);
				}
			}
		} else if (ext === ".js") {
			counts.js += 1;
			const source = readFileSync(file, "utf8");
			for (const marker of JS_MARKERS) {
				if (marker.test(source)) violations.push(`${rel}: JS marker ${marker}`);
			}
			if (LOCALE_SENTINELS.test(source)) {
				violations.push(`${rel}: non-default locale strings`);
			}
		} else if (ext === ".css") {
			counts.css += 1;
			const source = readFileSync(file, "utf8");
			for (const marker of CSS_MARKERS) {
				if (marker.test(source))
					violations.push(`${rel}: CSS marker ${marker}`);
			}
		}
	}
	const entryPath = join(distDir, "pagefind", "pagefind-entry.json");
	if (existsSync(entryPath)) {
		const entry = JSON.parse(readFileSync(entryPath, "utf8"));
		const languages = Object.keys(entry.languages ?? {});
		if (languages.length !== 1 || languages[0] !== "en") {
			violations.push(
				`pagefind-entry.json: expected only en, found ${languages.join(", ")}`,
			);
		}
	}
	if (counts.html === 0) violations.push("no HTML pages were emitted");
	return { violations, counts };
}

function cleanEnv() {
	const env = { ...process.env };
	delete env.SHIRONE_CONTENT_SYNC;
	return env;
}

function withFixtureConfig(task) {
	const configPath = join(ROOT, USER_CONFIG);
	const original = readFileSync(configPath);
	const env = cleanEnv();
	try {
		execFileSync(process.execPath, ["scripts/content/sync.mjs", "--quiet"], {
			cwd: ROOT,
			env: { ...env, CONTENT_DIR: FIXTURE },
			stdio: "inherit",
		});
		return task(env);
	} finally {
		writeFileSync(configPath, original);
	}
}

function runPnpm(args, env) {
	let command = "pnpm";
	let commandArgs = args;
	if (process.platform === "win32") {
		command = process.env.ComSpec || "cmd.exe";
		commandArgs = ["/d", "/s", "/c", `pnpm.cmd ${args.join(" ")}`];
	}
	execFileSync(command, commandArgs, { cwd: ROOT, env, stdio: "inherit" });
}

function buildAndAudit() {
	return withFixtureConfig((env) => {
		const distDir = join(ROOT, OUT_DIR);
		rmSync(distDir, { recursive: true, force: true });
		runPnpm(["exec", "astro", "build", "--outDir", OUT_DIR], env);
		runPnpm(["exec", "pagefind", "--site", OUT_DIR], env);
		const { violations, counts } = auditArtifacts(distDir);
		if (violations.length > 0) {
			for (const violation of violations) console.error(`✗ ${violation}`);
			throw new Error(
				`Disabled localization audit failed with ${violations.length} violation(s)`,
			);
		}
		console.log(
			`✓ Disabled localization audit passed: ${counts.html} HTML, ${counts.js} JS, ${counts.css} CSS files checked`,
		);
	});
}

const isDirectRun =
	process.argv[1] &&
	resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
	buildAndAudit();
}
