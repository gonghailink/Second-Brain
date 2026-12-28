// Revenue FINAL acceptance (收入验收收尾, 掌舵人 2026-12-23:
// 搞好后不怕没钱发展了; 生存第一, 营业只是开始我们是永久的).
// Ledger acceptance proved cash identity + survival invariants,
// revenue-fuel proved allocation discipline, but nothing closed
// the loop money-in -> allocated. This closing face wires them:
// inflow pool (cash collected) first reserves the full deferred
// liability slice, the recognised remainder is allocated by
// candidate shares (running/development/reserve/owner-last,
// cash-out zero). Accepted only when ledger + fuel checks all
// pass; survival_line_met reported separately (accepted !=
// survival line met). Relative units, price=null, pending
// final_price/payment/deployment reserved to 掌舵人.
//
// Own-face: the evaluator reads an own-enumerable snapshot,
// each declared field exactly once. Input fields used to be
// read naked (prototype-inherited counts/shares impersonated
// a book nobody declared, ghost keys sellable/price were
// silently swallowed, a throwing getter crashed unnamed),
// and allocation_shares fields were re-read across validation,
// fuel percentages, the no-cashout check, share reverification
// and the echoed share set, so a flipping share getter could
// validate one set, allocate another and echo a third.
// Inherited input fields are absent (inherited shares fall
// back to the candidate default); inherited/hidden/missing
// share fields fail by name through the exact-key-order and
// reverified checks with candidate-default allocation numbers,
// never impersonating a declared set.
import { evaluateRevenueLedgerAcceptance } from "./revenue-ledger-acceptance-core";
import { candidateSharesExactKeyOrder, evaluateAllocationShares, evaluateRevenueFuel, planRevenueFuel } from "./revenue-fuel-core";
import type { RevenueRow } from "./package-revenue-audit-core";

const round4 = (n: number) => Math.round(n * 10000) / 10000;

function bad(): never {
  throw new Error("bad_revenue_final_acceptance_input");
}

const CHECKS = [
  "ledger_accepted",
  "fuel_allocation_pass",
  "allocation_shares_reverified",
  "allocation_shares_exact_key_order",
  "survival_before_owner",
  "no_cashout",
  "deferred_reserved_not_spent",
  "addon_separate_from_tier",
  "price_null_not_purchasable",
] as const;

export interface AllocationShares {
  running_costs: number;
  development_token: number;
  survival_reserve: number;
  owner_living_small_share: number;
  cashout: number;
}

const INPUT_FIELDS = [
  "counts", "monthly_burn_units", "addon_rows", "allocation_shares",
] as const;
const SHARE_FIELDS = [
  "running_costs", "development_token", "survival_reserve",
  "owner_living_small_share", "cashout",
] as const;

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
    if (e instanceof Error && e.message === "bad_revenue_final_acceptance_input")
      throw e;
    bad();
  }
  return out as T;
}

/** Declared share snapshot in the caller's own key order, each
 * declared enumerable field read exactly once. Ghost keys are
 * not read or echoed (the exact-key-order check names them);
 * inherited/hidden/missing declared fields stay absent. A
 * throwing share getter throws the named bad-input error. */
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

export function planRevenueFinalAcceptance() {
  const fuel = planRevenueFuel();
  return {
    ok: true as const,
    state: "price_pending" as const,
    unit: "monthly_price_units" as const,
    checks: [...CHECKS],
    allocation_priority: fuel.allocation_priority,
    candidate_shares: fuel.candidate_shares,
    shares_are_candidate_not_final: true,
    revenue_is_fuel_not_cashout: true,
    pending: ["final_price", "payment_opening", "deployment"],
    cost_exposed: false,
    price: null,
    purchasable: false,
  };
}

export function evaluateRevenueFinalAcceptance(input: {
  counts: Parameters<typeof evaluateRevenueLedgerAcceptance>[0]["counts"];
  monthly_burn_units: number;
  addon_rows: RevenueRow[];
  allocation_shares?: AllocationShares;
}) {
  const snap = snapshotOwn(input, INPUT_FIELDS);
  if (!("counts" in snap) || !("monthly_burn_units" in snap) || !("addon_rows" in snap))
    bad();
  const rawShares = snap.allocation_shares ?? planRevenueFuel().candidate_shares;
  // Backend key order named on this face: reordered/ghost/array
  // shares fail as allocation_shares_exact_key_order, not only
  // buried in allocation_shares_reverified (array used to throw).
  const sharesExactKeyOrder = candidateSharesExactKeyOrder(rawShares);
  // One share snapshot feeds validation, fuel percentages, the
  // no-cashout check, reverification and the echo, so every
  // face judges the same declared set. Array/garbage shares and
  // sets with inherited/hidden/missing declared fields allocate
  // on candidate defaults and fail by name below.
  const shareSnap = snapshotShares(rawShares);
  const sharesComplete = shareSnap !== null &&
    SHARE_FIELDS.every((f) => f in shareSnap);
  const shares = (sharesComplete
    ? shareSnap : planRevenueFuel().candidate_shares) as AllocationShares;
  for (const v of [shares.running_costs, shares.development_token, shares.survival_reserve, shares.owner_living_small_share, shares.cashout]) {
    // Shares are percents of recognised; past 100 is not a
    // producer shape and unbounded shares booked huge fuel units.
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 100) bad();
  }
  const ledger = evaluateRevenueLedgerAcceptance({
    counts: snap.counts,
    monthly_burn_units: snap.monthly_burn_units,
    addon_rows: snap.addon_rows,
  });
  const recognised = ledger.totals.recognized_units;
  const deferred = ledger.totals.deferred_units;
  const pool = ledger.totals.cash_units;
  if (!(pool > 0) || !(recognised > 0)) bad();
  const pct = (share: number) => (recognised * share) / 100;
  const fuel = evaluateRevenueFuel({
    // Fuel pool = cash inflow: deferred slice reserved first,
    // recognised remainder allocated; refunded stays unallocated.
    recognised_units: pool,
    deferred_liability_units: deferred,
    running_cost_units: pct(shares.running_costs),
    development_units: pct(shares.development_token),
    survival_reserve_units: pct(shares.survival_reserve),
    owner_living_units: pct(shares.owner_living_small_share),
    cashout_units: pct(shares.cashout),
  });
  const ledgerCheck = (name: string) =>
    ledger.check_results.find((c) => c.name === name)?.pass === true;
  const results: Record<(typeof CHECKS)[number], boolean> = {
    ledger_accepted: ledger.accepted,
    fuel_allocation_pass: fuel.verdict === "pass",
    // Reverify the same snapshot that allocated; ghost/reordered
    // sets fail here too, not only on the exact-key-order check.
    allocation_shares_reverified: sharesComplete && sharesExactKeyOrder &&
      evaluateAllocationShares(shareSnap as unknown as AllocationShares).accepted,
    allocation_shares_exact_key_order: sharesExactKeyOrder,
    survival_before_owner: fuel.checks.survival_before_owner,
    no_cashout: fuel.checks.no_cashout && shares.cashout === 0,
    deferred_reserved_not_spent:
      ledgerCheck("deferred_fully_reserved") && ledgerCheck("future_money_not_earned"),
    addon_separate_from_tier: ledgerCheck("addon_separate_from_tier"),
    price_null_not_purchasable: ledger.price === null && fuel.price === null,
  };
  const failed_checks = CHECKS.filter((c) => !results[c]);
  return {
    ok: true as const,
    accepted: failed_checks.length === 0,
    failed_checks,
    check_results: CHECKS.map((name) => ({ name, pass: results[name] })),
    totals: ledger.totals,
    allocation: {
      pool_units: round4(pool),
      deferred_reserved_units: round4(deferred),
      recognised_units: round4(recognised),
      running_cost_units: round4(pct(shares.running_costs)),
      development_units: round4(pct(shares.development_token)),
      survival_reserve_units: round4(pct(shares.survival_reserve)),
      owner_living_units: round4(pct(shares.owner_living_small_share)),
      cashout_units: round4(pct(shares.cashout)),
      allocated_units: fuel.allocated_units,
      unallocated_units: fuel.unallocated_units,
      fuel_ratio: fuel.fuel_ratio,
    },
    // Expose the shares actually evaluated + key-order verdict:
    // consumer must see which share set was checked, not guess.
    // Array/garbage shares echo null (fail-closed, never fake);
    // ghost keys are never echoed.
    allocation_shares: shareSnap ? { ...shareSnap } : null,
    allocation_shares_exact_key_order: sharesExactKeyOrder,
    shares_are_candidate_not_final: true,
    survival_line_met: ledger.survival_line_met,
    runway_months: ledger.runway_months,
    coverage_ratio: ledger.coverage_ratio,
    pending: ["final_price", "payment_opening", "deployment"],
    price: null,
    purchasable: false,
  };
}
