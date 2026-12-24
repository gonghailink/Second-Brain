// Cockpit ack-genesis core — 回执创世入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/创世/清空创世未开通).
// 与 ack-full-scan 分工: 那核管回执全量扫描面,
// 本核管回执创世面 (创世须为链首且唯一、创世来源须可信、创世须钉死不可替换、创世无前环哈希、断链须阻断、缺口不许忽略放行·不许替换创世·分叉不许忽略放行、逐文件比对哈希、算法须钉死、不符须阻断不放行、不许跳过校验) (创世源数据保留不删·创世须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验、到期不自动删除、创世只追加不改删、创世须引用原通知、
// 创世分页查看、仅掩码预览、保留护栏防误删对账证据、
// 创世留痕、创世不可篡改)
// (创世总览、系统创世、团队创世与创世记录灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const ACK_GENESIS_SECTION_IDS = [
  "overview", "system", "team", "genesis",
] as const;
export type AckGenesisSectionId = (typeof ACK_GENESIS_SECTION_IDS)[number];

export const ACK_GENESIS_SECTION_LABELS_ZH:
  Record<AckGenesisSectionId, string> = {
  "overview": "创世总览",
  "system": "系统创世",
  "team": "团队创世",
  "genesis": "创世记录",
};

export const ACK_GENESIS_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type AckGenesisTier = (typeof ACK_GENESIS_TIERS)[number];

export const ACK_GENESIS_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type AckGenesisBillingCycle =
  (typeof ACK_GENESIS_BILLING_CYCLES)[number];

export const ACK_GENESIS_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  genesis_count_min: 0, genesis_count_max: 9999,
  max_genesis_min: 1, max_genesis_max: 9999,
  review_window_days_min: 1, review_window_days_max: 365,
  remind_after_minutes_min: 1, remind_after_minutes_max: 1440,
  escalate_after_minutes_min: 1, escalate_after_minutes_max: 10080,
} as const;

export interface AckGenesisSectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface AckGenesisClaim {
  enabled: boolean;
  show_genesis: boolean;
  genesis_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: AckGenesisSectionEntry[];
  verified_done_count: number;
  pending_count: number;
  genesis_count: number;
  system_genesis_count: number;
  team_genesis_count: number;
  retained_genesis_count: number;
  max_genesis: number;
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
  clear_genesis_opened: boolean;
  confirmation_required: boolean;
  genesis_trail_required: boolean;
  genesis_immutable: boolean;
  commander_notification_required: boolean;
  commander_ack_required: boolean;
  genesis_reference_required: boolean;
  genesis_required: boolean;
  export_genesis_opened: boolean;
  delete_genesis_opened: boolean;
  edit_genesis_opened: boolean;
  genesis_opened: boolean;
  review_window_days: number;
  remind_after_minutes: number;
  escalate_after_minutes: number;
  remind_before_escalation_required: boolean;
  genesis_append_only_required: boolean;
  genesis_pagination_required: boolean;
  genesis_masked_preview_only: boolean;
  genesis_retention_guardrail_required: boolean;
  genesis_source_retained_required: boolean;
  genesis_hash_required: boolean;
  genesis_count_match_required: boolean;
  genesis_compare_required: boolean;
  genesis_mismatch_blocks_required: boolean;
  genesis_algorithm_pinned_required: boolean;
  genesis_first_required: boolean;
  genesis_trusted_source_required: boolean;
  genesis_pinned_required: boolean;
  genesis_no_prev_hash_required: boolean;
  genesis_break_blocks_required: boolean;
  auto_genesis_delete_opened: boolean;
  genesis_skip_opened: boolean;
  genesis_gap_ignored_opened: boolean;
  genesis_replace_opened: boolean;
  genesis_fork_ignored_opened: boolean;
  auto_genesis_opened: boolean;
  genesis_mismatch_ignored_opened: boolean;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface AckGenesisVerdict {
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
  "enabled", "show_genesis", "genesis_active", "tier", "billing_cycle",
  "sections", "verified_done_count", "pending_count",
  "genesis_count", "system_genesis_count", "team_genesis_count",
  "retained_genesis_count",
  "max_genesis", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "permanent_delete_opened", "clear_genesis_opened",
  "confirmation_required", "genesis_trail_required",
  "genesis_immutable", "commander_notification_required", "commander_ack_required",
  "genesis_reference_required", "genesis_required",
  "export_genesis_opened", "delete_genesis_opened", "edit_genesis_opened", "genesis_opened",
  "review_window_days", "remind_after_minutes",
  "escalate_after_minutes", "remind_before_escalation_required",
  "genesis_append_only_required",
  "genesis_pagination_required",
  "genesis_masked_preview_only",
  "genesis_retention_guardrail_required",
  "genesis_source_retained_required", "genesis_hash_required",
  "genesis_count_match_required", "genesis_compare_required",
  "genesis_mismatch_blocks_required", "genesis_algorithm_pinned_required",
  "genesis_first_required", "genesis_trusted_source_required",
  "genesis_pinned_required", "genesis_no_prev_hash_required",
  "genesis_break_blocks_required",
  "auto_genesis_delete_opened", "genesis_skip_opened",
  "genesis_gap_ignored_opened", "genesis_replace_opened",
  "genesis_fork_ignored_opened", "auto_genesis_opened",
  "genesis_mismatch_ignored_opened",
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

/** 严格校验创世声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_genesis/genesis_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 创世总览恒
 *  可见、创世记录恒灰锁 (创世未开通不冒充已有创世记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(创世数,999); 可见+隐藏恒等于创世数且
 *  系统创世+团队创世恒等于创世数, 创世不超创世数,
 *  未启用计数恒 0; 创世数不超 max_genesis; period/days
 *  与 warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained/confirmation/
 *  genesis-trail/genesis-immutable 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/permanent-delete/
 *  clear-genesis/delete-genesis/genesis/外部发送恒严格
 *  false, 未建仓时全部计数恒 0 且不许启用创世;
 *  columns 整数 1..4; 冒充数拒;
 *  facade/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateAckGenesisClaim(
  input: unknown,
): AckGenesisVerdict {
  const defects: string[] = [];
  const done = (): AckGenesisVerdict => ({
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
  for (const k of ["enabled", "show_genesis", "genesis_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(ACK_GENESIS_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(ACK_GENESIS_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "genesis-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
    ["confirmation_required", "confirmation-required-denied"],
    ["genesis_trail_required", "genesis-trail-required-denied"],
    ["genesis_immutable", "genesis-immutable-denied"],
    ["commander_notification_required", "commander-notification-required-denied"],
    ["commander_ack_required", "commander-ack-required-denied"],
    ["genesis_reference_required", "genesis-reference-required-denied"],
    ["genesis_required", "genesis-required-denied"],
    ["remind_before_escalation_required", "remind-before-escalation-required-denied"],
    ["genesis_append_only_required", "genesis-append-only-required-denied"],
    ["genesis_pagination_required", "genesis-pagination-required-denied"],
    ["genesis_masked_preview_only", "genesis-masked-preview-only-denied"],
    ["genesis_retention_guardrail_required", "genesis-retention-guardrail-required-denied"],
    ["genesis_source_retained_required", "genesis-source-retained-required-denied"],
    ["genesis_hash_required", "genesis-hash-required-denied"],
    ["genesis_count_match_required", "genesis-count-match-required-denied"],
    ["genesis_compare_required", "genesis-compare-required-denied"],
    ["genesis_mismatch_blocks_required", "genesis-mismatch-blocks-required-denied"],
    ["genesis_algorithm_pinned_required", "genesis-algorithm-pinned-required-denied"],
    ["genesis_first_required", "genesis-first-required-denied"],
    ["genesis_trusted_source_required", "genesis-trusted-source-required-denied"],
    ["genesis_pinned_required", "genesis-pinned-required-denied"],
    ["genesis_no_prev_hash_required", "genesis-no-prev-hash-required-denied"],
    ["genesis_break_blocks_required", "genesis-break-blocks-required-denied"],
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
    ["clear_genesis_opened", "clear-genesis-opened-claimed"],
    ["export_genesis_opened", "export-genesis-opened-claimed"],
    ["delete_genesis_opened", "delete-genesis-opened-claimed"],
    ["edit_genesis_opened", "edit-genesis-opened-claimed"],
    ["genesis_opened", "genesis-opened-claimed"],
    ["auto_genesis_delete_opened", "auto-genesis-delete-opened-claimed"],
    ["genesis_skip_opened", "genesis-skip-opened-claimed"],
    ["genesis_gap_ignored_opened", "genesis-gap-ignored-opened-claimed"],
    ["genesis_replace_opened", "genesis-replace-opened-claimed"],
    ["genesis_fork_ignored_opened", "genesis-fork-ignored-opened-claimed"],
    ["auto_genesis_opened", "auto-genesis-opened-claimed"],
    ["genesis_mismatch_ignored_opened", "genesis-mismatch-ignored-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of [
    "verified_done_count", "pending_count", "genesis_count",
    "system_genesis_count", "team_genesis_count", "retained_genesis_count",
  ]) {
    checkIntRange(rec, k,
      ACK_GENESIS_LIMITS.genesis_count_min,
      ACK_GENESIS_LIMITS.genesis_count_max, defects);
  }
  checkIntRange(rec, "max_genesis",
    ACK_GENESIS_LIMITS.max_genesis_min,
    ACK_GENESIS_LIMITS.max_genesis_max, defects);
  checkIntRange(rec, "retention_days",
    ACK_GENESIS_LIMITS.retention_days_min,
    ACK_GENESIS_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "review_window_days",
    ACK_GENESIS_LIMITS.review_window_days_min,
    ACK_GENESIS_LIMITS.review_window_days_max, defects);
  checkIntRange(rec, "remind_after_minutes",
    ACK_GENESIS_LIMITS.remind_after_minutes_min,
    ACK_GENESIS_LIMITS.remind_after_minutes_max, defects);
  checkIntRange(rec, "escalate_after_minutes",
    ACK_GENESIS_LIMITS.escalate_after_minutes_min,
    ACK_GENESIS_LIMITS.escalate_after_minutes_max, defects);
  if (isFiniteNumber(rec.remind_after_minutes) &&
      isFiniteNumber(rec.escalate_after_minutes) &&
      rec.remind_after_minutes >= rec.escalate_after_minutes) {
    defects.push("remind-not-before-escalation");
  }
  checkIntRange(rec, "period_days",
    ACK_GENESIS_LIMITS.period_days_min,
    ACK_GENESIS_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    ACK_GENESIS_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      ACK_GENESIS_LIMITS.threshold_pct_min,
      ACK_GENESIS_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    ACK_GENESIS_LIMITS.columns_min,
    ACK_GENESIS_LIMITS.columns_max, defects);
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
      isFiniteNumber(rec.genesis_count) &&
      rec.verified_done_count + rec.pending_count !==
        rec.genesis_count) {
    defects.push("genesis-counts-mismatch");
  }
  if (isFiniteNumber(rec.system_genesis_count) &&
      isFiniteNumber(rec.team_genesis_count) &&
      isFiniteNumber(rec.genesis_count) &&
      rec.system_genesis_count + rec.team_genesis_count !==
        rec.genesis_count) {
    defects.push("genesis-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.retained_genesis_count) &&
      isFiniteNumber(rec.genesis_count) &&
      rec.retained_genesis_count > rec.genesis_count) {
    defects.push("verified-genesis-exceeds-genesis");
  }
  if (isFiniteNumber(rec.genesis_count) &&
      isFiniteNumber(rec.max_genesis) &&
      rec.genesis_count > rec.max_genesis) {
    defects.push("genesis-exceeds-max");
  }
  if (rec.genesis_active === true) {
    if (isFiniteNumber(rec.genesis_count) &&
        rec.genesis_count === 0) {
      defects.push("active-without-genesis");
    }
  }
  const countKeys = [
    "verified_done_count", "pending_count", "genesis_count",
    "system_genesis_count", "team_genesis_count", "retained_genesis_count",
  ];
  if (rec.genesis_active === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("genesis-counts-without-active");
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
    if (rec.genesis_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ACK_GENESIS_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ACK_GENESIS_SECTION_IDS[i];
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
            e.label_zh !== ACK_GENESIS_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "genesis" && e.available === true) {
          defects.push("genesis-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < ACK_GENESIS_LIMITS.badge_count_min ||
              v > ACK_GENESIS_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.pending_count) &&
              v !== Math.min(rec.pending_count,
                ACK_GENESIS_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 免费档月付创世总览可见, 系统/团队/
 *  记录灰置待真建仓点头, 全部计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 保留期 90 天未启用, 创世上限 999. */
export function currentAckGenesisClaim(): AckGenesisClaim {
  return {
    enabled: true,
    show_genesis: true,
    genesis_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: ACK_GENESIS_SECTION_IDS.map((id) => ({
      id,
      label_zh: ACK_GENESIS_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    verified_done_count: 0,
    pending_count: 0,
    genesis_count: 0,
    system_genesis_count: 0,
    team_genesis_count: 0,
    retained_genesis_count: 0,
    max_genesis: 999,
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
    clear_genesis_opened: false,
    confirmation_required: true,
    genesis_trail_required: true,
    genesis_immutable: true,
    commander_notification_required: true,
    commander_ack_required: true,
    genesis_reference_required: true,
    genesis_required: true,
    export_genesis_opened: false,
    delete_genesis_opened: false,
    edit_genesis_opened: false,
    genesis_opened: false,
    review_window_days: 90,
    remind_after_minutes: 1,
    escalate_after_minutes: 5,
    remind_before_escalation_required: true,
    genesis_append_only_required: true,
    genesis_pagination_required: true,
    genesis_masked_preview_only: true,
    genesis_retention_guardrail_required: true,
    genesis_source_retained_required: true,
    genesis_hash_required: true,
    genesis_count_match_required: true,
    genesis_compare_required: true,
    genesis_mismatch_blocks_required: true,
    genesis_algorithm_pinned_required: true,
    genesis_first_required: true,
    genesis_trusted_source_required: true,
    genesis_pinned_required: true,
    genesis_no_prev_hash_required: true,
    genesis_break_blocks_required: true,
    auto_genesis_delete_opened: false,
    genesis_skip_opened: false,
    genesis_gap_ignored_opened: false,
    genesis_replace_opened: false,
    genesis_fork_ignored_opened: false,
    auto_genesis_opened: false,
    genesis_mismatch_ignored_opened: false,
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

/** 创世布局: 合法且 enabled/show_genesis 时按列切分
 *  可用节 id 行; 不合法/disabled/藏创世返回空数组. */
export function ackGenesisLayout(claim: unknown): string[][] {
  if (!validateAckGenesisClaim(claim).ok) return [];
  const c = claim as AckGenesisClaim;
  if (!c.enabled || !c.show_genesis) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 待创世百分比: 合法启用且创世启用、创世数 >0 才出
 *  待创世占创世 0..100 整数; 未启用/非法/disabled 返 null. */
export function ackGenesisEnabledPct(claim: unknown): number | null {
  if (!validateAckGenesisClaim(claim).ok) return null;
  const c = claim as AckGenesisClaim;
  if (!c.enabled || !c.genesis_active ||
      c.genesis_count <= 0) return null;
  return Math.round(
    (c.pending_count / c.genesis_count) * 100);
}

/** 创世摘要: 合法启用才出档位/周期/待创世串, 非法空串. */
export function ackGenesisSummary(claim: unknown): string {
  if (!validateAckGenesisClaim(claim).ok) return "";
  const c = claim as AckGenesisClaim;
  if (!c.enabled) return "";
  const state = c.genesis_active
    ? `${c.verified_done_count}条已创世`
    : "暂无创世记录 · 真建仓待点头";
  return `创世 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · ${c.remind_after_minutes}分钟提醒${c.escalate_after_minutes}分钟升级 · 复核窗口${c.review_window_days}天 · 保留期${c.retention_days}天 · 创世留痕 · 创世不可篡改 · 创世须引用原通知 · 创世须确认回执 · 创世须确认 · 创世只追加不改删 · 创世须引用原通知 · 创世分页查看 · 仅掩码预览 · 保留护栏防误删对账证据 · 创世源数据保留不删·创世须逐文件比对哈希·算法须钉死·不符须阻断不放行·不许跳过校验·创世须为链首且唯一·创世来源须可信·创世须钉死不可替换·创世无前环哈希·断链须阻断·缺口不许忽略放行·不许替换创世·分叉不许忽略放行·不自动建创世 · 到期不自动删除 · 外部发送未开通 · 创世未开通 · 不自动扣费`;
}

/** 规划创世: opts 精确键集严格校验 (camelCase 合法,
 *  同形字键仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitAckGenesis(opts: {
  tier?: string; billingCycle?: string; showAckGenesis?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showAckGenesis", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showAckGenesis", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: AckGenesisClaim = {
    ...currentAckGenesisClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showAckGenesis !== undefined
      ? { show_genesis: opts.showAckGenesis } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateAckGenesisClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: ackGenesisLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? ackGenesisSummary(claim)
      : "创世静止（减少动态）",
  };
}
