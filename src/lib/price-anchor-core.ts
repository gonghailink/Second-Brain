// Developed-country price anchor band (掌舵人 2026-12-23: 按发达
// 国家收入水平定的价格来收; 他们根本就不在乎这二三十美刀).
// Mechanism only: the developed-country baseline anchor is a
// candidate band of USD 20-30/month — generous 1G capacity at a
// price developed-country users do not feel. This is an ANCHOR,
// not a final price: price stays null, nothing purchasable/sellable (sellable=0) until
// 掌舵人 opens payment and the team sets amounts from data.
// Lower income tiers step down from the band by the region-pricing
// relative coefficient; region basis is billing country, never IP
// alone, so a VPN cannot arbitrage a cheaper tier.
import { REGION_PRICING_TIERS } from "./region-pricing-core";
import { PRICE_FEEL_ANNUAL } from "./price-feel-core";

export const DEVELOPED_ANCHOR_BAND_USD_MONTHLY = { low: 20, high: 30, mid: 25 } as const;

// Entry tier anchor (2026-12-24 入门锚补: four-tier ladder had
// only medium/advanced anchors). Entry = 300M storage, self-chosen
// 1 data source, IoT 2 devices, no group — half the medium band.
// Candidate USD 10-15/month, anchor only: price stays null,
// nothing purchasable/sellable (sellable=0) until the team sets amounts from data.
export const ENTRY_ANCHOR_BAND_USD_MONTHLY = { low: 10, high: 15, mid: 12.5 } as const;
export const ENTRY_INCLUDES = ["storage_300m", "one_data_source", "iot_2_devices"] as const;

// Advanced tier anchor (掌舵人 2026-12-23: 如果我们的高级功能加上去，
// 收五六十美刀都很正常; 高级用户有数据接口和万物互联, 想要强大的
// 数据支援就需要开通数据功能). Candidate band USD 50-60/month,
// anchor only: price stays null, nothing purchasable/sellable (sellable=0).
export const ADVANCED_ANCHOR_BAND_USD_MONTHLY = { low: 50, high: 60, mid: 55 } as const;
export const ADVANCED_INCLUDES = ["data_interface", "iot", "advanced_switches"] as const;

function band(coefficient: number, base: { low: number; high: number } = DEVELOPED_ANCHOR_BAND_USD_MONTHLY) {
  return { low: base.low * coefficient, high: base.high * coefficient };
}
function annualAnchor(base: { low: number; high: number }) {
  const anchorLow = base.low * PRICE_FEEL_ANNUAL.anchor_months;
  const anchorHigh = base.high * PRICE_FEEL_ANNUAL.anchor_months;
  const candidateLow = base.low * PRICE_FEEL_ANNUAL.months_paid;
  const candidateHigh = base.high * PRICE_FEEL_ANNUAL.months_paid;
  return { anchor_low: anchorLow, anchor_high: anchorHigh, candidate_low: candidateLow, candidate_high: candidateHigh, saving_low: anchorLow - candidateLow, saving_high: anchorHigh - candidateHigh };
}
function tiersFor(base: { low: number; high: number }) {
  return REGION_PRICING_TIERS.map((t) => ({
    tier: t.tier, label_zh: t.label_zh, relative_coefficient: t.relative_coefficient,
    candidate_band_usd_monthly: band(t.relative_coefficient, base), price: null, purchasable: false, sellable: 0 as const,
  }));
}

export function planPriceAnchor() {
  return {
    ok: true as const,
    state: "price_pending" as const,
    currency: "USD" as const,
    baseline_tier: "developed" as const,
    anchor_band_usd_monthly: { ...DEVELOPED_ANCHOR_BAND_USD_MONTHLY },
    anchor_is_final_price: false,
    pricing_basis: "developed_country_income",
    region_basis: "billing_country",
    ip_alone_sufficient: false,
    annual_anchor_usd: annualAnchor(DEVELOPED_ANCHOR_BAND_USD_MONTHLY),
    tiers: tiersFor(DEVELOPED_ANCHOR_BAND_USD_MONTHLY),
    entry_anchor_band_usd_monthly: { ...ENTRY_ANCHOR_BAND_USD_MONTHLY },
    entry_includes: [...ENTRY_INCLUDES],
    entry_annual_anchor_usd: annualAnchor(ENTRY_ANCHOR_BAND_USD_MONTHLY),
    entry_tiers: tiersFor(ENTRY_ANCHOR_BAND_USD_MONTHLY),
    advanced_anchor_band_usd_monthly: { ...ADVANCED_ANCHOR_BAND_USD_MONTHLY },
    advanced_includes: [...ADVANCED_INCLUDES],
    advanced_annual_anchor_usd: annualAnchor(ADVANCED_ANCHOR_BAND_USD_MONTHLY),
    advanced_tiers: tiersFor(ADVANCED_ANCHOR_BAND_USD_MONTHLY),
    price: null,
    purchasable: false,
    sellable: 0 as const,
  };
}
