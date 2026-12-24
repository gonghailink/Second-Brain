import { describe, expect, it } from "vitest";
import {
  currentPaymentEntryClaim,
  paymentEntryLayout,
  paymentEntrySummary,
  planCockpitPaymentEntry,
  validatePaymentEntryClaim,
} from "../../src/lib/cockpit-payment-entry-core";

const good = () => structuredClone(currentPaymentEntryClaim());

describe("cockpit-payment-entry-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validatePaymentEntryClaim(good()).ok).toBe(true);
    expect(paymentEntryLayout(good())).toEqual([
      ["choose-plan", "confirm-cycle"],
    ]);
    expect(paymentEntrySummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validatePaymentEntryClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validatePaymentEntryClaim(c).ok).toBe(true);
    }
    const c = good();
    c.columns = 4;
    c.active_step = "confirm-cycle";
    c.steps[1].badge_count = 999;
    expect(validatePaymentEntryClaim(c).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validatePaymentEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 1000, 2.5, "3", true, null]) {
      const c = good(); c.steps[0].badge_count = bad as never;
      expect(validatePaymentEntryClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean switches and unknown step/tier/cycle rejected", () => {
    const a = good(); a.enabled = 1 as never;
    expect(validatePaymentEntryClaim(a).ok).toBe(false);
    const b = good(); b.steps[0].available = "true" as never;
    expect(validatePaymentEntryClaim(b).ok).toBe(false);
    const c = good(); c.active_step = "checkout";
    expect(validatePaymentEntryClaim(c).ok).toBe(false);
    const d = good(); d.selected_tier = "Free";
    expect(validatePaymentEntryClaim(d).ok).toBe(false);
    const e = good(); e.billing_cycle = "weekly";
    expect(validatePaymentEntryClaim(e).ok).toBe(false);
  });

  it("pay/activate available and active unavailable rejected", () => {
    const a = good(); a.steps[2].available = true;
    expect(validatePaymentEntryClaim(a).defects)
      .toContain("step-claimed-available:pay");
    const b = good(); b.steps[3].available = true;
    expect(validatePaymentEntryClaim(b).defects)
      .toContain("step-claimed-available:activate-membership");
    const c = good(); c.active_step = "pay";
    expect(validatePaymentEntryClaim(c).defects)
      .toContain("active-step-unavailable");
  });

  it("payment pins: in-payment/configurable/checkout/renew/card", () => {
    const a = good(); a.membership_in_payment = false;
    expect(validatePaymentEntryClaim(a).defects)
      .toContain("membership-not-in-payment");
    const b = good(); b.configurable = false;
    expect(validatePaymentEntryClaim(b).ok).toBe(false);
    const c = good(); c.checkout_open = true;
    expect(validatePaymentEntryClaim(c).defects)
      .toContain("checkout-claimed-open");
    const d = good(); d.auto_renew = true;
    expect(validatePaymentEntryClaim(d).ok).toBe(false);
    const e = good(); e.card_details_in_chat = true;
    expect(validatePaymentEntryClaim(e).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true;
    expect(validatePaymentEntryClaim(a).defects)
      .toContain("facade-claimed-ready");
    const b = good(); b.accepted = true;
    expect(validatePaymentEntryClaim(b).ok).toBe(false);
    const e = good(); e.purchasable = true;
    expect(validatePaymentEntryClaim(e).ok).toBe(false);
    for (const p of [0, 25, false, "null", undefined]) {
      const c = good(); c.price = p as never;
      expect(validatePaymentEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>; delete a.columns;
    expect(validatePaymentEntryClaim(a).ok).toBe(false);
    const b = { ...good(), open: true };
    expect(validatePaymentEntryClaim(b).ok).toBe(false);
    const c = { ...good(), "selecтed_tier": "mid" };
    expect(validatePaymentEntryClaim(c).ok).toBe(false);
    const d = { ...good(), "enableԁ": true };
    expect(validatePaymentEntryClaim(d).ok).toBe(false);
    const e = { ...good(), "columns​": 1 };
    expect(validatePaymentEntryClaim(e).ok).toBe(false);
    const f = { ...good(), "ｃolumns": 1 };
    expect(validatePaymentEntryClaim(f).ok).toBe(false);
  });

  it("step order/label/count and entry key set pinned", () => {
    const a = good();
    [a.steps[0], a.steps[1]] = [a.steps[1], a.steps[0]];
    expect(validatePaymentEntryClaim(a).ok).toBe(false);
    const b = good(); b.steps[2].label_zh = "付款";
    expect(validatePaymentEntryClaim(b).ok).toBe(false);
    const c = good(); c.steps = c.steps.slice(0, 3);
    expect(validatePaymentEntryClaim(c).ok).toBe(false);
    const d = good();
    (d.steps[0] as unknown as Record<string, unknown>).price = 1;
    expect(validatePaymentEntryClaim(d).ok).toBe(false);
    const e = good(); e.steps = "pay" as never;
    expect(validatePaymentEntryClaim(e).ok).toBe(false);
  });

  it("non-object fail-closed, empty when disabled/invalid", () => {
    for (const bad of [null, undefined, 42, "x", [], true]) {
      const v = validatePaymentEntryClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
      expect(paymentEntryLayout(bad)).toEqual([]);
      expect(paymentEntrySummary(bad)).toBe("");
    }
    const c = good(); c.enabled = false;
    expect(validatePaymentEntryClaim(c).ok).toBe(true);
    expect(paymentEntryLayout(c)).toEqual([]);
    expect(paymentEntrySummary(c)).toBe("");
  });

  it("plan strict: opts keys, values, reducedMotion", () => {
    const p = planCockpitPaymentEntry(
      { selectedTier: "mid", billingCycle: "monthly", columns: 4 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.accepted).toBe(false);
      expect(p.purchasable).toBe(false);
      expect(p.claim.checkout_open).toBe(false);
      expect(p.layout).toEqual([["choose-plan", "confirm-cycle"]]);
    }
    expect(planCockpitPaymentEntry({ columns: 5 }).ok).toBe(false);
    expect(planCockpitPaymentEntry({ selectedTier: "vip" }).ok).toBe(false);
    expect(planCockpitPaymentEntry({ billingCycle: "weekly" }).ok)
      .toBe(false);
    expect(planCockpitPaymentEntry(
      { reducedMotion: 1 as never }).ok).toBe(false);
    expect(planCockpitPaymentEntry({ price: 1 } as never).ok).toBe(false);
    const off = planCockpitPaymentEntry({ reducedMotion: true });
    expect(off.ok).toBe(true);
    if (off.ok) expect(off.layout).toEqual([]);
  });
});
