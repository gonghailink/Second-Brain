import { describe, expect, it } from "vitest";
import {
  currentCouponEntryClaim,
  couponEntryLayout,
  couponEntrySummary,
  planCockpitCouponEntry,
  validateCouponEntryClaim,
} from "../../src/lib/cockpit-coupon-entry-core";

const good = () => structuredClone(currentCouponEntryClaim());

describe("cockpit-coupon-entry-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateCouponEntryClaim(good()).ok).toBe(true);
    expect(couponEntryLayout(good())).toEqual([
      ["all-coupons", "usable-coupons", "expired-coupons"],
    ]);
    expect(couponEntrySummary(good())).toContain("暂无优惠券");
    expect(couponEntrySummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateCouponEntryClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateCouponEntryClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateCouponEntryClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(couponEntryLayout(d)).toEqual([
      ["all-coupons"], ["usable-coupons"], ["expired-coupons"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateCouponEntryClaim(c).ok).toBe(false);
    }
    for (const key of ["total_count", "usable_count", "used_count", "expired_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateCouponEntryClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 101, 2.5, "10", true, null]) {
      const c = good(); c.max_face_pct = bad as never;
      expect(validateCouponEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 366, 2.5, "30", true, null]) {
      const c = good(); c.expiry_days = bad as never;
      expect(validateCouponEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 1000, 2.5, "3", true, null]) {
      const c = good(); c.sections[0].badge_count = bad as never;
      expect(validateCouponEntryClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown section/tier/cycle rejected", () => {
    const a = good(); a.enabled = 1 as never;
    expect(validateCouponEntryClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "use-now";
    expect(validateCouponEntryClaim(b).ok).toBe(false);
    const c = good(); c.selected_tier = "vip";
    expect(validateCouponEntryClaim(c).ok).toBe(false);
    const d = good(); d.billing_cycle = "weekly";
    expect(validateCouponEntryClaim(d).ok).toBe(false);
    const e = good(); e.sections[0].available = 1 as never;
    expect(validateCouponEntryClaim(e).ok).toBe(false);
  });

  it("claim-coupon grey-locked and active unavailable rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateCouponEntryClaim(a).ok).toBe(false);
    const b = good(); b.sections[0].available = false;
    expect(validateCouponEntryClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "usable-coupons";
    expect(validateCouponEntryClaim(c).ok).toBe(false);
    const d = good(); d.active_section = "claim-coupon";
    expect(validateCouponEntryClaim(d).ok).toBe(false);
  });

  it("counts and face pct claimed before open rejected", () => {
    for (const key of ["total_count", "usable_count", "used_count", "expired_count"] as const) {
      const c = good(); c[key] = 1;
      expect(validateCouponEntryClaim(c).ok).toBe(false);
    }
    const c = good(); c.max_face_pct = 10;
    expect(validateCouponEntryClaim(c).ok).toBe(false);
    const d = good(); d.expiry_days = 30;
    expect(validateCouponEntryClaim(d).ok).toBe(false);
  });

  it("pinned membership/configurable and false flags rejected when flipped", () => {
    const a = good(); a.membership_in_payment = false;
    expect(validateCouponEntryClaim(a).ok).toBe(false);
    const b = good(); b.configurable = false;
    expect(validateCouponEntryClaim(b).ok).toBe(false);
    for (const key of [
      "coupon_open", "coupon_issued", "coupon_claimed",
      "coupon_redeemed", "transferable", "stackable",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat",
    ] as const) {
      const c = good(); c[key] = true;
      expect(validateCouponEntryClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true;
    expect(validateCouponEntryClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true;
    expect(validateCouponEntryClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true;
    expect(validateCouponEntryClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateCouponEntryClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>; delete a.enabled;
    expect(validateCouponEntryClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>; b.extra = 1;
    expect(validateCouponEntryClaim(b).ok).toBe(false);
    const c = good() as unknown as Record<string, unknown>;
    c["acтive_section"] = c.active_section; delete c.active_section;
    expect(validateCouponEntryClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["en​abled"] = d.enabled; delete d.enabled;
    expect(validateCouponEntryClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["ｅｎabled"] = e.enabled; delete e.enabled;
    expect(validateCouponEntryClaim(e).ok).toBe(false);
    const f = good();
    (f.sections[0] as unknown as Record<string, unknown>)["baԁge_count"] = 0;
    delete (f.sections[0] as unknown as Record<string, unknown>).badge_count;
    expect(validateCouponEntryClaim(f).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good(); a.sections = a.sections.slice(0, 3);
    expect(validateCouponEntryClaim(a).ok).toBe(false);
    const b = good();
    [b.sections[0], b.sections[1]] = [b.sections[1], b.sections[0]];
    expect(validateCouponEntryClaim(b).ok).toBe(false);
    const c = good(); c.sections[0].label_zh = "券包";
    expect(validateCouponEntryClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty layout/summary", () => {
    for (const bad of [null, 1, "x", []]) {
      expect(validateCouponEntryClaim(bad).ok).toBe(false);
      expect(couponEntryLayout(bad)).toEqual([]);
      expect(couponEntrySummary(bad)).toBe("");
    }
    const c = good(); c.enabled = false;
    expect(validateCouponEntryClaim(c).ok).toBe(true);
    expect(couponEntryLayout(c)).toEqual([]);
    expect(couponEntrySummary(c)).toBe("");
  });

  it("plan strict opts and reducedMotion", () => {
    const p = planCockpitCouponEntry({ selectedTier: "mid", columns: 4 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitCouponEntry({ totalCount: 1 }).ok).toBe(false);
    expect(planCockpitCouponEntry({ maxFacePct: 10 }).ok).toBe(false);
    expect(planCockpitCouponEntry({ expiryDays: 30 }).ok).toBe(false);
    expect(planCockpitCouponEntry({ selectedTier: "vip" }).ok).toBe(false);
    expect(planCockpitCouponEntry(
      { reducedMotion: 1 as never }).ok).toBe(false);
    expect(planCockpitCouponEntry(
      { extra: 1 } as never).ok).toBe(false);
    const r = planCockpitCouponEntry({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.layout).toEqual([]);
  });
});
