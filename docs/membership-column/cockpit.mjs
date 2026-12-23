// 面板线：会员栏目接驾驶舱（本地半枝，未部署）。
// 一台本地服务三件合一：
//  1) GET /                 驾驶舱页（侧栏栏目 + 会员栏目 7 区 + 引擎器官 20 节点）
//  2) GET /cockpit/api/panel 20 节点契约（mother-panel/panel-data.json fixture）
//  3) POST /cockpit/api/call 会员后端真落账（panel-membership-fullchain 后端：
//     entitlement 四表 + admin_events 审计，can_use 查 grants）
// 多用户：本地 session 头模拟（admin1/user1/user2 演示切换），admin 见全用户+写面，
// 普通用户只见自己、无写面；生产须换母体真 session + gw capability 票。
// 口径不变：开关归会员系统、总线只验票不设数据开关；基础免费、高级默认关、
// 单项+套餐、price=null 价格待定、支付热插拔（Stripe/USDT）未开通、面板不直连 DB 不持钥匙。
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { createBackend, BASIC, ADVANCED } from './membership-backend.mjs';

const panelData = JSON.parse(readFileSync(new URL('./panel-data.json', import.meta.url), 'utf8'));

const FEATURE_ZH = {
  chart_basic: '基础线图', brain_navigate: '大脑导航',
  advanced_charts: '高级线图', matrix_social: '矩阵社交', data_sale: '数据售卖代理',
  byo_key_ai: '自带 Key 大模型', platform_compute: '平台算力',
  data_access: '数据接入', semantic_advanced: '语义高级',
  bundle_data_semantic: '数据+语义套餐',
};

export function cockpitHtml() {
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<title>母体驾驶舱 · 会员栏目</title>
<style>
body{font-family:system-ui,sans-serif;background:#0b1020;color:#e8ecff;margin:0;display:flex}
aside{width:190px;min-height:100vh;background:#101736;padding:18px 12px;box-sizing:border-box}
aside h2{font-size:17px;margin:0 0 14px}aside a{display:block;color:#aebadd;text-decoration:none;padding:9px 10px;border-radius:9px;margin:4px 0}
aside a.on{background:#24306b;color:#fff}
main{flex:1;padding:20px;max-width:1060px}h1{font-size:22px;margin:0 0 6px}
.sub{color:#93a0c9;font-size:13px;margin-bottom:14px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px}
section{background:#151c36;border:1px solid #2b3766;border-radius:14px;padding:14px}
section h3{margin:0 0 10px;font-size:15px}.row{display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid #232d57;font-size:14px}
.badge{border-radius:20px;padding:1px 10px;font-size:12px}.lit{background:#14532d;color:#86efac}.lock{background:#3f2d12;color:#fcd34d}
button,select,input{background:#24306b;color:#fff;border:1px solid #3b4a8f;border-radius:8px;padding:6px 10px;margin:2px}
.nodes{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}
.node{background:#101736;border:1px solid #2b3766;border-radius:10px;padding:8px;font-size:12px}
.node b{color:#ffd166;float:right}.note{color:#93a0c9;font-size:12px;margin-top:14px}
#msg{color:#86efac;font-size:13px;min-height:18px}
</style></head><body>
<aside><h2>母体驾驶舱</h2>
<a href="#overview">驾驶舱总览</a><a class="on" href="#membership">会员栏目</a>
<a href="#organs">引擎器官（20）</a><a href="#membership">钱包与订单</a>
<p class="note">面板不直连数据库<br>面板不持钥匙<br>总线验票执行</p></aside>
<main>
<h1 id="title">会员栏目</h1>
<div class="sub">基础版（免费）· 高级功能默认关 · 单项/套餐开关归会员系统 · 价格待定（price=null）· 真账本数据/本地半枝未部署</div>
<div>演示用户（多用户切换）：
<select id="user"><option value="admin1|admin">admin1 管理员</option>
<option value="user1|user">user1 普通用户</option><option value="user2|user">user2 普通用户</option></select>
<button id="lang">English</button><span id="msg"></span></div>
<div class="grid" style="margin-top:12px">
<section data-section="my-membership"><h3>我的会员</h3><div id="me">加载中…</div></section>
<section data-section="wallet"><h3>钱包点数</h3><div id="wallet">加载中…</div></section>
<section data-section="switches"><h3>功能开关（单项 / 套餐）</h3><div id="switches">加载中…</div></section>
<section data-section="packages"><h3>套餐区（可售行）</h3><div id="packages">加载中…</div></section>
<section data-section="orders"><h3>订单与订阅</h3><div id="orders">加载中…</div></section>
<section data-section="agent-wallet"><h3>智能体钱包</h3><div id="agentWallet">加载中…</div></section>
<section data-section="data-permission"><h3>数据权限</h3><div id="dataPerm">加载中…</div></section>
<section data-section="referral"><h3>邀请返佣</h3><div id="referral">加载中…</div></section>
<section data-section="admin-write" id="adminWrite"><h3>会员管理（管理员写面）</h3><div id="writeBody">加载中…</div></section>
</div>
<h3 id="organs" style="margin-top:20px">引擎器官 20 · A总线内 17 · B防爆舱 3</h3>
<div class="nodes" id="nodes">加载中…</div>
<p class="note">开关归会员系统，总线只登记能力+验票，不另造数据开关；管理员全功能直通不设会员门；
真支付/定价/部署为保留域，生产 gw 0/20、已部署 0。</p>
</main>
<script>
const FEATURE_ZH=${JSON.stringify(FEATURE_ZH)};
const BASIC=${JSON.stringify(BASIC)}, ADVANCED=${JSON.stringify(ADVANCED)};
let lang='zh';
const $=id=>document.getElementById(id);
function session(){const [u,r]=$('user').value.split('|');return {'x-session-user':u,'x-session-role':r,'content-type':'application/json'};}
async function call(method,args=[]){
  const res=await fetch('/cockpit/api/call',{method:'POST',headers:session(),
    body:JSON.stringify({column:'membership-switch',method,args})});
  const j=await res.json(); if(!j.ok) throw new Error(j.reason||res.status); return j.result;
}
async function refresh(){
  try{
    const p=await call('panel');
    $('me').innerHTML=p.users.map(u=>'<div class="row"><span>'+u.user_id+'（'+u.role+'）</span><span>工作区 '+u.workspaces+'</span></div>').join('')
      +(p.admin_direct?'<div class="row"><span>管理员</span><b>全功能直通</b></div>':'<div class="row"><span>基础版（免费）</span><span class="badge lit">已开通</span></div>');
    let rows='';
    for(const f of [...BASIC,...ADVANCED]){
      const c=await call('can_use',[f]);
      rows+='<div class="row"><span>'+(FEATURE_ZH[f]||f)+'</span><span class="badge '+(c.allowed?'lit':'lock')+'">'
        +(c.allowed?'已开通':'未开通')+'</span></div>';
    }
    $('switches').innerHTML=rows+'<div class="row"><span>高级价格</span><span>待定</span></div>';
    const pkg=await call('package_area');
    $('packages').innerHTML=pkg.packages.length?pkg.packages.map(p=>'<div class="row"><span>'
      +(FEATURE_ZH[p.sku]||p.sku)+(p.kind==='bundle'?'（套餐：'+p.members.map(m=>FEATURE_ZH[m]||m).join('+')+'）':'')
      +'</span><span><span class="badge '+(p.owned?'lit':'lock')+'">'
      +(p.owned?'已开通':(p.purchasable?'可购买':'价格待定'))+'</span>'
      +'<button data-sku="'+p.sku+'" data-purchasable="'+p.purchasable+'" data-owned="'+p.owned
      +'" data-pending="'+!!p.has_pending
      +'" data-block-message="'+(p.order_block_message||'')+'" onclick="placeOrder(this)">'
      +(p.owned?'已开通':(p.has_pending?'已有待支付订单':(p.purchasable?'下单':'价格待定')))+'</button></span></div>').join('')
      :'<div class="row"><span>暂无可售行</span></div>';
    const col=await call('column');
    const badge=(on,txt)=>'<span class="badge '+(on?'lit':'lock')+'">'+txt+'</span>';
    $('wallet').innerHTML='<div class="row"><span>钱包余额（真账本）</span><b>'+col.wallet.balance_points+' 点</b></div>'
      +col.wallet.channels.map(c=>'<div class="row"><span>充值渠道 '+c.name+'</span>'+badge(c.enabled&&c.mode!=='off',c.enabled?c.mode:'未开通')+'</div>').join('')
      +col.wallet.recent.map(r=>'<div class="row"><span>'+r.event+'</span><span>'+r.points+' 点</span></div>').join('');
    $('orders').innerHTML='<div class="row"><span>生效订阅</span><span>'+col.orders.active_subscriptions+'</span></div>'
      +(col.orders.list.length?col.orders.list.map(o=>'<div class="row"><span>'+(FEATURE_ZH[o.feature_key]||o.feature_key)+' · '+o.period+'</span><span>'+o.status+(o.status==='pending'?'（待支付，30分钟未付自动关闭）':'')+(o.cancellable?'<button data-order-id="'+o.id+'" onclick="cancelOrder(this)">取消订单</button>':'')+'</span></div>').join(''):'<div class="row"><span>订单</span><span>暂无（价格待定）</span></div>');
    $('agentWallet').innerHTML='<div class="row"><span>平台算力开关</span>'+badge(col.agent_wallet.switch.allowed,col.agent_wallet.switch.allowed?'已开通':'未开通')+'</div>'
      +'<div class="row"><span>今日扣点</span><span>'+col.agent_wallet.spent_today_points+' 点</span></div>'
      +(col.agent_wallet.agents.length?col.agent_wallet.agents.map(a=>'<div class="row"><span>'+a.name+'</span>'+badge(a.enabled,a.enabled?'启用':'停用')+'</div>').join(''):'<div class="row"><span>智能体</span><span>暂无</span></div>');
    $('dataPerm').innerHTML='<div class="row"><span>本人数据可看</span>'+badge(col.data_permission.own_workspace_read,col.data_permission.own_workspace_read?'开':'关')+'</div>'
      +'<div class="row"><span>本人数据可导出</span>'+badge(col.data_permission.own_data_export,col.data_permission.own_data_export?'开':'关')+'</div>'
      +'<div class="row"><span>脱敏聚合同意</span>'+badge(col.data_permission.aggregate_opt_in,col.data_permission.aggregate_opt_in?'开':'关（默认）')+'</div>'
      +'<div class="row"><span>他人原始数据</span><span>不可见（含管理员）</span></div>';
    $('referral').innerHTML='<div class="row"><span>返佣余额（真账本）</span><b>'+col.referral.balance_points+' 点</b></div>'
      +'<div class="row"><span>邀请人数</span><span>'+col.referral.invitees+'</span></div>'
      +'<div class="row"><span>提现</span><span>人工批准</span></div>';
    if(p.role==='admin'){
      $('writeBody').innerHTML='<select id="tgt">'+p.users.filter(u=>u.role!=='admin').map(u=>'<option>'+u.user_id+'</option>').join('')+'</select>'
        +'<select id="feat">'+ADVANCED.map(f=>'<option value="'+f+'">'+(FEATURE_ZH[f]||f)+'</option>').join('')+'</select>'
        +'<button onclick="setEnt(\\'grant\\')">开通</button><button onclick="setEnt(\\'revoke\\')">关闭</button>'
        +'<div class="note">服务端权威落账+审计，禁区开关不可选</div>';
    } else {
      $('writeBody').innerHTML='<div class="note">仅管理员可用，普通用户无写面</div>';
    }
    const panel=await (await fetch('/cockpit/api/panel',{headers:session()})).json();
    $('nodes').innerHTML=panel.nodes.map(n=>'<div class="node">'+n.id+'<b>'+n.ui+'</b><br>'+n.kind+' · '+n.tier+'</div>').join('');
    $('msg').textContent='已接会员后端真数据';
  }catch(e){ $('msg').textContent='契约失败 fail-closed：'+e.message; }
}
async function placeOrder(btn){
  // 下单占位关闸（前端面）：price=null / purchasable=false 点击即拦截提示，
  // 不发请求；后端 place_order 同闸拒单带原因码，绕过前端也落不了单。
  if(btn.dataset.owned==='true'){ $('msg').textContent='已开通，无需重复下单'; return false; }
  if(btn.dataset.pending==='true'){ $('msg').textContent='已有待支付订单，不重复下单'; return false; }
  if(btn.dataset.purchasable!=='true'){
    $('msg').textContent=btn.dataset.blockMessage||'价格待定，暂不可下单';
    return false;
  }
  const r=await call('place_order',[btn.dataset.sku]);
  $('msg').textContent=r.ok?'已建待支付订单（真收款未开通）':(r.message||('拒绝：'+r.reason));
  if(r.ok) refresh();
  return r.ok;
}
async function cancelOrder(btn){
  const r=await call('cancel_order',[btn.dataset.orderId]);
  $('msg').textContent=r.ok?'订单已取消':(r.message||('拒绝：'+r.reason));
  if(r.ok) refresh();
  return r.ok;
}
async function setEnt(action){
  const r=await call('set_entitlement',[$('tgt').value,$('feat').value,action]);
  $('msg').textContent=r.ok?('已'+(action==='grant'?'开通':'关闭')+'，审计 '+String(r.event_id).slice(0,8)):('拒绝：'+r.reason);
  refresh();
}
$('user').onchange=refresh;
$('lang').onclick=()=>{lang=lang==='zh'?'en':'zh';document.documentElement.lang=lang==='zh'?'zh-CN':'en';
  $('title').textContent=lang==='zh'?'会员栏目':'Membership';$('lang').textContent=lang==='zh'?'English':'中文';};
refresh();
</script></body></html>`;
}

export function createCockpitServer(backend = createBackend()) {
  return http.createServer(async (req, res) => {
    const send = (code, obj, type = 'application/json') => {
      res.writeHead(code, { 'content-type': type });
      res.end(type === 'application/json' ? JSON.stringify(obj) : obj);
    };
    if (req.method === 'GET' && req.url === '/healthz') return send(200, { ok: true, deployed: 0, price: null });
    if (req.method === 'GET' && (req.url === '/' || req.url === '/cockpit'))
      return send(200, cockpitHtml(), 'text/html; charset=utf-8');
    const session = { userId: req.headers['x-session-user'] || '', role: req.headers['x-session-role'] || 'public' };
    if (!session.userId) return send(401, { ok: false, reason: 'no_session' });
    if (req.method === 'GET' && req.url === '/cockpit/api/panel')
      return send(200, { ok: true, summary: panelData.summary, nodes: panelData.nodes,
        panel_direct_db: false, panel_holds_keys: false, deployed: 0, gw_production: '0/20' });
    if (req.method === 'POST' && req.url === '/cockpit/api/call') {
      let raw = ''; for await (const c of req) raw += c;
      let body; try { body = JSON.parse(raw); } catch { return send(400, { ok: false, reason: 'bad_json' }); }
      if (body.column !== 'membership-switch' || !backend.methods[body.method])
        return send(404, { ok: false, reason: 'unknown_method' });
      try { return send(200, { ok: true, result: backend.methods[body.method](session, ...(body.args || [])) }); }
      catch (e) { return send(500, { ok: false, reason: String(e.message || e) }); }
    }
    return send(404, { ok: false, reason: 'not_found' });
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.PORT || 8792);
  createCockpitServer().listen(port, () => console.log(`membership cockpit local on :${port}`));
}
