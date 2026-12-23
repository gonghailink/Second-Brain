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
      const ms = h.months;
      const num = (v: any) => typeof v === "number" && Number.isFinite(v);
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
      if (h.totals.churned_subscribers !== Math.round(subs) - Math.round(renewers)) return false;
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
      const da = h.derived_allocation;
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
      const t = h.totals;
      return ms[11].deferred_end_units === 0 && ms[23].deferred_end_units === 0
        && ms[12].cum_cash_units > ms[11].cum_cash_units
        && ms.slice(13).every((m: any) => m.cum_cash_units === ms[12].cum_cash_units)
        && ms[12].recognized_month_units < ms[11].recognized_month_units
        && num(t.cash_units) && num(t.recognized_units) && num(t.refunded_units) && t.deferred_end_units === 0
        && Math.abs(t.cash_units - ms[23].cum_cash_units) < 1e-3
        && Math.abs(t.cash_units - (t.recognized_units + t.refunded_units + t.deferred_end_units)) < 1e-3
        && Math.abs(t.recognized_units - ms[23].cum_recognized_units) < 1e-3
        && Math.abs(t.refunded_units - ms[23].cum_refunded_units) < 1e-3
        && Math.abs((h.derived_allocation?.recognized_units ?? NaN) - t.recognized_units) < 1e-3
        && Math.abs((h.derived_allocation?.refunded_units ?? NaN) - t.refunded_units) < 1e-3
        && h.derived_allocation?.cashout_units === 0 && h.sellable === 0 && h.transactions === 0;
    })() },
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
