// Cockpit cancel-subscription core — 数据订阅取消面 + 严格校验
// (对齐团队定版:个人原始数据永不筛选/售卖,只有经本人明确同意、
// 可撤销、脱敏聚合且达最小队列才成行业数据;行业数据未开通、
// 未定价未开卖,军师 API 永不外卖,只卖其它引擎数据且须另行开通;
// 管理员不能看别人原始数据;OAuth 主路、scope 只读起步唯一
// mcp:read、凭证值永不进聊天;删号 30 天可恢复、导出先行).
// 与 subscription/unsubscribe/renew/expire/grace/downgrade/upgrade-subscription 分工:那七核管
// 订阅/退订/续订/过期/宽限/降级/升级入口,本核管数据订阅取消面(期末生效取消)(总览/说明/
// 确认/记录).确认取消与取消记录恒灰锁,示例数不冒充真数.
// 订阅未开通即无订阅可取消:取消/提醒恒不可用;取消须提前
// 提醒、期末生效不立即终止、数据保留不删、不自动续费,
// 取消删数据/立即终止/自动续费冒充拒.
// 取消未开通未定价未开卖、会员在支付系统内衍生、数值不写死、
// 收款开通等掌舵人点头,自动续费/结账/收款恒关.
// Pure logic, no bindings. Facade is NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false, sellable=0 until
// Commander acceptance. Not deployed, no real user data,
// no industry data ever published or claimed published here.
export const CANCEL_SUBSCRIPTION_SECTION_IDS = [
  "cancel-overview", "cancel-guide", "cancel-confirm",
  "cancel-records",
] as const;
export type CancelSubscriptionSectionId =
  (typeof CANCEL_SUBSCRIPTION_SECTION_IDS)[number];

export const CANCEL_SUBSCRIPTION_LABELS_ZH:
  Record<CancelSubscriptionSectionId, string> = {
  "cancel-overview": "取消总览",
  "cancel-guide": "取消说明",
  "cancel-confirm": "确认取消",
  "cancel-records": "取消记录",
};

export const CANCEL_SUBSCRIPTION_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  total_badge_max: 3996,
  columns_min: 1, columns_max: 4,
  recovery_window_days: 30,
  partner_count_min: 0, partner_count_max: 999,
  category_count_min: 0, category_count_max: 999,
  min_cohort_size_min: 5, min_cohort_size_max: 1000,
  report_count_min: 0, report_count_max: 999999,
} as const;

export interface CancelSubscriptionSection {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface CancelSubscriptionClaim {
  enabled: boolean;
  signed_in: boolean;
  primary_method: string;
  scope: string;
  write_scope_enabled: boolean;
  credential_in_chat: boolean;
  industry_data_opened: boolean;
  report_available: boolean;
  subscription_opened: boolean;
  cancel_subscription_opened: boolean;
  cancel_available: boolean;
  confirm_available: boolean;
  data_retained_on_cancel: boolean;
  delete_on_cancel: boolean;
  cancel_notice_required: boolean;
  immediate_termination: boolean;
  effective_at_period_end: boolean;
  strategist_api_sold: boolean;
  membership_in_payment: boolean;
  configurable: boolean;
  requires_james_nod: boolean;
  checkout_open: boolean;
  payment_opened: boolean;
  auto_renew: boolean;
  card_details_in_chat: boolean;
  example_data: boolean;
  show_example_label: boolean;
  source_labels_required: boolean;
  official_bite_required: boolean;
  data_source: string;
  judgment: string;
  selected_tier: string;
  billing_cycle: string;
  subscription_count: number;
  active_subscription_count: number;
  pending_subscription_count: number;
  cancelled_subscription_count: number;
  expired_subscription_count: number;
  cancel_pending_subscription_count: number;
  cancel_notice_days: number;
  cancel_remaining_days: number;
  consent_required: boolean;
  consent_revocable: boolean;
  min_cohort_enforced: boolean;
  desensitized_only: boolean;
  explicit_opt_in: boolean;
  default_off: boolean;
  blanket_consent: boolean;
  withdraw_available: boolean;
  withdrawal_immediate: boolean;
  raw_data_sold: boolean;
  raw_data_screened: boolean;
  admin_sees_raw: boolean;
  sharing_opened: boolean;
  export_offered: boolean;
  active_section: string;
  sections: CancelSubscriptionSection[];
  total_badge: number;
  columns: number;
  partner_count: number;
  subscriber_count: number;
  category_count: number;
  published_category_count: number;
  report_count: number;
  min_cohort_size: number;
  recovery_window_days: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  sellable: 0;
  price: number | null;
}

export interface CancelSubscriptionVerdict {
  ok: boolean;
  facade_ready: false;
  sellable: 0;
  defects: string[];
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
  "enabled", "signed_in", "primary_method", "scope",
  "write_scope_enabled", "credential_in_chat",
  "industry_data_opened", "report_available",
  "subscription_opened", "cancel_subscription_opened", "cancel_available",
  "confirm_available", "data_retained_on_cancel",
  "delete_on_cancel", "cancel_notice_required",
  "immediate_termination", "effective_at_period_end",
  "strategist_api_sold", "membership_in_payment",
  "configurable", "requires_james_nod", "checkout_open",
  "payment_opened", "auto_renew", "card_details_in_chat",
  "example_data", "show_example_label", "source_labels_required",
  "official_bite_required", "data_source", "judgment",
  "selected_tier", "billing_cycle", "subscription_count",
  "active_subscription_count", "pending_subscription_count",
  "cancelled_subscription_count", "expired_subscription_count",
  "cancel_pending_subscription_count", "cancel_notice_days", "cancel_remaining_days",
  "consent_required",
  "consent_revocable", "min_cohort_enforced",
  "desensitized_only", "explicit_opt_in",
  "default_off", "blanket_consent", "withdraw_available",
  "withdrawal_immediate", "raw_data_sold", "raw_data_screened",
  "admin_sees_raw", "sharing_opened", "export_offered",
  "active_section", "sections", "total_badge", "columns",
  "partner_count", "subscriber_count", "category_count",
  "published_category_count",
  "report_count", "min_cohort_size", "recovery_window_days",
  "facade_ready", "accepted", "purchasable", "sellable", "price",
]);
const SECTION_KEYS = new Set(["id", "label_zh", "locked", "badge_count"]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}
function isIntIn(v: unknown, lo: number, hi: number): boolean {
  return isFiniteNumber(v) && Number.isInteger(v) && v >= lo && v <= hi;
}
function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function checkKeys(
  rec: Record<string, unknown>,
  allowed: Set<string>,
  defects: string[],
  prefix: string,
): void {
  const seen = new Map<string, string>();
  for (const k of Object.keys(rec)) {
    const f = foldKey(k);
    if (seen.has(f)) defects.push(`${prefix}duplicate-folded-key:${f}`);
    seen.set(f, k);
    if (!allowed.has(k)) defects.push(`${prefix}unknown-key:${k}`);
  }
  for (const k of allowed) {
    if (!Object.prototype.hasOwnProperty.call(rec, k)) {
      defects.push(`${prefix}missing-key:${k}`);
    }
  }
  for (const s of Object.getOwnPropertySymbols(rec)) {
    defects.push(`${prefix}symbol-key:${String(s)}`);
  }
}

export function validateCancelSubscriptionClaim(
  input: unknown,
): CancelSubscriptionVerdict {
  const defects: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, facade_ready: false, sellable: 0, defects: ["not-plain-object"] };
  }
  checkKeys(input, ALLOWED_KEYS, defects, "");
  const boolKeys = [
    "enabled", "signed_in", "write_scope_enabled", "credential_in_chat",
    "industry_data_opened", "report_available",
  "subscription_opened", "cancel_subscription_opened", "cancel_available",
  "confirm_available", "data_retained_on_cancel",
  "delete_on_cancel", "cancel_notice_required",
  "immediate_termination", "effective_at_period_end",
  "strategist_api_sold", "membership_in_payment",
  "configurable", "requires_james_nod", "checkout_open",
  "payment_opened", "auto_renew", "card_details_in_chat",
  "example_data", "show_example_label", "source_labels_required",
  "official_bite_required", "consent_required",
    "consent_revocable", "min_cohort_enforced", "desensitized_only",
    "explicit_opt_in", "default_off", "blanket_consent",
    "withdraw_available", "withdrawal_immediate", "raw_data_sold",
    "raw_data_screened", "admin_sees_raw", "sharing_opened",
    "export_offered", "facade_ready", "accepted", "purchasable",
  ] as const;
  for (const k of boolKeys) {
    if (typeof input[k] !== "boolean") defects.push(`not-boolean:${k}`);
  }
  // 钉死护栏:OAuth 主路、只读 scope、写权限/凭证进聊天拒;
  // 同意须明确 opt-in、默认关、非一揽子、可撤销且撤回立即
  // 生效、只脱敏聚合;原始数据永不售卖/筛选、管理员不看
  // 别人原始数据;共享未开通、导出机会先行。
  if (input.primary_method !== "oauth") defects.push("primary-method-not-oauth");
  if (input.scope !== "mcp:read") defects.push("scope-not-mcp-read");
  if (input.write_scope_enabled !== false) defects.push("write-scope-claimed");
  if (input.credential_in_chat !== false) {
    defects.push("credential-in-chat-claimed");
  }
  if (input.consent_revocable !== true) defects.push("consent-not-revocable");
  if (input.desensitized_only !== true) defects.push("not-desensitized-only");
  if (input.explicit_opt_in !== true) defects.push("not-explicit-opt-in");
  if (input.default_off !== true) defects.push("consent-not-default-off");
  if (input.blanket_consent !== false) defects.push("blanket-consent-claimed");
  if (input.withdrawal_immediate !== true) {
    defects.push("withdrawal-not-immediate");
  }
  if (input.raw_data_sold !== false) defects.push("raw-data-sold-claimed");
  if (input.raw_data_screened !== false) {
    defects.push("raw-data-screened-claimed");
  }
  if (input.admin_sees_raw !== false) defects.push("admin-sees-raw-claimed");
  if (input.sharing_opened !== false) defects.push("sharing-opened-claimed");
  if (input.industry_data_opened !== false) {
    defects.push("industry-data-opened-claimed");
  }
  if (input.report_available !== false) defects.push("report-available-claimed");
  if (input.subscription_opened !== false) {
    defects.push("subscription-opened-claimed");
  }
  if (input.cancel_subscription_opened !== false) {
    defects.push("cancel-opened-claimed");
  }
  if (input.cancel_available !== false) {
    defects.push("cancel-available-without-subscription");
  }
  if (input.confirm_available !== false) {
    defects.push("confirm-available-without-subscription");
  }
  if (input.data_retained_on_cancel !== true) {
    defects.push("data-not-retained-on-cancel");
  }
  if (input.delete_on_cancel !== false) {
    defects.push("delete-on-cancel-claimed");
  }
  if (input.cancel_notice_required !== true) {
    defects.push("cancel-notice-not-required");
  }
  if (input.immediate_termination !== false) {
    defects.push("immediate-termination-claimed");
  }
  if (input.effective_at_period_end !== true) {
    defects.push("not-effective-at-period-end");
  }
  if (input.strategist_api_sold !== false) {
    defects.push("strategist-api-sold-claimed");
  }
  if (input.membership_in_payment !== true) defects.push("membership-not-in-payment");
  if (input.configurable !== true) defects.push("values-hardcoded-claimed");
  if (input.requires_james_nod !== true) defects.push("james-nod-not-required");
  if (input.checkout_open !== false) defects.push("checkout-open-claimed");
  if (input.payment_opened !== false) defects.push("payment-opened-claimed");
  if (input.auto_renew !== false) defects.push("auto-renew-claimed");
  if (input.card_details_in_chat !== false) defects.push("card-details-in-chat-claimed");
  if (input.example_data !== true) defects.push("example-data-not-labelled");
  if (input.show_example_label !== true) defects.push("example-label-hidden");
  if (input.source_labels_required !== true) defects.push("source-labels-not-required");
  if (input.official_bite_required !== true) defects.push("official-bite-not-required");
  if (input.data_source !== "example") defects.push("data-source-not-example");
  if (input.judgment !== "pending") defects.push("judgment-not-pending");
  if (!["free","entry","mid","high"].includes(input.selected_tier as string)) defects.push("selected-tier-unknown");
  if (!["monthly","quarterly","semiannual","annual"].includes(input.billing_cycle as string)) defects.push("billing-cycle-unknown");
  if (input.consent_required !== true) defects.push("consent-not-required");
  if (input.min_cohort_enforced !== true) {
    defects.push("min-cohort-not-enforced");
  }
  if (input.export_offered !== true) defects.push("export-not-offered");
  if (input.facade_ready !== false) defects.push("facade-ready-claimed");
  if (input.accepted !== false) defects.push("accepted-claimed");
  if (input.purchasable !== false) defects.push("purchasable-claimed");
  if (input.sellable !== 0) defects.push("sellable-claimed");
  if (input.price !== null) defects.push("price-not-null");
  if (input.recovery_window_days
    !== CANCEL_SUBSCRIPTION_LIMITS.recovery_window_days) {
    defects.push("recovery-window-not-30");
  }

  if (!isIntIn(input.columns, CANCEL_SUBSCRIPTION_LIMITS.columns_min,
    CANCEL_SUBSCRIPTION_LIMITS.columns_max)) defects.push("columns-out-of-range");
  if (!isIntIn(input.total_badge, 0, CANCEL_SUBSCRIPTION_LIMITS.total_badge_max)) {
    defects.push("total-badge-out-of-range");
  }
  if (!isIntIn(input.partner_count, CANCEL_SUBSCRIPTION_LIMITS.partner_count_min,
    CANCEL_SUBSCRIPTION_LIMITS.partner_count_max)) {
    defects.push("partner-count-out-of-range");
  }
  if (!isIntIn(input.subscriber_count, CANCEL_SUBSCRIPTION_LIMITS.partner_count_min,
    CANCEL_SUBSCRIPTION_LIMITS.partner_count_max)) {
    defects.push("subscriber-count-out-of-range");
  }
  if (input.subscription_opened === false && input.subscriber_count !== 0) {
    defects.push("subscriber-count-without-subscription");
  }
  if (!isIntIn(input.category_count, CANCEL_SUBSCRIPTION_LIMITS.category_count_min,
    CANCEL_SUBSCRIPTION_LIMITS.category_count_max)) {
    defects.push("category-count-out-of-range");
  }
  if (!isIntIn(input.published_category_count,
    CANCEL_SUBSCRIPTION_LIMITS.category_count_min,
    CANCEL_SUBSCRIPTION_LIMITS.category_count_max)) {
    defects.push("published-category-count-out-of-range");
  }
  if (!isIntIn(input.report_count,
    CANCEL_SUBSCRIPTION_LIMITS.report_count_min,
    CANCEL_SUBSCRIPTION_LIMITS.report_count_max)) {
    defects.push("report-count-out-of-range");
  }
  for (const k of ["subscription_count","active_subscription_count","pending_subscription_count","cancelled_subscription_count","expired_subscription_count","cancel_pending_subscription_count"] as const) {
    if (!isIntIn(input[k], 0, 999999)) defects.push(`${k}-out-of-range`);
    if (input.subscription_opened === false && input[k] !== 0) defects.push(`${k}-without-opening`);
  }
  if (isIntIn(input.subscription_count,0,999999) && isIntIn(input.active_subscription_count,0,999999) && isIntIn(input.pending_subscription_count,0,999999) && isIntIn(input.cancelled_subscription_count,0,999999) && isIntIn(input.expired_subscription_count,0,999999) && isIntIn(input.cancel_pending_subscription_count,0,999999)
    && (input.active_subscription_count as number)+(input.pending_subscription_count as number)+(input.cancelled_subscription_count as number)+(input.expired_subscription_count as number)+(input.cancel_pending_subscription_count as number) !== input.subscription_count) defects.push("subscription-count-mismatch");
  // 最小队列门槛恒 >=5(小样本聚合冒充脱敏拒,防反推个人)。
  if (!isIntIn(input.min_cohort_size,
    CANCEL_SUBSCRIPTION_LIMITS.min_cohort_size_min,
    CANCEL_SUBSCRIPTION_LIMITS.min_cohort_size_max)) {
    defects.push("min-cohort-size-out-of-range");
  }
  // 取消提醒天数可配置 0..90、剩余不超提醒天数;未开通恒 0
  // (无订阅冒充待取消生效/提醒天数已定拒)。
  if (!isIntIn(input.cancel_notice_days, 0, 90)) defects.push("cancel-notice-days-out-of-range");
  if (!isIntIn(input.cancel_remaining_days, 0, 90)) defects.push("cancel-remaining-days-out-of-range");
  if (isIntIn(input.cancel_notice_days,0,90) && isIntIn(input.cancel_remaining_days,0,90)
    && (input.cancel_remaining_days as number) > (input.cancel_notice_days as number)) defects.push("cancel-remaining-exceeds-notice");
  if (input.cancel_subscription_opened === false && input.cancel_notice_days !== 0) defects.push("cancel-notice-days-without-opening");
  if (input.cancel_subscription_opened === false && input.cancel_remaining_days !== 0) defects.push("cancel-remaining-without-opening");
  // 共享未开通恒无合作方(没开通冒充已共享拒);示例数不冒充真数。
  if (input.sharing_opened === false && input.partner_count !== 0) {
    defects.push("partner-count-without-sharing");
  }
  // 按类同意对版:已同意类数不超总类数;未同意恒 0 类
  // (没同意冒充已授权某类拒);同意了恒可撤销、没同意
  // 无可撤销(锁死同意/无中生有撤销都拒)。
  if (isIntIn(input.category_count, 0, CANCEL_SUBSCRIPTION_LIMITS.category_count_max)
    && isIntIn(input.published_category_count, 0,
      CANCEL_SUBSCRIPTION_LIMITS.category_count_max)
    && (input.published_category_count as number)
      > (input.category_count as number)) {
    defects.push("published-categories-exceed-total");
  }
  // 聚合采集未开通恒零聚合类/零队列(没开通冒充已聚合拒);
  // 无同意不许撤销入口冒充可撤(同意本身归 consent 核)。
  if (input.industry_data_opened === false
    && input.published_category_count !== 0) {
    defects.push("published-categories-without-opening");
  }
  if (input.industry_data_opened === false
    && input.report_count !== 0) {
    defects.push("report-count-without-opening");
  }
  if (input.withdraw_available !== false) {
    defects.push("withdraw-available-without-collection");
  }

  // 四节顺序/标签钉死,徽章和对版;订阅总览恒可见(访客也须先看清未开通/无订阅可取消/数据保留);
  // 订阅记录与开始订阅恒灰锁(未开通不冒充已可执行取消)。
  let badgeSum = 0;
  let activeLocked: boolean | null = null;
  const sections = input.sections;
  if (!Array.isArray(sections)
    || sections.length !== CANCEL_SUBSCRIPTION_SECTION_IDS.length) {
    defects.push("sections-not-exactly-four");
  } else {
    sections.forEach((s, i) => {
      if (!isPlainObject(s)) { defects.push(`section-not-object:${i}`); return; }
      checkKeys(s, SECTION_KEYS, defects, `section${i}:`);
      const wantId = CANCEL_SUBSCRIPTION_SECTION_IDS[i];
      if (s.id !== wantId) defects.push(`section-id-order:${i}`);
      if (s.label_zh !== CANCEL_SUBSCRIPTION_LABELS_ZH[wantId]) {
        defects.push(`section-label-mismatch:${i}`);
      }
      if (typeof s.locked !== "boolean") {
        defects.push(`section-not-boolean-locked:${i}`);
      }
      if (!isIntIn(s.badge_count, CANCEL_SUBSCRIPTION_LIMITS.badge_count_min,
        CANCEL_SUBSCRIPTION_LIMITS.badge_count_max)) {
        defects.push(`section-badge-out-of-range:${i}`);
      } else {
        badgeSum += s.badge_count as number;
      }
      if (s.id === input.active_section && typeof s.locked === "boolean") {
        activeLocked = s.locked;
      }
      if (wantId === "cancel-overview" && s.locked !== false) {
        defects.push("cancel-overview-not-visible");
      }
      if (wantId === "cancel-confirm" && s.locked !== true) {
        defects.push("cancel-confirm-not-locked");
      }
      if (wantId === "cancel-records" && s.locked !== true) {
        defects.push("cancel-records-not-locked");
      }
    });
    if (isIntIn(input.total_badge, 0, CANCEL_SUBSCRIPTION_LIMITS.total_badge_max)
      && input.total_badge !== badgeSum) {
      defects.push("total-badge-mismatch");
    }
  }

  const active = input.active_section;
  if (!(CANCEL_SUBSCRIPTION_SECTION_IDS as readonly string[])
    .includes(active as string)) {
    defects.push("active-section-unknown");
  }
  if (activeLocked === true) defects.push("active-section-locked");

  // 未登录访客:只许看聚合总览,不冒充已入聚合队列(没账号
  // 不冒充已授权,聚合恒默认关、须本人登录后明确同意)。
  if (input.signed_in === false) {
    if (active !== "cancel-overview") {
      defects.push("guest-active-not-cancel-overview");
    }
    if (input.report_count !== 0) {
      defects.push("guest-report-count-claimed");
    }
  }
  return { ok: defects.length === 0, facade_ready: false, sellable: 0, defects };
}

export function currentCancelSubscriptionClaim(): CancelSubscriptionClaim {
  return {
    enabled: true,
    signed_in: false,
    primary_method: "oauth",
    scope: "mcp:read",
    write_scope_enabled: false,
    credential_in_chat: false,
    industry_data_opened: false,
    report_available: false,
    subscription_opened: false,
    cancel_subscription_opened: false,
    cancel_available: false,
    confirm_available: false,
    data_retained_on_cancel: true,
    delete_on_cancel: false,
    cancel_notice_required: true,
    immediate_termination: false,
    effective_at_period_end: true,
    strategist_api_sold: false,
    membership_in_payment: true,
    configurable: true,
    requires_james_nod: true,
    checkout_open: false,
    payment_opened: false,
    auto_renew: false,
    card_details_in_chat: false,
    example_data: true,
    show_example_label: true,
    source_labels_required: true,
    official_bite_required: true,
    data_source: "example",
    judgment: "pending",
    selected_tier: "free",
    billing_cycle: "monthly",
    subscription_count: 0,
    active_subscription_count: 0,
    pending_subscription_count: 0,
    cancelled_subscription_count: 0,
    expired_subscription_count: 0,
    cancel_pending_subscription_count: 0,
    cancel_notice_days: 0,
    cancel_remaining_days: 0,
    consent_required: true,
    consent_revocable: true,
    min_cohort_enforced: true,
    desensitized_only: true,
    explicit_opt_in: true,
    default_off: true,
    blanket_consent: false,
    withdraw_available: false,
    withdrawal_immediate: true,
    raw_data_sold: false,
    raw_data_screened: false,
    admin_sees_raw: false,
    sharing_opened: false,
    export_offered: true,
    active_section: "cancel-overview",
    sections: [
      { id: "cancel-overview", label_zh: "取消总览", locked: false, badge_count: 0 },
      { id: "cancel-guide", label_zh: "取消说明", locked: true, badge_count: 0 },
      { id: "cancel-confirm", label_zh: "确认取消", locked: true, badge_count: 0 },
      { id: "cancel-records", label_zh: "取消记录", locked: true, badge_count: 0 },
    ],
    total_badge: 0,
    columns: 1,
    partner_count: 0,
    subscriber_count: 0,
    category_count: 0,
    published_category_count: 0,
    report_count: 0,
    min_cohort_size: 20,
    recovery_window_days: 30,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    sellable: 0,
    price: null,
  };
}

export function cancelSubscriptionLayout(
  claim: CancelSubscriptionClaim,
): CancelSubscriptionSection[][] {
  const v = validateCancelSubscriptionClaim(claim);
  if (!v.ok || !claim.enabled) return [];
  const rows: CancelSubscriptionSection[][] = [];
  for (let i = 0; i < claim.sections.length; i += claim.columns) {
    rows.push(claim.sections.slice(i, i + claim.columns));
  }
  return rows;
}

export function cancelSubscriptionSummary(claim: CancelSubscriptionClaim): string {
  const v = validateCancelSubscriptionClaim(claim);
  if (!v.ok || !claim.enabled) return "";
  if (!claim.signed_in) return "数据订阅取消·未登录·未开通·无订阅可取消·期末生效取消数据保留不删";
return "数据订阅取消·已登录·未开通·无订阅可取消·期末生效取消数据保留";
}

export interface PlanCancelSubscriptionOpts {
  signedIn?: boolean;
  minCohortSize?: number;
  columns?: number;
  reducedMotion?: boolean;
}

const PLAN_KEYS = new Set([
  "signedIn", "minCohortSize", "columns", "reducedMotion",
]);

export function planCockpitCancelSubscription(
  opts: PlanCancelSubscriptionOpts = {},
): CancelSubscriptionClaim {
  if (!isPlainObject(opts as unknown)) throw new Error("plan-opts-not-plain-object");
  const defects: string[] = [];
  const seen = new Map<string, string>();
  for (const k of Object.keys(opts)) {
    const f = foldKey(k);
    if (seen.has(f)) defects.push(`duplicate-folded-key:${f}`);
    seen.set(f, k);
    if (!PLAN_KEYS.has(k)) defects.push(`unknown-key:${k}`);
  }
  for (const s of Object.getOwnPropertySymbols(opts)) {
    defects.push(`symbol-key:${String(s)}`);
  }
  for (const k of ["signedIn", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      defects.push(`not-boolean:${k}`);
    }
  }
  if (opts.columns !== undefined
    && !isIntIn(opts.columns, CANCEL_SUBSCRIPTION_LIMITS.columns_min,
      CANCEL_SUBSCRIPTION_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if (opts.minCohortSize !== undefined
    && !isIntIn(opts.minCohortSize,
      CANCEL_SUBSCRIPTION_LIMITS.min_cohort_size_min,
      CANCEL_SUBSCRIPTION_LIMITS.min_cohort_size_max)) {
    defects.push("min-cohort-size-out-of-range");
  }
  if (defects.length > 0) throw new Error(defects.join(","));
  const claim = currentCancelSubscriptionClaim();
  if (opts.columns !== undefined) claim.columns = opts.columns;
  if (opts.minCohortSize !== undefined) {
    claim.min_cohort_size = opts.minCohortSize;
  }
  if (opts.signedIn) {
    claim.signed_in = true;
    // 登录后只解锁取消说明节(确认取消/取消记录未开通
    // 恒灰锁);访客规划不解锁、不替本人同意入聚合。
    for (const s of claim.sections) {
      if (s.id === "cancel-guide") s.locked = false;
    }
  }
  if (opts.reducedMotion) claim.enabled = false;
  return claim;
}
