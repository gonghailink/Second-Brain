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
//
// Own-face: each row is read as an own-enumerable snapshot,
// every declared field exactly once. Prototype-inherited
// source/units used to impersonate revenue nobody declared,
// ghost keys (sellable/price) were silently swallowed, a
// throwing getter crashed the audit and a flipping getter
// could pass the row identity against one cash figure and
// book another into the totals; unbounded rows/units booked
// Infinity totals. Inherited fields never enter the
// snapshot; undeclared, non-enumerable or symbol keys, array
// holes/ghost properties and throwing getters throw the
// named bad-input error.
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

const DECLARED = new Set([
  "source", "cash_units", "recognized_units",
  "deferred_units", "refunded_units",
]);
// Producer rows are per-source aggregates (four sources);
// caps sit far above that while keeping totals finite/exact.
const MAX_ROWS = 10_000;
const MAX_UNITS = 1_000_000_000;

function num(v: unknown): number {
  if (typeof v !== "number" || !Number.isFinite(v) || v < 0
    || v > MAX_UNITS) bad();
  return v;
}

/** Own-enumerable declared-field snapshot, read once; null on
 * any undeclared / non-enumerable / symbol key or a throwing
 * getter. Inherited fields are absent, never impersonating. */
function snapshotRow(input: unknown): Record<string, unknown> | null {
  if (!input || typeof input !== "object" || Array.isArray(input))
    return null;
  const out: Record<string, unknown> = Object.create(null);
  try {
    for (const key of Reflect.ownKeys(input)) {
      if (typeof key !== "string" || !DECLARED.has(key)) return null;
      const desc = Object.getOwnPropertyDescriptor(input, key);
      if (!desc || !desc.enumerable) return null;
      out[key] = (input as Record<string, unknown>)[key];
    }
  } catch {
    return null;
  }
  return out;
}

export function auditPackageRevenue(rawRows: RevenueRow[]) {
  if (!Array.isArray(rawRows) || rawRows.length > MAX_ROWS) bad();
  // Dense own indices only: holes and ghost array properties
  // are not producer rows. Each element read exactly once.
  const rows: unknown[] = [];
  try {
    for (const key of Reflect.ownKeys(rawRows)) {
      if (key === "length") continue;
      if (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key)
        || Number(key) >= rawRows.length) bad();
      const desc = Object.getOwnPropertyDescriptor(rawRows, key);
      if (!desc || !desc.enumerable) bad();
    }
    for (let i = 0; i < rawRows.length; i++) {
      if (!Object.prototype.hasOwnProperty.call(rawRows, i)) bad();
      rows.push(rawRows[i]);
    }
  } catch (e) {
    if (e instanceof Error
      && e.message === "bad_package_revenue_audit_input") throw e;
    bad();
  }
  const totals = { cash_units: 0, recognized_units: 0, deferred_units: 0, refunded_units: 0 };
  let tierCash = 0;
  let addonCash = 0;
  let rowIdentity = true;
  for (const rawRow of rows) {
    const row = snapshotRow(rawRow);
    if (!row) bad();
    const source = row.source;
    if (!(REVENUE_SOURCES as readonly unknown[]).includes(source)) bad();
    const cash = num(row.cash_units);
    const rec = num(row.recognized_units);
    const def = num(row.deferred_units);
    const ref = num(row.refunded_units);
    if (Math.abs(cash - (rec + def + ref)) > 1e-9) rowIdentity = false;
    totals.cash_units += cash;
    totals.recognized_units += rec;
    totals.deferred_units += def;
    totals.refunded_units += ref;
    if (source === "medium" || source === "advanced") tierCash += cash;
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
