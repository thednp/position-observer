import { defineConfig } from "vite-plus";
import { playwright } from "vite-plus/test/browser-playwright";

/**
 * Removes only Istanbul coverage directives from library source before bundling.
 * This is build-time only: tests continue using the source-level directives.
 * The filter is intentionally narrow and preserves legal, JSDoc, and annotation
 * comments such as `@__PURE__`, `@__NO_SIDE_EFFECTS__`, and `@vite-ignore`.
 */
const stripCoverageDirectives = () => ({
  name: "strip-coverage-directives",
  transform(code: string, id: string) {
    if (!id.endsWith("src/index.ts")) return null;

    return {
      code: code
        .replace(/\/\* istanbul ignore[\s\S]*?\*\//g, "")
        .replace(/\/\/ istanbul ignore[^\r\n]*/g, ""),
      map: null,
    };
  },
});

export default defineConfig({
  staged: {
    "*": "vp check --fix",
  },
  test: {
    // Vitest v4 compatibility: preserve mock call history.
    // Remove after tests no longer rely on calls from setup or earlier tests.
    // https://viteplus.dev/guide/vitest-v5#remove-unneeded-compatibility-settings
    // https://vitest.dev/guide/migration/#clearmocks-is-enabled-by-default
    clearMocks: false,
    css: true,
    globals: true,
    coverage: {
      provider: "istanbul",
      reporter: ["html", "text", "lcov"],
      enabled: true,
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/util/init.ts"],
    },
    browser: {
      locators: {
        // Vitest v4 compatibility: keep partial, case-insensitive locator matching.
        // Remove after updating locators for full, case-sensitive matches.
        // https://viteplus.dev/guide/vitest-v5#remove-unneeded-compatibility-settings
        // https://vitest.dev/guide/migration/#locators-are-strict-by-default
        exact: false,
      },
      enabled: true,
      provider: playwright({}),
      instances: [{ browser: "chromium" }],
      ui: false,
      headless: true,
    },
  },
  fmt: {
    ignorePatterns: ["dist/**", "docs/**"],
  },
  lint: {
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: { "vite-plus/prefer-vite-plus-imports": "error" },
    options: { typeAware: true, typeCheck: true },
    ignorePatterns: ["dist/**", "docs/**", "demo/**", "test/**"],
  },
  pack: {
    plugins: [stripCoverageDirectives()],
    exports: true,
    target: "esnext",
    entry: {
      index: "src/index.ts",
    },
    format: ["esm"],
    platform: "neutral",
    dts: true,
    clean: true,
    sourcemap: true,
    globalName: "PositionObserver",
    outputOptions: {
      comments: {
        legal: true,
        jsdoc: true,
        annotation: true,
      },
      sourcemapExcludeSources: true,
    },
    deps: {
      // tsdown <0.23 compatibility: resolve external dependency subpaths.
      // Remove to preserve subpath imports as written (the new default).
      // https://tsdown.dev/options/dependencies#deps-resolvedepsubpath
      resolveDepSubpath: true,
      // skipNodeModulesBundle: true,
      neverBundle: ["@thednp/shorty"],
    },
  },
});
