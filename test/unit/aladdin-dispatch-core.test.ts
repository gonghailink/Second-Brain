import { describe, expect, it } from "vitest";
import { planAladdinDispatch } from "../../src/lib/aladdin-dispatch-core";

const ok = (sourceId: string, extra: object = {}) => ({
  sourceId, cadence: "daily", enabled: true,
  locks: { official: true, cross: true, liveGrab: true },
  licence: "verified_ok", firstGrabReleased: true, ...extra,
});

describe("aladdin dispatch D4", () => {
  it("dispatches only collectable cadence-matching enabled, expected feeds batch ledger", () => {
    const p = planAladdinDispatch({ roundId: "20261228-daily-0800", cadence: "daily", sources: [
      ok("world-bank"), ok("adsb", { cadence: "hourly" }),
      ok("sipri", { licence: "stopped" }), ok("new-src", { locks: { official: true } }),
      ok("off", { enabled: false }), ok("world-bank"),
    ]});
    expect(p.expected).toEqual(["world-bank"]);
    expect(p.dispatch[0].idempotencyKey).toBe("20261228-daily-0800:world-bank");
    expect(p.skipped.map((s) => s.sourceId)).toEqual(["adsb", "sipri", "new-src", "off", "world-bank"]);
    expect(p.skipped[1].reasons).toContain("licence_stopped");
    expect(p.skipped[2].reasons).toContain("lock_cross_missing");
    expect(p.sellable).toBe(0);
  });
  it("no round/cadence dispatches nothing; dirty ids rejected named", () => {
    const p = planAladdinDispatch({ cadence: "monthly", sources: [ok("a"), ok("bad\uD800")] });
    expect(p.dispatch).toEqual([]);
    expect(p.rejected).toContain("round_id_missing_or_dirty");
    expect(p.rejected).toContain("cadence_unknown");
  });
  it("inherited locks/enabled never impersonate, getter never called", () => {
    let calls = 0;
    const row = Object.create({ enabled: true, licence: "verified_ok", firstGrabReleased: true,
      locks: { official: true, cross: true, liveGrab: true } });
    row.sourceId = "ghost"; row.cadence = "daily";
    Object.defineProperty(row, "enabled", { enumerable: true, get() { calls++; return true; } });
    const p = planAladdinDispatch({ roundId: "r1", cadence: "daily", sources: [row] });
    expect(p.dispatch).toEqual([]);
    expect(calls).toBe(0);
    expect(JSON.stringify(p)).not.toContain("\uFFFD");
  });
});
