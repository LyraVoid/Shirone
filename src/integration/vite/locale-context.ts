import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";
import { normalisePath } from "../resolve/paths.ts";
import type { ResolvedShironePaths } from "../types.ts";

/**
 * Gives client bundles a browser-safe locale context. Server code keeps
 * `locale-context.ts` (AsyncLocalStorage); the browser stub derives the active
 * dictionary from `<html lang>` instead.
 */
export function shironeLocaleContext(paths: ResolvedShironePaths): Plugin {
	const target = normalisePath(
		join(paths.packageSrc, "i18n", "locale-context.ts"),
	);
	const browserStub = readFileSync(
		join(paths.packageSrc, "i18n", "locale-context.browser.ts"),
		"utf8",
	);

	return {
		name: "shirone:locale-context",
		enforce: "pre",
		load(id, options) {
			const queryStart = id.indexOf("?");
			const rawPath = queryStart === -1 ? id : id.slice(0, queryStart);
			if (normalisePath(rawPath) !== target) return null;
			const environmentName = (
				this as unknown as {
					environment?: { name?: string };
				}
			).environment?.name;
			const isSsr =
				options?.ssr === true ||
				environmentName === "ssr" ||
				environmentName === "prerender";
			if (isSsr) return null;
			return browserStub;
		},
	};
}
