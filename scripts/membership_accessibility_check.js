'use strict';
/** membership_accessibility_check.js — 会员无障碍偏好
 * 判定（纯逻辑，图纸行:会员系统）
 * 与 settings_button（设置入口）/membership_onboarding
 * （开通引导）/membership_notification_preferences
 * （通知偏好）分工：本件专管「本人无障碍偏好——字号、
 * 对比度、动效、读屏、字幕、键盘焦点」，防拿无障碍
 * 当付费墙、偏好被静默重置、动效关不掉、只靠颜色
 * 传信息、管理员走简化版看不到同路设置。
 * 铁律：
 *  - 无障碍全档免费：免费档与付费档同规则，管理员
 *    超集同路亲用、永不走后门简化版；
 *  - 偏好只属本人、服务端记忆跨设备（判定只核口径，
 *    不真落账）；未知/重复偏好类目判错，声明启用数
 *    派生复算对不上即停；
 *  - 字号缩放草案默认 100%、宿主可配置上下限
 *    100–200%（未定版不冒充承诺），超限即停不静默
 *    截断；减少动效开启时动画/粒子/旋转必须停，
 *    策略层强开动效全拒；
 *  - 信息永不只靠颜色：状态必须带文字/图标标签，
 *    策略层 colorOnlyStatus 全拒；字幕/读屏标签缺失
 *    只报缺口不冒充已无障碍；
 *  - 入口个人中心/设置永不去市场，矩阵社交
 *    OFF_RESERVED，凭证字段递归拒绝只报字段名
 *    不回显。纯逻辑不真渲染不真落账。 */
const VENUES = Object.freeze(['personal_center', 'settings']);
const FEATURES = Object.freeze([
  'font_scale', 'high_contrast', 'reduced_motion',
  'screen_reader_labels', 'captions', 'keyboard_focus',
  'color_blind_palette', 'touch_target_large',
]);
const FORBIDDEN_FIELDS = ['apiKey', 'api_key', 'keyValue',
  'password', 'secret', 'token', 'authorization', 'bearer',
  'privateKey', 'seedPhrase'];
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
    enabledCount: 0, charge: 0,
    price: null, sellable: 0,
    accessibilityDelivered: false,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function validateAccessibilityPolicy(p = {}) {
  const errors = [];
  if (p.paywallForAccessibility)
    errors.push('accessibility_never_paywalled_all_tiers');
  if (p.adminSimplifiedPath)
    errors.push('admin_superset_same_path_never_simplified');
  if (p.forceMotionWhenReduced)
    errors.push('reduced_motion_must_stop_animation');
  if (p.colorOnlyStatus)
    errors.push('status_never_color_only_needs_label');
  if (p.silentResetPreferences)
    errors.push('preferences_never_silently_reset');
  if (p.sellAccessibilityData)
    errors.push('accessibility_data_never_sold');
  let maxFontScalePct = 200; // 草案上限
  if (p.maxFontScalePct !== undefined) {
    if (!Number.isInteger(p.maxFontScalePct) ||
        p.maxFontScalePct < 100 || p.maxFontScalePct > 200)
      errors.push('max_font_scale_integer_100_to_200');
    else maxFontScalePct = p.maxFontScalePct;
  }
  return { ok: errors.length === 0, errors, maxFontScalePct,
    maxFontScaleIsDraft: p.maxFontScalePct === undefined };
}
function checkAccessibility(input = {}) {
  const bad = findForbidden(input);
  if (bad) return stop('forbidden_field_present',
    { field: bad });
  const policy = validateAccessibilityPolicy(input.policy || {});
  if (!policy.ok) return stop('invalid_accessibility_policy',
    { errors: policy.errors });
  if (input.venue !== undefined &&
      !VENUES.includes(input.venue))
    return stop('accessibility_entry_personal_center_or_settings');
  if (!Array.isArray(input.preferences))
    return stop('preferences_array_required');
  const seen = new Set();
  const enabled = [];
  for (const pref of input.preferences) {
    if (!pref || !FEATURES.includes(pref.feature))
      return stop('unknown_accessibility_feature',
        { feature: pref && pref.feature });
    if (seen.has(pref.feature))
      return stop('duplicate_accessibility_feature',
        { feature: pref.feature });
    seen.add(pref.feature);
    if (typeof pref.enabled !== 'boolean')
      return stop('enabled_boolean_required',
        { feature: pref.feature });
    if (pref.enabled) enabled.push(pref.feature);
  }
  if (input.declaredEnabledCount !== undefined &&
      input.declaredEnabledCount !== enabled.length)
    return stop('declared_enabled_mismatch',
      { derived: enabled.length });
  let fontScalePct = 100;
  if (input.fontScalePct !== undefined) {
    if (!Number.isInteger(input.fontScalePct) ||
        input.fontScalePct < 100 ||
        input.fontScalePct > policy.maxFontScalePct)
      return stop('font_scale_out_of_range_no_silent_clamp',
        { maxFontScalePct: policy.maxFontScalePct });
    fontScalePct = input.fontScalePct;
  }
  const reducedMotion = enabled.includes('reduced_motion');
  const gaps = [];
  if (input.hasVideoContent === true &&
      !enabled.includes('captions'))
    gaps.push('captions_missing_for_video');
  if (input.hasIconOnlyControls === true &&
      !enabled.includes('screen_reader_labels'))
    gaps.push('screen_reader_labels_missing_for_icon_controls');
  const decision = gaps.length > 0
    ? 'preferences_saved_with_gaps'
    : enabled.length > 0 || fontScalePct > 100
      ? 'preferences_applied'
      : 'default_preferences';
  return { ok: true, decision,
    enabledFeatures: enabled,
    enabledCount: enabled.length,
    fontScalePct,
    maxFontScalePct: policy.maxFontScalePct,
    maxFontScaleIsDraft: policy.maxFontScaleIsDraft,
    animationAllowed: !reducedMotion,
    particleEffectsAllowed: !reducedMotion,
    brainRotationAllowed: !reducedMotion,
    statusNeedsLabel: true,
    gaps,
    venue: input.venue || 'settings',
    charge: 0, price: null, sellable: 0,
    accessibilityDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { validateAccessibilityPolicy,
  checkAccessibility };
