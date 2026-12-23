// Package CLOSE 套餐收尾总核 (掌舵人 2026-12-23 等全部开发
// 完后再部署): package total acceptance covered final/record/
// copy/revenue-audit/ledger, but term acceptance, revenue-final,
// income allocation and the generous/first-come copy audits
// landed outside it, so the package had no single closing
// verdict. One close verdict over total + term + revenue-final
// + income-allocation + generous-copy + first-come-copy +
// revenue-renewal-ledger (续费总核: 24个月两周期逐月, 续费
// 现金只来自续费者锁价, 流失停确认 — landed outside this
// close, so renewal drift never failed it): every
// face aligned/accepted, pending identical (final price /
// payment / deployment stay 掌舵人 reserved), cost never
// exposed, future money never earned. Drift aligned=false.
// price=null, nothing purchasable, not deployed.
import { planPackageTotalAcceptance } from "./package-total-acceptance-core";
import { planTermAcceptance } from "./term-acceptance-core";
import { planRevenueFinalAcceptance } from "./revenue-final-acceptance-core";
import { planIncomeAllocationAcceptance } from "./income-allocation-acceptance-core";
import { planGenerousDecentCopyAudit } from "./generous-decent-copy-audit-core";
import { planFirstComeCareCopyAudit } from "./first-come-care-copy-audit-core";
import { planRevenueRenewalLedger } from "./revenue-renewal-ledger-core";

function bad(): never {
  throw new Error("bad_package_close_input");
}

export function evaluatePackageClose(total: unknown, term: unknown, revFinal: unknown, alloc: unknown, generous: unknown, firstCome: unknown, renewal: unknown) {
  const faces = [total, term, revFinal, alloc, generous, firstCome, renewal];
  for (const f of faces) {
    if (!f || typeof f !== "object") bad();
  }
  const [a, b, c, d, e, g, h] = faces as Record<string, any>[];
  if (!Array.isArray(a.checks) || !Array.isArray(b.checks) || !Array.isArray(e.checks) || !Array.isArray(g.checks)) bad();
  if (!Array.isArray(a.pending) || !Array.isArray(c.pending) || !Array.isArray(h.pending)) bad();
  if (!Array.isArray(h.months) || !h.totals || typeof h.totals !== "object") bad();
  const alignedFace = (f: Record<string, any>) => f.aligned === true && f.checks.every((x: any) => x?.pass === true);
  const checks = [
    { key: "package_total_aligned", pass: alignedFace(a) },
    { key: "term_acceptance_aligned", pass: alignedFace(b) },
    { key: "revenue_final_face_honest", pass: Array.isArray(c.checks) && c.checks.includes("price_null_not_purchasable") && c.revenue_is_fuel_not_cashout === true && c.shares_are_candidate_not_final === true },
    { key: "income_allocation_face_honest", pass: d.allocatable === "recognized_only" && d.deferred_allocated === false && d.refunded_allocated === false && d.cashout_units === 0 },
    { key: "generous_decent_copy_aligned", pass: alignedFace(e) },
    { key: "first_come_care_copy_aligned", pass: alignedFace(g) },
    { key: "revenue_renewal_ledger_monthly", pass: h.accepted === true && h.months.length === 24 && h.months[11]?.deferred_end_units === 0 && h.months[23]?.deferred_end_units === 0 && h.totals.deferred_end_units === 0 && h.derived_allocation?.cashout_units === 0 && h.sellable === 0 && h.transactions === 0 },
    { key: "pending_consistent_reserved", pass: a.pending.join() === "final_price,payment_opening,deployment" && c.pending.join() === a.pending.join() && h.pending.join() === a.pending.join() },
    { key: "price_null_cost_hidden", pass: faces.every((f: any) => f.price === null && f.purchasable === false) && [a, c, d, e, h].every((f) => f.cost_exposed === false) },
  ];
  return {
    ok: true as const,
    state: "price_pending" as const,
    headline_zh: "套餐 · 收尾总核",
    aligned: checks.every((x) => x.pass),
    checks,
    pending: [...a.pending],
    deployed: false,
    cost_exposed: false,
    price: null,
    purchasable: false,
  };
}

export function planPackageClose() {
  return evaluatePackageClose(
    planPackageTotalAcceptance(),
    planTermAcceptance(),
    planRevenueFinalAcceptance(),
    planIncomeAllocationAcceptance(),
    planGenerousDecentCopyAudit(),
    planFirstComeCareCopyAudit(),
    planRevenueRenewalLedger(),
  );
}
