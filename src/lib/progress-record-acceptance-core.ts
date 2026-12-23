// Progress record acceptance 进展记录验收 (掌舵人 2026-12-23
// 11:15-11:20 顺序不乱+进展记录对齐好): ONE acceptance
// verdict over every progress-record face — the membership
// six-stage ledger (cockpit UI and public membership split),
// the five-stage total record (UI+membership combined), the
// alignment face (final acceptance / deploy order / rollback /
// freshness) and the package record pending list. The 6-to-5
// stage mapping is declared and pinned, never assumed: split
// stages both in_progress must equal the combined stage, and
// deployment/income stay pending_reserved on every face.
// A stale record flips aligned=false via the alignment face.
// Read-only, price=null, deployed=false, sellable=0.
import type { UiBackends } from "./cockpit-ui-api-core";
import { planDevelopmentProgress } from "./development-progress-core";
import { planDevelopmentProgressRecord } from "./development-progress-record-core";
import { evaluateProgressRecordAlignment } from "./progress-record-alignment-core";
import { planPackageRecord } from "./package-record-core";

export function evaluateProgressRecordAcceptance(
  backends: UiBackends,
  input: Record<string, unknown> = {},
) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("bad_progress_record_acceptance_input");
  }
  const six = planDevelopmentProgress();
  const total = planDevelopmentProgressRecord(backends);
  const today = input.today === undefined ? total.record_date : input.today;
  const align = evaluateProgressRecordAlignment(backends, { today });
  const pkg = planPackageRecord();
  const s6 = (k: string) => six.stages.find((s) => s.key === k);
  const s5 = (k: string) => total.stages.find((s) => s.key === k);
  const count5 = (status: string) => total.stages.filter((s) => s.status === status).length;
  const checks = [
    {
      name: "membership_six_stage_aligned",
      pass: six.aligned && six.checks.every((c) => c.pass) && six.stages.length === 6,
    },
    {
      name: "total_record_aligned",
      pass: total.aligned && total.checks.every((c) => c.pass) && total.stages.length === 5,
    },
    {
      name: "alignment_aligned_fresh",
      pass: align.aligned && align.checks.every((c) => c.pass) && align.stale === false,
    },
    {
      // Declared 6-to-5 mapping: cockpit_ui + public_membership
      // (split, both in_progress) == cockpit_ui_membership
      // (combined, in_progress); every other stage identical.
      name: "stage_mapping_declared",
      pass:
        s6("skeleton")?.status === "done" && s5("skeleton")?.status === "done" &&
        s6("organs")?.status === s5("organs")?.status &&
        s6("cockpit_ui")?.status === "in_progress" &&
        s6("public_membership")?.status === "in_progress" &&
        s5("cockpit_ui_membership")?.status === "in_progress" &&
        s6("deployment")?.status === "pending_reserved" &&
        s5("deployment")?.status === "pending_reserved" &&
        s6("income")?.status === "pending_reserved" &&
        s5("income")?.status === "pending_reserved",
    },
    {
      name: "counts_consistent",
      pass:
        six.done_count === count5("done") &&
        six.in_progress_count === count5("in_progress") + 1 &&
        six.pending_count === count5("pending_reserved"),
    },
    {
      name: "current_stage_consistent",
      pass:
        total.current_stage === "cockpit_ui_membership" &&
        align.current_stage === total.current_stage &&
        align.next_stage === "ui_membership" &&
        six.record_date === total.record_date &&
        align.record_date === total.record_date,
    },
    {
      name: "pending_reserved_matches_package",
      pass:
        pkg.aligned &&
        pkg.entries.some((e) => e.key === "deployment" && e.status === "pending_reserved") &&
        pkg.entries.some((e) => e.key === "payment_opening" && e.status === "pending_reserved") &&
        pkg.entries.some((e) => e.key === "final_price" && e.status === "pending_reserved"),
    },
    {
      name: "price_null_not_deployed",
      pass:
        six.price === null && total.price === null && align.price === null && pkg.price === null &&
        six.purchasable === false && total.purchasable === false &&
        six.deployed === false && total.deployed === false && align.deployed === false &&
        six.sellable === 0,
    },
  ];
  return {
    ok: true as const,
    aligned: checks.every((c) => c.pass),
    record_date: total.record_date,
    current_stage: total.current_stage,
    next_stage: align.next_stage,
    stage_mapping: "six_split_ui_membership_equals_five_combined" as const,
    checks,
    price: null,
    purchasable: false,
    deployed: false,
    sellable: 0,
  };
}

export function planProgressRecordAcceptance(backends: UiBackends, today?: string) {
  const day =
    today ??
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
  return evaluateProgressRecordAcceptance(backends, { today: day });
}
