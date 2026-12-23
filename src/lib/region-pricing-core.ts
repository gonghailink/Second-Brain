// Region pricing tiers (掌舵人 2026-12-23: 按发达国家收入水平定
// 不同国家用户费用). Mechanism only: developed countries are the
// baseline (coefficient 1), lower income levels step down by a
// RELATIVE coefficient. Coefficients are placeholders for the
// team data-backed pricing decision — price stays null and nothing
// is purchasable until 掌舵人 opens payment. Region is decided by
// billing country (payment method country), never IP alone, so a
// VPN cannot arbitrage a cheaper tier. Unknown country is never
// guessed into a tier: it returns needs_classification.
export const REGION_PRICING_TIERS = [
  { tier: "developed", label_zh: "发达国家", relative_coefficient: 1 },
  { tier: "upper_middle", label_zh: "中等偏上收入", relative_coefficient: 0.6 },
  { tier: "lower_middle", label_zh: "中等偏下收入", relative_coefficient: 0.35 },
  { tier: "low", label_zh: "低收入", relative_coefficient: 0.2 },
] as const;

export type RegionPricingTier = (typeof REGION_PRICING_TIERS)[number]["tier"];

// Seed classification by income level (World-Bank-style grouping);
// expand as users arrive. Absence means unclassified, not developed.
const COUNTRY_TIER: Record<string, RegionPricingTier> = {};
for (const c of ["US","GB","DE","FR","JP","AU","CA","CH","NL","SE","NO","DK","FI","AT","BE","IE","NZ","SG","KR","ES","IT","PT","IL","AE","QA","KW"])
  COUNTRY_TIER[c] = "developed";
for (const c of ["CN","BR","MX","TR","MY","TH","AR","CL","CO","PE","ZA","PL","RO","BG","RS","KZ"])
  COUNTRY_TIER[c] = "upper_middle";
for (const c of ["IN","ID","VN","PH","EG","NG","KE","PK","BD","UA","MA","TN","LK","MM","KH","GH","CI","UZ"])
  COUNTRY_TIER[c] = "lower_middle";
for (const c of ["ET","AF","YE","SO","MZ","MG","NE","ML","BF","TD","MW","UG","RW","NP"])
  COUNTRY_TIER[c] = "low";

export function planRegionPricing(input: { country: unknown }) {
  const raw = input.country;
  if (typeof raw !== "string") {
    return { ok: false as const, reason: "invalid_country", price: null, purchasable: false };
  }
  const country = raw.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(country)) {
    return { ok: false as const, reason: "invalid_country", price: null, purchasable: false };
  }
  const selected = COUNTRY_TIER[country] ?? null;
  return {
    ok: true as const,
    country,
    selected_tier: selected,
    needs_classification: selected === null,
    pricing_basis: "income_level",
    baseline_tier: "developed" as const,
    region_basis: "billing_country",
    ip_alone_sufficient: false,
    tiers: REGION_PRICING_TIERS.map((t) => ({
      ...t,
      selected: t.tier === selected,
      price: null,
      purchasable: false,
    })),
    state: "price_pending" as const,
    price: null,
    purchasable: false,
  };
}
