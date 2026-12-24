import { describe, expect, it } from "vitest";
import {
  currentOrderEntryClaim,
  orderEntryLayout,
  orderEntrySummary,
  planCockpitOrderEntry,
  validateOrderEntryClaim,
} from "../../src/lib/cockpit-order-entry-core";

const good = () => structuredClone(currentOrderEntryClaim());

describe("cockpit-order-entry-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateOrderEntryClaim(good()).ok).toBe(true);
    expect(orderEntryLayout(good())).toEqual([
      ["all-orders", "order-detail"],
    ]);
    expect(orderEntrySummary(good())).toContain("暂无订单");
    expect(orderEntrySummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateOrderEntryClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateOrderEntryClaim(c).ok).toBe(true);
    }
    const c = good();
    c.columns = 4;
    c.sections[0].badge_count = 999;
    expect(validateOrderEntryClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(orderEntryLayout(d)).toEqual([["all-orders"], ["order-detail"]]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateOrderEntryClaim(c).ok).toBe(false);
    }
    for (const key of [
      "order_count", "pending_count", "completed_count", "cancelled_count",
    ] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateOrderEntryClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 1000, 2.5, "3", true, null]) {
      const c = good(); c.sections[0].badge_count = bad as never;
      expect(validateOrderEntryClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean switches and unknown section/tier/cycle rejected", () => {
    const a = good(); a.enabled = 1 as never;
    expect(validateOrderEntryClaim(a).ok).toBe(false);
    const b = good(); b.sections[0].available = "true" as never;
    expect(validateOrderEntryClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "orders";
    expect(validateOrderEntryClaim(c).ok).toBe(false);
    const d = good(); d.selected_tier = "Free";
    expect(validateOrderEntryClaim(d).ok).toBe(false);
    const e = good(); e.billing_cycle = "weekly";
    expect(validateOrderEntryClaim(e).ok).toBe(false);
  });

  it("grey sections, active unavailable, empty active rejected", () => {
    const a = good(); a.sections[2].available = true;
    expect(validateOrderEntryClaim(a).defects)
      .toContain("section-claimed-available:payment-status");
    const b = good(); b.sections[3].available = true;
    expect(validateOrderEntryClaim(b).defects)
      .toContain("section-claimed-available:activation-receipt");
    const c = good(); c.active_section = "payment-status";
    expect(validateOrderEntryClaim(c).defects)
      .toContain("active-section-unavailable");
    const d = good(); d.active_section = "order-detail";
    expect(validateOrderEntryClaim(d).defects)
      .toContain("empty-orders-active-section");
  });

  it("order counts pinned zero before open and sum checked", () => {
    const a = good(); a.order_count = 1; a.pending_count = 1;
    expect(validateOrderEntryClaim(a).defects)
      .toContain("orders-claimed-before-open:order_count");
    expect(validateOrderEntryClaim(a).defects)
      .toContain("orders-claimed-before-open:pending_count");
    const b = good(); b.completed_count = 1;
    expect(validateOrderEntryClaim(b).defects)
      .toContain("order-count-mismatch");
    const c = good(); c.cancelled_count = 2;
    expect(validateOrderEntryClaim(c).ok).toBe(false);
  });

  it("order pins: in-payment/configurable/open/placed/payment/receipt", () => {
    const a = good(); a.membership_in_payment = false;
    expect(validateOrderEntryClaim(a).defects)
      .toContain("membership-not-in-payment");
    const b = good(); b.configurable = false;
    expect(validateOrderEntryClaim(b).ok).toBe(false);
    const c = good(); c.orders_open = true;
    expect(validateOrderEntryClaim(c).defects)
      .toContain("orders-claimed-open");
    const d = good(); d.order_placed = true;
    expect(validateOrderEntryClaim(d).defects)
      .toContain("order-claimed-placed");
    const e = good(); e.payment_opened = true;
    expect(validateOrderEntryClaim(e).defects)
      .toContain("payment-claimed-opened");
    const f = good(); f.receipt_issued = true;
    expect(validateOrderEntryClaim(f).ok).toBe(false);
    const g = good(); g.auto_renew = true;
    expect(validateOrderEntryClaim(g).ok).toBe(false);
    const h = good(); h.card_details_in_chat = true;
    expect(validateOrderEntryClaim(h).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true;
    expect(validateOrderEntryClaim(a).defects)
      .toContain("facade-claimed-ready");
    const b = good(); b.accepted = true;
    expect(validateOrderEntryClaim(b).ok).toBe(false);
    const e = good(); e.purchasable = true;
    expect(validateOrderEntryClaim(e).ok).toBe(false);
    for (const p of [0, 25, false, "null", undefined]) {
      const c = good(); c.price = p as never;
      expect(validateOrderEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>; delete a.columns;
    expect(validateOrderEntryClaim(a).ok).toBe(false);
    const b = { ...good(), open: true };
    expect(validateOrderEntryClaim(b).ok).toBe(false);
    const c = { ...good(), "selecтed_tier": "mid" };
    expect(validateOrderEntryClaim(c).ok).toBe(false);
    const d = { ...good(), "enableԁ": true };
    expect(validateOrderEntryClaim(d).ok).toBe(false);
    const e = { ...good(), "columns​": 1 };
    expect(validateOrderEntryClaim(e).ok).toBe(false);
    const f = { ...good(), "ｃolumns": 1 };
    expect(validateOrderEntryClaim(f).ok).toBe(false);
  });

  it("section order/label/count and entry key set pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateOrderEntryClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "付款状态";
    expect(validateOrderEntryClaim(b).ok).toBe(false);
    const c = good(); c.sections = c.sections.slice(0, 3);
    expect(validateOrderEntryClaim(c).ok).toBe(false);
    const d = good();
    (d.sections[0] as unknown as Record<string, unknown>).price = 1;
    expect(validateOrderEntryClaim(d).ok).toBe(false);
    const e = good(); e.sections = "all-orders" as never;
    expect(validateOrderEntryClaim(e).ok).toBe(false);
  });

  it("non-object fail-closed, empty when disabled/invalid", () => {
    for (const bad of [null, undefined, 42, "x", [], true]) {
      const v = validateOrderEntryClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
      expect(orderEntryLayout(bad)).toEqual([]);
      expect(orderEntrySummary(bad)).toBe("");
    }
    const c = good(); c.enabled = false;
    expect(validateOrderEntryClaim(c).ok).toBe(true);
    expect(orderEntryLayout(c)).toEqual([]);
    expect(orderEntrySummary(c)).toBe("");
  });

  it("plan strict: opts keys, values, orderCount, reducedMotion", () => {
    const p = planCockpitOrderEntry(
      { selectedTier: "mid", billingCycle: "monthly", columns: 4 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.accepted).toBe(false);
      expect(p.purchasable).toBe(false);
      expect(p.claim.orders_open).toBe(false);
      expect(p.claim.order_placed).toBe(false);
      expect(p.claim.order_count).toBe(0);
      expect(p.layout).toEqual([["all-orders", "order-detail"]]);
    }
    expect(planCockpitOrderEntry({ columns: 5 }).ok).toBe(false);
    expect(planCockpitOrderEntry({ orderCount: 1 }).ok).toBe(false);
    expect(planCockpitOrderEntry({ orderCount: "1" as never }).ok)
      .toBe(false);
    expect(planCockpitOrderEntry({ selectedTier: "vip" }).ok).toBe(false);
    expect(planCockpitOrderEntry({ billingCycle: "weekly" }).ok)
      .toBe(false);
    expect(planCockpitOrderEntry(
      { reducedMotion: 1 as never }).ok).toBe(false);
    expect(planCockpitOrderEntry({ price: 1 } as never).ok).toBe(false);
    const off = planCockpitOrderEntry({ reducedMotion: true });
    expect(off.ok).toBe(true);
    if (off.ok) expect(off.layout).toEqual([]);
  });
});
