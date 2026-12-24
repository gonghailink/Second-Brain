'use strict';
/** membership_notification_preferences_check.js — 会员通知偏好
 * 判定（纯逻辑，图纸行:会员系统）
 * 与 membership_renewal_reminder（续费提醒内容）/
 * membership_usage_alert（用量阈值预警）/notice（平台
 * 公告）/ad_receive（开发者商品接收）分工：本件专管
 * 「本人通知偏好中心——哪些类能关、哪些类永不能关、
 * 营销有没有默认偷开、免打扰有没有误伤必需通知」，
 * 防拿必需通知当营销一起关、营销默认开/捆绑同意、
 * 退订藏深处、免打扰吞掉安全与账单通知。
 * 铁律：
 *  - 必需类（账单/安全/会员到期/法律）全档免费永不
 *    可全部关闭，至少保留一个渠道；免打扰永不拦截
 *    必需类；
 *  - 营销类默认关、须显式同意才开，退订一键可达，
 *    永不捆绑同意、永不暗黑模式藏退订；
 *  - 免打扰时段草案默认 22–8、宿主可配置（未定版
 *    不冒充承诺），只压非必需类；营销频次上限草案
 *    默认每周 2、宿主可配置 0–7；
 *  - 管理员超集同路亲用，入口个人中心/设置永不去
 *    市场，矩阵社交 OFF_RESERVED 永不进通知类目，
 *    联系方式/凭证字段递归拒绝只报字段名不回显。
 * 纯逻辑不真发送不真落账。 */
const VENUES = Object.freeze(['personal_center', 'settings']);
const ESSENTIAL = Object.freeze([
  'billing', 'security', 'membership_expiry', 'legal',
]);
const OPTIONAL = Object.freeze([
  'product_updates', 'marketing', 'developer_products',
  'usage_digest', 'community',
]);
const CHANNELS = Object.freeze(['in_app', 'email', 'push', 'sms']);
const FORBIDDEN_FIELDS = ['apiKey', 'api_key', 'keyValue',
  'password', 'secret', 'token', 'authorization', 'bearer',
  'emailAddress', 'phoneNumber', 'pushToken', 'deviceToken',
  'privateKey'];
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
    enabledCount: 0, essentialSilenced: false,
    charge: 0, price: null, sellable: 0,
    notificationDelivered: false,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function validateNotificationPolicy(p = {}) {
  const errors = [];
  if (p.essentialOptOut)
    errors.push('essential_notifications_never_fully_off');
  if (p.marketingDefaultOn)
    errors.push('marketing_default_off_explicit_opt_in');
  if (p.bundledConsent)
    errors.push('consent_never_bundled');
  if (p.darkPatternUnsubscribe)
    errors.push('unsubscribe_one_click_never_hidden');
  if (p.quietHoursBlockEssential)
    errors.push('quiet_hours_never_block_essential');
  if (p.paywallForPreferences)
    errors.push('preferences_never_paywalled_all_tiers');
  if (p.sellNotificationData)
    errors.push('notification_data_never_sold');
  let quietStart = 22; // 草案默认
  let quietEnd = 8; // 草案默认
  if (p.quietStart !== undefined) {
    if (!Number.isInteger(p.quietStart) ||
        p.quietStart < 0 || p.quietStart > 23)
      errors.push('quiet_start_hour_0_to_23');
    else quietStart = p.quietStart;
  }
  if (p.quietEnd !== undefined) {
    if (!Number.isInteger(p.quietEnd) ||
        p.quietEnd < 0 || p.quietEnd > 23)
      errors.push('quiet_end_hour_0_to_23');
    else quietEnd = p.quietEnd;
  }
  if (quietStart === quietEnd)
    errors.push('quiet_hours_start_must_differ_from_end');
  let marketingWeeklyCap = 2; // 草案默认
  if (p.marketingWeeklyCap !== undefined) {
    if (!Number.isInteger(p.marketingWeeklyCap) ||
        p.marketingWeeklyCap < 0 || p.marketingWeeklyCap > 7)
      errors.push('marketing_weekly_cap_integer_0_to_7');
    else marketingWeeklyCap = p.marketingWeeklyCap;
  }
  return { ok: errors.length === 0, errors,
    quietStart, quietEnd, marketingWeeklyCap,
    quietHoursIsDraft: p.quietStart === undefined &&
      p.quietEnd === undefined,
    marketingCapIsDraft: p.marketingWeeklyCap === undefined };
}
function inQuietHours(hour, start, end) {
  return start < end
    ? hour >= start && hour < end
    : hour >= start || hour < end;
}
function checkNotificationPreferences(input = {}) {
  const bad = findForbidden(input);
  if (bad) return stop('forbidden_field_present',
    { field: bad });
  const policy = validateNotificationPolicy(input.policy || {});
  if (!policy.ok) return stop('invalid_notification_policy',
    { errors: policy.errors });
  if (input.venue !== undefined &&
      !VENUES.includes(input.venue))
    return stop('preferences_entry_personal_center_or_settings');
  if (!Array.isArray(input.preferences))
    return stop('preferences_array_required');
  const seen = new Set();
  const effective = [];
  const excluded = [];
  for (const pref of input.preferences) {
    if (!pref || typeof pref.category !== 'string')
      return stop('category_required');
    if (pref.category === 'matrix_social')
      return stop('matrix_social_off_reserved_never_notified');
    if (!ESSENTIAL.includes(pref.category) &&
        !OPTIONAL.includes(pref.category))
      return stop('unknown_category',
        { category: pref.category });
    if (seen.has(pref.category))
      return stop('duplicate_category',
        { category: pref.category });
    seen.add(pref.category);
    if (!Array.isArray(pref.channels))
      return stop('channels_array_required',
        { category: pref.category });
    for (const ch of pref.channels) {
      if (!CHANNELS.includes(ch))
        return stop('unknown_channel',
          { category: pref.category, channel: ch });
    }
    if (new Set(pref.channels).size !== pref.channels.length)
      return stop('duplicate_channel',
        { category: pref.category });
    const essential = ESSENTIAL.includes(pref.category);
    if (essential && pref.channels.length === 0)
      return stop('essential_category_needs_a_channel',
        { category: pref.category });
    if (pref.category === 'marketing' &&
        pref.channels.length > 0 &&
        pref.explicitOptIn !== true)
      return stop('marketing_requires_explicit_opt_in');
    if (pref.channels.length === 0) {
      excluded.push({ category: pref.category,
        why: 'user_disabled_optional' });
    } else {
      effective.push({ category: pref.category,
        essential, channels: [...pref.channels] });
    }
  }
  for (const cat of ESSENTIAL) {
    if (!seen.has(cat))
      return stop('essential_category_missing',
        { category: cat });
  }
  if (input.declaredEnabledCount !== undefined &&
      input.declaredEnabledCount !== effective.length)
    return stop('declared_enabled_mismatch',
      { derived: effective.length });
  let decision = 'preferences_saved';
  let suppressedNow = [];
  if (input.currentHour !== undefined) {
    if (!Number.isInteger(input.currentHour) ||
        input.currentHour < 0 || input.currentHour > 23)
      return stop('current_hour_0_to_23');
    if (inQuietHours(input.currentHour,
        policy.quietStart, policy.quietEnd)) {
      suppressedNow = effective
        .filter((e) => !e.essential)
        .map((e) => e.category);
      decision = suppressedNow.length > 0
        ? 'quiet_hours_optional_suppressed_essential_kept'
        : 'quiet_hours_essential_only_kept';
    }
  }
  const marketing = effective.find(
    (e) => e.category === 'marketing');
  return { ok: true, decision,
    enabledCount: effective.length,
    essentialCount: effective.filter((e) => e.essential).length,
    effective, excluded, suppressedNow,
    essentialSilenced: false,
    marketingEnabled: Boolean(marketing),
    marketingWeeklyCap: policy.marketingWeeklyCap,
    marketingCapIsDraft: policy.marketingCapIsDraft,
    quietStart: policy.quietStart,
    quietEnd: policy.quietEnd,
    quietHoursIsDraft: policy.quietHoursIsDraft,
    venue: input.venue || 'personal_center',
    charge: 0, price: null, sellable: 0,
    notificationDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = {
  validateNotificationPolicy, checkNotificationPreferences,
};
