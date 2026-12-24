import { describe, expect, it } from "vitest";
import {
  currentOptOutClaim,
  optOutLayout,
  optOutSummary,
  planCockpitOptOut,
  validateOptOutClaim,
} from "../../src/lib/cockpit-opt-out-core";

const good = () => structuredClone(currentOptOutClaim());

describe("cockpit-opt-out-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateOptOutClaim(good()).ok).toBe(true);
    expect(optOutLayout(good())).toEqual([
      ["opt-out-overview", "opt-out-notice"], ["opt-out-aggregate"],
    ]);
    expect(optOutSummary(good())).toContain("暂无退出记录");
    expect(optOutSummary(good())).toContain("确认未开通可退出立即生效不罚");
    expect(optOutSummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateOptOutClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateOptOutClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateOptOutClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(optOutLayout(d)).toEqual([
      ["opt-out-overview"], ["opt-out-notice"], ["opt-out-aggregate"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateOptOutClaim(c).ok).toBe(false);
    }
    for (const key of ["opt_out_count", "notice_opt_out_count", "aggregate_opt_out_count", "pending_opt_out_count", "confirmed_opt_out_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateOptOutClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.effect_delay_days = bad as never;
      expect(validateOptOutClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.rejoin_cooldown_days = bad as never;
      expect(validateOptOutClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateOptOutClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateOptOutClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateOptOutClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateOptOutClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateOptOutClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateOptOutClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "opt-out";
    expect(validateOptOutClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty opt-out rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateOptOutClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-opt-out";
    expect(validateOptOutClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "opt-out-aggregate";
    expect(validateOptOutClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateOptOutClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "opt_out_count", "notice_opt_out_count", "aggregate_opt_out_count",
      "pending_opt_out_count", "confirmed_opt_out_count",
      "effect_delay_days", "rejoin_cooldown_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateOptOutClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "opt_out_available", "consent_revocable",
      "withdrawal_immediate", "no_penalty_on_opt_out",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateOptOutClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateOptOutClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "opt_out_opened", "opt_out_applied", "notice_opt_out_applied",
      "aggregate_opt_out_applied", "external_opt_out_sent",
      "email_opt_out_sent", "sms_opt_out_sent", "push_opt_out_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "account_deleted_on_opt_out",
      "warehouse_deleted_on_opt_out", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateOptOutClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateOptOutClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateOptOutClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateOptOutClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateOptOutClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.opt_out_count;
    expect(validateOptOutClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateOptOutClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_opt_out_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateOptOutClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_opt_out_count"] = 0;
    expect(validateOptOutClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["opt_out\u200b_count"] = 0;
    expect(validateOptOutClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｏpt_out_count"] = 0;
    expect(validateOptOutClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateOptOutClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateOptOutClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateOptOutClaim(i).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateOptOutClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "退出聚合数据";
    expect(validateOptOutClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateOptOutClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateOptOutClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateOptOutClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateOptOutClaim(c).ok).toBe(true);
    expect(optOutLayout(c)).toEqual([]);
    expect(optOutSummary(c)).toBe("");
    expect(optOutLayout(null)).toEqual([]);
    expect(optOutSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitOptOut({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitOptOut({ optOutCount: 1 }).ok).toBe(false);
    expect(planCockpitOptOut({ effectDelayDays: 1 }).ok).toBe(false);
    expect(planCockpitOptOut({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitOptOut({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitOptOut(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitOptOut(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitOptOut({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });
});
