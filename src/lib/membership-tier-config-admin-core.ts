// Admin backend face for tier numeric config (数值配置后台).
//
// 掌舵人 2026-12-23 16:29: 所有档次的数值都不要写死 —
// capacity / devices / groups / data sources / price are
// admin-settable so later tuning needs no new release
// (16:30). The config core (membership-tier-config-core)
// holds values + audit; this is the mother-internal admin
// route behind it:
//   GET  /cockpit/admin/api/membership/tier-config  read config+plan
//   POST /cockpit/admin/api/membership/tier-config  set one value
// Admin-only (the /cockpit/admin gate already forbids members;
// re-checked here fail-closed). Actor and timestamp are
// server-side — the client sends only field/value/reason and
// an optional expected_version optimistic lock so two admins
// cannot silently overwrite each other. A corrupt stored
// config refuses 503 and is never overwritten. Setting values
// never opens payment: price=null, purchasable=false,
// sellable=0 until the reserved payment opening.
import type { CockpitSession } from "./cockpit-gate-core";
import { readBodyCappedUtf8 } from "./membership-firewall";
import {
  adminSetTierValue,
  defaultTierConfig,
  planPackageFourTierWithConfig,
  validateTierConfig,
  type TierConfig,
} from "./membership-tier-config-core";
import {
  adminSetTierValuesBatch,
  planTierConfigBatchPreview,
} from "./membership-tier-config-batch-core";

export const TIER_CONFIG_ADMIN_PATH =
  "/cockpit/admin/api/membership/tier-config";

export interface TierConfigAdminDeps {
  /** Stored config, or null when never set (defaults apply). */
  loadConfig: () => Promise<TierConfig | null>;
  saveConfig: (config: TierConfig, expectedVersion?: number) => Promise<void>;
  /** Server clock for the audit timestamp; injectable for tests. */
  now?: () => string;
  /** Re-read account row (role from row, not login snapshot). */
  resolveEffectiveSession?: (
    session: CockpitSession,
  ) => Promise<CockpitSession | null>;
}

const MAX_BODY_BYTES = 16384; // batch changes need headroom

// Every refusal carries a Chinese reason_zh beside the stable
// reason code, so the admin backend never shows English-only
// errors to the operator (数值配置后台中文).
const REASON_ZH: Record<string, string> = {
  unauthorized: "未登录，不能修改档位数值",
  admin_only: "只有管理员能修改档位数值",
  method_not_allowed: "请求方法不对",
  config_unavailable: "档位数值配置暂时读不到，未作修改",
  config_invalid: "档位数值配置已损坏，拒绝覆盖，请先核查",
  body_too_large: "提交内容太大",
  body_invalid: "提交内容格式不对",
  version_conflict: "配置版本已变化，请刷新后重试",
  config_save_failed: "档位数值保存失败，未生效",
  input_invalid: "提交内容不完整",
  audit_attribution_required: "改动必须留痕，署名和理由不能为空",
  audit_time_invalid: "改动时间不对",
  unknown_field: "字段不存在，不能修改",
  no_op: "数值未变化，不重复留痕",
  free_tier_fixed_zero: "免费档月价固定为零，不能修改",
  free_tier_no_data_source: "免费档无数据接口，数据源个数固定为零，不能修改",
  invalid_value: "数值不合法",
  superset_monotonicity_broken: "高档数值不能低于低档",
  changes_empty: "批量修改不能为空",
  duplicate_field: "同一字段不能重复修改",
  clock_unavailable: "服务器时间暂时读不到，未作修改",
  session_unavailable: "账号信息暂时读不到，未作修改",
};
function fail(status: number, reason: string, extra: object = {}): Response {
  return json(status, {
    ok: false, reason,
    reason_zh: REASON_ZH[reason] ?? "档位数值修改被拒绝",
    ...extra,
  });
}

// Server clock output is server-generated, never client input:
// a throwing clock was already 503 clock_unavailable, but a
// clock returning garbage / non-string / padded / nonexistent-
// date / far-future / behind-last-audit time surfaced as a
// client 400 audit_time_invalid (or input_invalid), blaming
// the admin for a server fault. Validate shape here and map
// any core audit_time_invalid to the same 503; save nothing.
function serverNow(deps: TierConfigAdminDeps): string | null {
  let at: unknown;
  try {
    at = deps.now ? deps.now() : new Date().toISOString();
  } catch {
    return null;
  }
  if (typeof at !== "string" || !at || at !== at.trim()) return null;
  return at;
}
function coreFail(reason: string, extra: object = {}): Response {
  return reason === "audit_time_invalid"
    ? fail(503, "clock_unavailable")
    : fail(400, reason, extra);
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json",
      "cache-control": "private, no-store",
    },
  });
}

const ADMIN_FIELDS = [
  { field: "storage_quota_bytes", label_zh: "容量（字节）" },
  { field: "iot_device_quota", label_zh: "物联设备台数" },
  { field: "group_quota", label_zh: "群数量" },
  { field: "data_source_quota", label_zh: "数据源个数" },
  { field: "monthly_cents", label_zh: "月价（分）" },
] as const;

function face(config: TierConfig, source: "stored" | "default") {
  const plan = planPackageFourTierWithConfig(config);
  // Zh-labelled editable fields derived server-side so the admin
  // frontend hardcodes neither labels nor the free-tier fixed
  // rules. Both core-fixed free fields (monthly price fixed
  // zero, no data interface) are non-editable here with the
  // Chinese reason, same as the cockpit face — marking only
  // monthly offered a free data-source edit the core refuses.
  // Every other numeric stays admin-settable, not hardcoded.
  const FIXED_ZH: Record<string, string> = {
    "free:monthly_cents": "免费档月价固定为零，不能修改",
    "free:data_source_quota": "免费档无数据接口，数据源个数固定为零，不能修改",
  };
  // Changed-vs-default marks (数值配置后台已改标记): the cockpit
  // face derives configured_fields, but the editing face itself
  // showed bare values — the admin could not tell which numerics
  // they had tuned from which still sit at defaults without
  // diffing against memory. Derive per field + per tier from
  // the same default source; values stay settable, not hardcoded.
  const defaults = defaultTierConfig();
  const adminFields = plan.tiers.map((t) => {
    const fields = ADMIN_FIELDS.map(({ field, label_zh }) => {
      const fixed_zh = FIXED_ZH[`${t.tier}:${field}`] ?? null;
      const value = config.tiers[t.tier as keyof TierConfig["tiers"]][field];
      const default_value =
        defaults.tiers[t.tier as keyof TierConfig["tiers"]][field];
      return {
        field,
        label_zh,
        value,
        default_value,
        configured: value !== default_value,
        // Ever-changed from the audit chain, same source as the
        // cockpit face: a value set then reverted to default
        // reads configured=false, but the editing face must not
        // hide that it was touched (summary 已改0项 over an
        // audit trail that proves otherwise).
        ever_changed: config.audit.some((a) => a.field === `${t.tier}:${field}`),
        // Never-changed complement, same audit source as the
        // cockpit face: which fields were truly never touched
        // must be machine-readable here too, not consumer-
        // complemented (20 - ever) where it can drift. A
        // reverted field is ever-changed, not never-changed.
        never_changed: !config.audit.some((a) => a.field === `${t.tier}:${field}`),
        editable: fixed_zh === null,
        fixed_zh,
        fixed_reason_zh: fixed_zh,
      };
    });
    // Per-tier ever/never field lists with zh names, same
    // audit source as the booleans above: counts alone left
    // which fields a tier ever touched (incl. reverted) vs
    // never touched to consumer rescans that rebuild labels
    // and can drift from the counts. Empty ever list reads
    // honest "" zh, never a fabricated name.
    const everFields = fields.filter((f) => f.ever_changed);
    const neverFields = fields.filter((f) => f.never_changed);
    // Per-tier configured/unconfigured field lists with zh
    // names, same default-diff source as the booleans: the
    // cockpit face names tuned vs still-default fields, but
    // the editing face only counted them — which fields are
    // currently tuned (a reverted field is not) vs still at
    // default was consumer-rescan territory that rebuilds
    // labels and can drift from configured_count. Empty
    // configured list reads honest "" zh.
    const configuredFields = fields.filter((f) => f.configured);
    const unconfiguredFields = fields.filter((f) => !f.configured);
    return {
      tier: t.tier,
      label_zh: t.label_zh,
      configured_count: configuredFields.length,
      configured_fields: configuredFields.map((f) => f.field),
      configured_fields_zh: configuredFields.map((f) => f.label_zh).join("、"),
      unconfigured_count: unconfiguredFields.length,
      unconfigured_fields: unconfiguredFields.map((f) => f.field),
      unconfigured_fields_zh: unconfiguredFields.map((f) => f.label_zh).join("、"),
      ever_changed_count: everFields.length,
      ever_changed_fields: everFields.map((f) => f.field),
      ever_changed_fields_zh: everFields.map((f) => f.label_zh).join("、"),
      never_changed_count: neverFields.length,
      never_changed_fields: neverFields.map((f) => f.field),
      never_changed_fields_zh: neverFields.map((f) => f.label_zh).join("、"),
      fields,
    };
  });
  // Top-level qualified field lists with tier·field zh names,
  // same per-tier sources as the lists above: the top level
  // only counted tuned/ever/never fields, so which fields
  // across all tiers they are forced consumers to rescan four
  // tiers and rebuild zh labels, drifting from the counts.
  // Counts derive from the list lengths; empty reads honest
  // "" zh. Values stay settable, not hardcoded.
  const topList = (pick: (t: (typeof adminFields)[number]) => string[],
    zhPick: (t: (typeof adminFields)[number]) => string[]) => ({
    fields: adminFields.flatMap((t) => pick(t).map((f) => `${t.tier}:${f}`)),
    zh: adminFields.flatMap((t) => zhPick(t)).join("、"),
  });
  const topConfigured = topList(
    (t) => t.configured_fields,
    (t) => t.configured_fields.map((f) =>
      `${t.label_zh}·${t.fields.find((x) => x.field === f)?.label_zh}`));
  // Still-default complement at the top level, same per-tier
  // source: configured/ever/never were named here, but which
  // fields remain at defaults forced consumers to complement
  // (20 - configured) and rebuild zh labels, drifting from
  // configured_field_count. A reverted field is still-default
  // (and ever-changed), never configured.
  const topUnconfigured = topList(
    (t) => t.unconfigured_fields,
    (t) => t.unconfigured_fields.map((f) =>
      `${t.label_zh}·${t.fields.find((x) => x.field === f)?.label_zh}`));
  const topEver = topList(
    (t) => t.ever_changed_fields,
    (t) => t.ever_changed_fields.map((f) =>
      `${t.label_zh}·${t.fields.find((x) => x.field === f)?.label_zh}`));
  const topNever = topList(
    (t) => t.never_changed_fields,
    (t) => t.never_changed_fields.map((f) =>
      `${t.label_zh}·${t.fields.find((x) => x.field === f)?.label_zh}`));
  // Top-level tier lists (cockpit-face parity), same per-tier
  // marks as admin_fields: the top level named fields only, so
  // which tiers are tuned / still-default / ever-changed /
  // never-changed forced consumers to rescan admin_fields and
  // rebuild zh tier labels. A reverted tier is still-default
  // and ever-changed, never never-changed. Empty reads "" zh.
  const tierList = (pick: (t: (typeof adminFields)[number]) => boolean) => {
    const tiers = adminFields.filter(pick);
    return {
      tiers: tiers.map((t) => t.tier),
      count: tiers.length,
      zh: tiers.map((t) => t.label_zh).join("、"),
    };
  };
  const configuredTiers = tierList((t) => t.configured_count > 0);
  const unconfiguredTiers = tierList((t) => t.configured_count === 0);
  const everTiers = tierList((t) => t.ever_changed_count > 0);
  const neverTiers = tierList((t) => t.ever_changed_count === 0);
  const configured_field_count = topConfigured.fields.length;
  const unconfigured_field_count = topUnconfigured.fields.length;
  const ever_changed_field_count = topEver.fields.length;
  const never_changed_field_count = topNever.fields.length;
  // Summary price state follows the config with the priced
  // count: once paid monthly numerics are set, claiming
  // 价格未定 is false, and 1/3 vs 3/3 priced is a different
  // state the admin must see. Still never on sale until the
  // reserved payment opening.
  const priced_paid_tier_count = (["entry", "medium", "advanced"] as const)
    .filter((t) => config.tiers[t].monthly_cents !== null).length;
  const price_zh = priced_paid_tier_count === 0
    ? "价格未定不开售"
    : `月价已设定${priced_paid_tier_count}/3档，仍未开售`;
  return {
    ok: true,
    config,
    priced_paid_tier_count,
    config_source: source,
    config_source_zh: source === "stored" ? "已保存的配置" : "默认配置（尚未修改）",
    plan,
    admin_fields: adminFields,
    configured_field_count,
    configured_fields: topConfigured.fields,
    configured_fields_zh: topConfigured.zh,
    unconfigured_field_count,
    unconfigured_fields: topUnconfigured.fields,
    unconfigured_fields_zh: topUnconfigured.zh,
    ever_changed_field_count,
    ever_changed_fields: topEver.fields,
    ever_changed_fields_zh: topEver.zh,
    never_changed_field_count,
    never_changed_fields: topNever.fields,
    never_changed_fields_zh: topNever.zh,
    configured_tiers: configuredTiers.tiers,
    configured_tier_count: configuredTiers.count,
    configured_tiers_zh: configuredTiers.zh,
    unconfigured_tiers: unconfiguredTiers.tiers,
    unconfigured_tier_count: unconfiguredTiers.count,
    unconfigured_tiers_zh: unconfiguredTiers.zh,
    ever_changed_tiers: everTiers.tiers,
    ever_changed_tier_count: everTiers.count,
    ever_changed_tiers_zh: everTiers.zh,
    never_changed_tiers: neverTiers.tiers,
    never_changed_tier_count: neverTiers.count,
    never_changed_tiers_zh: neverTiers.zh,
    audit_count: config.audit.length,
    audit_latest: config.audit.length
      ? auditLatestZh(config)
      : null,
    // Summary names all four counts (cockpit footer parity):
    // omitting 仍默认 left 已改+仍默认=20 unreconcilable from
    // the summary alone. A reverted field reads still-default
    // and ever-changed here, same single sources as the lists.
    summary_zh: `四档数值可设置，已改${configured_field_count}项，仍默认${unconfigured_field_count}项，曾改${ever_changed_field_count}项，从未改${never_changed_field_count}项，改数值不发版；${price_zh}`,
    price: null,
    purchasable: false,
    sellable: 0,
  };
}

// Capacity values are byte counts: a zh summary reading
// "1073741824 改为 2147483648（调高1073741824）" is unreadable
// and invites a mis-set. Humanize storage in zh summaries
// with the same exact-only rule as the cockpit/package faces
// (clean GB/MB short label, anything else exact bytes — never
// rounded); machine old/new/delta stay raw bytes. Values stay
// admin-settable, not hardcoded.
function capacityZh(bytes: number): string {
  const gb = 1024 * 1024 * 1024;
  const mb = 1024 * 1024;
  if (bytes >= gb && (bytes * 10) % gb === 0) {
    const v = bytes / gb;
    return `${Number.isInteger(v) ? v : v.toFixed(1)} GB`;
  }
  if (bytes >= mb && bytes % mb === 0) return `${bytes / mb} MB`;
  return `${bytes} 字节`;
}
function valueZh(field: string, v: number | null): string {
  // data_source_quota null = unlimited, never 未定.
  if (v === null) return field === "data_source_quota" ? "不限" : "未定";
  return field === "storage_quota_bytes" ? capacityZh(v) : String(v);
}
function fieldZhOf(field: string): string {
  if (field === "storage_quota_bytes") return "容量";
  return ADMIN_FIELDS.find((f) => f.field === field)?.label_zh ?? "未知字段";
}

function auditLatestZh(config: TierConfig) {
  const a = config.audit[config.audit.length - 1];
  const [tier, field] = a.field.split(":");
  const tierZh = planPackageFourTierWithConfig(config).tiers
    .find((t) => t.tier === tier)?.label_zh ?? "未知档位";
  return {
    ...a,
    summary_zh: `最近改动：${tierZh}·${fieldZhOf(field)} ${valueZh(field, a.old_value)} 改为 ${valueZh(field, a.new_value)}，理由：${a.reason}`,
  };
}

// Batch preview diff in Chinese per change, so the admin sees
// 中级档·物联设备台数 5 改为 8 instead of raw field keys
// (数值配置后台批量中文; single-value face already zh).
function zhChange(
  config: TierConfig,
  c: { field: string; old_value: number | null; new_value: number | null },
  position?: number,
) {
  const tiers = planPackageFourTierWithConfig(config).tiers;
  const [tier, field] = c.field.split(":");
  const fmt = (v: number | null) => valueZh(field, v);
  const tier_zh = tiers.find((t) => t.tier === tier)?.label_zh ?? "未知档位";
  const field_zh = fieldZhOf(field);
  // Direction phrase so preview/apply receipts say 调高3 /
  // 调低2 / 新设定 / 清除为未定, not just two raw numbers.
  // Relative percent beside absolute move (批量预览相对变化):
  // old 0 / unset / clearing has no honest base, omit percent
  // instead of fabricating one. Same derivation as batch core.
  const delta_relative =
    c.old_value !== null && c.old_value > 0 && c.new_value !== null
      ? (c.new_value - c.old_value) / c.old_value
      : null;
  const pct_zh = delta_relative === null ? ""
    : `，${delta_relative >= 0 ? "+" : ""}${(delta_relative * 100).toFixed(1)}%`;
  const dir_zh =
    field === "data_source_quota" && c.old_value === null
      ? `从不限收紧为${c.new_value}个`
    : field === "data_source_quota" && c.new_value === null
      ? "放开为不限"
    : c.old_value === null ? "新设定"
    : c.new_value === null ? "清除为未定"
    : c.new_value > c.old_value ? `调高${valueZh(field, c.new_value - c.old_value)}${pct_zh}`
    : `调低${valueZh(field, c.old_value - c.new_value)}${pct_zh}`;
  return {
    ...c, delta_relative, tier_zh, field_zh, ...(position ? { position } : {}),
    summary_zh: `${position ? `第${position}项 ` : ""}${tier_zh}·${field_zh} ${valueZh(field, c.old_value)} 改为 ${valueZh(field, c.new_value)}（${dir_zh}）`,
  };
}
// Price-touch naming for every receipt (批量预览月价触碰 only
// fixed preview): batch-apply and single preview/apply still
// claimed 价格未定 while the admin was setting monthly_cents.
function priceTouch(fields: string[]) {
  const price_change_count = fields.filter((f) => f.endsWith(":monthly_cents")).length;
  const quota_change_count = fields.length - price_change_count;
  const touches_price = price_change_count > 0;
  return {
    price_change_count, quota_change_count, touches_price,
    zh: touches_price
      ? `含月价${price_change_count}项、配额${quota_change_count}项，月价数值设定后仍未开售`
      : "不含月价变动，价格未定不开售",
  };
}
function previewZh(
  config: TierConfig,
  preview: {
    changes: Array<{ field: string; old_value: number | null; new_value: number | null;
      input_position?: number; moved?: boolean }>;
    raise_count: number;
    lower_count: number;
    set_count: number;
    clear_count: number;
    order_adjusted?: boolean; moved_count?: number;
    price_change_count?: number; quota_change_count?: number;
    touches_price?: boolean;
    touched_tiers?: string[]; untouched_tiers?: string[];
  },
) {
  const changes = preview.changes.map((c, i) => ({
    ...zhChange(config, c, i + 1),
    input_position: c.input_position ?? i + 1,
    moved: c.moved ?? false,
  }));
  // Direction counts from the core preview summary must survive
  // into this receipt: overwriting summary_zh with per-item
  // lines alone hid 调高/调低几项 from the admin.
  const direction_zh = [
    preview.raise_count ? `调高${preview.raise_count}项` : "",
    preview.lower_count ? `调低${preview.lower_count}项` : "",
    preview.set_count ? `新设定${preview.set_count}项` : "",
    preview.clear_count ? `清除为未定${preview.clear_count}项` : "",
  ].filter(Boolean).join("、");
  // Blast radius in Chinese (批量预览涉及档位中文): core
  // preview derives touched/untouched tiers, but this receipt
  // overwriting summary_zh dropped the scope — admin saw rows
  // without which tiers move and which stay untouched. Names
  // from the same four-tier source as per-change tier_zh.
  const tierLabel = new Map(
    planPackageFourTierWithConfig(config).tiers.map((t) => [t.tier, t.label_zh]));
  const touched_tiers_zh = (preview.touched_tiers ?? [])
    .map((t) => tierLabel.get(t) ?? "未知档位");
  const untouched_tiers_zh = (preview.untouched_tiers ?? [])
    .map((t) => tierLabel.get(t) ?? "未知档位");
  const scope_zh = touched_tiers_zh.length
    ? `涉及${touched_tiers_zh.join("、")}${untouched_tiers_zh.length ? `，未涉及${untouched_tiers_zh.join("、")}` : ""}，`
    : "";
  // Preview receipt in Chinese (批量中文回执): top-level summary
  // says 未生效/未保存 so a preview is never mistaken for the
  // applied receipt; saved/applied flags pin it machine-side too.
  return {
    ...preview,
    touched_tiers_zh,
    untouched_tiers_zh,
    changes,
    saved: false,
    applied: false,
    // Chinese safe-order sequence; raw applied_order keys stay
    // machine-side, admin reads 第1项中级档… in landing order.
    applied_order_zh: changes
      .map((c) => `第${c.position}项${c.tier_zh}·${c.field_zh}`).join("，"),
    // Core summary names the auto-adjustment but this receipt
    // overwrites it; repeat it here or the admin never sees
    // their typed order was rearranged into safe order.
    // Price-touch naming survives into this receipt too: the
    // core summary is overwritten here, so without this the
    // admin setting prices still reads 价格未定 (批量预览月价触碰).
    summary_zh: `批量预览${changes.length}项（${scope_zh}${direction_zh}，未生效，未保存）${preview.order_adjusted ? `，顺序已自动调整为安全顺序（${preview.moved_count ?? 0}项位置变化）` : ""}：${changes.map((c) => c.summary_zh).join("；")}；确认无误后提交生效，改数值不发版，${preview.touches_price ? `含月价${preview.price_change_count ?? 0}项、配额${preview.quota_change_count ?? 0}项，月价数值设定后仍未开售` : "不含月价变动，价格未定不开售"}`,
  };
}
// Batch refusal pinpoint (批量保存拒绝指明字段): the core
// names the offending field + typed position; render it in
// Chinese beside the unchanged reason_zh so the admin fixes
// that one row instead of bisecting the batch. Whole batch
// refused, nothing saved — summary says so.
function refusalExtra(
  config: TierConfig,
  r: {
    reason: string;
    refused_field?: string;
    refused_input_position?: number;
    refused_fields?: string[];
  },
) {
  if (!r.refused_field) return {};
  const tiers = planPackageFourTierWithConfig(config).tiers;
  const zhOf = (f: string) => {
    const [tier, field] = f.split(":");
    const tier_zh = tiers.find((t) => t.tier === tier)?.label_zh ?? "未知档位";
    const field_zh = ADMIN_FIELDS.find((x) => x.field === field)?.label_zh ?? "未知字段";
    return `${tier_zh}·${field_zh}`;
  };
  const refused_field_zh = zhOf(r.refused_field);
  const reason_zh = REASON_ZH[r.reason] ?? "档位数值修改被拒绝";
  return {
    refused_field: r.refused_field,
    refused_input_position: r.refused_input_position,
    ...(r.refused_fields ? { refused_fields: r.refused_fields } : {}),
    refused_field_zh,
    refused_summary_zh:
      `第${r.refused_input_position}项 ${refused_field_zh}：${reason_zh}，整批未生效，未保存`,
  };
}
// Batch apply receipt in Chinese listing every applied change
// (from the actual audit tail, so order-independent safe order
// is what the admin reads back) — face() alone only exposes
// the latest single change, hiding the rest of the batch.
function appliedZh(
  config: TierConfig,
  inputFields: string[],
  appliedOrder: string[],
) {
  const changes = config.audit.slice(-appliedOrder.length).map((a, i) =>
    zhChange(config, { field: a.field, old_value: a.old_value, new_value: a.new_value }, i + 1));
  // Preview already echoes the Chinese safe order + how many
  // typed rows moved; the apply receipt only carried raw
  // applied_order keys, so an admin who skipped preview could
  // not read back the landing order or that it was rearranged.
  const moved_count = appliedOrder.filter(
    (f, i) => f !== inputFields[i]).length;
  const pt = priceTouch(appliedOrder);
  return {
    change_count: changes.length,
    changes,
    moved_count,
    price_change_count: pt.price_change_count,
    quota_change_count: pt.quota_change_count,
    touches_price: pt.touches_price,
    applied_order_zh: changes
      .map((c) => `第${c.position}项${c.tier_zh}·${c.field_zh}`).join("，"),
    summary_zh: `批量修改${changes.length}项已生效${moved_count ? `，顺序已自动调整为安全顺序（${moved_count}项位置变化）` : ""}：${changes.map((c) => c.summary_zh).join("；")}；改数值不发版，${pt.zh}`,
  };
}

// Save with race mapping (数值配置批量保存竞态): another admin
// saving between this admin's read and save makes the storage
// guard throw tier_config_version_race. That is a version
// conflict (409, refresh and retry), not a save outage (503) —
// flattening both into config_save_failed left the admin
// retrying blind. Best-effort re-read exposes the current
// stored version; a failed re-read never masks the 409.
//
// Read-back acceptance (数值配置批量保存回读): the apply
// receipt says 已生效, so a save that merely resolves is not
// proof it landed — a silent no-op / wrong-row write /
// unreadable store would still report applied while consumers
// keep the old values. Re-read and require the stored config
// to be exactly the applied one (valid + byte-equal JSON);
// anything else is 503 config_save_failed, never 已生效.
// Fail-closed even if a concurrent save superseded ours in
// the window: refresh shows the truth, a false 已生效 cannot
// be taken back.
async function trySaveConfig(
  deps: TierConfigAdminDeps,
  next: TierConfig,
  expectedVersion: number,
): Promise<Response | null> {
  try {
    await deps.saveConfig(next, expectedVersion);
  } catch (e) {
    if (!(e instanceof Error) || e.message !== "tier_config_version_race") {
      return fail(503, "config_save_failed");
    }
    let configVersion: number | undefined;
    try {
      const current = await deps.loadConfig();
      if (current && Number.isSafeInteger(current.version) && current.version >= 0) {
        configVersion = current.version;
      }
    } catch { /* keep the 409, version unknown */ }
    return fail(409, "version_conflict",
      configVersion === undefined ? {} : { config_version: configVersion });
  }
  let landed: TierConfig | null;
  try {
    landed = await deps.loadConfig();
  } catch {
    return fail(503, "config_save_failed");
  }
  if (!landed || !validateTierConfig(landed).ok ||
      JSON.stringify(landed) !== JSON.stringify(next)) {
    return fail(503, "config_save_failed");
  }
  return null;
}

export async function handleTierConfigAdminRoute(
  request: Request,
  session: CockpitSession | null,
  deps: TierConfigAdminDeps,
): Promise<Response> {
  if (!session) return fail(401, "unauthorized");
  let effective: CockpitSession | null;
  try {
    effective = deps.resolveEffectiveSession
      ? await deps.resolveEffectiveSession(session)
      : session;
  } catch {
    return fail(503, "session_unavailable");
  }
  if (!effective) return fail(401, "unauthorized");
  if (effective.role !== "admin") {
    return fail(403, "admin_only");
  }
  if (request.method !== "GET" && request.method !== "POST") {
    return fail(405, "method_not_allowed");
  }

  let stored: TierConfig | null;
  try {
    stored = await deps.loadConfig();
  } catch (e) {
    // A corrupt stored row (tier_config_stored_invalid from
    // the store) is damaged, not temporarily unreadable:
    // flattening it into config_unavailable left the admin
    // retrying a row that needs核查, never overwritten either
    // way. A genuine read outage stays config_unavailable.
    return e instanceof Error && e.message === "tier_config_stored_invalid"
      ? fail(503, "config_invalid")
      : fail(503, "config_unavailable");
  }
  const source = stored === null ? "default" : "stored";
  const config = stored ?? defaultTierConfig();
  if (!validateTierConfig(config).ok) {
    // Silent edit / corruption: refuse, never overwrite evidence.
    return fail(503, "config_invalid");
  }
  if (request.method === "GET") return json(200, face(config, source));

  // Byte cap on the actual stream, same capped reader as the
  // other membership faces: request.text() first buffered the
  // whole body unbounded, and raw.length counts UTF-16 code
  // units — a 6000-char Chinese reason is 18000 UTF-8 bytes
  // yet waved through a 16384 "byte" cap.
  const read = await readBodyCappedUtf8(request, MAX_BODY_BYTES);
  if (!read.ok) {
    return read.error === "body_too_large"
      ? fail(413, "body_too_large")
      : fail(400, "body_invalid");
  }
  const raw = read.text;
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return fail(400, "body_invalid");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return fail(400, "body_invalid");
  }
  const keys = Object.keys(body as object).sort();
  // Batch retune (数值配置批量): {changes:[{field,value}],reason,
  // expected_version?,preview?} — preview shows the diff and saves
  // nothing; apply is atomic via the batch core (all or none).
  if (keys.includes("changes")) {
    const allowedBatch = ["changes", "expected_version", "preview", "reason"];
    if (keys.some((k) => !allowedBatch.includes(k)) ||
        !["changes", "reason"].every((k) => keys.includes(k))) {
      return fail(400, "body_invalid");
    }
    const bb = body as Record<string, unknown>;
    if (typeof bb.reason !== "string" || !Array.isArray(bb.changes) ||
        (bb.preview !== undefined && typeof bb.preview !== "boolean") ||
        (bb.expected_version !== undefined &&
          (!Number.isInteger(bb.expected_version) || (bb.expected_version as number) < 0))) {
      return fail(400, "body_invalid");
    }
    if (bb.expected_version !== undefined && bb.expected_version !== config.version) {
      return fail(409, "version_conflict", { config_version: config.version });
    }
    const batchAt = serverNow(deps);
    if (batchAt === null) return fail(503, "clock_unavailable");
    const input = {
      actor_is_admin: true,
      actor: effective.userId,
      at: batchAt,
      reason: bb.reason,
      expected_version: (bb.expected_version as number | undefined) ?? config.version,
      changes: bb.changes as { field: string; value: number | null }[],
    };
    if (bb.preview === true) {
      const pv = planTierConfigBatchPreview(config, input);
      if (!pv.ok) return coreFail(pv.reason, refusalExtra(config, pv));
      return json(200, {
        ok: true, preview: previewZh(config, pv.preview),
        price: null, purchasable: false, sellable: 0,
      });
    }
    const applied = adminSetTierValuesBatch(config, input);
    if (!applied.ok) return coreFail(applied.reason, refusalExtra(config, applied));
    const batchSaveFail = await trySaveConfig(deps, applied.config, config.version);
    if (batchSaveFail) return batchSaveFail;
    const appliedReceipt = appliedZh(
      applied.config,
      input.changes.map((c) => c.field),
      applied.applied_order,
    );
    return json(200, {
      ...face(applied.config, "stored"),
      applied: appliedReceipt,
      applied_order: applied.applied_order,
      applied_order_zh: appliedReceipt.applied_order_zh,
      moved_count: appliedReceipt.moved_count,
      order_adjusted: applied.order_adjusted,
    });
  }
  const allowed = ["expected_version", "field", "preview", "reason", "value"];
  // Exact shape: forged actor/at or any extra key refuses.
  if (keys.some((k) => !allowed.includes(k)) ||
      !["field", "reason", "value"].every((k) => keys.includes(k))) {
    return fail(400, "body_invalid");
  }
  const b = body as Record<string, unknown>;
  if (typeof b.field !== "string" || typeof b.reason !== "string" ||
      (b.value !== null && typeof b.value !== "number") ||
      (b.preview !== undefined && typeof b.preview !== "boolean")) {
    return fail(400, "body_invalid");
  }
  if (b.expected_version !== undefined &&
      (!Number.isInteger(b.expected_version) || (b.expected_version as number) < 0)) {
    return fail(400, "body_invalid");
  }
  if (b.expected_version !== undefined && b.expected_version !== config.version) {
    return fail(409, "version_conflict", { config_version: config.version });
  }

  const at = serverNow(deps);
  if (at === null) return fail(503, "clock_unavailable");
  const result = adminSetTierValue(config, {
    actor_is_admin: true,
    actor: effective.userId,
    field: b.field,
    value: b.value as number | null,
    at,
    reason: b.reason,
  });
  if (!result.ok) return coreFail(result.reason);
  // Single-value preview (数值配置单值预览): batch already had
  // preview, single did not — admin had to apply blind or fake a
  // one-item batch. Same core validation, discard the derived
  // config, save nothing; receipt says 未生效/未保存 in Chinese
  // with direction, pinned machine-side saved/applied=false.
  const tail = result.config.audit[result.config.audit.length - 1];
  const change = zhChange(result.config, {
    field: tail.field, old_value: tail.old_value, new_value: tail.new_value,
  });
  const pt = priceTouch([tail.field]);
  if (b.preview === true) {
    return json(200, {
      ok: true,
      preview: {
        change,
        saved: false,
        applied: false,
        price_change_count: pt.price_change_count,
        quota_change_count: pt.quota_change_count,
        touches_price: pt.touches_price,
        config_version: config.version,
        summary_zh: `单值预览（未生效，未保存）：${change.summary_zh}；确认无误后提交生效，改数值不发版，${pt.zh}`,
      },
      price: null, purchasable: false, sellable: 0,
    });
  }
  const saveFail = await trySaveConfig(deps, result.config, config.version);
  if (saveFail) return saveFail;
  return json(200, {
    ...face(result.config, "stored"),
    applied: {
      change_count: 1,
      changes: [change],
      price_change_count: pt.price_change_count,
      quota_change_count: pt.quota_change_count,
      touches_price: pt.touches_price,
      summary_zh: `单值修改已生效：${change.summary_zh}；改数值不发版，${pt.zh}`,
    },
  });
}
