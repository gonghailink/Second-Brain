import { describe, expect, it } from "vitest";
import {
  currentShopClaim,
  planCockpitShop,
  shopLayout,
  validateShopClaim,
} from "../../src/lib/cockpit-shop-core";

const good = () => structuredClone(currentShopClaim());

describe("cockpit-shop-core strict validation", () => {
  it("current claim passes, layout two columns four categories", () => {
    expect(validateShopClaim(good()).ok).toBe(true);
    expect(shopLayout(good())).toEqual([
      ["data", "skill"], ["theme", "extension"],
    ]);
  });

  it("boundary columns/badge/item_count and hide-locked pass", () => {
    const c = good();
    c.columns = 4;
    c.item_count = 9999;
    c.categories[0].badge_count = 999;
    c.show_locked = false;
    expect(validateShopClaim(c).ok).toBe(true);
    expect(shopLayout(c)).toEqual([["data"]]);
    const d = good();
    d.columns = 1;
    d.sort_mode = "newest";
    expect(validateShopClaim(d).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good();
      c.columns = bad;
      expect(validateShopClaim(c).ok).toBe(false);
    }
    const c = good();
    c.item_count = -1;
    expect(validateShopClaim(c).ok).toBe(false);
    const d = good();
    d.categories[1].badge_count = 1000;
    expect(validateShopClaim(d).ok).toBe(false);
  });

  it("string/boolean number impostors rejected", () => {
    const c = good() as unknown as Record<string, unknown>;
    c.columns = "2";
    expect(validateShopClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d.item_count = true;
    expect(validateShopClaim(d).ok).toBe(false);
  });

  it("non-boolean flags and unknown category/sort rejected", () => {
    const c = good() as unknown as Record<string, unknown>;
    c.enabled = 1;
    expect(validateShopClaim(c).ok).toBe(false);
    const d = good();
    d.active_category = "strategist";
    expect(validateShopClaim(d).ok).toBe(false);
    const e = good();
    e.sort_mode = "price-asc";
    expect(validateShopClaim(e).ok).toBe(false);
  });

  it("locked active category and locked-free tier rejected", () => {
    const c = good();
    c.active_category = "skill";
    expect(validateShopClaim(c).defects).toContain("active-category-locked");
    const d = good();
    d.categories[1].tier_required = "free";
    expect(validateShopClaim(d).defects).toContain("locked-free-tier:1");
    const e = good();
    e.categories[0].tier_required = "vip";
    expect(validateShopClaim(e).ok).toBe(false);
  });

  it("purchasable/facade/accepted/price claims rejected", () => {
    for (const [key, value] of [
      ["purchasable", true], ["facade_ready", true],
      ["accepted", true], ["price", 9.99], ["price", 0],
    ] as const) {
      const c = good() as unknown as Record<string, unknown>;
      c[key] = value;
      expect(validateShopClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const c = good() as unknown as Record<string, unknown>;
    delete c.columns;
    expect(validateShopClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d.extra = 1;
    expect(validateShopClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["сolumns"] = 2;
    expect(validateShopClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["columns​"] = 2;
    expect(validateShopClaim(f).ok).toBe(false);
    const g = good() as unknown as Record<string, unknown>;
    g["ｃolumns"] = 2;
    expect(validateShopClaim(g).ok).toBe(false);
  });

  it("category order/labels/count pinned", () => {
    const c = good();
    [c.categories[0], c.categories[1]] =
      [c.categories[1], c.categories[0]];
    expect(validateShopClaim(c).ok).toBe(false);
    const d = good();
    d.categories[0].label_zh = "军师商品";
    expect(validateShopClaim(d).ok).toBe(false);
    const e = good();
    e.categories.pop();
    expect(validateShopClaim(e).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty layout", () => {
    for (const bad of [null, 42, "shop", [], undefined]) {
      expect(validateShopClaim(bad).ok).toBe(false);
      expect(shopLayout(bad)).toEqual([]);
    }
    const c = good();
    c.enabled = false;
    expect(validateShopClaim(c).ok).toBe(true);
    expect(shopLayout(c)).toEqual([]);
  });

  it("plan strict opts and reducedMotion", () => {
    const p = planCockpitShop({ columns: 4, sortMode: "name" });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitShop({ activeCategory: "skill" }).ok).toBe(false);
    expect(planCockpitShop({ columns: 9 }).ok).toBe(false);
    const bad = { reducedMotion: "yes" } as unknown as
      Parameters<typeof planCockpitShop>[0];
    expect(planCockpitShop(bad).ok).toBe(false);
    const quiet = planCockpitShop({ reducedMotion: true });
    expect(quiet.ok).toBe(true);
    if (quiet.ok) expect(quiet.layout).toEqual([]);
  });
});
