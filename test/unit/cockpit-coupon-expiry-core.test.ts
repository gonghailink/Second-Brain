import { describe, expect, it } from "vitest";
import {
  couponExpiryLayout,
  couponExpirySummary,
  currentCouponExpiryClaim,
  planCockpitCouponExpiry,
  validateCouponExpiryClaim,
} from "../../src/lib/cockpit-coupon-expiry-core";

const good = () => structuredClone(currentCouponExpiryClaim());

describe("cockpit-coupon-expiry-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateCouponExpiryClaim(good()).ok).toBe(true);
    expect(couponExpiryLayout(good())).toEqual([
      ["expiry-overview", "expiring-soon"], ["expired-list"],
    ]);
    expect(couponExpirySummary(good())).toContain("暂无优惠券");
    expect(couponExpirySummary(good())).toContain("过期不可兑换不自动延期");
    expect(couponExpirySummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateCouponExpiryClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateCouponExpiryClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateCouponExpiryClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(couponExpiryLayout(d)).toEqual([
      ["expiry-overview"], ["expiring-soon"], ["expired-list"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateCouponExpiryClaim(c).ok).toBe(false);
    }
    for (const key of ["coupon_count", "expiring_count", "expired_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateCouponExpiryClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 366, 2.5, "30", true, null]) {
      const c = good(); c.validity_days = bad as never;
      expect(validateCouponExpiryClaim(c).ok).toBe(false);
    }
    for (const key of ["expiry_notice_days", "extension_days"] as const) {
      for (const bad of [-1, 91, 2.5, "7", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateCouponExpiryClaim(c).ok).toBe(false);
      }
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateCouponExpiryClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateCouponExpiryClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateCouponExpiryClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateCouponExpiryClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "expiry";
    expect(validateCouponExpiryClaim(e).ok).toBe(false);
  });

  it("notice grey-lock, active grey and empty expiry rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateCouponExpiryClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "expiry-notice";
    expect(validateCouponExpiryClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "expired-list";
    expect(validateCouponExpiryClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateCouponExpiryClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "coupon_count", "expiring_count", "expired_count",
      "validity_days", "expiry_notice_days", "extension_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateCouponExpiryClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable", "requires_checkout",
      "stacking_forbidden", "transfer_forbidden",
      "expiry_notice_required", "expired_not_redeemable",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateCouponExpiryClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateCouponExpiryClaim(d).ok).toBe(false);
    }
    for (const key of [
      "expiry_open", "coupon_issued", "coupon_claimed",
      "coupon_redeemed", "coupon_expired", "auto_extend",
      "extension_open", "transferable", "stackable",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateCouponExpiryClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateCouponExpiryClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateCouponExpiryClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateCouponExpiryClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateCouponExpiryClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.coupon_count;
    expect(validateCouponExpiryClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateCouponExpiryClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in expired_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateCouponExpiryClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["expire\u0501_count"] = 0;
    expect(validateCouponExpiryClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["coupon\u200b_count"] = 0;
    expect(validateCouponExpiryClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｃoupon_count"] = 0;
    expect(validateCouponExpiryClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateCouponExpiryClaim(g).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateCouponExpiryClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "过期了";
    expect(validateCouponExpiryClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateCouponExpiryClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateCouponExpiryClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateCouponExpiryClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateCouponExpiryClaim(c).ok).toBe(true);
    expect(couponExpiryLayout(c)).toEqual([]);
    expect(couponExpirySummary(c)).toBe("");
    expect(couponExpiryLayout(null)).toEqual([]);
    expect(couponExpirySummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitCouponExpiry({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitCouponExpiry({ couponCount: 1 }).ok).toBe(false);
    expect(planCockpitCouponExpiry({ validityDays: 30 }).ok).toBe(false);
    expect(planCockpitCouponExpiry({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitCouponExpiry(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitCouponExpiry(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitCouponExpiry({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });
});
