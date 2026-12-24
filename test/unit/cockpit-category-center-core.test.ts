import { describe, expect, it } from "vitest";
import {
  categoryCenterLayout,
  currentCategoryCenterClaim,
  planCockpitCategoryCenter,
  validateCategoryCenterClaim,
} from "../../src/lib/cockpit-category-center-core";

const good = () => structuredClone(currentCategoryCenterClaim());

describe("cockpit-category-center-core strict validation", () => {
  it("current claim passes, desktop layout is six rows of one", () => {
    expect(validateCategoryCenterClaim(good()).ok).toBe(true);
    expect(categoryCenterLayout(good())).toEqual([
      ["browse"], ["favorites-memory"], ["data-tools"],
      ["extension-shop"], ["team-account"], ["settings-display"],
    ]);
  });

  it("mobile two columns, boundary badge/columns pass", () => {
    const c = good();
    c.columns = 2;
    c.categories[0].badge_count = 999;
    c.categories[5].locked = true;
    expect(validateCategoryCenterClaim(c).ok).toBe(true);
    expect(categoryCenterLayout(c)).toEqual([
      ["browse", "favorites-memory"],
      ["data-tools", "extension-shop"],
      ["team-account", "settings-display"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 3, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateCategoryCenterClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 1000, 2.5, "3", true, null]) {
      const c = good(); c.categories[1].badge_count = bad as never;
      expect(validateCategoryCenterClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean enabled/locked and unknown active category rejected", () => {
    const a = good(); a.enabled = 1 as never;
    expect(validateCategoryCenterClaim(a).ok).toBe(false);
    const b = good(); b.categories[0].locked = 0 as never;
    expect(validateCategoryCenterClaim(b).ok).toBe(false);
    const c = good(); c.active_category = "matrix-social";
    expect(validateCategoryCenterClaim(c).ok).toBe(false);
    const d = good(); d.active_category = "Browse";
    expect(validateCategoryCenterClaim(d).ok).toBe(false);
  });

  it("facade/accepted/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true;
    expect(validateCategoryCenterClaim(a).defects)
      .toContain("facade-claimed-ready");
    const b = good(); b.accepted = true;
    expect(validateCategoryCenterClaim(b).ok).toBe(false);
    for (const p of [0, 25, false, "null", undefined]) {
      const c = good(); c.price = p as never;
      expect(validateCategoryCenterClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>; delete a.columns;
    expect(validateCategoryCenterClaim(a).ok).toBe(false);
    const b = { ...good(), purchasable: true };
    expect(validateCategoryCenterClaim(b).ok).toBe(false);
    // Cyrillic т (U+0442) and ԁ (U+0501) homoglyphs
    const c = { ...good(), "acтive_category": "browse" };
    expect(validateCategoryCenterClaim(c).ok).toBe(false);
    const d = { ...good(), "enableԁ": true };
    expect(validateCategoryCenterClaim(d).ok).toBe(false);
    const e = { ...good(), "columns​": 1 };
    expect(validateCategoryCenterClaim(e).ok).toBe(false);
    const f = { ...good(), "ｃolumns": 1 };
    expect(validateCategoryCenterClaim(f).ok).toBe(false);
  });

  it("category order/label/count and entry key set pinned", () => {
    const a = good();
    [a.categories[0], a.categories[1]] =
      [a.categories[1], a.categories[0]];
    expect(validateCategoryCenterClaim(a).ok).toBe(false);
    const b = good(); b.categories[2].label_zh = "工具";
    expect(validateCategoryCenterClaim(b).ok).toBe(false);
    const c = good(); c.categories = c.categories.slice(0, 5);
    expect(validateCategoryCenterClaim(c).ok).toBe(false);
    const d = good();
    (d.categories[0] as unknown as Record<string, unknown>).price = 1;
    expect(validateCategoryCenterClaim(d).ok).toBe(false);
    const e = good(); e.categories = "browse" as never;
    expect(validateCategoryCenterClaim(e).ok).toBe(false);
  });

  it("non-object input fail-closed, layout empty when disabled/invalid", () => {
    for (const bad of [null, undefined, 42, "x", [], true]) {
      const v = validateCategoryCenterClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
      expect(categoryCenterLayout(bad)).toEqual([]);
    }
    const c = good(); c.enabled = false;
    expect(validateCategoryCenterClaim(c).ok).toBe(true);
    expect(categoryCenterLayout(c)).toEqual([]);
  });

  it("plan strict: opts keys, values, reducedMotion", () => {
    const p = planCockpitCategoryCenter(
      { activeCategory: "data-tools", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.accepted).toBe(false);
      expect(p.layout).toHaveLength(3);
    }
    expect(planCockpitCategoryCenter({ columns: 3 }).ok).toBe(false);
    expect(planCockpitCategoryCenter(
      { activeCategory: "nope" }).ok).toBe(false);
    expect(planCockpitCategoryCenter(
      { reducedMotion: 1 as never }).ok).toBe(false);
    expect(planCockpitCategoryCenter(
      { price: 1 } as never).ok).toBe(false);
    const off = planCockpitCategoryCenter({ reducedMotion: true });
    expect(off.ok).toBe(true);
    if (off.ok) expect(off.layout).toEqual([]);
  });
});
