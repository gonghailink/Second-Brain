// Mothership total acceptance 母舰验收总核 (2026-12-23,
// 掌舵人: 等全部开发完后再部署): ONE total verdict true-running
// the four newest faces that closeout alone did not cover —
// mothership acceptance closeout + all-development acceptance +
// membership/cockpit close check + membership close + revenue
// renewal ledger (24-month two-cycle book, newest face). Any face
// regression flips total_pass false. Pass never means deployable:
// can_deploy/can_open_income false, price=null, sellable=0,
// transactions=0, deployed=false until helmsman nods.
import type { UiBackends } from "./cockpit-ui-api-core";
import { evaluateMothershipAcceptanceCloseout } from "./mothership-acceptance-closeout-core";
import { evaluateAllDevelopmentAcceptance } from "./all-development-acceptance-core";
import { planMembershipCockpitCloseCheck } from "./membership-cockpit-close-check-core";
import { evaluateMembershipClose } from "./membership-close-core";
import { evaluateRevenueRenewalLedger, planRevenueRenewalLedger } from "./revenue-renewal-ledger-core";
import { evaluateRevenueSameLedger, planRevenueSameLedger } from "./revenue-same-ledger-core";
import { BILLING_PERIODS } from "./billing-period-ladder-core";
import { exactChecks, UPSTREAM_ORDERS_MOTHERSHIP_TOTAL } from "./upstream-check-order-core";
import { planRevenueFuel } from "./revenue-fuel-core";

const PENDING = ["deployment", "final_price", "payment_opening", "call_opening"];
const FACES = [
  "mothership_acceptance_closeout",
  "all_development_acceptance",
  "membership_cockpit_close_check",
  "membership_close",
  "revenue_renewal_ledger",
  "revenue_same_ledger",
];

// Row-level reverification of both monthly books (same-ledger
// 12 rows + renewal 24 rows), independent of the accepted flag
// and totals: sequence, per-row cash identity, monthly
// recognised = cumulative delta (>=0), refunds monotonic,
// deferred non-increasing within a cycle and zero at cycle
// ends, final row reconciles totals, allocation derived only
// from the final row, cashout 0. Renewal cash may jump only
// at month 13 (renewers pay), flat otherwise.
function monthlyRowsReverified(
  book: ReturnType<typeof planRevenueSameLedger> | ReturnType<typeof planRevenueRenewalLedger>,
  expectedMonths: number,
  renewalBook: boolean,
): boolean {
  const rows = book.months as Array<Record<string, number>>;
  if (rows.length !== expectedMonths) return false;
  let prevCum = 0, prevDeferred = Infinity, prevRefunded = 0, prevCash = -Infinity;
  for (let i = 0; i < rows.length; i++) {
    const m = rows[i];
    if (m.month !== i + 1) return false;
    const cash = renewalBook ? m.cum_cash_units : book.totals.cash_units;
    if (Math.abs(m.cum_recognized_units + m.deferred_end_units + m.cum_refunded_units - cash) >= 1e-3) return false;
    if (m.recognized_month_units < -1e-9) return false;
    if (Math.abs(m.cum_recognized_units - prevCum - m.recognized_month_units) >= 1e-3) return false;
    if (m.deferred_end_units < -1e-9) return false;
    if (i % 12 !== 0 && m.deferred_end_units > prevDeferred + 1e-3) return false;
    if ((i + 1) % 12 === 0 && m.deferred_end_units !== 0) return false;
    if (m.cum_refunded_units < prevRefunded - 1e-9) return false;
    if (renewalBook && i > 0) {
      const jump = cash - prevCash;
      if (i === 12 ? jump <= 0 : Math.abs(jump) >= 1e-3) return false;
    }
    prevCum = m.cum_recognized_units;
    prevDeferred = m.deferred_end_units;
    prevRefunded = m.cum_refunded_units;
    prevCash = cash;
  }
  const last = rows[rows.length - 1];
  const alloc = book.derived_allocation as unknown as Record<string, number>;
  return (
    last.deferred_end_units === 0 &&
    Math.abs(last.cum_recognized_units - book.totals.recognized_units) < 1e-3 &&
    Math.abs(last.cum_refunded_units - book.totals.refunded_units) < 1e-3 &&
    Math.abs(alloc.recognized_units - last.cum_recognized_units) < 1e-3 &&
    Math.abs(alloc.refunded_units - last.cum_refunded_units) < 1e-3 &&
    alloc.platform_net_units > 0 &&
    alloc.platform_net_units <= last.cum_recognized_units + 1e-3 &&
    alloc.cashout_units === 0
  );
}

// Exact-phase pin for both monthly books at the total layer:
// identity/monotonicity alone let recognition shift between
// months (deferred counter-shifted, totals unchanged) and
// still pass. Expected recognised/deferred/refunded per month
// are re-derived here from the canonical cohorts (same-ledger:
// annual10/semiannual4/quarterly6/monthly5, 2 annual refunders
// at month 6; renewal: 10 subs, 7 renewers, 1 refunder at
// month 18, pay-10-use-12 locked) via BILLING_PERIODS, so any
// phase drift flips the total verdict.
function monthlyRowsExactPhase(
  same: ReturnType<typeof planRevenueSameLedger>,
  renewal: ReturnType<typeof planRevenueRenewalLedger>,
): boolean {
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-3;
  const cohorts = BILLING_PERIODS.map((bp) => ({
    granted: bp.months_granted, paid: bp.months_paid,
    n: { annual: 10, semiannual: 4, quarterly: 6, monthly: 5 }[bp.period],
    refunders: bp.period === "annual" ? 2 : 0,
    refundAt: bp.period === "annual" ? 6 : 0,
  }));
  for (let m = 1; m <= 12; m++) {
    let rec = 0, def = 0;
    for (const c of cohorts) {
      const per = c.paid / c.granted;
      const active = m <= c.granted ? c.n - (c.refundAt > 0 && m > c.refundAt ? c.refunders : 0) : 0;
      rec += active * per;
      def += (c.n - c.refunders) * Math.max(0, c.paid - per * Math.min(m, c.granted));
      if (c.refunders > 0 && m < c.refundAt) def += c.refunders * (c.paid - per * m);
    }
    const row = same.months[m - 1] as unknown as Record<string, number>;
    const refunded = m < 6 ? 0 : 2 * (10 - (10 / 12) * 6);
    if (!near(row.recognized_month_units, rec) || !near(row.deferred_end_units, def) || !near(row.cum_refunded_units, refunded)) return false;
  }
  const per = 10 / 12;
  for (let m = 1; m <= 24; m++) {
    const active = m <= 12 ? 10 : m <= 18 ? 7 : 6;
    const elapsed = m <= 12 ? m : m - 12;
    const base = m <= 12 ? 10 : 6;
    let def = base * Math.max(0, 10 - per * elapsed);
    if (m > 12 && m < 18) def += 10 - per * elapsed;
    const row = renewal.months[m - 1] as unknown as Record<string, number>;
    const refunded = m < 18 ? 0 : 10 - per * 6;
    const cash = m <= 12 ? 100 : 170;
    if (!near(row.recognized_month_units, active * per) || !near(row.deferred_end_units, def) ||
        !near(row.cum_refunded_units, refunded) || !near(row.cum_cash_units, cash)) return false;
  }
  return true;
}

// Exact allocation-bucket pin at the total layer: row reverification
// only bounded platform_net (0, recognised] and cashout 0, so bucket
// swaps / agent-split drift / deferred allocated away still passed
// the total verdict. Both books must match the canonical sample
// exactly: agent channel 40% of final recognised, platform 65% /
// agent 35% of that channel, four buckets at candidate fuel shares
// of platform net (candidate, not final), bucket sum = platform
// net, platform + agent share = final recognised, deferred
// reserved 0 (cycle ends), all buckets finite non-negative.
function allocationBucketsExact(
  same: ReturnType<typeof planRevenueSameLedger>,
  renewal: ReturnType<typeof planRevenueRenewalLedger>,
): boolean {
  const shares = planRevenueFuel().candidate_shares;
  // Candidate shares pinned (40/30/20/10/0, candidate not final):
  // unpinned, share drift with both books following still passed.
  if (!(shares.running_costs === 40 && shares.development_token === 30 &&
        shares.survival_reserve === 20 && shares.owner_living_small_share === 10 &&
        shares.cashout === 0)) return false;
  const near = (a: number, b: number) => Math.abs(a - b) < 2e-3;
  const bookOk = (book: typeof same | typeof renewal) => {
    const a = book.derived_allocation;
    const recognised = book.months[book.months.length - 1].cum_recognized_units;
    const pct = (share: number) => (a.platform_net_units * share) / 100;
    const buckets = [a.running_cost_units, a.development_units, a.survival_reserve_units, a.owner_living_units];
    return (
      buckets.every((x) => Number.isFinite(x) && x >= 0) &&
      near(buckets.reduce((t, x) => t + x, 0), a.platform_net_units) &&
      near(a.platform_net_units + a.agent_share_units, recognised) &&
      near(a.agent_channel_recognized_units, recognised * 0.4) &&
      near(a.platform_from_agent_units, a.agent_channel_recognized_units * 0.65) &&
      near(a.agent_share_units, a.agent_channel_recognized_units * 0.35) &&
      near(a.running_cost_units, pct(shares.running_costs)) &&
      near(a.development_units, pct(shares.development_token)) &&
      near(a.survival_reserve_units, pct(shares.survival_reserve)) &&
      near(a.owner_living_units, pct(shares.owner_living_small_share)) &&
      a.deferred_reserved_units === 0 && shares.cashout === 0 && a.cashout_units === 0
    );
  };
  return bookOk(same) && bookOk(renewal);
}

// Direct-only bucket pin at the total layer: the exact pin above
// runs only the agent sample (40%/65%); direct-only books (agent
// share 0, mother-ship early state) were direct-run in the grand
// verdict but not here, so a direct-only allocation regression
// stayed silent at total. Both canonical books at share 0:
// platform net = full recognised unsplit, agent fields 0, split
// rate honest null (never fake 100%), buckets candidate-exact.
function directOnlyBooks() {
  const same = evaluateRevenueSameLedger({
    counts: { annual: 10, semiannual: 4, quarterly: 6, monthly: 5 },
    monthly_burn_units: 1,
    refund: { period: "annual", subscribers: 2, at_month: 6 },
    agent_channel_share_of_recognized: 0,
    platform_share_of_agent_pct: 65,
  });
  const renewal = evaluateRevenueRenewalLedger({
    annual_subscribers: 10,
    renewers: 7,
    refund_cycle2: { subscribers: 1, at_month: 18 },
    agent_channel_share_of_recognized: 0,
    platform_share_of_agent_pct: 65,
  });
  return { same, renewal };
}

function allocationBucketsDirectOnlyExact(): boolean {
  const { same, renewal } = directOnlyBooks();
  const near = (a: number, b: number) => Math.abs(a - b) < 2e-3;
  const bookOk = (book: typeof same | typeof renewal) => {
    const a = book.derived_allocation;
    const recognised = book.months[book.months.length - 1].cum_recognized_units;
    const pct = (share: number) => (a.platform_net_units * share) / 100;
    const buckets = [a.running_cost_units, a.development_units, a.survival_reserve_units, a.owner_living_units];
    return (
      book.accepted === true &&
      a.direct_only_no_agent_split === true &&
      a.platform_share_of_agent_pct === null &&
      a.agent_channel_recognized_units === 0 &&
      a.platform_from_agent_units === 0 &&
      a.agent_share_units === 0 &&
      near(a.platform_net_units, recognised) &&
      buckets.every((x) => Number.isFinite(x) && x >= 0) &&
      near(buckets.reduce((t, x) => t + x, 0), a.platform_net_units) &&
      near(a.running_cost_units, pct(40)) &&
      near(a.development_units, pct(30)) &&
      near(a.survival_reserve_units, pct(20)) &&
      near(a.owner_living_units, pct(10)) &&
      a.deferred_reserved_units === 0 && a.cashout_units === 0 &&
      book.price === null && book.purchasable === false
    );
  };
  return bookOk(same) && bookOk(renewal);
}

// Direct-only summary body: the check above only reported
// pass/fail, so the direct-only facts themselves (agent share
// 0 both books, platform = full recognised, split rate honest
// null never fake 100%) were invisible at total/frontend.
function directOnlySummary() {
  const { same, renewal } = directOnlyBooks();
  const eq = (book: typeof same | typeof renewal) =>
    Math.abs(book.derived_allocation.platform_net_units -
      book.months[book.months.length - 1].cum_recognized_units) < 2e-3;
  const sa = same.derived_allocation, ra = renewal.derived_allocation;
  return {
    same_ledger_agent_share_units: sa.agent_share_units,
    renewal_agent_share_units: ra.agent_share_units,
    same_ledger_platform_share_of_agent_pct: sa.platform_share_of_agent_pct,
    renewal_platform_share_of_agent_pct: ra.platform_share_of_agent_pct,
    same_ledger_platform_equals_recognized: eq(same),
    renewal_platform_equals_recognized: eq(renewal),
    books_agree:
      sa.agent_share_units === ra.agent_share_units &&
      sa.platform_share_of_agent_pct === ra.platform_share_of_agent_pct &&
      eq(same) === eq(renewal) &&
      sa.direct_only_no_agent_split === true &&
      ra.direct_only_no_agent_split === true,
    summary_zh: "直营双账代理份额0 · 平台全额 · 分成率诚实空",
  };
}

// Owner actual-share pin at the total layer: bucket pins bound
// owner units at candidate 10% but the total verdict never named
// or exposed the owner's actual share of platform net, so a
// derived-share regression (actual drifting toward the 20% cap,
// or last-smallest flipping) stayed invisible at total. Both
// books: actual = owner/platform_net = candidate 10%, <= cap
// 20%, owner last-smallest, candidate-not-final honest.
function ownerActualShareTotal(
  same: ReturnType<typeof planRevenueSameLedger>,
  renewal: ReturnType<typeof planRevenueRenewalLedger>,
): boolean {
  const bookOk = (book: typeof same | typeof renewal) => {
    const a = book.derived_allocation as any;
    return (
      a.owner_share_max === 0.2 &&
      typeof a.owner_share_of_platform_net === "number" &&
      Number.isFinite(a.owner_share_of_platform_net) &&
      Math.abs(a.owner_share_of_platform_net - a.owner_living_units / a.platform_net_units) <= 2e-4 &&
      Math.abs(a.owner_share_of_platform_net - 0.1) <= 2e-4 &&
      a.owner_share_of_platform_net <= a.owner_share_max + 1e-9 &&
      a.owner_last_smallest === true &&
      a.shares_are_candidate_not_final === true
    );
  };
  return bookOk(same) && bookOk(renewal);
}

// All-bucket actual-share pin at the total layer: owner pin above
// exposed only the owner's actual share; the other four buckets'
// actual shares of platform net stayed invisible at total, so a
// running/development swap keeping owner at 10% passed unnamed.
// Both books (same-ledger 12m + renewal 24m): five actual shares
// each = bucket/platform_net, pinned 40/30/20/10/0 candidate,
// sum = 1, cashout 0, both books agree, candidate-not-final.
function allBucketActualSharesTotal(
  same: ReturnType<typeof planRevenueSameLedger>,
  renewal: ReturnType<typeof planRevenueRenewalLedger>,
): boolean {
  const want: Record<string, number> = {
    running_costs: 0.4, development_token: 0.3, survival_reserve: 0.2,
    owner_living_small_share: 0.1, cashout: 0,
  };
  const bookOk = (book: typeof same | typeof renewal) => {
    const a = book.derived_allocation as any;
    const s = a.actual_shares_of_platform_net;
    if (!s || typeof s !== "object") return false;
    const units: Record<string, number> = {
      running_costs: a.running_cost_units, development_token: a.development_units,
      survival_reserve: a.survival_reserve_units,
      owner_living_small_share: a.owner_living_units, cashout: a.cashout_units,
    };
    return (
      a.platform_net_units > 0 &&
      Object.keys(want).every((k) =>
        typeof s[k] === "number" && Number.isFinite(s[k]) &&
        Math.abs(s[k] - want[k]) <= 2e-4 &&
        Math.abs(s[k] - units[k] / a.platform_net_units) <= 2e-4) &&
      Math.abs(Object.keys(want).reduce((t, k) => t + s[k], 0) - 1) <= 2e-4 &&
      a.shares_are_candidate_not_final === true
    );
  };
  const ss = (same.derived_allocation as any).actual_shares_of_platform_net;
  const rs = (renewal.derived_allocation as any).actual_shares_of_platform_net;
  return bookOk(same) && bookOk(renewal) &&
    !!ss && !!rs && Object.keys(want).every((k) => Math.abs(ss[k] - rs[k]) <= 2e-4);
}

export function evaluateMothershipTotalAcceptance(
  backends: UiBackends,
  input: Record<string, unknown> = {},
) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("bad_mothership_total_acceptance_input");
  }
  if ((input as any)["can_deploy"] === true || (input as any)["deployed"] === true) {
    throw new Error("mothership_total_acceptance_violation:deploy_claimed_before_nod");
  }
  const closeout = evaluateMothershipAcceptanceCloseout(backends, input);
  const allDev = evaluateAllDevelopmentAcceptance(backends, input);
  const mc = planMembershipCockpitCloseCheck(backends, typeof input.today === "string" ? input.today : undefined);
  const member = evaluateMembershipClose(backends, input);
  const renewal = planRevenueRenewalLedger();
  const same = planRevenueSameLedger();
  const checks = [
    { name: "closeout_pass", pass: closeout.closeout_pass && exactChecks(closeout.checks, "name", UPSTREAM_ORDERS_MOTHERSHIP_TOTAL.closeout) },
    { name: "all_development_acceptance_pass", pass: allDev.acceptance_pass && exactChecks(allDev.checks, "name", UPSTREAM_ORDERS_MOTHERSHIP_TOTAL.all_development) },
    {
      name: "membership_cockpit_wired",
      pass:
        mc.aligned && exactChecks(mc.checks, "name", UPSTREAM_ORDERS_MOTHERSHIP_TOTAL.membership_cockpit) &&
        mc.summary.membership_ops_wired === mc.summary.membership_ops_total &&
        mc.summary.cockpit_ui_wired === mc.summary.cockpit_ui_total &&
        mc.summary.methods_injected === mc.summary.methods_total,
    },
    { name: "membership_close_pass", pass: member.close_pass && exactChecks(member.checks, "name", UPSTREAM_ORDERS_MOTHERSHIP_TOTAL.membership_close) },
    {
      name: "revenue_renewal_ledger_monthly",
      pass:
        renewal.accepted && renewal.months.length === 24 &&
        renewal.totals.deferred_end_units === 0 &&
        renewal.derived_allocation.cashout_units === 0 &&
        renewal.cost_exposed === false && renewal.price === null &&
        renewal.sellable === 0 && renewal.transactions === 0 &&
        renewal.pending.every((x) => PENDING.includes(x)),
    },
    {
      name: "revenue_same_ledger_monthly",
      pass:
        same.accepted && same.months.length === 12 &&
        same.totals.deferred_end_units === 0 &&
        same.derived_allocation.cashout_units === 0 &&
        same.cost_exposed === false && same.price === null &&
        same.sellable === 0 && same.transactions === 0 &&
        same.pending.every((x) => PENDING.includes(x)),
    },
    {
      name: "revenue_monthly_rows_reverified",
      pass: monthlyRowsReverified(same, 12, false) && monthlyRowsReverified(renewal, 24, true),
    },
    {
      name: "revenue_monthly_rows_exact_phase",
      pass: monthlyRowsExactPhase(same, renewal),
    },
    {
      name: "revenue_allocation_buckets_exact",
      pass: allocationBucketsExact(same, renewal),
    },
    {
      name: "revenue_allocation_buckets_direct_only_exact",
      pass: allocationBucketsDirectOnlyExact(),
    },
    {
      name: "owner_actual_share_total",
      pass: ownerActualShareTotal(same, renewal),
    },
    {
      name: "same_ledger_all_bucket_actual_shares_total",
      pass: allBucketActualSharesTotal(same, renewal),
    },
    {
      name: "pending_reserved_only",
      pass:
        JSON.stringify(closeout.pending) === JSON.stringify(PENDING) &&
        JSON.stringify(allDev.pending) === JSON.stringify(PENDING) &&
        JSON.stringify([...mc.pending]) === JSON.stringify(PENDING) &&
        member.pending.every((p) => PENDING.includes(p)) &&
        same.pending.every((p) => PENDING.includes(p)),
    },
    {
      name: "record_consistent",
      pass: closeout.record_date === allDev.record_date && closeout.record_date === member.record_date,
    },
    {
      name: "deploy_honestly_blocked",
      pass: closeout.blockers.length >= 1 && allDev.blockers.length >= 1 &&
        closeout.can_deploy === false && allDev.can_deploy === false && mc.can_deploy === false,
    },
    {
      name: "no_face_claims_deployed_or_purchasable",
      pass: [closeout, allDev, mc, member].every((f) => f.deployed === false && f.purchasable === false),
    },
    {
      name: "price_null_sellable_zero",
      pass: [closeout, allDev, mc, member, renewal, same].every((f) => f.price === null && f.sellable === 0) && renewal.purchasable === false && same.purchasable === false &&
        closeout.transactions === 0 && allDev.transactions === 0 && mc.transactions === 0,
    },
  ];
  const pass = checks.every((c) => c.pass);
  return {
    ok: true as const,
    total_pass: pass,
    aligned: pass,
    faces: [...FACES],
    record_date: closeout.record_date,
    settled_count: closeout.settled_count,
    pending_count: PENDING.length,
    pending: [...PENDING],
    // Pending/blockers zh single-source from all-development
    // acceptance face: this total dropped them, frontend
    // hardcoded 部署/定价/付费/通话 and never named deploy
    // blockers — drift had no truth to pin.
    pending_zh: [...allDev.pending_zh],
    blockers: [...closeout.blockers],
    blocker_count: allDev.blocker_count,
    blockers_zh: allDev.blockers_zh,
    checks,
    owner_share_of_platform_net: (same.derived_allocation as any).owner_share_of_platform_net,
    same_ledger_actual_shares: (same.derived_allocation as any).actual_shares_of_platform_net,
    renewal_ledger_actual_shares: (renewal.derived_allocation as any).actual_shares_of_platform_net,
    owner_share_max: (same.derived_allocation as any).owner_share_max,
    // Dual-book cap summary: total previously exposed only the
    // same-ledger cap, so renewal cap/last drift was invisible
    // at total even though ownerActualShareTotal checked both.
    owner_share_summary: {
      same_ledger_share: (same.derived_allocation as any).owner_share_of_platform_net,
      renewal_share: (renewal.derived_allocation as any).owner_share_of_platform_net,
      books_agree:
        (same.derived_allocation as any).owner_share_of_platform_net ===
          (renewal.derived_allocation as any).owner_share_of_platform_net &&
        (same.derived_allocation as any).owner_share_max ===
          (renewal.derived_allocation as any).owner_share_max &&
        (same.derived_allocation as any).owner_last_smallest ===
          (renewal.derived_allocation as any).owner_last_smallest,
      same_ledger_owner_share_max: (same.derived_allocation as any).owner_share_max,
      renewal_owner_share_max: (renewal.derived_allocation as any).owner_share_max,
      same_ledger_owner_last_smallest: (same.derived_allocation as any).owner_last_smallest,
      renewal_owner_last_smallest: (renewal.derived_allocation as any).owner_last_smallest,
      // Derived from both books, never hardcoded: a book flipping
      // to final must surface here instead of a literal true.
      shares_are_candidate_not_final:
        (same.derived_allocation as any).shares_are_candidate_not_final === true &&
        (renewal.derived_allocation as any).shares_are_candidate_not_final === true,
    },
    // Cap headroom per book, derived from both books (grand
    // face exposes it; total face previously hid the margin).
    owner_cap_headroom_summary: (() => {
      const head = (a: any): number | null => a.owner_share_of_platform_net === null ? null : a.owner_share_max - a.owner_share_of_platform_net;
      const util = (a: any): number | null => a.owner_share_of_platform_net === null || !(a.owner_share_max > 0) ? null : a.owner_share_of_platform_net / a.owner_share_max;
      const sh = head(same.derived_allocation), rh = head(renewal.derived_allocation);
      const su = util(same.derived_allocation), ru = util(renewal.derived_allocation);
      const sShare = same.derived_allocation.owner_share_of_platform_net, rShare = renewal.derived_allocation.owner_share_of_platform_net;
      const sr = sShare !== null && sShare > 0 && sh !== null ? sh / sShare : null; const rr = rShare !== null && rShare > 0 && rh !== null ? rh / rShare : null; const sc = sShare !== null && sShare > 0 ? same.derived_allocation.owner_share_max / sShare : null; const rc = rShare !== null && rShare > 0 ? renewal.derived_allocation.owner_share_max / rShare : null;
      return { same_ledger_headroom: sh, renewal_headroom: rh, same_ledger_cap_utilization: su, renewal_cap_utilization: ru, same_ledger_headroom_to_share_ratio: sr, renewal_headroom_to_share_ratio: rr, same_ledger_cap_to_share_ratio: sc, renewal_cap_to_share_ratio: rc, cap_to_share_ratio_delta: rc !== null && sc !== null ? rc - sc : null, headroom_to_share_ratio_delta: rr !== null && sr !== null ? rr - sr : null, headroom_delta: rh !== null && sh !== null ? rh - sh : null, cap_utilization_delta: ru !== null && su !== null ? ru - su : null, headroom_delta_relative: sh !== null && rh !== null ? (sh !== 0 ? (rh - sh) / Math.abs(sh) : rh === sh ? 0 : null) : null, cap_utilization_delta_relative: su !== null && ru !== null ? (su !== 0 ? (ru - su) / Math.abs(su) : ru === su ? 0 : null) : null, cap_utilization_delta_direction: su === null || ru === null ? null : ru === su ? "equal" : ru > su ? "renewal_higher" : "renewal_lower", headroom_delta_direction: rh === null || sh === null ? null : rh === sh ? "equal" : rh > sh ? "renewal_higher" : "renewal_lower", cap_to_share_ratio_delta_relative: sc !== null && rc !== null ? (sc !== 0 ? (rc - sc) / Math.abs(sc) : rc === sc ? 0 : null) : null, headroom_to_share_ratio_delta_relative: sr !== null && rr !== null ? (sr !== 0 ? (rr - sr) / Math.abs(sr) : rr === sr ? 0 : null) : null, cap_to_share_ratio_delta_direction: sc === null || rc === null ? null : rc === sc ? "equal" : rc > sc ? "renewal_higher" : "renewal_lower", headroom_to_share_ratio_delta_direction: sr === null || rr === null ? null : rr === sr ? "equal" : rr > sr ? "renewal_higher" : "renewal_lower", cap_to_share_ratio_multiple: sc !== null && rc !== null && sc !== 0 ? rc / sc : null, headroom_to_share_ratio_multiple: sr !== null && rr !== null && sr !== 0 ? rr / sr : null, cap_to_share_ratio_multiple_direction: sc !== null && rc !== null && sc !== 0 ? rc === sc ? "equal" : rc > sc ? "renewal_higher" : "renewal_lower" : null, headroom_to_share_ratio_multiple_direction: sr !== null && rr !== null && sr !== 0 ? rr === sr ? "equal" : rr > sr ? "renewal_higher" : "renewal_lower" : null, ratio_multiples_agree: sc !== null && rc !== null && sc !== 0 && sr !== null && rr !== null && sr !== 0 ? rc / sc === rr / sr : null, books_agree: sh === rh && su === ru && sr === rr && sc === rc, shares_are_candidate_not_final: (same.derived_allocation as any).shares_are_candidate_not_final === true && (renewal.derived_allocation as any).shares_are_candidate_not_final === true };
    })(),
    // Candidate body beside actual shares (membership-close
    // exposes it; total hid it behind the candidate flag).
    direct_only_summary: directOnlySummary(),
    candidate_shares: { ...planRevenueFuel().candidate_shares },
    shares_are_candidate_not_final:
      (same.derived_allocation as any).shares_are_candidate_not_final === true &&
      (renewal.derived_allocation as any).shares_are_candidate_not_final === true,
    can_deploy: false,
    can_open_income: false,
    sellable: 0,
    transactions: 0,
    price: null,
    purchasable: false,
    deployed: false,
  };
}

export function planMothershipTotalAcceptance(backends: UiBackends, today?: string) {
  const day =
    today ??
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
  return evaluateMothershipTotalAcceptance(backends, { today: day });
}
