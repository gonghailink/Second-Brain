import { describe, expect, it } from "vitest";
import {
  appendAccountRecord, queryAccountRecord,
  type AccountRecordEvent,
} from "../../src/lib/membership-account-record-core";

function seed(): AccountRecordEvent[] {
  const out = appendAccountRecord([], {
    accountId: "u1", kind: "register",
    at: "2026-12-23T00:00:00Z", tier: "free" });
  if (!out.ok) throw new Error(out.reason);
  return out.ledger;
}

describe("membership account ledger input shape", () => {
  it("append refuses ghost keys instead of swallowing them", () => {
    for (const ghost of [{ sellable: 1 }, { purchasable: true },
      { price: 100 }, { admin: true }]) {
      const out = appendAccountRecord(seed(), {
        accountId: "u1", kind: "order",
        at: "2026-12-23T01:00:00Z", orderRef: "ord-1",
        ...ghost } as never);
      expect(out, JSON.stringify(ghost))
        .toEqual({ ok: false, reason: "unexpected_input_keys" });
    }
  });
  it("query refuses ghost keys instead of swallowing them", () => {
    for (const ghost of [{ sellable: 1 }, { price: 100 },
      { isAdmin: true }, { viewerIsOwner: true }]) {
      const out = queryAccountRecord(seed(), {
        accountId: "u1", viewerId: "u1", ...ghost } as never);
      expect(out, JSON.stringify(ghost))
        .toEqual({ ok: false, reason: "unexpected_input_keys" });
    }
  });
  it("declared keys incl undefined optionals still pass", () => {
    const appended = appendAccountRecord(seed(), {
      accountId: "u1", kind: "order", at: "2026-12-23T01:00:00Z",
      tier: undefined, detailZh: undefined,
      orderRef: "ord-1", expiresAt: undefined });
    expect(appended.ok).toBe(true);
    const queried = queryAccountRecord(seed(), {
      accountId: "u1", viewerId: "u1", viewerIsAdmin: undefined,
      now: undefined, reminderDays: undefined,
      graceDays: undefined, quotas: undefined });
    expect(queried.ok).toBe(true);
    if (queried.ok) {
      expect(queried.price).toBeNull();
      expect(queried.sellable).toBe(0);
    }
  });
  it("non-object input fails closed, never throws", () => {
    expect(appendAccountRecord(seed(), null as never))
      .toEqual({ ok: false, reason: "unexpected_input_keys" });
    expect(queryAccountRecord(seed(), [] as never))
      .toEqual({ ok: false, reason: "unexpected_input_keys" });
  });
});
