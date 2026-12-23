import { describe, expect, it } from "vitest";
import {
  appendAccountRecord, verifyAccountLedger,
  type AccountRecordEvent,
} from "../../src/lib/membership-account-record-core";

function seed(tier = "medium"): AccountRecordEvent[] {
  let ledger: AccountRecordEvent[] = [];
  for (const r of [
    { kind: "register", at: "2026-12-23T00:00:00Z", tier: "free" },
    ...(tier === "free" ? [] : [
      { kind: "upgrade", at: "2026-12-23T01:00:00Z", tier, expiresAt: "2027-01-23T00:00:00Z" },
    ]),
  ]) {
    const out = appendAccountRecord(ledger, { accountId: "u1", ...r });
    if (!out.ok) throw new Error(out.reason);
    ledger = out.ledger;
  }
  return ledger;
}

describe("membership account ledger kind transition shape", () => {
  it("upgrade must land higher and downgrade lower than current tier", () => {
    for (const [kind, tier] of [
      ["upgrade", "entry"], ["upgrade", "medium"], ["upgrade", "free"],
      ["downgrade", "advanced"], ["downgrade", "medium"],
      ["tier_change", "medium"],
    ] as const) {
      expect(appendAccountRecord(seed(), {
        accountId: "u1", kind, at: "2026-12-24T00:00:00Z", tier,
      })).toEqual({ ok: false, reason: "bad_kind_shape" });
    }
    const up = appendAccountRecord(seed(), {
      accountId: "u1", kind: "upgrade", at: "2026-12-24T00:00:00Z", tier: "advanced",
    });
    expect(up.ok && up.event.tier).toBe("advanced");
    const down = appendAccountRecord(seed(), {
      accountId: "u1", kind: "downgrade", at: "2026-12-24T00:00:00Z", tier: "entry",
    });
    expect(down.ok && down.event.tier).toBe("entry");
    const stored = [...seed(), {
      seq: 3, account_id: "u1", kind: "upgrade", at: "2026-12-24T00:00:00Z",
      tier: "entry", detail_zh: "", order_ref: null, expires_at: null,
    }] as AccountRecordEvent[];
    expect(verifyAccountLedger(stored, "u1")).toEqual(
      { ok: false, reason: "bad_kind_shape", at_seq: 3 });
  });

  it("renew only renews a paid tier, never the free tier", () => {
    expect(appendAccountRecord(seed("free"), {
      accountId: "u1", kind: "renew", at: "2026-12-24T00:00:00Z",
      expiresAt: "2027-01-24T00:00:00Z",
    })).toEqual({ ok: false, reason: "bad_kind_shape" });
    expect(appendAccountRecord(seed(), {
      accountId: "u1", kind: "renew", at: "2027-01-20T00:00:00Z",
      tier: "free", expiresAt: "2027-02-23T00:00:00Z",
    })).toEqual({ ok: false, reason: "bad_kind_shape" });
    const ok = appendAccountRecord(seed(), {
      accountId: "u1", kind: "renew", at: "2027-01-20T00:00:00Z",
      expiresAt: "2027-02-23T00:00:00Z",
    });
    expect(ok.ok && ok.event.seq).toBe(3);
  });

  it("expire cannot carry a future expiry", () => {
    expect(appendAccountRecord(seed(), {
      accountId: "u1", kind: "expire", at: "2027-01-24T00:00:00Z",
      expiresAt: "2027-02-24T00:00:00Z",
    })).toEqual({ ok: false, reason: "bad_kind_shape" });
    const ok = appendAccountRecord(seed(), {
      accountId: "u1", kind: "expire", at: "2027-01-24T00:00:00Z",
      expiresAt: "2027-01-23T00:00:00Z",
    });
    expect(ok.ok && ok.event.seq).toBe(3);
  });
});
