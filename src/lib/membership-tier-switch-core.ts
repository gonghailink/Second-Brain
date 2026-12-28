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

function exactKeys(obj: unknown, keys: readonly string[]): boolean {
  return !!obj && typeof obj === "object" && !Array.isArray(obj) &&
    Object.keys(obj as object).length === keys.length &&
    keys.every((k) => k in (obj as object));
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

function switchesValid(v: unknown): v is string[] {
  // Namespace alignment (member body7): a tier switch must be a
  // registered public feature, so canvas saves land in the same
  // namespace can_use judges; invented names refuse fail-closed.
  return Array.isArray(v) && v.length <= MAX_SWITCHES_PER_TIER &&
    v.every((s) => typeof s === "string" && SWITCH_NAME_RE.test(s) &&
      !RESERVED_SWITCHES.has(s) && featureEntry(s)?.public === true) &&
    new Set(v).size === v.length;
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
  if (config.sellable !== 0) return bad("sellable_not_zero");
  if (!Array.isArray(config.audit) || config.version !== config.audit.length) {
    return bad("version_audit_mismatch");
  }
  if (!exactKeys(config, ["version", "tiers", "audit", "sellable"])) {
    return bad("config_shape_invalid");
  }
  if (!exactKeys(config.tiers, TIER_ORDER)) return bad("config_shape_invalid");
  for (const tier of TIER_ORDER) {
    if (!switchesValid(config.tiers[tier])) return bad("switches_invalid");
  }
  if (!supersetOk(config.tiers)) return bad("superset_broken");
  // Audit replay from defaults must reproduce stored tiers.
  const replay = defaultTierSwitchConfig();
  let prevAt = -Infinity;
  for (let i = 0; i < config.audit.length; i++) {
    const a = config.audit[i];
    const atMs = typeof a?.at === "string" ? Date.parse(a.at) : NaN;
    if (!exactKeys(a, ["seq", "actor", "field", "old_value", "new_value", "at", "reason"]) ||
        a.seq !== i + 1 || !attribution(a.actor) || !attribution(a.reason) ||
        !Number.isFinite(atMs) || atMs < prevAt ||
        atMs > nowMs + 5 * 60 * 1000 ||
        !switchesValid(a.old_value) || !switchesValid(a.new_value) ||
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
    const nextAt = config.audit[i + 1]?.at;
    if (nextAt !== a.at && !supersetOk(replay.tiers)) {
      return bad("audit_replay_mismatch");
    }
  }
  for (const tier of TIER_ORDER) {
    if (!sameList(replay.tiers[tier], config.tiers[tier])) {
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
  if (!input || typeof input !== "object" || Array.isArray(input) ||
      !exactKeys(input, ["actor_is_admin", "actor", "changes", "at", "reason"])) {
    return { ok: false, reason: "input_invalid" };
  }
  if (input.actor_is_admin !== true) return { ok: false, reason: "admin_only" };
  if (!attribution(input.actor) || !attribution(input.reason)) {
    return { ok: false, reason: "audit_attribution_required" };
  }
  if (!validateTierSwitchConfig(config).ok) {
    return { ok: false, reason: "config_invalid" };
  }
  if (!Array.isArray(input.changes) || input.changes.length === 0 ||
      input.changes.length > TIER_ORDER.length) {
    return { ok: false, reason: "changes_empty" };
  }
  const seen = new Set<string>();
  const next: TierSwitchConfig = {
    version: config.version,
    tiers: {
      free: [...config.tiers.free], entry: [...config.tiers.entry],
      medium: [...config.tiers.medium], advanced: [...config.tiers.advanced],
    },
    audit: [...config.audit],
    sellable: 0,
  };
  for (const change of input.changes) {
    if (!exactKeys(change, ["tier", "switches"]) ||
        !TIER_ORDER.includes(change.tier as PackageFourTierName)) {
      return { ok: false, reason: "unknown_tier" };
    }
    if (seen.has(change.tier)) return { ok: false, reason: "duplicate_tier" };
    seen.add(change.tier);
    if (!Array.isArray(change.switches)) {
      return { ok: false, reason: "switches_invalid" };
    }
    if (change.switches.some((s) => RESERVED_SWITCHES.has(s))) {
      return { ok: false, reason: "reserved_switch" };
    }
    if (!switchesValid(change.switches)) {
      return { ok: false, reason: "switches_invalid" };
    }
    const tier = change.tier as PackageFourTierName;
    if (sameList(next.tiers[tier], change.switches)) {
      return { ok: false, reason: "no_op" };
    }
    next.audit.push({
      seq: next.audit.length + 1,
      actor: input.actor,
      field: `${tier}:switches`,
      old_value: [...next.tiers[tier]],
      new_value: [...change.switches],
      at: input.at,
      reason: input.reason,
    });
    next.tiers[tier] = [...change.switches];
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
