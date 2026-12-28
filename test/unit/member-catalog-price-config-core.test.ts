import { describe, expect, it } from "vitest";
import {
  DEFAULT_CATALOG_PRICE_CONFIG,
  planCatalogPriceFace,
  repriceCatalog,
  validateCatalogPriceConfig,
} from "../../src/lib/member-catalog-price-config-core";

describe("member catalog price config", () => {
  it("default catalog is $0/$15/$35/$70 with gates pinned", () => {
    const face = planCatalogPriceFace();
    expect(face.config_valid).toBe(true);
    if (!face.config_valid) return;
    expect(face.rows.map((r) => r.catalog_monthly_usd)).toEqual([0, 15, 35, 70]);
    expect(face.sellable).toBe(0);
    expect(face.price).toBeNull();
    expect(face.purchasable).toBe(false);
    expect(face.charging).toBe(false);
    expect(face.rows.every((r) => r.price === null && r.purchasable === false)).toBe(true);
  });

  it("repricing edits config only, gates stay pinned", () => {
    const out = repriceCatalog(DEFAULT_CATALOG_PRICE_CONFIG, { entry: 1800 });
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.config.monthly_cents.entry).toBe(1800);
    expect(out.config.sellable).toBe(0);
    expect(out.config.charging).toBe(false);
    expect(DEFAULT_CATALOG_PRICE_CONFIG.monthly_cents.entry).toBe(1500);
  });

  it("inversion and gate flips fail closed", () => {
    expect(repriceCatalog(DEFAULT_CATALOG_PRICE_CONFIG, { advanced: 100 }).ok).toBe(false);
    const tampered = { ...DEFAULT_CATALOG_PRICE_CONFIG, sellable: 1 as never };
    expect(validateCatalogPriceConfig(tampered).ok).toBe(false);
    const face = planCatalogPriceFace(tampered);
    expect(face.config_valid).toBe(false);
    expect(face.rows).toEqual([]);
  });
});
