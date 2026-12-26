'use strict';
/** membership_beta_access_check.js — 会员 Beta 抢先体验校验
 * （纯逻辑，图纸行:会员系统）
 * 与 membership_onboarding（开通引导）/membership_addon
 * （单买加量）/master_switch（平台总开关）分工：
 * 本件专管「未正式发布功能先给部分会员试用」，
 * 防拿 Beta 扣住基础功能逼升级、未经同意塞实验、
 * Beta 数据被当正式数据、退出后数据被扣。
 * 铁律：
 *  - 基础/必需功能永不只放 Beta，正式版人人可用；
 *    Beta 只是抢先，不是付费墙新名；
 *  - 须用户显式自愿加入，可随时退出，退出不降档、
 *    不扣数据、不影响正式功能；默认不加入；
 *  - 名额/档位门槛宿主供给可配置，未定版不冒充
 *    承诺；免费档可有公开 Beta 名额不许全关死；
 *  - Beta 须标明未正式、可能变更/下线，下线提前
 *    通知草案默认 14 天可配置 0–90，数据可导出；
 *  - 矩阵社交 OFF_RESERVED 永不进 Beta 名单；
 *    管理员超集同路试用不占用户名额；
 *  - 入口个人中心/设置永不去市场；凭证字段递归
 *    拒绝只报字段名不回显；price=null、sellable=0。 */
const { TIERS } = require('../src/lib/tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);
const VENUES = Object.freeze(['personal_center', 'settings']);
const FORBIDDEN_FIELDS = ['apiKey', 'api_key', 'keyValue',
  'password', 'secret', 'token', 'cardNumber', 'cvv', 'iban',
  'authorization', 'bearer'];
function findForbidden(v, seen = new Set()) {
  if (!v || typeof v !== 'object' || seen.has(v)) return null;
  seen.add(v);
  for (const [k, val] of Object.entries(v)) {
    if (FORBIDDEN_FIELDS.includes(k)) return k;
    const hit = findForbidden(val, seen);
    if (hit) return hit;
  }
  return null;
}
function stop(reason, extra) {
  return { ok: false, decision: 'stop', reason,
    enrolled: false, charge: 0, price: null, sellable: 0,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function validateBetaPolicy(p = {}) {
  const errors = [];
  if (p.essentialOnlyInBeta || p.basicFeaturePaywalled)
    errors.push('essential_features_never_beta_only');
  if (p.autoEnroll || p.optOutOnly)
    errors.push('beta_requires_explicit_opt_in');
  if (p.exitPenalized || p.exitLosesData || p.exitDowngrades)
    errors.push('beta_exit_never_penalized');
  if (p.includesMatrixSocial)
    errors.push('matrix_social_off_reserved_never_beta');
  if (p.betaDataTreatedAsProduction)
    errors.push('beta_data_never_production_truth');
  if (p.noBetaLabel || p.hideInstability)
    errors.push('beta_must_be_labelled_unstable');
  let noticeDays = 14;
  if (p.shutdownNoticeDays !== undefined) {
    if (!Number.isInteger(p.shutdownNoticeDays) ||
        p.shutdownNoticeDays < 0 || p.shutdownNoticeDays > 90)
      errors.push('shutdown_notice_must_be_integer_0_90');
    else noticeDays = p.shutdownNoticeDays;
  }
  return { ok: errors.length === 0, errors, noticeDays,
    noticeIsDraft: p.shutdownNoticeDays === undefined };
}
function checkBetaAccess(input = {}) {
  const bad = findForbidden(input);
  if (bad) return stop('forbidden_field_present', { field: bad });
  const policy = validateBetaPolicy(input.policy || {});
  if (!policy.ok) return stop('invalid_beta_policy',
    { errors: policy.errors });
  if (!TIER_IDS.includes(input.tier))
    return stop('unknown_tier');
  if (input.venue !== undefined && !VENUES.includes(input.venue))
    return stop('beta_entry_personal_center_or_settings');
  if (typeof input.featureId !== 'string' ||
      input.featureId.length === 0)
    return stop('feature_id_required');
  if (input.featureId === 'matrix_social')
    return stop('matrix_social_off_reserved_never_beta');
  if (input.isEssentialFeature)
    return stop('essential_features_never_beta_only');
  // 退出路：随时可退，不查名额/档位
  if (input.action === 'exit') {
    return { ok: true, decision: 'beta_exited',
      featureId: input.featureId, enrolled: false,
      tierUnchanged: true, dataRetained: true,
      dataExportable: true, charge: 0, price: null,
      sellable: 0, matrixSocial: 'OFF_RESERVED' };
  }
  if (input.action !== undefined && input.action !== 'join')
    return stop('unknown_action');
  if (input.optedIn !== true)
    return stop('explicit_opt_in_required');
  // 档位门槛宿主供给；缺省全档可申请（草案）
  const minTier = input.minTier || 'free';
  if (!TIER_IDS.includes(minTier)) return stop('unknown_min_tier');
  const tierOk = input.isAdmin ||
    TIER_IDS.indexOf(input.tier) >= TIER_IDS.indexOf(minTier);
  if (!tierOk) return stop('tier_below_beta_threshold',
    { minTier, action: 'shop' });
  // 名额派生：已占/总名额，声明剩余对不上即停
  let seatsLeft = null;
  if (input.totalSeats !== undefined ||
      input.takenSeats !== undefined) {
    if (!Number.isInteger(input.totalSeats) ||
        input.totalSeats <= 0 ||
        !Number.isInteger(input.takenSeats) ||
        input.takenSeats < 0 ||
        input.takenSeats > input.totalSeats)
      return stop('seat_counts_invalid');
    seatsLeft = input.totalSeats - input.takenSeats;
    if (input.declaredSeatsLeft !== undefined &&
        input.declaredSeatsLeft !== seatsLeft)
      return stop('declared_seats_left_mismatch',
        { derived: seatsLeft });
    if (!input.isAdmin && seatsLeft === 0)
      return stop('beta_seats_full_waitlist_only',
        { seatsLeft: 0 });
  }
  return { ok: true, decision: 'beta_enrolled',
    featureId: input.featureId, enrolled: true,
    tier: input.tier, minTier,
    minTierIsDraft: input.minTier === undefined,
    seatsLeft, countsTowardSeats: !input.isAdmin,
    labelledBeta: true, mayChangeOrShutdown: true,
    shutdownNoticeDays: policy.noticeDays,
    noticeIsDraft: policy.noticeIsDraft,
    dataExportable: true, exitAnytime: true,
    venue: input.venue || 'personal_center',
    charge: 0, price: null, sellable: 0,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { validateBetaPolicy, checkBetaAccess };
