// Cockpit opt-out core — 退出层 + 严格校验
// (James 2026-12-23: 会员在支付系统内衍生、只卖数据不卖军师、
// 价格数值不写死; price=null 未定价未开卖, 收款开通等
// James 点头; 同意默认关/明确 opt-in/非一揽子/随时可退出
// 立即生效/退出不罚不暗黑阻拦/退出不删账号不删仓).
// Pure logic, no real opt-out/notice/aggregate/payment.
// 与 quiet-hours 分工: 那核管静默时段面, 本核管退出动作面.
// Facade NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false. Not deployed.
export const OPT_OUT_SECTION_IDS = [
  "opt-out-overview", "opt-out-notice", "opt-out-aggregate",
  "confirm-opt-out",
] as const;
export type OptOutSectionId = (typeof OPT_OUT_SECTION_IDS)[number];
export const OPT_OUT_SECTION_LABELS_ZH: Record<OptOutSectionId, string> = {
  "opt-out-overview": "退出总览",
  "opt-out-notice": "退出提醒",
  "opt-out-aggregate": "退出聚合",
  "confirm-opt-out": "确认退出",
};
export const OPT_OUT_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const OPT_OUT_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const OPT_OUT_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 9999,
  effect_delay_days_min: 0, effect_delay_days_max: 30,
  rejoin_cooldown_days_min: 0, rejoin_cooldown_days_max: 90,
  grace_days_min: 0, grace_days_max: 30,
  columns_min: 1, columns_max: 4,
} as const;
export interface OptOutSectionEntry {
  id: string; label_zh: string; badge_count: number; available: boolean;
}
export interface OptOutClaim {
  enabled: boolean; active_section: string;
  sections: OptOutSectionEntry[];
  selected_tier: string; billing_cycle: string;
  opt_out_count: number; notice_opt_out_count: number;
  aggregate_opt_out_count: number;
  pending_opt_out_count: number; confirmed_opt_out_count: number;
  effect_delay_days: number; rejoin_cooldown_days: number;
  grace_days: number; recovery_window_days: number;
  membership_in_payment: boolean; configurable: boolean;
  opt_out_available: boolean; consent_revocable: boolean;
  withdrawal_immediate: boolean; no_penalty_on_opt_out: boolean;
  no_dark_pattern: boolean; explicit_opt_in: boolean;
  default_off: boolean; export_offered: boolean;
  settings_opened: boolean; settings_saved: boolean;
  settings_applied: boolean;
  opt_out_opened: boolean; opt_out_applied: boolean;
  notice_opt_out_applied: boolean; aggregate_opt_out_applied: boolean;
  external_opt_out_sent: boolean; email_opt_out_sent: boolean;
  sms_opt_out_sent: boolean; push_opt_out_sent: boolean;
  sharing_opened: boolean; aggregate_collection_opened: boolean;
  blanket_consent: boolean; raw_data_sold: boolean;
  raw_data_screened: boolean; admin_sees_raw: boolean;
  account_deleted_on_opt_out: boolean;
  warehouse_deleted_on_opt_out: boolean;
  inapp_delivery_opened: boolean;
  checkout_open: boolean; payment_opened: boolean;
  auto_renew: boolean; card_details_in_chat: boolean;
  columns: number; facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null;
}
export interface OptOutVerdict {
  ok: boolean; facade_ready: false; defects: string[];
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
  "billing_cycle", "opt_out_count", "notice_opt_out_count",
  "aggregate_opt_out_count",
  "pending_opt_out_count", "confirmed_opt_out_count",
  "effect_delay_days", "rejoin_cooldown_days", "grace_days",
  "recovery_window_days",
  "membership_in_payment", "configurable",
  "opt_out_available", "consent_revocable",
  "withdrawal_immediate", "no_penalty_on_opt_out",
  "no_dark_pattern", "explicit_opt_in",
  "default_off", "export_offered",
  "settings_opened", "settings_saved", "settings_applied",
  "opt_out_opened", "opt_out_applied", "notice_opt_out_applied",
  "aggregate_opt_out_applied", "external_opt_out_sent",
  "email_opt_out_sent", "sms_opt_out_sent", "push_opt_out_sent",
  "sharing_opened", "aggregate_collection_opened",
  "blanket_consent", "raw_data_sold", "raw_data_screened",
  "admin_sees_raw", "account_deleted_on_opt_out",
  "warehouse_deleted_on_opt_out", "inapp_delivery_opened",
  "checkout_open", "payment_opened", "auto_renew",
  "card_details_in_chat",
  "columns", "facade_ready", "accepted", "purchasable", "price",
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
/** 严格校验退出声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键/Symbol 一律拒, 条目级同严);
 *  enabled 严格 boolean; active_section 四节白名单且恒可用;
 *  sections 恰四项顺序/中文标签钉死, badge 整数 0..999,
 *  available 严格 boolean, 确认退出恒不可用 (退出未开通
 *  不冒充可确认/已生效); selected_tier 四档;
 *  billing_cycle 四周期; opt_out/notice/aggregate/pending/
 *  confirmed 整数 0..9999 且 pending+confirmed 恒等于
 *  opt_out、notice/aggregate 不超 opt_out, 未开卖期
 *  五计数与 effect_delay_days/rejoin_cooldown_days/
 *  grace_days 恒 0 (没开通冒充已退出/已确认/生效延迟/
 *  重新加入冷却/宽限天数拒), 无退出 active 恒退出总览;
 *  recovery_window_days 恒 30;
 *  membership_in_payment/configurable/opt_out_available/
 *  consent_revocable/withdrawal_immediate/
 *  no_penalty_on_opt_out/no_dark_pattern/explicit_opt_in/
 *  default_off/export_offered 恒严格 true
 *  (可退出可撤销同意、立即生效、退出不罚不暗黑阻拦、
 *  明确 opt-in 默认关、导出先行);
 *  settings_opened/saved/applied/opt_out_opened/applied/
 *  notice/aggregate 已退出与 external/email/sms/push 已发送/
 *  sharing/aggregate_collection 已开通/blanket_consent/
 *  raw_data_sold/screened/admin_sees_raw/退出删账号删仓/
 *  inapp_delivery_opened/checkout_open/payment_opened/
 *  auto_renew/card_details_in_chat 恒严格 false;
 *  columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed. */
export function validateOptOutClaim(input: unknown): OptOutVerdict {
  const defects: string[] = [];
  const done = (): OptOutVerdict => ({
    ok: defects.length === 0, facade_ready: false, defects,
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
    (OPT_OUT_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(OPT_OUT_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(OPT_OUT_BILLING_CYCLES as readonly string[]).includes(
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
    if (v !== 0) defects.push(`opt-out-claimed-before-open:${key}`);
    return v;
  };
  const total = zeroInt("opt_out_count",
    OPT_OUT_LIMITS.count_min, OPT_OUT_LIMITS.count_max, "opt-out-count");
  const notice = zeroInt("notice_opt_out_count",
    OPT_OUT_LIMITS.count_min, OPT_OUT_LIMITS.count_max,
    "notice-opt-out-count");
  const aggregate = zeroInt("aggregate_opt_out_count",
    OPT_OUT_LIMITS.count_min, OPT_OUT_LIMITS.count_max,
    "aggregate-opt-out-count");
  const pending = zeroInt("pending_opt_out_count",
    OPT_OUT_LIMITS.count_min, OPT_OUT_LIMITS.count_max,
    "pending-opt-out-count");
  const confirmed = zeroInt("confirmed_opt_out_count",
    OPT_OUT_LIMITS.count_min, OPT_OUT_LIMITS.count_max,
    "confirmed-opt-out-count");
  if (total !== undefined && pending !== undefined &&
      confirmed !== undefined && pending + confirmed !== total) {
    defects.push("opt-out-counts-not-sum");
  }
  if (total !== undefined && notice !== undefined && notice > total) {
    defects.push("notice-opt-outs-exceed-total");
  }
  if (total !== undefined && aggregate !== undefined && aggregate > total) {
    defects.push("aggregate-opt-outs-exceed-total");
  }
  zeroInt("effect_delay_days", OPT_OUT_LIMITS.effect_delay_days_min,
    OPT_OUT_LIMITS.effect_delay_days_max, "effect-delay-days");
  zeroInt("rejoin_cooldown_days", OPT_OUT_LIMITS.rejoin_cooldown_days_min,
    OPT_OUT_LIMITS.rejoin_cooldown_days_max, "rejoin-cooldown-days");
  zeroInt("grace_days", OPT_OUT_LIMITS.grace_days_min,
    OPT_OUT_LIMITS.grace_days_max, "grace-days");
  if ("recovery_window_days" in rec && rec.recovery_window_days !== 30) {
    defects.push("recovery-window-not-30");
  }
  if (total === 0 && activeOk &&
      rec.active_section !== "opt-out-overview") {
    defects.push("empty-opt-out-active-section");
  }
  const trueKeys: Array<[string, string]> = [
    ["membership_in_payment", "membership-not-in-payment"],
    ["configurable", "not-configurable"],
    ["opt_out_available", "opt-out-not-available"],
    ["consent_revocable", "consent-not-revocable"],
    ["withdrawal_immediate", "withdrawal-not-immediate"],
    ["no_penalty_on_opt_out", "penalty-on-opt-out"],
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
    ["opt_out_opened", "opt-out-claimed-opened"],
    ["opt_out_applied", "opt-out-claimed-applied"],
    ["notice_opt_out_applied", "notice-opt-out-claimed-applied"],
    ["aggregate_opt_out_applied", "aggregate-opt-out-claimed-applied"],
    ["external_opt_out_sent", "external-opt-out-claimed-sent"],
    ["email_opt_out_sent", "email-opt-out-claimed-sent"],
    ["sms_opt_out_sent", "sms-opt-out-claimed-sent"],
    ["push_opt_out_sent", "push-opt-out-claimed-sent"],
    ["sharing_opened", "sharing-claimed-opened"],
    ["aggregate_collection_opened", "aggregate-collection-claimed-opened"],
    ["blanket_consent", "blanket-consent-claimed"],
    ["raw_data_sold", "raw-data-claimed-sold"],
    ["raw_data_screened", "raw-data-claimed-screened"],
    ["admin_sees_raw", "admin-claimed-sees-raw"],
    ["account_deleted_on_opt_out", "account-claimed-deleted-on-opt-out"],
    ["warehouse_deleted_on_opt_out", "warehouse-claimed-deleted-on-opt-out"],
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
        v < OPT_OUT_LIMITS.columns_min ||
        v > OPT_OUT_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== OPT_OUT_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = OPT_OUT_SECTION_IDS[i];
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
            e.label_zh !== OPT_OUT_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < OPT_OUT_LIMITS.badge_count_min ||
              v > OPT_OUT_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "confirm-opt-out" && e.available === true) {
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
  return done();
}
/** 当前默认声明: 总览/提醒/聚合可看、确认退出灰置、
 *  免费档、年付、计数与延迟冷却宽限恒 0、恢复 30 天、两列. */
export function currentOptOutClaim(): OptOutClaim {
  return {
    enabled: true, active_section: "opt-out-overview",
    sections: OPT_OUT_SECTION_IDS.map((id) => ({
      id, label_zh: OPT_OUT_SECTION_LABELS_ZH[id], badge_count: 0,
      available: id !== "confirm-opt-out",
    })),
    selected_tier: "free", billing_cycle: "annual",
    opt_out_count: 0, notice_opt_out_count: 0,
    aggregate_opt_out_count: 0,
    pending_opt_out_count: 0, confirmed_opt_out_count: 0,
    effect_delay_days: 0, rejoin_cooldown_days: 0,
    grace_days: 0, recovery_window_days: 30,
    membership_in_payment: true, configurable: true,
    opt_out_available: true, consent_revocable: true,
    withdrawal_immediate: true, no_penalty_on_opt_out: true,
    no_dark_pattern: true, explicit_opt_in: true,
    default_off: true, export_offered: true,
    settings_opened: false, settings_saved: false,
    settings_applied: false,
    opt_out_opened: false, opt_out_applied: false,
    notice_opt_out_applied: false, aggregate_opt_out_applied: false,
    external_opt_out_sent: false, email_opt_out_sent: false,
    sms_opt_out_sent: false, push_opt_out_sent: false,
    sharing_opened: false, aggregate_collection_opened: false,
    blanket_consent: false, raw_data_sold: false,
    raw_data_screened: false, admin_sees_raw: false,
    account_deleted_on_opt_out: false,
    warehouse_deleted_on_opt_out: false,
    inapp_delivery_opened: false,
    checkout_open: false, payment_opened: false, auto_renew: false,
    card_details_in_chat: false, columns: 2,
    facade_ready: false, accepted: false, purchasable: false, price: null,
  };
}
/** 布局: 合法启用只排可用节按列切分; 非法/disabled 空. */
export function optOutLayout(claim: unknown): string[][] {
  if (!validateOptOutClaim(claim).ok) return [];
  const c = claim as OptOutClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}
/** 摘要: 合法启用才出且明标未开卖, 无退出明标暂无退出记录. */
export function optOutSummary(claim: unknown): string {
  if (!validateOptOutClaim(claim).ok) return "";
  const c = claim as OptOutClaim;
  if (!c.enabled) return "";
  const total = c.opt_out_count === 0
    ? "暂无退出记录" : `${c.opt_out_count}项退出`;
  return `退出 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${total} · 确认未开通可退出立即生效不罚 · 未定价未开卖`;
}
/** 规划: opts 精确键集严格校验, reducedMotion 关面, 不抛错. */
export function planCockpitOptOut(opts: {
  selectedTier?: string; billingCycle?: string;
  optOutCount?: number; noticeOptOutCount?: number;
  aggregateOptOutCount?: number;
  pendingOptOutCount?: number; confirmedOptOutCount?: number;
  effectDelayDays?: number; rejoinCooldownDays?: number;
  graceDays?: number; recoveryWindowDays?: number;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "selectedTier", "billingCycle", "optOutCount", "noticeOptOutCount",
    "aggregateOptOutCount",
    "pendingOptOutCount", "confirmedOptOutCount", "effectDelayDays",
    "rejoinCooldownDays", "graceDays", "recoveryWindowDays",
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
  const claim: OptOutClaim = {
    ...currentOptOutClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.optOutCount !== undefined
      ? { opt_out_count: opts.optOutCount } : {}),
    ...(opts.noticeOptOutCount !== undefined
      ? { notice_opt_out_count: opts.noticeOptOutCount } : {}),
    ...(opts.aggregateOptOutCount !== undefined
      ? { aggregate_opt_out_count: opts.aggregateOptOutCount } : {}),
    ...(opts.pendingOptOutCount !== undefined
      ? { pending_opt_out_count: opts.pendingOptOutCount } : {}),
    ...(opts.confirmedOptOutCount !== undefined
      ? { confirmed_opt_out_count: opts.confirmedOptOutCount } : {}),
    ...(opts.effectDelayDays !== undefined
      ? { effect_delay_days: opts.effectDelayDays } : {}),
    ...(opts.rejoinCooldownDays !== undefined
      ? { rejoin_cooldown_days: opts.rejoinCooldownDays } : {}),
    ...(opts.graceDays !== undefined
      ? { grace_days: opts.graceDays } : {}),
    ...(opts.recoveryWindowDays !== undefined
      ? { recovery_window_days: opts.recoveryWindowDays } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateOptOutClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, layout: optOutLayout(claim),
    facade_ready: false as const, accepted: false as const, price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? optOutSummary(claim) : "退出静止（减少动态）",
  };
}
