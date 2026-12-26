'use strict';
/** listing_review_check.js — 开发产品上架审核校验（纯逻辑）
 * 分工：dev_market_check 管「能不能提交到 pending_review」
 * （类目/会员档/逐国合规/权利声明），本件专管待审之后
 * 「谁审、怎样批/拒/退回改」；review_check 管冻结违规
 * 案件复核，与上架审核无关，不混。
 * 掌舵人定（2026-12-24 21:56-22:04）：虚拟世界改用户卖
 * 开发产品市场，避每个国家商品法律，成专业科技平台。
 * 落法：审核人必须是平台审核角色、永不卖家自审自批，
 * 大脑/AI 只备材料不落终判；自动预检任一红线（凭证/
 * 他人个人数据/受监管类/权利缺失）未清不许批准；批准
 * 须审核清单逐项过（类目/权利许可证/逐国合规/描述属实/
 * 无凭证无个人数据），只批已审目标国，扩国须重审；
 * 拒绝须理由码+通知卖家+可申诉，退回改须列明改什么，
 * 改完重提回待审；审核超期只升级不自动批准（超期≠
 * 放行）；已批产品实质变更（类目/许可证/目标国/大版本）
 * 触发重审，小修不触发；内容仍存卖家空间，平台只审
 * 不代写不代卖。判定只到 intent，不真上架不扣款，
 * price=null、commission=0.10（卖出抽成10%默认、商店设置可配置明示、没卖不收）、sellable=0。 */
const { COMMISSION, isValidCommissionRate } = require('./market_logic.js');
const { DEV_CATEGORIES, REJECTED_CATEGORIES,
  checkCountryCompliance } = require('./dev_market_check.js');
const REVIEWER_ROLES = ['platform_reviewer', 'platform_admin'];
const CHECKLIST = ['category_ok', 'rights_license_ok',
  'country_compliance_ok', 'description_truthful',
  'no_credentials', 'no_personal_data'];
const REJECT_REASONS = ['rights_violation', 'credential_or_personal_data',
  'regulated_category', 'country_law', 'misleading_description',
  'malware_or_abuse', 'duplicate_listing'];
const MATERIAL_CHANGES = ['category', 'license', 'target_countries',
  'major_version', 'rights_holder'];
const DEFAULT_SLA_DAYS = 7;
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer'];
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0, price: null,
    commission: COMMISSION, sellable: 0, usable: false, ...extra };
}
function isId(v) { return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128; }
function hasCredentialField(obj) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of Object.keys(obj)) {
    if (CREDENTIAL_FIELDS.includes(k)) return k;
    const v = obj[k];
    if (v && typeof v === 'object') { const hit = hasCredentialField(v); if (hit) return hit; }
  }
  return null;
}
function validateListingReviewPolicy(p = {}) {
  const errors = [];
  if (p.sellerSelfApprove) errors.push('no_seller_self_approve');
  if (p.aiFinalDecision) errors.push('brain_prepares_human_decides');
  if (p.autoApproveOnSlaTimeout) errors.push('sla_timeout_escalates_never_approves');
  if (p.approveAllCountriesFromOneReview) errors.push('approved_countries_only_expand_re_review');
  if (p.rejectWithoutReasonOrAppeal) errors.push('reject_reason_notice_appeal_required');
  if (p.platformWritesOrSellsForUser) errors.push('platform_reviews_only_seller_responsible');
  if (p.price !== undefined && p.price !== null) errors.push('price_null_pending_ruling');
  if (p.commission !== undefined && !isValidCommissionRate(p.commission)) errors.push('commission_rate_invalid_default_0_10_configurable');
  if (p.commissionRate !== undefined && !isValidCommissionRate(p.commissionRate)) errors.push('commission_rate_invalid_default_0_10_configurable');
  return { ok: errors.length === 0, errors, charge: 0, price: null,
    commission: COMMISSION, sellable: 0 };
}
/** 待审判定：approve / reject / request_changes 三出口。 */
function checkListingReview(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  if ('amount' in input || 'paymentMethod' in input || 'price' in input) {
    return stop('payment_fields_not_accepted');
  }
  const pol = validateListingReviewPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.listingId)) return stop('listing_required');
  if (!isId(input.sellerId)) return stop('seller_required');
  if (input.listingState !== 'pending_review') {
    return stop('not_pending_review', { listingState: input.listingState || null });
  }
  // 审核人：平台角色、真人终判、永不卖家自审
  if (!isId(input.reviewerId)) return stop('reviewer_required');
  if (input.reviewerId === input.sellerId) return stop('no_seller_self_approve');
  if (!REVIEWER_ROLES.includes(input.reviewerRole)) {
    return stop('platform_reviewer_only', { reviewerRole: input.reviewerRole || null });
  }
  if (input.reviewerIsAi) return stop('brain_prepares_human_decides');
  const outcome = input.outcome;
  if (!['approve', 'reject', 'request_changes'].includes(outcome)) {
    return stop('unknown_outcome');
  }
  // 超期只升级标记，绝不因此自动批准
  const slaDays = Number.isFinite(input.slaDays) && input.slaDays > 0
    ? input.slaDays : DEFAULT_SLA_DAYS;
  const overdue = Number.isFinite(input.pendingDays) && input.pendingDays > slaDays;
  if (outcome === 'reject') {
    if (!REJECT_REASONS.includes(input.rejectReason)) {
      return stop('reject_reason_required', { allowed: REJECT_REASONS.slice() });
    }
    return { decision: 'allow', ok: true, usable: true, action: 'reject_listing',
      listingId: input.listingId, listingState: 'rejected',
      rejectReason: input.rejectReason, notifySeller: true,
      appealable: true, dataRetained: true, overdue,
      status: 'intent_only_not_executed',
      charge: 0, price: null, commission: COMMISSION, sellable: 0 };
  }
  if (outcome === 'request_changes') {
    const items = input.changeItems;
    if (!Array.isArray(items) || items.length === 0 ||
        !items.every((i) => isId(i))) {
      return stop('change_items_required');
    }
    return { decision: 'allow', ok: true, usable: true,
      action: 'request_listing_changes', listingId: input.listingId,
      listingState: 'changes_requested', changeItems: items.slice(),
      notifySeller: true, resubmitTo: 'pending_review', overdue,
      status: 'intent_only_not_executed',
      charge: 0, price: null, commission: COMMISSION, sellable: 0 };
  }
  // approve：红线未清/清单未全过/逐国未复核，一律不许批
  if (REJECTED_CATEGORIES.includes(input.category)) {
    return stop('category_not_listed', { category: input.category, pendingLegalReview: true });
  }
  if (!DEV_CATEGORIES.includes(input.category)) return stop('unknown_category');
  if (input.containsCredentials) return stop('credentials_in_product_rejected');
  if (input.containsPersonalData) return stop('personal_data_in_product_rejected');
  if (input.ownsRights !== true && input.hasLicense !== true) {
    return stop('rights_declaration_required');
  }
  if (!isId(input.licenseType)) return stop('license_type_required');
  const checklist = input.checklist || {};
  const missing = CHECKLIST.filter((k) => checklist[k] !== true);
  if (missing.length > 0) return stop('checklist_incomplete', { missing });
  const compliance = checkCountryCompliance(input);
  if (!compliance.ok) return stop(compliance.reason, { country: compliance.country || null });
  return { decision: 'allow', ok: true, usable: true, action: 'approve_listing',
    listingId: input.listingId, listingState: 'approved',
    category: input.category, sellerId: input.sellerId,
    reviewerId: input.reviewerId,
    approvedCountries: compliance.checkedCountries,
    expandCountriesRequiresReReview: true,
    contentInSellerSpace: true, sellerResponsible: true,
    platformWritesOrSells: false, overdue,
    status: 'intent_only_not_executed',
    charge: 0, price: null, commission: COMMISSION, sellable: 0 };
}
/** 已批产品变更：实质变更回待审重审，小修保持已批。 */
function checkListingChange(input = {}) {
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  if (!isId(input.listingId)) return stop('listing_required');
  if (input.listingState !== 'approved') return stop('not_approved_listing');
  const changes = input.changes;
  if (!Array.isArray(changes) || changes.length === 0 ||
      !changes.every((c) => isId(c))) {
    return stop('changes_required');
  }
  const material = changes.filter((c) => MATERIAL_CHANGES.includes(c));
  if (material.length > 0) {
    return { decision: 'allow', ok: true, usable: true,
      action: 'send_listing_to_re_review', listingId: input.listingId,
      listingState: 'pending_review', materialChanges: material,
      staysListedDuringReview: false,
      status: 'intent_only_not_executed',
      charge: 0, price: null, commission: COMMISSION, sellable: 0 };
  }
  return { decision: 'allow', ok: true, usable: true,
    action: 'keep_listing_approved', listingId: input.listingId,
    listingState: 'approved', materialChanges: [],
    status: 'intent_only_not_executed',
    charge: 0, price: null, commission: COMMISSION, sellable: 0 };
}
module.exports = { REVIEWER_ROLES, CHECKLIST, REJECT_REASONS,
  MATERIAL_CHANGES, validateListingReviewPolicy,
  checkListingReview, checkListingChange };
