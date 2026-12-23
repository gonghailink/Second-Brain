import { describe, expect, it } from "vitest";
import {
  appendAccountRecord,
  queryAccountRecord,
  type AccountRecordEvent,
} from "../../src/lib/membership-account-record-core";

// 账号账本付费时效: query only exposed expires_at, so a paid
// account past expiry (expire row not yet landed) still read as
// a live paid tier, with no reminder/grace/remaining derived.
// Paid-term state now derives in-core from a caller-supplied
// now; reminder/grace days are configurable (defaults only).
function ledger(): AccountRecordEvent[] {
  let l: AccountRecordEvent[] = [];
  const add = (input: Parameters<typeof appendAccountRecord>[1]) => {
    const r = appendAccountRecord(l, input);
    if (!r.ok) throw new Error(r.reason);
    l = r.ledger;
  };
  add({ accountId: "u1", kind: "register", at: "2026-12-23T00:00:00Z", tier: "free" });
  add({ accountId: "u1", kind: "upgrade", at: "2026-12-23T01:00:00Z", tier: "medium", expiresAt: "2027-01-23T00:00:00Z" });
  return l;
}
const q = (input: object) =>
  queryAccountRecord(ledger(), { accountId: "u1", viewerId: "u1", ...input });

describe("account ledger paid term", () => {
  it("derives active/expiring/grace/expired from now", () => {
    const active = q({ now: "2026-12-24T00:00:00Z" });
    expect(active.ok && active.summary.paid_term.state).toBe("active");
    expect(active.ok && active.summary.paid_term.days_remaining).toBe(30);
    expect(active.ok && active.summary.paid_term.reminder_at).toBe("2027-01-16T00:00:00.000Z");
    expect(active.ok && active.summary.paid_term.grace_ends_at).toBe("2027-01-30T00:00:00.000Z");
    expect(active.ok && active.summary.paid_term.effective_tier).toBe("medium");
    expect(active.ok && active.summary.paid_term.readonly).toBe(false);

    const expiring = q({ now: "2027-01-20T00:00:00Z" });
    expect(expiring.ok && expiring.summary.paid_term.state).toBe("expiring");
    expect(expiring.ok && expiring.summary.paid_term.days_remaining).toBe(3);

    const grace = q({ now: "2027-01-25T00:00:00Z" });
    expect(grace.ok && grace.summary.paid_term.state).toBe("grace");
    expect(grace.ok && grace.summary.paid_term.readonly).toBe(true);
    expect(grace.ok && grace.summary.paid_term.effective_tier).toBe("medium");
    expect(grace.ok && grace.summary.paid_term.days_remaining).toBe(-2);

    // Past grace with no expire row landed: never still paid.
    const expired = q({ now: "2027-02-01T00:00:00Z" });
    expect(expired.ok && expired.summary.paid_term.state).toBe("expired");
    expect(expired.ok && expired.summary.paid_term.effective_tier).toBe("free");
    expect(expired.ok && expired.summary.paid_term.readonly).toBe(true);
    expect(expired.ok && expired.summary.tier).toBe("medium");
  });

  it("reminder/grace days are configurable, not hardcoded", () => {
    const r = q({ now: "2027-01-20T00:00:00Z", reminderDays: 1, graceDays: 0 });
    expect(r.ok && r.summary.paid_term.state).toBe("active");
    expect(r.ok && r.summary.paid_term.reminder_at).toBe("2027-01-22T00:00:00.000Z");
    expect(r.ok && r.summary.paid_term.grace_ends_at).toBe("2027-01-23T00:00:00.000Z");
    const past = q({ now: "2027-01-23T00:00:00Z", graceDays: 0 });
    expect(past.ok && past.summary.paid_term.state).toBe("expired");
  });

  it("no now is honest unknown; bad now/config fail closed", () => {
    const r = q({});
    expect(r.ok && r.summary.paid_term.state).toBe("unknown");
    expect(r.ok && r.summary.paid_term.days_remaining).toBeNull();
    expect(r.ok && r.summary.paid_term.expires_at).toBe("2027-01-23T00:00:00Z");
    expect(q({ now: "not-a-date" })).toEqual({ ok: false, reason: "bad_time" });
    expect(q({ now: "2027-02-31T00:00:00Z" })).toEqual({ ok: false, reason: "bad_time" });
    expect(q({ now: "2026-12-24T00:00:00Z", graceDays: -1 }))
      .toEqual({ ok: false, reason: "invalid_day_config" });
    expect(q({ now: "2026-12-24T00:00:00Z", reminderDays: 1.5 }))
      .toEqual({ ok: false, reason: "invalid_day_config" });
    expect(q({ graceDays: "7" })).toEqual({ ok: false, reason: "invalid_day_config" });
  });

  it("free account has no paid term", () => {
    let l: AccountRecordEvent[] = [];
    const r0 = appendAccountRecord(l, { accountId: "u2", kind: "register", at: "2026-12-23T00:00:00Z", tier: "free" });
    if (!r0.ok) throw new Error(r0.reason);
    l = r0.ledger;
    const r = queryAccountRecord(l, { accountId: "u2", viewerId: "u2", now: "2026-12-24T00:00:00Z" });
    expect(r.ok && r.summary.paid_term.state).toBe("free");
    expect(r.ok && r.summary.paid_term.expires_at).toBeNull();
    expect(r.ok && r.summary.paid_term.effective_tier).toBe("free");
    expect(r.ok && r.price).toBeNull();
    expect(r.ok && r.sellable).toBe(0);
  });
});
