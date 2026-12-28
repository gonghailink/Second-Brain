// Member four-face contract (order / webhook / renew / refund).
// Membership system = own membership layer + KillBill-style organs
// (catalog/subscription/entitlement/overdue) + Hyperswitch-style
// payment organ (router/mandate/vault), fused, not whole-forked.
// Internal use goes via gw bus directly; this contract is the
// external-user face only. Bus only pulls wire and verifies ticket.
// Fail-closed: sellable=0 / charging=false until helmsman first
// charge + legal gate; every face refuses to move money before that.

import { RESERVED_SWITCHES } from "./membership-tier-switch-core";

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

/** Identity is canonical or refused: a padded id (" e1 ", " u1 ")
 *  is a different string to Set/Map dedup and subscription lookup,
 *  so accepting it lets a replay bypass dedup or mint a shadow
 *  subscription the real account never sees. No trimming into
 *  validity — the caller sends the exact id or fails closed.
 *  Invisible format characters (zero-width, BOM, soft hyphen,
 *  word joiner, bidi controls) are the same variant in disguise:
 *  "e1\u200b" reads as the seen event yet dedups as a new one,
 *  and "u1\u200b" mints a shadow subscription. */
const INVISIBLE_RE = /[\u00ad\u180e\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/;
/** Identity is in canonical Unicode form or refused (body98):
 *  body61 shut invisible format characters, yet a decomposed
 *  ("u\u03011"), compatibility ("\uff55\uff11" fullwidth,
 *  "e\ufb01" ligature) or lone-surrogate spelling still
 *  ordered, activated, entitled, renewed and refunded — it
 *  reads as / folds to an existing identity in downstream
 *  normalising stores yet dedups and looks up as a different
 *  string here, the same shadow-subscription / replay-bypass
 *  variant in another disguise. No normalising into validity:
 *  the caller sends the exact canonical id or fails closed.
 *  Genuine canonical ids (composed Unicode included) pass. */
const LONE_SURROGATE_RE =
  /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/;
/** Identity carries no homoglyph or default-ignorable
 *  respelling either (body99): body61 shut the common
 *  invisible format characters and body98 shut decomposed /
 *  compatibility spellings, yet a Cyrillic/Greek homoglyph
 *  ("\u04351" reading as "e1", "u\u0430" as "ua"), a variation
 *  selector, a combining grapheme joiner or a tag character
 *  still ordered, activated a shadow subscription, entitled,
 *  renewed and refunded — it reads as an existing identity
 *  to every human and log review yet dedups and looks up as
 *  a different string here. No folding into validity: the
 *  caller sends the exact id or fails closed. Genuine ids
 *  (single-script non-Latin included) are untouched. */
const HOMOGLYPH_RE =
  /[\u0391\u0392\u0395\u0397\u0399\u039a\u039c\u039d\u039f\u03a1\u03a4\u03a7\u03b1\u03b5\u03b9\u03ba\u03bd\u03bf\u03c1\u03c4\u03c5\u03c7\u03c9\u0410\u0412\u0415\u041a\u041c\u041d\u041e\u0420\u0421\u0422\u0425\u0430\u0435\u043e\u0440\u0441\u0443\u0445\u0454\u0455\u0456\u0458\u04bb\u0501\u0578\u057d\u0585]/;
const DEFAULT_IGNORABLE_RE =
  /[\u034f\u061c\u115f\u1160\u17b4\u17b5\u180b-\u180d\u3164\ufe00-\ufe0f\uffa0\ufff0-\ufff8\u{1bca0}-\u{1bca3}\u{1d173}-\u{1d182}\u{e0000}-\u{e0fff}]/u;
const canonicalText = (v: string): boolean =>
  v === v.normalize("NFKC") && !LONE_SURROGATE_RE.test(v) &&
  !HOMOGLYPH_RE.test(v) && !DEFAULT_IGNORABLE_RE.test(v);
const cleanId = (v: unknown): v is string =>
  typeof v === "string" && v.length > 0 && v.length <= 128 &&
  v === v.trim() && !/[\u0000-\u001f\u007f]/.test(v) &&
  !INVISIBLE_RE.test(v) && canonicalText(v);
/** Switch names are canonical snake_case or refused: a padded or
 *  respelled reserved name (" call ", "Call") must never slip past
 *  the hardOff/neverSold lists and be trimmed open downstream. */
const SWITCH_RE = /^[a-z][a-z0-9_]{0,63}$/;
const validSwitch = (v: unknown): v is string =>
  typeof v === "string" && SWITCH_RE.test(v);
const validSwitchList = (v: unknown): v is readonly string[] =>
  plainArray(v) && v.length <= 128 && v.every(validSwitch) &&
  new Set(v).size === v.length;
/** Records are plain objects or refused (body93): body92 shut
 *  array-carried state, yet a Date/Map/Set with the judged
 *  fields assigned onto it still ordered, activated, entitled
 *  (admin included), renewed and refunded — a carrier whose
 *  own shape (time value, entries) no face judges and whose
 *  serialised form drops the fields entirely, so the state
 *  judged here is not the state recorded downstream. Config,
 *  catalogue rows, requests, events, ledger and subscription
 *  rows must be plain (or null-prototype) records. */
const plainRecord = (v: unknown): v is Record<string, unknown> => {
  if (!v || typeof v !== "object" || Array.isArray(v)) return false;
  const proto = Object.getPrototypeOf(v);
  if (proto !== Object.prototype && proto !== null) return false;
  // Fields are plain data or refused (body94): body93 shut
  // non-plain carriers, yet a plain object whose judged fields
  // sit behind a getter, a non-enumerable slot or a symbol key
  // still ordered, activated, entitled (admin included),
  // renewed and refunded — a getter can answer one value to
  // the gate and another to the face that records it, and
  // hidden/symbol fields drop out of serialisation entirely,
  // so the state judged here is not the state recorded
  // downstream. Every own key must be an enumerable string
  // data property; genuine records are untouched.
  for (const key of Reflect.ownKeys(v)) {
    if (typeof key !== "string") return false;
    const desc = Object.getOwnPropertyDescriptor(v, key);
    if (!desc || !desc.enumerable || !("value" in desc)) return false;
  }
  return true;
};
/** Records are closed-shape or refused (body96): body94/95
 *  shut getter/hidden/symbol fields and shadow collections,
 *  yet a plain record carrying an unknown extra field
 *  (shadowGrant, an unjudged switches/price/admin claim)
 *  still ordered, activated, entitled (admin included),
 *  renewed and refunded — the extra field serialises and
 *  travels downstream where another face may honour a claim
 *  this contract never judged, so the state judged here is
 *  not the whole state recorded. Every record face admits
 *  exactly its contract fields; genuine records untouched. */
const closedRecord = (
  v: unknown,
  allowed: ReadonlySet<string>,
): v is Record<string, unknown> =>
  plainRecord(v) &&
  Object.keys(v).every((key) => allowed.has(key)) &&
  // Fields are own or refused (body97): body96 shut unknown
  // extra own fields, yet a contract field supplied only by
  // the prototype chain still ordered, activated, entitled
  // (admin included), renewed and refunded — a config missing
  // sellable/charging inherited both open, a subscription row
  // missing paidThroughDay inherited its paid basis, and an
  // event/request missing amountCents or mandateToken
  // inherited the very value each face then judged. The
  // inherited field serialises nowhere, so the state judged
  // here is not the state recorded downstream. Every
  // contract field is either an own field or truly absent;
  // genuine records (own fields, bare optionals) untouched.
  [...allowed].every((key) =>
    Object.prototype.hasOwnProperty.call(v, key) || !(key in v));
const CONFIG_KEYS: ReadonlySet<string> = new Set([
  "catalog", "sellable", "charging", "hardOff", "neverSold", "graceDays",
]);
const ROW_KEYS: ReadonlySet<string> = new Set([
  "tier", "priceCents", "currency", "switches",
]);
const LEDGER_KEYS: ReadonlySet<string> = new Set([
  "seenEventIds", "subscriptions",
]);
const SUB_KEYS: ReadonlySet<string> = new Set([
  "tier", "status", "graceUntilDay", "paidThroughDay",
]);
const ORDER_KEYS: ReadonlySet<string> = new Set([
  "userId", "tier", "period", "idempotencyKey", "amountCents", "currency",
]);
const EVENT_KEYS: ReadonlySet<string> = new Set([
  "id", "type", "userId", "tier", "amountCents", "currency",
  "period", "paidThroughDay",
]);
const RENEW_KEYS: ReadonlySet<string> = new Set([
  "userId", "mandateToken", "idempotencyKey", "tier",
  "amountCents", "currency", "period", "paidThroughDay",
]);
const REFUND_KEYS: ReadonlySet<string> = new Set([
  "userId", "eventId", "amountCents", "currency", "tier",
  "period", "paidThroughDay",
]);
/** Collections are plain or refused (body95): body94 shut
 *  getter/hidden/symbol fields on plain records, yet the
 *  collections inside them still carried shadow state — a
 *  catalog/switches/hardOff array with a getter element, a
 *  hidden or symbol slot or an extra named property, and a
 *  seen-ids Set / subscriptions Map subclassed or carrying
 *  extra properties, ordered, activated, entitled (admin
 *  included), renewed and refunded. A getter element can
 *  answer one row to the gate and another to the face that
 *  records it, and shadow slots drop out of serialisation,
 *  so the state judged here is not the state recorded
 *  downstream. Arrays must be plain dense data arrays;
 *  ledger Set/Map must be the exact built-ins with no own
 *  properties. Genuine collections are untouched. */
const plainArray = (v: unknown): v is readonly unknown[] => {
  if (!Array.isArray(v) || Object.getPrototypeOf(v) !== Array.prototype)
    return false;
  for (const key of Reflect.ownKeys(v)) {
    if (key === "length") continue;
    if (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key) ||
      Number(key) >= v.length) return false;
    const desc = Object.getOwnPropertyDescriptor(v, key);
    if (!desc || !desc.enumerable || !("value" in desc)) return false;
  }
  for (let i = 0; i < v.length; i++)
    if (!Object.prototype.hasOwnProperty.call(v, i)) return false;
  return true;
};
const plainSet = (v: unknown): v is ReadonlySet<unknown> =>
  v instanceof Set && Object.getPrototypeOf(v) === Set.prototype &&
  Reflect.ownKeys(v).length === 0;
const plainMap = (v: unknown): v is ReadonlyMap<unknown, unknown> =>
  v instanceof Map && Object.getPrototypeOf(v) === Map.prototype &&
  Reflect.ownKeys(v).length === 0;
/** Ledger shape is injected state: a null/malformed ledger (seen
 *  ids not a Set, subscriptions not a Map, a null subscription row)
 *  fails closed on every face, never an unhandled throw surfacing
 *  as an opaque 500 on the only granting path. */
function validLedger(ledger: unknown): ledger is MemberLedger {
  // Array-carried state is not the plain record every face
  // judges (body92): an array with seenEventIds/subscriptions
  // assigned onto it passed here and entitled/renewed, while
  // an array subscription row below already failed closed.
  if (!closedRecord(ledger, LEDGER_KEYS)) return false;
  const l = ledger as Record<string, unknown>;
  if (!plainSet(l.seenEventIds) || !plainMap(l.subscriptions))
    return false;
  for (const id of l.seenEventIds) if (!cleanId(id)) return false;
  for (const [userId, sub] of l.subscriptions) {
    if (!cleanId(userId) || !closedRecord(sub, SUB_KEYS)) return false;
    const r = sub as Record<string, unknown>;
    if (!cleanId(r.tier) ||
      (r.status !== "active" && r.status !== "grace" && r.status !== "ended"))
      return false;
    if ("graceUntilDay" in r && r.graceUntilDay !== undefined &&
      !validDay(r.graceUntilDay)) return false;
    if ("paidThroughDay" in r && r.paidThroughDay !== undefined &&
      !validDay(r.paidThroughDay)) return false;
  }
  return true;
}
/** Day counters are integers; NaN/fractional today must never make
 *  grace eternal or mint a NaN graceUntilDay. */
const validDay = (v: unknown): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
const PERIODS: ReadonlySet<string> = new Set(["month", "quarter", "half", "year"]);
/** Mandate tokens are exact vault references: a padded or spaced
 *  token is a different reference downstream, never trimmed into
 *  validity (same canonical rule as ids). */
const cleanMandate = (v: unknown): v is string =>
  typeof v === "string" && v.length > 0 && v.length <= 512 &&
  v === v.trim() && !/[\s\u0000-\u001f\u007f]/.test(v) &&
  !INVISIBLE_RE.test(v) && canonicalText(v);

/** Catalogue entries are injected config: never trust them raw.
 *  Fractional/negative cents, a blank currency, non-string switches,
 *  or a duplicate tier (ambiguous price, first-wins) must fail
 *  closed on every face, not just the webhook amount check.
 *  Returns the one well-formed entry, "unknown", or null (malformed). */
function catalogEntry(
  cfg: MemberContractConfig,
  tier: unknown,
): MemberCatalogEntry | "unknown" | null {
  // Array-carried config is malformed whole (body92): an array
  // with catalog/sellable/charging assigned onto it ordered and
  // entitled here, while webhook/renew/refund already refused
  // it via validConfigShape (body62) — one injected config,
  // judged the same on every face.
  if (
    !closedRecord(cfg, CONFIG_KEYS) ||
    !plainArray(cfg.catalog) || cfg.catalog.length > 256
  ) return null;
  if (!cleanId(tier)) return "unknown";
  let found: MemberCatalogEntry | null = null;
  const seenTiers = new Set<string>();
  let pricedCurrency: string | null = null;
  for (const row of cfg.catalog) {
    if (!closedRecord(row, ROW_KEYS))
      return null; // non-plain catalogue row (body92/93)
    // The catalogue is one injected config, judged whole
    // (body88): a malformed sibling row (negative price, bad
    // currency, empty/reserved switches, a shadow tier name,
    // a priced "free", a duplicate tier anywhere) is malformed
    // config on every face, not just when that tier is named —
    // a null sibling already failed every face, yet a
    // negative-price sibling let the genuine tier order,
    // activate and entitle on a catalogue no face would have
    // accepted whole. An unpriced (null) sibling stays
    // well-formed and blocks only itself (body78/79).
    if (seenTiers.has(row.tier)) return null; // duplicate tier
    seenTiers.add(row.tier);
    // Tier names are canonical lowercase like switch names: a
    // case variant ("Entry", priced "Free") is a shadow tier
    // distinct from the catalogue tier to every lookup, and a
    // priced "Free" slips past the zero-price alignment below
    // that only recognises the exact "free" name.
    if (!validSwitch(row.tier)) return null;
    if (
      row.priceCents !== null &&
      !(Number.isSafeInteger(row.priceCents) && row.priceCents >= 0)
    ) return null;
    // Zero price belongs to the free tier alone, and the free
    // tier is zero-priced: a zero-price paid tier was refused by
    // order/renew yet a 0-amount webhook activated it and the
    // entitlement face granted its switches for no payment, and
    // a priced "free" tier charged for the free bundle. Both
    // shapes are malformed config on every face; an unpriced
    // (null) tier stays pricing_not_set as before.
    if (
      row.priceCents !== null &&
      ((row.tier === "free") !== (row.priceCents === 0))
    ) return null;
    if (typeof row.currency !== "string" || !/^[A-Z]{3}$/.test(row.currency))
      return null;
    // One catalogue, one currency (body90): the superset chain
    // below only compares same-currency rows (body89), so a
    // priced sibling relabelled in another currency evaded the
    // ladder gate whole — a pricier foreign tier dropping a
    // cheaper tier's switch, or a cheaper foreign tier wider
    // than the genuine one, ordered, activated, entitled,
    // renewed and refunded on a catalogue no face could judge
    // as one ladder. Priced rows must share one currency; an
    // unpriced (null) row has no ladder to judge and stays
    // well-formed, blocking only itself (body78/88/89).
    if (row.priceCents !== null) {
      if (pricedCurrency !== null && pricedCurrency !== row.currency)
        return null;
      pricedCurrency = row.currency;
    }
    // A tier with no switches at all is malformed config, not a
    // sellable bundle: order/webhook/renew would charge and
    // activate it while the entitlement face opens nothing —
    // paid for, never granted (same rule as a hardOff tier).
    if (!validSwitchList(row.switches) || row.switches.length === 0)
      return null;
    // A tier carrying a reserved switch is malformed config, not a
    // sellable bundle: reserved names are an intrinsic floor (single
    // source RESERVED_SWITCHES), never dependent on the injected
    // hardOff/neverSold lists being filled in correctly.
    if (row.switches.some((sw) => RESERVED_SWITCHES.has(sw))) return null;
    // Same rule for the configured lists: a tier carrying a
    // hardOff/neverSold switch would sell and activate a switch
    // the entitlement face never opens — paid for, never granted.
    // Malformed lists (not a canonical switch list) are malformed
    // config on every face, not just entitlement: order/webhook/
    // renew/refund must not move money on a shape entitlement
    // already refuses wholesale.
    if (!validSwitchList(cfg.hardOff) || !validSwitchList(cfg.neverSold))
      return null;
    if (row.switches.some((sw) =>
      cfg.hardOff.includes(sw) || cfg.neverSold.includes(sw))) return null;
    if (row.tier === tier) found = row;
  }
  // Tiers are a superset chain (body89, same rule the canvas
  // switch save face enforces): a pricier tier missing a
  // cheaper tier's switch sells "pay more, lose a switch" —
  // order/webhook/renew/refund/entitlement all honoured such
  // a catalogue whole (body88), so an upgrade payment
  // reclaimed switches the cheaper tier had already opened.
  // Priced rows in one currency must nest by price; an
  // unpriced (null) row stays well-formed and blocks only
  // itself (body78/88), equal-price bundles are untouched.
  for (const lo of cfg.catalog) {
    if (lo.priceCents === null) continue;
    for (const hi of cfg.catalog) {
      if (hi.priceCents === null || hi.currency !== lo.currency ||
        (hi.priceCents as number) <= (lo.priceCents as number)) continue;
      if (!lo.switches.every((sw) => hi.switches.includes(sw)))
        return null;
    }
  }
  // No dominated priced tier (body91): the superset chain
  // (body89) still honoured a pricier tier carrying exactly a
  // cheaper tier's switches (pay more, gain nothing), a
  // same-price tier strictly narrower than its sibling, and
  // an identical price+switch bundle under another tier name
  // (ambiguous which tier a payment bought) — order, webhook,
  // entitlement, renewal and refund all moved money on a
  // ladder step that grants nothing. A priced row dominated
  // by another priced row (no dearer, switches a superset,
  // at least one of price/switches strict, or the identical
  // bundle renamed) is malformed config whole; an unpriced
  // (null) row stays well-formed and blocks only itself
  // (body78/88/89/90), a genuine strict ladder is untouched.
  for (const a of cfg.catalog) {
    if (a.priceCents === null) continue;
    for (const b of cfg.catalog) {
      if (b === a || b.priceCents === null) continue;
      const bCovers = a.switches.every((sw) => b.switches.includes(sw));
      if (!bCovers || (b.priceCents as number) > (a.priceCents as number))
        continue;
      if (
        (b.priceCents as number) < (a.priceCents as number) ||
        b.switches.length > a.switches.length ||
        a.tier < b.tier
      ) return null;
    }
  }
  return found ?? "unknown";
}
/** Config itself is injected state: a null/non-object config or
 *  one with no catalogue array must fail closed on every face,
 *  never throw reading graceDays (opaque 500 on the granting
 *  path) and never mint grace/charge/refund on a shape the
 *  catalogue gate already refuses. Order/entitlement already
 *  refuse it via catalogEntry/!cfg; webhook reclaim, renewal
 *  and refund reach graceUntil first, so they check here. */
const validConfigShape = (cfg: unknown): cfg is MemberContractConfig =>
  closedRecord(cfg, CONFIG_KEYS) &&
  plainArray((cfg as unknown as MemberContractConfig).catalog) &&
  (cfg as unknown as MemberContractConfig).catalog.length <= 256;
/** Bad grace config fails closed to no extension, never NaN/forever. */
const graceCap = (cfg: MemberContractConfig): number =>
  Number.isSafeInteger(cfg.graceDays) && cfg.graceDays >= 0 &&
    cfg.graceDays <= 366
    ? cfg.graceDays
    : 0;
const graceUntil = (cfg: MemberContractConfig, todayDay: number): number =>
  todayDay +
  (Number.isSafeInteger(todayDay + graceCap(cfg)) ? graceCap(cfg) : 0);
/** No minting face ever writes an active row carrying a grace
 *  day: activation records tier/status/paid-through only, and
 *  cancel/failure/refund move the row to grace. An active row
 *  with graceUntilDay is a polluted/legacy row whose grace may
 *  already have run out (money back, window closed) while the
 *  status still reads active — entitlement, renewal, refund
 *  and reclaim must not honour it, and a fresh payment rejoins
 *  over it as a dead record instead of being blocked by its
 *  stale paid-through day. */
const pollutedActive = (
  sub: { status: string; graceUntilDay?: number } | undefined,
): boolean => !!sub && sub.status === "active" &&
  sub.graceUntilDay !== undefined;

// ---- Face 1: order (cockpit-only purchase, address never exposed) ----
export interface MemberOrderRequest {
  userId: string;
  tier: MemberTierId;
  period: MemberPeriod;
  idempotencyKey: string;
  /** When named, must match the catalogue on record (body74-76
   *  naming, order face): an order naming another amount or
   *  currency is not the order the user confirmed and must not
   *  silently mint an intent at the catalogue price. Bare
   *  requests naming neither keep the old rule. */
  amountCents?: number;
  currency?: string;
}
export interface MemberOrderIntent {
  ok: true;
  organ: "hyperswitch.router";
  amountCents: number;
  currency: string;
  metadata: { userId: string; tier: MemberTierId; period: MemberPeriod; idempotencyKey: string };
  /** Switches this tier buys, copied from the catalogue row:
   *  the intent face must name the entitlement being bought,
   *  never an empty list the cockpit renders as "buys nothing"
   *  while the contract would grant switches on payment. */
  switches: readonly string[];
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
    !closedRecord(req, ORDER_KEYS) ||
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
  if (
    (req.amountCents !== undefined && req.amountCents !== entry.priceCents) ||
    (req.currency !== undefined && req.currency !== entry.currency)
  ) {
    return { ok: false, reason: "amount_mismatch", granted: false };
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
    // The idempotency key travels with the intent: validating it and
    // then dropping it leaves the payment organ unable to dedupe a
    // retried submission, so the same order could charge twice.
    metadata: { userId: req.userId, tier: req.tier, period: req.period, idempotencyKey: req.idempotencyKey },
    switches: [...entry.switches],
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
  /** Currency the payment organ settled in; when named it must
   *  match the catalogue currency — 1500 minor units of another
   *  currency is not the USD tier price. Bare events without a
   *  currency keep the amount-only rule, same as tier/amount. */
  currency?: string;
  /** Period the payment organ sold; when named the paid-through
   *  day must fit that period's horizon — a month payment must
   *  not activate a year of entitlement. Bare events without a
   *  period keep the longest-period rule, same as currency. */
  period?: MemberPeriod;
  /** Inclusive last entitled day, computed by the payment organ
   *  from the purchased period; required to activate. */
  paidThroughDay?: number;
}
export interface MemberSubscriptionState {
  tier: MemberTierId;
  status: "active" | "grace" | "ended";
  graceUntilDay?: number;
  /** Inclusive last entitled day on record; an active row without
   *  one is a legacy/polluted row and never entitles forever. */
  paidThroughDay?: number;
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
  /** Event identity travels with the outcome (body82): the
   *  ledger organ records and reconciles from this result, so
   *  validating the event naming (body74) and then dropping
   *  id/type/user/tier/amount/currency/period/paid-through
   *  leaves it recording blind — a refused or deduped event
   *  cannot be told from any other. Only a signature-verified,
   *  clean-id event carries identity; bad-signature/bad-event
   *  outcomes carry none, and named fields travel only when
   *  well-formed. Bare events carry identity alone. */
  eventId?: string;
  eventType?: MemberWebhookType;
  userId?: string;
  tier?: MemberTierId;
  amountCents?: number;
  currency?: string;
  period?: MemberPeriod;
  paidThroughDay?: number;
}
const WEBHOOK_TYPES: ReadonlySet<string> = new Set([
  "payment_succeeded", "payment_failed", "refund", "cancel",
]);
const webhookCarry = (event: MemberWebhookEvent) => ({
  eventId: event.id,
  // The type travels only when it is a known webhook type
  // (body86): every other named field already travels only
  // when well-formed (body82), yet an unknown/malformed type
  // ("chargeback", a case variant, a non-string) rode into
  // the ledger outcome typed as MemberWebhookType, so the
  // ledger organ recorded an event kind this contract never
  // judged. Unknown events still refuse unknown_event and
  // duplicate replays still dedup, both carrying id/user
  // identity alone; known types carry as before.
  ...(WEBHOOK_TYPES.has(event.type) ? { eventType: event.type } : {}),
  userId: event.userId,
  // Tier and amount travel only when well-formed (body87):
  // tier names are canonical lowercase (catalogue gate), so a
  // shadow spelling ("Entry", "high tier") riding into the
  // outcome ledgers a tier this contract never judged, and a
  // negative amount ledgers negative money no face accepts.
  // A canonical unknown tier and any non-negative amount
  // (partial, full, over-price) still travel so refusals
  // reconcile; duplicate replays follow the same rule.
  ...(validSwitch(event.tier) ? { tier: event.tier } : {}),
  ...(Number.isSafeInteger(event.amountCents) &&
    (event.amountCents as number) >= 0
    ? { amountCents: event.amountCents }
    : {}),
  ...(typeof event.currency === "string" &&
    /^[A-Z]{3}$/.test(event.currency)
    ? { currency: event.currency }
    : {}),
  ...(event.period !== undefined && PERIODS.has(event.period)
    ? { period: event.period }
    : {}),
  ...(validDay(event.paidThroughDay)
    ? { paidThroughDay: event.paidThroughDay }
    : {}),
});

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
    !closedRecord(event, EVENT_KEYS) ||
    !validDay(todayDay) ||
    !cleanId(event.id) || !cleanId(event.userId)
  ) {
    return { ok: false, reason: "bad_event", dedup: false, ledgerFirst: false, next: ledger };
  }
  if (!validConfigShape(cfg) || !validLedger(ledger)) {
    return { ok: false, reason: "bad_event", dedup: false, ledgerFirst: false, next: ledger };
  }
  if (ledger.seenEventIds.has(event.id)) {
    return { ok: true, reason: "duplicate_event", dedup: true, ledgerFirst: false, next: ledger, ...webhookCarry(event) };
  }
  const seen = new Set(ledger.seenEventIds);
  seen.add(event.id);
  const subs = new Map(ledger.subscriptions);
  if (event.type === "payment_succeeded") {
    const entry = catalogEntry(cfg, event.tier);
    if (entry === "unknown") {
      return { ok: false, reason: "unknown_tier", dedup: false, ledgerFirst: true, next: { seenEventIds: seen, subscriptions: subs }, ...webhookCarry(event) };
    }
    if (
      entry === null ||
      entry.priceCents === null ||
      event.amountCents !== entry.priceCents ||
      (event.currency !== undefined && event.currency !== entry.currency)
    ) {
      return { ok: false, reason: "amount_mismatch", dedup: false, ledgerFirst: true, next: { seenEventIds: seen, subscriptions: subs }, ...webhookCarry(event) };
    }
    // Activation records when the paid period ends: a payment
    // event with no paid-through day (or one already past) would
    // mint an active row whose entitlement never expires, and a
    // later cheaper/shorter payment must never shorten the
    // paid-through day already on record.
    const cur = subs.get(event.userId);
    // Refund-shortened grace (graceUntilDay before the paid-through
    // day) means the money is already back: the refunded period
    // must neither block rejoining at a lower tier/shorter period
    // nor lend its paid-through day as a horizon base for a jump.
    const refundedGrace = !!cur && cur.status === "grace" &&
      validDay(cur.paidThroughDay) && validDay(cur.graceUntilDay) &&
      (cur.graceUntilDay as number) < (cur.paidThroughDay as number);
    // An ended row entitles nothing and cannot renew or refund:
    // its stale paid-through day is a dead record, so like the
    // refunded period it must neither block rejoining at a lower
    // tier/shorter period nor lend a horizon base for a jump
    // beyond one year from today in a single payment.
    const endedRow = !!cur && cur.status === "ended";
    // A polluted grace row the entitlement face already refuses
    // (no grace day, or a grace horizon past the configured
    // grace) is likewise dead: its stale paid-through day must
    // neither block rejoining at a lower tier/shorter period
    // nor lend a horizon base for a jump. Well-formed cancel
    // grace and late-failure grace stay protected below.
    const pollutedGrace = !!cur && cur.status === "grace" &&
      validDay(cur.paidThroughDay) &&
      (!validDay(cur.graceUntilDay) ||
        (cur.graceUntilDay as number) >
          Math.max(todayDay, cur.paidThroughDay as number) + graceCap(cfg));
    // A row whose tier is not in the catalogue (unknown or a
    // malformed entry) entitles nothing and cannot renew or
    // refund: like the ended row it is dead, so its stale
    // paid-through day must neither block rejoining at a known
    // tier/shorter period nor lend a horizon base for a jump.
    // The downgrade gate below already refuses every tier
    // change away from an unknown entry, which without this
    // exemption locked the account out until the stale day
    // passed instead of letting a fresh payment rejoin.
    // Same rule for an unpriced tier (body78): the row entitles
    // nothing and renewal/refund refuse it pricing_not_set, so
    // its stale paid-through day is likewise a dead record —
    // without this exemption a fresh payment at a priced or
    // free tier had to buy through the stale day (or jump a
    // year beyond it in one payment) to rejoin at all.
    const unknownTierRow = !!cur &&
      (cur.status === "active" || cur.status === "grace") &&
      (() => { const e = catalogEntry(cfg, cur.tier);
        return e === "unknown" || e === null ||
          e.priceCents === null; })();
    const deadRecord = refundedGrace || endedRow || pollutedGrace ||
      unknownTierRow || pollutedActive(cur);
    // One payment buys at most the longest period (year): a
    // far-future paid-through day would mint near-eternal
    // entitlement from a single period price. Stacked renewal
    // may extend one year beyond the day already on record,
    // never jump further in one event.
    const horizonBase = deadRecord ? todayDay : Math.max(
      todayDay,
      cur && validDay(cur.paidThroughDay) ? cur.paidThroughDay : todayDay,
    );
    // A named period binds the horizon to that period (calendar
    // maximum days, stacked on the day already on record); an
    // unknown period name is a malformed event, never silently
    // widened to the year horizon.
    const PERIOD_DAYS: Record<MemberPeriod, number> = {
      month: 31, quarter: 92, half: 183, year: 366,
    };
    if (
      (event.period !== undefined && !PERIODS.has(event.period)) ||
      !validDay(event.paidThroughDay) || event.paidThroughDay < todayDay ||
      event.paidThroughDay > horizonBase +
        (event.period === undefined ? 366 : PERIOD_DAYS[event.period]) ||
      (!deadRecord && cur && validDay(cur.paidThroughDay) &&
        event.paidThroughDay < cur.paidThroughDay)
    ) {
      return { ok: false, reason: "bad_event", dedup: false, ledgerFirst: true, next: { seenEventIds: seen, subscriptions: subs }, ...webhookCarry(event) };
    }
    // A cheaper/narrower payment never downgrades a tier already
    // paid ahead: the switches bought through paidThroughDay stay
    // until that day passes, in grace after cancel/failure too —
    // grace preserves the paid period, it is not a downgrade door.
    // For a grace row the protected horizon is its grace day,
    // not the paid-through day alone: cancel/failure grace
    // entitles through graceUntilDay, so a narrower payment
    // inside that window (paid period already past, grace not
    // yet run out) must not reclaim switches days early either.
    // An active row keeps the body40/41 rule (downgrade after
    // the paid period still works), upgrade (superset switches)
    // and any tier change after the grace window ends remain
    // allowed, and dead records stay exempt above.
    const downgradeProtected = !!cur && validDay(cur.paidThroughDay) &&
      (cur.status === "active"
        ? (cur.paidThroughDay as number) >= todayDay
        : cur.status === "grace" && validDay(cur.graceUntilDay) &&
          (cur.graceUntilDay as number) >= todayDay);
    if (
      !deadRecord && downgradeProtected &&
      cur && cur.tier !== entry.tier
    ) {
      const curEntry = catalogEntry(cfg, cur.tier);
      if (
        curEntry === "unknown" || curEntry === null ||
        !curEntry.switches.every((sw) => entry.switches.includes(sw))
      ) {
        return { ok: false, reason: "bad_event", dedup: false, ledgerFirst: true, next: { seenEventIds: seen, subscriptions: subs }, ...webhookCarry(event) };
      }
    }
    subs.set(event.userId, {
      tier: entry.tier, status: "active", paidThroughDay: event.paidThroughDay,
    });
  } else if (event.type === "refund" || event.type === "cancel" || event.type === "payment_failed") {
    const cur = subs.get(event.userId);
    // A reclaim event with no live subscription on record
    // reclaims nothing: reporting ok (and carrying a named
    // tier/amount, body82) ledgers a refund/cancel/failure
    // that never happened against this account, and the
    // naming gate below never even ran. Missing and ended
    // rows refuse no_active_subscription like the refund and
    // renewal faces; ledger first still records the event.
    if (!cur || cur.status === "ended") {
      return { ok: false, reason: "no_active_subscription", dedup: false, ledgerFirst: true, next: { seenEventIds: seen, subscriptions: subs }, ...webhookCarry(event) };
    }
    if (pollutedActive(cur)) {
      return { ok: false, reason: "no_active_subscription", dedup: false, ledgerFirst: true, next: { seenEventIds: seen, subscriptions: subs }, ...webhookCarry(event) };
    }
    // Same dead-record rule for the other rows the entitlement
    // face already refuses wholesale (body83 missing/ended,
    // body78/79 unknown/unpriced tier, body49 bare grace): a
    // bare active row (no paid-through basis), an active/grace
    // row on an unknown/malformed/unpriced tier, or a polluted
    // grace row (no paid-through day, no grace day, or a grace
    // horizon past the configured grace) entitles nothing, so
    // a reclaim webhook against it reclaims nothing — yet
    // cancel/failure minted a bare grace row and reported ok,
    // and payment_failed on polluted grace fell through ok
    // untouched, ledgering a reclaim that never happened.
    // Well-formed active/grace rows reclaim as before; ledger
    // first still records the event, state stays untouched.
    const reclaimEntry = catalogEntry(cfg, cur.tier);
    if (
      !validDay(cur.paidThroughDay) ||
      reclaimEntry === "unknown" || reclaimEntry === null ||
      reclaimEntry.priceCents === null ||
      (cur.status === "grace" &&
        (!validDay(cur.graceUntilDay) ||
          (cur.graceUntilDay as number) >
            Math.max(todayDay, cur.paidThroughDay as number) + graceCap(cfg)))
    ) {
      return { ok: false, reason: "no_active_subscription", dedup: false, ledgerFirst: true, next: { seenEventIds: seen, subscriptions: subs }, ...webhookCarry(event) };
    }
    // Expired rows reclaim nothing either (body85): an active
    // row whose paid period plus configured grace already ended,
    // or a grace row past its grace day, entitles nothing and
    // cannot renew or refund — yet cancel minted a grace row
    // already in the past and reported ok, and payment_failed
    // on expired grace fell through ok untouched, ledgering a
    // reclaim that never happened. The last entitled day still
    // reclaims, and late payment failure on an active row stays
    // the overdue organ's legit retry trigger (body39/48), so
    // only cancel (active/grace) and failure (grace) refuse.
    if (
      (event.type === "cancel" &&
        ((cur.status === "active" &&
          graceUntil(cfg, cur.paidThroughDay as number) < todayDay) ||
          (cur.status === "grace" &&
            (cur.graceUntilDay as number) < todayDay))) ||
      (event.type === "payment_failed" && cur.status === "grace" &&
        (cur.graceUntilDay as number) < todayDay)
    ) {
      return { ok: false, reason: "no_active_subscription", dedup: false, ledgerFirst: true, next: { seenEventIds: seen, subscriptions: subs }, ...webhookCarry(event) };
    }
    // A reclaim event that names a tier/amount/currency must
    // match the subscription on record: an entry-tier refund
    // (or an over-price/negative amount, or a refund settled
    // in another currency) must never reclaim switches bought
    // at the high tier. Bare cancel/failure events with no
    // tier/amount/currency remain accepted as before.
    // Same naming rule for period/paid-through day (body70
    // period binding, reclaim side): a cancel/refund/failure
    // naming another period's paid-through day, or an unknown
    // period name, is not this subscription's reclaim event
    // and must not reclaim switches bought through the day
    // on record. Bare events naming neither remain accepted.
    if (cur && (cur.status === "active" || cur.status === "grace") &&
      (event.tier !== undefined || event.amountCents !== undefined ||
        event.currency !== undefined || event.period !== undefined ||
        event.paidThroughDay !== undefined)) {
      const entry = catalogEntry(cfg, cur.tier);
      if (
        (event.period !== undefined && !PERIODS.has(event.period)) ||
        (event.paidThroughDay !== undefined &&
          event.paidThroughDay !== cur.paidThroughDay) ||
        (event.tier !== undefined && event.tier !== cur.tier) ||
        (event.currency !== undefined &&
          (entry === "unknown" || entry === null ||
            event.currency !== entry.currency)) ||
        (event.amountCents !== undefined &&
          (!Number.isSafeInteger(event.amountCents) ||
            // Zero is the free tier's full price (body65 zero-price
            // alignment): naming it reclaims like any full-price
            // event, while zero against a paid tier still fails
            // the equality check below as a partial amount.
            event.amountCents < 0 || entry === "unknown" ||
            entry === null || entry.priceCents === null ||
            event.amountCents > entry.priceCents ||
            // A partial amount never reclaims (settled design,
            // body71 refund): a 1-cent goodwill refund, a cancel
            // naming a partial amount, or a failed partial
            // attempt must not reclaim switches bought at the
            // full tier price. Only a full-price reclaim event
            // (or a bare event naming no amount, as before)
            // enters grace.
            event.amountCents !== entry.priceCents))
      ) {
        return { ok: false, reason: "amount_mismatch", dedup: false, ledgerFirst: true, next: { seenEventIds: seen, subscriptions: subs }, ...webhookCarry(event) };
      }
    }
    // A bare active row (no paid-through day) or one whose paid
    // period plus configured grace already ended has no refund
    // basis: a late refund webhook must not mint fresh grace
    // from today and resurrect entitlement with the money back,
    // the same row the refund face already refuses (body50).
    // Late cancel/failure remains the overdue organ's legit
    // grace trigger (body48). Ledger first records the event.
    if (
      event.type === "refund" && cur && cur.status === "active" &&
      (!validDay(cur.paidThroughDay) ||
        graceUntil(cfg, cur.paidThroughDay as number) < todayDay)
    ) {
      return { ok: false, reason: "no_active_subscription", dedup: false, ledgerFirst: true, next: { seenEventIds: seen, subscriptions: subs }, ...webhookCarry(event) };
    }
    // Same rule on the grace branch below: a polluted grace row
    // the entitlement face already refuses (no paid-through day,
    // no grace day, a horizon past the configured grace, or
    // grace already expired) must not refund-webhook into fresh
    // grace from today — that resurrects switches the row never
    // entitled, with the money already back. Well-formed cancel
    // grace and late-failure grace (body48) still refund.
    if (
      event.type === "refund" && cur && cur.status === "grace" &&
      (!validDay(cur.paidThroughDay) || !validDay(cur.graceUntilDay) ||
        (cur.graceUntilDay as number) < todayDay ||
        (cur.graceUntilDay as number) >
          Math.max(todayDay, cur.paidThroughDay as number) + graceCap(cfg))
    ) {
      return { ok: false, reason: "no_active_subscription", dedup: false, ledgerFirst: true, next: { seenEventIds: seen, subscriptions: subs }, ...webhookCarry(event) };
    }
    // Same rule for cancel: a polluted grace row the entitlement
    // face already refuses (no grace day, or a horizon past the
    // configured grace) must not cancel-webhook into a repaired
    // grace row that entitles — the cancel cap below would mint
    // paid-through plus configured grace onto a row with no
    // well-formed grace basis. Well-formed cancel/late-failure
    // grace still caps as before; ledger first records the event.
    if (
      event.type === "cancel" && cur && cur.status === "grace" &&
      validDay(cur.paidThroughDay) &&
      (!validDay(cur.graceUntilDay) ||
        (cur.graceUntilDay as number) >
          Math.max(todayDay, cur.paidThroughDay as number) + graceCap(cfg))
    ) {
      return { ok: false, reason: "no_active_subscription", dedup: false, ledgerFirst: true, next: { seenEventIds: seen, subscriptions: subs }, ...webhookCarry(event) };
    }
    if (cur && cur.status === "grace" && event.type === "refund") {
      // Refund after cancel/failure: the money is back, so the
      // paid-period grace preserved by body39 ends — grace runs
      // from the refund day and never extends past the day
      // already on record. Cancel/failure after a refund stays
      // ignored below, so it can never re-extend this.
      const refundGrace = graceUntil(cfg, todayDay);
      subs.set(event.userId, {
        tier: cur.tier,
        status: "grace",
        graceUntilDay: validDay(cur.graceUntilDay)
          ? Math.min(cur.graceUntilDay, refundGrace)
          : refundGrace,
        ...(validDay(cur.paidThroughDay)
          ? { paidThroughDay: cur.paidThroughDay }
          : {}),
      });
    } else if (cur && cur.status === "grace" && event.type === "cancel" &&
      validDay(cur.paidThroughDay)) {
      // Cancel during grace only preserves the paid period
      // (body57): late-failure grace minted from the failure day
      // is a retry window, not paid entitlement, so cancelling
      // inside it reclaims switches at paid-through plus the
      // configured grace instead of leaving them open to the
      // failure-day horizon. Taking the earlier of the grace on
      // record and that cap means cancel after a refund or an
      // earlier cancel never extends grace either. A bare grace
      // row with no paid-through day stays untouched below: the
      // entitlement face already refuses it.
      const cancelCap = graceUntil(cfg, cur.paidThroughDay as number);
      subs.set(event.userId, {
        tier: cur.tier,
        status: "grace",
        graceUntilDay: validDay(cur.graceUntilDay)
          ? Math.min(cur.graceUntilDay, cancelCap)
          : cancelCap,
        paidThroughDay: cur.paidThroughDay,
      });
    } else if (cur && cur.status === "active") {
      // Overdue organ: grace first, downgrade after, never delete data.
      // Grace/ended subs are never re-extended or resurrected here.
      // Cancel / payment failure stops future charging, it does not
      // claw back a period already paid for: grace runs from the
      // paid-through day when that is still ahead. A refund returns
      // the money, so its grace runs from the refund day instead.
      // Cancel only preserves the paid period: its grace base is
      // the paid-through day itself, never the cancel day, so a
      // cancel inside/after the grace window cannot extend grace
      // past paid-through plus configured grace or resurrect an
      // expired row. Late payment failure remains the overdue
      // organ's retry trigger (body39/48), grace from failure day.
      const graceBase = event.type === "refund"
        ? todayDay
        : event.type === "cancel"
          ? (validDay(cur.paidThroughDay) ? cur.paidThroughDay : todayDay)
          : Math.max(todayDay, validDay(cur.paidThroughDay) ? cur.paidThroughDay : todayDay);
      subs.set(event.userId, {
        tier: cur.tier,
        status: "grace",
        graceUntilDay: graceUntil(cfg, graceBase),
        ...(validDay(cur.paidThroughDay)
          ? { paidThroughDay: cur.paidThroughDay }
          : {}),
      });
    }
  } else {
    return { ok: false, reason: "unknown_event", dedup: false, ledgerFirst: true, next: { seenEventIds: seen, subscriptions: subs }, ...webhookCarry(event) };
  }
  return { ok: true, dedup: false, ledgerFirst: true, next: { seenEventIds: seen, subscriptions: subs }, ...webhookCarry(event) };
}

// ---- Face 3: renew (CIT stored card, off-session MIT via mandate) ----
export interface MemberRenewRequest {
  userId: string;
  mandateToken: string | null;
  idempotencyKey: string;
  /** When named, must match the subscription/catalogue on record
   *  (body74/75 naming, renewal face): a renewal naming another
   *  tier, amount, currency, unknown period, or another
   *  period's paid-through day is not this subscription's
   *  renewal and must not charge its mandate. Bare requests
   *  naming none keep the old rule. */
  tier?: MemberTierId;
  amountCents?: number;
  currency?: string;
  period?: MemberPeriod;
  paidThroughDay?: number;
}
export type MemberRenewResult =
  | { ok: true; organ: "hyperswitch.mandate"; mode: "off_session_mit"; amountCents: number; currency: string; card: "token_only"; idempotencyKey: string; mandateToken: string; userId: string; tier: MemberTierId;
      /** Named period / record paid-through day travel with the
       *  intent (body80): validating the naming (body76) and then
       *  dropping it leaves the payment organ charging without
       *  knowing which period it sold, so the follow-up webhook
       *  arrives bare and its horizon widens to a full year
       *  (body70) — a month renewal could activate a year of
       *  switches, and a year renewal could stack from the
       *  wrong base day. Bare renewals carry neither, as before. */
      period?: MemberPeriod; paidThroughDay?: number }
  | { ok: false; reason: ContractRefusal };

export function createMemberRenewal(
  cfg: MemberContractConfig,
  ledger: MemberLedger,
  req: MemberRenewRequest,
  todayDay: number,
): MemberRenewResult {
  // Renewal judges the row against the configured grace horizon,
  // so it takes the same clock as the webhook/refund/entitlement
  // faces: without today it cannot tell a polluted future grace
  // day from legit late-failure grace minted today.
  if (
    !closedRecord(req, RENEW_KEYS) ||
    !validDay(todayDay) ||
    !cleanId(req.userId) || !cleanId(req.idempotencyKey)
  ) return { ok: false, reason: "bad_request" };
  if (!validConfigShape(cfg) || !validLedger(ledger))
    return { ok: false, reason: "bad_request" };
  const sub = ledger.subscriptions.get(req.userId);
  // Unknown/polluted status is not a subscription: only active or
  // grace may renew, ended and anything else fail closed.
  if (!sub || (sub.status !== "active" && sub.status !== "grace") ||
    pollutedActive(sub))
    return { ok: false, reason: "no_active_subscription" };
  // Refund-shortened grace (graceUntilDay before the paid-through
  // day) means the money is already back: off-session MIT renewal
  // would charge the mandate again with no new order consent.
  // Rejoining goes through a fresh order (body45), never renewal.
  // Cancel/failure grace keeps the paid period, so retry renewal
  // there remains allowed.
  if (
    sub.status === "grace" && validDay(sub.paidThroughDay) &&
    validDay(sub.graceUntilDay) && sub.graceUntilDay < sub.paidThroughDay
  ) return { ok: false, reason: "no_active_subscription" };
  // A legacy/polluted row the entitlement face already refuses
  // (active with no paid-through day, grace with no grace day or
  // a grace horizon past the configured grace) must not mint an
  // off-session charge: renewal follows the same well-formed-row
  // rule as entitlement (body48), not the old flat +366 ceiling
  // that let a 7-day-grace config renew on a grace day 200 days
  // out. Cancel grace (paid-through + configured grace) and
  // late-failure grace (failure day + configured grace) both
  // stay inside max(today, paidThroughDay) + graceCap.
  // The horizon ceiling is only half the window: an active row
  // whose paid period plus configured grace already ended, or a
  // grace row past its grace day, entitles nothing and cannot
  // refund — charging its mandate long after expiry, with no
  // fresh order consent, is the same dead-row charge. The last
  // entitled day itself (paid-through + grace, or the grace day)
  // still renews; rejoining after that goes through a new order.
  if (
    !validDay(sub.paidThroughDay) ||
    (sub.status === "active" &&
      graceUntil(cfg, sub.paidThroughDay as number) < todayDay) ||
    (sub.status === "grace" &&
      (!validDay(sub.graceUntilDay) ||
        (sub.graceUntilDay as number) < todayDay ||
        (sub.graceUntilDay as number) >
          Math.max(todayDay, sub.paidThroughDay as number) + graceCap(cfg)))
  ) return { ok: false, reason: "no_active_subscription" };
  if (!cleanMandate(req.mandateToken))
    return { ok: false, reason: "no_mandate" };
  const entry = catalogEntry(cfg, sub.tier);
  if (
    entry === "unknown" || entry === null || entry.priceCents === null ||
    (entry.priceCents === 0 && sub.tier !== "free")
  ) return { ok: false, reason: "pricing_not_set" };
  if (
    (req.tier !== undefined && req.tier !== sub.tier) ||
    (req.amountCents !== undefined && req.amountCents !== entry.priceCents) ||
    (req.currency !== undefined && req.currency !== entry.currency) ||
    (req.period !== undefined && !PERIODS.has(req.period)) ||
    (req.paidThroughDay !== undefined &&
      req.paidThroughDay !== sub.paidThroughDay)
  ) return { ok: false, reason: "amount_mismatch" };
  if (cfg.sellable !== 1) return { ok: false, reason: "sellable_closed" };
  if (cfg.charging !== true) return { ok: false, reason: "charging_closed" };
  return {
    ok: true,
    organ: "hyperswitch.mandate",
    mode: "off_session_mit",
    amountCents: entry.priceCents,
    currency: entry.currency,
    card: "token_only",
    idempotencyKey: req.idempotencyKey,
    // The mandate token and identity travel with the intent:
    // validating the token and then dropping it leaves the payment
    // organ with nothing to charge off-session (same dropped-field
    // failure as the idempotency key in body35).
    mandateToken: req.mandateToken,
    userId: req.userId,
    tier: sub.tier,
    ...(req.period !== undefined ? { period: req.period } : {}),
    ...(req.paidThroughDay !== undefined
      ? { paidThroughDay: req.paidThroughDay }
      : {}),
  };
}

// ---- Face 4: refund (grace, switches follow tier after grace) ----
export interface MemberRefundRequest {
  userId: string;
  eventId: string;
  amountCents: number;
  /** When named, must match the catalogue currency (body63). */
  currency?: string;
  /** When named, must match the subscription on record (body74
   *  reclaim naming, refund face): a refund naming another tier,
   *  an unknown period, or another period's paid-through day is
   *  not this subscription's refund and must not reclaim its
   *  switches. Bare requests naming none keep the old rule. */
  tier?: MemberTierId;
  period?: MemberPeriod;
  paidThroughDay?: number;
}
export type MemberRefundResult =
  | { ok: true; status: "grace"; graceUntilDay: number; deleteData: false;
      /** Amount/currency/identity travel with the result
       *  (body81): the payment organ executes and ledgers the
       *  refund from this outcome, so validating the naming
       *  (body75) and then dropping amount, currency, event id
       *  and tier leaves it refunding and recording blind —
       *  the same dropped-field failure as the renewal period
       *  in body80. Named period / record paid-through day
       *  travel too; bare refunds carry neither, as before. */
      userId: string; eventId: string; tier: MemberTierId;
      amountCents: number; currency: string;
      period?: MemberPeriod; paidThroughDay?: number }
  | { ok: false; reason: ContractRefusal };

export function applyMemberRefund(
  cfg: MemberContractConfig,
  ledger: MemberLedger,
  req: MemberRefundRequest,
  todayDay: number,
): MemberRefundResult {
  if (
    !closedRecord(req, REFUND_KEYS) ||
    !validDay(todayDay) ||
    !cleanId(req.eventId) || !cleanId(req.userId)
  ) {
    return { ok: false, reason: "bad_event" };
  }
  if (!validConfigShape(cfg) || !validLedger(ledger))
    return { ok: false, reason: "bad_event" };
  const sub = ledger.subscriptions.get(req.userId);
  // A bare active row (no paid-through day) or one whose paid
  // period plus configured grace already ended has no refund
  // basis: the entitlement and renewal faces already refuse
  // such legacy/polluted/expired rows, so the refund face must
  // not mint fresh grace (or return the money) on them either.
  if (
    !sub || sub.status !== "active" || pollutedActive(sub) ||
    !validDay(sub.paidThroughDay) ||
    graceUntil(cfg, sub.paidThroughDay as number) < todayDay
  ) {
    return { ok: false, reason: "no_active_subscription" };
  }
  if (ledger.seenEventIds.has(req.eventId)) return { ok: false, reason: "duplicate_event" };
  // Zero is the free tier's full price: the equality check below
  // admits it for free and refuses it as partial for paid tiers.
  if (!Number.isSafeInteger(req.amountCents) || req.amountCents < 0) {
    return { ok: false, reason: "amount_mismatch" };
  }
  // Never refund more than the tier price on record, and a
  // partial refund never downgrades: only the full tier price
  // returned enters grace and reclaims switches after it.
  const entry = catalogEntry(cfg, sub.tier);
  if (
    entry === "unknown" || entry === null || entry.priceCents === null ||
    req.amountCents !== entry.priceCents ||
    (req.currency !== undefined && req.currency !== entry.currency) ||
    (req.tier !== undefined && req.tier !== sub.tier) ||
    (req.period !== undefined && !PERIODS.has(req.period)) ||
    (req.paidThroughDay !== undefined &&
      req.paidThroughDay !== sub.paidThroughDay)
  ) {
    return { ok: false, reason: "amount_mismatch" };
  }
  return {
    ok: true, status: "grace", graceUntilDay: graceUntil(cfg, todayDay),
    deleteData: false,
    userId: req.userId, eventId: req.eventId, tier: sub.tier,
    amountCents: entry.priceCents, currency: entry.currency,
    ...(req.period !== undefined ? { period: req.period } : {}),
    ...(req.paidThroughDay !== undefined
      ? { paidThroughDay: req.paidThroughDay }
      : {}),
  };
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
    !validConfigShape(cfg) ||
    !validSwitchList(cfg.hardOff) || !validSwitchList(cfg.neverSold) ||
    !cleanId(userId) || !validSwitch(switchName) || !validDay(todayDay) ||
    !validLedger(ledger)
  ) return false;
  // Reserved floor first: matrix/call/strategist_api/matrix_social/
  // matrix_group_chat stay closed for everyone incl. admin even if
  // the injected hardOff/neverSold lists arrive empty or regressed;
  // config lists only ever add names on top of the floor.
  if (
    RESERVED_SWITCHES.has(switchName) ||
    cfg.hardOff.includes(switchName) || cfg.neverSold.includes(switchName)
  ) {
    return false;
  }
  // The catalogue is judged whole before the admin superset
  // (body88/95): a malformed catalogue (shadow collection
  // carrier included) entitles nobody, admin included.
  if (catalogEntry(cfg, "free") === null) return false;
  // Only exact boolean true is admin; a truthy polluted flag grants
  // nothing beyond the subscription itself.
  if (isAdmin === true) return true;
  const sub = ledger.subscriptions.get(userId);
  if (!sub) return false;
  // Unknown/polluted status never entitles.
  if (sub.status !== "active" && sub.status !== "grace") return false;
  // Grace horizon: a legit grace day is at most the configured
  // grace past the later of today and the paid-through day (the
  // minting faces add exactly that many days). The old flat +366
  // ceiling let a polluted row mint up to a year of entitlement
  // under a 7-day grace config; bound it by the config itself.
  // A bare grace row with no paid-through day has no paid basis
  // at all: the active and renewal faces already refuse such
  // legacy/polluted rows, so grace must not entitle on a lone
  // graceUntilDay inside the configured window either.
  if (
    sub.status === "grace" &&
    (!validDay(sub.paidThroughDay) ||
      !validDay(sub.graceUntilDay) || (sub.graceUntilDay as number) < todayDay ||
      (sub.graceUntilDay as number) >
        Math.max(todayDay, sub.paidThroughDay as number) + graceCap(cfg))
  ) {
    return false;
  }
  // Expiry reclaims switches: active entitles through the
  // paid-through day plus the configured grace window, then
  // stops — never forever on a one-period payment.
  if (
    sub.status === "active" &&
    (pollutedActive(sub) || !validDay(sub.paidThroughDay) ||
      graceUntil(cfg, sub.paidThroughDay as number) < todayDay)
  ) {
    return false;
  }
  const entry = catalogEntry(cfg, sub.tier);
  // An unpriced tier (priceCents null) is pricing_not_set on
  // every money face — order, webhook, renewal and refund all
  // refuse it — so the entitlement face must not open its
  // switches either: a legacy/polluted row on an unpriced tier
  // would otherwise grant paid switches with no price on
  // record and no payment basis. The free tier's zero price
  // and any priced tier still entitle as before; admin
  // superset above is untouched, reserved floor still first.
  return entry !== "unknown" && entry !== null &&
    entry.priceCents !== null
    ? entry.switches.includes(switchName)
    : false;
}
