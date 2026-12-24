import { describe, expect, it } from "vitest";
import {
  currentReviewReminderClaim,
  reviewReminderLayout,
  reviewReminderSummary,
  planCockpitReviewReminder,
  validateReviewReminderClaim,
} from "../../src/lib/cockpit-review-reminder-core";

const good = () => structuredClone(currentReviewReminderClaim());

describe("cockpit-review-reminder-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateReviewReminderClaim(good()).ok).toBe(true);
    expect(reviewReminderLayout(good())).toEqual([
      ["reminder-overview", "review-reminder"], ["reminder-schedule"],
    ]);
    expect(reviewReminderSummary(good())).toContain("暂无复核提醒记录");
    expect(reviewReminderSummary(good())).toContain("确认未开通提醒须提前不罚不静默续期");
    expect(reviewReminderSummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateReviewReminderClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateReviewReminderClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateReviewReminderClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(reviewReminderLayout(d)).toEqual([
      ["reminder-overview"], ["review-reminder"], ["reminder-schedule"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateReviewReminderClaim(c).ok).toBe(false);
    }
    for (const key of ["reminder_count", "notice_reminder_count", "aggregate_reminder_count", "pending_reminder_count", "completed_reminder_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateReviewReminderClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateReviewReminderClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateReviewReminderClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateReviewReminderClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateReviewReminderClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateReviewReminderClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateReviewReminderClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateReviewReminderClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateReviewReminderClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "review-reminder-x";
    expect(validateReviewReminderClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty review-reminder rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateReviewReminderClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-reminder";
    expect(validateReviewReminderClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "reminder-schedule";
    expect(validateReviewReminderClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateReviewReminderClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "reminder_count", "notice_reminder_count", "aggregate_reminder_count",
      "pending_reminder_count", "completed_reminder_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateReviewReminderClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "reminder_visible", "reminder_before_review", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_reminder",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateReviewReminderClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateReviewReminderClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "reminder_opened", "reminder_applied", "notice_reminder_applied",
      "aggregate_reminder_applied", "external_reminder_sent",
      "email_reminder_sent", "sms_reminder_sent", "push_reminder_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "reminder_bypass_enabled", "auto_reminder_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateReviewReminderClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateReviewReminderClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateReviewReminderClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateReviewReminderClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateReviewReminderClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.reminder_count;
    expect(validateReviewReminderClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateReviewReminderClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_reminder_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateReviewReminderClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_reminder_count"] = 0;
    expect(validateReviewReminderClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateReviewReminderClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateReviewReminderClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateReviewReminderClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateReviewReminderClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateReviewReminderClaim(i).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateReviewReminderClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "提醒计划数据";
    expect(validateReviewReminderClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateReviewReminderClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateReviewReminderClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateReviewReminderClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateReviewReminderClaim(c).ok).toBe(true);
    expect(reviewReminderLayout(c)).toEqual([]);
    expect(reviewReminderSummary(c)).toBe("");
    expect(reviewReminderLayout(null)).toEqual([]);
    expect(reviewReminderSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitReviewReminder({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitReviewReminder({ reminderCount: 1 }).ok).toBe(false);
    expect(planCockpitReviewReminder({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitReviewReminder({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitReviewReminder({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitReviewReminder(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitReviewReminder(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitReviewReminder({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });
});
