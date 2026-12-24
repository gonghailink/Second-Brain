'use strict';
/** membership_event_bridge.js — 会员真接线下一格:执行器事件接实时通道(本地)
 * 会员执行器(membership_executor)真落账后,状态真变更才经 WebSocket
 * 发布到实时事件通道(ws_event_channel):activated→membership.activated,
 * expired→membership.expired(均为通道白名单类型)。
 * 幂等重放/判定拒绝/未到期:不发事件(无真变更不冒充事件)。
 * 事件 id 由 activationId/到期点派生,通道侧幂等再挡一层。
 * 只本地 127.0.0.1:未接 gw 总线统一事件层、未接驾驶舱订阅 UI、
 * 无鉴权/多租户;注册事件通道白名单暂无 membership.registered,不发。 */
const ex = require('../membership_executor.js');

class MembershipEventBridge {
  constructor({ ledgerFile, channelUrl }) {
    this.ledgerFile = ledgerFile;
    this.channelUrl = channelUrl;
    this.ws = null;
    this.waiters = [];
    this.inbox = [];
  }
  connect() {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(this.channelUrl);
      this.ws = ws;
      ws.onmessage = (m) => {
        const obj = JSON.parse(m.data);
        this.inbox.push(obj);
        for (let i = this.waiters.length - 1; i >= 0; i--) {
          if (this.waiters[i].pred(obj)) { this.waiters[i].resolve(obj); this.waiters.splice(i, 1); }
        }
      };
      ws.onerror = reject;
      ws.onopen = () => resolve();
    });
  }
  waitFor(pred, ms = 3000) {
    const hit = this.inbox.find(pred);
    if (hit) return Promise.resolve(hit);
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('ack timeout')), ms);
      this.waiters.push({ pred, resolve: (v) => { clearTimeout(t); resolve(v); } });
    });
  }
  async publish(event) {
    this.ws.send(JSON.stringify({ kind: 'publish', event }));
    return this.waitFor((m) => (m.kind === 'ack' && m.id === event.id)
      || (m.kind === 'reject'));
  }
  register(userId, data, at) {
    // 通道白名单无 membership.registered:只落账不发事件,如实标记
    const r = ex.registerFree(this.ledgerFile, userId, data, at);
    return { ...r, published: null, publishNote: 'no_whitelist_type_for_register' };
  }
  async activate(ev) {
    const r = ex.activate(this.ledgerFile, ev);
    if (!r.ok || r.decision !== 'activated') {
      return { ...r, published: null }; // 拒绝/幂等/排期:无真变更不发
    }
    const ack = await this.publish({
      id: `membership.activated:${ev.activationId}`,
      type: 'membership.activated',
      payload: { userId: ev.userId, tier: r.after.tier, orderId: ev.orderId || null,
        opened: r.opened, reservedStillOff: r.reservedStillOff,
        expiresAt: r.after.expiresAt, switchesOn: r.after.switchesOn },
    });
    return { ...r, published: ack };
  }
  async expireSweep(nowIso) {
    const results = ex.expireSweep(this.ledgerFile, nowIso);
    for (const r of results) {
      if (r.ok && r.decision === 'expired') {
        r.published = await this.publish({
          id: `membership.expired:${r.userId}:${nowIso}`,
          type: 'membership.expired',
          payload: { userId: r.userId, fromTier: r.before.tier, toTier: 'free',
            closed: r.closed, dataRetained: r.dataRetained },
        });
      } else r.published = null;
    }
    return results;
  }
  close() { if (this.ws) this.ws.close(); }
}
module.exports = { MembershipEventBridge };
