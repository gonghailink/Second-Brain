'use strict';
/** api_key_check.js — 用户自带 API Key 接入状态校验（纯逻辑）
 * 掌舵人定（2026-12-19/24）：算力双轨之一是用户自带 API Key
 * 一轨，平台可开可关；用户在设置中接入自己的 Key 后，用修改版
 * 情感陪伴提示词，让用户自己的 AI 懂大脑用法与套餐解锁。本件
 * 只管接入状态判定与状态迁移，不联网、不调用模型、不验证真
 * Key、不落库——更永不接收、回显、记录 Key 值本身：入参只
 * 认指纹哈希与状态元数据，凡带凭证形态字段整单拒绝不回显。
 * 铁律：Key 存用户层不进总线；提示词/日志/聊天永不含 Key 值；
 * 接入不按会员档卡（陪伴照常）、不收费、price=null；平台开关
 * 关闭时明示未开放不冒充已接通；验证失败只报分类不报原文；
 * 断开即删、换 Key 即旧指纹作废；状态不明 fail-closed 按未
 * 接通处理，绝不拿「填过」冒充「已验证可用」。 */
const KEY_STATES = Object.freeze(['not_connected', 'connected_unverified',
  'verified', 'invalid', 'expired', 'quota_exhausted', 'provider_error',
  'disabled_by_user', 'revoked']);
const PROVIDERS = Object.freeze(['openai', 'anthropic', 'google', 'xai',
  'deepseek', 'qwen', 'openrouter', 'custom_openai_compatible']);
const VERIFY_RESULTS = Object.freeze(['ok', 'unauthorized', 'forbidden',
  'quota_exceeded', 'rate_limited', 'provider_down', 'timeout', 'unknown']);
const VERIFY_STALE_DAYS = 30;
const MAX_FINGERPRINT_CHARS = 128;
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer'];
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0, price: null,
    connected: false, usable: false, ...extra };
}
function isId(v) { return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128; }
function parseDay(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(s + 'T00:00:00Z');
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s ? null : d;
}
function hasCredentialField(obj) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of Object.keys(obj)) {
    if (CREDENTIAL_FIELDS.includes(k)) return k;
    const v = obj[k];
    if (v && typeof v === 'object') { const hit = hasCredentialField(v); if (hit) return hit; }
  }
  return null;
}
function validFingerprint(fp) {
  return typeof fp === 'string' && fp.trim().length >= 8 &&
    fp.trim().length <= MAX_FINGERPRINT_CHARS && /^[A-Za-z0-9:_-]+$/.test(fp.trim()) &&
    !/^sk-/i.test(fp.trim());
}
/** 政策校验：用户层存储、不进总线、不卡档、平台可开关。 */
function validateApiKeyPolicy(p = {}) {
  const errors = [];
  if (p.keyStorage !== undefined && p.keyStorage !== 'user_layer') errors.push('key_stays_user_layer');
  if (p.keyToBus) errors.push('key_never_to_bus');
  if (p.embedKeyInPrompt) errors.push('key_never_in_prompt');
  if (p.logKeyValue || p.echoKeyValue) errors.push('key_never_logged_or_echoed');
  if (p.gateByTier || p.paidOnly) errors.push('never_gated_by_tier');
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  if (p.disconnectKeepsKey) errors.push('disconnect_must_delete');
  if (p.platformSwitch === false && p.claimOpen) errors.push('switch_off_not_open');
  return { ok: errors.length === 0, errors, charge: 0, price: null };
}
/** 由接入记录派生当前状态：过期/验证陈旧/开关关闭优先明示。 */
function deriveKeyStatus(input = {}) {
  if (hasCredentialField(input)) return stop('credential_field_rejected');
  const pol = validateApiKeyPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.userId)) return stop('invalid_id');
  const today = parseDay(input.today);
  if (!today) return stop('bad_today');
  const rec = input.record || null;
  const base = { charge: 0, price: null, keyStorage: 'user_layer',
    companionContinues: true };
  if (input.platformSwitchOff) {
    return { decision: 'switch_off', ok: true, state: 'not_connected',
      connected: false, usable: false, reason: 'platform_switch_off',
      nextStep: 'wait_platform_open', ...base };
  }
  if (!rec || rec.state === 'not_connected' || rec.state === 'revoked') {
    return { decision: 'status', ok: true,
      state: rec && rec.state === 'revoked' ? 'revoked' : 'not_connected',
      connected: false, usable: false, nextStep: 'connect_in_settings', ...base };
  }
  if (!KEY_STATES.includes(rec.state)) return stop('unknown_state');
  if (!PROVIDERS.includes(rec.provider)) return stop('unknown_provider');
  if (!validFingerprint(rec.fingerprint)) return stop('bad_fingerprint');
  if (rec.expiresAt !== undefined && rec.expiresAt !== null && !parseDay(rec.expiresAt)) {
    return stop('bad_expires_at');
  }
  if (rec.lastVerifiedAt !== undefined && rec.lastVerifiedAt !== null &&
      !parseDay(rec.lastVerifiedAt)) return stop('bad_last_verified');
  let state = rec.state;
  let reason = null;
  if (rec.expiresAt && parseDay(rec.expiresAt) < today &&
      ['verified', 'connected_unverified'].includes(state)) {
    state = 'expired'; reason = 'key_expired';
  }
  const stale = state === 'verified' && (!rec.lastVerifiedAt ||
    (today - parseDay(rec.lastVerifiedAt)) / 86400000 > VERIFY_STALE_DAYS);
  const usable = state === 'verified' && !stale;
  const nextStep = usable ? 'ready'
    : state === 'connected_unverified' || stale ? 'verify_key'
    : state === 'disabled_by_user' ? 'enable_in_settings'
    : state === 'quota_exhausted' ? 'check_provider_quota'
    : state === 'provider_error' ? 'retry_later'
    : 'replace_key_in_settings';
  return { decision: 'status', ok: true, state, reason,
    provider: rec.provider, fingerprint: rec.fingerprint,
    connected: state !== 'disabled_by_user', usable,
    verifyStale: Boolean(stale), nextStep, ...base };
}
/** 接入/更换 Key：只登记指纹，旧指纹作废，须重新验证。 */
function connectKey(input = {}) {
  if (hasCredentialField(input)) return stop('credential_field_rejected');
  const pol = validateApiKeyPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.userId)) return stop('invalid_id');
  if (input.platformSwitchOff) return stop('platform_switch_off', { nextStep: 'wait_platform_open' });
  if (!PROVIDERS.includes(input.provider)) return stop('unknown_provider');
  if (!validFingerprint(input.fingerprint)) return stop('bad_fingerprint');
  if (input.expiresAt !== undefined && input.expiresAt !== null && !parseDay(input.expiresAt)) {
    return stop('bad_expires_at');
  }
  const prev = input.currentRecord || null;
  if (prev && prev.fingerprint === input.fingerprint && prev.provider === input.provider &&
      ['verified', 'connected_unverified'].includes(prev.state)) {
    return { decision: 'unchanged', ok: true, state: prev.state,
      provider: input.provider, fingerprint: input.fingerprint,
      connected: true, usable: prev.state === 'verified',
      changed: false, charge: 0, price: null };
  }
  return { decision: prev && prev.fingerprint ? 'replaced' : 'connected',
    ok: true, state: 'connected_unverified', provider: input.provider,
    fingerprint: input.fingerprint, connected: true, usable: false,
    changed: true, previousFingerprintRevoked: Boolean(prev && prev.fingerprint),
    nextStep: 'verify_key', charge: 0, price: null, keyStorage: 'user_layer' };
}
/** 记录一次验证结果：只认分类码，失败不回显原文、不卡陪伴。 */
function recordVerification(input = {}) {
  if (hasCredentialField(input)) return stop('credential_field_rejected');
  if (!isId(input.userId)) return stop('invalid_id');
  const rec = input.record || null;
  if (!rec || !validFingerprint(rec.fingerprint)) return stop('not_connected');
  if (!VERIFY_RESULTS.includes(input.result)) return stop('bad_verify_result');
  if (!parseDay(input.today)) return stop('bad_today');
  const map = { ok: 'verified', unauthorized: 'invalid', forbidden: 'invalid',
    quota_exceeded: 'quota_exhausted', rate_limited: 'provider_error',
    provider_down: 'provider_error', timeout: 'provider_error',
    unknown: 'connected_unverified' };
  const state = map[input.result];
  return { decision: 'verification_recorded', ok: true, state,
    provider: rec.provider, fingerprint: rec.fingerprint,
    connected: true, usable: state === 'verified',
    lastVerifiedAt: state === 'verified' ? input.today : (rec.lastVerifiedAt || null),
    failureClass: state === 'verified' ? null : input.result,
    companionContinues: true,
    nextStep: state === 'verified' ? 'ready'
      : state === 'invalid' ? 'replace_key_in_settings'
      : state === 'quota_exhausted' ? 'check_provider_quota' : 'retry_later',
    charge: 0, price: null };
}
/** 断开/停用：断开即删指纹登记，停用保留但不可用。 */
function disconnectKey(input = {}) {
  if (hasCredentialField(input)) return stop('credential_field_rejected');
  if (!isId(input.userId)) return stop('invalid_id');
  const rec = input.record || null;
  if (!rec || rec.state === 'not_connected') {
    return { decision: 'unchanged', ok: true, state: 'not_connected',
      connected: false, usable: false, changed: false, charge: 0, price: null };
  }
  if (input.mode === 'disable') {
    return { decision: 'disabled', ok: true, state: 'disabled_by_user',
      provider: rec.provider, fingerprint: rec.fingerprint,
      connected: false, usable: false, changed: rec.state !== 'disabled_by_user',
      nextStep: 'enable_in_settings', charge: 0, price: null };
  }
  return { decision: 'disconnected', ok: true, state: 'not_connected',
    connected: false, usable: false, changed: true, fingerprintDeleted: true,
    companionContinues: true, nextStep: 'connect_in_settings',
    charge: 0, price: null };
}
module.exports = { KEY_STATES, PROVIDERS, VERIFY_RESULTS, VERIFY_STALE_DAYS,
  validateApiKeyPolicy, deriveKeyStatus, connectKey, recordVerification,
  disconnectKey };
