import { describe, expect, it } from "vitest";
import {
  browsePageCount,
  currentBrowseClaim,
  planCockpitBrowse,
  validateBrowseClaim,
} from "../../src/lib/cockpit-browse-core";

const good = () => structuredClone(currentBrowseClaim());

describe("cockpit-browse-core strict validation", () => {
  it("current claim passes, empty catalog has zero pages", () => {
    expect(validateBrowseClaim(good()).ok).toBe(true);
    expect(browsePageCount(good())).toBe(0);
  });

  it("boundary values and page count pass", () => {
    const c = good();
    c.columns = 6; c.page_size = 100; c.item_count = 99999;
    expect(validateBrowseClaim(c).ok).toBe(true);
    expect(browsePageCount(c)).toBe(1000);
    const d = good();
    d.columns = 1; d.page_size = 1; d.item_count = 1;
    d.view_mode = "list"; d.sort_mode = "name"; d.show_locked = false;
    expect(validateBrowseClaim(d).ok).toBe(true);
    expect(browsePageCount(d)).toBe(1);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const [key, bads] of [
      ["columns", [0, 7, 1.5, Number.NaN, Number.POSITIVE_INFINITY]],
      ["page_size", [0, 101, 2.5, Number.NaN]],
      ["item_count", [-1, 100000, 0.5, Number.POSITIVE_INFINITY]],
    ] as const) {
      for (const bad of bads) {
        const c = good(); c[key] = bad as never;
        expect(validateBrowseClaim(c).ok).toBe(false);
      }
    }
  });

  it("string/boolean impersonating numbers rejected", () => {
    for (const bad of ["3", true, null, undefined]) {
      const c = good(); c.columns = bad as never;
      expect(validateBrowseClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean flags and unknown enums rejected", () => {
    for (const bad of [1, "true", null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateBrowseClaim(c).ok).toBe(false);
      const d = good(); d.show_locked = bad as never;
      expect(validateBrowseClaim(d).ok).toBe(false);
    }
    for (const bad of ["Grid", "card", "", 1]) {
      const c = good(); c.view_mode = bad as never;
      expect(validateBrowseClaim(c).ok).toBe(false);
    }
    for (const bad of ["Recent", "hot", "", null]) {
      const c = good(); c.sort_mode = bad as never;
      expect(validateBrowseClaim(c).ok).toBe(false);
    }
  });

  it("list view with multiple columns rejected", () => {
    const c = good();
    c.view_mode = "list"; c.columns = 3;
    const v = validateBrowseClaim(c);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("list-view-must-be-one-column");
  });

  it("facade/accepted/price impersonation rejected", () => {
    for (const [key, bad] of [
      ["facade_ready", true], ["facade_ready", 0],
      ["accepted", true], ["price", 0], ["price", "null"],
    ] as const) {
      const c = good(); c[key] = bad as never;
      expect(validateBrowseClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.columns;
    expect(validateBrowseClaim(missing).ok).toBe(false);
    const extra = { ...good(), purchasable: true };
    expect(validateBrowseClaim(extra).ok).toBe(false);
    // 西里尔 т (U+0442) 伪装 enabled 的 t? 用 ԁ/т 拼伪装键
    const homo = { ...good(), ["enabled".replace("e", "е")]: true };
    expect(validateBrowseClaim(homo).ok).toBe(false);
    const zw = { ...good(), ["columns​"]: 3 };
    expect(validateBrowseClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｃolumns"]: 3 };
    expect(validateBrowseClaim(fw).ok).toBe(false);
  });

  it("non-object fail-closed, disabled has zero pages", () => {
    for (const bad of [null, [], "browse", 42, undefined]) {
      const v = validateBrowseClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good();
    c.enabled = false; c.item_count = 50;
    expect(validateBrowseClaim(c).ok).toBe(true);
    expect(browsePageCount(c)).toBe(0);
    expect(browsePageCount({ bogus: true })).toBe(0);
  });

  it("plan strict opts and reducedMotion", () => {
    const p = planCockpitBrowse({ itemCount: 50, pageSize: 24 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.page_count).toBe(3);
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitBrowse({ viewMode: "list", columns: 2 }).ok)
      .toBe(false);
    expect(planCockpitBrowse({ bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitBrowse(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const still = planCockpitBrowse({ reducedMotion: true, itemCount: 50 });
    expect(still.ok).toBe(true);
    if (still.ok) expect(still.page_count).toBe(0);
  });
});
