'use strict';
/** build_wired_cell.cjs — 驾驶舱真接一格(本地)
 * 真读会员执行器账本 ledger-demo.json,生成一格配额/开关真数据片段。
 * 冻结驾驶舱 HTML 不动布局、不改一字:本脚本只读其 sha256 作对照。
 * 用法: node build_wired_cell.cjs [ledger.json] [out.html]
 * 片段内所有数值/开关态均由账本派生,无演示硬编码值。 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const HERE = __dirname;
const LEDGER = process.argv[2] ||
  path.join(HERE, '../../feature-registry-inrepo/executor/ledger-demo.json');
const OUT = process.argv[3] || path.join(HERE, 'cockpit-wired-cell.html');
const FROZEN = path.join(HERE, '../cockpit-final-prototype.html');

const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const frozenBefore = sha(FROZEN);

const ledgerRaw = fs.readFileSync(LEDGER, 'utf8');
const ledger = JSON.parse(ledgerRaw);
const user = ledger.users['demo-user'];
if (!user) { console.error('FAIL no demo-user in ledger'); process.exit(1); }

const usedMB = user.data.storageUsedMB;
const quotaMB = user.quotas.storageMB;
const pct = quotaMB > 0 ? Math.round((usedMB / quotaMB) * 1000) / 10 : 0;
const notes = (user.data.brainNotes || []).length;
const lastEvent = user.history[user.history.length - 1];
const sw = (k) => (user.switches[k] ? 'on' : 'off');
const swLabel = (k) => (user.switches[k] ? '开' : '关');

const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>驾驶舱真接一格 · 会员账本真数据</title>
<style>
 body{margin:0;min-height:100vh;display:grid;place-items:center;
  background:radial-gradient(120% 90% at 50% 0%,#1b2a52 0%,#0a1024 55%,#05070f 100%);
  font-family:system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;color:#eaf7ff}
 .cell{width:min(350px,92vw);padding:16px 18px;border-radius:20px;
  background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.22);
  backdrop-filter:blur(14px);box-shadow:0 18px 50px rgba(0,0,0,.45)}
 .tag{font-size:11px;letter-spacing:.08em;color:#7dd3fc}
 h1{font-size:17px;margin:6px 0 2px}
 .sub{font-size:12px;color:#bcd7f5;margin-bottom:12px}
 .row{display:flex;justify-content:space-between;align-items:center;
  padding:8px 0;border-top:1px solid rgba(255,255,255,.12);font-size:14px}
 .bar{height:8px;border-radius:99px;background:rgba(255,255,255,.15);overflow:hidden;margin:4px 0 2px}
 .fill{height:100%;width:${pct}%;border-radius:99px;
  background:linear-gradient(90deg,#38bdf8,#a78bfa)}
 .pill{padding:2px 10px;border-radius:99px;font-size:12px;border:1px solid rgba(255,255,255,.35)}
 .pill.on{color:#6ee7b7;border-color:rgba(52,211,153,.7)}
 .pill.off{color:#fda4af;border-color:rgba(251,113,133,.55)}
 .foot{margin-top:12px;font-size:11px;color:#93b8dd;line-height:1.6}
</style></head><body>
<section class="cell" id="wiredCell"
  data-user="${user.userId}" data-tier="${user.tier}"
  data-storage-used-mb="${usedMB}" data-storage-quota-mb="${quotaMB}"
  data-storage-pct="${pct}" data-charts-quota="${user.quotas.charts}"
  data-matrix-social="${sw('matrix_social')}"
  data-virtual-shop="${sw('virtual_shop')}"
  data-notes-retained="${notes}" data-last-event="${lastEvent.event}">
 <div class="tag">Nexus Prime中心 · 真接一格(本地)</div>
 <h1>会员配额 · 真读执行器账本</h1>
 <div class="sub">用户 ${user.userId} · 当前档位 <b id="tier">${user.tier}</b></div>
 <div class="row"><span>存储配额</span>
   <b id="storageText">${usedMB} / ${quotaMB} MB(${pct}%)</b></div>
 <div class="bar"><div class="fill" id="storageFill"></div></div>
 <div class="row"><span>图表格数配额</span><b id="chartsQuota">${user.quotas.charts} 格</b></div>
 <div class="row"><span>虚拟商店开关</span>
   <span class="pill ${sw('virtual_shop')}" id="virtualShop">${swLabel('virtual_shop')}</span></div>
 <div class="row"><span>矩阵社交开关(保留)</span>
   <span class="pill ${sw('matrix_social')}" id="matrixSocial">${swLabel('matrix_social')}</span></div>
 <div class="row"><span>到期回收后数据保留</span><b id="notesRetained">${notes} 条笔记</b></div>
 <div class="foot">数据源:会员执行器账本 ledger-demo.json(sha256 ${sha(LEDGER).slice(0, 12)}…)<br>
 账本末事件:${lastEvent.event} · 冻结驾驶舱 HTML 未改布局<br>
 只本地真读演示:未联网/未部署/sellable=0,真数未翻。</div>
</section></body></html>
`;
fs.writeFileSync(OUT, html);
const frozenAfter = sha(FROZEN);
console.log(JSON.stringify({
  out: OUT, bytes: Buffer.byteLength(html),
  ledger: LEDGER, ledgerSha256: sha(LEDGER),
  tier: user.tier, usedMB, quotaMB, pct,
  charts: user.quotas.charts,
  virtual_shop: user.switches.virtual_shop,
  matrix_social: user.switches.matrix_social,
  notes, lastEvent: lastEvent.event,
  frozenSha256: frozenAfter, frozenUnchanged: frozenBefore === frozenAfter,
}, null, 1));
if (frozenBefore !== frozenAfter) process.exit(1);
