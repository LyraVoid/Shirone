import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	copyFileSync,
	lstatSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(
	new URL("../scripts/package-skills.mjs", import.meta.url),
);

function tempDirectory(t) {
	const directory = mkdtempSync(join(tmpdir(), "shirone-package-skills-"));
	t.after(() => rmSync(directory, { recursive: true, force: true }));
	return directory;
}

test("directory packaging refuses a symlink even with --force", (t) => {
	const directory = tempDirectory(t);
	const target = join(directory, "original");
	const output = join(directory, "plugin");
	mkdirSync(target);
	writeFileSync(join(target, "keep.txt"), "original");
	symlinkSync(target, output, "junction");

	const result = spawnSync(
		process.execPath,
		[script, "--output", output, "--force"],
		{ encoding: "utf8" },
	);

	assert.equal(result.status, 1, result.stderr);
	assert.match(result.stderr, /符号链接/);
	assert.ok(lstatSync(output).isSymbolicLink());
	assert.equal(readFileSync(join(target, "keep.txt"), "utf8"), "original");
});

test("directory packaging preserves the skills source behind an aliased parent", (t) => {
	const directory = tempDirectory(t);
	const scripts = join(directory, "scripts");
	const skills = join(directory, ".agents", "skills");
	const skill = join(skills, "example");
	const alias = join(directory, "alias");
	mkdirSync(scripts);
	mkdirSync(skill, { recursive: true });
	const localScript = join(scripts, "package-skills.mjs");
	copyFileSync(script, localScript);
	writeFileSync(join(directory, "package.json"), '{"version":"1.0.0"}');
	writeFileSync(join(skill, "SKILL.md"), "original skill");
	symlinkSync(skills, alias, "junction");

	const result = spawnSync(
		process.execPath,
		[localScript, "--output", join(alias, "example"), "--force"],
		{ encoding: "utf8" },
	);

	assert.equal(result.status, 1, result.stderr);
	assert.match(result.stderr, /不能覆盖项目或技能源目录/);
	assert.equal(readFileSync(join(skill, "SKILL.md"), "utf8"), "original skill");
});

test("ZIP packaging keeps the old archive if the compressor cannot start", {
	skip: process.platform === "win32",
}, (t) => {
	const directory = tempDirectory(t);
	const output = join(directory, "skills.zip");
	writeFileSync(output, "previous archive");

	const result = spawnSync(
		process.execPath,
		[script, "--zip", "--output", output],
		{
			encoding: "utf8",
			env: { ...process.env, PATH: directory },
		},
	);

	assert.equal(result.status, 1, result.stderr);
	assert.match(result.stderr, /zip 打包失败/);
	assert.equal(readFileSync(output, "utf8"), "previous archive");
	assert.deepEqual(readdirSync(directory), ["skills.zip"]);
});
