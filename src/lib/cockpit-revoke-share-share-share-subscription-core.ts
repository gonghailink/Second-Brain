// Cockpit revoke-share-share-share-subscription core — 数据订阅撤销三级转分享面 + 严格校验
// (对齐团队定版:个人原始数据永不筛选/售卖,只有经本人明确同意、
// 可撤销、脱敏聚合且达最小队列才成行业数据;行业数据未开通、
// 未定价未开卖,军师 API 永不外卖,只卖其它引擎数据且须另行开通;
// 管理员不能看别人原始数据;OAuth 主路、scope 只读起步唯一
// mcp:read、凭证值永不进聊天;删号 30 天可恢复、导出先行).
// 与 revoke-share-share/share-share-share 分工:那两核管撤销转分享/三级转分享入口,
// 本核管撤销三级转分享面(原持有人保留撤销三级转分享权、撤销须手动确认、立即生效移除第三被分享方访问、下游链一并切断不许部分保留、第一与第二被分享方自身访问保留、须通知第一、第二与第三被分享方、
// 不罚不暗黑阻拦、原持有人保留访问、撤销历史保留、全部转共享范围与下游链一并撤销、
// 到期前随时可撤销、不自动/不静默撤销、层级受限不许无限链、不暗黑阻拦、不延迟生效)(总览/说明/确认/记录).
// 确认撤销三级转分享与撤销三级转分享记录恒灰锁,示例数不冒充真数.
// 订阅/分享未开通即无三级转分享可撤销:撤销/提醒恒不可用;撤销须提前
// 通知、数据保留不删、不终止原持有人订阅、不自动续费,
// 撤销删数据/立即扣费/自动续费冒充拒.
// 撤销三级三级转分享未开通未定价未开卖、会员在支付系统内衍生、数值不写死、
// 收款开通等掌舵人点头,自动续费/结账/收款恒关.
// Pure logic, no bindings. Facade is NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance. Not deployed, no real user data,
// no industry data ever published or claimed published here.
export const REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_SECTION_IDS = [
  "revoke-share-share-share-overview", "revoke-share-share-share-guide", "revoke-share-share-share-confirm",
  "revoke-share-share-share-records",
] as const;
export type RevokeShareShareShareSubscriptionSectionId =
  (typeof REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_SECTION_IDS)[number];

export const REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_LABELS_ZH:
  Record<RevokeShareShareShareSubscriptionSectionId, string> = {
  "revoke-share-share-share-overview": "撤销三级转分享总览",
  "revoke-share-share-share-guide": "撤销三级转分享说明",
  "revoke-share-share-share-confirm": "确认撤销三级转分享",
  "revoke-share-share-share-records": "撤销三级转分享记录",
};

export const REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  total_badge_max: 3996,
  columns_min: 1, columns_max: 4,
  recovery_window_days: 30,
  partner_count_min: 0, partner_count_max: 999,
  category_count_min: 0, category_count_max: 999,
  min_cohort_size_min: 5, min_cohort_size_max: 1000,
  report_count_min: 0, report_count_max: 999999,
} as const;

export interface RevokeShareShareShareSubscriptionSection {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface RevokeShareShareShareSubscriptionClaim {
  enabled: boolean;
  signed_in: boolean;
  primary_method: string;
  scope: string;
  write_scope_enabled: boolean;
  credential_in_chat: boolean;
  industry_data_opened: boolean;
  report_available: boolean;
  subscription_opened: boolean;
  revoke_share_share_share_subscription_opened: boolean;
  revoke_share_share_share_available: boolean;
  confirm_available: boolean;
  data_retained_on_revoke_share_share_share: boolean;
  delete_on_revoke_share_share_share: boolean;
  revoke_share_share_share_notice_required: boolean;
  immediate_charge: boolean;
  immediate_termination: boolean;
  revoke_share_share_share_immediate_effect_required: boolean;
  revoke_share_share_share_requires_manual_confirm: boolean;
  revoke_share_share_share_no_penalty_required: boolean;
  third_sharee_access_removed_required: boolean;
  third_sharee_notice_required: boolean;
  source_data_retained_on_revoke_share_share_share: boolean;
  duplicate_charge_on_revoke_share_share_share: boolean;
  revoke_share_share_share_total_not_increased_required: boolean;
  owner_retains_access_required: boolean;
  revoke_share_share_share_history_retained_required: boolean;
  revoke_share_share_share_all_scope_required: boolean;
  revoke_before_expiry_allowed_required: boolean;
  reshare_opened: boolean;
  original_owner_revoke_share_share_share_required: boolean;
  first_sharee_notice_required: boolean;
  first_sharee_access_retained_required: boolean;
  second_sharee_notice_required: boolean;
  second_sharee_access_retained_required: boolean;
  downstream_chain_cut_required: boolean;
  downstream_partial_retained_enabled: boolean;
  revoke_share_share_share_cascade_required: boolean;
  revoke_share_share_share_depth_limited_required: boolean;
  revoke_share_share_share_no_dark_pattern_required: boolean;
  revoke_share_share_share_unlimited_chain_enabled: boolean;
  delayed_revoke_share_share_share_enabled: boolean;
  auto_revoke_share_share_share_enabled: boolean;
  silent_revoke_share_share_share_enabled: boolean;
  payment_method_required_for_revoke_share_share_share: boolean;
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
  paused_subscription_count: number;
  expired_subscription_count: number;
  revoke_share_share_share_pending_subscription_count: number;
  revoke_share_share_share_notice_days: number;
  revoke_share_share_share_remaining_days: number;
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
  sections: RevokeShareShareShareSubscriptionSection[];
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
  price: number | null;
}

export interface RevokeShareShareShareSubscriptionVerdict {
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
    if (ch === "​" || ch === "‌" || ch === "‍" || ch === "﻿") continue;
    out += FOLD[ch] ?? FOLD[ch.toLowerCase()] ?? ch;
  }
  return out.toLowerCase();
}

const ALLOWED_KEYS = new Set([
  "enabled", "signed_in", "primary_method", "scope",
  "write_scope_enabled", "credential_in_chat",
  "industry_data_opened", "report_available",
  "subscription_opened", "revoke_share_share_share_subscription_opened", "revoke_share_share_share_available",
  "confirm_available", "data_retained_on_revoke_share_share_share",
  "delete_on_revoke_share_share_share", "revoke_share_share_share_notice_required",
  "immediate_charge", "immediate_termination", "revoke_share_share_share_immediate_effect_required", "revoke_share_share_share_requires_manual_confirm", "revoke_share_share_share_no_penalty_required", "third_sharee_access_removed_required", "third_sharee_notice_required", "source_data_retained_on_revoke_share_share_share", "duplicate_charge_on_revoke_share_share_share", "revoke_share_share_share_total_not_increased_required", "owner_retains_access_required", "revoke_share_share_share_history_retained_required", "revoke_share_share_share_all_scope_required", "revoke_before_expiry_allowed_required", "reshare_opened", "original_owner_revoke_share_share_share_required", "first_sharee_notice_required", "first_sharee_access_retained_required", "second_sharee_notice_required", "second_sharee_access_retained_required", "downstream_chain_cut_required", "downstream_partial_retained_enabled", "revoke_share_share_share_cascade_required", "revoke_share_share_share_depth_limited_required", "revoke_share_share_share_no_dark_pattern_required", "revoke_share_share_share_unlimited_chain_enabled", "delayed_revoke_share_share_share_enabled", "auto_revoke_share_share_share_enabled",
  "silent_revoke_share_share_share_enabled", "payment_method_required_for_revoke_share_share_share",
  "strategist_api_sold", "membership_in_payment",
  "configurable", "requires_james_nod", "checkout_open",
  "payment_opened", "auto_renew", "card_details_in_chat",
  "example_data", "show_example_label", "source_labels_required",
  "official_bite_required", "data_source", "judgment",
  "selected_tier", "billing_cycle", "subscription_count",
  "active_subscription_count", "pending_subscription_count",
  "paused_subscription_count", "expired_subscription_count",
  "revoke_share_share_share_pending_subscription_count", "revoke_share_share_share_notice_days", "revoke_share_share_share_remaining_days",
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
  "facade_ready", "accepted", "purchasable", "price",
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

export function validateRevokeShareShareShareSubscriptionClaim(
  input: unknown,
): RevokeShareShareShareSubscriptionVerdict {
  const defects: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, facade_ready: false, defects: ["not-plain-object"] };
  }
  checkKeys(input, ALLOWED_KEYS, defects, "");
  const boolKeys = [
    "enabled", "signed_in", "write_scope_enabled", "credential_in_chat",
    "industry_data_opened", "report_available",
  "subscription_opened", "revoke_share_share_share_subscription_opened", "revoke_share_share_share_available",
  "confirm_available", "data_retained_on_revoke_share_share_share",
  "delete_on_revoke_share_share_share", "revoke_share_share_share_notice_required",
  "immediate_charge", "immediate_termination", "revoke_share_share_share_immediate_effect_required", "revoke_share_share_share_requires_manual_confirm", "revoke_share_share_share_no_penalty_required", "third_sharee_access_removed_required", "third_sharee_notice_required", "source_data_retained_on_revoke_share_share_share", "duplicate_charge_on_revoke_share_share_share", "revoke_share_share_share_total_not_increased_required", "owner_retains_access_required", "revoke_share_share_share_history_retained_required", "revoke_share_share_share_all_scope_required", "revoke_before_expiry_allowed_required", "reshare_opened", "original_owner_revoke_share_share_share_required", "first_sharee_notice_required", "first_sharee_access_retained_required", "second_sharee_notice_required", "second_sharee_access_retained_required", "downstream_chain_cut_required", "downstream_partial_retained_enabled", "revoke_share_share_share_cascade_required", "revoke_share_share_share_depth_limited_required", "revoke_share_share_share_no_dark_pattern_required", "revoke_share_share_share_unlimited_chain_enabled", "delayed_revoke_share_share_share_enabled", "auto_revoke_share_share_share_enabled",
  "silent_revoke_share_share_share_enabled", "payment_method_required_for_revoke_share_share_share",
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
  if (input.revoke_share_share_share_subscription_opened !== false) {
    defects.push("revoke-share-share-share-opened-claimed");
  }
  if (input.revoke_share_share_share_available !== false) {
    defects.push("revoke-share-share-share-available-without-subscription");
  }
  if (input.confirm_available !== false) {
    defects.push("confirm-available-without-subscription");
  }
  if (input.data_retained_on_revoke_share_share_share !== true) {
    defects.push("data-not-retained-on-revoke-share-share-share");
  }
  if (input.delete_on_revoke_share_share_share !== false) {
    defects.push("delete-on-revoke-share-share-share-claimed");
  }
  if (input.revoke_share_share_share_notice_required !== true) {
    defects.push("revoke-share-share-share-notice-not-required");
  }
  if (input.immediate_charge !== false) {
    defects.push("immediate-charge-claimed");
  }
  if (input.immediate_termination !== false) {
    defects.push("immediate-termination-claimed");
  }
  if (input.revoke_share_share_share_immediate_effect_required !== true) {
    defects.push("revoke-share-share-share-not-immediate-effect");
  }
  if (input.revoke_share_share_share_requires_manual_confirm !== true) {
    defects.push("revoke-share-share-share-not-manual-confirm");
  }
  if (input.revoke_share_share_share_no_penalty_required !== true) {
    defects.push("penalty-on-revoke-share-share-share-claimed");
  }
  if (input.third_sharee_access_removed_required !== true) {
    defects.push("third-sharee-access-not-removed");
  }
  if (input.third_sharee_notice_required !== true) {
    defects.push("third-sharee-notice-not-required");
  }
  if (input.source_data_retained_on_revoke_share_share_share !== true) {
    defects.push("source-data-not-retained-on-revoke-share-share-share");
  }
  if (input.duplicate_charge_on_revoke_share_share_share !== false) {
    defects.push("duplicate-charge-on-revoke-share-share-share-claimed");
  }
  if (input.revoke_share_share_share_total_not_increased_required !== true) {
    defects.push("revoke-share-share-share-total-increased-claimed");
  }
  if (input.owner_retains_access_required !== true) defects.push("owner-access-not-retained-on-revoke-share-share-share");
  if (input.revoke_share_share_share_history_retained_required !== true) defects.push("revoke-share-share-share-history-not-retained");
  if (input.revoke_share_share_share_all_scope_required !== true) defects.push("revoke-share-share-share-not-all-scope");
  if (input.revoke_before_expiry_allowed_required !== true) defects.push("revoke-before-expiry-not-allowed");
  if (input.reshare_opened !== false) defects.push("reshare-opened-claimed");
  if (input.original_owner_revoke_share_share_share_required !== true) defects.push("original-owner-revoke-share-share-share-not-required");
  if (input.first_sharee_notice_required !== true) defects.push("first-sharee-notice-not-required");
  if (input.first_sharee_access_retained_required !== true) defects.push("first-sharee-access-not-retained");
  if (input.second_sharee_notice_required !== true) defects.push("second-sharee-notice-not-required");
  if (input.second_sharee_access_retained_required !== true) defects.push("second-sharee-access-not-retained");
  if (input.downstream_chain_cut_required !== true) defects.push("downstream-chain-not-cut");
  if (input.downstream_partial_retained_enabled !== false) defects.push("downstream-partial-retained-claimed");
  if (input.revoke_share_share_share_cascade_required !== true) defects.push("revoke-share-share-share-cascade-not-required");
  if (input.revoke_share_share_share_depth_limited_required !== true) defects.push("revoke-share-share-share-depth-not-limited");
  if (input.revoke_share_share_share_no_dark_pattern_required !== true) defects.push("revoke-share-share-share-dark-pattern-claimed");
  if (input.revoke_share_share_share_unlimited_chain_enabled !== false) defects.push("revoke-share-share-share-unlimited-chain-claimed");
  if (input.delayed_revoke_share_share_share_enabled !== false) defects.push("delayed-revoke-share-share-share-claimed");
  if (input.auto_revoke_share_share_share_enabled !== false) {
    defects.push("auto-revoke-share-share-share-claimed");
  }
  if (input.silent_revoke_share_share_share_enabled !== false) {
    defects.push("silent-revoke-share-share-share-claimed");
  }
  if (input.payment_method_required_for_revoke_share_share_share !== false) {
    defects.push("payment-method-required-for-revoke-share-share-share-claimed");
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
  if (input.price !== null) defects.push("price-not-null");
  if (input.recovery_window_days
    !== REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.recovery_window_days) {
    defects.push("recovery-window-not-30");
  }

  if (!isIntIn(input.columns, REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.columns_min,
    REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.columns_max)) defects.push("columns-out-of-range");
  if (!isIntIn(input.total_badge, 0, REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.total_badge_max)) {
    defects.push("total-badge-out-of-range");
  }
  if (!isIntIn(input.partner_count, REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.partner_count_min,
    REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.partner_count_max)) {
    defects.push("partner-count-out-of-range");
  }
  if (!isIntIn(input.subscriber_count, REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.partner_count_min,
    REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.partner_count_max)) {
    defects.push("subscriber-count-out-of-range");
  }
  if (input.subscription_opened === false && input.subscriber_count !== 0) {
    defects.push("subscriber-count-without-subscription");
  }
  if (!isIntIn(input.category_count, REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.category_count_min,
    REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.category_count_max)) {
    defects.push("category-count-out-of-range");
  }
  if (!isIntIn(input.published_category_count,
    REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.category_count_min,
    REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.category_count_max)) {
    defects.push("published-category-count-out-of-range");
  }
  if (!isIntIn(input.report_count,
    REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.report_count_min,
    REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.report_count_max)) {
    defects.push("report-count-out-of-range");
  }
  for (const k of ["subscription_count","active_subscription_count","pending_subscription_count","paused_subscription_count","expired_subscription_count","revoke_share_share_share_pending_subscription_count"] as const) {
    if (!isIntIn(input[k], 0, 999999)) defects.push(`${k}-out-of-range`);
    if (input.subscription_opened === false && input[k] !== 0) defects.push(`${k}-without-opening`);
  }
  if (isIntIn(input.subscription_count,0,999999) && isIntIn(input.active_subscription_count,0,999999) && isIntIn(input.pending_subscription_count,0,999999) && isIntIn(input.paused_subscription_count,0,999999) && isIntIn(input.expired_subscription_count,0,999999) && isIntIn(input.revoke_share_share_share_pending_subscription_count,0,999999)
    && (input.active_subscription_count as number)+(input.pending_subscription_count as number)+(input.paused_subscription_count as number)+(input.expired_subscription_count as number)+(input.revoke_share_share_share_pending_subscription_count as number) !== input.subscription_count) defects.push("subscription-count-mismatch");
  // 最小队列门槛恒 >=5(小样本聚合冒充脱敏拒,防反推个人)。
  if (!isIntIn(input.min_cohort_size,
    REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.min_cohort_size_min,
    REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.min_cohort_size_max)) {
    defects.push("min-cohort-size-out-of-range");
  }
  // 分享提醒天数可配置 0..90、剩余不超提醒天数;未开通恒 0
  // (无订阅冒充待分享生效/提醒天数已定拒)。
  if (!isIntIn(input.revoke_share_share_share_notice_days, 0, 90)) defects.push("revoke-share-share-share-notice-days-out-of-range");
  if (!isIntIn(input.revoke_share_share_share_remaining_days, 0, 90)) defects.push("revoke-share-share-share-remaining-days-out-of-range");
  if (isIntIn(input.revoke_share_share_share_notice_days,0,90) && isIntIn(input.revoke_share_share_share_remaining_days,0,90)
    && (input.revoke_share_share_share_remaining_days as number) > (input.revoke_share_share_share_notice_days as number)) defects.push("revoke-share-share-share-remaining-exceeds-notice");
  if (input.revoke_share_share_share_subscription_opened === false && input.revoke_share_share_share_notice_days !== 0) defects.push("revoke-share-share-share-notice-days-without-opening");
  if (input.revoke_share_share_share_subscription_opened === false && input.revoke_share_share_share_remaining_days !== 0) defects.push("revoke-share-share-share-remaining-without-opening");
  // 共享未开通恒无合作方(没开通冒充已共享拒);示例数不冒充真数。
  if (input.sharing_opened === false && input.partner_count !== 0) {
    defects.push("partner-count-without-sharing");
  }
  // 按类同意对版:已同意类数不超总类数;未同意恒 0 类
  // (没同意冒充已授权某类拒);同意了恒可撤销、没同意
  // 无可撤销(锁死同意/无中生有撤销都拒)。
  if (isIntIn(input.category_count, 0, REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.category_count_max)
    && isIntIn(input.published_category_count, 0,
      REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.category_count_max)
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

  // 四节顺序/标签钉死,徽章和对版;订阅总览恒可见(访客也须先看清未开通/无三级转分享可撤销/数据保留);
  // 订阅记录与开始订阅恒灰锁(未开通不冒充已可执行分享)。
  let badgeSum = 0;
  let activeLocked: boolean | null = null;
  const sections = input.sections;
  if (!Array.isArray(sections)
    || sections.length !== REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_SECTION_IDS.length) {
    defects.push("sections-not-exactly-four");
  } else {
    sections.forEach((s, i) => {
      if (!isPlainObject(s)) { defects.push(`section-not-object:${i}`); return; }
      checkKeys(s, SECTION_KEYS, defects, `section${i}:`);
      const wantId = REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_SECTION_IDS[i];
      if (s.id !== wantId) defects.push(`section-id-order:${i}`);
      if (s.label_zh !== REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_LABELS_ZH[wantId]) {
        defects.push(`section-label-mismatch:${i}`);
      }
      if (typeof s.locked !== "boolean") {
        defects.push(`section-not-boolean-locked:${i}`);
      }
      if (!isIntIn(s.badge_count, REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.badge_count_min,
        REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.badge_count_max)) {
        defects.push(`section-badge-out-of-range:${i}`);
      } else {
        badgeSum += s.badge_count as number;
      }
      if (s.id === input.active_section && typeof s.locked === "boolean") {
        activeLocked = s.locked;
      }
      if (wantId === "revoke-share-share-share-overview" && s.locked !== false) {
        defects.push("revoke-revoke-share-share-share-overview-not-visible");
      }
      if (wantId === "revoke-share-share-share-confirm" && s.locked !== true) {
        defects.push("revoke-revoke-share-share-share-confirm-not-locked");
      }
      if (wantId === "revoke-share-share-share-records" && s.locked !== true) {
        defects.push("revoke-revoke-share-share-share-records-not-locked");
      }
    });
    if (isIntIn(input.total_badge, 0, REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.total_badge_max)
      && input.total_badge !== badgeSum) {
      defects.push("total-badge-mismatch");
    }
  }

  const active = input.active_section;
  if (!(REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_SECTION_IDS as readonly string[])
    .includes(active as string)) {
    defects.push("active-section-unknown");
  }
  if (activeLocked === true) defects.push("active-section-locked");

  // 未登录访客:只许看聚合总览,不冒充已入聚合队列(没账号
  // 不冒充已授权,聚合恒默认关、须本人登录后明确同意)。
  if (input.signed_in === false) {
    if (active !== "revoke-share-share-share-overview") {
      defects.push("guest-active-not-revoke-share-share-share-overview");
    }
    if (input.report_count !== 0) {
      defects.push("guest-report-count-claimed");
    }
  }
  return { ok: defects.length === 0, facade_ready: false, defects };
}

export function currentRevokeShareShareShareSubscriptionClaim(): RevokeShareShareShareSubscriptionClaim {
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
    revoke_share_share_share_subscription_opened: false,
    revoke_share_share_share_available: false,
    confirm_available: false,
    data_retained_on_revoke_share_share_share: true,
    delete_on_revoke_share_share_share: false,
    revoke_share_share_share_notice_required: true,
    immediate_charge: false,
    immediate_termination: false,
    revoke_share_share_share_immediate_effect_required: true,
    revoke_share_share_share_requires_manual_confirm: true,
    revoke_share_share_share_no_penalty_required: true,
    third_sharee_access_removed_required: true,
    third_sharee_notice_required: true,
    source_data_retained_on_revoke_share_share_share: true,
    duplicate_charge_on_revoke_share_share_share: false,
    revoke_share_share_share_total_not_increased_required: true,
    owner_retains_access_required: true,
    revoke_share_share_share_history_retained_required: true,
    revoke_share_share_share_all_scope_required: true,
    revoke_before_expiry_allowed_required: true,
    reshare_opened: false,
    original_owner_revoke_share_share_share_required: true,
    first_sharee_notice_required: true,
    first_sharee_access_retained_required: true,
    second_sharee_notice_required: true,
    second_sharee_access_retained_required: true,
    downstream_chain_cut_required: true,
    downstream_partial_retained_enabled: false,
    revoke_share_share_share_cascade_required: true,
    revoke_share_share_share_depth_limited_required: true,
    revoke_share_share_share_no_dark_pattern_required: true,
    revoke_share_share_share_unlimited_chain_enabled: false,
    delayed_revoke_share_share_share_enabled: false,
    auto_revoke_share_share_share_enabled: false,
    silent_revoke_share_share_share_enabled: false,
    payment_method_required_for_revoke_share_share_share: false,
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
    paused_subscription_count: 0,
    expired_subscription_count: 0,
    revoke_share_share_share_pending_subscription_count: 0,
    revoke_share_share_share_notice_days: 0,
    revoke_share_share_share_remaining_days: 0,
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
    active_section: "revoke-share-share-share-overview",
    sections: [
      { id: "revoke-share-share-share-overview", label_zh: "撤销三级转分享总览", locked: false, badge_count: 0 },
      { id: "revoke-share-share-share-guide", label_zh: "撤销三级转分享说明", locked: true, badge_count: 0 },
      { id: "revoke-share-share-share-confirm", label_zh: "确认撤销三级转分享", locked: true, badge_count: 0 },
      { id: "revoke-share-share-share-records", label_zh: "撤销三级转分享记录", locked: true, badge_count: 0 },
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
    price: null,
  };
}

export function revokeShareShareShareSubscriptionLayout(
  claim: RevokeShareShareShareSubscriptionClaim,
): RevokeShareShareShareSubscriptionSection[][] {
  const v = validateRevokeShareShareShareSubscriptionClaim(claim);
  if (!v.ok || !claim.enabled) return [];
  const rows: RevokeShareShareShareSubscriptionSection[][] = [];
  for (let i = 0; i < claim.sections.length; i += claim.columns) {
    rows.push(claim.sections.slice(i, i + claim.columns));
  }
  return rows;
}

export function revokeShareShareShareSubscriptionSummary(claim: RevokeShareShareShareSubscriptionClaim): string {
  const v = validateRevokeShareShareShareSubscriptionClaim(claim);
  if (!v.ok || !claim.enabled) return "";
  if (!claim.signed_in) return "数据订阅撤销三级转分享·未登录·未开通·无三级转分享可撤销·撤销须手动确认·不自动撤销·不静默撤销·撤销立即生效移除第三被分享方访问·须通知第一、第二与第三被分享方·不罚·不终止原持有人订阅·数据保留不删·源数据保留·不重复扣费·撤销总额度不增加·原持有人保留访问·撤销历史保留·全部转共享范围与下游链一并撤销·到期前随时可撤销·原持有人保留撤销三级转分享权·第一与第二被分享方自身访问保留·下游链一并切断·不许下游部分保留·层级受限·不许无限链式·不暗黑阻拦·不延迟生效";
return "数据订阅撤销三级转分享·已登录·未开通·无三级转分享可撤销·撤销须手动确认·不自动撤销·不静默撤销·撤销立即生效移除第三被分享方访问·须通知第一、第二与第三被分享方·不罚·不终止原持有人订阅·数据保留·源数据保留·不重复扣费·撤销总额度不增加·原持有人保留访问·撤销历史保留·全部转共享范围与下游链一并撤销·到期前随时可撤销·原持有人保留撤销三级转分享权·第一与第二被分享方自身访问保留·下游链一并切断·不许下游部分保留·层级受限·不许无限链式·不暗黑阻拦·不延迟生效";
}

export interface PlanRevokeShareShareShareSubscriptionOpts {
  signedIn?: boolean;
  minCohortSize?: number;
  columns?: number;
  reducedMotion?: boolean;
}

const PLAN_KEYS = new Set([
  "signedIn", "minCohortSize", "columns", "reducedMotion",
]);

export function planCockpitRevokeShareShareShareSubscription(
  opts: PlanRevokeShareShareShareSubscriptionOpts = {},
): RevokeShareShareShareSubscriptionClaim {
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
    && !isIntIn(opts.columns, REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.columns_min,
      REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if (opts.minCohortSize !== undefined
    && !isIntIn(opts.minCohortSize,
      REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.min_cohort_size_min,
      REVOKE_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.min_cohort_size_max)) {
    defects.push("min-cohort-size-out-of-range");
  }
  if (defects.length > 0) throw new Error(defects.join(","));
  const claim = currentRevokeShareShareShareSubscriptionClaim();
  if (opts.columns !== undefined) claim.columns = opts.columns;
  if (opts.minCohortSize !== undefined) {
    claim.min_cohort_size = opts.minCohortSize;
  }
  if (opts.signedIn) {
    claim.signed_in = true;
    // 登录后只解锁撤销三级转分享说明节(确认撤销三级转分享/撤销三级转分享记录未开通
    // 恒灰锁);访客规划不解锁、不替本人同意入聚合。
    for (const s of claim.sections) {
      if (s.id === "revoke-share-share-share-guide") s.locked = false;
    }
  }
  if (opts.reducedMotion) claim.enabled = false;
  return claim;
}
