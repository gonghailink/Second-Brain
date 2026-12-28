// Cockpit+Membership FINAL acceptance 驾驶舱会员收尾总验收
// (掌舵人 2026-12-23 顺序: 骨架→器官→驾驶舱UI+公共会员收尾
// →部署→开收入, 千万别把顺序搞乱): ONE verdict over the
// finishing stage — cockpit final acceptance (20 columns /
// superset / twelve charts / presence / weather / call
// OFF_RESERVED), package 定版 final acceptance (三档/时效四档/
// 8细则/数据源/虚荣心/生根升价/续费锁价), copy final audit
// (大方体面/先来先照顾/成本不外露), and deploy acceptance
// blockers honestly still open (can_deploy=false until 掌舵人
// nod). Finishing aligned never claims deployed or purchasable:
// price=null, deployed=false, pending stays reserved.
import type { UiBackends } from "./cockpit-ui-api-core";
import { planCockpitFinalAcceptance } from "./cockpit-final-acceptance-core";
import { planPackageFinalAcceptance } from "./package-final-acceptance-core";
import { planCopyFinalAudit } from "./copy-final-audit-core";
import { planDeployAcceptanceCheck } from "./deploy-acceptance-core";
import { exactChecks, UPSTREAM_ORDERS } from "./upstream-check-order-core";

export function planCockpitMembershipFinalAcceptance(backends: UiBackends) {
  const cockpit = planCockpitFinalAcceptance(backends);
  const pkg = planPackageFinalAcceptance();
  const copy = planCopyFinalAudit();
  const deploy = planDeployAcceptanceCheck();
  const checks = [
    { name: "cockpit_final_aligned", pass: cockpit.aligned && exactChecks(cockpit.checks, "name", UPSTREAM_ORDERS.cockpit_final) },
    { name: "package_final_aligned", pass: pkg.aligned && exactChecks(pkg.checks, "name", UPSTREAM_ORDERS.package_final) },
    { name: "copy_final_aligned_cost_hidden", pass: copy.aligned && copy.cost_exposed === false && exactChecks(copy.checks, "key", UPSTREAM_ORDERS.copy_final) },
    { name: "columns_20_methods_fully_injected", pass: cockpit.summary.columns === 20 && cockpit.summary.reachable === 20 && cockpit.summary.methods_injected === cockpit.summary.methods_total && cockpit.summary.methods_total > 0 },
    { name: "tiers_terms_package_shape", pass: pkg.tiers.map((t) => t.storage_label).join() === "4M,300M,1G,10G" && pkg.terms.map((t) => t.months_granted).join() === "1,3,6,12" },
    { name: "deploy_blockers_honest_not_ready", pass: deploy.ready_for_deploy === false && deploy.post_deploy_acceptance_passed === false && deploy.blockers.length > 0 },
    { name: "pending_reserved_exact", pass: cockpit.pending.join() === "deployment,final_price,payment_opening,call_opening" && pkg.pending.join() === "final_price,payment_opening,deployment" },
    { name: "price_null_not_purchasable_not_deployed", pass: [cockpit, pkg, copy, deploy].every((f) => f.price === null && f.purchasable === false) && cockpit.deployed === false && deploy.deployed === false },
  ];
  return {
    ok: true as const,
    aligned: checks.every((c) => c.pass),
    checks,
    summary: {
      columns: cockpit.summary.columns,
      reachable: cockpit.summary.reachable,
      methods_total: cockpit.summary.methods_total,
      methods_injected: cockpit.summary.methods_injected,
      chart_types: cockpit.summary.chart_types,
      cockpit_checks: cockpit.checks.length,
      package_checks: pkg.checks.length,
      copy_checks: copy.checks.length,
      deploy_blockers: deploy.blockers.length,
    },
    pending: ["deployment", "final_price", "payment_opening", "call_opening"] as const,
    can_deploy: false,
    price: null,
    sellable: 0 as const,
    purchasable: false,
    deployed: false,
  };
}
