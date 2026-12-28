// Tier-config admin batch backend (数值配置后台批量改).
//
// 掌舵人 2026-12-23 16:29-16:30: 所有档次的数值都不要写死，
// 后期直接修改数值不需要重新发布版本. The single-value admin
// face sets one numeric at a time; operations often retune
// several tiers at once (e.g. medium devices 5->8 plus entry
// capacity). This core previews the whole diff first and then
// applies it atomically: every change lands with its own audit
// entry, or none does — a half-applied retune never persists.
// Optimistic lock: expected_version must match the config the
// admin previewed, so two admins cannot silently overwrite each
// other. Fail-closed: non-admin, empty/duplicate/ghost-key input,
// stale version, or any invalid change refuses the whole batch.
// Setting values never opens payment: price=null,
// purchasable=false, sellable=0. Plan-only, stores nothing.
import {
  adminSetTierValue,
  validateTierConfig,
  type TierConfig,
} from "./membership-tier-config-core";

export interface TierConfigBatchInput {
  actor_is_admin: boolean;
  actor: string;
  at: string;
  reason: string;
  expected_version: number;
  changes: { field: string; value: number | null }[];
}

// A batch refusal must name the offending change (批量保存拒绝
// 指明字段): reason alone left the admin bisecting a dozen
// typed rows to find the one bad value. refused_field +
// refused_input_position (typed order, 1-based) pinpoint it;
// monotonicity-stuck also lists every stuck field.
type Refused = {
  ok: false;
  reason: string;
  refused_field?: string;
  refused_input_position?: number;
  refused_fields?: string[];
};

const INPUT_KEYS = ["actor_is_admin", "actor", "at", "reason", "expected_version", "changes"];
const CHANGE_KEYS = ["field", "value"];

// Own-enumerable snapshot, read once: `k in obj` let an
// inherited actor_is_admin:true plus one ghost own key
// impersonate an admin nobody authenticated, and flipping
// getters could pass checkInput with one change set and land
// another in apply/preview. Only own enumerable data
// descriptors count; accessors are never invoked.
function snapshotExact(
  obj: unknown,
  keys: readonly string[],
): Record<string, unknown> | null {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return null;
  const own = Object.keys(obj as object);
  if (own.length !== keys.length) return null;
  if (Object.getOwnPropertySymbols(obj as object).length) return null;
  const out: Record<string, unknown> = Object.create(null);
  for (const k of keys) {
    const d = Object.getOwnPropertyDescriptor(obj as object, k);
    if (!d || !d.enumerable || !("value" in d)) return null;
    out[k] = d.value;
  }
  return out;
}

const CHANGES_MAX = 256;

function snapshotInput(raw: unknown): TierConfigBatchInput | null {
  const snap = snapshotExact(raw, INPUT_KEYS);
  if (!snap) return null;
  const rawChanges = snap.changes;
  if (!Array.isArray(rawChanges)) return null;
  if (rawChanges.length > CHANGES_MAX) return null;
  // Dense own indices only: holes/ghost props refuse, each
  // element read once into its own exact snapshot.
  if (Object.keys(rawChanges).length !== rawChanges.length) return null;
  if (Object.getOwnPropertySymbols(rawChanges).length) return null;
  const changes: { field: string; value: number | null }[] = [];
  for (let i = 0; i < rawChanges.length; i++) {
    const d = Object.getOwnPropertyDescriptor(rawChanges, String(i));
    if (!d || !d.enumerable || !("value" in d)) return null;
    const c = snapshotExact(d.value, CHANGE_KEYS);
    if (!c) return null;
    changes.push(c as { field: string; value: number | null });
  }
  return { ...(snap as unknown as TierConfigBatchInput), changes };
}

function checkInput(config: TierConfig, input: TierConfigBatchInput): Refused | null {
  if (input.actor_is_admin !== true) return { ok: false, reason: "admin_only" };
  if (!validateTierConfig(config).ok) return { ok: false, reason: "config_invalid" };
  if (!Number.isInteger(input.expected_version) || input.expected_version !== config.version) {
    return { ok: false, reason: "version_conflict" };
  }
  if (!Array.isArray(input.changes) || input.changes.length === 0) {
    return { ok: false, reason: "changes_empty" };
  }
  const seen = new Set<string>();
  for (let i = 0; i < input.changes.length; i++) {
    const c = input.changes[i];
    if (typeof c.field !== "string" || !c.field) {
      return {
        ok: false, reason: "input_invalid",
        ...(typeof c?.field === "string" && c.field
          ? { refused_field: c.field } : {}),
        refused_input_position: i + 1,
      };
    }
    if (seen.has(c.field)) {
      return {
        ok: false, reason: "duplicate_field",
        refused_field: c.field, refused_input_position: i + 1,
      };
    }
    seen.add(c.field);
  }
  return null;
}

// Apply on a scratch chain; any refusal aborts before the caller
// ever sees a partial config (atomicity by construction).
function applyBatch(
  config: TierConfig,
  rawInput: TierConfigBatchInput,
): { ok: true; config: TierConfig; applied_order: string[]; input: TierConfigBatchInput } | Refused {
  const input = snapshotInput(rawInput);
  if (!input) return { ok: false, reason: "input_invalid" };
  const bad = checkInput(config, input);
  if (bad) return bad;
  // Order-independent: a final-valid retune must not refuse
  // just because input order transiently breaks superset
  // monotonicity (entry devices 2->10 before medium 5->12).
  // Greedily apply any change that is safe now (upper tier
  // first when raising, lower first when lowering); audit
  // records the safe applied order, so replay stays valid.
  // If no pending change can move, the final state itself is
  // invalid (or a change is invalid for a non-order reason).
  let next = config;
  const applied_order: string[] = [];
  const pending = [...input.changes];
  while (pending.length) {
    let progressed = false;
    let firstRefusal: Refused | null = null;
    for (let i = 0; i < pending.length; i++) {
      const c = pending[i];
      const r = adminSetTierValue(next, {
        actor_is_admin: true,
        actor: input.actor,
        field: c.field,
        value: c.value,
        at: input.at,
        reason: input.reason,
      });
      if (r.ok) {
        next = r.config;
        applied_order.push(c.field);
        pending.splice(i, 1);
        progressed = true;
        break;
      }
      const refused: Refused = {
        ok: false, reason: r.reason,
        refused_field: c.field,
        refused_input_position:
          input.changes.findIndex((x) => x.field === c.field) + 1,
      };
      if (r.reason !== "superset_monotonicity_broken") return refused;
      firstRefusal ??= refused;
    }
    if (!progressed) {
      return {
        ...(firstRefusal ?? { ok: false as const, reason: "superset_monotonicity_broken" }),
        refused_fields: pending.map((c) => c.field),
      };
    }
  }
  return { ok: true, config: next, applied_order, input };
}

export function planTierConfigBatchPreview(
  config: TierConfig,
  rawInput: TierConfigBatchInput,
) {
  const r = applyBatch(config, rawInput);
  if (!r.ok) return r;
  const input = r.input;
  // Preview in the safe applied order (== audit order), not the
  // typed input order: what the admin confirms is what lands.
  const byField = new Map(input.changes.map((c, i) => [c.field, { c, input_position: i + 1 }]));
  const changes = r.applied_order.map((f, i) => {
    const { c, input_position } = byField.get(f)!;
    const [tier, field] = c.field.split(":");
    const old_value =
      (config.tiers as unknown as Record<string, Record<string, number | null>>)[tier][field];
    // Direction + delta derived server-side so the admin reads
    // 调高/调低 how much without mental subtraction, and an
    // unset->set / set->unset price change is named as such
    // instead of looking like a numeric move. No-op cannot
    // reach here (refused upstream), so no "same" direction.
    // data_source_quota null = unlimited, not unset: finite ->
    // unlimited raises, unlimited -> finite lowers. Only
    // monthly_cents null is unset (set/clear).
    const unlimited = field === "data_source_quota";
    const direction =
      old_value === null && c.value !== null
        ? (unlimited ? "lower" as const : "set" as const)
      : c.value === null && old_value !== null
        ? (unlimited ? "raise" as const : "clear" as const)
      : c.value !== null && old_value !== null && c.value > old_value
        ? "raise" as const
      : "lower" as const;
    return {
      field: c.field,
      old_value,
      new_value: c.value,
      delta: old_value !== null && c.value !== null ? c.value - old_value : null,
      // Relative move beside absolute delta: +3 devices on a
      // base of 5 (+60%) is a different retune than +3 on 100.
      // Old 0 / unset / clearing has no honest base: null,
      // never a fabricated percent. Values stay configurable.
      delta_relative:
        old_value !== null && old_value > 0 && c.value !== null
          ? (c.value - old_value) / old_value
          : null,
      direction,
      // Typed position beside safe position (i+1): when order
      // is auto-adjusted the admin can still reconcile each
      // preview row with the row they typed.
      input_position,
      moved: input_position !== i + 1,
    };
  });
  const countOf = (d: string) => changes.filter((c) => c.direction === d).length;
  const raise_count = countOf("raise");
  const lower_count = countOf("lower");
  const set_count = countOf("set");
  const clear_count = countOf("clear");
  const direction_zh = [
    raise_count ? `调高${raise_count}项` : "",
    lower_count ? `调低${lower_count}项` : "",
    set_count ? `新设定${set_count}项` : "",
    clear_count ? `清除为未定${clear_count}项` : "",
  ].filter(Boolean).join("、");
  const order_adjusted =
    r.applied_order.some((f, i) => f !== r.input.changes[i].field);
  const moved_count = changes.filter((c) => c.moved).length;
  // Blast radius: which tiers this batch touches (and which it
  // leaves alone), in tier order, so the admin confirms scope
  // at a glance instead of scanning every change row.
  const TIER_ORDER = ["free", "entry", "medium", "advanced"];
  const tier_change_counts: Record<string, number> = {};
  for (const c of changes) {
    const tier = c.field.split(":")[0];
    tier_change_counts[tier] = (tier_change_counts[tier] ?? 0) + 1;
  }
  const touched_tiers = TIER_ORDER.filter((t) => t in tier_change_counts);
  const untouched_tiers = TIER_ORDER.filter((t) => !(t in tier_change_counts));
  // Price vs quota split: a batch that sets monthly_cents is a
  // pricing retune buried among quota rows, and the old summary
  // still claimed 价格未定 while the admin was setting prices.
  // Name it machine-side and in the summary; setting a price
  // value never opens sale (price=null, sellable=0 unchanged).
  const price_fields = changes
    .filter((c) => c.field.endsWith(":monthly_cents")).map((c) => c.field);
  const price_change_count = price_fields.length;
  const quota_change_count = changes.length - price_change_count;
  const touches_price = price_change_count > 0;
  const price_zh = touches_price
    ? `含月价${price_change_count}项、配额${quota_change_count}项，月价数值设定后仍未开售`
    : "不含月价变动，价格未定不开售";
  return {
    ok: true as const,
    preview: {
      change_count: changes.length,
      raise_count,
      lower_count,
      set_count,
      clear_count,
      changes,
      applied_order: r.applied_order,
      order_adjusted,
      moved_count,
      touched_tiers,
      touched_tier_count: touched_tiers.length,
      untouched_tiers,
      tier_change_counts,
      price_change_count,
      quota_change_count,
      touches_price,
      price_fields,
      from_version: config.version,
      to_version: r.config.version,
      summary_zh: `批量修改${changes.length}项数值，涉及${touched_tiers.length}档（${direction_zh}）${order_adjusted ? "（顺序已自动调整为安全顺序）" : ""}，确认后生效不发版；${price_zh}`,
      price: null,
      purchasable: false,
      sellable: 0 as const,
    },
  };
}

export function adminSetTierValuesBatch(
  config: TierConfig,
  input: TierConfigBatchInput,
): { ok: true; config: TierConfig; applied_order: string[]; order_adjusted: boolean } | Refused {
  const r = applyBatch(config, input);
  if (!r.ok) return r;
  // Echo the safe applied order so the caller can reconcile the
  // landed order against the previewed order (数值配置批量预览顺序).
  return {
    ok: true as const,
    config: r.config,
    applied_order: r.applied_order,
    order_adjusted: r.applied_order.some((f, i) => f !== r.input.changes[i].field),
  };
}
