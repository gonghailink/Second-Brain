import { describe, expect, it } from "vitest";
import {
  cartEntryLayout,
  cartEntrySummary,
  currentCartEntryClaim,
  planCockpitCartEntry,
  validateCartEntryClaim,
} from "../../src/lib/cockpit-cart-entry-core";

const good = () => structuredClone(currentCartEntryClaim());

describe("cockpit-cart-entry-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateCartEntryClaim(good()).ok).toBe(true);
    expect(cartEntryLayout(good())).toEqual([
      ["cart-items", "selected-items"],
    ]);
    expect(cartEntrySummary(good())).toContain("暂无商品");
    expect(cartEntrySummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateCartEntryClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateCartEntryClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateCartEntryClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(cartEntryLayout(d)).toEqual([["cart-items"], ["selected-items"]]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateCartEntryClaim(c).ok).toBe(false);
    }
    for (const key of ["item_count", "selected_count", "locked_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateCartEntryClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 1000, 2.5, "3", true, null]) {
      const c = good(); c.sections[0].badge_count = bad as never;
      expect(validateCartEntryClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown section/tier/cycle rejected", () => {
    const a = good(); a.enabled = 1 as never;
    expect(validateCartEntryClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "pay-now";
    expect(validateCartEntryClaim(b).ok).toBe(false);
    const c = good(); c.selected_tier = "vip";
    expect(validateCartEntryClaim(c).ok).toBe(false);
    const d = good(); d.billing_cycle = "weekly";
    expect(validateCartEntryClaim(d).ok).toBe(false);
    const e = good(); e.sections[0].available = 1 as never;
    expect(validateCartEntryClaim(e).ok).toBe(false);
  });

  it("discounts/checkout grey-locked and active unavailable rejected", () => {
    const a = good(); a.sections[2].available = true;
    expect(validateCartEntryClaim(a).ok).toBe(false);
    const b = good(); b.sections[3].available = true;
    expect(validateCartEntryClaim(b).ok).toBe(false);
    const c = good(); c.sections[0].available = false;
    expect(validateCartEntryClaim(c).ok).toBe(false);
    const d = good(); d.active_section = "selected-items";
    expect(validateCartEntryClaim(d).ok).toBe(false);
  });

  it("counts claimed before open rejected", () => {
    for (const key of ["item_count", "selected_count", "locked_count"] as const) {
      const c = good(); c[key] = 1;
      expect(validateCartEntryClaim(c).ok).toBe(false);
    }
  });

  it("pinned membership/configurable and false flags rejected when flipped", () => {
    const a = good(); a.membership_in_payment = false;
    expect(validateCartEntryClaim(a).ok).toBe(false);
    const b = good(); b.configurable = false;
    expect(validateCartEntryClaim(b).ok).toBe(false);
    for (const key of [
      "cart_open", "checkout_open", "order_placed", "payment_opened",
      "discount_applied", "auto_renew", "card_details_in_chat",
    ] as const) {
      const c = good(); c[key] = true;
      expect(validateCartEntryClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true;
    expect(validateCartEntryClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true;
    expect(validateCartEntryClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true;
    expect(validateCartEntryClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateCartEntryClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>; delete a.enabled;
    expect(validateCartEntryClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>; b.extra = 1;
    expect(validateCartEntryClaim(b).ok).toBe(false);
    const c = good() as unknown as Record<string, unknown>;
    c["acтive_section"] = c.active_section; delete c.active_section;
    expect(validateCartEntryClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["en​abled"] = d.enabled; delete d.enabled;
    expect(validateCartEntryClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["ｅｎabled"] = e.enabled; delete e.enabled;
    expect(validateCartEntryClaim(e).ok).toBe(false);
    const f = good();
    (f.sections[0] as unknown as Record<string, unknown>)["baԁge_count"] = 0;
    delete (f.sections[0] as unknown as Record<string, unknown>).badge_count;
    expect(validateCartEntryClaim(f).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good(); a.sections = a.sections.slice(0, 3);
    expect(validateCartEntryClaim(a).ok).toBe(false);
    const b = good();
    [b.sections[0], b.sections[1]] = [b.sections[1], b.sections[0]];
    expect(validateCartEntryClaim(b).ok).toBe(false);
    const c = good(); c.sections[0].label_zh = "篮子";
    expect(validateCartEntryClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty layout/summary", () => {
    for (const bad of [null, 1, "x", []]) {
      expect(validateCartEntryClaim(bad).ok).toBe(false);
      expect(cartEntryLayout(bad)).toEqual([]);
      expect(cartEntrySummary(bad)).toBe("");
    }
    const c = good(); c.enabled = false;
    expect(validateCartEntryClaim(c).ok).toBe(true);
    expect(cartEntryLayout(c)).toEqual([]);
    expect(cartEntrySummary(c)).toBe("");
  });

  it("plan strict opts and reducedMotion", () => {
    const p = planCockpitCartEntry({ selectedTier: "mid", columns: 4 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitCartEntry({ itemCount: 1 }).ok).toBe(false);
    expect(planCockpitCartEntry({ selectedTier: "vip" }).ok).toBe(false);
    expect(planCockpitCartEntry(
      { reducedMotion: 1 as never }).ok).toBe(false);
    expect(planCockpitCartEntry(
      { extra: 1 } as never).ok).toBe(false);
    const r = planCockpitCartEntry({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.layout).toEqual([]);
  });
});
