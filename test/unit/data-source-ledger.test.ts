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
      sellable: 0,
      price: null,
    });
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

  it("fail-closed: 全行 sellable=0/price=null/三锁未验/分类档位待定/代理关", () => {
    const r = importCatalogueCards(loadRealCards());
    for (const row of r.rows) {
      expect(row.sellable).toBe(0);
      expect(row.price).toBeNull();
      expect([row.lock_official, row.lock_cross, row.lock_fetched]).toEqual([
        "unverified", "unverified", "unverified",
      ]);
      expect(row.category).toBeNull();
      expect(row.tier_mapping).toBeNull();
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

  it("DDL: 源账表 sellable CHECK=0, 主键 source_id, 分类索引", () => {
    expect(DATA_SOURCE_LEDGER_DDL).toContain("CREATE TABLE IF NOT EXISTS data_source_ledger");
    expect(DATA_SOURCE_LEDGER_DDL).toContain("source_id TEXT PRIMARY KEY");
    expect(DATA_SOURCE_LEDGER_DDL).toContain("CHECK (sellable = 0)");
    expect(DATA_SOURCE_LEDGER_DDL).toContain("lock_official");
    expect(DATA_SOURCE_LEDGER_DDL).toContain("tier_mapping");
  });
});
