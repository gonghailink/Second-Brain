import { describe, expect, it } from "vitest";
import {
  couponRulesLayout,
  couponRulesSummary,
  currentCouponRulesClaim,
  planCockpitCouponRules,
  validateCouponRulesClaim,
} from "../../src/lib/cockpit-coupon-rules-core";

const good = () => structuredClone(currentCouponRulesClaim());

describe("cockpit-coupon-rules-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateCouponRulesClaim(good()).ok).toBe(true);
    expect(couponRulesLayout(good())).toEqual([
      ["rules-overview", "claim-rules"], ["redeem-rules"],
    ]);
    expect(couponRulesSummary(good())).toContain("暂无已发布规则");
    expect(couponRulesSummary(good())).toContain("不可叠加不可转让");
    expect(couponRulesSummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateCouponRulesClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateCouponRulesClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateCouponRulesClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(couponRulesLayout(d)).toEqual([
      ["rules-overview"], ["claim-rules"], ["redeem-rules"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateCouponRulesClaim(c).ok).toBe(false);
    }
    for (const key of ["rule_count", "published_count", "pending_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateCouponRulesClaim(c).ok).toBe(false);
      }
    }
    for (const key of ["claim_limit", "redeem_limit", "max_coupons_per_order"] as const) {
      for (const bad of [-1, 100, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateCouponRulesClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 101, 2.5, "10", true, null]) {
      const c = good(); c.face_pct = bad as never;
      expect(validateCouponRulesClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 366, 2.5, "30", true, null]) {
      const c = good(); c.validity_days = bad as never;
      expect(validateCouponRulesClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.expiry_notice_days = bad as never;
      expect(validateCouponRulesClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 1000, 2.5, "3", true, null]) {
      const c = good(); c.sections[0].badge_count = bad as never;
      expect(validateCouponRulesClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown section/tier/cycle rejected", () => {
    const a = good(); a.enabled = 1 as never;
    expect(validateCouponRulesClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "rules-now";
    expect(validateCouponRulesClaim(b).ok).toBe(false);
    const c = good(); c.selected_tier = "vip";
    expect(validateCouponRulesClaim(c).ok).toBe(false);
    const d = good(); d.billing_cycle = "weekly";
    expect(validateCouponRulesClaim(d).ok).toBe(false);
    const e = good(); e.sections[0].available = 1 as never;
    expect(validateCouponRulesClaim(e).ok).toBe(false);
  });

  it("expiry grey-locked and active unavailable rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateCouponRulesClaim(a).ok).toBe(false);
    const b = good(); b.sections[0].available = false;
    expect(validateCouponRulesClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "claim-rules";
    expect(validateCouponRulesClaim(c).ok).toBe(false);
    const d = good(); d.active_section = "expiry-rules";
    expect(validateCouponRulesClaim(d).ok).toBe(false);
  });

  it("counts/limits/face/validity/notice claimed before open rejected", () => {
    for (const key of ["rule_count", "published_count", "pending_count"] as const) {
      const c = good(); c[key] = 1;
      expect(validateCouponRulesClaim(c).ok).toBe(false);
    }
    for (const key of ["claim_limit", "redeem_limit", "max_coupons_per_order"] as const) {
      const c = good(); c[key] = 3;
      expect(validateCouponRulesClaim(c).ok).toBe(false);
    }
    const c = good(); c.face_pct = 10;
    expect(validateCouponRulesClaim(c).ok).toBe(false);
    const d = good(); d.validity_days = 30;
    expect(validateCouponRulesClaim(d).ok).toBe(false);
    const e = good(); e.expiry_notice_days = 7;
    expect(validateCouponRulesClaim(e).ok).toBe(false);
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable", "requires_checkout",
      "stacking_forbidden", "transfer_forbidden",
    ] as const) {
      const c = good(); c[key] = false;
      expect(validateCouponRulesClaim(c).ok).toBe(false);
    }
    for (const key of [
      "rules_open", "rules_published", "coupon_issued",
      "coupon_claimed", "coupon_redeemed", "auto_claim",
      "auto_redeem", "transferable", "stackable",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat",
    ] as const) {
      const c = good(); c[key] = true;
      expect(validateCouponRulesClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true;
    expect(validateCouponRulesClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true;
    expect(validateCouponRulesClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true;
    expect(validateCouponRulesClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateCouponRulesClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>; delete a.enabled;
    expect(validateCouponRulesClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>; b.extra = 1;
    expect(validateCouponRulesClaim(b).ok).toBe(false);
    const c = good() as unknown as Record<string, unknown>;
    c["acтive_section"] = c.active_section; delete c.active_section;
    expect(validateCouponRulesClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["en​abled"] = d.enabled; delete d.enabled;
    expect(validateCouponRulesClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["ｅｎabled"] = e.enabled; delete e.enabled;
    expect(validateCouponRulesClaim(e).ok).toBe(false);
    const f = good();
    (f.sections[0] as unknown as Record<string, unknown>)["baԁge_count"] = 0;
    delete (f.sections[0] as unknown as Record<string, unknown>).badge_count;
    expect(validateCouponRulesClaim(f).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good(); a.sections = a.sections.slice(0, 3);
    expect(validateCouponRulesClaim(a).ok).toBe(false);
    const b = good();
    [b.sections[0], b.sections[1]] = [b.sections[1], b.sections[0]];
    expect(validateCouponRulesClaim(b).ok).toBe(false);
    const c = good(); c.sections[0].label_zh = "规则";
    expect(validateCouponRulesClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty layout/summary", () => {
    for (const bad of [null, 1, "x", []]) {
      expect(validateCouponRulesClaim(bad).ok).toBe(false);
      expect(couponRulesLayout(bad)).toEqual([]);
      expect(couponRulesSummary(bad)).toBe("");
    }
    const c = good(); c.enabled = false;
    expect(validateCouponRulesClaim(c).ok).toBe(true);
    expect(couponRulesLayout(c)).toEqual([]);
    expect(couponRulesSummary(c)).toBe("");
  });

  it("plan strict opts and reducedMotion", () => {
    const p = planCockpitCouponRules({ selectedTier: "mid", columns: 4 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitCouponRules({ ruleCount: 1 }).ok).toBe(false);
    expect(planCockpitCouponRules({ claimLimit: 3 }).ok).toBe(false);
    expect(planCockpitCouponRules({ redeemLimit: 3 }).ok).toBe(false);
    expect(planCockpitCouponRules({ maxCouponsPerOrder: 2 }).ok).toBe(false);
    expect(planCockpitCouponRules({ facePct: 10 }).ok).toBe(false);
    expect(planCockpitCouponRules({ validityDays: 30 }).ok).toBe(false);
    expect(planCockpitCouponRules({ expiryNoticeDays: 7 }).ok).toBe(false);
    expect(planCockpitCouponRules({ selectedTier: "vip" }).ok).toBe(false);
    expect(planCockpitCouponRules(
      { reducedMotion: 1 as never }).ok).toBe(false);
    expect(planCockpitCouponRules({ extra: 1 } as never).ok).toBe(false);
    const r = planCockpitCouponRules({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.layout).toEqual([]);
  });
});
