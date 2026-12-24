// Cockpit ack-archive core — 回执归档入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/归档/清空归档未开通).
// 与 ack-history 分工: 那核管回执历史面 (只追加不改删),
// 本核管回执归档面 (归档源数据保留不删、到期不自动删除、归档只追加不改删、归档须引用原通知、
// 归档分页查看、仅掩码预览、保留护栏防误删对账证据、
// 归档留痕、归档不可篡改)
// (归档总览、系统归档、团队归档与归档记录灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const ACK_ARCHIVE_SECTION_IDS = [
  "overview", "system", "team", "archive",
] as const;
export type AckArchiveSectionId = (typeof ACK_ARCHIVE_SECTION_IDS)[number];

export const ACK_ARCHIVE_SECTION_LABELS_ZH:
  Record<AckArchiveSectionId, string> = {
  "overview": "归档总览",
  "system": "系统归档",
  "team": "团队归档",
  "archive": "归档记录",
};

export const ACK_ARCHIVE_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type AckArchiveTier = (typeof ACK_ARCHIVE_TIERS)[number];

export const ACK_ARCHIVE_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type AckArchiveBillingCycle =
  (typeof ACK_ARCHIVE_BILLING_CYCLES)[number];

export const ACK_ARCHIVE_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  archive_count_min: 0, archive_count_max: 9999,
  max_archive_min: 1, max_archive_max: 9999,
  review_window_days_min: 1, review_window_days_max: 365,
  remind_after_minutes_min: 1, remind_after_minutes_max: 1440,
  escalate_after_minutes_min: 1, escalate_after_minutes_max: 10080,
} as const;

export interface AckArchiveSectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface AckArchiveClaim {
  enabled: boolean;
  show_archive: boolean;
  archive_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: AckArchiveSectionEntry[];
  archived_done_count: number;
  pending_count: number;
  archive_count: number;
  system_archive_count: number;
  team_archive_count: number;
  retained_archive_count: number;
  max_archive: number;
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
  clear_archive_opened: boolean;
  confirmation_required: boolean;
  archive_trail_required: boolean;
  archive_immutable: boolean;
  commander_notification_required: boolean;
  commander_ack_required: boolean;
  archive_reference_required: boolean;
  archive_required: boolean;
  export_archive_opened: boolean;
  delete_archive_opened: boolean;
  edit_archive_opened: boolean;
  archive_opened: boolean;
  review_window_days: number;
  remind_after_minutes: number;
  escalate_after_minutes: number;
  remind_before_escalation_required: boolean;
  archive_append_only_required: boolean;
  archive_pagination_required: boolean;
  archive_masked_preview_only: boolean;
  archive_retention_guardrail_required: boolean;
  archive_source_retained_required: boolean;
  auto_archive_delete_opened: boolean;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface AckArchiveVerdict {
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
  "enabled", "show_archive", "archive_active", "tier", "billing_cycle",
  "sections", "archived_done_count", "pending_count",
  "archive_count", "system_archive_count", "team_archive_count",
  "retained_archive_count",
  "max_archive", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "permanent_delete_opened", "clear_archive_opened",
  "confirmation_required", "archive_trail_required",
  "archive_immutable", "commander_notification_required", "commander_ack_required",
  "archive_reference_required", "archive_required",
  "export_archive_opened", "delete_archive_opened", "edit_archive_opened", "archive_opened",
  "review_window_days", "remind_after_minutes",
  "escalate_after_minutes", "remind_before_escalation_required",
  "archive_append_only_required",
  "archive_pagination_required",
  "archive_masked_preview_only",
  "archive_retention_guardrail_required",
  "archive_source_retained_required", "auto_archive_delete_opened",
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

/** 严格校验归档声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_archive/archive_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 归档总览恒
 *  可见、归档记录恒灰锁 (归档未开通不冒充已有归档记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(归档数,999); 可见+隐藏恒等于归档数且
 *  系统归档+团队归档恒等于归档数, 归档不超归档数,
 *  未启用计数恒 0; 归档数不超 max_archive; period/days
 *  与 warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained/confirmation/
 *  archive-trail/archive-immutable 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/permanent-delete/
 *  clear-archive/delete-archive/archive/外部发送恒严格
 *  false, 未建仓时全部计数恒 0 且不许启用归档;
 *  columns 整数 1..4; 冒充数拒;
 *  facade/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateAckArchiveClaim(
  input: unknown,
): AckArchiveVerdict {
  const defects: string[] = [];
  const done = (): AckArchiveVerdict => ({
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
  for (const k of ["enabled", "show_archive", "archive_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(ACK_ARCHIVE_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(ACK_ARCHIVE_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "archive-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
    ["confirmation_required", "confirmation-required-denied"],
    ["archive_trail_required", "archive-trail-required-denied"],
    ["archive_immutable", "archive-immutable-denied"],
    ["commander_notification_required", "commander-notification-required-denied"],
    ["commander_ack_required", "commander-ack-required-denied"],
    ["archive_reference_required", "archive-reference-required-denied"],
    ["archive_required", "archive-required-denied"],
    ["remind_before_escalation_required", "remind-before-escalation-required-denied"],
    ["archive_append_only_required", "archive-append-only-required-denied"],
    ["archive_pagination_required", "archive-pagination-required-denied"],
    ["archive_masked_preview_only", "archive-masked-preview-only-denied"],
    ["archive_retention_guardrail_required", "archive-retention-guardrail-required-denied"],
    ["archive_source_retained_required", "archive-source-retained-required-denied"],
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
    ["clear_archive_opened", "clear-archive-opened-claimed"],
    ["export_archive_opened", "export-archive-opened-claimed"],
    ["delete_archive_opened", "delete-archive-opened-claimed"],
    ["edit_archive_opened", "edit-archive-opened-claimed"],
    ["archive_opened", "archive-opened-claimed"],
    ["auto_archive_delete_opened", "auto-archive-delete-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of [
    "archived_done_count", "pending_count", "archive_count",
    "system_archive_count", "team_archive_count", "retained_archive_count",
  ]) {
    checkIntRange(rec, k,
      ACK_ARCHIVE_LIMITS.archive_count_min,
      ACK_ARCHIVE_LIMITS.archive_count_max, defects);
  }
  checkIntRange(rec, "max_archive",
    ACK_ARCHIVE_LIMITS.max_archive_min,
    ACK_ARCHIVE_LIMITS.max_archive_max, defects);
  checkIntRange(rec, "retention_days",
    ACK_ARCHIVE_LIMITS.retention_days_min,
    ACK_ARCHIVE_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "review_window_days",
    ACK_ARCHIVE_LIMITS.review_window_days_min,
    ACK_ARCHIVE_LIMITS.review_window_days_max, defects);
  checkIntRange(rec, "remind_after_minutes",
    ACK_ARCHIVE_LIMITS.remind_after_minutes_min,
    ACK_ARCHIVE_LIMITS.remind_after_minutes_max, defects);
  checkIntRange(rec, "escalate_after_minutes",
    ACK_ARCHIVE_LIMITS.escalate_after_minutes_min,
    ACK_ARCHIVE_LIMITS.escalate_after_minutes_max, defects);
  if (isFiniteNumber(rec.remind_after_minutes) &&
      isFiniteNumber(rec.escalate_after_minutes) &&
      rec.remind_after_minutes >= rec.escalate_after_minutes) {
    defects.push("remind-not-before-escalation");
  }
  checkIntRange(rec, "period_days",
    ACK_ARCHIVE_LIMITS.period_days_min,
    ACK_ARCHIVE_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    ACK_ARCHIVE_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      ACK_ARCHIVE_LIMITS.threshold_pct_min,
      ACK_ARCHIVE_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    ACK_ARCHIVE_LIMITS.columns_min,
    ACK_ARCHIVE_LIMITS.columns_max, defects);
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
  if (isFiniteNumber(rec.archived_done_count) &&
      isFiniteNumber(rec.pending_count) &&
      isFiniteNumber(rec.archive_count) &&
      rec.archived_done_count + rec.pending_count !==
        rec.archive_count) {
    defects.push("archive-counts-mismatch");
  }
  if (isFiniteNumber(rec.system_archive_count) &&
      isFiniteNumber(rec.team_archive_count) &&
      isFiniteNumber(rec.archive_count) &&
      rec.system_archive_count + rec.team_archive_count !==
        rec.archive_count) {
    defects.push("archive-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.retained_archive_count) &&
      isFiniteNumber(rec.archive_count) &&
      rec.retained_archive_count > rec.archive_count) {
    defects.push("archived-archive-exceeds-archive");
  }
  if (isFiniteNumber(rec.archive_count) &&
      isFiniteNumber(rec.max_archive) &&
      rec.archive_count > rec.max_archive) {
    defects.push("archive-exceeds-max");
  }
  if (rec.archive_active === true) {
    if (isFiniteNumber(rec.archive_count) &&
        rec.archive_count === 0) {
      defects.push("active-without-archive");
    }
  }
  const countKeys = [
    "archived_done_count", "pending_count", "archive_count",
    "system_archive_count", "team_archive_count", "retained_archive_count",
  ];
  if (rec.archive_active === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("archive-counts-without-active");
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
    if (rec.archive_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ACK_ARCHIVE_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ACK_ARCHIVE_SECTION_IDS[i];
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
            e.label_zh !== ACK_ARCHIVE_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "archive" && e.available === true) {
          defects.push("archive-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < ACK_ARCHIVE_LIMITS.badge_count_min ||
              v > ACK_ARCHIVE_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.pending_count) &&
              v !== Math.min(rec.pending_count,
                ACK_ARCHIVE_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 免费档月付归档总览可见, 系统/团队/
 *  记录灰置待真建仓点头, 全部计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 保留期 90 天未启用, 归档上限 999. */
export function currentAckArchiveClaim(): AckArchiveClaim {
  return {
    enabled: true,
    show_archive: true,
    archive_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: ACK_ARCHIVE_SECTION_IDS.map((id) => ({
      id,
      label_zh: ACK_ARCHIVE_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    archived_done_count: 0,
    pending_count: 0,
    archive_count: 0,
    system_archive_count: 0,
    team_archive_count: 0,
    retained_archive_count: 0,
    max_archive: 999,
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
    clear_archive_opened: false,
    confirmation_required: true,
    archive_trail_required: true,
    archive_immutable: true,
    commander_notification_required: true,
    commander_ack_required: true,
    archive_reference_required: true,
    archive_required: true,
    export_archive_opened: false,
    delete_archive_opened: false,
    edit_archive_opened: false,
    archive_opened: false,
    review_window_days: 90,
    remind_after_minutes: 1,
    escalate_after_minutes: 5,
    remind_before_escalation_required: true,
    archive_append_only_required: true,
    archive_pagination_required: true,
    archive_masked_preview_only: true,
    archive_retention_guardrail_required: true,
    archive_source_retained_required: true,
    auto_archive_delete_opened: false,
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

/** 归档布局: 合法且 enabled/show_archive 时按列切分
 *  可用节 id 行; 不合法/disabled/藏归档返回空数组. */
export function ackArchiveLayout(claim: unknown): string[][] {
  if (!validateAckArchiveClaim(claim).ok) return [];
  const c = claim as AckArchiveClaim;
  if (!c.enabled || !c.show_archive) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 待归档百分比: 合法启用且归档启用、归档数 >0 才出
 *  待归档占归档 0..100 整数; 未启用/非法/disabled 返 null. */
export function ackArchiveEnabledPct(claim: unknown): number | null {
  if (!validateAckArchiveClaim(claim).ok) return null;
  const c = claim as AckArchiveClaim;
  if (!c.enabled || !c.archive_active ||
      c.archive_count <= 0) return null;
  return Math.round(
    (c.pending_count / c.archive_count) * 100);
}

/** 归档摘要: 合法启用才出档位/周期/待归档串, 非法空串. */
export function ackArchiveSummary(claim: unknown): string {
  if (!validateAckArchiveClaim(claim).ok) return "";
  const c = claim as AckArchiveClaim;
  if (!c.enabled) return "";
  const state = c.archive_active
    ? `${c.archived_done_count}条已归档`
    : "暂无归档记录 · 真建仓待点头";
  return `归档 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · ${c.remind_after_minutes}分钟提醒${c.escalate_after_minutes}分钟升级 · 复核窗口${c.review_window_days}天 · 保留期${c.retention_days}天 · 归档留痕 · 归档不可篡改 · 归档须引用原通知 · 归档须确认回执 · 归档须确认 · 归档只追加不改删 · 归档须引用原通知 · 归档分页查看 · 仅掩码预览 · 保留护栏防误删对账证据 · 归档源数据保留不删 · 到期不自动删除 · 外部发送未开通 · 归档未开通 · 不自动扣费`;
}

/** 规划归档: opts 精确键集严格校验 (camelCase 合法,
 *  同形字键仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitAckArchive(opts: {
  tier?: string; billingCycle?: string; showAckArchive?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showAckArchive", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showAckArchive", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: AckArchiveClaim = {
    ...currentAckArchiveClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showAckArchive !== undefined
      ? { show_archive: opts.showAckArchive } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateAckArchiveClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: ackArchiveLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? ackArchiveSummary(claim)
      : "归档静止（减少动态）",
  };
}
