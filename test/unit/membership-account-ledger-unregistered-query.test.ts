import { describe, expect, it } from "vitest";
import {
  appendAccountRecord,
  queryAccountRecord,
  type AccountRecordEvent,
} from "../../src/lib/membership-account-record-core";

// 账号账本未注册查询真缺口: 空账本/只有他人行时 verify 以
// event_count=0 通过, query 随后读 events[0].at 抛错, 未注册
// 账号没有 fail-closed 的具名拒绝。price=null, 不部署。
function otherLedger(): AccountRecordEvent[] {
  const r = appendAccountRecord([], {
    accountId: "u2", kind: "register",
    at: "2026-01-01T00:00:00Z", tier: "free",
  });
  if (!r.ok) throw new Error(r.reason);
  return r.ledger;
}

describe("account ledger unregistered query", () => {
  it("empty ledger owner query refuses as unknown_account, never throws", () => {
    expect(queryAccountRecord([], { accountId: "u1", viewerId: "u1" }))
      .toEqual({ ok: false, reason: "unknown_account" });
  });

  it("ledger holding only another account refuses the missing account", () => {
    expect(queryAccountRecord(otherLedger(),
      { accountId: "u1", viewerId: "u1" }))
      .toEqual({ ok: false, reason: "unknown_account" });
  });

  it("admin audit of a never-registered account refuses likewise", () => {
    expect(queryAccountRecord(otherLedger(), {
      accountId: "u1", viewerId: "admin1", viewerIsAdmin: true,
    })).toEqual({ ok: false, reason: "unknown_account" });
  });

  it("registered account still queries normally", () => {
    const r = queryAccountRecord(otherLedger(),
      { accountId: "u2", viewerId: "u2" });
    expect(r.ok && r.summary.tier).toBe("free");
    expect(r.ok && r.summary.registered_at).toBe("2026-01-01T00:00:00Z");
    expect(r.ok && r.price).toBeNull();
    expect(r.ok && r.sellable).toBe(0);
  });
});
