import { describe, it, expect } from "vitest";
import { planAutoTier } from "../../src/lib/membership-auto-tier-core";

describe("membership auto tier", () => {
  it("register auto free tier + free repo plan", () => {
    const r = planAutoTier({ event: "register", userId: "usr-abc123" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.tier).toBe("free");
    expect(r.storage_quota_bytes).toBe(4 * 1024 * 1024);
    expect(r.repo_action).toBe("create_free_repo");
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });
  it("verified payment auto upgrades tier quota features", () => {
    const r = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "medium", paymentVerified: true, orderRef: "ord-1" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.tier).toBe("medium");
    expect(r.storage_quota_bytes).toBe(1024 * 1024 * 1024);
    expect(r.iot_device_quota).toBe(5);
    expect(r.features).toContain("group_chat");
    expect(r.features).toContain("buy_goods"); // superset
  });
  it("unverified payment never upgrades", () => {
    const r = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "advanced", paymentVerified: false });
    expect(r.ok).toBe(false);
  });
  it("refund and expire auto downgrade readonly export, data kept", () => {
    for (const event of ["refund", "expire"] as const) {
      const r = planAutoTier({ event, userId: "usr-abc123", currentTier: "advanced" });
      expect(r.ok).toBe(true);
      if (!r.ok) continue;
      expect(r.tier).toBe("free");
      expect(r.readonly).toBe(true);
      expect(r.export_allowed).toBe(true);
      expect(r.data_deleted).toBe(false);
    }
  });
  it("downgrade payment target lower than current rejected; bad user rejected", () => {
    expect(planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "advanced", targetTier: "entry", paymentVerified: true }).ok).toBe(false);
    expect(planAutoTier({ event: "register", userId: "../etc" }).ok).toBe(false);
  });
});

describe("membership auto tier lifecycle renew/downgrade", () => {
  it("verified renewal same paid tier keeps tier, extends", () => {
    const r = planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: true, orderRef: "ord-r1" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.tier).toBe("medium");
    expect(r.readonly).toBe(false);
    expect(r.lifecycle_action).toBe("renew_extend");
  });
  it("unverified or free renewal rejected", () => {
    expect(planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: false }).ok).toBe(false);
    expect(planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "free", targetTier: "free", paymentVerified: true }).ok).toBe(false);
    expect(planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "advanced", paymentVerified: true }).ok).toBe(false);
  });
  it("paid downgrade at term end to lower paid tier, data kept", () => {
    const r = planAutoTier({ event: "downgrade", userId: "usr-abc123", currentTier: "advanced", targetTier: "medium" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.tier).toBe("medium");
    expect(r.storage_quota_bytes).toBe(1024 * 1024 * 1024);
    expect(r.readonly).toBe(false);
    expect(r.data_deleted).toBe(false);
    expect(r.lifecycle_action).toBe("downgrade_at_term_end");
  });
  it("downgrade to free readonly; upgrade via downgrade rejected", () => {
    const r = planAutoTier({ event: "downgrade", userId: "usr-abc123", currentTier: "entry", targetTier: "free" });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.readonly).toBe(true);
    expect(planAutoTier({ event: "downgrade", userId: "usr-abc123", currentTier: "entry", targetTier: "advanced" }).ok).toBe(false);
    expect(planAutoTier({ event: "downgrade", userId: "usr-abc123", currentTier: "free", targetTier: "free" }).ok).toBe(false);
  });
});

describe("membership auto tier lifecycle dates", () => {
  it("renewal extends expiry by term months (four terms only)", () => {
    const r = planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: true, currentExpiresAt: "2027-01-31T00:00:00.000Z", termMonths: 12, now: "2026-12-23T00:00:00.000Z" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.term_months).toBe(12);
    expect(r.previous_expires_at).toBe("2027-01-31T00:00:00.000Z");
    expect(r.new_expires_at).toBe("2028-01-31T00:00:00.000Z");
    expect(r.effective_at).toBeNull();
    // month-end clamp
    const c = planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "entry", targetTier: "entry", paymentVerified: true, currentExpiresAt: "2027-01-31T00:00:00.000Z", termMonths: 1, now: "2026-12-23T00:00:00.000Z" });
    expect(c.ok && c.new_expires_at).toBe("2027-02-28T00:00:00.000Z");
    // non four-term / bad date rejected fail-closed
    expect(planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: true, currentExpiresAt: "2027-01-31T00:00:00.000Z", termMonths: 2 }).ok).toBe(false);
    expect(planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: true, currentExpiresAt: "not-a-date", termMonths: 3 }).ok).toBe(false);
  });
  it("downgrade pending tier effective at current expiry", () => {
    const r = planAutoTier({ event: "downgrade", userId: "usr-abc123", currentTier: "advanced", targetTier: "entry", currentExpiresAt: "2027-06-15T00:00:00.000Z", now: "2026-12-23T00:00:00.000Z" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.pending_tier).toBe("entry");
    expect(r.effective_at).toBe("2027-06-15T00:00:00.000Z");
    expect(r.new_expires_at).toBeNull();
    expect(planAutoTier({ event: "downgrade", userId: "usr-abc123", currentTier: "advanced", targetTier: "entry", currentExpiresAt: "junk" }).ok).toBe(false);
  });
  it("no dates supplied keeps null lifecycle fields (back-compat)", () => {
    const r = planAutoTier({ event: "register", userId: "usr-abc123" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.term_months).toBeNull();
    expect(r.new_expires_at).toBeNull();
    expect(r.pending_tier).toBeNull();
  });
});

describe("membership auto tier renewal date completeness", () => {
  it("renewal with only half the date pair rejected fail-closed", () => {
    expect(planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: true, termMonths: 3 }).ok).toBe(false);
    expect(planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: true, currentExpiresAt: "2027-06-15T00:00:00.000Z" }).ok).toBe(false);
  });
  it("lapsed renewal extends from payment date, not stale expiry", () => {
    const r = planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: true, currentExpiresAt: "2026-01-15T00:00:00.000Z", termMonths: 3, now: "2026-12-23T00:00:00.000Z" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.renewal_base_at).toBe("2026-12-23T00:00:00.000Z");
    expect(r.new_expires_at).toBe("2027-03-23T00:00:00.000Z");
    expect(r.was_lapsed).toBe(true);
    const bad = planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: true, currentExpiresAt: "2027-06-15T00:00:00.000Z", termMonths: 3, now: "junk" });
    expect(bad.ok).toBe(false);
  });
  it("upgrade payment with term+now sets expiry from payment date", () => {
    const r = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "entry", paymentVerified: true, termMonths: 6, now: "2026-12-23T00:00:00.000Z" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.new_expires_at).toBe("2027-06-23T00:00:00.000Z");
    expect(r.effective_at).toBe("2026-12-23T00:00:00.000Z");
  });
});

describe("membership auto tier date integrity strict", () => {
  it("non-ISO / impossible calendar dates rejected, not normalized", () => {
    for (const bad of ["2027-02-30T00:00:00.000Z", "Jan 1 2027", "2027/01/01", "2027-01-01"]) {
      expect(planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: true, currentExpiresAt: bad, termMonths: 3 }).ok).toBe(false);
    }
    expect(planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: true, currentExpiresAt: "2027-06-15T00:00:00.000Z", termMonths: 3, now: "2026-02-30T00:00:00.000Z" }).ok).toBe(false);
  });
  it("upgrade with only half of now/term rejected fail-closed", () => {
    expect(planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "entry", paymentVerified: true, termMonths: 6 }).ok).toBe(false);
    expect(planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "entry", paymentVerified: true, now: "2026-12-23T00:00:00.000Z" }).ok).toBe(false);
  });
  it("expire before expiry rejected; downgrade past expiry effective now", () => {
    expect(planAutoTier({ event: "expire", userId: "usr-abc123", currentTier: "medium", currentExpiresAt: "2027-06-15T00:00:00.000Z", now: "2026-12-23T00:00:00.000Z" }).ok).toBe(false);
    const e = planAutoTier({ event: "expire", userId: "usr-abc123", currentTier: "medium", currentExpiresAt: "2026-06-15T00:00:00.000Z", now: "2026-12-23T00:00:00.000Z" });
    expect(e.ok).toBe(true);
    const d = planAutoTier({ event: "downgrade", userId: "usr-abc123", currentTier: "advanced", targetTier: "entry", currentExpiresAt: "2026-06-15T00:00:00.000Z", now: "2026-12-23T00:00:00.000Z" });
    expect(d.ok && d.effective_at).toBe("2026-12-23T00:00:00.000Z");
  });
});

describe("membership auto tier renewal date strict", () => {
  it("timezone offset beyond +/-14:00 rejected fail-closed", () => {
    for (const bad of ["2027-06-15T00:00:00+15:00", "2027-06-15T00:00:00+23:59", "2027-06-15T00:00:00-14:01"]) {
      expect(planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: true, currentExpiresAt: bad, termMonths: 3, now: "2026-12-23T00:00:00.000Z" }).ok).toBe(false);
    }
    const ok = planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: true, currentExpiresAt: "2027-06-15T00:00:00+14:00", termMonths: 3, now: "2026-12-23T00:00:00.000Z" });
    expect(ok.ok).toBe(true);
  });
  it("dated renewal without now rejected (lapsed unknown)", () => {
    expect(planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: true, currentExpiresAt: "2026-01-15T00:00:00.000Z", termMonths: 3 }).ok).toBe(false);
  });
  it("upgrade never shrinks remaining paid term", () => {
    const r = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "medium", targetTier: "advanced", paymentVerified: true, currentExpiresAt: "2027-06-15T00:00:00.000Z", termMonths: 1, now: "2026-12-23T00:00:00.000Z" });
    expect(r.ok && r.new_expires_at).toBe("2027-06-15T00:00:00.000Z");
  });
});

describe("membership auto tier renewal date strict completeness", () => {
  it("dated expire/downgrade without now rejected (timing unverifiable)", () => {
    expect(planAutoTier({ event: "expire", userId: "usr-abc123", currentTier: "medium", currentExpiresAt: "2027-06-15T00:00:00.000Z" }).ok).toBe(false);
    expect(planAutoTier({ event: "downgrade", userId: "usr-abc123", currentTier: "advanced", targetTier: "entry", currentExpiresAt: "2026-06-15T00:00:00.000Z" }).ok).toBe(false);
  });
  it("upgrade with stale expiry alone (no now/term) rejected, not ignored", () => {
    expect(planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "medium", targetTier: "advanced", paymentVerified: true, currentExpiresAt: "2027-06-15T00:00:00.000Z" }).ok).toBe(false);
  });
  it("implausible years rejected; renewal output stays round-trippable", () => {
    for (const bad of ["1999-06-15T00:00:00.000Z", "9999-12-31T00:00:00.000Z", "0027-06-15T00:00:00.000Z"]) {
      expect(planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: true, currentExpiresAt: bad, termMonths: 3, now: "2026-12-23T00:00:00.000Z" }).ok).toBe(false);
    }
  });
});

describe("membership auto tier renewal date complete output", () => {
  it("derived expiry beyond plausible window rejected, not unparseable output", () => {
    expect(planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: true, currentExpiresAt: "2100-06-15T00:00:00.000Z", termMonths: 12, now: "2026-12-23T00:00:00.000Z" }).ok).toBe(false);
    expect(planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "entry", paymentVerified: true, termMonths: 12, now: "2100-06-15T00:00:00.000Z" }).ok).toBe(false);
  });
  it("stray term/dates on non-term events rejected, not silently echoed", () => {
    expect(planAutoTier({ event: "register", userId: "usr-abc123", termMonths: 12 }).ok).toBe(false);
    expect(planAutoTier({ event: "register", userId: "usr-abc123", currentExpiresAt: "2027-06-15T00:00:00.000Z" }).ok).toBe(false);
    expect(planAutoTier({ event: "refund", userId: "usr-abc123", currentTier: "medium", termMonths: 3 }).ok).toBe(false);
    expect(planAutoTier({ event: "expire", userId: "usr-abc123", currentTier: "medium", termMonths: 3 }).ok).toBe(false);
    expect(planAutoTier({ event: "downgrade", userId: "usr-abc123", currentTier: "advanced", targetTier: "entry", termMonths: 3 }).ok).toBe(false);
  });
  it("renewal exactly at expiry extends from expiry, not lapsed", () => {
    const r = planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: true, currentExpiresAt: "2026-12-23T00:00:00.000Z", termMonths: 1, now: "2026-12-23T00:00:00.000Z" });
    expect(r.ok && r.was_lapsed).toBe(false);
    expect(r.ok && r.new_expires_at).toBe("2027-01-23T00:00:00.000Z");
  });
});

describe("membership auto tier renewal date output derived", () => {
  it("dated renewal exposes paid_at, extension and remaining days", () => {
    const r = planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: true, currentExpiresAt: "2027-01-31T00:00:00.000Z", termMonths: 1, now: "2026-12-23T00:00:00.000Z" });
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.renewal_paid_at).toBe("2026-12-23T00:00:00.000Z");
    expect(r.renewal_extension_days).toBe(28);
    expect(r.expiry_days_from_now).toBe(67);
    expect(r.lapsed_days).toBe(0);
  });
  it("lapsed renewal exposes lapsed days; undated renewal honest nulls", () => {
    const r = planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: true, currentExpiresAt: "2026-12-13T00:00:00.000Z", termMonths: 3, now: "2026-12-23T00:00:00.000Z" });
    expect(r.ok && r.lapsed_days).toBe(10);
    expect(r.ok && r.renewal_extension_days).toBe(90);
    expect(r.ok && r.expiry_days_from_now).toBe(90);
    const u = planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: true });
    expect(u.ok && u.renewal_paid_at).toBeNull();
    expect(u.ok && u.renewal_extension_days).toBeNull();
    expect(u.ok && u.expiry_days_from_now).toBeNull();
    expect(u.ok && u.lapsed_days).toBeNull();
    const g = planAutoTier({ event: "register", userId: "usr-abc123" });
    expect(g.ok && g.renewal_paid_at).toBeNull();
  });
});

describe("membership auto tier renewal reminder grace output", () => {
  it("dated renewal derives reminder and grace dates, configurable days", () => {
    const r = planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: true, currentExpiresAt: "2027-01-31T00:00:00.000Z", termMonths: 1, now: "2026-12-23T00:00:00.000Z" });
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.new_expires_at).toBe("2027-02-28T00:00:00.000Z");
    expect(r.expiry_reminder_at).toBe("2027-02-21T00:00:00.000Z");
    expect(r.grace_ends_at).toBe("2027-03-07T00:00:00.000Z");
    expect(r.summary_zh).toContain("2027-02-28");
    const c = planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: true, currentExpiresAt: "2027-01-31T00:00:00.000Z", termMonths: 1, now: "2026-12-23T00:00:00.000Z", reminderDays: 3, graceDays: 14 });
    expect(c.ok && c.expiry_reminder_at).toBe("2027-02-25T00:00:00.000Z");
    expect(c.ok && c.grace_ends_at).toBe("2027-03-14T00:00:00.000Z");
  });
  it("undated/non-renew honest nulls; invalid day config fails closed", () => {
    const u = planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: true });
    expect(u.ok && u.expiry_reminder_at).toBeNull();
    expect(u.ok && u.grace_ends_at).toBeNull();
    const g = planAutoTier({ event: "register", userId: "usr-abc123" });
    expect(g.ok && g.expiry_reminder_at).toBeNull();
    expect(planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: true, reminderDays: -1 }).ok).toBe(false);
    expect(planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: true, graceDays: 1.5 }).ok).toBe(false);
    expect(planAutoTier({ event: "register", userId: "usr-abc123", reminderDays: 3 }).ok).toBe(false);
  });
});

describe("membership auto tier upgrade reminder grace output", () => {
  it("dated upgrade derives reminder and grace from new expiry, configurable", () => {
    const r = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "entry", targetTier: "medium", paymentVerified: true, termMonths: 1, now: "2027-01-31T00:00:00.000Z" });
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.new_expires_at).toBe("2027-02-28T00:00:00.000Z");
    expect(r.expiry_reminder_at).toBe("2027-02-21T00:00:00.000Z");
    expect(r.grace_ends_at).toBe("2027-03-07T00:00:00.000Z");
    expect(r.reminder_days).toBe(7);
    expect(r.grace_days).toBe(7);
    expect(r.summary_zh).toContain("升级后到期 2027-02-28");
    const c = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "entry", paymentVerified: true, termMonths: 12, now: "2026-12-23T00:00:00.000Z", reminderDays: 30, graceDays: 0 });
    expect(c.ok && c.expiry_reminder_at).toBe("2027-11-23T00:00:00.000Z");
    expect(c.ok && c.grace_ends_at).toBe("2027-12-23T00:00:00.000Z");
  });
  it("undated upgrade honest nulls; invalid day config fails closed", () => {
    const u = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "entry", paymentVerified: true });
    expect(u.ok && u.expiry_reminder_at).toBeNull();
    expect(u.ok && u.grace_ends_at).toBeNull();
    expect(u.ok && u.summary_zh).toBeNull();
    expect(planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "entry", paymentVerified: true, reminderDays: 91 }).ok).toBe(false);
    expect(planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "entry", paymentVerified: true, graceDays: "7" }).ok).toBe(false);
    expect(planAutoTier({ event: "downgrade", userId: "usr-abc123", currentTier: "medium", targetTier: "entry", reminderDays: 3 }).ok).toBe(false);
  });
});

describe("membership auto tier upgrade reminder not in past", () => {
  it("reminder window longer than term clamps to payment date, due now", () => {
    const r = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "entry", paymentVerified: true, termMonths: 1, now: "2026-12-23T00:00:00.000Z", reminderDays: 90, graceDays: 7 });
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.new_expires_at).toBe("2027-01-23T00:00:00.000Z");
    expect(r.expiry_reminder_at).toBe("2026-12-23T00:00:00.000Z");
    expect(r.expiry_reminder_due_now).toBe(true);
    expect(r.summary_zh).toContain("立即提醒");
    const n = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "entry", paymentVerified: true, termMonths: 12, now: "2026-12-23T00:00:00.000Z", reminderDays: 7 });
    expect(n.ok && n.expiry_reminder_due_now).toBe(false);
    const u = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "entry", paymentVerified: true });
    expect(u.ok && u.expiry_reminder_due_now).toBeNull();
    expect(u.ok && u.reminder_days).toBeNull();
    expect(u.ok && u.grace_days).toBeNull();
  });
  it("dated renewal reminder also never before payment date", () => {
    const r = planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: true, currentExpiresAt: "2026-12-24T00:00:00.000Z", termMonths: 1, now: "2026-12-23T00:00:00.000Z", reminderDays: 90 });
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.expiry_reminder_at).toBe("2026-12-23T00:00:00.000Z");
    expect(r.expiry_reminder_due_now).toBe(true);
  });
});

describe("membership auto tier reminder grace days from now", () => {
  it("derives whole days to reminder/grace so schedulers never recompute", () => {
    const r = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "entry", paymentVerified: true, termMonths: 1, now: "2026-12-23T00:00:00.000Z", reminderDays: 7, graceDays: 7 });
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.expiry_reminder_at).toBe("2027-01-16T00:00:00.000Z");
    expect(r.reminder_days_from_now).toBe(24);
    expect(r.grace_ends_at).toBe("2027-01-30T00:00:00.000Z");
    expect(r.grace_days_from_now).toBe(38);
    // Clamped due-now reminder is 0 days away, never negative.
    const c = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "entry", paymentVerified: true, termMonths: 1, now: "2026-12-23T00:00:00.000Z", reminderDays: 90 });
    expect(c.ok && c.reminder_days_from_now).toBe(0);
    const u = planAutoTier({ event: "register", userId: "usr-abc123" });
    expect(u.ok && u.reminder_days_from_now).toBeNull();
    expect(u.ok && u.grace_days_from_now).toBeNull();
  });
});
describe("membership auto tier upgrade reminder actual lead days", () => {
  it("clamped reminder exposes actual lead and days until reminder, not configured 90", () => {
    const r = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "entry", paymentVerified: true, termMonths: 1, now: "2026-12-23T00:00:00.000Z", reminderDays: 90, graceDays: 7 });
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.expiry_reminder_lead_days).toBe(31);
    expect(r.reminder_days_from_now).toBe(0);
    const n = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "entry", targetTier: "medium", paymentVerified: true, termMonths: 1, now: "2027-01-31T00:00:00.000Z" });
    expect(n.ok && n.expiry_reminder_lead_days).toBe(7);
    expect(n.ok && n.reminder_days_from_now).toBe(21);
    const u = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "entry", paymentVerified: true });
    expect(u.ok && u.expiry_reminder_lead_days).toBeNull();
    expect(u.ok && u.reminder_days_from_now).toBeNull();
  });
});

describe("membership auto tier order ref shape", () => {
  const pay = (orderRef: unknown) => planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "entry", paymentVerified: true, orderRef });
  it("rejects malformed order refs instead of echoing or nulling them", () => {
    for (const bad of ["", " ord-1", "ord-1 ", "ord 1", "ord\n1", "ord\u00001", "x".repeat(129), 42, true, {}]) {
      const r = pay(bad);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toBe("invalid_order_ref");
    }
    const good = pay("ord_2026-12.23:1");
    expect(good.ok && good.order_ref).toBe("ord_2026-12.23:1");
    // JSON null is absence, same as the date fields.
    const absent = pay(null);
    expect(absent.ok && absent.order_ref).toBeNull();
  });
  it("rejects stray order refs on non-money events, keeps refund linkage", () => {
    const reg = planAutoTier({ event: "register", userId: "usr-abc123", orderRef: "ord-1" });
    expect(reg.ok).toBe(false);
    if (!reg.ok) expect(reg.reason).toBe("unexpected_order_ref");
    const exp = planAutoTier({ event: "expire", userId: "usr-abc123", currentTier: "entry", orderRef: "ord-1" });
    expect(exp.ok).toBe(false);
    if (!exp.ok) expect(exp.reason).toBe("unexpected_order_ref");
    const down = planAutoTier({ event: "downgrade", userId: "usr-abc123", currentTier: "medium", targetTier: "entry", orderRef: "ord-1" });
    expect(down.ok).toBe(false);
    if (!down.ok) expect(down.reason).toBe("unexpected_order_ref");
    const ref = planAutoTier({ event: "refund", userId: "usr-abc123", currentTier: "entry", orderRef: "ord-1" });
    expect(ref.ok && ref.order_ref).toBe("ord-1");
  });
});
describe("membership auto tier upgrade expiry days from now", () => {
  it("dated upgrade derives expiry days so lead reconciles, honoured term included", () => {
    const r = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "entry", paymentVerified: true, termMonths: 1, now: "2026-12-23T00:00:00.000Z", reminderDays: 90, graceDays: 7 });
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.expiry_days_from_now).toBe(31);
    expect(r.reminder_days_from_now! + r.expiry_reminder_lead_days!).toBe(r.expiry_days_from_now);
    // Already-paid longer term honoured: expiry stays, days count to it.
    const h = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "entry", targetTier: "medium", paymentVerified: true, currentExpiresAt: "2027-12-23T00:00:00.000Z", termMonths: 1, now: "2026-12-23T00:00:00.000Z", reminderDays: 7 });
    expect(h.ok && h.new_expires_at).toBe("2027-12-23T00:00:00.000Z");
    expect(h.ok && h.expiry_days_from_now).toBe(365);
    expect(h.ok && h.reminder_days_from_now).toBe(358);
    const u = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "entry", paymentVerified: true });
    expect(u.ok && u.expiry_days_from_now).toBeNull();

  });
});

describe("membership auto tier stray payment verified", () => {
  it("rejects paymentVerified on non-money events instead of swallowing it", () => {
    for (const bad of [true, false, "true", 1]) {
      const reg = planAutoTier({ event: "register", userId: "usr-abc123", paymentVerified: bad });
      expect(reg.ok).toBe(false);
      if (!reg.ok) expect(reg.reason).toBe("unexpected_payment_verified");
    }
    const down = planAutoTier({ event: "downgrade", userId: "usr-abc123", currentTier: "medium", targetTier: "entry", paymentVerified: true });
    expect(down.ok).toBe(false);
    if (!down.ok) expect(down.reason).toBe("unexpected_payment_verified");
    const ref = planAutoTier({ event: "refund", userId: "usr-abc123", currentTier: "entry", orderRef: "ord-1", paymentVerified: true });
    expect(ref.ok).toBe(false);
    if (!ref.ok) expect(ref.reason).toBe("unexpected_payment_verified");
    const exp = planAutoTier({ event: "expire", userId: "usr-abc123", currentTier: "entry", paymentVerified: true });
    expect(exp.ok).toBe(false);
    if (!exp.ok) expect(exp.reason).toBe("unexpected_payment_verified");
    // JSON null is absence, same as orderRef/dates.
    const absent = planAutoTier({ event: "register", userId: "usr-abc123", paymentVerified: null });
    expect(absent.ok).toBe(true);
  });
});
describe("membership auto tier upgrade honoured previous term", () => {
  it("names honoured term, remaining and added days so paid upgrade is auditable", () => {
    // Longer already-paid term honoured: expiry unchanged by the
    // 1-month upgrade — must say so, added days honestly 0.
    const h = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "entry", targetTier: "medium", paymentVerified: true, currentExpiresAt: "2027-12-23T00:00:00.000Z", termMonths: 1, now: "2026-12-23T00:00:00.000Z" });
    expect(h.ok).toBe(true); if (!h.ok) return;
    expect(h.previous_term_honoured).toBe(true);
    expect(h.previous_remaining_days).toBe(365);
    expect(h.upgrade_added_days).toBe(0);
    expect(h.previous_remaining_days! + h.upgrade_added_days!).toBe(h.expiry_days_from_now);
    expect(h.summary_zh).toContain("已付时效保留");
    // Shorter previous term: new term wins, added = beyond old expiry.
    const s = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "entry", targetTier: "medium", paymentVerified: true, currentExpiresAt: "2027-01-02T00:00:00.000Z", termMonths: 3, now: "2026-12-23T00:00:00.000Z" });
    expect(s.ok).toBe(true); if (!s.ok) return;
    expect(s.previous_term_honoured).toBe(false);
    expect(s.previous_remaining_days).toBe(10);
    expect(s.previous_remaining_days! + s.upgrade_added_days!).toBe(s.expiry_days_from_now);
    expect(s.upgrade_added_days!).toBeGreaterThan(0);
    // No previous term / lapsed previous: remaining honestly 0.
    const n = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "entry", paymentVerified: true, termMonths: 1, now: "2026-12-23T00:00:00.000Z" });
    expect(n.ok && n.previous_term_honoured).toBe(false);
    expect(n.ok && n.previous_remaining_days).toBe(0);
    expect(n.ok && n.upgrade_added_days).toBe(31);
    const l = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "entry", targetTier: "medium", paymentVerified: true, currentExpiresAt: "2026-12-01T00:00:00.000Z", termMonths: 1, now: "2026-12-23T00:00:00.000Z" });
    expect(l.ok && l.previous_term_honoured).toBe(false);
    expect(l.ok && l.previous_remaining_days).toBe(0);
    expect(l.ok && l.upgrade_added_days).toBe(l.ok ? l.expiry_days_from_now : -1);
    // Undated upgrade / non-upgrade: honest null, never fake 0/false.
    const u = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "entry", paymentVerified: true });
    expect(u.ok && u.previous_term_honoured).toBeNull();
    expect(u.ok && u.previous_remaining_days).toBeNull();
    expect(u.ok && u.upgrade_added_days).toBeNull();
    const r = planAutoTier({ event: "register", userId: "usr-abc123" });
    expect(r.ok && r.previous_term_honoured).toBeNull();
    expect(r.ok && r.upgrade_added_days).toBeNull();
  });
});

describe("membership auto tier payment backing exposure", () => {
  it("derives verified/linked backing so unlinked verified payments are visible", () => {
    const linked = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "entry", paymentVerified: true, orderRef: "ord-1" });
    expect(linked.ok).toBe(true); if (!linked.ok) return;
    expect(linked.payment_verified).toBe(true);
    expect(linked.order_linked).toBe(true);
    expect(linked.payment_backing_zh).toBe("付款已核验·订单已关联");
    const unlinked = planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: true });
    expect(unlinked.ok).toBe(true); if (!unlinked.ok) return;
    expect(unlinked.payment_verified).toBe(true);
    expect(unlinked.order_linked).toBe(false);
    expect(unlinked.payment_backing_zh).toBe("付款已核验·未关联订单");
    const refund = planAutoTier({ event: "refund", userId: "usr-abc123", currentTier: "entry", orderRef: "ord-1" });
    expect(refund.ok).toBe(true); if (!refund.ok) return;
    expect(refund.payment_verified).toBe(false);
    expect(refund.order_linked).toBe(true);
    expect(refund.payment_backing_zh).toBe("退款关联原订单·无新付款");
    const reg = planAutoTier({ event: "register", userId: "usr-abc123" });
    expect(reg.ok).toBe(true); if (!reg.ok) return;
    expect(reg.payment_verified).toBe(false);
    expect(reg.order_linked).toBe(false);
    expect(reg.payment_backing_zh).toBe("无付款背书");
  });
});
describe("membership auto tier upgrade term overlap", () => {
  it("equal previous expiry is honoured and paid-term overlap reconciles", () => {
    // Previous expiry exactly equals now+term: expiry unchanged,
    // added 0 — must still name the honoured term, not read as
    // a plain upgrade that added nothing for no reason.
    const eq = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "entry", targetTier: "medium", paymentVerified: true, currentExpiresAt: "2027-01-23T00:00:00.000Z", termMonths: 1, now: "2026-12-23T00:00:00.000Z" });
    expect(eq.ok).toBe(true); if (!eq.ok) return;
    expect(eq.previous_term_honoured).toBe(true);
    expect(eq.upgrade_added_days).toBe(0);
    expect(eq.summary_zh).toContain("已付时效保留");
    // Paid term length in whole days (month lengths vary, caller
    // must not recompute) and its overlap with the already-paid
    // remaining term: added + overlap = paid term days.
    expect(eq.upgrade_term_days).toBe(31);
    expect(eq.upgrade_overlap_days).toBe(31);
    expect(eq.upgrade_added_days! + eq.upgrade_overlap_days!).toBe(eq.upgrade_term_days);
    // Partial overlap: 10d remaining, 3-month paid term.
    const s = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "entry", targetTier: "medium", paymentVerified: true, currentExpiresAt: "2027-01-02T00:00:00.000Z", termMonths: 3, now: "2026-12-23T00:00:00.000Z" });
    expect(s.ok).toBe(true); if (!s.ok) return;
    expect(s.upgrade_overlap_days).toBe(10);
    expect(s.upgrade_added_days! + s.upgrade_overlap_days!).toBe(s.upgrade_term_days);
    expect(s.summary_zh).toContain("与已付时效重叠10天");
    // No/lapsed previous term: overlap honestly 0, full term added.
    const n = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "entry", paymentVerified: true, termMonths: 1, now: "2026-12-23T00:00:00.000Z" });
    expect(n.ok && n.upgrade_term_days).toBe(31);
    expect(n.ok && n.upgrade_overlap_days).toBe(0);
    // Undated upgrade / non-upgrade: honest null.
    const u = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "entry", paymentVerified: true });
    expect(u.ok && u.upgrade_term_days).toBeNull();
    expect(u.ok && u.upgrade_overlap_days).toBeNull();
    const r = planAutoTier({ event: "register", userId: "usr-abc123" });
    expect(r.ok && r.upgrade_term_days).toBeNull();
    expect(r.ok && r.upgrade_overlap_days).toBeNull();
  });
});

describe("membership auto tier payment backing kind", () => {
  it("exposes a machine-readable backing kind; unlinked refund is distinct from no backing", () => {
    const linked = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "entry", paymentVerified: true, orderRef: "ord-1" });
    expect(linked.ok && linked.payment_backing).toBe("verified_linked");
    const unlinked = planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: true });
    expect(unlinked.ok && unlinked.payment_backing).toBe("verified_unlinked");
    const refundLinked = planAutoTier({ event: "refund", userId: "usr-abc123", currentTier: "entry", orderRef: "ord-1" });
    expect(refundLinked.ok && refundLinked.payment_backing).toBe("refund_linked");
    const refundUnlinked = planAutoTier({ event: "refund", userId: "usr-abc123", currentTier: "entry" });
    expect(refundUnlinked.ok).toBe(true); if (!refundUnlinked.ok) return;
    expect(refundUnlinked.payment_backing).toBe("refund_unlinked");
    expect(refundUnlinked.payment_backing_zh).toBe("退款未关联原订单·无新付款");
    const reg = planAutoTier({ event: "register", userId: "usr-abc123" });
    expect(reg.ok && reg.payment_backing).toBe("none");
  });
});
describe("membership auto tier upgrade overlap share", () => {
  it("derives overlap/added share and fully-overlapped naming", () => {
    // Fully overlapped: paid term adds 0 days — share 1, named,
    // summary must not hide it behind honoured-term wording.
    const eq = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "entry", targetTier: "medium", paymentVerified: true, currentExpiresAt: "2027-01-23T00:00:00.000Z", termMonths: 1, now: "2026-12-23T00:00:00.000Z" });
    expect(eq.ok).toBe(true); if (!eq.ok) return;
    expect(eq.upgrade_overlap_share).toBe(1);
    expect(eq.upgrade_added_share).toBe(0);
    expect(eq.upgrade_fully_overlapped).toBe(true);
    expect(eq.upgrade_overlap_zh).toBe("新时效全重叠");
    expect(eq.summary_zh).toContain("全重叠31天");
    // Partial: 10 of 90 paid days overlap.
    const s = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "entry", targetTier: "medium", paymentVerified: true, currentExpiresAt: "2027-01-02T00:00:00.000Z", termMonths: 3, now: "2026-12-23T00:00:00.000Z" });
    expect(s.ok).toBe(true); if (!s.ok) return;
    expect(s.upgrade_term_days).toBe(90);
    expect(s.upgrade_overlap_share).toBe(0.1111);
    expect(s.upgrade_added_share).toBe(0.8889);
    expect(s.upgrade_overlap_share! + s.upgrade_added_share!).toBe(1);
    expect(s.upgrade_fully_overlapped).toBe(false);
    expect(s.upgrade_overlap_zh).toBe("新时效部分重叠");
    expect(s.summary_zh).toContain("占新时效11%");
    // No previous term: share honestly 0.
    const n = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "entry", paymentVerified: true, termMonths: 1, now: "2026-12-23T00:00:00.000Z" });
    expect(n.ok && n.upgrade_overlap_share).toBe(0);
    expect(n.ok && n.upgrade_added_share).toBe(1);
    expect(n.ok && n.upgrade_fully_overlapped).toBe(false);
    expect(n.ok && n.upgrade_overlap_zh).toBe("新时效无重叠");
    // Undated / non-upgrade: honest null.
    const u = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "entry", paymentVerified: true });
    expect(u.ok && u.upgrade_overlap_share).toBeNull();
    expect(u.ok && u.upgrade_fully_overlapped).toBeNull();
    expect(u.ok && u.upgrade_overlap_zh).toBeNull();
    const r = planAutoTier({ event: "register", userId: "usr-abc123" });
    expect(r.ok && r.upgrade_overlap_share).toBeNull();
    expect(r.ok && r.upgrade_overlap_zh).toBeNull();
  });
});
describe("membership auto tier payment audit gap", () => {
  it("names money events with no order link as an audit gap", () => {
    // Verified payment / refund with no order ref: money moved
    // with no audit link — consumers must not re-derive the
    // gap set from backing kinds and drift.
    const unlinked = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "entry", paymentVerified: true });
    expect(unlinked.ok).toBe(true); if (!unlinked.ok) return;
    expect(unlinked.payment_audit_gap).toBe(true);
    expect(unlinked.payment_audit_gap_zh).toBe("审计缺口·付款未关联订单");
    const refundUnlinked = planAutoTier({ event: "refund", userId: "usr-abc123", currentTier: "entry" });
    expect(refundUnlinked.ok && refundUnlinked.payment_audit_gap).toBe(true);
    expect(refundUnlinked.ok && refundUnlinked.payment_audit_gap_zh).toBe("审计缺口·退款未关联原订单");
    const linked = planAutoTier({ event: "renew", userId: "usr-abc123", currentTier: "medium", targetTier: "medium", paymentVerified: true, orderRef: "ord-1" });
    expect(linked.ok && linked.payment_audit_gap).toBe(false);
    expect(linked.ok && linked.payment_audit_gap_zh).toBe("无审计缺口");
    const refundLinked = planAutoTier({ event: "refund", userId: "usr-abc123", currentTier: "entry", orderRef: "ord-1" });
    expect(refundLinked.ok && refundLinked.payment_audit_gap).toBe(false);
    // Non-money moves have no backing and no gap — not a gap.
    const reg = planAutoTier({ event: "register", userId: "usr-abc123" });
    expect(reg.ok && reg.payment_audit_gap).toBe(false);
    expect(reg.ok && reg.payment_audit_gap_zh).toBe("无审计缺口");
  });
});

describe("membership auto tier input exact shape", () => {
  it("ghost keys beside declared fields fail closed, never silently swallowed", () => {
    // sellable/purchasable/price beside a register or upgrade read
    // as if opening sale took effect; core only ever plans
    // price=null. Same exact-shape gate flexible pricing has.
    const reg = planAutoTier({ event: "register", userId: "usr-abc123", sellable: 1 } as never);
    expect(reg.ok).toBe(false);
    if (!reg.ok) expect(reg.reason).toBe("unexpected_input_keys");
    const up = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "entry", paymentVerified: true, purchasable: true } as never);
    expect(up.ok).toBe(false);
    if (!up.ok) expect(up.reason).toBe("unexpected_input_keys");
    const ref = planAutoTier({ event: "refund", userId: "usr-abc123", currentTier: "entry", price: 100 } as never);
    expect(ref.ok).toBe(false);
    if (!ref.ok) expect(ref.reason).toBe("unexpected_input_keys");
  });
  it("declared optional keys still accepted (incl. undefined-valued)", () => {
    const r = planAutoTier({ event: "payment_succeeded", userId: "usr-abc123", currentTier: "free", targetTier: "entry", paymentVerified: true, orderRef: "ord-1", currentExpiresAt: undefined, termMonths: undefined, now: undefined, reminderDays: undefined, graceDays: undefined });
    expect(r.ok).toBe(true);
  });
});
