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

// Coefficients are admin-settable in flexible pricing
// (region_coefficient, 掌舵人 2026-12-23 数值不写死): this face
// accepts that configured map and must never keep showing the
// hardcoded defaults after an admin change. Same gate as the
// flexible-pricing core: exact four tiers, hundredth precision,
// (0,2], non-increasing along tier order (equal allowed). Bad
// config fails closed with no stale numbers exposed.
const isHundredth = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) &&
  Math.abs(v * 100 - Math.round(v * 100)) < 1e-9;

function resolveCoefficients(input: unknown):
  | { ok: true; source: "default" | "configured"; values: Record<string, number> }
  | { ok: false } {
  if (input === undefined) {
    return {
      ok: true, source: "default",
      values: Object.fromEntries(REGION_PRICING_TIERS.map((t) => [t.tier, t.relative_coefficient])),
    };
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) return { ok: false };
  const keys = Object.keys(input as Record<string, unknown>);
  if (keys.length !== REGION_PRICING_TIERS.length) return { ok: false };
  const values: Record<string, number> = {};
  let prev: number | null = null;
  for (const t of REGION_PRICING_TIERS) {
    if (!Object.prototype.hasOwnProperty.call(input, t.tier)) return { ok: false };
    const v = (input as Record<string, unknown>)[t.tier];
    if (!isHundredth(v) || !(v > 0) || v > 2) return { ok: false };
    if (prev !== null && v > prev) return { ok: false };
    prev = v;
    values[t.tier] = v;
  }
  return { ok: true, source: "configured", values };
}

export function planRegionPricing(input: { country: unknown; coefficients?: unknown }) {
  const raw = input?.country;
  // ASCII alpha-2 only, checked BEFORE uppercasing:
  // "ß".toUpperCase() === "SS" and "ﬀ" === "FF", so one typed
  // character forged a billing-country identity (and whatever
  // region tier that code carries) never actually entered.
  if (typeof raw !== "string" || raw.length > 8 || !/^[A-Za-z]{2}$/.test(raw.trim())) {
    return { ok: false as const, reason: "invalid_country", price: null, purchasable: false, sellable: 0 as const };
  }
  const country = raw.trim().toUpperCase();
  const coeff = resolveCoefficients(input?.coefficients);
  if (!coeff.ok) {
    return { ok: false as const, reason: "region_coefficient_invalid", price: null, purchasable: false, sellable: 0 as const };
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
    coefficient_source: coeff.source,
    tiers: REGION_PRICING_TIERS.map((t) => ({
      tier: t.tier,
      label_zh: t.label_zh,
      relative_coefficient: coeff.values[t.tier],
      selected: t.tier === selected,
      price: null,
      purchasable: false,
      sellable: 0 as const,
    })),
    state: "price_pending" as const,
    price: null,
    purchasable: false,
    sellable: 0 as const,
  };
}
