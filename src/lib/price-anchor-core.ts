// Developed-country price anchor band (掌舵人 2026-12-23: 按发达
// 国家收入水平定的价格来收; 他们根本就不在乎这二三十美刀).
// Mechanism only: the developed-country baseline anchor is a
// candidate band of USD 20-30/month — generous 1G capacity at a
// price developed-country users do not feel. This is an ANCHOR,
// not a final price: price stays null, nothing purchasable until
// 掌舵人 opens payment and the team sets amounts from data.
// Lower income tiers step down from the band by the region-pricing
// relative coefficient; region basis is billing country, never IP
// alone, so a VPN cannot arbitrage a cheaper tier.
import { REGION_PRICING_TIERS } from "./region-pricing-core";
import { PRICE_FEEL_ANNUAL } from "./price-feel-core";

export const DEVELOPED_ANCHOR_BAND_USD_MONTHLY = { low: 20, high: 30, mid: 25 } as const;

function band(coefficient: number) {
  return {
    low: DEVELOPED_ANCHOR_BAND_USD_MONTHLY.low * coefficient,
    high: DEVELOPED_ANCHOR_BAND_USD_MONTHLY.high * coefficient,
  };
}

export function planPriceAnchor() {
  const { low, high } = DEVELOPED_ANCHOR_BAND_USD_MONTHLY;
  const anchorLow = low * PRICE_FEEL_ANNUAL.anchor_months;
  const anchorHigh = high * PRICE_FEEL_ANNUAL.anchor_months;
  const candidateLow = low * PRICE_FEEL_ANNUAL.months_paid;
  const candidateHigh = high * PRICE_FEEL_ANNUAL.months_paid;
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
    annual_anchor_usd: {
      anchor_low: anchorLow,
      anchor_high: anchorHigh,
      candidate_low: candidateLow,
      candidate_high: candidateHigh,
      saving_low: anchorLow - candidateLow,
      saving_high: anchorHigh - candidateHigh,
    },
    tiers: REGION_PRICING_TIERS.map((t) => ({
      tier: t.tier,
      label_zh: t.label_zh,
      relative_coefficient: t.relative_coefficient,
      candidate_band_usd_monthly: band(t.relative_coefficient),
      price: null,
      purchasable: false,
    })),
    price: null,
    purchasable: false,
  };
}
