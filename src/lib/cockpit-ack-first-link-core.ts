// Cockpit ack-first_link core — 回执首环入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/首环/清空首环未开通).
// 与 ack-genesis 分工: 那核管创世锚点面,
// 本核管回执首环面 (首环序号恒为1且全链唯一、第二环须引用首环哈希、首环须与创世锚点对版、不许插入伪首环/重排首环/双首环).
// 与 ack-full-scan 分工: 那核管回执全量扫描面,
// 本核管回执首环面 (首环须为链首且唯一、首环来源须可信、首环须钉死不可替换、首环无前环哈希、断链须阻断、缺口不许忽略放行·不许替换首环·分叉不许忽略放行、逐文件比对哈希、算法须钉死、不符须阻断不放行、不许跳过校验) (首环源数据保留不删·首环须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验、到期不自动删除、首环只追加不改删、首环须引用原通知、
// 首环分页查看、仅掩码预览、保留护栏防误删对账证据、
// 首环留痕、首环不可篡改)
// (首环总览、系统首环、团队首环与首环记录灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const ACK_FIRST_LINK_SECTION_IDS = [
  "overview", "system", "team", "first_link",
] as const;
export type AckFirstLinkSectionId = (typeof ACK_FIRST_LINK_SECTION_IDS)[number];

export const ACK_FIRST_LINK_SECTION_LABELS_ZH:
  Record<AckFirstLinkSectionId, string> = {
  "overview": "首环总览",
  "system": "系统首环",
  "team": "团队首环",
  "first_link": "首环记录",
};

export const ACK_FIRST_LINK_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type AckFirstLinkTier = (typeof ACK_FIRST_LINK_TIERS)[number];

export const ACK_FIRST_LINK_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type AckFirstLinkBillingCycle =
  (typeof ACK_FIRST_LINK_BILLING_CYCLES)[number];

export const ACK_FIRST_LINK_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  first_link_count_min: 0, first_link_count_max: 9999,
  max_first_link_min: 1, max_first_link_max: 9999,
  review_window_days_min: 1, review_window_days_max: 365,
  remind_after_minutes_min: 1, remind_after_minutes_max: 1440,
  escalate_after_minutes_min: 1, escalate_after_minutes_max: 10080,
} as const;

export interface AckFirstLinkSectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface AckFirstLinkClaim {
  enabled: boolean;
  show_first_link: boolean;
  first_link_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: AckFirstLinkSectionEntry[];
  verified_done_count: number;
  pending_count: number;
  first_link_count: number;
  system_first_link_count: number;
  team_first_link_count: number;
  retained_first_link_count: number;
  max_first_link: number;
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
  clear_first_link_opened: boolean;
  confirmation_required: boolean;
  first_link_trail_required: boolean;
  first_link_immutable: boolean;
  commander_notification_required: boolean;
  commander_ack_required: boolean;
  first_link_reference_required: boolean;
  first_link_required: boolean;
  export_first_link_opened: boolean;
  delete_first_link_opened: boolean;
  edit_first_link_opened: boolean;
  first_link_opened: boolean;
  review_window_days: number;
  remind_after_minutes: number;
  escalate_after_minutes: number;
  remind_before_escalation_required: boolean;
  first_link_append_only_required: boolean;
  first_link_pagination_required: boolean;
  first_link_masked_preview_only: boolean;
  first_link_retention_guardrail_required: boolean;
  first_link_source_retained_required: boolean;
  first_link_hash_required: boolean;
  first_link_count_match_required: boolean;
  first_link_compare_required: boolean;
  first_link_mismatch_blocks_required: boolean;
  first_link_algorithm_pinned_required: boolean;
  first_link_first_required: boolean;
  first_link_trusted_source_required: boolean;
  first_link_pinned_required: boolean;
  first_link_no_prev_hash_required: boolean;
  first_link_break_blocks_required: boolean;
  first_link_index_one_required: boolean;
  first_link_unique_required: boolean;
  first_link_second_references_first_required: boolean;
  first_link_genesis_anchor_match_required: boolean;
  auto_first_link_delete_opened: boolean;
  first_link_skip_opened: boolean;
  first_link_gap_ignored_opened: boolean;
  first_link_replace_opened: boolean;
  first_link_fork_ignored_opened: boolean;
  auto_first_link_opened: boolean;
  insert_fake_first_link_opened: boolean;
  first_link_reorder_opened: boolean;
  duplicate_first_link_opened: boolean;
  first_link_mismatch_ignored_opened: boolean;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface AckFirstLinkVerdict {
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
  "enabled", "show_first_link", "first_link_active", "tier", "billing_cycle",
  "sections", "verified_done_count", "pending_count",
  "first_link_count", "system_first_link_count", "team_first_link_count",
  "retained_first_link_count",
  "max_first_link", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "permanent_delete_opened", "clear_first_link_opened",
  "confirmation_required", "first_link_trail_required",
  "first_link_immutable", "commander_notification_required", "commander_ack_required",
  "first_link_reference_required", "first_link_required",
  "export_first_link_opened", "delete_first_link_opened", "edit_first_link_opened", "first_link_opened",
  "review_window_days", "remind_after_minutes",
  "escalate_after_minutes", "remind_before_escalation_required",
  "first_link_append_only_required",
  "first_link_pagination_required",
  "first_link_masked_preview_only",
  "first_link_retention_guardrail_required",
  "first_link_source_retained_required", "first_link_hash_required",
  "first_link_count_match_required", "first_link_compare_required",
  "first_link_mismatch_blocks_required", "first_link_algorithm_pinned_required",
  "first_link_first_required", "first_link_trusted_source_required",
  "first_link_pinned_required", "first_link_no_prev_hash_required",
  "first_link_break_blocks_required",
  "first_link_index_one_required", "first_link_unique_required",
  "first_link_second_references_first_required",
  "first_link_genesis_anchor_match_required",
  "auto_first_link_delete_opened", "first_link_skip_opened",
  "first_link_gap_ignored_opened", "first_link_replace_opened",
  "first_link_fork_ignored_opened", "auto_first_link_opened",
  "insert_fake_first_link_opened", "first_link_reorder_opened",
  "duplicate_first_link_opened",
  "first_link_mismatch_ignored_opened",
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

/** 严格校验首环声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_first_link/first_link_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 首环总览恒
 *  可见、首环记录恒灰锁 (首环未开通不冒充已有首环记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(首环数,999); 可见+隐藏恒等于首环数且
 *  系统首环+团队首环恒等于首环数, 首环不超首环数,
 *  未启用计数恒 0; 首环数不超 max_first_link; period/days
 *  与 warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained/confirmation/
 *  first-link-trail/first-link-immutable 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/permanent-delete/
 *  clear-first_link/delete-first_link/first_link/外部发送恒严格
 *  false, 未建仓时全部计数恒 0 且不许启用首环;
 *  columns 整数 1..4; 冒充数拒;
 *  facade/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateAckFirstLinkClaim(
  input: unknown,
): AckFirstLinkVerdict {
  const defects: string[] = [];
  const done = (): AckFirstLinkVerdict => ({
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
  for (const k of ["enabled", "show_first_link", "first_link_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(ACK_FIRST_LINK_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(ACK_FIRST_LINK_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "first-link-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
    ["confirmation_required", "confirmation-required-denied"],
    ["first_link_trail_required", "first-link-trail-required-denied"],
    ["first_link_immutable", "first-link-immutable-denied"],
    ["commander_notification_required", "commander-notification-required-denied"],
    ["commander_ack_required", "commander-ack-required-denied"],
    ["first_link_reference_required", "first-link-reference-required-denied"],
    ["first_link_required", "first-link-required-denied"],
    ["remind_before_escalation_required", "remind-before-escalation-required-denied"],
    ["first_link_append_only_required", "first-link-append-only-required-denied"],
    ["first_link_pagination_required", "first-link-pagination-required-denied"],
    ["first_link_masked_preview_only", "first-link-masked-preview-only-denied"],
    ["first_link_retention_guardrail_required", "first-link-retention-guardrail-required-denied"],
    ["first_link_source_retained_required", "first-link-source-retained-required-denied"],
    ["first_link_hash_required", "first-link-hash-required-denied"],
    ["first_link_count_match_required", "first-link-count-match-required-denied"],
    ["first_link_compare_required", "first-link-compare-required-denied"],
    ["first_link_mismatch_blocks_required", "first-link-mismatch-blocks-required-denied"],
    ["first_link_algorithm_pinned_required", "first-link-algorithm-pinned-required-denied"],
    ["first_link_first_required", "first-link-first-required-denied"],
    ["first_link_trusted_source_required", "first-link-trusted-source-required-denied"],
    ["first_link_pinned_required", "first-link-pinned-required-denied"],
    ["first_link_no_prev_hash_required", "first-link-no-prev-hash-required-denied"],
    ["first_link_break_blocks_required", "first-link-break-blocks-required-denied"],
    ["first_link_index_one_required", "first-link-index-one-required-denied"],
    ["first_link_unique_required", "first-link-unique-required-denied"],
    ["first_link_second_references_first_required", "first-link-second-references-first-required-denied"],
    ["first_link_genesis_anchor_match_required", "first-link-genesis-anchor-match-required-denied"],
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
    ["clear_first_link_opened", "clear-first-link-opened-claimed"],
    ["export_first_link_opened", "export-first-link-opened-claimed"],
    ["delete_first_link_opened", "delete-first-link-opened-claimed"],
    ["edit_first_link_opened", "edit-first-link-opened-claimed"],
    ["first_link_opened", "first-link-opened-claimed"],
    ["auto_first_link_delete_opened", "auto-first-link-delete-opened-claimed"],
    ["first_link_skip_opened", "first-link-skip-opened-claimed"],
    ["first_link_gap_ignored_opened", "first-link-gap-ignored-opened-claimed"],
    ["first_link_replace_opened", "first-link-replace-opened-claimed"],
    ["first_link_fork_ignored_opened", "first-link-fork-ignored-opened-claimed"],
    ["auto_first_link_opened", "auto-first-link-opened-claimed"],
    ["insert_fake_first_link_opened", "insert-fake-first-link-opened-claimed"],
    ["first_link_reorder_opened", "first-link-reorder-opened-claimed"],
    ["duplicate_first_link_opened", "duplicate-first-link-opened-claimed"],
    ["first_link_mismatch_ignored_opened", "first-link-mismatch-ignored-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of [
    "verified_done_count", "pending_count", "first_link_count",
    "system_first_link_count", "team_first_link_count", "retained_first_link_count",
  ]) {
    checkIntRange(rec, k,
      ACK_FIRST_LINK_LIMITS.first_link_count_min,
      ACK_FIRST_LINK_LIMITS.first_link_count_max, defects);
  }
  checkIntRange(rec, "max_first_link",
    ACK_FIRST_LINK_LIMITS.max_first_link_min,
    ACK_FIRST_LINK_LIMITS.max_first_link_max, defects);
  checkIntRange(rec, "retention_days",
    ACK_FIRST_LINK_LIMITS.retention_days_min,
    ACK_FIRST_LINK_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "review_window_days",
    ACK_FIRST_LINK_LIMITS.review_window_days_min,
    ACK_FIRST_LINK_LIMITS.review_window_days_max, defects);
  checkIntRange(rec, "remind_after_minutes",
    ACK_FIRST_LINK_LIMITS.remind_after_minutes_min,
    ACK_FIRST_LINK_LIMITS.remind_after_minutes_max, defects);
  checkIntRange(rec, "escalate_after_minutes",
    ACK_FIRST_LINK_LIMITS.escalate_after_minutes_min,
    ACK_FIRST_LINK_LIMITS.escalate_after_minutes_max, defects);
  if (isFiniteNumber(rec.remind_after_minutes) &&
      isFiniteNumber(rec.escalate_after_minutes) &&
      rec.remind_after_minutes >= rec.escalate_after_minutes) {
    defects.push("remind-not-before-escalation");
  }
  checkIntRange(rec, "period_days",
    ACK_FIRST_LINK_LIMITS.period_days_min,
    ACK_FIRST_LINK_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    ACK_FIRST_LINK_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      ACK_FIRST_LINK_LIMITS.threshold_pct_min,
      ACK_FIRST_LINK_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    ACK_FIRST_LINK_LIMITS.columns_min,
    ACK_FIRST_LINK_LIMITS.columns_max, defects);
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
      isFiniteNumber(rec.first_link_count) &&
      rec.verified_done_count + rec.pending_count !==
        rec.first_link_count) {
    defects.push("first-link-counts-mismatch");
  }
  if (isFiniteNumber(rec.system_first_link_count) &&
      isFiniteNumber(rec.team_first_link_count) &&
      isFiniteNumber(rec.first_link_count) &&
      rec.system_first_link_count + rec.team_first_link_count !==
        rec.first_link_count) {
    defects.push("first-link-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.retained_first_link_count) &&
      isFiniteNumber(rec.first_link_count) &&
      rec.retained_first_link_count > rec.first_link_count) {
    defects.push("verified-first-link-exceeds-first_link");
  }
  if (isFiniteNumber(rec.first_link_count) &&
      isFiniteNumber(rec.max_first_link) &&
      rec.first_link_count > rec.max_first_link) {
    defects.push("first-link-exceeds-max");
  }
  if (rec.first_link_active === true) {
    if (isFiniteNumber(rec.first_link_count) &&
        rec.first_link_count === 0) {
      defects.push("active-without-first_link");
    }
  }
  const countKeys = [
    "verified_done_count", "pending_count", "first_link_count",
    "system_first_link_count", "team_first_link_count", "retained_first_link_count",
  ];
  if (rec.first_link_active === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("first-link-counts-without-active");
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
    if (rec.first_link_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ACK_FIRST_LINK_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ACK_FIRST_LINK_SECTION_IDS[i];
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
            e.label_zh !== ACK_FIRST_LINK_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "first_link" && e.available === true) {
          defects.push("first-link-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < ACK_FIRST_LINK_LIMITS.badge_count_min ||
              v > ACK_FIRST_LINK_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.pending_count) &&
              v !== Math.min(rec.pending_count,
                ACK_FIRST_LINK_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 免费档月付首环总览可见, 系统/团队/
 *  记录灰置待真建仓点头, 全部计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 保留期 90 天未启用, 首环上限 999. */
export function currentAckFirstLinkClaim(): AckFirstLinkClaim {
  return {
    enabled: true,
    show_first_link: true,
    first_link_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: ACK_FIRST_LINK_SECTION_IDS.map((id) => ({
      id,
      label_zh: ACK_FIRST_LINK_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    verified_done_count: 0,
    pending_count: 0,
    first_link_count: 0,
    system_first_link_count: 0,
    team_first_link_count: 0,
    retained_first_link_count: 0,
    max_first_link: 999,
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
    clear_first_link_opened: false,
    confirmation_required: true,
    first_link_trail_required: true,
    first_link_immutable: true,
    commander_notification_required: true,
    commander_ack_required: true,
    first_link_reference_required: true,
    first_link_required: true,
    export_first_link_opened: false,
    delete_first_link_opened: false,
    edit_first_link_opened: false,
    first_link_opened: false,
    review_window_days: 90,
    remind_after_minutes: 1,
    escalate_after_minutes: 5,
    remind_before_escalation_required: true,
    first_link_append_only_required: true,
    first_link_pagination_required: true,
    first_link_masked_preview_only: true,
    first_link_retention_guardrail_required: true,
    first_link_source_retained_required: true,
    first_link_hash_required: true,
    first_link_count_match_required: true,
    first_link_compare_required: true,
    first_link_mismatch_blocks_required: true,
    first_link_algorithm_pinned_required: true,
    first_link_first_required: true,
    first_link_trusted_source_required: true,
    first_link_pinned_required: true,
    first_link_no_prev_hash_required: true,
    first_link_break_blocks_required: true,
    first_link_index_one_required: true,
    first_link_unique_required: true,
    first_link_second_references_first_required: true,
    first_link_genesis_anchor_match_required: true,
    auto_first_link_delete_opened: false,
    first_link_skip_opened: false,
    first_link_gap_ignored_opened: false,
    first_link_replace_opened: false,
    first_link_fork_ignored_opened: false,
    auto_first_link_opened: false,
    insert_fake_first_link_opened: false,
    first_link_reorder_opened: false,
    duplicate_first_link_opened: false,
    first_link_mismatch_ignored_opened: false,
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

/** 首环布局: 合法且 enabled/show_first_link 时按列切分
 *  可用节 id 行; 不合法/disabled/藏首环返回空数组. */
export function ackFirstLinkLayout(claim: unknown): string[][] {
  if (!validateAckFirstLinkClaim(claim).ok) return [];
  const c = claim as AckFirstLinkClaim;
  if (!c.enabled || !c.show_first_link) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 待首环百分比: 合法启用且首环启用、首环数 >0 才出
 *  待首环占首环 0..100 整数; 未启用/非法/disabled 返 null. */
export function ackFirstLinkEnabledPct(claim: unknown): number | null {
  if (!validateAckFirstLinkClaim(claim).ok) return null;
  const c = claim as AckFirstLinkClaim;
  if (!c.enabled || !c.first_link_active ||
      c.first_link_count <= 0) return null;
  return Math.round(
    (c.pending_count / c.first_link_count) * 100);
}

/** 首环摘要: 合法启用才出档位/周期/待首环串, 非法空串. */
export function ackFirstLinkSummary(claim: unknown): string {
  if (!validateAckFirstLinkClaim(claim).ok) return "";
  const c = claim as AckFirstLinkClaim;
  if (!c.enabled) return "";
  const state = c.first_link_active
    ? `${c.verified_done_count}条已首环`
    : "暂无首环记录 · 真建仓待点头";
  return `首环 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · ${c.remind_after_minutes}分钟提醒${c.escalate_after_minutes}分钟升级 · 复核窗口${c.review_window_days}天 · 保留期${c.retention_days}天 · 首环留痕 · 首环不可篡改 · 首环须引用原通知 · 首环须确认回执 · 首环须确认 · 首环只追加不改删 · 首环须引用原通知 · 首环分页查看 · 仅掩码预览 · 保留护栏防误删对账证据 · 首环源数据保留不删·首环须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验·首环须为链首且唯一·首环来源须可信·首环须钉死不可替换·首环无前环哈希·断链须阻断·缺口不许忽略放行·不许替换首环·分叉不许忽略放行·不自动建首环·首环序号恒为1且全链唯一·第二环须引用首环哈希·首环须与创世锚点对版·不许插入伪首环·不许重排首环·不许双首环 · 到期不自动删除 · 外部发送未开通 · 首环未开通 · 不自动扣费`;
}

/** 规划首环: opts 精确键集严格校验 (camelCase 合法,
 *  同形字键仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitAckFirstLink(opts: {
  tier?: string; billingCycle?: string; showAckFirstLink?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showAckFirstLink", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showAckFirstLink", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: AckFirstLinkClaim = {
    ...currentAckFirstLinkClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showAckFirstLink !== undefined
      ? { show_first_link: opts.showAckFirstLink } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateAckFirstLinkClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: ackFirstLinkLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? ackFirstLinkSummary(claim)
      : "首环静止（减少动态）",
  };
}
