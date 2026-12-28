// Membership auto-tier lifecycle (掌舵人 2026-12-23 16:19):
// registering auto-assigns the free tier + free repo, a verified
// payment auto-upgrades tier/quota/switches, refund/expire auto-
// downgrades to free readonly+export with data kept. Derived
// inside the payment system: money flows in payment, entitlement
// lands here, bus only verifies tickets. Plan-only face — no
// real repo/payment/charge happens here; price=null,
// purchasable=false until payment opening is approved.
// Quotas/features derive from package-four-tier single truth.
import { planPackageFourTier, type PackageFourTierName } from "./package-four-tier-core";
import { planRepoProvision } from "./user-repo-provision-core";

const ORDER: PackageFourTierName[] = ["free", "entry", "medium", "advanced"];

function tierFace(name: PackageFourTierName) {
  const t = planPackageFourTier().tiers.find((x) => x.tier === name)!;
  return t;
}

export type AutoTierEvent =
  | "register" | "payment_succeeded" | "renew" | "downgrade" | "refund" | "expire";

export function planAutoTier(input: {
  event: AutoTierEvent;
  userId: unknown;
  currentTier?: unknown;
  targetTier?: unknown;
  paymentVerified?: unknown;
  orderRef?: unknown;
  currentExpiresAt?: unknown;
  termMonths?: unknown;
  now?: unknown;
  reminderDays?: unknown;
  graceDays?: unknown;
}) {
  // Exact input shape (same gate flexible pricing has): ghost
  // keys beside the declared fields — sellable/purchasable/price
  // on a register/upgrade/refund — were silently swallowed, so
  // the caller believed opening sale took effect while this core
  // only ever plans price=null. Declared keys only (undefined-
  // valued optionals included); anything else fails closed.
  const DECLARED_KEYS = ["event", "userId", "currentTier", "targetTier",
    "paymentVerified", "orderRef", "currentExpiresAt", "termMonths",
    "now", "reminderDays", "graceDays"];
  if (!input || typeof input !== "object" || Array.isArray(input))
    return { ok: false as const, reason: "unexpected_input_keys" };
  // Own-enumerable snapshot, read once: Object.keys alone let
  // prototype-inherited declared fields impersonate the exact
  // shape (Object.create({event:"register",...}) planned a
  // register nobody declared), hid non-enumerable/symbol ghost
  // keys, and every later input.* read re-invoked caller
  // getters — a throwing getter crashed this fail-closed core
  // and a flipping getter could pass one gate as one event and
  // plan as another. Producer shape is plain JSON: own,
  // enumerable, declared keys only, snapshotted once.
  const ownNames = Object.getOwnPropertyNames(input);
  if (Object.getOwnPropertySymbols(input).length > 0 ||
      ownNames.some((k) => !DECLARED_KEYS.includes(k) ||
        !Object.getOwnPropertyDescriptor(input, k)?.enumerable))
    return { ok: false as const, reason: "unexpected_input_keys" };
  const snap: Record<string, unknown> = Object.create(null);
  try {
    for (const k of ownNames) snap[k] = (input as Record<string, unknown>)[k];
  } catch {
    return { ok: false as const, reason: "input_unreadable" };
  }
  input = snap as typeof input;
  const isTier = (v: unknown): v is PackageFourTierName =>
    typeof v === "string" && (ORDER as string[]).includes(v);

  let next: PackageFourTierName;
  let readonly = false;
  let lifecycle_action: string;
  // Lifecycle dates: renewal extends expiry by a four-term length
  // (1/3/6/12 months, 掌舵人时效四档); paid downgrade is pending
  // until current expiry. Bad date/term fails closed.
  const TERM_MONTHS = [1, 3, 6, 12];
  let term_months: number | null = null;
  let previous_expires_at: string | null = null;
  let new_expires_at: string | null = null;
  let effective_at: string | null = null;
  let pending_tier: PackageFourTierName | null = null;
  let renewal_base_at: string | null = null;
  let was_lapsed = false;
  let now_at: string | null = null;
  // Renewal date output derived in-core so callers never
  // recompute (and drift on month-end clamping): paid date,
  // whole extension days, whole days from payment to new
  // expiry, whole lapsed days. Undated/non-renew: honest null.
  let renewal_paid_at: string | null = null;
  let renewal_extension_days: number | null = null;
  let expiry_days_from_now: number | null = null;
  let lapsed_days: number | null = null;
  // Reminder/grace dates derived from new expiry so callers
  // never recompute; day counts configurable (defaults only,
  // never hardcoded policy), invalid config fails closed.
  let expiry_reminder_at: string | null = null;
  let expiry_reminder_due_now: boolean | null = null;
  // Actual lead after clamping (configured 90d on a 1-month
  // term really leads by the term length) — callers reading
  // reminder_days alone would misjudge it. Undated: null.
  let expiry_reminder_lead_days: number | null = null;
  // Upgrade expiry audit: when a longer already-paid term is
  // honoured the paid upgrade leaves expiry unchanged — name
  // it, with remaining/added whole days reconciling to
  // expiry_days_from_now, so callers never read it as a failed
  // upgrade or recompute the split and drift. Undated or
  // non-upgrade: honest null.
  let previous_term_honoured: boolean | null = null;
  let previous_remaining_days: number | null = null;
  let upgrade_added_days: number | null = null;
  // Paid upgrade term in whole days (month lengths and
  // month-end clamping vary — callers must not recompute)
  // and how much of it overlaps the already-paid remaining
  // term: added + overlap = paid term days, so a fully
  // overlapped paid term is auditable, never silently
  // charged as if it extended expiry. Undated: null.
  let upgrade_term_days: number | null = null;
  let upgrade_overlap_days: number | null = null;
  // Overlap share of the paid term (round4, added share is the
  // exact complement so the pair sums to 1) plus fully-
  // overlapped naming: overlap days alone left consumers to
  // divide and judge whether a paid term added nothing at
  // all — the honoured summary hid a fully overlapped term.
  // Undated/non-upgrade: honest null.
  let upgrade_overlap_share: number | null = null;
  let upgrade_added_share: number | null = null;
  let upgrade_fully_overlapped: boolean | null = null;
  let upgrade_overlap_zh: string | null = null;
  let grace_ends_at: string | null = null;
  let reminder_days: number | null = null;
  let grace_days: number | null = null;
  const wholeDays = (a: string, b: string) =>
    Math.floor((new Date(b).getTime() - new Date(a).getTime()) / 86400000);
  // Reminder window may exceed the term (admin-set 90d on a
  // 1-month upgrade): a reminder date before payment is in
  // the past and would never fire — clamp to payment date
  // and flag due-now so callers remind immediately.
  const deriveReminderGrace = (newExpiry: string, paidAt: string) => {
    const shift = (iso: string, days: number) =>
      new Date(new Date(iso).getTime() + days * 86400000).toISOString();
    const raw = shift(newExpiry, -reminder_days!);
    expiry_reminder_due_now = raw <= paidAt;
    expiry_reminder_at = expiry_reminder_due_now ? paidAt : raw;
    expiry_reminder_lead_days = wholeDays(expiry_reminder_at, newExpiry);
    grace_ends_at = shift(newExpiry, grace_days!);
  };
  const parseIso = (v: unknown): Date | null => {
    // Strict ISO only: loose formats / impossible dates (Feb 30)
    // must fail closed, never silently normalize to another day.
    if (typeof v !== "string") return null;
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/.exec(v);
    if (!m) return null;
    const [y, mo, da, h, mi, se] = m.slice(1, 7).map(Number);
    const days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    if (mo < 1 || mo > 12 || da < 1 || da > days || h > 23 || mi > 59 || se > 59) return null;
    // Plausible membership window only: year 9999 + a term
    // overflows to a 6-digit year our own parser rejects, and
    // pre-2000 dates are never a live entitlement.
    if (y < 2000 || y > 2100) return null;
    // Real timezone offsets cap at +/-14:00; JS Date happily
    // accepts +23:59, shifting expiry by almost a day.
    if (m[8] !== "Z") {
      const oh = Number(m[8].slice(1, 3)), om = Number(m[8].slice(4, 6));
      if (oh > 14 || om > 59 || (oh === 14 && om !== 0)) return null;
    }
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
  };
  const addMonths = (d: Date, months: number): string => {
    const day = d.getUTCDate();
    const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1,
      d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds(), d.getUTCMilliseconds()));
    const lastDay = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
    t.setUTCDate(Math.min(day, lastDay));
    return t.toISOString();
  };
  // JSON null is absence for dates/term/day-config, same rule
  // the pricing wrapper and the stray-field gates below apply:
  // direct core callers sending null were rejected as invalid
  // dates/term while the wrapper accepted the same payload.
  // One null beside one real date stays a half pair and fails
  // closed in the event branches below.
  if (input.currentExpiresAt !== undefined && input.currentExpiresAt !== null) {
    const d = parseIso(input.currentExpiresAt);
    if (!d) return { ok: false as const, reason: "invalid_expiry" };
    previous_expires_at = d.toISOString();
  }
  if (input.now !== undefined && input.now !== null) {
    const d = parseIso(input.now);
    if (!d) return { ok: false as const, reason: "invalid_now" };
    now_at = d.toISOString();
  }
  if (input.termMonths !== undefined && input.termMonths !== null) {
    if (typeof input.termMonths !== "number" || !TERM_MONTHS.includes(input.termMonths))
      return { ok: false as const, reason: "invalid_term" };
    term_months = input.termMonths;
  }
  // Term only belongs to renew/upgrade; stray term/dates on
  // other events were silently echoed as if they applied.
  const dayConfig = (v: unknown, dflt: number): number | null =>
    v === undefined || v === null ? dflt
    : typeof v === "number" && Number.isSafeInteger(v) && v >= 0 && v <= 90 ? v : null;
  // Reminder/grace belong to any dated paid term (renew or
  // upgrade): an upgrade expiry with no reminder/grace left
  // the payer unreminded at term end.
  if (input.event === "renew" || input.event === "payment_succeeded") {
    reminder_days = dayConfig(input.reminderDays, 7);
    grace_days = dayConfig(input.graceDays, 7);
    if (reminder_days === null || grace_days === null)
      return { ok: false as const, reason: "invalid_day_config" };
  } else if ((input.reminderDays !== undefined && input.reminderDays !== null) ||
             (input.graceDays !== undefined && input.graceDays !== null)) {
    return { ok: false as const, reason: "unexpected_day_config" };
  }
  // Order ref is the audit link to the money event: malformed
  // refs (empty/padded/control/oversized/non-string) were echoed
  // verbatim or silently nulled, and stray refs on non-money
  // events read as if a payment backed them. JSON null is
  // absence, same as the date fields. Refund keeps its linkage
  // to the refunded order.
  // paymentVerified only belongs to money-in events: a stray
  // verified flag on register/downgrade/refund/expire was
  // silently swallowed, reading as if a payment backed a
  // non-money move (same class as stray orderRef). JSON null
  // is absence.
  if (input.paymentVerified !== undefined && input.paymentVerified !== null &&
      input.event !== "payment_succeeded" && input.event !== "renew")
    return { ok: false as const, reason: "unexpected_payment_verified" };
  // Tier fields only belong to moves between tiers: register
  // auto-assigns free and refund/expire always land on free,
  // so a stray current/target tier there was silently
  // swallowed — targetTier=advanced on register read as an
  // advanced assignment, targetTier=medium on refund as a
  // downgrade-to-medium, neither ever ran. JSON null is
  // absence, same as the other stray-field gates.
  const hasTierField = (v: unknown) => v !== undefined && v !== null;
  if ((input.event === "register" &&
        (hasTierField(input.currentTier) || hasTierField(input.targetTier))) ||
      ((input.event === "refund" || input.event === "expire") &&
        hasTierField(input.targetTier)))
    return { ok: false as const, reason: "unexpected_tier_fields" };
  let order_ref: string | null = null;
  if (input.orderRef !== undefined && input.orderRef !== null) {
    if (input.event !== "payment_succeeded" && input.event !== "renew" && input.event !== "refund")
      return { ok: false as const, reason: "unexpected_order_ref" };
    if (typeof input.orderRef !== "string" || input.orderRef.length > 128 ||
        !/^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(input.orderRef))
      return { ok: false as const, reason: "invalid_order_ref" };
    order_ref = input.orderRef;
  }
  if (term_months !== null && input.event !== "renew" && input.event !== "payment_succeeded")
    return { ok: false as const, reason: "unexpected_term" };
  if (input.event === "register" && (previous_expires_at !== null || now_at !== null))
    return { ok: false as const, reason: "unexpected_dates" };
  if (input.event === "register") {
    next = "free";
    lifecycle_action = "register_assign_free";
  } else if (input.event === "renew") {
    // Renewal is a verified payment for the SAME paid tier:
    // it extends the term, never changes tier/quota/switches.
    if (input.paymentVerified !== true) return { ok: false as const, reason: "payment_not_verified" };
    if (!isTier(input.currentTier) || !isTier(input.targetTier))
      return { ok: false as const, reason: "unknown_tier" };
    if (input.currentTier === "free" || input.targetTier !== input.currentTier)
      return { ok: false as const, reason: "not_a_renewal" };
    // Half a date pair silently produced no new expiry — reject.
    if ((previous_expires_at === null) !== (term_months === null))
      return { ok: false as const, reason: "incomplete_renewal_dates" };
    // Dated renewal without now cannot tell lapsed from active:
    // extending a stale expiry can leave a payer still expired.
    // Now alone is the same half pair reversed: silently ignored,
    // no new expiry derived. The pricing wrapper already rejects
    // half pairs; direct core consumers must fail closed too.
    if ((previous_expires_at !== null) !== (now_at !== null))
      return { ok: false as const, reason: "incomplete_renewal_dates" };
    next = input.currentTier;
    lifecycle_action = "renew_extend";
    if (previous_expires_at && term_months) {
      // Lapsed renewal extends from payment date, never leaves
      // a paying user already expired.
      was_lapsed = now_at !== null && previous_expires_at < now_at;
      renewal_base_at = was_lapsed ? now_at : previous_expires_at;
      new_expires_at = addMonths(new Date(renewal_base_at!), term_months);
      renewal_paid_at = now_at;
      renewal_extension_days = wholeDays(renewal_base_at!, new_expires_at);
      expiry_days_from_now = wholeDays(now_at!, new_expires_at);
      lapsed_days = was_lapsed ? wholeDays(previous_expires_at, now_at!) : 0;
      deriveReminderGrace(new_expires_at, now_at!);
    }
  } else if (input.event === "downgrade") {
    // Paid downgrade takes effect at term end (already-paid
    // term is honoured); data kept, free target goes readonly.
    if (!isTier(input.currentTier) || !isTier(input.targetTier))
      return { ok: false as const, reason: "unknown_tier" };
    if (ORDER.indexOf(input.targetTier) >= ORDER.indexOf(input.currentTier))
      return { ok: false as const, reason: "not_a_downgrade" };
    // Dated downgrade without now cannot tell pending from
    // already-past-expiry (backdated effective_at); now alone
    // cannot schedule the effective date either.
    if ((previous_expires_at !== null) !== (now_at !== null))
      return { ok: false as const, reason: "incomplete_downgrade_dates" };
    next = input.targetTier;
    readonly = next === "free";
    lifecycle_action = "downgrade_at_term_end";
    pending_tier = input.targetTier;
    // Already past expiry: downgrade is effective now, not in
    // the past (pending-forever / backdated entitlement).
    effective_at = previous_expires_at && now_at && previous_expires_at < now_at
      ? now_at : previous_expires_at;
  } else if (input.event === "payment_succeeded") {
    // Unverified money never opens switches (fail-closed).
    if (input.paymentVerified !== true) return { ok: false as const, reason: "payment_not_verified" };
    if (!isTier(input.currentTier) || !isTier(input.targetTier))
      return { ok: false as const, reason: "unknown_tier" };
    if (ORDER.indexOf(input.targetTier) <= ORDER.indexOf(input.currentTier))
      return { ok: false as const, reason: "not_an_upgrade" };
    if ((now_at === null) !== (term_months === null))
      return { ok: false as const, reason: "incomplete_upgrade_dates" };
    // A stale expiry alone was silently ignored: the remaining
    // paid term must be honoured against a dated upgrade.
    if (previous_expires_at !== null && now_at === null)
      return { ok: false as const, reason: "incomplete_upgrade_dates" };
    next = input.targetTier;
    lifecycle_action = "upgrade_on_payment";
    if (now_at && term_months) {
      effective_at = now_at;
      const fromNow = addMonths(new Date(now_at), term_months);
      // Upgrade never shrinks the remaining already-paid term.
      new_expires_at = previous_expires_at && previous_expires_at >= fromNow
        ? previous_expires_at : fromNow;
      // Whole days to expiry derived like renewal, so the
      // reminder lead reconciles (from-now + lead = expiry
      // days) even when a longer paid term is honoured —
      // schedulers must not recompute it and drift.
      expiry_days_from_now = wholeDays(now_at, new_expires_at);
      // Equality is honoured too: previous expiry exactly at
      // now+term leaves expiry unchanged with 0 added days —
      // naming it anything else reads as a failed upgrade.
      previous_term_honoured = !!(previous_expires_at && previous_expires_at >= fromNow);
      previous_remaining_days = previous_expires_at
        ? Math.max(0, wholeDays(now_at, previous_expires_at)) : 0;
      upgrade_added_days = expiry_days_from_now - previous_remaining_days;
      upgrade_term_days = wholeDays(now_at, fromNow);
      upgrade_overlap_days = upgrade_term_days - upgrade_added_days;
      upgrade_overlap_share = Math.round((upgrade_overlap_days / upgrade_term_days) * 10000) / 10000;
      upgrade_added_share = Math.round((1 - upgrade_overlap_share) * 10000) / 10000;
      upgrade_fully_overlapped = upgrade_overlap_days === upgrade_term_days;
      upgrade_overlap_zh = upgrade_fully_overlapped ? "新时效全重叠"
        : upgrade_overlap_days > 0 ? "新时效部分重叠" : "新时效无重叠";
      deriveReminderGrace(new_expires_at, now_at);
    }
  } else if (input.event === "refund" || input.event === "expire") {
    if (!isTier(input.currentTier) || input.currentTier === "free")
      return { ok: false as const, reason: "nothing_to_downgrade" };
    // Dated expire without now cannot prove the term ended:
    // never downgrade a possibly-still-paid user early. Now
    // alone proves nothing about the old expiry either.
    if (input.event === "expire" &&
        (previous_expires_at !== null) !== (now_at !== null))
      return { ok: false as const, reason: "incomplete_expire_dates" };
    // Refund is immediate, but half a date pair proves nothing
    // about the term being refunded — same fail-closed rule
    // the pricing wrapper applies; complete pair or none passes.
    if (input.event === "refund" &&
        (previous_expires_at !== null) !== (now_at !== null))
      return { ok: false as const, reason: "incomplete_refund_dates" };
    if (input.event === "expire" && previous_expires_at && now_at && now_at < previous_expires_at)
      return { ok: false as const, reason: "not_yet_expired" };
    next = "free";
    readonly = true; // downgrade keeps data, readonly + export
    lifecycle_action = input.event === "refund" ? "refund_downgrade_free" : "expire_downgrade_free";
  } else {
    return { ok: false as const, reason: "unknown_event" };
  }

  // Derived expiry must stay inside the plausible window our
  // own parser accepts (2100-06 + 12mo = 2101 was unparseable).
  if ((new_expires_at !== null && !parseIso(new_expires_at)) ||
      (grace_ends_at !== null && !parseIso(grace_ends_at)))
    return { ok: false as const, reason: "expiry_overflow" };
  // Whole days from payment to reminder/grace-end, derived
  // in-core so schedulers never recompute (clamped due-now
  // reminder is 0, never negative). Undated: honest null.
  const reminder_days_from_now = expiry_reminder_at !== null && now_at !== null
    ? wholeDays(now_at, expiry_reminder_at) : null;
  const grace_days_from_now = grace_ends_at !== null && now_at !== null
    ? wholeDays(now_at, grace_ends_at) : null;
  // Machine-readable backing kind from the same derivation as
  // the zh label, so consumers never parse Chinese to tell an
  // unlinked refund (audit gap) from plain no-backing moves.
  const payment_backing =
    input.event === "payment_succeeded" || input.event === "renew"
      ? order_ref !== null ? "verified_linked" : "verified_unlinked"
      : input.event === "refund"
        ? order_ref !== null ? "refund_linked" : "refund_unlinked"
        : "none";
  // Pending face: a dated downgrade's tier/quota above already
  // read as the target, but the already-paid term is honoured
  // until effective_at — a consumer applying tier immediately
  // strips paid entitlement early. Derive pending state, the
  // tier effective now, and whole days until effectiveness
  // in-core. Undated downgrade scheduling is honestly unknown
  // (null); every other event takes effect immediately.
  const tier_change_pending: boolean | null =
    input.event !== "downgrade" ? false
    : effective_at === null || now_at === null ? null
    : effective_at > now_at;
  const tier_effective_now: PackageFourTierName | null =
    tier_change_pending === null ? null
    : tier_change_pending ? (input.currentTier as PackageFourTierName)
    : next;
  const days_until_tier_effective: number | null =
    tier_change_pending === null ? null
    : tier_change_pending ? wholeDays(now_at!, effective_at!)
    : 0;
  // Entitlement effective now, same derivation: the top-level
  // quota/features/readonly read as the target tier even while
  // a downgrade is pending, so applying them strips the paid
  // term early. Undated downgrade: honestly null.
  const faceNow = tier_effective_now === null ? null : tierFace(tier_effective_now);
  const face = tierFace(next);
  const repoTierOf = (t: PackageFourTierName) =>
    t === "free" ? "free" as const : t === "advanced" ? "data_expanded" as const : "expanded" as const;
  const repo = planRepoProvision({
    userId: input.userId,
    tier: repoTierOf(next),
    freeQuotaBytes: tierFace("free").storage_quota_bytes,
    expandedQuotaBytes: face.storage_quota_bytes,
    dataQuotaBytes: face.storage_quota_bytes,
  });
  if (!repo.ok) return { ok: false as const, reason: repo.reason };
  // Repo plan effective now, same derivation: the repo plan
  // above carries the target tier's quota even while a
  // downgrade is pending, so applying it shrinks the paid
  // repo early. Undated downgrade: honestly null.
  const repoNow = tier_effective_now === null || faceNow === null ? null
    : planRepoProvision({
        userId: input.userId,
        tier: repoTierOf(tier_effective_now),
        freeQuotaBytes: tierFace("free").storage_quota_bytes,
        expandedQuotaBytes: faceNow.storage_quota_bytes,
        dataQuotaBytes: faceNow.storage_quota_bytes,
      });
  if (repoNow !== null && !repoNow.ok) return { ok: false as const, reason: repoNow.reason };

  return {
    ok: true as const,
    event: input.event,
    tier: next,
    label_zh: face.label_zh,
    storage_quota_bytes: face.storage_quota_bytes,
    iot_device_quota: face.iot_device_quota,
    group_quota: face.group_quota,
    features: [...face.features],
    lifecycle_action,
    repo_action: input.event === "register" ? repo.action : "resize_quota_plan",
    repo: repo.repo,
    // Full repo quota plans: target for scheduling, effective
    // now for applying — name/action alone forced consumers
    // to derive quota from the target storage face.
    repo_plan: repo,
    repo_effective_now: repoNow,
    repo_quota_bytes_effective_now: repoNow ? repoNow.quota_bytes : null,
    readonly,
    export_allowed: true,
    data_deleted: false,
    order_ref,
    // Payment backing derived in-core: a verified payment with
    // no order ref opens switches with no audit link to the
    // money event — consumers must see that, not infer it from
    // order_ref alone. Refund linkage is not new payment.
    payment_verified: input.event === "payment_succeeded" || input.event === "renew",
    order_linked: order_ref !== null,
    payment_backing,
    payment_backing_zh:
      payment_backing === "verified_linked" ? "付款已核验·订单已关联"
      : payment_backing === "verified_unlinked" ? "付款已核验·未关联订单"
      : payment_backing === "refund_linked" ? "退款关联原订单·无新付款"
      : payment_backing === "refund_unlinked" ? "退款未关联原订单·无新付款"
      : "无付款背书",
    // Audit gap named in-core: a money event (verified
    // payment or refund) with no order link moved money with
    // no audit chain. Consumers must not re-derive the gap
    // set from backing kinds and drift; non-money moves have
    // no backing and are not a gap.
    payment_audit_gap:
      payment_backing === "verified_unlinked" || payment_backing === "refund_unlinked",
    payment_audit_gap_zh:
      payment_backing === "verified_unlinked" ? "审计缺口·付款未关联订单"
      : payment_backing === "refund_unlinked" ? "审计缺口·退款未关联原订单"
      : "无审计缺口",
    term_months,
    previous_expires_at,
    new_expires_at,
    effective_at,
    pending_tier,
    tier_change_pending,
    tier_effective_now,
    days_until_tier_effective,
    tier_change_pending_zh:
      tier_change_pending === null ? "降档生效时点未定"
      : tier_change_pending
        ? `降档待生效·${days_until_tier_effective}天后生效·当前仍为${tierFace(tier_effective_now!).label_zh}`
        : "档位已生效",
    label_zh_effective_now: faceNow ? faceNow.label_zh : null,
    storage_quota_bytes_effective_now: faceNow ? faceNow.storage_quota_bytes : null,
    iot_device_quota_effective_now: faceNow ? faceNow.iot_device_quota : null,
    group_quota_effective_now: faceNow ? faceNow.group_quota : null,
    features_effective_now: faceNow ? [...faceNow.features] : null,
    readonly_effective_now: faceNow ? readonly && !tier_change_pending : null,
    renewal_base_at,
    was_lapsed,
    renewal_paid_at,
    renewal_extension_days,
    expiry_days_from_now,
    previous_term_honoured,
    previous_remaining_days,
    upgrade_added_days,
    upgrade_term_days,
    upgrade_overlap_days,
    upgrade_overlap_share,
    upgrade_added_share,
    upgrade_fully_overlapped,
    upgrade_overlap_zh,
    lapsed_days,
    expiry_reminder_at,
    expiry_reminder_due_now,
    reminder_days_from_now,
    expiry_reminder_lead_days,
    grace_ends_at,
    grace_days_from_now,
    // Undated term: no reminder/grace applies — honest null,
    // never echo defaults as if they were in effect.
    reminder_days: new_expires_at ? reminder_days : null,
    grace_days: new_expires_at ? grace_days : null,
    summary_zh: new_expires_at && grace_ends_at
      ? `${input.event === "renew" ? "续费" : "升级"}后到期 ${new_expires_at!.slice(0, 10)}${previous_term_honoured ? `（已付时效保留·新时效全重叠${upgrade_overlap_days}天）` : upgrade_overlap_days ? `（与已付时效重叠${upgrade_overlap_days}天，占新时效${Math.round(upgrade_overlap_share! * 100)}%）` : ""}，${expiry_reminder_due_now ? "立即提醒" : `到期前${reminder_days}天提醒`}，宽限至 ${(grace_ends_at as string).slice(0, 10)}`
      : null,
    price: null,
    purchasable: false,
    sellable: 0,
  };
}
