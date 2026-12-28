import { describe, expect, it } from "vitest";
import { planAladdinDispatch } from "../../src/lib/aladdin-dispatch-core";

const ok = (sourceId: string) => ({
  sourceId, cadence: "daily", enabled: true,
  locks: { official: true, cross: true, liveGrab: true },
  licence: "verified_ok", firstGrabReleased: true,
});
const round = (sources: unknown) =>
  planAladdinDispatch({ roundId: "r1", cadence: "daily", sources });

describe("aladdin dispatch list bound", () => {
  it("clean list dispatches, sellable stays 0", () => {
    const p = round([ok("world-bank")]);
    expect(p.expected).toEqual(["world-bank"]);
    expect(p.rejected).toEqual([]);
    expect(p.sellable).toBe(0);
  });
  it("ghost/hidden/symbol list keys refuse whole round, getter zero calls", () => {
    let calls = 0;
    const ghost: unknown[] = [ok("a")];
    Object.defineProperty(ghost, "extra", {
      enumerable: true, get() { calls++; return ok("b"); },
    });
    const hidden: unknown[] = [ok("a")];
    Object.defineProperty(hidden, "extra", { enumerable: false, value: ok("b") });
    const sym: unknown[] = [ok("a")];
    (sym as unknown as Record<symbol, unknown>)[Symbol("x")] = ok("b");
    const hiddenEl: unknown[] = [ok("a")];
    Object.defineProperty(hiddenEl, "0", { enumerable: false, value: ok("a") });
    for (const sources of [ghost, hidden, sym, hiddenEl]) {
      const p = round(sources);
      expect(p.dispatch).toEqual([]);
      expect(p.expected).toEqual([]);
      expect(p.rejected).toContain("sources_extra_key");
      expect(p.sellable).toBe(0);
    }
    expect(calls).toBe(0);
  });
});
