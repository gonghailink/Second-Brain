import { describe, expect, it } from "vitest";
import {
  appendAccountRecord, queryAccountRecord, verifyAccountLedger,
  type AccountRecordEvent,
} from "../../src/lib/membership-account-record-core";

const reg = () => {
  const r = appendAccountRecord([], {
    accountId: "u1", kind: "register", at: "2026-12-23T00:00:00Z",
  });
  if (!r.ok) throw new Error(r.reason);
  return r.ledger;
};

describe("account ledger detail bound", () => {
  it("padded/control/oversized detail refused on append, not stored", () => {
    for (const detailZh of [" 贸易数据包", "贸易数据包 ", "贸易\u0007数据包",
        "x".repeat(501)]) {
      const r = appendAccountRecord(reg(), {
        accountId: "u1", kind: "data_pack",
        at: "2026-12-23T01:00:00Z", detailZh,
      });
      expect(r.ok).toBe(false);
    }
  });
  it("stored padded detail breaks verify/query fail-closed", () => {
    const ledger: AccountRecordEvent[] = [...reg(), {
      seq: 2, account_id: "u1", kind: "data_pack",
      at: "2026-12-23T01:00:00Z", tier: null,
      detail_zh: " 贸易数据包", order_ref: null, expires_at: null,
    }];
    expect(verifyAccountLedger(ledger, "u1").ok).toBe(false);
    expect(queryAccountRecord(ledger,
      { accountId: "u1", viewerId: "u1" }).ok).toBe(false);
  });
  it("normal and 500-char detail still append", () => {
    const a = appendAccountRecord(reg(), {
      accountId: "u1", kind: "data_pack",
      at: "2026-12-23T01:00:00Z", detailZh: "贸易数据包",
    });
    expect(a.ok).toBe(true);
    const b = appendAccountRecord(reg(), {
      accountId: "u1", kind: "switch",
      at: "2026-12-23T01:00:00Z", detailZh: "x".repeat(500),
    });
    expect(b.ok).toBe(true);
  });
});
