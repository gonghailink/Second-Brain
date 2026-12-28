import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  DATA_SOURCE_LEDGER_DDL,
  classifyLicenceFacet,
  importCatalogueCards,
  type CatalogueCardInput,
} from "../../src/lib/data-source-ledger-core";

function loadRealCards(): CatalogueCardInput[] {
  const dir = join(process.cwd(), "executor/semantic");
  const inputs: CatalogueCardInput[] = [];
  for (const file of readdirSync(dir).filter((f) => f.endsWith("catalogue-card.json")).sort()) {
    const parsed = JSON.parse(readFileSync(join(dir, file), "utf8"));
    const cards = Array.isArray(parsed?.cards) ? parsed.cards : [parsed];
    for (const card of cards) inputs.push({ file, card });
  }
  return inputs;
}

describe("数据源源账 D1 (214卡导入复算对平, sellable=0不点火)", () => {
  it("真卡复算: 214卡 → 127源, duplicate 49具名, 零拒绝", () => {
    const r = importCatalogueCards(loadRealCards());
    expect(r.reconciliation).toEqual({
      cards_in: 214,
      cards_imported: 214,
      sources: 127,
      duplicate_source_ids: 49,
      duplicate_extra_cards: 87,
      // 写卡后复算 (CMD001 落字): 213 单卡全分类, 去重后
      // 126/127 源有主类; catalogue-card.json 内嵌 arxiv 卡
      // 补写教育科研/GLOBAL/dataset 后 127/127 全分类.
      classified_sources: 127,
      unclassified_sources: 0,
      category_conflict_sources: 0,
      // duplicate49 冲突具名 (逐卡抽值口径): name 29 / official_gate 13;
      // 逐源清单 18 为卡内全字段原始多值口径, 差 5 为同卡多字段分歧不入行值
      field_conflict_sources: 36,
      official_gate_conflict_sources: 13,
      categories_present: 17,
      // B1-B11 桥后: 113/127 源有档位映射, 14 源 INTERNAL_ONLY/HOLD 具名未映射
      tier_mapped_sources: 113,
      tier_unmapped_sources: 14,
      sellable: 0,
      price: null,
    });
    expect(r.unclassified).toEqual([]);
    expect(r.category_conflicts).toEqual([]);
    const byCat = new Map<string, number>();
    for (const row of r.rows) {
      if (row.category) byCat.set(row.category, (byCat.get(row.category) ?? 0) + 1);
    }
    expect(byCat.get("政府公共")).toBe(73);
    expect(byCat.get("教育科研")).toBe(9);
    expect(byCat.get("经济财政")).toBe(7);
    expect(byCat.get("能源")).toBe(3);
    const eurostat = r.rows.find((row) => row.source_id === "eurostat-dissemination-api")!;
    expect([eurostat.category, eurostat.category_secondary, eurostat.geo_code, eurostat.level])
      .toEqual(["人口社会", "经济财政", "EU", "indicator"]);
    const owid = r.rows.find((row) => row.source_id === "owid-grapher-api")!;
    expect([owid.category, owid.geo_code, owid.level]).toEqual(["能源", "GLOBAL", "indicator"]);
    const arxiv = r.rows.find((row) => row.source_id === "arxiv-api")!;
    expect([arxiv.category, arxiv.category_secondary, arxiv.geo_code, arxiv.level])
      .toEqual(["教育科研", null, "GLOBAL", "dataset"]);
    expect(r.rejected).toEqual([]);
    expect(r.rows).toHaveLength(127);
    expect(r.duplicates).toHaveLength(49);
    for (const d of r.duplicates) {
      expect(d.card_count).toBeGreaterThan(1);
      expect(d.card_files).toHaveLength(d.card_count);
    }
    // provenance preserved: every card file appears exactly once across rows
    const allFiles = r.rows.flatMap((row) => row.card_files);
    expect(allFiles).toHaveLength(214);
    expect(new Set(allFiles).size).toBe(214);
  });

  it("fail-closed: 全行 sellable=0/price=null/三锁未验/档位待定/代理关 (分类已落字不翻闸)", () => {
    const r = importCatalogueCards(loadRealCards());
    for (const row of r.rows) {
      expect(row.sellable).toBe(0);
      expect(row.price).toBeNull();
      expect([row.lock_official, row.lock_cross, row.lock_fetched]).toEqual([
        "unverified", "unverified", "unverified",
      ]);
      expect(row.category).not.toBeNull();
      // B1-B11 bridged categories carry tier id; INTERNAL_ONLY/HOLD null
      expect(row.tier_mapping === null || typeof row.tier_mapping === "string").toBe(true);
      expect(row.agency_resale).toBe(0);
      expect(row.freshness_at).toBeNull();
    }
    // licence facets: conditional-unverified mass stays unverified-side
    const facets = new Map<string, number>();
    for (const row of r.rows) facets.set(row.licence_facet, (facets.get(row.licence_facet) ?? 0) + 1);
    expect((facets.get("conditional_unverified") ?? 0) + (facets.get("unverified") ?? 0))
      .toBe(54);
  });

  it("种植卡不能翻 sellable/价格/锁; 坏 source_id 具名拒绝; 重复取最严许可", () => {
    const r = importCatalogueCards([
      { file: "a.json", card: { source_id: "x-src", licence: "public domain CC0", sellable: 1, price: 99 } },
      { file: "b.json", card: { source_id: "x-src", licence: "conditional per dataset, unverified" } },
      { file: "c.json", card: { licence: "open" } },
      { file: "d.json", card: { source_id: "bad id!" } },
    ]);
    expect(r.rows).toHaveLength(1);
    expect(r.rows[0]!.sellable).toBe(0);
    expect(r.rows[0]!.price).toBeNull();
    expect(r.rows[0]!.licence_facet).toBe("conditional_unverified");
    expect(r.rows[0]!.card_files).toEqual(["a.json", "b.json"]);
    expect(r.duplicates).toEqual([
      { source_id: "x-src", card_count: 2, card_files: ["a.json", "b.json"] },
    ]);
    expect(r.rejected.map((x) => x.file)).toEqual(["c.json", "d.json"]);
    expect(classifyLicenceFacet(undefined)).toBe("unverified");
    expect(classifyLicenceFacet("per-dataset conditional unverified")).toBe("conditional_unverified");
  });

  it("分类种植: 未知类/重复冲突读缺席具名, 干净类照常入账", () => {
    const cls = (primary: string) => ({
      category_primary: primary, category_secondary: null,
      geo_code: "GLOBAL", level: "dataset",
    });
    const r = importCatalogueCards([
      { file: "a.json", card: { source_id: "clean-src", ...cls("能源") } },
      { file: "b.json", card: { source_id: "bad-src", ...cls("军事") } },
      { file: "c.json", card: { source_id: "conflict-src", ...cls("能源") } },
      { file: "d.json", card: { source_id: "conflict-src", ...cls("贸易") } },
    ]);
    const byId = new Map(r.rows.map((row) => [row.source_id, row]));
    expect(byId.get("clean-src")!.category).toBe("能源");
    expect(byId.get("bad-src")!.category).toBeNull();
    expect(byId.get("conflict-src")!.category).toBeNull();
    expect(r.unclassified.map((u) => u.source_id)).toEqual(["bad-src"]);
    expect(r.category_conflicts).toEqual([{
      source_id: "conflict-src", categories: ["能源", "贸易"].sort(),
      card_files: ["c.json", "d.json"],
    }]);
    expect(r.reconciliation.classified_sources).toBe(1);
    expect(byId.get("clean-src")!.tier_mapping).toBe("energy");
    expect(byId.get("bad-src")!.tier_mapping).toBeNull();
    expect(byId.get("conflict-src")!.tier_mapping).toBeNull();
    expect(r.reconciliation.tier_mapped_sources).toBe(1);
    expect(r.reconciliation.tier_unmapped_sources).toBe(2);
    expect(JSON.stringify(r)).not.toContain("�");
  });

  it("field_conflicts: 单卡/同值不入列, name冲突留首值具名, official冲突置null具名, 嵌套door同值不误报", () => {
    const r = importCatalogueCards([
      { file: "a.json", card: { source_id: "single-src", name: "甲", official_gate: "g1" } },
      { file: "b.json", card: { source_id: "same-src", name: "乙", official_gate: "g2" } },
      { file: "c.json", card: { source_id: "same-src", name: "乙", official: { door: "g2" } } },
      { file: "d.json", card: { source_id: "name-src", name: "丙一", official_gate: "g3" } },
      { file: "e.json", card: { source_id: "name-src", name: "丙二", official_gate: "g3" } },
      { file: "f.json", card: { source_id: "gate-src", name: "丁", official_gate: "g4a", endpoint: "e1" } },
      { file: "g.json", card: { source_id: "gate-src", name: "丁", official_gate: "g4b", endpoint: "e2" } },
    ]);
    const byId = new Map(r.rows.map((row) => [row.source_id, row]));
    expect(r.field_conflicts).toEqual([
      { source_id: "gate-src", field: "official_gate", values: ["g4a", "g4b"], card_files: ["f.json", "g.json"] },
      { source_id: "gate-src", field: "api_gate", values: ["e1", "e2"], card_files: ["f.json", "g.json"] },
      { source_id: "name-src", field: "name", values: ["丙一", "丙二"], card_files: ["d.json", "e.json"] },
    ]);
    expect(byId.get("name-src")!.name).toBe("丙一");
    expect(byId.get("gate-src")!.official_gate).toBeNull();
    expect(byId.get("gate-src")!.api_gate).toBeNull();
    expect(byId.get("same-src")!.official_gate).toBe("g2");
    expect(r.reconciliation.field_conflict_sources).toBe(2);
    expect(r.reconciliation.official_gate_conflict_sources).toBe(1);
    expect(r.reconciliation.sellable).toBe(0);
  });

  it("真卡 field_conflicts 对版: name 29 / official 13 / api 0, official冲突行全null", () => {
    const r = importCatalogueCards(loadRealCards());
    const count = (f: string) => r.field_conflicts.filter((c) => c.field === f).length;
    expect(count("name")).toBe(29);
    expect(count("official_gate")).toBe(13);
    expect(count("api_gate")).toBe(0);
    const byId = new Map(r.rows.map((row) => [row.source_id, row]));
    for (const c of r.field_conflicts.filter((x) => x.field === "official_gate")) {
      expect(byId.get(c.source_id)!.official_gate).toBeNull();
      expect(c.values.length).toBeGreaterThan(1);
    }
  });

  it("DDL: 源账表 sellable CHECK=0, 主键 source_id, 分类索引", () => {
    expect(DATA_SOURCE_LEDGER_DDL).toContain("CREATE TABLE IF NOT EXISTS data_source_ledger");
    expect(DATA_SOURCE_LEDGER_DDL).toContain("source_id TEXT PRIMARY KEY");
    expect(DATA_SOURCE_LEDGER_DDL).toContain("CHECK (sellable = 0)");
    expect(DATA_SOURCE_LEDGER_DDL).toContain("lock_official");
    expect(DATA_SOURCE_LEDGER_DDL).toContain("tier_mapping");
  });
});
