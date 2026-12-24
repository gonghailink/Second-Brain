// Cockpit undo-entry core — 撤销入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/撤销/撤销未开通).
// 与 mark-all-read 分工: 那核管一键全部已读, 本核管撤销动作面
// (撤销总览、单条撤销、批量撤销与撤销记录灰锁, 须确认, 窗口限时).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const UNDO_ENTRY_SECTION_IDS = [
  "overview", "single", "batch", "history",
] as const;
export type UndoEntrySectionId = (typeof UNDO_ENTRY_SECTION_IDS)[number];

export const UNDO_ENTRY_SECTION_LABELS_ZH:
  Record<UndoEntrySectionId, string> = {
  "overview": "撤销总览",
  "single": "单条撤销",
  "batch": "批量撤销",
  "history": "撤销记录",
};

export const UNDO_ENTRY_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type UndoEntryTier = (typeof UNDO_ENTRY_TIERS)[number];

export const UNDO_ENTRY_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type UndoEntryBillingCycle =
  (typeof UNDO_ENTRY_BILLING_CYCLES)[number];

export const UNDO_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  action_count_min: 0, action_count_max: 9999,
  max_actions_min: 1, max_actions_max: 9999,
  undo_window_minutes_min: 1, undo_window_minutes_max: 1440,
} as const;

export interface UndoEntrySectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface UndoEntryClaim {
  enabled: boolean;
  show_undo: boolean;
  undo_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: UndoEntrySectionEntry[];
  undoable_count: number;
  undone_count: number;
  action_count: number;
  single_undo_count: number;
  batch_undo_count: number;
  expired_undo_count: number;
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
  undo_all_opened: boolean;
  confirmation_required: boolean;
  undo_opened: boolean;
  redo_opened: boolean;
  undo_window_minutes: number;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface UndoEntryVerdict {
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
  "enabled", "show_undo", "undo_active", "tier", "billing_cycle",
  "sections", "undoable_count", "undone_count",
  "action_count", "single_undo_count", "batch_undo_count",
  "expired_undo_count",
  "max_actions", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "permanent_delete_opened", "undo_all_opened",
  "confirmation_required", "undo_opened", "redo_opened",
  "undo_window_minutes",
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

/** 严格校验撤销声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_undo/undo_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 撤销总览恒
 *  可见、撤销记录恒灰锁 (撤销未开通不冒充已有记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(未读数,999); 未读+已读恒等于消息数且
 *  单条撤销+批量撤销恒等于已标记数且已标记不超已读数, 未启用计数恒 0;
 *  消息数不超 max_actions; period/days 与
 *  warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/permanent-delete/
 *  undo/undo-all/redo/外部发送恒严格 false, 未建仓时全部
 *  计数恒 0 且不许启用撤销; columns 整数 1..4;
 *  冒充数拒; facade/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateUndoEntryClaim(
  input: unknown,
): UndoEntryVerdict {
  const defects: string[] = [];
  const done = (): UndoEntryVerdict => ({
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
  for (const k of ["enabled", "show_undo", "undo_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(UNDO_ENTRY_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(UNDO_ENTRY_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "undo-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
    ["confirmation_required", "confirmation-required-denied"],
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
    ["undo_all_opened", "undo-all-opened-claimed"],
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
    "undoable_count", "undone_count", "action_count",
    "single_undo_count", "batch_undo_count", "expired_undo_count",
  ]) {
    checkIntRange(rec, k,
      UNDO_ENTRY_LIMITS.action_count_min,
      UNDO_ENTRY_LIMITS.action_count_max, defects);
  }
  checkIntRange(rec, "max_actions",
    UNDO_ENTRY_LIMITS.max_actions_min,
    UNDO_ENTRY_LIMITS.max_actions_max, defects);
  checkIntRange(rec, "retention_days",
    UNDO_ENTRY_LIMITS.retention_days_min,
    UNDO_ENTRY_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "undo_window_minutes",
    UNDO_ENTRY_LIMITS.undo_window_minutes_min,
    UNDO_ENTRY_LIMITS.undo_window_minutes_max, defects);
  checkIntRange(rec, "period_days",
    UNDO_ENTRY_LIMITS.period_days_min,
    UNDO_ENTRY_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    UNDO_ENTRY_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      UNDO_ENTRY_LIMITS.threshold_pct_min,
      UNDO_ENTRY_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    UNDO_ENTRY_LIMITS.columns_min,
    UNDO_ENTRY_LIMITS.columns_max, defects);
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
  if (isFiniteNumber(rec.undoable_count) &&
      isFiniteNumber(rec.undone_count) &&
      isFiniteNumber(rec.action_count) &&
      rec.undoable_count + rec.undone_count !==
        rec.action_count) {
    defects.push("action-counts-mismatch");
  }
  if (isFiniteNumber(rec.single_undo_count) &&
      isFiniteNumber(rec.batch_undo_count) &&
      isFiniteNumber(rec.undoable_count) &&
      rec.single_undo_count + rec.batch_undo_count !==
        rec.undone_count) {
    defects.push("undo-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.expired_undo_count) &&
      isFiniteNumber(rec.action_count) &&
      rec.expired_undo_count > rec.action_count) {
    defects.push("expired-undo-exceeds-actions");
  }
  if (isFiniteNumber(rec.action_count) &&
      isFiniteNumber(rec.max_actions) &&
      rec.action_count > rec.max_actions) {
    defects.push("actions-exceed-max");
  }
  if (rec.undo_active === true) {
    if (isFiniteNumber(rec.action_count) &&
        rec.action_count === 0) {
      defects.push("active-without-actions");
    }
  }
  const countKeys = [
    "undoable_count", "undone_count", "action_count",
    "single_undo_count", "batch_undo_count", "expired_undo_count",
  ];
  if (rec.undo_active === false) {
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
    if (rec.undo_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== UNDO_ENTRY_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = UNDO_ENTRY_SECTION_IDS[i];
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
            e.label_zh !== UNDO_ENTRY_SECTION_LABELS_ZH[wantId]) {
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
              v < UNDO_ENTRY_LIMITS.badge_count_min ||
              v > UNDO_ENTRY_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.undoable_count) &&
              v !== Math.min(rec.undoable_count,
                UNDO_ENTRY_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 免费档月付撤销总览可见, 单条/全部/
 *  记录灰置待真建仓点头, 全部计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 保留期 90 天未启用, 消息上限 999. */
export function currentUndoEntryClaim(): UndoEntryClaim {
  return {
    enabled: true,
    show_undo: true,
    undo_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: UNDO_ENTRY_SECTION_IDS.map((id) => ({
      id,
      label_zh: UNDO_ENTRY_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    undoable_count: 0,
    undone_count: 0,
    action_count: 0,
    single_undo_count: 0,
    batch_undo_count: 0,
    expired_undo_count: 0,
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
    undo_all_opened: false,
    confirmation_required: true,
    undo_opened: false,
    redo_opened: false,
    undo_window_minutes: 5,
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

/** 撤销布局: 合法且 enabled/show_undo 时按列切分
 *  可用节 id 行; 不合法/disabled/藏撤销返回空数组. */
export function undoEntryLayout(claim: unknown): string[][] {
  if (!validateUndoEntryClaim(claim).ok) return [];
  const c = claim as UndoEntryClaim;
  if (!c.enabled || !c.show_undo) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 已读百分比: 合法启用且撤销启用、消息数 >0 才出
 *  已读占消息 0..100 整数; 未启用/非法/disabled 返 null. */
export function undoEntryEnabledPct(claim: unknown): number | null {
  if (!validateUndoEntryClaim(claim).ok) return null;
  const c = claim as UndoEntryClaim;
  if (!c.enabled || !c.undo_active ||
      c.action_count <= 0) return null;
  return Math.round(
    (c.undone_count / c.action_count) * 100);
}

/** 撤销摘要: 合法启用才出档位/周期/未读串, 非法空串. */
export function undoEntrySummary(claim: unknown): string {
  if (!validateUndoEntryClaim(claim).ok) return "";
  const c = claim as UndoEntryClaim;
  if (!c.enabled) return "";
  const state = c.undo_active
    ? `${c.undoable_count}条可撤销`
    : "暂无可撤销操作 · 真建仓待点头";
  return `撤销 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · 撤销窗口${c.undo_window_minutes}分钟 · 保留期${c.retention_days}天 · 外部发送未开通 · 撤销未开通 · 不自动扣费`;
}

/** 规划撤销: opts 精确键集严格校验 (camelCase 合法,
 *  同形字键仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitUndoEntry(opts: {
  tier?: string; billingCycle?: string; showUndoEntry?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showUndoEntry", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showUndoEntry", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: UndoEntryClaim = {
    ...currentUndoEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showUndoEntry !== undefined
      ? { show_undo: opts.showUndoEntry } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateUndoEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: undoEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? undoEntrySummary(claim)
      : "撤销静止（减少动态）",
  };
}
