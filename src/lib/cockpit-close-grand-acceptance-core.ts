// Cockpit close grand acceptance 收尾大总核 (掌舵人 2026-12-23
// 等全部开发完后再部署): close-total proved closing-stage /
// mothership-final / package-close, but membership-close and
// membership-cockpit-close-check landed after it and were in no
// total — a regression in either would stay silent. ONE grand
// verdict over the three: all pass, membership pending is the
// reserved subset of cockpit pending, operational/UI wiring
// counts full. Pass never means deployable/purchasable:
// can_deploy/can_open_income false, price=null, sellable=0,
// deployed=false until all dev done and helmsman nods.
import type { UiBackends } from "./cockpit-ui-api-core";
import { evaluateCockpitCloseTotalAcceptance } from "./cockpit-close-total-acceptance-core";
import { evaluateMembershipClose } from "./membership-close-core";
import { planMembershipCockpitCloseCheck } from "./membership-cockpit-close-check-core";
import { evaluateAllDevelopmentAcceptance } from "./all-development-acceptance-core";
import { evaluateMothershipTotalAcceptance } from "./mothership-total-acceptance-core";
import { evaluateRevenueRenewalLedger, planRevenueRenewalLedger } from "./revenue-renewal-ledger-core";
import { evaluateRevenueSameLedger, planRevenueSameLedger } from "./revenue-same-ledger-core";
import { meterCapacityPool } from "./capacity-pool-core";
import { planRevenueFuel } from "./revenue-fuel-core";
import { exactChecks, UPSTREAM_ORDERS_GRAND } from "./upstream-check-order-core";

const PENDING = ["deployment", "final_price", "payment_opening", "call_opening"];
const MEMBERSHIP_PENDING = ["final_price", "payment_opening", "deployment"];

// Exact allocation-bucket pin at the grand layer: the grand
// direct same-ledger/renewal checks only bounded cashout 0, so
// bucket swaps / agent-split drift / deferred allocated away
// in either book would not flip the grand verdict on its own
// direct faces. Both books must match the canonical sample
// exactly: agent channel 40% of final recognised, platform
// 65% / agent 35%, four buckets at candidate fuel shares of
// platform net (candidate, not final), bucket sum = platform
// net, platform + agent share = final recognised, deferred
// reserved 0, all buckets finite non-negative, cashout 0.
function allocationBucketsExact(
  same: ReturnType<typeof planRevenueSameLedger>,
  renewal: ReturnType<typeof planRevenueRenewalLedger>,
): boolean {
  const fuel = planRevenueFuel();
  const shares = fuel.candidate_shares;
  // Shares were read from the fuel face unpinned: share drift
  // with both books following it would pass. Pin the canonical
  // candidate sample exactly (candidate, not final).
  if (
    shares.running_costs !== 40 || shares.development_token !== 30 ||
    shares.survival_reserve !== 20 || shares.owner_living_small_share !== 10 ||
    shares.cashout !== 0 || fuel.shares_are_candidate_not_final !== true
  ) return false;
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
      a.deferred_reserved_units === 0 && a.cashout_units === 0
    );
  };
  return bookOk(same) && bookOk(renewal);
}

// Direct-only (no agent channel, mother-ship early state just
// landed in both books) was in no grand direct face: run both
// canonical books at agent share 0 — platform net is the full
// recognised amount unsplit, agent fields 0, split rate honest
// null (never fake 100%), buckets still candidate-exact.
function allocationBucketsDirectOnlyExact(): boolean {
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
  const near = (a: number, b: number) => Math.abs(a - b) < 2e-3;
  const bookOk = (book: typeof same | typeof renewal) => {
    const a = book.derived_allocation;
    const recognised = book.months[book.months.length - 1].cum_recognized_units;
    const pct = (share: number) => (a.platform_net_units * share) / 100;
    return (
      book.accepted === true &&
      a.direct_only_no_agent_split === true &&
      a.platform_share_of_agent_pct === null &&
      a.agent_channel_recognized_units === 0 &&
      a.platform_from_agent_units === 0 &&
      a.agent_share_units === 0 &&
      near(a.platform_net_units, recognised) &&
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

export function evaluateCockpitCloseGrandAcceptance(
  backends: UiBackends,
  input: Record<string, unknown> = {},
) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("bad_cockpit_close_grand_acceptance_input");
  }
  const total = evaluateCockpitCloseTotalAcceptance(backends, input);
  const membership = evaluateMembershipClose(backends, input);
  const wiring = planMembershipCockpitCloseCheck(backends, typeof input.today === "string" ? input.today : undefined);
  // Newer faces landed after the grand verdict (all-development
  // acceptance incl. same-ledger monthly, mothership total,
  // revenue renewal 24-month) were in no grand total — a
  // regression in any would stay silent. Run all three for real.
  const allDev = evaluateAllDevelopmentAcceptance(backends, input);
  const mothershipTotal = evaluateMothershipTotalAcceptance(backends, input);
  const renewal = planRevenueRenewalLedger();
  // Same-ledger 12-month face was only carried indirectly via
  // all-development/membership-close; run it directly so its
  // own regression flips the grand verdict.
  const sameLedger = planRevenueSameLedger();
  // Capacity-pool face (unified CF pool, just deepened) was in
  // no grand total; run it directly: logical 1GiB quota pooled
  // over small physical use, no separate paid pool, no paid
  // capacity burned pre-revenue.
  const pool = meterCapacityPool({
    repos: [{ tier: "expanded", usedBytes: 1024 * 1024 }],
    opsUsedToday: 0,
    logicalQuotas: [1024 * 1024 * 1024],
  });
  // Deepened pool fields (per-tier used bytes, repo/ops
  // headroom+state, admission queueing) were only proven by
  // one happy sample above; run the boundary scenarios for
  // real so admission/headroom regressions flip the verdict.
  const poolTiered = meterCapacityPool({
    repos: [
      { tier: "free", usedBytes: 4 * 1024 * 1024 },
      { tier: "expanded", usedBytes: 1024 * 1024 },
      { tier: "admin", usedBytes: 0 },
    ],
    opsUsedToday: 800,
    logicalQuotas: [1024 * 1024 * 1024, 10 * 1024 * 1024 * 1024],
  });
  const poolOpsExhausted = meterCapacityPool({ repos: [], opsUsedToday: 1000 });
  const poolOver = meterCapacityPool({
    repos: Array.from({ length: 4 }, () => ({ tier: "expanded", usedBytes: 32 * 1024 * 1024 })),
    opsUsedToday: 0,
  });
  const poolRepoFull = meterCapacityPool({
    repos: Array.from({ length: 1000 }, () => ({ tier: "free", usedBytes: 0 })),
    opsUsedToday: 0,
  });
  // Admission boundaries themselves were unproven: headroom
  // exactly one free quota admits, one byte less queues;
  // ops 999 / repos 999 still admit; garbage rows/ops/quotas
  // are rejected price=null, never admitted.
  const exactRepos = (extra: number) => [
    { tier: "expanded", usedBytes: 32 * 1024 * 1024 },
    { tier: "expanded", usedBytes: 32 * 1024 * 1024 },
    { tier: "free", usedBytes: 28696832 + extra },
  ];
  const poolExact = meterCapacityPool({ repos: exactRepos(0), opsUsedToday: 0 });
  const poolOneShort = meterCapacityPool({ repos: exactRepos(1), opsUsedToday: 0 });
  const poolOps999 = meterCapacityPool({ repos: [], opsUsedToday: 999 });
  // Partial ops: now 10, tomorrow 23 — the only computed-growth
  // scenario with real gain; exact-quota computed is gain 0, so
  // a growth formula stuck at 0 would pass the grand check.
  const poolOps990 = meterCapacityPool({ repos: [], opsUsedToday: 990 });
  const poolRepo999 = meterCapacityPool({
    repos: Array.from({ length: 999 }, () => ({ tier: "free", usedBytes: 0 })),
    opsUsedToday: 0,
  });
  const poolBadRow = meterCapacityPool({ repos: [{ tier: "bogus", usedBytes: 0 }], opsUsedToday: 0 });
  const poolBadOps = meterCapacityPool({ repos: [], opsUsedToday: -1 });
  const poolBadQuota = meterCapacityPool({ repos: [], opsUsedToday: 0, logicalQuotas: [-1] });
  // Queueing reasons (admission_blockers, just landed) were in
  // no grand total: each failed leg must be named, empty
  // exactly when admission is open, all three legs together
  // named in order — a silent queue flips the verdict.
  const poolAllBlocked = meterCapacityPool({
    repos: Array.from({ length: 1000 }, () => ({ tier: "expanded", usedBytes: 1024 * 1024 })),
    opsUsedToday: 1000,
  });
  const poolOverCap = meterCapacityPool({
    repos: [{ tier: "free", usedBytes: 32 * 1024 * 1024 + 1 }],
    opsUsedToday: 0,
  });
  const checks = [
    { name: "close_total_pass", pass: total.total_pass && exactChecks(total.checks, "name", UPSTREAM_ORDERS_GRAND.close_total) },
    { name: "membership_close_pass", pass: membership.close_pass && exactChecks(membership.checks, "name", UPSTREAM_ORDERS_GRAND.membership_close) },
    {
      name: "membership_cockpit_check_aligned",
      pass:
        wiring.aligned &&
        wiring.checks.every((c) => c.pass) &&
        wiring.summary.membership_ops_wired === wiring.summary.membership_ops_total &&
        wiring.summary.cockpit_ui_wired === wiring.summary.cockpit_ui_total &&
        wiring.summary.columns === 20,
    },
    { name: "all_development_acceptance_pass", pass: allDev.acceptance_pass && exactChecks(allDev.checks, "name", UPSTREAM_ORDERS_GRAND.all_development) && allDev.can_deploy === false && allDev.price === null },
    { name: "mothership_total_pass", pass: mothershipTotal.total_pass && exactChecks(mothershipTotal.checks, "name", UPSTREAM_ORDERS_GRAND.mothership_total) && mothershipTotal.can_deploy === false && mothershipTotal.price === null },
    {
      name: "revenue_renewal_ledger_accepted",
      pass:
        renewal.accepted === true &&
        renewal.months.length === 24 &&
        renewal.totals.deferred_end_units === 0 &&
        renewal.cost_exposed === false &&
        renewal.price === null &&
        renewal.sellable === 0 &&
        renewal.pending.every((x) => PENDING.includes(x)),
    },
    {
      name: "revenue_same_ledger_monthly",
      pass:
        sameLedger.accepted === true &&
        sameLedger.months.length === 12 &&
        sameLedger.totals.deferred_end_units === 0 &&
        sameLedger.derived_allocation.cashout_units === 0 &&
        sameLedger.cost_exposed === false &&
        sameLedger.price === null &&
        sameLedger.sellable === 0 &&
        sameLedger.pending.every((x) => PENDING.includes(x)),
    },
    {
      name: "revenue_allocation_buckets_exact",
      pass: allocationBucketsExact(sameLedger, renewal),
    },
    {
      name: "revenue_allocation_buckets_direct_only_exact",
      pass: allocationBucketsDirectOnlyExact(),
    },
    {
      // Owner share was only carried via sub-face booleans
      // (membership-close / mothership-total); grand direct
      // faces pinned bucket units but never the actual share
      // ratio, cap, or owner-last — a lying share field could
      // hide behind exact buckets. Reverify both books here.
      name: "revenue_owner_actual_share_grand_direct",
      pass: [sameLedger, renewal].every((book) => {
        const a = book.derived_allocation;
        return (
          a.owner_share_max === 0.2 &&
          a.owner_last_smallest === true &&
          typeof a.owner_share_of_platform_net === "number" &&
          Math.abs(a.owner_share_of_platform_net - a.owner_living_units / a.platform_net_units) <= 2e-4 &&
          Math.abs(a.owner_share_of_platform_net - 0.1) <= 2e-4 &&
          a.owner_share_of_platform_net <= a.owner_share_max + 1e-9 &&
          a.owner_living_units < a.survival_reserve_units &&
          a.owner_living_units <= a.development_units &&
          a.owner_living_units <= a.running_cost_units
        );
      }) && sameLedger.derived_allocation.owner_share_of_platform_net ===
        renewal.derived_allocation.owner_share_of_platform_net,
    },
    {
      // All-bucket actual shares were only carried via the
      // mothership-total boolean; grand direct faces pinned
      // bucket units + owner share only, so a running/development
      // actual-share swap keeping owner 10% passed unnamed here
      // and the grand payload exposed no shares. Reverify both
      // books: five actual shares = bucket/platform_net, pinned
      // 40/30/20/10/0 candidate, sum=1, cashout 0, books agree.
      name: "revenue_all_bucket_actual_shares_grand_direct",
      pass: (() => {
        const want: Record<string, number> = {
          running_costs: 0.4, development_token: 0.3, survival_reserve: 0.2,
          owner_living_small_share: 0.1, cashout: 0,
        };
        const bookOk = (book: typeof sameLedger | typeof renewal) => {
          const a = book.derived_allocation as any;
          const sh = a.actual_shares_of_platform_net;
          if (!sh || typeof sh !== "object" || Array.isArray(sh)) return false;
          // Exact keys: a ghost bucket riding along with the five
          // candidate shares must fail the grand check, not pass
          // unnamed (frontend already exact-keys the payload).
          if (Object.keys(sh).length !== Object.keys(want).length ||
              !Object.keys(want).every((k) => k in sh)) return false;
          const units: Record<string, number> = {
            running_costs: a.running_cost_units, development_token: a.development_units,
            survival_reserve: a.survival_reserve_units,
            owner_living_small_share: a.owner_living_units, cashout: a.cashout_units,
          };
          return (
            a.platform_net_units > 0 &&
            Object.keys(want).every((k) =>
              typeof sh[k] === "number" && Number.isFinite(sh[k]) &&
              Math.abs(sh[k] - want[k]) <= 2e-4 &&
              Math.abs(sh[k] - units[k] / a.platform_net_units) <= 2e-4) &&
            Math.abs(Object.keys(want).reduce((t, k) => t + sh[k], 0) - 1) <= 2e-4 &&
            a.shares_are_candidate_not_final === true
          );
        };
        const ss = (sameLedger.derived_allocation as any).actual_shares_of_platform_net;
        const rs = (renewal.derived_allocation as any).actual_shares_of_platform_net;
        return bookOk(sameLedger) && bookOk(renewal) && !!ss && !!rs &&
          Object.keys(want).every((k) => Math.abs(ss[k] - rs[k]) <= 2e-4);
      })(),
    },
    {
      name: "capacity_pool_unified_direct",
      pass:
        pool.ok === true &&
        pool.pool_scope === "cf_account_unified" &&
        pool.paid_users_separate_pool === false &&
        pool.allocation === "pooled_logical_reuse" &&
        pool.physical_reserved_bytes === 0 &&
        (pool.oversubscription_ratio ?? 0) > 1 &&
        pool.paid_capacity_burned === false &&
        pool.price === null &&
        pool.purchasable === false,
    },
    {
      name: "capacity_pool_admission_headroom_direct",
      pass:
        poolTiered.ok === true &&
        poolTiered.used_bytes_by_tier.free === 4 * 1024 * 1024 &&
        poolTiered.used_bytes_by_tier.expanded === 1024 * 1024 &&
        poolTiered.used_bytes_by_tier.free + poolTiered.used_bytes_by_tier.expanded + poolTiered.used_bytes_by_tier.admin === poolTiered.used_bytes &&
        poolTiered.repo_headroom === 997 &&
        poolTiered.ops_headroom_today === 200 &&
        poolTiered.ops_state === "warn" &&
        poolTiered.admission_new_free_repo === true &&
        (poolTiered.logical_vs_pool_ratio ?? 0) > 1 &&
        poolOpsExhausted.ok === true &&
        poolOpsExhausted.ops_state === "exhausted" &&
        poolOpsExhausted.ops_headroom_today === 0 &&
        poolOpsExhausted.admission_new_free_repo === false &&
        poolOver.ok === true &&
        poolOver.state === "over_free_pool" &&
        poolOver.overage_bytes > 0 &&
        poolOver.paid_coverage_required === true &&
        poolOver.admission_new_free_repo === false &&
        poolOver.paid_capacity_burned === false &&
        poolOver.price === null &&
        poolRepoFull.ok === true &&
        poolRepoFull.repo_headroom === 0 &&
        poolRepoFull.admission_new_free_repo === false,
    },
    {
      name: "capacity_pool_admission_boundary_direct",
      pass:
        poolExact.ok === true &&
        poolExact.headroom_bytes === 4 * 1024 * 1024 &&
        poolExact.admission_new_free_repo === true &&
        poolOneShort.ok === true &&
        poolOneShort.headroom_bytes === 4 * 1024 * 1024 - 1 &&
        poolOneShort.admission_new_free_repo === false &&
        poolOneShort.paid_capacity_burned === false &&
        poolOps999.ok === true &&
        poolOps999.ops_headroom_today === 1 &&
        poolOps999.admission_new_free_repo === true &&
        poolRepo999.ok === true &&
        poolRepo999.repo_headroom === 1 &&
        poolRepo999.admission_new_free_repo === true &&
        poolBadRow.ok === false && poolBadRow.price === null &&
        poolBadOps.ok === false && poolBadOps.price === null &&
        poolBadQuota.ok === false && poolBadQuota.price === null &&
        poolOverCap.ok === false && poolOverCap.price === null,
    },
    {
      name: "capacity_pool_admission_blockers_direct",
      pass:
        poolExact.ok === true &&
        JSON.stringify(poolExact.admission_blockers) === "[]" &&
        poolOneShort.ok === true &&
        JSON.stringify(poolOneShort.admission_blockers) === '["headroom_below_free_quota"]' &&
        poolOpsExhausted.ok === true &&
        JSON.stringify(poolOpsExhausted.admission_blockers) === '["ops_exhausted"]' &&
        poolRepoFull.ok === true &&
        JSON.stringify(poolRepoFull.admission_blockers) === '["repo_count_full"]' &&
        poolAllBlocked.ok === true &&
        JSON.stringify(poolAllBlocked.admission_blockers) ===
          '["repo_count_full","headroom_below_free_quota","ops_exhausted"]' &&
        [pool, poolTiered, poolExact, poolOps999, poolRepo999, poolOneShort,
         poolOpsExhausted, poolOver, poolRepoFull, poolAllBlocked].every(
          (x) => x.ok === true &&
            x.admission_new_free_repo === (x.admission_blockers.length === 0) &&
            x.price === null),
    },
    {
      // Queue guidance (next step per blocker) was in no grand
      // total: admitted none, ops leg retry-after-reset only,
      // space/count legs upgrade-or-wait, guidance tracks
      // blockers exactly in every scenario.
      name: "capacity_pool_admission_guidance_direct",
      pass:
        poolExact.ok === true &&
        JSON.stringify(poolExact.admission_queue_guidance) === "[]" &&
        poolOpsExhausted.ok === true &&
        JSON.stringify(poolOpsExhausted.admission_queue_guidance) ===
          '[{"blocker":"ops_exhausted","action":"retry_next_day","retry":"ops_daily_reset"}]' &&
        poolAllBlocked.ok === true &&
        JSON.stringify(poolAllBlocked.admission_queue_guidance.map((g) => g.action)) ===
          '["upgrade_or_wait","upgrade_or_wait","retry_next_day"]' &&
        [pool, poolTiered, poolExact, poolOps999, poolRepo999, poolOneShort,
         poolOpsExhausted, poolOver, poolRepoFull, poolAllBlocked].every(
          (x) => x.ok === true &&
            x.admission_queue_guidance.length === x.admission_blockers.length &&
            x.admission_queue_guidance.every((g, i) => g.blocker === x.admission_blockers[i]) &&
            x.price === null),
    },
    {
      // Combined queue verdict: mixed blockers must all clear,
      // neither upgrade nor tomorrow alone admits, actions
      // deduped, shortfalls quantified; admitted summary empty.
      name: "capacity_pool_admission_queue_summary_direct",
      pass:
        poolExact.ok === true &&
        poolExact.admission_queue_summary.queued === false &&
        JSON.stringify(poolExact.admission_queue_summary.actions) === "[]" &&
        poolOpsExhausted.ok === true &&
        poolOpsExhausted.admission_queue_summary.retry_next_day_alone_admits === true &&
        poolOpsExhausted.admission_queue_summary.upgrade_alone_admits === false &&
        poolAllBlocked.ok === true &&
        poolAllBlocked.admission_queue_summary.all_blockers_must_clear === true &&
        poolAllBlocked.admission_queue_summary.upgrade_alone_admits === false &&
        poolAllBlocked.admission_queue_summary.retry_next_day_alone_admits === false &&
        JSON.stringify(poolAllBlocked.admission_queue_summary.actions) ===
          '["upgrade_or_wait","retry_next_day"]' &&
        poolAllBlocked.admission_queue_summary.repo_slots_to_free === 1 &&
        poolAllBlocked.admission_queue_summary.space_shortfall_bytes ===
          4 * 1024 * 1024 - (100000000 - 1000 * 1024 * 1024) &&
        poolExact.admission_queue_summary.clearing_horizon === "none" &&
        poolOpsExhausted.admission_queue_summary.clearing_horizon === "next_day_reset" &&
        poolAllBlocked.admission_queue_summary.clearing_horizon === "next_day_and_release" &&
        poolAllBlocked.admission_queue_summary.ops_excess_today === 0 &&
        // Exactly at budget excess is 0 yet ops leg blocks:
        // reduction needed quantifies it (1), never 超预算0次.
        poolAllBlocked.admission_queue_summary.ops_reduction_needed_today === 1 &&
        poolAllBlocked.admission_queue_summary
          .remaining_after_release_or_upgrade.ops_reduction_needed_today === 1 &&
        poolExact.admission_queue_summary.ops_reduction_needed_today === 0 &&
        JSON.stringify(poolAllBlocked.admission_queue_summary.blockers_after_ops_reset) ===
          '["repo_count_full","headroom_below_free_quota"]' &&
        JSON.stringify(poolAllBlocked.admission_queue_summary.blockers_after_release_or_upgrade) ===
          '["ops_exhausted"]' &&
        JSON.stringify(poolOpsExhausted.admission_queue_summary.blockers_after_ops_reset) === "[]" &&
        JSON.stringify(poolExact.admission_queue_summary.blockers_after_release_or_upgrade) === "[]" &&
        poolExact.admission_queue_summary.admits_after_ops_reset === true &&
        poolOpsExhausted.admission_queue_summary.admits_after_ops_reset === true &&
        poolOpsExhausted.admission_queue_summary.admits_after_release_or_upgrade === false &&
        poolAllBlocked.admission_queue_summary.admits_after_ops_reset === false &&
        poolAllBlocked.admission_queue_summary.admits_after_release_or_upgrade === false &&
        poolAllBlocked.admission_queue_summary.remaining_after_ops_reset.repo_slots_to_free === 1 &&
        poolAllBlocked.admission_queue_summary.remaining_after_ops_reset.space_shortfall_bytes ===
          poolAllBlocked.admission_queue_summary.space_shortfall_bytes &&
        // Capacity quantified, not boolean: exact-quota headroom
        // fits exactly 1 more free repo (space binds); blocked 0.
        poolExact.admission_queue_summary.admission_capacity_now === 1 &&
        JSON.stringify(poolExact.admission_queue_summary.admission_capacity_limiting_legs) ===
          '["space"]' &&
        poolOpsExhausted.admission_queue_summary.admission_capacity_now === 0 &&
        JSON.stringify(poolOpsExhausted.admission_queue_summary.admission_capacity_limiting_legs) ===
          '["ops_today"]' &&
        poolAllBlocked.admission_queue_summary.admission_capacity_now === 0 &&
        JSON.stringify(poolAllBlocked.admission_queue_summary.admission_capacity_limiting_legs) ===
          '["repo_slots","space","ops_today"]' &&
        poolExact.admission_queue_summary.admission_capacity_after_ops_reset === 1 &&
        JSON.stringify(poolExact.admission_queue_summary.admission_capacity_after_ops_reset_limiting_legs) ===
          '["space"]' &&
        poolOpsExhausted.admission_queue_summary.admission_capacity_after_ops_reset === 23 &&
        JSON.stringify(poolOpsExhausted.admission_queue_summary.admission_capacity_after_ops_reset_limiting_legs) ===
          '["space"]' &&
        poolAllBlocked.admission_queue_summary.admission_capacity_after_ops_reset === 0 &&
        poolExact.admission_queue_summary.admission_capacity_gain_after_ops_reset === 0 &&
        poolOpsExhausted.admission_queue_summary.admission_capacity_gain_after_ops_reset === 23 &&
        poolAllBlocked.admission_queue_summary.admission_capacity_gain_after_ops_reset === 0 &&
        poolExact.admission_queue_summary.admission_capacity_gain_share_of_tomorrow === 0 &&
        poolOpsExhausted.admission_queue_summary.admission_capacity_gain_share_of_tomorrow === 1 &&
        poolAllBlocked.admission_queue_summary.admission_capacity_gain_share_of_tomorrow === null &&
        poolExact.admission_queue_summary.admission_capacity_gain_growth_vs_now === 0 &&
        poolOpsExhausted.admission_queue_summary.admission_capacity_gain_growth_vs_now === null &&
        poolAllBlocked.admission_queue_summary.admission_capacity_gain_growth_vs_now === null &&
        poolExact.admission_queue_summary.admission_capacity_gain_growth_state === "computed" &&
        poolOpsExhausted.admission_queue_summary.admission_capacity_gain_growth_state === "from_zero" &&
        poolAllBlocked.admission_queue_summary.admission_capacity_gain_growth_state === "still_zero" &&
        poolOps990.ok === true &&
        poolOps999.ok === true &&
        poolOps990.admission_queue_summary.admission_capacity_now === 10 &&
        poolOps990.admission_queue_summary.admission_capacity_after_ops_reset === 23 &&
        poolOps990.admission_queue_summary.admission_capacity_gain_after_ops_reset === 13 &&
        poolOps990.admission_queue_summary.admission_capacity_gain_share_of_tomorrow === 13 / 23 &&
        poolOps990.admission_queue_summary.admission_capacity_gain_growth_vs_now === 1.3 &&
        poolOps990.admission_queue_summary.admission_capacity_gain_growth_state === "computed" &&
        poolOps999.admission_queue_summary.admission_capacity_now === 1 &&
        poolOps999.admission_queue_summary.admission_capacity_after_ops_reset === 23 &&
        poolOps999.admission_queue_summary.admission_capacity_gain_after_ops_reset === 22 &&
        poolOps999.admission_queue_summary.admission_capacity_gain_share_of_tomorrow === 22 / 23 &&
        poolOps999.admission_queue_summary.admission_capacity_gain_growth_vs_now === 22 &&
        poolOps999.admission_queue_summary.admission_capacity_gain_growth_state === "computed" &&
        poolAllBlocked.price === null,
    },
    {
      name: "pending_cross_face_consistent",
      pass:
        JSON.stringify(total.pending) === JSON.stringify(PENDING) &&
        JSON.stringify([...wiring.pending]) === JSON.stringify(PENDING) &&
        JSON.stringify(membership.pending) === JSON.stringify(MEMBERSHIP_PENDING) &&
        JSON.stringify(allDev.pending) === JSON.stringify(PENDING) &&
        JSON.stringify(mothershipTotal.pending) === JSON.stringify(PENDING) &&
        membership.pending.every((p) => PENDING.includes(p)),
    },
    {
      name: "stage_before_deploy",
      pass:
        total.current_stage === "cockpit_ui_membership" &&
        total.next_stage === "deployment" &&
        total.deploy_after_all_dev_done === true &&
        membership.current_stage === total.current_stage,
    },
    {
      name: "no_face_claims_deployed_or_purchasable",
      pass:
        total.deployed === false && membership.deployed === false && wiring.deployed === false &&
        total.purchasable === false && membership.purchasable === false && wiring.purchasable === false &&
        total.can_deploy === false && wiring.can_deploy === false &&
        total.can_open_income === false && membership.can_open_income === false && wiring.can_open_income === false &&
        allDev.deployed === false && mothershipTotal.deployed === false &&
        allDev.purchasable === false && mothershipTotal.purchasable === false && renewal.purchasable === false && sameLedger.purchasable === false &&
        allDev.can_open_income === false && mothershipTotal.can_open_income === false,
    },
    {
      name: "price_null_sellable_zero",
      pass:
        total.price === null && membership.price === null && wiring.price === null &&
        total.sellable === 0 && membership.sellable === 0 && wiring.sellable === 0 &&
        total.transactions === 0 && wiring.transactions === 0 &&
        allDev.sellable === 0 && mothershipTotal.sellable === 0 &&
        allDev.transactions === 0 && mothershipTotal.transactions === 0 && renewal.transactions === 0 && sameLedger.transactions === 0,
    },
  ];
  const pass = checks.every((c) => c.pass);
  return {
    ok: true as const,
    grand_pass: pass,
    aligned: pass,
    current_stage: "cockpit_ui_membership",
    next_stage: "deployment",
    deploy_after_all_dev_done: true,
    record_date: total.record_date,
    summary: { ...wiring.summary },
    // Actual owner share exposed for the grand face (candidate
    // sample, not final pricing): 10% of platform net, cap 20%.
    owner_share_of_platform_net: sameLedger.derived_allocation.owner_share_of_platform_net,
    owner_share_max: sameLedger.derived_allocation.owner_share_max,
    owner_last_smallest: sameLedger.derived_allocation.owner_last_smallest,
    // Both-book evidence: grand face previously exposed only
    // the same-ledger share, so renewal-book drift and the
    // candidate-not-final marker were invisible here.
    owner_share_summary: {
      same_ledger_share: sameLedger.derived_allocation.owner_share_of_platform_net,
      renewal_share: renewal.derived_allocation.owner_share_of_platform_net,
      books_agree:
        sameLedger.derived_allocation.owner_share_of_platform_net ===
          renewal.derived_allocation.owner_share_of_platform_net &&
        sameLedger.derived_allocation.owner_share_max ===
          renewal.derived_allocation.owner_share_max &&
        sameLedger.derived_allocation.owner_last_smallest ===
          renewal.derived_allocation.owner_last_smallest,
      owner_share_max: sameLedger.derived_allocation.owner_share_max,
      owner_last_smallest: sameLedger.derived_allocation.owner_last_smallest,
      same_ledger_owner_share_max: sameLedger.derived_allocation.owner_share_max,
      renewal_owner_share_max: renewal.derived_allocation.owner_share_max,
      same_ledger_owner_last_smallest: sameLedger.derived_allocation.owner_last_smallest,
      renewal_owner_last_smallest: renewal.derived_allocation.owner_last_smallest,
      shares_are_candidate_not_final:
        sameLedger.derived_allocation.shares_are_candidate_not_final === true &&
        renewal.derived_allocation.shares_are_candidate_not_final === true,
    },
    // Cap headroom per book: share 10% vs cap 20% left the
    // margin (10pp, 50% of cap) invisible on the grand face;
    // derive it from both books, never hardcode the values.
    owner_cap_headroom_summary: (() => {
      const head = (a: any): number | null => a.owner_share_of_platform_net === null ? null : a.owner_share_max - a.owner_share_of_platform_net;
      const util = (a: any): number | null => a.owner_share_of_platform_net === null || !(a.owner_share_max > 0) ? null : a.owner_share_of_platform_net / a.owner_share_max;
      const sh = head(sameLedger.derived_allocation);
      const rh = head(renewal.derived_allocation);
      const su = util(sameLedger.derived_allocation);
      const ru = util(renewal.derived_allocation);
      const sShare = sameLedger.derived_allocation.owner_share_of_platform_net, rShare = renewal.derived_allocation.owner_share_of_platform_net;
      const sr = sShare !== null && sShare > 0 && sh !== null ? sh / sShare : null; const rr = rShare !== null && rShare > 0 && rh !== null ? rh / rShare : null; const sc = sShare !== null && sShare > 0 ? sameLedger.derived_allocation.owner_share_max / sShare : null; const rc = rShare !== null && rShare > 0 ? renewal.derived_allocation.owner_share_max / rShare : null;
      return {
        same_ledger_headroom: sh,
        renewal_headroom: rh,
        same_ledger_cap_utilization: su,
        renewal_cap_utilization: ru,
        same_ledger_headroom_to_share_ratio: sr,
        renewal_headroom_to_share_ratio: rr,
        same_ledger_cap_to_share_ratio: sc,
        renewal_cap_to_share_ratio: rc,
        cap_to_share_ratio_delta: rc !== null && sc !== null ? rc - sc : null,
        headroom_to_share_ratio_delta: rr !== null && sr !== null ? rr - sr : null,
        headroom_delta: rh !== null && sh !== null ? rh - sh : null,
        cap_utilization_delta: ru !== null && su !== null ? ru - su : null,
        headroom_delta_relative: sh !== null && rh !== null ? (sh !== 0 ? (rh - sh) / Math.abs(sh) : rh === sh ? 0 : null) : null,
        cap_utilization_delta_relative: su !== null && ru !== null ? (su !== 0 ? (ru - su) / Math.abs(su) : ru === su ? 0 : null) : null,
        cap_utilization_delta_direction: su === null || ru === null ? null : ru === su ? "equal" : ru > su ? "renewal_higher" : "renewal_lower",
        headroom_delta_direction: rh === null || sh === null ? null : rh === sh ? "equal" : rh > sh ? "renewal_higher" : "renewal_lower",
        cap_to_share_ratio_delta_relative: sc !== null && rc !== null ? (sc !== 0 ? (rc - sc) / Math.abs(sc) : rc === sc ? 0 : null) : null,
        headroom_to_share_ratio_delta_relative: sr !== null && rr !== null ? (sr !== 0 ? (rr - sr) / Math.abs(sr) : rr === sr ? 0 : null) : null,
        cap_to_share_ratio_delta_direction: sc === null || rc === null ? null : rc === sc ? "equal" : rc > sc ? "renewal_higher" : "renewal_lower",
        headroom_to_share_ratio_delta_direction: sr === null || rr === null ? null : rr === sr ? "equal" : rr > sr ? "renewal_higher" : "renewal_lower",
        cap_to_share_ratio_multiple: sc !== null && rc !== null && sc !== 0 ? rc / sc : null,
        headroom_to_share_ratio_multiple: sr !== null && rr !== null && sr !== 0 ? rr / sr : null,
        cap_to_share_ratio_multiple_direction: sc !== null && rc !== null && sc !== 0 ? rc === sc ? "equal" : rc > sc ? "renewal_higher" : "renewal_lower" : null,
        headroom_to_share_ratio_multiple_direction: sr !== null && rr !== null && sr !== 0 ? rr === sr ? "equal" : rr > sr ? "renewal_higher" : "renewal_lower" : null,
        ratio_multiples_agree: sc !== null && rc !== null && sc !== 0 && sr !== null && rr !== null && sr !== 0 ? rc / sc === rr / sr : null,
        books_agree: sh === rh && su === ru && sr === rr && sc === rc,
        shares_are_candidate_not_final:
          sameLedger.derived_allocation.shares_are_candidate_not_final === true &&
          renewal.derived_allocation.shares_are_candidate_not_final === true,
      };
    })(),
    same_ledger_actual_shares: (sameLedger.derived_allocation as any).actual_shares_of_platform_net,
    renewal_ledger_actual_shares: (renewal.derived_allocation as any).actual_shares_of_platform_net,
    // Candidate body beside actual shares (membership-close
    // exposes it; grand hid it behind the candidate flag).
    candidate_shares: { ...planRevenueFuel().candidate_shares },
    shares_are_candidate_not_final:
      sameLedger.derived_allocation.shares_are_candidate_not_final === true &&
      renewal.derived_allocation.shares_are_candidate_not_final === true,
    // Tomorrow-gain state evidence exposed: the grand check
    // verified growth_state internally across five scenarios,
    // but the payload carried none of it, so the face showed
    // only the check name and state drift was invisible here.
    tomorrow_gain_summary: Object.fromEntries(
      (
        [
          ["exact_quota", poolExact],
          ["ops_exhausted", poolOpsExhausted],
          ["all_blocked", poolAllBlocked],
          ["ops_990", poolOps990],
          ["ops_999", poolOps999],
        ] as const
      ).map(([key, pool]) => {
        // Failure branch carries no queue summary: expose
        // honest nulls, never crash or fabricate capacity.
        const summary = pool.ok ? pool.admission_queue_summary : null;
        return [
          key,
          {
            capacity_now: summary?.admission_capacity_now ?? null,
            capacity_after_ops_reset:
              summary?.admission_capacity_after_ops_reset ?? null,
            gain: summary?.admission_capacity_gain_after_ops_reset ?? null,
            gain_share_of_tomorrow:
              summary?.admission_capacity_gain_share_of_tomorrow ?? null,
            growth_vs_now:
              summary?.admission_capacity_gain_growth_vs_now ?? null,
            growth_state:
              summary?.admission_capacity_gain_growth_state ?? null,
          },
        ];
      }),
    ),
    pending: [...PENDING],
    // Pending zh + blocker sentence single-source from close
    // total: the grand dropped them, so the client hardcoded
    // 部署/定价/付费/通话 and never named why deploy is blocked.
    pending_zh: [...total.pending_zh],
    blockers: [...total.blockers],
    blocker_count: total.blocker_count,
    blockers_zh: total.blockers_zh,
    checks,
    can_deploy: false,
    can_open_income: false,
    sellable: 0,
    transactions: 0,
    price: null,
    purchasable: false,
    deployed: false,
  };
}

export function planCockpitCloseGrandAcceptance(backends: UiBackends, today?: string) {
  const day =
    today ??
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
  return evaluateCockpitCloseGrandAcceptance(backends, { today: day });
}
