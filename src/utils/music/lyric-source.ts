import { realpath, stat } from "node:fs/promises";
import { join, sep } from "node:path";

export async function sidecarLyrics(
	source: string,
	publicDir: URL,
): Promise<string | undefined> {
	if (!/^\/(?!\/)/.test(source)) return;
	try {
		const path = decodeURIComponent(source.split(/[?#]/)[0]).replace(
			/\.[^./]+$/,
			".lrc",
		);
		if (
			!path.endsWith(".lrc") ||
			path.includes("\\") ||
			path.split("/").includes("..")
		)
			return;
		const root = await realpath(publicDir);
		const file = await realpath(join(root, path));
		if (file.startsWith(root + sep) && (await stat(file)).isFile())
			return path.split("/").map(encodeURIComponent).join("/");
	} catch {
		return;
	}
}
