import { describe, expect, it } from "vitest";
import {
  currentReminderPlanClaim,
  reminderPlanLayout,
  reminderPlanSummary,
  planCockpitReminderPlan,
  validateReminderPlanClaim,
} from "../../src/lib/cockpit-reminder-plan-core";

const good = () => structuredClone(currentReminderPlanClaim());

describe("cockpit-reminder-plan-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateReminderPlanClaim(good()).ok).toBe(true);
    expect(reminderPlanLayout(good())).toEqual([
      ["plan-overview", "reminder-plan"], ["plan-schedule"],
    ]);
    expect(reminderPlanSummary(good())).toContain("暂无提醒计划记录");
    expect(reminderPlanSummary(good())).toContain("确认未开通计划须提前提醒不罚不静默续期");
    expect(reminderPlanSummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateReminderPlanClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateReminderPlanClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateReminderPlanClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(reminderPlanLayout(d)).toEqual([
      ["plan-overview"], ["reminder-plan"], ["plan-schedule"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateReminderPlanClaim(c).ok).toBe(false);
    }
    for (const key of ["plan_count", "notice_plan_count", "aggregate_plan_count", "pending_plan_count", "completed_plan_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateReminderPlanClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateReminderPlanClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateReminderPlanClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateReminderPlanClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateReminderPlanClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateReminderPlanClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateReminderPlanClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateReminderPlanClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateReminderPlanClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "reminder-plan-x";
    expect(validateReminderPlanClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty reminder-plan rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateReminderPlanClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-plan";
    expect(validateReminderPlanClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "plan-schedule";
    expect(validateReminderPlanClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateReminderPlanClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "plan_count", "notice_plan_count", "aggregate_plan_count",
      "pending_plan_count", "completed_plan_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateReminderPlanClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "plan_visible", "reminder_before_review", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_plan",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateReminderPlanClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateReminderPlanClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "plan_opened", "plan_applied", "notice_plan_applied",
      "aggregate_plan_applied", "external_plan_sent",
      "email_plan_sent", "sms_plan_sent", "push_plan_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "plan_bypass_enabled", "auto_plan_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateReminderPlanClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateReminderPlanClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateReminderPlanClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateReminderPlanClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateReminderPlanClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.plan_count;
    expect(validateReminderPlanClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateReminderPlanClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_plan_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateReminderPlanClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_plan_count"] = 0;
    expect(validateReminderPlanClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateReminderPlanClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateReminderPlanClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateReminderPlanClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateReminderPlanClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateReminderPlanClaim(i).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateReminderPlanClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "提醒计划数据";
    expect(validateReminderPlanClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateReminderPlanClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateReminderPlanClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateReminderPlanClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateReminderPlanClaim(c).ok).toBe(true);
    expect(reminderPlanLayout(c)).toEqual([]);
    expect(reminderPlanSummary(c)).toBe("");
    expect(reminderPlanLayout(null)).toEqual([]);
    expect(reminderPlanSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitReminderPlan({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitReminderPlan({ planCount: 1 }).ok).toBe(false);
    expect(planCockpitReminderPlan({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitReminderPlan({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitReminderPlan({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitReminderPlan(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitReminderPlan(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitReminderPlan({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });
});
