// Package CLOSE 套餐收尾总核 (掌舵人 2026-12-23 等全部开发
// 完后再部署): package total acceptance covered final/record/
// copy/revenue-audit/ledger, but term acceptance, revenue-final,
// income allocation and the generous/first-come copy audits
// landed outside it, so the package had no single closing
// verdict. One close verdict over total + term + revenue-final
// + income-allocation + generous-copy + first-come-copy +
// revenue-renewal-ledger (续费总核: 24个月两周期逐月, 续费
// 现金只来自续费者锁价, 流失停确认 — landed outside this
// close, so renewal drift never failed it; renewal check is
// deep per-row incl month-delta/refund-step/churn, not face-value accepted): every
// face aligned/accepted, pending identical (final price /
// payment / deployment stay 掌舵人 reserved), cost never
// exposed, future money never earned. Drift aligned=false.
// price=null, nothing purchasable, not deployed.
//
// Own-face: each of the seven faces is an own-enumerable
// snapshot of exactly the fields this verdict reads, each
// read exactly once (renewal month rows, totals and derived
// allocation likewise). They used to be read naked and
// re-read (pending joined repeatedly, month rows revisited
// across the deep verdict), so prototype-inherited
// aligned/checks/pending/price impersonated a face nobody
// produced, a flipping pending/month getter could pass one
// check and fail another, a ghost own sellable key on a
// face that never declares one was silently swallowed, a
// throwing getter crashed the verdict unnamed, and
// unbounded checks/pending arrays joined into memory.
// Producer faces legitimately carry extra own fields
// (headlines, tiers, terms): those are neither read nor
// echoed. Inherited/hidden declared fields are absent; the
// total, term and renewal faces legitimately declare
// sellable=0 and it is snapshotted and checked, every
// other face's own enumerable sellable is a ghost and
// throws the named error (nonzero/accessor declared
// sellable likewise, getter never called); inherited
// stray sellable is ignored and the verdict lands
// sellable=0.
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

const MAX_CHECKS = 1000;
const MAX_MONTHS = 1000;
const MAX_PENDING = 100;
const MAX_PENDING_KEY = 128;
const MAX_UNITS = 1e12;

const hasLoneSurrogate = (s: string) => {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const n = s.charCodeAt(i + 1);
      if (!(n >= 0xdc00 && n <= 0xdfff)) return true;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return true;
  }
  return false;
};

/** Own-enumerable declared-field snapshot, read once.
 * Inherited/hidden declared fields are absent; extra own
 * producer fields are not read; arrays, null and throwing
 * getters throw. An own enumerable sellable throws unless
 * the face legitimately declares it (total/term/renewal),
 * and then only as the exact data value 0. */
function snapshotFace(input: unknown, fields: readonly string[], sellableDeclared = false): Record<string, any> {
  if (!input || typeof input !== "object" || Array.isArray(input)) bad();
  const out: Record<string, unknown> = Object.create(null);
  try {
    const sellable = Object.getOwnPropertyDescriptor(input, "sellable");
    if (sellable?.enumerable) {
      if (!sellableDeclared || !("value" in sellable)
        || sellable.value !== 0) bad();
      out.sellable = 0;
    }
    for (const key of fields) {
      const desc = Object.getOwnPropertyDescriptor(input, key);
      if (!desc || !desc.enumerable) continue;
      out[key] = (input as Record<string, unknown>)[key];
    }
  } catch (e) {
    if (e instanceof Error && e.message === "bad_package_close_input")
      throw e;
    bad();
  }
  return out;
}

/** Dense own-index array snapshot, each element read once.
 * Holes, ghost/symbol keys and over-cap arrays throw. */
function snapshotArray(raw: unknown, cap: number): unknown[] {
  if (!Array.isArray(raw) || raw.length > cap) bad();
  const out: unknown[] = [];
  try {
    for (const key of Reflect.ownKeys(raw)) {
      if (key === "length") continue;
      if (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key)
        || Number(key) >= raw.length) bad();
      const desc = Object.getOwnPropertyDescriptor(raw, key);
      if (!desc || !desc.enumerable) bad();
    }
    for (let i = 0; i < raw.length; i++) {
      if (!Object.prototype.hasOwnProperty.call(raw, i)) bad();
      out.push(raw[i]);
    }
  } catch (e) {
    if (e instanceof Error && e.message === "bad_package_close_input")
      throw e;
    bad();
  }
  return out;
}

/** Check rows reduced to their own-enumerable pass flag,
 * read once; inherited/hidden pass is absent, never a pass. */
function snapshotChecks(raw: unknown): boolean[] {
  return snapshotArray(raw, MAX_CHECKS).map((x) => {
    if (!x || typeof x !== "object") return false;
    try {
      const desc = Object.getOwnPropertyDescriptor(x, "pass");
      if (!desc || !desc.enumerable) return false;
      return (x as Record<string, unknown>).pass === true;
    } catch {
      bad();
    }
  });
}

/** String check names (revenue-final face), producer shape
 * only; anything else is unverifiable and reads empty. */
function snapshotCheckNames(raw: unknown): string[] {
  const items = snapshotArray(raw, MAX_CHECKS);
  for (const x of items) {
    if (typeof x !== "string" || x.length > MAX_PENDING_KEY
      || hasLoneSurrogate(x)) return [];
  }
  return items as string[];
}

/** Pending keys, producer shape only: bounded strings with
 * no lone surrogates. Anything else is unverifiable and
 * reads as an empty list, so consistency fails closed and
 * nothing unvalidated is echoed. */
function snapshotPending(raw: unknown): string[] {
  const items = snapshotArray(raw, MAX_PENDING);
  for (const x of items) {
    if (typeof x !== "string" || x.length > MAX_PENDING_KEY
      || hasLoneSurrogate(x)) return [];
  }
  return items as string[];
}

const MONTH_FIELDS = ["month", "cum_cash_units",
  "recognized_month_units", "cum_recognized_units",
  "deferred_end_units", "cum_refunded_units"] as const;
const TOTALS_FIELDS = ["churned_subscribers", "cash_units",
  "recognized_units", "refunded_units", "deferred_end_units"] as const;
const DERIVED_FIELDS = ["platform_net_units",
  "deferred_reserved_units", "agent_channel_recognized_units",
  "platform_from_agent_units", "agent_share_units",
  "running_cost_units", "development_units",
  "survival_reserve_units", "owner_living_units",
  "recognized_units", "refunded_units", "cashout_units"] as const;

export function evaluatePackageClose(total: unknown, term: unknown, revFinal: unknown, alloc: unknown, generous: unknown, firstCome: unknown, renewal: unknown) {
  const a = snapshotFace(total, ["aligned", "checks", "pending",
    "cost_exposed", "price", "purchasable"], true);
  const b = snapshotFace(term, ["aligned", "checks",
    "price", "purchasable"], true);
  const c = snapshotFace(revFinal, ["checks", "pending",
    "revenue_is_fuel_not_cashout", "shares_are_candidate_not_final",
    "cost_exposed", "price", "purchasable"]);
  const d = snapshotFace(alloc, ["allocatable",
    "deferred_allocated", "refunded_allocated", "cashout_units",
    "cost_exposed", "price", "purchasable"]);
  const e = snapshotFace(generous, ["aligned", "checks",
    "cost_exposed", "price", "purchasable"]);
  const g = snapshotFace(firstCome, ["aligned", "checks",
    "price", "purchasable"]);
  const h = snapshotFace(renewal, ["accepted", "months", "totals",
    "derived_allocation", "pending", "sellable", "transactions",
    "cost_exposed", "price", "purchasable"], true);
  const faces = [a, b, c, d, e, g, h];
  const aChecks = snapshotChecks(a.checks);
  const bChecks = snapshotChecks(b.checks);
  const eChecks = snapshotChecks(e.checks);
  const gChecks = snapshotChecks(g.checks);
  const cCheckNames = snapshotCheckNames(c.checks);
  const aPending = snapshotPending(a.pending);
  const cPending = snapshotPending(c.pending);
  const hPending = snapshotPending(h.pending);
  const months = snapshotArray(h.months, MAX_MONTHS)
    .map((row) => snapshotFace(row, MONTH_FIELDS));
  const totals = snapshotFace(h.totals, TOTALS_FIELDS);
  const derived = h.derived_allocation === undefined
    ? undefined : snapshotFace(h.derived_allocation, DERIVED_FIELDS);
  const alignedFace = (f: Record<string, any>, checks: boolean[]) =>
    f.aligned === true && checks.every((pass) => pass);
  const checks = [
    { key: "package_total_aligned", pass: alignedFace(a, aChecks) },
    { key: "term_acceptance_aligned", pass: alignedFace(b, bChecks) },
    { key: "revenue_final_face_honest", pass: cCheckNames.includes("price_null_not_purchasable") && c.revenue_is_fuel_not_cashout === true && c.shares_are_candidate_not_final === true },
    { key: "income_allocation_face_honest", pass: d.allocatable === "recognized_only" && d.deferred_allocated === false && d.refunded_allocated === false && d.cashout_units === 0 },
    { key: "generous_decent_copy_aligned", pass: alignedFace(e, eChecks) },
    { key: "first_come_care_copy_aligned", pass: alignedFace(g, gChecks) },
    { key: "revenue_renewal_ledger_monthly", pass: (() => {
      // Deep renewal verdict, not face-value: every one of the
      // 24 rows must satisfy cum_cash = cum_recognized +
      // deferred_end + cum_refunded, month sequence 1..24,
      // cumulative recognized/refunded never decrease, deferred
      // never negative and zero at both cycle ends, renewal
      // cash actually arrives at month 13 (jump > 0) and cum
      // cash is flat after it, churn drops month-13 recognized
      // below month-12, and totals reconcile with the last row
      // and the derived allocation. A face claiming accepted
      // with drifted rows fails here.
      const ms = months;
      const num = (v: any) => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= MAX_UNITS;
      if (h.accepted !== true || ms.length !== 24) return false;
      for (let i = 0; i < 24; i++) {
        const m = ms[i];
        if (!m || m.month !== i + 1) return false;
        if (![m.cum_cash_units, m.recognized_month_units, m.cum_recognized_units, m.deferred_end_units, m.cum_refunded_units].every(num)) return false;
        if (Math.abs(m.cum_cash_units - (m.cum_recognized_units + m.deferred_end_units + m.cum_refunded_units)) > 1e-3) return false;
        if (m.deferred_end_units < 0 || m.recognized_month_units < 0) return false;
        if (i > 0 && (m.cum_recognized_units < ms[i - 1].cum_recognized_units - 1e-9 || m.cum_refunded_units < ms[i - 1].cum_refunded_units - 1e-9)) return false;
        // month recognised must equal the cumulative delta, so
        // inflating a single month while cum stays put fails
        const prevCum = i > 0 ? ms[i - 1].cum_recognized_units : 0;
        if (Math.abs(m.recognized_month_units - (m.cum_recognized_units - prevCum)) > 1e-3) return false;
      }
      // cash flat through cycle 1, one renewal jump at 13
      if (!ms.slice(0, 12).every((m: any) => m.cum_cash_units === ms[0].cum_cash_units)) return false;
      // refund is a single step inside cycle 2 (unearned
      // deferred returned at once), never gradual/early split
      const refundSteps = ms.filter((m: any, i: number) => m.cum_refunded_units - (i > 0 ? ms[i - 1].cum_refunded_units : 0) > 1e-9);
      if (refundSteps.length > 1 || (refundSteps.length === 1 && refundSteps[0].month < 13)) return false;
      // churn reconciles: month-12 recognised pins subscribers
      // (pay10/use12), renewal jump pins renewers, difference
      // must equal totals.churned_subscribers
      const subs = (ms[11].recognized_month_units * 12) / 10;
      const renewers = (ms[12].cum_cash_units - ms[11].cum_cash_units) / 10;
      if (!Number.isInteger(Math.round(subs)) || Math.abs(subs - Math.round(subs)) > 1e-3) return false;
      if (Math.abs(renewers - Math.round(renewers)) > 1e-3) return false;
      if (totals.churned_subscribers !== Math.round(subs) - Math.round(renewers)) return false;
      // exact phase amounts, not just identity: recognised each
      // month is active subscribers x pay10/12 (cycle1 subs,
      // cycle2 renewers, dropping by refunders after the refund
      // month), deferred is exactly the unearned remainder, and
      // the refund step equals the refunders' unearned deferred.
      // Shifting recognition/deferred between months or inflating
      // the refund while rebalancing totals fails here.
      const subsN = Math.round(subs);
      const renewersN = Math.round(renewers);
      const refundMonth = refundSteps.length === 1 ? refundSteps[0].month : 0;
      let refundersN = 0;
      if (refundMonth > 0 && refundMonth < 24) {
        const drop = (ms[refundMonth - 1].recognized_month_units - ms[refundMonth].recognized_month_units) * 12 / 10;
        if (Math.abs(drop - Math.round(drop)) > 1e-3 || Math.round(drop) <= 0) return false;
        refundersN = Math.round(drop);
      } else if (refundMonth === 24) {
        // refund at final month: unearned is zero, step must be zero
        return false;
      }
      if (refundersN > renewersN) return false;
      const refundAmount = refundMonth > 0
        ? ms[refundMonth - 1].cum_refunded_units - (refundMonth > 1 ? ms[refundMonth - 2].cum_refunded_units : 0)
        : 0;
      if (Math.abs(refundAmount - refundersN * (10 - (10 / 12) * (refundMonth - 12))) > 1e-3) return false;
      for (let i = 0; i < 24; i++) {
        const m = ms[i];
        const active = i < 12 ? subsN : renewersN - (refundMonth > 0 && m.month > refundMonth ? refundersN : 0);
        if (Math.abs(m.recognized_month_units - active * 10 / 12) > 1e-3) return false;
        const elapsed = i < 12 ? m.month : m.month - 12;
        const deferredExact = i < 12
          ? subsN * (10 - (10 / 12) * elapsed)
          : (renewersN - refundersN) * (10 - (10 / 12) * elapsed)
            + (refundMonth > 0 && m.month >= refundMonth ? 0 : refundersN * (10 - (10 / 12) * elapsed));
        if (Math.abs(m.deferred_end_units - Math.max(0, deferredExact)) > 1e-3) return false;
      }
      // derived allocation buckets exact-pinned, not just
      // recognised/refunded/cashout: bucket sum = platform_net,
      // candidate shares 40/30/20/10 of platform_net exact,
      // platform_net + agent_share = final recognised,
      // agent channel splits platform 60-70 / agent remainder,
      // deferred reserved stays 0 (future money never allocated)
      const da = derived;
      if (!da || typeof da !== "object") return false;
      const bucketKeys = ["platform_net_units", "deferred_reserved_units", "agent_channel_recognized_units", "platform_from_agent_units", "agent_share_units", "running_cost_units", "development_units", "survival_reserve_units", "owner_living_units"];
      if (!bucketKeys.every((k) => num(da[k]) && da[k] >= 0)) return false;
      const bucketSum = da.running_cost_units + da.development_units + da.survival_reserve_units + da.owner_living_units;
      if (Math.abs(bucketSum - da.platform_net_units) > 1e-3) return false;
      if (Math.abs(da.running_cost_units - da.platform_net_units * 0.4) > 1e-3) return false;
      if (Math.abs(da.development_units - da.platform_net_units * 0.3) > 1e-3) return false;
      if (Math.abs(da.survival_reserve_units - da.platform_net_units * 0.2) > 1e-3) return false;
      if (Math.abs(da.owner_living_units - da.platform_net_units * 0.1) > 1e-3) return false;
      if (Math.abs(da.platform_net_units + da.agent_share_units - ms[23].cum_recognized_units) > 1e-3) return false;
      if (Math.abs(da.agent_channel_recognized_units - (da.platform_from_agent_units + da.agent_share_units)) > 1e-3) return false;
      if (da.agent_channel_recognized_units > 0) {
        const pct = (da.platform_from_agent_units / da.agent_channel_recognized_units) * 100;
        if (pct < 60 - 1e-6 || pct > 70 + 1e-6) return false;
      }
      if (da.deferred_reserved_units !== 0) return false;
      const t = totals;
      return ms[11].deferred_end_units === 0 && ms[23].deferred_end_units === 0
        && ms[12].cum_cash_units > ms[11].cum_cash_units
        && ms.slice(13).every((m: any) => m.cum_cash_units === ms[12].cum_cash_units)
        && ms[12].recognized_month_units < ms[11].recognized_month_units
        && num(t.cash_units) && num(t.recognized_units) && num(t.refunded_units) && t.deferred_end_units === 0
        && Math.abs(t.cash_units - ms[23].cum_cash_units) < 1e-3
        && Math.abs(t.cash_units - (t.recognized_units + t.refunded_units + t.deferred_end_units)) < 1e-3
        && Math.abs(t.recognized_units - ms[23].cum_recognized_units) < 1e-3
        && Math.abs(t.refunded_units - ms[23].cum_refunded_units) < 1e-3
        && Math.abs((da.recognized_units ?? NaN) - t.recognized_units) < 1e-3
        && Math.abs((da.refunded_units ?? NaN) - t.refunded_units) < 1e-3
        && da.cashout_units === 0 && h.sellable === 0 && h.transactions === 0;
    })() },
    { key: "pending_consistent_reserved", pass: aPending.join() === "final_price,payment_opening,deployment" && cPending.join() === aPending.join() && hPending.join() === aPending.join() },
    { key: "price_null_cost_hidden", pass: faces.every((f: any) => f.price === null && f.purchasable === false) && [a, b, h].every((f) => f.sellable === 0) && [a, c, d, e, h].every((f) => f.cost_exposed === false) },
  ];
  return {
    ok: true as const,
    state: "price_pending" as const,
    headline_zh: "套餐 · 收尾总核",
    aligned: checks.every((x) => x.pass),
    checks,
    pending: [...aPending],
    deployed: false,
    cost_exposed: false,
    price: null,
    sellable: 0 as const,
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
