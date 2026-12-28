// Cockpit ack-commander core — 回执确认入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/回执/清空回执未开通).
// 与 notify-commander 分工: 那核管通知指挥官面,
// 本核管回执确认面 (回执留痕、回执不可篡改、须回执确认并待确认回执、回执须确认)
// (回执总览、系统回执、团队回执与回执记录灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false, sellable=0 until Commander acceptance. Not deployed.
export const ACK_ENTRY_SECTION_IDS = [
  "overview", "system", "team", "ack",
] as const;
export type AckEntrySectionId = (typeof ACK_ENTRY_SECTION_IDS)[number];

export const ACK_ENTRY_SECTION_LABELS_ZH:
  Record<AckEntrySectionId, string> = {
  "overview": "回执总览",
  "system": "系统回执",
  "team": "团队回执",
  "ack": "回执记录",
};

export const ACK_ENTRY_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type AckEntryTier = (typeof ACK_ENTRY_TIERS)[number];

export const ACK_ENTRY_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type AckEntryBillingCycle =
  (typeof ACK_ENTRY_BILLING_CYCLES)[number];

export const ACK_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  ack_count_min: 0, ack_count_max: 9999,
  max_ack_min: 1, max_ack_max: 9999,
  review_window_days_min: 1, review_window_days_max: 365,
} as const;

export interface AckEntrySectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface AckEntryClaim {
  enabled: boolean;
  show_ack: boolean;
  ack_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: AckEntrySectionEntry[];
  acked_count: number;
  pending_count: number;
  ack_count: number;
  system_ack_count: number;
  team_ack_count: number;
  archived_ack_count: number;
  max_ack: number;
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
  clear_ack_opened: boolean;
  confirmation_required: boolean;
  ack_trail_required: boolean;
  ack_immutable: boolean;
  commander_notification_required: boolean;
  commander_ack_required: boolean;
  ack_reference_required: boolean;
  ack_timeout_escalation_required: boolean;
  export_ack_opened: boolean;
  delete_ack_opened: boolean;
  ack_opened: boolean;
  review_window_days: number;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
  sellable: 0;
}

export interface AckEntryVerdict {
  ok: boolean;
  facade_ready: false;
  defects: string[];
  sellable: 0;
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
  "enabled", "show_ack", "ack_active", "tier", "billing_cycle",
  "sections", "acked_count", "pending_count",
  "ack_count", "system_ack_count", "team_ack_count",
  "archived_ack_count",
  "max_ack", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "permanent_delete_opened", "clear_ack_opened",
  "confirmation_required", "ack_trail_required",
  "ack_immutable", "commander_notification_required", "commander_ack_required",
  "ack_reference_required", "ack_timeout_escalation_required",
  "export_ack_opened", "delete_ack_opened", "ack_opened",
  "review_window_days",
  "email_sending_opened", "sms_sending_opened",
  "push_sending_opened", "columns",
  "facade_ready", "accepted", "purchasable", "price", "sellable",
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

/** 严格校验回执声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_ack/ack_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 回执总览恒
 *  可见、回执记录恒灰锁 (回执未开通不冒充已有回执记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(回执数,999); 可见+隐藏恒等于回执数且
 *  系统回执+团队回执恒等于回执数, 归档不超回执数,
 *  未启用计数恒 0; 回执数不超 max_ack; period/days
 *  与 warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained/confirmation/
 *  ack-trail/ack-immutable 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/permanent-delete/
 *  clear-ack/delete-ack/ack/外部发送恒严格
 *  false, 未建仓时全部计数恒 0 且不许启用回执;
 *  columns 整数 1..4; 冒充数拒;
 *  facade/accepted/purchasable 恒严格 false;
 *  price 恒 null; sellable 恒 0 (翻转/缺失拒). Fail-closed. */
export function validateAckEntryClaim(
  input: unknown,
): AckEntryVerdict {
  const defects: string[] = [];
  const done = (): AckEntryVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    defects,
    sellable: 0,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const rec = input as Record<string, unknown>;
  checkKeys(rec, ALLOWED_KEYS, defects, "");
  for (const k of ["enabled", "show_ack", "ack_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(ACK_ENTRY_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(ACK_ENTRY_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "ack-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
    ["confirmation_required", "confirmation-required-denied"],
    ["ack_trail_required", "ack-trail-required-denied"],
    ["ack_immutable", "ack-immutable-denied"],
    ["commander_notification_required", "commander-notification-required-denied"],
    ["commander_ack_required", "commander-ack-required-denied"],
    ["ack_reference_required", "ack-reference-required-denied"],
    ["ack_timeout_escalation_required", "ack-timeout-escalation-required-denied"],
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
    ["clear_ack_opened", "clear-ack-opened-claimed"],
    ["export_ack_opened", "export-ack-opened-claimed"],
    ["delete_ack_opened", "delete-ack-opened-claimed"],
    ["ack_opened", "ack-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of [
    "acked_count", "pending_count", "ack_count",
    "system_ack_count", "team_ack_count", "archived_ack_count",
  ]) {
    checkIntRange(rec, k,
      ACK_ENTRY_LIMITS.ack_count_min,
      ACK_ENTRY_LIMITS.ack_count_max, defects);
  }
  checkIntRange(rec, "max_ack",
    ACK_ENTRY_LIMITS.max_ack_min,
    ACK_ENTRY_LIMITS.max_ack_max, defects);
  checkIntRange(rec, "retention_days",
    ACK_ENTRY_LIMITS.retention_days_min,
    ACK_ENTRY_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "review_window_days",
    ACK_ENTRY_LIMITS.review_window_days_min,
    ACK_ENTRY_LIMITS.review_window_days_max, defects);
  checkIntRange(rec, "period_days",
    ACK_ENTRY_LIMITS.period_days_min,
    ACK_ENTRY_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    ACK_ENTRY_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      ACK_ENTRY_LIMITS.threshold_pct_min,
      ACK_ENTRY_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    ACK_ENTRY_LIMITS.columns_min,
    ACK_ENTRY_LIMITS.columns_max, defects);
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
  if (isFiniteNumber(rec.acked_count) &&
      isFiniteNumber(rec.pending_count) &&
      isFiniteNumber(rec.ack_count) &&
      rec.acked_count + rec.pending_count !==
        rec.ack_count) {
    defects.push("ack-counts-mismatch");
  }
  if (isFiniteNumber(rec.system_ack_count) &&
      isFiniteNumber(rec.team_ack_count) &&
      isFiniteNumber(rec.ack_count) &&
      rec.system_ack_count + rec.team_ack_count !==
        rec.ack_count) {
    defects.push("ack-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.archived_ack_count) &&
      isFiniteNumber(rec.ack_count) &&
      rec.archived_ack_count > rec.ack_count) {
    defects.push("archived-ack-exceeds-ack");
  }
  if (isFiniteNumber(rec.ack_count) &&
      isFiniteNumber(rec.max_ack) &&
      rec.ack_count > rec.max_ack) {
    defects.push("ack-exceeds-max");
  }
  if (rec.ack_active === true) {
    if (isFiniteNumber(rec.ack_count) &&
        rec.ack_count === 0) {
      defects.push("active-without-ack");
    }
  }
  const countKeys = [
    "acked_count", "pending_count", "ack_count",
    "system_ack_count", "team_ack_count", "archived_ack_count",
  ];
  if (rec.ack_active === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("ack-counts-without-active");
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
    if (rec.ack_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ACK_ENTRY_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ACK_ENTRY_SECTION_IDS[i];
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
            e.label_zh !== ACK_ENTRY_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "ack" && e.available === true) {
          defects.push("ack-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < ACK_ENTRY_LIMITS.badge_count_min ||
              v > ACK_ENTRY_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.pending_count) &&
              v !== Math.min(rec.pending_count,
                ACK_ENTRY_LIMITS.badge_count_max)) {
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
  if ("sellable" in rec && rec.sellable !== 0) {
    defects.push("sellable-claimed");
  }
  return done();
}

/** 当前默认声明: 免费档月付回执总览可见, 系统/团队/
 *  记录灰置待真建仓点头, 全部计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 保留期 90 天未启用, 回执上限 999. */
export function currentAckEntryClaim(): AckEntryClaim {
  return {
    enabled: true,
    show_ack: true,
    ack_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: ACK_ENTRY_SECTION_IDS.map((id) => ({
      id,
      label_zh: ACK_ENTRY_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    acked_count: 0,
    pending_count: 0,
    ack_count: 0,
    system_ack_count: 0,
    team_ack_count: 0,
    archived_ack_count: 0,
    max_ack: 999,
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
    clear_ack_opened: false,
    confirmation_required: true,
    ack_trail_required: true,
    ack_immutable: true,
    commander_notification_required: true,
    commander_ack_required: true,
    ack_reference_required: true,
    ack_timeout_escalation_required: true,
    export_ack_opened: false,
    delete_ack_opened: false,
    ack_opened: false,
    review_window_days: 90,
    email_sending_opened: false,
    sms_sending_opened: false,
    push_sending_opened: false,
    columns: 1,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
    sellable: 0,
  };
}

/** 回执布局: 合法且 enabled/show_ack 时按列切分
 *  可用节 id 行; 不合法/disabled/藏回执返回空数组. */
export function ackEntryLayout(claim: unknown): string[][] {
  if (!validateAckEntryClaim(claim).ok) return [];
  const c = claim as AckEntryClaim;
  if (!c.enabled || !c.show_ack) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 待回执百分比: 合法启用且回执启用、回执数 >0 才出
 *  待回执占回执 0..100 整数; 未启用/非法/disabled 返 null. */
export function ackEntryEnabledPct(claim: unknown): number | null {
  if (!validateAckEntryClaim(claim).ok) return null;
  const c = claim as AckEntryClaim;
  if (!c.enabled || !c.ack_active ||
      c.ack_count <= 0) return null;
  return Math.round(
    (c.pending_count / c.ack_count) * 100);
}

/** 回执摘要: 合法启用才出档位/周期/待回执串, 非法空串. */
export function ackEntrySummary(claim: unknown): string {
  if (!validateAckEntryClaim(claim).ok) return "";
  const c = claim as AckEntryClaim;
  if (!c.enabled) return "";
  const state = c.ack_active
    ? `${c.acked_count}条已回执确认`
    : "暂无回执记录 · 真建仓待点头";
  return `回执 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · 复核窗口${c.review_window_days}天 · 保留期${c.retention_days}天 · 回执留痕 · 回执不可篡改 · 回执须引用原通知 · 超时未回执须升级 · 回执须确认 · 外部发送未开通 · 回执未开通 · 不自动扣费`;
}

/** 规划回执: opts 精确键集严格校验 (camelCase 合法,
 *  同形字键仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitAckEntry(opts: {
  tier?: string; billingCycle?: string; showAckEntry?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null, sellable: 0 as const });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showAckEntry", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showAckEntry", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: AckEntryClaim = {
    ...currentAckEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showAckEntry !== undefined
      ? { show_ack: opts.showAckEntry } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateAckEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: ackEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    sellable: 0 as const,
    summary_zh: claim.enabled
      ? ackEntrySummary(claim)
      : "回执静止（减少动态）",
  };
}
