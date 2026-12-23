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

describe("account ledger payment-before-order audit", () => {
  it("payment preceding its order row is an audit gap, named", () => {
    const r = queryAccountRecord(build([reg,
      { accountId: "u1", kind: "payment", at: "2026-12-23T01:00:00Z", orderRef: "ord-1" },
      { accountId: "u1", kind: "order", at: "2026-12-23T01:01:00Z", orderRef: "ord-1" },
    ]), { accountId: "u1", viewerId: "u1" });
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.summary.payment_before_order_count).toBe(1);
    expect(r.summary.payment_before_order_refs).toEqual(["ord-1"]);
    expect(r.summary.payment_audit_gap).toBe(true);
    expect(r.summary.payment_linkage_zh).toContain("付款先于订单1笔");
  });
  it("order then payment: no before-order gap; unlinked stays unlinked only", () => {
    const r = queryAccountRecord(build([reg,
      { accountId: "u1", kind: "order", at: "2026-12-23T01:00:00Z", orderRef: "ord-1" },
      { accountId: "u1", kind: "payment", at: "2026-12-23T01:01:00Z", orderRef: "ord-1" },
      { accountId: "u1", kind: "payment", at: "2026-12-23T01:02:00Z", orderRef: "ord-x" },
    ]), { accountId: "u1", viewerId: "u1" });
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.summary.payment_before_order_count).toBe(0);
    expect(r.summary.payment_before_order_refs).toEqual([]);
    expect(r.summary.payment_unlinked_count).toBe(1);
  });
  it("second payment after order does not erase the first before-order one", () => {
    const r = queryAccountRecord(build([reg,
      { accountId: "u1", kind: "payment", at: "2026-12-23T01:00:00Z", orderRef: "ord-1" },
      { accountId: "u1", kind: "order", at: "2026-12-23T01:01:00Z", orderRef: "ord-1" },
      { accountId: "u1", kind: "payment", at: "2026-12-23T01:02:00Z", orderRef: "ord-1" },
    ]), { accountId: "u1", viewerId: "u1" });
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.summary.payment_before_order_count).toBe(1);
    expect(r.summary.payment_duplicate_count).toBe(1);
    expect(r.summary.payment_audit_gap).toBe(true);
  });
});
