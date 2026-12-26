'use strict';
/** address_check.js — 用户称呼设置校验（纯逻辑）
 * 掌舵人定（2026-12-24）：默认设置称呼用户为「主人」，
 * 用户可在设置中改（兄弟/朋友/自定义），清空恢复默认。
 * 称呼是用户自己的偏好：不按会员档卡、不收费、price=null；
 * 正式版服务端偏好记忆，双端同步，主界面问候与大脑回复
 * 全程带同一称呼。称呼只作称呼用，永不塞凭证/内部名。
 * 本件只判定与归一，不联网、不落库、不改大脑原文。 */
const DEFAULT_ADDRESS = '主人';
const PRESET_ADDRESSES = Object.freeze(['主人', '兄弟', '朋友']);
const MAX_ADDRESS_CHARS = 16;
const SURFACES = Object.freeze(['greeting', 'brain_reply', 'companion_prompt', 'reminder']);
const FORBIDDEN = ['\u516b\u7ef4', 'gw总线', 'api_key', 'apikey', 'sk-', '\u6536\u5272'];
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0, price: null,
    address: DEFAULT_ADDRESS, ...extra };
}
function isId(v) { return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128; }
/** 归一称呼：空/未设→默认主人；非法→null。 */
function normalizeAddress(address) {
  if (address === undefined || address === null) return DEFAULT_ADDRESS;
  if (typeof address !== 'string') return null;
  if (/[\n\r\t]/.test(address)) return null;
  const a = address.trim().replace(/\s+/g, ' ');
  if (a === '') return DEFAULT_ADDRESS;
  if ([...a].length > MAX_ADDRESS_CHARS) return null;
  if (/[\n\r\t<>{}[\]\\/]/.test(a)) return null;
  const low = a.toLowerCase();
  for (const w of FORBIDDEN) if (low.includes(w.toLowerCase())) return null;
  return a;
}
function isPreset(address) { return PRESET_ADDRESSES.includes(address); }
/** 政策校验：默认主人、用户可改、不卡档、双端同步。 */
function validateAddressPolicy(p = {}) {
  const errors = [];
  if (p.defaultAddress !== undefined && p.defaultAddress !== DEFAULT_ADDRESS) errors.push('default_must_be_master');
  if (p.userEditable === false) errors.push('must_be_user_editable');
  if (p.gateByTier || p.paidOnly) errors.push('never_gated_by_tier');
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  if (p.syncAcrossDevices === false) errors.push('must_sync_devices');
  if (p.serverPreference === false) errors.push('server_preference_required');
  if (p.clearResetsDefault === false) errors.push('clear_must_reset_default');
  return { ok: errors.length === 0, errors, charge: 0, price: null };
}
/** 解析当前称呼：设置值优先，未设/清空→主人。 */
function resolveAddress(input = {}) {
  const pol = validateAddressPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  const address = normalizeAddress(input.address);
  if (!address) return stop('bad_address');
  const source = (input.address === undefined || input.address === null ||
    (typeof input.address === 'string' && input.address.trim() === ''))
    ? 'default' : (isPreset(address) ? 'preset' : 'custom');
  return { decision: 'resolved', ok: true, address, source,
    isDefault: address === DEFAULT_ADDRESS, charge: 0, price: null };
}
/** 问候语：主界面默认「主人，我在。」 */
function greetingFor(input = {}) {
  const r = resolveAddress(input);
  if (!r.ok) return r;
  return { ...r, greeting: `${r.address}，我在。`,
    preview: `${r.address}，我在。` };
}
/** 变更称呼：幂等、留痕字段、清空恢复默认。 */
function changeAddress(input = {}) {
  const pol = validateAddressPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.userId)) return stop('invalid_id');
  const current = normalizeAddress(input.currentAddress);
  if (!current) return stop('bad_current_address');
  const next = normalizeAddress(input.nextAddress);
  if (!next) return stop('bad_address');
  if (next === current) {
    return { decision: 'unchanged', ok: true, address: current,
      previousAddress: current, changed: false, charge: 0, price: null };
  }
  return { decision: 'changed', ok: true, address: next,
    previousAddress: current, changed: true,
    source: isPreset(next) ? 'preset' : 'custom',
    resetToDefault: next === DEFAULT_ADDRESS &&
      (typeof input.nextAddress !== 'string' || input.nextAddress.trim() === ''),
    syncSurfaces: [...SURFACES], charge: 0, price: null };
}
/** 各面称呼一致性：问候/回复/陪伴提示词/提醒须同称呼。 */
function checkSurfaceConsistency(input = {}) {
  const expected = normalizeAddress(input.address);
  if (!expected) return stop('bad_address');
  const surfaces = input.surfaces || {};
  const mismatched = [];
  for (const s of SURFACES) {
    if (surfaces[s] !== undefined && normalizeAddress(surfaces[s]) !== expected) mismatched.push(s);
  }
  if (mismatched.length) return stop('surface_mismatch', { mismatched, address: expected });
  return { decision: 'consistent', ok: true, address: expected,
    checked: SURFACES.filter(s => surfaces[s] !== undefined),
    charge: 0, price: null };
}
module.exports = { DEFAULT_ADDRESS, PRESET_ADDRESSES, MAX_ADDRESS_CHARS,
  SURFACES, normalizeAddress, isPreset, validateAddressPolicy,
  resolveAddress, greetingFor, changeAddress, checkSurfaceConsistency };
