import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { judgeConsoleReport, planCockpitConsoleZero } from "../../src/lib/cockpit-console-zero-core";

describe("cockpit console zero", () => {
  it("plan: console error forbidden, capture both, price null", () => {
    const p = planCockpitConsoleZero();
    expect(p.console_zero).toBe(true);
    expect(p.console_error_allowed).toBe(false);
    expect(p.capture_uncaught).toBe(true);
    expect(p.capture_unhandled_rejection).toBe(true);
    expect(p.failure_channel).toBe("named_state_not_console");
    expect(p.price).toBeNull();
    expect(() => planCockpitConsoleZero({ silent: true })).toThrow();
    expect(() => planCockpitConsoleZero({ consoleErrorAllowed: true })).toThrow();
  });
  it("judge: clean passes, dirty named, captured counted", () => {
    expect(judgeConsoleReport({}).named).toBe("console_clean");
    const d = judgeConsoleReport({ consoleErrors: 2, consoleWarnings: 1, uncaught: ["a"], namedFailures: ["mount_failed:x"] });
    expect(d.ok).toBe(false);
    expect(d.named).toContain("console_dirty");
    expect(d.uncaught_captured).toBe(1);
    expect(d.named_failures).toBe(1);
  });
  it("full audit: no cockpit client writes console error/warn", () => {
    const dir = join(process.cwd(), "public/js");
    const files = readdirSync(dir).filter((f) => f.startsWith("cockpit-") && f.endsWith(".js"));
    expect(files.length).toBeGreaterThan(80);
    for (const f of files) {
      const t = readFileSync(join(dir, f), "utf8");
      expect(t, f).not.toMatch(/console\.(error|warn)\s*\(/);
    }
  });
  it("client captures uncaught + rejection, guards name into state", () => {
    const c = readFileSync(join(process.cwd(), "public/js/cockpit-console-zero.js"), "utf8");
    expect(c).toContain('addEventListener("error"');
    expect(c).toContain('addEventListener("unhandledrejection"');
    expect(c).toContain("__cockpitNameError");
    for (const f of ["cockpit-mount-guard.js", "cockpit-endpoint-guard.js"]) {
      const t = readFileSync(join(process.cwd(), "public/js", f), "utf8");
      expect(t, f).toContain("__cockpitNameError");
    }
  });
  it("wiring: handler, whitelist, degraded, index first", () => {
    const b10 = readFileSync(join(process.cwd(), "src/lib/cockpit-ui-backends-batch10.ts"), "utf8");
    const api = readFileSync(join(process.cwd(), "src/lib/cockpit-ui-api-core.ts"), "utf8");
    const deg = readFileSync(join(process.cwd(), "src/lib/cockpit-degraded-render-core.ts"), "utf8");
    const idx = readFileSync(join(process.cwd(), "public/index.html"), "utf8");
    expect(b10).toContain("cockpit_console_zero");
    expect(api).toContain('"cockpit_console_zero"');
    expect(deg).toContain('"cockpit_console_zero"');
    expect(idx.indexOf("cockpit-console-zero.js")).toBeLessThan(idx.indexOf("cockpit-endpoint-guard.js"));
  });
});
