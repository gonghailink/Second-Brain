'use strict';
/** membership_theme_check.js — 会员主题/外观
 * 判定（纯逻辑，图纸行:会员系统）
 * 与 membership_accessibility（字号/减动效）/
 * settings_button（设置入口）/entitlement
 * （theme_skins 权益登记）/personal_center
 * 分工：本件专管「本人主题偏好——基础明暗
 * 全档免费、装饰皮肤按权益、对比度派生复算、
 * 到期回默认不丢偏好」。
 * 铁律：
 *  - 基础明暗（light/dark/system）与高对比
 *    全档免费，永不付费墙；管理员超集同路；
 *  - 装饰皮肤对齐 entitlement 登记：theme_skins
 *    入门起（草案 minTierStatus=draft，未定版
 *    不冒充承诺）；默认皮肤全档免费；
 *  - 会员到期皮肤权益回收时生效回默认皮肤，
 *    本人偏好保留，续费后恢复，不静默删除；
 *  - system 跟随设备，永不按 IP/时区猜；
 *    定时切换只许本人明示开启；
 *  - 高对比开启时压过装饰皮肤，信息永不
 *    只靠颜色区分（与无障碍面同律）；
 *  - 主题数据永不售卖、永不用作指纹追踪、
 *    永不塞广告皮肤；入口设置/个人中心永不
 *    去市场，矩阵社交 OFF_RESERVED。
 * 纯逻辑不真渲染不真落账。 */
const VENUES = Object.freeze(['settings', 'personal_center']);
const TIERS = Object.freeze(
  ['free', 'entry', 'medium', 'advanced', 'admin']);
const TIER_RANK = Object.freeze(
  { free: 0, entry: 1, medium: 2, advanced: 3, admin: 4 });
const MODES = Object.freeze(['light', 'dark', 'system']);
// 草案默认（宿主可配置，未定版不冒充承诺）
const DEFAULTS = Object.freeze({
  defaultMode: 'system',
  defaultSkin: 'default',
  skins: Object.freeze(
    ['default', 'crystal', 'holo', 'starfield']),
  skinMinTier: 'entry', // entitlement theme_skins 草案
  minContrastRatio: 4.5,
});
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
    themeDelivered: false,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
// sRGB 相对亮度与对比度派生（WCAG 公式）
function luminance(hex) {
  const m = /^#([0-9a-fA-F]{6})$/.exec(hex || '');
  if (!m) return null;
  const n = parseInt(m[1], 16);
  const chan = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92
      : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * chan((n >> 16) & 255) +
    0.7152 * chan((n >> 8) & 255) +
    0.0722 * chan(n & 255);
}
function contrastRatio(fg, bg) {
  const a = luminance(fg);
  const b = luminance(bg);
  if (a === null || b === null) return null;
  const [hi, lo] = a >= b ? [a, b] : [b, a];
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}
function validateThemePolicy(p = {}) {
  const errors = [];
  if (p.paywallForBasicTheme)
    errors.push('basic_theme_never_paywalled_all_tiers');
  if (p.sellThemeData)
    errors.push('theme_data_never_sold');
  if (p.themeFingerprintTracking)
    errors.push('theme_never_fingerprint_tracking');
  if (p.adSkin)
    errors.push('theme_never_ad_skin');
  if (p.silentResetPreference)
    errors.push('theme_preference_never_silently_reset');
  if (p.guessModeByIpOrTimezone)
    errors.push('theme_mode_never_guessed_by_ip_or_timezone');
  if (p.overrideAccessibility)
    errors.push('theme_never_overrides_accessibility');
  const cfg = { ...DEFAULTS, skins: [...DEFAULTS.skins] };
  if (p.defaultMode !== undefined) {
    if (!MODES.includes(p.defaultMode))
      errors.push('default_mode_unknown');
    else cfg.defaultMode = p.defaultMode;
  }
  if (p.skins !== undefined) {
    if (!Array.isArray(p.skins) || !p.skins.length ||
        p.skins.some((s) => typeof s !== 'string' || !s) ||
        new Set(p.skins).size !== p.skins.length ||
        !p.skins.includes(cfg.defaultSkin))
      errors.push('skins_must_be_unique_and_include_default');
    else cfg.skins = [...p.skins];
  }
  if (p.skinMinTier !== undefined) {
    if (!TIERS.includes(p.skinMinTier) ||
        p.skinMinTier === 'admin')
      errors.push('skin_min_tier_out_of_config_range');
    else cfg.skinMinTier = p.skinMinTier;
  }
  if (p.minContrastRatio !== undefined) {
    if (typeof p.minContrastRatio !== 'number' ||
        p.minContrastRatio < 3 || p.minContrastRatio > 7)
      errors.push('min_contrast_ratio_out_of_config_range');
    else cfg.minContrastRatio = p.minContrastRatio;
  }
  return { ok: errors.length === 0, errors, cfg,
    configIsDraft: true,
    price: null, sellable: 0,
    themeDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
function checkTheme(input = {}) {
  const forbidden = findForbidden(input);
  if (forbidden)
    return stop('forbidden_field_present', { field: forbidden });
  const policy = validateThemePolicy(input.policy);
  if (!policy.ok)
    return stop('policy_invalid', { errors: policy.errors });
  const cfg = policy.cfg;
  if (!VENUES.includes(input.venue))
    return stop('venue_must_be_settings_or_personal_center');
  if (!TIERS.includes(input.tier))
    return stop('unknown_tier');
  if (typeof input.ownerId !== 'string' || !input.ownerId ||
      typeof input.requesterId !== 'string' ||
      !input.requesterId)
    return stop('owner_and_requester_required');
  if (input.requesterId !== input.ownerId)
    return stop('theme_owner_only');
  const mode = input.mode === undefined
    ? cfg.defaultMode : input.mode;
  if (!MODES.includes(mode))
    return stop('unknown_mode', { allowedModes: [...MODES] });
  // 定时切换只许本人明示开启，默认关
  const scheduled = input.scheduledSwitch === true;
  if (input.scheduledSwitch !== undefined &&
      typeof input.scheduledSwitch !== 'boolean')
    return stop('scheduled_switch_must_be_boolean');
  const skin = input.skin === undefined
    ? cfg.defaultSkin : input.skin;
  if (!cfg.skins.includes(skin))
    return stop('unknown_skin', { allowedSkins: [...cfg.skins] });
  const highContrast = input.highContrast === true;
  if (input.highContrast !== undefined &&
      typeof input.highContrast !== 'boolean')
    return stop('high_contrast_must_be_boolean');
  // 装饰皮肤权益：未达草案门槛不静默改偏好，
  // 生效回默认、偏好保留（到期回收同路）
  const skinEntitled = skin === cfg.defaultSkin ||
    TIER_RANK[input.tier] >= TIER_RANK[cfg.skinMinTier];
  const effectiveSkin = highContrast
    ? cfg.defaultSkin
    : (skinEntitled ? skin : cfg.defaultSkin);
  // 自定义强调色：对比度派生复算，不许自报
  let derived = null;
  if (input.accent !== undefined || input.background !== undefined) {
    const ratio = contrastRatio(input.accent, input.background);
    if (ratio === null)
      return stop('accent_and_background_must_be_hex6');
    derived = { contrastRatio: ratio,
      meetsMinContrast: ratio >= cfg.minContrastRatio };
    if (input.declaredContrastRatio !== undefined &&
        Math.abs(input.declaredContrastRatio - ratio) > 0.01)
      return stop('declared_contrast_mismatch', { derived });
    if (!derived.meetsMinContrast && !highContrast)
      return stop('contrast_below_minimum',
        { derived, minContrastRatio: cfg.minContrastRatio });
  }
  return { ok: true, decision: 'allow',
    tier: input.tier, mode,
    modeSource: mode === 'system' ? 'device' : 'self_chosen',
    scheduledSwitch: scheduled,
    preferredSkin: skin,
    effectiveSkin,
    skinEntitled,
    skinPreferenceRetained: true,
    skinMinTier: cfg.skinMinTier,
    skinGateIsDraft: true,
    highContrast,
    colorOnlyMeaning: false,
    derived,
    configIsDraft: true, charge: 0,
    price: null, sellable: 0,
    themeDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { validateThemePolicy, checkTheme,
  contrastRatio, VENUES, TIERS, MODES, DEFAULTS };
