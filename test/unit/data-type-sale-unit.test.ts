import { describe, expect, it } from "vitest";
import {
  DATA_TYPE_CAPABILITY_PACKS, planDataTypeSaleUnits,
} from "../../src/lib/data-type-sale-unit-core";
import { DATA_CATEGORY_REGISTRY }
  from "../../src/lib/data-category-registry-core";

const base = { sellable: 0 };

describe("data type sale units (CMD20261228012)", () => {
  it("19 rows each exactly one sale unit in exactly one of 5 packs, counts sum 19", () => {
    const r = planDataTypeSaleUnits({ ...base, tier: "free" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.unit_count).toBe(19);
    expect(r.pack_unit_total).toBe(19);
    expect(r.packs.map((p) => p.unit_count)).toEqual([4, 4, 3, 5, 3]);
    const packed = DATA_TYPE_CAPABILITY_PACKS
      .flatMap((p) => [...p.category_ids]);
    expect(new Set(packed).size).toBe(19);
    expect([...packed].sort()).toEqual(
      DATA_CATEGORY_REGISTRY.map((c) => c.id).sort());
    expect(r.units.every((u) => u.sale_unit && u.displayable)).toBe(true);
    expect(r.units.every((u) => u.sellable === 0 && u.price === null &&
      u.purchasable === false && u.supply_ready === false)).toBe(true);
    expect(r.locks_verified).toBe(0);
    expect(r.locks_total).toBe(19);
  });

  it("four tiers quota/depth defaults and superset", () => {
    const free = planDataTypeSaleUnits({ ...base, tier: "free" });
    expect(free.ok && free.quota).toBe(0);
    expect(free.ok && free.depth).toBe("headline");
    expect(free.ok && free.deep_entitled_count).toBe(0);

    const entry = planDataTypeSaleUnits({ ...base, tier: "entry",
      chosen_category_ids: ["energy"] });
    expect(entry.ok && entry.quota).toBe(1);
    expect(entry.ok && entry.units.find((u) => u.category_id === "energy")
      ?.depth).toBe("deep");

    const five = ["energy", "health", "population",
      "gdp_per_capita", "corporate_registry"];
    const medium = planDataTypeSaleUnits({ ...base, tier: "medium",
      chosen_category_ids: five });
    expect(medium.ok && medium.quota).toBe(5);
    expect(medium.ok && medium.deep_entitled_count).toBe(5);

    const advanced = planDataTypeSaleUnits({ ...base, tier: "advanced",
      chosen_category_ids: five });
    expect(advanced.ok && advanced.quota).toBe(19);
    expect(advanced.ok && advanced.depth).toBe("deep_api");
    // Superset: entry/medium selections stay entitled, deeper.
    expect(advanced.ok && advanced.units
      .filter((u) => five.includes(u.category_id))
      .every((u) => u.entitled_deep && u.api)).toBe(true);
  });

  it("over quota named reject; addon reservation carries excess, grants nothing", () => {
    const over = planDataTypeSaleUnits({ ...base, tier: "entry",
      chosen_category_ids: ["energy", "health"] });
    expect(over.ok).toBe(false);
    expect(!over.ok && over.error).toContain("quota_exceeded:health");

    const addon = planDataTypeSaleUnits({ ...base, tier: "entry",
      chosen_category_ids: ["energy", "health"],
      addon_category_ids: ["health"] });
    expect(addon.ok).toBe(true);
    if (!addon.ok) return;
    expect(addon.addon_reserved_ids).toEqual(["health"]);
    const health = addon.units.find((u) => u.category_id === "health")!;
    expect(health.addon_reserved).toBe(true);
    expect(health.entitled_deep).toBe(false);
    expect(health.price).toBeNull();
    expect(health.purchasable).toBe(false);
  });

  it("gap/license_blocked displayable not saleable named blocker; secondary never authorizes", () => {
    const r = planDataTypeSaleUnits({ ...base, tier: "advanced",
      chosen_category_ids: ["military_spending", "education"],
      secondary_category_ids: ["energy"] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const mil = r.units.find((u) => u.category_id === "military_spending")!;
    expect(mil.displayable).toBe(true);
    expect(mil.saleable).toBe(false);
    expect(mil.blocker).toBe("license_blocked");
    expect(mil.depth).toBe("headline");
    const edu = r.units.find((u) => u.category_id === "education")!;
    expect(edu.saleable).toBe(false);
    expect(edu.blocker).toBe("data_gap");
    const energy = r.units.find((u) => u.category_id === "energy")!;
    expect(energy.secondary_exposed).toBe(true);
    expect(energy.entitled_deep).toBe(false);
    expect(energy.depth).toBe("headline");
  });

  it("reserved faces isolated; quota config override bounded", () => {
    const r = planDataTypeSaleUnits({ ...base, tier: "entry",
      quota_by_tier: { entry: 2 },
      chosen_category_ids: ["energy", "health"] });
    expect(r.ok && r.quota).toBe(2);
    expect(r.ok && r.reserved).toEqual({
      internal_only_cards: 11, hold_cards: 3,
      strategist_api_sold: false,
      call: "off_reserved", matrix: "off_reserved",
    });
    for (const bad of [{ entry: 20 }, { entry: -1 }, { entry: 1.5 },
      { nope: 1 }]) {
      expect(planDataTypeSaleUnits({ ...base, tier: "entry",
        quota_by_tier: bad }).ok).toBe(false);
    }
  });

  it("sellable flip/string/null/missing named reject; dirty/getter zero call", () => {
    for (const v of [1, "0", null, true]) {
      const r = planDataTypeSaleUnits({ tier: "free", sellable: v });
      expect(r.ok).toBe(false);
      expect(!r.ok && r.error).toBe("sellable-claimed");
      expect(r.sellable).toBe(0);
    }
    const missing = planDataTypeSaleUnits({ tier: "free" });
    expect(!missing.ok && missing.error).toBe("missing-key:sellable");

    let calls = 0;
    const dirty: Record<string, unknown> = { tier: "entry", sellable: 0 };
    Object.defineProperty(dirty, "chosen_category_ids", {
      enumerable: true, get() { calls++; return ["energy"]; },
    });
    expect(planDataTypeSaleUnits(dirty).ok).toBe(false);
    expect(calls).toBe(0);

    const arr: unknown[] = ["energy"];
    Object.defineProperty(arr, "0", {
      enumerable: true, get() { calls++; return "energy"; },
    });
    expect(planDataTypeSaleUnits({ ...base, tier: "entry",
      chosen_category_ids: arr }).ok).toBe(false);
    expect(calls).toBe(0);

    const inherited = Object.create({ tier: "advanced" });
    inherited.sellable = 0;
    const inh = planDataTypeSaleUnits(inherited);
    expect(inh.ok && inh.tier).toBe("free");
    expect(planDataTypeSaleUnits({ ...base, tier: "nope" }).ok).toBe(false);
    expect(planDataTypeSaleUnits({ ...base, tier: "entry",
      chosen_category_ids: ["nope"] }).ok).toBe(false);
    expect(planDataTypeSaleUnits(null).ok).toBe(false);
  });
});
