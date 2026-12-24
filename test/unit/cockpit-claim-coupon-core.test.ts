import { describe, expect, it } from "vitest";
import {
  claimCouponLayout,
  claimCouponSummary,
  currentClaimCouponClaim,
  planCockpitClaimCoupon,
  validateClaimCouponClaim,
} from "../../src/lib/cockpit-claim-coupon-core";

const good = () => structuredClone(currentClaimCouponClaim());

describe("cockpit-claim-coupon-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateClaimCouponClaim(good()).ok).toBe(true);
    expect(claimCouponLayout(good())).toEqual([
      ["claimable-coupons", "claim-rules"],
    ]);
    expect(claimCouponSummary(good())).toContain("暂无可领取优惠券");
    expect(claimCouponSummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateClaimCouponClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateClaimCouponClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateClaimCouponClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(claimCouponLayout(d)).toEqual([
      ["claimable-coupons"], ["claim-rules"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateClaimCouponClaim(c).ok).toBe(false);
    }
    for (const key of ["claimable_count", "claimed_count", "pending_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateClaimCouponClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 100, 2.5, "3", true, null]) {
      const c = good(); c.claim_limit = bad as never;
      expect(validateClaimCouponClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 101, 2.5, "10", true, null]) {
      const c = good(); c.face_pct = bad as never;
      expect(validateClaimCouponClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 366, 2.5, "30", true, null]) {
      const c = good(); c.validity_days = bad as never;
      expect(validateClaimCouponClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 1000, 2.5, "3", true, null]) {
      const c = good(); c.sections[0].badge_count = bad as never;
      expect(validateClaimCouponClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown section/tier/cycle rejected", () => {
    const a = good(); a.enabled = 1 as never;
    expect(validateClaimCouponClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "claim-now";
    expect(validateClaimCouponClaim(b).ok).toBe(false);
    const c = good(); c.selected_tier = "vip";
    expect(validateClaimCouponClaim(c).ok).toBe(false);
    const d = good(); d.billing_cycle = "weekly";
    expect(validateClaimCouponClaim(d).ok).toBe(false);
    const e = good(); e.sections[0].available = 1 as never;
    expect(validateClaimCouponClaim(e).ok).toBe(false);
  });

  it("confirm/records grey-locked and active unavailable rejected", () => {
    const a = good(); a.sections[2].available = true;
    expect(validateClaimCouponClaim(a).ok).toBe(false);
    const b = good(); b.sections[3].available = true;
    expect(validateClaimCouponClaim(b).ok).toBe(false);
    const c = good(); c.sections[0].available = false;
    expect(validateClaimCouponClaim(c).ok).toBe(false);
    const d = good(); d.active_section = "claim-rules";
    expect(validateClaimCouponClaim(d).ok).toBe(false);
    const e = good(); e.active_section = "confirm-claim";
    expect(validateClaimCouponClaim(e).ok).toBe(false);
  });

  it("counts/limit/face/validity claimed before open rejected", () => {
    for (const key of ["claimable_count", "claimed_count", "pending_count"] as const) {
      const c = good(); c[key] = 1;
      expect(validateClaimCouponClaim(c).ok).toBe(false);
    }
    const c = good(); c.claim_limit = 3;
    expect(validateClaimCouponClaim(c).ok).toBe(false);
    const d = good(); d.face_pct = 10;
    expect(validateClaimCouponClaim(d).ok).toBe(false);
    const e = good(); e.validity_days = 30;
    expect(validateClaimCouponClaim(e).ok).toBe(false);
  });

  it("pinned membership/configurable and false flags rejected when flipped", () => {
    const a = good(); a.membership_in_payment = false;
    expect(validateClaimCouponClaim(a).ok).toBe(false);
    const b = good(); b.configurable = false;
    expect(validateClaimCouponClaim(b).ok).toBe(false);
    for (const key of [
      "claim_open", "coupon_issued", "coupon_claimed",
      "coupon_redeemed", "auto_claim", "transferable", "stackable",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat",
    ] as const) {
      const c = good(); c[key] = true;
      expect(validateClaimCouponClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true;
    expect(validateClaimCouponClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true;
    expect(validateClaimCouponClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true;
    expect(validateClaimCouponClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateClaimCouponClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>; delete a.enabled;
    expect(validateClaimCouponClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>; b.extra = 1;
    expect(validateClaimCouponClaim(b).ok).toBe(false);
    const c = good() as unknown as Record<string, unknown>;
    c["acтive_section"] = c.active_section; delete c.active_section;
    expect(validateClaimCouponClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["en​abled"] = d.enabled; delete d.enabled;
    expect(validateClaimCouponClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["ｅｎabled"] = e.enabled; delete e.enabled;
    expect(validateClaimCouponClaim(e).ok).toBe(false);
    const f = good();
    (f.sections[0] as unknown as Record<string, unknown>)["baԁge_count"] = 0;
    delete (f.sections[0] as unknown as Record<string, unknown>).badge_count;
    expect(validateClaimCouponClaim(f).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good(); a.sections = a.sections.slice(0, 3);
    expect(validateClaimCouponClaim(a).ok).toBe(false);
    const b = good();
    [b.sections[0], b.sections[1]] = [b.sections[1], b.sections[0]];
    expect(validateClaimCouponClaim(b).ok).toBe(false);
    const c = good(); c.sections[0].label_zh = "领券";
    expect(validateClaimCouponClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty layout/summary", () => {
    for (const bad of [null, 1, "x", []]) {
      expect(validateClaimCouponClaim(bad).ok).toBe(false);
      expect(claimCouponLayout(bad)).toEqual([]);
      expect(claimCouponSummary(bad)).toBe("");
    }
    const c = good(); c.enabled = false;
    expect(validateClaimCouponClaim(c).ok).toBe(true);
    expect(claimCouponLayout(c)).toEqual([]);
    expect(claimCouponSummary(c)).toBe("");
  });

  it("plan strict opts and reducedMotion", () => {
    const p = planCockpitClaimCoupon({ selectedTier: "mid", columns: 4 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitClaimCoupon({ claimableCount: 1 }).ok).toBe(false);
    expect(planCockpitClaimCoupon({ claimLimit: 3 }).ok).toBe(false);
    expect(planCockpitClaimCoupon({ facePct: 10 }).ok).toBe(false);
    expect(planCockpitClaimCoupon({ validityDays: 30 }).ok).toBe(false);
    expect(planCockpitClaimCoupon({ selectedTier: "vip" }).ok).toBe(false);
    expect(planCockpitClaimCoupon(
      { reducedMotion: 1 as never }).ok).toBe(false);
    expect(planCockpitClaimCoupon({ extra: 1 } as never).ok).toBe(false);
    const r = planCockpitClaimCoupon({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.layout).toEqual([]);
  });
});
