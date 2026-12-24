import { describe, expect, it } from "vitest";
import {
  currentWeekViewClaim,
  weekViewLayout,
  weekViewSummary,
  planCockpitWeekView,
  validateWeekViewClaim,
} from "../../src/lib/cockpit-week-view-core";

const good = () => structuredClone(currentWeekViewClaim());

describe("cockpit-week-view-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateWeekViewClaim(good()).ok).toBe(true);
    expect(weekViewLayout(good())).toEqual([
      ["week-overview", "week-grid"], ["week-events"],
    ]);
    expect(weekViewSummary(good())).toContain("暂无周视图记录");
    expect(weekViewSummary(good())).toContain("确认未开通周视图须提前提醒不罚不静默续期");
    expect(weekViewSummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateWeekViewClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateWeekViewClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateWeekViewClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(weekViewLayout(d)).toEqual([
      ["week-overview"], ["week-grid"], ["week-events"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateWeekViewClaim(c).ok).toBe(false);
    }
    for (const key of ["week_view_count", "notice_week_view_count", "aggregate_week_view_count", "pending_week_view_count", "completed_week_view_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateWeekViewClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateWeekViewClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateWeekViewClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateWeekViewClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateWeekViewClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateWeekViewClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateWeekViewClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateWeekViewClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateWeekViewClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "week-view-x";
    expect(validateWeekViewClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty week-view rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateWeekViewClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-week";
    expect(validateWeekViewClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "week-events";
    expect(validateWeekViewClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateWeekViewClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "week_view_count", "notice_week_view_count", "aggregate_week_view_count",
      "pending_week_view_count", "completed_week_view_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateWeekViewClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "week_view_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_week_view",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateWeekViewClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateWeekViewClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "week_view_opened", "week_view_applied", "notice_week_view_applied",
      "aggregate_week_view_applied", "external_week_view_sent",
      "email_week_view_sent", "sms_week_view_sent", "push_week_view_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "week_view_bypass_enabled", "auto_week_view_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateWeekViewClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateWeekViewClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateWeekViewClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateWeekViewClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateWeekViewClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.week_view_count;
    expect(validateWeekViewClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateWeekViewClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_week_view_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateWeekViewClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_week_view_count"] = 0;
    expect(validateWeekViewClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateWeekViewClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateWeekViewClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateWeekViewClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateWeekViewClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateWeekViewClaim(i).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateWeekViewClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "周视图数据";
    expect(validateWeekViewClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateWeekViewClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateWeekViewClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateWeekViewClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateWeekViewClaim(c).ok).toBe(true);
    expect(weekViewLayout(c)).toEqual([]);
    expect(weekViewSummary(c)).toBe("");
    expect(weekViewLayout(null)).toEqual([]);
    expect(weekViewSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitWeekView({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitWeekView({ weekViewCount: 1 }).ok).toBe(false);
    expect(planCockpitWeekView({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitWeekView({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitWeekView({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitWeekView(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitWeekView(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitWeekView({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });
});
