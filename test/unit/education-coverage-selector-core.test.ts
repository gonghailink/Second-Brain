import { describe, expect, it } from "vitest";
import { buildEducationSelector, EDUCATION_SOURCE_SLICES, EDUCATION_CALIBER_CONFLICTS } from "../../src/lib/education-coverage-selector-core";

const countries = [
  { iso: "CN", name_zh: "中国", region_zh: "东亚", income_zh: "中高收入" },
  { iso: "NG", name_zh: "尼日利亚", region_zh: "非洲", income_zh: "中低收入" },
  { iso: "US", name_zh: "美国", region_zh: "北美", income_zh: "高收入" },
];
const systems = [
  { iso: "CN", entry_age: 6, band_years: { "小学": 6, "初中": 3 }, mapped: true },
  { iso: "US", entry_age: 6, band_years: { "小学": 5 }, mapped: true },
  // NG 无映射 → unmapped
];

describe("education coverage selector CMD018/019", () => {
  it("三源切片落 education 行、许可与口径具名、冲突不合并", () => {
    expect(EDUCATION_SOURCE_SLICES.map((s) => s.source_id)).toEqual(["worldbank", "unicef", "unesco-uis"]);
    for (const s of EDUCATION_SOURCE_SLICES) {
      expect(s.tier_row).toBe("education");
      expect(s.indicators.length).toBeGreaterThan(5);
      expect(s.licence_zh.length).toBeGreaterThan(0);
    }
    expect(EDUCATION_CALIBER_CONFLICTS.length).toBe(3);
  });
  it("落格闭合：亮+灰=总，unmapped 与 gap 具名，灰显恒定 sellable=0", () => {
    const v = buildEducationSelector({
      sellable: 0, countries, systems,
      supplies: [{ iso: "CN", band: "小学", subject: "数学", source_zh: "UIS", freshness_zh: "2024", language: "zh" }],
    });
    expect(v.ok).toBe(true);
    expect(v.total_cells).toBe(3 * 6 * 9);
    expect(v.bright_cells).toBe(1);
    expect(v.bright_cells + v.grey_cells).toBe(v.total_cells);
    expect(v.cells.filter((c) => c.iso === "NG").every((c) => c.gap_zh?.startsWith("unmapped"))).toBe(true);
    expect(v.column_state).toBe("OFF_RESERVED");
    expect(v.admin_same_grey).toBe(true);
    expect(v.sellable).toBe(0); expect(v.price).toBeNull(); expect(v.purchasable).toBe(false); expect(v.supply_ready).toBe(false);
  });
  it("未知科目/年级具名拒、翻 sellable/开栏目具名拒、getter 零调用", () => {
    const v = buildEducationSelector({ sellable: 1, column_state: "OPEN", countries, systems, supplies: [{ iso: "CN", band: "小学", subject: "魔法", source_zh: "x", freshness_zh: "y", language: "zh" }] });
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("sellable-claimed");
    expect(v.defects).toContain("column-flip-rejected");
    expect(v.defects.some((d) => d.startsWith("unknown-subject"))).toBe(true);
    let calls = 0;
    const dirty = { countries, systems, supplies: [] } as Record<string, unknown>;
    Object.defineProperty(dirty, "sellable", { enumerable: true, get() { calls++; return 0; } });
    expect(buildEducationSelector(dirty).defects).toContain("dirty-input");
    expect(calls).toBe(0);
  });
});
