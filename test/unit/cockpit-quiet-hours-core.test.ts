import { describe, expect, it } from "vitest";
import {
  currentQuietHoursClaim,
  quietHoursLayout,
  quietHoursSummary,
  planCockpitQuietHours,
  validateQuietHoursClaim,
} from "../../src/lib/cockpit-quiet-hours-core";

const good = () => structuredClone(currentQuietHoursClaim());

describe("cockpit-quiet-hours-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateQuietHoursClaim(good()).ok).toBe(true);
    expect(quietHoursLayout(good())).toEqual([
      ["quiet-overview", "quiet-window"], ["quiet-exceptions"],
    ]);
    expect(quietHoursSummary(good())).toContain("暂无静默时段");
    expect(quietHoursSummary(good())).toContain("保存未开通可退出");
    expect(quietHoursSummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateQuietHoursClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateQuietHoursClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateQuietHoursClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(quietHoursLayout(d)).toEqual([
      ["quiet-overview"], ["quiet-window"], ["quiet-exceptions"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateQuietHoursClaim(c).ok).toBe(false);
    }
    for (const key of ["window_count", "exception_count", "active_window_count", "pending_window_count", "saved_window_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateQuietHoursClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 24, 2.5, "7", true, null]) {
      const c = good(); c.start_hour = bad as never;
      expect(validateQuietHoursClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 24, 2.5, "7", true, null]) {
      const c = good(); c.end_hour = bad as never;
      expect(validateQuietHoursClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 25, 2.5, "7", true, null]) {
      const c = good(); c.duration_hours = bad as never;
      expect(validateQuietHoursClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateQuietHoursClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateQuietHoursClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateQuietHoursClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateQuietHoursClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "quiet";
    expect(validateQuietHoursClaim(e).ok).toBe(false);
  });

  it("save grey-lock, active grey and empty windows rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateQuietHoursClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "save-quiet";
    expect(validateQuietHoursClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "quiet-exceptions";
    expect(validateQuietHoursClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateQuietHoursClaim(d).ok).toBe(false);
  });

  it("counts and hours pinned zero before open", () => {
    for (const key of [
      "window_count", "exception_count", "active_window_count",
      "pending_window_count", "saved_window_count",
      "start_hour", "end_hour", "duration_hours",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateQuietHoursClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "expiry_notice_required", "user_override_available",
      "quiet_hours_respected", "opt_out_available",
      "consent_revocable", "urgent_bypass_requires_consent",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateQuietHoursClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateQuietHoursClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "quiet_hours_opened", "notice_suppressed", "external_notice_suppressed",
      "email_notice_suppressed", "sms_notice_suppressed", "push_notice_suppressed",
      "quiet_hours_applied", "auto_suppress_enabled",
      "exception_applied", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateQuietHoursClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateQuietHoursClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateQuietHoursClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateQuietHoursClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateQuietHoursClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.window_count;
    expect(validateQuietHoursClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateQuietHoursClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_window_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateQuietHoursClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_window_count"] = 0;
    expect(validateQuietHoursClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["window\u200b_count"] = 0;
    expect(validateQuietHoursClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｗindow_count"] = 0;
    expect(validateQuietHoursClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateQuietHoursClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateQuietHoursClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateQuietHoursClaim(i).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateQuietHoursClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "例外规矩";
    expect(validateQuietHoursClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateQuietHoursClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateQuietHoursClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateQuietHoursClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateQuietHoursClaim(c).ok).toBe(true);
    expect(quietHoursLayout(c)).toEqual([]);
    expect(quietHoursSummary(c)).toBe("");
    expect(quietHoursLayout(null)).toEqual([]);
    expect(quietHoursSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitQuietHours({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitQuietHours({ windowCount: 1 }).ok).toBe(false);
    expect(planCockpitQuietHours({ startHour: 7 }).ok).toBe(false);
    expect(planCockpitQuietHours({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitQuietHours(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitQuietHours(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitQuietHours({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });
});
