import { describe, expect, it } from "vitest";
import {
  appendAccountRecord, queryAccountRecord, type AccountRecordEvent,
} from "../../src/lib/membership-account-record-core";

function seed(): AccountRecordEvent[] {
  let ledger: AccountRecordEvent[] = [];
  const add = (i: Parameters<typeof appendAccountRecord>[1]) => {
    const r = appendAccountRecord(ledger, i);
    if (!r.ok) throw new Error(r.reason);
    ledger = r.ledger;
  };
  add({ accountId: "u1", kind: "register", at: "2026-12-01T00:00:00Z", tier: "free", detailZh: "注册自动免费档" });
  add({ accountId: "u1", kind: "switch", at: "2026-12-11T12:00:00Z", detailZh: "开关：数据接口" });
  return ledger;
}

describe("account ledger account age face", () => {
  it("derives account age and days since last event from the query clock", () => {
    const r = queryAccountRecord(seed(), {
      accountId: "u1", viewerId: "u1", now: "2026-12-23T00:00:00Z",
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const s = r.summary as Record<string, unknown>;
    expect(s.account_age_days).toBe(22);
    expect(s.days_since_last_event).toBe(11);
    expect(s.account_age_zh).toContain("账号已注册22天");
    expect(s.account_age_zh).toContain("距最近记录11天");
    expect(r.price).toBeNull();
    expect(r.sellable).toBe(0);
  });

  it("same-day account reads zero days, not a fabricated age", () => {
    let ledger: AccountRecordEvent[] = [];
    const r0 = appendAccountRecord(ledger, {
      accountId: "u9", kind: "register",
      at: "2026-12-23T08:00:00Z", tier: "free",
    });
    if (!r0.ok) throw new Error(r0.reason);
    ledger = r0.ledger;
    const r = queryAccountRecord(ledger, {
      accountId: "u9", viewerId: "u9", now: "2026-12-23T20:00:00Z",
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const s = r.summary as Record<string, unknown>;
    expect(s.account_age_days).toBe(0);
    expect(s.days_since_last_event).toBe(0);
    expect(s.account_age_zh).toContain("账号已注册0天");
  });

  it("without a clock age is honestly unknown, never invented", () => {
    const r = queryAccountRecord(seed(), { accountId: "u1", viewerId: "u1" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const s = r.summary as Record<string, unknown>;
    expect(s.account_age_days).toBeNull();
    expect(s.days_since_last_event).toBeNull();
    expect(s.account_age_zh).toContain("未提供当前时间");
  });

  it("age derives from registration, dormancy from the last row only", () => {
    const r = queryAccountRecord(seed(), {
      accountId: "u1", viewerId: "u1", now: "2027-12-01T00:00:00Z",
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const s = r.summary as Record<string, unknown>;
    expect(s.account_age_days).toBe(365);
    expect(s.days_since_last_event).toBe(354);
  });
});
