import { defineConfig, configDefaults } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    // 5 s (the default) is too tight for tests that boot a sqlite-backed corpus or the eval CLI on a CI runner under coverage:
    // two of them timed out there at 5 s though each takes about a second locally.
    testTimeout: 30_000,
    globalSetup: ["./vitest.global-setup.ts"],
    setupFiles: ["./vitest.setup.ts"],
    // .worktrees/ is where this repo's .gitignore expects git worktrees to live.
    // Without this, a checkout with any worktree present runs the whole suite once
    // per worktree — the counts multiply, and in-progress work in a sibling branch
    // reports as a failure of the branch you are actually on. Excluded rather than
    // relocated because the ignore rule already establishes the location.
    // tools/heartbeat-artifact-guard/*.test.mjs are node:test suites, run with
    // `node --test`, not vitest: vitest collects them by filename and reports
    // "No test suite found" (5 files) even though they pass under node --test.
    // docs/aladdin-caam-fix/caam.test.mjs is the same shape and also reads the
    // aladdin engine's ../worker.js, which does not exist in this repo (the
    // mirror here is patch+test only); it runs in the engine repo.
    exclude: [
      ...configDefaults.exclude,
      ".worktrees/**",
      "tools/heartbeat-artifact-guard/**",
      "docs/aladdin-caam-fix/**",
    ],
    // Processed by Vite rather than loaded by node directly, so a test that
    // needs the real OAuth provider (test/integration/oauth-client-expiry.test.ts)
    // can stub its `cloudflare:workers` import with vi.mock. Every other test
    // replaces the whole package in vitest.setup.ts and never loads it.
    server: { deps: { inline: ["@cloudflare/workers-oauth-provider"] } },
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts", "public/utils.js"],
      reporter: ["text", "html", "json-summary", "json"],
      reportsDirectory: "coverage",
    },
  },
});
