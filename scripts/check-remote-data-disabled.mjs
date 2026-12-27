#!/usr/bin/env node
/**
 * Verifies the disabled configuration of optional remote-data features:
 * - `--browser` syncs the fixture, runs the browser specs, and restores config.
 * - default syncs the fixture, builds a production site to an ignored directory,
 *   audits the emitted HTML/CSS/JS, and restores config.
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
import {
	isDisabledCommentBundleFile,
	isMusicBundleFile,
} from "../src/config/integrationsConfig.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FIXTURE = "tests/fixtures/content/remote-disabled";
const USER_CONFIG = "src/user/user-config.ts";
const OUT_DIR = ".shirone/verify/disabled-dist";

const HTML_MARKERS = [
	"data-music-player",
	"sidebar-music-player",
	"data-shirone-umami",
	"shirone-umami-stats",
	"data-shirone-umami-runtime",
	"data-comment-section",
	"shirone-waline-wrapper",
	"shirone-twikoo-wrapper",
	"shirone-giscus-wrapper",
	"data-giscus-",
	"data-waline-",
	"data-twikoo-",
	'class="twikoo',
	'class="waline',
];

const JS_MARKERS = [
	/data-music-player/,
	/music-player__/,
	/MusicSidebarClient/,
	/MusicFull/,
	/MusicLyrics/,
	/shirone-waline-wrapper/,
	/shirone-twikoo-wrapper/,
	/shirone-giscus-wrapper/,
	/data-waline-/,
	/data-twikoo-/,
	/data-giscus-/,
	/waline-emoji/,
	/data-shirone-umami/,
	/shirone-umami-stats/,
	/__shironeUmamiRuntimeBound/,
	/oddmisc/,
];

const CSS_MARKERS = [
	/music-player/,
	/shirone-waline-wrapper/,
	/shirone-twikoo-wrapper/,
	/shirone-giscus-wrapper/,
	/shirone-umami-stats/,
	/data-shirone-umami/,
];

const FEATURE_URL =
	/oddmisc|umami|twikoo|giscus|waline|meting|\/assets\/music\/|\/music\/|\.lrc(?:\?|$)/i;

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

export function auditArtifacts(distDir) {
	if (!existsSync(distDir)) {
		throw new Error(`Disabled build output not found: ${distDir}`);
	}
	const violations = [];
	const counts = { html: 0, js: 0, css: 0 };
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
			for (const tag of markup.match(
				/<(?:script|link|img|source|audio|video)\b[^>]*>/gi,
			) ?? []) {
				for (const match of tag.matchAll(/\b(?:src|href)=["']([^"']+)["']/gi)) {
					if (FEATURE_URL.test(match[1])) {
						violations.push(`${rel}: feature URL ${match[1]}`);
					}
				}
			}
		} else if (ext === ".js") {
			counts.js += 1;
			const source = readFileSync(file, "utf8");
			if (isMusicBundleFile(rel)) {
				violations.push(`${rel}: music bundle`);
			}
			if (isDisabledCommentBundleFile(rel, null)) {
				violations.push(`${rel}: comment provider bundle`);
			}
			for (const marker of JS_MARKERS) {
				if (marker.test(source)) violations.push(`${rel}: JS marker ${marker}`);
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
		const { violations, counts } = auditArtifacts(distDir);
		if (violations.length > 0) {
			for (const violation of violations) console.error(`✗ ${violation}`);
			throw new Error(
				`Disabled remote-data audit failed with ${violations.length} violation(s)`,
			);
		}
		console.log(
			`✓ Disabled remote-data audit passed: ${counts.html} HTML, ${counts.js} JS, ${counts.css} CSS files checked`,
		);
	});
}

async function assertNoRunningServer() {
	try {
		await fetch("http://localhost:4321", {
			signal: AbortSignal.timeout(500),
		});
	} catch {
		return;
	}
	throw new Error(
		"A dev server is already running on http://localhost:4321; stop it before running --browser so Playwright starts with the disabled fixture.",
	);
}

async function runBrowserChecks() {
	await assertNoRunningServer();
	return withFixtureConfig((env) => {
		runPnpm(
			[
				"exec",
				"playwright",
				"test",
				"tests/site/music-widget.spec.ts",
				"tests/site/umami.spec.ts",
				"tests/site/comments.spec.ts",
				"tests/site/waline.spec.ts",
			],
			env,
		);
	});
}

const isDirectRun =
	process.argv[1] &&
	resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
	const args = new Set(process.argv.slice(2));
	if (args.has("--help") || args.has("-h")) {
		console.log(
			[
				"Usage: node scripts/check-remote-data-disabled.mjs [--browser]",
				"",
				"  (no args)  Build with tests/fixtures/content/remote-disabled and audit the output",
				"  --browser  Run browser specs against the remote-disabled fixture",
			].join("\n"),
		);
	} else if (args.has("--browser")) {
		await runBrowserChecks();
	} else {
		buildAndAudit();
	}
}
