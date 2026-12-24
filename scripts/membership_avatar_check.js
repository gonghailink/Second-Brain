'use strict';
/** membership_avatar_check.js — 会员头像
 * 判定（纯逻辑，图纸行:会员系统）
 * 与 membership_username（用户名唯一）/
 * membership_profile_visibility（资料可见性）/
 * membership_accessibility（无障碍）/
 * personal_center（个人中心）分工：本件专管
 * 「本人头像上传/更换/移除——全档免费、格式
 * 白名单、元数据必剥、永不做人脸识别」。
 * 铁律：
 *  - 头像全档免费，免费/付费同规则，永不做
 *    付费墙；管理员超集同路亲用；
 *  - 格式只许 png/jpeg/webp，svg/gif/脚本型
 *    文件永不接受（防脚本注入与动图滥用）；
 *  - EXIF/位置元数据必须剥离才可生效，带
 *    定位的头像永不公开存储；
 *  - 永不做人脸识别/身份比对，头像数据永不
 *    售卖，永不强制上传真人照片；
 *  - 移除随时生效回默认头像，不需确认；
 *    更换须本人操作，他人永不可改；
 *  - 入口个人中心/设置永不去市场，矩阵社交
 *    OFF_RESERVED。纯逻辑不真上传不真渲染。 */
const VENUES = Object.freeze(['personal_center', 'settings']);
const TIERS = Object.freeze(
  ['free', 'entry', 'medium', 'advanced', 'admin']);
const FORMATS = Object.freeze(['png', 'jpeg', 'webp']);
const ACTIONS = Object.freeze(['set', 'remove', 'keep']);
// 草案默认（宿主可配置，未定版不冒充承诺）
const DEFAULTS = Object.freeze({
  maxBytes: 2 * 1024 * 1024, minEdge: 64, maxEdge: 4096,
});
const FORBIDDEN_FIELDS = ['apiKey', 'api_key', 'keyValue',
  'password', 'secret', 'token', 'authorization', 'bearer',
  'privateKey', 'seedPhrase', 'cookie', 'sessionId',
  'faceTemplate', 'faceEmbedding'];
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
    avatarDelivered: false,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function validateAvatarPolicy(p = {}) {
  const errors = [];
  if (p.paywallForAvatar)
    errors.push('avatar_never_paywalled_all_tiers');
  if (p.sellAvatarData)
    errors.push('avatar_data_never_sold');
  if (p.faceRecognition)
    errors.push('avatar_never_face_recognition');
  if (p.forceRealPhoto)
    errors.push('avatar_never_forced_real_photo');
  if (p.keepExifMetadata)
    errors.push('avatar_metadata_must_be_stripped');
  if (p.allowSvgOrScript)
    errors.push('avatar_svg_script_never_allowed');
  const cfg = { ...DEFAULTS };
  const ranges = { maxBytes: [1024, 20 * 1024 * 1024],
    minEdge: [16, 512], maxEdge: [256, 16384] };
  for (const [k, [lo, hi]] of Object.entries(ranges)) {
    if (p[k] !== undefined) {
      if (!Number.isInteger(p[k]) || p[k] < lo || p[k] > hi)
        errors.push(k + '_out_of_config_range');
      else cfg[k] = p[k];
    }
  }
  if (cfg.minEdge > cfg.maxEdge)
    errors.push('min_edge_must_not_exceed_max_edge');
  return { ok: errors.length === 0, errors, cfg,
    configIsDraft: true,
    price: null, sellable: 0,
    avatarDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
function checkAvatar(input = {}) {
  const forbidden = findForbidden(input);
  if (forbidden)
    return stop('forbidden_field_present', { field: forbidden });
  const policy = validateAvatarPolicy(input.policy);
  if (!policy.ok)
    return stop('policy_invalid', { errors: policy.errors });
  if (!VENUES.includes(input.venue))
    return stop('venue_must_be_personal_center_or_settings');
  if (!TIERS.includes(input.tier))
    return stop('unknown_tier');
  if (typeof input.ownerId !== 'string' || !input.ownerId ||
      typeof input.requesterId !== 'string' ||
      !input.requesterId)
    return stop('owner_and_requester_required');
  if (input.requesterId !== input.ownerId)
    return stop('avatar_owner_only');
  const action = input.action === undefined
    ? 'keep' : input.action;
  if (!ACTIONS.includes(action))
    return stop('unknown_action');
  if (action === 'remove' || action === 'keep') {
    return { ok: true, decision: 'allow', action,
      tier: input.tier,
      effective: action === 'remove' ? 'default' : 'unchanged',
      derived: { isDefault: action === 'remove' },
      configIsDraft: true, charge: 0,
      price: null, sellable: 0,
      avatarDelivered: false,
      matrixSocial: 'OFF_RESERVED' };
  }
  // action === 'set'
  const img = input.image;
  if (!img || typeof img !== 'object' || Array.isArray(img))
    return stop('image_required_for_set');
  if (!FORMATS.includes(img.format))
    return stop('format_not_allowed',
      { allowedFormats: [...FORMATS] });
  if (!Number.isInteger(img.bytes) || img.bytes <= 0)
    return stop('bytes_must_be_positive_integer');
  if (img.bytes > policy.cfg.maxBytes)
    return stop('image_too_large',
      { maxBytes: policy.cfg.maxBytes });
  for (const k of ['width', 'height']) {
    if (!Number.isInteger(img[k]) ||
        img[k] < policy.cfg.minEdge ||
        img[k] > policy.cfg.maxEdge)
      return stop('edge_out_of_range', { field: k,
        minEdge: policy.cfg.minEdge,
        maxEdge: policy.cfg.maxEdge });
  }
  // 元数据必剥：未确认剥离永不生效
  if (img.metadataStripped !== true)
    return stop('metadata_must_be_stripped_first');
  if (img.hasLocationMetadata === true)
    return stop('location_metadata_never_stored');
  // 声明像素数派生复算，不许自报说了算
  const derived = {
    pixels: img.width * img.height,
    aspectRatio: Math.round(
      (img.width / img.height) * 1000) / 1000,
    isSquare: img.width === img.height,
    sizeKiB: Math.round((img.bytes / 1024) * 10) / 10,
  };
  if (input.declaredPixels !== undefined &&
      input.declaredPixels !== derived.pixels)
    return stop('declared_pixels_mismatch', { derived });
  return { ok: true, decision: 'allow', action,
    tier: input.tier, effective: 'custom',
    format: img.format, derived,
    metadataStored: false, faceRecognition: false,
    configIsDraft: true, charge: 0,
    price: null, sellable: 0,
    avatarDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { validateAvatarPolicy, checkAvatar,
  VENUES, TIERS, FORMATS, ACTIONS, DEFAULTS };
