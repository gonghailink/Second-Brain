// Member catalog price config (目录价配置正本, 影子对账偏差2:
// 影子面无目录价表). Four tiers $0/$15/$35/$70 live in ONE
// config object — flexible, never hard-coded into faces:
// repricing edits config only, no code change, no release.
// Catalog price is display/config truth only: sellable=0,
// price=null, purchasable=false, charging=false stay pinned
// until 掌舵人 opens charging (reserved). Setting catalog
// values alone never makes anything purchasable.
export type CatalogTierName = "free" | "entry" | "medium" | "advanced";

export interface CatalogPriceConfig {
  currency: "USD";
  // Monthly catalog price in cents per tier. Config-driven.
  monthly_cents: Record<CatalogTierName, number>;
  sellable: 0;
  price: null;
  purchasable: false;
  charging: false;
}

export const DEFAULT_CATALOG_PRICE_CONFIG: CatalogPriceConfig = {
  currency: "USD",
  monthly_cents: { free: 0, entry: 1500, medium: 3500, advanced: 7000 },
  sellable: 0,
  price: null,
  purchasable: false,
  charging: false,
};

const TIER_ORDER: CatalogTierName[] = ["free", "entry", "medium", "advanced"];
const LABEL_ZH: Record<CatalogTierName, string> = {
  free: "免费档",
  entry: "入门档",
  medium: "中级档",
  advanced: "高级档",
};

export function validateCatalogPriceConfig(
  config: CatalogPriceConfig,
): { ok: true } | { ok: false; reason: string } {
  if (config.currency !== "USD") return { ok: false, reason: "currency_not_usd" };
  if (config.sellable !== 0) return { ok: false, reason: "sellable_not_zero" };
  if (config.price !== null) return { ok: false, reason: "price_not_null" };
  if (config.purchasable !== false) return { ok: false, reason: "purchasable_not_false" };
  if (config.charging !== false) return { ok: false, reason: "charging_not_false" };
  let prev = -1;
  for (const tier of TIER_ORDER) {
    const cents = config.monthly_cents?.[tier];
    if (!Number.isSafeInteger(cents) || cents < 0) {
      return { ok: false, reason: `invalid_cents_${tier}` };
    }
    if (cents < prev) return { ok: false, reason: `price_inversion_${tier}` };
    prev = cents;
  }
  if (config.monthly_cents.free !== 0) return { ok: false, reason: "free_not_zero" };
  return { ok: true };
}

// Reprice = config edit only. Returns a new config; the pinned
// gates cannot be flipped through this path.
export function repriceCatalog(
  config: CatalogPriceConfig,
  patch: Partial<Record<CatalogTierName, number>>,
): { ok: true; config: CatalogPriceConfig } | { ok: false; reason: string } {
  const next: CatalogPriceConfig = {
    ...config,
    monthly_cents: { ...config.monthly_cents, ...patch },
    sellable: 0,
    price: null,
    purchasable: false,
    charging: false,
  };
  const verdict = validateCatalogPriceConfig(next);
  return verdict.ok ? { ok: true, config: next } : verdict;
}

export function planCatalogPriceFace(
  config: CatalogPriceConfig = DEFAULT_CATALOG_PRICE_CONFIG,
) {
  const verdict = validateCatalogPriceConfig(config);
  if (!verdict.ok) {
    // Fail closed: tampered/invalid config shows no fake prices.
    return {
      config_valid: false as const,
      config_invalid_reason: verdict.reason,
      rows: [] as const,
      sellable: 0 as const,
      price: null,
      purchasable: false as const,
      charging: false as const,
    };
  }
  return {
    config_valid: true as const,
    currency: config.currency,
    rows: TIER_ORDER.map((tier) => ({
      tier,
      label_zh: LABEL_ZH[tier],
      catalog_monthly_cents: config.monthly_cents[tier],
      catalog_monthly_usd: config.monthly_cents[tier] / 100,
      // Catalog display only — not a chargeable price.
      price: null,
      sellable: 0 as const,
      purchasable: false as const,
    })),
    sellable: 0 as const,
    price: null,
    purchasable: false as const,
    charging: false as const,
  };
}
