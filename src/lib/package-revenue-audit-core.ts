// Package revenue audit (掌舵人 2026-12-23: 搞好后不怕没钱
// 发展了; 年份先收未来钱). Prepaid/survival faces ledger cash
// and judge runway, but no face audited the package revenue
// book itself. This audit checks, in relative units (price=null):
// cash collected = revenue recognised + deferred liability +
// refunded, per source and in total; ordinary tier earns zero
// (free, buy-only); shop/ads addons ledger separately from tier
// revenue (另外收费); deferred stays fully reserved, future
// money is never counted as earned. Imbalance fails the audit
// loudly in failed_checks; garbage input throws.
const round4 = (n: number) => Math.round(n * 10000) / 10000;

function bad(): never {
  throw new Error("bad_package_revenue_audit_input");
}

export const REVENUE_SOURCES = ["medium", "advanced", "shop", "ads"] as const;
type Source = (typeof REVENUE_SOURCES)[number];

export function planPackageRevenueAudit() {
  return {
    ok: true as const,
    state: "price_pending" as const,
    unit: "monthly_price_units" as const,
    identity: "cash=recognized+deferred+refunded" as const,
    sources: [...REVENUE_SOURCES],
    ordinary_revenue_units: 0,
    addon_separate_from_tier: true,
    deferred_fully_reserved: true,
    future_money_counted_as_earned: false,
    cost_exposed: false,
    price: null,
    purchasable: false,
  };
}

export interface RevenueRow {
  source: Source;
  cash_units: number;
  recognized_units: number;
  deferred_units: number;
  refunded_units: number;
}

function num(v: unknown): number {
  if (typeof v !== "number" || !Number.isFinite(v) || v < 0) bad();
  return v;
}

export function auditPackageRevenue(rows: RevenueRow[]) {
  if (!Array.isArray(rows)) bad();
  const totals = { cash_units: 0, recognized_units: 0, deferred_units: 0, refunded_units: 0 };
  let tierCash = 0;
  let addonCash = 0;
  let rowIdentity = true;
  for (const row of rows) {
    if (!row || typeof row !== "object") bad();
    if (!(REVENUE_SOURCES as readonly string[]).includes(row.source)) bad();
    const cash = num(row.cash_units);
    const rec = num(row.recognized_units);
    const def = num(row.deferred_units);
    const ref = num(row.refunded_units);
    if (Math.abs(cash - (rec + def + ref)) > 1e-9) rowIdentity = false;
    totals.cash_units += cash;
    totals.recognized_units += rec;
    totals.deferred_units += def;
    totals.refunded_units += ref;
    if (row.source === "medium" || row.source === "advanced") tierCash += cash;
    else addonCash += cash;
  }
  const failed: string[] = [];
  if (!rowIdentity || Math.abs(totals.cash_units - (totals.recognized_units + totals.deferred_units + totals.refunded_units)) > 1e-9)
    failed.push("cash_identity");
  if (totals.recognized_units > totals.cash_units) failed.push("recognized_exceeds_cash");
  return {
    ok: true as const,
    audited: failed.length === 0,
    failed_checks: failed,
    totals: {
      cash_units: round4(totals.cash_units),
      recognized_units: round4(totals.recognized_units),
      deferred_units: round4(totals.deferred_units),
      refunded_units: round4(totals.refunded_units),
    },
    tier_cash_units: round4(tierCash),
    addon_cash_units: round4(addonCash),
    future_money_share: totals.cash_units > 0 ? round4(totals.deferred_units / totals.cash_units) : 0,
    price: null,
    purchasable: false,
  };
}
