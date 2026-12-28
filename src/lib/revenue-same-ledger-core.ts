// Revenue same ledger monthly (收入同账逐月真判定, 掌舵人
// 2026-12-23: 年份先收未来钱; 搞好后不怕没钱发展了). Every
// earlier revenue face is a signup-moment snapshot: cash in,
// month-one recognised, the rest deferred. No face ran the SAME
// book through time. This face simulates months 1..12 on one
// ledger: deferred releases monthly, a mid-term refund returns
// exactly the unearned deferred of the refunding subscribers
// (human approved, unused months) and they stop recognising,
// allocation derives only from final recognised (never deferred
// or refunded), and month one reconciles with the snapshot
// faces (prepaid aggregate + cashflow survival) on the same
// numbers. Cash identity must hold every month; drift fails
// loudly in failed_checks, garbage throws. Relative units,
// price=null, pending final_price/payment/deployment reserved.
//
// Own-face: the evaluator reads an own-enumerable snapshot,
// each declared field exactly once. Counts used to be read by
// the prepaid aggregate and then again per cohort, so a
// flipping count getter booked one cash mix and simulated
// another; refund period/subscribers/at_month were re-read
// across the cohort and month loops; prototype-inherited
// counts/refund/burn impersonated a book nobody declared,
// ghost keys (sellable/price) were silently swallowed, a
// throwing getter crashed unnamed, and an infinite burn
// passed the >0 check. Inherited fields never enter the
// snapshot; undeclared, non-enumerable or symbol keys and
// throwing getters throw the named bad-input error.
import { BILLING_PERIODS } from "./billing-period-ladder-core";
import { aggregatePrepaidCashflow } from "./prepaid-cashflow-core";
import { evaluateCashflowSurvival } from "./cashflow-survival-core";
import { auditPackageRevenue } from "./package-revenue-audit-core";
import { evaluateIncomeAllocation, type IncomeAllocationInput } from "./income-allocation-acceptance-core";
import { planRevenueFuel } from "./revenue-fuel-core";

function bad(): never {
  throw new Error("bad_revenue_same_ledger_input");
}
const round4 = (n: number) => Math.round(n * 10000) / 10000;
const EPS = 1e-6;
const CHECKS = [
  "cash_identity_every_month",
  "deferred_never_negative_zero_at_end",
  "refund_equals_unearned_deferred",
  "recognized_plus_refunded_equals_cash",
  "allocation_only_from_recognized",
  "month1_matches_snapshot_faces",
  "audit_final_row_identity",
  "price_null_not_purchasable",
] as const;

type PeriodKey = (typeof BILLING_PERIODS)[number]["period"];

export interface RevenueSameLedgerInput {
  counts: Partial<Record<PeriodKey, number>>;
  monthly_burn_units: number;
  refund?: { period: PeriodKey; subscribers: number; at_month: number };
  agent_channel_share_of_recognized: number;
  platform_share_of_agent_pct: number;
}

/** Own-enumerable declared-field snapshot, read once. Inherited
 * fields are absent, never impersonating a declared book;
 * undeclared / non-enumerable / symbol keys, arrays and
 * throwing getters throw the named bad-input error. */
function snapshotOwn<T extends object>(input: T, fields: readonly string[]): T {
  if (!input || typeof input !== "object" || Array.isArray(input)) bad();
  const out: Record<string, unknown> = Object.create(null);
  try {
    for (const key of Reflect.ownKeys(input)) {
      if (typeof key !== "string" || !fields.includes(key)) bad();
      const desc = Object.getOwnPropertyDescriptor(input, key);
      if (!desc || !desc.enumerable) bad();
      out[key] = (input as Record<string, unknown>)[key];
    }
  } catch (e) {
    if (e instanceof Error && e.message === "bad_revenue_same_ledger_input")
      throw e;
    bad();
  }
  return out as T;
}

const CANONICAL: RevenueSameLedgerInput = {
  counts: { annual: 10, semiannual: 4, quarterly: 6, monthly: 5 },
  monthly_burn_units: 1,
  refund: { period: "annual", subscribers: 2, at_month: 6 },
  agent_channel_share_of_recognized: 0.4,
  platform_share_of_agent_pct: 65,
};

export function evaluateRevenueSameLedger(rawInput: RevenueSameLedgerInput) {
  const input = snapshotOwn(rawInput, [
    "counts",
    "monthly_burn_units",
    "refund",
    "agent_channel_share_of_recognized",
    "platform_share_of_agent_pct",
  ]);
  if (!input.counts || typeof input.counts !== "object") bad();
  // One counts snapshot feeds the prepaid aggregate AND the
  // cohort simulation, so cash and months judge the same mix.
  const counts = snapshotOwn(
    input.counts,
    BILLING_PERIODS.map((p) => p.period),
  );
  const refund =
    input.refund === undefined
      ? undefined
      : snapshotOwn(input.refund, ["period", "subscribers", "at_month"]);
  const agentShare = input.agent_channel_share_of_recognized;
  const platformPct = input.platform_share_of_agent_pct;
  if (typeof agentShare !== "number" || !Number.isFinite(agentShare) || agentShare < 0 || agentShare > 1) bad();
  if (typeof platformPct !== "number" || !Number.isFinite(platformPct) || platformPct < 0 || platformPct > 100) bad();
  // Burn is relative units (producer shape 1); the 1e12 cap
  // matches the income-allocation unit bound and keeps the
  // survival arithmetic finite (Infinity used to pass >0).
  if (
    typeof input.monthly_burn_units !== "number" ||
    !Number.isFinite(input.monthly_burn_units) ||
    input.monthly_burn_units <= 0 ||
    input.monthly_burn_units > 1e12
  )
    bad();
  const agg = aggregatePrepaidCashflow(counts);
  const cash = agg.cash_collected_units;

  let refundExpected = 0;
  const cohorts = BILLING_PERIODS.map((p) => {
    const n = counts[p.period] ?? 0;
    let refunders = 0;
    let refundAt = 0;
    if (refund && refund.period === p.period) {
      if (!Number.isInteger(refund.subscribers) || refund.subscribers <= 0 || refund.subscribers > n) bad();
      if (!Number.isInteger(refund.at_month) || refund.at_month < 1 || refund.at_month > p.months_granted) bad();
      refunders = refund.subscribers;
      refundAt = refund.at_month;
      refundExpected = refunders * (p.months_paid - (p.months_paid / p.months_granted) * refundAt);
    }
    return { ...p, n, refunders, refundAt, perMonth: p.months_paid / p.months_granted };
  });
  if (refund && !BILLING_PERIODS.some((p) => p.period === refund.period)) bad();

  const months = [];
  let cumRecognized = 0;
  let cumRefunded = 0;
  for (let m = 1; m <= 12; m++) {
    let recognizedMonth = 0;
    let deferredEnd = 0;
    for (const c of cohorts) {
      const active = m <= c.months_granted ? c.n - (c.refundAt > 0 && m > c.refundAt ? c.refunders : 0) : 0;
      recognizedMonth += active * c.perMonth;
      const elapsedActive = Math.min(m, c.months_granted);
      const elapsedRefunders = c.refundAt > 0 ? Math.min(m, c.refundAt) : elapsedActive;
      deferredEnd +=
        (c.n - c.refunders) * (c.months_paid - c.perMonth * elapsedActive) +
        (m >= c.refundAt && c.refundAt > 0
          ? 0
          : c.refunders * (c.months_paid - c.perMonth * elapsedRefunders));
    }
    if (refund && m === refund.at_month) cumRefunded += refundExpected;
    cumRecognized += recognizedMonth;
    months.push({
      month: m,
      recognized_month_units: round4(recognizedMonth),
      cum_recognized_units: round4(cumRecognized),
      deferred_end_units: round4(Math.max(0, deferredEnd)),
      cum_refunded_units: round4(cumRefunded),
    });
  }
  const recognizedFinal = cumRecognized;
  const shares = planRevenueFuel().candidate_shares;
  const agentChannel = recognizedFinal * agentShare;
  const platformFromAgent = (agentChannel * platformPct) / 100;
  const agentShareUnits = agentChannel - platformFromAgent;
  const platformNet = recognizedFinal - agentShareUnits;
  const pct = (share: number) => (platformNet * share) / 100;
  const derived: IncomeAllocationInput = {
    recognized_units: recognizedFinal,
    deferred_reserved_units: months[11].deferred_end_units,
    refunded_units: cumRefunded,
    agent_channel_recognized_units: agentChannel,
    platform_from_agent_units: platformFromAgent,
    agent_share_units: agentShareUnits,
    running_cost_units: pct(shares.running_costs),
    development_units: pct(shares.development_token),
    survival_reserve_units: pct(shares.survival_reserve),
    owner_living_units: pct(shares.owner_living_small_share),
    cashout_units: pct(shares.cashout),
  };
  const alloc = evaluateIncomeAllocation(derived);
  const surv = evaluateCashflowSurvival({
    cash_units: cash,
    deferred_liability_units: agg.deferred_liability_units,
    monthly_recognised_units: agg.recognised_per_month_units,
    monthly_burn_units: input.monthly_burn_units,
  });
  const audit = auditPackageRevenue([
    { source: "advanced", cash_units: cash, recognized_units: recognizedFinal, deferred_units: 0, refunded_units: cumRefunded },
  ]);
  const results: Record<(typeof CHECKS)[number], boolean> = {
    cash_identity_every_month: months.every(
      (m) => Math.abs(cash - (m.cum_recognized_units + m.deferred_end_units + m.cum_refunded_units)) < 1e-3,
    ),
    deferred_never_negative_zero_at_end:
      months.every((m) => m.deferred_end_units >= 0) && months[11].deferred_end_units === 0,
    refund_equals_unearned_deferred: Math.abs(cumRefunded - refundExpected) < EPS,
    recognized_plus_refunded_equals_cash: Math.abs(recognizedFinal + cumRefunded - cash) < 1e-3,
    allocation_only_from_recognized:
      alloc.accepted && Math.abs(derived.recognized_units - recognizedFinal) < EPS && derived.cashout_units === 0,
    month1_matches_snapshot_faces:
      Math.abs(months[0].recognized_month_units - agg.recognised_per_month_units) < 1e-3 &&
      Math.abs(surv.spendable_units - agg.recognised_per_month_units) < 1e-3,
    audit_final_row_identity: audit.audited,
    price_null_not_purchasable: agg.price === null && alloc.price === null && audit.price === null,
  };
  const failed_checks = CHECKS.filter((c) => !results[c]);
  return {
    ok: true as const,
    accepted: failed_checks.length === 0,
    failed_checks,
    check_results: CHECKS.map((name) => ({ name, pass: results[name] })),
    months,
    totals: {
      cash_units: round4(cash),
      recognized_units: round4(recognizedFinal),
      refunded_units: round4(cumRefunded),
      deferred_end_units: months[11].deferred_end_units,
    },
    derived_allocation: {
      recognized_units: round4(derived.recognized_units),
      refunded_units: round4(derived.refunded_units),
      platform_net_units: alloc.platform_net_units,
      cashout_units: round4(derived.cashout_units),
      // Bucket detail exposed so the membership total can
      // independently re-verify buckets/agent split/survival
      // priority instead of trusting platform_net alone.
      deferred_reserved_units: round4(derived.deferred_reserved_units),
      agent_channel_recognized_units: round4(derived.agent_channel_recognized_units),
      platform_from_agent_units: round4(derived.platform_from_agent_units),
      agent_share_units: round4(derived.agent_share_units),
      direct_only_no_agent_split: agentShare === 0,
      platform_share_of_agent_pct: agentShare === 0 ? null : platformPct,
      running_cost_units: round4(derived.running_cost_units),
      development_units: round4(derived.development_units),
      survival_reserve_units: round4(derived.survival_reserve_units),
      owner_living_units: round4(derived.owner_living_units),
      owner_share_max: 0.2,
      shares_are_candidate_not_final: true,
      owner_share_of_platform_net: alloc.platform_net_units > 0 ? round4(derived.owner_living_units / alloc.platform_net_units) : null,
      owner_last_smallest: derived.owner_living_units < derived.survival_reserve_units && derived.owner_living_units <= derived.development_units && derived.owner_living_units <= derived.running_cost_units && derived.owner_living_units <= alloc.platform_net_units * 0.2 + 1e-9,
      // Actual shares all buckets (true-close parity): candidate
      // 40/30/20/10 assumed, drift invisible on this face before.
      actual_shares_of_platform_net: alloc.platform_net_units > 0 ? {
        running_costs: round4(derived.running_cost_units / alloc.platform_net_units),
        development_token: round4(derived.development_units / alloc.platform_net_units),
        survival_reserve: round4(derived.survival_reserve_units / alloc.platform_net_units),
        owner_living_small_share: round4(derived.owner_living_units / alloc.platform_net_units),
        cashout: round4(derived.cashout_units / alloc.platform_net_units),
      } : null,
    },
    survival_line_met: surv.survival_line_met,
    pending: ["final_price", "payment_opening", "deployment"],
    price: null,
    purchasable: false,
  };
}

export function planRevenueSameLedger() {
  const r = evaluateRevenueSameLedger(CANONICAL);
  return {
    ok: true as const,
    state: "price_pending" as const,
    accepted: r.accepted,
    checks: [...CHECKS],
    months: r.months,
    totals: r.totals,
    derived_allocation: r.derived_allocation,
    face_sample_basis: "canonical_sample_same_book_12_months" as const,
    sellable: 0,
    transactions: 0,
    cost_exposed: false,
    pending: r.pending,
    price: null,
    purchasable: false,
  };
}
