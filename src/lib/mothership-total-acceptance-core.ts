// Mothership total acceptance 母舰验收总核 (2026-12-23,
// 掌舵人: 等全部开发完后再部署): ONE total verdict true-running
// the four newest faces that closeout alone did not cover —
// mothership acceptance closeout + all-development acceptance +
// membership/cockpit close check + membership close + revenue
// renewal ledger (24-month two-cycle book, newest face). Any face
// regression flips total_pass false. Pass never means deployable:
// can_deploy/can_open_income false, price=null, sellable=0,
// transactions=0, deployed=false until helmsman nods.
import type { UiBackends } from "./cockpit-ui-api-core";
import { evaluateMothershipAcceptanceCloseout } from "./mothership-acceptance-closeout-core";
import { evaluateAllDevelopmentAcceptance } from "./all-development-acceptance-core";
import { planMembershipCockpitCloseCheck } from "./membership-cockpit-close-check-core";
import { evaluateMembershipClose } from "./membership-close-core";
import { planRevenueRenewalLedger } from "./revenue-renewal-ledger-core";
import { planRevenueSameLedger } from "./revenue-same-ledger-core";

const PENDING = ["deployment", "final_price", "payment_opening", "call_opening"];
const FACES = [
  "mothership_acceptance_closeout",
  "all_development_acceptance",
  "membership_cockpit_close_check",
  "membership_close",
  "revenue_renewal_ledger",
  "revenue_same_ledger",
];

// Row-level reverification of both monthly books (same-ledger
// 12 rows + renewal 24 rows), independent of the accepted flag
// and totals: sequence, per-row cash identity, monthly
// recognised = cumulative delta (>=0), refunds monotonic,
// deferred non-increasing within a cycle and zero at cycle
// ends, final row reconciles totals, allocation derived only
// from the final row, cashout 0. Renewal cash may jump only
// at month 13 (renewers pay), flat otherwise.
function monthlyRowsReverified(
  book: ReturnType<typeof planRevenueSameLedger> | ReturnType<typeof planRevenueRenewalLedger>,
  expectedMonths: number,
  renewalBook: boolean,
): boolean {
  const rows = book.months as Array<Record<string, number>>;
  if (rows.length !== expectedMonths) return false;
  let prevCum = 0, prevDeferred = Infinity, prevRefunded = 0, prevCash = -Infinity;
  for (let i = 0; i < rows.length; i++) {
    const m = rows[i];
    if (m.month !== i + 1) return false;
    const cash = renewalBook ? m.cum_cash_units : book.totals.cash_units;
    if (Math.abs(m.cum_recognized_units + m.deferred_end_units + m.cum_refunded_units - cash) >= 1e-3) return false;
    if (m.recognized_month_units < -1e-9) return false;
    if (Math.abs(m.cum_recognized_units - prevCum - m.recognized_month_units) >= 1e-3) return false;
    if (m.deferred_end_units < -1e-9) return false;
    if (i % 12 !== 0 && m.deferred_end_units > prevDeferred + 1e-3) return false;
    if ((i + 1) % 12 === 0 && m.deferred_end_units !== 0) return false;
    if (m.cum_refunded_units < prevRefunded - 1e-9) return false;
    if (renewalBook && i > 0) {
      const jump = cash - prevCash;
      if (i === 12 ? jump <= 0 : Math.abs(jump) >= 1e-3) return false;
    }
    prevCum = m.cum_recognized_units;
    prevDeferred = m.deferred_end_units;
    prevRefunded = m.cum_refunded_units;
    prevCash = cash;
  }
  const last = rows[rows.length - 1];
  const alloc = book.derived_allocation as unknown as Record<string, number>;
  return (
    last.deferred_end_units === 0 &&
    Math.abs(last.cum_recognized_units - book.totals.recognized_units) < 1e-3 &&
    Math.abs(last.cum_refunded_units - book.totals.refunded_units) < 1e-3 &&
    Math.abs(alloc.recognized_units - last.cum_recognized_units) < 1e-3 &&
    Math.abs(alloc.refunded_units - last.cum_refunded_units) < 1e-3 &&
    alloc.platform_net_units > 0 &&
    alloc.platform_net_units <= last.cum_recognized_units + 1e-3 &&
    alloc.cashout_units === 0
  );
}

export function evaluateMothershipTotalAcceptance(
  backends: UiBackends,
  input: Record<string, unknown> = {},
) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("bad_mothership_total_acceptance_input");
  }
  if ((input as any)["can_deploy"] === true || (input as any)["deployed"] === true) {
    throw new Error("mothership_total_acceptance_violation:deploy_claimed_before_nod");
  }
  const closeout = evaluateMothershipAcceptanceCloseout(backends, input);
  const allDev = evaluateAllDevelopmentAcceptance(backends, input);
  const mc = planMembershipCockpitCloseCheck(backends);
  const member = evaluateMembershipClose(backends, input);
  const renewal = planRevenueRenewalLedger();
  const same = planRevenueSameLedger();
  const checks = [
    { name: "closeout_pass", pass: closeout.closeout_pass && closeout.checks.every((c) => c.pass) },
    { name: "all_development_acceptance_pass", pass: allDev.acceptance_pass && allDev.checks.every((c) => c.pass) },
    {
      name: "membership_cockpit_wired",
      pass:
        mc.aligned && mc.checks.every((c) => c.pass) &&
        mc.summary.membership_ops_wired === mc.summary.membership_ops_total &&
        mc.summary.cockpit_ui_wired === mc.summary.cockpit_ui_total &&
        mc.summary.methods_injected === mc.summary.methods_total,
    },
    { name: "membership_close_pass", pass: member.close_pass && member.checks.every((c) => c.pass) },
    {
      name: "revenue_renewal_ledger_monthly",
      pass:
        renewal.accepted && renewal.months.length === 24 &&
        renewal.totals.deferred_end_units === 0 &&
        renewal.derived_allocation.cashout_units === 0 &&
        renewal.cost_exposed === false && renewal.price === null &&
        renewal.sellable === 0 && renewal.transactions === 0 &&
        renewal.pending.every((x) => PENDING.includes(x)),
    },
    {
      name: "revenue_same_ledger_monthly",
      pass:
        same.accepted && same.months.length === 12 &&
        same.totals.deferred_end_units === 0 &&
        same.derived_allocation.cashout_units === 0 &&
        same.cost_exposed === false && same.price === null &&
        same.sellable === 0 && same.transactions === 0 &&
        same.pending.every((x) => PENDING.includes(x)),
    },
    {
      name: "revenue_monthly_rows_reverified",
      pass: monthlyRowsReverified(same, 12, false) && monthlyRowsReverified(renewal, 24, true),
    },
    {
      name: "pending_reserved_only",
      pass:
        JSON.stringify(closeout.pending) === JSON.stringify(PENDING) &&
        JSON.stringify(allDev.pending) === JSON.stringify(PENDING) &&
        JSON.stringify([...mc.pending]) === JSON.stringify(PENDING) &&
        member.pending.every((p) => PENDING.includes(p)) &&
        same.pending.every((p) => PENDING.includes(p)),
    },
    {
      name: "record_consistent",
      pass: closeout.record_date === allDev.record_date && closeout.record_date === member.record_date,
    },
    {
      name: "deploy_honestly_blocked",
      pass: closeout.blockers.length >= 1 && allDev.blockers.length >= 1 &&
        closeout.can_deploy === false && allDev.can_deploy === false && mc.can_deploy === false,
    },
    {
      name: "no_face_claims_deployed_or_purchasable",
      pass: [closeout, allDev, mc, member].every((f) => f.deployed === false && f.purchasable === false),
    },
    {
      name: "price_null_sellable_zero",
      pass: [closeout, allDev, mc, member, renewal, same].every((f) => f.price === null && f.sellable === 0) && renewal.purchasable === false && same.purchasable === false &&
        closeout.transactions === 0 && allDev.transactions === 0 && mc.transactions === 0,
    },
  ];
  const pass = checks.every((c) => c.pass);
  return {
    ok: true as const,
    total_pass: pass,
    aligned: pass,
    faces: [...FACES],
    record_date: closeout.record_date,
    settled_count: closeout.settled_count,
    pending_count: PENDING.length,
    pending: [...PENDING],
    blockers: [...closeout.blockers],
    checks,
    can_deploy: false,
    can_open_income: false,
    sellable: 0,
    transactions: 0,
    price: null,
    purchasable: false,
    deployed: false,
  };
}

export function planMothershipTotalAcceptance(backends: UiBackends, today?: string) {
  const day =
    today ??
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
  return evaluateMothershipTotalAcceptance(backends, { today: day });
}
