// Cockpit closing-stage acceptance 收尾阶段验收 (掌舵人
// 2026-12-23 11:15-11:20 顺序不乱 + 14:28 等全部开发完后再
// 部署): ONE stage verdict over mothership close +
// cockpit-membership final + deploy total. Stage pass means
// the closing stage (驾驶舱UI+公共会员) faces agree and the
// deploy stage is honestly not entered yet; it never means
// deployable/purchasable: can_deploy/can_open_income false,
// price=null, sellable=0, deployed=false until all dev done
// and the helmsman nods (reserved).
import type { UiBackends } from "./cockpit-ui-api-core";
import { evaluateMothershipClose } from "./mothership-close-core";
import { planCockpitMembershipFinalAcceptance } from "./cockpit-membership-final-acceptance-core";
import { evaluateDeployTotalAcceptance } from "./deploy-total-acceptance-core";
import { exactChecks, UPSTREAM_ORDERS_LAYER2 } from "./upstream-check-order-core";

const PENDING = ["deployment", "final_price", "payment_opening", "call_opening"];
// Pending zh names single-source aligned with PENDING order:
// the client hardcoded 部署/定价/付费/通话 in its render
// string, so name/order drift had no backend truth to pin.
const PENDING_ZH = ["部署", "定价", "付费", "通话"];

export function evaluateCockpitClosingStageAcceptance(
  backends: UiBackends,
  input: Record<string, unknown> = {},
) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("bad_cockpit_closing_stage_acceptance_input");
  }
  // Exact input shape: only optional today. Ghost claim keys
  // (deployed/can_deploy/sellable) were silently swallowed, so a
  // caller could believe a claim took effect; fake calendar
  // dates (2026-02-30) rode the format-only downstream check.
  const keys = Object.keys(input);
  if (keys.some((k) => k !== "today")) {
    throw new Error("bad_cockpit_closing_stage_acceptance_input");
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
    if (!real) throw new Error("bad_cockpit_closing_stage_acceptance_input");
  }
  const mothership = evaluateMothershipClose(backends, input);
  const final = planCockpitMembershipFinalAcceptance(backends);
  const deploy = evaluateDeployTotalAcceptance(backends, input);
  const checks = [
    { name: "mothership_close_pass", pass: mothership.close_pass && exactChecks(mothership.checks, "name", UPSTREAM_ORDERS_LAYER2.mothership_close) },
    { name: "cockpit_membership_final_aligned", pass: final.aligned && exactChecks(final.checks, "name", UPSTREAM_ORDERS_LAYER2.cockpit_membership_final) },
    {
      // Deploy total honestly not ready pre-nod: total_ready and
      // post-deploy acceptance unclaimed, blockers listed.
      name: "deploy_total_not_ready_honest",
      pass:
        deploy.total_ready === false &&
        deploy.total_acceptance_passed === false &&
        deploy.deployed === false &&
        deploy.blockers.length >= 1,
    },
    {
      name: "stage_order_closing_before_deploy",
      pass: deploy.current_stage === "cockpit_ui_membership" && !deploy.stale,
    },
    {
      name: "pending_reserved_exact",
      pass:
        JSON.stringify(mothership.pending) === JSON.stringify(PENDING) &&
        JSON.stringify([...final.pending]) === JSON.stringify(PENDING),
    },
    {
      name: "no_face_claims_deployed_or_purchasable",
      pass:
        mothership.deployed === false &&
        final.deployed === false &&
        deploy.deployed === false &&
        mothership.purchasable === false &&
        final.purchasable === false &&
        deploy.purchasable === false &&
        mothership.can_deploy === false &&
        final.can_deploy === false &&
        mothership.can_open_income === false,
    },
    {
      name: "price_null_sellable_zero",
      pass:
        mothership.price === null &&
        final.price === null &&
        deploy.price === null &&
        mothership.sellable === 0 &&
        mothership.transactions === 0,
    },
  ];
  const pass = checks.every((c) => c.pass);
  return {
    ok: true as const,
    stage_pass: pass,
    aligned: pass,
    current_stage: "cockpit_ui_membership",
    next_stage: "deployment",
    deploy_after_all_dev_done: true,
    record_date: mothership.record_date,
    settled_count: mothership.settled_count,
    pending_count: PENDING.length,
    pending: [...PENDING],
    pending_zh: [...PENDING_ZH],
    blockers: [...deploy.blockers],
    // Blockers were validated client-side but never named or
    // rendered: derive count + Chinese sentence single-source so
    // the face shows why deploy is not entered, not just pending.
    blocker_count: deploy.blockers.length,
    blockers_zh: `部署阻断${deploy.blockers.length}项 · 全部开发完并经掌舵人点头前不部署`,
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

export function planCockpitClosingStageAcceptance(backends: UiBackends, today?: string) {
  const day =
    today ??
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
  return evaluateCockpitClosingStageAcceptance(backends, { today: day });
}
