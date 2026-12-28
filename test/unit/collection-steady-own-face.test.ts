import { describe, expect, it } from "vitest";
import { evaluateCollectionSteady } from "../../src/lib/collection-steady-core";

const H = 3600_000, NOW = 1766534400000;
const row = (source = "unctad") => ({ source, entries: 5, latest_at: NOW - H });

describe("collection steady own face (sellable=0)", () => {
  it("clean rows pass, sellable=0", () => {
    const r = evaluateCollectionSteady([row(), row("bls")], NOW) as any;
    expect(r.verdict).toBe("steady");
    expect(r.sellable).toBe(0);
    expect(r.source_count).toBe(2);
  });
  it("inherited fields read absent", () => {
    const inherited = Object.create({ entries: 5 });
    inherited.source = "a"; inherited.latest_at = NOW - H;
    expect(() => evaluateCollectionSteady([inherited], NOW)).toThrow();
  });
  it("accessor refused without being called", () => {
    let calls = 0;
    const evil: any = { source: "a", latest_at: NOW - H };
    Object.defineProperty(evil, "entries", {
      enumerable: true,
      get() { calls++; return 5; },
    });
    expect(() => evaluateCollectionSteady([evil], NOW)).toThrow();
    expect(calls).toBe(0);
  });
  it("hidden/symbol/ghost keys, duplicate source, array pollution refused", () => {
    const hidden: any = row();
    Object.defineProperty(hidden, "extra", { value: 1, enumerable: false });
    expect(() => evaluateCollectionSteady([hidden], NOW)).toThrow();
    const sym: any = row(); sym[Symbol("x")] = 1;
    expect(() => evaluateCollectionSteady([sym], NOW)).toThrow();
    expect(() => evaluateCollectionSteady([{ ...row(), ghost: 1 } as never], NOW)).toThrow();
    expect(() => evaluateCollectionSteady([row(), row()], NOW)).toThrow();
    const polluted: any = [row()]; polluted.extra = 1;
    expect(() => evaluateCollectionSteady(polluted, NOW)).toThrow();
  });
  it("row/source caps and lone surrogate refused", () => {
    const many = Array.from({ length: 4097 }, (_, i) => row(`s${i}`));
    expect(() => evaluateCollectionSteady(many, NOW)).toThrow();
    expect(() => evaluateCollectionSteady([row("x".repeat(257))], NOW)).toThrow();
    expect(() => evaluateCollectionSteady([row("\uD800x")], NOW)).toThrow();
  });
});
