// Cockpit unread entry core — 未读入口 + 严格校验 (James
// 2026-12-23 四档定版: 价格与所有数值灵活配置不写死;
// 会员在支付系统内衍生, 套餐只连驾驶舱; 用户仓全
// Cloudflare, 注册自动免费仓、付费自动升级, 真建仓等
// James 点头; 到期/退费/超限先降级不删; 超额计费/
// 自动扣费/外部发送/全部已读未开通).
// 与 inbox-entry 分工: 那核管收件箱入口面, 本核管未读面
// (未读总览、系统未读、团队未读与未读记录灰锁).
// Pure logic, no bindings, no real metering/billing.
// Facade NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance. Not deployed.
export const UNREAD_ENTRY_SECTION_IDS = [
  "overview", "system", "team", "history",
] as const;
export type UnreadEntrySectionId = (typeof UNREAD_ENTRY_SECTION_IDS)[number];

export const UNREAD_ENTRY_SECTION_LABELS_ZH:
  Record<UnreadEntrySectionId, string> = {
  "overview": "未读总览",
  "system": "系统未读",
  "team": "团队未读",
  "history": "未读记录",
};

export const UNREAD_ENTRY_TIERS = [
  "free", "entry", "mid", "high",
] as const;
export type UnreadEntryTier = (typeof UNREAD_ENTRY_TIERS)[number];

export const UNREAD_ENTRY_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export type UnreadEntryBillingCycle =
  (typeof UNREAD_ENTRY_BILLING_CYCLES)[number];

export const UNREAD_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  period_days_min: 1, period_days_max: 366,
  threshold_pct_min: 50, threshold_pct_max: 100,
  retention_days_min: 1, retention_days_max: 365,
  message_count_min: 0, message_count_max: 9999,
  max_messages_min: 1, max_messages_max: 9999,
} as const;

export interface UnreadEntrySectionEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface UnreadEntryClaim {
  enabled: boolean;
  show_unread: boolean;
  unread_active: boolean;
  tier: string;
  billing_cycle: string;
  sections: UnreadEntrySectionEntry[];
  unread_message_count: number;
  read_message_count: number;
  message_count: number;
  system_unread_count: number;
  team_unread_count: number;
  max_messages: number;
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
  unread_delivery_opened: boolean;
  mark_all_read_opened: boolean;
  email_sending_opened: boolean;
  sms_sending_opened: boolean;
  push_sending_opened: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface UnreadEntryVerdict {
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
  "enabled", "show_unread", "unread_active", "tier", "billing_cycle",
  "sections", "unread_message_count", "read_message_count",
  "message_count", "system_unread_count", "team_unread_count",
  "max_messages", "retention_days",
  "period_days", "days_remaining",
  "warning_threshold_pct", "critical_threshold_pct",
  "configurable", "membership_in_payment", "payment_opened",
  "warehouse_created", "real_creation_requires_james_nod",
  "downgrade_after_grace", "immediate_downgrade",
  "data_retained_in_grace", "delete_on_over_limit",
  "overage_billing_opened", "auto_charge",
  "unread_delivery_opened", "mark_all_read_opened",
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

/** 严格校验未读声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角/Symbol 伪装键一律拒,
 *  条目级同严); enabled/show_unread/unread_active 严格
 *  boolean; tier 四档、billing_cycle 四周期白名单大小写
 *  敏感; sections 恰四节顺序/中文标签钉死, 未读总览恒
 *  可见、未读记录恒灰锁 (未读投递未开通不冒充已有记录),
 *  badge_count 整数 0..999 且总览徽章恒等于
 *  min(未读数,999); 未读+已读恒等于消息数且
 *  系统未读+团队未读恒等于未读数, 未启用计数恒 0;
 *  消息数不超 max_messages; period/days 与
 *  warning<critical 对版; configurable/membership/
 *  james-nod/downgrade-after/data-retained 恒严格 true;
 *  payment/warehouse/immediate-downgrade/delete/
 *  overage-billing/auto-charge/unread-delivery/
 *  mark-all-read/外部发送恒严格 false, 未建仓时全部
 *  计数恒 0 且不许启用未读; columns 整数 1..4;
 *  冒充数拒; facade/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateUnreadEntryClaim(
  input: unknown,
): UnreadEntryVerdict {
  const defects: string[] = [];
  const done = (): UnreadEntryVerdict => ({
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
  for (const k of ["enabled", "show_unread", "unread_active"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("tier" in rec &&
      !(UNREAD_ENTRY_TIERS as readonly unknown[]).includes(rec.tier)) {
    defects.push("tier-not-whitelisted");
  }
  if ("billing_cycle" in rec &&
      !(UNREAD_ENTRY_BILLING_CYCLES as readonly unknown[])
        .includes(rec.billing_cycle)) {
    defects.push("billing-cycle-not-whitelisted");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["configurable", "unread-values-hardcoded"],
    ["membership_in_payment", "membership-outside-payment"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["downgrade_after_grace", "downgrade-after-grace-denied"],
    ["data_retained_in_grace", "data-retained-in-grace-denied"],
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
    ["unread_delivery_opened", "unread-delivery-opened-claimed"],
    ["mark_all_read_opened", "mark-all-read-opened-claimed"],
    ["email_sending_opened", "email-sending-opened-claimed"],
    ["sms_sending_opened", "sms-sending-opened-claimed"],
    ["push_sending_opened", "push-sending-opened-claimed"],
  ];
  for (const [k, defect] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(defect);
  }
  for (const k of [
    "unread_message_count", "read_message_count", "message_count",
    "system_unread_count", "team_unread_count",
  ]) {
    checkIntRange(rec, k,
      UNREAD_ENTRY_LIMITS.message_count_min,
      UNREAD_ENTRY_LIMITS.message_count_max, defects);
  }
  checkIntRange(rec, "max_messages",
    UNREAD_ENTRY_LIMITS.max_messages_min,
    UNREAD_ENTRY_LIMITS.max_messages_max, defects);
  checkIntRange(rec, "retention_days",
    UNREAD_ENTRY_LIMITS.retention_days_min,
    UNREAD_ENTRY_LIMITS.retention_days_max, defects);
  checkIntRange(rec, "period_days",
    UNREAD_ENTRY_LIMITS.period_days_min,
    UNREAD_ENTRY_LIMITS.period_days_max, defects);
  checkIntRange(rec, "days_remaining", 0,
    UNREAD_ENTRY_LIMITS.period_days_max, defects);
  for (const k of ["warning_threshold_pct", "critical_threshold_pct"]) {
    checkIntRange(rec, k,
      UNREAD_ENTRY_LIMITS.threshold_pct_min,
      UNREAD_ENTRY_LIMITS.threshold_pct_max, defects);
  }
  checkIntRange(rec, "columns",
    UNREAD_ENTRY_LIMITS.columns_min,
    UNREAD_ENTRY_LIMITS.columns_max, defects);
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
  if (isFiniteNumber(rec.unread_message_count) &&
      isFiniteNumber(rec.read_message_count) &&
      isFiniteNumber(rec.message_count) &&
      rec.unread_message_count + rec.read_message_count !==
        rec.message_count) {
    defects.push("message-counts-mismatch");
  }
  if (isFiniteNumber(rec.system_unread_count) &&
      isFiniteNumber(rec.team_unread_count) &&
      isFiniteNumber(rec.unread_message_count) &&
      rec.system_unread_count + rec.team_unread_count !==
        rec.unread_message_count) {
    defects.push("unread-kind-counts-mismatch");
  }
  if (isFiniteNumber(rec.message_count) &&
      isFiniteNumber(rec.max_messages) &&
      rec.message_count > rec.max_messages) {
    defects.push("messages-exceed-max");
  }
  if (rec.unread_active === true) {
    if (isFiniteNumber(rec.message_count) &&
        rec.message_count === 0) {
      defects.push("active-without-messages");
    }
  }
  const countKeys = [
    "unread_message_count", "read_message_count", "message_count",
    "system_unread_count", "team_unread_count",
  ];
  if (rec.unread_active === false) {
    for (const k of countKeys) {
      if (isFiniteNumber(rec[k]) && rec[k] !== 0) {
        defects.push("message-counts-without-active");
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
    if (rec.unread_active === true) {
      defects.push("active-before-creation");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== UNREAD_ENTRY_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = UNREAD_ENTRY_SECTION_IDS[i];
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
            e.label_zh !== UNREAD_ENTRY_SECTION_LABELS_ZH[wantId]) {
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
              v < UNREAD_ENTRY_LIMITS.badge_count_min ||
              v > UNREAD_ENTRY_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          } else if (wantId === "overview" &&
              isFiniteNumber(rec.unread_message_count) &&
              v !== Math.min(rec.unread_message_count,
                UNREAD_ENTRY_LIMITS.badge_count_max)) {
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

/** 当前默认声明: 免费档月付未读总览可见, 系统/团队/
 *  记录灰置待真建仓点头, 全部计数恒 0 示例不冒充真数,
 *  预警 80% 危急 95%, 保留期 90 天未启用, 消息上限 999. */
export function currentUnreadEntryClaim(): UnreadEntryClaim {
  return {
    enabled: true,
    show_unread: true,
    unread_active: false,
    tier: "free",
    billing_cycle: "monthly",
    sections: UNREAD_ENTRY_SECTION_IDS.map((id) => ({
      id,
      label_zh: UNREAD_ENTRY_SECTION_LABELS_ZH[id],
      available: id === "overview",
      badge_count: 0,
    })),
    unread_message_count: 0,
    read_message_count: 0,
    message_count: 0,
    system_unread_count: 0,
    team_unread_count: 0,
    max_messages: 999,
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
    unread_delivery_opened: false,
    mark_all_read_opened: false,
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

/** 未读布局: 合法且 enabled/show_unread 时按列切分
 *  可用节 id 行; 不合法/disabled/藏未读返回空数组. */
export function unreadEntryLayout(claim: unknown): string[][] {
  if (!validateUnreadEntryClaim(claim).ok) return [];
  const c = claim as UnreadEntryClaim;
  if (!c.enabled || !c.show_unread) return [];
  const usable = c.sections.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 未读百分比: 合法启用且未读启用、消息数 >0 才出
 *  未读占消息 0..100 整数; 未启用/非法/disabled 返 null. */
export function unreadEntryEnabledPct(claim: unknown): number | null {
  if (!validateUnreadEntryClaim(claim).ok) return null;
  const c = claim as UnreadEntryClaim;
  if (!c.enabled || !c.unread_active ||
      c.message_count <= 0) return null;
  return Math.round(
    (c.unread_message_count / c.message_count) * 100);
}

/** 未读摘要: 合法启用才出档位/周期/未读串, 非法空串. */
export function unreadEntrySummary(claim: unknown): string {
  if (!validateUnreadEntryClaim(claim).ok) return "";
  const c = claim as UnreadEntryClaim;
  if (!c.enabled) return "";
  const state = c.unread_active
    ? `${c.unread_message_count}条未读消息`
    : "暂无未读消息 · 真建仓待点头";
  return `未读入口 · ${c.tier}档 · ${c.billing_cycle} · ${state}` +
    ` · 保留期${c.retention_days}天 · 外部发送未开通 · 未读投递未开通 · 不自动扣费`;
}

/** 规划未读入口: opts 精确键集严格校验 (camelCase 合法,
 *  同形字键仍挡), reducedMotion 关面. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitUnreadEntry(opts: {
  tier?: string; billingCycle?: string; showUnread?: boolean;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "tier", "billingCycle", "showUnread", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  for (const k of ["showUnread", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: UnreadEntryClaim = {
    ...currentUnreadEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.showUnread !== undefined
      ? { show_unread: opts.showUnread } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateUnreadEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: unreadEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? unreadEntrySummary(claim)
      : "未读入口静止（减少动态）",
  };
}
