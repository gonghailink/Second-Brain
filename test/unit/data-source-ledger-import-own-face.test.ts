import { describe, expect, it } from "vitest";
import { importCatalogueCards } from "../../src/lib/data-source-ledger-core";

const good = (file: string, card: Record<string, unknown>) => ({ file, card });
const base = {
  source_id: "alpha-api",
  name: "Alpha",
  licence: "CC BY 4.0 attribution",
  category_primary: "教育科研",
  category_secondary: null,
  geo_code: "GLOBAL",
  level: "dataset",
};

describe("data source ledger import own face (sellable=0)", () => {
  it("clean card imports, sellable=0", () => {
    const r = importCatalogueCards([good("a.json", { ...base })]);
    expect(r.rows).toHaveLength(1);
    expect(r.rows[0]!.name).toBe("Alpha");
    expect(r.rows[0]!.sellable).toBe(0);
    expect(r.reconciliation.cards_imported).toBe(1);
  });

  it("inherited card fields read absent, accessor never invoked", () => {
    let calls = 0;
    const card: Record<string, unknown> = Object.create({
      source_id: "ghost-api",
      name: "Ghost",
      licence: "public domain",
    });
    Object.assign(card, { ...base });
    Object.defineProperty(card, "name", {
      enumerable: true,
      get() { calls++; return "Accessor"; },
    });
    const r = importCatalogueCards([good("a.json", card)]);
    expect(calls).toBe(0);
    expect(r.rows[0]!.source_id).toBe("alpha-api");
    expect(r.rows[0]!.name).toBeNull();
  });

  it("element accessor / hidden element / extra key refused named, getter zero-call", () => {
    let calls = 0;
    const arr: unknown[] = [good("a.json", { ...base })];
    Object.defineProperty(arr, "1", {
      enumerable: true,
      get() { calls++; return good("b.json", { ...base, source_id: "beta-api" }); },
    });
    const r = importCatalogueCards(arr as never);
    expect(calls).toBe(0);
    expect(r.rows).toHaveLength(1);
    expect(r.rejected).toContainEqual({ file: "input_1", reason: "input_not_own_data" });

    const polluted: unknown[] = [good("a.json", { ...base })];
    (polluted as unknown as Record<string, unknown>).extra = 1;
    const r2 = importCatalogueCards(polluted as never);
    expect(r2.rows).toHaveLength(0);
    expect(r2.rejected).toContainEqual({ file: "", reason: "inputs_extra_key" });
    expect(r2.reconciliation.cards_imported).toBe(0);
  });

  it("over-cap list refused whole, not truncated into a partial ledger", () => {
    const many = Array.from({ length: 4097 }, (_, i) =>
      good(`f${i}.json`, { ...base, source_id: `src-${i}` }));
    const r = importCatalogueCards(many);
    expect(r.rows).toHaveLength(0);
    expect(r.rejected).toContainEqual({ file: "", reason: "inputs_over_cap" });
    expect(r.reconciliation.cards_in).toBe(4097);
    expect(r.reconciliation.cards_imported).toBe(0);
  });
});
