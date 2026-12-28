import { describe, expect, it } from "vitest";
import { planMemberCenterFace } from "../../src/lib/membership-member-center-face-core";
import { appendAccountRecord } from "../../src/lib/membership-account-record-core";

const NOW = Date.parse("2026-12-23T00:00:00Z");
function ledger() {
  let rows: any[] = [];
  for (const e of [
    { accountId: "u1", kind: "register", at: "2026-12-01T00:00:00Z", tier: "free", detailZh: "注册" },
    { accountId: "u1", kind: "upgrade", at: "2026-12-02T00:00:00Z", tier: "medium", detailZh: "升级", expiresAt: "2027-12-02T00:00:00Z" },
  ]) {
    const r: any = appendAccountRecord(rows, e);
    expect(r.ok).toBe(true);
    rows = r.ledger;
  }
  return rows;
}
const dbOf = (rows: any[]) => ({
  prepare: () => ({
    bind: (accountId: string) => ({
      all: async () => ({ results: rows.filter((r) => r.account_id === accountId) }),
    }),
  }),
});

describe("member center own face", () => {
  it("inherited admin/allowed/config do not impersonate", async () => {
    const fakeAdmin: any = Object.create({ role: "admin" });
    fakeAdmin.userId = "u2";
    const denied: any = await planMemberCenterFace(dbOf(ledger()) as any,
      fakeAdmin, "u1", {}, NOW);
    expect(denied).toMatchObject({ ok: false, reason: "cannot_read_other_user" });

    const verdicts: any = {
      iot_connect: Object.create({ allowed: true, tier: "advanced_entitlement" }),
      chart_basic: { allowed: true, tier: "basic_free" },
    };
    const cfg: any = Object.create({ version: 9, tiers: { medium: ["iot_connect"] } });
    const r: any = await planMemberCenterFace(dbOf(ledger()) as any,
      { userId: "u1", role: "member" }, undefined, verdicts, NOW, cfg);
    expect(r.switches.map((s: any) => s.feature)).toEqual(["chart_basic"]);
    expect(r.switch_on_count).toBe(1);
    expect(r.tier_switches).toBeNull();
    expect(r.tier_switch_config_version).toBeNull();
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });

  it("accessors never invoked; hidden role/verdict dropped; bad target refused", async () => {
    let calls = 0;
    const session: any = { userId: "u2" };
    Object.defineProperty(session, "role", {
      enumerable: true, get: () => { calls++; return "admin"; },
    });
    const denied: any = await planMemberCenterFace(dbOf(ledger()) as any,
      session, "u1", {}, NOW);
    expect(denied.ok).toBe(false);
    expect(calls).toBe(0);

    const verdict: any = {};
    Object.defineProperty(verdict, "allowed", {
      enumerable: true, get: () => { calls++; return true; },
    });
    const hidden: any = {};
    Object.defineProperty(hidden, "allowed", { value: true });
    const r: any = await planMemberCenterFace(dbOf(ledger()) as any,
      { userId: "u1", role: "member" }, undefined,
      { iot_connect: verdict, chart_basic: hidden,
        "emoji_😀": { allowed: true, reason: "ok" } } as any, NOW);
    expect(calls).toBe(0);
    expect(r.switches.map((s: any) => s.feature)).toEqual(["emoji_😀"]);
    expect(JSON.stringify(r)).not.toContain("�");

    for (const bad of ["x".repeat(129), "bad\ud800", ""]) {
      const b: any = await planMemberCenterFace(dbOf(ledger()) as any,
        { userId: "a1", role: "admin" }, bad, {}, NOW);
      expect(b).toMatchObject({ ok: false, reason: "cannot_read_other_user" });
    }
  });

  it("clean producer shape unchanged incl. canvas config and admin audit", async () => {
    const r: any = await planMemberCenterFace(dbOf(ledger()) as any,
      { userId: "a1", role: "admin" }, "u1",
      { iot_connect: { allowed: true, tier: "advanced_entitlement" } },
      NOW, { version: 3, tiers: { medium: ["buy_goods", "iot_connect"] } });
    expect(r.ok).toBe(true);
    expect(r.scope).toBe("admin_panel");
    expect(r.current_tier).toBe("medium");
    expect(r.switch_on_count).toBe(1);
    expect(r.tier_switches).toEqual(["buy_goods", "iot_connect"]);
    expect(r.tier_switch_config_version).toBe(3);
    // sparse/inherited tier-switch entries do not render
    const sparse: any[] = [];
    sparse[1] = "iot_connect";
    const s: any = await planMemberCenterFace(dbOf(ledger()) as any,
      { userId: "u1", role: "member" }, undefined, {}, NOW,
      { version: 1, tiers: { medium: sparse } });
    expect(s.tier_switches).toEqual(["iot_connect"]);
  });
});
