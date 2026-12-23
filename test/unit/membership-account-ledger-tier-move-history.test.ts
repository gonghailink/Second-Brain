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
  add({ accountId: "u1", kind: "register", at: "2026-12-23T00:00:00Z", tier: "free", detailZh: "注册自动免费档" });
  add({ accountId: "u1", kind: "order", at: "2026-12-23T01:00:00Z", orderRef: "ord-1", detailZh: "下单中级档" });
  add({ accountId: "u1", kind: "payment", at: "2026-12-23T01:01:00Z", orderRef: "ord-1", detailZh: "付费成功" });
  add({ accountId: "u1", kind: "upgrade", at: "2026-12-23T01:01:01Z", tier: "medium", expiresAt: "2027-01-23T00:00:00Z", detailZh: "自动升级中级档" });
  add({ accountId: "u1", kind: "downgrade", at: "2027-01-20T00:00:00Z", tier: "entry", expiresAt: "2027-01-23T00:00:00Z", detailZh: "降到入门档" });
  return ledger;
}

describe("account ledger tier-move history face", () => {
  it("names registration, last event and tier moves without scanning events", () => {
    const r = queryAccountRecord(seed(), { accountId: "u1", viewerId: "u1" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const s = r.summary as Record<string, unknown>;
    expect(s.registered_at).toBe("2026-12-23T00:00:00Z");
    expect(s.last_event_at).toBe("2027-01-20T00:00:00Z");
    expect(s.event_count).toBe(5);
    expect(s.upgrade_count).toBe(1);
    expect(s.downgrade_count).toBe(1);
    expect(s.tier_change_count).toBe(0);
    expect(s.expire_count).toBe(0);
    expect(s.tier_move_count).toBe(2);
    expect(s.latest_tier_move).toEqual({
      kind: "downgrade", tier: "entry",
      at: "2027-01-20T00:00:00Z", detail_zh: "降到入门档",
    });
    expect(s.tier_move_zh).toContain("档位变动2次");
    expect(s.tier_move_zh).toContain("最近：降到入门档");
    expect(r.price).toBeNull();
    expect(r.sellable).toBe(0);
  });

  it("fresh free account honestly has no tier move", () => {
    let ledger: AccountRecordEvent[] = [];
    const r0 = appendAccountRecord(ledger, {
      accountId: "u9", kind: "register",
      at: "2026-12-23T00:00:00Z", tier: "free",
    });
    if (!r0.ok) throw new Error(r0.reason);
    ledger = r0.ledger;
    const r = queryAccountRecord(ledger, { accountId: "u9", viewerId: "u9" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const s = r.summary as Record<string, unknown>;
    expect(s.event_count).toBe(1);
    expect(s.tier_move_count).toBe(0);
    expect(s.latest_tier_move).toBeNull();
    expect(s.tier_move_zh).toBe("无档位变动记录");
  });

  it("expire counts as a tier move landing free", () => {
    const r0 = appendAccountRecord(seed(), {
      accountId: "u1", kind: "expire",
      at: "2027-01-24T00:00:00Z", detailZh: "到期自动降级",
    });
    if (!r0.ok) throw new Error(r0.reason);
    const r = queryAccountRecord(r0.ledger, { accountId: "u1", viewerId: "u1" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const s = r.summary as Record<string, unknown>;
    expect(s.expire_count).toBe(1);
    expect(s.tier_move_count).toBe(3);
    expect(s.latest_tier_move).toEqual({
      kind: "expire", tier: "free",
      at: "2027-01-24T00:00:00Z", detail_zh: "到期自动降级",
    });
  });
});
