import { describe, expect, it } from "vitest";
import {
  judgeConsoleReport,
  planCockpitConsoleZero,
} from "../../src/lib/cockpit-console-zero-core";

describe("cockpit console zero own face", () => {
  it("inherited counts/flags never impersonate a declared report or plan", () => {
    const report = Object.create({
      consoleErrors: 3,
      consoleWarnings: 2,
      namedFailures: ["mount_failed:🚀"],
    });
    const judged = judgeConsoleReport(report);
    expect(judged.named).toBe("console_clean");
    expect(judged.named_failures).toBe(0);
    const plan = planCockpitConsoleZero(
      Object.create({ silent: true, consoleErrorAllowed: true }),
    );
    expect(plan.console_zero).toBe(true);
    expect(plan.price).toBeNull();
  });

  it("ghost/hidden/symbol/accessor/null inputs are named rejects, getters never run", () => {
    let calls = 0;
    const accessor = {};
    Object.defineProperty(accessor, "consoleErrors", {
      enumerable: true,
      get() {
        calls += 1;
        return 0;
      },
    });
    const hidden = {};
    Object.defineProperty(hidden, "silent", { value: true });
    for (const bad of [
      { sellable: 1 },
      accessor,
      null,
      [],
      "clean",
    ] as never[]) {
      expect(() => judgeConsoleReport(bad)).toThrow(
        "invalid_console_report_input",
      );
    }
    expect(() => planCockpitConsoleZero(hidden as never)).toThrow(
      "invalid_console_zero_input",
    );
    expect(() =>
      planCockpitConsoleZero({ [Symbol("x")]: 1 } as never),
    ).toThrow("invalid_console_zero_input");
    expect(calls).toBe(0);
  });

  it("planted counts never read clean; clean producer shape still judges", () => {
    for (const bad of ["2", -1, 0.5, NaN, Infinity, 1_000_001]) {
      expect(() =>
        judgeConsoleReport({ consoleErrors: bad as never }),
      ).toThrow("invalid_console_report_input");
    }
    const dirty = judgeConsoleReport({
      consoleErrors: 2,
      uncaught: ["🚀"],
      namedFailures: ["mount_failed:🚀"],
    });
    expect(dirty.ok).toBe(false);
    expect(dirty.named).toBe("console_dirty:errors=2:warnings=0");
    expect(dirty.uncaught_captured).toBe(1);
    expect(JSON.stringify(dirty)).not.toContain("\uFFFD");
    // batch10 caller passes present-undefined args
    expect(
      planCockpitConsoleZero({ silent: undefined, consoleErrorAllowed: undefined })
        .console_zero,
    ).toBe(true);
    expect(() => planCockpitConsoleZero({ silent: true })).toThrow(
      "console_zero_silent_forbidden",
    );
  });
});
