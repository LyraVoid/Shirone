/**
 * Where the Mermaid library comes from.
 *
 * This is the general version: a plain dynamic import, which the dev server
 * pre-bundles and anything outside Vite resolves from `node_modules`.
 *
 * A production build replaces this module with one that imports the browser
 * build Mermaid publishes itself, copied into the output as static files (see
 * `src/integration/vite/mermaid-vendor.ts`). Bundling Mermaid here instead
 * made every build re-bundle and re-minify about 5 MB of library code —
 * roughly a quarter of the build of a small site — whether or not any page
 * has a diagram.
 *
 * Keep this the only place that imports `mermaid` at runtime, so there is one
 * module for the build to replace.
 */
import type { Mermaid } from "mermaid";

export async function loadMermaid(): Promise<Mermaid> {
	const { default: mermaid } = await import("mermaid");
	return mermaid;
}
