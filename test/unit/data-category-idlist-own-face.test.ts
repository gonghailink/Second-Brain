import { describe, expect, it } from "vitest";
import { planDataCategoryTierMatrix } from
  "../../src/lib/data-category-registry-core";

describe("data category idList own face", () => {
  it("clean chosen list still entitles, sellable=0", () => {
    const r = planDataCategoryTierMatrix(
      { tier: "entry", chosen_category_ids: ["energy"] });
    expect(r.ok && r.deep_entitled_count).toBe(1);
    expect(r.sellable).toBe(0);
  });

  it("element accessor never invoked, cannot impersonate chosen", () => {
    let calls = 0;
    const list: unknown[] = [];
    Object.defineProperty(list, "0", {
      enumerable: true,
      get() { calls++; return "energy"; },
    });
    list.length = 1;
    const r = planDataCategoryTierMatrix(
      { tier: "entry", chosen_category_ids: list });
    expect(r.ok).toBe(false);
    expect(calls).toBe(0);
  });

  it("ghost/hidden/symbol/sparse array keys rejected", () => {
    const ghost: any = ["energy"]; ghost.extra = "health";
    const hidden: any = ["energy"];
    Object.defineProperty(hidden, "x", { value: 1 });
    const sym: any = ["energy"]; sym[Symbol("s")] = 1;
    const sparse: any = []; sparse.length = 1;
    for (const bad of [ghost, hidden, sym, sparse]) {
      const r = planDataCategoryTierMatrix(
        { tier: "entry", chosen_category_ids: bad });
      expect(r.ok).toBe(false);
      expect(r.sellable).toBe(0);
    }
  });
});
