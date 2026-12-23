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
const q = (ledger: AccountRecordEvent[]) =>
  queryAccountRecord(ledger, { accountId: "u1", viewerId: "u1" });

describe("account ledger paid-tier grant payment backing", () => {
  it("upgrade with no order/payment is an unbacked grant audit gap", () => {
    const r = q(build([reg,
      { accountId: "u1", kind: "upgrade", at: "2026-12-23T01:00:00Z", tier: "medium", expiresAt: "2027-01-23T00:00:00Z" },
    ]));
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.summary.paid_tier_grant_count).toBe(1);
    expect(r.summary.payment_backed_grant_count).toBe(0);
    expect(r.summary.unbacked_grant_count).toBe(1);
    expect(r.summary.unbacked_grant_seqs).toEqual([2]);
    expect(r.summary.payment_audit_gap).toBe(true);
    expect(r.summary.payment_linkage_zh).toContain("付费权益无付款背书1笔");
  });
  it("linked order+payment before upgrade backs it; renew needs its own", () => {
    const r = q(build([reg,
      { accountId: "u1", kind: "order", at: "2026-12-23T01:00:00Z", orderRef: "ord-1" },
      { accountId: "u1", kind: "payment", at: "2026-12-23T01:01:00Z", orderRef: "ord-1" },
      { accountId: "u1", kind: "upgrade", at: "2026-12-23T01:02:00Z", tier: "medium", expiresAt: "2027-01-23T00:00:00Z" },
      { accountId: "u1", kind: "renew", at: "2026-12-23T02:00:00Z", expiresAt: "2027-02-23T00:00:00Z" },
    ]));
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.summary.paid_tier_grant_count).toBe(2);
    expect(r.summary.payment_backed_grant_count).toBe(1);
    expect(r.summary.unbacked_grant_count).toBe(1);
    expect(r.summary.unbacked_grant_seqs).toEqual([5]);
    expect(r.summary.payment_audit_gap).toBe(true);
  });
  it("payment after the grant does not retroactively back it", () => {
    const r = q(build([reg,
      { accountId: "u1", kind: "upgrade", at: "2026-12-23T01:00:00Z", tier: "entry", expiresAt: "2027-01-23T00:00:00Z" },
      { accountId: "u1", kind: "order", at: "2026-12-23T02:00:00Z", orderRef: "ord-1" },
      { accountId: "u1", kind: "payment", at: "2026-12-23T02:01:00Z", orderRef: "ord-1" },
    ]));
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.summary.unbacked_grant_count).toBe(1);
    expect(r.summary.payment_audit_gap).toBe(true);
  });
  it("duplicate payment on one order backs only one grant; downgrade is no grant", () => {
    const r = q(build([reg,
      { accountId: "u1", kind: "order", at: "2026-12-23T01:00:00Z", orderRef: "ord-1" },
      { accountId: "u1", kind: "payment", at: "2026-12-23T01:01:00Z", orderRef: "ord-1" },
      { accountId: "u1", kind: "payment", at: "2026-12-23T01:02:00Z", orderRef: "ord-1" },
      { accountId: "u1", kind: "upgrade", at: "2026-12-23T01:03:00Z", tier: "medium", expiresAt: "2027-01-23T00:00:00Z" },
      { accountId: "u1", kind: "downgrade", at: "2026-12-23T02:00:00Z", tier: "entry" },
      { accountId: "u1", kind: "upgrade", at: "2026-12-23T03:00:00Z", tier: "advanced", expiresAt: "2027-01-23T00:00:00Z" },
    ]));
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.summary.paid_tier_grant_count).toBe(2);
    expect(r.summary.payment_backed_grant_count).toBe(1);
    expect(r.summary.unbacked_grant_seqs).toEqual([7]);
  });
});
