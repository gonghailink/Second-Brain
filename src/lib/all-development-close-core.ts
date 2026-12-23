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
// Pending zh names single-source aligned with PENDING order (same
// names as closing-stage face): frontend must not hardcode its own
// copy — drift between faces would misname what waits for the nod.
const PENDING_ZH = ["部署", "定价", "付费", "通话"];

// Upstream count faces pinned exact name/key order: pass-count alone
// let renamed/reordered/filler upstream checks drift invisibly
// behind this verdict (frontend only sees this face's own checks).
export const UPSTREAM_CHECK_ORDER = {
  mothership: ["cockpit_close_pass", "package_final_aligned", "revenue_sample_accepted", "copy_final_aligned", "revenue_same_ledger_monthly", "revenue_same_ledger_rows_reverified", "pending_reserved_only", "deploy_not_ready_honest", "no_face_claims_deployed_or_purchasable", "price_null_sellable_zero"],
  cockpit_membership: ["cockpit_final_aligned", "package_final_aligned", "copy_final_aligned_cost_hidden", "columns_20_methods_fully_injected", "tiers_terms_package_shape", "deploy_blockers_honest_not_ready", "pending_reserved_exact", "price_null_not_purchasable_not_deployed"],
  package_total: ["final_acceptance_aligned", "record_aligned_settled", "copy_final_aligned", "package_copy_aligned", "pending_consistent", "revenue_identity_honest", "addon_separate_deferred_reserved", "future_money_not_earned", "cost_never_exposed", "price_null_not_purchasable"],
  package_close: ["package_total_aligned", "term_acceptance_aligned", "revenue_final_face_honest", "income_allocation_face_honest", "generous_decent_copy_aligned", "first_come_care_copy_aligned", "revenue_renewal_ledger_monthly", "pending_consistent_reserved", "price_null_cost_hidden"],
} as const;

export function exactUpstreamChecks(
  checks: unknown,
  field: "name" | "key",
  order: readonly string[],
): boolean {
  return (
    Array.isArray(checks) &&
    checks.length === order.length &&
    checks.every((c: any, i: number) => c && c[field] === order[i] && c.pass === true)
  );
}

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
  // Exact input shape: only optional today (same gate as closing
  // stage / all-dev acceptance). Ghost claim keys
  // (sellable/purchasable/price/can_open_income/transactions/
  // total_ready/development_complete) were silently swallowed and
  // a deploy sub-object was forwarded to deploy total, so a caller
  // could believe a claim took effect; fake calendar dates
  // (2026-02-30) rode downstream format-only checks.
  if (Object.keys(input).some((k) => k !== "today")) {
    throw new Error("bad_all_development_close_input");
  }
  const todayRaw = input["today"];
  if (todayRaw !== undefined) {
    const m = typeof todayRaw === "string" && /^(\d{4})-(\d{2})-(\d{2})$/.exec(todayRaw);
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
    if (!real) throw new Error("bad_all_development_close_input");
  }
  const mothership = evaluateMothershipClose(backends, input);
  const cockpitMembership = planCockpitMembershipFinalAcceptance(backends);
  const pkgTotal = planPackageTotalAcceptance();
  const pkgClose = planPackageClose();
  const deployTotal = evaluateDeployTotalAcceptance(backends, input);
  const checks = [
    { name: "mothership_close_pass", pass: mothership.close_pass && exactUpstreamChecks(mothership.checks, "name", UPSTREAM_CHECK_ORDER.mothership) },
    {
      name: "cockpit_membership_final_aligned",
      pass: cockpitMembership.aligned && exactUpstreamChecks(cockpitMembership.checks, "name", UPSTREAM_CHECK_ORDER.cockpit_membership),
    },
    { name: "package_total_aligned", pass: pkgTotal.aligned && exactUpstreamChecks(pkgTotal.checks, "key", UPSTREAM_CHECK_ORDER.package_total) && !pkgTotal.cost_exposed },
    {
      name: "package_close_aligned",
      pass:
        pkgClose.aligned &&
        exactUpstreamChecks(pkgClose.checks, "key", UPSTREAM_CHECK_ORDER.package_close) &&
        !pkgClose.cost_exposed &&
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
    pending_zh: [...PENDING_ZH],
    blockers: [...deployTotal.blockers],
    blocker_count: deployTotal.blockers.length,
    blockers_zh: `部署阻断${deployTotal.blockers.length}项 · 全部开发完并经掌舵人点头前不部署`,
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
