import { describe, expect, it } from "vitest";
import { buildEducationSelector } from "../../src/lib/education-coverage-selector-core";

const country = { iso: "CN", name_zh: "中国", region_zh: "东亚", income_zh: "中高收入" };
const system = { iso: "CN", entry_age: 6, band_years: { "小学": 6 }, mapped: true };
const supply = { iso: "CN", band: "小学", subject: "数学", source_zh: "UIS", freshness_zh: "2024", language: "zh" };

describe("education selector own face bound", () => {
  it("clean rows still light one cell and close bright+grey=total", () => {
    const v = buildEducationSelector({
      sellable: 0, countries: [country], systems: [system], supplies: [supply],
    });
    expect(v.ok).toBe(true);
    expect(v.total_cells).toBe(54);
    expect(v.bright_cells).toBe(1);
    expect(v.bright_cells + v.grey_cells).toBe(v.total_cells);
    expect(v.sellable).toBe(0);
  });

  it("element and row accessors are never invoked; inherited iso absent", () => {
    let calls = 0;
    const countries: unknown[] = [];
    Object.defineProperty(countries, "0", {
      enumerable: true,
      get() { calls++; return country; },
    });
    countries.length = 1;
    const v1 = buildEducationSelector({
      sellable: 0, countries, systems: [system], supplies: [supply],
    });
    expect(v1.defects).toContain("dirty-countries");
    expect(v1.total_cells).toBe(0);
    expect(calls).toBe(0);

    const inherited = Object.create({ iso: "CN" });
    inherited.name_zh = "中国";
    const v2 = buildEducationSelector({
      sellable: 0, countries: [inherited], systems: [system], supplies: [],
    });
    expect(v2.defects).toContain("unknown-country:dirty");
    expect(v2.total_cells).toBe(0);

    const dirtySupply = { ...supply } as Record<string, unknown>;
    Object.defineProperty(dirtySupply, "source_zh", {
      enumerable: true,
      get() { calls++; return "UIS"; },
    });
    const v3 = buildEducationSelector({
      sellable: 0, countries: [country], systems: [system],
      supplies: [dirtySupply],
    });
    expect(v3.defects).toContain("dirty-supply-row");
    expect(v3.bright_cells).toBe(0);
    expect(calls).toBe(0);
  });

  it("over-cap, duplicates and dirty supply text are named, never padded", () => {
    const many = Array.from({ length: 513 }, () => country);
    const v1 = buildEducationSelector({
      sellable: 0, countries: many, systems: [system], supplies: [],
    });
    expect(v1.defects).toContain("countries-over-cap");
    expect(v1.total_cells).toBe(0);

    const v2 = buildEducationSelector({
      sellable: 0,
      countries: [country, country],
      systems: [system, system],
      supplies: [supply, supply, { ...supply, subject: "语文", source_zh: "bad\ud800" }],
    });
    expect(v2.defects).toContain("duplicate-country:CN");
    expect(v2.defects).toContain("duplicate-system:CN");
    expect(v2.defects).toContain("duplicate-supply:CN|小学|数学");
    expect(v2.defects).toContain("dirty-supply:CN|小学|语文");
    expect(v2.total_cells).toBe(54);
    expect(v2.bright_cells).toBe(1);
    expect(v2.sellable).toBe(0);
    expect(v2.price).toBeNull();
    expect(v2.supply_ready).toBe(false);
  });
});
