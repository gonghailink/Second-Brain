// Progress record alignment 进展记录对齐核查 (掌舵人 2026-12-23
// 11:15-11:20 进展记录对齐好, 顺序不乱): the development
// progress record only cross-checked finish + package records.
// This face aligns it against the INDEPENDENT faces it claims
// about — cockpit final acceptance (pending list), deploy order
// (next stage / can_deploy / can_open_income), deploy rollback
// (can_deploy) — and checks record freshness (当日事当日毕:
// a record older than the 1-day grace is stale, aligned=false,
// never silently carried). Organs semantics are declared, not
// assumed equal: record says organs in_progress (still growing)
// while deploy-order marks organs done (sequence gate passed).
// Read-only, price=null, deployed=false, never deploys.
import type { UiBackends } from "./cockpit-ui-api-core";
import { planDevelopmentProgressRecord } from "./development-progress-record-core";
import { planCockpitFinalAcceptance } from "./cockpit-final-acceptance-core";
import { planDeployOrderCheck } from "./deploy-order-core";
import { planDeployRollbackCheck } from "./deploy-rollback-core";

const DAY_MS = 24 * 60 * 60 * 1000;
export const PROGRESS_RECORD_FRESH_GRACE_DAYS = 1;

function parseDay(v: unknown): number {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) {
    throw new Error("bad_progress_record_alignment_input");
  }
  const t = Date.parse(v + "T00:00:00Z");
  if (!Number.isFinite(t) || new Date(t).toISOString().slice(0, 10) !== v) {
    throw new Error("bad_progress_record_alignment_input");
  }
  return t;
}

export function evaluateProgressRecordAlignment(
  backends: UiBackends,
  input: Record<string, unknown> = {},
) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("bad_progress_record_alignment_input");
  }
  const record = planDevelopmentProgressRecord(backends);
  const fin = planCockpitFinalAcceptance(backends);
  const order = planDeployOrderCheck();
  const rollback = planDeployRollbackCheck();
  const today = input.today === undefined ? record.record_date : input.today;
  const ageDays = Math.round((parseDay(today) - parseDay(record.record_date)) / DAY_MS);
  if (ageDays < 0) throw new Error("bad_progress_record_alignment_input");
  const stale = ageDays > PROGRESS_RECORD_FRESH_GRACE_DAYS;
  const stage = (k: string) => record.stages.find((s) => s.key === k);
  const orderStage = (k: string) => order.stages.find((s) => s.key === k);
  const checks = [
    { name: "record_aligned", pass: record.aligned && record.checks.every((c) => c.pass) },
    {
      name: "final_acceptance_pending_matches",
      pass:
        fin.aligned &&
        fin.checks.every((c) => c.pass) &&
        ["deployment", "final_price", "payment_opening"].every((p) =>
          (fin.pending as readonly string[]).includes(p),
        ) &&
        stage("deployment")?.status === "pending_reserved" &&
        stage("income")?.status === "pending_reserved",
    },
    {
      name: "current_stage_matches_deploy_order",
      pass:
        record.current_stage === "cockpit_ui_membership" &&
        order.next_stage === "ui_membership" &&
        orderStage("ui_membership")?.done === false &&
        stage("cockpit_ui_membership")?.status === "in_progress",
    },
    {
      name: "deployment_pending_matches_rollback",
      pass:
        rollback.can_deploy === false &&
        rollback.deployed === false &&
        order.can_deploy === false &&
        order.deployed === false &&
        stage("deployment")?.status === "pending_reserved",
    },
    {
      name: "income_pending_matches_order",
      pass:
        order.can_open_income === false &&
        order.price === null &&
        stage("income")?.status === "pending_reserved",
    },
    {
      // Declared mapping, not silent equality: organs still
      // growing (record in_progress) yet sequence gate passed
      // (deploy-order done). Both must stay exactly so.
      name: "organs_semantics_declared",
      pass:
        stage("organs")?.status === "in_progress" &&
        orderStage("organs")?.done === true &&
        stage("skeleton")?.status === "done" &&
        orderStage("skeleton")?.done === true,
    },
    { name: "record_fresh", pass: !stale },
    {
      name: "price_null_not_deployed",
      pass:
        record.price === null &&
        fin.price === null &&
        rollback.price === null &&
        record.deployed === false &&
        fin.deployed === false &&
        record.purchasable === false,
    },
  ];
  return {
    ok: true as const,
    aligned: checks.every((c) => c.pass),
    record_date: record.record_date,
    age_days: ageDays,
    stale,
    fresh_grace_days: PROGRESS_RECORD_FRESH_GRACE_DAYS,
    current_stage: record.current_stage,
    next_stage: order.next_stage,
    organs_semantics: "record_in_progress_deploy_order_gate_done" as const,
    checks,
    price: null,
    purchasable: false,
    deployed: false,
  };
}

export function planProgressRecordAlignment(backends: UiBackends, today?: string) {
  // Default today = Asia/Shanghai calendar day, so a record left
  // un-updated past the grace flips stale on its own.
  const day =
    today ??
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
  return evaluateProgressRecordAlignment(backends, { today: day });
}
