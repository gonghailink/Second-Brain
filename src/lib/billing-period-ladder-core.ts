// Billing period discount ladder (掌舵人 2026-12-23: 年付就是先收
// 未来钱, 还有三个月付和半年付; 最基础的一个月付). Four
// periods — monthly / quarterly / semiannual / annual — longer
// period, cheaper per month, users walk themselves to annual:
// future money collected now, person rooted. Annual anchor is
// the settled pay-10-use-12 (PRICE_FEEL_ANNUAL single source);
// quarterly/semiannual discount rates are CANDIDATES only
// (LIUDI081: 折扣率待定价时一并定), relative units, no money
// numbers. price stays null, nothing purchasable until 掌舵人
// opens payment and sets final rates.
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
      purchasable: false,
    })),
    price: null,
    purchasable: false,
  };
}
