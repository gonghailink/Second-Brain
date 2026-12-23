// Mothership acceptance closeout 母舰验收收尾 (2026-12-23,
// 掌舵人: 等全部开发完后再部署): ONE closing verdict over the
// four faces — mothership final acceptance, deploy total
// acceptance, package total acceptance, revenue renewal ledger (24-month) +
// revenue same ledger (12-month book true-run). Closeout pass means all
// development faces agree AND deployment is honestly blocked
// (deploy-total not ready, blockers named) until helmsman nods:
// can_deploy/can_open_income false, price=null, sellable=0,
// transactions=0, deployed=false. Never deploys, never charges.
import type { UiBackends } from "./cockpit-ui-api-core";
import { evaluateMothershipFinalAcceptance } from "./mothership-final-acceptance-core";
import { evaluateDeployTotalAcceptance } from "./deploy-total-acceptance-core";
import { planPackageTotalAcceptance } from "./package-total-acceptance-core";
import { planRevenueRenewalLedger } from "./revenue-renewal-ledger-core";
import { planRevenueSameLedger } from "./revenue-same-ledger-core";
import { planRevenueFuel } from "./revenue-fuel-core";

const PENDING = ["deployment", "final_price", "payment_opening", "call_opening"];

export function evaluateMothershipAcceptanceCloseout(
  backends: UiBackends,
  input: Record<string, unknown> = {},
) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("bad_mothership_acceptance_closeout_input");
  }
  const fin = evaluateMothershipFinalAcceptance(backends, input);
  const deploy = evaluateDeployTotalAcceptance(backends, input);
  const pkg = planPackageTotalAcceptance();
  const renewal = planRevenueRenewalLedger();
  const same = planRevenueSameLedger();
  const checks = [
    {
      name: "mothership_final_pass",
      pass: fin.acceptance_pass && fin.aligned && fin.checks.every((c) => c.pass),
    },
    {
      // Development done != deploy now: deploy-total must stay
      // not-ready with named blockers until helmsman nods.
      name: "deploy_total_honest_blocked",
      pass:
        deploy.total_ready === false &&
        deploy.total_acceptance_passed === false &&
        deploy.blockers.length >= 1 &&
        deploy.faces.some((f) => !f.passed),
    },
    {
      name: "package_total_aligned",
      pass: pkg.aligned && pkg.checks.every((c) => c.pass) && !pkg.cost_exposed,
    },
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
      name: "pending_reserved_only",
      pass:
        JSON.stringify(fin.pending) === JSON.stringify(PENDING) &&
        pkg.pending.every((p) => PENDING.includes(p)) &&
        renewal.pending.every((p) => PENDING.includes(p)) &&
        same.pending.every((p) => PENDING.includes(p)),
    },
    {
      name: "no_face_claims_deployed_or_purchasable",
      pass:
        fin.deployed === false &&
        deploy.deployed === false &&
        fin.purchasable === false &&
        deploy.purchasable === false &&
        pkg.purchasable === false && renewal.purchasable === false && same.purchasable === false &&
        fin.can_deploy === false &&
        fin.can_open_income === false,
    },
    {
      name: "price_null_sellable_zero",
      pass:
        fin.price === null &&
        deploy.price === null &&
        pkg.price === null && renewal.price === null && same.price === null &&
        fin.sellable === 0 &&
        fin.transactions === 0,
    },
  ];
  const pass = checks.every((c) => c.pass);
  return {
    ok: true as const,
    closeout_pass: pass,
    aligned: pass,
    record_date: fin.record_date,
    current_stage: fin.current_stage,
    settled_count: fin.settled_count,
    pending_count: PENDING.length,
    pending: [...PENDING],
    // Chinese pending/blocker names pass through the mothership
    // final face single source; closeout dropped them and the
    // frontend hardcoded the pending names, never naming blockers.
    pending_zh: [...fin.pending_zh],
    blockers: [...deploy.blockers],
    blocker_count: fin.blocker_count,
    blockers_zh: fin.blockers_zh,
    // Candidate body beside the closing verdict (mothership
    // final/total expose it; closeout hid it entirely).
    candidate_shares: { ...planRevenueFuel().candidate_shares },
    shares_are_candidate_not_final:
      (same.derived_allocation as any).shares_are_candidate_not_final === true &&
      (renewal.derived_allocation as any).shares_are_candidate_not_final === true,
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

export function planMothershipAcceptanceCloseout(
  backends: UiBackends,
  today?: string,
) {
  const day =
    today ??
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
  return evaluateMothershipAcceptanceCloseout(backends, { today: day });
}
