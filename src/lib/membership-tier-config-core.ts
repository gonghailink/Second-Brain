// Tier numeric values are admin-settable, never hardcoded
// (掌舵人 2026-12-23 16:29: 所有数值都不是写死，比如中档5台
// 设备，我们是可以设置的). Capacity / IoT devices / groups /
// data-source quota / price for all four tiers live in this
// config; defaults are the current four tiers (free 4M, entry
// 300M/1 source/2 devices, medium 1G/5 devices/1 group,
// advanced 10G/100 devices/10 groups/all data). Every change
// is audited (who/when/old/new/reason) and bumps version;
// superset monotonicity (higher tier >= lower tier on every
// numeric) is enforced fail-closed. Old users never shrink:
// grandfathered snapshot values win over a lowered config, and
// their price stays at the lower locked value. price=null
// until every paid tier is priced; setting values alone never
// opens payment (purchasable=false, sellable=0, reserved).
import {
  PACKAGE_FOUR_TIER_QUOTAS,
  planPackageFourTier,
  type PackageFourTierName,
} from "./package-four-tier-core";

export interface TierValues {
  storage_quota_bytes: number;
  iot_device_quota: number;
  group_quota: number;
  // null = unlimited / all categories (selective single-buy).
  data_source_quota: number | null;
  // null = price not set yet.
  monthly_cents: number | null;
}

export interface TierConfigAuditEntry {
  seq: number;
  actor: string;
  field: string;
  old_value: number | null;
  new_value: number | null;
  at: string;
  reason: string;
}

export interface TierConfig {
  version: number;
  tiers: Record<PackageFourTierName, TierValues>;
  audit: TierConfigAuditEntry[];
  sellable: 0;
}

const TIER_ORDER: PackageFourTierName[] = ["free", "entry", "medium", "advanced"];
const FIELDS = [
  "storage_quota_bytes",
  "iot_device_quota",
  "group_quota",
  "data_source_quota",
  "monthly_cents",
] as const;
type TierField = (typeof FIELDS)[number];

export function defaultTierConfig(): TierConfig {
  const q = PACKAGE_FOUR_TIER_QUOTAS;
  return {
    version: 0,
    tiers: {
      free: { ...q.free, data_source_quota: 0, monthly_cents: 0 },
      entry: { ...q.entry, data_source_quota: 1, monthly_cents: null },
      medium: { ...q.medium, data_source_quota: null, monthly_cents: null },
      advanced: { ...q.advanced, data_source_quota: null, monthly_cents: null },
    },
    audit: [],
    sellable: 0,
  };
}

function valueValid(tier: string, field: TierField, v: number | null): boolean {
  // Safe integers only: beyond 2^53 a stored quota/price loses
  // precision silently (1e21 passes Number.isInteger).
  if (field === "monthly_cents") {
    if (tier === "free") return v === 0;
    return v === null || (Number.isSafeInteger(v) && (v as number) > 0);
  }
  if (field === "data_source_quota") {
    // Tier identity, same as the package page frontend already
    // enforces whole-page: free has no data interface (fixed
    // 0), entry chooses a finite count >=1 (never unlimited),
    // medium/advanced selective single-buy (null = all types,
    // or a finite count >=1). Counts stay admin-settable
    // within identity; without this gate the core saved
    // values (free 1/null, entry 0/null) that broke the
    // package page on render.
    if (tier === "free") return v === 0;
    if (tier === "entry") return Number.isSafeInteger(v) && (v as number) >= 1;
    return v === null || (Number.isSafeInteger(v) && (v as number) >= 1);
  }
  if (field === "storage_quota_bytes") return Number.isSafeInteger(v) && (v as number) > 0;
  return Number.isSafeInteger(v) && (v as number) >= 0;
}

// Strict audit timestamp: canonical ISO with explicit timezone
// and a real calendar date. Date.parse alone accepts loose
// formats and rolls nonexistent dates forward (2026-02-31 ->
// Mar 3); a future timestamp would lock every later change
// behind the non-decreasing audit clock. Returns ms or NaN.
const AUDIT_TIME_RE =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(\.\d{1,3})?(Z|([+-])(\d{2}):(\d{2}))$/;
const AUDIT_FUTURE_TOLERANCE_MS = 5 * 60 * 1000;

function parseAuditTime(at: unknown, nowMs: number): number {
  if (typeof at !== "string") return NaN;
  const m = AUDIT_TIME_RE.exec(at);
  if (!m) return NaN;
  const [, y, mo, d, h, mi, s, , , sign, oh, om] = m;
  const year = +y, month = +mo, day = +d;
  if (month < 1 || month > 12 || +h > 23 || +mi > 59 || +s > 59) return NaN;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  if (day < 1 || day > daysInMonth) return NaN;
  if (sign) {
    const offsetMin = +oh * 60 + +om;
    // Real timezone offsets run -12:00..+14:00; -13/-14 are
    // fake zones that would shift the audit instant silently.
    const maxOffsetMin = sign === "-" ? 12 * 60 : 14 * 60;
    if (+om > 59 || offsetMin > maxOffsetMin) return NaN;
    // Every real zone offset in use since the 2020 floor is a
    // multiple of 15 minutes (+05:45, +08:45, -03:30...);
    // +08:37 / +00:01 are fake zones that silently shift the
    // audit instant by minutes no real clock produced.
    if (offsetMin % 15 !== 0) return NaN;
    // RFC3339 -00:00 means "unknown local offset", not UTC:
    // such a stamp has no trustworthy instant to order or
    // render, so it is refused rather than read as UTC.
    if (sign === "-" && offsetMin === 0) return NaN;
  }
  const ms = Date.parse(at);
  // The 2020 floor is on the instant, not the stamp's local
  // calendar fields: 2020-01-01T00:30+14:00 is still 2019,
  // while 2019-12-31T23:30-12:00 is already 2020.
  if (!Number.isFinite(ms) || ms < Date.UTC(2020, 0, 1) ||
      ms > nowMs + AUDIT_FUTURE_TOLERANCE_MS) return NaN;
  return ms;
}

// Superset monotonicity: every numeric non-decreasing up the
// tiers (null data-source quota = unlimited = infinity; unset
// price is skipped, but priced tiers must still be ordered
// across an unpriced middle tier — entry 3000 / medium null /
// advanced 1000 is an inversion, not a pending price).
function monotonic(tiers: Record<PackageFourTierName, TierValues>): boolean {
  for (const field of FIELDS) {
    let lastPriced: number | null = null;
    for (let i = 1; i < TIER_ORDER.length; i++) {
      const lo = tiers[TIER_ORDER[i - 1]][field];
      const hi = tiers[TIER_ORDER[i]][field];
      if (field === "monthly_cents") {
        if (lo !== null) lastPriced = lo;
        if (hi !== null && lastPriced !== null && hi < lastPriced) return false;
      } else {
        const loN = lo === null ? Infinity : lo;
        const hiN = hi === null ? Infinity : hi;
        if (hiN < loN) return false;
      }
    }
  }
  return true;
}

// Exact shape: ghost keys anywhere fail closed.
function exactKeys(obj: unknown, keys: readonly string[]): boolean {
  return !!obj && typeof obj === "object" && !Array.isArray(obj) &&
    Object.keys(obj as object).length === keys.length &&
    keys.every((k) => k in (obj as object));
}


function unpadded(v: unknown): boolean {
  return typeof v === "string" && !!v.trim() && v === v.trim();
}

// Audit attribution (actor/reason) is rendered verbatim in the
// admin summary and stored in D1: control chars would break
// rendering/log lines, unbounded length bloats the audit row.
// Same bound as flexible-pricing attribution (<=500, no
// control chars), fail-closed at write and on stored replay.
// Invisible/bidi format chars (zero-width, bidi overrides and
// isolates, BOM, soft hyphen, Arabic letter mark) and C1
// controls are also refused: they let a signature render as a
// different actor than the stored bytes (spoofing), e.g.
// "own<U+202E>er" displays reversed in the admin summary.
// Same for blank-rendering fillers (Hangul/braille blank),
// combining grapheme joiner, variation selectors and tag
// characters. The signature must also be canonical: NFC form
// only (decomposed "cafe<U+0301>" displays identical to
// composed "café" but is different bytes — two signatures,
// one display) and well-formed (a lone surrogate mangles
// when the audit row round-trips through storage). The
// \p{Cf} gate covers whole format-char families the explicit
// ranges missed, same as flexible-pricing attribution.
function attribution(v: unknown): boolean {
  if (!unpadded(v) || (v as string).length > 500) return false;
  const s = v as string;
  if (s !== s.normalize("NFC")) return false;
  for (const ch of s) {
    const cp = ch.codePointAt(0) as number;
    if (cp >= 0xd800 && cp <= 0xdfff) return false;
    if ((cp & 0xfffe) === 0xfffe) return false; // plane-end noncharacters
  }
  return !/[\u0000-\u001f\u007f-\u009f\u00a0\u00ad\u034f\u061c\u115f\u1160\u1680\u17b4\u17b5\u180b-\u180f\u2000-\u200f\u2028\u2029\u202a-\u202e\u202f\u205f\u2060-\u2064\u2066-\u2069\u2800\u3000\u3164\ufe00-\ufe0f\ufeff\uffa0\ufdd0-\ufdef\ufff0-\ufffb\ufffe\uffff\u{E0001}\u{E0020}-\u{E007F}\u{E0100}-\u{E01EF}]/u.test(s) && !/\p{Cf}/u.test(s);
}

export function validateTierConfig(
  config: TierConfig,
  nowMs: number = Date.now(),
): { ok: true } | { ok: false; reason: string } {
  const bad = (reason: string) => ({ ok: false as const, reason });
  // A non-finite validation clock (NaN/Infinity from a broken
  // caller) must never bypass the future-timestamp gate:
  // ms > NaN is false, so future audit entries would pass.
  if (!Number.isFinite(nowMs)) return bad("audit_time_invalid");
  // Malformed stored config (wrong types from JSON/DB) must
  // fail closed with a reason, never throw.
  if (!config || typeof config !== "object" || Array.isArray(config)) return bad("config_missing");
  if (config.sellable !== 0) return bad("sellable_not_zero");
  if (!Array.isArray(config.audit) || config.version !== config.audit.length) {
    return bad("version_audit_mismatch");
  }
  if (!exactKeys(config, ["version", "tiers", "audit", "sellable"])) return bad("config_shape_invalid");
  if (!exactKeys(config.tiers, TIER_ORDER)) return bad("config_shape_invalid");
  for (const tier of TIER_ORDER) {
    const t = config.tiers?.[tier];
    if (!t) return bad("tier_missing");
    if (!exactKeys(t, FIELDS)) return bad("config_shape_invalid");
    for (const field of FIELDS) {
      if (!valueValid(tier, field, t[field])) return bad("value_invalid");
    }
  }
  if (!monotonic(config.tiers)) return bad("superset_monotonicity_broken");
  // Audit replay: replaying the chain from defaults must
  // reproduce the stored tiers exactly; silent edits fail.
  const replay = defaultTierConfig();
  let prevAt = -Infinity;
  for (let i = 0; i < config.audit.length; i++) {
    const a = config.audit[i];
    const atMs = parseAuditTime(a?.at, nowMs);
    if (!exactKeys(a, ["seq", "actor", "field", "old_value", "new_value", "at", "reason"]) ||
        a.seq !== i + 1 ||
        !attribution(a.actor) ||
        typeof a.field !== "string" || !a.field ||
        !attribution(a.reason) ||
        typeof a.at !== "string" ||
        !Number.isFinite(atMs) || atMs < prevAt || a.old_value === a.new_value) {
      return bad("audit_entry_invalid");
    }
    prevAt = atMs;
    const parts = a.field.split(":");
    if (parts.length !== 2) return bad("audit_replay_mismatch");
    const [tier, field] = parts;
    if (!TIER_ORDER.includes(tier as PackageFourTierName) || !FIELDS.includes(field as TierField)) {
      return bad("audit_replay_mismatch");
    }
    const t = tier as PackageFourTierName;
    const f = field as TierField;
    if (!valueValid(tier, f, a.new_value)) return bad("audit_replay_mismatch");
    if (replay.tiers[t][f] !== a.old_value) return bad("audit_replay_mismatch");
    (replay.tiers[t] as Record<TierField, number | null>)[f] = a.new_value;
    if (!monotonic(replay.tiers)) return bad("audit_replay_mismatch");
  }
  for (const tier of TIER_ORDER) {
    for (const field of FIELDS) {
      if (replay.tiers[tier][field] !== config.tiers[tier][field]) {
        return bad("audit_replay_mismatch");
      }
    }
  }
  return { ok: true };
}

// Chinese name for every validateTierConfig reason, single
// source for all faces: the English code alone left an admin
// unable to tell tamper from missing config in the cockpit.
const INVALID_REASON_ZH: Record<string, string> = {
  audit_time_invalid: "审计时间无效",
  config_missing: "数值配置缺失",
  sellable_not_zero: "可售标记异常",
  version_audit_mismatch: "配置版本与审计条数对不上",
  config_shape_invalid: "数值配置结构无效",
  tier_missing: "档位缺失",
  value_invalid: "档位数值无效",
  superset_monotonicity_broken: "高档数值小于低档，违反高档包含低档",
  audit_entry_invalid: "审计记录无效",
  audit_replay_mismatch: "审计回放与现行数值对不上，疑似被私下改动",
};
export function tierConfigInvalidReasonZh(reason: string): string {
  return INVALID_REASON_ZH[reason] ?? "未知原因，数值配置无效";
}

export function adminSetTierValue(
  config: TierConfig,
  input: {
    actor_is_admin: boolean;
    actor: string;
    field: string; // "<tier>:<field>", e.g. "medium:iot_device_quota"
    value: number | null;
    at: string;
    reason: string;
    // Optional clock injection (strict ISO); defaults to now.
    now?: string;
  },
): { ok: true; config: TierConfig } | { ok: false; reason: string } {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, reason: "input_invalid" };
  }
  // Exact shape, same as the batch core and the admin route:
  // a ghost key (sellable/price/purchasable/...) must refuse
  // fail-closed, never be silently ignored while the caller
  // believes it took effect. `now` is the only optional key
  // and, when present, must be a real clock string.
  const INPUT_KEYS = ["actor_is_admin", "actor", "field", "value", "at", "reason"];
  if (!exactKeys(input, INPUT_KEYS) &&
      !exactKeys(input, [...INPUT_KEYS, "now"])) {
    return { ok: false, reason: "input_invalid" };
  }
  if ("now" in input && typeof input.now !== "string") {
    return { ok: false, reason: "input_invalid" };
  }
  if (input.actor_is_admin !== true) return { ok: false, reason: "admin_only" };
  if (!attribution(input.actor) || !attribution(input.reason) ||
      typeof input.at !== "string" || !input.at.trim() ||
      typeof input.field !== "string" || !input.field) {
    return { ok: false, reason: "audit_attribution_required" };
  }
  const nowMs = input.now === undefined ? Date.now() : parseAuditTime(input.now, Date.now());
  if (!Number.isFinite(nowMs)) return { ok: false, reason: "audit_time_invalid" };
  if (!validateTierConfig(config, nowMs).ok) return { ok: false, reason: "config_invalid" };
  const parts = input.field.split(":");
  if (parts.length !== 2) return { ok: false, reason: "unknown_field" };
  const [tier, field] = parts;
  if (!TIER_ORDER.includes(tier as PackageFourTierName) || !FIELDS.includes(field as TierField)) {
    return { ok: false, reason: "unknown_field" };
  }
  const atMs = parseAuditTime(input.at, nowMs);
  const lastAt = config.audit.length
    ? parseAuditTime(config.audit[config.audit.length - 1].at, nowMs)
    : -Infinity;
  if (!Number.isFinite(atMs) || atMs < lastAt) {
    return { ok: false, reason: "audit_time_invalid" };
  }
  if (config.tiers[tier as PackageFourTierName][field as TierField] === input.value) {
    return { ok: false, reason: "no_op" };
  }
  if (tier === "free" && field === "monthly_cents") {
    return { ok: false, reason: "free_tier_fixed_zero" };
  }
  if (tier === "free" && field === "data_source_quota") {
    return { ok: false, reason: "free_tier_no_data_source" };
  }
  if (!valueValid(tier, field as TierField, input.value)) {
    return { ok: false, reason: "invalid_value" };
  }
  const next: TierConfig = JSON.parse(JSON.stringify(config));
  const t = tier as PackageFourTierName;
  const f = field as TierField;
  const old = next.tiers[t][f];
  (next.tiers[t] as Record<TierField, number | null>)[f] = input.value;
  if (!monotonic(next.tiers)) return { ok: false, reason: "superset_monotonicity_broken" };
  next.version += 1;
  next.audit.push({
    seq: next.audit.length + 1,
    actor: input.actor,
    field: input.field,
    old_value: old,
    new_value: input.value,
    at: input.at,
    reason: input.reason,
  });
  return { ok: true, config: next };
}

// Old users never shrink: effective values are the max of the
// current config and the user's grandfathered snapshot (price
// is the min — locked low). New users pass null.
export function effectiveTierValues(
  config: TierConfig,
  tier: PackageFourTierName,
  grandfathered: TierValues | null,
): TierValues {
  // Integrity gate: a silently edited config or a malformed
  // grandfathered snapshot must never silently take effect.
  if (!validateTierConfig(config).ok) throw new Error("tier_config_invalid");
  if (!TIER_ORDER.includes(tier)) throw new Error("tier_unknown");
  if (grandfathered !== null &&
      (!exactKeys(grandfathered, FIELDS) ||
       FIELDS.some((f) => !valueValid(tier, f, grandfathered[f])))) {
    throw new Error("grandfathered_snapshot_invalid");
  }
  const cur = config.tiers[tier];
  if (!grandfathered) return { ...cur };
  const maxNum = (a: number, b: number) => Math.max(a, b);
  const maxQuota = (a: number | null, b: number | null) =>
    a === null || b === null ? null : Math.max(a, b);
  const price =
    cur.monthly_cents === null ? grandfathered.monthly_cents
    : grandfathered.monthly_cents === null ? cur.monthly_cents
    : Math.min(cur.monthly_cents, grandfathered.monthly_cents);
  return {
    storage_quota_bytes: maxNum(cur.storage_quota_bytes, grandfathered.storage_quota_bytes),
    iot_device_quota: maxNum(cur.iot_device_quota, grandfathered.iot_device_quota),
    group_quota: maxNum(cur.group_quota, grandfathered.group_quota),
    data_source_quota: maxQuota(cur.data_source_quota, grandfathered.data_source_quota),
    monthly_cents: price,
  };
}

// Four-tier plan face derived from config: numeric values and
// price come from the admin config, not hardcoded constants.
export function planPackageFourTierWithConfig(config: TierConfig) {
  const valid = validateTierConfig(config).ok;
  const base = planPackageFourTier();
  const tiers = base.tiers.map((t) => {
    const v = valid ? config.tiers[t.tier as PackageFourTierName] : null;
    return {
      ...t,
      // Nested data.source_quota must follow the same config
      // as the top-level data_source_quota: the package default
      // (entry 1) otherwise contradicts an admin-set value in
      // the same plan, and leaks a hardcoded number on an
      // invalid config whose top-level quotas are nulled.
      // null = unlimited on a valid config (medium/advanced).
      data: { ...t.data, source_quota: v ? v.data_source_quota : null },
      ...(v
        ? {
            storage_quota_bytes: v.storage_quota_bytes,
            iot_device_quota: v.iot_device_quota,
            group_quota: v.group_quota,
            data_source_quota: v.data_source_quota,
            price_cents: v.monthly_cents,
          }
        : {
            storage_quota_bytes: null,
            iot_device_quota: null,
            group_quota: null,
            data_source_quota: null,
            price_cents: null,
          }),
      price: null,
      purchasable: false,
    };
  });
  const allPriced =
    valid && TIER_ORDER.slice(1).every((t) => config.tiers[t].monthly_cents !== null);
  return {
    ...base,
    tiers,
    config_version: valid ? config.version : null,
    config_valid: valid,
    all_paid_tiers_priced: allPriced,
    // price stays null and purchasable false until payment
    // opening (reserved), even once every tier is priced.
    price: null,
    purchasable: false,
    sellable: 0,
  };
}
