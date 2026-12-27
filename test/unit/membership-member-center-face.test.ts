import { describe, expect, it } from "vitest";
import client from "../../public/js/membership-member-center.js";
import { planMemberCenterFace } from "../../src/lib/membership-member-center-face-core";
import { appendAccountRecord } from "../../src/lib/membership-account-record-core";

const NOW = Date.parse("2026-12-23T00:00:00Z");
function ledger(tier = "medium") {
  let rows: any[] = [];
  const add = (e: any) => {
    const r: any = appendAccountRecord(rows, e);
    expect(r.ok).toBe(true);
    rows = r.ledger;
  };
  add({ accountId: "u1", kind: "register", at: "2026-12-01T00:00:00Z", tier: "free", detailZh: "注册自动免费档" });
  if (tier !== "free") {
    add({ accountId: "u1", kind: "upgrade", at: "2026-12-02T00:00:00Z", tier, detailZh: "付费升级", expiresAt: "2027-12-02T00:00:00Z" });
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
const verdicts = {
  chart_basic: { allowed: true, tier: "basic_free" },
  iot_connect: { allowed: true, tier: "advanced_entitlement", quota: null },
  matrix_social: { allowed: false, reason: "off_reserved" },
  bogus: { allowed: "yes", tier: "advanced", reason: "x" },
};

describe("member center overview face", () => {
  it("one face: tier, switches on/off, upgrade entry to next tier", async () => {
    const r: any = await planMemberCenterFace(dbOf(ledger()) as any,
      { userId: "u1", role: "member" }, undefined, verdicts, NOW);
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.current_tier).toBe("medium");
    expect(r.current_tier_zh).toBe("中级档");
    expect(r.switches.map((s: any) => [s.feature, s.tier, s.on])).toEqual([
      ["chart_basic", "basic", true],
      ["iot_connect", "advanced", true],
      ["matrix_social", "advanced", false],
    ]); // production verdict shapes; non-boolean dropped, never on
    expect(r.switch_on_count).toBe(2);
    expect(r.switch_off_count).toBe(1);
    expect(r.upgrade).toMatchObject({
      available: true, next_tier: "advanced", next_tier_zh: "高级档",
      sku: "tier:advanced", price: null, purchasable: false,
    });
    expect(r.summary_zh).toContain("中级档");
    expect(r.summary_zh).toContain("开关开2个");
  });
  it("top tier: no upgrade entry; free tier upgrades to entry", async () => {
    const top: any = await planMemberCenterFace(dbOf(ledger("advanced")) as any,
      { userId: "u1", role: "member" }, undefined, {}, NOW);
    expect(top.upgrade).toMatchObject({ available: false, reason: "already_top_tier", next_tier: null });
    const free: any = await planMemberCenterFace(dbOf(ledger("free")) as any,
      { userId: "u1", role: "member" }, undefined, {}, NOW);
    expect(free.upgrade).toMatchObject({ available: true, next_tier: "entry", sku: "tier:entry" });
  });
  it("member cannot read another; admin audits; unregistered honest", async () => {
    const denied: any = await planMemberCenterFace(dbOf(ledger()) as any,
      { userId: "u2", role: "member" }, "u1", verdicts, NOW);
    expect(denied).toMatchObject({ ok: false, reason: "cannot_read_other_user", price: null });
    const audit: any = await planMemberCenterFace(dbOf(ledger()) as any,
      { userId: "a1", role: "admin" }, "u1", verdicts, NOW);
    expect(audit.ok).toBe(true);
    expect(audit.scope).toBe("admin_panel");
    const none: any = await planMemberCenterFace(dbOf([]) as any,
      { userId: "u9", role: "member" }, undefined, {}, NOW);
    expect(none.ok).toBe(true);
    expect(none.current_tier).toBeNull();
    expect(none.upgrade.available).toBe(false);
    expect(none.upgrade.reason).toBe("tier_unknown");
  });
  it("grace truth exposed for accounts column", async () => {
    const r: any = await planMemberCenterFace(dbOf(ledger()) as any,
      { userId: "u1", role: "member" }, undefined, {}, NOW);
    expect(r.tier_expires_at).toBe("2027-12-02T00:00:00Z");
    expect(r.grace_until).toBe("2027-12-09T00:00:00.000Z");
    expect(r.paid_term_state).toBe("active");
    expect(r.grace_days_remaining).toBeNull();
    const none: any = await planMemberCenterFace(dbOf([]) as any,
      { userId: "u9", role: "member" }, undefined, {}, NOW);
    expect(none.grace_until).toBeNull();
    expect(none.paid_term_state).toBeNull();
  });
  it("frontend posts member_center, renders backend fields, refuses malformed", async () => {
    let body: any;
    const payload = {
      ok: true, price: null, purchasable: false,
      current_tier_zh: "中级档", summary_zh: "中级档 · 开关开1个关1个",
      switch_on_count: 1, switch_off_count: 1,
      switches: [
        { feature: "iot_connect", tier: "advanced", on: true, state_zh: "已开通" },
        { feature: "matrix_social", tier: "advanced", on: false, state_zh: "未开通" },
      ],
      upgrade: { available: true, next_tier_zh: "高级档", sku: "tier:advanced", price: null, purchasable: false },
    };
    const fetchFn = async (_u: string, init: any) => {
      body = JSON.parse(init.body);
      return { ok: true, json: async () => ({ result: payload }) };
    };
    const r = await (client as any).callMemberCenter(fetchFn);
    expect(body).toMatchObject({ column: "membership-switch", method: "member_center" });
    const html = (client as any).renderMemberCenter(r);
    expect(html).toContain("中级档");
    expect(html).toContain("高级档");
    expect(html).toContain("价格待定");
    const bad = { ...payload, switch_on_count: 9 };
    await expect((client as any).callMemberCenter(async () => ({
      ok: true, json: async () => ({ result: bad }),
    }))).rejects.toThrow("bad_member_center_response");
  });
  it("canvas-saved tier switches visible, absent stays honest null", async () => {
    const cfg = { version: 3, tiers: { medium: ["buy_goods", "iot_connect", "group_chat"] } };
    const r: any = await planMemberCenterFace(dbOf(ledger()) as any,
      { userId: "u1", role: "member" }, undefined, {}, NOW, cfg);
    expect(r.tier_switches).toEqual(["buy_goods", "iot_connect", "group_chat"]);
    expect(r.tier_switch_config_version).toBe(3);
    const none: any = await planMemberCenterFace(dbOf(ledger()) as any,
      { userId: "u1", role: "member" }, undefined, {}, NOW);
    expect(none.tier_switches).toBeNull();
    expect(none.tier_switch_config_version).toBeNull();
    const unknown: any = await planMemberCenterFace(dbOf([]) as any,
      { userId: "u9", role: "member" }, undefined, {}, NOW, cfg);
    expect(unknown.tier_switches).toBeNull();
  });
});
