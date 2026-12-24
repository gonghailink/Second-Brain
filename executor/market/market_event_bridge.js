'use strict';
/** market_event_bridge.js — 市场真接线下一格:市场事件接实时通道(本地)
 * 市场执行器(market_executor)真落账后,状态真变更且通道有白名单
 * 类型才经 WebSocket 发布到实时事件通道(ws_event_channel):
 * 审核批准→market.listing_approved(通道白名单唯一市场类型)。
 * 幂等重放/判定拒绝:不发事件(无真变更不冒充事件)。
 * 事件 id 由 listingId+reviewId 派生,通道侧幂等再挡一层
 * (实质变更后重审批准 reviewId 不同,事件 id 不同,不被误挡)。
 * 提交/退回改/拒绝/重提/实质变更回待审:通道白名单暂无对应
 * 类型,只落账不发,如实标记缺口(照会员/结算桥先例,不改共享通道)。
 * 只本地 127.0.0.1:未接 gw 总线统一事件层、未接驾驶舱订阅 UI、
 * 无鉴权/多租户;marketOpen 调用方传入本地开闸演示,生产市场
 * 仍未开通含管理员;price=null、sellable=0、真数未翻。 */
const ex = require('../dev-market-20261225/market_executor.js');

class MarketEventBridge {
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
  submit(input) {
    // 通道白名单无 market.listing_submitted:只落账不发事件,如实标记
    const r = ex.submit(this.ledgerFile, input);
    return { ...r, published: null, publishNote: 'no_whitelist_type_for_submit' };
  }
  async review(input) {
    const before = ex.load(this.ledgerFile).listings[input.listingId];
    const r = ex.review(this.ledgerFile, input);
    if (r.decision !== 'review_executed') {
      return { ...r, published: null }; // 幂等/拒绝:无真变更不发
    }
    if (r.action !== 'approve_listing') {
      // request_changes/reject 白名单无对应类型:只落账标缺口
      return { ...r, published: null,
        publishNote: `no_whitelist_type_for_${r.action}` };
    }
    const ack = await this.publish({
      id: `market.listing_approved:${input.listingId}:${input.reviewId}`,
      type: 'market.listing_approved',
      payload: { listingId: input.listingId,
        sellerId: before ? before.sellerId : null,
        category: before ? before.category : null,
        tier: before ? before.tier : null,
        approvedCountries: r.approvedCountries,
        reviewerId: input.reviewerId, reviewId: input.reviewId,
        state: r.state },
    });
    return { ...r, published: ack };
  }
  resubmit(listingId, at) {
    const r = ex.resubmit(this.ledgerFile, listingId, at);
    return { ...r, published: null, publishNote: 'no_whitelist_type_for_resubmit' };
  }
  change(input) {
    const r = ex.change(this.ledgerFile, input);
    return { ...r, published: null,
      publishNote: 'no_whitelist_type_for_change' };
  }
  close() { if (this.ws) this.ws.close(); }
}
module.exports = { MarketEventBridge };
