// Pricing master draft registry (2026-12-24 merge: membership
// four-tier annual draft + data-pack single-buy v2 competitor-aligned
// draft). Registration only: candidate bands, NOT final prices.
// price stays null, sellable=0, transactions=0. Amount final ruling,
// payment construction timing and commercial resale price are reserved
// to the helmsman; team sets amounts from data and reports.
// Source doc: docs/pricing-master-2026-12-24.md
export const PRICING_MASTER = {
  registered_on: "2026-12-24",
  state: "final_ruling_draft",
  price: null,
  purchasable: false,
  sellable: 0,
  transactions: 0,
  annual_months_paid: 10,
  annual_months_used: 12,
  big_factory_annual_stack_usd_monthly: { low: 38.91, high: 44.24 },
  big_factory_monthly_stack_ceiling_usd: 52.73,
  first_hand_checks: 8,
  fully_closed: "0/4",
  tiers: [
    { tier: "free", monthly_anchor: { low: 0, high: 0 }, annual_candidate: { low: 0, high: 0 }, price: null },
    { tier: "entry", monthly_anchor: { low: 10, high: 15 }, annual_candidate: { low: 100, high: 120 }, price: null },
    { tier: "medium", monthly_anchor: { low: 20, high: 30 }, annual_candidate: { low: 200, high: 250 }, price: null },
    { tier: "advanced", monthly_anchor: { low: 50, high: 60 }, annual_candidate: { low: 500, high: 550 }, price: null },
  ],
  data_packs_usd_monthly_non_member: [
    { pack: "single_source_micro", low: 3, high: 5, mid: 4, price: null },
    { pack: "standard_category", low: 9, high: 15, mid: 12, price: null },
    { pack: "hot_category", low: 19, high: 29, mid: 24, price: null },
    { pack: "deep_api_personal", low: 39, high: 59, mid: 49, price: null },
    { pack: "resale_commercial", low: 99, high: 199, mid: null, price: null },
  ],
  member_addon_coefficient: { low: 0.4, high: 0.5 },
  bundle_discount: { packs_3: 0.2, packs_5: 0.25 },
  region_coefficient_emerging: { low: 0.5, high: 0.7 },
  platform_share: { low: 0.6, high: 0.7 },
  trial_days: 7,
} as const;

export function planPricingMaster() {
  return { ok: true as const, ...PRICING_MASTER };
}
