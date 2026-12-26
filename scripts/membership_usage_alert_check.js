'use strict';
/** membership_usage_alert_check.js — 会员用量预警校验
 * （纯逻辑，图纸行:会员系统）
 * 与 quota（超没超配额）/membership_overage（超额收费
 * 同意）/notice（通用通知）分工：本件专管「配额用满
 * 之前提前预警排布」，防用到顶才发现、静默超额扣费、
 * 拿预警恐吓推销、免费档不给预警逼升级。
 * 铁律：
 *  - 预警全档免费含免费档/到期回落，永不付费墙；
 *  - 用量百分比/剩余量全派生复算，声明对不上即停；
 *  - 阈值草案默认 [70,90,100]%，宿主可配置 1–100、
 *    严格递增、最多 4 档（未定版）；同一阈值同周期
 *    只提醒一次，退订营销不挡 100% essential 预警；
 *  - 预警永不自动扣费/自动升级/自动买加量，charge=0；
 *  - 策略层恐吓文案/假倒计时/藏关闭入口/预警收费全拒；
 *  - 入口驾驶舱/个人中心，升级去商店永不去市场；
 *    矩阵社交 OFF_RESERVED 不解锁；price=null、
 *    sellable=0、alertSent=false；凭证字段递归拒绝。 */
const { TIERS } = require('../src/lib/tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);
const KINDS = Object.freeze(['storage', 'iot_devices',
  'groups', 'sources', 'charts']);
const VENUES = Object.freeze(['cockpit', 'personal_center']);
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
  return { ok: false, decision: 'stop', reason, charge: 0,
    price: null, sellable: 0, alertSent: false,
    autoCharged: false, autoUpgraded: false,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function isId(v) {
  return typeof v === 'string' && v.trim().length > 0 &&
    v.trim().length <= 128;
}
function validateUsageAlertPolicy(p = {}) {
  const errors = [];
  if (p.scareCopy || p.fakeCountdown)
    errors.push('no_scare_or_fake_countdown_alerts');
  if (p.hideDismissEntry)
    errors.push('dismiss_entry_always_visible');
  if (p.chargeForAlerts || p.freeTierNoAlerts)
    errors.push('alerts_free_for_every_tier');
  if (p.autoChargeOnAlert || p.autoUpgradeOnAlert ||
      p.autoBuyAddonOnAlert)
    errors.push('alert_never_auto_charges_or_upgrades');
  let thresholds = [70, 90, 100];
  if (p.thresholdsPct !== undefined) {
    const t = p.thresholdsPct;
    if (!Array.isArray(t) || t.length === 0 || t.length > 4 ||
        t.some((x) => !Number.isInteger(x) || x < 1 || x > 100) ||
        t.some((x, i) => i > 0 && x <= t[i - 1]))
      errors.push('thresholds_must_be_strictly_increasing_1_to_100');
    else thresholds = [...t];
  }
  return { ok: errors.length === 0, errors, thresholds,
    charge: 0, price: null, sellable: 0 };
}
function checkMembershipUsageAlert(input = {}) {
  const bad = findForbidden(input);
  if (bad) return stop('forbidden_field_rejected',
    { field: bad });
  const pol = validateUsageAlertPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy',
    { errors: pol.errors });
  if (input.venue !== undefined &&
      !VENUES.includes(input.venue))
    return stop('alert_only_in_cockpit_or_personal_center');
  if (!isId(input.userId)) return stop('user_id_required');
  if (!TIER_IDS.includes(input.tier))
    return stop('unknown_tier');
  if (!KINDS.includes(input.kind))
    return stop('unknown_usage_kind');
  const { used, quota } = input;
  if (!Number.isFinite(used) || used < 0 ||
      !Number.isFinite(quota) || quota <= 0)
    return stop('used_and_quota_must_be_valid_numbers');
  const usagePct = Math.floor(used * 100 / quota);
  const remaining = Math.max(0, quota - used);
  if (input.declaredUsagePct !== undefined &&
      input.declaredUsagePct !== usagePct)
    return stop('declared_usage_pct_must_match_derived',
      { derivedUsagePct: usagePct });
  if (input.declaredRemaining !== undefined &&
      input.declaredRemaining !== remaining)
    return stop('declared_remaining_must_match_derived',
      { derivedRemaining: remaining });
  const crossed = pol.thresholds.filter(
    (t) => usagePct >= t);
  const already = input.alertedThresholds === undefined
    ? [] : input.alertedThresholds;
  if (!Array.isArray(already) ||
      already.some((t) => !pol.thresholds.includes(t)) ||
      new Set(already).size !== already.length)
    return stop('alerted_thresholds_must_be_known_and_unique');
  const pending = crossed.filter((t) => !already.includes(t));
  const essential = pending.includes(100);
  const mayAlert = pending.length > 0 &&
    (essential || !input.alertsOptedOut);
  const full = usagePct >= 100;
  return { ok: true,
    decision: full ? 'quota_full' :
      pending.length ? 'alert_due' : 'within_quota',
    userId: input.userId, tier: input.tier,
    kind: input.kind, used, quota, usagePct, remaining,
    thresholdsPct: pol.thresholds,
    crossedThresholds: crossed,
    pendingThresholds: pending,
    essential, mayAlert,
    nextAction: full && input.tier !== 'advanced' &&
      !input.isAdmin ? 'shop' : null,
    venue: input.venue || 'cockpit',
    charge: 0, price: null, sellable: 0, alertSent: false,
    autoCharged: false, autoUpgraded: false,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { checkMembershipUsageAlert,
  validateUsageAlertPolicy, KINDS };
