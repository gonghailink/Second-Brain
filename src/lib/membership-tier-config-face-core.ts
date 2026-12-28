// Cockpit membership numeric config face (掌舵人 2026-12-23
// 16:29-16:30: 所有档次的数值都不要写死,比如中档5台设备,
// 我们是可以设置的;这样后期直接修改数值而不需要重新发布
// 版本). The tier-config core already holds every numeric as
// admin-settable config; this face is what the cockpit reads:
// current values per tier straight from config (defaults until
// admin changes them), editable field list, config version and
// audit count. A tampered/invalid config fails closed with no
// tiers exposed — never invented values. price=null and
// purchasable=false until payment opening (reserved); showing
// or changing values alone never opens sale (sellable=0).
import {
  defaultTierConfig,
  tierConfigInvalidReasonZh,
  validateTierConfig,
  type TierConfig,
} from "./membership-tier-config-core";
import { planPackageFourTier } from "./package-four-tier-core";

export const TIER_CONFIG_EDITABLE_FIELDS = [
  { field: "storage_quota_bytes", label_zh: "储存容量", unit_zh: "字节" },
  { field: "iot_device_quota", label_zh: "万物互联设备台数", unit_zh: "台" },
  { field: "group_quota", label_zh: "群数量", unit_zh: "个" },
  { field: "data_source_quota", label_zh: "数据源个数", unit_zh: "个" },
  { field: "monthly_cents", label_zh: "月价", unit_zh: "分" },
] as const;

// Own-enumerable data-descriptor snapshot, read once: the
// validator's exactKeys uses `k in obj`, so inherited
// version/tiers/audit/sellable (or inherited tier fields)
// passed shape checks nobody stored, and flipping getters
// could validate one config and render another. Inherited,
// hidden, symbol and accessor fields read absent/invalid
// here and fail closed; getters are never called.
function ownSnapshot(value: unknown): unknown {
  if (Array.isArray(value)) {
    const out: unknown[] = [];
    for (const k of Reflect.ownKeys(value)) {
      if (k === "length") continue;
      const d = Object.getOwnPropertyDescriptor(value, k);
      if (!d || !d.enumerable || !("value" in d)) return {};
      if (typeof k !== "string" || !/^(0|[1-9]\d*)$/.test(k)) return {};
      out[Number(k)] = ownSnapshot(d.value);
    }
    return out;
  }
  if (!value || typeof value !== "object") return value;
  const out: Record<string, unknown> = {};
  for (const k of Reflect.ownKeys(value)) {
    const d = Object.getOwnPropertyDescriptor(value, k);
    if (!d || !d.enumerable || !("value" in d) || typeof k !== "string") return {};
    out[k] = ownSnapshot(d.value);
  }
  return out;
}

export function planTierConfigFace(config: TierConfig = defaultTierConfig()) {
  config = ownSnapshot(config) as TierConfig;
  const verdict = validateTierConfig(config);
  if (!verdict.ok) {
    return {
      ok: false,
      config_valid: false,
      config_invalid_reason: verdict.reason,
      config_invalid_reason_zh: tierConfigInvalidReasonZh(verdict.reason),
      tiers: [],
      editable_fields: TIER_CONFIG_EDITABLE_FIELDS.map((f) => ({
        ...f, configured: null, configured_tiers: null, configured_tier_count: null,
        configured_tiers_zh: null,
        unconfigured_tiers: null, unconfigured_tier_count: null,
        unconfigured_tiers_zh: null,
        fixed_tiers: null, fixed_tier_count: null, fixed_tiers_zh: null,
        editable_tiers: null, editable_tier_count: null, editable_tiers_zh: null,
        ever_changed_tiers: null, ever_changed_tier_count: null,
        ever_changed_tiers_zh: null,
        never_changed_tiers: null, never_changed_tier_count: null,
        never_changed_tiers_zh: null,
      })),
      configured_field_types: null,
      configured_field_type_count: null,
      configured_field_types_zh: null,
      unconfigured_field_types: null,
      unconfigured_field_type_count: null,
      unconfigured_field_types_zh: null,
      ever_changed_field_types: null,
      ever_changed_field_type_count: null,
      ever_changed_field_types_zh: null,
      never_changed_field_types: null,
      never_changed_field_type_count: null,
      never_changed_field_types_zh: null,
      ever_changed_tiers: null,
      ever_changed_tier_count: null,
      ever_changed_tiers_zh: null,
      never_changed_tiers: null,
      never_changed_tier_count: null,
      never_changed_tiers_zh: null,
      values_hardcoded: false,
      editable_by_admin: true,
      change_requires_release: false,
      config_version: null,
      audit_count: null,
      config_source: null,
      config_source_zh: null,
      configured_tier_count: null,
      configured_tiers: null,
      configured_tiers_zh: null,
      unconfigured_tiers: null,
      unconfigured_tier_count: null,
      unconfigured_tiers_zh: null,
      audit_latest_at: null,
      audit_latest: null,
      configured_field_count: null,
      configured_fields: null,
      configured_fields_zh: null,
      unconfigured_field_count: null,
      unconfigured_fields: null,
      unconfigured_fields_zh: null,
      ever_changed_field_count: null,
      ever_changed_fields: null,
      ever_changed_fields_zh: null,
      never_changed_field_count: null,
      never_changed_fields: null,
      never_changed_fields_zh: null,
      priced_paid_tiers: null,
      priced_paid_tier_count: null,
      priced_paid_tiers_zh: null,
      unpriced_paid_tiers: null,
      unpriced_paid_tier_count: null,
      unpriced_paid_tiers_zh: null,
      fixed_tier_fields: null,
      fixed_tier_field_count: null,
      fixed_tier_fields_zh: null,
      editable_tier_fields: null,
      editable_tier_field_count: null,
      editable_tier_fields_zh: null,
      summary_zh: "档位数值配置无效，已整面拒绝，不显示任何数值",
      price: null,
      purchasable: false,
      sellable: 0,
    };
  }
  const labels = new Map(
    planPackageFourTier().tiers.map((t) => [t.tier, t]),
  );
  const defaults = defaultTierConfig();
  const tiers = (["free", "entry", "medium", "advanced"] as const).map(
    (tier) => {
      const v = config.tiers[tier];
      const d = defaults.tiers[tier];
      const configured_fields = TIER_CONFIG_EDITABLE_FIELDS
        .map((f) => f.field)
        .filter((f) => v[f] !== d[f]);
      const configured = configured_fields.length > 0;
      // Free monthly price is fixed zero and free has no data
      // interface in the core (free_tier_fixed_zero /
      // free_tier_no_data_source): mark both fixed per tier so
      // the cockpit never offers an edit the core will refuse.
      // Every other numeric stays admin-settable, not hardcoded.
      const fixed_fields = tier === "free"
        ? ["data_source_quota", "monthly_cents"] : [];
      const editable_field_names = TIER_CONFIG_EDITABLE_FIELDS
        .map((f) => f.field)
        .filter((f) => !fixed_fields.includes(f));
      // Still-default complement per tier, same single source:
      // which fields this tier has not changed yet.
      const unconfigured_fields = TIER_CONFIG_EDITABLE_FIELDS
        .map((f) => f.field)
        .filter((f) => !configured_fields.includes(f));
      // Ever-changed from the audit chain: a value set back to
      // its default reads configured=false, but it was changed
      // — the face must not claim "no change" over an audit
      // trail that proves otherwise.
      const ever_changed_fields = TIER_CONFIG_EDITABLE_FIELDS
        .map((f) => f.field)
        .filter((f) => config.audit.some((a) => a.field === `${tier}:${f}`));
      // Per-tier never-changed complement, same audit source:
      // fields this tier truly never touched (a reverted field
      // is ever-changed, not never-changed).
      const never_changed_fields = TIER_CONFIG_EDITABLE_FIELDS
        .map((f) => f.field)
        .filter((f) => !ever_changed_fields.includes(f));
      const base = labels.get(tier);
      return {
        tier,
        label_zh: base?.label_zh ?? tier,
        audience_zh: base?.audience_zh ?? "",
        storage_quota_bytes: v.storage_quota_bytes,
        iot_device_quota: v.iot_device_quota,
        group_quota: v.group_quota,
        data_source_quota: v.data_source_quota,
        price_cents: v.monthly_cents,
        // Default values beside current values: defaults are
        // starting values only (every numeric stays admin-
        // settable, not hardcoded), but an admin who changed
        // medium devices 5 -> 8 must still see the default 5
        // to compare/revert, and the frontend verifies the
        // configured marks against them instead of trusting
        // the marks alone.
        default_values: {
          storage_quota_bytes: d.storage_quota_bytes,
          iot_device_quota: d.iot_device_quota,
          group_quota: d.group_quota,
          data_source_quota: d.data_source_quota,
          monthly_cents: d.monthly_cents,
        },
        configured,
        editable_field_names,
        // Per-tier fixed/editable count + Chinese names, same
        // single source as every other per-tier list: machine
        // names alone forced the frontend to hardcode the
        // free-tier fixed claim, stale the moment the fixed
        // set changes.
        editable_field_count: editable_field_names.length,
        editable_fields_zh: TIER_CONFIG_EDITABLE_FIELDS
          .filter((f) => editable_field_names.includes(f.field))
          .map((f) => f.label_zh).join("、"),
        fixed_fields,
        fixed_field_count: fixed_fields.length,
        fixed_fields_zh: TIER_CONFIG_EDITABLE_FIELDS
          .filter((f) => fixed_fields.includes(f.field))
          .map((f) => f.label_zh).join("、"),
        configured_fields,
        configured_field_count: configured_fields.length,
        // Per-tier configured / still-default Chinese names,
        // same single source as ever/never names: the frontend
        // rebuilt these from its own label map, so a drifted
        // label rendered a different field than the marks.
        configured_fields_zh: TIER_CONFIG_EDITABLE_FIELDS
          .filter((f) => configured_fields.includes(f.field))
          .map((f) => f.label_zh).join("、"),
        unconfigured_fields,
        unconfigured_field_count: unconfigured_fields.length,
        unconfigured_fields_zh: TIER_CONFIG_EDITABLE_FIELDS
          .filter((f) => unconfigured_fields.includes(f.field))
          .map((f) => f.label_zh).join("、"),
        ever_changed_fields,
        ever_changed_field_count: ever_changed_fields.length,
        // Per-tier ever-changed Chinese names, same audit
        // source as never_changed_fields_zh: the frontend
        // must not rebuild them from its own label map.
        ever_changed_fields_zh: TIER_CONFIG_EDITABLE_FIELDS
          .filter((f) => ever_changed_fields.includes(f.field))
          .map((f) => f.label_zh).join("、"),
        never_changed_fields,
        never_changed_field_count: never_changed_fields.length,
        never_changed_fields_zh: TIER_CONFIG_EDITABLE_FIELDS
          .filter((f) => never_changed_fields.includes(f.field))
          .map((f) => f.label_zh).join("、"),
        price: null,
        purchasable: false,
      };
    },
  );
  // Field-level summary: which field types the admin changed
  // and in which tiers, derived from the per-tier marks so
  // the cockpit need not recount (and cannot drift from them).
  const editable_fields = TIER_CONFIG_EDITABLE_FIELDS.map((f) => {
    const configured_tiers = tiers
      .filter((t) => t.configured_fields.includes(f.field))
      .map((t) => t.tier);
    // Still-default complement per field, same marks: which
    // tiers have not changed this field (a reverted tier is
    // still-default here and ever-changed below).
    const unconfigured_tiers = tiers
      .filter((t) => !t.configured_fields.includes(f.field))
      .map((t) => t.tier);
    // Field-level fixed/editable tiers from the same per-tier
    // marks: an editor list built from this summary must not
    // offer free monthly price (fixed zero) as editable.
    const fixed_tiers = tiers
      .filter((t) => t.fixed_fields.includes(f.field))
      .map((t) => t.tier);
    const editable_tiers = tiers
      .filter((t) => t.editable_field_names.includes(f.field))
      .map((t) => t.tier);
    // Per-field ever-changed tiers from the same audit marks:
    // a field set then reverted reads configured=false, but
    // which tiers touched it must stay machine-readable.
    const ever_changed_tiers = tiers
      .filter((t) => t.ever_changed_fields.includes(f.field))
      .map((t) => t.tier);
    // Never-changed complement per field, same audit marks:
    // which tiers truly never touched this field (a reverted
    // tier is ever-changed, not never-changed).
    const never_changed_tiers = tiers
      .filter((t) => !t.ever_changed_fields.includes(f.field))
      .map((t) => t.tier);
    // Tier zh names for every per-field list, same label
    // source as ever/never zh: consumers must not rebuild
    // configured / still-default / fixed / editable tier
    // names from their own label map.
    const tiersZh = (names: string[]) => tiers
      .filter((t) => names.includes(t.tier))
      .map((t) => t.label_zh).join("、");
    return {
      ...f,
      configured: configured_tiers.length > 0,
      configured_tiers,
      configured_tier_count: configured_tiers.length,
      configured_tiers_zh: tiersZh(configured_tiers),
      unconfigured_tiers,
      unconfigured_tier_count: unconfigured_tiers.length,
      unconfigured_tiers_zh: tiersZh(unconfigured_tiers),
      fixed_tiers,
      fixed_tier_count: fixed_tiers.length,
      fixed_tiers_zh: tiersZh(fixed_tiers),
      editable_tiers,
      editable_tier_count: editable_tiers.length,
      editable_tiers_zh: tiersZh(editable_tiers),
      ever_changed_tiers,
      ever_changed_tier_count: ever_changed_tiers.length,
      ever_changed_tiers_zh: tiers
        .filter((t) => t.ever_changed_fields.includes(f.field))
        .map((t) => t.label_zh).join("、"),
      never_changed_tiers,
      never_changed_tier_count: never_changed_tiers.length,
      never_changed_tiers_zh: tiers
        .filter((t) => !t.ever_changed_fields.includes(f.field))
        .map((t) => t.label_zh).join("、"),
    };
  });
  const configured_field_types = editable_fields
    .filter((f) => f.configured).map((f) => f.field);
  // Still-default complement, same single source: which field
  // types no tier has changed yet, so the admin need not
  // recount the complement (and cannot drift from it).
  const unconfigured_field_types = editable_fields
    .filter((f) => !f.configured).map((f) => f.field);
  // Tier-level summary, same single source as the field types:
  // which tiers the admin changed and which are still default,
  // named (not just counted) so the cockpit need not recount.
  const configured_tiers = tiers.filter((t) => t.configured).map((t) => t.tier);
  const unconfigured_tiers = tiers.filter((t) => !t.configured).map((t) => t.tier);
  const ever_changed_field_types = TIER_CONFIG_EDITABLE_FIELDS
    .map((f) => f.field)
    .filter((f) => tiers.some((t) => t.ever_changed_fields.includes(f)));
  // Never-changed field-type complement, same audit source:
  // field types no tier ever touched, named not just counted.
  const never_changed_field_types = TIER_CONFIG_EDITABLE_FIELDS
    .map((f) => f.field)
    .filter((f) => !ever_changed_field_types.includes(f));
  // Tier-level ever/never, same audit source: a tier changed
  // then set back to default reads configured=false and lands
  // in unconfigured_tiers, but it was touched — name it, and
  // name the complement that truly never changed.
  const ever_changed_tiers = tiers
    .filter((t) => t.ever_changed_field_count > 0).map((t) => t.tier);
  const never_changed_tiers = tiers
    .filter((t) => t.ever_changed_field_count === 0).map((t) => t.tier);
  // Top-level all-tier field lists (tier:field qualified +
  // 档位·字段 zh), same per-tier marks as the admin face:
  // counts alone forced consumers to rescan per-tier marks
  // and rebuild zh labels, drifting from the totals; the
  // still-default count was missing entirely. A reverted
  // field is unconfigured + ever-changed, never never.
  const topList = (pick: (t: (typeof tiers)[number]) => string[]) => {
    const fields = tiers.flatMap((t) => pick(t).map((f) => `${t.tier}:${f}`));
    const zh = tiers.flatMap((t) =>
      TIER_CONFIG_EDITABLE_FIELDS
        .filter((f) => pick(t).includes(f.field))
        .map((f) => `${t.label_zh}·${f.label_zh}`),
    ).join("、");
    return { fields, zh };
  };
  // Priced vs unpriced paid tiers (admin-face parity): the
  // admin face names priced_paid_tier_count, but this face
  // only exposed per-tier price_cents and the footer
  // hardcoded 价格待定 — after monthly numerics are set that
  // claim is false. Named from the same tier values; setting
  // a monthly numeric still never opens sale.
  const priced_paid_tiers = tiers.slice(1)
    .filter((t) => t.price_cents !== null).map((t) => t.tier);
  const unpriced_paid_tiers = tiers.slice(1)
    .filter((t) => t.price_cents === null).map((t) => t.tier);
  // Top-level fixed/editable all-tier lists, same per-tier
  // marks: fixed/editable existed only per-tier, so the
  // footer hardcoded the free-tier fixed claim and
  // fixed+editable=20 could not reconcile at the top level.
  const topFixed = topList((t) => t.fixed_fields);
  const topEditable = topList((t) => t.editable_field_names);
  const topConfigured = topList((t) => t.configured_fields);
  const topUnconfigured = topList((t) => t.unconfigured_fields);
  const topEver = topList((t) => t.ever_changed_fields);
  const topNever = topList((t) => t.never_changed_fields);
  return {
    ok: true,
    config_valid: true,
    config_invalid_reason: null,
    config_invalid_reason_zh: null,
    tiers,
    editable_fields,
    configured_field_types,
    configured_field_type_count: configured_field_types.length,
    configured_field_types_zh: editable_fields
      .filter((f) => f.configured).map((f) => f.label_zh).join("、"),
    unconfigured_field_types,
    unconfigured_field_type_count: unconfigured_field_types.length,
    unconfigured_field_types_zh: editable_fields
      .filter((f) => !f.configured).map((f) => f.label_zh).join("、"),
    ever_changed_field_types,
    ever_changed_field_type_count: ever_changed_field_types.length,
    ever_changed_field_types_zh: editable_fields
      .filter((f) => ever_changed_field_types.includes(f.field))
      .map((f) => f.label_zh).join("、"),
    never_changed_field_types,
    never_changed_field_type_count: never_changed_field_types.length,
    never_changed_field_types_zh: editable_fields
      .filter((f) => never_changed_field_types.includes(f.field))
      .map((f) => f.label_zh).join("、"),
    ever_changed_tiers,
    ever_changed_tier_count: ever_changed_tiers.length,
    ever_changed_tiers_zh: tiers
      .filter((t) => t.ever_changed_field_count > 0)
      .map((t) => t.label_zh).join("、"),
    never_changed_tiers,
    never_changed_tier_count: never_changed_tiers.length,
    never_changed_tiers_zh: tiers
      .filter((t) => t.ever_changed_field_count === 0)
      .map((t) => t.label_zh).join("、"),
    values_hardcoded: false,
    editable_by_admin: true,
    change_requires_release: false,
    config_version: config.version,
    audit_count: config.audit.length,
    config_source: config.version > 0 ? "admin_set" : "default",
    // Chinese source name single-source (admin-face parity):
    // the machine value alone forced readers to decode
    // version/audit counts to tell default numerics from
    // admin-set ones, and the footer never named the source.
    // A reverted-to-default config stays admin-set here.
    config_source_zh: config.version > 0
      ? "管理员已设定的配置" : "默认配置（尚未修改）",
    configured_tier_count: configured_tiers.length,
    configured_tiers,
    configured_tiers_zh: tiers.filter((t) => t.configured).map((t) => t.label_zh).join("、"),
    unconfigured_tiers,
    unconfigured_tier_count: unconfigured_tiers.length,
    unconfigured_tiers_zh: tiers.filter((t) => !t.configured).map((t) => t.label_zh).join("、"),
    // Last numeric-change timestamp straight from the audit
    // chain (null until the first admin change).
    audit_latest_at: config.audit.length
      ? config.audit[config.audit.length - 1].at
      : null,
    // Latest change named in Chinese from the audit tail
    // (admin-face parity): audit_count + audit_latest_at
    // alone said when the last numeric changed, never what
    // changed. Actor/reason stay admin-side, never on the
    // cockpit face. Capacity humanized exact-only like the
    // admin summary; data-source null reads 不限, unset
    // price 未定. Null until the first admin change.
    audit_latest: (() => {
      if (!config.audit.length) return null;
      const a = config.audit[config.audit.length - 1];
      const [tier, field] = a.field.split(":");
      const tier_zh = tiers.find((t) => t.tier === tier)?.label_zh ?? tier;
      const field_zh = TIER_CONFIG_EDITABLE_FIELDS
        .find((f) => f.field === field)?.label_zh ?? field;
      const valueZh = (v: number | null) => {
        if (v === null) return field === "data_source_quota" ? "不限" : "未定";
        if (field !== "storage_quota_bytes") return String(v);
        const gb = 1024 * 1024 * 1024;
        const mb = 1024 * 1024;
        if (v >= gb && (v * 10) % gb === 0) {
          const n = v / gb;
          return `${Number.isInteger(n) ? n : n.toFixed(1)} GB`;
        }
        if (v >= mb && v % mb === 0) return `${v / mb} MB`;
        return `${v} 字节`;
      };
      return {
        field: a.field,
        tier_zh,
        field_zh,
        old_value: a.old_value,
        new_value: a.new_value,
        at: a.at,
        summary_zh:
          `最近改动：${tier_zh}·${field_zh} ${valueZh(a.old_value)} 改为 ${valueZh(a.new_value)}`,
      };
    })(),
    configured_field_count: topConfigured.fields.length,
    configured_fields: topConfigured.fields,
    configured_fields_zh: topConfigured.zh,
    unconfigured_field_count: topUnconfigured.fields.length,
    unconfigured_fields: topUnconfigured.fields,
    unconfigured_fields_zh: topUnconfigured.zh,
    // Top-level ever/never totals from the same per-tier audit
    // marks (admin face already derives them): configured 0
    // after a revert must not read as "never touched" at the
    // top level, and consumers must not sum per-tier counts
    // themselves where the total can drift from the marks.
    ever_changed_field_count: topEver.fields.length,
    ever_changed_fields: topEver.fields,
    ever_changed_fields_zh: topEver.zh,
    never_changed_field_count: topNever.fields.length,
    never_changed_fields: topNever.fields,
    never_changed_fields_zh: topNever.zh,
    priced_paid_tiers,
    priced_paid_tier_count: priced_paid_tiers.length,
    priced_paid_tiers_zh: tiers
      .filter((t) => priced_paid_tiers.includes(t.tier))
      .map((t) => t.label_zh).join("、"),
    unpriced_paid_tiers,
    unpriced_paid_tier_count: unpriced_paid_tiers.length,
    unpriced_paid_tiers_zh: tiers
      .filter((t) => unpriced_paid_tiers.includes(t.tier))
      .map((t) => t.label_zh).join("、"),
    fixed_tier_fields: topFixed.fields,
    fixed_tier_field_count: topFixed.fields.length,
    fixed_tier_fields_zh: topFixed.zh,
    editable_tier_fields: topEditable.fields,
    editable_tier_field_count: topEditable.fields.length,
    editable_tier_fields_zh: topEditable.zh,
    // Summary names all four counts from the same top lists
    // (admin summary parity): a static sentence left
    // 已改+仍默认=20 unreconcilable from summary_zh alone,
    // and a reverted field read identical to never touched.
    summary_zh:
      `四档数值可设置：容量、设备台数、群数量、数据源、价格全由管理员后台修改，改完即生效，不用重新发布版本，老用户权益不缩水；已改${topConfigured.fields.length}项，仍默认${topUnconfigured.fields.length}项，曾改${topEver.fields.length}项，从未改${topNever.fields.length}项`,
    price: null,
    purchasable: false,
    sellable: 0,
  };
}
