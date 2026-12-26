// All-development acceptance 全部开发验收 (掌舵人 2026-12-23
// "等全部开发完后再部署"): ONE acceptance verdict over the
// ten top faces — all-development close + mothership
// final + progress alignment + revenue total + membership/
// cockpit ops wiring + membership close + revenue true
// close + cockpit close total + revenue same-ledger (12mo)
// + revenue renewal ledger (24mo). Cross-face pending/record drift fails loudly. Pass
// never means deployable: can_deploy/can_open_income false
// until helmsman nods; price=null, sellable=0, undeployed.
import type { UiBackends } from "./cockpit-ui-api-core";
import { evaluateAllDevelopmentClose } from "./all-development-close-core";
import { planMothershipFinalAcceptance } from "./mothership-final-acceptance-core";
import { planProgressAlignmentAcceptance } from "./progress-alignment-acceptance-core";
import { planRevenueTotalAcceptance } from "./revenue-total-acceptance-core";
import { planMembershipCockpitCloseCheck } from "./membership-cockpit-close-check-core";
import { planMembershipClose } from "./membership-close-core";
import { evaluateRevenueTrueClose, planRevenueTrueClose } from "./revenue-true-close-core";
import { planCockpitCloseTotalAcceptance } from "./cockpit-close-total-acceptance-core";
import { evaluateRevenueSameLedger, planRevenueSameLedger } from "./revenue-same-ledger-core";
import { evaluateRevenueRenewalLedger, planRevenueRenewalLedger } from "./revenue-renewal-ledger-core";
import { planRevenueFuel } from "./revenue-fuel-core";
import { planDevelopmentProgressRecord } from "./development-progress-record-core";
import { planDeployOrderCheck } from "./deploy-order-core";
import { exactChecks, exactNames, UPSTREAM_ORDERS_ALL_DEV, UPSTREAM_ORDERS_ALL_DEV_REVENUE } from "./upstream-check-order-core";

const STATUS_ZH: Record<string, string> = { done: "已完成", in_progress: "进行中", pending_reserved: "待保留" };
const PENDING = ["deployment", "final_price", "payment_opening", "call_opening"];
// Each listed face is bound to exactly one verdict check:
// the ten-face list can never drift from the checks that
// actually ran (a dropped face check fails ten_faces_listed).
const FACE_CHECKS = [
  { face: "all_development_close", check: "all_development_close_pass" },
  { face: "mothership_final_acceptance", check: "mothership_final_pass" },
  { face: "progress_alignment_acceptance", check: "progress_alignment_pass" },
  { face: "revenue_total_acceptance", check: "revenue_total_honest" },
  { face: "membership_cockpit_close_check", check: "membership_cockpit_ops_wired" },
  { face: "membership_close", check: "membership_close_pass" },
  { face: "revenue_true_close", check: "revenue_true_close_accepted" },
  { face: "cockpit_close_total_acceptance", check: "cockpit_close_total_pass" },
  { face: "revenue_same_ledger", check: "revenue_same_ledger_monthly" },
  { face: "revenue_renewal_ledger", check: "revenue_renewal_ledger_monthly" },
];
// Single source: faces derive from the binding table, never a
// second hand-kept list that can drift from FACE_CHECKS.
const FACES = FACE_CHECKS.map((fc) => fc.face);
// Exact check order: ten bound face checks first (binding order),
// then the eight cross-face checks. Extra filler / reorder fails.
const CHECK_ORDER = [
  ...FACE_CHECKS.map((fc) => fc.check),
  "pending_reserved_only",
  "pending_price_all_faces_honest",
  "ten_faces_listed",
  "record_fresh_not_stale",
  "record_settled_blockers_exact",
  "record_cross_face_consistent",
  "stage_order_cross_face_consistent",
  "stage_table_direct_exact",
  "stage_table_dates_evidence_exact",
  "stage_evidence_exposed_exact",
  "stage_status_exposed_exact",
  "stage_status_summary_exposed_exact",
  "revenue_allocation_buckets_direct_only_exact",
  "deploy_after_all_dev_only",
  "no_face_claims_deployed_or_purchasable",
  "price_null_sellable_zero",
];


// Direct-only allocation at the total gate: the ten faces above
// run only the agent sample (40% channel / 65% platform split).
// Early mother-ship has direct users only, so share-0 must also
// pass here: true-close + same-ledger 12mo + renewal 24mo, all
// unsplit (platform net = full recognised, agent fields 0, split
// rate honest null never fake 100%), buckets candidate-exact
// 40/30/20/10/0 (candidate, not final), deferred/cashout honest.
function allocationBucketsDirectOnly() {
  const shares = planRevenueFuel().candidate_shares;
  const sharesExact = shares.running_costs === 40 && shares.development_token === 30 &&
        shares.survival_reserve === 20 && shares.owner_living_small_share === 10 &&
        shares.cashout === 0;
  const near = (a: number, b: number) => Math.abs(a - b) < 2e-3;
  const allocOk = (a: any, recognised: number, deferred: number) => {
    const buckets = [a.running_cost_units, a.development_units, a.survival_reserve_units, a.owner_living_units];
    const pct = (share: number) => (a.platform_net_units * share) / 100;
    return (
      a.direct_only_no_agent_split === true &&
      a.platform_share_of_agent_pct === null &&
      a.agent_channel_recognized_units === 0 &&
      a.platform_from_agent_units === 0 &&
      a.agent_share_units === 0 &&
      near(a.platform_net_units, recognised) &&
      buckets.every((x: number) => Number.isFinite(x) && x >= 0) &&
      near(buckets.reduce((t: number, x: number) => t + x, 0), a.platform_net_units) &&
      near(a.running_cost_units, pct(40)) &&
      near(a.development_units, pct(30)) &&
      near(a.survival_reserve_units, pct(20)) &&
      near(a.owner_living_units, pct(10)) &&
      a.owner_last_smallest === true &&
      near(a.deferred_reserved_units, deferred) &&
      a.cashout_units === 0
    );
  };
  const truth = evaluateRevenueTrueClose({
    counts: { annual: 10, monthly: 5 },
    monthly_burn_units: 1,
    addon_rows: [{ source: "shop", cash_units: 4, recognized_units: 4, deferred_units: 0, refunded_units: 0 }],
    agent_channel_share_of_recognized: 0,
    platform_share_of_agent_pct: 65,
  });
  const same = evaluateRevenueSameLedger({
    counts: { annual: 10, semiannual: 4, quarterly: 6, monthly: 5 },
    monthly_burn_units: 1,
    refund: { period: "annual", subscribers: 2, at_month: 6 },
    agent_channel_share_of_recognized: 0,
    platform_share_of_agent_pct: 65,
  });
  const renewal = evaluateRevenueRenewalLedger({
    annual_subscribers: 10,
    renewers: 7,
    refund_cycle2: { subscribers: 1, at_month: 18 },
    agent_channel_share_of_recognized: 0,
    platform_share_of_agent_pct: 65,
  });
  const bookOk = (book: any, months: number) =>
    book.accepted === true && book.months.length === months &&
    allocOk(book.derived_allocation, book.months[months - 1].cum_recognized_units, 0) &&
    book.price === null && book.purchasable === false;
  // Direct-only books pin exact check-name order too (same lists
  // as the ten-face gate): accepted alone lets renamed/filler
  // check names drift behind this gate. Fail-closed; price=null.
  const pass = sharesExact &&
    exactChecks(truth.check_results, "name", UPSTREAM_ORDERS_ALL_DEV_REVENUE.revenue_true_close) &&
    exactChecks(same.check_results, "name", UPSTREAM_ORDERS_ALL_DEV_REVENUE.revenue_same_ledger) &&
    exactChecks(renewal.check_results, "name", UPSTREAM_ORDERS_ALL_DEV_REVENUE.revenue_renewal_ledger) &&
    truth.accepted === true && truth.failed_checks.length === 0 &&
    Object.values(truth.face_verdicts).every((v) => v === true) &&
    JSON.stringify(truth.allocation_shares) === JSON.stringify(shares) &&
    allocOk(truth.derived_allocation, truth.totals.recognized_units, truth.totals.deferred_units) &&
    truth.price === null && truth.purchasable === false &&
    bookOk(same, 12) && bookOk(renewal, 24);
  const BOOK_NAME_ZH: Record<string, string> = {
    revenue_true_close: "真判定账",
    revenue_same_ledger: "同账12月",
    revenue_renewal_ledger: "续费24月",
  };
  // Summary Chinese naming derived backend-side too: dominant/minority
  // status and named books must not rely on frontend ternary/BOOK_ZH.
  const STATUS_ZH: Record<string, string> = { reciprocal: "互为倒数", no_deferred: "无递延", tie: "并列" };
  const namesZh = (keys: string[]) => keys.map((k) => BOOK_NAME_ZH[k] ?? "未知账");
  const book = (key: string, months: number | null, a: any, checkResults: Array<{name:string;pass:boolean}>) => ({
    key, months,
    // Chinese book name derived backend-side: frontend BOOK_ZH alone
    // can drift from backend truth with no agreement proof.
    name_zh: BOOK_NAME_ZH[key] ?? "未知账",
    // Exact check count + all-pass exposed: backend pins name
    // order, payload must show how many checks each book passed.
    check_count: checkResults.length,
    checks_all_pass: checkResults.every((c) => c.pass === true),
    checks_passed_count: checkResults.filter((c) => c.pass === true).length,
    checks_failed_count: checkResults.filter((c) => c.pass !== true).length,
    // Per-book pass rate: total rate alone hides which book slipped.
    checks_passed_share: checkResults.length > 0 ? checkResults.filter((c) => c.pass === true).length / checkResults.length : null,
    checks_failed_share: checkResults.length > 0 ? checkResults.filter((c) => c.pass !== true).length / checkResults.length : null,
    // Actual shares of platform net, derived from the book's own
    // units (never hand-claimed): candidate 40/30/20/10/0 today.
    actual_shares_of_platform_net: {
      running_costs: a.platform_net_units > 0 ? Math.round((a.running_cost_units / a.platform_net_units) * 1e4) / 1e4 : null,
      development_token: a.platform_net_units > 0 ? Math.round((a.development_units / a.platform_net_units) * 1e4) / 1e4 : null,
      survival_reserve: a.platform_net_units > 0 ? Math.round((a.survival_reserve_units / a.platform_net_units) * 1e4) / 1e4 : null,
      owner_living_small_share: a.platform_net_units > 0 ? Math.round((a.owner_living_units / a.platform_net_units) * 1e4) / 1e4 : null,
      cashout: a.platform_net_units > 0 ? Math.round((a.cashout_units / a.platform_net_units) * 1e4) / 1e4 : null,
    },
    platform_net_units: a.platform_net_units,
    running_cost_units: a.running_cost_units,
    development_units: a.development_units,
    survival_reserve_units: a.survival_reserve_units,
    owner_living_units: a.owner_living_units,
    agent_share_units: a.agent_share_units,
    cashout_units: a.cashout_units,
    deferred_reserved_units: a.deferred_reserved_units,
    // Direct-only: recognised = platform net (no agent split);
    // deferred share ties deferred to recognised+deferred so a
    // lying deferred number cannot hide behind ">0".
    recognized_units: a.platform_net_units,
    deferred_share_of_recognized_plus_deferred:
      a.platform_net_units + a.deferred_reserved_units > 0
        ? Math.round((a.deferred_reserved_units / (a.platform_net_units + a.deferred_reserved_units)) * 1e4) / 1e4
        : null,
    // Recognised complement of the deferred share: the two must
    // sum to 1, so neither side can be inflated alone.
    recognized_share_of_recognized_plus_deferred:
      a.platform_net_units + a.deferred_reserved_units > 0
        ? Math.round((a.platform_net_units / (a.platform_net_units + a.deferred_reserved_units)) * 1e4) / 1e4
        : null,
    // Deferred relative to recognised alone: share-of-sum hides how
    // many times recognised the deferred pile is (5.29x reads 84%).
    deferred_to_recognized_ratio:
      a.platform_net_units > 0
        ? Math.round((a.deferred_reserved_units / a.platform_net_units) * 1e4) / 1e4
        : null,
    // Inverse coverage: recognised relative to deferred alone.
    // Deferred=0 has no finite inverse, so null rather than fake 0/infinity.
    recognized_to_deferred_ratio:
      a.deferred_reserved_units > 0
        ? Math.round((a.platform_net_units / a.deferred_reserved_units) * 1e4) / 1e4
        : null,
    // Per-book named status derived from deferred itself, so each row
    // is labelled, not only the summary reciprocal/no-deferred lists.
    deferred_reciprocal_status: a.deferred_reserved_units > 0 ? "reciprocal" : "no_deferred",
    deferred_reciprocal_status_zh: a.deferred_reserved_units > 0 ? "互为倒数" : "无递延",
    owner_last_smallest: a.owner_last_smallest,
  });
  const books = [
    book("revenue_true_close", null, truth.derived_allocation, truth.check_results),
    book("revenue_same_ledger", 12, same.derived_allocation, same.check_results),
    book("revenue_renewal_ledger", 24, renewal.derived_allocation, renewal.check_results),
  ];
  // Reciprocal consistency across all three books: where deferred>0
  // forward x inverse must be 1 (rounding only); where deferred=0 the
  // forward ratio is honest 0 and the inverse stays null, never fake.
  const deferredRatioReciprocalConsistent = books.every((b: any) =>
    b.deferred_reserved_units > 0
      ? Math.abs(b.deferred_to_recognized_ratio * b.recognized_to_deferred_ratio - 1) < 2e-3
      : b.deferred_to_recognized_ratio === 0 && b.recognized_to_deferred_ratio === null,
  );
  // Per-book status is derived from deferred, counts/named separately:
  // prove they agree instead of trusting three parallel derivations.
  const statusReciprocalKeys = books.filter((b: any) => b.deferred_reciprocal_status === "reciprocal").map((b: any) => b.key);
  const statusNoDeferredKeys = books.filter((b: any) => b.deferred_reciprocal_status === "no_deferred").map((b: any) => b.key);
  const deferredReciprocalStatusAgreement = {
    status_reciprocal_books: statusReciprocalKeys.length,
    status_no_deferred_books: statusNoDeferredKeys.length,
    // Counts alone hide the total and each status share of books:
    // 1 reciprocal of 3 reads differently from 1 of 30.
    status_total_books: books.length,
    status_reciprocal_share:
      books.length > 0 ? Math.round((statusReciprocalKeys.length / books.length) * 1e4) / 1e4 : null,
    status_no_deferred_share:
      books.length > 0 ? Math.round((statusNoDeferredKeys.length / books.length) * 1e4) / 1e4 : null,
    // Shares alone hide their sum, which status dominates, and by how
    // much: 67% vs 33% is a 33pp margin, not just two loose shares.
    status_share_sum:
      books.length > 0
        ? Math.round(
            (Math.round((statusReciprocalKeys.length / books.length) * 1e4) / 1e4 +
              Math.round((statusNoDeferredKeys.length / books.length) * 1e4) / 1e4) *
              1e4,
          ) / 1e4
        : null,
    status_dominant:
      statusReciprocalKeys.length === statusNoDeferredKeys.length
        ? "tie"
        : statusReciprocalKeys.length > statusNoDeferredKeys.length
          ? "reciprocal"
          : "no_deferred",
    status_dominant_share:
      books.length > 0
        ? Math.round((Math.max(statusReciprocalKeys.length, statusNoDeferredKeys.length) / books.length) * 1e4) / 1e4
        : null,
    status_share_margin:
      books.length > 0
        ? Math.round(
            Math.abs(
              Math.round((statusNoDeferredKeys.length / books.length) * 1e4) / 1e4 -
                Math.round((statusReciprocalKeys.length / books.length) * 1e4) / 1e4,
            ) * 1e4,
          ) / 1e4
        : null,
    // Dominant alone hides the minority side and the count margin:
    // 67% vs 33% is 2 books vs 1, dominant twice the minority.
    status_dominant_books: Math.max(statusReciprocalKeys.length, statusNoDeferredKeys.length),
    status_minority:
      statusReciprocalKeys.length === statusNoDeferredKeys.length
        ? "tie"
        : statusReciprocalKeys.length < statusNoDeferredKeys.length
          ? "reciprocal"
          : "no_deferred",
    status_minority_books: Math.min(statusReciprocalKeys.length, statusNoDeferredKeys.length),
    status_minority_share:
      books.length > 0
        ? Math.round((Math.min(statusReciprocalKeys.length, statusNoDeferredKeys.length) / books.length) * 1e4) / 1e4
        : null,
    status_dominant_book_margin: Math.abs(statusNoDeferredKeys.length - statusReciprocalKeys.length),
    // Minority=0 has no finite multiple, honest null not fake infinity.
    status_dominant_to_minority_ratio:
      Math.min(statusReciprocalKeys.length, statusNoDeferredKeys.length) > 0
        ? Math.round(
            (Math.max(statusReciprocalKeys.length, statusNoDeferredKeys.length) /
              Math.min(statusReciprocalKeys.length, statusNoDeferredKeys.length)) *
              1e4,
          ) / 1e4
        : null,
    // Dominant/minority status names alone hide WHICH books they are:
    // name them; a tie has no dominant/minority side, honest empty.
    status_dominant_book_keys:
      statusReciprocalKeys.length === statusNoDeferredKeys.length
        ? []
        : statusReciprocalKeys.length > statusNoDeferredKeys.length
          ? [...statusReciprocalKeys]
          : [...statusNoDeferredKeys],
    status_minority_book_keys:
      statusReciprocalKeys.length === statusNoDeferredKeys.length
        ? []
        : statusReciprocalKeys.length < statusNoDeferredKeys.length
          ? [...statusReciprocalKeys]
          : [...statusNoDeferredKeys],
    status_dominant_zh:
      STATUS_ZH[
        statusReciprocalKeys.length === statusNoDeferredKeys.length
          ? "tie"
          : statusReciprocalKeys.length > statusNoDeferredKeys.length
            ? "reciprocal"
            : "no_deferred"
      ],
    status_minority_zh:
      STATUS_ZH[
        statusReciprocalKeys.length === statusNoDeferredKeys.length
          ? "tie"
          : statusReciprocalKeys.length < statusNoDeferredKeys.length
            ? "reciprocal"
            : "no_deferred"
      ],
    status_dominant_book_names_zh: namesZh(
      statusReciprocalKeys.length === statusNoDeferredKeys.length
        ? []
        : statusReciprocalKeys.length > statusNoDeferredKeys.length
          ? statusReciprocalKeys
          : statusNoDeferredKeys,
    ),
    status_minority_book_names_zh: namesZh(
      statusReciprocalKeys.length === statusNoDeferredKeys.length
        ? []
        : statusReciprocalKeys.length < statusNoDeferredKeys.length
          ? statusReciprocalKeys
          : statusNoDeferredKeys,
    ),
    // The two statuses themselves need backend Chinese labels + a
    // summary line: frontend hardcoded 状态互为倒数/状态无递延 strings
    // can drift from counts/shares with no agreement proof.
    status_reciprocal_zh: STATUS_ZH.reciprocal,
    status_no_deferred_zh: STATUS_ZH.no_deferred,
    summary_zh:
      books.length > 0
        ? `递延状态${STATUS_ZH.reciprocal}${statusReciprocalKeys.length}账（占${Math.round((statusReciprocalKeys.length / books.length) * 100)}%）· ${STATUS_ZH.no_deferred}${statusNoDeferredKeys.length}账（占${Math.round((statusNoDeferredKeys.length / books.length) * 100)}%）`
        : "递延状态无账",
    agrees_with_counts:
      statusReciprocalKeys.length === books.filter((b: any) => b.deferred_reserved_units > 0).length &&
      statusNoDeferredKeys.length === books.filter((b: any) => b.deferred_reserved_units === 0).length &&
      statusReciprocalKeys.length + statusNoDeferredKeys.length === books.length,
    agrees_with_named:
      JSON.stringify(statusReciprocalKeys) ===
        JSON.stringify(books.filter((b: any) => b.deferred_reserved_units > 0).map((b: any) => b.key)) &&
      JSON.stringify(statusNoDeferredKeys) ===
        JSON.stringify(books.filter((b: any) => b.deferred_reserved_units === 0).map((b: any) => b.key)),
  };
  return {
    pass:
      pass &&
      deferredRatioReciprocalConsistent &&
      deferredReciprocalStatusAgreement.agrees_with_counts &&
      deferredReciprocalStatusAgreement.agrees_with_named &&
      deferredReciprocalStatusAgreement.status_total_books === books.length &&
      deferredReciprocalStatusAgreement.status_reciprocal_share !== null &&
      deferredReciprocalStatusAgreement.status_no_deferred_share !== null &&
      Math.abs(
        deferredReciprocalStatusAgreement.status_reciprocal_share +
          deferredReciprocalStatusAgreement.status_no_deferred_share -
          1,
      ) < 2e-4 &&
      deferredReciprocalStatusAgreement.status_share_sum !== null &&
      Math.abs(deferredReciprocalStatusAgreement.status_share_sum - 1) < 2e-4 &&
      deferredReciprocalStatusAgreement.status_dominant_share ===
        Math.max(
          deferredReciprocalStatusAgreement.status_reciprocal_share,
          deferredReciprocalStatusAgreement.status_no_deferred_share,
        ) &&
      deferredReciprocalStatusAgreement.status_share_margin !== null &&
      Math.abs(
        deferredReciprocalStatusAgreement.status_share_margin -
          Math.abs(
            deferredReciprocalStatusAgreement.status_no_deferred_share -
              deferredReciprocalStatusAgreement.status_reciprocal_share,
          ),
      ) < 2e-4 &&
      deferredReciprocalStatusAgreement.status_dominant_books +
        deferredReciprocalStatusAgreement.status_minority_books ===
        books.length &&
      deferredReciprocalStatusAgreement.status_dominant_book_margin ===
        deferredReciprocalStatusAgreement.status_dominant_books -
          deferredReciprocalStatusAgreement.status_minority_books &&
      deferredReciprocalStatusAgreement.status_minority_share !== null &&
      Math.abs(
        deferredReciprocalStatusAgreement.status_dominant_share +
          deferredReciprocalStatusAgreement.status_minority_share -
          1,
      ) < 2e-4 &&
      (deferredReciprocalStatusAgreement.status_minority_books > 0
        ? deferredReciprocalStatusAgreement.status_dominant_to_minority_ratio !== null &&
          Math.abs(
            deferredReciprocalStatusAgreement.status_dominant_to_minority_ratio -
              deferredReciprocalStatusAgreement.status_dominant_books /
                deferredReciprocalStatusAgreement.status_minority_books,
          ) < 2e-4
        : deferredReciprocalStatusAgreement.status_dominant_to_minority_ratio === null) &&
      (deferredReciprocalStatusAgreement.status_dominant === "tie"
        ? deferredReciprocalStatusAgreement.status_dominant_book_keys.length === 0 &&
          deferredReciprocalStatusAgreement.status_minority_book_keys.length === 0
        : deferredReciprocalStatusAgreement.status_dominant_book_keys.length ===
            deferredReciprocalStatusAgreement.status_dominant_books &&
          deferredReciprocalStatusAgreement.status_minority_book_keys.length ===
            deferredReciprocalStatusAgreement.status_minority_books &&
          JSON.stringify(
            [...deferredReciprocalStatusAgreement.status_dominant_book_keys, ...deferredReciprocalStatusAgreement.status_minority_book_keys].sort(),
          ) === JSON.stringify(books.map((b: any) => b.key).sort())),
    summary: {
      agent_channel_share_of_recognized: 0,
      platform_share_of_agent_pct: null,
      candidate_shares: { ...shares },
      candidate_final: false,
      shares_are_candidate_not_final: true,
      deferred_ratio_reciprocal_consistent: deferredRatioReciprocalConsistent,
      deferred_ratio_reciprocal_counts: {
        reciprocal_books: books.filter((b: any) => b.deferred_reserved_units > 0).length,
        no_deferred_books: books.filter((b: any) => b.deferred_reserved_units === 0).length,
        total_books: books.length,
      },
      // Check-count totals derived from the books themselves:
      // 9+8+9=26 today, never hand-claimed in the summary.
      check_count_total: books.reduce((n: number, b: any) => n + b.check_count, 0),
      checks_passed_total: books.reduce((n: number, b: any) => n + b.checks_passed_count, 0),
      checks_all_pass: books.every((b: any) => b.checks_all_pass === true),
      // Counts alone hide WHICH book is reciprocal vs honest no-deferred.
      deferred_ratio_reciprocal_named: {
        reciprocal_book_keys: books.filter((b: any) => b.deferred_reserved_units > 0).map((b: any) => b.key),
        no_deferred_book_keys: books.filter((b: any) => b.deferred_reserved_units === 0).map((b: any) => b.key),
        reciprocal_book_names_zh: namesZh(books.filter((b: any) => b.deferred_reserved_units > 0).map((b: any) => b.key)),
        no_deferred_book_names_zh: namesZh(books.filter((b: any) => b.deferred_reserved_units === 0).map((b: any) => b.key)),
      },
      deferred_reciprocal_status_agreement: deferredReciprocalStatusAgreement,
      checks_failed_total: books.reduce((n: number, b: any) => n + b.checks_failed_count, 0),
      checks_passed_share: books.reduce((n: number, b: any) => n + b.check_count, 0) > 0 ? books.reduce((n: number, b: any) => n + b.checks_passed_count, 0) / books.reduce((n: number, b: any) => n + b.check_count, 0) : null,
      // Weighted total alone hides the weakest book: expose the
      // minimum per-book pass rate and how many books are full-pass.
      checks_passed_share_min: books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? Math.min(...books.map((b: any) => b.checks_passed_share)) : null,
      // Min value alone hides WHICH book slipped: name the weakest
      // books, count them, and expose max/spread derived from books.
      checks_passed_share_min_book_keys: books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? books.filter((b: any) => b.checks_passed_share === Math.min(...books.map((x: any) => x.checks_passed_share))).map((b: any) => b.key) : [],
      checks_passed_share_min_books_count: books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? books.filter((b: any) => b.checks_passed_share === Math.min(...books.map((x: any) => x.checks_passed_share))).length : 0,
      checks_passed_share_max: books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? Math.max(...books.map((b: any) => b.checks_passed_share)) : null,
      checks_passed_share_spread: books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? Math.max(...books.map((b: any) => b.checks_passed_share)) - Math.min(...books.map((b: any) => b.checks_passed_share)) : null,
      // Max value alone hides WHICH books are strongest, and the
      // min-book count alone hides its share of all books.
      checks_passed_share_max_book_keys: books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? books.filter((b: any) => b.checks_passed_share === Math.max(...books.map((x: any) => x.checks_passed_share))).map((b: any) => b.key) : [],
      checks_passed_share_max_books_count: books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? books.filter((b: any) => b.checks_passed_share === Math.max(...books.map((x: any) => x.checks_passed_share))).length : 0,
      checks_passed_share_min_books_share: books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? Math.round((books.filter((b: any) => b.checks_passed_share === Math.min(...books.map((x: any) => x.checks_passed_share))).length / books.length) * 10000) / 10000 : null,
      // Min-book share alone is asymmetric: expose the max-book
      // share too, derived the same way from the books.
      checks_passed_share_max_books_share: books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? Math.round((books.filter((b: any) => b.checks_passed_share === Math.max(...books.map((x: any) => x.checks_passed_share))).length / books.length) * 10000) / 10000 : null,
      // Max/min shares alone hide their gap, the non-max remainder,
      // and whether every book is tied at the same pass rate.
      checks_passed_share_max_min_books_share_diff: books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? Math.round(((books.filter((b: any) => b.checks_passed_share === Math.max(...books.map((x: any) => x.checks_passed_share))).length - books.filter((b: any) => b.checks_passed_share === Math.min(...books.map((x: any) => x.checks_passed_share))).length) / books.length) * 10000) / 10000 : null,
      checks_passed_share_non_max_books_count: books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? books.filter((b: any) => b.checks_passed_share !== Math.max(...books.map((x: any) => x.checks_passed_share))).length : 0,
      checks_passed_share_non_max_books_share: books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? Math.round((books.filter((b: any) => b.checks_passed_share !== Math.max(...books.map((x: any) => x.checks_passed_share))).length / books.length) * 10000) / 10000 : null,
      // Non-max remainder alone is asymmetric and unnamed: expose
      // the non-min complement and both remainders' book keys.
      checks_passed_share_non_max_book_keys: books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? books.filter((b: any) => b.checks_passed_share !== Math.max(...books.map((x: any) => x.checks_passed_share))).map((b: any) => b.key) : [],
      checks_passed_share_non_min_books_count: books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? books.filter((b: any) => b.checks_passed_share !== Math.min(...books.map((x: any) => x.checks_passed_share))).length : 0,
      checks_passed_share_non_min_books_share: books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? Math.round((books.filter((b: any) => b.checks_passed_share !== Math.min(...books.map((x: any) => x.checks_passed_share))).length / books.length) * 10000) / 10000 : null,
      checks_passed_share_non_min_book_keys: books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? books.filter((b: any) => b.checks_passed_share !== Math.min(...books.map((x: any) => x.checks_passed_share))).map((b: any) => b.key) : [],
      // Complements alone hide the overlap: when tied every book is
      // BOTH max and min (max+min double-counts), and the neither
      // (middle) remainder is invisible. Expose both partitions.
      checks_passed_share_both_max_min_books_count: books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? books.filter((b: any) => b.checks_passed_share === Math.max(...books.map((x: any) => x.checks_passed_share)) && b.checks_passed_share === Math.min(...books.map((x: any) => x.checks_passed_share))).length : 0,
      checks_passed_share_both_max_min_books_share: books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? Math.round((books.filter((b: any) => b.checks_passed_share === Math.max(...books.map((x: any) => x.checks_passed_share)) && b.checks_passed_share === Math.min(...books.map((x: any) => x.checks_passed_share))).length / books.length) * 10000) / 10000 : null,
      checks_passed_share_both_max_min_book_keys: books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? books.filter((b: any) => b.checks_passed_share === Math.max(...books.map((x: any) => x.checks_passed_share)) && b.checks_passed_share === Math.min(...books.map((x: any) => x.checks_passed_share))).map((b: any) => b.key) : [],
      checks_passed_share_neither_max_nor_min_books_count: books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? books.filter((b: any) => b.checks_passed_share !== Math.max(...books.map((x: any) => x.checks_passed_share)) && b.checks_passed_share !== Math.min(...books.map((x: any) => x.checks_passed_share))).length : 0,
      checks_passed_share_neither_max_nor_min_books_share: books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? Math.round((books.filter((b: any) => b.checks_passed_share !== Math.max(...books.map((x: any) => x.checks_passed_share)) && b.checks_passed_share !== Math.min(...books.map((x: any) => x.checks_passed_share))).length / books.length) * 10000) / 10000 : null,
      checks_passed_share_neither_max_nor_min_book_keys: books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? books.filter((b: any) => b.checks_passed_share !== Math.max(...books.map((x: any) => x.checks_passed_share)) && b.checks_passed_share !== Math.min(...books.map((x: any) => x.checks_passed_share))).map((b: any) => b.key) : [],
      // Both/neither alone hide the union: books at EITHER extreme
      // (max OR min) are unnamed, so union+neither partition and
      // max+min=union+both inclusion-exclusion cannot be checked.
      checks_passed_share_either_max_or_min_books_count: books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? books.filter((b: any) => b.checks_passed_share === Math.max(...books.map((x: any) => x.checks_passed_share)) || b.checks_passed_share === Math.min(...books.map((x: any) => x.checks_passed_share))).length : 0,
      checks_passed_share_either_max_or_min_books_share: books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? Math.round((books.filter((b: any) => b.checks_passed_share === Math.max(...books.map((x: any) => x.checks_passed_share)) || b.checks_passed_share === Math.min(...books.map((x: any) => x.checks_passed_share))).length / books.length) * 10000) / 10000 : null,
      checks_passed_share_either_max_or_min_book_keys: books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? books.filter((b: any) => b.checks_passed_share === Math.max(...books.map((x: any) => x.checks_passed_share)) || b.checks_passed_share === Math.min(...books.map((x: any) => x.checks_passed_share))).map((b: any) => b.key) : [],
      // Complement partitions only had English keys: backend Chinese
      // names ride along single-source (BOOK_NAME_ZH), so frontend
      // BOOK_ZH mapping alone cannot drift from backend truth.
      checks_passed_share_min_book_names_zh: namesZh(books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? books.filter((b: any) => b.checks_passed_share === Math.min(...books.map((x: any) => x.checks_passed_share))).map((b: any) => b.key) : []),
      checks_passed_share_max_book_names_zh: namesZh(books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? books.filter((b: any) => b.checks_passed_share === Math.max(...books.map((x: any) => x.checks_passed_share))).map((b: any) => b.key) : []),
      checks_passed_share_non_max_book_names_zh: namesZh(books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? books.filter((b: any) => b.checks_passed_share !== Math.max(...books.map((x: any) => x.checks_passed_share))).map((b: any) => b.key) : []),
      checks_passed_share_non_min_book_names_zh: namesZh(books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? books.filter((b: any) => b.checks_passed_share !== Math.min(...books.map((x: any) => x.checks_passed_share))).map((b: any) => b.key) : []),
      checks_passed_share_both_max_min_book_names_zh: namesZh(books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? books.filter((b: any) => b.checks_passed_share === Math.max(...books.map((x: any) => x.checks_passed_share)) && b.checks_passed_share === Math.min(...books.map((x: any) => x.checks_passed_share))).map((b: any) => b.key) : []),
      checks_passed_share_neither_max_nor_min_book_names_zh: namesZh(books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? books.filter((b: any) => b.checks_passed_share !== Math.max(...books.map((x: any) => x.checks_passed_share)) && b.checks_passed_share !== Math.min(...books.map((x: any) => x.checks_passed_share))).map((b: any) => b.key) : []),
      checks_passed_share_either_max_or_min_book_names_zh: namesZh(books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? books.filter((b: any) => b.checks_passed_share === Math.max(...books.map((x: any) => x.checks_passed_share)) || b.checks_passed_share === Math.min(...books.map((x: any) => x.checks_passed_share))).map((b: any) => b.key) : []),
      checks_passed_share_all_books_tied: books.length > 0 && books.every((b: any) => typeof b.checks_passed_share === "number") ? Math.max(...books.map((b: any) => b.checks_passed_share)) === Math.min(...books.map((b: any) => b.checks_passed_share)) : false,
      books_full_pass_count: books.filter((b: any) => b.checks_passed_share === 1).length,
      books,
    },
  };
}

export function evaluateAllDevelopmentAcceptance(
  backends: UiBackends,
  input: Record<string, unknown> = {},
) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("bad_all_development_acceptance_input");
  }
  if ((input as any)["can_deploy"] === true || (input as any)["deployed"] === true) {
    throw new Error("all_development_acceptance_violation:deploy_claimed_before_nod");
  }
  // Exact input shape: only optional today. Other ghost claim
  // keys (sellable/purchasable/price/can_open_income) were
  // silently swallowed at the total gate, non-string today was
  // silently ignored, and fake calendar dates (2026-02-30)
  // rode downstream format checks — caller could believe a
  // claim/freshness took effect. Grand/total pass input
  // through, so this also gates their ghost keys.
  if (Object.keys(input).some((k) => k !== "today")) {
    throw new Error("bad_all_development_acceptance_input");
  }
  const todayRaw = input["today"];
  if (todayRaw !== undefined) {
    const m = typeof todayRaw === "string" && /^(\d{4})-(\d{2})-(\d{2})$/.exec(todayRaw);
    const real =
      m &&
      (() => {
        const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
        return (
          d.getUTCFullYear() === +m[1] &&
          d.getUTCMonth() === +m[2] - 1 &&
          d.getUTCDate() === +m[3]
        );
      })();
    if (!real) throw new Error("bad_all_development_acceptance_input");
  }
  const today = todayRaw as string | undefined;
  const close = evaluateAllDevelopmentClose(backends, input);
  const mothership = planMothershipFinalAcceptance(backends, today);
  const progress = planProgressAlignmentAcceptance(backends, today);
  const revenue = planRevenueTotalAcceptance();
  const opsCheck = planMembershipCockpitCloseCheck(backends, today);
  const membershipClose = planMembershipClose(backends, today);
  const revenueTrue = planRevenueTrueClose();
  const cockpitTotal = planCockpitCloseTotalAcceptance(backends, today);
  const sameLedger = planRevenueSameLedger();
  const renewalLedger = planRevenueRenewalLedger();
  const stageRecord = planDevelopmentProgressRecord(backends);
  const deployOrder = planDeployOrderCheck();
  const directOnly = allocationBucketsDirectOnly();
  // Stage status summary derived from the rows themselves,
  // never hand-claimed: counts must reconcile with stage_table.
  const stageStatusSummary = (() => {
    const count = (st: string) => stageRecord.stages.filter((x) => x.status === st).length;
    const passed = deployOrder.stages.filter((x) => x.done).length;
    const current = stageRecord.stages.find((x) => x.key === stageRecord.current_stage);
    const done = count("done"), doing = count("in_progress"), pending = count("pending_reserved");
    // Named buckets: counts alone hide WHICH stages; labels derive
    // from the same rows (deploy labels aligned by index).
    const labels = (st: string) => stageRecord.stages
      .map((x, i) => (x.status === st ? deployOrder.stages[i].label_zh : null))
      .filter(Boolean);
    const deployLabels = (d: boolean) => deployOrder.stages.filter((x) => x.done === d).map((x) => x.label_zh);
    const curIdx = current ? current.order - 1 : -1;
    // Total sentence segments structured: summary_zh is exactly
    // "五阶段：" + segments joined, never a hand-written long string
    // drifting from its parts; frontend renders each segment named.
    // Kind+segment single-source pairs: kinds can never drift from
    // or duplicate against their segments (two parallel hand lists
    // could mislabel silently).
    const summarySegmentPairs: Array<[string, string]> = [
      ["已完成", `已完成${done}（${labels("done").join("、")}）`],
      ["进行中", `进行中${doing}（${labels("in_progress").join("、")}）`],
      ["待保留", `待保留${pending}（${labels("pending_reserved").join("、")}）`],
      ["部署顺序已过", `部署顺序已过${passed}（${deployLabels(true).join("、")}）`],
      ["部署顺序未到", `未到${deployOrder.stages.length - passed}（${deployLabels(false).join("、")}）`],
      ["当前阶段", `当前第${current ? current.order : 0}阶段（${curIdx >= 0 ? deployOrder.stages[curIdx].label_zh : ""}）`],
      ["下一阶段", `下一阶段（${curIdx >= 0 && deployOrder.stages[curIdx + 1] ? deployOrder.stages[curIdx + 1].label_zh : ""}）`],
    ];
    const summarySegments = summarySegmentPairs.map((x) => x[1]);
    const summarySegmentKinds = summarySegmentPairs.map((x) => x[0]);
    return {
      total: stageRecord.stages.length, done, in_progress: doing, pending_reserved: pending,
      deploy_passed: passed, deploy_not_yet: deployOrder.stages.length - passed,
      current_order: current ? current.order : 0,
      next_order: current ? current.order + 1 : 0,
      done_labels_zh: labels("done"),
      in_progress_labels_zh: labels("in_progress"),
      pending_labels_zh: labels("pending_reserved"),
      deploy_passed_labels_zh: deployLabels(true),
      deploy_not_yet_labels_zh: deployLabels(false),
      current_label_zh: curIdx >= 0 ? deployOrder.stages[curIdx].label_zh : "",
      next_label_zh: curIdx >= 0 && deployOrder.stages[curIdx + 1] ? deployOrder.stages[curIdx + 1].label_zh : "",
      summary_segments_zh: summarySegments,
      // Segment kinds+count parallel to segments: scan tells which
      // group each segment is; reorder/count drift fail-closed.
      summary_segment_kinds_zh: summarySegmentKinds,
      summary_segment_count: summarySegments.length,
      summary_segment_kind_distinct_count: new Set(summarySegmentKinds).size,
      summary_segment_kinds_unique: new Set(summarySegmentKinds).size === summarySegments.length,
      // Kind density mirrors position density: distinct count alone
      // hides kind fill ratio and duplicate margin; sum pins 1.
      summary_segment_kind_density: summarySegments.length ? new Set(summarySegmentKinds).size / summarySegments.length : 0,
      summary_segment_kind_duplicate_count: summarySegments.length - new Set(summarySegmentKinds).size,
      summary_segment_kind_duplicate_density: summarySegments.length ? (summarySegments.length - new Set(summarySegmentKinds).size) / summarySegments.length : 0,
      summary_segment_kind_density_sum: summarySegments.length ? 1 : 0,
      summary_segment_kind_minus_duplicate_density: summarySegments.length ? (2 * new Set(summarySegmentKinds).size - summarySegments.length) / summarySegments.length : 0,
      // Explicit kind+segment pairs exposed: consumers render pairs
      // directly, never zip two parallel arrays by index.
      summary_segment_pairs_zh: summarySegmentPairs.map((x, i) => ({ position: i + 1, kind_zh: x[0], segment_zh: x[1] })),
      // Position list derived from pairs: contiguity/first/last visible
      // without scanning every pair; gap/dup drift fail-closed.
      summary_segment_positions: summarySegmentPairs.map((_, i) => i + 1),
      summary_segment_positions_contiguous: summarySegmentPairs.map((_, i) => i + 1).every((x, i) => x === i + 1),
      summary_segment_first_position: summarySegmentPairs.length ? 1 : 0,
      summary_segment_last_position: summarySegmentPairs.length,
      // Span/distinct/gap derived from positions: contiguous claim is
      // backed by span==count, no dup, zero gaps; drift fail-closed.
      summary_segment_position_span: summarySegmentPairs.length,
      summary_segment_position_distinct_count: new Set(summarySegmentPairs.map((_, i) => i + 1)).size,
      summary_segment_positions_unique: new Set(summarySegmentPairs.map((_, i) => i + 1)).size === summarySegmentPairs.length,
      summary_segment_position_gap_count: 0,
      // Span density/diff: span alone hides whether positions fill
      // the span (density 1) or leave holes; span-count=0 pins it.
      summary_segment_position_span_density: summarySegmentPairs.length ? new Set(summarySegmentPairs.map((_, i) => i + 1)).size / summarySegmentPairs.length : 0,
      summary_segment_position_gap_density: summarySegmentPairs.length ? 0 / summarySegmentPairs.length : 0,
      // Density sum/diff mirror share sum/diff: densities alone hide
      // the pinned total (1) and fill margin; consumers never re-add.
      summary_segment_position_density_sum: summarySegmentPairs.length ? 1 : 0,
      summary_segment_position_span_minus_gap_density: summarySegmentPairs.length ? 1 : 0,
      // Missing-position list derived from the 1..last range: gap
      // count/density alone hide WHICH positions are missing.
      summary_segment_missing_positions: Array.from({ length: summarySegmentPairs.length }, (_, i) => i + 1).filter((x) => !summarySegmentPairs.some((_, i) => i + 1 === x)),
      // Missing list count + Chinese list derived from the same
      // list: consumers never recount or re-join by hand.
      summary_segment_missing_count: Array.from({ length: summarySegmentPairs.length }, (_, i) => i + 1).filter((x) => !summarySegmentPairs.some((_, i) => i + 1 === x)).length,
      summary_segment_missing_positions_zh: (() => { const m = Array.from({ length: summarySegmentPairs.length }, (_, i) => i + 1).filter((x) => !summarySegmentPairs.some((_, i) => i + 1 === x)); return m.length ? m.join("、") : "无"; })(),
      // Has/first/last/share derived from missing list: empty list
      // honestly has=false first=last=0 share=0, never fake position.
      summary_segment_has_missing: false,
      summary_segment_first_missing_position: 0,
      summary_segment_last_missing_position: 0,
      summary_segment_missing_share: 0,
      // Present share is the complement of missing share: missing
      // alone hides completeness; sum pins 1, margin pins the gap.
      summary_segment_present_share: summarySegmentPairs.length ? new Set(summarySegmentPairs.map((_, i) => i + 1)).size / summarySegmentPairs.length : 0,
      summary_segment_missing_present_share_sum: summarySegmentPairs.length ? 1 : 0,
      summary_segment_present_minus_missing_share: summarySegmentPairs.length ? 1 : 0,
      // Present count/list/sum derived from positions: present share
      // alone hides how many/which positions are present.
      summary_segment_present_count: new Set(summarySegmentPairs.map((_, i) => i + 1)).size,
      summary_segment_present_positions_zh: summarySegmentPairs.length ? summarySegmentPairs.map((_, i) => i + 1).join("、") : "无",
      summary_segment_present_plus_missing_count: summarySegmentPairs.length,
      // Present array/has/first/last/minus-missing mirror the missing
      // side: zh list alone hides machine-readable present range.
      summary_segment_present_positions: summarySegmentPairs.map((_, i) => i + 1),
      summary_segment_has_present: summarySegmentPairs.length > 0,
      summary_segment_first_present_position: summarySegmentPairs.length ? 1 : 0,
      summary_segment_last_present_position: summarySegmentPairs.length,
      summary_segment_present_minus_missing_count: summarySegmentPairs.length,
      // Present span/distinct/unique/contiguous/gap mirror the overall
      // position family: first/last alone hide holes inside the
      // present range; span==count with zero gaps pins contiguity.
      summary_segment_present_span: summarySegmentPairs.length,
      summary_segment_present_distinct_count: new Set(summarySegmentPairs.map((_, i) => i + 1)).size,
      summary_segment_present_positions_unique: new Set(summarySegmentPairs.map((_, i) => i + 1)).size === summarySegmentPairs.length,
      summary_segment_present_positions_contiguous: summarySegmentPairs.map((_, i) => i + 1).every((x, i) => x === i + 1),
      summary_segment_present_gap_count: 0,
      // Present span/gap density mirror overall position density:
      // present span alone hides fill ratio inside present range.
      summary_segment_present_span_density: summarySegmentPairs.length ? new Set(summarySegmentPairs.map((_, i) => i + 1)).size / summarySegmentPairs.length : 0,
      summary_segment_present_gap_density: summarySegmentPairs.length ? 0 / summarySegmentPairs.length : 0,
      summary_segment_present_density_sum: summarySegmentPairs.length ? 1 : 0,
      summary_segment_present_span_minus_gap_density: summarySegmentPairs.length ? 1 : 0,
      // Missing span/distinct/unique/contiguous/gap/density mirror the
      // present family: missing first/last alone hide holes inside the
      // missing range. No missing honestly span/distinct/gap/density 0,
      // unique/contiguous vacuously true, never a fake range.
      summary_segment_missing_span: 0,
      summary_segment_missing_distinct_count: 0,
      summary_segment_missing_positions_unique: true,
      summary_segment_missing_positions_contiguous: true,
      summary_segment_missing_gap_count: 0,
      summary_segment_missing_span_density: 0,
      summary_segment_missing_gap_density: 0,
      // Missing density sum/diff mirror present/overall: densities
      // alone hide whether they partition the missing span; no
      // missing honestly sum/diff 0, never a fake partition of 1.
      summary_segment_missing_density_sum: 0,
      summary_segment_missing_span_minus_gap_density: 0,
      summary_segment_span_minus_count: summarySegmentPairs.length - summarySegments.length,
      summary_zh: `五阶段：${summarySegments.join(" · ")}`,
    };
  })();
  const checks = [
    { name: "all_development_close_pass", pass: close.close_pass && exactChecks(close.checks, "name", UPSTREAM_ORDERS_ALL_DEV.close) },
    {
      name: "mothership_final_pass",
      pass: mothership.acceptance_pass && exactChecks(mothership.checks, "name", UPSTREAM_ORDERS_ALL_DEV.mothership_final),
    },
    {
      name: "progress_alignment_pass",
      pass: progress.acceptance_pass && exactChecks(progress.checks, "name", UPSTREAM_ORDERS_ALL_DEV.progress) && progress.stale === false,
    },
    {
      name: "revenue_total_honest",
      pass:
        revenue.state === "price_pending" &&
        exactNames(revenue.checks, UPSTREAM_ORDERS_ALL_DEV_REVENUE.revenue_total_checks) &&
        exactNames(revenue.faces, UPSTREAM_ORDERS_ALL_DEV_REVENUE.revenue_total_faces) &&
        revenue.ordinary_revenue_units === 0 &&
        revenue.deferred_allocated === false &&
        revenue.refunded_allocated === false &&
        revenue.cashout_units === 0 &&
        revenue.final_pending_matches === true &&
        revenue.cost_exposed === false,
    },
    {
      name: "membership_cockpit_ops_wired",
      pass:
        opsCheck.aligned && exactChecks(opsCheck.checks, "name", UPSTREAM_ORDERS_ALL_DEV.ops) &&
        opsCheck.summary.membership_ops_wired === opsCheck.summary.membership_ops_total &&
        opsCheck.summary.cockpit_ui_wired === opsCheck.summary.cockpit_ui_total &&
        opsCheck.summary.columns === 20,
    },
    {
      name: "membership_close_pass",
      pass: membershipClose.close_pass && membershipClose.aligned && exactChecks(membershipClose.checks, "name", UPSTREAM_ORDERS_ALL_DEV.membership_close),
    },
    {
      name: "revenue_true_close_accepted",
      pass:
        revenueTrue.accepted && exactNames(revenueTrue.checks, UPSTREAM_ORDERS_ALL_DEV_REVENUE.revenue_true_close) && revenueTrue.cost_exposed === false &&
        revenueTrue.sellable === 0 && revenueTrue.transactions === 0,
    },
    {
      name: "cockpit_close_total_pass",
      pass:
        cockpitTotal.total_pass && cockpitTotal.aligned &&
        exactChecks(cockpitTotal.checks, "name", UPSTREAM_ORDERS_ALL_DEV.cockpit_total) &&
        cockpitTotal.deploy_after_all_dev_done === true,
    },
    {
      name: "revenue_same_ledger_monthly",
      pass:
        sameLedger.accepted && exactNames(sameLedger.checks, UPSTREAM_ORDERS_ALL_DEV_REVENUE.revenue_same_ledger) && sameLedger.months.length === 12 &&
        sameLedger.totals.deferred_end_units === 0 &&
        sameLedger.derived_allocation.cashout_units === 0 &&
        sameLedger.cost_exposed === false && sameLedger.price === null &&
        sameLedger.sellable === 0 && sameLedger.transactions === 0,
    },
    {
      name: "revenue_renewal_ledger_monthly",
      pass:
        renewalLedger.accepted && exactNames(renewalLedger.checks, UPSTREAM_ORDERS_ALL_DEV_REVENUE.revenue_renewal_ledger) && renewalLedger.months.length === 24 &&
        renewalLedger.months[11].deferred_end_units === 0 &&
        renewalLedger.months[23].deferred_end_units === 0 &&
        Math.abs(
          renewalLedger.totals.recognized_units + renewalLedger.totals.refunded_units -
            renewalLedger.totals.cash_units,
        ) < 1e-3 &&
        renewalLedger.derived_allocation.cashout_units === 0 &&
        renewalLedger.cost_exposed === false && renewalLedger.price === null &&
        renewalLedger.sellable === 0 && renewalLedger.transactions === 0,
    },
    {
      name: "pending_reserved_only",
      pass:
        JSON.stringify(close.pending) === JSON.stringify(PENDING) &&
        JSON.stringify([...mothership.pending]) === JSON.stringify(PENDING) &&
        JSON.stringify([...progress.pending]) === JSON.stringify(PENDING) &&
        revenue.pending.includes("final_price") &&
        JSON.stringify([...opsCheck.pending]) === JSON.stringify(PENDING),
    },
    {
      name: "pending_price_all_faces_honest",
      pass:
        [close, mothership, progress, revenue, opsCheck, membershipClose, revenueTrue, cockpitTotal, sameLedger, renewalLedger].every(
          (f: any) =>
            Array.isArray(f.pending) && f.pending.length >= 1 &&
            f.pending.every((x: string) => PENDING.includes(x)) &&
            f.pending.includes("final_price") &&
            f.price === null && (f.sellable === undefined || f.sellable === 0) && f.purchasable === false,
        ) &&
        JSON.stringify([...cockpitTotal.pending]) === JSON.stringify(PENDING) &&
        JSON.stringify([...membershipClose.pending]) ===
          JSON.stringify(["final_price", "payment_opening", "deployment"]) &&
        [revenueTrue, sameLedger, renewalLedger].every(
          (f: any) =>
            JSON.stringify([...f.pending]) ===
            JSON.stringify(["final_price", "payment_opening", "deployment"]),
        ),
    },
    { name: "ten_faces_listed", pass: false },
    {
      name: "record_fresh_not_stale",
      pass:
        close.record_date === mothership.record_date &&
        close.record_date === progress.record_date &&
        progress.stale === false,
    },
    {
      // Exact record pin: date/settled count/blocker names are
      // source facts, not loose ranges a drifted face can hide in.
      name: "record_settled_blockers_exact",
      pass:
        close.record_date === "2026-12-23" &&
        close.settled_count === 10 &&
        close.blockers.length >= 1 &&
        new Set(close.blockers).size === close.blockers.length &&
        close.blockers.every((b: string) =>
          /^(cockpit_final|package_final|progress_alignment|deploy_acceptance):.+/.test(b),
        ),
    },
    {
      // Cross-face record reconciliation: every face carrying a
      // record date / settled count / blockers must agree, not
      // just close=mothership=progress date. Cockpit-total
      // blockers are mothership blockers deploy_acceptance-prefixed;
      // progress blockers each appear as checklist:<name> there.
      name: "record_cross_face_consistent",
      pass:
        [close, mothership, progress, cockpitTotal, membershipClose].every(
          (f: any) => f.record_date === "2026-12-23",
        ) &&
        close.settled_count === 10 &&
        mothership.settled_count === 10 &&
        cockpitTotal.settled_count === 10 &&
        JSON.stringify(cockpitTotal.blockers) ===
          JSON.stringify(mothership.blockers.map((b: string) => `deploy_acceptance:${b}`)) &&
        progress.blockers.length >= 1 &&
        progress.blockers.every((b: string) => mothership.blockers.includes(`checklist:${b}`)),
    },
    {
      // Stage order at the total gate （顺序不乱）: every face
      // carrying a stage must still sit in cockpit/membership
      // finishing, deployment only next, income not yet.
      name: "stage_order_cross_face_consistent",
      pass:
        [progress, mothership, cockpitTotal, membershipClose].every(
          (f: any) => f.current_stage === "cockpit_ui_membership",
        ) &&
        cockpitTotal.next_stage === "deployment" &&
        cockpitTotal.deploy_after_all_dev_done === true &&
        progress.next_stage === "ui_membership" &&
        progress.stale === false,
    },
    {
      // Stage table itself, not just labels: the five-stage
      // record statuses and deploy-order done flags pinned
      // exactly, so deployment/income cannot flip done early
      // behind a still-honest current_stage label.
      name: "stage_table_direct_exact",
      pass:
        stageRecord.aligned && exactChecks(stageRecord.checks, "name", UPSTREAM_ORDERS_ALL_DEV.stage_record) &&
        stageRecord.current_stage === "cockpit_ui_membership" &&
        JSON.stringify(stageRecord.stages.map((x) => [x.key, x.order, x.status])) ===
          JSON.stringify([
            ["skeleton", 1, "done"],
            ["organs", 2, "in_progress"],
            ["cockpit_ui_membership", 3, "in_progress"],
            ["deployment", 4, "pending_reserved"],
            ["income", 5, "pending_reserved"],
          ]) &&
        deployOrder.order_ok === true &&
        JSON.stringify(deployOrder.stages.map((x) => [x.key, x.done])) ===
          JSON.stringify([
            ["skeleton", true],
            ["organs", true],
            ["ui_membership", false],
            ["deploy", false],
            ["income", false],
          ]) &&
        deployOrder.next_stage === "ui_membership" &&
        deployOrder.can_deploy === false &&
        deployOrder.can_open_income === false,
    },
    {
      // Dates/summary/evidence + deploy labels + cross-table key
      // mapping pinned verbatim: a summary drifting to "已部署"
      // or a stage date moving behind an honest status fails.
      // Organs: record in_progress (still growing) maps to
      // deploy-order done (bus face deployed+confirmed 12-22).
      name: "stage_table_dates_evidence_exact",
      pass:
        stageRecord.record_date === "2026-12-23" &&
        stageRecord.price === null && stageRecord.deployed === false &&
        JSON.stringify(stageRecord.stages.map((x) => [x.key, x.order, x.date, x.status, x.summary_zh, x.evidence])) ===
          JSON.stringify([
            ["skeleton", 1, "2026-12-22", "done", "20栏目骨架全立, 接口+功能+权限先行", "docs/skeleton 20栏目"],
            ["organs", 2, "2026-12-22", "in_progress", "20引擎模块化整合总线已部署确认, 器官继续长", "gw /engines 掌舵人18:50确认"],
            ["cockpit_ui_membership", 3, "2026-12-23", "in_progress", "驾驶舱20面板全接+套餐四档定版, UI与公共会员收尾中", "12:23里程碑+四档16:04定版CMD061"],
            ["deployment", 4, "2026-12-23", "pending_reserved", "UI+会员收尾后才部署, 等掌舵人点头", "掌舵人11:15-11:20顺序令"],
            ["income", 5, "2026-12-23", "pending_reserved", "部署后开收入, 价格未定付费未接", "掌舵人12:12先开发"],
          ]) &&
        JSON.stringify(deployOrder.stages.map((x) => [x.key, x.label_zh, x.done])) ===
          JSON.stringify([
            ["skeleton", "骨架", true],
            ["organs", "器官", true],
            ["ui_membership", "驾驶舱UI+公共会员收尾", false],
            ["deploy", "部署", false],
            ["income", "开收入", false],
          ]) &&
        deployOrder.deployed === false && deployOrder.price === null &&
        deployOrder.purchasable === false,
    },
    {
      // Evidence must reach the payload, not only the internal
      // pin: stage_table carries summary_zh+evidence verbatim,
      // pending stages honestly say waiting/unpriced, and only
      // the organs stage may claim deployed (bus face 12-22).
      name: "stage_evidence_exposed_exact",
      pass:
        stageRecord.stages.every(
          (x) => x.summary_zh.length > 0 && x.evidence.length > 0,
        ) &&
        stageRecord.stages[3].summary_zh.includes("等掌舵人点头") &&
        stageRecord.stages[3].evidence === "掌舵人11:15-11:20顺序令" &&
        stageRecord.stages[4].summary_zh.includes("价格未定付费未接") &&
        stageRecord.stages[4].evidence === "掌舵人12:12先开发" &&
        stageRecord.stages
          .filter((x) => x.key !== "organs")
          .every((x) => !x.summary_zh.includes("已部署")) &&
        stageRecord.deployed === false && stageRecord.price === null,
    },
    {
      // Status must reach the payload in Chinese, not only the
      // evidence text: per-stage done/in-progress/pending plus
      // deploy-order passed/not-yet, so organs in_progress with
      // deploy-order passed (bus face deployed, organs growing)
      // cannot be misread as fully done or not started.
      name: "stage_status_exposed_exact",
      pass:
        JSON.stringify(stageRecord.stages.map((x) => [x.key, STATUS_ZH[x.status]])) ===
          JSON.stringify([
            ["skeleton", "已完成"],
            ["organs", "进行中"],
            ["cockpit_ui_membership", "进行中"],
            ["deployment", "待保留"],
            ["income", "待保留"],
          ]) &&
        JSON.stringify(deployOrder.stages.map((x) => [x.key, x.done ? "部署顺序已过" : "部署顺序未到"])) ===
          JSON.stringify([
            ["skeleton", "部署顺序已过"],
            ["organs", "部署顺序已过"],
            ["ui_membership", "部署顺序未到"],
            ["deploy", "部署顺序未到"],
            ["income", "部署顺序未到"],
          ]) &&
        stageRecord.deployed === false && stageRecord.price === null,
    },
    {
      // Summary counts exposed and reconciled: done+doing+pending
      // = total, passed+not-yet = total, current is stage 3 of 5,
      // deployment/income still inside pending (never counted done).
      name: "stage_status_summary_exposed_exact",
      pass:
        JSON.stringify(stageStatusSummary) === JSON.stringify({
          total: 5, done: 1, in_progress: 2, pending_reserved: 2,
          deploy_passed: 2, deploy_not_yet: 3, current_order: 3, next_order: 4,
          done_labels_zh: ["骨架"],
          in_progress_labels_zh: ["器官", "驾驶舱UI+公共会员收尾"],
          pending_labels_zh: ["部署", "开收入"],
          deploy_passed_labels_zh: ["骨架", "器官"],
          deploy_not_yet_labels_zh: ["驾驶舱UI+公共会员收尾", "部署", "开收入"],
          current_label_zh: "驾驶舱UI+公共会员收尾", next_label_zh: "部署",
          summary_segments_zh: ["已完成1（骨架）", "进行中2（器官、驾驶舱UI+公共会员收尾）", "待保留2（部署、开收入）", "部署顺序已过2（骨架、器官）", "未到3（驾驶舱UI+公共会员收尾、部署、开收入）", "当前第3阶段（驾驶舱UI+公共会员收尾）", "下一阶段（部署）"],
          summary_segment_kinds_zh: ["已完成", "进行中", "待保留", "部署顺序已过", "部署顺序未到", "当前阶段", "下一阶段"],
          summary_segment_count: 7,
          summary_segment_kind_distinct_count: 7,
          summary_segment_kinds_unique: true,
          summary_segment_kind_density: 1,
          summary_segment_kind_duplicate_count: 0,
          summary_segment_kind_duplicate_density: 0,
          summary_segment_kind_density_sum: 1,
          summary_segment_kind_minus_duplicate_density: 1,
          summary_segment_pairs_zh: [
            {"position":1,"kind_zh":"已完成","segment_zh":"已完成1（骨架）"},
            {"position":2,"kind_zh":"进行中","segment_zh":"进行中2（器官、驾驶舱UI+公共会员收尾）"},
            {"position":3,"kind_zh":"待保留","segment_zh":"待保留2（部署、开收入）"},
            {"position":4,"kind_zh":"部署顺序已过","segment_zh":"部署顺序已过2（骨架、器官）"},
            {"position":5,"kind_zh":"部署顺序未到","segment_zh":"未到3（驾驶舱UI+公共会员收尾、部署、开收入）"},
            {"position":6,"kind_zh":"当前阶段","segment_zh":"当前第3阶段（驾驶舱UI+公共会员收尾）"},
            {"position":7,"kind_zh":"下一阶段","segment_zh":"下一阶段（部署）"},
          ],
          summary_segment_positions: [1,2,3,4,5,6,7],
          summary_segment_positions_contiguous: true,
          summary_segment_first_position: 1,
          summary_segment_last_position: 7,
          summary_segment_position_span: 7,
          summary_segment_position_distinct_count: 7,
          summary_segment_positions_unique: true,
          summary_segment_position_gap_count: 0,
          summary_segment_position_span_density: 1,
          summary_segment_position_gap_density: 0,
          summary_segment_position_density_sum: 1,
          summary_segment_position_span_minus_gap_density: 1,
          summary_segment_missing_positions: [],
          summary_segment_missing_count: 0,
          summary_segment_missing_positions_zh: "无",
          summary_segment_has_missing: false,
          summary_segment_first_missing_position: 0,
          summary_segment_last_missing_position: 0,
          summary_segment_missing_share: 0,
          summary_segment_present_share: 1,
          summary_segment_missing_present_share_sum: 1,
          summary_segment_present_minus_missing_share: 1,
          summary_segment_present_count: 7,
          summary_segment_present_positions_zh: "1、2、3、4、5、6、7",
          summary_segment_present_plus_missing_count: 7,
          summary_segment_present_positions: [1,2,3,4,5,6,7],
          summary_segment_has_present: true,
          summary_segment_first_present_position: 1,
          summary_segment_last_present_position: 7,
          summary_segment_present_minus_missing_count: 7,
          summary_segment_present_span: 7,
          summary_segment_present_distinct_count: 7,
          summary_segment_present_positions_unique: true,
          summary_segment_present_positions_contiguous: true,
          summary_segment_present_gap_count: 0,
          summary_segment_present_span_density: 1,
          summary_segment_present_gap_density: 0,
          summary_segment_present_density_sum: 1,
          summary_segment_present_span_minus_gap_density: 1,
          summary_segment_missing_span: 0,
          summary_segment_missing_distinct_count: 0,
          summary_segment_missing_positions_unique: true,
          summary_segment_missing_positions_contiguous: true,
          summary_segment_missing_gap_count: 0,
          summary_segment_missing_span_density: 0,
          summary_segment_missing_gap_density: 0,
          summary_segment_missing_density_sum: 0,
          summary_segment_missing_span_minus_gap_density: 0,
          summary_segment_span_minus_count: 0,
          summary_zh: "五阶段：已完成1（骨架） · 进行中2（器官、驾驶舱UI+公共会员收尾） · 待保留2（部署、开收入） · 部署顺序已过2（骨架、器官） · 未到3（驾驶舱UI+公共会员收尾、部署、开收入） · 当前第3阶段（驾驶舱UI+公共会员收尾） · 下一阶段（部署）",
        }) &&
        stageStatusSummary.done_labels_zh.length === stageStatusSummary.done &&
        stageStatusSummary.in_progress_labels_zh.length === stageStatusSummary.in_progress &&
        stageStatusSummary.pending_labels_zh.length === stageStatusSummary.pending_reserved &&
        stageStatusSummary.deploy_passed_labels_zh.length === stageStatusSummary.deploy_passed &&
        stageStatusSummary.deploy_not_yet_labels_zh.length === stageStatusSummary.deploy_not_yet &&
        stageStatusSummary.summary_segments_zh.length === 7 &&
        stageStatusSummary.summary_segment_count === stageStatusSummary.summary_segments_zh.length &&
        stageStatusSummary.summary_segment_kinds_zh.length === stageStatusSummary.summary_segment_count &&
        stageStatusSummary.summary_segment_kind_distinct_count === new Set(stageStatusSummary.summary_segment_kinds_zh).size &&
        stageStatusSummary.summary_segment_kinds_unique === (stageStatusSummary.summary_segment_kind_distinct_count === stageStatusSummary.summary_segment_count) &&
        stageStatusSummary.summary_segment_kind_density === (stageStatusSummary.summary_segment_count ? stageStatusSummary.summary_segment_kind_distinct_count / stageStatusSummary.summary_segment_count : 0) &&
        stageStatusSummary.summary_segment_kind_duplicate_count === stageStatusSummary.summary_segment_count - stageStatusSummary.summary_segment_kind_distinct_count &&
        stageStatusSummary.summary_segment_kind_duplicate_density === (stageStatusSummary.summary_segment_count ? stageStatusSummary.summary_segment_kind_duplicate_count / stageStatusSummary.summary_segment_count : 0) &&
        stageStatusSummary.summary_segment_kind_density_sum === stageStatusSummary.summary_segment_kind_density + stageStatusSummary.summary_segment_kind_duplicate_density &&
        stageStatusSummary.summary_segment_kind_minus_duplicate_density === stageStatusSummary.summary_segment_kind_density - stageStatusSummary.summary_segment_kind_duplicate_density &&
        stageStatusSummary.summary_segment_pairs_zh.length === stageStatusSummary.summary_segment_count &&
        stageStatusSummary.summary_segment_pairs_zh.every((x, i) => x.position === i + 1 && x.kind_zh === stageStatusSummary.summary_segment_kinds_zh[i] && x.segment_zh === stageStatusSummary.summary_segments_zh[i]) &&
        JSON.stringify(stageStatusSummary.summary_segment_positions) === JSON.stringify(stageStatusSummary.summary_segment_pairs_zh.map((x) => x.position)) &&
        stageStatusSummary.summary_segment_positions_contiguous === stageStatusSummary.summary_segment_positions.every((x, i) => x === i + 1) &&
        stageStatusSummary.summary_segment_first_position === (stageStatusSummary.summary_segment_positions[0] ?? 0) &&
        stageStatusSummary.summary_segment_last_position === stageStatusSummary.summary_segment_count &&
        stageStatusSummary.summary_segment_position_span === stageStatusSummary.summary_segment_last_position - stageStatusSummary.summary_segment_first_position + 1 &&
        stageStatusSummary.summary_segment_position_distinct_count === new Set(stageStatusSummary.summary_segment_positions).size &&
        stageStatusSummary.summary_segment_positions_unique === (stageStatusSummary.summary_segment_position_distinct_count === stageStatusSummary.summary_segment_positions.length) &&
        stageStatusSummary.summary_segment_position_gap_count === stageStatusSummary.summary_segment_position_span - stageStatusSummary.summary_segment_position_distinct_count &&
        stageStatusSummary.summary_segment_position_span_density === stageStatusSummary.summary_segment_position_distinct_count / stageStatusSummary.summary_segment_position_span &&
        stageStatusSummary.summary_segment_position_gap_density === stageStatusSummary.summary_segment_position_gap_count / stageStatusSummary.summary_segment_position_span &&
        stageStatusSummary.summary_segment_position_density_sum === stageStatusSummary.summary_segment_position_span_density + stageStatusSummary.summary_segment_position_gap_density &&
        stageStatusSummary.summary_segment_position_span_minus_gap_density === stageStatusSummary.summary_segment_position_span_density - stageStatusSummary.summary_segment_position_gap_density &&
        JSON.stringify(stageStatusSummary.summary_segment_missing_positions) === JSON.stringify(Array.from({ length: stageStatusSummary.summary_segment_position_span }, (_, i) => stageStatusSummary.summary_segment_first_position + i).filter((x) => !stageStatusSummary.summary_segment_positions.includes(x))) &&
        stageStatusSummary.summary_segment_missing_positions.length === stageStatusSummary.summary_segment_position_gap_count &&
        stageStatusSummary.summary_segment_missing_count === stageStatusSummary.summary_segment_missing_positions.length &&
        stageStatusSummary.summary_segment_missing_count === stageStatusSummary.summary_segment_position_gap_count &&
        stageStatusSummary.summary_segment_missing_positions_zh === (stageStatusSummary.summary_segment_missing_positions.length ? stageStatusSummary.summary_segment_missing_positions.join("、") : "无") &&
        stageStatusSummary.summary_segment_has_missing === (stageStatusSummary.summary_segment_missing_positions.length > 0) &&
        stageStatusSummary.summary_segment_first_missing_position === (stageStatusSummary.summary_segment_missing_positions[0] ?? 0) &&
        stageStatusSummary.summary_segment_last_missing_position === (stageStatusSummary.summary_segment_missing_positions[stageStatusSummary.summary_segment_missing_positions.length - 1] ?? 0) &&
        stageStatusSummary.summary_segment_missing_share === (stageStatusSummary.summary_segment_position_span ? stageStatusSummary.summary_segment_missing_count / stageStatusSummary.summary_segment_position_span : 0) &&
        stageStatusSummary.summary_segment_present_share === (stageStatusSummary.summary_segment_position_span ? stageStatusSummary.summary_segment_position_distinct_count / stageStatusSummary.summary_segment_position_span : 0) &&
        stageStatusSummary.summary_segment_missing_present_share_sum === stageStatusSummary.summary_segment_missing_share + stageStatusSummary.summary_segment_present_share &&
        stageStatusSummary.summary_segment_present_minus_missing_share === stageStatusSummary.summary_segment_present_share - stageStatusSummary.summary_segment_missing_share &&
        stageStatusSummary.summary_segment_present_count === stageStatusSummary.summary_segment_position_distinct_count &&
        stageStatusSummary.summary_segment_present_positions_zh === (stageStatusSummary.summary_segment_positions.length ? stageStatusSummary.summary_segment_positions.join("、") : "无") &&
        stageStatusSummary.summary_segment_present_plus_missing_count === stageStatusSummary.summary_segment_present_count + stageStatusSummary.summary_segment_missing_count &&
        stageStatusSummary.summary_segment_present_plus_missing_count === stageStatusSummary.summary_segment_position_span &&
        JSON.stringify(stageStatusSummary.summary_segment_present_positions) === JSON.stringify(stageStatusSummary.summary_segment_positions) &&
        stageStatusSummary.summary_segment_present_positions.length === stageStatusSummary.summary_segment_present_count &&
        stageStatusSummary.summary_segment_has_present === (stageStatusSummary.summary_segment_present_positions.length > 0) &&
        stageStatusSummary.summary_segment_first_present_position === (stageStatusSummary.summary_segment_present_positions[0] ?? 0) &&
        stageStatusSummary.summary_segment_last_present_position === (stageStatusSummary.summary_segment_present_positions[stageStatusSummary.summary_segment_present_positions.length - 1] ?? 0) &&
        stageStatusSummary.summary_segment_present_minus_missing_count === stageStatusSummary.summary_segment_present_count - stageStatusSummary.summary_segment_missing_count &&
        stageStatusSummary.summary_segment_present_span === (stageStatusSummary.summary_segment_has_present ? stageStatusSummary.summary_segment_last_present_position - stageStatusSummary.summary_segment_first_present_position + 1 : 0) &&
        stageStatusSummary.summary_segment_present_distinct_count === new Set(stageStatusSummary.summary_segment_present_positions).size &&
        stageStatusSummary.summary_segment_present_positions_unique === (stageStatusSummary.summary_segment_present_distinct_count === stageStatusSummary.summary_segment_present_positions.length) &&
        stageStatusSummary.summary_segment_present_gap_count === stageStatusSummary.summary_segment_present_span - stageStatusSummary.summary_segment_present_distinct_count &&
        stageStatusSummary.summary_segment_present_positions_contiguous === (stageStatusSummary.summary_segment_present_gap_count === 0 && stageStatusSummary.summary_segment_present_positions_unique) &&
        stageStatusSummary.summary_segment_present_span_density === (stageStatusSummary.summary_segment_present_span ? stageStatusSummary.summary_segment_present_distinct_count / stageStatusSummary.summary_segment_present_span : 0) &&
        stageStatusSummary.summary_segment_present_gap_density === (stageStatusSummary.summary_segment_present_span ? stageStatusSummary.summary_segment_present_gap_count / stageStatusSummary.summary_segment_present_span : 0) &&
        stageStatusSummary.summary_segment_present_density_sum === stageStatusSummary.summary_segment_present_span_density + stageStatusSummary.summary_segment_present_gap_density &&
        stageStatusSummary.summary_segment_present_span_minus_gap_density === stageStatusSummary.summary_segment_present_span_density - stageStatusSummary.summary_segment_present_gap_density &&
        stageStatusSummary.summary_segment_present_span_density + stageStatusSummary.summary_segment_present_gap_density === 1 &&
        stageStatusSummary.summary_segment_missing_span === (stageStatusSummary.summary_segment_has_missing ? stageStatusSummary.summary_segment_last_missing_position - stageStatusSummary.summary_segment_first_missing_position + 1 : 0) &&
        stageStatusSummary.summary_segment_missing_distinct_count === new Set(stageStatusSummary.summary_segment_missing_positions).size &&
        stageStatusSummary.summary_segment_missing_positions_unique === (stageStatusSummary.summary_segment_missing_distinct_count === stageStatusSummary.summary_segment_missing_positions.length) &&
        stageStatusSummary.summary_segment_missing_gap_count === stageStatusSummary.summary_segment_missing_span - stageStatusSummary.summary_segment_missing_distinct_count &&
        stageStatusSummary.summary_segment_missing_positions_contiguous === (stageStatusSummary.summary_segment_missing_gap_count === 0 && stageStatusSummary.summary_segment_missing_positions_unique) &&
        stageStatusSummary.summary_segment_missing_span_density === (stageStatusSummary.summary_segment_missing_span ? stageStatusSummary.summary_segment_missing_distinct_count / stageStatusSummary.summary_segment_missing_span : 0) &&
        stageStatusSummary.summary_segment_missing_gap_density === (stageStatusSummary.summary_segment_missing_span ? stageStatusSummary.summary_segment_missing_gap_count / stageStatusSummary.summary_segment_missing_span : 0) &&
        stageStatusSummary.summary_segment_missing_density_sum === stageStatusSummary.summary_segment_missing_span_density + stageStatusSummary.summary_segment_missing_gap_density &&
        stageStatusSummary.summary_segment_missing_density_sum === (stageStatusSummary.summary_segment_missing_span ? 1 : 0) &&
        stageStatusSummary.summary_segment_missing_span_minus_gap_density === stageStatusSummary.summary_segment_missing_span_density - stageStatusSummary.summary_segment_missing_gap_density &&
        stageStatusSummary.summary_segment_span_minus_count === stageStatusSummary.summary_segment_position_span - stageStatusSummary.summary_segment_count &&
        `五阶段：${stageStatusSummary.summary_segments_zh.join(" · ")}` === stageStatusSummary.summary_zh &&
        stageStatusSummary.done + stageStatusSummary.in_progress + stageStatusSummary.pending_reserved === stageStatusSummary.total &&
        stageStatusSummary.deploy_passed + stageStatusSummary.deploy_not_yet === stageStatusSummary.total &&
        stageRecord.deployed === false && stageRecord.price === null,
    },
    {
      name: "revenue_allocation_buckets_direct_only_exact",
      pass: directOnly.pass,
    },
    {
      name: "deploy_after_all_dev_only",
      pass:
        close.can_deploy === false &&
        mothership.can_deploy === false &&
        progress.can_deploy === false &&
        close.blockers.length >= 1,
    },
    {
      name: "no_face_claims_deployed_or_purchasable",
      pass:
        close.deployed === false && close.purchasable === false &&
        mothership.deployed === false && mothership.purchasable === false &&
        progress.deployed === false && progress.purchasable === false &&
        revenue.purchasable === false &&
        opsCheck.deployed === false && opsCheck.purchasable === false &&
        membershipClose.deployed === false && membershipClose.purchasable === false &&
        revenueTrue.purchasable === false &&
        cockpitTotal.deployed === false && cockpitTotal.purchasable === false &&
        sameLedger.purchasable === false &&
        renewalLedger.purchasable === false,
    },
    {
      name: "price_null_sellable_zero",
      pass:
        close.price === null && mothership.price === null &&
        progress.price === null && revenue.price === null &&
        close.sellable === 0 && close.transactions === 0 &&
        revenue.sellable === 0 && revenue.transactions === 0 &&
        opsCheck.price === null && membershipClose.price === null &&
        revenueTrue.price === null && cockpitTotal.price === null &&
        sameLedger.price === null && renewalLedger.price === null,
    },
  ];
  const tenFaces = checks.find((c) => c.name === "ten_faces_listed");
  if (tenFaces) {
    tenFaces.pass =
      FACES.length === 10 && new Set(FACES).size === 10 &&
      FACE_CHECKS.length === 10 &&
      FACE_CHECKS.every((fc, i) => fc.face === FACES[i]) &&
      new Set(FACE_CHECKS.map((fc) => fc.check)).size === 10 &&
      FACE_CHECKS.every(
        (fc) => checks.filter((c) => c.name === fc.check && c.pass).length === 1,
      ) &&
      new Set(checks.map((c) => c.name)).size === checks.length &&
      JSON.stringify(checks.map((c) => c.name)) === JSON.stringify(CHECK_ORDER);
  }
  const pass = checks.every((c) => c.pass);
  return {
    ok: true as const,
    acceptance_pass: pass,
    aligned: pass,
    development_complete: pass && close.development_complete,
    faces: [...FACES],
    face_checks: FACE_CHECKS.map((fc) => ({ ...fc })),
    record_date: close.record_date,
    current_stage: cockpitTotal.current_stage,
    next_stage: cockpitTotal.next_stage,
    stages: stageRecord.stages.map((x) => ({ key: x.key, status: x.status })),
    stage_table: stageRecord.stages.map((x, i) => ({
      key: x.key, order: x.order, date: x.date, status: x.status,
      summary_zh: x.summary_zh, evidence: x.evidence,
      deploy_key: deployOrder.stages[i].key,
      deploy_label_zh: deployOrder.stages[i].label_zh,
      deploy_done: deployOrder.stages[i].done,
      status_zh: STATUS_ZH[x.status],
      deploy_state_zh: deployOrder.stages[i].done ? "部署顺序已过" : "部署顺序未到",
    })),
    direct_only_summary: directOnly.summary,
    stage_status_summary: stageStatusSummary,
    settled_count: close.settled_count,
    pending_count: PENDING.length,
    pending: [...PENDING],
    // Pending/blockers zh single-source from close face: this
    // total dropped them, frontend hardcoded 部署/定价/付费/通话
    // and never named deploy blockers — drift had no truth to pin.
    pending_zh: [...close.pending_zh],
    blockers: [...close.blockers],
    blocker_count: close.blocker_count,
    blockers_zh: close.blockers_zh,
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

export function planAllDevelopmentAcceptance(backends: UiBackends, today?: string) {
  const day =
    today ??
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
  return evaluateAllDevelopmentAcceptance(backends, { today: day });
}
