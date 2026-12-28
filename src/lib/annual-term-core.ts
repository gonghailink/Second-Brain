// Annual term / package validity (掌舵人 2026-12-23: 对, 我们
// 可以搞年份先收未来钱; 这是我刚才忽略的套餐时效). The term
// face annual pricing was missing: pay 10 months upfront, use
// 12 — future money collected now, cash flow steady, user rooted
// a full year. Mechanism only: cash collected upfront, revenue
// recognised deferred monthly over the granted 12; price locked
// for the whole term (a raise after rooting applies only at
// renewal, never mid-term, never automatic); no auto-renew
// without consent; renewing before expiry stacks from the old
// end date so no paid days are lost; expiry downgrades to
// read-only + export after a grace window, data never deleted
// on expiry. price stays null, sellable stays 0, nothing purchasable
// until 掌舵人 opens payment and rules the first charge.
import { PRICE_FEEL_ANNUAL } from "./price-feel-core";

export const ANNUAL_GRACE_DAYS = 7;

export function planAnnualTerm() {
  return {
    ok: true as const,
    state: "price_pending" as const,
    months_paid: PRICE_FEEL_ANNUAL.months_paid,
    months_granted: PRICE_FEEL_ANNUAL.months_granted,
    saving_months: PRICE_FEEL_ANNUAL.saving_months,
    prepaid_future_money: true,
    cash_collected_upfront: true,
    revenue_recognition: "deferred_monthly" as const,
    price_locked_during_term: true,
    raise_only_at_renewal: true,
    auto_raise: false,
    auto_renew: false,
    renewal_stacks_from_current_end: true,
    grace_days: ANNUAL_GRACE_DAYS,
    expiry_action: "downgrade_readonly_export" as const,
    data_deleted_on_expiry: false,
    refund_basis: "unused_granted_months_human_approved" as const,
    price: null,
    sellable: 0 as const,
    purchasable: false,
  };
}

function bad(): never {
  throw new Error("bad_annual_term_input");
}

function parseIso(v: unknown): Date {
  if (typeof v !== "string" || !v) bad();
  const d = new Date(v as string);
  if (Number.isNaN(d.getTime())) bad();
  return d;
}

function addMonths(d: Date, months: number): Date {
  const out = new Date(d.getTime());
  const day = out.getUTCDate();
  out.setUTCDate(1);
  out.setUTCMonth(out.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(out.getUTCFullYear(), out.getUTCMonth() + 1, 0)).getUTCDate();
  out.setUTCDate(Math.min(day, lastDay));
  return out;
}

export interface AnnualTermInput {
  start_iso: string;
  now_iso: string;
}

export function evaluateAnnualTerm(input: AnnualTermInput) {
  if (!input || typeof input !== "object") bad();
  const start = parseIso(input.start_iso);
  const now = parseIso(input.now_iso);
  if (now.getTime() < start.getTime()) bad();
  const granted = PRICE_FEEL_ANNUAL.months_granted;
  const end = addMonths(start, granted);
  const graceEnd = new Date(end.getTime() + ANNUAL_GRACE_DAYS * 86_400_000);
  let monthsElapsed = 0;
  while (monthsElapsed < granted && addMonths(start, monthsElapsed + 1).getTime() <= now.getTime()) {
    monthsElapsed += 1;
  }
  const state = now.getTime() < end.getTime() ? "active" : now.getTime() < graceEnd.getTime() ? "grace" : "expired";
  const monthsRemaining = state === "active" ? granted - monthsElapsed : 0;
  return {
    ok: true as const,
    start_iso: start.toISOString(),
    end_iso: end.toISOString(),
    grace_end_iso: graceEnd.toISOString(),
    state,
    months_paid: PRICE_FEEL_ANNUAL.months_paid,
    months_granted: granted,
    months_elapsed: monthsElapsed,
    months_remaining: monthsRemaining,
    deferred_fraction_remaining: Math.round((monthsRemaining / granted) * 1000) / 1000,
    price_locked_during_term: true,
    expiry_action: "downgrade_readonly_export" as const,
    data_deleted_on_expiry: false,
    price: null,
    sellable: 0 as const,
    purchasable: false,
  };
}

// Renewal stacking: paying before expiry extends from the old end
// (no paid days lost — the user prepaid future money, we honour
// every day); paying after expiry starts a fresh term at pay date.
export function renewalEndIso(currentEndIso: string, paidAtIso: string): string {
  const currentEnd = parseIso(currentEndIso);
  const paidAt = parseIso(paidAtIso);
  const base = paidAt.getTime() < currentEnd.getTime() ? currentEnd : paidAt;
  return addMonths(base, PRICE_FEEL_ANNUAL.months_granted).toISOString();
}

// Billing cycles (掌舵人 2026-12-23 四档定版: 月/三月/半年/年付,
// 先收未来钱). Strict validation only: cycle names are exact,
// granted months must match the cycle exactly, and price must
// stay null — any hardcoded price (number, 0, false, string) is
// rejected until 掌舵人 opens payment. No aliases, no coercion.
export const TERM_CYCLES = {
  monthly: { cycle: "monthly", months_granted: 1 },
  quarterly: { cycle: "quarterly", months_granted: 3 },
  semiannual: { cycle: "semiannual", months_granted: 6 },
  annual: { cycle: "annual", months_granted: 12 },
} as const;

export type TermCycle = keyof typeof TERM_CYCLES;

export function planTermCycles() {
  return {
    ok: true as const,
    cycles: Object.values(TERM_CYCLES).map((c) => ({ ...c, price: null, sellable: 0 as const, purchasable: false })),
    price: null,
    sellable: 0 as const,
    purchasable: false,
  };
}

export function validateTermCycle(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input)) bad();
  const rec = input as Record<string, unknown>;
  for (const k of Object.keys(rec)) {
    if (k !== "cycle" && k !== "months_granted" && k !== "price" && k !== "sellable" && k !== "purchasable") bad();
  }
  const cycle = rec.cycle;
  if (typeof cycle !== "string" || !(cycle in TERM_CYCLES)) bad();
  const spec = TERM_CYCLES[cycle as TermCycle];
  if ("months_granted" in rec && rec.months_granted !== spec.months_granted) bad();
  if ("price" in rec && rec.price !== null) bad();
  if ("sellable" in rec && rec.sellable !== 0) bad();
  if ("purchasable" in rec && rec.purchasable !== false) bad();
  return {
    ok: true as const,
    cycle: spec.cycle,
    months_granted: spec.months_granted,
    price: null,
    sellable: 0 as const,
    purchasable: false,
  };
}

export function termEndIso(startIso: string, cycle: TermCycle): string {
  const spec = validateTermCycle({ cycle });
  return addMonths(parseIso(startIso), spec.months_granted).toISOString();
}
