// Panel deploy pre-check checklist (部署准备, 2026-12-23):
// order is 骨架->器官->驾驶舱UI+公共会员收尾->部署->开收入,
// never skip (掌舵人 2026-12-23 11:15-11:20). This face only
// LISTS the gates; it never deploys. Default state is honest:
// no deploy nod yet, probe template v84 stale (recheck faces at
// then-HEAD), config IDs / ticket secret not injected, gw branch
// unpushed. Stripe secret must stay ABSENT and price=null until
// payment opening is separately approved. Ready only when every
// gate is explicitly true; deployed stays false here always.
import { planPackageFinalAcceptance } from "./package-final-acceptance-core";

const GATE_KEYS = [
  "user_deploy_nod",
  "ui_membership_finished",
  "probe_faces_rechecked_at_head",
  "config_ids_gitignored",
  "ticket_secret_both_sides",
  "rollback_ready",
  "d1_budget_checked",
  "gw_branch_pushed",
] as const;

const LABELS: Record<string, string> = {
  user_deploy_nod: "掌舵人部署点头",
  ui_membership_finished: "驾驶舱UI+公共会员收尾完成",
  probe_faces_rechecked_at_head: "探针面按当时HEAD复核(模板v84已过期)",
  config_ids_gitignored: "DB/OAUTH_KV配置ID注入且gitignore",
  ticket_secret_both_sides: "票面密钥母舰+总线同值注入",
  stripe_secret_absent: "Stripe密钥保持未注入",
  price_null: "价格保持待定(price=null)",
  rollback_ready: "回滚点就绪",
  d1_budget_checked: "D1额度预算已查",
  gw_branch_pushed: "总线分支已推仓",
  no_bare_deploy: "禁止裸跑部署命令",
};

export function evaluatePanelDeployReadiness(input: Record<string, unknown>) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("bad_deploy_checklist_input");
  }
  // Exact input shape: only the eight explicit gates. Ghost
  // claim keys (deployed/ready_to_deploy/sellable/...) and the
  // derived fixed gates (stripe_secret_absent/price_null/
  // no_bare_deploy, which this face pins itself) were silently
  // swallowed -- passing stripe_secret_absent:false read as
  // acknowledged while the face still reported it done.
  if (Object.keys(input).some((k) => !(GATE_KEYS as readonly string[]).includes(k))) {
    throw new Error("bad_deploy_checklist_input");
  }
  for (const k of GATE_KEYS) {
    const v = (input as any)[k];
    if (v !== undefined && typeof v !== "boolean") throw new Error("bad_deploy_checklist_input");
  }
  const pkg = planPackageFinalAcceptance();
  const done: Record<string, boolean> = {};
  for (const k of GATE_KEYS) done[k] = (input as any)[k] === true;
  done["stripe_secret_absent"] = true;
  done["price_null"] = pkg.price === null && pkg.purchasable === false;
  done["no_bare_deploy"] = true;
  const order = [...GATE_KEYS.slice(0, 5), "stripe_secret_absent", "price_null", ...GATE_KEYS.slice(5), "no_bare_deploy"];
  const items = order.map((key) => ({ key, label_zh: LABELS[key], done: done[key] }));
  const blockers = items.filter((i) => !i.done).map((i) => i.key);
  return {
    ok: true as const,
    ready_to_deploy: blockers.length === 0,
    deployed: false,
    package_aligned: pkg.aligned,
    items,
    blockers,
    price: null,
    purchasable: false,
  };
}

export function planPanelDeployChecklist() {
  return evaluatePanelDeployReadiness({});
}
