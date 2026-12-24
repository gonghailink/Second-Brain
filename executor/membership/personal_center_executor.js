'use strict';
/** personal_center_executor.js — 个人中心真执行一格（只本地）
 * 判定全复用 api_key_check / personal_center_check，不另造。
 * API Key 只登记指纹（测试指纹，非真 Key），永不接收 Key 值；
 * 开发者商品开关偏好默认开、关后同账号偏好落账本；
 * 存储显示只主人个人中心一处。状态真落本地 JSON 账本
 * （tmp+rename 原子写+fsync），判定被拒账本一字不动。 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { connectKey, recordVerification, disconnectKey, deriveKeyStatus } =
  require('../../code/api_key_check.js');
const { checkStorageDisplay } = require('../../code/personal_center_check.js');

function sha256File(p) {
  return fs.existsSync(p)
    ? crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex') : null;
}
function loadLedger(p) {
  if (!fs.existsSync(p)) return { users: {}, history: [] };
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}
function saveLedger(p, ledger) {
  const tmp = p + '.tmp';
  const fd = fs.openSync(tmp, 'w');
  fs.writeSync(fd, JSON.stringify(ledger, null, 2));
  fs.fsyncSync(fd); fs.closeSync(fd);
  fs.renameSync(tmp, p);
}
function ensureUser(ledger, userId) {
  if (!ledger.users[userId]) {
    ledger.users[userId] = {
      keyRecord: null,
      preferences: { developer_product: true },
      price: null, sellable: 0,
    };
  }
  return ledger.users[userId];
}

/** 登记/更换指纹：判定过才落账本，旧指纹作废须重验。 */
function registerFingerprint(ledgerPath, input) {
  const ledger = loadLedger(ledgerPath);
  const user = ensureUser(ledger, input.userId);
  const verdict = connectKey({ ...input, currentRecord: user.keyRecord });
  if (!verdict.ok) return verdict;
  if (verdict.changed) {
    user.keyRecord = { state: verdict.state, provider: verdict.provider,
      fingerprint: verdict.fingerprint, lastVerifiedAt: null,
      expiresAt: input.expiresAt || null };
    ledger.history.push({ at: input.today, userId: input.userId,
      event: verdict.decision, provider: verdict.provider,
      fingerprint: verdict.fingerprint,
      previousFingerprintRevoked: verdict.previousFingerprintRevoked });
    saveLedger(ledgerPath, ledger);
  }
  return verdict;
}
function verifyFingerprint(ledgerPath, input) {
  const ledger = loadLedger(ledgerPath);
  const user = ensureUser(ledger, input.userId);
  const verdict = recordVerification({ ...input, record: user.keyRecord });
  if (!verdict.ok) return verdict;
  user.keyRecord = { ...user.keyRecord, state: verdict.state,
    lastVerifiedAt: verdict.lastVerifiedAt };
  ledger.history.push({ at: input.today, userId: input.userId,
    event: 'verification_recorded', state: verdict.state,
    failureClass: verdict.failureClass });
  saveLedger(ledgerPath, ledger);
  return verdict;
}
function disconnect(ledgerPath, input) {
  const ledger = loadLedger(ledgerPath);
  const user = ensureUser(ledger, input.userId);
  const verdict = disconnectKey({ ...input, record: user.keyRecord });
  if (!verdict.ok) return verdict;
  if (verdict.changed) {
    user.keyRecord = verdict.fingerprintDeleted ? null
      : { ...user.keyRecord, state: verdict.state };
    ledger.history.push({ at: input.today, userId: input.userId,
      event: verdict.decision, fingerprintDeleted: Boolean(verdict.fingerprintDeleted) });
    saveLedger(ledgerPath, ledger);
  }
  return verdict;
}
/** 开发者商品开关偏好：默认开；只许主人本人改，落账本同账号偏好。 */
function setDeveloperProductSwitch(ledgerPath, input) {
  if (input.viewerId !== undefined && input.viewerId !== input.userId) {
    return { decision: 'stop', ok: false, reason: 'only_owner_sets_own_preference',
      price: null, sellable: 0 };
  }
  if (typeof input.on !== 'boolean') {
    return { decision: 'stop', ok: false, reason: 'switch_must_be_boolean',
      price: null, sellable: 0 };
  }
  const ledger = loadLedger(ledgerPath);
  const user = ensureUser(ledger, input.userId);
  const before = user.preferences.developer_product;
  if (before === input.on) {
    return { decision: 'unchanged', ok: true, changed: false,
      developer_product: before, price: null, sellable: 0 };
  }
  user.preferences.developer_product = input.on;
  ledger.history.push({ at: input.today, userId: input.userId,
    event: 'developer_product_switch', from: before, to: input.on });
  saveLedger(ledgerPath, ledger);
  return { decision: 'preference_saved', ok: true, changed: true,
    developer_product: input.on, price: null, sellable: 0 };
}
function readPersonalCenter(ledgerPath, input) {
  const ledger = loadLedger(ledgerPath);
  const user = ensureUser(ledger, input.userId);
  const keyStatus = deriveKeyStatus({ userId: input.userId,
    today: input.today, record: user.keyRecord });
  const storage = checkStorageDisplay({ ownerId: input.userId,
    viewerId: input.viewerId, surface: input.surface,
    tier: input.tier || 'free', usedBytes: input.usedBytes || 0 });
  return { userId: input.userId, keyStatus,
    preferences: { ...user.preferences }, storage,
    price: null, sellable: 0 };
}
module.exports = { sha256File, loadLedger, registerFingerprint,
  verifyFingerprint, disconnect, setDeveloperProductSwitch, readPersonalCenter };
