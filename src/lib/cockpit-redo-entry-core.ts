// Cockpit redo-entry core — 重做入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/重做/重做未开通).
// 与 undo-entry 分工: 那核管撤销动作面, 本核管重做动作面
// (须先撤销才可重做, 新操作清空重做栈)
// (重做总览、单条重做、批量重做与重做记录灰锁, 须确认, 窗口限时).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const REDO_ENTRY_SECTION_IDS = [
  "overview", "single", "batch", "history",
] as const;
export type RedoEntrySectionId = (typeof REDO_ENTRY_SECTION_IDS)[number];

export const REDO_ENTRY_SECTION_LABELS_ZH:
  Record<RedoEntrySectionId, string> = {
  "overview": "重做总览",
  "single": "单条重做",
  "batch": "批量重做",
  "history": "重做记录",
};

export const REDO_ENTRY_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type RedoEntryTier = (typeof REDO_ENTRY_TIERS)[number];

export const REDO_ENTRY_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type RedoEntryBillingCycle =
  (typeof REDO_ENTRY_BILLING_CYCLES)[number];

export const REDO_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  action_count_min: 0, action_count_max: 9999,
  max_actions_min: 1, max_actions_max: 9999,
  redo_window_minutes_min: 1, redo_window_minutes_max: 1440,
} as const;

export interface RedoEntrySectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface RedoEntryClaim {
  enabled: boolean;
  show_redo: boolean;
  redo_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: RedoEntrySectionEntry[];
  redoable_count: number;
  redone_count: number;
  action_count: number;
  single_redo_count: number;
  batch_redo_count: number;
  expired_redo_count: number;
  max_actions: number;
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
  redo_all_opened: boolean;
  confirmation_required: boolean;
  requires_prior_undo: boolean;
  new_action_clears_redo: boolean;
  undo_opened: boolean;
  redo_opened: boolean;
  redo_window_minutes: number;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface RedoEntryVerdict {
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
  "enabled", "show_redo", "redo_active", "tier", "billing_cycle",
  "sections", "redoable_count", "redone_count",
  "action_count", "single_redo_count", "batch_redo_count",
  "expired_redo_count",
  "max_actions", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "permanent_delete_opened", "redo_all_opened",
  "confirmation_required", "requires_prior_undo",
  "new_action_clears_redo", "undo_opened", "redo_opened",
  "redo_window_minutes",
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

/** 严格校验重做声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_redo/redo_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 重做总览恒
 *  可见、重做记录恒灰锁 (重做未开通不冒充已有记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(可重做数,999); 可重做+已重做恒等于操作数且
 *  单条重做+批量重做恒等于已重做数, 未启用计数恒 0;
 *  操作数不超 max_actions; period/days 与
 *  warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/permanent-delete/
 *  undo/redo/redo-all/外部发送恒严格 false, 未建仓时全部
 *  计数恒 0 且不许启用重做; columns 整数 1..4;
 *  冒充数拒; facade/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateRedoEntryClaim(
  input: unknown,
): RedoEntryVerdict {
  const defects: string[] = [];
  const done = (): RedoEntryVerdict => ({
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
  for (const k of ["enabled", "show_redo", "redo_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(REDO_ENTRY_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(REDO_ENTRY_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "redo-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
    ["confirmation_required", "confirmation-required-denied"],
    ["requires_prior_undo", "requires-prior-undo-denied"],
    ["new_action_clears_redo", "new-action-clears-redo-denied"],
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
    ["redo_all_opened", "redo-all-opened-claimed"],
    ["undo_opened", "undo-opened-claimed"],
    ["redo_opened", "redo-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of [
    "redoable_count", "redone_count", "action_count",
    "single_redo_count", "batch_redo_count", "expired_redo_count",
  ]) {
    checkIntRange(rec, k,
      REDO_ENTRY_LIMITS.action_count_min,
      REDO_ENTRY_LIMITS.action_count_max, defects);
  }
  checkIntRange(rec, "max_actions",
    REDO_ENTRY_LIMITS.max_actions_min,
    REDO_ENTRY_LIMITS.max_actions_max, defects);
  checkIntRange(rec, "retention_days",
    REDO_ENTRY_LIMITS.retention_days_min,
    REDO_ENTRY_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "redo_window_minutes",
    REDO_ENTRY_LIMITS.redo_window_minutes_min,
    REDO_ENTRY_LIMITS.redo_window_minutes_max, defects);
  checkIntRange(rec, "period_days",
    REDO_ENTRY_LIMITS.period_days_min,
    REDO_ENTRY_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    REDO_ENTRY_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      REDO_ENTRY_LIMITS.threshold_pct_min,
      REDO_ENTRY_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    REDO_ENTRY_LIMITS.columns_min,
    REDO_ENTRY_LIMITS.columns_max, defects);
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
  if (isFiniteNumber(rec.redoable_count) &&
      isFiniteNumber(rec.redone_count) &&
      isFiniteNumber(rec.action_count) &&
      rec.redoable_count + rec.redone_count !==
        rec.action_count) {
    defects.push("action-counts-mismatch");
  }
  if (isFiniteNumber(rec.single_redo_count) &&
      isFiniteNumber(rec.batch_redo_count) &&
      isFiniteNumber(rec.redoable_count) &&
      rec.single_redo_count + rec.batch_redo_count !==
        rec.redone_count) {
    defects.push("redo-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.expired_redo_count) &&
      isFiniteNumber(rec.action_count) &&
      rec.expired_redo_count > rec.action_count) {
    defects.push("expired-redo-exceeds-actions");
  }
  if (isFiniteNumber(rec.action_count) &&
      isFiniteNumber(rec.max_actions) &&
      rec.action_count > rec.max_actions) {
    defects.push("actions-exceed-max");
  }
  if (rec.redo_active === true) {
    if (isFiniteNumber(rec.action_count) &&
        rec.action_count === 0) {
      defects.push("active-without-actions");
    }
  }
  const countKeys = [
    "redoable_count", "redone_count", "action_count",
    "single_redo_count", "batch_redo_count", "expired_redo_count",
  ];
  if (rec.redo_active === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("action-counts-without-active");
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
    if (rec.redo_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== REDO_ENTRY_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = REDO_ENTRY_SECTION_IDS[i];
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
            e.label_zh !== REDO_ENTRY_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "overview" && e.available === false) {
          defects.push("overview-entry-hidden");
        }
        if (wantId === "history" && e.available === true) {
          defects.push("history-entry-opened-claimed");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < REDO_ENTRY_LIMITS.badge_count_min ||
              v > REDO_ENTRY_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.redoable_count) &&
              v !== Math.min(rec.redoable_count,
                REDO_ENTRY_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 免费档月付重做总览可见, 单条/全部/
 *  记录灰置待真建仓点头, 全部计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 保留期 90 天未启用, 操作上限 999. */
export function currentRedoEntryClaim(): RedoEntryClaim {
  return {
    enabled: true,
    show_redo: true,
    redo_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: REDO_ENTRY_SECTION_IDS.map((id) => ({
      id,
      label_zh: REDO_ENTRY_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    redoable_count: 0,
    redone_count: 0,
    action_count: 0,
    single_redo_count: 0,
    batch_redo_count: 0,
    expired_redo_count: 0,
    max_actions: 999,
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
    redo_all_opened: false,
    confirmation_required: true,
    requires_prior_undo: true,
    new_action_clears_redo: true,
    undo_opened: false,
    redo_opened: false,
    redo_window_minutes: 5,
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

/** 重做布局: 合法且 enabled/show_redo 时按列切分
 *  可用节 id 行; 不合法/disabled/藏重做返回空数组. */
export function redoEntryLayout(claim: unknown): string[][] {
  if (!validateRedoEntryClaim(claim).ok) return [];
  const c = claim as RedoEntryClaim;
  if (!c.enabled || !c.show_redo) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 已重做百分比: 合法启用且重做启用、消息数 >0 才出
 *  已重做占操作 0..100 整数; 未启用/非法/disabled 返 null. */
export function redoEntryEnabledPct(claim: unknown): number | null {
  if (!validateRedoEntryClaim(claim).ok) return null;
  const c = claim as RedoEntryClaim;
  if (!c.enabled || !c.redo_active ||
      c.action_count <= 0) return null;
  return Math.round(
    (c.redone_count / c.action_count) * 100);
}

/** 重做摘要: 合法启用才出档位/周期/可重做串, 非法空串. */
export function redoEntrySummary(claim: unknown): string {
  if (!validateRedoEntryClaim(claim).ok) return "";
  const c = claim as RedoEntryClaim;
  if (!c.enabled) return "";
  const state = c.redo_active
    ? `${c.redoable_count}条可重做`
    : "暂无可重做操作 · 真建仓待点头";
  return `重做 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · 重做窗口${c.redo_window_minutes}分钟 · 保留期${c.retention_days}天 · 须先撤销才可重做 · 新操作清空重做栈 · 外部发送未开通 · 重做未开通 · 不自动扣费`;
}

/** 规划重做: opts 精确键集严格校验 (camelCase 合法,
 *  同形字键仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitRedoEntry(opts: {
  tier?: string; billingCycle?: string; showRedoEntry?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showRedoEntry", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showRedoEntry", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: RedoEntryClaim = {
    ...currentRedoEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showRedoEntry !== undefined
      ? { show_redo: opts.showRedoEntry } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateRedoEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: redoEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? redoEntrySummary(claim)
      : "重做静止（减少动态）",
  };
}
