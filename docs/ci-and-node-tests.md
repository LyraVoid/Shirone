# CI and Node Test Contract

This project runs unit tests directly with Node. CI uses Node 26.13.0. Astro/Vite supplies TypeScript, aliases, and extension resolution during development, but `node --test` does not; code loaded by tests must work in both environments.

`pnpm type-check` runs `astro sync` before checking TypeScript declarations, so
it works before any Astro types have been generated. The `Diagnostics and tests` job runs the same
declaration checker as a blocking step immediately after `astro check`, which
already generates the Astro types.

## Runtime boundaries

- Do not make a pure Node test path import a TypeScript module containing a runtime `enum`. Node's strip-only TypeScript loader does not support `enum`.
- When a Node test needs enum-shaped keys, expose string keys through an `.mjs` runtime bridge and keep the TypeScript declaration in a matching `.d.mts` file.
- TypeScript files loaded directly by Node must use explicit `.ts` extensions for relative imports. Do not rely on Vite aliases such as `@/`.
- User-facing copy must still go through `i18n()` and the `I18nKey` registry. A runtime bridge changes loading only; it must not duplicate translations or bypass the ten locale modules.
- The repository's supported Node floor is 26.13.0 (`package.json#engines.node`, README, and Contributing). CI pins Node 26.13.0 for diagnostics, unit tests, source builds, and Windows path regressions. Individual Astro packages may support earlier Node releases, but that is not the project's stated runtime floor.

## Shirone full package validation job

The independent `shirone-pipeline-tests` job in `.github/workflows/ci.yml`
checks out the exact Shirone revision under test (including a PR merge commit),
sets up Node 26.13.0 and the pnpm version pinned by `packageManager`, then runs
`scripts/ci/test-shirone-pipeline.mjs`. The runner fetches the immutable
`LyraVoid/Shirone-NPM` commit
`71b579860631797872467d536a98c4f4af11cd92` (not the moving `work` ref), creates
a temporary local ref for the tested theme revision, installs the pipeline's
locked dependencies, and runs `pnpm all` against it. That suite runs its
JavaScript tests, syncs templates, builds the package, installs and exercises
the packed tarball through `shirone init`, `init --force`, and `info`, performs
the scaffolded Astro production-build and dev-server smoke checks, then runs
the override suite. The temporary clone/ref is removed afterward. It validates
but never publishes an npm package. This job runs on every CI workflow run,
regardless of changed paths; documentation-only and test-only changes do not
skip the full package validation.

The `Shirone CI` triggers remain pushes to `main`, pull requests targeting
`main`, and manual dispatches. A direct push to `work` does not start it
automatically; use **workflow_dispatch** on that branch when an immediate run
is needed.

## Browser regression path selection

The main `ci.yml` runs quality checks, diagnostics, Node unit tests, a Node 26.13.0 production build, and the cross-repository package-mode validation for every PR and push. Only the Playwright browser suites are path-gated.

`pnpm test` discovers browser specs under `tests/site/`. Run `node --test "tests/**/*.test.mjs"` for the separate Node suite.

- For a PR, changed paths are computed from the base SHA to the PR merge commit; for a push, from the event's `before` SHA to the current commit. Manual dispatches and new-branch pushes select both browser suites. The Shirone package-mode job is unconditional and runs on every workflow trigger.
- `tests/fixtures/**` selects the comment suite. Source, dependencies, runtime/build config, scripts, public assets, and workflow changes select both browser suites. Fast paths are limited to explicit documentation/Markdown patterns and the Node-test globs (`tests/*.test.mjs`, `tests/*/*.test.mjs`). Bash `*` can match `/`, so the second pattern also matches deeper paths such as `tests/plugins/markdown/katex-version.test.mjs`; these globs are not limited to one directory level. Unrecognized paths fail closed and select both browser suites; mixed changes take the most conservative selection.
- Unknown paths select both browser suites; a failed diff or invalid output must fail the stable regression checks rather than silently skip browser tests. The classifier reads NUL-delimited Git paths, so spaces, Unicode, and newlines are not split or quoted incorrectly.
- The workflow calls `scripts/ci/detect-browser-suites.sh`, which runs `scripts/ci/classifier-change-guard.sh` and `scripts/ci/classify-browser-suites.sh` into separate temporary output files. If the classifier or orchestrator changed, the guard's `comments=true` and `styles=true` values are authoritative; only the selected result is appended to `GITHUB_OUTPUT`, so a later classifier result cannot overwrite the guard. `git diff --quiet` status 1 means a protected script changed; statuses greater than 1 are Git errors and fail closed. `tests/ci-path-filter.test.mjs` runs the detector on temporary Git histories, including a classifier that reports false after changing, and asserts the final outputs; it also tests changed classifier, changed orchestrator, unchanged, and invalid-base guard cases.
- The classifier integration tests run Bash on POSIX hosts when it is available. Native Windows is skipped because the tests pass POSIX paths and temporary Git paths to Bash without Windows path translation; use WSL/Linux to run them locally. CI runs them on Ubuntu.

The `Diagnostics and tests` job runs the package runtime manifest check (`pnpm check:package-manifest`) on every CI run, and the expensive cross-repository tarball validation also runs on every CI run. The Biome step in `ci.yml` currently has `continue-on-error: true`; a green required check does not itself make Biome blocking. Run `pnpm exec biome ci ./src` locally for source changes and review formatter edits rather than assuming CI status enforces them.

The Node 26.13.0 production build exercises source mode. It restores `node_modules/.astro/assets` (optimised images, named by a hash of the source image and the transform) from the Actions cache after installing dependencies; the content-layer store in the same directory is deliberately not cached. After the normal build it runs `pnpm check:remote-data-disabled`, which builds the same site against the `tests/fixtures/content/remote-disabled` config overlay into an ignored directory, audits the emitted HTML/JS/CSS for optional remote-data runtime chunks, DOM markers and feature asset references, and restores `src/user/user-config.ts`. It then runs `pnpm check:localization-disabled`, which syncs `tests/fixtures/content/localization-disabled`, builds into an ignored directory, indexes Pagefind, and verifies that disabling localization emits no locale routes, switcher/redirect/refresh artifacts, non-default dictionaries, or extra Pagefind languages before restoring the user config. The comment regression matrix also has a `remote-disabled` mode that runs `pnpm test:remote-data-disabled`: it syncs the same fixture, runs the music, Umami and comment disabled-mode browser specs, and restores the generated config. The same matrix also carries non-comment fixture modes, including `no-toc` and `moments-memos`: `moments-memos` syncs `tests/fixtures/content/moments-memos` and runs `tests/site/moments-memos.spec.ts` with mocked Memos API and attachment routes. `tests/site/moments-memos.spec.ts` is also auto-discovered by the style regression shards, where it runs under the default `local` config and asserts local moments render with zero Memos or adapter-chunk requests. The 30-minute Style regressions check is a stable aggregate over four parallel Playwright shards. `scripts/ci/list-style-regression-specs.mjs` selects every top-level `tests/site/*.spec.ts` except `comments.spec.ts` and `waline.spec.ts` (kept in the separate disabled/Waline/Twikoo mode matrix) and `visual.spec.ts` (its golden screenshots are ignored and local-only). `tests/style-regression-specs.test.mjs` checks this selection against the filesystem and the four-shard workflow matrix. The prior 14-spec focused suite took about 21.5 minutes in the 2-GiB local review sandbox (147 passed, 2 intentionally skipped); the expanded all-applicable suite is now divided across four shards. The cross-repository Shirone job now builds and validates the npm tarball, including its CLI lifecycle and Astro build/dev smoke checks. Changes under `src/integration/` or other package-mode wiring should still follow [npm package mode](./npm-package-mode.md) and the [packaging contract](./packaging-contract.md); source-mode checks alone are not package-mode evidence.

## Local validation order

After changing Markdown processing, i18n modules, or test loading paths, run:

```powershell
pnpm.cmd exec biome ci ./src
npx.cmd astro check
pnpm.cmd check:manifest
node --test "tests/**/*.test.mjs"
pnpm.cmd check:localization-disabled
git diff --check
```

Do not run `astro check` in parallel with content-sync tests. Astro check triggers content synchronization, while `tests/content/*` uses temporary repository fixtures; concurrent runs can cause false failures such as empty stderr. Config-overlay tests inside `node --test "tests/**/*.test.mjs"` also temporarily write intentionally invalid keys (such as `bioo`) to `src/user/user-config.ts` and restore them in `finally`; running `astro check`, `pnpm type-check` / `tsc`, or `svelte-check` concurrently can read that intermediate file and report false `user-config.ts` errors. Run the complete unit suite strictly after all type and Astro diagnostics have finished.

## GitHub Actions diagnosis

Inspect the run summary first, then the failed job logs:

```powershell
gh run view <run-id> --json status,conclusion,headSha,jobs,url
gh run view <run-id> --job <job-id> --log-failed
```

Reproduce the failed step locally with the same Node major version and command. Keep build, diagnostics, and unit-test failures separate; change implementation only when the failure reproduces in an isolated run.

## Before committing

- Review `git diff` and confirm locale files contain only required import or formatting changes.
- Stage paths explicitly. Never use `git add -A`, which can include `Shirone-Content/`, temporary fixtures, or build output.
- Use a conventional commit such as `fix(markdown): support direct Node markdown tests`.
