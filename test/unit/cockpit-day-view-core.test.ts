import { describe, expect, it } from "vitest";
import {
  currentDayViewClaim,
  dayViewLayout,
  dayViewSummary,
  planCockpitDayView,
  validateDayViewClaim,
} from "../../src/lib/cockpit-day-view-core";

const good = () => structuredClone(currentDayViewClaim());

describe("cockpit-day-view-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateDayViewClaim(good()).ok).toBe(true);
    expect(dayViewLayout(good())).toEqual([
      ["day-overview", "day-grid"], ["day-events"],
    ]);
    expect(dayViewSummary(good())).toContain("暂无日视图记录");
    expect(dayViewSummary(good())).toContain("确认未开通日视图须提前提醒不罚不静默续期");
    expect(dayViewSummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateDayViewClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateDayViewClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateDayViewClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(dayViewLayout(d)).toEqual([
      ["day-overview"], ["day-grid"], ["day-events"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateDayViewClaim(c).ok).toBe(false);
    }
    for (const key of ["day_view_count", "notice_day_view_count", "aggregate_day_view_count", "pending_day_view_count", "completed_day_view_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateDayViewClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateDayViewClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateDayViewClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateDayViewClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateDayViewClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateDayViewClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateDayViewClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateDayViewClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateDayViewClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "day-view-x";
    expect(validateDayViewClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty day-view rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateDayViewClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-day";
    expect(validateDayViewClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "day-events";
    expect(validateDayViewClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateDayViewClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "day_view_count", "notice_day_view_count", "aggregate_day_view_count",
      "pending_day_view_count", "completed_day_view_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateDayViewClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "day_view_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_day_view",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateDayViewClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateDayViewClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "day_view_opened", "day_view_applied", "notice_day_view_applied",
      "aggregate_day_view_applied", "external_day_view_sent",
      "email_day_view_sent", "sms_day_view_sent", "push_day_view_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "day_view_bypass_enabled", "auto_day_view_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateDayViewClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateDayViewClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateDayViewClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateDayViewClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateDayViewClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.day_view_count;
    expect(validateDayViewClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateDayViewClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_day_view_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateDayViewClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_day_view_count"] = 0;
    expect(validateDayViewClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateDayViewClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateDayViewClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateDayViewClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateDayViewClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateDayViewClaim(i).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateDayViewClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "日视图数据";
    expect(validateDayViewClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateDayViewClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateDayViewClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateDayViewClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateDayViewClaim(c).ok).toBe(true);
    expect(dayViewLayout(c)).toEqual([]);
    expect(dayViewSummary(c)).toBe("");
    expect(dayViewLayout(null)).toEqual([]);
    expect(dayViewSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitDayView({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitDayView({ dayViewCount: 1 }).ok).toBe(false);
    expect(planCockpitDayView({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitDayView({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitDayView({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitDayView(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitDayView(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitDayView({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });
});
