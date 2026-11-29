import { spawnSync } from "node:child_process";
import {
	cpSync,
	existsSync,
	lstatSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	realpathSync,
	renameSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const sourceDir = join(root, ".agents", "skills");
const packageJson = JSON.parse(
	readFileSync(join(root, "package.json"), "utf8"),
);
const pluginName = "shirone-ai";
const pluginVersion = packageJson.version;

function readOption(name) {
	const index = process.argv.indexOf(name);
	if (index === -1) return null;
	const value = process.argv[index + 1];
	if (!value || value.startsWith("--")) {
		throw new Error(`缺少参数：${name}`);
	}
	return value;
}

function hasFlag(name) {
	return process.argv.includes(name);
}

function assertSafeOutputPath(destination, source = sourceDir) {
	const resolvedDestination = resolve(destination);
	const fromSource = relative(source, resolvedDestination);
	const toSource = relative(resolvedDestination, source);
	if (isWithinDirectory(fromSource) || isWithinDirectory(toSource)) {
		throw new Error(`输出路径不能覆盖项目或技能源目录：${resolvedDestination}`);
	}
	return resolvedDestination;
}

function isWithinDirectory(relativePath) {
	return (
		relativePath !== ".." &&
		!relativePath.startsWith(`..${sep}`) &&
		!isAbsolute(relativePath)
	);
}

function pluginManifest() {
	const authorName =
		typeof packageJson.author === "string"
			? packageJson.author
			: (packageJson.author?.name ?? "Shirone contributors");
	return {
		name: pluginName,
		version: pluginVersion,
		description:
			"Shirone theme skills for AI coding assistants and content workflows.",
		author: { name: authorName },
		repository: packageJson.repository?.url,
		license: packageJson.license,
		keywords: ["shirone", "astro", "svelte", "blog-theme"],
		skills: "./skills/",
		interface: {
			displayName: "Shirone AI Skills",
			shortDescription: "Skills for developing and using the Shirone theme.",
			longDescription:
				"A single installable bundle containing Shirone developer and user-facing skills.",
			developerName: "Shirone contributors",
			category: "Productivity",
			capabilities: ["Write", "Code"],
			defaultPrompt: ["Help me work with the Shirone theme."],
		},
	};
}

function discoverSkills() {
	if (!existsSync(sourceDir)) {
		throw new Error(`技能源目录不存在：${sourceDir}`);
	}
	const skills = readdirSync(sourceDir, { withFileTypes: true })
		.filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
		.map((entry) => entry.name)
		.sort();
	if (skills.length === 0) throw new Error(`技能源目录为空：${sourceDir}`);
	for (const skill of skills) {
		if (!existsSync(join(sourceDir, skill, "SKILL.md"))) {
			throw new Error(`${skill}/SKILL.md 缺失`);
		}
	}
	return skills;
}

function preparePlugin(destination, skills, force = false) {
	const resolvedDestination = assertSafeOutputPath(destination);
	const entry = lstatSync(resolvedDestination, { throwIfNoEntry: false });
	if (entry?.isSymbolicLink()) {
		throw new Error(`输出目录不能是符号链接：${resolvedDestination}`);
	}
	if (entry) {
		assertSafeOutputPath(
			realpathSync(resolvedDestination),
			realpathSync(sourceDir),
		);
		const marker = join(resolvedDestination, ".shirone-skills-package");
		if (!force && !existsSync(marker)) {
			throw new Error(
				`输出目录已存在且不是本工具生成的目录，请更换路径或使用 --force：${resolvedDestination}`,
			);
		}
		rmSync(resolvedDestination, { recursive: true, force: true });
	}
	mkdirSync(join(resolvedDestination, ".codex-plugin"), { recursive: true });
	mkdirSync(join(resolvedDestination, "skills"), { recursive: true });
	writeFileSync(
		join(resolvedDestination, ".shirone-skills-package"),
		`${pluginName} ${pluginVersion}\n`,
		"utf8",
	);
	writeFileSync(
		join(resolvedDestination, ".codex-plugin", "plugin.json"),
		`${JSON.stringify(pluginManifest(), null, 2)}\n`,
		"utf8",
	);
	for (const skill of skills) {
		cpSync(join(sourceDir, skill), join(resolvedDestination, "skills", skill), {
			recursive: true,
		});
	}
	return resolvedDestination;
}

function createZip(pluginRoot, zipPath) {
	const resolvedZip = assertSafeOutputPath(zipPath);
	if (existsSync(resolvedZip) && statSync(resolvedZip).isDirectory()) {
		throw new Error(`ZIP 输出路径已经是目录：${resolvedZip}`);
	}
	mkdirSync(dirname(resolvedZip), { recursive: true });
	const temporaryDirectory = mkdtempSync(
		join(dirname(resolvedZip), ".shirone-skills-"),
	);
	const temporaryZip = join(temporaryDirectory, "skills.zip");
	try {
		if (process.platform === "win32") {
			const source = pluginRoot.replaceAll("'", "''");
			const target = temporaryZip.replaceAll("'", "''");
			const command = `Compress-Archive -Path '${source}\\*' -DestinationPath '${target}' -ErrorAction Stop`;
			const result = spawnSync(
				"powershell.exe",
				["-NoProfile", "-Command", command],
				{ stdio: "inherit" },
			);
			if (result.status !== 0) throw new Error("Compress-Archive 打包失败");
		} else {
			const result = spawnSync("zip", ["-qr", temporaryZip, "."], {
				cwd: pluginRoot,
				stdio: "inherit",
			});
			if (result.status !== 0)
				throw new Error("zip 打包失败，请安装 zip 命令后重试");
		}
		renameSync(temporaryZip, resolvedZip);
	} finally {
		rmSync(temporaryDirectory, { recursive: true, force: true });
	}
	return resolvedZip;
}

function main() {
	const outputOption = readOption("--output");
	const zip = hasFlag("--zip");
	const force = hasFlag("--force");
	const defaultBase = join(root, "artifacts", `${pluginName}-${pluginVersion}`);
	const output = resolve(
		outputOption ?? (zip ? `${defaultBase}.zip` : defaultBase),
	);
	const skills = discoverSkills();
	if (zip) {
		const staging = mkdtempSync(join(tmpdir(), `${pluginName}-skills-`));
		try {
			preparePlugin(staging, skills, true);
			createZip(staging, output);
		} finally {
			rmSync(staging, { recursive: true, force: true });
		}
		console.log(`已打包 ${skills.length} 个技能：${output}`);
		return;
	}
	const destination = preparePlugin(output, skills, force);
	console.log(`已生成 ${skills.length} 个技能的插件目录：${destination}`);
}

try {
	main();
} catch (error) {
	console.error(
		`技能打包失败：${error instanceof Error ? error.message : String(error)}`,
	);
	process.exitCode = 1;
}
