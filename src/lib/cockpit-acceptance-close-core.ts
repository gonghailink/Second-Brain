// Cockpit acceptance close 驾驶舱验收收尾 (掌舵人 2026-12-23
// 11:15-11:20 顺序不乱: 骨架→器官→驾驶舱UI+公共会员收尾→
// 部署→开收入): ONE closing verdict over the four faces that
// each claim a piece of cockpit acceptance — final acceptance,
// finish record, progress alignment acceptance, deploy
// acceptance. Close pass means the faces agree and the reserved
// pending state is honest; it never means deployable or
// purchasable: can_deploy/can_open_income stay false,
// price=null, deployed=false until the helmsman nods (reserved).
import type { UiBackends } from "./cockpit-ui-api-core";
import { planCockpitFinalAcceptance } from "./cockpit-final-acceptance-core";
import { planCockpitFinishRecord } from "./cockpit-finish-record-core";
import { evaluateProgressAlignmentAcceptance } from "./progress-alignment-acceptance-core";
import { planDeployAcceptanceCheck } from "./deploy-acceptance-core";

const PENDING = ["deployment", "final_price", "payment_opening", "call_opening"];
// Chinese pending names single-sourced here, same order as
// PENDING, so the cockpit face never hardcodes its own copy
// and drifts from the closing-stage / all-dev faces.
const PENDING_ZH = ["部署", "定价", "付费", "通话"];

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

function isRealDay(day: unknown): day is string {
  if (typeof day !== "string" || !DAY_RE.test(day)) return false;
  const parsed = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === day;
}

/** Strict input gate: the only accepted field is an optional real
 *  calendar day `today`. Unknown fields (incl. price/deployed/
 *  can_deploy smuggling, homoglyph keys, symbol keys), non-plain
 *  objects and bad days fail closed before any face is evaluated,
 *  and downstream only ever sees the normalized copy — never the
 *  caller's object (no getter re-reads, no extra-field passthrough
 *  into the progress face). */
export function parseCockpitAcceptanceCloseInput(
  input: unknown = {},
): { today?: string } {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("bad_cockpit_acceptance_close_input");
  }
  const proto = Object.getPrototypeOf(input);
  if (proto !== Object.prototype && proto !== null) {
    throw new Error("bad_cockpit_acceptance_close_input");
  }
  for (const key of Reflect.ownKeys(input)) {
    if (key !== "today") {
      throw new Error(`unknown_field:${String(key)}`);
    }
  }
  const today = (input as Record<string, unknown>).today;
  if (today === undefined) return {};
  if (!isRealDay(today)) throw new Error("bad_today");
  return { today };
}

export function evaluateCockpitAcceptanceClose(
  backends: UiBackends,
  input: Record<string, unknown> = {},
) {
  if (!backends || typeof backends !== "object" || Array.isArray(backends)) {
    throw new Error("bad_cockpit_acceptance_close_backends");
  }
  const parsed = parseCockpitAcceptanceCloseInput(input);
  const fin = planCockpitFinalAcceptance(backends);
  const rec = planCockpitFinishRecord(backends);
  const prog = evaluateProgressAlignmentAcceptance(backends, parsed);
  const dep = planDeployAcceptanceCheck();
  const recPending = rec.entries
    .filter((e) => e.status === "pending_reserved")
    .map((e) => e.key);
  const checks = [
    {
      name: "final_acceptance_aligned",
      pass: fin.aligned && fin.checks.every((c) => c.pass),
    },
    {
      name: "finish_record_aligned",
      pass: rec.aligned && rec.checks.every((c) => c.pass) && rec.settled_count >= 8,
    },
    {
      name: "progress_acceptance_pass",
      pass: prog.acceptance_pass && prog.aligned && !prog.stale && prog.checks.every((c) => c.pass),
    },
    {
      // Deploy face honestly not ready pre-nod: blockers listed,
      // post-deploy acceptance not claimed.
      name: "deploy_not_ready_honest",
      pass:
        dep.ready_for_deploy === false &&
        dep.post_deploy_acceptance_passed === false &&
        dep.deployed === false &&
        dep.blockers.length >= 1,
    },
    {
      name: "pending_agree_all_faces",
      pass:
        JSON.stringify(fin.pending) === JSON.stringify(PENDING) &&
        JSON.stringify(prog.pending) === JSON.stringify(PENDING) &&
        JSON.stringify(recPending) === JSON.stringify(PENDING) &&
        rec.pending_count === PENDING.length,
    },
    {
      name: "no_face_claims_deployed_or_purchasable",
      pass:
        fin.deployed === false &&
        rec.deployed === false &&
        prog.deployed === false &&
        dep.deployed === false &&
        fin.purchasable === false &&
        rec.purchasable === false &&
        prog.purchasable === false &&
        dep.purchasable === false &&
        prog.can_deploy === false &&
        prog.can_open_income === false,
    },
    {
      name: "price_null_not_deployed",
      pass:
        fin.price === null && rec.price === null && prog.price === null && dep.price === null,
    },
  ];
  const pass = checks.every((c) => c.pass);
  return {
    ok: true as const,
    close_pass: pass,
    aligned: pass,
    record_date: rec.record_date,
    settled_count: rec.settled_count,
    pending_count: rec.pending_count,
    pending: [...PENDING],
    pending_zh: [...PENDING_ZH],
    blockers: [...dep.blockers],
    blocker_count: dep.blockers.length,
    blockers_zh: `部署阻断${dep.blockers.length}项 · 全部开发完并经掌舵人点头前不部署`,
    ready_for_deploy: dep.ready_for_deploy,
    post_deploy_acceptance_passed: dep.post_deploy_acceptance_passed,
    can_deploy: false,
    can_open_income: false,
    checks,
    price: null,
    purchasable: false,
    deployed: false,
  };
}

export function planCockpitAcceptanceClose(backends: UiBackends, today?: string) {
  if (today !== undefined && !isRealDay(today)) throw new Error("bad_today");
  const day =
    today ??
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
  return evaluateCockpitAcceptanceClose(backends, { today: day });
}
