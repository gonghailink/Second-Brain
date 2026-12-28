// Billing period discount ladder (掌舵人 2026-12-23: 年付就是先收
// 未来钱, 还有三个月付和半年付; 最基础的一个月付). Four
// periods — monthly / quarterly / semiannual / annual — longer
// period, cheaper per month, users walk themselves to annual:
// future money collected now, person rooted. Annual anchor is
// the settled pay-10-use-12 (PRICE_FEEL_ANNUAL single source);
// quarterly/semiannual discount rates are CANDIDATES only
// (LIUDI081: 折扣率待定价时一并定), relative units, no money
// numbers. price stays null, sellable stays 0, nothing purchasable
// until 掌舵人 opens payment and sets final rates.
import { PRICE_FEEL_ANNUAL } from "./price-feel-core";

export const BILLING_PERIODS = [
  { period: "monthly", label_zh: "月付", months_granted: 1, months_paid: 1 },
  { period: "quarterly", label_zh: "三个月付", months_granted: 3, months_paid: 2.85 },
  { period: "semiannual", label_zh: "半年付", months_granted: 6, months_paid: 5.4 },
  {
    period: "annual",
    label_zh: "年付",
    months_granted: PRICE_FEEL_ANNUAL.months_granted,
    months_paid: PRICE_FEEL_ANNUAL.months_paid,
  },
] as const;

const round4 = (n: number) => Math.round(n * 10000) / 10000;

export function planBillingPeriodLadder() {
  return {
    ok: true as const,
    state: "price_pending" as const,
    discount_rates_final: false,
    prepaid_future_money: true,
    cash_collected_upfront: true,
    auto_renew: false,
    price_locked_during_term: true,
    periods: BILLING_PERIODS.map((p) => ({
      period: p.period,
      label_zh: p.label_zh,
      months_granted: p.months_granted,
      months_paid: p.months_paid,
      saving_months: round4(p.months_granted - p.months_paid),
      discount_rate: round4(1 - p.months_paid / p.months_granted),
      effective_monthly_factor: round4(p.months_paid / p.months_granted),
      recommended: p.period === "annual",
      price: null,
      sellable: 0 as const,
      purchasable: false,
    })),
    price: null,
    sellable: 0 as const,
    purchasable: false,
  };
}

// Strict validation (fail-closed): a ladder payload is accepted
// only if it matches the canonical plan field-for-field — exact
// key sets (no extra/missing keys), exact types (no coercion:
// 0/false/"null" never pass as price), period order and derived
// saving/discount/factor recomputed from BILLING_PERIODS, longer
// period strictly cheaper per month, annual the only recommended
// row. price must stay null and sellable 0 at top level and on
// every period, and nothing is purchasable, until 掌舵人 opens payment and sets
// final rates; any drift throws instead of being repaired.
function bad(): never {
  throw new Error("bad_billing_period_ladder_input");
}

function exactKeys(rec: Record<string, unknown>, keys: readonly string[]) {
  const got = Object.keys(rec);
  if (got.length !== keys.length) bad();
  for (const k of keys) if (!Object.prototype.hasOwnProperty.call(rec, k)) bad();
}

const TOP_KEYS = [
  "ok", "state", "discount_rates_final", "prepaid_future_money",
  "cash_collected_upfront", "auto_renew", "price_locked_during_term",
  "periods", "price", "sellable", "purchasable",
] as const;

const PERIOD_KEYS = [
  "period", "label_zh", "months_granted", "months_paid",
  "saving_months", "discount_rate", "effective_monthly_factor",
  "recommended", "price", "sellable", "purchasable",
] as const;

export function validateBillingPeriodLadder(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input)) bad();
  const rec = input as Record<string, unknown>;
  exactKeys(rec, TOP_KEYS);
  if (rec.ok !== true) bad();
  if (rec.state !== "price_pending") bad();
  if (rec.discount_rates_final !== false) bad();
  if (rec.prepaid_future_money !== true) bad();
  if (rec.cash_collected_upfront !== true) bad();
  if (rec.auto_renew !== false) bad();
  if (rec.price_locked_during_term !== true) bad();
  if (rec.price !== null) bad();
  if (rec.sellable !== 0) bad();
  if (rec.purchasable !== false) bad();
  if (!Array.isArray(rec.periods) || rec.periods.length !== BILLING_PERIODS.length) bad();
  let prevFactor = Number.POSITIVE_INFINITY;
  rec.periods.forEach((row: unknown, i: number) => {
    if (!row || typeof row !== "object" || Array.isArray(row)) bad();
    const p = row as Record<string, unknown>;
    exactKeys(p, PERIOD_KEYS);
    const want = BILLING_PERIODS[i];
    if (p.period !== want.period) bad();
    if (p.label_zh !== want.label_zh) bad();
    if (p.months_granted !== want.months_granted) bad();
    if (p.months_paid !== want.months_paid) bad();
    if (p.saving_months !== round4(want.months_granted - want.months_paid)) bad();
    if (p.discount_rate !== round4(1 - want.months_paid / want.months_granted)) bad();
    const factor = round4(want.months_paid / want.months_granted);
    if (p.effective_monthly_factor !== factor) bad();
    if (!(factor < prevFactor)) bad();
    prevFactor = factor;
    if (p.recommended !== (want.period === "annual")) bad();
    if (p.price !== null) bad();
    if (p.sellable !== 0) bad();
    if (p.purchasable !== false) bad();
  });
  return input as ReturnType<typeof planBillingPeriodLadder>;
}
