import { describe, expect, it } from "vitest";
import {
  appendAccountRecord, queryAccountRecord, verifyAccountLedger,
  type AccountRecordEvent,
} from "../../src/lib/membership-account-record-core";

const AT = "2026-12-23T00:00:00Z";
const BAD_IDS = [" u1", "u1 ", "u 1", "u/1", "-u1", "u\n1", "u.1",
  "x".repeat(65), "", "   "];

describe("membership account ledger account id shape", () => {
  it("malformed account ids are refused on append, never stored", () => {
    for (const accountId of BAD_IDS) {
      const out = appendAccountRecord([], {
        accountId, kind: "register", at: AT, tier: "free" });
      expect(out.ok, JSON.stringify(accountId)).toBe(false);
      if (!out.ok) expect(out.reason).toBe("unknown_account");
    }
  });

  it("malformed account ids fail verify and query closed", () => {
    for (const accountId of BAD_IDS) {
      expect(verifyAccountLedger([], accountId).ok,
        JSON.stringify(accountId)).toBe(false);
      const out = queryAccountRecord([], {
        accountId, viewerId: accountId });
      expect(out.ok, JSON.stringify(accountId)).toBe(false);
      if (!out.ok) expect(out.reason).toBe("unknown_account");
    }
    // A stored chain under a padded id is not a valid account,
    // even when the caller asks for that exact padded id.
    const stored: AccountRecordEvent[] = [{
      seq: 1, account_id: " u1", kind: "register", at: AT,
      tier: "free", detail_zh: "", order_ref: null, expires_at: null,
    }];
    expect(verifyAccountLedger(stored, " u1").ok).toBe(false);
    expect(queryAccountRecord(stored, {
      accountId: " u1", viewerId: " u1" }).ok).toBe(false);
  });

  it("well-formed account ids still register and query", () => {
    for (const accountId of ["u1", "usr-050d1afa", "a".repeat(64)]) {
      const out = appendAccountRecord([], {
        accountId, kind: "register", at: AT, tier: "free" });
      expect(out.ok, accountId).toBe(true);
      if (!out.ok) continue;
      expect(verifyAccountLedger(out.ledger, accountId).ok).toBe(true);
      const q = queryAccountRecord(out.ledger, {
        accountId, viewerId: accountId });
      expect(q.ok && q.summary.tier).toBe("free");
      expect(q.ok && q.price).toBeNull();
    }
  });
});
