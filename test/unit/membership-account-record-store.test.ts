import { describe, expect, it } from "vitest";
import { queryAccountRecord } from "../../src/lib/membership-account-record-core";
import {
  appendAccountRecordEvent,
  recordPaidTierGrant,
  recordRefundDowngrade,
  recordScheduledDowngrade,
} from "../../src/lib/membership-account-record-store";

// In-memory D1 stand-in honouring the store's SQL shapes.
function fakeDb() {
  const rows: any[] = [];
  return {
    rows,
    prepare(sql: string) {
      return {
        bind(...args: any[]) {
          return {
            all: async () => ({
              results: rows.filter((r) => r.account_id === args[0])
                .sort((a, b) => a.seq - b.seq),
            }),
            run: async () => {
              const [seq, account_id, kind, at, tier, detail_zh, order_ref, expires_at] = args;
              if (rows.some((r) => r.account_id === account_id && r.seq === seq))
                throw new Error("UNIQUE constraint failed");
              rows.push({ seq, account_id, kind, at, tier, detail_zh, order_ref, expires_at });
              return { meta: { changes: 1 } };
            },
          };
        },
      };
    },
  };
}
const T = (d: string) => `2026-12-${d}T00:00:00Z`;

describe("account record ledger write wiring", () => {
  it("register appends once, repeat is idempotent duplicate", async () => {
    const db = fakeDb();
    const a: any = await appendAccountRecordEvent(db as any,
      { accountId: "u1", kind: "register", at: T("01"), tier: "free", detailZh: "注册自动免费档" });
    expect(a.ok).toBe(true); expect(a.duplicate).toBe(false);
    const b: any = await appendAccountRecordEvent(db as any,
      { accountId: "u1", kind: "register", at: T("02"), tier: "free", detailZh: "注册自动免费档" });
    expect(b).toMatchObject({ ok: true, duplicate: true });
    expect(db.rows).toHaveLength(1);
  });
  it("paid grant appends payment+upgrade, repeat order idempotent", async () => {
    const db = fakeDb();
    await appendAccountRecordEvent(db as any,
      { accountId: "u1", kind: "register", at: T("01"), tier: "free", detailZh: "注册自动免费档" });
    const g: any = await recordPaidTierGrant(db as any, {
      accountId: "u1", tier: "medium", orderRef: "ord-1",
      at: T("02"), expiresAt: "2027-01-02T00:00:00Z" });
    expect(g.ok).toBe(true);
    expect(db.rows.map((r) => r.kind)).toEqual(["register", "payment", "upgrade"]);
    const again: any = await recordPaidTierGrant(db as any, {
      accountId: "u1", tier: "medium", orderRef: "ord-1",
      at: T("03"), expiresAt: "2027-01-02T00:00:00Z" });
    expect(again).toMatchObject({ ok: true, duplicate: true });
    expect(db.rows).toHaveLength(3);
  });
  it("renewal on same paid tier appends renew not upgrade", async () => {
    const db = fakeDb();
    await recordPaidTierGrant(db as any, {
      accountId: "u1", tier: "entry", orderRef: "ord-1",
      at: T("01"), expiresAt: "2027-01-01T00:00:00Z", registeredAt: T("01") });
    const r: any = await recordPaidTierGrant(db as any, {
      accountId: "u1", tier: "entry", orderRef: "ord-2",
      at: T("20"), expiresAt: "2027-02-01T00:00:00Z" });
    expect(r.ok).toBe(true);
    expect(db.rows.map((x) => x.kind)).toEqual(
      ["register", "payment", "upgrade", "payment", "renew"]);
  });
  it("refund downgrades to free once, repeat idempotent", async () => {
    const db = fakeDb();
    await recordPaidTierGrant(db as any, {
      accountId: "u1", tier: "medium", orderRef: "ord-1",
      at: T("01"), expiresAt: "2027-01-01T00:00:00Z", registeredAt: T("01") });
    const r: any = await recordRefundDowngrade(db as any,
      { accountId: "u1", orderRef: "ord-1", at: T("10") });
    expect(r.ok).toBe(true);
    expect(db.rows.at(-1)).toMatchObject({ kind: "downgrade", tier: "free" });
    const again: any = await recordRefundDowngrade(db as any,
      { accountId: "u1", orderRef: "ord-1", at: T("11") });
    expect(again).toMatchObject({ ok: true, duplicate: true });
    expect(db.rows.filter((x) => x.kind === "downgrade")).toHaveLength(1);
  });
  it("broken shape refuses, writes nothing", async () => {
    const db = fakeDb();
    const r: any = await appendAccountRecordEvent(db as any,
      { accountId: "u1", kind: "upgrade", at: T("01"), tier: "medium" });
    expect(r.ok).toBe(false);
    expect(db.rows).toHaveLength(0);
  });
});

describe("scheduled downgrade honours paid term", () => {
  it("pending until expiry, effective tier/quota unshrunk, repeat idempotent", async () => {
    const db = fakeDb();
    await recordPaidTierGrant(db as any, {
      accountId: "u1", tier: "advanced", orderRef: "ord-1",
      at: T("01"), expiresAt: "2027-01-01T00:00:00Z", registeredAt: T("01") });
    const d: any = await recordScheduledDowngrade(db as any,
      { accountId: "u1", targetTier: "medium", at: T("10") });
    expect(d).toMatchObject({ ok: true, duplicate: false, pending: true,
      effective_tier: "advanced", pending_tier: "medium",
      effective_at: "2027-01-01T00:00:00Z", price: null });
    const q: any = queryAccountRecord(db.rows as any,
      { accountId: "u1", viewerId: "u1", now: T("20") });
    expect(q.summary.tier_change_pending).toBe(true);
    expect(q.summary.paid_term.effective_tier).toBe("advanced");
    expect(q.summary.effective_storage_quota_bytes)
      .toBe(q.summary.paid_term.effective_storage_quota_bytes);
    const again: any = await recordScheduledDowngrade(db as any,
      { accountId: "u1", targetTier: "medium", at: T("11") });
    expect(again).toMatchObject({ ok: true, duplicate: true, pending: true });
    expect(db.rows.filter((r) => r.kind === "downgrade")).toHaveLength(1);
  });
  it("downgrade to free pending, past expiry effective free", async () => {
    const db = fakeDb();
    await recordPaidTierGrant(db as any, {
      accountId: "u1", tier: "entry", orderRef: "ord-1",
      at: T("01"), expiresAt: "2027-01-01T00:00:00Z", registeredAt: T("01") });
    const d: any = await recordScheduledDowngrade(db as any,
      { accountId: "u1", targetTier: "free", at: T("10") });
    expect(d).toMatchObject({ ok: true, pending: true, effective_tier: "entry" });
    const q: any = queryAccountRecord(db.rows as any,
      { accountId: "u1", viewerId: "u1", now: "2027-01-02T00:00:00Z" });
    expect(q.summary.tier_change_pending).toBe(false);
    expect(q.summary.paid_term.effective_tier).toBe("free");
  });
  it("not-a-downgrade and unknown refused by name, nothing written", async () => {
    const db = fakeDb();
    await recordPaidTierGrant(db as any, {
      accountId: "u1", tier: "entry", orderRef: "ord-1",
      at: T("01"), expiresAt: "2027-01-01T00:00:00Z", registeredAt: T("01") });
    const up: any = await recordScheduledDowngrade(db as any,
      { accountId: "u1", targetTier: "advanced", at: T("10") });
    expect(up).toMatchObject({ ok: false, reason: "not_a_downgrade" });
    const bad: any = await recordScheduledDowngrade(db as any,
      { accountId: "u1", targetTier: "gold", at: T("10") });
    expect(bad).toMatchObject({ ok: false, reason: "unknown_tier" });
    const ghost: any = await recordScheduledDowngrade(db as any,
      { accountId: "ghost", targetTier: "free", at: T("10") });
    expect(ghost).toMatchObject({ ok: false, reason: "unknown_account" });
    expect(db.rows.filter((r) => r.kind === "downgrade")).toHaveLength(0);
  });
});
