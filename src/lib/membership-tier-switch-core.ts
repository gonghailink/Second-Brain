// Tier switch (features) config — visual canvas save face core.
//
// Membership blueprint: 编程可视化会员「拖节点改档位价格开关，
// 导出配置先校验后落会员系统；价格数值不写死、改价不重新
// 发布」。Prices already land via flexible-pricing; switches
// had no save face (canvas refused honestly, catalogue features
// were hardcoded constants). This core is the switch half:
// per-tier feature lists live in one audited config, defaults
// are the catalogue constants (single source in
// package-four-tier-core), absent stored row = defaults.
// Rules fail-closed, same road as tier-config: superset chain
// (higher tier includes ALL lower-tier switches), reserved
// switches never open (matrix/call OFF_RESERVED, strategist
// API NEVER_SOLD, matrix_social reserved), audit replay from
// defaults must reproduce stored tiers exactly. Saving
// switches never opens payment: sellable=0, price=null.
import {
  PACKAGE_FOUR_TIER_FEATURES,
  type PackageFourTierName,
} from "./package-four-tier-core";
import { featureEntry } from "./feature-registry-core";
import { hasLoneSurrogate } from "../text/chunk";

export const TIER_ORDER: PackageFourTierName[] = [
  "free", "entry", "medium", "advanced",
];

/** Reserved switches: never sellable/openable via canvas save.
 * matrix_group_chat is OFF_RESERVED at the can_use gate (legal
 * review + first charge before opening), so it belongs here too:
 * without it the canvas could save it as an advanced tier switch
 * and the accounts column would display an injected on=true row
 * as opened/active while can_use stays hard closed. */
export const RESERVED_SWITCHES: ReadonlySet<string> = new Set([
  "matrix", "call", "strategist_api", "matrix_social",
  "matrix_group_chat",
]);

const SWITCH_NAME_RE = /^[a-z][a-z0-9_]{0,63}$/;
const MAX_SWITCHES_PER_TIER = 64;
// Producer audit grows ≤4 entries per manual canvas save;
// the cap only bounds replay work on a corrupt stored row.
const MAX_AUDIT_ENTRIES = 100_000;

export interface TierSwitchAuditEntry {
  seq: number;
  actor: string;
  field: string; // "<tier>:switches"
  old_value: string[];
  new_value: string[];
  at: string;
  reason: string;
}

export interface TierSwitchConfig {
  version: number;
  tiers: Record<PackageFourTierName, string[]>;
  audit: TierSwitchAuditEntry[];
  sellable: 0;
}

export function defaultTierSwitchConfig(): TierSwitchConfig {
  // Catalogue constants minus reserved switches: the advanced
  // catalogue list still names matrix_group_chat (future matrix
  // groups), but a reserved switch is never a default-open tier
  // switch, and defaults must pass validateTierSwitchConfig.
  const openable = (list: readonly string[]) =>
    list.filter((f) => !RESERVED_SWITCHES.has(f));
  return {
    version: 0,
    tiers: {
      free: openable(PACKAGE_FOUR_TIER_FEATURES.free),
      entry: openable(PACKAGE_FOUR_TIER_FEATURES.entry),
      medium: openable(PACKAGE_FOUR_TIER_FEATURES.medium),
      advanced: openable(PACKAGE_FOUR_TIER_FEATURES.advanced),
    },
    audit: [],
    sellable: 0,
  };
}

// Own-face (2026-12-28): exactKeys used `k in obj`, so a
// declared field inherited from the prototype plus a ghost
// own key to balance the count passed as producer shape —
// an inherited actor_is_admin:true impersonated the admin
// canvas save, an inherited sellable:0 waved a ghost price
// through, and flipping getters let validate/replay judge
// one config while the save landed another. Declared fields
// now snapshot own-enumerable exactly once; inherited/
// hidden declared fields, ghost/hidden/symbol keys, and
// throwing getters refuse named, never impersonate.
function snapshotExact(
  obj: unknown,
  keys: readonly string[],
): Record<string, unknown> | null {
  try {
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) return null;
    const own = Reflect.ownKeys(obj);
    if (own.length !== keys.length) return null;
    const out: Record<string, unknown> = Object.create(null);
    for (const k of own) {
      if (typeof k !== "string" || !keys.includes(k)) return null;
      const d = Object.getOwnPropertyDescriptor(obj, k);
      if (!d || !d.enumerable) return null;
      out[k] = (obj as Record<string, unknown>)[k];
    }
    return out;
  } catch {
    return null; // throwing getter: corrupt, fail closed
  }
}

/** Dense own-index list snapshot, read once: holes, ghost/
 * hidden/symbol properties, over-cap length, and throwing
 * getters read null (corrupt), never a partial list. */
function snapshotList(v: unknown, cap: number): unknown[] | null {
  try {
    if (!Array.isArray(v) || v.length > cap) return null;
    const out: unknown[] = new Array(v.length);
    for (const k of Reflect.ownKeys(v)) {
      if (k === "length") continue;
      const i = typeof k === "string" ? Number(k) : NaN;
      if (!Number.isInteger(i) || i < 0 || i >= v.length ||
          String(i) !== k) return null;
      const d = Object.getOwnPropertyDescriptor(v, k);
      if (!d || !d.enumerable) return null;
    }
    for (let i = 0; i < v.length; i++) {
      if (!Object.prototype.hasOwnProperty.call(v, i)) return null;
      out[i] = v[i];
    }
    return out;
  } catch {
    return null;
  }
}

function attribution(v: unknown): boolean {
  // A lone surrogate (legal JSON "\ud800" escape, and canonical
  // stringify re-escapes it identically, so the store's
  // canonical check cannot see it) has no UTF-8 encoding: the
  // first encode downstream silently rewrites the audit
  // actor/reason to U+FFFD. Reject it at the attribution gate;
  // complete astral pairs stay legal.
  return typeof v === "string" && !!v.trim() && v === v.trim() &&
    v.length <= 500 && v === v.normalize("NFC") &&
    !hasLoneSurrogate(v) &&
    !/[\u0000-\u001f\u007f-\u009f]/u.test(v) && !/\p{Cf}/u.test(v);
}

function snapshotSwitches(v: unknown): string[] | null {
  // Namespace alignment (member body7): a tier switch must be a
  // registered public feature, so canvas saves land in the same
  // namespace can_use judges; invented names refuse fail-closed.
  // The list snapshots once: the names judged here are the
  // names replayed/saved, never a second flipping read.
  const list = snapshotList(v, MAX_SWITCHES_PER_TIER);
  if (!list) return null;
  const out: string[] = [];
  for (const s of list) {
    if (typeof s !== "string" || !SWITCH_NAME_RE.test(s) ||
        RESERVED_SWITCHES.has(s) ||
        featureEntry(s)?.public !== true) return null;
    out.push(s);
  }
  return new Set(out).size === out.length ? out : null;
}

function supersetOk(
  tiers: Record<PackageFourTierName, string[]>,
): boolean {
  for (let i = 1; i < TIER_ORDER.length; i++) {
    const lo = tiers[TIER_ORDER[i - 1]];
    const hi = new Set(tiers[TIER_ORDER[i]]);
    if (lo.some((s) => !hi.has(s))) return false;
  }
  return true;
}

const sameList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((s, i) => s === b[i]);

export function validateTierSwitchConfig(
  config: TierSwitchConfig,
  nowMs: number = Date.now(),
): { ok: true } | { ok: false; reason: string } {
  const bad = (reason: string) => ({ ok: false as const, reason });
  if (!Number.isFinite(nowMs)) return bad("audit_time_invalid");
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    return bad("config_missing");
  }
  const cfg = snapshotExact(config,
    ["version", "tiers", "audit", "sellable"]);
  if (!cfg) return bad("config_shape_invalid");
  if (cfg.sellable !== 0) return bad("sellable_not_zero");
  const auditRaw = snapshotList(cfg.audit, MAX_AUDIT_ENTRIES);
  if (!auditRaw || cfg.version !== auditRaw.length) {
    return bad("version_audit_mismatch");
  }
  const tiersRaw = snapshotExact(cfg.tiers, TIER_ORDER);
  if (!tiersRaw) return bad("config_shape_invalid");
  const tiers = {} as Record<PackageFourTierName, string[]>;
  for (const tier of TIER_ORDER) {
    const list = snapshotSwitches(tiersRaw[tier]);
    if (!list) return bad("switches_invalid");
    tiers[tier] = list;
  }
  if (!supersetOk(tiers)) return bad("superset_broken");
  // Snapshot every audit entry once up front: replay judges
  // the same values the shape check judged, flipping getters
  // cannot split the two.
  const entries: {
    seq: unknown; actor: unknown; field: unknown;
    old_value: string[] | null; new_value: string[] | null;
    at: unknown; reason: unknown;
  }[] = [];
  for (const raw of auditRaw) {
    const a = snapshotExact(raw,
      ["seq", "actor", "field", "old_value", "new_value", "at", "reason"]);
    if (!a) return bad("audit_entry_invalid");
    entries.push({
      seq: a.seq, actor: a.actor, field: a.field,
      old_value: snapshotSwitches(a.old_value),
      new_value: snapshotSwitches(a.new_value),
      at: a.at, reason: a.reason,
    });
  }
  // Audit replay from defaults must reproduce stored tiers.
  const replay = defaultTierSwitchConfig();
  let prevAt = -Infinity;
  for (let i = 0; i < entries.length; i++) {
    const a = entries[i];
    const atMs = typeof a.at === "string" ? Date.parse(a.at) : NaN;
    if (a.seq !== i + 1 || !attribution(a.actor) ||
        !attribution(a.reason) ||
        !Number.isFinite(atMs) || atMs < prevAt ||
        atMs > nowMs + 5 * 60 * 1000 ||
        !a.old_value || !a.new_value ||
        sameList(a.old_value, a.new_value)) {
      return bad("audit_entry_invalid");
    }
    prevAt = atMs;
    const parts = typeof a.field === "string" ? a.field.split(":") : [];
    if (parts.length !== 2 || parts[1] !== "switches" ||
        !TIER_ORDER.includes(parts[0] as PackageFourTierName)) {
      return bad("audit_replay_mismatch");
    }
    const tier = parts[0] as PackageFourTierName;
    if (!sameList(replay.tiers[tier], a.old_value)) {
      return bad("audit_replay_mismatch");
    }
    replay.tiers[tier] = [...a.new_value];
    // Batch entries share one timestamp: superset is judged at
    // the batch boundary, not mid-batch (adding a switch to
    // free+entry+medium+advanced in one save is superset-true
    // only once the whole batch lands).
    const nextAt = entries[i + 1]?.at;
    if (nextAt !== a.at && !supersetOk(replay.tiers)) {
      return bad("audit_replay_mismatch");
    }
  }
  for (const tier of TIER_ORDER) {
    if (!sameList(replay.tiers[tier], tiers[tier])) {
      return bad("audit_replay_mismatch");
    }
  }
  return { ok: true };
}

export interface TierSwitchChange {
  tier: string;
  switches: string[];
}

/** Batch-atomic admin save: all changes land or none does. */
export function adminSetTierSwitches(
  config: TierSwitchConfig,
  input: {
    actor_is_admin: boolean;
    actor: string;
    changes: TierSwitchChange[];
    at: string;
    reason: string;
  },
): { ok: true; config: TierSwitchConfig } | { ok: false; reason: string } {
  const inp = snapshotExact(input,
    ["actor_is_admin", "actor", "changes", "at", "reason"]);
  if (!inp) return { ok: false, reason: "input_invalid" };
  if (inp.actor_is_admin !== true) return { ok: false, reason: "admin_only" };
  if (!attribution(inp.actor) || !attribution(inp.reason) ||
      typeof inp.at !== "string") {
    return { ok: false, reason: "audit_attribution_required" };
  }
  if (!validateTierSwitchConfig(config).ok) {
    return { ok: false, reason: "config_invalid" };
  }
  const changes = snapshotList(inp.changes, TIER_ORDER.length);
  if (!changes || changes.length === 0) {
    return { ok: false, reason: "changes_empty" };
  }
  // Config just validated producer-shape; snapshot its lists
  // once so the save lands the values validation judged.
  const cfgTiers = snapshotExact(config.tiers, TIER_ORDER);
  const cfgAudit = snapshotList(config.audit, MAX_AUDIT_ENTRIES);
  if (!cfgTiers || !cfgAudit) {
    return { ok: false, reason: "config_invalid" };
  }
  const baseTiers = {} as Record<PackageFourTierName, string[]>;
  for (const tier of TIER_ORDER) {
    const list = snapshotSwitches(cfgTiers[tier]);
    if (!list) return { ok: false, reason: "config_invalid" };
    baseTiers[tier] = list;
  }
  const baseAudit: TierSwitchAuditEntry[] = [];
  for (const raw of cfgAudit) {
    const a = snapshotExact(raw,
      ["seq", "actor", "field", "old_value", "new_value", "at", "reason"]);
    const oldValue = a && snapshotSwitches(a.old_value);
    const newValue = a && snapshotSwitches(a.new_value);
    if (!a || !oldValue || !newValue) {
      return { ok: false, reason: "config_invalid" };
    }
    baseAudit.push({
      seq: a.seq as number, actor: a.actor as string,
      field: a.field as string, old_value: oldValue,
      new_value: newValue, at: a.at as string,
      reason: a.reason as string,
    });
  }
  const seen = new Set<string>();
  const next: TierSwitchConfig = {
    version: baseAudit.length,
    tiers: {
      free: [...baseTiers.free], entry: [...baseTiers.entry],
      medium: [...baseTiers.medium], advanced: [...baseTiers.advanced],
    },
    audit: baseAudit,
    sellable: 0,
  };
  for (const rawChange of changes) {
    const change = snapshotExact(rawChange, ["tier", "switches"]);
    if (!change ||
        !TIER_ORDER.includes(change.tier as PackageFourTierName)) {
      return { ok: false, reason: "unknown_tier" };
    }
    const tierName = change.tier as string;
    if (seen.has(tierName)) return { ok: false, reason: "duplicate_tier" };
    seen.add(tierName);
    const rawSwitches = snapshotList(
      change.switches, MAX_SWITCHES_PER_TIER);
    if (!rawSwitches) {
      return { ok: false, reason: "switches_invalid" };
    }
    if (rawSwitches.some(
        (s) => typeof s === "string" && RESERVED_SWITCHES.has(s))) {
      return { ok: false, reason: "reserved_switch" };
    }
    const switches = snapshotSwitches(rawSwitches);
    if (!switches) {
      return { ok: false, reason: "switches_invalid" };
    }
    const tier = tierName as PackageFourTierName;
    if (sameList(next.tiers[tier], switches)) {
      return { ok: false, reason: "no_op" };
    }
    next.audit.push({
      seq: next.audit.length + 1,
      actor: inp.actor as string,
      field: `${tier}:switches`,
      old_value: [...next.tiers[tier]],
      new_value: [...switches],
      at: inp.at,
      reason: inp.reason as string,
    });
    next.tiers[tier] = [...switches];
  }
  next.version = next.audit.length;
  const verdict = validateTierSwitchConfig(next);
  if (!verdict.ok) {
    return {
      ok: false,
      reason: verdict.reason === "superset_broken"
        ? "superset_broken" : verdict.reason,
    };
  }
  return { ok: true, config: next };
}
