// Cockpit shortern-share-share-share-subscription core — 数据订阅三级转分享缩短面 + 严格校验
// (对齐团队定版:个人原始数据永不筛选/售卖,只有经本人明确同意、
// 可到期、脱敏聚合且达最小队列才成行业数据;行业数据未开通、
// 未定价未开卖,军师 API 永不外卖,只卖其它引擎数据且须另行开通;
// 管理员不能看别人原始数据;OAuth 主路、scope 只读起步唯一
// mcp:read、凭证值永不进聊天;删号 30 天可恢复、导出先行).
// 与 shortern-share-share/extend-share-share-share 分工:那两核管转分享缩短/三级转分享延长,
// 本核管三级转分享缩短面(缩短须手动确认、第三被分享方须重新同意且身份须验证、须原持有人重新同意、层级受限不许无限链、下游不许部分保留、须通知第一与第二被分享方且其访问保留、新到期不得超过原分享到期、全部转共享范围与下游链一并缩短、
// 须提前通知第三被分享方、缩短须设新到期、共享范围不扩大、
// 不罚不暗黑阻拦、原持有人保留访问、缩短历史保留、
// 不自动/不静默缩短、不许再转分享)(总览/说明/确认/记录).
// 确认三级转分享缩短与三级转分享缩短记录恒灰锁,示例数不冒充真数.
// 订阅/分享未开通即无三级转分享可缩短:缩短/确认恒不可用;缩短须提前
// 通知、数据保留不删、不终止原持有人订阅、不自动续费,
// 缩短删数据/立即扣费/自动续费冒充拒.
// 三级转分享缩短未开通未定价未开卖、会员在支付系统内衍生、数值不写死、
// 收款开通等掌舵人点头,自动续费/结账/收款恒关.
// Pure logic, no bindings. Facade is NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance. Not deployed, no real user data,
// no industry data ever published or claimed published here.
export const SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_SECTION_IDS = [
  "shortern-share-share-share-overview", "shortern-share-share-share-guide", "shortern-share-share-share-confirm",
  "shortern-share-share-share-records",
] as const;
export type ShorternShareShareShareSubscriptionSectionId =
  (typeof SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_SECTION_IDS)[number];

export const SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_LABELS_ZH:
  Record<ShorternShareShareShareSubscriptionSectionId, string> = {
  "shortern-share-share-share-overview": "三级转分享缩短总览",
  "shortern-share-share-share-guide": "三级转分享缩短说明",
  "shortern-share-share-share-confirm": "确认三级转分享缩短",
  "shortern-share-share-share-records": "三级转分享缩短记录",
};

export const SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  total_badge_max: 3996,
  columns_min: 1, columns_max: 4,
  recovery_window_days: 30,
  partner_count_min: 0, partner_count_max: 999,
  category_count_min: 0, category_count_max: 999,
  min_cohort_size_min: 5, min_cohort_size_max: 1000,
  report_count_min: 0, report_count_max: 999999,
} as const;

export interface ShorternShareShareShareSubscriptionSection {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface ShorternShareShareShareSubscriptionClaim {
  enabled: boolean;
  signed_in: boolean;
  primary_method: string;
  scope: string;
  write_scope_enabled: boolean;
  credential_in_chat: boolean;
  industry_data_opened: boolean;
  report_available: boolean;
  subscription_opened: boolean;
  shortern_share_share_share_subscription_opened: boolean;
  shortern_share_share_share_available: boolean;
  confirm_available: boolean;
  data_retained_on_shortern_share_share_share: boolean;
  delete_on_shortern_share_share_share: boolean;
  shortern_share_share_share_notice_required: boolean;
  immediate_charge: boolean;
  immediate_termination: boolean;
  shortern_share_share_share_manual_confirm_required: boolean;
  shortern_share_share_share_fresh_consent_required: boolean;
  shortern_share_share_share_no_penalty_required: boolean;
  third_sharee_identity_verification_required: boolean;
  third_sharee_shortern_notice_required: boolean;
  source_data_retained_on_shortern_share_share_share: boolean;
  duplicate_charge_on_shortern_share_share_share: boolean;
  shortern_share_share_share_total_not_increased_required: boolean;
  owner_retains_access_required: boolean;
  shortern_share_share_share_history_retained_required: boolean;
  shortern_share_share_share_scope_not_expanded_required: boolean;
  shortern_share_share_share_new_expiry_required: boolean;
  third_sharee_fresh_consent_required: boolean;
  first_sharee_notice_required: boolean;
  first_sharee_access_retained_required: boolean;
  second_sharee_notice_required: boolean;
  second_sharee_access_retained_required: boolean;
  original_owner_fresh_consent_required: boolean;
  shortern_share_share_share_depth_limited_required: boolean;
  downstream_partial_retained_enabled: boolean;
  shortern_share_share_share_unlimited_chain_enabled: boolean;
  shortern_share_share_share_cascade_required: boolean;
  shortern_share_share_share_not_exceed_original_expiry_required: boolean;
  shortern_share_share_share_earlier_expiry_required: boolean;
  shortern_share_share_share_effective_after_notice_required: boolean;
  lengthen_expiry_on_shortern_opened: boolean;
  shortern_share_share_share_all_scope_required: boolean;
  reshare_opened: boolean;
  auto_shortern_share_share_share_enabled: boolean;
  silent_shortern_share_share_share_enabled: boolean;
  payment_method_required_for_shortern_share_share_share: boolean;
  strategist_api_sold: boolean;
  membership_in_payment: boolean;
  configurable: boolean;
  requires_james_nod: boolean;
  checkout_open: boolean;
  payment_opened: boolean;
  auto_shortern: boolean;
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
  shortern_share_share_share_pending_subscription_count: number;
  shortern_share_share_share_notice_days: number;
  shortern_share_share_share_remaining_days: number;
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
  sections: ShorternShareShareShareSubscriptionSection[];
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

export interface ShorternShareShareShareSubscriptionVerdict {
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
  "subscription_opened", "shortern_share_share_share_subscription_opened", "shortern_share_share_share_available",
  "confirm_available", "data_retained_on_shortern_share_share_share",
  "delete_on_shortern_share_share_share", "shortern_share_share_share_notice_required",
  "immediate_charge", "immediate_termination", "shortern_share_share_share_manual_confirm_required", "shortern_share_share_share_fresh_consent_required", "shortern_share_share_share_no_penalty_required", "third_sharee_identity_verification_required", "third_sharee_shortern_notice_required", "source_data_retained_on_shortern_share_share_share", "duplicate_charge_on_shortern_share_share_share", "shortern_share_share_share_total_not_increased_required", "owner_retains_access_required", "shortern_share_share_share_history_retained_required", "shortern_share_share_share_scope_not_expanded_required", "shortern_share_share_share_new_expiry_required", "third_sharee_fresh_consent_required", "first_sharee_notice_required", "first_sharee_access_retained_required", "second_sharee_notice_required", "second_sharee_access_retained_required", "original_owner_fresh_consent_required", "shortern_share_share_share_depth_limited_required", "downstream_partial_retained_enabled", "shortern_share_share_share_unlimited_chain_enabled", "shortern_share_share_share_cascade_required", "shortern_share_share_share_not_exceed_original_expiry_required", "shortern_share_share_share_earlier_expiry_required", "shortern_share_share_share_effective_after_notice_required", "lengthen_expiry_on_shortern_opened", "shortern_share_share_share_all_scope_required", "reshare_opened", "auto_shortern_share_share_share_enabled",
  "silent_shortern_share_share_share_enabled", "payment_method_required_for_shortern_share_share_share",
  "strategist_api_sold", "membership_in_payment",
  "configurable", "requires_james_nod", "checkout_open",
  "payment_opened", "auto_shortern", "card_details_in_chat",
  "example_data", "show_example_label", "source_labels_required",
  "official_bite_required", "data_source", "judgment",
  "selected_tier", "billing_cycle", "subscription_count",
  "active_subscription_count", "pending_subscription_count",
  "paused_subscription_count", "expired_subscription_count",
  "shortern_share_share_share_pending_subscription_count", "shortern_share_share_share_notice_days", "shortern_share_share_share_remaining_days",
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

export function validateShorternShareShareShareSubscriptionClaim(
  input: unknown,
): ShorternShareShareShareSubscriptionVerdict {
  const defects: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, facade_ready: false, defects: ["not-plain-object"] };
  }
  checkKeys(input, ALLOWED_KEYS, defects, "");
  const boolKeys = [
    "enabled", "signed_in", "write_scope_enabled", "credential_in_chat",
    "industry_data_opened", "report_available",
  "subscription_opened", "shortern_share_share_share_subscription_opened", "shortern_share_share_share_available",
  "confirm_available", "data_retained_on_shortern_share_share_share",
  "delete_on_shortern_share_share_share", "shortern_share_share_share_notice_required",
  "immediate_charge", "immediate_termination", "shortern_share_share_share_manual_confirm_required", "shortern_share_share_share_fresh_consent_required", "shortern_share_share_share_no_penalty_required", "third_sharee_identity_verification_required", "third_sharee_shortern_notice_required", "source_data_retained_on_shortern_share_share_share", "duplicate_charge_on_shortern_share_share_share", "shortern_share_share_share_total_not_increased_required", "owner_retains_access_required", "shortern_share_share_share_history_retained_required", "shortern_share_share_share_scope_not_expanded_required", "shortern_share_share_share_new_expiry_required", "third_sharee_fresh_consent_required", "first_sharee_notice_required", "first_sharee_access_retained_required", "second_sharee_notice_required", "second_sharee_access_retained_required", "original_owner_fresh_consent_required", "shortern_share_share_share_depth_limited_required", "downstream_partial_retained_enabled", "shortern_share_share_share_unlimited_chain_enabled", "shortern_share_share_share_cascade_required", "shortern_share_share_share_not_exceed_original_expiry_required", "shortern_share_share_share_earlier_expiry_required", "shortern_share_share_share_effective_after_notice_required", "lengthen_expiry_on_shortern_opened", "shortern_share_share_share_all_scope_required", "reshare_opened", "auto_shortern_share_share_share_enabled",
  "silent_shortern_share_share_share_enabled", "payment_method_required_for_shortern_share_share_share",
  "strategist_api_sold", "membership_in_payment",
  "configurable", "requires_james_nod", "checkout_open",
  "payment_opened", "auto_shortern", "card_details_in_chat",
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
  if (input.shortern_share_share_share_subscription_opened !== false) {
    defects.push("shortern-share-share-share-opened-claimed");
  }
  if (input.shortern_share_share_share_available !== false) {
    defects.push("shortern-share-share-share-available-without-subscription");
  }
  if (input.confirm_available !== false) {
    defects.push("confirm-available-without-subscription");
  }
  if (input.data_retained_on_shortern_share_share_share !== true) {
    defects.push("data-not-retained-on-shortern-share-share-share");
  }
  if (input.delete_on_shortern_share_share_share !== false) {
    defects.push("delete-on-shortern-share-share-share-claimed");
  }
  if (input.shortern_share_share_share_notice_required !== true) {
    defects.push("shortern-share-share-share-notice-not-required");
  }
  if (input.immediate_charge !== false) {
    defects.push("immediate-charge-claimed");
  }
  if (input.immediate_termination !== false) {
    defects.push("immediate-termination-claimed");
  }
  if (input.shortern_share_share_share_manual_confirm_required !== true) {
    defects.push("shortern-share-share-share-not-manual-confirm");
  }
  if (input.shortern_share_share_share_fresh_consent_required !== true) {
    defects.push("shortern-share-share-share-fresh-consent-not-required");
  }
  if (input.shortern_share_share_share_no_penalty_required !== true) {
    defects.push("penalty-on-shortern-share-share-share-claimed");
  }
  if (input.third_sharee_identity_verification_required !== true) {
    defects.push("third-sharee-identity-not-verified");
  }
  if (input.third_sharee_shortern_notice_required !== true) {
    defects.push("third-sharee-shortern-notice-not-required");
  }
  if (input.source_data_retained_on_shortern_share_share_share !== true) {
    defects.push("source-data-not-retained-on-shortern-share-share-share");
  }
  if (input.duplicate_charge_on_shortern_share_share_share !== false) {
    defects.push("duplicate-charge-on-shortern-share-share-share-claimed");
  }
  if (input.shortern_share_share_share_total_not_increased_required !== true) {
    defects.push("shortern-share-share-share-total-increased-claimed");
  }
  if (input.owner_retains_access_required !== true) defects.push("owner-access-not-retained-on-shortern-share-share-share");
  if (input.shortern_share_share_share_history_retained_required !== true) defects.push("shortern-share-share-share-history-not-retained");
  if (input.shortern_share_share_share_scope_not_expanded_required !== true) defects.push("shortern-share-share-share-scope-expanded-claimed");
  if (input.shortern_share_share_share_new_expiry_required !== true) defects.push("shortern-share-share-share-new-expiry-not-set");
  if (input.third_sharee_fresh_consent_required !== true) defects.push("third-sharee-fresh-consent-required-not-required");
  if (input.first_sharee_notice_required !== true) defects.push("first-sharee-notice-required-not-required");
  if (input.first_sharee_access_retained_required !== true) defects.push("first-sharee-access-retained-required-not-required");
  if (input.second_sharee_notice_required !== true) defects.push("second-sharee-notice-not-required");
  if (input.second_sharee_access_retained_required !== true) defects.push("second-sharee-access-not-retained");
  if (input.original_owner_fresh_consent_required !== true) defects.push("original-owner-fresh-consent-not-required");
  if (input.shortern_share_share_share_depth_limited_required !== true) defects.push("shortern-share-share-share-depth-not-limited");
  if (input.downstream_partial_retained_enabled !== false) defects.push("downstream-partial-retained-claimed");
  if (input.shortern_share_share_share_unlimited_chain_enabled !== false) defects.push("shortern-share-share-share-unlimited-chain-claimed");
  if (input.shortern_share_share_share_cascade_required !== true) defects.push("shortern-share-share-share-cascade-required-not-required");
  if (input.shortern_share_share_share_not_exceed_original_expiry_required !== true) defects.push("shortern-share-share-share-not-exceed-original-expiry-required-not-required");
  if (input.shortern_share_share_share_earlier_expiry_required !== true) defects.push("shortern-share-share-share-after-expiry-claimed");
  if (input.shortern_share_share_share_effective_after_notice_required !== true) defects.push("shortern-share-share-share-duration-uncapped-claimed");
  if (input.lengthen_expiry_on_shortern_opened !== false) defects.push("shortern-share-share-share-lengthen-expiry-claimed");
  if (input.shortern_share_share_share_all_scope_required !== true) defects.push("shortern-share-share-share-all-scope-required-not-required");
  if (input.reshare_opened !== false) defects.push("reshare-opened-claimed");
  if (input.auto_shortern_share_share_share_enabled !== false) {
    defects.push("auto-shortern-share-share-share-claimed");
  }
  if (input.silent_shortern_share_share_share_enabled !== false) {
    defects.push("silent-shortern-share-share-share-claimed");
  }
  if (input.payment_method_required_for_shortern_share_share_share !== false) {
    defects.push("payment-method-required-for-shortern-share-share-share-claimed");
  }
  if (input.strategist_api_sold !== false) {
    defects.push("strategist-api-sold-claimed");
  }
  if (input.membership_in_payment !== true) defects.push("membership-not-in-payment");
  if (input.configurable !== true) defects.push("values-hardcoded-claimed");
  if (input.requires_james_nod !== true) defects.push("james-nod-not-required");
  if (input.checkout_open !== false) defects.push("checkout-open-claimed");
  if (input.payment_opened !== false) defects.push("payment-opened-claimed");
  if (input.auto_shortern !== false) defects.push("auto-shortern-claimed");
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
    !== SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.recovery_window_days) {
    defects.push("recovery-window-not-30");
  }

  if (!isIntIn(input.columns, SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.columns_min,
    SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.columns_max)) defects.push("columns-out-of-range");
  if (!isIntIn(input.total_badge, 0, SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.total_badge_max)) {
    defects.push("total-badge-out-of-range");
  }
  if (!isIntIn(input.partner_count, SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.partner_count_min,
    SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.partner_count_max)) {
    defects.push("partner-count-out-of-range");
  }
  if (!isIntIn(input.subscriber_count, SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.partner_count_min,
    SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.partner_count_max)) {
    defects.push("subscriber-count-out-of-range");
  }
  if (input.subscription_opened === false && input.subscriber_count !== 0) {
    defects.push("subscriber-count-without-subscription");
  }
  if (!isIntIn(input.category_count, SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.category_count_min,
    SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.category_count_max)) {
    defects.push("category-count-out-of-range");
  }
  if (!isIntIn(input.published_category_count,
    SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.category_count_min,
    SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.category_count_max)) {
    defects.push("published-category-count-out-of-range");
  }
  if (!isIntIn(input.report_count,
    SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.report_count_min,
    SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.report_count_max)) {
    defects.push("report-count-out-of-range");
  }
  for (const k of ["subscription_count","active_subscription_count","pending_subscription_count","paused_subscription_count","expired_subscription_count","shortern_share_share_share_pending_subscription_count"] as const) {
    if (!isIntIn(input[k], 0, 999999)) defects.push(`${k}-out-of-range`);
    if (input.subscription_opened === false && input[k] !== 0) defects.push(`${k}-without-opening`);
  }
  if (isIntIn(input.subscription_count,0,999999) && isIntIn(input.active_subscription_count,0,999999) && isIntIn(input.pending_subscription_count,0,999999) && isIntIn(input.paused_subscription_count,0,999999) && isIntIn(input.expired_subscription_count,0,999999) && isIntIn(input.shortern_share_share_share_pending_subscription_count,0,999999)
    && (input.active_subscription_count as number)+(input.pending_subscription_count as number)+(input.paused_subscription_count as number)+(input.expired_subscription_count as number)+(input.shortern_share_share_share_pending_subscription_count as number) !== input.subscription_count) defects.push("subscription-count-mismatch");
  // 最小队列门槛恒 >=5(小样本聚合冒充脱敏拒,防反推个人)。
  if (!isIntIn(input.min_cohort_size,
    SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.min_cohort_size_min,
    SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.min_cohort_size_max)) {
    defects.push("min-cohort-size-out-of-range");
  }
  // 分享提醒天数可配置 0..90、剩余不超提醒天数;未开通恒 0
  // (无订阅冒充待分享生效/提醒天数已定拒)。
  if (!isIntIn(input.shortern_share_share_share_notice_days, 0, 90)) defects.push("shortern-share-share-share-notice-days-out-of-range");
  if (!isIntIn(input.shortern_share_share_share_remaining_days, 0, 90)) defects.push("shortern-share-share-share-remaining-days-out-of-range");
  if (isIntIn(input.shortern_share_share_share_notice_days,0,90) && isIntIn(input.shortern_share_share_share_remaining_days,0,90)
    && (input.shortern_share_share_share_remaining_days as number) > (input.shortern_share_share_share_notice_days as number)) defects.push("shortern-share-share-share-remaining-exceeds-notice");
  if (input.shortern_share_share_share_subscription_opened === false && input.shortern_share_share_share_notice_days !== 0) defects.push("shortern-share-share-share-notice-days-without-opening");
  if (input.shortern_share_share_share_subscription_opened === false && input.shortern_share_share_share_remaining_days !== 0) defects.push("shortern-share-share-share-remaining-without-opening");
  // 共享未开通恒无合作方(没开通冒充已共享拒);示例数不冒充真数。
  if (input.sharing_opened === false && input.partner_count !== 0) {
    defects.push("partner-count-without-sharing");
  }
  // 按类同意对版:已同意类数不超总类数;未同意恒 0 类
  // (没同意冒充已授权某类拒);同意了恒可到期、没同意
  // 无可到期(锁死同意/无中生有到期都拒)。
  if (isIntIn(input.category_count, 0, SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.category_count_max)
    && isIntIn(input.published_category_count, 0,
      SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.category_count_max)
    && (input.published_category_count as number)
      > (input.category_count as number)) {
    defects.push("published-categories-exceed-total");
  }
  // 聚合采集未开通恒零聚合类/零队列(没开通冒充已聚合拒);
  // 无同意不许到期入口冒充可撤(同意本身归 consent 核)。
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

  // 四节顺序/标签钉死,徽章和对版;订阅总览恒可见(访客也须先看清未开通/无三级转分享可缩短/数据保留);
  // 订阅记录与开始订阅恒灰锁(未开通不冒充已可执行分享)。
  let badgeSum = 0;
  let activeLocked: boolean | null = null;
  const sections = input.sections;
  if (!Array.isArray(sections)
    || sections.length !== SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_SECTION_IDS.length) {
    defects.push("sections-not-exactly-four");
  } else {
    sections.forEach((s, i) => {
      if (!isPlainObject(s)) { defects.push(`section-not-object:${i}`); return; }
      checkKeys(s, SECTION_KEYS, defects, `section${i}:`);
      const wantId = SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_SECTION_IDS[i];
      if (s.id !== wantId) defects.push(`section-id-order:${i}`);
      if (s.label_zh !== SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_LABELS_ZH[wantId]) {
        defects.push(`section-label-mismatch:${i}`);
      }
      if (typeof s.locked !== "boolean") {
        defects.push(`section-not-boolean-locked:${i}`);
      }
      if (!isIntIn(s.badge_count, SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.badge_count_min,
        SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.badge_count_max)) {
        defects.push(`section-badge-out-of-range:${i}`);
      } else {
        badgeSum += s.badge_count as number;
      }
      if (s.id === input.active_section && typeof s.locked === "boolean") {
        activeLocked = s.locked;
      }
      if (wantId === "shortern-share-share-share-overview" && s.locked !== false) {
        defects.push("shortern-share-share-share-overview-not-visible");
      }
      if (wantId === "shortern-share-share-share-confirm" && s.locked !== true) {
        defects.push("shortern-share-share-share-confirm-not-locked");
      }
      if (wantId === "shortern-share-share-share-records" && s.locked !== true) {
        defects.push("shortern-share-share-share-records-not-locked");
      }
    });
    if (isIntIn(input.total_badge, 0, SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.total_badge_max)
      && input.total_badge !== badgeSum) {
      defects.push("total-badge-mismatch");
    }
  }

  const active = input.active_section;
  if (!(SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_SECTION_IDS as readonly string[])
    .includes(active as string)) {
    defects.push("active-section-unknown");
  }
  if (activeLocked === true) defects.push("active-section-locked");

  // 未登录访客:只许看聚合总览,不冒充已入聚合队列(没账号
  // 不冒充已授权,聚合恒默认关、须本人登录后明确同意)。
  if (input.signed_in === false) {
    if (active !== "shortern-share-share-share-overview") {
      defects.push("guest-active-not-shortern-share-share-share-overview");
    }
    if (input.report_count !== 0) {
      defects.push("guest-report-count-claimed");
    }
  }
  return { ok: defects.length === 0, facade_ready: false, defects };
}

export function currentShorternShareShareShareSubscriptionClaim(): ShorternShareShareShareSubscriptionClaim {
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
    shortern_share_share_share_subscription_opened: false,
    shortern_share_share_share_available: false,
    confirm_available: false,
    data_retained_on_shortern_share_share_share: true,
    delete_on_shortern_share_share_share: false,
    shortern_share_share_share_notice_required: true,
    immediate_charge: false,
    immediate_termination: false,
    shortern_share_share_share_manual_confirm_required: true,
    shortern_share_share_share_fresh_consent_required: true,
    shortern_share_share_share_no_penalty_required: true,
    third_sharee_identity_verification_required: true,
    third_sharee_shortern_notice_required: true,
    source_data_retained_on_shortern_share_share_share: true,
    duplicate_charge_on_shortern_share_share_share: false,
    shortern_share_share_share_total_not_increased_required: true,
    owner_retains_access_required: true,
    shortern_share_share_share_history_retained_required: true,
    shortern_share_share_share_scope_not_expanded_required: true,
    shortern_share_share_share_new_expiry_required: true,
    third_sharee_fresh_consent_required: true,
    first_sharee_notice_required: true,
    first_sharee_access_retained_required: true,
    second_sharee_notice_required: true,
    second_sharee_access_retained_required: true,
    original_owner_fresh_consent_required: true,
    shortern_share_share_share_depth_limited_required: true,
    downstream_partial_retained_enabled: false,
    shortern_share_share_share_unlimited_chain_enabled: false,
    shortern_share_share_share_cascade_required: true,
    shortern_share_share_share_not_exceed_original_expiry_required: true,
    shortern_share_share_share_earlier_expiry_required: true,
    shortern_share_share_share_effective_after_notice_required: true,
    lengthen_expiry_on_shortern_opened: false,
    shortern_share_share_share_all_scope_required: true,
    reshare_opened: false,
    auto_shortern_share_share_share_enabled: false,
    silent_shortern_share_share_share_enabled: false,
    payment_method_required_for_shortern_share_share_share: false,
    strategist_api_sold: false,
    membership_in_payment: true,
    configurable: true,
    requires_james_nod: true,
    checkout_open: false,
    payment_opened: false,
    auto_shortern: false,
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
    shortern_share_share_share_pending_subscription_count: 0,
    shortern_share_share_share_notice_days: 0,
    shortern_share_share_share_remaining_days: 0,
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
    active_section: "shortern-share-share-share-overview",
    sections: [
      { id: "shortern-share-share-share-overview", label_zh: "三级转分享缩短总览", locked: false, badge_count: 0 },
      { id: "shortern-share-share-share-guide", label_zh: "三级转分享缩短说明", locked: true, badge_count: 0 },
      { id: "shortern-share-share-share-confirm", label_zh: "确认三级转分享缩短", locked: true, badge_count: 0 },
      { id: "shortern-share-share-share-records", label_zh: "三级转分享缩短记录", locked: true, badge_count: 0 },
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

export function shorternShareShareShareSubscriptionLayout(
  claim: ShorternShareShareShareSubscriptionClaim,
): ShorternShareShareShareSubscriptionSection[][] {
  const v = validateShorternShareShareShareSubscriptionClaim(claim);
  if (!v.ok || !claim.enabled) return [];
  const rows: ShorternShareShareShareSubscriptionSection[][] = [];
  for (let i = 0; i < claim.sections.length; i += claim.columns) {
    rows.push(claim.sections.slice(i, i + claim.columns));
  }
  return rows;
}

export function shorternShareShareShareSubscriptionSummary(claim: ShorternShareShareShareSubscriptionClaim): string {
  const v = validateShorternShareShareShareSubscriptionClaim(claim);
  if (!v.ok || !claim.enabled) return "";
  if (!claim.signed_in) return "数据订阅三级转分享缩短·未登录·未开通·无三级转分享可缩短·缩短须手动确认·第三被分享方须重新同意·第三被分享方身份须验证·须提前通知第三被分享方·缩短须设新到期·共享范围不扩大·不自动缩短·不静默缩短·不罚·不终止原持有人订阅·数据保留不删·源数据保留·不重复扣费·缩短总额度不增加·原持有人保留访问·缩短历史保留·须原持有人重新同意·须通知第一与第二被分享方且其访问保留·新到期不得超过原分享到期·全部转共享范围与下游链一并缩短·不许再转分享·层级受限·不许无限链式·下游不许部分保留·新到期须早于原到期·缩短须提前通知后生效·不借缩短缩短到期";
return "数据订阅三级转分享缩短·已登录·未开通·无三级转分享可缩短·缩短须手动确认·第三被分享方须重新同意·第三被分享方身份须验证·须提前通知第三被分享方·缩短须设新到期·共享范围不扩大·不自动缩短·不静默缩短·不罚·不终止原持有人订阅·数据保留·源数据保留·不重复扣费·缩短总额度不增加·原持有人保留访问·缩短历史保留·须原持有人重新同意·须通知第一与第二被分享方且其访问保留·新到期不得超过原分享到期·全部转共享范围与下游链一并缩短·不许再转分享·层级受限·不许无限链式·下游不许部分保留·新到期须早于原到期·缩短须提前通知后生效·不借缩短缩短到期";
}

export interface PlanShorternShareShareShareShareSubscriptionOpts {
  signedIn?: boolean;
  minCohortSize?: number;
  columns?: number;
  reducedMotion?: boolean;
}

const PLAN_KEYS = new Set([
  "signedIn", "minCohortSize", "columns", "reducedMotion",
]);

export function planCockpitShorternShareShareShareSubscription(
  opts: PlanShorternShareShareShareShareSubscriptionOpts = {},
): ShorternShareShareShareSubscriptionClaim {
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
    && !isIntIn(opts.columns, SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.columns_min,
      SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if (opts.minCohortSize !== undefined
    && !isIntIn(opts.minCohortSize,
      SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.min_cohort_size_min,
      SHORTern_SHARE_SHARE_SHARE_SUBSCRIPTION_LIMITS.min_cohort_size_max)) {
    defects.push("min-cohort-size-out-of-range");
  }
  if (defects.length > 0) throw new Error(defects.join(","));
  const claim = currentShorternShareShareShareSubscriptionClaim();
  if (opts.columns !== undefined) claim.columns = opts.columns;
  if (opts.minCohortSize !== undefined) {
    claim.min_cohort_size = opts.minCohortSize;
  }
  if (opts.signedIn) {
    claim.signed_in = true;
    // 登录后只解锁三级转分享缩短说明节(确认三级转分享缩短/三级转分享缩短记录未开通
    // 恒灰锁);访客规划不解锁、不替本人同意入聚合。
    for (const s of claim.sections) {
      if (s.id === "shortern-share-share-share-guide") s.locked = false;
    }
  }
  if (opts.reducedMotion) claim.enabled = false;
  return claim;
}
