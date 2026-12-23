// Mothership close 母舰收尾总核 (掌舵人 2026-12-23 顺序不乱:
// 骨架→器官→驾驶舱UI+公共会员收尾→部署→开收入): ONE top
// verdict over the four closing faces — cockpit acceptance
// close, package final acceptance, revenue ledger acceptance
// (labelled sample, transactions=0), copy final audit. Pass
// means faces agree and reserved pending is honest; never
// deployable/purchasable: can_deploy/can_open_income false,
// price=null, sellable=0, deployed=false until helmsman nods.
import type { UiBackends } from "./cockpit-ui-api-core";
import { evaluateCockpitAcceptanceClose } from "./cockpit-acceptance-close-core";
import { planPackageFinalAcceptance } from "./package-final-acceptance-core";
import { evaluateRevenueLedgerAcceptance } from "./revenue-ledger-acceptance-core";
import { planCopyFinalAudit } from "./copy-final-audit-core";
import { planRevenueSameLedger } from "./revenue-same-ledger-core";
import { exactChecks, UPSTREAM_ORDERS } from "./upstream-check-order-core";
import { planRevenueFuel } from "./revenue-fuel-core";

const PENDING = ["deployment", "final_price", "payment_opening", "call_opening"];

export function evaluateMothershipClose(
  backends: UiBackends,
  input: Record<string, unknown> = {},
) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("bad_mothership_close_input");
  }
  const cockpit = evaluateCockpitAcceptanceClose(backends, input);
  const pkg = planPackageFinalAcceptance();
  // Labelled sample only: proves ledger identity/survival wiring,
  // not real revenue — transactions stay 0, sellable stays 0.
  const revenue = evaluateRevenueLedgerAcceptance({
    counts: { annual: 10, monthly: 5 },
    monthly_burn_units: 1,
    addon_rows: [
      { source: "shop", cash_units: 4, recognized_units: 4, deferred_units: 0, refunded_units: 0 },
    ],
  });
  const copy = planCopyFinalAudit();
  // Direct same-ledger run: the 12-month book itself, not only
  // the signup snapshot sample above — monthly regression must
  // fail this verdict, not hide behind the sample.
  const same = planRevenueSameLedger();
  const checks = [
    { name: "cockpit_close_pass", pass: cockpit.close_pass && exactChecks(cockpit.checks, "name", UPSTREAM_ORDERS.cockpit_close) },
    { name: "package_final_aligned", pass: pkg.aligned && exactChecks(pkg.checks, "name", UPSTREAM_ORDERS.package_final) },
    {
      name: "revenue_sample_accepted",
      pass: revenue.accepted && revenue.failed_checks.length === 0 && exactChecks(revenue.check_results, "name", UPSTREAM_ORDERS.revenue_ledger),
    },
    { name: "copy_final_aligned", pass: copy.aligned && exactChecks(copy.checks, "key", UPSTREAM_ORDERS.copy_final) && !copy.cost_exposed },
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
      // Row-level reverification, not the accepted flag: a
      // mid-book identity/monotonicity regression must fail
      // here even if totals still reconcile.
      name: "revenue_same_ledger_rows_reverified",
      pass: (() => {
        const rows = same.months;
        if (rows.length !== 12) return false;
        let prevCum = 0, prevDeferred = Infinity, prevRefunded = 0;
        for (let i = 0; i < rows.length; i++) {
          const m = rows[i];
          if (m.month !== i + 1) return false;
          if (Math.abs(m.cum_recognized_units + m.deferred_end_units + m.cum_refunded_units - same.totals.cash_units) >= 1e-3) return false;
          if (m.recognized_month_units < -1e-9) return false;
          if (Math.abs(m.cum_recognized_units - prevCum - m.recognized_month_units) >= 1e-3) return false;
          if (m.deferred_end_units < -1e-9 || m.deferred_end_units > prevDeferred + 1e-3) return false;
          if (m.cum_refunded_units < prevRefunded - 1e-9) return false;
          prevCum = m.cum_recognized_units;
          prevDeferred = m.deferred_end_units;
          prevRefunded = m.cum_refunded_units;
        }
        const last = rows[11];
        return (
          last.deferred_end_units === 0 &&
          Math.abs(last.cum_recognized_units - same.totals.recognized_units) < 1e-3 &&
          Math.abs(last.cum_refunded_units - same.totals.refunded_units) < 1e-3 &&
          Math.abs(same.derived_allocation.recognized_units - last.cum_recognized_units) < 1e-3 &&
          Math.abs(same.derived_allocation.refunded_units - last.cum_refunded_units) < 1e-3 &&
          same.derived_allocation.platform_net_units > 0 &&
          same.derived_allocation.platform_net_units <= last.cum_recognized_units + 1e-3 &&
          same.derived_allocation.cashout_units === 0
        );
      })(),
    },
    {
      name: "pending_reserved_only",
      pass:
        JSON.stringify(cockpit.pending) === JSON.stringify(PENDING) &&
        JSON.stringify([...pkg.pending].sort()) ===
          JSON.stringify(["deployment", "final_price", "payment_opening"].sort()) &&
        JSON.stringify([...revenue.pending].sort()) ===
          JSON.stringify(["deployment", "final_price", "payment_opening"].sort()) &&
        JSON.stringify([...same.pending].sort()) ===
          JSON.stringify(["deployment", "final_price", "payment_opening"].sort()),
    },
    {
      name: "deploy_not_ready_honest",
      pass:
        cockpit.ready_for_deploy === false &&
        cockpit.post_deploy_acceptance_passed === false &&
        cockpit.blockers.length >= 1,
    },
    {
      name: "no_face_claims_deployed_or_purchasable",
      pass:
        cockpit.deployed === false &&
        cockpit.purchasable === false &&
        pkg.purchasable === false &&
        revenue.purchasable === false &&
        copy.purchasable === false &&
        same.purchasable === false &&
        cockpit.can_deploy === false &&
        cockpit.can_open_income === false,
    },
    {
      name: "price_null_sellable_zero",
      pass:
        cockpit.price === null && pkg.price === null && revenue.price === null && copy.price === null && same.price === null && same.sellable === 0 && same.transactions === 0,
    },
  ];
  const pass = checks.every((c) => c.pass);
  return {
    ok: true as const,
    close_pass: pass,
    aligned: pass,
    record_date: cockpit.record_date,
    settled_count: cockpit.settled_count,
    pending_count: PENDING.length,
    pending: [...PENDING],
    // Chinese pending/blocker names pass through the cockpit
    // acceptance-close single source; never re-derived here,
    // so the mothership face cannot drift from that face.
    pending_zh: [...cockpit.pending_zh],
    blockers: [...cockpit.blockers],
    blocker_count: cockpit.blocker_count,
    blockers_zh: cockpit.blockers_zh,
    revenue_sample: true,
    // Candidate body beside the revenue verdict (mothership
    // final/total expose it; close hid it entirely).
    candidate_shares: { ...planRevenueFuel().candidate_shares },
    shares_are_candidate_not_final:
      (same.derived_allocation as any).shares_are_candidate_not_final === true,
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

export function planMothershipClose(backends: UiBackends, today?: string) {
  const day =
    today ??
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
  return evaluateMothershipClose(backends, { today: day });
}
