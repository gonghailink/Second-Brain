'use strict';
/** matrix_social_executor.js — 矩阵社交开关真执行一格（只本地）
 * 判定全复用 membership_switch_check（deriveMembershipSwitches /
 * checkUserAiPermission / validateMembershipSwitchPolicy），不另造。
 * 平台保留开关 OFF_RESERVED 压顶：会员档再高、单项已购、管理员
 * 超集，全打不开 matrix_social。状态真落本地 JSON 账本
 * （tmp+rename 原子写+fsync）；判定被拒/重放账本一字不动。
 * 开闸（platformSwitches.matrix_social=true）属掌舵人保留域，
 * 本执行器一律拒 flip，不提供本地开闸路径。price=null、sellable=0。 */
const fs = require('fs');
const crypto = require('crypto');
const { deriveMembershipSwitches, checkUserAiPermission,
  validateMembershipSwitchPolicy } =
  require('../../code/membership_switch_check.js');

function sha256File(p) {
  return fs.existsSync(p)
    ? crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex') : null;
}
function loadLedger(p) {
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}
function saveLedger(p, ledger) {
  const tmp = p + '.tmp';
  const fd = fs.openSync(tmp, 'w');
  fs.writeSync(fd, JSON.stringify(ledger, null, 2));
  fs.fsyncSync(fd); fs.closeSync(fd);
  fs.renameSync(tmp, p);
}
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0, price: null,
    sellable: 0, usable: false, ...extra };
}

/** 初始化账本：平台保留开关 OFF_RESERVED 落账。 */
function initLedger(ledgerPath, input = {}) {
  if (fs.existsSync(ledgerPath)) {
    return { decision: 'already_initialized', ok: true, changed: false,
      price: null, sellable: 0 };
  }
  const ledger = {
    feature: 'matrix_social',
    reservedState: 'OFF_RESERVED',
    platformSwitches: { matrix_social: false },
    users: {}, history: [{ at: input.today || null, event: 'initialized_off_reserved' }],
    price: null, sellable: 0,
  };
  saveLedger(ledgerPath, ledger);
  return { decision: 'initialized_off_reserved', ok: true, changed: true,
    reservedState: 'OFF_RESERVED', price: null, sellable: 0 };
}

/** 真评估一个用户的矩阵社交开关并落账；同态重放账本不动。 */
function evaluateUser(ledgerPath, input) {
  const ledger = loadLedger(ledgerPath);
  if (!ledger) return stop('ledger_not_initialized');
  const derived = deriveMembershipSwitches({ ...input,
    isAdmin: Boolean(input.isAdmin), singleGrants: input.singleGrants || [],
    platformSwitches: ledger.platformSwitches, policy: input.policy || {},
  });
  if (!derived.ok) return derived;
  const sw = derived.switches.find((s) => s.feature === 'matrix_social');
  const record = {
    tier: derived.tier, membershipState: derived.membershipState,
    isAdmin: Boolean(input.isAdmin),
    singleGrants: input.singleGrants || [],
    matrixSocial: { on: sw.on, reason: sw.reason, manager: sw.manager,
      goTo: sw.goTo, membershipWouldOpen: Boolean(sw.membershipWouldOpen) },
    price: null, sellable: 0,
  };
  const prev = ledger.users[input.userId];
  if (prev && JSON.stringify(prev) === JSON.stringify(record)) {
    return { decision: 'already_recorded', ok: true, changed: false,
      userId: input.userId, matrixSocial: record.matrixSocial,
      price: null, sellable: 0 };
  }
  ledger.users[input.userId] = record;
  ledger.history.push({ at: input.today || null, userId: input.userId,
    event: 'evaluated', tier: record.tier, isAdmin: record.isAdmin,
    matrixOn: sw.on, reason: sw.reason });
  saveLedger(ledgerPath, ledger);
  return { decision: 'evaluated', ok: true, changed: true,
    userId: input.userId, tier: record.tier, isAdmin: record.isAdmin,
    matrixSocial: record.matrixSocial, reservedOffCount: derived.reservedOffCount,
    price: null, sellable: 0 };
}

/** 用户给自己 AI 设矩阵社交范围：判定复用，保留关时被拒。 */
function attemptUserAiScope(ledgerPath, input) {
  const ledger = loadLedger(ledgerPath);
  if (!ledger) return stop('ledger_not_initialized');
  return checkUserAiPermission({ ...input, feature: 'matrix_social',
    platformSwitches: ledger.platformSwitches });
}

/** 政策尝试：档位绕过保留关等，一律判定拒。 */
function attemptPolicy(input) {
  const pol = validateMembershipSwitchPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  return { decision: 'policy_ok', ok: true, price: null, sellable: 0 };
}

/** 开闸尝试：保留域，执行器拒 flip，账本不动。 */
function attemptPlatformFlip(ledgerPath, input = {}) {
  const ledger = loadLedger(ledgerPath);
  if (!ledger) return stop('ledger_not_initialized');
  if (input.turnOn === true) {
    return stop('opening_reserved_to_helmsman',
      { reservedState: ledger.reservedState, changed: false });
  }
  return { decision: 'already_off_reserved', ok: true, changed: false,
    reservedState: ledger.reservedState, price: null, sellable: 0 };
}

module.exports = { sha256File, loadLedger, initLedger, evaluateUser,
  attemptUserAiScope, attemptPolicy, attemptPlatformFlip };
