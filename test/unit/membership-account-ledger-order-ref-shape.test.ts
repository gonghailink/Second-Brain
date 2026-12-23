import { describe, expect, it } from "vitest";
import {
  appendAccountRecord, verifyAccountLedger,
  type AccountRecordEvent,
} from "../../src/lib/membership-account-record-core";

function seed(): AccountRecordEvent[] {
  let ledger: AccountRecordEvent[] = [];
  const rows = [
    { kind: "register", at: "2026-12-23T00:00:00Z", tier: "free" },
    { kind: "order", at: "2026-12-23T01:00:00Z", orderRef: "ord-1" },
    { kind: "payment", at: "2026-12-23T01:01:00Z", orderRef: "ord-1" },
  ];
  for (const r of rows) {
    const out = appendAccountRecord(ledger, { accountId: "u1", ...r });
    if (!out.ok) throw new Error(out.reason);
    ledger = out.ledger;
  }
  return ledger;
}

describe("membership account ledger order ref shape", () => {
  it("malformed order/payment refs are refused, never stored", () => {
    for (const orderRef of [" ord-1", "ord-1 ", "ord 1", "ord/1",
      "-ord", "ord\n1", "x".repeat(129)]) {
      const out = appendAccountRecord(seed(), {
        accountId: "u1", kind: "payment",
        at: "2026-12-23T02:00:00Z", orderRef });
      expect(out.ok, orderRef).toBe(false);
    }
    const stored = seed().map((e, i) =>
      i === 2 ? { ...e, order_ref: " ord-1" } : e);
    expect(verifyAccountLedger(stored, "u1").ok).toBe(false);
  });

  it("stray order_ref on non-money rows is refused", () => {
    const out = appendAccountRecord(seed(), {
      accountId: "u1", kind: "switch",
      at: "2026-12-23T02:00:00Z", detailZh: "开开关", orderRef: "ord-1" });
    expect(out.ok).toBe(false);
    const stored = seed().map((e, i) =>
      i === 0 ? { ...e, order_ref: "ord-1" } : e);
    expect(verifyAccountLedger(stored, "u1").ok).toBe(false);
  });

  it("well-formed linked refs still pass", () => {
    expect(verifyAccountLedger(seed(), "u1").ok).toBe(true);
  });
});
