'use strict';
/** membership_language_check.js — 会员界面语言偏好
 * 判定（纯逻辑，图纸行:会员系统）
 * 与 regional_availability（国家开通）/
 * membership_accessibility（无障碍偏好）/
 * membership_onboarding（开通引导）/
 * settings_button（设置入口）分工：本件专管
 * 「本人界面语言——默认英文、设置里自选、服务端
 * 记忆、缺译诚实回退、原文语言永不被界面语言吞」。
 * 铁律：
 *  - 界面语言全档免费，免费/付费同规则；管理员超集
 *    同路亲用、永不走后门简化版；
 *  - 默认英文，宿主支持清单必须含 en；用户自选优先，
 *    永不按 IP/国家静默强制改语言；
 *  - 三语分离：界面语言、用户内容语言、来源原文语言
 *    各自独立，永不互相推断、永不拿译文冒充原文证据；
 *  - 缺译诚实报缺口并回退默认英文，永不静默显示
 *    空白、永不编造已翻译；
 *  - RTL 由语言派生（ar/he/fa/ur），不许自报；
 *  - 入口个人中心/设置永不去市场，矩阵社交
 *    OFF_RESERVED。纯逻辑不真渲染不真落账。 */
const VENUES = Object.freeze(['personal_center', 'settings']);
const TIERS = Object.freeze(
  ['free', 'entry', 'medium', 'advanced', 'admin']);
// 草案默认支持清单（发达国家语言优先，宿主可配置，
// 未定版不冒充承诺）；en 为默认回退恒在
const DEFAULT_SUPPORTED = Object.freeze(
  ['en', 'zh-CN', 'ja', 'ko', 'de', 'fr', 'es', 'pt',
   'it', 'nl', 'ar', 'he']);
const RTL = Object.freeze(['ar', 'he', 'fa', 'ur']);
const TAG_RE = /^[a-z]{2,3}(-[A-Z]{2})?$/;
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
function baseLang(tag) { return tag.split('-')[0]; }
function stop(reason, extra) {
  return { ok: false, decision: 'stop', reason,
    charge: 0, price: null, sellable: 0,
    languageDelivered: false,
    matrixSocial: 'OFF_RESERVED', ...extra };
}
function validateLanguagePolicy(p = {}) {
  const errors = [];
  if (p.paywallForLanguage)
    errors.push('language_never_paywalled_all_tiers');
  if (p.forceByIpCountry)
    errors.push('language_never_forced_by_ip_country');
  if (p.silentResetPreference)
    errors.push('language_preference_never_silently_reset');
  if (p.translationReplacesOriginal)
    errors.push('translation_never_replaces_original_evidence');
  if (p.inferContentLanguageFromUi)
    errors.push('content_language_never_inferred_from_ui');
  if (p.hideMissingTranslation)
    errors.push('missing_translation_never_hidden');
  if (p.sellLanguageData)
    errors.push('language_data_never_sold');
  let supported = [...DEFAULT_SUPPORTED];
  if (p.supportedLanguages !== undefined) {
    if (!Array.isArray(p.supportedLanguages) ||
        p.supportedLanguages.length === 0 ||
        p.supportedLanguages.some(
          (t) => typeof t !== 'string' || !TAG_RE.test(t)) ||
        new Set(p.supportedLanguages).size !==
          p.supportedLanguages.length)
      errors.push('supported_languages_unique_valid_tags');
    else if (!p.supportedLanguages.includes('en'))
      errors.push('supported_languages_must_include_en_default');
    else supported = [...p.supportedLanguages];
  }
  return { ok: errors.length === 0, errors, supported,
    supportedIsDraft: true, defaultLanguage: 'en',
    price: null, sellable: 0, languageDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
function checkLanguage(input = {}) {
  const forbidden = findForbidden(input);
  if (forbidden)
    return stop('forbidden_field_present', { field: forbidden });
  const policy = validateLanguagePolicy(input.policy);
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
    return stop('language_preference_owner_only');
  const supported = policy.supported;
  // 自选优先；未选走默认英文，永不按 IP 国家猜
  const chosen = input.chosenLanguage ?? 'en';
  if (typeof chosen !== 'string' || !TAG_RE.test(chosen))
    return stop('chosen_language_tag_invalid');
  if (!supported.includes(chosen))
    return stop('chosen_language_not_supported_yet',
      { supportedCount: supported.length });
  // 三语分离：内容/原文语言只登记不推断不改写
  for (const key of ['contentLanguage', 'sourceLanguage']) {
    if (input[key] !== undefined &&
        (typeof input[key] !== 'string' ||
         !TAG_RE.test(input[key])))
      return stop('language_tag_invalid', { field: key });
  }
  // 缺译缺口派生：声明已译数对不上即停回派生值
  const surfaces = input.surfaces ?? [];
  if (!Array.isArray(surfaces))
    return stop('surfaces_must_be_array');
  const seenIds = new Set();
  const gapIds = [];
  let translated = 0;
  for (const s of surfaces) {
    if (!s || typeof s !== 'object')
      return stop('surface_must_be_object');
    if (typeof s.id !== 'string' || !s.id)
      return stop('surface_id_required');
    if (seenIds.has(s.id))
      return stop('duplicate_surface_id', { surfaceId: s.id });
    seenIds.add(s.id);
    if (!Array.isArray(s.translatedLanguages) ||
        s.translatedLanguages.some(
          (t) => typeof t !== 'string' || !TAG_RE.test(t)))
      return stop('translated_languages_valid_tags',
        { surfaceId: s.id });
    if (chosen === 'en' ||
        s.translatedLanguages.includes(chosen))
      translated += 1;
    else gapIds.push(s.id); // 回退英文并诚实报缺口
  }
  const derived = { surfaces: surfaces.length, translated,
    gaps: gapIds.length, supported: supported.length };
  for (const [key, declared] of [
    ['translated', input.declaredTranslated],
    ['gaps', input.declaredGaps],
    ['supported', input.declaredSupported],
  ]) {
    if (declared !== undefined && declared !== derived[key])
      return stop('declared_count_mismatch', { derived });
  }
  return { ok: true, decision: 'allow', tier: input.tier,
    uiLanguage: chosen,
    isDefault: input.chosenLanguage === undefined,
    direction: RTL.includes(baseLang(chosen)) ? 'rtl' : 'ltr',
    contentLanguage: input.contentLanguage ?? null,
    sourceLanguage: input.sourceLanguage ?? null,
    originalPreserved: true,
    fallbackLanguage: 'en', gapIds, derived,
    supportedIsDraft: true, charge: 0,
    price: null, sellable: 0, languageDelivered: false,
    matrixSocial: 'OFF_RESERVED' };
}
module.exports = { validateLanguagePolicy, checkLanguage,
  VENUES, TIERS, DEFAULT_SUPPORTED };
