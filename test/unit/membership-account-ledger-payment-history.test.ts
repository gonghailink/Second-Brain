import { describe, expect, it } from "vitest";
import {
  appendAccountRecord,
  queryAccountRecord,
  type AccountRecordEvent,
} from "../../src/lib/membership-account-record-core";

// 账号账本付款历史真缺口: 摘要只有 order/payment/renewal 计数,
// 说不出首次/最近何时付款、最近下单与续费何时 — 召回/续费运营
// 须扫 events 重建易漂移。数值不写死, price=null。
function ledger(paid: boolean): AccountRecordEvent[] {
  let l: AccountRecordEvent[] = [];
  const add = (input: Parameters<typeof appendAccountRecord>[1]) => {
    const r = appendAccountRecord(l, input);
    if (!r.ok) throw new Error(r.reason);
    l = r.ledger;
  };
  add({ accountId: "u1", kind: "register", at: "2026-01-01T00:00:00Z", tier: "free" });
  if (paid) {
    add({ accountId: "u1", kind: "order", at: "2026-01-02T00:00:00Z", orderRef: "o1" });
    add({ accountId: "u1", kind: "payment", at: "2026-01-02T01:00:00Z", orderRef: "o1" });
    add({ accountId: "u1", kind: "upgrade", at: "2026-01-02T02:00:00Z", tier: "medium", expiresAt: "2026-02-02T00:00:00Z" });
    add({ accountId: "u1", kind: "order", at: "2026-01-20T00:00:00Z", orderRef: "o2" });
    add({ accountId: "u1", kind: "payment", at: "2026-01-20T01:00:00Z", orderRef: "o2" });
    add({ accountId: "u1", kind: "renew", at: "2026-01-20T02:00:00Z", expiresAt: "2026-03-04T00:00:00Z" });
  }
  return l;
}
const q = (paid: boolean, input: object = {}) =>
  queryAccountRecord(ledger(paid), {
    accountId: "u1", viewerId: "u1", now: "2026-01-30T01:00:00Z", ...input,
  });

describe("account ledger payment history face", () => {
  it("first/latest payment, latest order and renew are named", () => {
    const r = q(true);
    expect(r.ok && r.summary.first_payment_at).toBe("2026-01-02T01:00:00Z");
    expect(r.ok && r.summary.latest_payment_at).toBe("2026-01-20T01:00:00Z");
    expect(r.ok && r.summary.latest_order_at).toBe("2026-01-20T00:00:00Z");
    expect(r.ok && r.summary.latest_renew_at).toBe("2026-01-20T02:00:00Z");
  });

  it("days since latest payment derive from the query clock", () => {
    const r = q(true);
    expect(r.ok && r.summary.days_since_latest_payment).toBe(10);
    expect(r.ok && r.summary.payment_history_zh).toContain("最近付款10天前");
  });

  it("never paid stays honestly null, no invented history", () => {
    const r = q(false);
    expect(r.ok && r.summary.first_payment_at).toBeNull();
    expect(r.ok && r.summary.latest_payment_at).toBeNull();
    expect(r.ok && r.summary.latest_order_at).toBeNull();
    expect(r.ok && r.summary.latest_renew_at).toBeNull();
    expect(r.ok && r.summary.days_since_latest_payment).toBeNull();
    expect(r.ok && r.summary.payment_history_zh).toBe("无付款记录");
  });

  it("no clock: instants named, day count honestly unknown", () => {
    const r = queryAccountRecord(ledger(true), {
      accountId: "u1", viewerId: "u1",
    });
    expect(r.ok && r.summary.latest_payment_at).toBe("2026-01-20T01:00:00Z");
    expect(r.ok && r.summary.days_since_latest_payment).toBeNull();
    expect(r.ok && r.summary.payment_history_zh).toContain("天数未知");
  });
});
