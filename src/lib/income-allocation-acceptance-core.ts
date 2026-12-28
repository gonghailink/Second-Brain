// Income allocation acceptance (掌舵人: 平台分成60-70%代理
// 约40% 2026-12-20; 生存第一/营业只是开始我们是永久的;
// 年份先收未来钱 2026-12-23). Revenue audit ledgers cash and
// revenue-fuel ranks survival buckets, but no face accepted the
// whole allocation: only recognised revenue is allocatable —
// deferred future money stays reserved and refunded money is
// gone, neither may be allocated or spent. Agent-channel
// recognised revenue splits platform 60-70% / agent remainder;
// platform net then allocates survival-first (running costs,
// development/token, survival reserve, small owner-living
// last), cash-out zero. Candidate shares are mechanism only,
// not final (price=null, purchasable=false until 掌舵人 opens
// payment). Relative units, never currency, cost never exposed.
//
// Own-face: the evaluator (and the allocation-total / total-
// acceptance faces above it) read an own-enumerable snapshot,
// each declared field exactly once. Prototype-inherited units
// used to impersonate an allocation nobody declared, ghost
// keys (sellable/price) were silently swallowed, a throwing
// getter crashed unnamed, a flipping getter could pass one
// face against one unit set and the next face against
// another, and unbounded units booked Infinity totals.
// Inherited fields never enter the snapshot; undeclared,
// non-enumerable or symbol keys and throwing getters throw
// the named bad-input error.
import { REVENUE_FUEL_CANDIDATE_SHARES } from "./revenue-fuel-core";
const round4 = (n: number) => Math.round(n * 10000) / 10000;

export const PLATFORM_SHARE_PCT = { low: 60, high: 70 } as const;
export const OWNER_SHARE_MAX = 0.2;

export function planIncomeAllocationAcceptance() {
  return {
    ok: true as const,
    state: "price_pending" as const,
    unit: "recognised_revenue_units" as const,
    allocatable: "recognized_only" as const,
    deferred_allocated: false,
    refunded_allocated: false,
    platform_share_pct: { ...PLATFORM_SHARE_PCT },
    agent_share_is_remainder: true,
    // Direct-only revenue (no agent channel yet) has no split
    // denominator: whole recognised amount is platform net.
    direct_only_no_agent_split: true,
    allocation_priority: [
      "running_costs",
      "development_token",
      "survival_reserve",
      "owner_living_small_share",
    ] as const,
    owner_share_max: OWNER_SHARE_MAX,
    owner_last_smallest: true,
    cashout_units: 0,
    // Candidate body beside the flag: flag alone hid 40/30/20/10/0.
    candidate_shares: { ...REVENUE_FUEL_CANDIDATE_SHARES },
    shares_are_candidate_not_final: true,
    cost_exposed: false,
    price: null,
    purchasable: false,
  };
}

function bad(): never {
  throw new Error("bad_income_allocation_input");
}

export interface IncomeAllocationInput {
  recognized_units: number;
  deferred_reserved_units: number;
  refunded_units: number;
  agent_channel_recognized_units: number;
  platform_from_agent_units: number;
  agent_share_units: number;
  running_cost_units: number;
  development_units: number;
  survival_reserve_units: number;
  owner_living_units: number;
  cashout_units: number;
}

const ALLOCATION_FIELDS = [
  "recognized_units", "deferred_reserved_units", "refunded_units",
  "agent_channel_recognized_units", "platform_from_agent_units",
  "agent_share_units", "running_cost_units", "development_units",
  "survival_reserve_units", "owner_living_units", "cashout_units",
] as const;

// Producer units are recognised-revenue aggregates (the package
// audit caps each source at 1e9, four sources feed the pool);
// the cap sits far above that while keeping every total and
// ratio finite. Same bound as the revenue-fuel face.
const MAX_UNITS = 1_000_000_000_000;

/** Own-enumerable declared-field snapshot, read once. Inherited
 * fields are absent, never impersonating a declared allocation;
 * undeclared / non-enumerable / symbol keys, arrays and
 * throwing getters throw the named bad-input error. Callers
 * above this face snapshot once and pass the snapshot down, so
 * every face judges the same unit set. */
export function snapshotIncomeAllocationInput(
  input: IncomeAllocationInput,
): IncomeAllocationInput {
  if (!input || typeof input !== "object" || Array.isArray(input)) bad();
  const out: Record<string, unknown> = Object.create(null);
  try {
    for (const key of Reflect.ownKeys(input)) {
      if (typeof key !== "string"
        || !(ALLOCATION_FIELDS as readonly string[]).includes(key)) bad();
      const desc = Object.getOwnPropertyDescriptor(input, key);
      if (!desc || !desc.enumerable) bad();
      out[key] = (input as unknown as Record<string, unknown>)[key];
    }
  } catch (e) {
    if (e instanceof Error && e.message === "bad_income_allocation_input")
      throw e;
    bad();
  }
  return out as unknown as IncomeAllocationInput;
}

export function evaluateIncomeAllocation(rawInput: IncomeAllocationInput) {
  const input = snapshotIncomeAllocationInput(rawInput);
  const v = ALLOCATION_FIELDS.map((f) => input[f]);
  for (const n of v) {
    if (typeof n !== "number" || !Number.isFinite(n) || n < 0
      || n > MAX_UNITS) bad();
  }
  if (input.recognized_units <= 0) bad();
  if (input.agent_channel_recognized_units > input.recognized_units) bad();

  const platformNet = input.recognized_units - input.agent_share_units;
  const buckets =
    input.running_cost_units + input.development_units +
    input.survival_reserve_units + input.owner_living_units;
  // No agent channel => no split denominator. Reporting a fake
  // 100% made every direct-only allocation fail the 60-70 check;
  // honest value is null, and any ghost agent split still fails.
  const sharePct = input.agent_channel_recognized_units > 0
    ? (input.platform_from_agent_units / input.agent_channel_recognized_units) * 100
    : null;

  const failed: string[] = [];
  if (Math.abs(input.agent_share_units -
      (input.agent_channel_recognized_units - input.platform_from_agent_units)) > 1e-9)
    failed.push("agent_share_is_remainder");
  if (sharePct === null
    ? input.platform_from_agent_units !== 0 || input.agent_share_units !== 0
    : sharePct < PLATFORM_SHARE_PCT.low - 1e-9 || sharePct > PLATFORM_SHARE_PCT.high + 1e-9)
    failed.push("platform_share_60_70");
  // Buckets must equal platform net exactly: allocating deferred
  // or refunded money (or recognised money twice) breaks this.
  if (Math.abs(buckets - platformNet) > 1e-9) failed.push("buckets_equal_platform_net");
  // Owner share is small AND last: the 20% cap alone let owner
  // (exactly 20%) exceed the survival reserve, and a zero
  // reserve passed outright — survival-first in name only.
  // Mirror the fuel core: owner strictly below reserve, no
  // bigger than development/running, survival buckets funded.
  if (platformNet > 0 && (input.owner_living_units / platformNet > OWNER_SHARE_MAX + 1e-9 ||
      !(input.owner_living_units < input.survival_reserve_units &&
        input.owner_living_units <= input.development_units &&
        input.owner_living_units <= input.running_cost_units)))
    failed.push("owner_share_small_last");
  if (platformNet > 0 && !(input.running_cost_units > 0 &&
      input.development_units > 0 && input.survival_reserve_units > 0))
    failed.push("survival_buckets_positive");
  if (platformNet > 0 &&
      (input.running_cost_units + input.development_units) / platformNet < 0.5 - 1e-9)
    failed.push("survival_first_fuel_majority");
  if (input.cashout_units !== 0) failed.push("cashout_zero");

  return {
    ok: true as const,
    accepted: failed.length === 0,
    failed_checks: failed,
    platform_net_units: round4(platformNet),
    platform_share_of_agent_pct: sharePct === null ? null : round4(sharePct),
    owner_share_of_platform_net: platformNet > 0 ? round4(input.owner_living_units / platformNet) : null,
    allocatable_units: round4(input.recognized_units),
    deferred_reserved_units: round4(input.deferred_reserved_units),
    price: null,
    purchasable: false,
  };
}
