'use strict';
/** membership_executor.js — 会员系统真接线一格:最小真执行器(本地)
 * 复用现有纯逻辑 activation_check(checkActivation/checkExpiry)与
 * membership_switch_check(deriveMembershipSwitches),不另造判定。
 * 与纯逻辑的区别:事件真执行——开关状态真落本地JSON账本(原子写:
 * tmp+rename),到期回收真改账本,用户数据原样保留,每次变更留history。
 * 只本地:不联网、不部署、不扣款;付费事件只认调用方传入的
 * payment_confirmed+orderId(真实支付通道未接,sellable仍0)。 */
const fs = require('fs');
const path = require('path');
const { checkActivation, checkExpiry, DEFAULT_QUOTAS } =
  require('../code/activation_check.js');
const { deriveMembershipSwitches } =
  require('../code/membership_switch_check.js');

function switchMap(tier, extra = {}) {
  const r = deriveMembershipSwitches({ tier, ...extra });
  if (!r.ok) throw new Error('derive_failed:' + r.reason);
  const m = {};
  for (const s of r.switches) m[s.feature] = s.on;
  return m;
}
function emptyLedger() { return { version: 1, users: {} }; }
function loadLedger(file) {
  if (!fs.existsSync(file)) return emptyLedger();
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}
function saveLedger(file, ledger) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp-' + process.pid;
  fs.writeFileSync(tmp, JSON.stringify(ledger, null, 2) + '\n');
  const fd = fs.openSync(tmp, 'r'); fs.fsyncSync(fd); fs.closeSync(fd);
  fs.renameSync(tmp, file); // 原子替换,半写不进账本
}
function snapshot(u) {
  return u ? { tier: u.tier, switchesOn: Object.keys(u.switches).filter((k) => u.switches[k]),
    quotas: u.quotas, expiresAt: u.expiresAt, data: u.data } : null;
}

/** 注册免费档:基础开关真开,数据区建立。已存在则幂等返回现态。 */
function registerFree(file, userId, data, at) {
  const ledger = loadLedger(file);
  if (ledger.users[userId]) return { ok: true, decision: 'already_registered',
    before: snapshot(ledger.users[userId]), after: snapshot(ledger.users[userId]) };
  const before = null;
  ledger.users[userId] = {
    userId, tier: 'free', activationId: null, orderId: null,
    startsAt: at, expiresAt: null, singleGrants: [],
    switches: switchMap('free'), quotas: { ...DEFAULT_QUOTAS.free },
    data: data || {}, history: [{ at, event: 'registered', tier: 'free' }],
  };
  saveLedger(file, ledger);
  return { ok: true, decision: 'registered', before, after: snapshot(ledger.users[userId]) };
}

/** 激活事件真执行:判定过才落账;判定拒,账本一字不动。 */
function activate(file, ev) {
  const ledger = loadLedger(file);
  const cur = ledger.users[ev.userId];
  if (!cur) return { ok: false, decision: 'stop', reason: 'user_not_registered' };
  const before = snapshot(cur);
  const existing = cur.activationId === ev.activationId
    ? { activationId: cur.activationId, userId: cur.userId, tier: cur.tier } : null;
  const r = checkActivation({ ...ev, fromTier: cur.tier,
    singleGrants: cur.singleGrants, existingActivation: existing });
  if (!r.ok) return { ok: false, decision: r.decision, reason: r.reason, before, after: before };
  if (r.decision === 'already_active') { // 幂等重放:不重复落账
    return { ok: true, decision: 'already_active', idempotent: true, before, after: before };
  }
  if (r.decision === 'downgrade_scheduled') {
    cur.scheduledTier = r.scheduledTier;
    cur.history.push({ at: ev.startsAt, event: 'downgrade_scheduled',
      fromTier: cur.tier, scheduledTier: r.scheduledTier });
    saveLedger(file, ledger);
    return { ok: true, decision: r.decision, before, after: snapshot(cur) };
  }
  cur.tier = r.tier; cur.activationId = r.activationId;
  cur.orderId = ev.orderId || null;
  cur.startsAt = r.startsAt; cur.expiresAt = r.expiresAt;
  cur.switches = switchMap(r.tier, { singleGrants: cur.singleGrants });
  cur.quotas = r.quotas;
  cur.history.push({ at: ev.startsAt, event: 'activated', tier: r.tier,
    activationId: r.activationId, orderId: cur.orderId, opened: r.opened,
    reservedStillOff: r.reservedStillOff, expiresAt: r.expiresAt });
  saveLedger(file, ledger);
  return { ok: true, decision: 'activated', opened: r.opened,
    reservedStillOff: r.reservedStillOff, before, after: snapshot(cur) };
}

/** 到期回收真执行:now>=expiresAt 落回free,开关真关,数据原样保留。 */
function expireSweep(file, nowIso) {
  const ledger = loadLedger(file);
  const results = [];
  let changed = false;
  for (const u of Object.values(ledger.users)) {
    if (u.tier === 'free' || !u.expiresAt) continue;
    const before = snapshot(u);
    const r = checkExpiry({ tier: u.tier, expiresAt: u.expiresAt, now: nowIso,
      singleGrants: u.singleGrants });
    if (!r.ok) { results.push({ userId: u.userId, ok: false, reason: r.reason }); continue; }
    if (!r.expired) { results.push({ userId: u.userId, ok: true,
      decision: 'not_expired', remainingMs: r.remainingMs }); continue; }
    const dataBefore = JSON.stringify(u.data);
    u.tier = 'free'; u.expiresAt = null; u.scheduledTier = null;
    u.switches = switchMap('free', { singleGrants: u.singleGrants });
    u.quotas = r.quotas;
    u.history.push({ at: nowIso, event: 'expired_reclaimed', fromTier: r.fromTier,
      closed: r.closed, dataRetained: true });
    changed = true;
    results.push({ userId: u.userId, ok: true, decision: 'expired',
      closed: r.closed, basicStillOn: r.basicStillOn,
      dataRetained: JSON.stringify(u.data) === dataBefore,
      before, after: snapshot(u) });
  }
  if (changed) saveLedger(file, ledger);
  return results;
}

if (require.main === module) {
  const [cmd, file, argJson] = process.argv.slice(2);
  const arg = argJson ? JSON.parse(argJson) : {};
  let out;
  if (cmd === 'register') out = registerFree(file, arg.userId, arg.data, arg.at);
  else if (cmd === 'activate') out = activate(file, arg);
  else if (cmd === 'expire') out = expireSweep(file, arg.now);
  else if (cmd === 'show') out = snapshot(loadLedger(file).users[arg.userId]);
  else { console.error('usage: register|activate|expire|show <ledger> <json>'); process.exit(2); }
  console.log(JSON.stringify(out, null, 2));
}
module.exports = { loadLedger, registerFree, activate, expireSweep, snapshot, switchMap };
