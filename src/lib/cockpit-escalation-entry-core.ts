// Cockpit escalation-entry core — 升级入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/升级/清空升级未开通).
// 与 anomaly-entry 分工: 那核管异常面,
// 本核管升级面 (升级留痕、升级不可篡改、须通知指挥官、升级须确认)
// (升级总览、系统升级、团队升级与升级记录灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const ESCALATION_ENTRY_SECTION_IDS = [
  "overview", "system", "team", "escalation",
] as const;
export type EscalationEntrySectionId = (typeof ESCALATION_ENTRY_SECTION_IDS)[number];

export const ESCALATION_ENTRY_SECTION_LABELS_ZH:
  Record<EscalationEntrySectionId, string> = {
  "overview": "升级总览",
  "system": "系统升级",
  "team": "团队升级",
  "escalation": "升级记录",
};

export const ESCALATION_ENTRY_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type EscalationEntryTier = (typeof ESCALATION_ENTRY_TIERS)[number];

export const ESCALATION_ENTRY_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type EscalationEntryBillingCycle =
  (typeof ESCALATION_ENTRY_BILLING_CYCLES)[number];

export const ESCALATION_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  escalation_count_min: 0, escalation_count_max: 9999,
  max_escalation_min: 1, max_escalation_max: 9999,
  review_window_days_min: 1, review_window_days_max: 365,
} as const;

export interface EscalationEntrySectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface EscalationEntryClaim {
  enabled: boolean;
  show_escalation: boolean;
  escalation_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: EscalationEntrySectionEntry[];
  escalated_count: number;
  pending_count: number;
  escalation_count: number;
  system_escalation_count: number;
  team_escalation_count: number;
  archived_escalation_count: number;
  max_escalation: number;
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
  clear_escalation_opened: boolean;
  confirmation_required: boolean;
  escalation_trail_required: boolean;
  escalation_immutable: boolean;
  commander_notification_required: boolean;
  export_escalation_opened: boolean;
  delete_escalation_opened: boolean;
  escalation_opened: boolean;
  review_window_days: number;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface EscalationEntryVerdict {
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
  "enabled", "show_escalation", "escalation_active", "tier", "billing_cycle",
  "sections", "escalated_count", "pending_count",
  "escalation_count", "system_escalation_count", "team_escalation_count",
  "archived_escalation_count",
  "max_escalation", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "permanent_delete_opened", "clear_escalation_opened",
  "confirmation_required", "escalation_trail_required",
  "escalation_immutable", "commander_notification_required",
  "export_escalation_opened", "delete_escalation_opened", "escalation_opened",
  "review_window_days",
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
 *  条目级同严); enabled/show_escalation/escalation_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 升级总览恒
 *  可见、升级记录恒灰锁 (升级未开通不冒充已有升级记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(升级数,999); 可见+隐藏恒等于升级数且
 *  系统升级+团队升级恒等于升级数, 归档不超升级数,
 *  未启用计数恒 0; 升级数不超 max_escalation; period/days
 *  与 warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained/confirmation/
 *  escalation-trail/escalation-immutable 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/permanent-delete/
 *  clear-escalation/delete-escalation/escalation/外部发送恒严格
 *  false, 未建仓时全部计数恒 0 且不许启用升级;
 *  columns 整数 1..4; 冒充数拒;
 *  facade/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateEscalationEntryClaim(
  input: unknown,
): EscalationEntryVerdict {
  const defects: string[] = [];
  const done = (): EscalationEntryVerdict => ({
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
  for (const k of ["enabled", "show_escalation", "escalation_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(ESCALATION_ENTRY_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(ESCALATION_ENTRY_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "escalation-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
    ["confirmation_required", "confirmation-required-denied"],
    ["escalation_trail_required", "escalation-trail-required-denied"],
    ["escalation_immutable", "escalation-immutable-denied"],
    ["commander_notification_required", "commander-notification-required-denied"],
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
    ["clear_escalation_opened", "clear-escalation-opened-claimed"],
    ["export_escalation_opened", "export-escalation-opened-claimed"],
    ["delete_escalation_opened", "delete-escalation-opened-claimed"],
    ["escalation_opened", "escalation-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of [
    "escalated_count", "pending_count", "escalation_count",
    "system_escalation_count", "team_escalation_count", "archived_escalation_count",
  ]) {
    checkIntRange(rec, k,
      ESCALATION_ENTRY_LIMITS.escalation_count_min,
      ESCALATION_ENTRY_LIMITS.escalation_count_max, defects);
  }
  checkIntRange(rec, "max_escalation",
    ESCALATION_ENTRY_LIMITS.max_escalation_min,
    ESCALATION_ENTRY_LIMITS.max_escalation_max, defects);
  checkIntRange(rec, "retention_days",
    ESCALATION_ENTRY_LIMITS.retention_days_min,
    ESCALATION_ENTRY_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "review_window_days",
    ESCALATION_ENTRY_LIMITS.review_window_days_min,
    ESCALATION_ENTRY_LIMITS.review_window_days_max, defects);
  checkIntRange(rec, "period_days",
    ESCALATION_ENTRY_LIMITS.period_days_min,
    ESCALATION_ENTRY_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    ESCALATION_ENTRY_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      ESCALATION_ENTRY_LIMITS.threshold_pct_min,
      ESCALATION_ENTRY_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    ESCALATION_ENTRY_LIMITS.columns_min,
    ESCALATION_ENTRY_LIMITS.columns_max, defects);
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
      isFiniteNumber(rec.escalation_count) &&
      rec.escalated_count + rec.pending_count !==
        rec.escalation_count) {
    defects.push("escalation-counts-mismatch");
  }
  if (isFiniteNumber(rec.system_escalation_count) &&
      isFiniteNumber(rec.team_escalation_count) &&
      isFiniteNumber(rec.escalation_count) &&
      rec.system_escalation_count + rec.team_escalation_count !==
        rec.escalation_count) {
    defects.push("escalation-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.archived_escalation_count) &&
      isFiniteNumber(rec.escalation_count) &&
      rec.archived_escalation_count > rec.escalation_count) {
    defects.push("archived-escalation-exceeds-escalation");
  }
  if (isFiniteNumber(rec.escalation_count) &&
      isFiniteNumber(rec.max_escalation) &&
      rec.escalation_count > rec.max_escalation) {
    defects.push("escalation-exceeds-max");
  }
  if (rec.escalation_active === true) {
    if (isFiniteNumber(rec.escalation_count) &&
        rec.escalation_count === 0) {
      defects.push("active-without-escalation");
    }
  }
  const countKeys = [
    "escalated_count", "pending_count", "escalation_count",
    "system_escalation_count", "team_escalation_count", "archived_escalation_count",
  ];
  if (rec.escalation_active === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("escalation-counts-without-active");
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
    if (rec.escalation_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ESCALATION_ENTRY_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ESCALATION_ENTRY_SECTION_IDS[i];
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
            e.label_zh !== ESCALATION_ENTRY_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "escalation" && e.available === true) {
          defects.push("escalation-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < ESCALATION_ENTRY_LIMITS.badge_count_min ||
              v > ESCALATION_ENTRY_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.pending_count) &&
              v !== Math.min(rec.pending_count,
                ESCALATION_ENTRY_LIMITS.badge_count_max)) {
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
export function currentEscalationEntryClaim(): EscalationEntryClaim {
  return {
    enabled: true,
    show_escalation: true,
    escalation_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: ESCALATION_ENTRY_SECTION_IDS.map((id) => ({
      id,
      label_zh: ESCALATION_ENTRY_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    escalated_count: 0,
    pending_count: 0,
    escalation_count: 0,
    system_escalation_count: 0,
    team_escalation_count: 0,
    archived_escalation_count: 0,
    max_escalation: 999,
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
    clear_escalation_opened: false,
    confirmation_required: true,
    escalation_trail_required: true,
    escalation_immutable: true,
    commander_notification_required: true,
    export_escalation_opened: false,
    delete_escalation_opened: false,
    escalation_opened: false,
    review_window_days: 90,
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

/** 升级布局: 合法且 enabled/show_escalation 时按列切分
 *  可用节 id 行; 不合法/disabled/藏升级返回空数组. */
export function escalationEntryLayout(claim: unknown): string[][] {
  if (!validateEscalationEntryClaim(claim).ok) return [];
  const c = claim as EscalationEntryClaim;
  if (!c.enabled || !c.show_escalation) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 通过升级百分比: 合法启用且升级启用、升级数 >0 才出
 *  升级占升级 0..100 整数; 未启用/非法/disabled 返 null. */
export function escalationEntryEnabledPct(claim: unknown): number | null {
  if (!validateEscalationEntryClaim(claim).ok) return null;
  const c = claim as EscalationEntryClaim;
  if (!c.enabled || !c.escalation_active ||
      c.escalation_count <= 0) return null;
  return Math.round(
    (c.pending_count / c.escalation_count) * 100);
}

/** 升级摘要: 合法启用才出档位/周期/通过升级串, 非法空串. */
export function escalationEntrySummary(claim: unknown): string {
  if (!validateEscalationEntryClaim(claim).ok) return "";
  const c = claim as EscalationEntryClaim;
  if (!c.enabled) return "";
  const state = c.escalation_active
    ? `${c.escalated_count}条已升级`
    : "暂无升级记录 · 真建仓待点头";
  return `升级 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · 复核窗口${c.review_window_days}天 · 保留期${c.retention_days}天 · 升级留痕 · 升级不可篡改 · 升级须通知指挥官 · 升级须确认 · 外部发送未开通 · 升级未开通 · 不自动扣费`;
}

/** 规划升级: opts 精确键集严格校验 (camelCase 合法,
 *  同形字键仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitEscalationEntry(opts: {
  tier?: string; billingCycle?: string; showEscalationEntry?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showEscalationEntry", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showEscalationEntry", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: EscalationEntryClaim = {
    ...currentEscalationEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showEscalationEntry !== undefined
      ? { show_escalation: opts.showEscalationEntry } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateEscalationEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: escalationEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? escalationEntrySummary(claim)
      : "升级静止（减少动态）",
  };
}
