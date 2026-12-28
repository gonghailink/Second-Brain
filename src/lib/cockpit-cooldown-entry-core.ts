// Cockpit cooldown-entry core — 冷却入口层 + 严格校验
// (James 2026-12-23: 会员在支付系统内衍生、只卖数据不卖军师、
// 价格数值不写死; price=null 未定价未开卖, 收款开通等
// James 点头; 退出后冷却期须明示且不作惩罚延长/
// 非一揽子/默认关/不自动绕过冷却/冷却不罚不暗黑阻拦/
// 退出不删账号不删仓数据保留).
// Pure logic, no real cooldown-entry/notice/aggregate/payment.
// 与 cooldown-entry 分工: 那核管冷却入口面, 本核管退出后冷却期面.
// Facade NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false. Not deployed.
export const COOLDOWN_ENTRY_SECTION_IDS = [
  "cooldown-overview", "cooldown-notice", "cooldown-aggregate",
  "confirm-cooldown",
] as const;
export type CooldownEntrySectionId = (typeof COOLDOWN_ENTRY_SECTION_IDS)[number];
export const COOLDOWN_ENTRY_SECTION_LABELS_ZH: Record<CooldownEntrySectionId, string> = {
  "cooldown-overview": "冷却总览",
  "cooldown-notice": "提醒冷却",
  "cooldown-aggregate": "聚合冷却",
  "confirm-cooldown": "确认冷却",
};
export const COOLDOWN_ENTRY_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const COOLDOWN_ENTRY_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const COOLDOWN_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 9999,
  cooldown_remaining_days_min: 0, cooldown_remaining_days_max: 90,
  cooldown_total_days_min: 0, cooldown_total_days_max: 90,
  grace_days_min: 0, grace_days_max: 30,
  columns_min: 1, columns_max: 4,
} as const;
export interface CooldownEntrySectionEntry {
  id: string; label_zh: string; badge_count: number; available: boolean;
}
export interface CooldownEntryClaim {
  enabled: boolean; active_section: string;
  sections: CooldownEntrySectionEntry[];
  selected_tier: string; billing_cycle: string;
  cooldown_count: number; notice_cooldown_count: number;
  aggregate_cooldown_count: number;
  pending_cooldown_count: number; completed_cooldown_count: number;
  cooldown_remaining_days: number; cooldown_total_days: number;
  grace_days: number; recovery_window_days: number;
  membership_in_payment: boolean; configurable: boolean;
  cooldown_visible: boolean; consent_revocable: boolean;
  fresh_consent_required: boolean; no_penalty_extension: boolean;
  no_dark_pattern: boolean; explicit_opt_in: boolean;
  default_off: boolean; export_offered: boolean;
  settings_opened: boolean; settings_saved: boolean;
  settings_applied: boolean;
  cooldown_opened: boolean; cooldown_applied: boolean;
  notice_cooldown_applied: boolean; aggregate_cooldown_applied: boolean;
  external_cooldown_sent: boolean; email_cooldown_sent: boolean;
  sms_cooldown_sent: boolean; push_cooldown_sent: boolean;
  sharing_opened: boolean; aggregate_collection_opened: boolean;
  blanket_consent: boolean; raw_data_sold: boolean;
  raw_data_screened: boolean; admin_sees_raw: boolean;
  cooldown_bypass_enabled: boolean;
  cooldown_extended_as_penalty: boolean;
  inapp_delivery_opened: boolean;
  checkout_open: boolean; payment_opened: boolean;
  auto_renew: boolean; card_details_in_chat: boolean;
  columns: number; facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null; sellable: 0;
}
export interface CooldownEntryVerdict {
  ok: boolean; facade_ready: false; defects: string[]; sellable: 0;
}
const FOLD: Record<string, string> = {
  "а": "a", "с": "c", "е": "e", "о": "o", "р": "p", "х": "x",
  "у": "y", "і": "i", "ј": "j", "ѕ": "s", "т": "t", "ԁ": "d",
};
function foldKey(k: string): string {
  let out = "";
  for (const ch of k.normalize("NFKC")) {
    if (ch === "​" || ch === "‌" || ch === "‍" || ch === "﻿") continue;
    out += FOLD[ch] ?? FOLD[ch.toLowerCase()] ?? ch;
  }
  return out.toLowerCase();
}
const ALLOWED_KEYS = new Set([
  "enabled", "active_section", "sections", "selected_tier",
  "billing_cycle", "cooldown_count", "notice_cooldown_count",
  "aggregate_cooldown_count",
  "pending_cooldown_count", "completed_cooldown_count",
  "cooldown_remaining_days", "cooldown_total_days", "grace_days",
  "recovery_window_days",
  "membership_in_payment", "configurable",
  "cooldown_visible", "consent_revocable",
  "fresh_consent_required", "no_penalty_extension",
  "no_dark_pattern", "explicit_opt_in",
  "default_off", "export_offered",
  "settings_opened", "settings_saved", "settings_applied",
  "cooldown_opened", "cooldown_applied", "notice_cooldown_applied",
  "aggregate_cooldown_applied", "external_cooldown_sent",
  "email_cooldown_sent", "sms_cooldown_sent", "push_cooldown_sent",
  "sharing_opened", "aggregate_collection_opened",
  "blanket_consent", "raw_data_sold", "raw_data_screened",
  "admin_sees_raw", "cooldown_bypass_enabled",
  "cooldown_extended_as_penalty", "inapp_delivery_opened",
  "checkout_open", "payment_opened", "auto_renew",
  "card_details_in_chat",
  "columns", "facade_ready", "accepted", "purchasable", "price", "sellable",
]);
const ENTRY_KEYS = new Set(["id", "label_zh", "badge_count", "available"]);
function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}
function checkKeys(
  rec: Record<string, unknown>, allowed: Set<string>,
  defects: string[], prefix: string,
): void {
  const seen = new Set<string>();
  if (Object.getOwnPropertySymbols(rec).length > 0) {
    defects.push(`${prefix}symbol-key`);
  }
  for (const k of Object.keys(rec)) {
    const folded = foldKey(k);
    if (k !== folded || !allowed.has(k)) defects.push(`${prefix}bad-key:${k}`);
    if (seen.has(folded)) defects.push(`${prefix}dup-key:${folded}`);
    seen.add(folded);
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing:${k}`);
  }
}
/** 严格校验冷却声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键/Symbol 一律拒, 条目级同严);
 *  enabled 严格 boolean; active_section 四节白名单且恒可用;
 *  sections 恰四项顺序/中文标签钉死, badge 整数 0..999,
 *  available 严格 boolean, 确认冷却恒不可用 (冷却未开通
 *  不冒充可确认/已生效); selected_tier 四档;
 *  billing_cycle 四周期; cooldown/notice/aggregate/pending/
 *  completed 整数 0..9999 且 pending+completed 恒等于
 *  cooldown、notice/aggregate 不超 cooldown, 未开卖期
 *  五计数与 cooldown_total_days/cooldown_remaining_days/
 *  grace_days 恒 0 (没开通冒充已进入冷却/已完成/冷却总天数/冷却剩余/
 *  同意复核/宽限天数拒), 无冷却 active 恒冷却总览;
 *  recovery_window_days 恒 30;
 *  membership_in_payment/configurable/cooldown_visible/
 *  consent_revocable/fresh_consent_required/
 *  no_penalty_extension/no_dark_pattern/explicit_opt_in/
 *  default_off/export_offered 恒严格 true
 *  (冷却期明示可撤销同意、冷却后须重新明确同意不沿用旧同意、冷却不作惩罚延长不暗黑阻拦、
 *  明确 opt-in 默认关、导出先行);
 *  settings_opened/saved/applied/cooldown_opened/applied/
 *  notice/aggregate 已冷却与 external/email/sms/push 已发送/
 *  sharing/aggregate_collection 已开通/blanket_consent/
 *  raw_data_sold/screened/admin_sees_raw/绕过冷却/冷却惩罚延长/
 *  inapp_delivery_opened/checkout_open/payment_opened/
 *  auto_renew/card_details_in_chat 恒严格 false;
 *  columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateCooldownEntryClaim(input: unknown): CooldownEntryVerdict {
  const defects: string[] = [];
  const done = (): CooldownEntryVerdict => ({
    ok: defects.length === 0, facade_ready: false, defects, sellable: 0,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object"); return done();
  }
  const rec = input as Record<string, unknown>;
  checkKeys(rec, ALLOWED_KEYS, defects, "");
  if ("enabled" in rec && typeof rec.enabled !== "boolean") {
    defects.push("enabled-not-boolean");
  }
  const activeOk = "active_section" in rec &&
    (COOLDOWN_ENTRY_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(COOLDOWN_ENTRY_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(COOLDOWN_ENTRY_BILLING_CYCLES as readonly string[]).includes(
        rec.billing_cycle as string)) {
    defects.push("billing-cycle-not-allowed");
  }
  const zeroInt = (
    key: string, min: number, max: number, defectKey: string,
  ): number | undefined => {
    if (!(key in rec)) return undefined;
    const v = rec[key];
    if (!isFiniteNumber(v) || !Number.isInteger(v) || v < min || v > max) {
      defects.push(`${defectKey}-out-of-range`);
      return undefined;
    }
    if (v !== 0) defects.push(`cooldown-claimed-before-open:${key}`);
    return v;
  };
  const total = zeroInt("cooldown_count",
    COOLDOWN_ENTRY_LIMITS.count_min, COOLDOWN_ENTRY_LIMITS.count_max, "cooldown-count");
  const notice = zeroInt("notice_cooldown_count",
    COOLDOWN_ENTRY_LIMITS.count_min, COOLDOWN_ENTRY_LIMITS.count_max,
    "notice-cooldown-count");
  const aggregate = zeroInt("aggregate_cooldown_count",
    COOLDOWN_ENTRY_LIMITS.count_min, COOLDOWN_ENTRY_LIMITS.count_max,
    "aggregate-cooldown-count");
  const pending = zeroInt("pending_cooldown_count",
    COOLDOWN_ENTRY_LIMITS.count_min, COOLDOWN_ENTRY_LIMITS.count_max,
    "pending-cooldown-count");
  const completed = zeroInt("completed_cooldown_count",
    COOLDOWN_ENTRY_LIMITS.count_min, COOLDOWN_ENTRY_LIMITS.count_max,
    "completed-cooldown-count");
  if (total !== undefined && pending !== undefined &&
      completed !== undefined && pending + completed !== total) {
    defects.push("cooldown-counts-not-sum");
  }
  if (total !== undefined && notice !== undefined && notice > total) {
    defects.push("notice-cooldowns-exceed-total");
  }
  if (total !== undefined && aggregate !== undefined && aggregate > total) {
    defects.push("aggregate-cooldowns-exceed-total");
  }
  const cooldownRemaining = zeroInt("cooldown_remaining_days",
    COOLDOWN_ENTRY_LIMITS.cooldown_remaining_days_min,
    COOLDOWN_ENTRY_LIMITS.cooldown_remaining_days_max, "cooldown-remaining-days");
  const cooldownTotal = zeroInt("cooldown_total_days",
    COOLDOWN_ENTRY_LIMITS.cooldown_total_days_min,
    COOLDOWN_ENTRY_LIMITS.cooldown_total_days_max, "cooldown-total-days");
  if (cooldownRemaining !== undefined && cooldownTotal !== undefined &&
      cooldownRemaining > cooldownTotal) {
    defects.push("cooldown-remaining-exceeds-total");
  }
  zeroInt("grace_days", COOLDOWN_ENTRY_LIMITS.grace_days_min,
    COOLDOWN_ENTRY_LIMITS.grace_days_max, "grace-days");
  if ("recovery_window_days" in rec && rec.recovery_window_days !== 30) {
    defects.push("recovery-window-not-30");
  }
  if (total === 0 && activeOk &&
      rec.active_section !== "cooldown-overview") {
    defects.push("empty-cooldown-active-section");
  }
  const trueKeys: Array<[string, string]> = [
    ["membership_in_payment", "membership-not-in-payment"],
    ["configurable", "not-configurable"],
    ["cooldown_visible", "cooldown-not-visible"],
    ["consent_revocable", "consent-not-revocable"],
    ["fresh_consent_required", "fresh-consent-not-required"],
    ["no_penalty_extension", "penalty-extension-allowed"],
    ["no_dark_pattern", "dark-pattern-allowed"],
    ["explicit_opt_in", "not-explicit-opt-in"],
    ["default_off", "not-default-off"],
    ["export_offered", "export-not-offered"],
  ];
  for (const [key, defect] of trueKeys) {
    if (key in rec && rec[key] !== true) defects.push(defect);
  }
  const falseKeys: Array<[string, string]> = [
    ["settings_opened", "settings-claimed-opened"],
    ["settings_saved", "settings-claimed-saved"],
    ["settings_applied", "settings-claimed-applied"],
    ["cooldown_opened", "cooldown-claimed-opened"],
    ["cooldown_applied", "cooldown-claimed-applied"],
    ["notice_cooldown_applied", "notice-cooldown-claimed-applied"],
    ["aggregate_cooldown_applied", "aggregate-cooldown-claimed-applied"],
    ["external_cooldown_sent", "external-cooldown-claimed-sent"],
    ["email_cooldown_sent", "email-cooldown-claimed-sent"],
    ["sms_cooldown_sent", "sms-cooldown-claimed-sent"],
    ["push_cooldown_sent", "push-cooldown-claimed-sent"],
    ["sharing_opened", "sharing-claimed-opened"],
    ["aggregate_collection_opened", "aggregate-collection-claimed-opened"],
    ["blanket_consent", "blanket-consent-claimed"],
    ["raw_data_sold", "raw-data-claimed-sold"],
    ["raw_data_screened", "raw-data-claimed-screened"],
    ["admin_sees_raw", "admin-claimed-sees-raw"],
    ["cooldown_bypass_enabled", "cooldown-bypass-claimed-enabled"],
    ["cooldown_extended_as_penalty", "cooldown-penalty-extension-claimed"],
    ["inapp_delivery_opened", "inapp-delivery-claimed-opened"],
    ["checkout_open", "checkout-claimed-open"],
    ["payment_opened", "payment-claimed-opened"],
    ["auto_renew", "auto-renew-claimed"],
    ["card_details_in_chat", "card-details-in-chat-claimed"],
  ];
  for (const [key, defect] of falseKeys) {
    if (key in rec && rec[key] !== false) defects.push(defect);
  }
  if ("columns" in rec) {
    const v = rec.columns;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < COOLDOWN_ENTRY_LIMITS.columns_min ||
        v > COOLDOWN_ENTRY_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== COOLDOWN_ENTRY_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = COOLDOWN_ENTRY_SECTION_IDS[i];
        if (typeof entry !== "object" || entry === null ||
            Array.isArray(entry)) {
          defects.push(`entry-not-object:${i}`); return;
        }
        const e = entry as Record<string, unknown>;
        checkKeys(e, ENTRY_KEYS, defects, `entry${i}-`);
        if ("id" in e && e.id !== wantId) {
          defects.push(`entry-id-mismatch:${i}`);
        }
        if ("label_zh" in e &&
            e.label_zh !== COOLDOWN_ENTRY_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < COOLDOWN_ENTRY_LIMITS.badge_count_min ||
              v > COOLDOWN_ENTRY_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "confirm-cooldown" && e.available === true) {
          defects.push(`section-claimed-available:${wantId}`);
        }
        if (activeOk && wantId === rec.active_section &&
            e.available !== true) {
          defects.push("active-section-unavailable");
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
  if ("price" in rec && rec.price !== null) defects.push("price-claimed");
  if ("sellable" in rec && rec.sellable !== 0) {
    defects.push("sellable-claimed");
  }
  return done();
}
/** 当前默认声明: 总览/提醒/聚合可看、确认冷却灰置、
 *  免费档、年付、计数与延迟冷却宽限恒 0、恢复 30 天、两列. */
export function currentCooldownEntryClaim(): CooldownEntryClaim {
  return {
    enabled: true, active_section: "cooldown-overview",
    sections: COOLDOWN_ENTRY_SECTION_IDS.map((id) => ({
      id, label_zh: COOLDOWN_ENTRY_SECTION_LABELS_ZH[id], badge_count: 0,
      available: id !== "confirm-cooldown",
    })),
    selected_tier: "free", billing_cycle: "annual",
    cooldown_count: 0, notice_cooldown_count: 0,
    aggregate_cooldown_count: 0,
    pending_cooldown_count: 0, completed_cooldown_count: 0,
    cooldown_remaining_days: 0, cooldown_total_days: 0,
    grace_days: 0, recovery_window_days: 30,
    membership_in_payment: true, configurable: true,
    cooldown_visible: true, consent_revocable: true,
    fresh_consent_required: true, no_penalty_extension: true,
    no_dark_pattern: true, explicit_opt_in: true,
    default_off: true, export_offered: true,
    settings_opened: false, settings_saved: false,
    settings_applied: false,
    cooldown_opened: false, cooldown_applied: false,
    notice_cooldown_applied: false, aggregate_cooldown_applied: false,
    external_cooldown_sent: false, email_cooldown_sent: false,
    sms_cooldown_sent: false, push_cooldown_sent: false,
    sharing_opened: false, aggregate_collection_opened: false,
    blanket_consent: false, raw_data_sold: false,
    raw_data_screened: false, admin_sees_raw: false,
    cooldown_bypass_enabled: false,
    cooldown_extended_as_penalty: false,
    inapp_delivery_opened: false,
    checkout_open: false, payment_opened: false, auto_renew: false,
    card_details_in_chat: false, columns: 2,
    facade_ready: false, accepted: false, purchasable: false, price: null,
    sellable: 0,
  };
}
/** 布局: 合法启用只排可用节按列切分; 非法/disabled 空. */
export function cooldownEntryLayout(claim: unknown): string[][] {
  if (!validateCooldownEntryClaim(claim).ok) return [];
  const c = claim as CooldownEntryClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}
/** 摘要: 合法启用才出且明标未开卖, 无冷却明标暂无冷却记录. */
export function cooldownEntrySummary(claim: unknown): string {
  if (!validateCooldownEntryClaim(claim).ok) return "";
  const c = claim as CooldownEntryClaim;
  if (!c.enabled) return "";
  const total = c.cooldown_count === 0
    ? "暂无冷却记录" : `${c.cooldown_count}项冷却`;
  return `冷却 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${total} · 确认未开通冷却不作惩罚延长 · 未定价未开卖`;
}
/** 规划: opts 精确键集严格校验, reducedMotion 关面, 不抛错. */
export function planCockpitCooldownEntry(opts: {
  selectedTier?: string; billingCycle?: string;
  cooldownCount?: number; noticeCooldownCount?: number;
  aggregateCooldownCount?: number;
  pendingCooldownCount?: number; completedCooldownCount?: number;
  cooldownRemainingDays?: number; cooldownTotalDays?: number;
  graceDays?: number; recoveryWindowDays?: number;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null,
      sellable: 0 as const });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "selectedTier", "billingCycle", "cooldownCount", "noticeCooldownCount",
    "aggregateCooldownCount",
    "pendingCooldownCount", "completedCooldownCount", "cooldownRemainingDays",
    "cooldownTotalDays", "graceDays", "recoveryWindowDays",
    "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    return fail("symbol-key");
  }
  if (opts.reducedMotion !== undefined &&
      typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: CooldownEntryClaim = {
    ...currentCooldownEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.cooldownCount !== undefined
      ? { cooldown_count: opts.cooldownCount } : {}),
    ...(opts.noticeCooldownCount !== undefined
      ? { notice_cooldown_count: opts.noticeCooldownCount } : {}),
    ...(opts.aggregateCooldownCount !== undefined
      ? { aggregate_cooldown_count: opts.aggregateCooldownCount } : {}),
    ...(opts.pendingCooldownCount !== undefined
      ? { pending_cooldown_count: opts.pendingCooldownCount } : {}),
    ...(opts.completedCooldownCount !== undefined
      ? { completed_cooldown_count: opts.completedCooldownCount } : {}),
    ...(opts.cooldownRemainingDays !== undefined
      ? { cooldown_remaining_days: opts.cooldownRemainingDays } : {}),
    ...(opts.cooldownTotalDays !== undefined
      ? { cooldown_total_days: opts.cooldownTotalDays } : {}),
    ...(opts.graceDays !== undefined
      ? { grace_days: opts.graceDays } : {}),
    ...(opts.recoveryWindowDays !== undefined
      ? { recovery_window_days: opts.recoveryWindowDays } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateCooldownEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: cooldownEntryLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false, sellable: 0 as const,
    summary_zh: claim.enabled
      ? cooldownEntrySummary(claim) : "冷却静止（减少动态）",
  };
}
