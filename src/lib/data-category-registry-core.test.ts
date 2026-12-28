import { describe, expect, it } from "vitest";
import {
  DATA_CATEGORY_REGISTRY, getDataCategory,
  planDataCategoryTierMatrix,
} from "./data-category-registry-core";

describe("data category registry + tier matrix (T1+T2)", () => {
  it("registry: 19 categories (CMD005 seq18/19), unique ids/seq, labels, unknown fail-closed", () => {
    expect(DATA_CATEGORY_REGISTRY).toHaveLength(19);
    expect(new Set(DATA_CATEGORY_REGISTRY.map((c) => c.id)).size).toBe(19);
    expect(DATA_CATEGORY_REGISTRY.map((c) => c.seq))
      .toEqual(Array.from({ length: 19 }, (_, i) => i + 1));
    const freedom = getDataCategory("freedom");
    expect(freedom.ok && freedom.category.labels).toEqual(["us_perspective"]);
    expect(getDataCategory("military_spending").ok).toBe(true);
    for (const bad of ["nope", "", 42, null, "energy\uD800", "x".repeat(65)]) {
      const r = getDataCategory(bad);
      expect(r.ok).toBe(false);
      expect(r.sellable).toBe(0);
    }
  });

  it("matrix: free headline only, entry 1 chosen, medium single-buy, advanced all+api, superset", () => {
    const free = planDataCategoryTierMatrix({ tier: "free" });
    expect(free.ok && free.deep_entitled_count).toBe(0);
    expect(free.ok && free.categories.every((c) => c.depth === "headline")).toBe(true);

    const entry = planDataCategoryTierMatrix(
      { tier: "entry", chosen_category_ids: ["energy"] });
    expect(entry.ok && entry.deep_entitled_count).toBe(1);
    expect(entry.ok && entry.categories.find((c) => c.category_id === "energy")?.depth).toBe("deep");
    // quota: 2 chosen over default 1 rejects; flexible config raises it
    expect(planDataCategoryTierMatrix({ tier: "entry",
      chosen_category_ids: ["energy", "food"] }).ok).toBe(false);
    const entry2 = planDataCategoryTierMatrix({ tier: "entry",
      chosen_category_ids: ["energy", "food"], entry_category_quota: 2 });
    expect(entry2.ok && entry2.deep_entitled_count).toBe(2);

    const medium = planDataCategoryTierMatrix({ tier: "medium",
      purchased_category_ids: ["trade", "energy", "trade"] });
    expect(medium.ok && medium.deep_entitled_count).toBe(2);
    expect(medium.ok && medium.categories.some((c) => c.api)).toBe(false);

    const adv = planDataCategoryTierMatrix({ tier: "advanced",
      chosen_category_ids: ["food"],
      purchased_category_ids: ["trade", "energy"] });
    expect(adv.ok && adv.deep_entitled_count).toBe(3); // superset keeps chosen
    expect(adv.ok && adv.categories.find((c) => c.category_id === "trade")?.api).toBe(true);
    expect(adv.ok && adv.features).toContain("all_data_by_category");
  });

  it("supply never fabricated: locks verified 0, SIPRI licence blocked, sellable=0; dirty input rejected, getter never called", () => {
    const adv = planDataCategoryTierMatrix({ tier: "advanced",
      purchased_category_ids: DATA_CATEGORY_REGISTRY.map((c) => c.id) });
    expect(adv.ok && adv.supply_ready_count).toBe(0);
    expect(adv.ok && adv.locks_verified).toBe(0);
    expect(adv.ok && adv.locks_total).toBe(19); // CMD009 denominator
    expect(adv.ok && adv.categories.every((c) => c.supply_ready === false)).toBe(true);
    const mil = adv.ok && adv.categories.find(
      (c) => c.category_id === "military_spending");
    expect(mil && mil.entitled_deep).toBe(false);
    expect(mil && mil.supply_blocker).toBe("license_blocked");
    expect(mil && mil.depth).toBe("headline");
    const energy = adv.ok && adv.categories.find(
      (c) => c.category_id === "energy");
    expect(energy && energy.supply_blocker).toBe("locks_unverified");
    expect(adv.ok && adv.sellable).toBe(0);
    expect(adv.ok && adv.price).toBeNull();

    let calls = 0;
    const evil = Object.defineProperty({}, "tier",
      { enumerable: true, get() { calls++; return "advanced"; } });
    expect(planDataCategoryTierMatrix(evil).ok).toBe(false);
    expect(calls).toBe(0);
    const inherited = Object.create({ tier: "advanced" });
    const inh = planDataCategoryTierMatrix(inherited);
    expect(inh.ok && inh.tier).toBe("free"); // inherited reads absent
    expect(planDataCategoryTierMatrix({ tier: "advanced", sellable: 1 }).ok).toBe(false);
    expect(planDataCategoryTierMatrix({ tier: "nope" }).ok).toBe(false);
    expect(planDataCategoryTierMatrix(
      { tier: "medium", purchased_category_ids: ["nope"] }).ok).toBe(false);
    expect(planDataCategoryTierMatrix(null).ok).toBe(false);
    expect(JSON.stringify(adv)).not.toContain("\uFFFD");
  });
});
