// Deploy acceptance check (部署验收核查, 2026-12-23): one
// aggregate verdict over the four deploy faces — order
// (骨架->器官->UI/会员->部署->开收入), pre-check checklist,
// rollback provability, post-deploy probes. Cross-face lies
// throw loudly: checklist claiming rollback_ready while the
// rollback checks are open, or ui_membership_finished while
// the order face says that stage is not done. ready_for_deploy
// needs order.can_deploy + checklist.ready_to_deploy +
// rollback.can_deploy (user nod included); post-deploy
// acceptance additionally needs every probe observed matching
// its pinned expected status. Claiming either verdict while
// blockers remain throws. This face never deploys, never
// probes prod itself, price=null, purchasable=false.
import { evaluateDeployOrder } from "./deploy-order-core";
import { evaluatePanelDeployReadiness } from "./panel-deploy-checklist-core";
import { evaluateDeployRollback } from "./deploy-rollback-core";
import { evaluateDeployProbe } from "./deploy-probe-core";

function sub(input: Record<string, unknown>, key: string): Record<string, unknown> {
  const v = (input as any)[key];
  if (v === undefined) return {};
  if (!v || typeof v !== "object" || Array.isArray(v)) {
    throw new Error("bad_deploy_acceptance_input");
  }
  return v;
}

export function evaluateDeployAcceptance(input: Record<string, unknown>) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("bad_deploy_acceptance_input");
  }
  // Exact input shape: ghost claim keys (deployed/can_deploy/
  // sellable/price/...) were silently swallowed at this face;
  // sub-object ghosts are rejected by each sub-face itself.
  const DECLARED = ["user_deploy_nod", "ready_for_deploy", "post_deploy_acceptance_passed", "order", "checklist", "rollback", "probe"];
  if (Object.keys(input).some((k) => !DECLARED.includes(k))) {
    throw new Error("bad_deploy_acceptance_input");
  }
  for (const k of ["user_deploy_nod", "ready_for_deploy", "post_deploy_acceptance_passed"]) {
    const v = (input as any)[k];
    if (v !== undefined && typeof v !== "boolean") throw new Error("bad_deploy_acceptance_input");
  }
  const nod = (input as any)["user_deploy_nod"] === true;
  const orderIn = sub(input, "order");
  const checklistIn = sub(input, "checklist");
  const rollbackIn = sub(input, "rollback");
  const probeIn = sub(input, "probe");
  const order = evaluateDeployOrder({ ...orderIn, user_deploy_nod: nod });
  const checklist = evaluatePanelDeployReadiness({ ...checklistIn, user_deploy_nod: nod });
  const rollback = evaluateDeployRollback({ ...rollbackIn, user_deploy_nod: nod });
  const probe = evaluateDeployProbe(probeIn);
  // Cross-face consistency: one face may not claim what another
  // face proves open.
  if ((checklistIn as any)["rollback_ready"] === true && !rollback.rollback_ready) {
    throw new Error("deploy_acceptance_violation:checklist_rollback_ready_but_checks_open");
  }
  const uiStage = order.stages.find((s) => s.key === "ui_membership");
  if ((checklistIn as any)["ui_membership_finished"] === true && !(uiStage && uiStage.done)) {
    throw new Error("deploy_acceptance_violation:checklist_ui_finished_but_order_open");
  }
  const faces = [
    { key: "order", label_zh: "部署顺序", passed: order.can_deploy },
    { key: "checklist", label_zh: "部署前核查清单", passed: checklist.ready_to_deploy },
    { key: "rollback", label_zh: "部署回滚", passed: rollback.can_deploy },
    { key: "probe", label_zh: "部署探针", passed: probe.probe_passed },
  ];
  const readyForDeploy = order.can_deploy && checklist.ready_to_deploy && rollback.can_deploy;
  const postPassed = readyForDeploy && probe.probe_passed;
  if ((input as any)["ready_for_deploy"] === true && !readyForDeploy) {
    throw new Error("deploy_acceptance_violation:ready_claimed_with_blockers");
  }
  if ((input as any)["post_deploy_acceptance_passed"] === true && !postPassed) {
    throw new Error("deploy_acceptance_violation:acceptance_claimed_with_blockers");
  }
  const blockers: string[] = [];
  if (!order.can_deploy) blockers.push("order:can_deploy=false(next=" + String(order.next_stage) + ")");
  for (const b of checklist.blockers) blockers.push("checklist:" + b);
  for (const m of rollback.missing) blockers.push("rollback:" + m);
  for (const m of probe.missing) blockers.push("probe_missing:" + m);
  for (const m of probe.mismatched) blockers.push("probe_mismatched:" + m);
  return {
    ok: true as const,
    ready_for_deploy: readyForDeploy,
    post_deploy_acceptance_passed: postPassed,
    faces,
    blockers,
    order_next_stage: order.next_stage,
    checklist_blockers: checklist.blockers,
    rollback_missing: rollback.missing,
    probe_missing: probe.missing,
    probe_mismatched: probe.mismatched,
    deployed: false,
    price: null,
    sellable: 0 as const,
    purchasable: false,
  };
}

export function planDeployAcceptanceCheck() {
  return evaluateDeployAcceptance({});
}
