'use strict';
/** compute_track_check.js — 算力双轨校验（纯逻辑）
 * 掌舵人定（2026-12-19/24）：算力双轨暂定为目前较完美、最适合
 * 生存——①用户自带 API Key 一轨（设置「🧠我的大脑」里接入，
 * 平台可开可关，Key 存用户层不进总线）；②平台算力一轨（平台
 * 接算力厂商 API、开通会员卖 Token，算力银行/超市、先交电费
 * 再用电，亦设开关）。有的用户没有 API Key、想直接开通使用，
 * 走②即可，不必先去厂商申请 Key。本件只管双轨可用判定、选轨、
 * 平台余额预留/结算与充值校验：不联网、不调用模型、不碰 Key
 * 值、不落库、不真扣费。铁律：两轨开关独立、关一轨不误伤另
 * 一轨；自动切换须用户事先同意，绝不静默改走平台轨产生扣费，
 * 也绝不偷用用户已停用的 Key；平台轨先有余额才用电、余额永
 * 不为负、不透支；充值去商店买会员/算力，永不去市场；金额与
 * 兑换率未定 price=null、rate=null，不写死、不冒充已开通可售；
 * 两轨都不可用时把两条出路都明示，不卡死用户。 */
const { deriveKeyStatus } = require('./api_key_check.js');
const { TIERS } = require('./tier_charts.js');
const TRACKS = Object.freeze(['byo_key', 'platform']);
const PREFERENCES = Object.freeze(['auto', 'byo_key_only', 'platform_only']);
const PLATFORM_MIN_TIER = 'entry'; // entitlement platform_compute 草案口径
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer'];
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0, price: null,
    track: null, usable: false, ...extra };
}
function isId(v) { return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128; }
function isNonNegInt(v) { return Number.isInteger(v) && v >= 0; }
function hasCredentialField(obj) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of Object.keys(obj)) {
    if (CREDENTIAL_FIELDS.includes(k)) return k;
    const v = obj[k];
    if (v && typeof v === 'object') { const hit = hasCredentialField(v); if (hit) return hit; }
  }
  return null;
}
function tierRank(id) { return TIERS.findIndex((t) => t.id === id); }
/** 政策校验：双轨独立开关、切换须同意、先充值后用电、价未定。 */
function validateComputePolicy(p = {}) {
  const errors = [];
  if (p.singleTrackOnly) errors.push('dual_track_required');
  if (p.sharedSwitch) errors.push('switches_must_be_independent');
  if (p.silentFallbackToPlatform) errors.push('fallback_needs_user_consent');
  if (p.useDisabledKey) errors.push('never_use_disabled_key');
  if (p.platformOverdraft) errors.push('no_overdraft_prepaid_only');
  if (p.chargeBeforeBalance) errors.push('prepaid_balance_first');
  if (p.topupAtMarket) errors.push('topup_at_shop_never_market');
  if (p.keyToBus) errors.push('key_never_to_bus');
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  if (p.rate !== undefined && p.rate !== null) errors.push('rate_null_until_priced');
  if (p.noKeyNoService) errors.push('no_key_users_use_platform_track');
  return { ok: errors.length === 0, errors, charge: 0, price: null, rate: null };
}
/** 派生双轨可用性：自带轨看 Key 状态，平台轨看开关/档位/余额。 */
function deriveComputeAvailability(input = {}) {
  if (hasCredentialField(input)) return stop('credential_field_rejected');
  const pol = validateComputePolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.userId)) return stop('invalid_id');
  if (tierRank(input.tierId) < 0) return stop('unknown_tier');
  const balance = input.platformBalanceTokens === undefined ? 0
    : input.platformBalanceTokens;
  if (!isNonNegInt(balance)) return stop('bad_balance');
  const key = deriveKeyStatus({ userId: input.userId, today: input.today,
    record: input.keyRecord || null,
    platformSwitchOff: Boolean(input.byoSwitchOff) });
  if (!key.ok) return stop('bad_key_status', { keyReason: key.reason });
  const byo = { track: 'byo_key', switchOn: !input.byoSwitchOff,
    usable: Boolean(key.usable), keyState: key.state,
    nextStep: key.nextStep };
  const tierOk = Boolean(input.isAdmin) ||
    tierRank(input.tierId) >= tierRank(PLATFORM_MIN_TIER);
  const platform = { track: 'platform', switchOn: !input.platformSwitchOff,
    tierOk, minTier: PLATFORM_MIN_TIER, balanceTokens: balance,
    usable: !input.platformSwitchOff && tierOk && balance > 0,
    nextStep: input.platformSwitchOff ? 'wait_platform_open'
      : !tierOk ? 'open_membership_at_shop'
      : balance > 0 ? 'ready' : 'topup_at_shop' };
  return { decision: 'availability', ok: true, byo, platform,
    anyUsable: byo.usable || platform.usable,
    charge: 0, price: null, rate: null };
}
/** 选轨：按用户偏好；自动切换只在事先同意时，防静默扣费。 */
function chooseComputeTrack(input = {}) {
  const avail = deriveComputeAvailability(input);
  if (!avail.ok) return avail;
  const pref = input.preference || 'auto';
  if (!PREFERENCES.includes(pref)) return stop('unknown_preference');
  const consent = Boolean(input.autoFallbackConsent);
  const pick = (track, switched) => ({ decision: 'track_chosen', ok: true,
    track, usable: true, switched: Boolean(switched),
    billedTo: track === 'platform' ? 'platform_balance' : 'user_own_key',
    charge: 0, price: null, rate: null });
  const none = (reason) => ({ decision: 'no_track', ok: true, track: null,
    usable: false, reason,
    options: [
      { track: 'byo_key', action: 'connect_key_in_my_brain' },
      { track: 'platform', action: avail.platform.nextStep === 'ready'
        ? 'use_platform' : avail.platform.nextStep, where: 'shop' }],
    charge: 0, price: null, rate: null });
  if (pref === 'byo_key_only') {
    return avail.byo.usable ? pick('byo_key') : none('byo_not_usable');
  }
  if (pref === 'platform_only') {
    return avail.platform.usable ? pick('platform') : none('platform_not_usable');
  }
  const first = input.preferredFirst === 'platform' ? 'platform' : 'byo_key';
  const second = first === 'platform' ? 'byo_key' : 'platform';
  const slot=(t)=>t==='byo_key'?avail.byo:avail.platform;
  if (slot(first).usable) return pick(first);
  if (slot(second).usable) {
    // 首选轨本已接通却失效（如 Key 无效/额度尽）才算「切换」，
    // 改走另一轨可能产生扣费，须事先同意；根本没接 Key 的用户
    // 直接走平台轨是开通正路，不算静默切换。
    const firstEngaged = first === 'byo_key'
      ? !['not_connected', 'revoked'].includes(avail.byo.keyState)
      : avail.platform.balanceTokens > 0;
    if (firstEngaged && !consent) return none('fallback_needs_consent');
    return pick(second, firstEngaged);
  }
  return none('no_usable_track');
}
/** 平台轨预留：先有余额才用电，预留不超余额、不透支。 */
function reserveCompute(input = {}) {
  if (hasCredentialField(input)) return stop('credential_field_rejected');
  if (!isId(input.userId) || !isId(input.requestId)) return stop('invalid_id');
  if (!isNonNegInt(input.balanceTokens) || !isNonNegInt(input.reservedTokens) ||
      !Number.isInteger(input.estimateTokens) || input.estimateTokens <= 0) {
    return stop('bad_tokens');
  }
  if (input.platformSwitchOff) return stop('platform_switch_off');
  const free = input.balanceTokens - input.reservedTokens;
  if (free < 0) return stop('reserved_exceeds_balance');
  if (input.estimateTokens > free) {
    return { decision: 'insufficient_balance', ok: true, usable: false,
      track: 'platform', freeTokens: free,
      shortfallTokens: input.estimateTokens - free,
      nextStep: 'topup_at_shop', where: 'shop',
      charge: 0, price: null, rate: null };
  }
  return { decision: 'reserved', ok: true, usable: true, track: 'platform',
    requestId: input.requestId, reservedTokens: input.estimateTokens,
    freeAfterTokens: free - input.estimateTokens,
    charge: 0, price: null, rate: null };
}
/** 平台轨结算：按实际用量扣、退差额，超预留须余额够否则明示。 */
function settleCompute(input = {}) {
  if (hasCredentialField(input)) return stop('credential_field_rejected');
  if (!isId(input.userId) || !isId(input.requestId)) return stop('invalid_id');
  if (!isNonNegInt(input.balanceTokens) || !isNonNegInt(input.reservedTokens) ||
      !isNonNegInt(input.actualTokens)) return stop('bad_tokens');
  if (input.alreadySettled) {
    return { decision: 'unchanged', ok: true, track: 'platform',
      balanceTokens: input.balanceTokens, chargedTokens: 0,
      changed: false, charge: 0, price: null, rate: null };
  }
  if (input.actualTokens > input.balanceTokens) {
    return { decision: 'insufficient_balance', ok: true, usable: false,
      track: 'platform', balanceTokens: input.balanceTokens,
      shortfallTokens: input.actualTokens - input.balanceTokens,
      nextStep: 'topup_at_shop', where: 'shop',
      charge: 0, price: null, rate: null };
  }
  return { decision: 'settled', ok: true, track: 'platform',
    requestId: input.requestId, chargedTokens: input.actualTokens,
    refundedTokens: Math.max(0, input.reservedTokens - input.actualTokens),
    balanceTokens: input.balanceTokens - input.actualTokens,
    changed: input.actualTokens > 0, charge: 0, price: null, rate: null };
}
/** 充值校验：去商店不开市场；价/兑换率未定不冒充可买。 */
function checkTopup(input = {}) {
  if (hasCredentialField(input)) return stop('credential_field_rejected');
  if (!isId(input.userId)) return stop('invalid_id');
  if (input.where === 'market') return stop('topup_at_shop_never_market');
  if (!Number.isInteger(input.tokens) || input.tokens <= 0) return stop('bad_tokens');
  if (input.platformSwitchOff) return stop('platform_switch_off');
  return { decision: 'topup_ready', ok: true, track: 'platform',
    tokens: input.tokens, where: 'shop', purchasable: false,
    reason: 'price_not_set', charge: 0, price: null, rate: null };
}
module.exports = { TRACKS, PREFERENCES, PLATFORM_MIN_TIER,
  validateComputePolicy, deriveComputeAvailability, chooseComputeTrack,
  reserveCompute, settleCompute, checkTopup };
