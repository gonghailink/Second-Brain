import { describe, expect, it } from "vitest";
import {
  appendAccountRecord, queryAccountRecord, type AccountRecordEvent,
} from "../../src/lib/membership-account-record-core";

function build(rows: Parameters<typeof appendAccountRecord>[1][]): AccountRecordEvent[] {
  let ledger: AccountRecordEvent[] = [];
  for (const i of rows) {
    const r = appendAccountRecord(ledger, i);
    if (!r.ok) throw new Error(r.reason);
    ledger = r.ledger;
  }
  return ledger;
}
const reg = { accountId: "u1", kind: "register", at: "2026-12-23T00:00:00Z", tier: "free" } as const;

describe("account ledger payment/order linkage audit", () => {
  it("linked payment, no gap", () => {
    const r = queryAccountRecord(build([reg,
      { accountId: "u1", kind: "order", at: "2026-12-23T01:00:00Z", orderRef: "ord-1" },
      { accountId: "u1", kind: "payment", at: "2026-12-23T01:01:00Z", orderRef: "ord-1" },
    ]), { accountId: "u1", viewerId: "u1" });
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.summary.payment_linked_count).toBe(1);
    expect(r.summary.payment_unlinked_count).toBe(0);
    expect(r.summary.payment_duplicate_count).toBe(0);
    expect(r.summary.order_unpaid_count).toBe(0);
    expect(r.summary.payment_audit_gap).toBe(false);
    expect(r.summary.payment_linkage_zh).toContain("无审计缺口");
  });
  it("payment with no order row is an audit gap, named", () => {
    const r = queryAccountRecord(build([reg,
      { accountId: "u1", kind: "payment", at: "2026-12-23T01:01:00Z", orderRef: "ord-x" },
    ]), { accountId: "u1", viewerId: "u1" });
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.summary.payment_unlinked_count).toBe(1);
    expect(r.summary.payment_unlinked_refs).toEqual(["ord-x"]);
    expect(r.summary.payment_audit_gap).toBe(true);
    expect(r.summary.payment_linkage_zh).toContain("审计缺口");
  });
  it("duplicate payment on same order + unpaid order named", () => {
    const r = queryAccountRecord(build([reg,
      { accountId: "u1", kind: "order", at: "2026-12-23T01:00:00Z", orderRef: "ord-1" },
      { accountId: "u1", kind: "order", at: "2026-12-23T01:00:30Z", orderRef: "ord-2" },
      { accountId: "u1", kind: "payment", at: "2026-12-23T01:01:00Z", orderRef: "ord-1" },
      { accountId: "u1", kind: "payment", at: "2026-12-23T01:02:00Z", orderRef: "ord-1" },
    ]), { accountId: "u1", viewerId: "u1" });
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.summary.payment_linked_count).toBe(2);
    expect(r.summary.payment_duplicate_count).toBe(1);
    expect(r.summary.order_unpaid_count).toBe(1);
    expect(r.summary.order_unpaid_refs).toEqual(["ord-2"]);
    expect(r.summary.payment_audit_gap).toBe(true);
  });
  it("no money rows: honest zeros, no gap", () => {
    const r = queryAccountRecord(build([reg]), { accountId: "u1", viewerId: "u1" });
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.summary.payment_linked_count).toBe(0);
    expect(r.summary.payment_audit_gap).toBe(false);
  });
});

describe("duplicate order rows named", () => {
  it("second order row on same ref is a duplicate audit gap", () => {
    const r = queryAccountRecord(build([reg,
      { accountId: "u1", kind: "order", at: "2026-12-23T01:00:00Z", orderRef: "ord-1" },
      { accountId: "u1", kind: "order", at: "2026-12-23T01:00:30Z", orderRef: "ord-1" },
      { accountId: "u1", kind: "payment", at: "2026-12-23T01:01:00Z", orderRef: "ord-1" },
    ]), { accountId: "u1", viewerId: "u1" });
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.summary.order_count).toBe(2);
    expect(r.summary.order_distinct_count).toBe(1);
    expect(r.summary.order_duplicate_count).toBe(1);
    expect(r.summary.order_unpaid_count).toBe(0);
    expect(r.summary.payment_audit_gap).toBe(true);
    expect(r.summary.payment_linkage_zh).toContain("同订单重复下单1笔");
  });
  it("distinct orders: no duplicate, no gap from orders", () => {
    const r = queryAccountRecord(build([reg,
      { accountId: "u1", kind: "order", at: "2026-12-23T01:00:00Z", orderRef: "ord-1" },
      { accountId: "u1", kind: "order", at: "2026-12-23T01:00:30Z", orderRef: "ord-2" },
    ]), { accountId: "u1", viewerId: "u1" });
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.summary.order_distinct_count).toBe(2);
    expect(r.summary.order_duplicate_count).toBe(0);
    expect(r.summary.payment_audit_gap).toBe(false);
  });
});
