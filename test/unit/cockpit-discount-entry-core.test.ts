import { describe, expect, it } from "vitest";
import {
  currentDiscountEntryClaim,
  discountEntryLayout,
  discountEntrySummary,
  planCockpitDiscountEntry,
  validateDiscountEntryClaim,
} from "../../src/lib/cockpit-discount-entry-core";

const good = () => structuredClone(currentDiscountEntryClaim());

describe("cockpit-discount-entry-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateDiscountEntryClaim(good()).ok).toBe(true);
    expect(discountEntryLayout(good())).toEqual([
      ["coupons", "usable-discounts", "discount-rules"],
    ]);
    expect(discountEntrySummary(good())).toContain("暂无优惠");
    expect(discountEntrySummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateDiscountEntryClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateDiscountEntryClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateDiscountEntryClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(discountEntryLayout(d)).toEqual([
      ["coupons"], ["usable-discounts"], ["discount-rules"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateDiscountEntryClaim(c).ok).toBe(false);
    }
    for (const key of ["coupon_count", "usable_count", "used_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateDiscountEntryClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 101, 2.5, "10", true, null]) {
      const c = good(); c.max_discount_pct = bad as never;
      expect(validateDiscountEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 1000, 2.5, "3", true, null]) {
      const c = good(); c.sections[0].badge_count = bad as never;
      expect(validateDiscountEntryClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown section/tier/cycle rejected", () => {
    const a = good(); a.enabled = 1 as never;
    expect(validateDiscountEntryClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "use-now";
    expect(validateDiscountEntryClaim(b).ok).toBe(false);
    const c = good(); c.selected_tier = "vip";
    expect(validateDiscountEntryClaim(c).ok).toBe(false);
    const d = good(); d.billing_cycle = "weekly";
    expect(validateDiscountEntryClaim(d).ok).toBe(false);
    const e = good(); e.sections[0].available = 1 as never;
    expect(validateDiscountEntryClaim(e).ok).toBe(false);
  });

  it("apply-discount grey-locked and active unavailable rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateDiscountEntryClaim(a).ok).toBe(false);
    const b = good(); b.sections[0].available = false;
    expect(validateDiscountEntryClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "usable-discounts";
    expect(validateDiscountEntryClaim(c).ok).toBe(false);
    const d = good(); d.active_section = "apply-discount";
    expect(validateDiscountEntryClaim(d).ok).toBe(false);
  });

  it("counts and discount pct claimed before open rejected", () => {
    for (const key of ["coupon_count", "usable_count", "used_count"] as const) {
      const c = good(); c[key] = 1;
      expect(validateDiscountEntryClaim(c).ok).toBe(false);
    }
    const c = good(); c.max_discount_pct = 10;
    expect(validateDiscountEntryClaim(c).ok).toBe(false);
  });

  it("pinned membership/configurable and false flags rejected when flipped", () => {
    const a = good(); a.membership_in_payment = false;
    expect(validateDiscountEntryClaim(a).ok).toBe(false);
    const b = good(); b.configurable = false;
    expect(validateDiscountEntryClaim(b).ok).toBe(false);
    for (const key of [
      "discount_open", "coupon_issued", "discount_applied", "stackable",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat",
    ] as const) {
      const c = good(); c[key] = true;
      expect(validateDiscountEntryClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true;
    expect(validateDiscountEntryClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true;
    expect(validateDiscountEntryClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true;
    expect(validateDiscountEntryClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateDiscountEntryClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>; delete a.enabled;
    expect(validateDiscountEntryClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>; b.extra = 1;
    expect(validateDiscountEntryClaim(b).ok).toBe(false);
    const c = good() as unknown as Record<string, unknown>;
    c["acтive_section"] = c.active_section; delete c.active_section;
    expect(validateDiscountEntryClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["en​abled"] = d.enabled; delete d.enabled;
    expect(validateDiscountEntryClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["ｅｎabled"] = e.enabled; delete e.enabled;
    expect(validateDiscountEntryClaim(e).ok).toBe(false);
    const f = good();
    (f.sections[0] as unknown as Record<string, unknown>)["baԁge_count"] = 0;
    delete (f.sections[0] as unknown as Record<string, unknown>).badge_count;
    expect(validateDiscountEntryClaim(f).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good(); a.sections = a.sections.slice(0, 3);
    expect(validateDiscountEntryClaim(a).ok).toBe(false);
    const b = good();
    [b.sections[0], b.sections[1]] = [b.sections[1], b.sections[0]];
    expect(validateDiscountEntryClaim(b).ok).toBe(false);
    const c = good(); c.sections[0].label_zh = "券包";
    expect(validateDiscountEntryClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty layout/summary", () => {
    for (const bad of [null, 1, "x", []]) {
      expect(validateDiscountEntryClaim(bad).ok).toBe(false);
      expect(discountEntryLayout(bad)).toEqual([]);
      expect(discountEntrySummary(bad)).toBe("");
    }
    const c = good(); c.enabled = false;
    expect(validateDiscountEntryClaim(c).ok).toBe(true);
    expect(discountEntryLayout(c)).toEqual([]);
    expect(discountEntrySummary(c)).toBe("");
  });

  it("plan strict opts and reducedMotion", () => {
    const p = planCockpitDiscountEntry({ selectedTier: "mid", columns: 4 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitDiscountEntry({ couponCount: 1 }).ok).toBe(false);
    expect(planCockpitDiscountEntry({ maxDiscountPct: 10 }).ok).toBe(false);
    expect(planCockpitDiscountEntry({ selectedTier: "vip" }).ok).toBe(false);
    expect(planCockpitDiscountEntry(
      { reducedMotion: 1 as never }).ok).toBe(false);
    expect(planCockpitDiscountEntry(
      { extra: 1 } as never).ok).toBe(false);
    const r = planCockpitDiscountEntry({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.layout).toEqual([]);
  });
});
