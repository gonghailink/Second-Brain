// 机器人即时反应真跑一格:本地事件触发执行器(只本地,不接真机器人/总线)
// 形制:事件进来即时反应(量延迟ms);可逆动作真执行落账本;
// 不可逆动作停下等确认(pending_confirmation),确认才执行,拒绝即取消,超时作废。
// 判定:动作白名单/不可逆分类/凭证字段拒绝/事件id幂等/确认人须为主人。
// 状态真落本地 JSON 账本(tmp+rename 原子写+fsync),每次变更留 history。
// 名字未定版(掌舵人2026-12-24:不知道叫什么),本件只称"机器人即时反应"工作名。
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// 动作分类:reversible 可逆即时执行;irreversible 不可逆停确认
const ACTIONS = {
  'robot.light_on': { reversible: true, label: '开灯' },
  'robot.light_off': { reversible: true, label: '关灯' },
  'robot.move_to': { reversible: true, label: '移动到位置' },
  'robot.speak': { reversible: true, label: '播报' },
  'robot.unlock_door': { reversible: false, label: '开门锁' },
  'robot.delete_file': { reversible: false, label: '删除文件' },
  'robot.pay': { reversible: false, label: '付款' },
  'robot.send_external': { reversible: false, label: '对外发送' },
};
const CREDENTIAL_RE = /(key|token|secret|password|credential)/i;
const CONFIRM_TTL_MS = 60 * 1000;

function hasCredentialField(obj) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of Object.keys(obj)) {
    if (CREDENTIAL_RE.test(k)) return k;
    const inner = hasCredentialField(obj[k]);
    if (inner) return inner;
  }
  return null;
}

class RobotImmediateExecutor {
  constructor(ledgerPath, ownerId) {
    this.ledgerPath = ledgerPath;
    this.ownerId = ownerId;
    if (fs.existsSync(ledgerPath)) {
      this.ledger = JSON.parse(fs.readFileSync(ledgerPath, 'utf8'));
    } else {
      this.ledger = {
        ownerId, robotState: { light: 'off', position: 'dock', spoken: [] },
        executed: [], pending: {}, history: [],
        price: null, sellable: 0,
      };
      this.save();
    }
  }
  save() {
    const tmp = this.ledgerPath + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.ledger, null, 2));
    const fd = fs.openSync(tmp, 'r'); fs.fsyncSync(fd); fs.closeSync(fd);
    fs.renameSync(tmp, this.ledgerPath);
  }
  sha() {
    return crypto.createHash('sha256').update(fs.readFileSync(this.ledgerPath)).digest('hex');
  }
  applyAction(action, payload) {
    const s = this.ledger.robotState;
    if (action === 'robot.light_on') s.light = 'on';
    else if (action === 'robot.light_off') s.light = 'off';
    else if (action === 'robot.move_to') s.position = payload.position;
    else if (action === 'robot.speak') s.spoken.push(payload.text);
    else if (action === 'robot.unlock_door') s.door = 'unlocked';
    else if (action === 'robot.delete_file') s.deletedFiles = (s.deletedFiles || []).concat(payload.file);
    else if (action === 'robot.pay') s.paidTotal = (s.paidTotal || 0) + payload.amount;
    else if (action === 'robot.send_external') s.sentExternal = (s.sentExternal || []).concat(payload.to);
  }
  // 事件触发入口:即时反应,量延迟
  onEvent(event) {
    const t0 = process.hrtime.bigint();
    const done = (result) => {
      result.latencyMs = Number(process.hrtime.bigint() - t0) / 1e6;
      return result;
    };
    const cred = hasCredentialField(event.payload || {});
    if (cred) return done({ status: 'stop', reason: 'credential_field_rejected', field: cred });
    const spec = ACTIONS[event.action];
    if (!spec) return done({ status: 'stop', reason: 'unknown_action', action: event.action });
    if (this.ledger.executed.some((e) => e.eventId === event.id) || this.ledger.pending[event.id]) {
      return done({ status: 'already_seen', eventId: event.id });
    }
    if (spec.reversible) {
      this.applyAction(event.action, event.payload || {});
      this.ledger.executed.push({ eventId: event.id, action: event.action, at: new Date().toISOString(), confirmed: false });
      this.ledger.history.push(`executed:${event.action}`);
      this.save();
      return done({ status: 'executed_immediately', action: event.action, label: spec.label });
    }
    // 不可逆:停下等确认,不执行
    this.ledger.pending[event.id] = {
      action: event.action, payload: event.payload || {},
      requestedAt: Date.now(), expiresAt: Date.now() + CONFIRM_TTL_MS,
    };
    this.ledger.history.push(`pending_confirmation:${event.action}`);
    this.save();
    return done({ status: 'pending_confirmation', action: event.action, label: spec.label, confirmWithinMs: CONFIRM_TTL_MS });
  }
  confirm(eventId, confirmerId, approve) {
    const p = this.ledger.pending[eventId];
    if (!p) return { status: 'stop', reason: 'no_such_pending' };
    if (confirmerId !== this.ownerId) return { status: 'stop', reason: 'only_owner_confirms' };
    if (Date.now() > p.expiresAt) {
      delete this.ledger.pending[eventId];
      this.ledger.history.push(`expired:${p.action}`);
      this.save();
      return { status: 'expired', action: p.action };
    }
    delete this.ledger.pending[eventId];
    if (!approve) {
      this.ledger.history.push(`rejected:${p.action}`);
      this.save();
      return { status: 'rejected_by_owner', action: p.action };
    }
    this.applyAction(p.action, p.payload);
    this.ledger.executed.push({ eventId, action: p.action, at: new Date().toISOString(), confirmed: true });
    this.ledger.history.push(`confirmed_executed:${p.action}`);
    this.save();
    return { status: 'confirmed_executed', action: p.action };
  }
}

module.exports = { RobotImmediateExecutor, ACTIONS, CONFIRM_TTL_MS };
