import { describe, expect, it } from "vitest";
import { evaluateCollectionCadence } from "../../src/lib/collection-cadence-core";

const D = 86400_000;
const NOW = 1766534400000;
const base = () => ({
  source: "daily-src",
  active_at: Array.from({ length: 14 }, (_, i) => NOW - i * D),
});

describe("collection cadence own face (sellable=0)", () => {
  it("clean row steady, sellable=0", () => {
    const r = evaluateCollectionCadence([base()], NOW) as any;
    expect(r.verdict).toBe("steady");
    expect(r.sellable).toBe(0);
  });

  it("inherited absent, accessor zero-call, ghost/hidden refused", () => {
    expect(() =>
      evaluateCollectionCadence([Object.create(base())], NOW),
    ).toThrow();
    let calls = 0;
    const row: any = base();
    Object.defineProperty(row, "active_at", {
      enumerable: true,
      get() { calls++; return [NOW]; },
    });
    expect(() => evaluateCollectionCadence([row], NOW)).toThrow();
    expect(calls).toBe(0);
    expect(() =>
      evaluateCollectionCadence([{ ...base(), sellable: 1 } as never], NOW),
    ).toThrow();
    const hidden: any = base();
    Object.defineProperty(hidden, "extra", { value: 1 });
    expect(() => evaluateCollectionCadence([hidden], NOW)).toThrow();
  });

  it("polluted arrays, duplicate source, caps refused", () => {
    const polluted: any = [base()];
    polluted.extra = 1;
    expect(() => evaluateCollectionCadence(polluted, NOW)).toThrow();
    const elem: any = base();
    let calls = 0;
    Object.defineProperty(elem.active_at, "0", {
      enumerable: true,
      get() { calls++; return NOW; },
    });
    expect(() => evaluateCollectionCadence([elem], NOW)).toThrow();
    expect(calls).toBe(0);
    expect(() =>
      evaluateCollectionCadence([base(), base()], NOW),
    ).toThrow();
    const many = Array.from({ length: 4097 }, (_, i) => ({
      source: `s${i}`, active_at: [NOW],
    }));
    expect(() => evaluateCollectionCadence(many, NOW)).toThrow();
    const flood: any = base();
    flood.active_at = Array.from({ length: 4097 }, () => NOW);
    expect(() => evaluateCollectionCadence([flood], NOW)).toThrow();
  });
});
