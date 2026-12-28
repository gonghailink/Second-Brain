// Membership account record (掌舵人 2026-12-23 16:20):
// every account carries a full queryable record — tier,
// switches, orders, payments, upgrades/downgrades, capacity,
// devices, data packs, groups, expiry and renewals. Append-only
// ledger derived inside the payment-derived membership
// system: the owner reads their own record, an admin audits
// any account, everyone else is denied (fail-closed).
// Plan-only face: price=null, purchasable=false, sellable=0
// until payment opening is approved; no real charge here.
import { PACKAGE_FOUR_TIER_QUOTAS, planPackageFourTier, type PackageFourTierName } from "./package-four-tier-core";
import { hasLoneSurrogate } from "../text/chunk";

export type AccountRecordEventKind =
  | "register" | "tier_change" | "switch" | "order" | "payment"
  | "upgrade" | "downgrade" | "capacity" | "device" | "data_pack" | "group"
  | "expire" | "renew";

export interface AccountRecordEvent {
  seq: number;
  account_id: string;
  kind: AccountRecordEventKind;
  at: string;
  tier: PackageFourTierName | null;
  detail_zh: string;
  order_ref: string | null;
  expires_at: string | null;
}

const KINDS: AccountRecordEventKind[] = [
  "register", "tier_change", "switch", "order", "payment",
  "upgrade", "downgrade", "capacity", "device", "data_pack", "group",
  "expire", "renew",
];
const TIERS = Object.keys(PACKAGE_FOUR_TIER_QUOTAS) as PackageFourTierName[];
const isTier = (v: unknown): v is PackageFourTierName =>
  typeof v === "string" && (TIERS as string[]).includes(v);
// Strict clock, one gate for event time, expiry and the
// paid-term query clock: a loose/impossible instant
// (Feb 31 rolling into March, date-only, no timezone,
// "Dec 23 2026") would silently shift ordering and expiry
// judgement, so only a real ISO instant is a time here.
// Same plausible window auto-tier enforces: pre-2000 is
// never a live entitlement, past 2100 a derived reminder/
// grace instant leaves the window our own parser accepts,
// and real timezone offsets cap at +/-14:00 (JS Date happily
// accepts +23:59, shifting expiry by almost a day).
const strictIsoMs = (v: unknown): number | null => {
  if (typeof v !== "string") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/.exec(v);
  if (!m) return null;
  const [y, mo, da, h, mi, se] = m.slice(1, 7).map(Number);
  const days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  if (mo < 1 || mo > 12 || da < 1 || da > days || h > 23 || mi > 59 || se > 59)
    return null;
  if (y < 2000 || y > 2100) return null;
  if (m[8] !== "Z") {
    const oh = Number(m[8].slice(1, 3)), om = Number(m[8].slice(4, 6));
    if (oh > 14 || om > 59 || (oh === 14 && om !== 0)) return null;
  }
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
};
const isIso = (v: unknown): v is string => strictIsoMs(v) !== null;
// Kind shape: each kind carries the fields that make it
// auditable — orders/payments name their order, tier moves
// name the tier landed on, data packs name the pack, a
// renewal names the future expiry it bought, switch/
// capacity/device rows name what changed, and register/
// expire rows land on the free tier only (registration is
// auto-free, expiry downgrades to free). A row missing its
// kind's field is not a record of anything. Tier moves also
// carry direction against the current tier: an upgrade lands
// higher, a downgrade lower, a tier_change elsewhere; a
// renewal renews the current paid tier only (never free,
// never a disguised tier move), and an expire row cannot
// carry a future expiry. Non-tier rows (order/payment/
// switch/capacity/device/data_pack) carry no tier and no
// expiry at all: the derived current tier and expiry read
// those fields off every row, so a switch row landing on
// "free" or a payment row carrying a far-future expiry
// would move state around the direction checks entirely.
// Registration likewise carries no expiry. Expiry also has a
// direction: an upgrade cannot land already expired, a move
// down cannot extend the paid term (landing on free may
// carry that term's end as a pending downgrade, honoured
// until expiry like auto-tier), and a renewal must extend
// past the current
// expiry, never shrink it. Moving up likewise cannot shrink
// the term already paid for, and an expire row cannot fire
// before that term ends, rewrite the expiry it closes, or
// expire an account already on the free tier. A paid tier
// always carries a term: landing on one with no expiry and
// no term already running would never expire, so the move
// must name a future expiry (omitting it inside a running
// term keeps that term).
// Exact input shape (same gate auto-tier/flexible pricing
// have): ghost keys beside the declared fields — sellable/
// price on an append, isAdmin on a query — were silently
// swallowed, so the caller believed opening sale or admin
// access took effect while this core only ever plans
// price=null and honours viewerIsAdmin alone. Declared keys
// only (undefined-valued optionals included); non-object
// input fails closed instead of throwing.
// Own-enumerable snapshot, read once: exactInputKeys only
// saw Object.keys, so prototype-inherited declared fields
// impersonated a declared append/query (an inherited
// viewerIsAdmin audited any account, an inherited upgrade
// landed a paid tier nobody declared), non-enumerable/symbol
// ghost keys were invisible, a throwing getter crashed the
// fail-closed core, and a flipping getter passed one gate
// with one value and planned with another. Inherited fields
// now read as absent, ghost keys refuse by name, unreadable
// input refuses by name, and every field is read exactly once
// into a null-prototype snapshot.
const snapshotOwn = (input: unknown):
  Record<string, unknown> | null => {
  if (typeof input !== "object" || input === null ||
      Array.isArray(input)) return null;
  try {
    const out: Record<string, unknown> = Object.create(null);
    for (const key of Reflect.ownKeys(input)) {
      const desc = Object.getOwnPropertyDescriptor(input, key);
      if (typeof key !== "string" || !desc?.enumerable) return null;
      out[key] = (input as Record<string, unknown>)[key];
    }
    return out;
  } catch { return null; }
};
const snapshotInput = (input: unknown, declared: string[]):
  { ok: true; value: Record<string, unknown> } |
  { ok: false; reason: "unexpected_input_keys" | "input_unreadable" } => {
  if (typeof input !== "object" || input === null ||
      Array.isArray(input))
    return { ok: false, reason: "unexpected_input_keys" };
  let keys: (string | symbol)[];
  try { keys = Reflect.ownKeys(input); }
  catch { return { ok: false, reason: "input_unreadable" }; }
  for (const key of keys) {
    let desc: PropertyDescriptor | undefined;
    try { desc = Object.getOwnPropertyDescriptor(input, key); }
    catch { return { ok: false, reason: "input_unreadable" }; }
    if (typeof key !== "string" || !desc?.enumerable ||
        !declared.includes(key))
      return { ok: false, reason: "unexpected_input_keys" };
  }
  const value = snapshotOwn(input);
  return value ? { ok: true, value }
    : { ok: false, reason: "input_unreadable" };
};
// Account identity shape, one gate for append/verify/query:
// auto-tier user ids are strict, but this ledger accepted any
// non-empty string — a padded/control/oversized id opened a
// fragment chain beside the real account (" u1" vs "u1"),
// invisible to the owner's query and audit. Same alphabet as
// the repo user id, bounded at 64; malformed fails closed as
// unknown_account at every entry, stored rows included.
const isAccountId = (v: unknown): v is string =>
  typeof v === "string" && /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(v);
const rank = (t: PackageFourTierName) => TIERS.indexOf(t);
// Effective state before a row at atMs: a downgrade landing
// on free carrying the honoured expiry is pending until that
// expiry (auto-tier honours the paid term), so the paid tier
// is still current inside the window and free only after it.
// A renewal inside the window renews the honoured tier.
const stateBefore = (events: AccountRecordEvent[], atMs: number) => {
  let tier: PackageFourTierName = "free";
  let expiresAt: string | null = null;
  let pendingFrom: PackageFourTierName | null = null;
  let pendingUntil: string | null = null;
  for (const e of events) {
    const inPending = pendingUntil !== null &&
      Date.parse(e.at) < Date.parse(pendingUntil);
    if (e.kind === "expire") {
      tier = "free"; expiresAt = null;
      pendingFrom = null; pendingUntil = null;
    } else if (e.kind === "renew" && inPending) {
      tier = pendingFrom!; expiresAt = e.expires_at;
      pendingFrom = null; pendingUntil = null;
    } else if (e.tier) {
      const from: PackageFourTierName = inPending ? pendingFrom! : tier;
      tier = e.tier;
      if (e.tier === "free" && e.expires_at &&
          (e.kind === "downgrade" || e.kind === "tier_change")) {
        pendingFrom = from; pendingUntil = e.expires_at;
        expiresAt = e.expires_at;
      } else {
        pendingFrom = null; pendingUntil = null;
        if (e.expires_at) expiresAt = e.expires_at;
        if (e.tier === "free") expiresAt = null;
      }
    } else if (e.expires_at) {
      expiresAt = e.expires_at;
    }
  }
  if (pendingUntil !== null)
    return atMs < Date.parse(pendingUntil)
      ? { tier: pendingFrom!, expiresAt: pendingUntil }
      : { tier: "free" as PackageFourTierName, expiresAt: null };
  return { tier, expiresAt };
};
const kindShapeOk = (
  kind: string, tier: unknown, detailZh: unknown, orderRef: unknown,
  at?: unknown, expiresAt?: unknown,
  prevTier: PackageFourTierName = "free",
  prevExpiresAt: string | null = null,
) => {
  // Detail bound, same <=500/no-padding rule as attribution
  // elsewhere: detail_zh was unbounded, so a padded pack
  // name (" trade" vs "trade") counted as a second distinct
  // data source against quota, control chars rode the audit
  // chain, and one row could bloat the ledger without limit.
  // A lone surrogate (JSON "\ud800" escape or an upstream
  // slice) likewise rode in raw: emitted in events and the
  // data-pack/device/group/switch faces, its UTF-8 encoding
  // silently rewrites to U+FFFD, so the cockpit shows text
  // the ledger never held and a lone-surrogate detail
  // collides byte-wise with the replacement-char detail
  // while distinct counting calls them two. Append and
  // stored verify share this gate (a polluted stored row
  // breaks the chain fail-closed, never stripped into a
  // colliding twin); empty stays the honest no-detail value.
  if (detailZh !== undefined && detailZh !== null &&
      (typeof detailZh !== "string" || detailZh.length > 500 ||
       detailZh !== detailZh.trim() ||
       /[\u0000-\u001f\u007f]/.test(detailZh) ||
       hasLoneSurrogate(detailZh)))
    return false;
  const noTierNoExpiry =
    (tier === undefined || tier === null) &&
    (expiresAt === undefined || expiresAt === null);
  const noExpiry = expiresAt === undefined || expiresAt === null;
  // Order ref is the audit link to the money event, same
  // shape as auto-tier: padded/control/oversized refs break
  // the linkage join silently (and evade duplicate checks),
  // and a stray ref on a non-money row reads as payment
  // backing it never had. Only order/payment rows carry one.
  const orderRefOk = typeof orderRef === "string" &&
    orderRef.length <= 128 &&
    /^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(orderRef);
  const noOrderRef = orderRef === undefined || orderRef === null;
  const futureExpiry = isIso(at) && isIso(expiresAt) &&
    Date.parse(expiresAt) > Date.parse(at);
  // Moving up may set a fresh future term but never shrink
  // the term already paid for; moving down may only keep or
  // shorten that term. Landing on free may carry the
  // honoured term end (pending until expiry, never extended
  // and never invented without a term already running), or
  // no expiry for an immediate free landing.
  const upExpiryOk = (noExpiry && prevExpiresAt !== null) ||
    (futureExpiry &&
      (prevExpiresAt === null ||
        (isIso(expiresAt) &&
          Date.parse(expiresAt) >= Date.parse(prevExpiresAt))));
  const downExpiryOk = (t: PackageFourTierName) =>
    rank(t) === 0
      ? noExpiry ||
        (futureExpiry && prevExpiresAt !== null && isIso(expiresAt) &&
          Date.parse(expiresAt) <= Date.parse(prevExpiresAt))
      : (noExpiry && prevExpiresAt !== null) ||
        (futureExpiry &&
          (prevExpiresAt === null ||
            (isIso(expiresAt) &&
              Date.parse(expiresAt) <= Date.parse(prevExpiresAt))));
  if (kind === "order" || kind === "payment")
    return orderRefOk && noTierNoExpiry;
  if (kind === "upgrade")
    return isTier(tier) && rank(tier) > rank(prevTier) && upExpiryOk && noOrderRef;
  if (kind === "downgrade")
    return isTier(tier) && rank(tier) < rank(prevTier) && downExpiryOk(tier) && noOrderRef;
  if (kind === "tier_change")
    return isTier(tier) && tier !== prevTier && noOrderRef &&
      (rank(tier) > rank(prevTier) ? upExpiryOk : downExpiryOk(tier));
  if (kind === "data_pack" || kind === "switch" ||
      kind === "capacity" || kind === "device" || kind === "group")
    return typeof detailZh === "string" && detailZh.trim().length > 0 &&
      noTierNoExpiry && noOrderRef;
  if (kind === "renew")
    return isIso(at) && isIso(expiresAt) &&
      Date.parse(expiresAt) > Date.parse(at) &&
      (prevExpiresAt === null ||
        Date.parse(expiresAt) > Date.parse(prevExpiresAt)) &&
      rank(prevTier) > 0 && noOrderRef &&
      (tier === undefined || tier === null || tier === prevTier);
  if (kind === "register")
    return (tier === undefined || tier === null || tier === "free") &&
      (expiresAt === undefined || expiresAt === null) && noOrderRef;
  if (kind === "expire")
    return (tier === undefined || tier === null || tier === "free") &&
      rank(prevTier) > 0 && isIso(at) && noOrderRef &&
      (prevExpiresAt === null
        ? (noExpiry ||
            (isIso(expiresAt) && Date.parse(expiresAt) <= Date.parse(at)))
        : Date.parse(at) >= Date.parse(prevExpiresAt) &&
          (noExpiry ||
            (isIso(expiresAt) &&
              Date.parse(expiresAt) === Date.parse(prevExpiresAt))));
  return true;
};

export function appendAccountRecord(
  ledger: AccountRecordEvent[],
  rawInput: {
    accountId: unknown; kind: unknown; at: unknown;
    tier?: unknown; detailZh?: unknown;
    orderRef?: unknown; expiresAt?: unknown;
  },
) {
  const snap = snapshotInput(rawInput, ["accountId", "kind", "at", "tier",
    "detailZh", "orderRef", "expiresAt"]);
  if (!snap.ok) return { ok: false as const, reason: snap.reason };
  const input = snap.value as typeof rawInput;
  if (!isAccountId(input.accountId))
    return { ok: false as const, reason: "unknown_account" };
  if (typeof input.kind !== "string" || !(KINDS as string[]).includes(input.kind))
    return { ok: false as const, reason: "unknown_kind" };
  if (!isIso(input.at)) return { ok: false as const, reason: "bad_time" };
  if (input.tier !== undefined && input.tier !== null && !isTier(input.tier))
    return { ok: false as const, reason: "unknown_tier" };
  if (input.expiresAt !== undefined && input.expiresAt !== null && !isIso(input.expiresAt))
    return { ok: false as const, reason: "bad_expiry" };
  // Never extend a broken chain: verify before appending, and
  // the register row opens the account exactly once. Chain
  // and time faults outrank kind shape, so a broken ledger
  // or a backwards clock is named as itself.
  if (!verifyAccountLedger(ledger, input.accountId).ok)
    return { ok: false as const, reason: "ledger_broken" };
  const mine = ledger.filter((e) => e.account_id === input.accountId);
  if (mine.length === 0 && input.kind !== "register")
    return { ok: false as const, reason: "register_not_first" };
  if (mine.length > 0 && input.kind === "register")
    return { ok: false as const, reason: "duplicate_register" };
  const last = mine[mine.length - 1];
  // Append-only: time never goes backwards within an account.
  if (last && Date.parse(input.at) < Date.parse(last.at))
    return { ok: false as const, reason: "time_goes_backwards" };
  // Shape is refused, never coerced: a non-string detail or
  // order ref, or a kind missing its required field, is
  // rejected instead of silently stored as ""/null.
  const before = stateBefore(mine, Date.parse(input.at));
  if ((input.detailZh !== undefined && input.detailZh !== null &&
        typeof input.detailZh !== "string") ||
      (input.orderRef !== undefined && input.orderRef !== null &&
        typeof input.orderRef !== "string") ||
      !kindShapeOk(input.kind, input.tier, input.detailZh, input.orderRef,
        input.at, input.expiresAt, before.tier, before.expiresAt))
    return { ok: false as const, reason: "bad_kind_shape" };
  const event: AccountRecordEvent = {
    seq: (last?.seq ?? 0) + 1,
    account_id: input.accountId,
    kind: input.kind as AccountRecordEventKind,
    at: input.at,
    tier: isTier(input.tier) ? input.tier : null,
    detail_zh: typeof input.detailZh === "string" ? input.detailZh : "",
    order_ref: typeof input.orderRef === "string" ? input.orderRef : null,
    expires_at: isIso(input.expiresAt) ? input.expiresAt : null,
  };
  return { ok: true as const, event, ledger: [...ledger, event] };
}

// Ledger integrity: a stored ledger is only trusted when its
// per-account chain is intact — seq contiguous from 1, time
// never backwards, kind/tier/expiry all known values. A deleted
// payment, a duplicated seq or a forged kind breaks the chain
// and queries fail closed instead of deriving state from it.
export function verifyAccountLedger(
  ledger: AccountRecordEvent[],
  accountId: unknown,
) {
  if (!isAccountId(accountId))
    return { ok: false as const, reason: "unknown_account", at_seq: 0 };
  // A non-array ledger or a non-object stored row is a broken
  // shape, refused fail-closed instead of throwing on access.
  if (!Array.isArray(ledger))
    return { ok: false as const, reason: "bad_shape", at_seq: 0 };
  for (const e of ledger) {
    if (typeof e !== "object" || e === null || Array.isArray(e))
      return { ok: false as const, reason: "bad_shape", at_seq: 0 };
  }
  // Stored order is part of the chain: rows are checked as
  // stored (other accounts may interleave), never re-sorted,
  // so reordering stored rows breaks verification.
  const mine = ledger.filter((e) => e.account_id === accountId);
  const KEYS = ["seq", "account_id", "kind", "at", "tier",
    "detail_zh", "order_ref", "expires_at"];
  let prevAt = -Infinity;
  let prevTier: PackageFourTierName = "free";
  let prevExpiresAt: string | null = null;
  let pendingFrom: PackageFourTierName | null = null;
  let pendingUntil: string | null = null;
  for (let i = 0; i < mine.length; i++) {
    const e = mine[i];
    if (typeof e !== "object" || e === null ||
        JSON.stringify(Object.keys(e)) !== JSON.stringify(KEYS) ||
        typeof e.detail_zh !== "string" ||
        (e.order_ref !== null && typeof e.order_ref !== "string"))
      return { ok: false as const, reason: "bad_shape", at_seq: e?.seq ?? 0 };
    if (e.seq !== i + 1)
      return { ok: false as const, reason: "seq_gap", at_seq: e.seq };
    if (i === 0 && e.kind !== "register")
      return { ok: false as const, reason: "register_not_first", at_seq: e.seq };
    if (i > 0 && e.kind === "register")
      return { ok: false as const, reason: "duplicate_register", at_seq: e.seq };
    if (!(KINDS as string[]).includes(e.kind))
      return { ok: false as const, reason: "unknown_kind", at_seq: e.seq };
    if (e.tier !== null && !isTier(e.tier))
      return { ok: false as const, reason: "unknown_tier", at_seq: e.seq };
    if (!isIso(e.at))
      return { ok: false as const, reason: "bad_time", at_seq: e.seq };
    if (e.expires_at !== null && !isIso(e.expires_at))
      return { ok: false as const, reason: "bad_expiry", at_seq: e.seq };
    // Resolve a pending free landing against this row's time:
    // inside the window the honoured paid tier is current
    // (a renewal renews it), after it the landing is free.
    if (pendingUntil !== null) {
      if (Date.parse(e.at) < Date.parse(pendingUntil)) {
        prevTier = pendingFrom!;
        prevExpiresAt = pendingUntil;
      } else {
        prevTier = "free";
        prevExpiresAt = null;
        pendingFrom = null;
        pendingUntil = null;
      }
    }
    const prevTierBefore: PackageFourTierName = prevTier;
    if (!kindShapeOk(e.kind, e.tier, e.detail_zh, e.order_ref, e.at, e.expires_at, prevTier, prevExpiresAt))
      return { ok: false as const, reason: "bad_kind_shape", at_seq: e.seq };
    const at = Date.parse(e.at);
    if (at < prevAt)
      return { ok: false as const, reason: "time_goes_backwards", at_seq: e.seq };
    prevAt = at;
    if ((e.kind === "downgrade" || e.kind === "tier_change") &&
        e.tier === "free" && e.expires_at) {
      pendingFrom = prevTierBefore;
      pendingUntil = e.expires_at;
      prevTier = "free";
      prevExpiresAt = e.expires_at;
    } else if (e.kind === "renew" && pendingUntil !== null) {
      prevTier = pendingFrom!;
      prevExpiresAt = e.expires_at;
      pendingFrom = null;
      pendingUntil = null;
    } else {
      if (e.tier) {
        prevTier = e.tier;
        pendingFrom = null;
        pendingUntil = null;
      }
      if (e.expires_at) prevExpiresAt = e.expires_at;
      if (e.kind === "expire" || e.tier === "free") prevExpiresAt = null;
      if (e.kind === "expire") {
        prevTier = "free";
        pendingFrom = null;
        pendingUntil = null;
      }
    }
  }
  return { ok: true as const, event_count: mine.length, last_seq: mine.length };
}

export function queryAccountRecord(
  ledger: AccountRecordEvent[],
  rawInput: {
    accountId: unknown; viewerId: unknown; viewerIsAdmin?: unknown;
    now?: unknown; reminderDays?: unknown; graceDays?: unknown;
    quotas?: unknown;
  },
) {
  const snap = snapshotInput(rawInput, ["accountId", "viewerId",
    "viewerIsAdmin", "now", "reminderDays", "graceDays", "quotas"]);
  if (!snap.ok) return { ok: false as const, reason: snap.reason };
  const input = snap.value as typeof rawInput;
  if (!isAccountId(input.accountId))
    return { ok: false as const, reason: "unknown_account" };
  // Viewer identity: owner access pins viewerId to the
  // account, but admin audit only checked the boolean — a
  // missing/malformed viewerId read the full record
  // anonymously. An audit face names an identifiable viewer
  // (same id shape as accounts) or fails closed.
  if (!isAccountId(input.viewerId))
    return { ok: false as const, reason: "unknown_viewer" };
  const isOwner = input.viewerId === input.accountId;
  const isAdmin = input.viewerIsAdmin === true;
  if (!isOwner && !isAdmin) return { ok: false as const, reason: "forbidden" };
  // Paid-term clock/config are validated before any state is
  // derived: bad values fail closed, never silently default.
  // Reminder/grace days are configurable (default 7 only).
  const dayConfig = (v: unknown): number | null =>
    v === undefined ? 7
    : typeof v === "number" && Number.isSafeInteger(v) && v >= 0 && v <= 90
      ? v : null;
  const reminderDays = dayConfig(input.reminderDays);
  const graceDays = dayConfig(input.graceDays);
  if (reminderDays === null || graceDays === null)
    return { ok: false as const, reason: "invalid_day_config" };
  const nowMs = input.now === undefined ? null : strictIsoMs(input.now);
  if (input.now !== undefined && nowMs === null)
    return { ok: false as const, reason: "bad_time" };
  // Tier quotas are admin-configurable, never hardcoded here:
  // caller passes the persisted tier-config values (partial
  // per-tier overrides merged over defaults). Bad shape or a
  // broken superset ladder fails closed — never silently
  // fall back to defaults and hand out wrong quotas.
  const QUOTA_FIELDS = ["storage_quota_bytes", "iot_device_quota",
    "group_quota", "data_source_quota"] as const;
  // Data-source quota is configurable like the rest (default
  // free 0 / entry 1 / medium+advanced null=unlimited, the
  // tier-config defaults); null counts as infinity on the
  // superset ladder, so unlimited free above finite entry
  // is an inversion, never a silent default.
  const DATA_SOURCE_DEFAULTS: Record<PackageFourTierName, number | null> =
    { free: 0, entry: 1, medium: null, advanced: null };
  const quotas: Record<PackageFourTierName,
    Record<(typeof QUOTA_FIELDS)[number], number | null>> =
    Object.fromEntries(TIERS.map((t) =>
      [t, { ...PACKAGE_FOUR_TIER_QUOTAS[t],
        data_source_quota: DATA_SOURCE_DEFAULTS[t] }])) as never;
  if (input.quotas !== undefined) {
    const bad = { ok: false as const, reason: "invalid_quota_config" };
    // Quota config snapshots own-enumerable once too: an
    // inherited tier override or field impersonated admin
    // config, ghost keys were invisible, and a throwing or
    // flipping getter crashed or repriced the ladder.
    const quotaSnap = snapshotOwn(input.quotas);
    if (!quotaSnap) return bad;
    for (const [tierName, overrideRaw] of Object.entries(quotaSnap)) {
      const override = snapshotOwn(overrideRaw);
      if (!isTier(tierName) || !override) return bad;
      for (const [field, value] of Object.entries(override)) {
        if (!(QUOTA_FIELDS as readonly string[]).includes(field) ||
            !(value === null && field === "data_source_quota" ||
              typeof value === "number" && Number.isSafeInteger(value) &&
              value >= 0)) return bad;
        quotas[tierName][field as (typeof QUOTA_FIELDS)[number]] =
          value as number | null;
      }
    }
    const rankValue = (v: number | null) => v === null ? Infinity : v;
    for (const field of QUOTA_FIELDS)
      for (let i = 1; i < TIERS.length; i++)
        if (rankValue(quotas[TIERS[i]][field]) <
            rankValue(quotas[TIERS[i - 1]][field]))
          return bad;
  }
  const quotaSource = input.quotas === undefined ? "default" : "configured";
  const integrity = verifyAccountLedger(ledger, input.accountId);
  if (!integrity.ok) return { ok: false as const, reason: "ledger_broken" };
  const events = ledger.filter((e) => e.account_id === input.accountId);
  // A never-registered account has no rows: verify passes it
  // as an empty chain (append needs that to open the account),
  // but a query must refuse it by name — deriving a summary
  // read events[0].at and threw, and inventing a free-tier
  // record for an account that does not exist would be worse.
  if (events.length === 0)
    return { ok: false as const, reason: "unknown_account" };
  // Query clock must not precede the ledger: state derives
  // from every stored row, so a now earlier than the last
  // row (clock skew / stale caller) read future rows as
  // already in effect — tomorrow's upgrade showed active
  // paid today. Fail closed; no clock stays honest unknown.
  if (nowMs !== null && events.length > 0 &&
      nowMs < Date.parse(events[events.length - 1].at))
    return { ok: false as const, reason: "now_before_ledger" };
  // Current state derived from the ledger, never stored apart.
  let tier: PackageFourTierName = "free";
  let expiresAt: string | null = null;
  const dataPacks: string[] = [];
  // Last tier move, for the downgrade-pending face below:
  // auto-tier honours the paid term (downgrade effective at
  // expiry), but this summary read the target tier at once,
  // so advanced->medium keeping the paid expiry already
  // showed medium effective quotas — stripping paid term.
  let lastMove: { from: PackageFourTierName; to: PackageFourTierName;
    down: boolean; expiresAt: string | null } | null = null;
  // Pending free landing: the ledger tier reads free while
  // the honoured paid tier is still effective until the
  // carried expiry; a renewal inside the window restores it.
  let pendingFrom: PackageFourTierName | null = null;
  let pendingUntil: string | null = null;
  for (const e of events) {
    const inPending = pendingUntil !== null &&
      Date.parse(e.at) < Date.parse(pendingUntil);
    const from: PackageFourTierName = inPending ? pendingFrom! : tier;
    if (e.kind === "renew" && inPending) {
      tier = pendingFrom!;
      expiresAt = e.expires_at;
      pendingFrom = null;
      pendingUntil = null;
      lastMove = null;
    } else if (e.tier) {
      tier = e.tier;
      if ((e.kind === "downgrade" || e.kind === "tier_change") &&
          e.tier === "free" && e.expires_at) {
        pendingFrom = from;
        pendingUntil = e.expires_at;
        expiresAt = e.expires_at;
      } else {
        pendingFrom = null;
        pendingUntil = null;
        if (e.expires_at) expiresAt = e.expires_at;
        if (e.tier === "free") expiresAt = null;
      }
      if (e.kind !== "register")
        lastMove = { from, to: tier, down: rank(tier) < rank(from),
          expiresAt };
    } else if (e.expires_at) {
      expiresAt = e.expires_at;
    }
    if (e.kind === "data_pack" && e.detail_zh) dataPacks.push(e.detail_zh);
    if (e.kind === "expire") {
      tier = "free";
      expiresAt = null;
      pendingFrom = null;
      pendingUntil = null;
      lastMove = null;
    }
  }
  const pendingCandidate = lastMove?.down && lastMove.expiresAt !== null
    ? lastMove : null;
  const tierChangePending: boolean | null = !pendingCandidate ? false
    : nowMs === null ? null
    : nowMs < Date.parse(pendingCandidate.expiresAt!);
  const tierEffectiveNow: PackageFourTierName | null =
    tierChangePending === null ? null
    : tierChangePending ? pendingCandidate!.from : tier;
  const pendingTier = tierChangePending ? pendingCandidate!.to : null;
  const daysUntilTierEffective: number | null =
    tierChangePending === null ? null
    : tierChangePending
      ? Math.floor((Date.parse(pendingCandidate!.expiresAt!) - nowMs!) / 86400000)
      : 0;
  const tierLabelZh = (t: PackageFourTierName) =>
    planPackageFourTier().tiers.find((x) => x.tier === t)!.label_zh;
  const quota = quotas[tier];
  // Paid term (付费时效) derived in-core: expires_at alone left
  // a past-expiry account reading as a live paid tier until an
  // expire row landed. With a caller clock the state is
  // active/expiring/grace/expired (grace readonly, past grace
  // effective free); without one it is honestly unknown.
  const DAY = 86400000;
  const expiresMs = expiresAt === null ? null : Date.parse(expiresAt);
  const reminderAt = expiresMs === null ? null
    : new Date(expiresMs - reminderDays * DAY).toISOString();
  const graceEndsAt = expiresMs === null ? null
    : new Date(expiresMs + graceDays * DAY).toISOString();
  // A pending free landing still carries a live paid term:
  // state reads off the honoured expiry, never plain free.
  const paidState = (tier === "free" && !pendingCandidate) ||
      expiresMs === null ? "free"
    : nowMs === null ? "unknown"
    : nowMs < expiresMs - reminderDays * DAY ? "active"
    : nowMs < expiresMs ? "expiring"
    : nowMs < expiresMs + graceDays * DAY ? "grace"
    : "expired";
  // Effective quotas follow effective_tier, never the ledger
  // tier alone: past grace the summary must not keep handing
  // out paid storage/IoT/group quotas until an expire row
  // lands. Grace keeps them (readonly retention); unknown
  // keeps the ledger tier's (no clock, no downgrade invented).
  // Reminder/grace countdowns derive here too, so schedulers
  // never recompute (and drift on) the reminder instant.
  const effectiveTier = (tierChangePending
    ? pendingCandidate!.from
    : paidState === "expired" ? "free" : tier) as PackageFourTierName;
  const effectiveQuota = quotas[effectiveTier];
  const reminderMs = expiresMs === null ? null
    : expiresMs - reminderDays * DAY;
  // Data-source usage vs effective quota: the quota alone
  // never said how many sources the ledger actually chose.
  // Distinct data_pack rows are the chosen sources (a repeat
  // row is a duplicate, named as such); remaining/over read
  // off the effective quota, so past grace (effective free 0)
  // every chosen pack reads over, and unlimited stays
  // honestly null-remaining, never a fabricated number.
  const dataPackDistinct = new Set(dataPacks).size;
  const effSourceQuota = effectiveQuota.data_source_quota;
  const dataSourceOverBy = effSourceQuota === null ? 0
    : Math.max(0, dataPackDistinct - effSourceQuota);
  const dataSourceUsage = {
    data_pack_event_count: dataPacks.length,
    data_pack_distinct_count: dataPackDistinct,
    data_pack_duplicate_count: dataPacks.length - dataPackDistinct,
    data_source_quota_remaining: effSourceQuota === null ? null
      : Math.max(0, effSourceQuota - dataPackDistinct),
    data_source_over_quota: dataSourceOverBy > 0,
    data_source_over_by: dataSourceOverBy,
    data_source_usage_zh: effSourceQuota === null
      ? `已选数据源${dataPackDistinct}个 · 配额不限`
      : dataSourceOverBy > 0
        ? `已选数据源${dataPackDistinct}个 · 配额${effSourceQuota}个 · 超配额${dataSourceOverBy}个`
        : `已选数据源${dataPackDistinct}个 · 配额${effSourceQuota}个 · 剩余${effSourceQuota - dataPackDistinct}个`,
  };
  // Device usage vs effective IoT quota, same face as data
  // sources: effective_iot_device_quota alone never said how
  // many devices the ledger actually connected. Distinct
  // device rows are the connected devices (a repeat row is a
  // duplicate, named as such); remaining/over read off the
  // effective quota, so past grace (effective free 0) every
  // connected device reads over. Values stay configurable.
  const devices = events.filter((e) => e.kind === "device")
    .map((e) => e.detail_zh);
  const deviceDistinct = new Set(devices).size;
  const effDeviceQuota = effectiveQuota.iot_device_quota;
  const deviceOverBy = effDeviceQuota === null ? 0
    : Math.max(0, deviceDistinct - effDeviceQuota);
  const deviceUsage = {
    devices,
    device_event_count: devices.length,
    device_distinct_count: deviceDistinct,
    device_duplicate_count: devices.length - deviceDistinct,
    device_quota_remaining: effDeviceQuota === null ? null
      : Math.max(0, effDeviceQuota - deviceDistinct),
    device_over_quota: deviceOverBy > 0,
    device_over_by: deviceOverBy,
    device_usage_zh: effDeviceQuota === null
      ? `已连设备${deviceDistinct}台 · 配额不限`
      : deviceOverBy > 0
        ? `已连设备${deviceDistinct}台 · 配额${effDeviceQuota}台 · 超配额${deviceOverBy}台`
        : `已连设备${deviceDistinct}台 · 配额${effDeviceQuota}台 · 剩余${effDeviceQuota - deviceDistinct}台`,
  };
  // Group usage vs effective group quota, same face as
  // devices/data sources: matrix group chat is a paid switch
  // (medium default 1 group, advanced 10, configurable) and
  // effective_group_quota was exposed, but the ledger had no
  // group row kind at all — how many groups the account
  // actually built, duplicate rows, and overage once past
  // grace (effective free 0) were invisible. Distinct group
  // rows are the built groups; remaining/over read off the
  // effective quota. Values stay configurable, never pinned.
  const groups = events.filter((e) => e.kind === "group")
    .map((e) => e.detail_zh);
  const groupDistinct = new Set(groups).size;
  const effGroupQuota = effectiveQuota.group_quota;
  const groupOverBy = effGroupQuota === null ? 0
    : Math.max(0, groupDistinct - effGroupQuota);
  const groupUsage = {
    groups,
    group_event_count: groups.length,
    group_distinct_count: groupDistinct,
    group_duplicate_count: groups.length - groupDistinct,
    group_quota_remaining: effGroupQuota === null ? null
      : Math.max(0, effGroupQuota - groupDistinct),
    group_over_quota: groupOverBy > 0,
    group_over_by: groupOverBy,
    group_usage_zh: effGroupQuota === null
      ? `已建群${groupDistinct}个 · 配额不限`
      : groupOverBy > 0
        ? `已建群${groupDistinct}个 · 配额${effGroupQuota}个 · 超配额${groupOverBy}个`
        : `已建群${groupDistinct}个 · 配额${effGroupQuota}个 · 剩余${effGroupQuota - groupDistinct}个`,
  };
  // Switch/capacity record face, same derivation as data
  // packs/devices: those rows had summary faces, but switch
  // rows (the paid-switch core of membership) and capacity
  // rows were invisible in the summary — which switch last
  // changed, how capacity last moved, and duplicate rows
  // could only be rebuilt by scanning events and drifting.
  // Detail text is the record, never parsed into invented
  // on/off state; no rows stays honestly empty, latest null.
  const recordFace = (kind: AccountRecordEventKind, labelZh: string) => {
    const rows = events.filter((e) => e.kind === kind)
      .map((e) => e.detail_zh);
    const distinct = new Set(rows).size;
    const duplicate = rows.length - distinct;
    const latest = rows.length ? rows[rows.length - 1] : null;
    return {
      rows, event_count: rows.length, distinct_count: distinct,
      duplicate_count: duplicate, latest_zh: latest,
      record_zh: rows.length === 0 ? `无${labelZh}记录`
        : `${labelZh}记录${rows.length}条 · 不同${distinct}项` +
          (duplicate ? ` · 重复${duplicate}条` : "") +
          ` · 最近：${latest}`,
    };
  };
  // Tier-move history face: order/payment/renewal counts
  // were named, but the moves themselves (upgrade /
  // downgrade / tier_change / expire), registration time
  // and last event were only rebuildable by scanning
  // events — an account's own record could not say when
  // it registered or how its tier last moved. Derived
  // here single-source; register is not a move, expire
  // lands free, no move stays honestly null.
  const tierMoves = events.filter((e) =>
    e.kind === "upgrade" || e.kind === "downgrade" ||
    e.kind === "tier_change" || e.kind === "expire");
  const latestMove = tierMoves.length
    ? tierMoves[tierMoves.length - 1] : null;
  const tierMoveHistory = {
    registered_at: events[0].at,
    last_event_at: events[events.length - 1].at,
    event_count: events.length,
    upgrade_count: tierMoves.filter((e) => e.kind === "upgrade").length,
    downgrade_count:
      tierMoves.filter((e) => e.kind === "downgrade").length,
    tier_change_count:
      tierMoves.filter((e) => e.kind === "tier_change").length,
    expire_count: tierMoves.filter((e) => e.kind === "expire").length,
    tier_move_count: tierMoves.length,
    latest_tier_move: latestMove === null ? null : {
      kind: latestMove.kind,
      tier: latestMove.tier ?? "free",
      at: latestMove.at,
      detail_zh: latestMove.detail_zh,
    },
    tier_move_zh: latestMove === null ? "无档位变动记录"
      : `档位变动${tierMoves.length}次 · 最近：${latestMove.detail_zh}`,
  };
  // Peak-tier face: current tier alone erases history — an
  // account that once paid for advanced and later downgraded
  // or expired read exactly like one that never paid, so
  // win-back / old-user treatment had to rescan events and
  // drift. Peak is the highest tier any row ever landed on
  // (first reached instant kept on re-reach); at/below peak
  // reads off the effective tier, so a pending downgrade
  // still sits at its peak until the honoured term ends and
  // past grace honestly falls below. Values stay tier
  // ranks, never hardcoded quotas.
  let peakTier: PackageFourTierName = "free";
  let peakFirstReachedAt = events[0].at;
  for (const e of events) {
    const landed = e.kind === "expire" ? "free" : e.tier;
    if (landed && rank(landed) > rank(peakTier)) {
      peakTier = landed;
      peakFirstReachedAt = e.at;
    }
  }
  const tiersBelowPeak = rank(peakTier) - rank(effectiveTier);
  const peakRecord = {
    peak_tier: peakTier,
    peak_tier_zh: tierLabelZh(peakTier),
    peak_first_reached_at: peakFirstReachedAt,
    ever_paid: rank(peakTier) > 0,
    at_peak_tier: tiersBelowPeak === 0,
    tiers_below_peak: tiersBelowPeak,
    peak_record_zh: rank(peakTier) === 0
      ? "历史最高免费档 · 从未付费"
      : `历史最高${tierLabelZh(peakTier)} · 曾付费` +
        (tiersBelowPeak === 0 ? " · 当前在最高档"
          : ` · 当前低${tiersBelowPeak}档`),
  };
  // Account-age face: registered_at/last_event_at alone
  // never said how old the account is or how long it has
  // been dormant — win-back / old-user treatment recomputed
  // day counts outside and drifted on rounding. Derived
  // here from the same query clock (whole days, floor);
  // no clock stays honestly unknown, never invented.
  const accountAgeDays = nowMs === null ? null
    : Math.floor((nowMs - Date.parse(events[0].at)) / DAY);
  const daysSinceLastEvent = nowMs === null ? null
    : Math.floor(
        (nowMs - Date.parse(events[events.length - 1].at)) / DAY);
  const accountAge = {
    account_age_days: accountAgeDays,
    days_since_last_event: daysSinceLastEvent,
    account_age_zh: accountAgeDays === null
      ? "账号年龄未知（未提供当前时间）"
      : `账号已注册${accountAgeDays}天 · 距最近记录${daysSinceLastEvent}天`,
  };
  const switchFace = recordFace("switch", "开关");
  const capacityFace = recordFace("capacity", "容量");
  const switchCapacityRecord = {
    switches: switchFace.rows,
    switch_event_count: switchFace.event_count,
    switch_distinct_count: switchFace.distinct_count,
    switch_duplicate_count: switchFace.duplicate_count,
    switch_latest_zh: switchFace.latest_zh,
    switch_record_zh: switchFace.record_zh,
    capacity_records: capacityFace.rows,
    capacity_event_count: capacityFace.event_count,
    capacity_distinct_count: capacityFace.distinct_count,
    capacity_duplicate_count: capacityFace.duplicate_count,
    capacity_latest_zh: capacityFace.latest_zh,
    capacity_record_zh: capacityFace.record_zh,
  };
  // Payment/order linkage audit: counts alone never said
  // whether money rows link to an order. A payment naming an
  // order_ref with no order row moved money with no audit
  // chain (the ledger twin of auto-tier's payment_audit_gap);
  // a second payment on the same order reads as a duplicate
  // charge record, and an order with no payment is unpaid.
  // Derived here so consumers never re-join refs and drift.
  const orderRefs = events.filter((e) => e.kind === "order")
    .map((e) => e.order_ref!);
  const paymentRefs = events.filter((e) => e.kind === "payment")
    .map((e) => e.order_ref!);
  const orderRefSet = new Set(orderRefs);
  const paymentRefSet = new Set(paymentRefs);
  const paymentUnlinkedRefs = [...new Set(
    paymentRefs.filter((r) => !orderRefSet.has(r)))];
  const orderUnpaidRefs = [...new Set(
    orderRefs.filter((r) => !paymentRefSet.has(r)))];
  const paymentDuplicateCount = paymentRefs.length - paymentRefSet.size;
  // Duplicate order rows likewise: a second order row on the
  // same ref inflates order_count while distinct-based unpaid
  // counting hides it — name distinct/duplicate and count it
  // in the audit gap, same as duplicate payments.
  const orderDuplicateCount = orderRefs.length - orderRefSet.size;
  // Linkage is temporal too: set-joining refs counted a
  // payment preceding its order row as linked, but money
  // moved before the order existed is the same audit gap as
  // no order at all. A later second payment never erases it;
  // a payment with no order row stays unlinked only.
  const firstOrderSeq = new Map<string, number>();
  for (const e of events)
    if (e.kind === "order" && !firstOrderSeq.has(e.order_ref!))
      firstOrderSeq.set(e.order_ref!, e.seq);
  const paymentBeforeOrderRefs = events
    .filter((e) => e.kind === "payment" &&
      firstOrderSeq.has(e.order_ref!) &&
      e.seq < firstOrderSeq.get(e.order_ref!)!)
    .map((e) => e.order_ref!);
  // Paid-tier grants need payment backing in time, not just
  // linked money rows somewhere in the ledger: an upgrade or
  // renewal landing with no prior linked order+payment (or
  // paid only afterwards, or reusing one order's payment for
  // a second grant) granted paid entitlement money never
  // backed, yet the linkage face read no gap. Each distinct
  // order whose order and payment rows both precede the
  // grant backs exactly one grant (upgrade, upward
  // tier_change, renew), consumed in seq order; downgrades
  // grant nothing new. Derived here, never re-joined outside.
  const seenOrderRefs = new Set<string>();
  const seenPaymentRefs = new Set<string>();
  const creditedRefs = new Set<string>();
  // Backing is a queue of paid order refs, oldest first: a
  // grant consumes the oldest, and whatever remains is money
  // already taken whose entitlement was never granted — it
  // read exactly like a fully granted account ("no gap"),
  // so paid-but-ungranted orders are named below. Prepay is
  // legitimate, so this is named, not counted an audit gap.
  const backingQueue: string[] = [];
  let grantTier: PackageFourTierName = "free";
  let grantPendingFrom: PackageFourTierName | null = null;
  let grantPendingUntil: string | null = null;
  const unbackedGrantSeqs: number[] = [];
  let paidTierGrantCount = 0;
  for (const e of events) {
    if (e.kind === "order" || e.kind === "payment") {
      (e.kind === "order" ? seenOrderRefs : seenPaymentRefs)
        .add(e.order_ref!);
      if (seenOrderRefs.has(e.order_ref!) &&
          seenPaymentRefs.has(e.order_ref!) &&
          !creditedRefs.has(e.order_ref!)) {
        creditedRefs.add(e.order_ref!);
        backingQueue.push(e.order_ref!);
      }
      continue;
    }
    const inPending = grantPendingUntil !== null &&
      Date.parse(e.at) < Date.parse(grantPendingUntil);
    const from: PackageFourTierName = inPending ? grantPendingFrom! : grantTier;
    const isGrant = e.kind === "upgrade" || e.kind === "renew" ||
      (e.kind === "tier_change" && e.tier !== null &&
        rank(e.tier) > rank(from));
    if (isGrant) {
      paidTierGrantCount++;
      if (backingQueue.length > 0) backingQueue.shift();
      else unbackedGrantSeqs.push(e.seq);
    }
    if (e.kind === "expire") {
      grantTier = "free";
      grantPendingFrom = null;
      grantPendingUntil = null;
    } else if (e.kind === "renew" && inPending) {
      grantTier = grantPendingFrom!;
      grantPendingFrom = null;
      grantPendingUntil = null;
    } else if (e.tier) {
      if ((e.kind === "downgrade" || e.kind === "tier_change") &&
          e.tier === "free" && e.expires_at) {
        grantPendingFrom = from;
        grantPendingUntil = e.expires_at;
      } else {
        grantPendingFrom = null;
        grantPendingUntil = null;
      }
      grantTier = e.tier;
    }
  }
  const paymentAuditGap = paymentUnlinkedRefs.length > 0 ||
    paymentDuplicateCount > 0 || orderDuplicateCount > 0 ||
    paymentBeforeOrderRefs.length > 0 ||
    unbackedGrantSeqs.length > 0;
  const paymentLinkage = {
    payment_linked_count: paymentRefs.length -
      paymentRefs.filter((r) => !orderRefSet.has(r)).length,
    payment_unlinked_count:
      paymentRefs.filter((r) => !orderRefSet.has(r)).length,
    payment_unlinked_refs: paymentUnlinkedRefs,
    payment_duplicate_count: paymentDuplicateCount,
    payment_before_order_count: paymentBeforeOrderRefs.length,
    payment_before_order_refs: [...new Set(paymentBeforeOrderRefs)],
    order_distinct_count: orderRefSet.size,
    order_duplicate_count: orderDuplicateCount,
    order_unpaid_count: orderUnpaidRefs.length,
    order_unpaid_refs: orderUnpaidRefs,
    paid_tier_grant_count: paidTierGrantCount,
    payment_backed_grant_count:
      paidTierGrantCount - unbackedGrantSeqs.length,
    unbacked_grant_count: unbackedGrantSeqs.length,
    unbacked_grant_seqs: unbackedGrantSeqs,
    paid_awaiting_grant_count: backingQueue.length,
    paid_awaiting_grant_refs: [...backingQueue],
    payment_audit_gap: paymentAuditGap,
    payment_linkage_zh: (paymentAuditGap
      ? `审计缺口·${[
          paymentUnlinkedRefs.length
            ? `付款未关联订单${paymentUnlinkedRefs.length}笔` : "",
          paymentDuplicateCount
            ? `同订单重复付款${paymentDuplicateCount}笔` : "",
          orderDuplicateCount
            ? `同订单重复下单${orderDuplicateCount}笔` : "",
          paymentBeforeOrderRefs.length
            ? `付款先于订单${paymentBeforeOrderRefs.length}笔` : "",
          unbackedGrantSeqs.length
            ? `付费权益无付款背书${unbackedGrantSeqs.length}笔` : "",
        ].filter(Boolean).join(" · ")}`
      : orderUnpaidRefs.length
        ? `无审计缺口 · 未付订单${orderUnpaidRefs.length}笔`
        : "无审计缺口") +
      (backingQueue.length
        ? ` · 已付待授予${backingQueue.length}笔` : ""),
  };
  // Payment-history face: counts alone never said when the
  // account first/last paid, last ordered or last renewed —
  // win-back and renewal operations rescanned events and
  // drifted on day rounding. Instants derive single-source
  // here; days since latest payment read the same query
  // clock (whole days, floor), no clock stays honestly
  // unknown, never paid stays honestly null.
  const paymentRows = events.filter((e) => e.kind === "payment");
  const orderRows = events.filter((e) => e.kind === "order");
  const renewRows = events.filter((e) => e.kind === "renew");
  const latestPaymentAt = paymentRows.length
    ? paymentRows[paymentRows.length - 1].at : null;
  const daysSinceLatestPayment = latestPaymentAt === null ||
      nowMs === null ? null
    : Math.floor((nowMs - Date.parse(latestPaymentAt)) / DAY);
  const paymentHistory = {
    first_payment_at: paymentRows.length ? paymentRows[0].at : null,
    latest_payment_at: latestPaymentAt,
    latest_order_at: orderRows.length
      ? orderRows[orderRows.length - 1].at : null,
    latest_renew_at: renewRows.length
      ? renewRows[renewRows.length - 1].at : null,
    days_since_latest_payment: daysSinceLatestPayment,
    payment_history_zh: latestPaymentAt === null ? "无付款记录"
      : daysSinceLatestPayment === null
        ? `付款${paymentRows.length}笔 · 最近付款天数未知（未提供当前时间）`
        : `付款${paymentRows.length}笔 · 最近付款${daysSinceLatestPayment}天前`,
  };
  const paidTerm = {
    state: paidState,
    expires_at: expiresAt,
    reminder_at: reminderAt,
    grace_ends_at: graceEndsAt,
    reminder_days: reminderDays,
    grace_days: graceDays,
    days_remaining: expiresMs === null || nowMs === null ? null
      : Math.floor((expiresMs - nowMs) / DAY),
    days_until_reminder: reminderMs === null || nowMs === null ? null
      : Math.max(0, Math.floor((reminderMs - nowMs) / DAY)),
    reminder_due_now: reminderMs === null || nowMs === null ? null
      : nowMs >= reminderMs && paidState !== "expired",
    grace_days_remaining: paidState !== "grace" || expiresMs === null ||
        nowMs === null ? null
      : Math.floor((expiresMs + graceDays * DAY - nowMs) / DAY),
    effective_tier: effectiveTier,
    effective_storage_quota_bytes: effectiveQuota.storage_quota_bytes,
    effective_iot_device_quota: effectiveQuota.iot_device_quota,
    effective_group_quota: effectiveQuota.group_quota,
    effective_data_source_quota: effectiveQuota.data_source_quota,
    readonly: paidState === "grace" || paidState === "expired",
    summary_zh: paidState === "free" ? "免费档，无付费时效"
      : paidState === "unknown" ? "付费时效未知（未提供当前时间）"
      : paidState === "active" ? "付费时效生效中"
      : paidState === "expiring" ? "付费时效即将到期"
      : paidState === "grace" ? "付费时效宽限期，只读保留"
      : "付费时效已过宽限，按免费档",
  };
  return {
    ok: true as const,
    account_id: input.accountId,
    viewer_id: input.viewerId,
    viewer_role: isAdmin && !isOwner ? "admin_audit" : "owner",
    integrity,
    events,
    summary: {
      tier,
      tier_change_pending: tierChangePending,
      tier_effective_now: tierEffectiveNow,
      pending_tier: pendingTier,
      days_until_tier_effective: daysUntilTierEffective,
      tier_change_pending_zh: tierChangePending === null
        ? "降档生效时点未定（未提供当前时间）"
        : tierChangePending
          ? `降档待生效·${daysUntilTierEffective}天后生效·当前仍为${tierLabelZh(tierEffectiveNow!)}`
          : "档位已生效",
      storage_quota_bytes: quota.storage_quota_bytes,
      iot_device_quota: quota.iot_device_quota,
      group_quota: quota.group_quota,
      data_source_quota: quota.data_source_quota,
      effective_storage_quota_bytes: paidTerm.effective_storage_quota_bytes,
      effective_iot_device_quota: paidTerm.effective_iot_device_quota,
      effective_group_quota: paidTerm.effective_group_quota,
      effective_data_source_quota: paidTerm.effective_data_source_quota,
      quota_source: quotaSource,
      data_packs: dataPacks,
      ...dataSourceUsage,
      ...deviceUsage,
      ...groupUsage,
      ...switchCapacityRecord,
      ...tierMoveHistory,
      ...peakRecord,
      ...accountAge,
      expires_at: expiresAt,
      paid_term: paidTerm,
      order_count: events.filter((e) => e.kind === "order").length,
      payment_count: events.filter((e) => e.kind === "payment").length,
      ...paymentLinkage,
      ...paymentHistory,
      renewal_count: events.filter((e) => e.kind === "renew").length,
    },
    price: null,
    purchasable: false,
    sellable: 0,
  };
}
