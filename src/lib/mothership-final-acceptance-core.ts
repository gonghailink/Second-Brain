// Mothership final acceptance 母舰总验收 (掌舵人 2026-12-23
// 顺序不乱: 骨架→器官→驾驶舱UI+公共会员收尾→部署→开收入):
// ONE top verdict over mothership close + income allocation
// acceptance (labelled sample, recognised only) + package copy
// acceptance + progress record acceptance — the three faces the
// close verdict did not yet cover. Pass means faces agree and
// reserved pending is honest; never deployable/purchasable:
// can_deploy/can_open_income false, price=null, sellable=0,
// transactions=0, deployed=false until helmsman nods.
import type { UiBackends } from "./cockpit-ui-api-core";
import { evaluateMothershipClose } from "./mothership-close-core";
import {
  evaluateIncomeAllocation,
  planIncomeAllocationAcceptance,
} from "./income-allocation-acceptance-core";
import { planPackageCopyAcceptance } from "./package-copy-acceptance-core";
import { evaluateProgressRecordAcceptance } from "./progress-record-acceptance-core";
import { planRevenueSameLedger } from "./revenue-same-ledger-core";

const PENDING = ["deployment", "final_price", "payment_opening", "call_opening"];

export function evaluateMothershipFinalAcceptance(
  backends: UiBackends,
  input: Record<string, unknown> = {},
) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("bad_mothership_final_acceptance_input");
  }
  const close = evaluateMothershipClose(backends, input);
  const incomePlan = planIncomeAllocationAcceptance();
  // Labelled sample only: proves allocation identity wiring,
  // not real income — transactions stay 0, sellable stays 0.
  const income = evaluateIncomeAllocation({
    recognized_units: 100,
    deferred_reserved_units: 50,
    refunded_units: 5,
    agent_channel_recognized_units: 100,
    platform_from_agent_units: 65,
    agent_share_units: 35,
    running_cost_units: 20,
    development_units: 20,
    survival_reserve_units: 15,
    owner_living_units: 10,
    cashout_units: 0,
  });
  const copy = planPackageCopyAcceptance();
  const progress = evaluateProgressRecordAcceptance(backends, input);
  // Direct same-ledger run at this top face too: do not rely on
  // the close verdict carrying the 12-month book indirectly.
  const same = planRevenueSameLedger();
  const checks = [
    { name: "mothership_close_pass", pass: close.close_pass && close.checks.every((c) => c.pass) },
    {
      name: "income_allocation_accepted",
      pass:
        income.accepted &&
        income.failed_checks.length === 0 &&
        incomePlan.allocatable === "recognized_only" &&
        incomePlan.deferred_allocated === false &&
        incomePlan.refunded_allocated === false &&
        incomePlan.cashout_units === 0 &&
        incomePlan.shares_are_candidate_not_final === true &&
        JSON.stringify(incomePlan.candidate_shares) ===
          JSON.stringify({ running_costs: 40, development_token: 30, survival_reserve: 20, owner_living_small_share: 10, cashout: 0 }) &&
        !incomePlan.cost_exposed,
    },
    {
      name: "package_copy_aligned",
      pass: copy.aligned && copy.checks.every((c) => c.pass) && !copy.cost_exposed,
    },
    {
      name: "progress_record_aligned",
      pass: progress.aligned && progress.checks.every((c) => c.pass),
    },
    {
      name: "revenue_same_ledger_monthly",
      pass:
        same.accepted && same.months.length === 12 &&
        same.totals.deferred_end_units === 0 &&
        Math.abs(same.totals.recognized_units + same.totals.refunded_units - same.totals.cash_units) < 1e-3 &&
        same.derived_allocation.cashout_units === 0 &&
        same.cost_exposed === false && same.price === null &&
        same.sellable === 0 && same.transactions === 0 &&
        same.pending.every((x) => PENDING.includes(x)),
    },
    {
      name: "pending_reserved_only",
      pass: JSON.stringify(close.pending) === JSON.stringify(PENDING) && same.pending.every((x) => PENDING.includes(x)),
    },
    {
      name: "deploy_not_ready_honest",
      pass: close.can_deploy === false && close.blockers.length >= 1,
    },
    {
      name: "no_face_claims_deployed_or_purchasable",
      pass:
        close.deployed === false &&
        close.purchasable === false &&
        income.purchasable === false &&
        incomePlan.purchasable === false &&
        copy.purchasable === false &&
        progress.purchasable === false &&
        progress.deployed === false &&
        same.purchasable === false &&
        close.can_open_income === false,
    },
    {
      name: "price_null_sellable_zero",
      pass:
        close.price === null &&
        income.price === null &&
        incomePlan.price === null &&
        copy.price === null &&
        progress.price === null &&
        same.price === null &&
        close.sellable === 0 &&
        same.sellable === 0 && same.transactions === 0 &&
        progress.sellable === 0 &&
        close.transactions === 0,
    },
  ];
  const pass = checks.every((c) => c.pass);
  return {
    ok: true as const,
    acceptance_pass: pass,
    aligned: pass,
    record_date: close.record_date,
    current_stage: progress.current_stage,
    settled_count: close.settled_count,
    pending_count: PENDING.length,
    pending: [...PENDING],
    // Chinese pending/blocker names pass through the mothership
    // close verdict single-source: this top face dropped them,
    // frontend hardcoded 部署/定价/付费/通话 and never named
    // why deploy is blocked.
    pending_zh: [...close.pending_zh],
    blockers: [...close.blockers],
    blocker_count: close.blocker_count,
    blockers_zh: close.blockers_zh,
    income_sample: true,
    // Candidate body beside the flag at the top face too: flag
    // alone hid 40/30/20/10/0 (candidate, not final定版).
    candidate_shares: { ...incomePlan.candidate_shares },
    shares_are_candidate_not_final: true,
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

export function planMothershipFinalAcceptance(backends: UiBackends, today?: string) {
  const day =
    today ??
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
  return evaluateMothershipFinalAcceptance(backends, { today: day });
}
