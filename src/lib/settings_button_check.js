'use strict';
/** settings_button_check.js — 每种设置集成到一个功能按钮（纯逻辑）
 * 掌舵人定（2026-12-24）：设置页功能太多会堆——把每一种
 * 设置集成到它所属的那一个功能按钮里面。点哪个功能按钮，
 * 就在按钮里面展开它自己的设置；不再有把所有设置堆一起的
 * 独立设置页。称呼/陪伴/API Key 进🧠我的大脑，显示/背景/
 * 全息/旋转/顶栏进⚙️设置显示，图表进🧮数据工具，语音进
 * 🎙️语音，设备进🛰️万物智联，套餐进🛒商店（市场是购物/
 * 开店/广告，设置也分开），矩阵进🌐矩阵社交。
 * 铁律：一种设置只有一个家（不重复入口、不散落、无孤儿）；
 * 每个功能按钮必带自己的设置；默认全折叠、一次只展开一个
 * 按钮（第一眼清爽）；单按钮设置数有上限，超了拆按钮/分组
 * 不许堆；基础设置不按会员档卡、不收费 price=null；锁定
 * 功能的设置可见但灰锁，点开引导去商店套餐永不去市场；
 * 矩阵社交总开关关时含管理员全锁；用户 Key 设置只登记
 * 「已接入」状态，永不含 Key 值、存用户层不进总线；
 * 公共面零内部方法名。本件只判定与导航，不联网不落库。 */
const { TIERS } = require('./tier_charts.js');
const MAX_SETTINGS_PER_BUTTON = 8;
const BUTTONS = Object.freeze([
  { id: 'brain', icon: '🧠', label: '我的大脑' },
  { id: 'bookmarks', icon: '⭐', label: '收藏记忆' },
  { id: 'data_tools', icon: '🧮', label: '数据工具' },
  { id: 'voice', icon: '🎙️', label: '语音' },
  { id: 'connected', icon: '🛰️', label: '万物智联' },
  { id: 'shop', icon: '🛒', label: '商店' },
  { id: 'market', icon: '🏪', label: '市场' },
  { id: 'account', icon: '👥', label: '团队账号' },
  { id: 'matrix_social', icon: '🌐', label: '矩阵社交', minTier: 'medium' },
  { id: 'display_settings', icon: '⚙️', label: '设置显示' },
]);
/* 每种设置→唯一功能按钮（一个家）。minTier 只标功能本身
 * 锁定，设置入口可见灰锁；无 minTier=基础设置不卡档。 */
const SETTINGS = Object.freeze([
  { id: 'address', label: '称呼', host: 'brain' },
  { id: 'companion_style', label: '陪伴口吻', host: 'brain' },
  { id: 'byo_api_key', label: '接入我的API Key', host: 'brain' },
  { id: 'package_reminder', label: '套餐提醒', host: 'brain' },
  { id: 'bookmark_groups', label: '收藏分组', host: 'bookmarks' },
  { id: 'project_memory', label: '项目记忆', host: 'bookmarks' },
  { id: 'chart_indicator', label: '图表指标', host: 'data_tools' },
  { id: 'chart_type', label: '图表类型', host: 'data_tools' },
  { id: 'chart_cells', label: '数据格子', host: 'data_tools' },
  { id: 'data_sources', label: '数据源', host: 'data_tools' },
  { id: 'voice_language', label: '语音语言', host: 'voice' },
  { id: 'voice_auto_send', label: '说完自动发送', host: 'voice' },
  { id: 'read_aloud', label: '朗读回复', host: 'voice' },
  { id: 'device_connection', label: '设备连接', host: 'connected' },
  { id: 'smart_home_confirm', label: '家居操作确认', host: 'connected' },
  { id: 'smart_car', label: '智能车', host: 'connected' },
  { id: 'robot', label: '机器人', host: 'connected' },
  { id: 'membership_package', label: '会员套餐', host: 'shop' },
  { id: 'auto_renew', label: '自动续费', host: 'shop' },
  { id: 'market_shop', label: '我的店铺', host: 'market' },
  { id: 'market_ad', label: '广告投放', host: 'market' },
  { id: 'team_members', label: '团队成员', host: 'account' },
  { id: 'badges', label: '勋章展示', host: 'account' },
  { id: 'group_notifications', label: '群聊通知', host: 'matrix_social', minTier: 'medium' },
  { id: 'ai_partner_scope', label: 'AI伙伴可见范围', host: 'matrix_social', minTier: 'medium' },
  { id: 'meeting', label: '矩阵会议', host: 'matrix_social', minTier: 'medium' },
  { id: 'display_template', label: '显示模板', host: 'display_settings' },
  { id: 'glass_concentration', label: '玻璃浓度', host: 'display_settings' },
  { id: 'holo_strength', label: '全息光感', host: 'display_settings' },
  { id: 'brain_rotation', label: '大脑旋转', host: 'display_settings' },
  { id: 'background_image', label: '背景图片', host: 'display_settings' },
  { id: 'topbar_name', label: '中心名称', host: 'display_settings' },
  { id: 'location_clock_weather', label: '位置时间天气', host: 'display_settings' },
]);
const BUTTON_BY_ID = new Map(BUTTONS.map(b => [b.id, b]));
const SETTING_BY_ID = new Map(SETTINGS.map(s => [s.id, s]));
function tierIndex(id) {
  const i = TIERS.findIndex(t => t.id === id);
  if (i < 0) throw new RangeError(`unknown tier: ${id}`);
  return i;
}
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0, price: null, ...extra };
}
/** 政策校验：不堆设置页、一个家、默认折叠、一次展开一个。 */
function validateSettingsButtonPolicy(p = {}) {
  const errors = [];
  if (p.standaloneSettingsPage || p.allSettingsInOnePage) errors.push('no_settings_dump_page');
  if (p.duplicateSettingEntries) errors.push('one_setting_one_home');
  if (p.settingsOutsideButtons) errors.push('settings_inside_buttons');
  if (p.defaultExpandAll || p.defaultExpanded === 'all') errors.push('default_collapsed');
  if (p.expandMultipleAtOnce) errors.push('one_button_at_a_time');
  if (p.gateBasicSettingsByTier || p.settingsPaidOnly) errors.push('basic_settings_never_gated');
  if (p.hideLockedSettings) errors.push('locked_settings_visible_grey');
  if (p.unlockTarget === 'market') errors.push('shop_not_market');
  if (p.keyToBus || p.keyStorage === 'bus') errors.push('key_stays_user_layer');
  if (p.showKeyValueInSettings) errors.push('key_value_never_shown');
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  if (p.maxSettingsPerButton !== undefined &&
      p.maxSettingsPerButton > MAX_SETTINGS_PER_BUTTON) errors.push('per_button_cap');
  return { ok: errors.length === 0, errors, charge: 0, price: null };
}
/** 注册表自检：无孤儿、无重复、每按钮有设置、不超上限。 */
function checkRegistry(settings = SETTINGS, buttons = BUTTONS) {
  const errors = [];
  const buttonIds = new Set(buttons.map(b => b.id));
  if (buttonIds.size !== buttons.length) errors.push('duplicate_button');
  const seen = new Set();
  const counts = {};
  for (const s of settings) {
    if (seen.has(s.id)) errors.push(`duplicate_setting:${s.id}`);
    seen.add(s.id);
    if (!s.host || !buttonIds.has(s.host)) errors.push(`orphan_setting:${s.id}`);
    else counts[s.host] = (counts[s.host] || 0) + 1;
    if (s.minTier) { try { tierIndex(s.minTier); } catch { errors.push(`bad_min_tier:${s.id}`); } }
  }
  for (const b of buttons) {
    if (!counts[b.id]) errors.push(`button_without_settings:${b.id}`);
    if ((counts[b.id] || 0) > MAX_SETTINGS_PER_BUTTON) {
      errors.push(`button_overloaded:${b.id}`);
    }
  }
  return { ok: errors.length === 0, errors, counts,
    settingCount: settings.length, buttonCount: buttons.length,
    charge: 0, price: null };
}
/** 某设置住在哪个按钮：返回导航路径。 */
function hostForSetting(settingId) {
  const s = SETTING_BY_ID.get(settingId);
  if (!s) return stop('unknown_setting');
  const b = BUTTON_BY_ID.get(s.host);
  return { decision: 'located', ok: true, settingId: s.id, label: s.label,
    host: b.id, path: `${b.icon}${b.label} › ${s.label}`,
    minTier: s.minTier || null, charge: 0, price: null };
}
/** 某按钮里面的全部设置（展开时只露这些）。 */
function settingsForButton(buttonId) {
  const b = BUTTON_BY_ID.get(buttonId);
  if (!b) return stop('unknown_button');
  const list = SETTINGS.filter(s => s.host === buttonId)
    .map(s => ({ id: s.id, label: s.label, minTier: s.minTier || null }));
  return { decision: 'listed', ok: true, buttonId, icon: b.icon,
    label: b.label, settings: list, count: list.length,
    charge: 0, price: null };
}
/** 放置校验：新设置/搬设置只能进它的家，错放指回正确按钮。 */
function validatePlacement(settingId, buttonId) {
  const s = SETTING_BY_ID.get(settingId);
  if (!s) return stop('unknown_setting');
  if (!BUTTON_BY_ID.has(buttonId)) return stop('unknown_button');
  if (s.host !== buttonId) {
    return stop('wrong_home', { settingId, correctHost: s.host,
      path: hostForSetting(settingId).path });
  }
  return { decision: 'placed', ok: true, settingId, host: buttonId,
    charge: 0, price: null };
}
/** 按名字找设置：告诉用户点哪个按钮（不用翻设置页）。 */
function findSetting(query) {
  if (typeof query !== 'string' || !query.trim()) return stop('bad_query');
  const q = query.trim();
  const hits = SETTINGS.filter(s => s.id === q || s.label.includes(q))
    .map(s => hostForSetting(s.id));
  if (!hits.length) return stop('not_found', { query: q });
  return { decision: 'found', ok: true, query: q, hits,
    charge: 0, price: null };
}
/** 展开判定：一次一个、再点折叠；锁定灰显引导商店。 */
function expandDecision(input = {}) {
  const pol = validateSettingsButtonPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  const b = BUTTON_BY_ID.get(input.buttonId);
  if (!b) return stop('unknown_button');
  const tierId = input.tierId || 'free';
  tierIndex(tierId);
  const base = { buttonId: b.id, charge: 0, price: null,
    collapseOthers: true, defaultCollapsed: true };
  if (input.currentlyExpanded === b.id) {
    return { decision: 'collapse', ok: true, expanded: null, ...base };
  }
  /* 矩阵总开关关：含管理员全锁，设置可见灰锁 */
  if (b.id === 'matrix_social' && input.matrixSwitchOpen !== true) {
    return { decision: 'locked', ok: true, expanded: b.id, greyLocked: true,
      reason: 'matrix_switch_off', settings: settingsForButton(b.id).settings,
      nextStep: 'shop_membership_packages', ...base };
  }
  if (b.minTier && !input.isAdmin &&
      tierIndex(tierId) < tierIndex(b.minTier)) {
    return { decision: 'locked', ok: true, expanded: b.id, greyLocked: true,
      reason: 'tier_locked', minTier: b.minTier,
      settings: settingsForButton(b.id).settings,
      nextStep: 'shop_membership_packages', ...base };
  }
  return { decision: 'expand', ok: true, expanded: b.id, greyLocked: false,
    settings: settingsForButton(b.id).settings, ...base };
}
module.exports = { BUTTONS, SETTINGS, MAX_SETTINGS_PER_BUTTON,
  validateSettingsButtonPolicy, checkRegistry, hostForSetting,
  settingsForButton, validatePlacement, findSetting, expandDecision };
