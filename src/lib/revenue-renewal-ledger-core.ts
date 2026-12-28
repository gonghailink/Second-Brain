// Revenue renewal ledger monthly (收入续费逐月真判定, 掌舵人
// 2026-12-23: 年份先收未来钱; 老用户锁价先来先照顾). The
// same-ledger face ran only the first 12 months. No face ran
// the renewal second cycle month by month: renewal cash comes
// only from renewers at the locked old price (pay 10 use 12
// again), churned subscribers stop recognising after month
// 12, a cycle-2 refund returns exactly the unearned deferred,
// and the cash identity (cum cash = cum recognised + deferred
// + cum refunded) must hold all 24 months with deferred zero
// at both cycle ends. First 12 months reconcile with the
// same-ledger face on the same numbers; allocation derives
// only from final recognised, never deferred/refunded, no
// cashout. Drift fails loudly, garbage throws. Relative
// units, price=null, pending reserved to the helmsman.
//
// Own-face: input (and the nested refund_cycle2) is read as
// an own-enumerable snapshot, each declared field exactly
// once. Prototype-inherited subscribers/renewers/refund used
// to impersonate renewal cash nobody declared, ghost keys
// (sellable/price) were silently swallowed, a throwing
// getter crashed the ledger and a flipping getter could
// pass the renewers<=subscribers gate against one count and
// book cash against another; unbounded counts (1e308 is an
// integer) booked Infinity cash. Inherited fields never
// enter the snapshot; undeclared, non-enumerable or symbol
// keys and throwing getters throw the named bad-input error.
import { evaluateRevenueSameLedger } from "./revenue-same-ledger-core";
import { evaluateIncomeAllocation, type IncomeAllocationInput } from "./income-allocation-acceptance-core";
import { planRevenueFuel } from "./revenue-fuel-core";

function bad(): never {
  throw new Error("bad_revenue_renewal_ledger_input");
}

/** Own-enumerable declared-field snapshot, read once; null on
 * any undeclared / non-enumerable / symbol key or a throwing
 * getter. Inherited fields are absent, never impersonating. */
function snapshotDeclared(
  input: unknown,
  declared: ReadonlySet<string>,
): Record<string, unknown> | null {
  if (!input || typeof input !== "object" || Array.isArray(input))
    return null;
  const out: Record<string, unknown> = Object.create(null);
  try {
    for (const key of Reflect.ownKeys(input)) {
      if (typeof key !== "string" || !declared.has(key)) return null;
      const desc = Object.getOwnPropertyDescriptor(input, key);
      if (!desc || !desc.enumerable) return null;
      out[key] = (input as Record<string, unknown>)[key];
    }
  } catch {
    return null;
  }
  return out;
}

const DECLARED = new Set([
  "annual_subscribers", "renewers", "refund_cycle2",
  "agent_channel_share_of_recognized", "platform_share_of_agent_pct",
]);
const REFUND_DECLARED = new Set(["subscribers", "at_month"]);
// Producer counts are people: cap far above the >100k-user
// planning scale while keeping cash arithmetic exact.
const MAX_SUBSCRIBERS = 100_000_000;
const round4 = (n: number) => Math.round(n * 10000) / 10000;
const EPS = 1e-6;
const CHECKS = [
  "cash_identity_every_month",
  "deferred_zero_both_cycle_ends",
  "renewal_cash_only_from_renewers_locked_price",
  "churn_stops_recognising",
  "refund_equals_unearned_deferred",
  "recognized_plus_refunded_equals_cash",
  "first12_matches_same_ledger_face",
  "allocation_only_from_recognized",
  "price_null_not_purchasable",
] as const;

export interface RevenueRenewalLedgerInput {
  annual_subscribers: number;
  renewers: number;
  refund_cycle2?: { subscribers: number; at_month: number };
  agent_channel_share_of_recognized: number;
  platform_share_of_agent_pct: number;
}

const CANONICAL: RevenueRenewalLedgerInput = {
  annual_subscribers: 10,
  renewers: 7,
  refund_cycle2: { subscribers: 1, at_month: 18 },
  agent_channel_share_of_recognized: 0.4,
  platform_share_of_agent_pct: 65,
};

const PAID = 10; // annual pay-10-use-12, locked old price on renewal
const PER_MONTH = PAID / 12;

export function evaluateRevenueRenewalLedger(rawInput: RevenueRenewalLedgerInput) {
  const input = snapshotDeclared(rawInput, DECLARED);
  if (!input) bad();
  const subs = input.annual_subscribers as number;
  const renewers = input.renewers as number;
  if (!Number.isSafeInteger(subs) || (subs as number) <= 0
    || (subs as number) > MAX_SUBSCRIBERS) bad();
  if (!Number.isSafeInteger(renewers) || (renewers as number) < 0
    || (renewers as number) > (subs as number)) bad();
  const agentShare = input.agent_channel_share_of_recognized as number;
  const platformPct = input.platform_share_of_agent_pct as number;
  if (typeof agentShare !== "number" || !Number.isFinite(agentShare) || agentShare < 0 || agentShare > 1) bad();
  if (typeof platformPct !== "number" || !Number.isFinite(platformPct) || platformPct < 0 || platformPct > 100) bad();
  let refunders = 0;
  let refundAt = 0;
  let refundExpected = 0;
  if (input.refund_cycle2 !== undefined && input.refund_cycle2 !== null) {
    const r = snapshotDeclared(input.refund_cycle2, REFUND_DECLARED);
    if (!r) bad();
    if (!Number.isSafeInteger(r.subscribers)
      || (r.subscribers as number) <= 0
      || (r.subscribers as number) > (renewers as number)) bad();
    if (!Number.isSafeInteger(r.at_month)
      || (r.at_month as number) < 13 || (r.at_month as number) > 24) bad();
    refunders = r.subscribers as number;
    refundAt = r.at_month as number;
    refundExpected = refunders * (PAID - PER_MONTH * (refundAt - 12));
  }

  const months = [];
  let cumRecognized = 0;
  let cumRefunded = 0;
  for (let m = 1; m <= 24; m++) {
    const cumCash = subs * PAID + (m >= 13 ? renewers * PAID : 0);
    const active = m <= 12 ? subs : renewers - (refundAt > 0 && m > refundAt ? refunders : 0);
    const recognizedMonth = active * PER_MONTH;
    cumRecognized += recognizedMonth;
    if (refundAt > 0 && m === refundAt) cumRefunded += refundExpected;
    let deferredEnd: number;
    if (m <= 12) {
      deferredEnd = subs * (PAID - PER_MONTH * m);
    } else {
      const elapsed = m - 12;
      const elapsedRefund = refundAt > 0 ? Math.min(elapsed, refundAt - 12) : elapsed;
      deferredEnd =
        (renewers - refunders) * (PAID - PER_MONTH * elapsed) +
        (refundAt > 0 && m >= refundAt ? 0 : refunders * (PAID - PER_MONTH * elapsedRefund));
    }
    months.push({
      month: m,
      cum_cash_units: round4(cumCash),
      recognized_month_units: round4(recognizedMonth),
      cum_recognized_units: round4(cumRecognized),
      deferred_end_units: round4(Math.max(0, deferredEnd)),
      cum_refunded_units: round4(cumRefunded),
    });
  }
  const cash = subs * PAID + renewers * PAID;
  const recognizedFinal = cumRecognized;

  const shares = planRevenueFuel().candidate_shares;
  const agentChannel = recognizedFinal * agentShare;
  const platformFromAgent = (agentChannel * platformPct) / 100;
  const agentShareUnits = agentChannel - platformFromAgent;
  const platformNet = recognizedFinal - agentShareUnits;
  const pct = (share: number) => (platformNet * share) / 100;
  const derived: IncomeAllocationInput = {
    recognized_units: recognizedFinal,
    deferred_reserved_units: months[23].deferred_end_units,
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
  const first12 = evaluateRevenueSameLedger({
    counts: { annual: subs },
    monthly_burn_units: 1,
    agent_channel_share_of_recognized: agentShare,
    platform_share_of_agent_pct: platformPct,
  });

  const results: Record<(typeof CHECKS)[number], boolean> = {
    cash_identity_every_month: months.every(
      (m) => Math.abs(m.cum_cash_units - (m.cum_recognized_units + m.deferred_end_units + m.cum_refunded_units)) < 1e-3,
    ),
    deferred_zero_both_cycle_ends:
      months.every((m) => m.deferred_end_units >= 0) &&
      months[11].deferred_end_units === 0 &&
      months[23].deferred_end_units === 0,
    renewal_cash_only_from_renewers_locked_price:
      Math.abs(months[12].cum_cash_units - months[11].cum_cash_units - renewers * PAID) < EPS,
    churn_stops_recognising:
      renewers === subs ||
      months[12].recognized_month_units < months[11].recognized_month_units - EPS,
    refund_equals_unearned_deferred: Math.abs(cumRefunded - refundExpected) < EPS,
    recognized_plus_refunded_equals_cash: Math.abs(recognizedFinal + cumRefunded - cash) < 1e-3,
    first12_matches_same_ledger_face:
      first12.accepted &&
      months.slice(0, 12).every(
        (m, i) => Math.abs(m.cum_recognized_units - first12.months[i].cum_recognized_units) < 1e-3,
      ),
    allocation_only_from_recognized:
      alloc.accepted && Math.abs(derived.recognized_units - recognizedFinal) < EPS && derived.cashout_units === 0,
    price_null_not_purchasable: alloc.price === null && first12.price === null,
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
      deferred_end_units: months[23].deferred_end_units,
      churned_subscribers: subs - renewers,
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
    pending: ["final_price", "payment_opening", "deployment"],
    price: null,
    purchasable: false,
  };
}

export function planRevenueRenewalLedger() {
  const r = evaluateRevenueRenewalLedger(CANONICAL);
  return {
    ok: true as const,
    state: "price_pending" as const,
    accepted: r.accepted,
    checks: [...CHECKS],
    months: r.months,
    totals: r.totals,
    derived_allocation: r.derived_allocation,
    face_sample_basis: "canonical_sample_renewal_two_cycles_24_months" as const,
    sellable: 0,
    transactions: 0,
    cost_exposed: false,
    pending: r.pending,
    price: null,
    purchasable: false,
  };
}
