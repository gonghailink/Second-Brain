// Progress alignment acceptance 进展对齐验收 (掌舵人 2026-12-23
// 11:15-11:20 顺序不乱+进展记录对齐): ONE acceptance verdict
// over the faces that each claim a piece — progress record
// alignment (record vs final/order/rollback + freshness), panel
// deploy checklist (honest blockers, never ready by default),
// deploy probe contract (pinned expected statuses, NOT executed
// pre-deploy), cockpit final acceptance (reserved pending list).
// Acceptance pass means the records agree and the pending/blocker
// state is honest — it never means deployable: can_deploy and
// can_open_income stay false, price=null, deployed=false, until
// UI+membership finish and the helmsman nods (reserved).
import type { UiBackends } from "./cockpit-ui-api-core";
import { evaluateProgressRecordAlignment } from "./progress-record-alignment-core";
import { planPanelDeployChecklist } from "./panel-deploy-checklist-core";
import { planDeployProbeCheck } from "./deploy-probe-core";
import { planCockpitFinalAcceptance } from "./cockpit-final-acceptance-core";

const TRANSITION_CRITERIA = [
  "驾驶舱UI+公共会员收尾完成并验收",
  "掌舵人部署点头(保留域)",
  "探针面按部署当时HEAD复核+票面密钥双边同值注入",
  "部署后探针实跑全过才算部署完成",
  "定价+付费接入批准后才开收入(保留域)",
] as const;

export function evaluateProgressAlignmentAcceptance(
  backends: UiBackends,
  input: Record<string, unknown> = {},
) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("bad_progress_alignment_acceptance_input");
  }
  const alignment = evaluateProgressRecordAlignment(backends, input);
  const checklist = planPanelDeployChecklist();
  const probe = planDeployProbeCheck();
  const fin = planCockpitFinalAcceptance(backends);
  const checks = [
    {
      name: "alignment_aligned_fresh",
      pass: alignment.aligned && !alignment.stale && alignment.checks.every((c) => c.pass),
    },
    {
      // Honest blockers: not ready, reserved nod among blockers,
      // price-null/stripe-absent gates done, package aligned.
      name: "checklist_honest_blockers",
      pass:
        checklist.ready_to_deploy === false &&
        checklist.deployed === false &&
        checklist.package_aligned === true &&
        checklist.blockers.includes("user_deploy_nod") &&
        checklist.blockers.length >= 1 &&
        checklist.items.find((i) => i.key === "price_null")?.done === true &&
        checklist.items.find((i) => i.key === "stripe_secret_absent")?.done === true,
    },
    {
      // Probe contract pinned but honestly not executed/passed
      // before deployment — missing faces listed, never faked.
      name: "probe_contract_not_executed",
      pass:
        probe.probe_executed === false &&
        probe.probe_passed === false &&
        probe.deployed === false &&
        probe.probes.length >= 8 &&
        probe.missing.length === probe.probes.length,
    },
    {
      name: "final_pending_reserved",
      pass:
        fin.aligned &&
        fin.checks.every((c) => c.pass) &&
        JSON.stringify(fin.pending) ===
          JSON.stringify(["deployment", "final_price", "payment_opening", "call_opening"]),
    },
    {
      name: "stage_transition_criteria_listed",
      pass: TRANSITION_CRITERIA.length >= 4 && TRANSITION_CRITERIA.every((s) => s.length > 0),
    },
    {
      name: "no_skip_to_deployment_or_income",
      pass:
        alignment.current_stage === "cockpit_ui_membership" &&
        alignment.next_stage === "ui_membership" &&
        checklist.ready_to_deploy === false,
    },
    {
      name: "price_null_not_deployed",
      pass:
        alignment.price === null &&
        checklist.price === null &&
        probe.price === null &&
        fin.price === null &&
        alignment.deployed === false &&
        fin.deployed === false &&
        alignment.purchasable === false,
    },
  ];
  const pass = checks.every((c) => c.pass);
  return {
    ok: true as const,
    acceptance_pass: pass,
    aligned: pass,
    record_date: alignment.record_date,
    age_days: alignment.age_days,
    stale: alignment.stale,
    current_stage: alignment.current_stage,
    next_stage: alignment.next_stage,
    pending: [...fin.pending],
    blockers: [...checklist.blockers],
    probe_executed: probe.probe_executed,
    probe_passed: probe.probe_passed,
    transition_criteria: [...TRANSITION_CRITERIA],
    can_deploy: false,
    can_open_income: false,
    checks,
    price: null,
    purchasable: false,
    deployed: false,
  };
}

export function planProgressAlignmentAcceptance(backends: UiBackends, today?: string) {
  const day =
    today ??
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
  return evaluateProgressAlignmentAcceptance(backends, { today: day });
}
