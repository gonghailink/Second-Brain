import { describe, expect, it } from "vitest";
import client from "../../public/js/membership-data-center.js";
import { planDataCenterFace } from "../../src/lib/membership-data-center-face-core";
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
const grant = (pack: string, action: string, expiresAt: number | null, created: number) => ({
  payload: JSON.stringify({ feature: `data_pack:${pack}`, action, expires_at: expiresAt }),
  created_at: created,
});
const dbOf = (ledgerRows: any[], grants: any[]) => ({
  prepare: (sql: string) => ({
    bind: (accountId: string) => ({
      all: async () => ({
        results: sql.includes("admin_events")
          ? grants
          : ledgerRows.filter((r) => r.account_id === accountId),
      }),
    }),
  }),
});

describe("data center cockpit face", () => {
  it("one face: owned packs, state, expiry, quota remaining", async () => {
    const grants = [
      grant("energy", "grant", NOW + 40 * 86400000, 300),
      grant("energy", "grant", NOW - 86400000, 100), // older, must not win
      grant("food", "grant", NOW - 86400000, 200),
      grant("trade", "revoke", null, 250),
      { payload: "not-json", created_at: 400 },
      { payload: JSON.stringify({ feature: "matrix_group_chat", action: "grant" }), created_at: 500 },
    ];
    const r: any = await planDataCenterFace(dbOf(ledger(), grants) as any,
      { userId: "u1", role: "member" }, undefined, NOW);
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.packs.map((p: any) => [p.pack, p.state])).toEqual([
      ["energy", "active"], ["food", "expired"], ["trade", "revoked"],
    ]);
    expect(r.packs[0].days_remaining).toBe(40);
    expect(r.active_pack_count).toBe(1);
    expect(r.expired_pack_count).toBe(1);
    expect(r.current_tier_zh).toBe("中级档");
    expect(r.can_buy_packs).toBe(true);
    // Medium default data-source quota is unlimited: remaining
    // stays honestly null, usage names it (no fabricated number).
    expect(r.data_source_quota_remaining).toBeNull();
    expect(r.data_source_usage_zh).toContain("配额不限");
    expect(r.summary_zh).toContain("生效中1个");
  });
  it("free tier: switch decides, cannot buy packs", async () => {
    const r: any = await planDataCenterFace(dbOf(ledger("free"), []) as any,
      { userId: "u1", role: "member" }, undefined, NOW);
    expect(r.ok).toBe(true);
    expect(r.packs).toEqual([]);
    expect(r.can_buy_packs).toBe(false);
    expect(r.can_buy_reason).toBe("free_tier_no_data_packs");
  });
  it("member cannot read another user; admin audits", async () => {
    const db = dbOf(ledger(), []) as any;
    const denied: any = await planDataCenterFace(db,
      { userId: "u2", role: "member" }, "u1", NOW);
    expect(denied).toMatchObject({ ok: false, reason: "cannot_read_other_user", price: null });
    const audit: any = await planDataCenterFace(db,
      { userId: "a1", role: "admin" }, "u1", NOW);
    expect(audit.ok).toBe(true);
    expect(audit.scope).toBe("admin_panel");
  });
  it("polluted stored rows rebuilt: bad payload/expiry skipped, no crash, no fake permanent", async () => {
    const grants = [
      { payload: "null", created_at: 600 },
      { payload: JSON.stringify({ feature: "data_pack:big", action: "grant",
          expires_at: NOW + 86400000, pad: "x".repeat(20000) }), created_at: 590 },
      grant("huge", "grant", 9000000000000000, 580),
      { payload: JSON.stringify({ feature: "data_pack:str", action: "grant",
          expires_at: "2999-01-01" }), created_at: 570 },
      grant("neg", "grant", -1000, 560),
      grant("energy", "grant", NOW + 40 * 86400000, 300),
      grant("perm", "grant", null, 200),
    ];
    const r: any = await planDataCenterFace(dbOf(ledger(), grants) as any,
      { userId: "u1", role: "member" }, undefined, NOW);
    expect(r.ok).toBe(true);
    // Null-expiry "perm" grant is polluted (the paid-plan
    // producer always writes numeric expires_at): invalid,
    // skipped, never a permanent grant.
    expect(r.packs.map((p: any) => [p.pack, p.state])).toEqual([
      ["energy", "active"],
    ]);
    expect(r.summary_zh).toContain("生效中1个");
    expect(JSON.stringify(r)).not.toContain("�");
    const nanClock: any = await planDataCenterFace(
      dbOf(ledger(), [grant("energy", "grant", Date.parse("2028-01-01T00:00:00Z"), 300)]) as any,
      { userId: "u1", role: "member" }, undefined, NaN);
    expect(nanClock.ok).toBe(true);
    // Face sanitizes a garbage clock to Date.now(); the
    // 2028 grant is then honestly active.
    expect(nanClock.packs[0].state).toBe("active");
    const badId: any = await planDataCenterFace(dbOf(ledger(), []) as any,
      { userId: "u\ud800", role: "member" }, undefined, NOW);
    expect(badId).toMatchObject({ ok: false, reason: "account_id_invalid", price: null });
    const longTarget: any = await planDataCenterFace(dbOf(ledger(), []) as any,
      { userId: "a1", role: "admin" }, "x".repeat(200), NOW);
    expect(longTarget).toMatchObject({ ok: false, reason: "account_id_invalid" });
  });
  it("frontend posts data_center, renders backend fields, refuses malformed", async () => {
    let body: any;
    const payload = {
      ok: true, price: null, purchasable: false, current_tier_zh: "中级档",
      can_buy_packs: true, active_pack_count: 1, expired_pack_count: 0,
      data_source_usage_zh: "已选数据源1个 · 配额5个 · 剩余4个",
      summary_zh: "数据包生效中1个",
      packs: [{ pack: "energy", state: "active", state_zh: "生效中",
        expires_at: NOW + 40 * 86400000, days_remaining: 40 }],
    };
    const fetchFn = async (_u: string, init: any) => {
      body = JSON.parse(init.body);
      return { ok: true, json: async () => ({ result: payload }) };
    };
    const r = await client.callDataCenter(fetchFn);
    expect(body).toMatchObject({ column: "membership-switch", method: "data_center" });
    const html = client.renderDataCenter(r);
    expect(html).toContain("energy");
    expect(html).toContain("剩余4个");
    const bad = async () => ({ ok: true, json: async () => ({ result: { ...payload, price: 100 } }) });
    await expect(client.callDataCenter(bad)).rejects.toThrow();
  });
});
