'use strict';
/** account_deletion_check.js — 会员账号注销判定（纯逻辑）
 * 会员管理下一步：用户主动注销账号怎样合规。与 cancel
 * （取消订阅、账号还在）/expiry_sweep（到期回落免费）/
 * ban（平台封号）分工，专管「用户自己删账号」这一面：
 * - 注销只许本人发起，须验身份 + 明确确认，防盗号删号；
 * - 注销前必须提供数据导出，未导出未放弃不许执行
 *   （数据主权在用户，删前先给拿走的机会）；
 * - 宽限期（草案默认 30 天，宿主可配置 7–90，非定版）
 *   内可撤销、数据保留、存储未释放；宽限期满才真删
 *   并释放存储、收回全部开关，不可逆明示；
 * - 活跃订阅随注销在周期末取消、不再扣款；欠款未清、
 *   开发者待结算未付、在架产品未下架/转移、群主身份
 *   未转移，一律先清再删，不许删完留烂账；
 * - 法律保全（legal hold）期间不许删，明说原因类别
 *   不泄细节；管理员账号不走公共注销流程（防误删
 *   平台根账号，另走保留流程）；
 * - 依法须留的账务记录与账号数据分开：执行后账号
 *   数据删除，账务留存标记明示，不冒充全删。
 * 本件只判定意图：不联网不删数据不落库，price=null、
 * sellable=0、charge=0。 */
const { TIERS } = require('./tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);

const DEFAULT_POLICY = Object.freeze({ recoveryGraceDays: 30 });
const PHASES = ['request', 'execute'];
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer',
  'cardNumber', 'bankAccount', 'paymentMethod'];

function base(extra) {
  return { charge: 0, price: null, sellable: 0, destination: 'shop',
    ...extra };
}
function stop(reason, extra) {
  return base({ decision: 'stop', ok: false, reason,
    dataDeleted: false, storageFreed: false, ...extra });
}
function isId(v) {
  return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128;
}
function isCount(v) { return Number.isInteger(v) && v >= 0 && v <= 1000000; }
function isCents(v) { return Number.isInteger(v) && v >= 0 && v <= 100000000; }
function hasCredentialField(obj) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of Object.keys(obj)) {
    if (CREDENTIAL_FIELDS.includes(k)) return k;
    const v = obj[k];
    if (v && typeof v === 'object') {
      const hit = hasCredentialField(v); if (hit) return hit;
    }
  }
  return null;
}

function validateDeletionPolicy(policy) {
  const p = { ...DEFAULT_POLICY };
  if (policy === undefined) return { ok: true, policy: p };
  if (!policy || typeof policy !== 'object' || Array.isArray(policy)) {
    return { ok: false, reason: 'invalid_policy' };
  }
  for (const k of Object.keys(policy)) {
    if (!(k in DEFAULT_POLICY)) return { ok: false, reason: 'invalid_policy' };
    if (!Number.isInteger(policy[k])) return { ok: false, reason: 'invalid_policy' };
    p[k] = policy[k];
  }
  if (p.recoveryGraceDays < 7 || p.recoveryGraceDays > 90) {
    return { ok: false, reason: 'invalid_policy' };
  }
  return { ok: true, policy: p };
}

/** 判定一次账号注销请求/执行是否合规。input:
 * { userId, tier, phase, requestedBySelf, identityVerified,
 *   confirmationMatches, exportOffered, exportCompletedOrWaived,
 *   activeSubscription?, outstandingBalanceCents?,
 *   pendingPayoutCents?, publishedProducts?, groupOwnerships?,
 *   legalHold?, isAdmin?, daysSinceRequest?, policy? } */
function checkAccountDeletion(input) {
  if (!input || typeof input !== 'object') return stop('invalid_input');
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  if (!isId(input.userId)) return stop('invalid_user');
  if (!TIER_IDS.includes(input.tier)) return stop('invalid_tier');
  if (!PHASES.includes(input.phase)) return stop('invalid_phase');
  const counts = ['publishedProducts', 'groupOwnerships'];
  for (const k of counts) {
    if (input[k] !== undefined && !isCount(input[k])) {
      return stop('invalid_count', { field: k });
    }
  }
  for (const k of ['outstandingBalanceCents', 'pendingPayoutCents']) {
    if (input[k] !== undefined && !isCents(input[k])) {
      return stop('invalid_amount', { field: k });
    }
  }
  if (input.daysSinceRequest !== undefined
    && (!Number.isInteger(input.daysSinceRequest)
      || input.daysSinceRequest < 0 || input.daysSinceRequest > 3650)) {
    return stop('invalid_days_since_request');
  }
  const pol = validateDeletionPolicy(input.policy);
  if (!pol.ok) return stop(pol.reason);
  const grace = pol.policy.recoveryGraceDays;

  if (input.isAdmin === true) {
    return stop('admin_account_not_via_public_flow',
      { decision: 'not_applicable' });
  }
  if (input.requestedBySelf !== true) return stop('only_self_can_delete');
  if (input.identityVerified !== true) return stop('identity_not_verified');
  if (input.confirmationMatches !== true) {
    return stop('confirmation_not_matched');
  }
  if (input.legalHold === true) return stop('legal_hold_blocks_deletion');
  if (input.exportOffered !== true) return stop('export_must_be_offered');
  if (input.exportCompletedOrWaived !== true) {
    return base({ decision: 'export_first', ok: false,
      reason: 'export_or_waive_before_deletion',
      dataDeleted: false, storageFreed: false, reversible: true });
  }

  const blockers = [];
  if ((input.outstandingBalanceCents || 0) > 0) {
    blockers.push('outstanding_balance');
  }
  if ((input.pendingPayoutCents || 0) > 0) blockers.push('pending_payout');
  if ((input.publishedProducts || 0) > 0) {
    blockers.push('published_products_must_delist_or_transfer');
  }
  if ((input.groupOwnerships || 0) > 0) {
    blockers.push('group_ownership_must_transfer');
  }
  if (blockers.length > 0) {
    return base({ decision: 'blocked', ok: false,
      reason: 'clear_blockers_before_deletion', blockers,
      dataDeleted: false, storageFreed: false, reversible: true });
  }

  if (input.phase === 'request') {
    return base({ decision: 'schedule_deletion', ok: true,
      reason: 'deletion_scheduled_with_grace',
      recoveryGraceDays: grace, deletionEffectiveInDays: grace,
      reversible: true, dataRetainedDuringGrace: true,
      dataDeleted: false, storageFreed: false,
      subscriptionCancelsAtPeriodEnd: input.activeSubscription === true,
      furtherCharge: 0 });
  }
  // execute
  const waited = input.daysSinceRequest === undefined
    ? 0 : input.daysSinceRequest;
  if (waited < grace) {
    return base({ decision: 'grace_not_elapsed', ok: false,
      reason: 'recovery_grace_not_elapsed',
      recoveryGraceDays: grace, daysRemaining: grace - waited,
      reversible: true, dataDeleted: false, storageFreed: false });
  }
  return base({ decision: 'execute_deletion', ok: true,
    reason: 'grace_elapsed_delete_account',
    reversible: false, irreversible: true,
    dataDeleted: true, storageFreed: true, switchesRevoked: true,
    subscriptionCancelsAtPeriodEnd: input.activeSubscription === true,
    furtherCharge: 0,
    legallyRetained: ['billing_records'] });
}

module.exports = { checkAccountDeletion, validateDeletionPolicy,
  DEFAULT_POLICY };
