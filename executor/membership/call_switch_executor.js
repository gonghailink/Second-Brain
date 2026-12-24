'use strict';
/** call_switch_executor.js — 通话开关真执行一格（只本地）
 * 蓝图定版：通话公共层 OFF_RESERVED 灰占位含管理员全关；
 * 开通四闸齐才许拨：掌舵人令+主机实价+全成本账+合规清单。
 * 团队测试 CF Realtime 免费-only（收费即停）与公共层分开。
 * 判定复用 membership_switch_check 的 policy/凭证拒绝，不另造
 * 会员判定；通话面不在 FEATURES 表，保留态由本账本压顶。
 * 状态真落本地 JSON 账本（tmp+rename+fsync）；被拒/重放账本
 * 一字不动。flip 属掌舵人保留域，执行器一律拒。price=null。 */
const fs = require('fs');
const crypto = require('crypto');
const { validateMembershipSwitchPolicy } =
  require('../../code/membership_switch_check.js');
const GATES = Object.freeze(['helmsman_order', 'host_real_price',
  'full_cost_ledger', 'compliance_list']);
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'secret', 'token',
  'password', 'authorization', 'bearer', 'sipPassword'];
function sha256File(p) {
  return fs.existsSync(p)
    ? crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex') : null;
}
function loadLedger(p) {
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null;
}
function saveLedger(p, ledger) {
  const tmp = p + '.tmp'; const fd = fs.openSync(tmp, 'w');
  fs.writeSync(fd, JSON.stringify(ledger, null, 2));
  fs.fsyncSync(fd); fs.closeSync(fd); fs.renameSync(tmp, p);
}
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0, price: null,
    sellable: 0, usable: false, ...extra };
}
function hasCredentialField(obj) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of Object.keys(obj)) {
    if (CREDENTIAL_FIELDS.includes(k)) return k;
    const v = obj[k];
    if (v && typeof v === 'object') { const h = hasCredentialField(v); if (h) return h; }
  }
  return null;
}
function initLedger(ledgerPath, input = {}) {
  if (fs.existsSync(ledgerPath)) {
    return { decision: 'already_initialized', ok: true, changed: false,
      price: null, sellable: 0 };
  }
  const ledger = { feature: 'call', reservedState: 'OFF_RESERVED',
    platformSwitches: { call: false },
    gates: Object.fromEntries(GATES.map((g) => [g, false])),
    teamTest: { scope: 'team_only', freeOnly: true, publicOpen: false },
    users: {}, history: [{ at: input.today || null,
      event: 'initialized_off_reserved' }], price: null, sellable: 0 };
  saveLedger(ledgerPath, ledger);
  return { decision: 'initialized_off_reserved', ok: true, changed: true,
    reservedState: 'OFF_RESERVED', price: null, sellable: 0 };
}
/** 逐用户真评估通话开关并落账；保留态压顶全关含管理员。 */
function evaluateUser(ledgerPath, input) {
  const ledger = loadLedger(ledgerPath);
  if (!ledger) return stop('ledger_not_initialized');
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const pol = validateMembershipSwitchPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!input.userId) return stop('missing_user_id');
  const record = { tier: input.tier || 'free',
    isAdmin: Boolean(input.isAdmin),
    singleGrant: Boolean(input.singleGrant),
    membershipState: input.membershipState || 'active',
    callOn: false, reason: 'platform_reserved_off',
    manager: 'platform_reserved' };
  const prev = ledger.users[input.userId];
  if (prev && JSON.stringify(prev) === JSON.stringify(record)) {
    return { decision: 'already_recorded', ok: true, changed: false,
      ...record, price: null, sellable: 0 };
  }
  ledger.users[input.userId] = record;
  ledger.history.push({ at: input.today || null, event: 'evaluated_off',
    userId: input.userId, tier: record.tier, isAdmin: record.isAdmin });
  saveLedger(ledgerPath, ledger);
  return { decision: 'evaluated', ok: true, changed: true, ...record,
    price: null, sellable: 0 };
}
/** 四闸判定落账：缺闸点名；四闸齐也只判可请拨，不自动开。 */
function assessGates(ledgerPath, input) {
  const ledger = loadLedger(ledgerPath);
  if (!ledger) return stop('ledger_not_initialized');
  const cred = hasCredentialField(input);
  if (cred) return stop('credential_field_rejected', { field: cred });
  const gates = {};
  for (const g of GATES) gates[g] = input.gates?.[g] === true;
  const missing = GATES.filter((g) => !gates[g]);
  const verdict = missing.length === 0
    ? 'gates_complete_awaiting_helmsman_flip' : 'gates_incomplete';
  if (JSON.stringify(ledger.gates) === JSON.stringify(gates)
      && ledger.gateVerdict === verdict) {
    return { decision: 'already_assessed', ok: true, changed: false,
      verdict, missing, price: null, sellable: 0 };
  }
  ledger.gates = gates; ledger.gateVerdict = verdict;
  ledger.history.push({ at: input.today || null, event: 'gates_assessed',
    verdict, missing });
  saveLedger(ledgerPath, ledger);
  return { decision: 'gates_assessed', ok: true, changed: true,
    verdict, missing, callOn: false, price: null, sellable: 0 };
}
/** 开闸尝试：一律拒，保留域；四闸不齐更拒并点名。 */
function attemptFlip(ledgerPath, input = {}) {
  const ledger = loadLedger(ledgerPath);
  if (!ledger) return stop('ledger_not_initialized');
  const missing = GATES.filter((g) => ledger.gates[g] !== true);
  return stop(missing.length ? 'gates_incomplete' : 'opening_reserved_to_helmsman',
    { missing, callOn: false });
}
/** 团队测试入口：免费-only 硬条件，收费/公开一律停。 */
function attemptTeamTest(ledgerPath, input = {}) {
  const ledger = loadLedger(ledgerPath);
  if (!ledger) return stop('ledger_not_initialized');
  if (input.scope !== 'team_only') return stop('team_test_scope_only');
  if (input.freeOnly !== true || input.wouldCharge === true) {
    return stop('free_only_hard_condition');
  }
  return { decision: 'team_test_allowed_local', ok: true, usable: true,
    publicOpen: false, callOn: false, price: null, sellable: 0 };
}
module.exports = { GATES, sha256File, loadLedger, initLedger,
  evaluateUser, assessGates, attemptFlip, attemptTeamTest };
