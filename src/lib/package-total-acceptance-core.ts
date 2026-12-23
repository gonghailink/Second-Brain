// Package TOTAL acceptance 套餐总验收 (掌舵人 2026-12-23 三档
// 暂定/高等10G/时效四档先收未来钱): final acceptance only
// cross-checked the early faces; record, copy audits and
// revenue faces landed after it, so no single verdict covered
// the whole package. One closing verdict over final + record
// + copy-final + package-copy + revenue-audit + revenue-ledger:
// every face aligned, pending identical everywhere (final
// price / payment / deployment stay 掌舵人 reserved), revenue
// identity honest, future money never counted as earned.
// Drift aligned=false. price=null, nothing purchasable.
import { planPackageFinalAcceptance } from "./package-final-acceptance-core";
import { planPackageRecord } from "./package-record-core";
import { planCopyFinalAudit } from "./copy-final-audit-core";
import { planPackageCopyAcceptance } from "./package-copy-acceptance-core";
import { planPackageRevenueAudit } from "./package-revenue-audit-core";
import { planRevenueLedgerAcceptance } from "./revenue-ledger-acceptance-core";

function bad(): never {
  throw new Error("bad_package_total_acceptance_input");
}

export function evaluatePackageTotalAcceptance(fin: unknown, record: unknown, copyFinal: unknown, pkgCopy: unknown, revenue: unknown, ledger: unknown) {
  const faces = [fin, record, copyFinal, pkgCopy, revenue, ledger];
  for (const f of faces) {
    if (!f || typeof f !== "object") bad();
  }
  const [a, b, c, d, e, g] = faces as Record<string, any>[];
  if (!Array.isArray(a.checks) || !Array.isArray(b.checks) || !Array.isArray(c.checks) || !Array.isArray(d.checks)) bad();
  if (!Array.isArray(a.pending) || !Array.isArray(b.entries) || !Array.isArray(g.pending)) bad();
  const alignedFace = (f: Record<string, any>) => f.aligned === true && f.checks.every((x: any) => x?.pass === true);
  const recordPending = b.entries.filter((x: any) => x?.status === "pending_reserved").map((x: any) => x.key);
  const checks = [
    { key: "final_acceptance_aligned", pass: alignedFace(a) },
    { key: "record_aligned_settled", pass: alignedFace(b) && b.settled_count >= 8 && b.pending_count === 3 },
    { key: "copy_final_aligned", pass: alignedFace(c) },
    { key: "package_copy_aligned", pass: alignedFace(d) },
    { key: "pending_consistent", pass: a.pending.join() === "final_price,payment_opening,deployment" && recordPending.join() === a.pending.join() && g.pending.join() === a.pending.join() },
    { key: "revenue_identity_honest", pass: e.identity === "cash=recognized+deferred+refunded" && g.identity === e.identity && e.ordinary_revenue_units === 0 },
    { key: "addon_separate_deferred_reserved", pass: e.addon_separate_from_tier === true && e.deferred_fully_reserved === true },
    { key: "future_money_not_earned", pass: e.future_money_counted_as_earned === false },
    { key: "cost_never_exposed", pass: [b, c, d, e, g].every((f) => f.cost_exposed === false) },
    { key: "price_null_not_purchasable", pass: faces.every((f: any) => f.price === null && f.purchasable === false) },
  ];
  return {
    ok: true as const,
    state: "price_pending" as const,
    headline_zh: "套餐 · 总验收",
    aligned: checks.every((x) => x.pass),
    checks,
    pending: [...a.pending],
    cost_exposed: false,
    price: null,
    purchasable: false,
  };
}

export function planPackageTotalAcceptance() {
  return evaluatePackageTotalAcceptance(
    planPackageFinalAcceptance(),
    planPackageRecord(),
    planCopyFinalAudit(),
    planPackageCopyAcceptance(),
    planPackageRevenueAudit(),
    planRevenueLedgerAcceptance(),
  );
}
