// Cockpit ack-index core — 回执索引入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/索引/清空索引未开通).
// 与 ack-order/ack-sequence/ack-position 分工: 那三核管回执排序/序号/位置面,
// 本核管回执索引面（索引键须唯一、索引须指向原记录、索引不许悬空） (索引须唯一、索引须在范围内、索引不许重复、索引须单调递增、索引不许有缺口·索引不许悬空·索引须指向原记录·悬空索引不许忽略放行、不许跳索引/随机改索引/倒序/自动静默改索引) (索引须连续不断、顺序不可乱、首项须钉锚点、每项须引用前项哈希、断索引须阻断、缺口不许忽略放行·不许改索引·错索引不许忽略放行、逐文件比对哈希、算法须钉死、不符须阻断不放行、不许跳过校验) (索引源数据保留不删·索引须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验、到期不自动删除、索引只追加不改删、索引须引用原通知、
// 索引分页查看、仅掩码预览、保留护栏防误删对账证据、
// 索引留痕、索引不可篡改)
// (索引总览、系统索引、团队索引与索引记录灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const ACK_INDEX_SECTION_IDS = [
  "overview", "system", "team", "index",
] as const;
export type AckIndexSectionId = (typeof ACK_INDEX_SECTION_IDS)[number];

export const ACK_INDEX_SECTION_LABELS_ZH:
  Record<AckIndexSectionId, string> = {
  "overview": "索引总览",
  "system": "系统索引",
  "team": "团队索引",
  "index": "索引记录",
};

export const ACK_INDEX_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type AckIndexTier = (typeof ACK_INDEX_TIERS)[number];

export const ACK_INDEX_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type AckIndexBillingCycle =
  (typeof ACK_INDEX_BILLING_CYCLES)[number];

export const ACK_INDEX_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  index_count_min: 0, index_count_max: 9999,
  max_index_min: 1, max_index_max: 9999,
  review_window_days_min: 1, review_window_days_max: 365,
  remind_after_minutes_min: 1, remind_after_minutes_max: 1440,
  escalate_after_minutes_min: 1, escalate_after_minutes_max: 10080,
} as const;

export interface AckIndexSectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface AckIndexClaim {
  enabled: boolean;
  show_index: boolean;
  index_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: AckIndexSectionEntry[];
  verified_done_count: number;
  pending_count: number;
  index_count: number;
  system_index_count: number;
  team_index_count: number;
  retained_index_count: number;
  max_index: number;
  retention_days: number;
  period_days: number;
  days_remaining: number;
  warning_threshold_pct: number;
  critical_threshold_pct: number;
  configurable: boolean;
  membership_in_payment: boolean;
  payment_opened: boolean;
  warehouse_created: boolean;
  real_creation_requires_james_nod: boolean;
  downgrade_after_grace: boolean;
  immediate_downgrade: boolean;
  data_retained_in_grace: boolean;
  delete_on_over_limit: boolean;
  overage_billing_opened: boolean;
  auto_charge: boolean;
  permanent_delete_opened: boolean;
  clear_index_opened: boolean;
  confirmation_required: boolean;
  index_trail_required: boolean;
  index_immutable: boolean;
  commander_notification_required: boolean;
  commander_ack_required: boolean;
  index_reference_required: boolean;
  index_required: boolean;
  export_index_opened: boolean;
  delete_index_opened: boolean;
  edit_index_opened: boolean;
  index_opened: boolean;
  review_window_days: number;
  remind_after_minutes: number;
  escalate_after_minutes: number;
  remind_before_escalation_required: boolean;
  index_append_only_required: boolean;
  index_pagination_required: boolean;
  index_masked_preview_only: boolean;
  index_retention_guardrail_required: boolean;
  index_source_retained_required: boolean;
  index_hash_required: boolean;
  index_count_match_required: boolean;
  index_compare_required: boolean;
  index_mismatch_blocks_required: boolean;
  index_algorithm_pinned_required: boolean;
  index_continuous_required: boolean;
  index_order_required: boolean;
  index_anchor_required: boolean;
  index_prev_hash_required: boolean;
  index_break_blocks_required: boolean;
  index_unique_required: boolean;
  index_range_required: boolean;
  index_no_duplicate_required: boolean;
  index_monotonic_required: boolean;
  index_no_gap_required: boolean;
  index_no_dangling_required: boolean;
  index_points_to_source_required: boolean;
  index_dangling_ignored_opened: boolean;
  index_base: number;
  index_stride: number;
  index_queue_jump_opened: boolean;
  index_random_opened: boolean;
  index_reverse_opened: boolean;
  auto_reindex_opened: boolean;
  silent_reindex_opened: boolean;
  auto_index_delete_opened: boolean;
  index_skip_opened: boolean;
  index_gap_ignored_opened: boolean;
  index_reindex_opened: boolean;
  index_fork_ignored_opened: boolean;
  auto_index_opened: boolean;
  index_mismatch_ignored_opened: boolean;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface AckIndexVerdict {
  ok: boolean;
  facade_ready: false;
  defects: string[];
}

const FOLD: Record<string, string> = {
  "а": "a", "с": "c", "е": "e", "о": "o", "р": "p", "х": "x",
  "у": "y", "і": "i", "ј": "j", "ѕ": "s", "т": "t", "ԁ": "d",
};
function foldKey(k: string): string {
  let out = "";
  for (const ch of k.normalize("NFKC")) {
    if (ch === "\u200b" || ch === "\u200c" || ch === "\u200d" ||
        ch === "\ufeff") continue;
    out += FOLD[ch] ?? FOLD[ch.toLowerCase()] ?? ch;
  }
  return out.toLowerCase();
}

const ALLOWED_KEYS = new Set([
  "enabled", "show_index", "index_active", "tier", "billing_cycle",
  "sections", "verified_done_count", "pending_count",
  "index_count", "system_index_count", "team_index_count",
  "retained_index_count",
  "max_index", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "permanent_delete_opened", "clear_index_opened",
  "confirmation_required", "index_trail_required",
  "index_immutable", "commander_notification_required", "commander_ack_required",
  "index_reference_required", "index_required",
  "export_index_opened", "delete_index_opened", "edit_index_opened", "index_opened",
  "review_window_days", "remind_after_minutes",
  "escalate_after_minutes", "remind_before_escalation_required",
  "index_append_only_required",
  "index_pagination_required",
  "index_masked_preview_only",
  "index_retention_guardrail_required",
  "index_source_retained_required", "index_hash_required",
  "index_count_match_required", "index_compare_required",
  "index_mismatch_blocks_required", "index_algorithm_pinned_required",
  "index_continuous_required", "index_order_required",
  "index_anchor_required", "index_prev_hash_required",
  "index_break_blocks_required",
  "index_unique_required", "index_range_required",
  "index_no_duplicate_required", "index_monotonic_required",
  "index_no_gap_required", "index_no_dangling_required",
  "index_points_to_source_required", "index_dangling_ignored_opened",
  "index_base", "index_stride",
  "index_queue_jump_opened", "index_random_opened",
  "index_reverse_opened", "auto_reindex_opened",
  "silent_reindex_opened",
  "auto_index_delete_opened", "index_skip_opened",
  "index_gap_ignored_opened", "index_reindex_opened",
  "index_fork_ignored_opened", "auto_index_opened",
  "index_mismatch_ignored_opened",
  "email_sending_opened", "sms_sending_opened",
  "push_sending_opened", "columns",
  "facade_ready", "accepted", "purchasable", "price",
]);
const ENTRY_KEYS = new Set([
  "id", "label_zh", "available", "badge_count",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

function checkKeys(
  rec: Record<string, unknown>,
  allowed: Set<string>,
  defects: string[],
  prefix: string,
): void {
  const seen = new Set<string>();
  for (const k of Object.keys(rec)) {
    const folded = foldKey(k);
    if (k !== folded || !allowed.has(k)) defects.push(`${prefix}bad-key:${k}`);
    if (seen.has(folded)) defects.push(`${prefix}dup-key:${folded}`);
    seen.add(folded);
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing:${k}`);
  }
  if (Object.getOwnPropertySymbols(rec).length > 0) {
    defects.push(`${prefix}symbol-key`);
  }
}

function checkIntRange(
  rec: Record<string, unknown>,
  key: string,
  min: number,
  max: number,
  defects: string[],
): void {
  if (!(key in rec)) return;
  const v = rec[key];
  if (!isFiniteNumber(v) || !Number.isInteger(v) || v < min || v > max) {
    defects.push(`${key.replaceAll("_", "-")}-out-of-range`);
  }
}

/** 严格校验索引声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_index/index_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 索引总览恒
 *  可见、索引记录恒灰锁 (索引未开通不冒充已有索引记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(索引数,999); 可见+隐藏恒等于索引数且
 *  系统索引+团队索引恒等于索引数, 索引不超索引数,
 *  未启用计数恒 0; 索引数不超 max_index; period/days
 *  与 warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained/confirmation/
 *  index-trail/index-immutable 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/permanent-delete/
 *  clear-index/delete-index/index/外部发送恒严格
 *  false, 未建仓时全部计数恒 0 且不许启用索引;
 *  columns 整数 1..4; 冒充数拒;
 *  facade/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateAckIndexClaim(
  input: unknown,
): AckIndexVerdict {
  const defects: string[] = [];
  const done = (): AckIndexVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const rec = input as Record<string, unknown>;
  checkKeys(rec, ALLOWED_KEYS, defects, "");
  for (const k of ["enabled", "show_index", "index_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(ACK_INDEX_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(ACK_INDEX_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "index-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
    ["confirmation_required", "confirmation-required-denied"],
    ["index_trail_required", "index-trail-required-denied"],
    ["index_immutable", "index-immutable-denied"],
    ["commander_notification_required", "commander-notification-required-denied"],
    ["commander_ack_required", "commander-ack-required-denied"],
    ["index_reference_required", "index-reference-required-denied"],
    ["index_required", "index-required-denied"],
    ["remind_before_escalation_required", "remind-before-escalation-required-denied"],
    ["index_append_only_required", "index-append-only-required-denied"],
    ["index_pagination_required", "index-pagination-required-denied"],
    ["index_masked_preview_only", "index-masked-preview-only-denied"],
    ["index_retention_guardrail_required", "index-retention-guardrail-required-denied"],
    ["index_source_retained_required", "index-source-retained-required-denied"],
    ["index_hash_required", "index-hash-required-denied"],
    ["index_count_match_required", "index-count-match-required-denied"],
    ["index_compare_required", "index-compare-required-denied"],
    ["index_mismatch_blocks_required", "index-mismatch-blocks-required-denied"],
    ["index_algorithm_pinned_required", "index-algorithm-pinned-required-denied"],
    ["index_continuous_required", "index-continuous-required-denied"],
    ["index_order_required", "index-order-required-denied"],
    ["index_anchor_required", "index-anchor-required-denied"],
    ["index_prev_hash_required", "index-prev-hash-required-denied"],
    ["index_break_blocks_required", "index-break-blocks-required-denied"],
    ["index_unique_required", "index-unique-required-denied"],
    ["index_range_required", "index-range-required-denied"],
    ["index_no_duplicate_required", "index-no-duplicate-required-denied"],
    ["index_monotonic_required", "index-monotonic-required-denied"],
    ["index_no_gap_required", "index-no-gap-required-denied"],
    ["index_no_dangling_required", "index-no-dangling-required-denied"],
    ["index_points_to_source_required", "index-points-to-source-required-denied"],
  ];
  for (const [k, defect] of pinnedTrue) {
    if (k in rec && rec[k] !== true) defects.push(defect);
  }
  const pinnedFalse: Array<[string, string]> = [
    ["payment_opened", "payment-opened-claimed"],
    ["warehouse_created", "warehouse-created-claimed"],
    ["immediate_downgrade", "immediate-downgrade-claimed"],
    ["delete_on_over_limit", "delete-on-over-limit-claimed"],
    ["overage_billing_opened", "overage-billing-opened-claimed"],
    ["auto_charge", "auto-charge-claimed"],
    ["permanent_delete_opened", "permanent-delete-opened-claimed"],
    ["clear_index_opened", "clear-index-opened-claimed"],
    ["export_index_opened", "export-index-opened-claimed"],
    ["delete_index_opened", "delete-index-opened-claimed"],
    ["edit_index_opened", "edit-index-opened-claimed"],
    ["index_opened", "index-opened-claimed"],
    ["auto_index_delete_opened", "auto-index-delete-opened-claimed"],
    ["index_skip_opened", "index-skip-opened-claimed"],
    ["index_gap_ignored_opened", "index-gap-ignored-opened-claimed"],
    ["index_reindex_opened", "index-reindex-opened-claimed"],
    ["index_fork_ignored_opened", "index-fork-ignored-opened-claimed"],
    ["auto_index_opened", "auto-index-opened-claimed"],
    ["index_mismatch_ignored_opened", "index-mismatch-ignored-opened-claimed"],
    ["index_queue_jump_opened", "index-queue-jump-opened-claimed"],
    ["index_dangling_ignored_opened", "index-dangling-ignored-opened-claimed"],
    ["index_random_opened", "index-random-opened-claimed"],
    ["index_reverse_opened", "index-reverse-opened-claimed"],
    ["auto_reindex_opened", "auto-reindex-opened-claimed"],
    ["silent_reindex_opened", "silent-reindex-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of [
    "verified_done_count", "pending_count", "index_count",
    "system_index_count", "team_index_count", "retained_index_count",
  ]) {
    checkIntRange(rec, k,
      ACK_INDEX_LIMITS.index_count_min,
      ACK_INDEX_LIMITS.index_count_max, defects);
  }
  checkIntRange(rec, "max_index",
    ACK_INDEX_LIMITS.max_index_min,
    ACK_INDEX_LIMITS.max_index_max, defects);
  checkIntRange(rec, "retention_days",
    ACK_INDEX_LIMITS.retention_days_min,
    ACK_INDEX_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "review_window_days",
    ACK_INDEX_LIMITS.review_window_days_min,
    ACK_INDEX_LIMITS.review_window_days_max, defects);
  checkIntRange(rec, "remind_after_minutes",
    ACK_INDEX_LIMITS.remind_after_minutes_min,
    ACK_INDEX_LIMITS.remind_after_minutes_max, defects);
  checkIntRange(rec, "escalate_after_minutes",
    ACK_INDEX_LIMITS.escalate_after_minutes_min,
    ACK_INDEX_LIMITS.escalate_after_minutes_max, defects);
  if (isFiniteNumber(rec.remind_after_minutes) &&
      isFiniteNumber(rec.escalate_after_minutes) &&
      rec.remind_after_minutes >= rec.escalate_after_minutes) {
    defects.push("remind-not-before-escalation");
  }
  checkIntRange(rec, "period_days",
    ACK_INDEX_LIMITS.period_days_min,
    ACK_INDEX_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    ACK_INDEX_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      ACK_INDEX_LIMITS.threshold_pct_min,
      ACK_INDEX_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    ACK_INDEX_LIMITS.columns_min,
    ACK_INDEX_LIMITS.columns_max, defects);
  if ("index_base" in rec && rec.index_base !== 1) {
    defects.push("index-start-not-one");
  }
  if ("index_stride" in rec && rec.index_stride !== 1) {
    defects.push("index-stride-not-one");
  }
  if (isFiniteNumber(rec.days_remaining) &&
      isFiniteNumber(rec.period_days) &&
      rec.days_remaining > rec.period_days) {
    defects.push("days-remaining-exceeds-period");
  }
  if (isFiniteNumber(rec.warning_threshold_pct) &&
      isFiniteNumber(rec.critical_threshold_pct) &&
      rec.warning_threshold_pct >= rec.critical_threshold_pct) {
    defects.push("warning-not-below-critical");
  }
  if (isFiniteNumber(rec.verified_done_count) &&
      isFiniteNumber(rec.pending_count) &&
      isFiniteNumber(rec.index_count) &&
      rec.verified_done_count + rec.pending_count !==
        rec.index_count) {
    defects.push("index-counts-mismatch");
  }
  if (isFiniteNumber(rec.system_index_count) &&
      isFiniteNumber(rec.team_index_count) &&
      isFiniteNumber(rec.index_count) &&
      rec.system_index_count + rec.team_index_count !==
        rec.index_count) {
    defects.push("index-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.retained_index_count) &&
      isFiniteNumber(rec.index_count) &&
      rec.retained_index_count > rec.index_count) {
    defects.push("verified-index-exceeds-index");
  }
  if (isFiniteNumber(rec.index_count) &&
      isFiniteNumber(rec.max_index) &&
      rec.index_count > rec.max_index) {
    defects.push("index-exceeds-max");
  }
  if (rec.index_active === true) {
    if (isFiniteNumber(rec.index_count) &&
        rec.index_count === 0) {
      defects.push("active-without-index");
    }
  }
  const countKeys = [
    "verified_done_count", "pending_count", "index_count",
    "system_index_count", "team_index_count", "retained_index_count",
  ];
  if (rec.index_active === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("index-counts-without-active");
        break;
      }
    }
  }
  if (rec.warehouse_created === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("counts-before-creation");
        break;
      }
    }
    if (rec.index_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ACK_INDEX_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ACK_INDEX_SECTION_IDS[i];
        if (typeof entry !== "object" || entry === null ||
            Array.isArray(entry)) {
          defects.push(`entry-not-object:${i}`);
          return;
        }
        const e = entry as Record<string, unknown>;
        checkKeys(e, ENTRY_KEYS, defects, `entry${i}-`);
        if ("id" in e && e.id !== wantId) {
          defects.push(`entry-id-mismatch:${i}`);
        }
        if ("label_zh" in e &&
            e.label_zh !== ACK_INDEX_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "index" && e.available === true) {
          defects.push("index-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < ACK_INDEX_LIMITS.badge_count_min ||
              v > ACK_INDEX_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.pending_count) &&
              v !== Math.min(rec.pending_count,
                ACK_INDEX_LIMITS.badge_count_max)) {
            defects.push("overview-badge-mismatch");
          }
        }
      });
    }
  }
  if ("facade_ready" in rec && rec.facade_ready !== false) {
    defects.push("facade-claimed-ready");
  }
  if ("accepted" in rec && rec.accepted !== false) {
    defects.push("accepted-claimed");
  }
  if ("purchasable" in rec && rec.purchasable !== false) {
    defects.push("purchasable-claimed");
  }
  if ("price" in rec && rec.price !== null) {
    defects.push("price-claimed");
  }
  return done();
}

/** 当前默认声明: 免费档月付索引总览可见, 系统/团队/
 *  记录灰置待真建仓点头, 全部计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 保留期 90 天未启用, 索引上限 999. */
export function currentAckIndexClaim(): AckIndexClaim {
  return {
    enabled: true,
    show_index: true,
    index_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: ACK_INDEX_SECTION_IDS.map((id) => ({
      id,
      label_zh: ACK_INDEX_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    verified_done_count: 0,
    pending_count: 0,
    index_count: 0,
    system_index_count: 0,
    team_index_count: 0,
    retained_index_count: 0,
    max_index: 999,
    retention_days: 90,
    period_days: 30,
    days_remaining: 30,
    warning_threshold_pct: 80,
    critical_threshold_pct: 95,
    configurable: true,
    membership_in_payment: true,
    payment_opened: false,
    warehouse_created: false,
    real_creation_requires_james_nod: true,
    downgrade_after_grace: true,
    immediate_downgrade: false,
    data_retained_in_grace: true,
    delete_on_over_limit: false,
    overage_billing_opened: false,
    auto_charge: false,
    permanent_delete_opened: false,
    clear_index_opened: false,
    confirmation_required: true,
    index_trail_required: true,
    index_immutable: true,
    commander_notification_required: true,
    commander_ack_required: true,
    index_reference_required: true,
    index_required: true,
    export_index_opened: false,
    delete_index_opened: false,
    edit_index_opened: false,
    index_opened: false,
    review_window_days: 90,
    remind_after_minutes: 1,
    escalate_after_minutes: 5,
    remind_before_escalation_required: true,
    index_append_only_required: true,
    index_pagination_required: true,
    index_masked_preview_only: true,
    index_retention_guardrail_required: true,
    index_source_retained_required: true,
    index_hash_required: true,
    index_count_match_required: true,
    index_compare_required: true,
    index_mismatch_blocks_required: true,
    index_algorithm_pinned_required: true,
    index_continuous_required: true,
    index_order_required: true,
    index_anchor_required: true,
    index_prev_hash_required: true,
    index_break_blocks_required: true,
    index_unique_required: true,
    index_range_required: true,
    index_no_duplicate_required: true,
    index_monotonic_required: true,
    index_no_gap_required: true,
    index_no_dangling_required: true,
    index_points_to_source_required: true,
    index_dangling_ignored_opened: false,
    index_base: 1,
    index_stride: 1,
    index_queue_jump_opened: false,
    index_random_opened: false,
    index_reverse_opened: false,
    auto_reindex_opened: false,
    silent_reindex_opened: false,
    auto_index_delete_opened: false,
    index_skip_opened: false,
    index_gap_ignored_opened: false,
    index_reindex_opened: false,
    index_fork_ignored_opened: false,
    auto_index_opened: false,
    index_mismatch_ignored_opened: false,
    email_sending_opened: false,
    sms_sending_opened: false,
    push_sending_opened: false,
    columns: 1,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

/** 索引布局: 合法且 enabled/show_index 时按列切分
 *  可用节 id 行; 不合法/disabled/藏索引返回空数组. */
export function ackIndexLayout(claim: unknown): string[][] {
  if (!validateAckIndexClaim(claim).ok) return [];
  const c = claim as AckIndexClaim;
  if (!c.enabled || !c.show_index) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 待索引百分比: 合法启用且索引启用、索引数 >0 才出
 *  待索引占索引 0..100 整数; 未启用/非法/disabled 返 null. */
export function ackIndexEnabledPct(claim: unknown): number | null {
  if (!validateAckIndexClaim(claim).ok) return null;
  const c = claim as AckIndexClaim;
  if (!c.enabled || !c.index_active ||
      c.index_count <= 0) return null;
  return Math.round(
    (c.pending_count / c.index_count) * 100);
}

/** 索引摘要: 合法启用才出档位/周期/待索引串, 非法空串. */
export function ackIndexSummary(claim: unknown): string {
  if (!validateAckIndexClaim(claim).ok) return "";
  const c = claim as AckIndexClaim;
  if (!c.enabled) return "";
  const state = c.index_active
    ? `${c.verified_done_count}条已索引`
    : "暂无索引记录 · 真建仓待点头";
  return `索引 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · ${c.remind_after_minutes}分钟提醒${c.escalate_after_minutes}分钟升级 · 复核窗口${c.review_window_days}天 · 保留期${c.retention_days}天 · 索引留痕 · 索引不可篡改 · 索引须引用原通知 · 索引须确认回执 · 索引须确认 · 索引只追加不改删 · 索引须引用原通知 · 索引分页查看 · 仅掩码预览 · 保留护栏防误删对账证据 · 索引源数据保留不删·索引须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验·索引须连续不断·顺序不可乱·首项须钉锚点·每项须引用前项哈希·断索引须阻断·缺口不许忽略放行·不许改索引·错索引不许忽略放行·不自动改索引·索引须唯一·索引须在范围内·索引不许重复·索引须单调递增·索引不许有缺口·索引不许悬空·索引须指向原记录·悬空索引不许忽略放行·不许跳索引·不许随机改索引倒序·不自动静默改索引 · 到期不自动删除 · 外部发送未开通 · 索引未开通 · 不自动扣费`;
}

/** 规划索引: opts 精确键集严格校验 (camelCase 合法,
 *  同形字键仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitAckIndex(opts: {
  tier?: string; billingCycle?: string; showAckIndex?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showAckIndex", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showAckIndex", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: AckIndexClaim = {
    ...currentAckIndexClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showAckIndex !== undefined
      ? { show_index: opts.showAckIndex } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateAckIndexClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: ackIndexLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? ackIndexSummary(claim)
      : "索引静止（减少动态）",
  };
}
