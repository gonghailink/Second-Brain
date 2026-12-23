// All-development close 全部开发收尾核查 (掌舵人 2026-12-23
// "等全部开发完后再部署"): ONE verdict that development is
// complete before any deploy — mothership close + cockpit/
// membership final + package total + package close (term/
// revenue-final/allocation/copy audits) aligned, deploy total honest
// not-ready (blockers named, nod still reserved). Pass never
// means deployable: can_deploy/can_open_income false until
// helmsman nods after all-dev-done; price=null, sellable=0.
import type { UiBackends } from "./cockpit-ui-api-core";
import { evaluateMothershipClose } from "./mothership-close-core";
import { planCockpitMembershipFinalAcceptance } from "./cockpit-membership-final-acceptance-core";
import { planPackageTotalAcceptance } from "./package-total-acceptance-core";
import { planPackageClose } from "./package-close-core";
import { evaluateDeployTotalAcceptance } from "./deploy-total-acceptance-core";

const PENDING = ["deployment", "final_price", "payment_opening", "call_opening"];

export function evaluateAllDevelopmentClose(
  backends: UiBackends,
  input: Record<string, unknown> = {},
) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("bad_all_development_close_input");
  }
  if ((input as any)["can_deploy"] === true || (input as any)["deployed"] === true) {
    throw new Error("all_development_close_violation:deploy_claimed_before_nod");
  }
  const mothership = evaluateMothershipClose(backends, input);
  const cockpitMembership = planCockpitMembershipFinalAcceptance(backends);
  const pkgTotal = planPackageTotalAcceptance();
  const pkgClose = planPackageClose();
  const deployTotal = evaluateDeployTotalAcceptance(backends, input);
  const checks = [
    { name: "mothership_close_pass", pass: mothership.close_pass && mothership.checks.every((c) => c.pass) },
    {
      name: "cockpit_membership_final_aligned",
      pass: cockpitMembership.aligned && cockpitMembership.checks.every((c) => c.pass),
    },
    { name: "package_total_aligned", pass: pkgTotal.aligned && pkgTotal.checks.every((c) => c.pass) && !pkgTotal.cost_exposed },
    {
      name: "package_close_aligned",
      pass:
        pkgClose.aligned && pkgClose.checks.length === 8 &&
        pkgClose.checks.every((c) => c.pass) && !pkgClose.cost_exposed &&
        pkgClose.deployed === false &&
        JSON.stringify([...pkgClose.pending].sort()) ===
          JSON.stringify(["deployment", "final_price", "payment_opening"].sort()),
    },
    {
      name: "deploy_total_honest_not_ready",
      pass:
        deployTotal.total_ready === false &&
        deployTotal.total_acceptance_passed === false &&
        deployTotal.blockers.length >= 1 &&
        deployTotal.deployed === false,
    },
    {
      name: "pending_reserved_only",
      pass:
        JSON.stringify(mothership.pending) === JSON.stringify(PENDING) &&
        JSON.stringify([...cockpitMembership.pending]) === JSON.stringify(PENDING) &&
        JSON.stringify([...pkgTotal.pending].sort()) ===
          JSON.stringify(["deployment", "final_price", "payment_opening"].sort()),
    },
    {
      name: "deploy_after_all_dev_only",
      pass:
        mothership.can_deploy === false &&
        cockpitMembership.can_deploy === false &&
        deployTotal.total_ready === false,
    },
    {
      name: "no_face_claims_deployed_or_purchasable",
      pass:
        mothership.deployed === false && mothership.purchasable === false &&
        cockpitMembership.deployed === false && cockpitMembership.purchasable === false &&
        pkgTotal.purchasable === false && pkgClose.purchasable === false && deployTotal.purchasable === false,
    },
    {
      name: "price_null_sellable_zero",
      pass:
        mothership.price === null && cockpitMembership.price === null &&
        pkgTotal.price === null && pkgClose.price === null && deployTotal.price === null &&
        mothership.sellable === 0 && mothership.transactions === 0,
    },
  ];
  const pass = checks.every((c) => c.pass);
  return {
    ok: true as const,
    close_pass: pass,
    aligned: pass,
    development_complete: pass,
    record_date: mothership.record_date,
    settled_count: mothership.settled_count,
    pending_count: PENDING.length,
    pending: [...PENDING],
    blockers: [...deployTotal.blockers],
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

export function planAllDevelopmentClose(backends: UiBackends, today?: string) {
  const day =
    today ??
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
  return evaluateAllDevelopmentClose(backends, { today: day });
}
