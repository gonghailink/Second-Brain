// Cockpit close-total acceptance 收尾总验收 (掌舵人 2026-12-23
// 等全部开发完后再部署): closing-stage, mothership-final and
// package-close each gave a verdict, but no single total over
// the three — cross-face pending/stage drift had no total gate.
// ONE total verdict: all three pass, package pending is the
// reserved subset of cockpit pending, stage stays
// cockpit_ui_membership before deployment. Pass never means
// deployable/purchasable: can_deploy/can_open_income false,
// price=null, sellable=0, deployed=false until all dev done
// and the helmsman nods (reserved).
import type { UiBackends } from "./cockpit-ui-api-core";
import { evaluateCockpitClosingStageAcceptance } from "./cockpit-closing-stage-acceptance-core";
import { evaluateMothershipFinalAcceptance } from "./mothership-final-acceptance-core";
import { planPackageClose } from "./package-close-core";
import { exactChecks, UPSTREAM_ORDERS_LAYER2 } from "./upstream-check-order-core";

const PENDING = ["deployment", "final_price", "payment_opening", "call_opening"];
const PACKAGE_PENDING = ["final_price", "payment_opening", "deployment"];

export function evaluateCockpitCloseTotalAcceptance(
  backends: UiBackends,
  input: Record<string, unknown> = {},
) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("bad_cockpit_close_total_acceptance_input");
  }
  const stage = evaluateCockpitClosingStageAcceptance(backends, input);
  const mothership = evaluateMothershipFinalAcceptance(backends, input);
  const pkg = planPackageClose();
  const checks = [
    { name: "closing_stage_pass", pass: stage.stage_pass && exactChecks(stage.checks, "name", UPSTREAM_ORDERS_LAYER2.closing_stage) },
    { name: "mothership_final_pass", pass: mothership.acceptance_pass && exactChecks(mothership.checks, "name", UPSTREAM_ORDERS_LAYER2.mothership_final) },
    { name: "package_close_aligned", pass: pkg.aligned && exactChecks(pkg.checks, "key", UPSTREAM_ORDERS_LAYER2.package_close) },
    {
      name: "pending_cross_face_consistent",
      pass:
        JSON.stringify(stage.pending) === JSON.stringify(PENDING) &&
        JSON.stringify(mothership.pending) === JSON.stringify(PENDING) &&
        JSON.stringify(pkg.pending) === JSON.stringify(PACKAGE_PENDING) &&
        pkg.pending.every((p) => PENDING.includes(p)),
    },
    {
      name: "stage_order_before_deploy",
      pass:
        stage.current_stage === "cockpit_ui_membership" &&
        stage.next_stage === "deployment" &&
        stage.deploy_after_all_dev_done === true &&
        mothership.current_stage === stage.current_stage,
    },
    {
      name: "no_face_claims_deployed_or_purchasable",
      pass:
        stage.deployed === false &&
        mothership.deployed === false &&
        pkg.deployed === false &&
        stage.purchasable === false &&
        mothership.purchasable === false &&
        pkg.purchasable === false &&
        stage.can_deploy === false &&
        mothership.can_deploy === false &&
        stage.can_open_income === false &&
        mothership.can_open_income === false,
    },
    {
      name: "price_null_sellable_zero_cost_hidden",
      pass:
        stage.price === null &&
        mothership.price === null &&
        pkg.price === null &&
        stage.sellable === 0 &&
        mothership.sellable === 0 &&
        stage.transactions === 0 &&
        mothership.transactions === 0 &&
        pkg.cost_exposed === false,
    },
  ];
  const pass = checks.every((c) => c.pass);
  return {
    ok: true as const,
    total_pass: pass,
    aligned: pass,
    current_stage: "cockpit_ui_membership",
    next_stage: "deployment",
    deploy_after_all_dev_done: true,
    record_date: stage.record_date,
    settled_count: stage.settled_count,
    pending_count: PENDING.length,
    pending: [...PENDING],
    // Pending zh + blocker sentence single-source from closing
    // stage: the total dropped them, so the client hardcoded
    // 部署/定价/付费/通话 and never named why deploy is blocked.
    pending_zh: [...stage.pending_zh],
    blockers: [...stage.blockers],
    blocker_count: stage.blocker_count,
    blockers_zh: stage.blockers_zh,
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

export function planCockpitCloseTotalAcceptance(backends: UiBackends, today?: string) {
  const day =
    today ??
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
  return evaluateCockpitCloseTotalAcceptance(backends, { today: day });
}
