import { describe, expect, it } from "vitest";
import {
  currentExtensionShopClaim,
  extensionShopTabLayout,
  planCockpitExtensionShop,
  validateExtensionShopClaim,
} from "../../src/lib/cockpit-extension-shop-core";

const good = () => structuredClone(currentExtensionShopClaim());

describe("cockpit-extension-shop-core strict validation", () => {
  it("current claim passes, tab layout is shop then market", () => {
    expect(validateExtensionShopClaim(good()).ok).toBe(true);
    expect(extensionShopTabLayout(good())).toEqual(["shop", "market"]);
  });

  it("boundary columns/badge/item_count and locked tab pass", () => {
    const c = good();
    c.active_tab = "market";
    c.columns = 4;
    c.item_count = 9999;
    c.tabs[0].badge_count = 999;
    c.tabs[1].locked = true;
    expect(validateExtensionShopClaim(c).ok).toBe(true);
    const d = good();
    d.columns = 1;
    expect(validateExtensionShopClaim(d).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateExtensionShopClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 10000, 2.5, "3", true, null]) {
      const c = good(); c.item_count = bad as never;
      expect(validateExtensionShopClaim(c).ok).toBe(false);
      const d = good(); d.tabs[1].badge_count = bad as never;
      expect(validateExtensionShopClaim(d).ok).toBe(false);
    }
  });

  it("non-boolean enabled/locked and unknown active tab rejected", () => {
    const a = good(); a.enabled = 1 as never;
    expect(validateExtensionShopClaim(a).ok).toBe(false);
    const b = good(); b.tabs[0].locked = 0 as never;
    expect(validateExtensionShopClaim(b).ok).toBe(false);
    const c = good(); c.active_tab = "store";
    expect(validateExtensionShopClaim(c).ok).toBe(false);
    const d = good(); d.active_tab = "Shop";
    expect(validateExtensionShopClaim(d).ok).toBe(false);
  });

  it("purchasable/facade/accepted/price impersonation rejected", () => {
    const a = good(); a.purchasable = true;
    expect(validateExtensionShopClaim(a).defects)
      .toContain("purchasable-claimed");
    const b = good(); b.facade_ready = true;
    expect(validateExtensionShopClaim(b).defects)
      .toContain("facade-claimed-ready");
    const c = good(); c.accepted = true;
    expect(validateExtensionShopClaim(c).ok).toBe(false);
    for (const p of [0, 25, false, "null", undefined]) {
      const d = good(); d.price = p as never;
      expect(validateExtensionShopClaim(d).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>; delete a.columns;
    expect(validateExtensionShopClaim(a).ok).toBe(false);
    const b = { ...good(), can_open_income: true };
    expect(validateExtensionShopClaim(b).ok).toBe(false);
    // Cyrillic т (U+0442) and ԁ (U+0501) homoglyphs
    const c = { ...good(), "acтive_tab": "shop" };
    expect(validateExtensionShopClaim(c).ok).toBe(false);
    const d = { ...good(), "enableԁ": true };
    expect(validateExtensionShopClaim(d).ok).toBe(false);
    const e = { ...good(), "columns​": 2 };
    expect(validateExtensionShopClaim(e).ok).toBe(false);
    const f = { ...good(), "ｃolumns": 2 };
    expect(validateExtensionShopClaim(f).ok).toBe(false);
  });

  it("tab order/label/count and entry key set pinned", () => {
    const a = good();
    [a.tabs[0], a.tabs[1]] = [a.tabs[1], a.tabs[0]];
    expect(validateExtensionShopClaim(a).ok).toBe(false);
    const b = good(); b.tabs[0].label_zh = "店铺";
    expect(validateExtensionShopClaim(b).ok).toBe(false);
    const c = good(); c.tabs = c.tabs.slice(0, 1);
    expect(validateExtensionShopClaim(c).ok).toBe(false);
    const d = good();
    (d.tabs[0] as unknown as Record<string, unknown>).price = 1;
    expect(validateExtensionShopClaim(d).ok).toBe(false);
    const e = good(); e.tabs = "shop" as never;
    expect(validateExtensionShopClaim(e).ok).toBe(false);
  });

  it("non-object input fail-closed, layout empty when disabled/invalid", () => {
    for (const bad of [null, undefined, 42, "x", [], true]) {
      const v = validateExtensionShopClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
      expect(extensionShopTabLayout(bad)).toEqual([]);
    }
    const c = good(); c.enabled = false;
    expect(validateExtensionShopClaim(c).ok).toBe(true);
    expect(extensionShopTabLayout(c)).toEqual([]);
  });

  it("plan strict: opts keys, values, reducedMotion, never purchasable", () => {
    const p = planCockpitExtensionShop({ activeTab: "market", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.accepted).toBe(false);
      expect(p.purchasable).toBe(false);
      expect(p.layout).toEqual(["shop", "market"]);
    }
    expect(planCockpitExtensionShop({ columns: 5 }).ok).toBe(false);
    expect(planCockpitExtensionShop({ activeTab: "nope" }).ok).toBe(false);
    expect(planCockpitExtensionShop(
      { reducedMotion: 1 as never }).ok).toBe(false);
    expect(planCockpitExtensionShop(
      { purchasable: true } as never).ok).toBe(false);
    const off = planCockpitExtensionShop({ reducedMotion: true });
    expect(off.ok).toBe(true);
    if (off.ok) expect(off.layout).toEqual([]);
  });
});
