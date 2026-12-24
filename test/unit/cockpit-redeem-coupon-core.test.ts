import { describe, expect, it } from "vitest";
import {
  redeemCouponLayout,
  redeemCouponSummary,
  currentRedeemCouponClaim,
  planCockpitRedeemCoupon,
  validateRedeemCouponClaim,
} from "../../src/lib/cockpit-redeem-coupon-core";

const good = () => structuredClone(currentRedeemCouponClaim());

describe("cockpit-redeem-coupon-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateRedeemCouponClaim(good()).ok).toBe(true);
    expect(redeemCouponLayout(good())).toEqual([
      ["redeemable-coupons", "redeem-rules"],
    ]);
    expect(redeemCouponSummary(good())).toContain("暂无可兑换优惠券");
    expect(redeemCouponSummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateRedeemCouponClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateRedeemCouponClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateRedeemCouponClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(redeemCouponLayout(d)).toEqual([
      ["redeemable-coupons"], ["redeem-rules"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateRedeemCouponClaim(c).ok).toBe(false);
    }
    for (const key of ["redeemable_count", "redeemed_count", "pending_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateRedeemCouponClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 100, 2.5, "3", true, null]) {
      const c = good(); c.redeem_limit = bad as never;
      expect(validateRedeemCouponClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 101, 2.5, "10", true, null]) {
      const c = good(); c.face_pct = bad as never;
      expect(validateRedeemCouponClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 366, 2.5, "30", true, null]) {
      const c = good(); c.validity_days = bad as never;
      expect(validateRedeemCouponClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 1000, 2.5, "3", true, null]) {
      const c = good(); c.sections[0].badge_count = bad as never;
      expect(validateRedeemCouponClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown section/tier/cycle rejected", () => {
    const a = good(); a.enabled = 1 as never;
    expect(validateRedeemCouponClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "redeem-now";
    expect(validateRedeemCouponClaim(b).ok).toBe(false);
    const c = good(); c.selected_tier = "vip";
    expect(validateRedeemCouponClaim(c).ok).toBe(false);
    const d = good(); d.billing_cycle = "weekly";
    expect(validateRedeemCouponClaim(d).ok).toBe(false);
    const e = good(); e.sections[0].available = 1 as never;
    expect(validateRedeemCouponClaim(e).ok).toBe(false);
  });

  it("confirm/records grey-locked and active unavailable rejected", () => {
    const a = good(); a.sections[2].available = true;
    expect(validateRedeemCouponClaim(a).ok).toBe(false);
    const b = good(); b.sections[3].available = true;
    expect(validateRedeemCouponClaim(b).ok).toBe(false);
    const c = good(); c.sections[0].available = false;
    expect(validateRedeemCouponClaim(c).ok).toBe(false);
    const d = good(); d.active_section = "redeem-rules";
    expect(validateRedeemCouponClaim(d).ok).toBe(false);
    const e = good(); e.active_section = "confirm-redeem";
    expect(validateRedeemCouponClaim(e).ok).toBe(false);
  });

  it("counts/limit/face/validity claimed before open rejected", () => {
    for (const key of ["redeemable_count", "redeemed_count", "pending_count"] as const) {
      const c = good(); c[key] = 1;
      expect(validateRedeemCouponClaim(c).ok).toBe(false);
    }
    const c = good(); c.redeem_limit = 3;
    expect(validateRedeemCouponClaim(c).ok).toBe(false);
    const d = good(); d.face_pct = 10;
    expect(validateRedeemCouponClaim(d).ok).toBe(false);
    const e = good(); e.validity_days = 30;
    expect(validateRedeemCouponClaim(e).ok).toBe(false);
  });

  it("pinned membership/configurable and false flags rejected when flipped", () => {
    const a = good(); a.membership_in_payment = false;
    expect(validateRedeemCouponClaim(a).ok).toBe(false);
    const b = good(); b.configurable = false;
    expect(validateRedeemCouponClaim(b).ok).toBe(false);
    const b2 = good(); b2.requires_checkout = false;
    expect(validateRedeemCouponClaim(b2).ok).toBe(false);
    for (const key of [
      "redeem_open", "coupon_issued", "coupon_claimed",
      "coupon_redeemed", "auto_redeem", "transferable", "stackable",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat",
    ] as const) {
      const c = good(); c[key] = true;
      expect(validateRedeemCouponClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true;
    expect(validateRedeemCouponClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true;
    expect(validateRedeemCouponClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true;
    expect(validateRedeemCouponClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateRedeemCouponClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>; delete a.enabled;
    expect(validateRedeemCouponClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>; b.extra = 1;
    expect(validateRedeemCouponClaim(b).ok).toBe(false);
    const c = good() as unknown as Record<string, unknown>;
    c["acтive_section"] = c.active_section; delete c.active_section;
    expect(validateRedeemCouponClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["en​abled"] = d.enabled; delete d.enabled;
    expect(validateRedeemCouponClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["ｅｎabled"] = e.enabled; delete e.enabled;
    expect(validateRedeemCouponClaim(e).ok).toBe(false);
    const f = good();
    (f.sections[0] as unknown as Record<string, unknown>)["baԁge_count"] = 0;
    delete (f.sections[0] as unknown as Record<string, unknown>).badge_count;
    expect(validateRedeemCouponClaim(f).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good(); a.sections = a.sections.slice(0, 3);
    expect(validateRedeemCouponClaim(a).ok).toBe(false);
    const b = good();
    [b.sections[0], b.sections[1]] = [b.sections[1], b.sections[0]];
    expect(validateRedeemCouponClaim(b).ok).toBe(false);
    const c = good(); c.sections[0].label_zh = "兑券";
    expect(validateRedeemCouponClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty layout/summary", () => {
    for (const bad of [null, 1, "x", []]) {
      expect(validateRedeemCouponClaim(bad).ok).toBe(false);
      expect(redeemCouponLayout(bad)).toEqual([]);
      expect(redeemCouponSummary(bad)).toBe("");
    }
    const c = good(); c.enabled = false;
    expect(validateRedeemCouponClaim(c).ok).toBe(true);
    expect(redeemCouponLayout(c)).toEqual([]);
    expect(redeemCouponSummary(c)).toBe("");
  });

  it("plan strict opts and reducedMotion", () => {
    const p = planCockpitRedeemCoupon({ selectedTier: "mid", columns: 4 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitRedeemCoupon({ redeemableCount: 1 }).ok).toBe(false);
    expect(planCockpitRedeemCoupon({ redeemLimit: 3 }).ok).toBe(false);
    expect(planCockpitRedeemCoupon({ facePct: 10 }).ok).toBe(false);
    expect(planCockpitRedeemCoupon({ validityDays: 30 }).ok).toBe(false);
    expect(planCockpitRedeemCoupon({ selectedTier: "vip" }).ok).toBe(false);
    expect(planCockpitRedeemCoupon(
      { reducedMotion: 1 as never }).ok).toBe(false);
    expect(planCockpitRedeemCoupon({ extra: 1 } as never).ok).toBe(false);
    const r = planCockpitRedeemCoupon({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.layout).toEqual([]);
  });
});
