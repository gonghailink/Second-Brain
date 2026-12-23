import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client, no types
import client from "../../public/js/membership-account-record.js";
import { planAccountRecordFace } from "../../src/lib/membership-account-record-face-core";
import { appendAccountRecord } from "../../src/lib/membership-account-record-core";

function ledger() {
  let rows: any[] = [];
  const add = (e: any) => {
    const r: any = appendAccountRecord(rows, e);
    expect(r.ok).toBe(true);
    rows = r.ledger;
  };
  add({ accountId: "u1", kind: "register", at: "2026-12-01T00:00:00Z", tier: "free", detailZh: "注册自动免费档" });
  add({ accountId: "u1", kind: "order", at: "2026-12-02T00:00:00Z", detailZh: "下单中级档", orderRef: "ord-1" });
  add({ accountId: "u1", kind: "payment", at: "2026-12-02T01:00:00Z", detailZh: "已付款", orderRef: "ord-1" });
  return rows;
}
const dbOf = (rows: any[]) => ({
  prepare: (_sql: string) => ({
    bind: (accountId: string) => ({
      all: async () => ({ results: rows.filter((r) => r.account_id === accountId) }),
    }),
  }),
});

describe("account record cockpit face", () => {
  it("owner reads own record from the same ledger single source", async () => {
    const r: any = await planAccountRecordFace(dbOf(ledger()) as any,
      { userId: "u1", role: "member" }, undefined, "2026-12-23T00:00:00Z");
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.current_tier_zh).toBe("免费档");
    expect(r.summary.paid_awaiting_grant_count).toBe(1);
    expect(r.summary.paid_awaiting_grant_refs).toEqual(["ord-1"]);
    expect(r.summary.payment_history_zh).toContain("付款");
  });
  it("member cannot read another account; admin audits", async () => {
    const db = dbOf(ledger()) as any;
    const denied: any = await planAccountRecordFace(db,
      { userId: "u2", role: "member" }, "u1", "2026-12-23T00:00:00Z");
    expect(denied).toMatchObject({ ok: false, reason: "cannot_read_other_user" });
    const audit: any = await planAccountRecordFace(db,
      { userId: "admin1", role: "admin" }, "u1", "2026-12-23T00:00:00Z");
    expect(audit.ok).toBe(true);
    expect(audit.viewer_role).toBe("admin_audit");
  });
  it("unregistered account refuses by name, no invented record", async () => {
    const r: any = await planAccountRecordFace(dbOf([]) as any,
      { userId: "u9", role: "member" }, undefined, "2026-12-23T00:00:00Z");
    expect(r).toMatchObject({ ok: false, reason: "unknown_account", price: null });
  });
  it("frontend posts account_record and renders backend fields only", async () => {
    let body: any;
    const payload = {
      ok: true, price: null, current_tier_zh: "中级档",
      summary: {
        tier: "medium", expires_at: "2027-01-02T00:00:00Z",
        payment_history_zh: "付款1次 · 最近2026-12-02",
        paid_awaiting_grant_count: 1, paid_awaiting_grant_refs: ["ord-1"],
        paid_term: { summary_zh: "付费时效生效中" },
      },
    };
    const fakeFetch = async (_u: string, init: any) => {
      body = JSON.parse(init.body);
      return { ok: true, json: async () => ({ ok: true, result: payload }) };
    };
    const r = await client.callAccountRecord(fakeFetch);
    expect(body).toEqual({ column: "membership-switch", method: "account_record", args: [] });
    const html = client.renderAccountRecord(r);
    expect(html).toContain("中级档");
    expect(html).toContain("2027-01-02");
    expect(html).toContain("已付待授予1笔");
    expect(html).toContain("ord-1");
  });
  it("frontend refuses malformed payload whole", async () => {
    const fakeFetch = async () => ({
      ok: true,
      json: async () => ({ ok: true, result: { ok: true, price: 9, summary: {} } }),
    });
    await expect(client.callAccountRecord(fakeFetch)).rejects.toThrow();
  });
});
