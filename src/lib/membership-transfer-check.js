'use strict';
/** membership_transfer_check.js — 会员剩余期转让判定（纯逻辑）
 * 与 gift_membership（买新赠送）分工：本件管已付费会员把剩余期
 * 无偿转给另一已有账号。铁律：不许转卖（收钱即拒）、双方同意、
 * 到期日不变（转让不延长期）、数据/存储/开关不随转（只转档位
 * 剩余期，接收方数据主权独立）、转出方回落免费且数据保留、
 * 赠送/试用/管理员授予期不可转、每周期至多转一次、接收方已有
 * 同档或更高付费期不叠加冒充。price=null、charge=0、sellable=0，
 * 去商店永不去市场；只判定不落库不真转。 */
const { TIERS } = require('./tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);
const CREDENTIAL_FIELDS = ['apiKey','api_key','password','secret','token',
  'cardNumber','cvv','iban','authorization','bearer'];
function findCredential(v, seen = new Set()) {
  if (!v || typeof v !== 'object' || seen.has(v)) return null;
  seen.add(v);
  for (const [k, val] of Object.entries(v)) {
    if (CREDENTIAL_FIELDS.includes(k)) return k;
    const hit = findCredential(val, seen);
    if (hit) return hit;
  }
  return null;
}
function stop(reason, extra) {
  return { ok: false, decision: 'stop', reason, charge: 0, price: null,
    sellable: 0, destination: 'shop', transferred: false, ...extra };
}
function validateTransferPolicy(p = {}) {
  const errors = [];
  if (p.allowResale) errors.push('resale_never_allowed');
  if (p.extendOnTransfer) errors.push('expiry_never_extended');
  if (p.transferData) errors.push('data_never_transfers');
  if (p.oneSided) errors.push('both_sides_must_consent');
  const max = p.maxTransfersPerPeriod === undefined ? 1 : p.maxTransfersPerPeriod;
  if (!Number.isInteger(max) || max < 1 || max > 3) errors.push('max_transfers_out_of_bounds');
  return { ok: errors.length === 0, errors, maxTransfersPerPeriod: max,
    charge: 0, price: null, sellable: 0 };
}
function checkMembershipTransfer(input = {}) {
  const cred = findCredential(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateTransferPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  const { fromUserId, toUserId, tier } = input;
  if (!fromUserId || !toUserId) return stop('user_id_required');
  if (fromUserId === toUserId) return stop('cannot_transfer_to_self');
  if (!TIER_IDS.includes(tier)) return stop('unknown_tier');
  if (tier === 'free') return stop('free_tier_nothing_to_transfer');
  if (input.isAdminGrant) return stop('admin_grant_not_transferable');
  if (input.source === 'gift' || input.source === 'trial' ||
      input.source === 'admin_grant')
    return stop('non_paid_period_not_transferable', { source: input.source });
  if (input.source !== 'paid') return stop('paid_source_must_be_proven');
  if (input.considerationPaid || input.resalePrice > 0)
    return stop('resale_never_allowed');
  if (!input.fromConsent || !input.toConsent)
    return stop('both_sides_must_consent');
  if (!input.toAccountExists) return stop('recipient_account_must_exist');
  if (input.toAccountBanned) return stop('recipient_account_banned');
  const remaining = input.remainingDays;
  if (!Number.isFinite(remaining) || remaining <= 0)
    return stop('no_remaining_period');
  const done = input.transfersThisPeriod || 0;
  if (!Number.isInteger(done) || done < 0) return stop('bad_transfer_count');
  if (done >= pol.maxTransfersPerPeriod)
    return stop('transfer_limit_reached', { maxTransfersPerPeriod: pol.maxTransfersPerPeriod });
  const toIdx = TIER_IDS.indexOf(input.toTier || 'free');
  if (toIdx < 0) return stop('unknown_recipient_tier');
  if (toIdx >= TIER_IDS.indexOf(tier) && (input.toRemainingDays || 0) > 0)
    return stop('recipient_already_covered_no_stacking',
      { toTier: input.toTier, toRemainingDays: input.toRemainingDays });
  return { ok: true, decision: 'transfer_allowed', tier,
    remainingDays: remaining, expiryUnchanged: true, extendedDays: 0,
    fromTierAfter: 'free', fromDataRetained: true,
    toTierAfter: tier, dataTransferred: false, storageTransferred: false,
    switchesReDerivedForRecipient: true, charge: 0, price: null,
    sellable: 0, destination: 'shop', transferred: false,
    note: '判定通过，宿主落库后才真转' };
}
module.exports = { checkMembershipTransfer, validateTransferPolicy };
