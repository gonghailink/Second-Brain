// Copy FINAL audit 文案核查收尾 (掌舵人 2026-12-23: 我们够
// 大方又够体面, 满足虚荣心; 先来的人先被照顾; 成本几毛
// 卖几十美刀只内部说, 对外不露成本). One closing verdict
// over every user-facing membership copy face — generous
// decent audit, first-come care audit, old-user lock copy,
// package page — so no face can drift alone into a cost
// leak, forever-price promise, final-price claim, or live
// CTA. Drift aligned=false. price=null, nothing purchasable.
import { planGenerousDecentCopyAudit } from "./generous-decent-copy-audit-core";
import { planFirstComeCareCopyAudit } from "./first-come-care-copy-audit-core";
import { planOldUserLockCopy } from "./old-user-lock-copy-core";
import { planPackagePage } from "./package-page-core";

const BANNED = ["成本", "几毛", "毛钱", "利润", "池化", "复用"];
const FOREVER = ["永远不涨", "终身", "一辈子不涨"];

function bad(): never {
  throw new Error("bad_copy_final_audit_input");
}

export function evaluateCopyFinalAudit(generous: unknown, firstCome: unknown, oldUser: unknown, page: unknown) {
  for (const f of [generous, firstCome, oldUser, page]) {
    if (!f || typeof f !== "object") bad();
  }
  const g = generous as Record<string, any>;
  const fc = firstCome as Record<string, any>;
  const old = oldUser as Record<string, any>;
  const p = page as Record<string, any>;
  if (!Array.isArray(g.checks) || !Array.isArray(fc.checks) || !Array.isArray(old.lines) || !Array.isArray(p.cards)) bad();
  const all = JSON.stringify([g, fc, old, p]);
  const faces = [g, fc, old, p];
  const checks = [
    { key: "generous_audit_aligned", pass: g.aligned === true && g.checks.every((c: any) => c?.pass === true) },
    { key: "first_come_audit_aligned", pass: fc.aligned === true && fc.checks.every((c: any) => c?.pass === true) },
    { key: "old_user_copy_honest", pass: old.cost_exposed === false && old.forever_price_promised === false && old.auto_raise === false && old.requires_approval === true && old.lines.length === 5 },
    { key: "no_cost_leak_any_face", pass: BANNED.every((w) => !all.includes(w)) },
    { key: "no_forever_promise_any_face", pass: FOREVER.every((w) => !all.includes(w)) },
    { key: "anchors_candidate_not_final", pass: p.cards.length === 4 && p.cards.every((c: any) => c.anchor_is_final_price === false) },
    { key: "cta_disabled_price_pending", pass: p.cards.every((c: any) => c.cta?.disabled === true && c.price === null && c.purchasable === false) },
    { key: "price_null_every_face", pass: faces.every((f) => f.price === null && f.purchasable === false) },
  ];
  return {
    ok: true as const,
    state: "price_pending" as const,
    headline_zh: "文案核查 · 收尾总核",
    aligned: checks.every((x) => x.pass),
    checks,
    cost_exposed: false,
    price: null,
    sellable: 0 as const,
    purchasable: false,
  };
}

export function planCopyFinalAudit() {
  return evaluateCopyFinalAudit(
    planGenerousDecentCopyAudit(),
    planFirstComeCareCopyAudit(),
    planOldUserLockCopy(),
    planPackagePage(),
  );
}
