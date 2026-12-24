// Cockpit ack-verify_hash core — 回执哈希核验入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/哈希核验/清空哈希核验未开通).
// 与 ack-manifest 分工: 那核管回执清单面,
// 本核管回执哈希核验面 (哈希核验须逐文件比对哈希、算法须钉死、不符须阻断不放行、不许跳过校验) (哈希核验源数据保留不删·哈希核验须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验、到期不自动删除、哈希核验只追加不改删、哈希核验须引用原通知、
// 哈希核验分页查看、仅掩码预览、保留护栏防误删对账证据、
// 哈希核验留痕、哈希核验不可篡改)
// (哈希核验总览、系统哈希核验、团队哈希核验与哈希核验记录灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const ACK_VERIFY_HASH_SECTION_IDS = [
  "overview", "system", "team", "verify_hash",
] as const;
export type AckVerifyHashSectionId = (typeof ACK_VERIFY_HASH_SECTION_IDS)[number];

export const ACK_VERIFY_HASH_SECTION_LABELS_ZH:
  Record<AckVerifyHashSectionId, string> = {
  "overview": "哈希核验总览",
  "system": "系统哈希核验",
  "team": "团队哈希核验",
  "verify_hash": "哈希核验记录",
};

export const ACK_VERIFY_HASH_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type AckVerifyHashTier = (typeof ACK_VERIFY_HASH_TIERS)[number];

export const ACK_VERIFY_HASH_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type AckVerifyHashBillingCycle =
  (typeof ACK_VERIFY_HASH_BILLING_CYCLES)[number];

export const ACK_VERIFY_HASH_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  verify_hash_count_min: 0, verify_hash_count_max: 9999,
  max_verify_hash_min: 1, max_verify_hash_max: 9999,
  review_window_days_min: 1, review_window_days_max: 365,
  remind_after_minutes_min: 1, remind_after_minutes_max: 1440,
  escalate_after_minutes_min: 1, escalate_after_minutes_max: 10080,
} as const;

export interface AckVerifyHashSectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface AckVerifyHashClaim {
  enabled: boolean;
  show_verify_hash: boolean;
  verify_hash_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: AckVerifyHashSectionEntry[];
  verified_done_count: number;
  pending_count: number;
  verify_hash_count: number;
  system_verify_hash_count: number;
  team_verify_hash_count: number;
  retained_verify_hash_count: number;
  max_verify_hash: number;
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
  clear_verify_hash_opened: boolean;
  confirmation_required: boolean;
  verify_hash_trail_required: boolean;
  verify_hash_immutable: boolean;
  commander_notification_required: boolean;
  commander_ack_required: boolean;
  verify_hash_reference_required: boolean;
  verify_hash_required: boolean;
  export_verify_hash_opened: boolean;
  delete_verify_hash_opened: boolean;
  edit_verify_hash_opened: boolean;
  verify_hash_opened: boolean;
  review_window_days: number;
  remind_after_minutes: number;
  escalate_after_minutes: number;
  remind_before_escalation_required: boolean;
  verify_hash_append_only_required: boolean;
  verify_hash_pagination_required: boolean;
  verify_hash_masked_preview_only: boolean;
  verify_hash_retention_guardrail_required: boolean;
  verify_hash_source_retained_required: boolean;
  verify_hash_hash_required: boolean;
  verify_hash_count_match_required: boolean;
  verify_hash_compare_required: boolean;
  verify_hash_mismatch_blocks_required: boolean;
  verify_hash_algorithm_pinned_required: boolean;
  auto_verify_hash_delete_opened: boolean;
  verify_hash_skip_opened: boolean;
  verify_hash_mismatch_ignored_opened: boolean;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface AckVerifyHashVerdict {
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
  "enabled", "show_verify_hash", "verify_hash_active", "tier", "billing_cycle",
  "sections", "verified_done_count", "pending_count",
  "verify_hash_count", "system_verify_hash_count", "team_verify_hash_count",
  "retained_verify_hash_count",
  "max_verify_hash", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "permanent_delete_opened", "clear_verify_hash_opened",
  "confirmation_required", "verify_hash_trail_required",
  "verify_hash_immutable", "commander_notification_required", "commander_ack_required",
  "verify_hash_reference_required", "verify_hash_required",
  "export_verify_hash_opened", "delete_verify_hash_opened", "edit_verify_hash_opened", "verify_hash_opened",
  "review_window_days", "remind_after_minutes",
  "escalate_after_minutes", "remind_before_escalation_required",
  "verify_hash_append_only_required",
  "verify_hash_pagination_required",
  "verify_hash_masked_preview_only",
  "verify_hash_retention_guardrail_required",
  "verify_hash_source_retained_required", "verify_hash_hash_required",
  "verify_hash_count_match_required", "verify_hash_compare_required",
  "verify_hash_mismatch_blocks_required", "verify_hash_algorithm_pinned_required",
  "auto_verify_hash_delete_opened", "verify_hash_skip_opened",
  "verify_hash_mismatch_ignored_opened",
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

/** 严格校验哈希核验声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_verify_hash/verify_hash_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 哈希核验总览恒
 *  可见、哈希核验记录恒灰锁 (哈希核验未开通不冒充已有哈希核验记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(哈希核验数,999); 可见+隐藏恒等于哈希核验数且
 *  系统哈希核验+团队哈希核验恒等于哈希核验数, 哈希核验不超哈希核验数,
 *  未启用计数恒 0; 哈希核验数不超 max_verify_hash; period/days
 *  与 warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained/confirmation/
 *  verify-hash-trail/verify-hash-immutable 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/permanent-delete/
 *  clear-verify_hash/delete-verify_hash/verify_hash/外部发送恒严格
 *  false, 未建仓时全部计数恒 0 且不许启用哈希核验;
 *  columns 整数 1..4; 冒充数拒;
 *  facade/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateAckVerifyHashClaim(
  input: unknown,
): AckVerifyHashVerdict {
  const defects: string[] = [];
  const done = (): AckVerifyHashVerdict => ({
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
  for (const k of ["enabled", "show_verify_hash", "verify_hash_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(ACK_VERIFY_HASH_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(ACK_VERIFY_HASH_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "verify-hash-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
    ["confirmation_required", "confirmation-required-denied"],
    ["verify_hash_trail_required", "verify-hash-trail-required-denied"],
    ["verify_hash_immutable", "verify-hash-immutable-denied"],
    ["commander_notification_required", "commander-notification-required-denied"],
    ["commander_ack_required", "commander-ack-required-denied"],
    ["verify_hash_reference_required", "verify-hash-reference-required-denied"],
    ["verify_hash_required", "verify-hash-required-denied"],
    ["remind_before_escalation_required", "remind-before-escalation-required-denied"],
    ["verify_hash_append_only_required", "verify-hash-append-only-required-denied"],
    ["verify_hash_pagination_required", "verify-hash-pagination-required-denied"],
    ["verify_hash_masked_preview_only", "verify-hash-masked-preview-only-denied"],
    ["verify_hash_retention_guardrail_required", "verify-hash-retention-guardrail-required-denied"],
    ["verify_hash_source_retained_required", "verify-hash-source-retained-required-denied"],
    ["verify_hash_hash_required", "verify-hash-hash-required-denied"],
    ["verify_hash_count_match_required", "verify-hash-count-match-required-denied"],
    ["verify_hash_compare_required", "verify-hash-compare-required-denied"],
    ["verify_hash_mismatch_blocks_required", "verify-hash-mismatch-blocks-required-denied"],
    ["verify_hash_algorithm_pinned_required", "verify-hash-algorithm-pinned-required-denied"],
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
    ["clear_verify_hash_opened", "clear-verify-hash-opened-claimed"],
    ["export_verify_hash_opened", "export-verify-hash-opened-claimed"],
    ["delete_verify_hash_opened", "delete-verify-hash-opened-claimed"],
    ["edit_verify_hash_opened", "edit-verify-hash-opened-claimed"],
    ["verify_hash_opened", "verify-hash-opened-claimed"],
    ["auto_verify_hash_delete_opened", "auto-verify-hash-delete-opened-claimed"],
    ["verify_hash_skip_opened", "verify-hash-skip-opened-claimed"],
    ["verify_hash_mismatch_ignored_opened", "verify-hash-mismatch-ignored-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of [
    "verified_done_count", "pending_count", "verify_hash_count",
    "system_verify_hash_count", "team_verify_hash_count", "retained_verify_hash_count",
  ]) {
    checkIntRange(rec, k,
      ACK_VERIFY_HASH_LIMITS.verify_hash_count_min,
      ACK_VERIFY_HASH_LIMITS.verify_hash_count_max, defects);
  }
  checkIntRange(rec, "max_verify_hash",
    ACK_VERIFY_HASH_LIMITS.max_verify_hash_min,
    ACK_VERIFY_HASH_LIMITS.max_verify_hash_max, defects);
  checkIntRange(rec, "retention_days",
    ACK_VERIFY_HASH_LIMITS.retention_days_min,
    ACK_VERIFY_HASH_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "review_window_days",
    ACK_VERIFY_HASH_LIMITS.review_window_days_min,
    ACK_VERIFY_HASH_LIMITS.review_window_days_max, defects);
  checkIntRange(rec, "remind_after_minutes",
    ACK_VERIFY_HASH_LIMITS.remind_after_minutes_min,
    ACK_VERIFY_HASH_LIMITS.remind_after_minutes_max, defects);
  checkIntRange(rec, "escalate_after_minutes",
    ACK_VERIFY_HASH_LIMITS.escalate_after_minutes_min,
    ACK_VERIFY_HASH_LIMITS.escalate_after_minutes_max, defects);
  if (isFiniteNumber(rec.remind_after_minutes) &&
      isFiniteNumber(rec.escalate_after_minutes) &&
      rec.remind_after_minutes >= rec.escalate_after_minutes) {
    defects.push("remind-not-before-escalation");
  }
  checkIntRange(rec, "period_days",
    ACK_VERIFY_HASH_LIMITS.period_days_min,
    ACK_VERIFY_HASH_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    ACK_VERIFY_HASH_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      ACK_VERIFY_HASH_LIMITS.threshold_pct_min,
      ACK_VERIFY_HASH_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    ACK_VERIFY_HASH_LIMITS.columns_min,
    ACK_VERIFY_HASH_LIMITS.columns_max, defects);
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
      isFiniteNumber(rec.verify_hash_count) &&
      rec.verified_done_count + rec.pending_count !==
        rec.verify_hash_count) {
    defects.push("verify-hash-counts-mismatch");
  }
  if (isFiniteNumber(rec.system_verify_hash_count) &&
      isFiniteNumber(rec.team_verify_hash_count) &&
      isFiniteNumber(rec.verify_hash_count) &&
      rec.system_verify_hash_count + rec.team_verify_hash_count !==
        rec.verify_hash_count) {
    defects.push("verify-hash-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.retained_verify_hash_count) &&
      isFiniteNumber(rec.verify_hash_count) &&
      rec.retained_verify_hash_count > rec.verify_hash_count) {
    defects.push("verified-verify-hash-exceeds-verify_hash");
  }
  if (isFiniteNumber(rec.verify_hash_count) &&
      isFiniteNumber(rec.max_verify_hash) &&
      rec.verify_hash_count > rec.max_verify_hash) {
    defects.push("verify-hash-exceeds-max");
  }
  if (rec.verify_hash_active === true) {
    if (isFiniteNumber(rec.verify_hash_count) &&
        rec.verify_hash_count === 0) {
      defects.push("active-without-verify_hash");
    }
  }
  const countKeys = [
    "verified_done_count", "pending_count", "verify_hash_count",
    "system_verify_hash_count", "team_verify_hash_count", "retained_verify_hash_count",
  ];
  if (rec.verify_hash_active === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("verify-hash-counts-without-active");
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
    if (rec.verify_hash_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ACK_VERIFY_HASH_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ACK_VERIFY_HASH_SECTION_IDS[i];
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
            e.label_zh !== ACK_VERIFY_HASH_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "verify_hash" && e.available === true) {
          defects.push("verify-hash-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < ACK_VERIFY_HASH_LIMITS.badge_count_min ||
              v > ACK_VERIFY_HASH_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.pending_count) &&
              v !== Math.min(rec.pending_count,
                ACK_VERIFY_HASH_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 免费档月付哈希核验总览可见, 系统/团队/
 *  记录灰置待真建仓点头, 全部计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 保留期 90 天未启用, 哈希核验上限 999. */
export function currentAckVerifyHashClaim(): AckVerifyHashClaim {
  return {
    enabled: true,
    show_verify_hash: true,
    verify_hash_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: ACK_VERIFY_HASH_SECTION_IDS.map((id) => ({
      id,
      label_zh: ACK_VERIFY_HASH_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    verified_done_count: 0,
    pending_count: 0,
    verify_hash_count: 0,
    system_verify_hash_count: 0,
    team_verify_hash_count: 0,
    retained_verify_hash_count: 0,
    max_verify_hash: 999,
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
    clear_verify_hash_opened: false,
    confirmation_required: true,
    verify_hash_trail_required: true,
    verify_hash_immutable: true,
    commander_notification_required: true,
    commander_ack_required: true,
    verify_hash_reference_required: true,
    verify_hash_required: true,
    export_verify_hash_opened: false,
    delete_verify_hash_opened: false,
    edit_verify_hash_opened: false,
    verify_hash_opened: false,
    review_window_days: 90,
    remind_after_minutes: 1,
    escalate_after_minutes: 5,
    remind_before_escalation_required: true,
    verify_hash_append_only_required: true,
    verify_hash_pagination_required: true,
    verify_hash_masked_preview_only: true,
    verify_hash_retention_guardrail_required: true,
    verify_hash_source_retained_required: true,
    verify_hash_hash_required: true,
    verify_hash_count_match_required: true,
    verify_hash_compare_required: true,
    verify_hash_mismatch_blocks_required: true,
    verify_hash_algorithm_pinned_required: true,
    auto_verify_hash_delete_opened: false,
    verify_hash_skip_opened: false,
    verify_hash_mismatch_ignored_opened: false,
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

/** 哈希核验布局: 合法且 enabled/show_verify_hash 时按列切分
 *  可用节 id 行; 不合法/disabled/藏哈希核验返回空数组. */
export function ackVerifyHashLayout(claim: unknown): string[][] {
  if (!validateAckVerifyHashClaim(claim).ok) return [];
  const c = claim as AckVerifyHashClaim;
  if (!c.enabled || !c.show_verify_hash) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 待哈希核验百分比: 合法启用且哈希核验启用、哈希核验数 >0 才出
 *  待哈希核验占哈希核验 0..100 整数; 未启用/非法/disabled 返 null. */
export function ackVerifyHashEnabledPct(claim: unknown): number | null {
  if (!validateAckVerifyHashClaim(claim).ok) return null;
  const c = claim as AckVerifyHashClaim;
  if (!c.enabled || !c.verify_hash_active ||
      c.verify_hash_count <= 0) return null;
  return Math.round(
    (c.pending_count / c.verify_hash_count) * 100);
}

/** 哈希核验摘要: 合法启用才出档位/周期/待哈希核验串, 非法空串. */
export function ackVerifyHashSummary(claim: unknown): string {
  if (!validateAckVerifyHashClaim(claim).ok) return "";
  const c = claim as AckVerifyHashClaim;
  if (!c.enabled) return "";
  const state = c.verify_hash_active
    ? `${c.verified_done_count}条已哈希核验`
    : "暂无哈希核验记录 · 真建仓待点头";
  return `哈希核验 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · ${c.remind_after_minutes}分钟提醒${c.escalate_after_minutes}分钟升级 · 复核窗口${c.review_window_days}天 · 保留期${c.retention_days}天 · 哈希核验留痕 · 哈希核验不可篡改 · 哈希核验须引用原通知 · 哈希核验须确认回执 · 哈希核验须确认 · 哈希核验只追加不改删 · 哈希核验须引用原通知 · 哈希核验分页查看 · 仅掩码预览 · 保留护栏防误删对账证据 · 哈希核验源数据保留不删·哈希核验须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验 · 到期不自动删除 · 外部发送未开通 · 哈希核验未开通 · 不自动扣费`;
}

/** 规划哈希核验: opts 精确键集严格校验 (camelCase 合法,
 *  同形字键仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitAckVerifyHash(opts: {
  tier?: string; billingCycle?: string; showAckVerifyHash?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showAckVerifyHash", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showAckVerifyHash", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: AckVerifyHashClaim = {
    ...currentAckVerifyHashClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showAckVerifyHash !== undefined
      ? { show_verify_hash: opts.showAckVerifyHash } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateAckVerifyHashClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: ackVerifyHashLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? ackVerifyHashSummary(claim)
      : "哈希核验静止（减少动态）",
  };
}
