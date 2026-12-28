// Flexible pricing (掌舵人 2026-12-23 16:16: 价格在衍生会员系统
// 里面灵活设置). Prices are NOT hardcoded: admin sets four-tier
// monthly prices, data-pack prices, term discount (months paid)
// and region coefficients in the backend; every change is audited
// (who/when/old/new/reason) and bumps config version. Default is
// price=null everywhere = not on sale, sellable=0; setting a price
// alone never opens payment (purchasable stays false until payment
// opening, a reserved decision). Old users keep their locked price
// for 2 renewal cycles, then rises cap at +10% per cycle.
import { REGION_PRICING_TIERS } from "./region-pricing-core";

export type FlexTier = "free" | "entry" | "medium" | "advanced";
export type FlexTerm = "monthly" | "quarterly" | "semiannual" | "annual";

export interface PriceAuditEntry {
  seq: number;
  actor: string;
  field: string;
  old_value: number | null;
  new_value: number | null;
  at: string;
  reason: string;
}

export interface FlexiblePricingConfig {
  version: number;
  tier_monthly_cents: Record<FlexTier, number | null>;
  data_pack_monthly_cents: Record<string, number | null>;
  // Merchant addon switches (店铺/广告位另外收费): fixed two
  // keys, admin-set monthly cents, null = price pending.
  addon_monthly_cents: Record<string, number | null>;
  term_months_paid: Record<FlexTerm, number | null>;
  region_coefficient: Record<string, number>;
  audit: PriceAuditEntry[];
  sellable: 0;
}

export function defaultFlexiblePricing(): FlexiblePricingConfig {
  return {
    version: 0,
    tier_monthly_cents: { free: 0, entry: null, medium: null, advanced: null },
    data_pack_monthly_cents: {},
    addon_monthly_cents: { virtual_shop: null, virtual_ads: null },
    term_months_paid: { monthly: 1, quarterly: null, semiannual: null, annual: 10 },
    region_coefficient: Object.fromEntries(
      REGION_PRICING_TIERS.map((t) => [t.tier, t.relative_coefficient]),
    ),
    audit: [],
    sellable: 0,
  };
}


// Strict audit timestamp: ISO-8601 with explicit timezone only.
// Date.parse alone accepts "Dec 23 2026", timezone-less local times
// (ambiguous ordering across zones) and rolls impossible dates
// over (2026-02-31 -> Mar 3); all three corrupt audit chronology.
// Seconds are required, same canonical stamp as tier-config
// core and the cockpit frontend: "T16:20+08:00" is a second
// spelling of one instant and must not enter the audit chain.
const AUDIT_TIME_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?(Z|([+-])(\d{2}):(\d{2}))$/;
const CLOCK_SKEW_MS = 5 * 60 * 1000;
// A price audit cannot predate the system: entries before 2020 are
// forged backdating, not chronology.
const AUDIT_EPOCH_MS = Date.UTC(2020, 0, 1);
export function parseAuditTime(at: unknown): number {
  // Canonical form only: no surrounding whitespace to trim away —
  // the stored string must be exactly the timestamp it claims.
  if (typeof at !== "string") return NaN;
  const m = AUDIT_TIME_RE.exec(at);
  if (!m) return NaN;
  const [y, mo, d, h, mi, sec, frac] = [m[1], m[2], m[3], m[4], m[5], m[6], (m[7] ?? "0").padEnd(3, "0")].map(Number);
  if (h > 23 || mi > 59 || sec > 59) return NaN;
  const utcMs = Date.UTC(y, mo - 1, d, h, mi, sec, frac);
  const back = new Date(utcMs);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return NaN;
  if (m[8] === "Z") return utcMs >= AUDIT_EPOCH_MS ? utcMs : NaN;
  const offH = Number(m[10]); const offM = Number(m[11]);
  // Real-world offsets only: -12:00 .. +14:00.
  const maxOffH = m[9] === "+" ? 14 : 12;
  if (offH > maxOffH || offM > 59 || (offH === maxOffH && offM > 0)) return NaN;
  // Real zone offsets are quarter hours (+05:45, -03:30...);
  // +08:37 is a fake zone shifting the audit instant silently.
  if ((offH * 60 + offM) % 15 !== 0) return NaN;
  // RFC3339 -00:00 means "unknown local offset", not UTC.
  if (m[9] === "-" && offH === 0 && offM === 0) return NaN;
  const offset = (offH * 60 + offM) * 60000;
  const ms = m[9] === "+" ? utcMs - offset : utcMs + offset;
  return ms >= AUDIT_EPOCH_MS ? ms : NaN;
}
function resolveNowMs(now?: string | number): number {
  if (now === undefined) return Date.now();
  const ms = typeof now === "number"
    ? (Number.isSafeInteger(now) ? now : NaN)
    : parseAuditTime(now);
  // Same epoch floor both spellings: a string clock before 2020
  // is refused by parseAuditTime, so a numeric clock (0, -1,
  // epoch-1) must not validate/quote as of before the system
  // existed while the string form fails closed.
  if (ms < AUDIT_EPOCH_MS) return NaN;
  // An injected clock is a test/admin convenience, not a licence
  // to legitimise future-dated audit entries: a clock ahead of
  // the real clock (beyond skew) would wave a 2099 entry through
  // write and stored replay alike. Same gate as tier-config,
  // which parses its injected now against Date.now(). A past
  // clock stays allowed (deterministic replay/quote).
  return ms > Date.now() + CLOCK_SKEW_MS ? NaN : ms;
}

const TIERS = ["free", "entry", "medium", "advanced"];
const TERMS = ["monthly", "quarterly", "semiannual", "annual"];
const TERM_MONTHS: Record<FlexTerm, number> = { monthly: 1, quarterly: 3, semiannual: 6, annual: 12 };

// Audit attribution shape: non-empty, unpadded, no control characters
// (newline/tab injection into audit logs), bounded length. Same gate
// as tier-config attribution: invisible/bidi format chars, blank
// fillers, variation selectors and tag chars let a price-change
// signature render as a different actor than the stored bytes
// (spoofing); non-NFC or lone-surrogate signatures display identical
// to another signature or mangle on storage round-trip. Fail-closed
// at write and on stored replay (cleanStr below). Line/paragraph
// separators break audit log lines like a newline, non-ASCII
// spaces display as a regular space (same display, different
// stored signature), and noncharacters/annotation anchors render
// blank — all refused too; a plain ASCII space stays legal.
// The \p{Cf} gate covers whole format-char families the
// explicit ranges missed (Arabic/Syriac/Kaithi signs, deprecated
// U+206A-206F, Egyptian/shorthand/musical format controls).
const cleanAttribution = (v: unknown): v is string => {
  if (typeof v !== "string" || v.length === 0 || v.length > 500 ||
      v !== v.trim() || v !== v.normalize("NFC")) return false;
  for (const ch of v) {
    const cp = ch.codePointAt(0) as number;
    if (cp >= 0xd800 && cp <= 0xdfff) return false;
    // Plane-end noncharacters (U+1FFFE/U+1FFFF ... U+10FFFF) render
    // blank/box like U+FFFE/U+FFFF in the regex below.
    if ((cp & 0xfffe) === 0xfffe) return false;
  }
  return !/[\u0000-\u001f\u007f-\u009f\u00a0\u00ad\u034f\u061c\u115f\u1160\u1680\u17b4\u17b5\u180b-\u180f\u2000-\u200f\u2028\u2029\u202a-\u202e\u202f\u205f\u2060-\u2064\u2066-\u2069\u2800\u3000\u3164\ufe00-\ufe0f\ufeff\uffa0\ufdd0-\ufdef\ufff0-\ufffb\ufffe\uffff\u{E0001}\u{E0020}-\u{E007F}\u{E0100}-\u{E01EF}]/u.test(v) && !/\p{Cf}/u.test(v);
};
// Canonical audit field: exactly "kind:key", one colon only. A
// multi-colon field ("tier:medium:extra") used to parse as
// tier:medium and silently drop the tail in write + replay.
const canonicalFieldParts = (field: unknown): [string, string] | null => {
  if (typeof field !== "string") return null;
  const parts = field.split(":");
  return parts.length === 2 && parts[0].length > 0 && parts[1].length > 0
    ? [parts[0], parts[1]] : null;
};
// Prototype-chain keys are never legitimate field keys: pack:__proto__
// assignment is a silent no-op (audit claims a price that was never
// stored) and region:constructor/toString pass an `in` check via
// Object.prototype, writing a function/object into audit old_value.
const RESERVED_KEYS = new Set(["__proto__", "constructor", "prototype"]);
// Pack keys are SKUs, bounded like every other stored string
// (actor/reason cap at 500): an unbounded pack:<key> wrote an
// arbitrarily long key into the audit chain and stored config,
// which replay then carries forever. 64 chars is a shape bound,
// not a price — pack prices stay admin-settable. Same bound at
// write, in stored replay, and on quote pack entries; the quote
// pack list itself is capped so breakdown cannot echo an
// unbounded distinct-pack list back to the caller.
const PACK_KEY_RE = /^[a-z0-9_-]{1,64}$/;
const MAX_QUOTE_PACKS = 128;
const ownKey = (obj: object, key: string) =>
  Object.prototype.hasOwnProperty.call(obj, key);
// Batch failure echo: failed_field named the offending field
// raw, so a malformed field name (unbounded, or carrying a
// JSON "\ud800" lone surrogate) was echoed whole into the
// admin response — UTF-8 encoding then silently rewrites the
// half-character to U+FFFD, corrupting the diagnostic. Every
// legitimate field fits 128 chars (longest: pack:<64-char
// SKU>); echo only a bounded lone-surrogate-free name, omit
// the echo otherwise. The refusal itself is unchanged.
const echoableField = (field: string): string | undefined => {
  if (field.length === 0 || field.length > 128) return undefined;
  for (let i = 0; i < field.length; i++) {
    const c = field.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const d = field.charCodeAt(i + 1);
      if (!(d >= 0xdc00 && d <= 0xdfff)) return undefined;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return undefined;
  }
  return field;
};
// Exact input shape (same gate renewal already has): ghost keys
// beside the declared fields — sellable/purchasable on a price
// set, discount_cents on a quote — were silently swallowed, so
// the caller believed they took effect while only the plain
// price/quote was stored/quoted. Required keys plus optional
// `now` only; anything else fails closed.
const exactInputKeys = (input: object, required: string[]): boolean => {
  const keys = Object.keys(input);
  return required.every((k) => keys.includes(k)) &&
    keys.every((k) => k === "now" || required.includes(k));
};
// Multiplier numeric boundary: term months-paid and region
// coefficients are hundredth-precision values (candidates 2.85,
// 5.4, 0.35). A micro value like 0.0000001 passed the old (0,cap]
// check and rounded a paid quote to 0 cents — effectively free.
const isHundredth = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) &&
  Math.abs(v * 100 - Math.round(v * 100)) < 1e-9;
// Tier monthly prices are monotonic up the tiers (superset rule,
// same as tier-config core): a higher tier never cheaper than a
// lower one. Unpriced (null) tiers are skipped, but priced tiers
// must stay ordered across an unpriced middle — entry 3000 /
// medium null / advanced 1000 is an inversion, not a pending
// price. Equal prices are allowed; values stay admin-settable.
const tierPricesMonotonic = (m: Record<FlexTier, number | null>): boolean => {
  let lastPriced: number | null = null;
  for (const t of TIERS) {
    const v = m?.[t as FlexTier];
    if (v === null || v === undefined) continue;
    if (lastPriced !== null && v < lastPriced) return false;
    lastPriced = v;
  }
  return true;
};

// Term discount monotonicity: a longer term never costs more per
// month than a shorter one (周期越长越划算). Compare months-paid
// per granted month across priced terms, skipping unpriced (null)
// middle terms — quarterly 1.5/3=0.5 with annual 10/12=0.833 is an
// inversion even with semiannual pending. Exact integer cross-
// multiplication on hundredth-precision values; equal allowed.
const termDiscountMonotonic = (m: Record<FlexTerm, number | null>): boolean => {
  let prev: { paid100: number; months: number } | null = null;
  for (const t of TERMS) {
    const v = m?.[t as FlexTerm];
    if (v === null || v === undefined) continue;
    const cur = { paid100: Math.round(v * 100), months: TERM_MONTHS[t as FlexTerm] };
    if (prev && prev.paid100 * cur.months < cur.paid100 * prev.months) return false;
    prev = cur;
  }
  return true;
};

// Region coefficient monotonicity: developed is the baseline and
// lower income levels step DOWN (按发达国家收入水平定价). Each
// coefficient alone in (0,2] still allowed low=2 with developed=0.2
// — low-income users paying 10x developed. Non-increasing along
// REGION_PRICING_TIERS order; equal allowed, values stay settable.
const regionCoefficientMonotonic = (m: Record<string, number>): boolean => {
  let prev: number | null = null;
  for (const t of REGION_PRICING_TIERS) {
    const v = m?.[t.tier];
    if (typeof v !== "number" || !Number.isFinite(v)) return false;
    if (prev !== null && v > prev) return false;
    prev = v;
  }
  return true;
};

// Config integrity: a tampered/stale stored config must never quote.
// version must equal audit length, audit seq continuous, sellable
// pinned 0, free tier pinned 0, prices null or positive integer
// cents, term months-paid within the term length (monthly fixed 1),
// region coefficients in (0,2], audit entries fully attributed.
export function validateFlexiblePricingConfig(
  config: FlexiblePricingConfig,
  now?: string | number,
): { ok: true } | { ok: false; reason: string } {
  const bad = (reason: string) => ({ ok: false as const, reason });
  if (!config || typeof config !== "object" || Array.isArray(config)) return bad("config_missing");
  // Top-level shape exact: a ghost key (e.g. purchasable:true smuggled
  // into stored config) or a missing map must never validate.
  const CONFIG_KEYS = ["version", "tier_monthly_cents", "data_pack_monthly_cents", "addon_monthly_cents", "term_months_paid", "region_coefficient", "audit", "sellable"];
  // Legacy stored config (pre-addon leg) lacks the map: read as
  // both addons price-pending, never as priced. Any other
  // missing/ghost key still fails closed.
  const hasAddon = "addon_monthly_cents" in config;
  const wantKeys = hasAddon ? CONFIG_KEYS : CONFIG_KEYS.filter((k) => k !== "addon_monthly_cents");
  if (Object.keys(config).length !== wantKeys.length || !wantKeys.every((k) => k in config)) return bad("config_shape_invalid");
  const addonMap: Record<string, number | null> = hasAddon
    ? config.addon_monthly_cents : { virtual_shop: null, virtual_ads: null };
  for (const m of [config.tier_monthly_cents, config.data_pack_monthly_cents, addonMap, config.term_months_paid, config.region_coefficient]) {
    if (!m || typeof m !== "object" || Array.isArray(m)) return bad("config_shape_invalid");
  }
  const nowMs = resolveNowMs(now);
  if (!Number.isFinite(nowMs)) return bad("now_invalid");
  if (config.sellable !== 0) return bad("sellable_not_zero");
  if (!Array.isArray(config.audit) || config.version !== config.audit.length) return bad("version_audit_mismatch");
  let prevAt = -Infinity;
  const AUDIT_KEYS = ["seq", "actor", "field", "old_value", "new_value", "at", "reason"];
  const cleanStr = cleanAttribution;
  const cleanVal = (v: unknown) => v === null || (typeof v === "number" && Number.isFinite(v));
  for (let i = 0; i < config.audit.length; i++) {
    const a = config.audit[i] as PriceAuditEntry | null;
    // Entry shape first: a malformed stored entry (null, non-string
    // attribution, ghost keys, padded strings, string values) must
    // fail closed here, never throw into quote/admin paths.
    if (
      !a || typeof a !== "object" || Array.isArray(a) ||
      Object.keys(a).length !== AUDIT_KEYS.length ||
      !AUDIT_KEYS.every((k) => k in a) ||
      !cleanStr(a.actor) || !canonicalFieldParts(a.field) || !cleanStr(a.reason) ||
      !cleanVal(a.old_value) || !cleanVal(a.new_value)
    ) return bad("audit_entry_invalid");
    const atMs = parseAuditTime(a.at);
    // Chronology: strict ISO+timezone timestamp, never backdated vs
    // previous entry, never future-dated beyond clock skew (a future
    // entry would take effect now and lock out later legit changes),
    // attribution non-blank, and no no-op entries (old === new).
    if (a.seq !== i + 1 || !Number.isFinite(atMs) || atMs < prevAt || atMs > nowMs + CLOCK_SKEW_MS || a.old_value === a.new_value) return bad("audit_entry_invalid");
    prevAt = atMs;
  }
  if (config.tier_monthly_cents?.free !== 0) return bad("free_tier_not_zero");
  for (const t of TIERS.filter((x) => x !== "free")) {
    const v = config.tier_monthly_cents?.[t as FlexTier];
    if (v !== null && (!Number.isSafeInteger(v) || (v as number) <= 0)) return bad("tier_price_invalid");
  }
  if (!tierPricesMonotonic(config.tier_monthly_cents)) return bad("tier_price_monotonicity_broken");
  for (const v of Object.values(config.data_pack_monthly_cents ?? {})) {
    if (v !== null && (!Number.isSafeInteger(v) || (v as number) <= 0)) return bad("pack_price_invalid");
  }
  if (Object.keys(addonMap).sort().join(",") !== "virtual_ads,virtual_shop") return bad("addon_price_invalid");
  for (const v of Object.values(addonMap)) {
    if (v !== null && (!Number.isSafeInteger(v) || (v as number) <= 0)) return bad("addon_price_invalid");
  }
  for (const term of TERMS) {
    const v = config.term_months_paid?.[term as FlexTerm];
    if (v !== null && (!isHundredth(v) || !(v > 0) || v > TERM_MONTHS[term as FlexTerm])) return bad("term_discount_invalid");
  }
  if (config.term_months_paid?.monthly !== 1) return bad("monthly_not_one");
  if (!termDiscountMonotonic(config.term_months_paid)) return bad("term_discount_monotonicity_broken");
  for (const v of Object.values(config.region_coefficient ?? {})) {
    if (!isHundredth(v) || !(v > 0) || v > 2) return bad("region_coefficient_invalid");
  }
  if (!regionCoefficientMonotonic(config.region_coefficient)) return bad("region_coefficient_monotonicity_broken");
  // Audit replay integrity: replaying the audit chain from the
  // default config must reproduce the stored config exactly, and
  // every entry's old_value must match the replayed state. A price
  // changed silently, a forged old/new chain, a ghost pack/region
  // key, or an unknown audit field all fail closed (no quote).
  const replay = defaultFlexiblePricing();
  const applyField = (field: string, value: number | null): { old: number | null } | null => {
    const parts = canonicalFieldParts(field);
    if (!parts) return null;
    const [kind, key] = parts;
    if (kind === "tier" && TIERS.includes(key) && key !== "free") {
      if (value !== null && (!Number.isSafeInteger(value) || value <= 0)) return null;
      const old = replay.tier_monthly_cents[key as FlexTier];
      replay.tier_monthly_cents[key as FlexTier] = value;
      return { old };
    }
    if (kind === "pack" && PACK_KEY_RE.test(key ?? "") && !RESERVED_KEYS.has(key)) {
      if (value !== null && (!Number.isSafeInteger(value) || value <= 0)) return null;
      const old = ownKey(replay.data_pack_monthly_cents, key) ? replay.data_pack_monthly_cents[key] : null;
      replay.data_pack_monthly_cents[key] = value;
      return { old };
    }
    if (kind === "addon" && (key === "virtual_shop" || key === "virtual_ads")) {
      if (value !== null && (!Number.isSafeInteger(value) || value <= 0)) return null;
      const old = replay.addon_monthly_cents[key];
      replay.addon_monthly_cents[key] = value;
      return { old };
    }
    if (kind === "term" && key?.endsWith("_months_paid") && TERMS.includes(key.slice(0, -12))) {
      const term = key.slice(0, -12) as FlexTerm;
      if (value !== null && (!isHundredth(value) || !(value > 0) || value > TERM_MONTHS[term])) return null;
      if (term === "monthly" && value !== 1) return null;
      const old = replay.term_months_paid[term];
      replay.term_months_paid[term] = value;
      return { old };
    }
    if (kind === "region" && ownKey(replay.region_coefficient, key)) {
      if (value === null || !isHundredth(value) || !(value > 0) || value > 2) return null;
      const old = replay.region_coefficient[key];
      replay.region_coefficient[key] = value;
      return { old };
    }
    return null;
  };
  for (let i = 0; i < config.audit.length; i++) {
    const a = config.audit[i];
    const applied = applyField(a.field, a.new_value);
    if (!applied || applied.old !== a.old_value) return bad("audit_replay_mismatch");
    // Batch atomic repricing writes consecutive entries with one
    // actor/at/reason and judges monotonicity on the final state;
    // replay mirrors that: check at each group end, not inside a
    // group whose intermediate step inverts. A lone entry is its
    // own group, so single-set chains keep the per-entry check.
    const nextEntry = config.audit[i + 1];
    const groupEnd = !nextEntry || nextEntry.actor !== a.actor ||
      nextEntry.at !== a.at || nextEntry.reason !== a.reason;
    if (!groupEnd) continue;
    if (!tierPricesMonotonic(replay.tier_monthly_cents)) return bad("audit_replay_mismatch");
    if (!termDiscountMonotonic(replay.term_months_paid)) return bad("audit_replay_mismatch");
    if (!regionCoefficientMonotonic(replay.region_coefficient)) return bad("audit_replay_mismatch");
  }
  const sameMap = (x: Record<string, unknown>, y: Record<string, unknown>) => {
    const kx = Object.keys(x ?? {}).sort();
    const ky = Object.keys(y ?? {}).sort();
    return kx.length === ky.length && kx.every((k, i) => k === ky[i] && x[k] === y[k]);
  };
  if (
    !sameMap(replay.tier_monthly_cents, config.tier_monthly_cents) ||
    !sameMap(replay.data_pack_monthly_cents, config.data_pack_monthly_cents ?? {}) ||
    !sameMap(replay.addon_monthly_cents, addonMap) ||
    !sameMap(replay.term_months_paid, config.term_months_paid) ||
    !sameMap(replay.region_coefficient, config.region_coefficient ?? {})
  ) return bad("audit_replay_mismatch");
  return { ok: true };
}

// One field write into a working copy, no monotonicity verdict:
// single set checks it right after, batch checks only the final
// state so a whole repricing whose intermediate step inverts
// (entry raised past the old medium before medium moves) lands
// atomically instead of forcing the admin to order the steps.
function applyPriceField(
  next: FlexiblePricingConfig,
  field: string,
  v: number | null,
): { ok: true; old: number | null } | { ok: false; reason: string } {
  const fieldParts = canonicalFieldParts(field);
  if (!fieldParts) return { ok: false, reason: "unknown_field" };
  const [kind, key] = fieldParts;
  let old: number | null;
  if (kind === "tier" && TIERS.includes(key)) {
    if (key === "free") return { ok: false, reason: "free_tier_fixed_zero" };
    if (v !== null && (!Number.isSafeInteger(v) || v <= 0)) return { ok: false, reason: "invalid_price" };
    old = next.tier_monthly_cents[key as FlexTier];
    next.tier_monthly_cents[key as FlexTier] = v;
  } else if (kind === "pack" && PACK_KEY_RE.test(key ?? "") && !RESERVED_KEYS.has(key)) {
    if (v !== null && (!Number.isSafeInteger(v) || v <= 0)) return { ok: false, reason: "invalid_price" };
    old = ownKey(next.data_pack_monthly_cents, key) ? next.data_pack_monthly_cents[key] : null;
    next.data_pack_monthly_cents[key] = v;
  } else if (kind === "addon" && (key === "virtual_shop" || key === "virtual_ads")) {
    if (v !== null && (!Number.isSafeInteger(v) || v <= 0)) return { ok: false, reason: "invalid_price" };
    if (!next.addon_monthly_cents) next.addon_monthly_cents = { virtual_shop: null, virtual_ads: null };
    old = next.addon_monthly_cents[key];
    next.addon_monthly_cents[key] = v;
  } else if (kind === "term" && key?.endsWith("_months_paid") && TERMS.includes(key.slice(0, -12))) {
    const term = key.slice(0, -12) as FlexTerm;
    if (v !== null && (!isHundredth(v) || !(v > 0) || v > TERM_MONTHS[term])) return { ok: false, reason: "invalid_term_discount" };
    if (term === "monthly" && v !== 1) return { ok: false, reason: "monthly_fixed_one" };
    old = next.term_months_paid[term];
    next.term_months_paid[term] = v;
  } else if (kind === "region" && ownKey(next.region_coefficient, key)) {
    if (v === null || !isHundredth(v) || !(v > 0) || v > 2) return { ok: false, reason: "invalid_coefficient" };
    old = next.region_coefficient[key];
    next.region_coefficient[key] = v;
  } else {
    return { ok: false, reason: "unknown_field" };
  }
  if (old === v) return { ok: false, reason: "price_unchanged" };
  return { ok: true, old };
}

export function adminSetPrice(
  config: FlexiblePricingConfig,
  input: {
    actor_is_admin: boolean;
    actor: string;
    field: string;
    price_cents: number | null;
    at: string;
    reason: string;
    now?: string | number;
  },
): { ok: true; config: FlexiblePricingConfig } | { ok: false; reason: string } {
  if (!input || typeof input !== "object" || Array.isArray(input) ||
      !exactInputKeys(input, ["actor_is_admin", "actor", "field", "price_cents", "at", "reason"]))
    return { ok: false, reason: "input_invalid" };
  // Strict boolean admin flag: truthy strings/numbers are not admin.
  if (input.actor_is_admin !== true) return { ok: false, reason: "admin_only" };
  if (!cleanAttribution(input.actor) || !cleanAttribution(input.reason) || typeof input.at !== "string" || !input.at.trim()) return { ok: false, reason: "audit_attribution_required" };
  // Value shape: number|null only — a string "0.5" region coefficient
  // or "2" term discount must not slip through numeric comparisons.
  if (input.price_cents !== null && (typeof input.price_cents !== "number" || !Number.isFinite(input.price_cents))) return { ok: false, reason: "invalid_price" };
  const atMs = parseAuditTime(input.at);
  const nowMs = resolveNowMs(input.now);
  // Malformed config (null/undefined from a JSON caller) must
  // fail closed config_invalid below like quote/validate do,
  // never throw here before the validate gate runs.
  const lastAt = config?.audit?.length ? parseAuditTime((config.audit[config.audit.length - 1] as PriceAuditEntry | null)?.at) : -Infinity;
  if (!Number.isFinite(atMs) || !Number.isFinite(nowMs) || atMs < lastAt || atMs > nowMs + CLOCK_SKEW_MS) return { ok: false, reason: "audit_time_invalid" };
  // Never extend a tampered/future-dated chain; restore first.
  if (!validateFlexiblePricingConfig(config, nowMs).ok) return { ok: false, reason: "config_invalid" };
  const next: FlexiblePricingConfig = JSON.parse(JSON.stringify(config));
  const applied = applyPriceField(next, input.field, input.price_cents);
  if (!applied.ok) return applied;
  const old = applied.old;
  const v = input.price_cents;
  if (!tierPricesMonotonic(next.tier_monthly_cents)) return { ok: false, reason: "tier_price_monotonicity_broken" };
  if (!termDiscountMonotonic(next.term_months_paid)) return { ok: false, reason: "term_discount_monotonicity_broken" };
  if (!regionCoefficientMonotonic(next.region_coefficient)) return { ok: false, reason: "region_coefficient_monotonicity_broken" };
  next.version += 1;
  next.audit.push({
    seq: next.audit.length + 1,
    actor: input.actor,
    field: input.field,
    old_value: old,
    new_value: v,
    at: input.at,
    reason: input.reason,
  });
  return { ok: true, config: next };
}

// Batch atomic repricing: a whole price set (tiers/packs/terms/
// regions) in one audited step. Single-field sets left a
// half-priced config live when a later field failed, and the
// intermediate monotonicity check forced step ordering. Here
// every field is applied to a working copy, monotonicity is
// judged on the final state only, and any failure returns the
// named field with nothing applied. Audit stays per-field
// (seq/version per change) so replay integrity is unchanged.
export const MAX_PRICE_BATCH = 64;
export function adminSetPrices(
  config: FlexiblePricingConfig,
  input: {
    actor_is_admin: boolean;
    actor: string;
    changes: { field: string; price_cents: number | null }[];
    at: string;
    reason: string;
    now?: string | number;
  },
): { ok: true; config: FlexiblePricingConfig } | { ok: false; reason: string; failed_field?: string } {
  if (!input || typeof input !== "object" || Array.isArray(input) ||
      !exactInputKeys(input, ["actor_is_admin", "actor", "changes", "at", "reason"]) ||
      !Array.isArray(input.changes) || input.changes.length === 0 ||
      input.changes.length > MAX_PRICE_BATCH ||
      Object.keys(input.changes).length !== input.changes.length ||
      !input.changes.every((c) => c && typeof c === "object" && !Array.isArray(c) &&
        Object.keys(c).length === 2 && "field" in c && "price_cents" in c &&
        typeof c.field === "string" &&
        (c.price_cents === null || (typeof c.price_cents === "number" && Number.isFinite(c.price_cents)))))
    return { ok: false, reason: "input_invalid" };
  if (input.actor_is_admin !== true) return { ok: false, reason: "admin_only" };
  if (!cleanAttribution(input.actor) || !cleanAttribution(input.reason) || typeof input.at !== "string" || !input.at.trim()) return { ok: false, reason: "audit_attribution_required" };
  const seen = new Set<string>();
  for (const c of input.changes) {
    if (seen.has(c.field)) return { ok: false, reason: "duplicate_field", failed_field: echoableField(c.field) };
    seen.add(c.field);
  }
  const atMs = parseAuditTime(input.at);
  const nowMs = resolveNowMs(input.now);
  const lastAt = config?.audit?.length ? parseAuditTime((config.audit[config.audit.length - 1] as PriceAuditEntry | null)?.at) : -Infinity;
  if (!Number.isFinite(atMs) || !Number.isFinite(nowMs) || atMs < lastAt || atMs > nowMs + CLOCK_SKEW_MS) return { ok: false, reason: "audit_time_invalid" };
  if (!validateFlexiblePricingConfig(config, nowMs).ok) return { ok: false, reason: "config_invalid" };
  const next: FlexiblePricingConfig = JSON.parse(JSON.stringify(config));
  const olds: (number | null)[] = [];
  for (const c of input.changes) {
    const applied = applyPriceField(next, c.field, c.price_cents);
    if (!applied.ok) return { ok: false, reason: applied.reason, failed_field: echoableField(c.field) };
    olds.push(applied.old);
  }
  if (!tierPricesMonotonic(next.tier_monthly_cents)) return { ok: false, reason: "tier_price_monotonicity_broken" };
  if (!termDiscountMonotonic(next.term_months_paid)) return { ok: false, reason: "term_discount_monotonicity_broken" };
  if (!regionCoefficientMonotonic(next.region_coefficient)) return { ok: false, reason: "region_coefficient_monotonicity_broken" };
  input.changes.forEach((c, i) => {
    next.version += 1;
    next.audit.push({
      seq: next.audit.length + 1,
      actor: input.actor,
      field: c.field,
      old_value: olds[i],
      new_value: c.price_cents,
      at: input.at,
      reason: input.reason,
    });
  });
  return { ok: true, config: next };
}

const TIER_ZH: Record<string, string> = {
  entry: "入门档", medium: "中级档", advanced: "高级档",
};
const TERM_ZH: Record<string, string> = {
  monthly: "月付", quarterly: "三个月付",
  semiannual: "半年付", annual: "年付",
};
// Pending legs of one quote basket, named from the config
// itself: a pending quote used to name no leg at all — tier
// price null, term discount null and unpriced packs collapsed
// into price_pending/pack_price_pending, and the first unpriced
// pack masked every other pending leg, so the consumer could
// not tell the admin what to set. Every quote return carries
// pending_legs/pending_zh ([]/"" when nothing is pending).
const pendingZh = (legs: string[]): string => legs.map((leg) => {
  const [kind, key] = leg.split(":");
  return kind === "tier" ? `${TIER_ZH[key]}价格待定`
    : kind === "term" ? `${TERM_ZH[key]}时效待定`
    : `数据包${key}价格待定`;
}).join(" · ");

export function quoteFlexiblePrice(
  config: FlexiblePricingConfig,
  input: { tier: FlexTier; term: FlexTerm; region_tier: string; data_packs: readonly string[]; now?: string | number },
) {
  if (!validateFlexiblePricingConfig(config, input?.now).ok) {
    // An invalid config lends no version: echoing config.version
    // verbatim let a tampered config (version 999, a string, an
    // object) read downstream as the current pricing version.
    return { price_cents: null, purchasable: false, reason: "config_invalid", config_version: null, breakdown: null, pending_legs: [] as string[], pending_zh: "" };
  }
  // Quote input shape: tier/term were indexed directly, so a
  // prototype/unknown tier ("__proto__"/"constructor"/"gold") read
  // Object.prototype/a function/undefined, slipped past the null
  // check and quoted NaN. Malformed packs/input threw. All
  // fail closed price=null; region must be a known own key.
  if (
    !input || typeof input !== "object" || Array.isArray(input) ||
    !exactInputKeys(input, ["tier", "term", "region_tier", "data_packs"]) ||
    !TIERS.includes(input.tier) || !TERMS.includes(input.term) ||
    typeof input.region_tier !== "string" || !ownKey(config.region_coefficient, input.region_tier) ||
    !Array.isArray(input.data_packs) || input.data_packs.length > MAX_QUOTE_PACKS ||
    // Dense list only: .every skips holes, so a sparse list's
    // hole counted as a second data source / unpriced pack
    // instead of bad input; a ghost prop on the array (sellable)
    // is likewise not a pack list. Keys must be exactly indices.
    Object.keys(input.data_packs).length !== input.data_packs.length ||
    // Same SKU gate as admin pack keys: length alone let "",
    // "Trade", " trade", "trade:energy" and "__proto__" through
    // as pack_price_pending and counted padded variants as
    // distinct sources in tier eligibility. Malformed SKU is
    // quote_input_invalid, never an unpriced pack.
    !input.data_packs.every((p) => typeof p === "string" && PACK_KEY_RE.test(p) && !RESERVED_KEYS.has(p))
  ) {
    return { price_cents: null, purchasable: false, reason: "quote_input_invalid", config_version: config.version, breakdown: null, pending_legs: [] as string[], pending_zh: "" };
  }
  const distinctPacks = [...new Set(input.data_packs)];
  // Tier pack eligibility (four-tier定版): free has no data
  // interface, entry chooses exactly one data source, medium/
  // advanced buy packs selectively. This gate lived only in the
  // auto-tier wrapper, so a direct quote consumer got a priced
  // quote for an ineligible combination. Fail closed here, the
  // single quote source; the wrapper's own reasons are unchanged
  // (it checks before quoting). Distinct packs count — a repeat
  // of the chosen source is still one source.
  if (input.tier === "free" && distinctPacks.length > 0) {
    return { price_cents: null, purchasable: false, reason: "free_tier_no_data_packs", config_version: config.version, breakdown: null, pending_legs: [] as string[], pending_zh: "" };
  }
  if (input.tier === "entry" && distinctPacks.length > 1) {
    return { price_cents: null, purchasable: false, reason: "entry_one_data_source_only", config_version: config.version, breakdown: null, pending_legs: [] as string[], pending_zh: "" };
  }
  const tierCents = config.tier_monthly_cents[input.tier];
  const monthsPaid = config.term_months_paid[input.term];
  // Free tier is fixed zero, not price-pending: quarterly/
  // semiannual discounts default null (pending for paid tiers),
  // but 0 x any term x any region is honest 0 — the same 0 the
  // register path quotes. Breakdown keeps months_paid honest
  // (null while that term discount is unset), never invents a
  // discount to multiply zero by. Packs already refused above.
  if (input.tier === "free") {
    return {
      price_cents: 0,
      purchasable: false,
      reason: "payment_not_opened",
      config_version: config.version,
      breakdown: {
        tier_monthly_cents: 0,
        packs_monthly_cents: 0,
        pack_lines: [] as { pack: string; monthly_cents: number; summary_zh: string }[],
        distinct_packs: [],
        months_paid: monthsPaid,
        term_months_granted: TERM_MONTHS[input.term],
        region_coefficient: config.region_coefficient[input.region_tier],
        // Whole-quote zh single source (below): free names the
        // granted months without inventing a pending discount.
        summary_zh: `免费档0美分，${TERM_ZH[input.term]}${typeof monthsPaid === "number" ? `付${monthsPaid}` : ""}用${TERM_MONTHS[input.term]}个月，共0美分，未开售`,
      },
      pending_legs: [] as string[],
      pending_zh: "",
    };
  }
  const coeff = ownKey(config.region_coefficient, input.region_tier)
    ? config.region_coefficient[input.region_tier] : undefined;
  // Collect every pending leg before refusing: returning on
  // the first unpriced pack masked a pending tier/term beside
  // it, so fixing the named pack still left the basket
  // unquotable with no named cause.
  const pendingLegs: string[] = [];
  if (typeof tierCents !== "number" || !Number.isFinite(tierCents)) pendingLegs.push(`tier:${input.tier}`);
  if (typeof monthsPaid !== "number" || !Number.isFinite(monthsPaid)) pendingLegs.push(`term:${input.term}`);
  let packCents = 0;
  // Per-pack lines from the same priced read that sums the
  // total: breakdown named only the lump packs_monthly_cents,
  // so a consumer rendering price lines had to re-read the
  // config per pack and re-dedupe repeats itself, free to
  // drift from the total actually quoted. Lines are distinct
  // (repeats charge once) and sum to packs_monthly_cents.
  const packLines: { pack: string; monthly_cents: number; summary_zh: string }[] = [];
  for (const p of distinctPacks) {
    const pc = ownKey(config.data_pack_monthly_cents, p)
      ? config.data_pack_monthly_cents[p] : undefined;
    if (typeof pc !== "number" || !Number.isFinite(pc)) {
      pendingLegs.push(`pack:${p}`);
    } else {
      packCents += pc;
      packLines.push({
        pack: p, monthly_cents: pc,
        summary_zh: `数据包${p}月价${pc}美分`,
      });
    }
  }
  if (pendingLegs.length > 0 || coeff === undefined || typeof tierCents !== "number" || typeof monthsPaid !== "number") {
    return {
      price_cents: null, purchasable: false,
      reason: pendingLegs.some((l) => l.startsWith("pack:"))
        ? "pack_price_pending" : "price_pending",
      config_version: config.version, breakdown: null,
      pending_legs: pendingLegs, pending_zh: pendingZh(pendingLegs),
    };
  }
  // Pre-scale boundary: the tier+pack sum itself must stay a safe
  // integer. Tiny multipliers (term 0.01 x region 0.01) could scale
  // an unsafe sum back into safe range, quoting a price derived
  // from already-lost cents.
  if (!Number.isSafeInteger(packCents) || !Number.isSafeInteger(tierCents + packCents)) {
    return { price_cents: null, purchasable: false, reason: "price_overflow", config_version: config.version, breakdown: null, pending_legs: [] as string[], pending_zh: "" };
  }
  // Exact half-cent rounding: both multipliers are hundredth
  // precision, so quote = sum * months*100 * coeff*100 / 10000 in
  // integers. Binary float shaved exact .5 cases (625*5.56*1.18
  // = 4100.5 computed as 4100.499999999999, quoted 4100).
  const quotedBig = (BigInt(tierCents + packCents) * BigInt(Math.round(monthsPaid * 100)) * BigInt(Math.round(coeff * 100)) + 5000n) / 10000n;
  // Safe-integer prices can still overflow when summed/scaled;
  // an unsafe total silently loses cents, so fail closed.
  if (quotedBig > BigInt(Number.MAX_SAFE_INTEGER)) {
    return { price_cents: null, purchasable: false, reason: "price_overflow", config_version: config.version, breakdown: null, pending_legs: [] as string[], pending_zh: "" };
  }
  const quoted = Number(quotedBig);
  // A paid quote must never round down to free: 1 cent in a 0.2
  // region is below the minimum chargeable cent, fail closed
  // instead of quoting 0. Free tier with no packs quotes honest 0.
  if (quoted === 0 && tierCents + packCents > 0) {
    return { price_cents: null, purchasable: false, reason: "price_below_minimum", config_version: config.version, breakdown: null, pending_legs: [] as string[], pending_zh: "" };
  }
  return {
    price_cents: quoted,
    // Pricing alone never opens payment; opening is reserved.
    purchasable: false,
    reason: "payment_not_opened",
    config_version: config.version,
    breakdown: {
      tier_monthly_cents: tierCents,
      packs_monthly_cents: packCents,
      pack_lines: packLines,
      distinct_packs: distinctPacks,
      months_paid: monthsPaid,
      // Granted term length + whole-quote zh from the same read:
      // breakdown named months_paid only, so rendering 年付付10用12
      // forced the consumer to hardcode the 1/3/6/12 term map and
      // assemble the sentence itself, free to drift from the quote.
      term_months_granted: TERM_MONTHS[input.term],
      region_coefficient: coeff,
      summary_zh: `${TIER_ZH[input.tier]}月价${tierCents}美分${packCents > 0 ? `+数据包合计${packCents}美分` : ""}，${TERM_ZH[input.term]}付${monthsPaid}用${TERM_MONTHS[input.term]}个月，地区系数${coeff}，共${quoted}美分，未开售`,
    },
    pending_legs: [] as string[],
    pending_zh: "",
  };
}

// Old-user price lock: locked for 2 renewal cycles, afterwards the
// renewal price may rise at most +10% per cycle toward current.
export function resolveRenewalPrice(input: {
  locked_cents: number;
  current_cents: number;
  cycles_since_lock: number;
}): number | null {
  // Malformed lock data must fail closed, never quote NaN or a
  // negative-cycle discount below the locked price.
  // Exact shape: a ghost key (discount_cents/sellable/
  // purchasable) beside the three fields was silently swallowed,
  // so a caller believed it took effect while the plain cap was
  // quoted. Three keys only, fail closed.
  if (
    !input || typeof input !== "object" || Array.isArray(input) ||
    Object.keys(input).length !== 3 ||
    !("locked_cents" in input) || !("current_cents" in input) || !("cycles_since_lock" in input) ||
    !Number.isSafeInteger(input.locked_cents) || input.locked_cents < 0 ||
    !Number.isSafeInteger(input.current_cents) || input.current_cents < 0 ||
    !Number.isSafeInteger(input.cycles_since_lock) || input.cycles_since_lock < 0
  ) return null;
  // A zero lock is not a paid lock: min(0, current) and the +10%
  // cap on 0 both pin a paid renewal to free forever. Fail closed;
  // both-zero stays honest free. Mirror gap: a paid lock beside a
  // zero current price also renews free (min/cap both yield 0),
  // but a paid price in this config is positive-or-null, never 0
  // (adminSetPrice rejects 0, quote fails below-minimum instead
  // of quoting 0) — current 0 is a pending price coerced to 0 or
  // corrupt data. One-sided zero either way fails closed.
  if ((input.locked_cents === 0) !== (input.current_cents === 0)) return null;
  // Canonical zero: Math.min(-0, -0) is -0, a signed-zero price
  // leaking to callers. Both-zero is honest free at exactly 0.
  if (input.locked_cents === 0) return 0;
  if (input.cycles_since_lock <= 2) return Math.min(input.locked_cents, input.current_cents);
  // Exact +10% cap: locked * 11^n / 10^n in integers, rounded
  // DOWN. A cap is a maximum: half-up breached the promise on
  // small locks (5 -> 5.5 -> 6 is +20%, not +10%). Floor keeps
  // every renewal rise at or under +10%/cycle. Beyond 400 cycles
  // the cap exceeds every safe-integer current price, so current
  // wins without computing an unbounded power.
  const n = input.cycles_since_lock - 2;
  if (n >= 400) return input.current_cents;
  const den = 10n ** BigInt(n);
  const cap = (BigInt(input.locked_cents) * 11n ** BigInt(n)) / den;
  return cap >= BigInt(input.current_cents) ? input.current_cents : Number(cap);
}
