import { describe, expect, it } from "vitest";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";

// Admin-superset can_use shipped the raw feature arg (batch4's
// membership twin sealed this shape, the base face missed it): an
// unbounded or lone-surrogate name echoed whole — UTF-8 encoding
// silently rewrites a lone surrogate to U+FFFD — and a smuggled
// session role echoed raw. Malformed names are never echoed,
// roles are the producer closed set, verdict reasons likewise.
function fakeEnv() {
  const DB = {
    prepare() {
      return {
        bind() { return this; },
        async first() { return { ok: 1 }; },
        async all() { return { results: [] }; },
        async run() { return { success: true }; },
      };
    },
  };
  return { DB } as never;
}

const member = { session: { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 } };
const admin = { session: { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 } };

describe("cockpit admin-superset can_use echo face", () => {
  it("malformed feature names are refused unnamed, clean paths unchanged", async () => {
    const b = buildCockpitBackends(fakeEnv());
    const canUse = b["admin-superset"]!.can_use;
    for (const bad of ["", "x".repeat(129), "bad\ud800x", "bad\udc00", 42, null, ["chart"], { f: "chart" }]) {
      const r = (await canUse(bad, admin)) as Record<string, unknown>;
      expect(r).toEqual({
        feature: null, can_use: false, role: "admin", reason: "unknown_feature",
      });
      expect(JSON.stringify(r)).not.toContain("\ufffd");
    }
    // In-bound unknown names still named for diagnosis, astral kept.
    expect(await canUse("nope_\u{1F600}", member)).toMatchObject({
      feature: "nope_\u{1F600}", can_use: false, role: "member",
      reason: "unknown_feature",
    });
    expect(await canUse("chart", member)).toMatchObject({
      feature: "chart", can_use: true, role: "member", membership_gate: false,
    });
    expect(await canUse("matrix_social", admin)).toMatchObject({
      feature: "matrix_social", can_use: false, role: "admin",
      reason: "off_reserved",
    });
    expect(await canUse("data_sale", admin)).toMatchObject({
      can_use: true, role: "admin", reason: "admin_superset_no_membership_gate",
    });
    expect(await canUse("data_sale", member)).toMatchObject({
      can_use: false, role: "member", reason: "needs_entitlement",
      entitlement_reason: "switch_off",
    });
  });

  it("smuggled session role echoes null and never gains admin", async () => {
    const b = buildCockpitBackends(fakeEnv());
    const canUse = b["admin-superset"]!.can_use;
    const polluted = {
      session: { userId: "usr-x", role: "admin\ud800" + "x".repeat(200), exp: 1_900_000_000 },
    } as never;
    const r = (await canUse("chart", polluted)) as Record<string, unknown>;
    expect(r).toMatchObject({ feature: "chart", can_use: true, role: null });
    expect(JSON.stringify(r)).not.toContain("\ufffd");
    const impostor = {
      session: { userId: "usr-x", role: "Admin", exp: 1_900_000_000 },
    } as never;
    expect(await canUse("data_sale", impostor)).toMatchObject({
      can_use: false, role: null, reason: "needs_entitlement",
    });
  });
});
