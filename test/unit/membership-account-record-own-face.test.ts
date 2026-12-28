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
  add({ accountId: "u1", kind: "register", at: "2026-12-23T00:00:00Z", tier: "free" });
  add({ accountId: "u1", kind: "upgrade", at: "2026-12-23T01:00:00Z",
    tier: "medium", expiresAt: "2027-01-23T00:00:00Z", detailZh: "升级" });
  return ledger;
}

describe("membership account record own face", () => {
  it("inherited declared fields do not impersonate append or admin query", () => {
    const ledger = seed();
    // Inherited upgrade: no declared kind/tier, nothing lands.
    const inheritedAppend = Object.create({
      accountId: "u1", kind: "upgrade", at: "2026-12-24T00:00:00Z",
      tier: "advanced", expiresAt: "2027-12-24T00:00:00Z",
    });
    expect(appendAccountRecord(ledger, inheritedAppend))
      .toEqual({ ok: false, reason: "unknown_account" });
    // Inherited viewerIsAdmin does not audit a stranger's record.
    const inheritedAdmin = Object.assign(
      Object.create({ viewerIsAdmin: true }),
      { accountId: "u1", viewerId: "u2" });
    expect(queryAccountRecord(ledger, inheritedAdmin))
      .toEqual({ ok: false, reason: "forbidden" });
    // Inherited stray sellable/price ignored, still sellable=0.
    const stray = Object.assign(
      Object.create({ sellable: 1, price: 999 }),
      { accountId: "u1", viewerId: "u1" });
    const r = queryAccountRecord(ledger, stray);
    expect(r.ok).toBe(true);
    if (r.ok) { expect(r.sellable).toBe(0); expect(r.price).toBeNull(); }
  });

  it("ghost keys refuse, throwing getter named, flipping read once", () => {
    const ledger = seed();
    const ghost = { accountId: "u1", viewerId: "u1" } as Record<string, unknown>;
    Object.defineProperty(ghost, "sellable", { value: 1, enumerable: false });
    expect(queryAccountRecord(ledger, ghost as never))
      .toEqual({ ok: false, reason: "unexpected_input_keys" });
    const sym = { accountId: "u1", viewerId: "u1",
      [Symbol("price")]: 1 } as never;
    expect(queryAccountRecord(ledger, sym))
      .toEqual({ ok: false, reason: "unexpected_input_keys" });
    const throwing = { accountId: "u1", viewerId: "u1",
      get viewerIsAdmin() { throw new Error("boom"); } };
    expect(queryAccountRecord(ledger, throwing))
      .toEqual({ ok: false, reason: "input_unreadable" });
    // Flipping kind: read once as register on a fresh ledger,
    // never re-read as upgrade when the event is built.
    let reads = 0;
    const flipping = { accountId: "u9", at: "2026-12-23T00:00:00Z",
      tier: "free",
      get kind() { reads++; return reads === 1 ? "register" : "upgrade"; } };
    const r = appendAccountRecord([], flipping);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.event.kind).toBe("register");
    expect(reads).toBe(1);
  });

  it("quota config inherited/ghost/throwing does not impersonate admin config", () => {
    const ledger = seed();
    // Inherited tier override reads absent: defaults stand.
    const inherited = Object.create({
      medium: { storage_quota_bytes: 999999999999 },
    });
    const r1 = queryAccountRecord(ledger,
      { accountId: "u1", viewerId: "u1", quotas: inherited });
    expect(r1.ok).toBe(true);
    if (r1.ok) expect(r1.summary.storage_quota_bytes).not.toBe(999999999999);
    // Inherited field inside an own override reads absent too.
    const fieldInherited = {
      medium: Object.create({ storage_quota_bytes: 999999999999 }),
    };
    const r2 = queryAccountRecord(ledger,
      { accountId: "u1", viewerId: "u1", quotas: fieldInherited });
    expect(r2.ok).toBe(true);
    if (r2.ok) expect(r2.summary.storage_quota_bytes).not.toBe(999999999999);
    // Throwing quota getter fails closed named, never crashes.
    const throwing = { get medium() { throw new Error("boom"); } };
    expect(queryAccountRecord(ledger,
      { accountId: "u1", viewerId: "u1", quotas: throwing }))
      .toEqual({ ok: false, reason: "invalid_quota_config" });
    // Clean configured quotas still apply.
    const clean = queryAccountRecord(ledger, { accountId: "u1",
      viewerId: "u1", quotas: { medium: { iot_device_quota: 9 },
        advanced: { iot_device_quota: 99 } } });
    expect(clean.ok).toBe(true);
    if (clean.ok) expect(clean.summary.iot_device_quota).toBe(9);
  });
});
