'use strict';
/** settlement_event_bridge.js — 结算真接线下一格:结算事件接实时通道(本地)
 * 结算执行器(settlement_executor)真落账后,状态真变更才经 WebSocket
 * 发布到实时事件通道(ws_event_channel):sell→settlement.sold(90/10
 * 快照冻结),release→settlement.released(均为通道白名单类型)。
 * 幂等重放/冻结期内释放拒绝/判定拒绝:不发事件(无真变更不冒充事件)。
 * 事件 id 由 orderId 派生,通道侧幂等再挡一层。
 * 退款通道白名单暂无 settlement.refunded:只落账不发,如实标记缺口
 * (照会员桥 register 先例,不改共享通道)。
 * 只本地 127.0.0.1:未接 gw 总线统一事件层、未接驾驶舱订阅 UI、
 * 无鉴权/多租户;真实支付/转账/打款未接,金额为本地账本分。 */
const ex = require('../settlement-20261225/settlement_executor.js');

class SettlementEventBridge {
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
  async sell(input) {
    const r = ex.sell(this.ledgerFile, input);
    if (r.decision !== 'settled') {
      return { ...r, published: null }; // 幂等/拒绝:无真变更不发
    }
    const ack = await this.publish({
      id: `settlement.sold:${input.orderId}`,
      type: 'settlement.sold',
      payload: { orderId: input.orderId, buyerId: input.buyerId,
        sellerId: input.sellerId, productId: input.productId,
        grossCents: input.grossCents, platformCents: r.platformCents,
        developerCents: r.developerCents, rateSnapshot: r.rateSnapshot,
        holdDays: r.holdDays, releaseAt: r.releaseAt, status: r.status },
    });
    return { ...r, published: ack };
  }
  async release(orderId, nowAt, minPayoutCents) {
    const before = ex.load(this.ledgerFile).orders[orderId];
    const r = ex.release(this.ledgerFile, orderId, nowAt, minPayoutCents);
    if (r.decision !== 'released') {
      return { ...r, published: null }; // 冻结期/已释放/不存在:不发
    }
    const ack = await this.publish({
      id: `settlement.released:${orderId}`,
      type: 'settlement.released',
      payload: { orderId, sellerId: before ? before.sellerId : null,
        amountCents: r.amountCents, releasedAt: nowAt },
    });
    return { ...r, published: ack };
  }
  refund(orderId, refundCents, at) {
    // 通道白名单无 settlement.refunded:只落账不发事件,如实标记
    const r = ex.refund(this.ledgerFile, orderId, refundCents, at);
    return { ...r, published: null, publishNote: 'no_whitelist_type_for_refund' };
  }
  close() { if (this.ws) this.ws.close(); }
}
module.exports = { SettlementEventBridge };
