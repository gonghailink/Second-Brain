import { describe, expect, it } from "vitest";
import {
  checkoutEntryLayout,
  checkoutEntrySummary,
  currentCheckoutEntryClaim,
  planCockpitCheckoutEntry,
  validateCheckoutEntryClaim,
} from "../../src/lib/cockpit-checkout-entry-core";

const good = () => structuredClone(currentCheckoutEntryClaim());

describe("cockpit-checkout-entry-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateCheckoutEntryClaim(good()).ok).toBe(true);
    expect(checkoutEntryLayout(good())).toEqual([
      ["review-order", "confirm-terms"],
    ]);
    expect(checkoutEntrySummary(good())).toContain("暂无商品");
    expect(checkoutEntrySummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge/item, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateCheckoutEntryClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateCheckoutEntryClaim(c).ok).toBe(true);
    }
    const c = good();
    c.columns = 4;
    c.item_count = 99;
    c.active_step = "confirm-terms";
    c.steps[1].badge_count = 999;
    expect(validateCheckoutEntryClaim(c).ok).toBe(true);
    expect(checkoutEntrySummary(c)).toContain("99件");
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateCheckoutEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 100, 2.5, "3", true, null]) {
      const c = good(); c.item_count = bad as never;
      expect(validateCheckoutEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 1000, 2.5, "3", true, null]) {
      const c = good(); c.steps[0].badge_count = bad as never;
      expect(validateCheckoutEntryClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean switches and unknown step/tier/cycle rejected", () => {
    const a = good(); a.enabled = 1 as never;
    expect(validateCheckoutEntryClaim(a).ok).toBe(false);
    const b = good(); b.steps[0].available = "true" as never;
    expect(validateCheckoutEntryClaim(b).ok).toBe(false);
    const c = good(); c.active_step = "checkout";
    expect(validateCheckoutEntryClaim(c).ok).toBe(false);
    const d = good(); d.selected_tier = "Free";
    expect(validateCheckoutEntryClaim(d).ok).toBe(false);
    const e = good(); e.billing_cycle = "weekly";
    expect(validateCheckoutEntryClaim(e).ok).toBe(false);
  });

  it("pay/receipt available, active unavailable, empty active rejected", () => {
    const a = good(); a.steps[2].available = true;
    expect(validateCheckoutEntryClaim(a).defects)
      .toContain("step-claimed-available:pay");
    const b = good(); b.steps[3].available = true;
    expect(validateCheckoutEntryClaim(b).defects)
      .toContain("step-claimed-available:receipt");
    const c = good(); c.item_count = 1; c.active_step = "pay";
    expect(validateCheckoutEntryClaim(c).defects)
      .toContain("active-step-unavailable");
    const d = good(); d.active_step = "confirm-terms";
    expect(validateCheckoutEntryClaim(d).defects)
      .toContain("empty-checkout-active-step");
  });

  it("checkout pins: in-payment/configurable/open/order/receipt/renew/card", () => {
    const a = good(); a.membership_in_payment = false;
    expect(validateCheckoutEntryClaim(a).defects)
      .toContain("membership-not-in-payment");
    const b = good(); b.configurable = false;
    expect(validateCheckoutEntryClaim(b).ok).toBe(false);
    const c = good(); c.checkout_open = true;
    expect(validateCheckoutEntryClaim(c).defects)
      .toContain("checkout-claimed-open");
    const d = good(); d.order_placed = true;
    expect(validateCheckoutEntryClaim(d).defects)
      .toContain("order-claimed-placed");
    const e = good(); e.receipt_issued = true;
    expect(validateCheckoutEntryClaim(e).defects)
      .toContain("receipt-claimed-issued");
    const f = good(); f.auto_renew = true;
    expect(validateCheckoutEntryClaim(f).ok).toBe(false);
    const g = good(); g.card_details_in_chat = true;
    expect(validateCheckoutEntryClaim(g).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true;
    expect(validateCheckoutEntryClaim(a).defects)
      .toContain("facade-claimed-ready");
    const b = good(); b.accepted = true;
    expect(validateCheckoutEntryClaim(b).ok).toBe(false);
    const e = good(); e.purchasable = true;
    expect(validateCheckoutEntryClaim(e).ok).toBe(false);
    for (const p of [0, 25, false, "null", undefined]) {
      const c = good(); c.price = p as never;
      expect(validateCheckoutEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>; delete a.columns;
    expect(validateCheckoutEntryClaim(a).ok).toBe(false);
    const b = { ...good(), open: true };
    expect(validateCheckoutEntryClaim(b).ok).toBe(false);
    const c = { ...good(), "selecтed_tier": "mid" };
    expect(validateCheckoutEntryClaim(c).ok).toBe(false);
    const d = { ...good(), "enableԁ": true };
    expect(validateCheckoutEntryClaim(d).ok).toBe(false);
    const e = { ...good(), "columns​": 1 };
    expect(validateCheckoutEntryClaim(e).ok).toBe(false);
    const f = { ...good(), "ｃolumns": 1 };
    expect(validateCheckoutEntryClaim(f).ok).toBe(false);
  });

  it("step order/label/count and entry key set pinned", () => {
    const a = good();
    [a.steps[0], a.steps[1]] = [a.steps[1], a.steps[0]];
    expect(validateCheckoutEntryClaim(a).ok).toBe(false);
    const b = good(); b.steps[2].label_zh = "付款";
    expect(validateCheckoutEntryClaim(b).ok).toBe(false);
    const c = good(); c.steps = c.steps.slice(0, 3);
    expect(validateCheckoutEntryClaim(c).ok).toBe(false);
    const d = good();
    (d.steps[0] as unknown as Record<string, unknown>).price = 1;
    expect(validateCheckoutEntryClaim(d).ok).toBe(false);
    const e = good(); e.steps = "pay" as never;
    expect(validateCheckoutEntryClaim(e).ok).toBe(false);
  });

  it("non-object fail-closed, empty when disabled/invalid", () => {
    for (const bad of [null, undefined, 42, "x", [], true]) {
      const v = validateCheckoutEntryClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
      expect(checkoutEntryLayout(bad)).toEqual([]);
      expect(checkoutEntrySummary(bad)).toBe("");
    }
    const c = good(); c.enabled = false;
    expect(validateCheckoutEntryClaim(c).ok).toBe(true);
    expect(checkoutEntryLayout(c)).toEqual([]);
    expect(checkoutEntrySummary(c)).toBe("");
  });

  it("plan strict: opts keys, values, itemCount, reducedMotion", () => {
    const p = planCockpitCheckoutEntry(
      { selectedTier: "mid", billingCycle: "monthly", itemCount: 2, columns: 4 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.accepted).toBe(false);
      expect(p.purchasable).toBe(false);
      expect(p.claim.checkout_open).toBe(false);
      expect(p.claim.order_placed).toBe(false);
      expect(p.claim.active_step).toBe("confirm-terms");
      expect(p.layout).toEqual([["review-order", "confirm-terms"]]);
    }
    expect(planCockpitCheckoutEntry({ columns: 5 }).ok).toBe(false);
    expect(planCockpitCheckoutEntry({ itemCount: 100 }).ok).toBe(false);
    expect(planCockpitCheckoutEntry({ itemCount: "2" as never }).ok)
      .toBe(false);
    expect(planCockpitCheckoutEntry({ selectedTier: "vip" }).ok).toBe(false);
    expect(planCockpitCheckoutEntry({ billingCycle: "weekly" }).ok)
      .toBe(false);
    expect(planCockpitCheckoutEntry(
      { reducedMotion: 1 as never }).ok).toBe(false);
    expect(planCockpitCheckoutEntry({ price: 1 } as never).ok).toBe(false);
    const off = planCockpitCheckoutEntry({ reducedMotion: true });
    expect(off.ok).toBe(true);
    if (off.ok) expect(off.layout).toEqual([]);
  });
});
