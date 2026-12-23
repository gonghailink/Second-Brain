// Deploy TOTAL acceptance (部署总验收, 2026-12-23): one verdict
// over the four faces that must all hold before any deploy nod
// means anything — cockpit final acceptance (20 columns/charts/
// package/presence/weather/call), package final acceptance
// (三档定版), progress-record alignment (顺序不乱+记录新鲜),
// and deploy acceptance (顺序/清单/回滚/探针). total_ready needs
// the first three aligned + deploy ready_for_deploy (user nod
// included); total acceptance additionally needs post-deploy
// probes passed. Claiming either while blockers remain throws.
// Stale progress record flips not-ready honestly. This face
// never deploys, never probes prod, price=null, deployed=false.
import type { UiBackends } from "./cockpit-ui-api-core";
import { planCockpitFinalAcceptance } from "./cockpit-final-acceptance-core";
import { planPackageFinalAcceptance } from "./package-final-acceptance-core";
import { planProgressRecordAlignment } from "./progress-record-alignment-core";
import { evaluateDeployAcceptance } from "./deploy-acceptance-core";

export function evaluateDeployTotalAcceptance(
  backends: UiBackends,
  input: Record<string, unknown> = {},
) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("bad_deploy_total_acceptance_input");
  }
  // Exact input shape: only today/deploy + the two named claim
  // keys. Ghost claim keys (deployed/can_deploy/sellable/
  // purchasable/price/can_open_income/transactions, or a bare
  // user_deploy_nod at this layer) were silently swallowed, so a
  // caller could believe a deploy claim or nod took effect here;
  // the nod only counts inside deploy. Fake calendar dates
  // (2026-02-30) rode the format-only check into stale maths.
  const DECLARED = ["today", "deploy", "total_ready", "total_acceptance_passed"];
  if (Object.keys(input).some((k) => !DECLARED.includes(k))) {
    throw new Error("bad_deploy_total_acceptance_input");
  }
  for (const k of ["total_ready", "total_acceptance_passed"]) {
    const v = (input as any)[k];
    if (v !== undefined && typeof v !== "boolean") {
      throw new Error("bad_deploy_total_acceptance_input");
    }
  }
  const today = (input as any)["today"];
  if (today !== undefined) {
    const m = typeof today === "string" && /^(\d{4})-(\d{2})-(\d{2})$/.exec(today);
    const real =
      m &&
      (() => {
        const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
        return (
          d.getUTCFullYear() === +m[1] &&
          d.getUTCMonth() === +m[2] - 1 &&
          d.getUTCDate() === +m[3]
        );
      })();
    if (!real) throw new Error("bad_deploy_total_acceptance_input");
  }
  const deployIn = (input as any)["deploy"] ?? {};
  if (!deployIn || typeof deployIn !== "object" || Array.isArray(deployIn)) {
    throw new Error("bad_deploy_total_acceptance_input");
  }
  // Deploy sub-object exact keys (the ones deploy acceptance
  // reads): ghost claims inside deploy were likewise swallowed.
  const DEPLOY_DECLARED = [
    "user_deploy_nod",
    "ready_for_deploy",
    "post_deploy_acceptance_passed",
    "order",
    "checklist",
    "rollback",
    "probe",
  ];
  if (Object.keys(deployIn).some((k) => !DEPLOY_DECLARED.includes(k))) {
    throw new Error("bad_deploy_total_acceptance_input");
  }
  const cockpit = planCockpitFinalAcceptance(backends);
  const pkg = planPackageFinalAcceptance();
  const progress = planProgressRecordAlignment(backends, today);
  const deploy = evaluateDeployAcceptance(deployIn);
  const faces = [
    { key: "cockpit_final", label_zh: "驾驶舱最终验收", passed: cockpit.aligned },
    { key: "package_final", label_zh: "套餐完整定版验收", passed: pkg.aligned },
    { key: "progress_alignment", label_zh: "进展记录对齐", passed: progress.aligned },
    { key: "deploy_acceptance", label_zh: "部署验收(顺序/清单/回滚/探针)", passed: deploy.ready_for_deploy },
  ];
  const totalReady = faces.every((f) => f.passed);
  const totalPassed = totalReady && deploy.post_deploy_acceptance_passed;
  if ((input as any)["total_ready"] === true && !totalReady) {
    throw new Error("deploy_total_acceptance_violation:ready_claimed_with_blockers");
  }
  if ((input as any)["total_acceptance_passed"] === true && !totalPassed) {
    throw new Error("deploy_total_acceptance_violation:acceptance_claimed_with_blockers");
  }
  const blockers: string[] = [];
  for (const c of cockpit.checks) if (!c.pass) blockers.push("cockpit_final:" + c.name);
  for (const c of pkg.checks) if (!c.pass) blockers.push("package_final:" + c.name);
  for (const c of progress.checks) if (!c.pass) blockers.push("progress_alignment:" + c.name);
  for (const b of deploy.blockers) blockers.push("deploy_acceptance:" + b);
  const pending = [...new Set([...cockpit.pending, ...pkg.pending])];
  return {
    ok: true as const,
    total_ready: totalReady,
    total_acceptance_passed: totalPassed,
    faces,
    blockers,
    pending,
    current_stage: progress.current_stage,
    record_date: progress.record_date,
    stale: progress.stale,
    deployed: false,
    price: null,
    purchasable: false,
  };
}

export function planDeployTotalAcceptance(
  backends: UiBackends,
  input: Record<string, unknown> = {},
) {
  return evaluateDeployTotalAcceptance(backends, input);
}
