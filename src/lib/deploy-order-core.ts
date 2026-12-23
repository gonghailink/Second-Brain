// Deploy order check (部署准备, 2026-12-23): the sequence is
// 骨架->器官->驾驶舱UI+公共会员收尾->部署->开收入, never skip
// (掌舵人 2026-12-23 11:15-11:20 千万别把顺序搞乱了). The
// checklist face lists gates; this face enforces ORDER: a later
// stage claimed done while an earlier one is open throws loudly.
// Deploy additionally needs the user's deploy nod; income needs
// deploy done + pricing/payment approval (price=null today).
// This face never deploys and never opens income.
const STAGES = [
  { key: "skeleton", label_zh: "骨架", done_default: true },
  { key: "organs", label_zh: "器官", done_default: true },
  { key: "ui_membership", label_zh: "驾驶舱UI+公共会员收尾", done_default: false },
  { key: "deploy", label_zh: "部署", done_default: false },
  { key: "income", label_zh: "开收入", done_default: false },
] as const;

export function evaluateDeployOrder(input: Record<string, unknown>) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("bad_deploy_order_input");
  }
  // Exact input shape: ghost claim keys (deployed/can_deploy/
  // sellable/price/...) were silently swallowed, so a caller
  // could believe a deploy claim took effect at this face.
  const DECLARED = [...STAGES.map((s) => s.key), "user_deploy_nod", "pricing_payment_approved"];
  if (Object.keys(input).some((k) => !DECLARED.includes(k))) {
    throw new Error("bad_deploy_order_input");
  }
  for (const k of [...STAGES.map((s) => s.key), "user_deploy_nod", "pricing_payment_approved"]) {
    const v = (input as any)[k];
    if (v !== undefined && typeof v !== "boolean") throw new Error("bad_deploy_order_input");
  }
  const done: Record<string, boolean> = {};
  for (const s of STAGES) done[s.key] = (input as any)[s.key] ?? s.done_default;
  // Order enforcement: no later stage done while earlier is open.
  for (let i = 1; i < STAGES.length; i++) {
    if (done[STAGES[i].key] && !done[STAGES[i - 1].key]) {
      throw new Error("deploy_order_violation:" + STAGES[i].key);
    }
  }
  if (done["income"] && (input as any)["pricing_payment_approved"] !== true) {
    throw new Error("deploy_order_violation:income_without_pricing_approval");
  }
  const stages = STAGES.map((s) => ({ key: s.key, label_zh: s.label_zh, done: done[s.key] }));
  const next = stages.find((s) => !s.done);
  return {
    ok: true as const,
    order_ok: true,
    stages,
    next_stage: next ? next.key : null,
    can_deploy: done["ui_membership"] && !done["deploy"] && (input as any)["user_deploy_nod"] === true,
    can_open_income: done["deploy"] && (input as any)["pricing_payment_approved"] === true,
    deployed: false,
    price: null,
    purchasable: false,
  };
}

export function planDeployOrderCheck() {
  return evaluateDeployOrder({});
}
