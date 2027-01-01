import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { AstroIntegration } from "astro";
import {
	type CommentProvider,
	expressiveCodeShared,
	IMAGE_ENDPOINT_ROUTE,
	isDisabledCommentBundleFile,
	isMusicBundleFile,
	MUSIC_SIDEBAR_VIRTUAL_ID,
	mdxOptions,
	prebundleSpecifiers,
	svelteCompilerOptions,
	swupForwardOptions,
	swupOptions,
	TRAILING_SLASH,
	viteBuildShared,
} from "../config/integrationsConfig.ts";
import { resolveLocalization } from "../i18n/localization.ts";
import { publishMarkdownExtensions } from "../utils/markdown-extensions.mjs";
import { ALIAS_NAMESPACES, aliasPattern, THEME_ALIASES } from "./aliases.ts";
import { buildFontDeclarations } from "./fonts.ts";
import { indexPagefindDirectory } from "./pagefind.ts";
import {
	emptyContributions,
	loadPluginScripts,
	type PluginContributions,
	resolveInjectedRoutes,
	runPlugins,
} from "./plugins.ts";
import {
	invalidateConfigCache,
	loadConfigModule,
	loadPackageModule,
} from "./resolve/load-config.ts";
import { normalisePath, resolvePaths } from "./resolve/paths.ts";
import {
	buildOverrideRegistry,
	createOverlayTargets,
	findLegacyIconImports,
	findOrphanUserFiles,
	type OverrideRegistryRef,
} from "./resolve/registry.ts";
import { collectRoutes, filterRoutes } from "./routes.ts";
import { sitemapNoIndexExclusion } from "./sitemap.ts";
import type { ResolvedShironePaths, ShironeOptions } from "./types.ts";
import {
	reportPeerViolations,
	verifyPeerRequirements,
} from "./verify-peers.ts";
import { shironeActiveLocale } from "./vite/active-locale.ts";
import { shironeFallbackResolver } from "./vite/fallback-resolver.ts";
import { shironeIconRegeneration } from "./vite/icon/regeneration.ts";
import { shironeLocaleContext } from "./vite/locale-context.ts";
import {
	copyMermaidVendor,
	type MermaidVendorTarget,
	resolveMermaidVendor,
	shironeMermaidVendor,
} from "./vite/mermaid-vendor.ts";
import { shironeOverlay } from "./vite/overlay.ts";
import { shironeSsrNodeShims } from "./vite/ssr-node-shims.ts";
import { shironeThumbnailsRegeneration } from "./vite/thumbnails/regeneration.ts";

export type {
	ShironeFontOptions,
	ShironeOptions,
	ShironePaths,
} from "./types.ts";

// NOTE: `defineCollections` function is no longer exported. The schemas
// (`postSchema`, `momentSchema`, `specSchema`) are exported from
// `@matsuzakayuki/shirone/collections` for users to use inline in their
// `src/content.config.ts` with \`defineCollection\` from "astro:content".
// This ensures Astro's typegen works correctly in both source and package modes.

const RESOLVED_MUSIC_VIRTUAL_ID = `\0${MUSIC_SIDEBAR_VIRTUAL_ID}`;

/**
 * Vite aliases mapping the theme's TypeScript path aliases onto the installed
 * package. Without these, every `@/...` import inside the injected pages would
 * resolve against the *user's* `src/`, which does not contain the theme.
 */
function createAliases(paths: ResolvedShironePaths) {
	const src = paths.packageSrc;

	// `@iconify/svelte` ships `OfflineIcon.svelte`/`offline-functions.js` as
	// internal dist files that the source `astro.config.mjs` aliases through
	// `node_modules/@iconify/svelte/dist/*`. In package mode that directory
	// lives inside the theme's own dependency tree, so resolve it from here.
	// Resolve the `package.json` (exported via the `"./*": "./*"` catch-all)
	// rather than the dist files directly: the package's `exports` map exposes
	// `./dist/OfflineIcon.svelte` only under the `svelte`/`types` conditions,
	// which Node's `require.resolve` never matches, so resolving it would throw
	// "Package subpath is not defined by exports".
	const iconifyDist = join(
		dirname(
			createRequire(import.meta.url).resolve("@iconify/svelte/package.json"),
		),
		"dist",
	);

	return [
		{
			find: "@shirone/iconify-offline",
			replacement: join(iconifyDist, "OfflineIcon.svelte"),
		},
		{
			find: "@shirone/iconify-offline-functions",
			replacement: join(iconifyDist, "offline-functions.js"),
		},
		// `@iconify/svelte` is swapped for the theme's tree-shaken Icon component.
		{
			find: /^@iconify\/svelte$/,
			replacement: join(src, "components/atoms/display/Icon.svelte"),
		},
		...THEME_ALIASES.map(([prefix, sub]) => ({
			find: new RegExp(`^${aliasPattern(prefix)}`),
			replacement: sub ? `${join(src, sub)}/` : `${src}/`,
		})),
	];
}

/**
 * Recreates the conditional music-sidebar module from the source template's
 * `astro.config.mjs`: when the music widget is disabled the whole client bundle
 * is dropped instead of shipping dead code.
 */
function createMusicSidebarPlugin(
	paths: ResolvedShironePaths,
	enabled: boolean,
	fullPlayer: boolean,
) {
	const sidebarPath = join(
		paths.packageSrc,
		"components/organisms/music/MusicSidebar.astro",
	);

	return {
		name: "shirone:optional-music-sidebar",
		enforce: "pre" as const,
		resolveId(source: string) {
			if (source === "virtual:shirone-full-player") return `\0${source}`;
			return source === MUSIC_SIDEBAR_VIRTUAL_ID
				? RESOLVED_MUSIC_VIRTUAL_ID
				: null;
		},
		load(id: string, options?: { ssr?: boolean }) {
			if (id === "\0virtual:shirone-full-player") {
				return fullPlayer && !options?.ssr
					? 'export default () => import("@components/organisms/music/MusicFull.svelte");'
					: "export default null;";
			}
			if (id !== RESOLVED_MUSIC_VIRTUAL_ID) return null;
			return enabled
				? `export { default } from ${JSON.stringify(sidebarPath)};`
				: "export default null;";
		},
		generateBundle(_options: unknown, bundle: Record<string, unknown>) {
			if (enabled) return;
			for (const fileName of Object.keys(bundle)) {
				if (isMusicBundleFile(fileName)) {
					delete bundle[fileName];
				}
			}
		},
	};
}

/**
 * Drops comment provider chunks that the active configuration cannot reach.
 * See isDisabledCommentBundleFile for why Rollup emits them even when disabled.
 */
function createCommentProviderPlugin(activeProvider: CommentProvider | null) {
	return {
		name: "shirone:optional-comment-provider",
		generateBundle(_options: unknown, bundle: Record<string, unknown>) {
			for (const fileName of Object.keys(bundle)) {
				if (isDisabledCommentBundleFile(fileName, activeProvider)) {
					delete bundle[fileName];
				}
			}
		},
	};
}

/**
 * The Shirone theme, packaged as an Astro integration.
 *
 * ```js
 * // astro.config.mjs
 * import { defineConfig } from "astro/config";
 * import shirone from "@matsuzakayuki/shirone";
 *
 * export default defineConfig({
 *   integrations: [shirone()],
 * });
 * ```
 */
export function shirone(options: ShironeOptions = {}): AstroIntegration {
	let paths: ResolvedShironePaths;
	// Mutable holder shared by config:setup (which builds the registry) and
	// server:setup (which rebuilds it when an override file changes in dev).
	const registryRef: OverrideRegistryRef = { overrides: new Map() };
	// What the project's plugin scripts registered; read again at build:done.
	let plugins: PluginContributions = emptyContributions();
	// Mermaid's browser build, published as static files by production builds
	// (see vite/mermaid-vendor.ts). `assetTarget` is filled in at config:done,
	// once every integration has had its say on the Astro config.
	const mermaidVendor = resolveMermaidVendor();
	let assetTarget: MermaidVendorTarget = { base: "/", assets: "_astro" };

	return {
		name: "shirone",
		hooks: {
			"astro:config:setup": async ({
				config,
				command,
				updateConfig,
				injectRoute,
				addWatchFile,
				addMiddleware,
				logger,
			}) => {
				paths = resolvePaths(options, config.root, import.meta.url);

				// Before anything else: a missing peer dependency fails later as a
				// resolution error inside a bundled plugin, which names neither the
				// dependency nor the fix. The theme repo is self-sufficient, so only
				// package mode is checked.
				const peerViolations = verifyPeerRequirements({
					packageRoot: paths.packageRoot,
					projectRoot: paths.projectRoot,
					skip: paths.isThemeRepo,
				});
				if (reportPeerViolations(peerViolations, logger, paths.projectRoot)) {
					throw new Error(
						"[shirone] the project is missing dependencies the theme requires — " +
							"see the error above for the list and the install command.",
					);
				}

				logger.info(
					`${paths.isThemeRepo ? "theme repository" : "installed package"} mode | content: ${paths.contentDir}`,
				);

				// Scan the package + user project once and register every
				// override. Resolution becomes a table lookup; in dev the table
				// is rebuilt when an override file changes (see server:setup).
				// Inside the theme's own repository the theme's files *are* the
				// resolution targets, so the registry stays empty and every lookup
				// falls through to packageSrc.
				if (!paths.isThemeRepo) {
					const registry = buildOverrideRegistry(paths);
					registryRef.overrides = registry.overrides;
					{
						const total = Object.values(registry.counts).reduce(
							(sum, n) => sum + n,
							0,
						);
						if (total > 0) {
							logger.info(
								`[overrides] ${total} registered (${Object.entries(
									registry.counts,
								)
									.map(([label, n]) => `${label}:${n}`)
									.join(", ")})`,
							);
						}
					}

					// Report config files the theme no longer knows about. An
					// upgrade that renames a config module leaves exactly this
					// behind: the integration asks for the new name, finds
					// neither copy, and silently uses the packaged default while
					// the user's edits sit unread in their project.
					const orphans = findOrphanUserFiles(paths);
					if (orphans.length > 0) {
						logger.warn(
							`[overrides] ${orphans.length} config file(s) match no module ` +
								"the theme loads, so they are never read:\n" +
								`${orphans.map((file) => `  - ${file}`).join("\n")}\n` +
								"  This usually means the theme renamed a config module — " +
								"check the release notes and move your edits across.",
						);
					}

					// An override copied out of the theme before the icon rewrite
					// still imports `astro-icon`, which no longer resolves, so
					// its icons render as nothing. Say so, rather than letting a
					// build fail on a module-not-found with no hint of why.
					const legacyIconFiles = findLegacyIconImports(registry.overrides);
					if (legacyIconFiles.length > 0) {
						logger.warn(
							`[overrides] ${legacyIconFiles.length} file(s) still import ` +
								"`astro-icon`, which the theme no longer uses:\n" +
								`${legacyIconFiles.map((file) => `  - ${file}`).join("\n")}\n` +
								"  Import `atoms/display/Icon.svelte` instead and pass " +
								'`icon="prefix:name"` — it renders server-side SVG from a ' +
								"build-time collection, so no hydration island is needed.",
						);
					}
				}

				if (!paths.isThemeRepo && !existsSync(paths.configDir)) {
					logger.warn(
						`No configuration found at ${paths.configDir}. ` +
							"Run `npx shirone init` to scaffold it.",
					);
				}

				// ── 1. Load user configuration (Node side) ──────────────────────
				const siteModule = await loadConfigModule(
					paths,
					"siteConfig",
					registryRef,
				);
				const siteConfig = siteModule.siteConfig as {
					site?: string;
					base?: string;
					lang?: string;
					localization?: {
						enable?: boolean;
						locales?: Record<string, string>;
						prefixDefaultLocale?: boolean;
					};
				};
				const localization = resolveLocalization({
					lang: (siteConfig.lang ?? "en") as never,
					localization: siteConfig.localization as never,
				});
				const enabledLocaleCodes = localization.enabled
					? localization.locales.map((locale) => locale.code)
					: undefined;
				if (localization.enabled) {
					addMiddleware({
						order: "pre",
						entrypoint: join(paths.packageSrc, "i18n", "middleware.ts"),
					});
				}

				const sidebarModule = await loadConfigModule(
					paths,
					"sidebarConfig",
					registryRef,
				);
				const sidebarConfig = sidebarModule.sidebarConfig as {
					enable?: boolean;
					components?: { type: string; enable: boolean }[];
				};

				const musicModule = await loadConfigModule(
					paths,
					"musicConfig",
					registryRef,
				);
				const musicConfig = musicModule.musicConfig as { fullPlayer?: boolean };
				const resolveMusicOptions = musicModule.resolveMusicOptions as (
					c: unknown,
				) => unknown;

				const umamiModule = await loadConfigModule(
					paths,
					"umamiConfig",
					registryRef,
				);
				const umamiConfig = umamiModule.umamiConfig as { shareUrl: string };
				const resolveUmamiOptions = umamiModule.resolveUmamiOptions as (
					c: unknown,
				) => { shareUrl?: string } | null;

				const musicWidgetEnabled = Boolean(
					sidebarConfig?.enable &&
						sidebarConfig.components?.some(
							(widget) => widget.type === "music" && widget.enable,
						),
				);
				const musicEnabled =
					musicWidgetEnabled && resolveMusicOptions(musicConfig) !== null;
				const umamiShareUrl = resolveUmamiOptions(umamiConfig)?.shareUrl;

				const commentModule = await loadConfigModule(
					paths,
					"commentConfig",
					registryRef,
				);
				const commentConfig = commentModule.commentConfig as unknown;
				const resolveCommentOptions = commentModule.resolveCommentOptions as (
					c: unknown,
				) => { provider?: CommentProvider } | null;
				const commentProvider =
					resolveCommentOptions(commentConfig)?.provider ?? null;

				// ── 2. Watch config files so the dev server restarts on edits ───
				if (command === "dev" && existsSync(paths.configDir)) {
					addWatchFile(pathToFileURL(paths.configDir));
				}

				// ── 2.5. Plugin scripts ─────────────────────────────────────────
				// Before fonts, Markdown, icons and routes: each of them takes
				// something a script may have registered. See plugins.ts.
				plugins = await runPlugins(
					await loadPluginScripts(paths, registryRef),
					{ paths, command, logger },
				);
				if (plugins.names.length > 0) {
					logger.info(
						`[plugins] ${plugins.names.length} loaded from ${paths.scriptsDir}: ${plugins.names.join(", ")}`,
					);
				}
				// Restart the dev server when a script changes. Astro restarts
				// only for the exact paths it is given here, which cannot name a
				// script that does not exist yet; so the directory is registered,
				// and server:setup reports a change inside it as a change of it.
				if (command === "dev") {
					addWatchFile(pathToFileURL(paths.scriptsDir));
				}

				// ── 3. Fonts ────────────────────────────────────────────────────
				const fonts = await buildFontDeclarations(
					paths,
					{
						// Subsetting only on `build` keeps `astro dev` free of the
						// charset scan; `fonts.ts` additionally requires
						// `fontConfig.subsetting.enable`, so both must hold.
						subset: options.fonts?.subset ?? command === "build",
						extraCharacters:
							(options.fonts?.extraCharacters ?? "") + plugins.fontCharacters,
						lang: siteConfig.lang,
					},
					{
						info: (m) => logger.info(`[fonts] ${m}`),
						warn: (m) => logger.warn(`[fonts] ${m}`),
					},
					registryRef,
				);

				// ── 4. Markdown processor ───────────────────────────────────────
				const markdownModule = await loadPackageModule(
					paths,
					"utils/markdown-processor.mjs",
				);
				// Published before the site's own code can import the processor:
				// that copy reads the extensions back (see markdown-extensions.mjs).
				// Unconditional, so a restart after the last script is deleted
				// clears what the previous start published.
				publishMarkdownExtensions(plugins.markdown);
				const processor = (
					markdownModule.createSiteMarkdownProcessor as (
						extensions: PluginContributions["markdown"],
					) => unknown
				)(plugins.markdown);

				// ── 5. Bundled integrations ─────────────────────────────────────
				const integrations =
					options.bundledIntegrations === false
						? []
						: await createBundledIntegrations(
								paths,
								command,
								{
									umamiShareUrl,
									base: siteConfig?.base ?? "/",
								},
								registryRef,
							);

				// ── 6. Push everything into the Astro config ────────────────────
				// TRAILING_SLASH and IMAGE_ENDPOINT_ROUTE are paired, and the pair
				// has to be spelled out here rather than left to Astro: the
				// transform that appends the slash to `image.endpoint.route` runs
				// during resolveConfig, before this hook. See the comment on
				// IMAGE_ENDPOINT_ROUTE in src/config/integrationsConfig.ts.
				updateConfig({
					...(siteConfig?.site ? { site: siteConfig.site } : {}),
					base: siteConfig?.base ?? "/",
					trailingSlash: TRAILING_SLASH,
					image: { endpoint: { route: IMAGE_ENDPOINT_ROUTE } },
					...(fonts.length ? { fonts: fonts as never } : {}),
					prerenderConflictBehavior:
						config.prerenderConflictBehavior === "ignore" ? "ignore" : "error",
					integrations,
					markdown: { processor: processor as never },
					vite: {
						// Lets the site's server code check that it sees the same
						// plugin-script Markdown extensions as this process.
						define: {
							__SHIRONE_MARKDOWN_DIGEST__: JSON.stringify(
								plugins.markdown.digest,
							),
						},
						resolve: {
							alias: createAliases(paths),
							// Layout.astro resolves the default color scheme at build
							// time; this package ships extensionless ESM imports that
							// Node cannot load when externalized, so Vite bundles it.
							noExternal: ["@material/material-color-utilities"],
						},
						// `as never`: DeepPartial<AstroConfig> maps arrays into a
						// partial element type, which no precisely typed PluginOption[]
						// can satisfy; the array's own elements stay checked above.
						plugins: [
							// The overlay rewriter redirects user files onto package
							// files; inside the theme's own repository every import already
							// resolves to the real source, so there is nothing to overlay.
							...(paths.isThemeRepo
								? []
								: [
										shironeOverlay({
											paths,
											components: options.components,
											registryRef,
										}),
									]),
							shironeFallbackResolver(paths),
							shironeLocaleContext(paths),
							shironeActiveLocale(paths, siteConfig?.lang, enabledLocaleCodes),
							shironeMermaidVendor(paths, mermaidVendor, () => assetTarget),
							shironeIconRegeneration(paths, logger, [
								...Object.values(options.components ?? {}).map((target) =>
									resolve(paths.projectRoot, target),
								),
								...plugins.iconSources,
							]),
							shironeThumbnailsRegeneration(paths),
							shironeSsrNodeShims(),
							createMusicSidebarPlugin(
								paths,
								musicEnabled,
								musicConfig?.fullPlayer !== false,
							),
							createCommentProviderPlugin(commentProvider),
							(await import("@tailwindcss/vite")).default(),
						] as never,
						optimizeDeps: {
							// Only pre-bundle what the *user's* project can actually
							// resolve. Under pnpm's strict layout these are nested
							// inside the package, and listing an unresolvable id makes
							// Vite log a warning for every one of them on every build.
							include: prebundleCandidates(paths, prebundleSpecifiers, command),
							// Package mode only — see `prebundleExclude`.
							exclude: prebundleExclude(paths),
						},
						// `viteBuildShared` deliberately omits any console-stripping
						// config: stripping console.log from a user's own code in
						// package mode would be wrong. The in-repo checkout *is* the
						// source project, so it opts back in below — see
						// docs/plans/single-source-config.md (Q3, in the shirone
						// pipeline repository).
						build: viteBuildShared,
						// The theme's own repository build re-enables console-stripping
						// for production builds. Since Astro 7 ships Vite 8 there is no
						// `build.esbuild` key any more — the old astro.config.mjs
						// carried one and it was silently ignored — so the
						// transform options go to Vite's *top-level* `esbuild`,
						// which the vite:esbuild plugin applies during builds.
						// Gated to `command === "build"` so the dev server keeps
						// its console output.
						...(paths.isThemeRepo && command === "build"
							? {
									esbuild: {
										drop: ["debugger"],
										pure: ["console.log", "console.debug"],
									},
								}
							: {}),
					},
				});

				// ── 7. Inject the theme's routes ────────────────────────────────
				// The theme's own routes exist as injected routes only in package
				// mode; a plugin's `routes.add` is injected in both.
				const injectsThemeRoutes =
					!paths.isThemeRepo && options.injectRoutes !== false;
				const routes = resolveInjectedRoutes(
					injectsThemeRoutes
						? filterRoutes(
								collectRoutes(join(paths.packageSrc, "pages")),
								options.excludeRoutes,
							)
						: null,
					plugins.routes,
					logger,
					paths.isThemeRepo
						? undefined
						: "`injectRoutes: false` leaves the theme's pages out altogether",
				);
				for (const route of routes) injectRoute(route);
				if (injectsThemeRoutes || routes.length > 0) {
					logger.info(`injected ${routes.length} routes`);
				}
			},

			"astro:server:setup": ({ server }) => {
				const configDir = normalisePath(paths.configDir);
				// Editing a config file must invalidate the Node-side bundle
				// cache in every mode.
				server.watcher.on("all", (_event, file) => {
					if (typeof file !== "string") return;
					// Trailing separator so a sibling such as `src/configFoo`
					// does not also match.
					if (normalisePath(file).startsWith(`${configDir}/`)) {
						invalidateConfigCache();
					}
				});

				// See "2.5. Plugin scripts": scripts are read once per start.
				const scriptsDir = normalisePath(paths.scriptsDir);
				server.watcher.on("all", (event, file) => {
					if (typeof file !== "string") return;
					if (event !== "add" && event !== "change" && event !== "unlink") {
						return;
					}
					if (normalisePath(file).startsWith(`${scriptsDir}/`)) {
						server.watcher.emit("change", paths.scriptsDir);
					}
				});

				// The theme's own repository has no override registry to rebuild.
				if (paths.isThemeRepo) return;

				// Rebuild the override registry when an override file changes so
				// dev picks new/moved/removed overrides up immediately.
				const overrideDirs = createOverlayTargets(paths).map((t) =>
					normalisePath(t.userDir),
				);
				server.watcher.on("all", (_event, file) => {
					if (typeof file !== "string") return;
					const changed = normalisePath(file);
					if (overrideDirs.some((dir) => changed.startsWith(`${dir}/`))) {
						registryRef.overrides = buildOverrideRegistry(paths).overrides;
					}
				});
			},

			"astro:config:done": ({ config }) => {
				assetTarget = {
					base: config.base,
					assets: config.build.assets,
					assetsPrefix: config.build.assetsPrefix,
				};
			},

			"astro:build:done": async ({ dir, logger }) => {
				// Before the plugin scripts and the search index, so both see
				// the output as it will be deployed.
				if (mermaidVendor) {
					const count = await copyMermaidVendor(
						mermaidVendor,
						join(fileURLToPath(dir), assetTarget.assets),
					);
					logger.info(
						`mermaid ${mermaidVendor.version}: published ${count} prebuilt files`,
					);
				}

				// Plugin scripts first, so a script that rewrites the output is
				// indexed as it left it. A failing handler fails the build.
				for (const { plugin, handler } of plugins.buildDone) {
					try {
						await handler({
							dir: fileURLToPath(dir),
							logger: {
								info: (message) => logger.info(`[${plugin}] ${message}`),
								warn: (message) => logger.warn(`[${plugin}] ${message}`),
							},
						});
					} catch (error) {
						throw new Error(
							`[shirone] plugin "${plugin}" threw in onBuildDone(): ${
								error instanceof Error ? error.message : String(error)
							}`,
							{ cause: error },
						);
					}
				}

				// The theme's own repository keeps its `pagefind --site dist` CLI
				// build step, which honours the repository's `pagefind.yml`
				// (workers, exclusions, ...). Indexing here as well would build
				// the index twice.
				if (options.pagefind === false || paths.isThemeRepo) return;
				try {
					const pagefind = await import("pagefind");
					const { index } = await pagefind.createIndex({});
					if (!index) throw new Error("Pagefind failed to create an index");
					await indexPagefindDirectory(dir, index);
					logger.info("pagefind index generated");
				} catch (error) {
					logger.warn(
						`skipped Pagefind indexing: ${(error as Error).message}. ` +
							"Set `pagefind: false` to silence this warning.",
					);
				}
			},
		},
	};
}

/**
 * Decide which bare specifiers to list in `vite.optimizeDeps.include`.
 * Exported for tests: this is one of the three gates that used to key off
 * `isPluginMode` and silently misbehaved for a linked install.
 *
 * Vite resolves `optimizeDeps.include` relative to the project root. When the
 * theme is a dependency its own dependencies live under `node_modules/.pnpm/`
 * (or in a linked checkout's own tree) and are invisible from there, so every
 * unresolvable entry produces a "Failed to resolve dependency" warning.
 */
export function prebundleCandidates(
	paths: ResolvedShironePaths,
	specifiers: string[],
	command: ConfigCommand = "dev",
): string[] {
	// Only the dev server serves pre-bundled dependencies to a browser. A build
	// still starts a short-lived Vite server to load the content config, and
	// that server pre-bundles everything listed here too — Mermaid included —
	// into `node_modules/.astro/vite-sync`. On a machine without that cache,
	// which is every CI run, it cost about two seconds for nothing.
	if (command !== "dev") return [];
	// Pre-bundling is a dev-server nicety. Once the theme is a dependency its
	// libraries live in *its* `node_modules` — under `.pnpm/` when installed, or
	// in a linked checkout's own tree — where Vite, which resolves
	// `optimizeDeps.include` from the *project* root, cannot see them, and it
	// warns once per entry on every cold start. Node's `require.resolve` is not a
	// reliable proxy for what Vite can reach, so simply skip the hint.
	if (!paths.isThemeRepo) return [];
	// Inside the theme's own repository the specifiers *are* the project's
	// dependencies, installed under the root Vite resolves from, so the hint is
	// both visible and useful.
	return specifiers;
}

/** Package mode only: alias imports resolve into `node_modules`, where Vite's
 * dep scanner would pre-bundle them without the overlay. See pitfalls §1.9. */
export function prebundleExclude(paths: ResolvedShironePaths): string[] {
	return paths.isThemeRepo ? [] : ALIAS_NAMESPACES;
}

/**
 * Instantiate the integrations the theme depends on. Users get them for free so
 * a fresh project only needs `integrations: [shirone()]`.
 */
/**
 * The `command` value `astro:config:setup` hands us, derived from the hook
 * signature rather than spelled out: Astro has grown values here before
 * (`sync`, `preview`), and a hand-written union silently goes stale.
 */
type ConfigCommand = Parameters<
	NonNullable<AstroIntegration["hooks"]["astro:config:setup"]>
>[0]["command"];

async function createBundledIntegrations(
	paths: ResolvedShironePaths,
	command: ConfigCommand,
	options: {
		umamiShareUrl?: string;
		/** 部署子路径，用于把 sitemap 的绝对 URL 映射回产物路径 */
		base: string;
	},
	registryRef?: { overrides: Map<string, string> },
) {
	const [
		{ default: swup },
		{ default: expressiveCode },
		{ default: svelte, vitePreprocess },
		{ default: sitemap },
		{ default: mdx },
		{ pluginCollapsibleSections },
		{ pluginLineNumbers },
	] = await Promise.all([
		import("@swup/astro"),
		import("astro-expressive-code"),
		import("@astrojs/svelte"),
		import("@astrojs/sitemap"),
		import("@astrojs/mdx"),
		import("@expressive-code/plugin-collapsible-sections"),
		import("@expressive-code/plugin-line-numbers"),
	]);
	const oddmiscIntegration = options.umamiShareUrl
		? (await import("oddmisc/astro")).oddmisc({
				umami: {
					shareUrl: options.umamiShareUrl,
				},
			})
		: null;

	const ecModule = await loadConfigModule(
		paths,
		"expressiveCodeConfig",
		registryRef,
	);
	const expressiveCodeConfig = ecModule.expressiveCodeConfig as {
		theme: string;
		lightTheme?: string;
		darkTheme?: string;
	};

	// Loaded like the other config modules so a user's own copy wins. It ships
	// inside the package (`dist/src/config/`), so `loadConfigModule`'s
	// packageSrc fallback always finds it — users do not need it scaffolded
	// into their project.
	const sitemapModule = await loadConfigModule(
		paths,
		"sitemapFilter",
		registryRef,
	);
	const sitemapFilter = sitemapModule.isSitemapPageAllowed;
	if (typeof sitemapFilter !== "function") {
		throw new Error("config/sitemapFilter.ts must export isSitemapPageAllowed");
	}

	const badge = await loadPackageModule(
		paths,
		"plugins/expressive-code/language-badge.ts",
	);
	const copyButton = await loadPackageModule(
		paths,
		"plugins/expressive-code/custom-copy-button.js",
	);

	// Forward-compat options live in the shared module next to swupOptions; see
	// the comment there for why they are a separate object.

	return [
		...(oddmiscIntegration ? [oddmiscIntegration] : []),
		swup({ ...swupOptions, ...swupForwardOptions }),
		expressiveCode({
			// `themes` is built here rather than shared: it reads
			// expressiveCodeConfig, which this mode loads through
			// loadConfigModule() so a user's own copy wins.
			themes: [
				expressiveCodeConfig.lightTheme ?? expressiveCodeConfig.theme,
				expressiveCodeConfig.darkTheme ?? expressiveCodeConfig.theme,
			] as never,
			// Same for `plugins`: they come through loadPackageModule() so a
			// user's overrides apply.
			plugins: [
				pluginCollapsibleSections(),
				pluginLineNumbers(),
				(badge.pluginLanguageBadge as () => unknown)(),
				(copyButton.pluginCustomCopyButton as () => unknown)(),
			] as never,
			// The shared module types textMarkers' hues as numbers, which is what
			// they are at runtime, but the published types only accept unresolved
			// CSS strings.
			...(expressiveCodeShared as object),
		}),
		svelte({
			// The theme's Svelte components use `<style lang="stylus">`, which
			// needs `vitePreprocess`. Supplied here for *every* mode: the repo's
			// own `svelte.config.js` is only read by editor tooling now, and a
			// user's project has no such file at all.
			preprocess: [vitePreprocess({ script: true })],
			compilerOptions: svelteCompilerOptions(command === "dev"),
		}),
		sitemap({
			// Loaded through the registry rather than imported, so a user's own
			// sitemapFilter wins. Without it disabled pages leak into
			// sitemap.xml, which is what the source config has always filtered.
			filter: (page: string) => sitemapFilter(page, options.base),
		}),
		// Must stay *after* `sitemap()`: it reads back the generated XML, and
		// `astro:build:done` hooks run in integration order. Pages that declare
		// `noindex` (unlisted posts) are dropped from the sitemap there.
		sitemapNoIndexExclusion({ base: options.base }),
		mdx(mdxOptions),
	];
}

export default shirone;
