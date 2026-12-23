import { describe, expect, it } from "vitest";
import {
  appendAccountRecord, queryAccountRecord, verifyAccountLedger,
  type AccountRecordEvent,
} from "../../src/lib/membership-account-record-core";

function seed(): AccountRecordEvent[] {
  let ledger: AccountRecordEvent[] = [];
  for (const r of [
    { kind: "register", at: "2026-12-23T00:00:00Z", tier: "free" },
    { kind: "upgrade", at: "2026-12-23T01:00:00Z", tier: "medium", expiresAt: "2027-01-23T00:00:00Z" },
  ]) {
    const out = appendAccountRecord(ledger, { accountId: "u1", ...r });
    if (!out.ok) throw new Error(out.reason);
    ledger = out.ledger;
  }
  return ledger;
}

describe("membership account ledger direction bypass", () => {
  it("non-tier rows cannot move the tier around direction checks", () => {
    // A switch/payment/data-pack row carrying a tier would
    // silently downgrade (or upgrade) the derived current
    // tier without ever passing upgrade/downgrade direction.
    for (const r of [
      { kind: "switch", detailZh: "关开关", tier: "free" },
      { kind: "payment", orderRef: "o2", tier: "advanced" },
      { kind: "order", orderRef: "o2", tier: "free" },
      { kind: "data_pack", detailZh: "贸易数据包", tier: "advanced" },
      { kind: "capacity", detailZh: "扩容", tier: "free" },
      { kind: "device", detailZh: "绑设备", tier: "advanced" },
    ]) {
      expect(appendAccountRecord(seed(), {
        accountId: "u1", at: "2026-12-24T00:00:00Z", ...r,
      })).toEqual({ ok: false, reason: "bad_kind_shape" });
    }
    const stored = [...seed(), {
      seq: 3, account_id: "u1", kind: "switch", at: "2026-12-24T00:00:00Z",
      tier: "free", detail_zh: "关开关", order_ref: null, expires_at: null,
    }] as AccountRecordEvent[];
    expect(verifyAccountLedger(stored, "u1")).toEqual(
      { ok: false, reason: "bad_kind_shape", at_seq: 3 });
    expect(queryAccountRecord(stored, { accountId: "u1", viewerId: "u1" }))
      .toEqual({ ok: false, reason: "ledger_broken" });
  });

  it("non-term rows cannot extend expiry; register carries no expiry", () => {
    for (const r of [
      { kind: "payment", orderRef: "o2", expiresAt: "2028-01-01T00:00:00Z" },
      { kind: "switch", detailZh: "开开关", expiresAt: "2028-01-01T00:00:00Z" },
      { kind: "data_pack", detailZh: "贸易数据包", expiresAt: "2028-01-01T00:00:00Z" },
    ]) {
      expect(appendAccountRecord(seed(), {
        accountId: "u1", at: "2026-12-24T00:00:00Z", ...r,
      })).toEqual({ ok: false, reason: "bad_kind_shape" });
    }
    expect(appendAccountRecord([], {
      accountId: "u9", kind: "register", at: "2026-12-23T00:00:00Z",
      tier: "free", expiresAt: "2028-01-01T00:00:00Z",
    })).toEqual({ ok: false, reason: "bad_kind_shape" });
    // Plain non-tier rows still append and derive medium.
    const ok = appendAccountRecord(seed(), {
      accountId: "u1", kind: "switch", at: "2026-12-24T00:00:00Z",
      detailZh: "开开关",
    });
    expect(ok.ok && ok.event.tier).toBeNull();
    const q = ok.ok && queryAccountRecord(ok.ledger, { accountId: "u1", viewerId: "u1" });
    expect(q && q.ok && q.summary.tier).toBe("medium");
    expect(q && q.ok && q.summary.expires_at).toBe("2027-01-23T00:00:00Z");
    expect(q && q.ok && q.price).toBeNull();
  });
});
