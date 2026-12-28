import { describe, expect, it } from "vitest";
import { evaluateDataFreshness } from "../../src/lib/data-freshness-core";
const D = 86400_000;
const NOW = 1766534400000;
const row = () => ({ source: "a", entries: 1, latest_at: NOW - D, expected_interval_days: 1 });

describe("data freshness own face (sellable=0)", () => {
  it("clean row passes, sellable=0", () => {
    const r = evaluateDataFreshness([row()], NOW) as any;
    expect(r.sources[0].state).toBe("fresh");
    expect(r.sellable).toBe(0);
  });
  it("inherited fields read absent, accessor never called", () => {
    const inherited = Object.create(row());
    expect(() => evaluateDataFreshness([inherited], NOW)).toThrow("bad_data_freshness_input");
    let calls = 0;
    const acc: any = row();
    Object.defineProperty(acc, "entries", { enumerable: true, get() { calls++; return 1; } });
    expect(() => evaluateDataFreshness([acc], NOW)).toThrow("bad_data_freshness_input");
    expect(calls).toBe(0);
  });
  it("hidden/symbol/ghost keys and polluted array refused", () => {
    const hidden: any = row();
    Object.defineProperty(hidden, "extra", { enumerable: false, value: 1 });
    expect(() => evaluateDataFreshness([hidden], NOW)).toThrow();
    const sym: any = row(); sym[Symbol("x")] = 1;
    expect(() => evaluateDataFreshness([sym], NOW)).toThrow();
    expect(() => evaluateDataFreshness([{ ...row(), ghost: 1 } as never], NOW)).toThrow();
    const arr: any = [row()]; arr.extra = 1;
    expect(() => evaluateDataFreshness(arr, NOW)).toThrow();
    const sparse: any = [row()]; sparse.length = 3;
    expect(() => evaluateDataFreshness(sparse, NOW)).toThrow();
  });
  it("oversized rows/source and lone surrogate refused", () => {
    expect(() => evaluateDataFreshness(
      Array.from({ length: 4097 }, (_, i) => ({ ...row(), source: `s${i}` })), NOW)).toThrow();
    expect(() => evaluateDataFreshness([{ ...row(), source: "x".repeat(257) }], NOW)).toThrow();
    expect(() => evaluateDataFreshness([{ ...row(), source: "a\uD800" }], NOW)).toThrow();
  });
});
