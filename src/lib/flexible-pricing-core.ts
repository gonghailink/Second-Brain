// Flexible pricing (掌舵人 2026-12-23 16:16: 价格在衍生会员系统
// 里面灵活设置). Prices are NOT hardcoded: admin sets four-tier
// monthly prices, data-pack prices, term discount (months paid)
// and region coefficients in the backend; every change is audited
// (who/when/old/new/reason) and bumps config version. Default is
// price=null everywhere = not on sale, sellable=0; setting a price
// alone never opens payment (purchasable stays false until payment
// opening, a reserved decision). Old users keep their locked price
// for 2 renewal cycles, then rises cap at +10% per cycle.
import { REGION_PRICING_TIERS } from "./region-pricing-core";

export type FlexTier = "free" | "entry" | "medium" | "advanced";
export type FlexTerm = "monthly" | "quarterly" | "semiannual" | "annual";

export interface PriceAuditEntry {
  seq: number;
  actor: string;
  field: string;
  old_value: number | null;
  new_value: number | null;
  at: string;
  reason: string;
}

export interface FlexiblePricingConfig {
  version: number;
  tier_monthly_cents: Record<FlexTier, number | null>;
  data_pack_monthly_cents: Record<string, number | null>;
  term_months_paid: Record<FlexTerm, number | null>;
  region_coefficient: Record<string, number>;
  audit: PriceAuditEntry[];
  sellable: 0;
}

export function defaultFlexiblePricing(): FlexiblePricingConfig {
  return {
    version: 0,
    tier_monthly_cents: { free: 0, entry: null, medium: null, advanced: null },
    data_pack_monthly_cents: {},
    term_months_paid: { monthly: 1, quarterly: null, semiannual: null, annual: 10 },
    region_coefficient: Object.fromEntries(
      REGION_PRICING_TIERS.map((t) => [t.tier, t.relative_coefficient]),
    ),
    audit: [],
    sellable: 0,
  };
}

const TIERS = ["free", "entry", "medium", "advanced"];
const TERMS = ["monthly", "quarterly", "semiannual", "annual"];
const TERM_MONTHS: Record<FlexTerm, number> = { monthly: 1, quarterly: 3, semiannual: 6, annual: 12 };

// Config integrity: a tampered/stale stored config must never quote.
// version must equal audit length, audit seq continuous, sellable
// pinned 0, free tier pinned 0, prices null or positive integer
// cents, term months-paid within the term length (monthly fixed 1),
// region coefficients in (0,2], audit entries fully attributed.
export function validateFlexiblePricingConfig(
  config: FlexiblePricingConfig,
): { ok: true } | { ok: false; reason: string } {
  const bad = (reason: string) => ({ ok: false as const, reason });
  if (!config || typeof config !== "object") return bad("config_missing");
  if (config.sellable !== 0) return bad("sellable_not_zero");
  if (!Array.isArray(config.audit) || config.version !== config.audit.length) return bad("version_audit_mismatch");
  for (let i = 0; i < config.audit.length; i++) {
    const a = config.audit[i];
    if (a.seq !== i + 1 || !a.actor || !a.field || !a.at || !a.reason) return bad("audit_entry_invalid");
  }
  if (config.tier_monthly_cents?.free !== 0) return bad("free_tier_not_zero");
  for (const t of TIERS.filter((x) => x !== "free")) {
    const v = config.tier_monthly_cents?.[t as FlexTier];
    if (v !== null && (!Number.isInteger(v) || (v as number) <= 0)) return bad("tier_price_invalid");
  }
  for (const v of Object.values(config.data_pack_monthly_cents ?? {})) {
    if (v !== null && (!Number.isInteger(v) || (v as number) <= 0)) return bad("pack_price_invalid");
  }
  for (const term of TERMS) {
    const v = config.term_months_paid?.[term as FlexTerm];
    if (v !== null && (!(v > 0) || v > TERM_MONTHS[term as FlexTerm])) return bad("term_discount_invalid");
  }
  if (config.term_months_paid?.monthly !== 1) return bad("monthly_not_one");
  for (const v of Object.values(config.region_coefficient ?? {})) {
    if (!(v > 0) || v > 2) return bad("region_coefficient_invalid");
  }
  return { ok: true };
}

export function adminSetPrice(
  config: FlexiblePricingConfig,
  input: {
    actor_is_admin: boolean;
    actor: string;
    field: string;
    price_cents: number | null;
    at: string;
    reason: string;
  },
): { ok: true; config: FlexiblePricingConfig } | { ok: false; reason: string } {
  if (!input.actor_is_admin) return { ok: false, reason: "admin_only" };
  if (!input.actor?.trim() || !input.reason?.trim() || !input.at?.trim()) return { ok: false, reason: "audit_attribution_required" };
  const [kind, key] = input.field.split(":");
  const v = input.price_cents;
  const next: FlexiblePricingConfig = JSON.parse(JSON.stringify(config));
  let old: number | null;
  if (kind === "tier" && TIERS.includes(key)) {
    if (key === "free") return { ok: false, reason: "free_tier_fixed_zero" };
    if (v !== null && (!Number.isInteger(v) || v <= 0)) return { ok: false, reason: "invalid_price" };
    old = next.tier_monthly_cents[key as FlexTier];
    next.tier_monthly_cents[key as FlexTier] = v;
  } else if (kind === "pack" && /^[a-z0-9_-]+$/.test(key ?? "")) {
    if (v !== null && (!Number.isInteger(v) || v <= 0)) return { ok: false, reason: "invalid_price" };
    old = next.data_pack_monthly_cents[key] ?? null;
    next.data_pack_monthly_cents[key] = v;
  } else if (kind === "term" && key?.endsWith("_months_paid") && TERMS.includes(key.slice(0, -12))) {
    const term = key.slice(0, -12) as FlexTerm;
    if (v !== null && (!(v > 0) || v > TERM_MONTHS[term])) return { ok: false, reason: "invalid_term_discount" };
    if (term === "monthly" && v !== 1) return { ok: false, reason: "monthly_fixed_one" };
    old = next.term_months_paid[term];
    next.term_months_paid[term] = v;
  } else if (kind === "region" && key in next.region_coefficient) {
    if (v === null || !(v > 0) || v > 2) return { ok: false, reason: "invalid_coefficient" };
    old = next.region_coefficient[key];
    next.region_coefficient[key] = v;
  } else {
    return { ok: false, reason: "unknown_field" };
  }
  next.version += 1;
  next.audit.push({
    seq: next.audit.length + 1,
    actor: input.actor,
    field: input.field,
    old_value: old,
    new_value: v,
    at: input.at,
    reason: input.reason,
  });
  return { ok: true, config: next };
}

export function quoteFlexiblePrice(
  config: FlexiblePricingConfig,
  input: { tier: FlexTier; term: FlexTerm; region_tier: string; data_packs: string[] },
) {
  if (!validateFlexiblePricingConfig(config).ok) {
    return { price_cents: null, purchasable: false, reason: "config_invalid", config_version: config?.version ?? null, breakdown: null };
  }
  const distinctPacks = [...new Set(input.data_packs)];
  const tierCents = config.tier_monthly_cents[input.tier];
  const monthsPaid = config.term_months_paid[input.term];
  const coeff = config.region_coefficient[input.region_tier];
  let packCents = 0;
  for (const p of distinctPacks) {
    const pc = config.data_pack_monthly_cents[p];
    if (pc === null || pc === undefined) {
      return { price_cents: null, purchasable: false, reason: "pack_price_pending", config_version: config.version, breakdown: null };
    }
    packCents += pc;
  }
  if (tierCents === null || monthsPaid === null || coeff === undefined) {
    return { price_cents: null, purchasable: false, reason: "price_pending", config_version: config.version, breakdown: null };
  }
  return {
    price_cents: Math.round((tierCents + packCents) * monthsPaid * coeff),
    // Pricing alone never opens payment; opening is reserved.
    purchasable: false,
    reason: "payment_not_opened",
    config_version: config.version,
    breakdown: {
      tier_monthly_cents: tierCents,
      packs_monthly_cents: packCents,
      distinct_packs: distinctPacks,
      months_paid: monthsPaid,
      region_coefficient: coeff,
    },
  };
}

// Old-user price lock: locked for 2 renewal cycles, afterwards the
// renewal price may rise at most +10% per cycle toward current.
export function resolveRenewalPrice(input: {
  locked_cents: number;
  current_cents: number;
  cycles_since_lock: number;
}): number {
  if (input.cycles_since_lock <= 2) return Math.min(input.locked_cents, input.current_cents);
  const cap = Math.round(input.locked_cents * Math.pow(1.1, input.cycles_since_lock - 2));
  return Math.min(input.current_cents, cap);
}
