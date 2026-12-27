import { describe, expect, it } from "vitest";
import {
  appendAccountRecord, queryAccountRecord, type AccountRecordEvent,
} from "../../src/lib/membership-account-record-core";

function seed(): AccountRecordEvent[] {
  let ledger: AccountRecordEvent[] = [];
  const add = (i: Parameters<typeof appendAccountRecord>[1]) => {
    const r = appendAccountRecord(ledger, i);
    if (!r.ok) throw new Error(r.reason);
    ledger = r.ledger;
  };
  add({ accountId: "u1", kind: "register", at: "2026-12-23T00:00:00Z", tier: "free", detailZh: "注册自动免费档" });
  add({ accountId: "u1", kind: "order", at: "2026-12-23T01:00:00Z", orderRef: "ord-1", detailZh: "下单中级档" });
  add({ accountId: "u1", kind: "payment", at: "2026-12-23T01:01:00Z", orderRef: "ord-1", detailZh: "付费成功" });
  add({ accountId: "u1", kind: "upgrade", at: "2026-12-23T01:01:01Z", tier: "medium", expiresAt: "2027-01-23T00:00:00Z", detailZh: "自动升级中级档" });
  add({ accountId: "u1", kind: "data_pack", at: "2026-12-23T02:00:00Z", detailZh: "贸易数据包" });
  add({ accountId: "u1", kind: "renew", at: "2027-01-20T00:00:00Z", expiresAt: "2027-02-23T00:00:00Z", detailZh: "续费一个月" });
  add({ accountId: "u2", kind: "register", at: "2026-12-23T00:30:00Z", tier: "free" });
  return ledger;
}

describe("membership account record", () => {
  it("owner reads own full record with derived summary", () => {
    const r = queryAccountRecord(seed(), { accountId: "u1", viewerId: "u1" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.events.map((e) => e.kind)).toEqual(
      ["register", "order", "payment", "upgrade", "data_pack", "renew"]);
    expect(r.summary.tier).toBe("medium");
    expect(r.summary.iot_device_quota).toBe(5);
    expect(r.summary.data_packs).toEqual(["贸易数据包"]);
    expect(r.summary.expires_at).toBe("2027-02-23T00:00:00Z");
    expect(r.summary.order_count).toBe(1);
    expect(r.price).toBeNull();
    expect(r.sellable).toBe(0);
  });

  it("admin audits any account, stranger is denied", () => {
    const ledger = seed();
    const admin = queryAccountRecord(ledger, { accountId: "u1", viewerId: "boss", viewerIsAdmin: true });
    expect(admin.ok && admin.viewer_role).toBe("admin_audit");
    const stranger = queryAccountRecord(ledger, { accountId: "u1", viewerId: "u2" });
    expect(stranger).toEqual({ ok: false, reason: "forbidden" });
  });

  it("append is fail-closed and time never goes backwards", () => {
    const ledger = seed();
    expect(appendAccountRecord(ledger, { accountId: "u1", kind: "hack", at: "2027-02-01T00:00:00Z" }))
      .toEqual({ ok: false, reason: "unknown_kind" });
    expect(appendAccountRecord(ledger, { accountId: "u1", kind: "switch", at: "2026-01-01T00:00:00Z" }))
      .toEqual({ ok: false, reason: "time_goes_backwards" });
    expect(appendAccountRecord(ledger, { accountId: "u1", kind: "tier_change", at: "2027-02-01T00:00:00Z", tier: "vip" }))
      .toEqual({ ok: false, reason: "unknown_tier" });
  });

  it("expire downgrades derived state to free, record kept", () => {
    const r0 = appendAccountRecord(seed(), {
      accountId: "u1", kind: "expire", at: "2027-02-24T00:00:00Z", detailZh: "到期自动降级",
    });
    expect(r0.ok).toBe(true);
    if (!r0.ok) return;
    const r = queryAccountRecord(r0.ledger, { accountId: "u1", viewerId: "u1" });
    expect(r.ok && r.summary.tier).toBe("free");
    expect(r.ok && r.summary.expires_at).toBeNull();
    expect(r.ok && r.events.length).toBe(7);
  });

  it("lone-surrogate detail never enters or verifies in the ledger", () => {
    const ledger = seed();
    // Append: lone high/low detail refused, whole astral kept.
    for (const bad of ["源\ud800包", "源\udc00包"])
      expect(appendAccountRecord(ledger, {
        accountId: "u1", kind: "data_pack",
        at: "2027-01-21T00:00:00Z", detailZh: bad,
      })).toEqual({ ok: false, reason: "bad_kind_shape" });
    const okAstral = appendAccountRecord(ledger, {
      accountId: "u1", kind: "data_pack",
      at: "2027-01-21T00:00:00Z", detailZh: "源😀包",
    });
    expect(okAstral.ok).toBe(true);
    // Stored polluted row breaks the chain fail-closed: query
    // refuses instead of emitting text UTF-8 would rewrite.
    const polluted = seed().map((e) =>
      e.kind === "data_pack" ? { ...e, detail_zh: "贸易\ud800包" } : e);
    expect(queryAccountRecord(polluted, { accountId: "u1", viewerId: "u1" }))
      .toEqual({ ok: false, reason: "ledger_broken" });
    expect(appendAccountRecord(polluted, {
      accountId: "u1", kind: "switch", at: "2027-01-21T00:00:00Z",
      detailZh: "开关",
    })).toEqual({ ok: false, reason: "ledger_broken" });
  });
});
