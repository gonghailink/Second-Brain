// Cockpit ack-escalate core — 回执升级入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/升级/清空升级未开通).
// 与 ack-remind 分工: 那核管回执提醒面 (1分钟提醒),
// 本核管回执升级面 (5分钟未恢复升级、同一停摆只升级
// 一次封顶且最多两封、升级须报指挥官侧、升级留痕、
// 升级不可篡改、升级须引用原通知、恢复合并例行信)
// (升级总览、系统升级、团队升级与升级记录灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const ACK_ESCALATE_SECTION_IDS = [
  "overview", "system", "team", "escalate",
] as const;
export type AckEscalateSectionId = (typeof ACK_ESCALATE_SECTION_IDS)[number];

export const ACK_ESCALATE_SECTION_LABELS_ZH:
  Record<AckEscalateSectionId, string> = {
  "overview": "升级总览",
  "system": "系统升级",
  "team": "团队升级",
  "escalate": "升级记录",
};

export const ACK_ESCALATE_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type AckEscalateTier = (typeof ACK_ESCALATE_TIERS)[number];

export const ACK_ESCALATE_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type AckEscalateBillingCycle =
  (typeof ACK_ESCALATE_BILLING_CYCLES)[number];

export const ACK_ESCALATE_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  escalate_count_min: 0, escalate_count_max: 9999,
  max_escalate_min: 1, max_escalate_max: 9999,
  review_window_days_min: 1, review_window_days_max: 365,
  remind_after_minutes_min: 1, remind_after_minutes_max: 1440,
  escalate_after_minutes_min: 1, escalate_after_minutes_max: 10080,
} as const;

export interface AckEscalateSectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface AckEscalateClaim {
  enabled: boolean;
  show_escalate: boolean;
  escalate_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: AckEscalateSectionEntry[];
  escalated_count: number;
  pending_count: number;
  escalate_count: number;
  system_escalate_count: number;
  team_escalate_count: number;
  archived_escalate_count: number;
  max_escalate: number;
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
  clear_escalate_opened: boolean;
  confirmation_required: boolean;
  escalate_trail_required: boolean;
  escalate_immutable: boolean;
  commander_notification_required: boolean;
  commander_ack_required: boolean;
  escalate_reference_required: boolean;
  escalation_required: boolean;
  export_escalate_opened: boolean;
  delete_escalate_opened: boolean;
  escalate_opened: boolean;
  review_window_days: number;
  remind_after_minutes: number;
  escalate_after_minutes: number;
  remind_before_escalation_required: boolean;
  escalate_once_per_stall_required: boolean;
  escalate_cap_two_letters_required: boolean;
  escalate_report_commander_side_required: boolean;
  recovery_merged_into_routine_required: boolean;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface AckEscalateVerdict {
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
  "enabled", "show_escalate", "escalate_active", "tier", "billing_cycle",
  "sections", "escalated_count", "pending_count",
  "escalate_count", "system_escalate_count", "team_escalate_count",
  "archived_escalate_count",
  "max_escalate", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "permanent_delete_opened", "clear_escalate_opened",
  "confirmation_required", "escalate_trail_required",
  "escalate_immutable", "commander_notification_required", "commander_ack_required",
  "escalate_reference_required", "escalation_required",
  "export_escalate_opened", "delete_escalate_opened", "escalate_opened",
  "review_window_days", "remind_after_minutes",
  "escalate_after_minutes", "remind_before_escalation_required",
  "escalate_once_per_stall_required",
  "escalate_cap_two_letters_required",
  "escalate_report_commander_side_required",
  "recovery_merged_into_routine_required",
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

/** 严格校验升级声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_escalate/escalate_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 升级总览恒
 *  可见、升级记录恒灰锁 (升级未开通不冒充已有升级记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(升级数,999); 可见+隐藏恒等于升级数且
 *  系统升级+团队升级恒等于升级数, 归档不超升级数,
 *  未启用计数恒 0; 升级数不超 max_escalate; period/days
 *  与 warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained/confirmation/
 *  escalate-trail/escalate-immutable 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/permanent-delete/
 *  clear-escalate/delete-escalate/escalate/外部发送恒严格
 *  false, 未建仓时全部计数恒 0 且不许启用升级;
 *  columns 整数 1..4; 冒充数拒;
 *  facade/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateAckEscalateClaim(
  input: unknown,
): AckEscalateVerdict {
  const defects: string[] = [];
  const done = (): AckEscalateVerdict => ({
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
  for (const k of ["enabled", "show_escalate", "escalate_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(ACK_ESCALATE_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(ACK_ESCALATE_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "escalate-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
    ["confirmation_required", "confirmation-required-denied"],
    ["escalate_trail_required", "escalate-trail-required-denied"],
    ["escalate_immutable", "escalate-immutable-denied"],
    ["commander_notification_required", "commander-notification-required-denied"],
    ["commander_ack_required", "commander-ack-required-denied"],
    ["escalate_reference_required", "escalate-reference-required-denied"],
    ["escalation_required", "escalation-required-denied"],
    ["remind_before_escalation_required", "remind-before-escalation-required-denied"],
    ["escalate_once_per_stall_required", "escalate-once-per-stall-required-denied"],
    ["escalate_cap_two_letters_required", "escalate-cap-two-letters-required-denied"],
    ["escalate_report_commander_side_required", "escalate-report-commander-side-required-denied"],
    ["recovery_merged_into_routine_required", "recovery-merged-into-routine-required-denied"],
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
    ["clear_escalate_opened", "clear-escalate-opened-claimed"],
    ["export_escalate_opened", "export-escalate-opened-claimed"],
    ["delete_escalate_opened", "delete-escalate-opened-claimed"],
    ["escalate_opened", "escalate-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of [
    "escalated_count", "pending_count", "escalate_count",
    "system_escalate_count", "team_escalate_count", "archived_escalate_count",
  ]) {
    checkIntRange(rec, k,
      ACK_ESCALATE_LIMITS.escalate_count_min,
      ACK_ESCALATE_LIMITS.escalate_count_max, defects);
  }
  checkIntRange(rec, "max_escalate",
    ACK_ESCALATE_LIMITS.max_escalate_min,
    ACK_ESCALATE_LIMITS.max_escalate_max, defects);
  checkIntRange(rec, "retention_days",
    ACK_ESCALATE_LIMITS.retention_days_min,
    ACK_ESCALATE_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "review_window_days",
    ACK_ESCALATE_LIMITS.review_window_days_min,
    ACK_ESCALATE_LIMITS.review_window_days_max, defects);
  checkIntRange(rec, "remind_after_minutes",
    ACK_ESCALATE_LIMITS.remind_after_minutes_min,
    ACK_ESCALATE_LIMITS.remind_after_minutes_max, defects);
  checkIntRange(rec, "escalate_after_minutes",
    ACK_ESCALATE_LIMITS.escalate_after_minutes_min,
    ACK_ESCALATE_LIMITS.escalate_after_minutes_max, defects);
  if (isFiniteNumber(rec.remind_after_minutes) &&
      isFiniteNumber(rec.escalate_after_minutes) &&
      rec.remind_after_minutes >= rec.escalate_after_minutes) {
    defects.push("remind-not-before-escalation");
  }
  checkIntRange(rec, "period_days",
    ACK_ESCALATE_LIMITS.period_days_min,
    ACK_ESCALATE_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    ACK_ESCALATE_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      ACK_ESCALATE_LIMITS.threshold_pct_min,
      ACK_ESCALATE_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    ACK_ESCALATE_LIMITS.columns_min,
    ACK_ESCALATE_LIMITS.columns_max, defects);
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
  if (isFiniteNumber(rec.escalated_count) &&
      isFiniteNumber(rec.pending_count) &&
      isFiniteNumber(rec.escalate_count) &&
      rec.escalated_count + rec.pending_count !==
        rec.escalate_count) {
    defects.push("escalate-counts-mismatch");
  }
  if (isFiniteNumber(rec.system_escalate_count) &&
      isFiniteNumber(rec.team_escalate_count) &&
      isFiniteNumber(rec.escalate_count) &&
      rec.system_escalate_count + rec.team_escalate_count !==
        rec.escalate_count) {
    defects.push("escalate-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.archived_escalate_count) &&
      isFiniteNumber(rec.escalate_count) &&
      rec.archived_escalate_count > rec.escalate_count) {
    defects.push("archived-escalate-exceeds-escalate");
  }
  if (isFiniteNumber(rec.escalate_count) &&
      isFiniteNumber(rec.max_escalate) &&
      rec.escalate_count > rec.max_escalate) {
    defects.push("escalate-exceeds-max");
  }
  if (rec.escalate_active === true) {
    if (isFiniteNumber(rec.escalate_count) &&
        rec.escalate_count === 0) {
      defects.push("active-without-escalate");
    }
  }
  const countKeys = [
    "escalated_count", "pending_count", "escalate_count",
    "system_escalate_count", "team_escalate_count", "archived_escalate_count",
  ];
  if (rec.escalate_active === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("escalate-counts-without-active");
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
    if (rec.escalate_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ACK_ESCALATE_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ACK_ESCALATE_SECTION_IDS[i];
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
            e.label_zh !== ACK_ESCALATE_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "escalate" && e.available === true) {
          defects.push("escalate-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < ACK_ESCALATE_LIMITS.badge_count_min ||
              v > ACK_ESCALATE_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.pending_count) &&
              v !== Math.min(rec.pending_count,
                ACK_ESCALATE_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 免费档月付升级总览可见, 系统/团队/
 *  记录灰置待真建仓点头, 全部计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 保留期 90 天未启用, 升级上限 999. */
export function currentAckEscalateClaim(): AckEscalateClaim {
  return {
    enabled: true,
    show_escalate: true,
    escalate_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: ACK_ESCALATE_SECTION_IDS.map((id) => ({
      id,
      label_zh: ACK_ESCALATE_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    escalated_count: 0,
    pending_count: 0,
    escalate_count: 0,
    system_escalate_count: 0,
    team_escalate_count: 0,
    archived_escalate_count: 0,
    max_escalate: 999,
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
    clear_escalate_opened: false,
    confirmation_required: true,
    escalate_trail_required: true,
    escalate_immutable: true,
    commander_notification_required: true,
    commander_ack_required: true,
    escalate_reference_required: true,
    escalation_required: true,
    export_escalate_opened: false,
    delete_escalate_opened: false,
    escalate_opened: false,
    review_window_days: 90,
    remind_after_minutes: 1,
    escalate_after_minutes: 5,
    remind_before_escalation_required: true,
    escalate_once_per_stall_required: true,
    escalate_cap_two_letters_required: true,
    escalate_report_commander_side_required: true,
    recovery_merged_into_routine_required: true,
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

/** 升级布局: 合法且 enabled/show_escalate 时按列切分
 *  可用节 id 行; 不合法/disabled/藏升级返回空数组. */
export function ackEscalateLayout(claim: unknown): string[][] {
  if (!validateAckEscalateClaim(claim).ok) return [];
  const c = claim as AckEscalateClaim;
  if (!c.enabled || !c.show_escalate) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 待升级百分比: 合法启用且升级启用、升级数 >0 才出
 *  待升级占升级 0..100 整数; 未启用/非法/disabled 返 null. */
export function ackEscalateEnabledPct(claim: unknown): number | null {
  if (!validateAckEscalateClaim(claim).ok) return null;
  const c = claim as AckEscalateClaim;
  if (!c.enabled || !c.escalate_active ||
      c.escalate_count <= 0) return null;
  return Math.round(
    (c.pending_count / c.escalate_count) * 100);
}

/** 升级摘要: 合法启用才出档位/周期/待升级串, 非法空串. */
export function ackEscalateSummary(claim: unknown): string {
  if (!validateAckEscalateClaim(claim).ok) return "";
  const c = claim as AckEscalateClaim;
  if (!c.enabled) return "";
  const state = c.escalate_active
    ? `${c.escalated_count}条已升级`
    : "暂无升级记录 · 真建仓待点头";
  return `升级 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · ${c.remind_after_minutes}分钟提醒${c.escalate_after_minutes}分钟升级 · 复核窗口${c.review_window_days}天 · 保留期${c.retention_days}天 · 升级留痕 · 升级不可篡改 · 升级须引用原通知 · 升级须确认回执 · 升级须确认 · 同一停摆只升级一次封顶不连敲 · 同一停摆最多两封封顶 · 升级须报指挥官侧 · 恢复合并下一封例行信不单独发 · 外部发送未开通 · 升级未开通 · 不自动扣费`;
}

/** 规划升级: opts 精确键集严格校验 (camelCase 合法,
 *  同形字键仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitAckEscalate(opts: {
  tier?: string; billingCycle?: string; showAckEscalate?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showAckEscalate", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showAckEscalate", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: AckEscalateClaim = {
    ...currentAckEscalateClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showAckEscalate !== undefined
      ? { show_escalate: opts.showAckEscalate } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateAckEscalateClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: ackEscalateLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? ackEscalateSummary(claim)
      : "升级静止（减少动态）",
  };
}
