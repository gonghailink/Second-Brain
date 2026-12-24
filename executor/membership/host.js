'use strict';
/** host.js — 会员执行器挂宿主入口一格(只本地,不部署)
 * 三入口,全部真调 membership_executor,判定不另造:
 *  ① POST /host/payment-callback 支付回调模拟入口:
 *     只认 type=payment.confirmed + orderId + activationId + tier,
 *     映射为 executor 的 payment_confirmed 激活事件;
 *     非确认/缺单号直接拒,账本一字不动;同 activationId 重放幂等。
 *     真实支付通道未接:这是模拟回调形状,sellable仍0。
 *  ② 定时 sweep 入口:真 setInterval 定时器周期调 expireSweep,
 *     另有 POST /host/sweep 手动触发同一路径;每 tick 留日志。
 *  ③ GET /host/cockpit/:userId 驾驶舱读账本入口:
 *     真读账本文件生成配额/开关 JSON(accept html 时出真数据格),
 *     数值全部由账本派生,无演示硬编码。
 * 只绑 127.0.0.1;不联网外发、不部署、不扣款。 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const ex = require('../membership_executor.js');

function createHost({ ledgerFile, sweepIntervalMs = 60000, log = () => {} }) {
  const ticks = [];
  function doSweep(source) {
    const now = new Date().toISOString();
    const results = ex.expireSweep(ledgerFile, now);
    const tick = { at: now, source, results };
    ticks.push(tick); log(tick);
    return tick;
  }
  const timer = setInterval(() => doSweep('timer'), sweepIntervalMs);
  timer.unref();

  function paymentCallback(body) {
    // 模拟回调形状校验:形状不对不进执行器,账本不动
    if (!body || body.type !== 'payment.confirmed')
      return { status: 400, out: { ok: false, decision: 'stop', reason: 'callback_type_not_payment_confirmed' } };
    if (!body.orderId || !body.activationId || !body.userId || !body.tier)
      return { status: 400, out: { ok: false, decision: 'stop', reason: 'callback_missing_fields' } };
    const starts = new Date();
    const ttlMs = Number(body.expiresInMs) > 0 ? Number(body.expiresInMs) : 30 * 86400000;
    const ev = { activationId: body.activationId, userId: body.userId,
      tier: body.tier, event: 'payment_confirmed', orderId: body.orderId,
      startsAt: starts.toISOString(),
      expiresAt: new Date(starts.getTime() + ttlMs).toISOString() };
    const r = ex.activate(ledgerFile, ev);
    return { status: r.ok ? 200 : 422, out: { ...r, mappedEvent: ev } };
  }

  function cockpitRead(userId) {
    const ledger = ex.loadLedger(ledgerFile); // 真读账本文件
    const u = ledger.users[userId];
    if (!u) return null;
    const usedMB = (u.data && u.data.storageUsedMB) || 0;
    const quotaMB = u.quotas.storageMB;
    return { userId: u.userId, tier: u.tier, expiresAt: u.expiresAt,
      storageUsedMB: usedMB, storageQuotaMB: quotaMB,
      storagePct: quotaMB > 0 ? Math.round((usedMB / quotaMB) * 1000) / 10 : 0,
      chartsQuota: u.quotas.charts, devices: u.quotas.devices,
      groups: u.quotas.groups, shop: u.quotas.shop,
      showcaseWeight: u.quotas.showcaseWeight,
      switchesOn: Object.keys(u.switches).filter((k) => u.switches[k]),
      virtualShop: !!u.switches.virtual_shop,
      matrixSocial: !!u.switches.matrix_social, // 保留关,含管理员
      notesRetained: ((u.data && u.data.brainNotes) || []).length,
      lastEvent: u.history[u.history.length - 1].event,
      source: 'membership executor ledger (local)' };
  }

  function cockpitHtml(c) {
    const pill = (on) => on ? '开' : '关';
    return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">'
      + '<title>驾驶舱读账本入口 · 真数据</title></head><body>'
      + '<section id="hostCockpitCell" data-user="' + c.userId
      + '" data-tier="' + c.tier + '" data-storage-pct="' + c.storagePct
      + '" data-virtual-shop="' + (c.virtualShop ? 'on' : 'off')
      + '" data-matrix-social="' + (c.matrixSocial ? 'on' : 'off') + '">'
      + '<h1>会员配额 · 宿主入口真读账本</h1>'
      + '<div>用户 ' + c.userId + ' · 档位 <b>' + c.tier + '</b></div>'
      + '<div>存储 ' + c.storageUsedMB + ' / ' + c.storageQuotaMB
      + ' MB(' + c.storagePct + '%)</div>'
      + '<div>图表 ' + c.chartsQuota + ' 格 · 设备 ' + c.devices
      + ' · 群 ' + c.groups + '</div>'
      + '<div>虚拟商店 ' + pill(c.virtualShop)
      + ' · 矩阵社交(保留) ' + pill(c.matrixSocial) + '</div>'
      + '<div>数据保留 ' + c.notesRetained + ' 条笔记 · 末事件 '
      + c.lastEvent + '</div>'
      + '<div>只本地:未部署/sellable=0/真数未翻</div>'
      + '</section></body></html>';
  }

  const server = http.createServer((req, res) => {
    const send = (status, body, type) => {
      res.writeHead(status, { 'content-type': type || 'application/json' });
      res.end(type ? body : JSON.stringify(body, null, 2));
    };
    const readBody = (cb) => {
      let s = ''; req.on('data', (d) => { s += d; });
      req.on('end', () => { try { cb(s ? JSON.parse(s) : {}); }
        catch (e) { send(400, { ok: false, reason: 'bad_json' }); } });
    };
    if (req.method === 'POST' && req.url === '/host/payment-callback')
      return readBody((b) => { const r = paymentCallback(b); send(r.status, r.out); });
    if (req.method === 'POST' && req.url === '/host/sweep')
      return readBody(() => send(200, { ok: true, tick: doSweep('manual') }));
    const m = req.url.match(/^\/host\/cockpit\/([\w-]+)$/);
    if (req.method === 'GET' && m) {
      const c = cockpitRead(m[1]);
      if (!c) return send(404, { ok: false, reason: 'user_not_found' });
      if ((req.headers.accept || '').includes('text/html'))
        return send(200, cockpitHtml(c), 'text/html; charset=utf-8');
      return send(200, { ok: true, cockpit: c });
    }
    if (req.method === 'GET' && req.url === '/host/ticks')
      return send(200, { ok: true, ticks });
    return send(404, { ok: false, reason: 'no_such_entry' });
  });

  return { server, ticks, doSweep,
    listen: () => new Promise((resolve) =>
      server.listen(0, '127.0.0.1', () => resolve(server.address().port))),
    close: () => { clearInterval(timer); server.close(); } };
}

if (require.main === module) {
  const ledgerFile = process.argv[2] ||
    path.join(__dirname, 'ledger-host.json');
  const host = createHost({ ledgerFile,
    sweepIntervalMs: Number(process.argv[3]) || 60000,
    log: (t) => console.log('[sweep]', JSON.stringify(t)) });
  host.listen().then((port) =>
    console.log('host entries on http://127.0.0.1:' + port +
      ' ledger=' + ledgerFile));
}
module.exports = { createHost };
