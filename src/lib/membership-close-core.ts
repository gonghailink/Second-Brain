// Membership close 会员收尾总核 (掌舵人 2026-12-23: 公共
// 会员系统收尾, 顺序骨架→器官→驾驶舱UI+公共会员→部署→
// 开收入): ONE closing verdict over the four faces that each
// claim a piece of membership finishing — package final
// acceptance (三档/时效/8细则), copy final audit (大方体面/
// 先来先照顾, 成本不外露), revenue ledger acceptance (预收
// 未来钱恒等+生存核查), progress record acceptance (六阶段
// 对五阶段, 新鲜度). Close pass means the faces agree and
// reserved pending is honest; never purchasable/deployed:
// price=null, sellable=0, can_open_income=false until the
// helmsman prices and opens payment (reserved).
import type { UiBackends } from "./cockpit-ui-api-core";
import { planPackageFinalAcceptance } from "./package-final-acceptance-core";
import { planCopyFinalAudit } from "./copy-final-audit-core";
import { evaluateRevenueLedgerAcceptance, planRevenueLedgerAcceptance } from "./revenue-ledger-acceptance-core";
import { evaluateProgressRecordAcceptance } from "./progress-record-acceptance-core";
import { planPackageClose } from "./package-close-core";
import { evaluateRevenueTotalAcceptance, planRevenueTotalAcceptance } from "./revenue-total-acceptance-core";
import { planMembershipCockpitCloseCheck } from "./membership-cockpit-close-check-core";
import { planRevenueSameLedger } from "./revenue-same-ledger-core";
import { planRevenueRenewalLedger } from "./revenue-renewal-ledger-core";
import { planRevenueFuel } from "./revenue-fuel-core";

const PENDING = ["final_price", "payment_opening", "deployment"];
/** Own-enumerable `today` snapshot, read once: this verdict
 * feeds the same day to the progress face and the ops face,
 * so a flipping/inherited/hidden today must not judge
 * freshness on one day and wiring on another, nor impersonate
 * a declared record day. Extra own superset fields from
 * grand/mothership callers are not read; an own enumerable
 * sellable ghost throws; inherited stray sellable is ignored
 * and the verdict still lands price=null, sellable=0. */
function snapshotToday(input: Record<string, unknown>): string | undefined {
  const bad = (): never => { throw new Error("bad_membership_close_input"); };
  let today: unknown;
  try {
    const sellable = Object.getOwnPropertyDescriptor(input, "sellable");
    if (sellable?.enumerable) bad();
    const desc = Object.getOwnPropertyDescriptor(input, "today");
    if (!desc || !desc.enumerable) return undefined;
    today = input.today;
  } catch (e) {
    if (e instanceof Error && e.message === "bad_membership_close_input") throw e;
    bad();
  }
  if (today === undefined) return undefined;
  if (typeof today !== "string") bad();
  const day = today as string;
  if (day.length > 64) bad();
  for (let i = 0; i < day.length; i++) {
    const c = day.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const n = day.charCodeAt(i + 1);
      if (!(n >= 0xdc00 && n <= 0xdfff)) bad();
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) bad();
  }
  return day;
}


export function evaluateMembershipClose(
  backends: UiBackends,
  input: Record<string, unknown> = {},
) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("bad_membership_close_input");
  }
  const today = snapshotToday(input);
  const pkg = planPackageFinalAcceptance();
  const copy = planCopyFinalAudit();
  const revPlan = planRevenueLedgerAcceptance();
  // Sample ledger in relative units proves the identity end to
  // end; it is not real revenue (transactions=0, price=null).
  const rev = evaluateRevenueLedgerAcceptance({
    counts: { annual: 10, monthly: 5 },
    monthly_burn_units: 1,
    addon_rows: [{ source: "shop", cash_units: 4, recognized_units: 4, deferred_units: 0, refunded_units: 0 }],
  });
  const prog = evaluateProgressRecordAcceptance(backends, today === undefined ? {} : { today });
  // Newer closing faces truly run here too: package close
  // (时效/分配/文案), revenue six-face total (evaluators all
  // run), membership ops wiring (运营面真接线). Without them
  // this verdict could pass while an operational face is
  // unwired or a revenue face regressed.
  const pkgClose = planPackageClose();
  const revTotal = planRevenueTotalAcceptance();
  // 补核: plan face_verdicts alone never ran the total
  // evaluator's own checks (identity/allocation/survival/
  // pending) — truly evaluate it on the canonical balanced
  // sample (relative units, sample only, transactions=0).
  const revTotalEval = evaluateRevenueTotalAcceptance({
    recognized_units: 100, deferred_reserved_units: 900, refunded_units: 5,
    agent_channel_recognized_units: 40, platform_from_agent_units: 26,
    agent_share_units: 14, running_cost_units: 34.4, development_units: 25.8,
    survival_reserve_units: 17.2, owner_living_units: 8.6, cashout_units: 0,
  });
  const ops = planMembershipCockpitCloseCheck(backends, today);
  // 真跑补核: same-ledger 12-month and renewal 24-month
  // monthly faces landed after this verdict; without truly
  // running them here their regression would not fail the
  // membership total (canonical samples, transactions=0).
  const sameLedger = planRevenueSameLedger();
  const renewalLedger = planRevenueRenewalLedger();
  const checks = [
    {
      name: "package_final_aligned",
      pass: pkg.aligned && pkg.checks.every((c) => c.pass),
    },
    {
      name: "copy_final_aligned",
      pass: copy.aligned && copy.checks.every((c) => c.pass) && copy.cost_exposed === false,
    },
    {
      name: "revenue_ledger_accepted",
      pass: rev.accepted && rev.failed_checks.length === 0 && revPlan.cost_exposed === false,
    },
    {
      name: "progress_acceptance_aligned",
      pass: prog.aligned && prog.checks.every((c) => c.pass) && prog.current_stage === "cockpit_ui_membership",
    },
    {
      name: "pending_agree_all_faces",
      pass:
        JSON.stringify(pkg.pending) === JSON.stringify(PENDING) &&
        JSON.stringify(rev.pending) === JSON.stringify(PENDING) &&
        JSON.stringify(revPlan.pending) === JSON.stringify(PENDING) &&
        JSON.stringify(pkgClose.pending) === JSON.stringify(PENDING) &&
        JSON.stringify(revTotal.pending) === JSON.stringify(PENDING) &&
        JSON.stringify(revTotalEval.pending) === JSON.stringify(PENDING) &&
        JSON.stringify(sameLedger.pending) === JSON.stringify(PENDING) &&
        JSON.stringify(renewalLedger.pending) === JSON.stringify(PENDING),
    },
    {
      name: "no_face_claims_purchasable_or_deployed",
      pass:
        pkg.purchasable === false && copy.purchasable === false &&
        rev.purchasable === false && prog.purchasable === false &&
        prog.deployed === false &&
        pkgClose.purchasable === false && pkgClose.deployed === false &&
        revTotal.purchasable === false && revTotalEval.purchasable === false &&
        ops.purchasable === false && ops.deployed === false &&
        sameLedger.purchasable === false && renewalLedger.purchasable === false,
    },
    {
      name: "package_close_aligned",
      pass: pkgClose.aligned && pkgClose.checks.every((c) => c.pass) && pkgClose.price === null,
    },
    {
      name: "revenue_six_faces_accepted",
      pass:
        Object.values(revTotal.face_verdicts).every((v) => v === true) &&
        Object.values(revTotalEval.face_verdicts).every((v) => v === true) &&
        revTotalEval.accepted && revTotalEval.failed_checks.length === 0 &&
        revTotal.price === null && revTotal.purchasable === false,
    },
    {
      // 补核: newer faces' reserved/honest fields were not
      // cross-checked — ops pending is the reserved superset
      // (adds call_opening), sellable/transactions stay 0,
      // cost never exposed, income never openable here.
      name: "newer_faces_pending_honest",
      pass:
        ops.pending.length === 4 &&
        PENDING.every((p) => (ops.pending as readonly string[]).includes(p)) &&
        (ops.pending as readonly string[]).includes("call_opening") &&
        ops.sellable === 0 && ops.can_open_income === false && ops.price === null &&
        pkgClose.cost_exposed === false &&
        revTotal.sellable === 0 && revTotal.transactions === 0 &&
        revTotal.cost_exposed === false && revTotal.final_pending_matches === true,
    },
    {
      name: "membership_ops_wired",
      pass:
        ops.aligned && ops.checks.every((c) => c.pass) &&
        ops.summary.membership_ops_wired === ops.summary.membership_ops_total &&
        ops.summary.membership_ops_total > 0,
    },
    {
      name: "revenue_monthly_ledgers_accepted",
      pass:
        sameLedger.accepted && renewalLedger.accepted &&
        sameLedger.months.length === 12 && renewalLedger.months.length === 24 &&
        sameLedger.totals.deferred_end_units === 0 &&
        renewalLedger.totals.deferred_end_units === 0 &&
        Math.abs(sameLedger.totals.cash_units - sameLedger.totals.recognized_units - sameLedger.totals.refunded_units) < 1e-3 &&
        Math.abs(renewalLedger.totals.cash_units - renewalLedger.totals.recognized_units - renewalLedger.totals.refunded_units) < 1e-3 &&
        sameLedger.derived_allocation.cashout_units === 0 &&
        renewalLedger.derived_allocation.cashout_units === 0 &&
        sameLedger.sellable === 0 && sameLedger.transactions === 0 && sameLedger.cost_exposed === false &&
        renewalLedger.sellable === 0 && renewalLedger.transactions === 0 && renewalLedger.cost_exposed === false,
    },
    {
      // 逐月总核补核: the monthly check above trusts each
      // face's accepted flag + totals only — independently
      // re-verify every month row here (sequence, per-month
      // cash identity, cumulative increments, deferred >=0
      // and zero at cycle ends, refunds monotonic, final
      // row equals totals) so a row-level regression cannot
      // hide behind a stale accepted=true.
      name: "revenue_monthly_rows_reverified",
      pass: (() => {
        const eps = 2e-3;
        const rowsOk = (
          months: readonly { month: number; recognized_month_units: number; cum_recognized_units: number; deferred_end_units: number; cum_refunded_units: number }[],
          cashAt: (i: number) => number,
        ) =>
          months.every((m, i) =>
            m.month === i + 1 &&
            Math.abs(cashAt(i) - (m.cum_recognized_units + m.deferred_end_units + m.cum_refunded_units)) < eps &&
            Math.abs(m.cum_recognized_units - (i === 0 ? 0 : months[i - 1].cum_recognized_units) - m.recognized_month_units) < eps &&
            m.deferred_end_units >= 0 &&
            m.cum_refunded_units >= (i === 0 ? 0 : months[i - 1].cum_refunded_units) - eps,
          );
        const sLast = sameLedger.months[sameLedger.months.length - 1];
        const rLast = renewalLedger.months[renewalLedger.months.length - 1];
        return (
          rowsOk(sameLedger.months, () => sameLedger.totals.cash_units) &&
          rowsOk(renewalLedger.months, (i) => renewalLedger.months[i].cum_cash_units) &&
          sameLedger.months[11].deferred_end_units === 0 &&
          renewalLedger.months[11].deferred_end_units === 0 &&
          renewalLedger.months[23].deferred_end_units === 0 &&
          Math.abs(sLast.cum_recognized_units - sameLedger.totals.recognized_units) < eps &&
          Math.abs(sLast.cum_refunded_units - sameLedger.totals.refunded_units) < eps &&
          Math.abs(rLast.cum_recognized_units - renewalLedger.totals.recognized_units) < eps &&
          Math.abs(rLast.cum_refunded_units - renewalLedger.totals.refunded_units) < eps &&
          Math.abs(rLast.cum_cash_units - renewalLedger.totals.cash_units) < eps
        );
      })(),
    },
    {
      // 逐行复核补核: rows reverified above never checked
      // that allocation derives from the FINAL ROW's cum
      // recognised/refunded (not totals/flags), nor that no
      // month recognises a negative amount. Allocation from
      // deferred/refunded or a negative-recognition row
      // would pass the identity yet break 先收未来钱纪律.
      name: "revenue_monthly_allocation_from_final_row",
      pass: (() => {
        const eps = 2e-3;
        const allocOk = (
          months: readonly { recognized_month_units: number; cum_recognized_units: number; cum_refunded_units: number }[],
          alloc: { recognized_units: number; refunded_units: number; platform_net_units: number; cashout_units: number },
        ) => {
          const last = months[months.length - 1];
          return (
            months.every((m, i) =>
              m.recognized_month_units >= 0 &&
              m.cum_recognized_units >= (i === 0 ? 0 : months[i - 1].cum_recognized_units) - eps,
            ) &&
            Math.abs(alloc.recognized_units - last.cum_recognized_units) < eps &&
            Math.abs(alloc.refunded_units - last.cum_refunded_units) < eps &&
            alloc.platform_net_units > 0 &&
            alloc.platform_net_units <= alloc.recognized_units + eps &&
            alloc.cashout_units === 0
          );
        };
        return (
          allocOk(sameLedger.months, sameLedger.derived_allocation) &&
          allocOk(renewalLedger.months, renewalLedger.derived_allocation)
        );
      })(),
    },
    {
      // 分配末行核补核: final-row check above only bounded
      // platform_net in (0, recognised] — bucket detail was
      // dropped by derived_allocation, so buckets summing
      // past platform net (allocating deferred/refunded),
      // agent split outside platform 60-70, or owner-first
      // allocation could hide behind it. Buckets now exposed;
      // independently re-verify both monthly faces here.
      name: "revenue_monthly_allocation_buckets_reverified",
      pass: (() => {
        const eps = 2e-3;
        const bucketsOk = (
          months: readonly { cum_recognized_units: number }[],
          a: {
            platform_net_units: number; cashout_units: number;
            deferred_reserved_units: number;
            agent_channel_recognized_units: number;
            platform_from_agent_units: number; agent_share_units: number;
            running_cost_units: number; development_units: number;
            survival_reserve_units: number; owner_living_units: number;
          },
        ) => {
          const last = months[months.length - 1];
          const buckets =
            a.running_cost_units + a.development_units +
            a.survival_reserve_units + a.owner_living_units;
          const sharePct = a.agent_channel_recognized_units > 0
            ? (a.platform_from_agent_units / a.agent_channel_recognized_units) * 100
            : 100;
          return (
            [a.deferred_reserved_units, a.agent_channel_recognized_units,
             a.platform_from_agent_units, a.agent_share_units,
             a.running_cost_units, a.development_units,
             a.survival_reserve_units, a.owner_living_units]
              .every((n) => Number.isFinite(n) && n >= 0) &&
            Math.abs(buckets - a.platform_net_units) < eps &&
            Math.abs(a.platform_net_units + a.agent_share_units - last.cum_recognized_units) < eps &&
            Math.abs(a.agent_share_units - (a.agent_channel_recognized_units - a.platform_from_agent_units)) < eps &&
            a.agent_channel_recognized_units <= last.cum_recognized_units + eps &&
            sharePct >= 60 - eps && sharePct <= 70 + eps &&
            a.deferred_reserved_units === 0 &&
            a.owner_living_units <= a.platform_net_units * 0.2 + eps &&
            a.running_cost_units + a.development_units >= a.platform_net_units * 0.5 - eps &&
            a.cashout_units === 0
          );
        };
        return (
          bucketsOk(sameLedger.months, sameLedger.derived_allocation) &&
          bucketsOk(renewalLedger.months, renewalLedger.derived_allocation)
        );
      })(),
    },
    {
      // 分配桶复核补核: bucket check above only bounds
      // (owner<=20%, running+development>=50%, platform
      // 60-70 of agent) — canonical-sample share drift
      // (running 0 / owner 20, agent channel 100% of
      // recognised, platform 60 of agent) would still pass.
      // Re-verify exact sample shares on both monthly faces:
      // agent channel 40% of final recognised, platform 65%
      // of agent channel, buckets at candidate fuel shares
      // of platform net (candidate, not final pricing).
      name: "revenue_monthly_allocation_shares_reverified",
      pass: (() => {
        const eps = 2e-3;
        const shares = planRevenueFuel().candidate_shares;
        const sharesOk = (
          months: readonly { cum_recognized_units: number }[],
          a: {
            platform_net_units: number;
            agent_channel_recognized_units: number;
            platform_from_agent_units: number; agent_share_units: number;
            running_cost_units: number; development_units: number;
            survival_reserve_units: number; owner_living_units: number;
            cashout_units: number;
          },
        ) => {
          const recognised = months[months.length - 1].cum_recognized_units;
          const pct = (share: number) => (a.platform_net_units * share) / 100;
          return (
            Math.abs(a.agent_channel_recognized_units - recognised * 0.4) < eps &&
            Math.abs(a.platform_from_agent_units - a.agent_channel_recognized_units * 0.65) < eps &&
            Math.abs(a.agent_share_units - a.agent_channel_recognized_units * 0.35) < eps &&
            Math.abs(a.running_cost_units - pct(shares.running_costs)) < eps &&
            Math.abs(a.development_units - pct(shares.development_token)) < eps &&
            Math.abs(a.survival_reserve_units - pct(shares.survival_reserve)) < eps &&
            Math.abs(a.owner_living_units - pct(shares.owner_living_small_share)) < eps &&
            shares.cashout === 0 && a.cashout_units === 0
          );
        };
        return (
          sharesOk(sameLedger.months, sameLedger.derived_allocation) &&
          sharesOk(renewalLedger.months, renewalLedger.derived_allocation)
        );
      })(),
    },
    {
      // 店主实际份额复核: derived faces now expose the actual
      // owner share of platform net, but this closing verdict
      // only pinned owner units at the candidate share — a
      // lying actual-share field (under the 20% cap, not the
      // real ratio), a drifted cap, or owner-not-last could
      // hide behind the bucket/share checks. Re-verify the
      // exposed fields on both monthly faces here.
      name: "revenue_owner_actual_share_reverified",
      pass: (() => {
        const candidate = planRevenueFuel().candidate_shares.owner_living_small_share / 100;
        const shareOk = (a: {
          platform_net_units: number; owner_living_units: number;
          survival_reserve_units: number; development_units: number;
          running_cost_units: number;
          owner_share_of_platform_net: number | null;
          owner_share_max: number; owner_last_smallest: boolean;
        }) =>
          a.platform_net_units > 0 &&
          a.owner_share_max === 0.2 &&
          a.owner_last_smallest === true &&
          typeof a.owner_share_of_platform_net === "number" &&
          Number.isFinite(a.owner_share_of_platform_net) &&
          Math.abs(a.owner_share_of_platform_net - a.owner_living_units / a.platform_net_units) <= 2e-4 &&
          Math.abs(a.owner_share_of_platform_net - candidate) <= 2e-4 &&
          a.owner_share_of_platform_net <= a.owner_share_max + 1e-9 &&
          a.owner_living_units < a.survival_reserve_units &&
          a.owner_living_units <= a.development_units &&
          a.owner_living_units <= a.running_cost_units;
        return (
          shareOk(sameLedger.derived_allocation) &&
          shareOk(renewalLedger.derived_allocation) &&
          sameLedger.derived_allocation.owner_share_of_platform_net ===
            renewalLedger.derived_allocation.owner_share_of_platform_net
        );
      })(),
    },
    {
      // 全桶实际份额复核: same-ledger/renewal faces expose
      // actual_shares_of_platform_net for every bucket, but
      // this closing verdict only re-verified the owner
      // bucket — a lying running/development/reserve share
      // (sum still 1) or a dropped candidate-not-final flag
      // could hide behind the owner check. Re-verify every
      // exposed bucket share against bucket units / platform
      // net and the candidate shares on both monthly faces.
      name: "revenue_all_bucket_actual_shares_reverified",
      pass: (() => {
        const cand = planRevenueFuel().candidate_shares;
        const buckets = [
          ["running_costs", "running_cost_units"],
          ["development_token", "development_units"],
          ["survival_reserve", "survival_reserve_units"],
          ["owner_living_small_share", "owner_living_units"],
          ["cashout", "cashout_units"],
        ] as const;
        const allOk = (a: any) =>
          a.platform_net_units > 0 &&
          a.shares_are_candidate_not_final === true &&
          a.actual_shares_of_platform_net !== null &&
          typeof a.actual_shares_of_platform_net === "object" &&
          buckets.every(([shareKey, unitKey]) => {
            const s = a.actual_shares_of_platform_net[shareKey];
            return (
              typeof s === "number" && Number.isFinite(s) &&
              Math.abs(s - a[unitKey] / a.platform_net_units) <= 2e-4 &&
              Math.abs(s - cand[shareKey] / 100) <= 2e-4
            );
          }) &&
          Math.abs(
            buckets.reduce((sum, [k]) => sum + a.actual_shares_of_platform_net[k], 0) - 1,
          ) <= 2e-4 &&
          a.actual_shares_of_platform_net.cashout === 0;
        return (
          allOk(sameLedger.derived_allocation) &&
          allOk(renewalLedger.derived_allocation) &&
          JSON.stringify(sameLedger.derived_allocation.actual_shares_of_platform_net) ===
            JSON.stringify(renewalLedger.derived_allocation.actual_shares_of_platform_net)
        );
      })(),
    },
    {
      name: "price_null_sellable_zero",
      pass:
        pkg.price === null && copy.price === null && rev.price === null &&
        prog.price === null && prog.sellable === 0 &&
        pkgClose.price === null && revTotal.price === null &&
        revTotalEval.price === null && ops.price === null && ops.sellable === 0 &&
        sameLedger.price === null && renewalLedger.price === null,
    },
  ];
  const pass = checks.every((c) => c.pass);
  return {
    ok: true as const,
    close_pass: pass,
    aligned: pass,
    record_date: prog.record_date,
    current_stage: prog.current_stage,
    // Actual owner share of platform net (candidate sample,
    // both monthly faces agree — reverified above), so the
    // closing face itself shows it instead of only the cap.
    owner_share_of_platform_net: sameLedger.derived_allocation.owner_share_of_platform_net,
    owner_share_max: sameLedger.derived_allocation.owner_share_max,
    // Both-book cap evidence: closing face previously exposed
    // only the same-ledger cap, so renewal-book cap/last drift
    // was invisible here despite both books being reverified.
    owner_share_summary: {
      same_ledger_share: sameLedger.derived_allocation.owner_share_of_platform_net,
      renewal_share: renewalLedger.derived_allocation.owner_share_of_platform_net,
      books_agree:
        sameLedger.derived_allocation.owner_share_of_platform_net ===
          renewalLedger.derived_allocation.owner_share_of_platform_net &&
        sameLedger.derived_allocation.owner_share_max ===
          renewalLedger.derived_allocation.owner_share_max &&
        sameLedger.derived_allocation.owner_last_smallest ===
          renewalLedger.derived_allocation.owner_last_smallest,
      same_ledger_owner_share_max: sameLedger.derived_allocation.owner_share_max,
      renewal_owner_share_max: renewalLedger.derived_allocation.owner_share_max,
      same_ledger_owner_last_smallest: sameLedger.derived_allocation.owner_last_smallest,
      renewal_owner_last_smallest: renewalLedger.derived_allocation.owner_last_smallest,
      shares_are_candidate_not_final:
        sameLedger.derived_allocation.shares_are_candidate_not_final === true &&
        renewalLedger.derived_allocation.shares_are_candidate_not_final === true,
    },
    // Cap headroom per book: share 10% vs cap 20% margin was
    // invisible on this face (grand face already exposes it);
    // derive from both books, never hardcode.
    owner_cap_headroom_summary: (() => {
      const head = (a: any): number | null => a.owner_share_of_platform_net === null ? null : a.owner_share_max - a.owner_share_of_platform_net;
      const util = (a: any): number | null => a.owner_share_of_platform_net === null || !(a.owner_share_max > 0) ? null : a.owner_share_of_platform_net / a.owner_share_max;
      const sh = head(sameLedger.derived_allocation), rh = head(renewalLedger.derived_allocation);
      const su = util(sameLedger.derived_allocation), ru = util(renewalLedger.derived_allocation);
      const sShare = sameLedger.derived_allocation.owner_share_of_platform_net, rShare = renewalLedger.derived_allocation.owner_share_of_platform_net;
      const sr = sShare !== null && sShare > 0 && sh !== null ? sh / sShare : null; const rr = rShare !== null && rShare > 0 && rh !== null ? rh / rShare : null; const sc = sShare !== null && sShare > 0 ? sameLedger.derived_allocation.owner_share_max / sShare : null; const rc = rShare !== null && rShare > 0 ? renewalLedger.derived_allocation.owner_share_max / rShare : null;
      return { same_ledger_headroom: sh, renewal_headroom: rh, same_ledger_cap_utilization: su, renewal_cap_utilization: ru, same_ledger_headroom_to_share_ratio: sr, renewal_headroom_to_share_ratio: rr, same_ledger_cap_to_share_ratio: sc, renewal_cap_to_share_ratio: rc, cap_to_share_ratio_delta: rc !== null && sc !== null ? rc - sc : null, headroom_to_share_ratio_delta: rr !== null && sr !== null ? rr - sr : null, headroom_delta: rh !== null && sh !== null ? rh - sh : null, cap_utilization_delta: ru !== null && su !== null ? ru - su : null, headroom_delta_relative: sh !== null && rh !== null ? (sh !== 0 ? (rh - sh) / Math.abs(sh) : rh === sh ? 0 : null) : null, cap_utilization_delta_relative: su !== null && ru !== null ? (su !== 0 ? (ru - su) / Math.abs(su) : ru === su ? 0 : null) : null, cap_utilization_delta_direction: su === null || ru === null ? null : ru === su ? "equal" : ru > su ? "renewal_higher" : "renewal_lower", headroom_delta_direction: rh === null || sh === null ? null : rh === sh ? "equal" : rh > sh ? "renewal_higher" : "renewal_lower", cap_to_share_ratio_delta_relative: sc !== null && rc !== null ? (sc !== 0 ? (rc - sc) / Math.abs(sc) : rc === sc ? 0 : null) : null, headroom_to_share_ratio_delta_relative: sr !== null && rr !== null ? (sr !== 0 ? (rr - sr) / Math.abs(sr) : rr === sr ? 0 : null) : null, cap_to_share_ratio_delta_direction: sc === null || rc === null ? null : rc === sc ? "equal" : rc > sc ? "renewal_higher" : "renewal_lower", headroom_to_share_ratio_delta_direction: sr === null || rr === null ? null : rr === sr ? "equal" : rr > sr ? "renewal_higher" : "renewal_lower", cap_to_share_ratio_multiple: sc !== null && rc !== null && sc !== 0 ? rc / sc : null, headroom_to_share_ratio_multiple: sr !== null && rr !== null && sr !== 0 ? rr / sr : null, cap_to_share_ratio_multiple_direction: sc !== null && rc !== null && sc !== 0 ? rc === sc ? "equal" : rc > sc ? "renewal_higher" : "renewal_lower" : null, headroom_to_share_ratio_multiple_direction: sr !== null && rr !== null && sr !== 0 ? rr === sr ? "equal" : rr > sr ? "renewal_higher" : "renewal_lower" : null, ratio_multiples_agree: sc !== null && rc !== null && sc !== 0 && sr !== null && rr !== null && sr !== 0 ? rc / sc === rr / sr : null, books_agree: sh === rh && su === ru && sr === rr && sc === rc, shares_are_candidate_not_final: sameLedger.derived_allocation.shares_are_candidate_not_final === true && renewalLedger.derived_allocation.shares_are_candidate_not_final === true };
    })(),
    // All-bucket actual shares of platform net (candidate
    // sample, both monthly faces agree — reverified above).
    actual_shares_of_platform_net: sameLedger.derived_allocation.actual_shares_of_platform_net,
    // Candidate shares themselves (40/30/20/10/0, candidate
    // not final): this face exposed only actual shares + the
    // candidate flag, so the assumed split was invisible here.
    candidate_shares: { ...planRevenueFuel().candidate_shares },
    shares_are_candidate_not_final: sameLedger.derived_allocation.shares_are_candidate_not_final,
    pending: [...PENDING],
    checks,
    can_open_income: false,
    sellable: 0,
    price: null,
    purchasable: false,
    deployed: false,
  };
}

export function planMembershipClose(backends: UiBackends, today?: string) {
  const day =
    today ??
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
  return evaluateMembershipClose(backends, { today: day });
}
