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
const money = (ref: string, h: string) => [
  { accountId: "u1", kind: "order", at: `2026-12-23T${h}:00:00Z`, orderRef: ref },
  { accountId: "u1", kind: "payment", at: `2026-12-23T${h}:01:00Z`, orderRef: ref },
] as const;

describe("account ledger paid orders awaiting grant", () => {
  it("linked payment with no grant yet is named, not hidden", () => {
    const r = queryAccountRecord(build([reg, ...money("ord-1", "01")]),
      { accountId: "u1", viewerId: "u1" });
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.summary.paid_awaiting_grant_count).toBe(1);
    expect(r.summary.paid_awaiting_grant_refs).toEqual(["ord-1"]);
    expect(r.summary.payment_audit_gap).toBe(false);
    expect(r.summary.payment_linkage_zh).toContain("已付待授予1笔");
  });
  it("grant consumes the oldest paid order first", () => {
    const r = queryAccountRecord(build([reg,
      ...money("ord-1", "01"), ...money("ord-2", "02"),
      { accountId: "u1", kind: "upgrade", at: "2026-12-23T03:00:00Z",
        tier: "entry", expiresAt: "2027-01-23T00:00:00Z" },
    ]), { accountId: "u1", viewerId: "u1" });
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.summary.payment_backed_grant_count).toBe(1);
    expect(r.summary.paid_awaiting_grant_count).toBe(1);
    expect(r.summary.paid_awaiting_grant_refs).toEqual(["ord-2"]);
  });
  it("all paid orders granted / none paid: honest zero", () => {
    const r = queryAccountRecord(build([reg, ...money("ord-1", "01"),
      { accountId: "u1", kind: "upgrade", at: "2026-12-23T03:00:00Z",
        tier: "entry", expiresAt: "2027-01-23T00:00:00Z" },
    ]), { accountId: "u1", viewerId: "u1" });
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.summary.paid_awaiting_grant_count).toBe(0);
    expect(r.summary.paid_awaiting_grant_refs).toEqual([]);
    expect(r.summary.payment_linkage_zh).not.toContain("已付待授予");
    const bare = queryAccountRecord(build([reg]),
      { accountId: "u1", viewerId: "u1" });
    expect(bare.ok).toBe(true); if (!bare.ok) return;
    expect(bare.summary.paid_awaiting_grant_count).toBe(0);
  });
  it("unlinked payment never counts as awaiting grant", () => {
    const r = queryAccountRecord(build([reg,
      { accountId: "u1", kind: "payment", at: "2026-12-23T01:01:00Z", orderRef: "ord-x" },
    ]), { accountId: "u1", viewerId: "u1" });
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.summary.paid_awaiting_grant_count).toBe(0);
    expect(r.summary.payment_audit_gap).toBe(true);
  });
});
