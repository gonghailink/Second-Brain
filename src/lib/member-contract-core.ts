// Member four-face contract (order / webhook / renew / refund).
// Membership system = own membership layer + KillBill-style organs
// (catalog/subscription/entitlement/overdue) + Hyperswitch-style
// payment organ (router/mandate/vault), fused, not whole-forked.
// Internal use goes via gw bus directly; this contract is the
// external-user face only. Bus only pulls wire and verifies ticket.
// Fail-closed: sellable=0 / charging=false until helmsman first
// charge + legal gate; every face refuses to move money before that.

export const MEMBER_CONTRACT_VERSION = 1 as const;

export type MemberTierId = string;
export type MemberPeriod = "month" | "quarter" | "half" | "year";

export interface MemberCatalogEntry {
  tier: MemberTierId;
  /** Config-driven, never hard-coded in judging logic; null = unpriced. */
  priceCents: number | null;
  currency: string;
  switches: readonly string[];
}

export interface MemberContractConfig {
  catalog: readonly MemberCatalogEntry[];
  sellable: 0 | 1;
  charging: boolean;
  /** Switches hard-off for everyone incl. admin (OFF_RESERVED). */
  hardOff: readonly string[];
  /** Never sold to anyone incl. admin (NEVER_SOLD). */
  neverSold: readonly string[];
  graceDays: number;
}

export type ContractRefusal =
  | "unknown_tier"
  | "pricing_not_set"
  | "sellable_closed"
  | "charging_closed"
  | "bad_signature"
  | "duplicate_event"
  | "unknown_event"
  | "no_mandate"
  | "no_active_subscription"
  | "amount_mismatch"
  | "bad_event"
  | "bad_request";

const cleanId = (v: unknown): v is string =>
  typeof v === "string" && v.trim().length > 0 && v.trim().length <= 128;
/** Day counters are integers; NaN/fractional today must never make
 *  grace eternal or mint a NaN graceUntilDay. */
const validDay = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= 0;
const PERIODS: ReadonlySet<string> = new Set(["month", "quarter", "half", "year"]);

/** Catalogue entries are injected config: never trust them raw.
 *  Fractional/negative cents, a blank currency, non-string switches,
 *  or a duplicate tier (ambiguous price, first-wins) must fail
 *  closed on every face, not just the webhook amount check.
 *  Returns the one well-formed entry, "unknown", or null (malformed). */
function catalogEntry(
  cfg: MemberContractConfig,
  tier: unknown,
): MemberCatalogEntry | "unknown" | null {
  if (!cfg || !Array.isArray(cfg.catalog) || cfg.catalog.length > 256)
    return null;
  if (!cleanId(tier)) return "unknown";
  let found: MemberCatalogEntry | null = null;
  for (const row of cfg.catalog) {
    if (!row || typeof row !== "object") return null;
    if (row.tier !== tier) continue;
    if (found) return null; // duplicate tier: ambiguous price
    if (
      row.priceCents !== null &&
      !(Number.isInteger(row.priceCents) && row.priceCents >= 0)
    ) return null;
    if (typeof row.currency !== "string" || !/^[A-Z]{3}$/.test(row.currency))
      return null;
    if (!Array.isArray(row.switches) || row.switches.length > 128)
      return null;
    for (const sw of row.switches) if (!cleanId(sw)) return null;
    found = row;
  }
  return found ?? "unknown";
}
/** Bad grace config fails closed to no extension, never NaN/forever. */
const graceUntil = (cfg: MemberContractConfig, todayDay: number): number =>
  todayDay +
  (Number.isInteger(cfg.graceDays) && cfg.graceDays >= 0 ? cfg.graceDays : 0);

// ---- Face 1: order (cockpit-only purchase, address never exposed) ----
export interface MemberOrderRequest {
  userId: string;
  tier: MemberTierId;
  period: MemberPeriod;
  idempotencyKey: string;
}
export interface MemberOrderIntent {
  ok: true;
  organ: "hyperswitch.router";
  amountCents: number;
  currency: string;
  metadata: { userId: string; tier: MemberTierId; period: MemberPeriod };
  /** Card data never enters cockpit/bus/D1; vault token only. */
  card: "token_only";
  granted: false;
  sellable: 0 | 1;
  charging: boolean;
}
export type MemberOrderResult =
  | MemberOrderIntent
  | { ok: false; reason: ContractRefusal; granted: false };

export function createMemberOrder(
  cfg: MemberContractConfig,
  req: MemberOrderRequest,
): MemberOrderResult {
  if (
    !req || typeof req !== "object" ||
    !cleanId(req.userId) || !cleanId(req.idempotencyKey) ||
    !PERIODS.has(req.period)
  ) {
    return { ok: false, reason: "bad_request", granted: false };
  }
  const entry = catalogEntry(cfg, req.tier);
  if (entry === "unknown")
    return { ok: false, reason: "unknown_tier", granted: false };
  if (
    entry === null ||
    entry.priceCents === null ||
    (entry.priceCents === 0 && req.tier !== "free")
  ) {
    return { ok: false, reason: "pricing_not_set", granted: false };
  }
  if (cfg.sellable !== 1) {
    return { ok: false, reason: "sellable_closed", granted: false };
  }
  // Only exact boolean true charges: a truthy non-boolean config
  // value ("yes", 1) is a closed charging face, never an open one.
  if (cfg.charging !== true) {
    return { ok: false, reason: "charging_closed", granted: false };
  }
  return {
    ok: true,
    organ: "hyperswitch.router",
    amountCents: entry.priceCents,
    currency: entry.currency,
    metadata: { userId: req.userId, tier: req.tier, period: req.period },
    card: "token_only",
    granted: false,
    sellable: cfg.sellable,
    charging: cfg.charging,
  };
}

// ---- Face 2: webhook (verify, dedupe, ledger first, then state) ----
export type MemberWebhookType =
  | "payment_succeeded"
  | "payment_failed"
  | "refund"
  | "cancel";
export interface MemberWebhookEvent {
  id: string;
  type: MemberWebhookType;
  userId: string;
  tier?: MemberTierId;
  amountCents?: number;
}
export interface MemberSubscriptionState {
  tier: MemberTierId;
  status: "active" | "grace" | "ended";
  graceUntilDay?: number;
}
export interface MemberLedger {
  seenEventIds: ReadonlySet<string>;
  subscriptions: ReadonlyMap<string, MemberSubscriptionState>;
}
export interface MemberWebhookOutcome {
  ok: boolean;
  reason?: ContractRefusal;
  dedup: boolean;
  /** Ledger entry appended before any state change; never dual-write. */
  ledgerFirst: boolean;
  next: MemberLedger;
}

export function applyMemberWebhook(
  cfg: MemberContractConfig,
  ledger: MemberLedger,
  event: MemberWebhookEvent,
  signatureValid: boolean,
  todayDay: number,
): MemberWebhookOutcome {
  // Only exact boolean true is a verified signature.
  if (signatureValid !== true) {
    return { ok: false, reason: "bad_signature", dedup: false, ledgerFirst: false, next: ledger };
  }
  if (
    !event || typeof event !== "object" || !validDay(todayDay) ||
    !cleanId(event.id) || !cleanId(event.userId)
  ) {
    return { ok: false, reason: "bad_event", dedup: false, ledgerFirst: false, next: ledger };
  }
  if (ledger.seenEventIds.has(event.id)) {
    return { ok: true, reason: "duplicate_event", dedup: true, ledgerFirst: false, next: ledger };
  }
  const seen = new Set(ledger.seenEventIds);
  seen.add(event.id);
  const subs = new Map(ledger.subscriptions);
  if (event.type === "payment_succeeded") {
    const entry = catalogEntry(cfg, event.tier);
    if (entry === "unknown") {
      return { ok: false, reason: "unknown_tier", dedup: false, ledgerFirst: true, next: { seenEventIds: seen, subscriptions: subs } };
    }
    if (
      entry === null ||
      entry.priceCents === null ||
      event.amountCents !== entry.priceCents
    ) {
      return { ok: false, reason: "amount_mismatch", dedup: false, ledgerFirst: true, next: { seenEventIds: seen, subscriptions: subs } };
    }
    subs.set(event.userId, { tier: entry.tier, status: "active" });
  } else if (event.type === "refund" || event.type === "cancel" || event.type === "payment_failed") {
    const cur = subs.get(event.userId);
    if (cur && cur.status === "active") {
      // Overdue organ: grace first, downgrade after, never delete data.
      // Grace/ended subs are never re-extended or resurrected here.
      subs.set(event.userId, {
        tier: cur.tier,
        status: "grace",
        graceUntilDay: graceUntil(cfg, todayDay),
      });
    }
  } else {
    return { ok: false, reason: "unknown_event", dedup: false, ledgerFirst: true, next: { seenEventIds: seen, subscriptions: subs } };
  }
  return { ok: true, dedup: false, ledgerFirst: true, next: { seenEventIds: seen, subscriptions: subs } };
}

// ---- Face 3: renew (CIT stored card, off-session MIT via mandate) ----
export interface MemberRenewRequest {
  userId: string;
  mandateToken: string | null;
  idempotencyKey: string;
}
export type MemberRenewResult =
  | { ok: true; organ: "hyperswitch.mandate"; mode: "off_session_mit"; amountCents: number; currency: string; card: "token_only" }
  | { ok: false; reason: ContractRefusal };

export function createMemberRenewal(
  cfg: MemberContractConfig,
  ledger: MemberLedger,
  req: MemberRenewRequest,
): MemberRenewResult {
  if (
    !req || typeof req !== "object" ||
    !cleanId(req.userId) || !cleanId(req.idempotencyKey)
  ) return { ok: false, reason: "bad_request" };
  const sub = ledger.subscriptions.get(req.userId);
  // Unknown/polluted status is not a subscription: only active or
  // grace may renew, ended and anything else fail closed.
  if (!sub || (sub.status !== "active" && sub.status !== "grace"))
    return { ok: false, reason: "no_active_subscription" };
  if (
    typeof req.mandateToken !== "string" ||
    !req.mandateToken.trim() || req.mandateToken.trim().length > 512
  ) return { ok: false, reason: "no_mandate" };
  const entry = catalogEntry(cfg, sub.tier);
  if (
    entry === "unknown" || entry === null || entry.priceCents === null ||
    (entry.priceCents === 0 && sub.tier !== "free")
  ) return { ok: false, reason: "pricing_not_set" };
  if (cfg.sellable !== 1) return { ok: false, reason: "sellable_closed" };
  if (cfg.charging !== true) return { ok: false, reason: "charging_closed" };
  return {
    ok: true,
    organ: "hyperswitch.mandate",
    mode: "off_session_mit",
    amountCents: entry.priceCents,
    currency: entry.currency,
    card: "token_only",
  };
}

// ---- Face 4: refund (grace, switches follow tier after grace) ----
export interface MemberRefundRequest {
  userId: string;
  eventId: string;
  amountCents: number;
}
export type MemberRefundResult =
  | { ok: true; status: "grace"; graceUntilDay: number; deleteData: false }
  | { ok: false; reason: ContractRefusal };

export function applyMemberRefund(
  cfg: MemberContractConfig,
  ledger: MemberLedger,
  req: MemberRefundRequest,
  todayDay: number,
): MemberRefundResult {
  if (
    !req || typeof req !== "object" || !validDay(todayDay) ||
    !cleanId(req.eventId) || !cleanId(req.userId)
  ) {
    return { ok: false, reason: "bad_event" };
  }
  const sub = ledger.subscriptions.get(req.userId);
  if (!sub || sub.status !== "active") {
    return { ok: false, reason: "no_active_subscription" };
  }
  if (ledger.seenEventIds.has(req.eventId)) return { ok: false, reason: "duplicate_event" };
  if (!Number.isInteger(req.amountCents) || req.amountCents <= 0) {
    return { ok: false, reason: "amount_mismatch" };
  }
  // Never refund more than the tier price on record.
  const entry = catalogEntry(cfg, sub.tier);
  if (
    entry === "unknown" || entry === null || entry.priceCents === null ||
    req.amountCents > entry.priceCents
  ) {
    return { ok: false, reason: "amount_mismatch" };
  }
  return { ok: true, status: "grace", graceUntilDay: graceUntil(cfg, todayDay), deleteData: false };
}

// ---- Entitlement conclusion the bus reads (bus never judges itself) ----
export function memberEntitlement(
  cfg: MemberContractConfig,
  ledger: MemberLedger,
  userId: string,
  switchName: string,
  isAdmin: boolean,
  todayDay: number,
): boolean {
  if (
    !cfg || !Array.isArray(cfg.hardOff) || !Array.isArray(cfg.neverSold) ||
    !cleanId(userId) || !cleanId(switchName) || !validDay(todayDay)
  ) return false;
  if (cfg.hardOff.includes(switchName) || cfg.neverSold.includes(switchName)) {
    return false;
  }
  // Only exact boolean true is admin; a truthy polluted flag grants
  // nothing beyond the subscription itself.
  if (isAdmin === true) return true;
  const sub = ledger.subscriptions.get(userId);
  if (!sub) return false;
  // Unknown/polluted status never entitles.
  if (sub.status !== "active" && sub.status !== "grace") return false;
  if (
    sub.status === "grace" &&
    (!validDay(sub.graceUntilDay) || (sub.graceUntilDay as number) < todayDay)
  ) {
    return false;
  }
  const entry = catalogEntry(cfg, sub.tier);
  return entry !== "unknown" && entry !== null
    ? entry.switches.includes(switchName)
    : false;
}
