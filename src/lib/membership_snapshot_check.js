'use strict';
/** membership_snapshot_check.js — 会员权益快照校验（纯逻辑，图纸行:会员系统）
 * 与 membership_ledger（只追加事件账本派生当前状态）/membership_switch
 * （档位派生开关）/entitlement（逐项授权判定）分工：本件专管「某一
 * 时刻权益长什么样」的不可变快照登记——客服争议/审计对账时拿快照
 * 说话，不靠事后改口。铁律：
 *  - 快照只证明过去，不授予现在：usable 恒 false，拿旧快照开功能拒；
 *  - 内容哈希复算：声明 snapshotHash 须等于规范内容 sha256，改一个
 *    开关哈希就对不上；开关清单须规范序（字典序、去重、只认注册表
 *    功能 id），矩阵社交 OFF_RESERVED 永不出现在已开清单；
 *  - 链式防篡改：带 prevSnapshotHash 串上一张，序号/时刻只进不退，
 *    同一用户快照不许回溯插队；
 *  - 来源须可追：ledgerSeq + ledgerHash 必带，快照必须能指回账本
 *    派生点，无源快照 fail-closed；捕获延迟有界（草案默认 24 小时
 *    宿主可配置 1–720），迟到补拍明报不冒充实时；
 *  - 基础功能永开：basic 六项缺任何一项即快照失真判错；
 *  - 不带凭证/金额，price=null、charge=0、sellable=0，去商店永不
 *    去市场；只判定不落库不真拍快照。 */
const crypto = require('node:crypto');
const { TIERS } = require('./tier_charts.js');
const { FEATURES, RESERVED_OFF_FEATURES } = require('./entitlement.js');
const TIER_IDS = TIERS.map((t) => t.id);
const FEATURE_IDS = new Set(FEATURES.map((f) => f.id));
const BASIC_IDS = FEATURES.filter((f) => f.level === 'basic').map((f) => f.id);
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'password',
  'secret', 'token', 'cardNumber', 'cvv', 'iban', 'authorization', 'bearer',
  'amount', 'amountCents', 'paymentId'];
const HEX64 = /^[0-9a-f]{64}$/;

function findCredential(v, seen = new Set()) {
  if (!v || typeof v !== 'object' || seen.has(v)) return null;
  seen.add(v);
  for (const [k, val] of Object.entries(v)) {
    if (CREDENTIAL_FIELDS.includes(k)) return k;
    const hit = findCredential(val, seen);
    if (hit) return hit;
  }
  return null;
}
function stop(reason, extra) {
  return { ok: false, decision: 'stop', reason, usable: false,
    grantsAccess: false, charge: 0, price: null, sellable: 0,
    destination: 'shop', snapshotRecorded: false, ...extra };
}
function isId(v) {
  return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128;
}
function parseTs(v) {
  if (typeof v !== 'string' || !/[Tt ]\d{2}:\d{2}/.test(v)) return NaN;
  if (!/(Z|[+-]\d{2}:?\d{2})$/.test(v.trim())) return NaN; // 须带时区
  return Date.parse(v);
}
/** 规范内容：字段固定序、开关字典序，哈希只认这一形。 */
function canonicalSnapshotContent(s = {}) {
  return {
    userId: s.userId, tier: s.tier, asOf: s.asOf,
    openSwitches: Array.isArray(s.openSwitches)
      ? [...s.openSwitches].sort() : s.openSwitches,
    ledgerSeq: s.ledgerSeq, ledgerHash: s.ledgerHash,
    prevSnapshotHash: s.prevSnapshotHash === undefined
      ? null : s.prevSnapshotHash,
  };
}
function snapshotHash(s) {
  return crypto.createHash('sha256')
    .update(JSON.stringify(canonicalSnapshotContent(s))).digest('hex');
}
function validateSnapshotPolicy(p = {}) {
  const errors = [];
  if (p.snapshotGrantsAccess) errors.push('snapshot_never_grants_access');
  if (p.allowBackdating) errors.push('backdating_never_allowed');
  if (p.allowReservedOffOpen) errors.push('reserved_off_never_open');
  const lag = p.maxCaptureLagHours === undefined ? 24 : p.maxCaptureLagHours;
  if (!Number.isFinite(lag) || lag < 1 || lag > 720)
    errors.push('max_capture_lag_out_of_bounds');
  return { ok: errors.length === 0, errors, maxCaptureLagHours: lag,
    charge: 0, price: null, sellable: 0 };
}
function checkMembershipSnapshot(input = {}) {
  const cred = findCredential(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateSnapshotPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  const s = input.snapshot || {};
  if (!isId(s.userId)) return stop('user_id_required');
  if (!TIER_IDS.includes(s.tier)) return stop('unknown_tier');
  const asOf = parseTs(s.asOf);
  if (Number.isNaN(asOf)) return stop('as_of_must_be_timestamp_with_timezone');
  const captured = parseTs(s.capturedAt);
  if (Number.isNaN(captured))
    return stop('captured_at_must_be_timestamp_with_timezone');
  if (captured < asOf) return stop('cannot_capture_before_as_of');
  const lagHours = (captured - asOf) / 3600000;
  if (lagHours > pol.maxCaptureLagHours)
    return stop('capture_lag_exceeded',
      { lagHours, maxCaptureLagHours: pol.maxCaptureLagHours });
  if (input.checkedAt !== undefined) {
    const checked = parseTs(input.checkedAt);
    if (Number.isNaN(checked)) return stop('bad_checked_at');
    if (captured > checked) return stop('snapshot_from_future');
  }
  if (!Number.isInteger(s.ledgerSeq) || s.ledgerSeq < 1)
    return stop('ledger_seq_required');
  if (!HEX64.test(s.ledgerHash || ''))
    return stop('ledger_hash_required');
  if (s.prevSnapshotHash !== undefined && s.prevSnapshotHash !== null &&
      !HEX64.test(s.prevSnapshotHash))
    return stop('bad_prev_snapshot_hash');
  if (!Array.isArray(s.openSwitches)) return stop('open_switches_required');
  const sorted = [...s.openSwitches].sort();
  if (JSON.stringify(sorted) !== JSON.stringify(s.openSwitches))
    return stop('open_switches_not_canonical_order');
  if (new Set(s.openSwitches).size !== s.openSwitches.length)
    return stop('open_switches_duplicated');
  for (const id of s.openSwitches) {
    if (!FEATURE_IDS.has(id)) return stop('unknown_switch', { switch: id });
    if (RESERVED_OFF_FEATURES.includes(id))
      return stop('reserved_off_never_open', { switch: id });
  }
  const missingBasic = BASIC_IDS.filter((id) => !s.openSwitches.includes(id));
  if (missingBasic.length)
    return stop('basic_switches_missing_snapshot_distorted',
      { missingBasic });
  const derived = snapshotHash(s);
  if (!HEX64.test(s.snapshotHash || ''))
    return stop('snapshot_hash_required');
  if (s.snapshotHash !== derived)
    return stop('snapshot_hash_mismatch', { derivedHash: derived });
  const prev = input.previousSnapshot;
  if (prev) {
    if (prev.userId !== s.userId) return stop('previous_snapshot_other_user');
    if (!HEX64.test(prev.snapshotHash || ''))
      return stop('previous_snapshot_hash_required');
    if (s.prevSnapshotHash !== prev.snapshotHash)
      return stop('snapshot_chain_broken');
    if (!(s.ledgerSeq > prev.ledgerSeq))
      return stop('ledger_seq_not_advancing');
    const prevAsOf = parseTs(prev.asOf);
    if (Number.isNaN(prevAsOf) || !(asOf > prevAsOf))
      return stop('snapshot_time_not_advancing_no_backdating');
  } else if (s.prevSnapshotHash) {
    return stop('prev_hash_without_previous_snapshot_unverifiable');
  }
  return { ok: true, decision: 'snapshot_valid', userId: s.userId,
    tier: s.tier, asOf: s.asOf, openSwitchCount: s.openSwitches.length,
    snapshotHash: derived, lagHours,
    usable: false, grantsAccess: false,
    note: '快照只证明该时刻权益，不授予现在；宿主落库后才成登记',
    charge: 0, price: null, sellable: 0, destination: 'shop',
    snapshotRecorded: false };
}
module.exports = { checkMembershipSnapshot, validateSnapshotPolicy,
  canonicalSnapshotContent, snapshotHash, BASIC_IDS };
