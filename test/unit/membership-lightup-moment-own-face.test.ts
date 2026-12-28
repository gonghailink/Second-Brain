import { describe, expect, it } from "vitest";
import {
  decideLightupSeen, planLightupFace,
} from "../../src/lib/membership-lightup-moment-core";

const NOW = Date.parse("2026-12-28T00:00:00Z");
const grant = (id: string, feature: string, at: number, extra: any = {}) => ({
  id, event: "membership_entitlement_set",
  payload: JSON.stringify({ feature, action: "grant", ...extra }),
  created_at: at,
});
function dbOf(events: any[], seen?: any) {
  return {
    prepare: (sql: string) => ({
      bind: (...args: unknown[]) => {
        if (seen) { seen.sql = sql; seen.binds = args; }
        return { all: async () => ({ results: events }) };
      },
    }),
  };
}

describe("lightup moment own face", () => {
  it("inherited/hidden/accessor admin does not impersonate", async () => {
    const inherited: any = Object.create({ role: "admin", userId: "root" });
    const r1: any = await planLightupFace(
      dbOf([grant("e1", "marketing_copy", NOW - 1000)]) as any,
      inherited, "u1", NOW);
    expect(r1).toMatchObject({ ok: false, reason: "cannot_read_other_user" });
    let calls = 0;
    const accessor: any = { userId: "u1" };
    Object.defineProperty(accessor, "role", {
      enumerable: true, get: () => { calls++; return "admin"; },
    });
    const r2: any = await planLightupFace(
      dbOf([]) as any, accessor, "u2", NOW);
    expect(r2.ok).toBe(false);
    expect(calls).toBe(0);
    const hidden: any = { userId: "u1" };
    Object.defineProperty(hidden, "role", { value: "admin" });
    const r3: any = await planLightupFace(
      dbOf([]) as any, hidden, "u2", NOW);
    expect(r3.ok).toBe(false);
    // Seen gate: inherited/accessor pending entry does not count.
    const pending: any = [];
    Object.defineProperty(pending, "0", {
      enumerable: true, get: () => { calls++; return "e1"; },
    });
    pending.length = 1;
    expect(decideLightupSeen("e1", pending))
      .toMatchObject({ ok: false, reason: "unknown_lightup_moment" });
    expect(decideLightupSeen("e1\uD800", ["e1\uD800"]))
      .toMatchObject({ ok: false, reason: "invalid_lightup_moment" });
    expect(calls).toBe(0);
  });
  it("dirty target refused, SQL window binds, polluted rows dropped, astral kept", async () => {
    for (const bad of ["x".repeat(129), "a\uD800b", "a\u0001b", " "]) {
      const r: any = await planLightupFace(
        dbOf([]) as any, { userId: "u1", role: "member" }, bad, NOW);
      expect(r.ok).toBe(false);
      expect(JSON.stringify(r)).not.toContain("\uFFFD");
    }
    const seen: any = {};
    const astral = "u1\u{1F600}";
    const events = [
      grant("future", "marketing_copy", NOW + 999999999),
      { ...grant("text", "marketing_copy", NOW - 1000), created_at: "text" },
      Object.create(grant("ghost", "marketing_copy", NOW - 1000)),
      grant("e1", "marketing_copy", NOW - 1000),
      grant("e2", "tier:medium", NOW - 500, { expires_at: "9999999999999" }),
    ];
    const r: any = await planLightupFace(
      dbOf(events, seen) as any,
      { userId: astral, role: "member" }, undefined, NOW);
    expect(r.ok).toBe(true);
    expect(r.account_id).toBe(astral);
    expect(r.sellable).toBe(0);
    expect(seen.sql).toContain("created_at > 0 AND created_at <= ?");
    expect(seen.sql).toContain("length(payload) BETWEEN 1 AND 16384");
    expect(seen.binds).toEqual([astral, NOW + 60000]);
    expect(r.pending.map((p: any) => p.moment_id)).toEqual(["e1", "e2"]);
    expect(JSON.stringify(r)).not.toContain("\uFFFD");
  });
  it("clean admin still reads other, bad clock does not crash", async () => {
    const admin: any = await planLightupFace(
      dbOf([grant("e1", "marketing_copy", NOW - 1000)]) as any,
      { userId: "root", role: "admin" }, "u1", NOW);
    expect(admin.ok).toBe(true);
    expect(admin.pending_count).toBe(1);
    expect(admin.price).toBeNull();
    expect(admin.purchasable).toBe(false);
    const badClock: any = await planLightupFace(
      dbOf([]) as any, { userId: "u1", role: "member" },
      undefined, Number.NaN);
    expect(badClock.ok).toBe(true);
    expect(decideLightupSeen("e1", ["e1"]))
      .toMatchObject({ ok: true, already_seen: false });
  });
});
