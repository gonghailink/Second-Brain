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
  add({ accountId: "u1", kind: "order", at: "2026-12-23T01:00:00Z", orderRef: "ord-1", detailZh: "下单高级档" });
  add({ accountId: "u1", kind: "payment", at: "2026-12-23T01:01:00Z", orderRef: "ord-1", detailZh: "付费成功" });
  add({ accountId: "u1", kind: "upgrade", at: "2026-12-23T01:01:01Z", tier: "advanced", expiresAt: "2027-01-23T00:00:00Z", detailZh: "自动升级高级档" });
  add({ accountId: "u1", kind: "downgrade", at: "2027-01-20T00:00:00Z", tier: "entry", expiresAt: "2027-01-23T00:00:00Z", detailZh: "降到入门档" });
  return ledger;
}

describe("account ledger peak tier face", () => {
  it("names the highest tier ever reached after downgrading", () => {
    const r = queryAccountRecord(seed(), {
      accountId: "u1", viewerId: "u1", now: "2027-01-24T00:00:00Z",
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const s = r.summary as Record<string, unknown>;
    expect(s.tier).toBe("entry");
    expect(s.peak_tier).toBe("advanced");
    expect(s.peak_tier_zh).toContain("高级");
    expect(s.peak_first_reached_at).toBe("2026-12-23T01:01:01Z");
    expect(s.ever_paid).toBe(true);
    expect(s.at_peak_tier).toBe(false);
    expect(s.tiers_below_peak).toBe(2);
    expect(s.peak_record_zh).toContain("历史最高");
    expect(s.peak_record_zh).toContain("曾付费");
    expect(r.price).toBeNull();
    expect(r.sellable).toBe(0);
  });

  it("fresh free account honestly never paid and sits at its peak", () => {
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
    expect(s.peak_tier).toBe("free");
    expect(s.peak_first_reached_at).toBe("2026-12-23T00:00:00Z");
    expect(s.ever_paid).toBe(false);
    expect(s.at_peak_tier).toBe(true);
    expect(s.tiers_below_peak).toBe(0);
    expect(s.peak_record_zh).toContain("从未付费");
  });

  it("pending downgrade still effectively at peak until expiry", () => {
    let ledger: AccountRecordEvent[] = [];
    const add = (i: Parameters<typeof appendAccountRecord>[1]) => {
      const r = appendAccountRecord(ledger, i);
      if (!r.ok) throw new Error(r.reason);
      ledger = r.ledger;
    };
    add({ accountId: "u2", kind: "register", at: "2026-12-23T00:00:00Z", tier: "free" });
    add({ accountId: "u2", kind: "upgrade", at: "2026-12-23T01:00:00Z", tier: "medium", expiresAt: "2027-01-23T00:00:00Z", detailZh: "升级中级" });
    add({ accountId: "u2", kind: "downgrade", at: "2027-01-20T00:00:00Z", tier: "free", expiresAt: "2027-01-23T00:00:00Z", detailZh: "降免费待生效" });
    const r = queryAccountRecord(ledger, {
      accountId: "u2", viewerId: "u2", now: "2027-01-21T00:00:00Z",
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const s = r.summary as Record<string, unknown>;
    expect(s.peak_tier).toBe("medium");
    expect(s.at_peak_tier).toBe(true);
    expect(s.tiers_below_peak).toBe(0);
  });

  it("re-reaching the peak keeps the first reached instant", () => {
    const ledger = seed();
    const r0 = appendAccountRecord(ledger, {
      accountId: "u1", kind: "upgrade", at: "2027-01-22T00:00:00Z",
      tier: "advanced", expiresAt: "2027-02-23T00:00:00Z",
      detailZh: "再升高级档",
    });
    if (!r0.ok) throw new Error(r0.reason);
    const r = queryAccountRecord(r0.ledger, {
      accountId: "u1", viewerId: "u1", now: "2027-01-22T01:00:00Z",
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const s = r.summary as Record<string, unknown>;
    expect(s.peak_first_reached_at).toBe("2026-12-23T01:01:01Z");
    expect(s.at_peak_tier).toBe(true);
    expect(s.tiers_below_peak).toBe(0);
  });
});
