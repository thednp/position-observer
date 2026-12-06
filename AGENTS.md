# AGENTS.md

Guide for AI coding agents working in this repository.

## Project

**PositionObserver** (`@thednp/position-observer`) is a lightweight TypeScript utility that replaces `scroll`/`resize` listeners. Built on `IntersectionObserver` and `requestAnimationFrame`, it asynchronously observes changes in a target element's viewport-relative `top`/`left` position and its root's `clientWidth`/`clientHeight`.

- Repository: `thednp/position-observer`
- Version: `1.2.1` (`package.json:3`)
- License: MIT
- Homepage: https://thednp.github.io/position-observer/
- Published package: https://www.npmjs.com/package/@thednp/position-observer

## Stack

- **Language:** TypeScript with strict checking, `ESNext`, and bundler resolution (`tsconfig.json`)
- **Toolchain:** Vite+ (`vp`, `vpr`, `vpx`) for dependencies, development, builds, tests, linting, and formatting
- **Build:** `vp pack`, configured in `vite.config.ts:67`; emits ESM, declarations, and source maps to `dist/`. `stripCoverageDirectives()` (`vite.config.ts:10`) removes only Istanbul coverage directives before bundling. Keep `outputOptions.comments.annotation` (`vite.config.ts:84`) enabled to preserve pure/import annotations
- **Tests:** Vitest 5 through Vite+, Playwright, and headless Chromium (`vite.config.ts:8`)
- **Coverage:** Istanbul (`vite.config.ts:16`)
- **Lint/format:** Vite+ Oxlint and Oxfmt (`vite.config.ts:38`)
- **Dependencies:** Vite+ package management with pnpm workspace catalogs (`pnpm-workspace.yaml`)
- **Runtime dependencies:** none
- **Node:** package engines declare `>=16`; CI uses Node 26

Deno/JSR configuration and publishing were removed in v1.2.0. Do not reintroduce `deno.json`, `scripts/update-deno.js`, or Deno workflow steps unless explicitly requested.

## Installation

For consumers:

```sh
npm i @thednp/position-observer
# or pnpm add @thednp/position-observer
# or bun add @thednp/position-observer
# or vp add @thednp/position-observer # Vite+
```

For repository development:

```sh
vp install
vpx playwright install
```

## Commands

```sh
vpr dev                 # Vite demo at ./demo/index.html on port 8577
vpr serve               # Built docs at ./docs/index.html on port 8577
vpr build               # vp pack -> dist/
vpr build:docs          # Build docs only
vpr build:all           # Build library and docs
vpr test                # Headless Chromium tests with coverage
vpr test:watch          # Headless tests in watch mode
vpr test:ui             # Browser test UI in watch mode
vpr lint                # Vite+ lint for src/
vpr lint:ts             # Same source lint entry point
vpr fix:ts              # Lint with automatic fixes
vpr format              # Format src/
vpr check:ts            # tsc --noEmit
vp check                # Format check + lint + type check
vpr clean-coverage      # Remove coverage output
```

Use Vite+ commands for repository tasks rather than invoking `tsdown`, `vitest`, `deno`, or package-manager-specific equivalents directly.

## Directory Structure

```text
src/index.ts            # Entire library: one PositionObserver class
dist/                   # Generated library artifacts
demo/                   # Vite interactive playground
docs/                   # Generated GitHub Pages documentation
test/
  index.test.ts         # Browser tests
  getMarkup.ts          # Test fixture markup
  styleTip.ts           # Tooltip positioning helper used by tests
  assets/               # Test styles
experiments/            # Manual experiments; excluded from tsconfig
vite.config.ts          # Vite+ build, test, lint, format, and staged-check config
pnpm-workspace.yaml     # Dependency catalogs and compatibility overrides
tsconfig.json           # Strict TypeScript configuration
```

## Architecture

The public API is a single class in `src/index.ts:78`:

```ts
new PositionObserver(callback, options?)
// callback: (entries: IntersectionObserverEntry[], observer: PositionObserver) => void
// options: { root?: Element, rootMargin?: string, threshold?: number | number[] }
```

Key internals:

- `entries` (`src/index.ts:83`) is a public `Map<Element, IntersectionObserverEntry>`.
- `_r` (`src/index.ts:95`) is the PositionObserver root, defaulting to `document.documentElement`. It is **not** the internal IntersectionObserver root, which remains the document (`src/index.ts:260`).
- `_w`/`_h` cache the root's `clientWidth`/`clientHeight`; `_t` stores the animation-frame id.
- `observe()` (`src/index.ts:148`) validates the target, requires `this._r.contains(target)` (`src/index.ts:154`), obtains an initial entry, and starts the frame loop.
- `_rc()` (`src/index.ts:188`) polls each entry, skips disconnected targets (`src/index.ts:202`), and reports changes in `top`/`left` or root dimensions (`src/index.ts:211`).
- `_n()` (`src/index.ts:251`) creates a one-shot IntersectionObserver, resolves its first entry, and disconnects it.
- `getEntry()` and `disconnect()` are at `src/index.ts:278` and `src/index.ts:286`.

Flow: `observe()` -> `_n()` for the initial rect -> `_rc()` frame loop -> fresh one-shot IntersectionObserver per target per frame.

## Conventions

- ESM only (`package.json:33`). Keep package exports (`package.json:35`) aligned with the pack entry (`vite.config.ts:47`).
- Keep the library in `src/index.ts` unless a refactor is explicitly requested.
- Exported types, classes, methods, and properties require JSDoc and explicit types.
- Use native `instanceof Element` and `typeof` guards; there are no runtime helper dependencies.
- Error messages use the `PositionObserver Error` prefix (`src/index.ts:45`).
- Preserve source-level Istanbul coverage directives so tests and coverage stay accurate. Use `// istanbul ignore ...` or `/* istanbul ignore ... */`, but never add `@preserve` to them. `vite.config.ts` strips them from build output through a narrow build-only plugin; do not broaden that filter or disable `outputOptions.comments.annotation` to solve this problem.
- Intentional fire-and-forget promises use the `void` operator (`src/index.ts:158` and `src/index.ts:204`).
- Use Vite+ formatting and linting. Run `vp check` after edits.
- Do not manually edit `dist/` or `docs/assets/`; regenerate them with the build scripts.

## Testing

- Tests run in a real Chromium browser through Playwright.
- Test APIs come from `vite-plus/test` and `vite-plus/test/browser` (`test/index.test.ts:1`).
- Configuration, compatibility options, browser settings, and Istanbul coverage live in `vite.config.ts:8`.
- Run `vpr test` for headless tests or `vpr test:ui` for the interactive UI.
- `test/getMarkup.ts` supplies tooltip DOM; `test/styleTip.ts` contains the positioning behavior exercised by the suite.
- Add tests to `test/index.test.ts` using the existing `page.viewport`, `vi.waitFor`, and synthetic `scrollTo` patterns.

## Gotchas & Active Issues

1. **Root guard inconsistency:** `observe()` uses `root.contains(target)` (an `O(n)` subtree walk), while `_rc()` uses `target.isConnected` (`O(1)`). The guard was briefly unified around `isConnected` in `8d9a043`, then `193089f` restored `contains` only in `observe()`.
2. **Issue #7:** https://github.com/thednp/position-observer/issues/7 requests a non-ancestor root such as a canvas overlay. `contains` blocks that use case. Merely switching to `isConnected` is insufficient because `_rc()` compares absolute viewport `top`/`left`; supporting co-scrolled targets without callbacks requires relative-rect tracking (`targetRect - rootRect`) or an explicit wontfix decision.
3. **Hot-loop scheduling:** `_rc()` creates an IntersectionObserver per target per frame. Its queue resolves before the asynchronous `_n()` promises settle (`src/index.ts:227`), so `updates` can be mutated after resolution. Avoid adding heavy work to this path without addressing that ordering.
4. **Intersection options:** `rootMargin` and `threshold` affect only the `isIntersecting` gate, not position comparisons.
5. **Visibility:** hidden targets can produce unstable bounding rectangles.

## Publish Check

Complete this checklist before committing a version bump, tagging a release, or publishing generated artifacts. A green local build is not sufficient by itself; verify the actual package, generated output, packaging metadata, workflows, and documentation.

### Hard release gates

1. **Generated JavaScript output has no coverage directives**
   - Search all JavaScript files under `/dist`: there must be no `istanbul ignore` directives.
   - Source coverage directives remain for tests and coverage reporting.
   - Coverage removal must be build-time only and must not remove legal, JSDoc, `@__PURE__`, `@__NO_SIDE_EFFECTS__`, or `@vite-ignore` comments.
   - Do not disable `outputOptions.comments.annotation` just to strip coverage comments.

2. **Documentation matches the implementation**
   - `README.md`, `AGENTS.md`, `llms.txt`, and any `wiki/` pages reflect the current API, options, commands, architecture, installation methods, and known issues.
   - Version references in `AGENTS.md`, `llms.txt`, `package.json`, and `CHANGELOG.md` agree.
   - `CHANGELOG.md` has a top-level entry for the release version and date describing user-facing changes.
   - Current Markdown docs include installation instructions in this exact order:

     ```sh
     npm i @thednp/position-observer
     # or pnpm add @thednp/position-observer
     # or bun add @thednp/position-observer
     # or vp add @thednp/position-observer # Vite+
     ```

3. **Package version and dependencies are intentional**
   - `package.json` contains the intended release version bump.
   - Dependencies, devDependencies, workspace catalog pins, and `pnpm-lock.yaml` are current or intentionally pinned.
   - Updating dependencies is a separate reviewed change; `prepublishOnly` must not silently update dependencies as part of publishing.
   - `files`, `types`, `exports`, and Vite+ `pack` entries remain consistent.
   - The packaged tarball contains exactly the intended files.

4. **Tests, checks, and coverage pass**
   - `vp check` passes with no warnings or errors.
   - `vpr test` passes in the configured browser mode.
   - Coverage is 100% for statements, branches, functions, and lines.
   - Playwright is installed before browser tests when required.

5. **GitHub workflows are current and functional**
   - CI and publish workflows use current setup actions and consistent Node/Vite+ versions.
   - CI and publish workflows run the same meaningful checks against released code.
   - Include `vpx playwright install` **only if Playwright is actually required by `package.json`**. It is required for this repository because browser tests depend on `playwright` and `@vitest/browser-playwright` in `devDependencies`; if those are removed, delete the Playwright install steps too.
   - The publish workflow tests the exact tagged code before publishing.
   - Workflows do not reference removed files, tools, or publish targets such as `deno.json`, Deno setup, or JSR publishing.
   - No secrets are committed; required credentials come from GitHub Actions secrets.

6. **No Deno tooling remains**
   - No active `deno.json`, `deno.lock`, `scripts/update-deno.js`, Deno scripts, or Deno/JSR workflow steps remain in source, tests, configuration, or workflows.
   - Check active paths for `deno fmt`, `deno lint`, `deno task`, `deno publish`, and `up:deno` usage. Historical `CHANGELOG.md` notes may mention removed Deno/JSR support, but active tooling must not use Deno.

7. **Repository is release-ready**
   - `dist/` and `docs/` have been rebuilt after the final source, documentation, and configuration changes.
   - The working tree contains only intended release changes.
   - Generated coverage output is not committed.
   - Agents do not create tags, commits, or publications without explicit user approval.

### Quick verification

```sh
vp check
vpr test
vpr build:all
grep -RniE 'istanbul ignore' dist/**/*.js || true
vp pm pack -- --dry-run --ignore-scripts

# Must not return active Deno config/scripts/workflows.
find . -maxdepth 2 \( -name 'deno.json' -o -name 'deno.lock' -o -name 'update-deno.js' \) -not -path './node_modules/*' -print
grep -RniE 'deno (fmt|lint|publish|task)|up:deno' package.json vite.config.ts src test .github || true
```

If any check fails, stop and resolve the root cause before considering the release ready.

## Workflow for Agents

1. Read `src/index.ts` before editing it.
2. Prefer small, behavior-preserving edits unless a behavioral change is requested.
3. Run `vp check`; it must finish with no warnings or errors.
4. Run `vpr test` for behavioral changes. Install Chromium first with `vpx playwright install` if needed.
5. Run `vpr build` after source changes when generated artifacts must be refreshed; use `vpr build:all` for releases or docs updates.
6. Do not commit `coverage/`, `.nyc_output/`, `node_modules/`, or `.vitest/`.
7. Keep `README.md`, `llms.txt`, and `CHANGELOG.md` synchronized with user-facing or tooling changes.
8. Before proposing a release, complete every item in the [Publish Check](#publish-check) section.

## Useful References

- Usage: `README.md`
- Source: `src/index.ts`
- Demo: `demo/script.js`, `demo/index.html`
- Build/test/lint configuration: `vite.config.ts`
- Tests: `test/index.test.ts`
- Dependency catalogs: `pnpm-workspace.yaml`
- Release history: `CHANGELOG.md`
