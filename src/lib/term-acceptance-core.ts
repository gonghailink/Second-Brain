// Term complete acceptance (套餐时效完整验收, 掌舵人
// 2026-12-23: 年份先收未来钱 / 这是我刚才忽略的套餐时效 /
// 还有三个月付和半年付, 最基础的一个月付). One verifier
// cross-checking every term face — tier-table billing_terms
// (月付/三个月付/半年付/年付), annual-term (付10用12预收锁价),
// expiry-renewal (四档+trial, 提醒30/7/3/1/0, 不自动扣费).
// Longer term better value; quarterly/semiannual discount
// pending pricing (months_paid=null, 不自定折扣); prepaid
// terms collect future money; raise only at renewal, never
// automatic; expiry readonly-export, data never deleted.
// Any drift makes aligned=false; price=null, sellable=0,
// nothing purchasable until 掌舵人 opens payment.
import { planTierPricingTable } from "./tier-pricing-table-core";
import { planAnnualTerm, ANNUAL_GRACE_DAYS } from "./annual-term-core";
import { planExpiryRenewal, REMINDER_DAYS_BEFORE } from "./expiry-renewal-core";

export function planTermAcceptance() {
  const table = planTierPricingTable();
  const annual = planAnnualTerm();
  const expiry = planExpiryRenewal({ iot_connect: true });
  const terms = table.billing_terms;
  const periods = expiry.periods;
  const checks = [
    { name: "four_terms_1_3_6_12", pass: terms.length === 4 && terms.map((t) => t.months_granted).join(",") === "1,3,6,12" },
    { name: "annual_pay10_use12_all_faces", pass: terms[3].months_paid === 10 && annual.months_paid === 10 && annual.months_granted === 12 && periods[3].months_paid === 10 && periods[3].months_used === 12 },
    { name: "quarter_semi_discount_pending", pass: terms[1].months_paid === null && terms[2].months_paid === null && terms[1].discount_pending_pricing && terms[2].discount_pending_pricing && periods[1].months_paid === null && periods[2].months_paid === null },
    { name: "prepaid_future_money", pass: !terms[0].prepaid_future_money && terms.slice(1).every((t) => t.prepaid_future_money) && annual.prepaid_future_money && annual.cash_collected_upfront && annual.revenue_recognition === "deferred_monthly" },
    { name: "longer_term_better_value", pass: table.term_strategy.longer_term_better_value && table.term_strategy.annual_prepaid_future_money },
    { name: "expiry_periods_match_terms", pass: periods.length === 5 && periods.slice(0, 4).every((p, i) => p.key === terms[i].term && p.months_used === terms[i].months_granted) && periods[4].key === "trial" && periods[4].valid_days === 7 },
    { name: "reminders_30_7_3_1_0", pass: [...REMINDER_DAYS_BEFORE].join(",") === "30,7,3,1,0" && expiry.reminder_channel === "in_app" },
    { name: "no_auto_renew_no_auto_charge", pass: !annual.auto_renew && !table.term_strategy.auto_renew && !expiry.auto_charge && expiry.renew_cta.disabled },
    { name: "price_locked_raise_at_renewal", pass: annual.price_locked_during_term && annual.raise_only_at_renewal && !annual.auto_raise && annual.renewal_stacks_from_current_end },
    { name: "expiry_readonly_no_delete", pass: annual.grace_days === ANNUAL_GRACE_DAYS && annual.expiry_action === "downgrade_readonly_export" && !annual.data_deleted_on_expiry && expiry.on_expire.readonly_export && !expiry.on_expire.data_deleted },
    { name: "price_null_everywhere", pass: table.price === null && table.sellable === 0 && annual.price === null && expiry.price === null && terms.every((t) => t.price === null && t.sellable === 0 && !t.purchasable) && periods.every((p) => p.price === null && !p.purchasable) },
  ];
  return {
    ok: true as const,
    aligned: checks.every((c) => c.pass),
    checks,
    terms: terms.map((t) => ({
      term: t.term, label_zh: t.label_zh,
      months_paid: t.months_paid, months_granted: t.months_granted,
      discount_pending_pricing: t.discount_pending_pricing,
      prepaid_future_money: t.prepaid_future_money,
      price: null, sellable: 0 as const, purchasable: false,
    })),
    reminder_days_before: [...REMINDER_DAYS_BEFORE],
    grace_days: ANNUAL_GRACE_DAYS,
    price: null,
    sellable: 0 as const,
    purchasable: false,
  };
}
