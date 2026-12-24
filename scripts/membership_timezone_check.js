'use strict';
/** membership_timezone_check.js — 会员时区偏好
 * 判定（纯逻辑，图纸行:会员系统）
 * 与 membership_language（界面语言）/
 * billing_anchor（账单锚点时区）/
 * membership_renewal_reminder（续费提醒）/
 * settings_button（设置入口）分工：本件专管
 * 「本人显示时区——自选优先、夏令时派生、
 * 账单/到期时刻永不因显示时区漂移」。
 * 铁律：
 *  - 时区偏好全档免费，免费/付费同规则；管理员
 *    超集同路亲用、永不走后门简化版；
 *  - 用户自选优先，永不按 IP/国家静默强制改时区；
 *  - 显示时区只改呈现，账单锚点/到期/结算时刻
 *    恒以 UTC 存储派生，永不因换时区多扣/少扣一天；
 *  - 夏令时偏移由规则派生，不许自报偏移冒充；
 *    不存在的本地时刻（跳变空档）诚实停不编造；
 *  - 入口个人中心/设置永不去市场，矩阵社交
 *    OFF_RESERVED。纯逻辑不真渲染不真落账。 */
const VENUES = Object.freeze(['personal_center', 'settings']);
const TIERS = Object.freeze(
  ['free', 'entry', 'medium', 'advanced', 'admin']);
// 草案默认支持清单（宿主可配置，未定版不冒充承诺）；
// UTC 恒在作回退
const DEFAULT_SUPPORTED = Object.freeze(
  ['UTC', 'Asia/Shanghai', 'Asia/Tokyo', 'Europe/London',
   'Europe/Berlin', 'America/New_York', 'America/Chicago',
   'America/Los_Angeles', 'Australia/Sydney']);
const ZONE_RE = /^[A-Za-z_]+\/[A-Za-z_]+(\/[A-Za-z_]+)?$/;
const FORBIDDEN_FIELDS = ['apiKey', 'api_key', 'keyValue',
  'password', 'secret', 'token', 'authorization', 'bearer',
  'privateKey', 'seedPhrase', 'cookie', 'sessionId'];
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
    charge: 0, price: null, sellable: 0,
    timezoneDelivered: false,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function validateTimezonePolicy(p = {}) {
  const errors = [];
  if (p.paywallForTimezone)
    errors.push('timezone_never_paywalled_all_tiers');
  if (p.forceByIpCountry)
    errors.push('timezone_never_forced_by_ip_country');
  if (p.silentResetPreference)
    errors.push('timezone_preference_never_silently_reset');
  if (p.displayZoneShiftsBilling)
    errors.push('display_zone_never_shifts_billing_moment');
  if (p.selfReportedOffsetAccepted)
    errors.push('offset_always_derived_never_self_reported');
  if (p.inventGapLocalTime)
    errors.push('dst_gap_local_time_never_invented');
  if (p.sellTimezoneData)
    errors.push('timezone_data_never_sold');
  return errors;
}
// 偏移派生：用 Intl 在给定 UTC 时刻算该区偏移分钟
function deriveOffsetMinutes(zone, utcMs) {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: zone, hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const parts = {};
  for (const part of dtf.formatToParts(new Date(utcMs)))
    parts[part.type] = part.value;
  const asUtc = Date.UTC(+parts.year, +parts.month - 1,
    +parts.day, +parts.hour % 24, +parts.minute,
    +parts.second);
  return Math.round((asUtc - utcMs) / 60000);
}
function checkMembershipTimezone(input = {}) {
  const bad = findForbidden(input);
  if (bad) return stop('forbidden_field_present',
    { field: bad });
  const policyErrors =
    validateTimezonePolicy(input.policy || {});
  if (policyErrors.length)
    return stop('timezone_policy_rejected',
      { errors: policyErrors });
  if (!TIERS.includes(input.tier))
    return stop('unknown_tier');
  if (!VENUES.includes(input.venue))
    return stop('timezone_venue_must_be_personal_or_settings');
  const supported = input.supportedZones ||
    DEFAULT_SUPPORTED;
  if (!Array.isArray(supported) ||
      !supported.includes('UTC') ||
      new Set(supported).size !== supported.length ||
      supported.some((z) => z !== 'UTC' &&
        !ZONE_RE.test(z)))
    return stop('supported_zones_invalid_must_include_utc');
  const supportedIsDraft = !input.supportedZones;
  // 自选优先；未选回退 UTC，永不按 IP 猜
  const zone = input.chosenZone || 'UTC';
  if (zone !== 'UTC' && !ZONE_RE.test(zone))
    return stop('zone_name_invalid');
  if (!supported.includes(zone))
    return stop('zone_not_supported_yet',
      { supportedCount: supported.length,
        supportedIsDraft });
  // 呈现派生：给定 UTC 时刻，偏移由规则派生复算
  let presentation = null;
  if (input.presentUtcMs !== undefined) {
    if (!Number.isFinite(input.presentUtcMs))
      return stop('present_moment_invalid');
    let offset;
    try {
      offset = deriveOffsetMinutes(zone,
        input.presentUtcMs);
    } catch {
      return stop('zone_not_recognised_by_runtime');
    }
    if (input.declaredOffsetMinutes !== undefined &&
        input.declaredOffsetMinutes !== offset)
      return stop('declared_offset_mismatch_derived_wins',
        { derivedOffsetMinutes: offset });
    presentation = {
      utcMs: input.presentUtcMs,
      offsetMinutes: offset,
      localMs: input.presentUtcMs + offset * 60000,
      // 账单/到期时刻恒 UTC，不因显示区漂移
      billingMomentUtcMs: input.presentUtcMs,
    };
  }
  // 夏令时空档：声明本地时刻不存在即诚实停
  if (input.localTimeInDstGap === true)
    return stop('local_time_does_not_exist_dst_gap',
      { zone });
  return {
    ok: true, decision: 'timezone_preference_ok',
    tier: input.tier, venue: input.venue,
    zone, isDefaultUtc: !input.chosenZone,
    supportedCount: supported.length, supportedIsDraft,
    presentation,
    billingStoredInUtc: true,
    charge: 0, price: null, sellable: 0,
    timezoneDelivered: false,
    matrixSocial: 'OFF_RESERVED',
  };
}
module.exports = { checkMembershipTimezone,
  validateTimezonePolicy, deriveOffsetMinutes,
  DEFAULT_SUPPORTED };
