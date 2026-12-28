// Revenue true close (收入真判定收尾, 掌舵人 2026-12-23:
// 搞好后不怕没钱发展了; 生存第一). The six-face total truly
// runs its evaluators, but three faces still run on fixed
// samples and the allocation numbers never reconcile with the
// ledger numbers. This closing face derives the allocation
// input FROM the ledger totals (recognised/deferred/refunded
// same numbers end to end), then truly runs ledger, final,
// audit, income allocation, allocation total and total
// acceptance on that one book. Drift fails loudly in
// failed_checks; garbage input throws. Relative units,
// price=null, pending final_price/payment/deployment reserved.
//
// Own-face: input, counts, addon rows and allocation_shares
// are own-enumerable snapshots read exactly once, and the
// SAME snapshots feed ledger, final and audit. They used to
// be read naked and re-read per face, so prototype-inherited
// counts/addon/agent fields impersonated a book nobody
// declared, ghost keys sellable/price were silently
// swallowed, and a flipping counts/addon/share getter could
// book one ledger, close another and echo a third share set.
// Inherited required fields are absent (inherited shares fall
// back to the candidate default); inherited/hidden/missing
// share fields fail allocation_buckets_pinned by name with
// candidate-default buckets, never impersonating a set.
import { auditPackageRevenue, type RevenueRow } from "./package-revenue-audit-core";
import { evaluateRevenueLedgerAcceptance } from "./revenue-ledger-acceptance-core";
import { evaluateRevenueFinalAcceptance, type AllocationShares } from "./revenue-final-acceptance-core";
import { evaluateIncomeAllocation, type IncomeAllocationInput } from "./income-allocation-acceptance-core";
import { evaluateRevenueAllocationTotal } from "./revenue-allocation-total-core";
import { evaluateRevenueTotalAcceptance } from "./revenue-total-acceptance-core";
import { candidateSharesExactKeyOrder, planRevenueFuel } from "./revenue-fuel-core";
import { BILLING_PERIODS } from "./billing-period-ladder-core";

function bad(): never {
  throw new Error("bad_revenue_true_close_input");
}

const INPUT_FIELDS = [
  "counts", "monthly_burn_units", "addon_rows",
  "agent_channel_share_of_recognized", "platform_share_of_agent_pct",
  "allocation_shares",
] as const;
const SHARE_FIELDS = [
  "running_costs", "development_token", "survival_reserve",
  "owner_living_small_share", "cashout",
] as const;
const ROW_FIELDS = [
  "source", "cash_units", "recognized_units",
  "deferred_units", "refunded_units",
] as const;

/** Own-enumerable declared-field snapshot, read once. Inherited
 * fields are absent; undeclared / non-enumerable / symbol
 * keys, arrays and throwing getters throw the named error. */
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
    if (e instanceof Error && e.message === "bad_revenue_true_close_input")
      throw e;
    bad();
  }
  return out as T;
}

/** Dense own-index addon rows, each row snapshotted once; the
 * same rows feed ledger, final and the addon audit. */
function snapshotAddonRows(rawRows: unknown): RevenueRow[] {
  if (!Array.isArray(rawRows)) bad();
  const rows: RevenueRow[] = [];
  try {
    for (const key of Reflect.ownKeys(rawRows)) {
      if (key === "length") continue;
      if (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key)
        || Number(key) >= rawRows.length) bad();
      const desc = Object.getOwnPropertyDescriptor(rawRows, key);
      if (!desc || !desc.enumerable) bad();
    }
    for (let i = 0; i < rawRows.length; i++) {
      if (!Object.prototype.hasOwnProperty.call(rawRows, i)) bad();
      rows.push(snapshotOwn(rawRows[i], ROW_FIELDS) as RevenueRow);
    }
  } catch (e) {
    if (e instanceof Error && e.message === "bad_revenue_true_close_input")
      throw e;
    bad();
  }
  return rows;
}

/** Declared share snapshot in the caller's own key order, each
 * declared enumerable field read exactly once. Ghost keys are
 * not read or echoed (the bucket pin names them);
 * inherited/hidden/missing declared fields stay absent. */
function snapshotShares(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const out: Record<string, unknown> = {};
  try {
    for (const key of Reflect.ownKeys(raw)) {
      if (typeof key !== "string" || !(SHARE_FIELDS as readonly string[]).includes(key))
        continue;
      const desc = Object.getOwnPropertyDescriptor(raw, key);
      if (!desc || !desc.enumerable) continue;
      out[key] = (raw as Record<string, unknown>)[key];
    }
  } catch {
    bad();
  }
  return out;
}

const round4 = (n: number) => Math.round(n * 10000) / 10000;
const CHECKS = [
  "ledger_accepted",
  "final_accepted",
  "audit_addon_matches_ledger",
  "allocation_derived_from_ledger",
  "allocation_buckets_pinned",
  "income_allocation_accepted",
  "allocation_total_accepted",
  "total_acceptance_accepted",
  "price_null_not_purchasable",
] as const;

export interface RevenueTrueCloseInput {
  counts: Parameters<typeof evaluateRevenueLedgerAcceptance>[0]["counts"];
  monthly_burn_units: number;
  addon_rows: RevenueRow[];
  agent_channel_share_of_recognized: number;
  platform_share_of_agent_pct: number;
  allocation_shares?: AllocationShares;
}

const CANONICAL: RevenueTrueCloseInput = {
  counts: { annual: 10, monthly: 5 },
  monthly_burn_units: 1,
  addon_rows: [{ source: "shop", cash_units: 4, recognized_units: 4, deferred_units: 0, refunded_units: 0 }],
  agent_channel_share_of_recognized: 0.4,
  platform_share_of_agent_pct: 65,
};

export function evaluateRevenueTrueClose(rawInput: RevenueTrueCloseInput) {
  const input = snapshotOwn(rawInput, INPUT_FIELDS);
  for (const f of INPUT_FIELDS) {
    if (f !== "allocation_shares" && !(f in input)) bad();
  }
  const agentShare = input.agent_channel_share_of_recognized;
  const platformPct = input.platform_share_of_agent_pct;
  if (typeof agentShare !== "number" || !Number.isFinite(agentShare) || agentShare < 0 || agentShare > 1) bad();
  if (typeof platformPct !== "number" || !Number.isFinite(platformPct) || platformPct < 0 || platformPct > 100) bad();
  // One counts/addon snapshot for ledger, final and audit: a
  // flipping period/row getter is read once, so every face
  // judges the same book.
  const counts = snapshotOwn(
    input.counts, BILLING_PERIODS.map((p) => p.period));
  const addonRows = snapshotAddonRows(input.addon_rows);
  const rawShares = input.allocation_shares ?? planRevenueFuel().candidate_shares;
  const shareSnap = snapshotShares(rawShares);
  const sharesComplete = shareSnap !== null &&
    SHARE_FIELDS.every((f) => f in shareSnap);
  // Incomplete/garbage share sets bucket on candidate defaults
  // and fail allocation_buckets_pinned below; the snapshot
  // (never ghost keys) is what gets echoed.
  const shares = (sharesComplete
    ? shareSnap : planRevenueFuel().candidate_shares) as AllocationShares;
  for (const v of [shares.running_costs, shares.development_token, shares.survival_reserve, shares.owner_living_small_share, shares.cashout]) {
    // Shares are percents of platform net; past 100 is not a
    // producer shape and unbounded shares booked huge buckets.
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 100) bad();
  }
  const ledger = evaluateRevenueLedgerAcceptance({
    counts,
    monthly_burn_units: input.monthly_burn_units,
    addon_rows: addonRows,
  });
  const fin = evaluateRevenueFinalAcceptance({
    counts,
    monthly_burn_units: input.monthly_burn_units,
    addon_rows: addonRows,
    allocation_shares: shares,
  });
  const audit = auditPackageRevenue(addonRows);
  const recognized = ledger.totals.recognized_units;
  if (!(recognized > 0)) bad();
  const agentChannel = recognized * agentShare;
  const platformFromAgent = (agentChannel * platformPct) / 100;
  const agentShareUnits = agentChannel - platformFromAgent;
  const platformNet = recognized - agentShareUnits;
  const pct = (share: number) => (platformNet * share) / 100;
  const derived: IncomeAllocationInput = {
    recognized_units: recognized,
    deferred_reserved_units: ledger.totals.deferred_units,
    refunded_units: ledger.totals.refunded_units,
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
  const allocTotal = evaluateRevenueAllocationTotal(derived);
  const total = evaluateRevenueTotalAcceptance(derived);
  const face_verdicts = {
    revenue_ledger_acceptance: ledger.accepted,
    revenue_final_acceptance: fin.accepted,
    package_revenue_audit_addon: audit.audited,
    income_allocation_acceptance: alloc.accepted,
    revenue_allocation_total: allocTotal.accepted,
    revenue_total_acceptance: total.accepted,
  };
  const results: Record<(typeof CHECKS)[number], boolean> = {
    ledger_accepted: ledger.accepted,
    final_accepted: fin.accepted,
    audit_addon_matches_ledger: audit.audited && Math.abs(audit.totals.cash_units - ledger.addon_cash_units) < 1e-9,
    allocation_derived_from_ledger:
      derived.recognized_units === ledger.totals.recognized_units &&
      derived.deferred_reserved_units === ledger.totals.deferred_units &&
      derived.refunded_units === ledger.totals.refunded_units,
    allocation_buckets_pinned:
      // Candidate shares pinned exact (候选份额非定版): drifted shares
      // with buckets recomputed consistently must fail this check by name,
      // not only via a downstream face.
      sharesComplete && candidateSharesExactKeyOrder(rawShares) &&
      shares.running_costs === planRevenueFuel().candidate_shares.running_costs &&
      shares.development_token === planRevenueFuel().candidate_shares.development_token &&
      shares.survival_reserve === planRevenueFuel().candidate_shares.survival_reserve &&
      shares.owner_living_small_share === planRevenueFuel().candidate_shares.owner_living_small_share &&
      shares.cashout === planRevenueFuel().candidate_shares.cashout &&
      Math.abs(shares.running_costs + shares.development_token + shares.survival_reserve + shares.owner_living_small_share + shares.cashout - 100) < 1e-9 &&
      shares.cashout === 0 &&
      Math.abs(agentChannel - recognized * agentShare) < 1e-9 &&
      Math.abs(platformFromAgent - (agentChannel * platformPct) / 100) < 1e-9 &&
      Math.abs(agentShareUnits - (agentChannel - platformFromAgent)) < 1e-9 &&
      Math.abs(platformNet + agentShareUnits - recognized) < 1e-9 &&
      Math.abs(derived.running_cost_units - pct(shares.running_costs)) < 1e-9 &&
      Math.abs(derived.development_units - pct(shares.development_token)) < 1e-9 &&
      Math.abs(derived.survival_reserve_units - pct(shares.survival_reserve)) < 1e-9 &&
      Math.abs(derived.owner_living_units - pct(shares.owner_living_small_share)) < 1e-9 &&
      Math.abs(derived.running_cost_units + derived.development_units + derived.survival_reserve_units + derived.owner_living_units - platformNet) < 1e-9 &&
      derived.deferred_reserved_units === ledger.totals.deferred_units,
    income_allocation_accepted: alloc.accepted,
    allocation_total_accepted: allocTotal.accepted,
    total_acceptance_accepted: total.accepted,
    price_null_not_purchasable: ledger.price === null && alloc.price === null && total.price === null,
  };
  const failed_checks = CHECKS.filter((c) => !results[c]);
  return {
    ok: true as const,
    accepted: failed_checks.length === 0,
    failed_checks,
    check_results: CHECKS.map((name) => ({ name, pass: results[name] })),
    face_verdicts,
    totals: ledger.totals,
    derived_allocation: {
      recognized_units: round4(derived.recognized_units),
      deferred_reserved_units: round4(derived.deferred_reserved_units),
      refunded_units: round4(derived.refunded_units),
      agent_channel_recognized_units: round4(derived.agent_channel_recognized_units),
      platform_from_agent_units: round4(derived.platform_from_agent_units),
      agent_share_units: round4(derived.agent_share_units),
      direct_only_no_agent_split: agentShare === 0,
      platform_share_of_agent_pct: agentShare === 0 ? null : platformPct,
      platform_net_units: alloc.platform_net_units,
      running_cost_units: round4(derived.running_cost_units),
      development_units: round4(derived.development_units),
      survival_reserve_units: round4(derived.survival_reserve_units),
      owner_living_units: round4(derived.owner_living_units),
      owner_share_max: 0.2,
      owner_share_of_platform_net: alloc.platform_net_units > 0 ? round4(derived.owner_living_units / alloc.platform_net_units) : null,
      owner_last_smallest: derived.owner_living_units < derived.survival_reserve_units && derived.owner_living_units <= derived.development_units && derived.owner_living_units <= derived.running_cost_units && derived.owner_living_units <= alloc.platform_net_units * 0.2 + 1e-9,
      // Actual shares, not only owner: candidate shares assumed
      // 40/30/20/10, but bucket drift was invisible to API
      // consumers; expose each bucket's actual share of platform
      // net and mark shares candidate-not-final on this face too.
      actual_shares_of_platform_net: alloc.platform_net_units > 0 ? {
        running_costs: round4(derived.running_cost_units / alloc.platform_net_units),
        development_token: round4(derived.development_units / alloc.platform_net_units),
        survival_reserve: round4(derived.survival_reserve_units / alloc.platform_net_units),
        owner_living_small_share: round4(derived.owner_living_units / alloc.platform_net_units),
        cashout: round4(derived.cashout_units / alloc.platform_net_units),
      } : null,
      shares_are_candidate_not_final: true,
      cashout_units: round4(derived.cashout_units),
    },
    allocation_shares: shareSnap ? { ...shareSnap } : null,
    survival_line_met: ledger.survival_line_met,
    pending: ["final_price", "payment_opening", "deployment"],
    price: null,
    purchasable: false,
  };
}

export function planRevenueTrueClose() {
  const r = evaluateRevenueTrueClose(CANONICAL);
  return {
    ok: true as const,
    state: "price_pending" as const,
    accepted: r.accepted,
    checks: [...CHECKS],
    face_verdicts: r.face_verdicts,
    face_sample_basis: "canonical_sample_same_book_derived" as const,
    totals: r.totals,
    derived_allocation: r.derived_allocation,
    allocation_shares: r.allocation_shares,
    sellable: 0,
    transactions: 0,
    cost_exposed: false,
    pending: r.pending,
    price: null,
    purchasable: false,
  };
}
