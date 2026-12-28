import { describe, expect, it } from "vitest";
import { planCockpitDataCategoryRender }
  from "../../src/lib/cockpit-data-category-render-core";

describe("cockpit data category render T6", () => {
  it("free: 19 headline cards, SIPRI licence gate, us tag", () => {
    const r = planCockpitDataCategoryRender({ tier: "free" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.category_count).toBe(19);
    expect(r.headline_count).toBe(18);
    expect(r.license_blocked_count).toBe(1);
    expect(r.supply_ready_count).toBe(0);
    expect(r.sellable).toBe(0);
    expect(r.price).toBeNull();
    const sipri = r.cards.find(
      (c) => c.category_id === "military_spending")!;
    expect(sipri.gate).toBe("license_blocked");
    expect(sipri.badge_zh).toBe("许可停门外");
    const freedom = r.cards.find((c) => c.category_id === "freedom")!;
    expect(freedom.tags_zh).toEqual(["美方视角"]);
    expect(freedom.upgrade_zh).toContain("入门");
    expect(r.layout.flat()).toHaveLength(19);
  });

  it("entry chosen: entitled but supply locked, source agg", () => {
    const r = planCockpitDataCategoryRender({
      tier: "entry", chosen_category_ids: ["gdp_per_capita"],
      columns: 3,
      sources: [{ source_id: "imf-weo", category_id: "gdp_per_capita",
        switch_on: true, locks: {}, licence: "conditional_unverified" }],
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const gdp = r.cards.find((c) => c.category_id === "gdp_per_capita")!;
    expect(gdp.gate).toBe("entitled_supply_locked");
    expect(gdp.badge_zh).toContain("待三锁验真");
    expect(gdp.source_count).toBe(1);
    expect(gdp.suppliable_count).toBe(0);
    expect(gdp.supply_ready).toBe(false);
    expect(r.entitled_supply_locked_count).toBe(1);
    expect(r.layout[0]).toHaveLength(3);
  });

  it("ghost/accessor/inherited rejected, getter never called", () => {
    let calls = 0;
    const evil = { tier: "free", sellable: 1 };
    expect(planCockpitDataCategoryRender(evil).ok).toBe(false);
    const acc = {};
    Object.defineProperty(acc, "tier", {
      enumerable: true, get() { calls++; return "advanced"; },
    });
    expect(planCockpitDataCategoryRender(acc).ok).toBe(false);
    expect(calls).toBe(0);
    const inh = Object.create({ tier: "advanced" });
    const r = planCockpitDataCategoryRender(inh);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.tier).toBe("free");
    expect(planCockpitDataCategoryRender({ columns: 9 }).ok)
      .toBe(false);
    expect(planCockpitDataCategoryRender(null).ok).toBe(false);
  });
});
