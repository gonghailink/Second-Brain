// 真 HTTP 全链：20节点面板 <- 会员后端 can_use；grant/revoke 后面板即变。
import { createServer, renderPanel20, NODE_GATES } from './panel20-server.mjs';
import { writeFileSync } from 'node:fs';

let pass = 0, fail = 0;
const ok = (name, cond) => { cond ? pass++ : fail++; console.log(`${cond ? 'PASS' : 'FAIL'} ${name}`); };

const server = createServer();
await new Promise((r) => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}`;
const H = (u, role) => ({ 'x-session-user': u, 'x-session-role': role, 'content-type': 'application/json' });
const panel = async (u, role) => (await fetch(`${base}/cockpit/api/panel`, { headers: H(u, role) })).json();
const call = async (u, role, method, args) => (await fetch(`${base}/cockpit/api/call`, {
  method: 'POST', headers: H(u, role),
  body: JSON.stringify({ column: 'membership-switch', method, args }),
})).json();
const state = (p, id) => p.nodes.find((n) => n.id === id)?.state;

// user1 初始：basic 亮、advanced 锁、team 面、call 平台总关
let p = await panel('user1', 'user');
ok('20 nodes', p.nodes.length === 20 && p.summary.modules === 20);
ok('A17 B3', p.summary.a_bus === 17 && p.summary.b_isolated === 3);
ok('ui injected 20/503 0', p.summary.ui_injected === 20 && p.summary.ui_503 === 0);
ok('all gates registered', p.nodes.every((n) => NODE_GATES[n.id]));
ok('chart basic lit', state(p, 'chart') === 'lit');
ok('chart advanced locked', p.nodes.find((n) => n.id === 'chart').advanced.state === 'locked');
ok('brain-article basic lit', state(p, 'brain-article') === 'lit');
ok('matrix locked', state(p, 'matrix-social') === 'locked');
ok('data-sale locked', state(p, 'data-sale') === 'locked');
ok('junshi team_only', state(p, 'junshi') === 'team_only');
ok('call platform_off', state(p, 'call-placeholder') === 'platform_off');
ok('membership embedded', p.membership.panel === 'membership_management' && p.membership.price === null);
ok('summary counts sum 20', p.summary.lit + p.summary.locked + p.summary.team_only + p.summary.platform_off === 20);
const litBefore = p.summary.lit;

// admin grant matrix_social -> user1 面板即亮，user2 不串
let r = await call('admin1', 'admin', 'set_entitlement', ['user1', 'matrix_social', 'grant', null, 100]);
ok('admin grant ok', r.ok && r.result.ok === true);
p = await panel('user1', 'user');
ok('matrix lit after grant', state(p, 'matrix-social') === 'lit' && p.summary.lit === litBefore + 1);
let p2 = await panel('user2', 'user');
ok('user2 matrix still locked', state(p2, 'matrix-social') === 'locked');

// grant advanced_charts -> chart 高级面亮
await call('admin1', 'admin', 'set_entitlement', ['user1', 'advanced_charts', 'grant', null, null]);
p = await panel('user1', 'user');
ok('chart advanced lit after grant', p.nodes.find((n) => n.id === 'chart').advanced.state === 'lit');

// revoke -> 立即锁回，basic 不受影响
await call('admin1', 'admin', 'set_entitlement', ['user1', 'matrix_social', 'revoke', null, null]);
p = await panel('user1', 'user');
ok('matrix locked after revoke', state(p, 'matrix-social') === 'locked');
ok('basic still lit after revoke', state(p, 'chart') === 'lit' && state(p, 'brain-article') === 'lit');

// admin 超集：全亮 except call 平台总关（含管理员）
const pa = await panel('admin1', 'admin');
ok('admin lit 19', pa.summary.lit === 19);
ok('admin call still platform_off', state(pa, 'call-placeholder') === 'platform_off');
ok('admin no locked/team_only', pa.summary.locked === 0 && pa.summary.team_only === 0);

// 非 admin 写面拒；无 session 401
r = await call('user1', 'user', 'set_entitlement', ['user1', 'data_sale', 'grant', null, null]);
ok('member self-grant denied', r.result.ok === false && r.result.reason === 'admin_only');
const noSess = await fetch(`${base}/cockpit/api/panel`);
ok('no session 401', noSess.status === 401);

// HTML 渲染：20 卡 + 状态上屏
const html = renderPanel20(p);
ok('html 20 cards', (html.match(/class="organ /g) || []).length === 20);
ok('html states zh', html.includes('已点亮') && html.includes('未开通') && html.includes('平台总关'));
ok('html fail-closed', renderPanel20(null).includes('fail-closed'));
const page = await (await fetch(`${base}/cockpit/panel.html`, { headers: H('user1', 'user') })).text();
ok('panel.html served zh', page.includes('母体面板') && page.includes('data-id="matrix-social"'));

writeFileSync(new URL('./live-result.json', import.meta.url), JSON.stringify({
  pass: fail === 0, tests: `${pass}/${pass + fail}`,
  user1_summary: p.summary, admin_summary: pa.summary,
  deployed: 0, gw_production: '0/20', price: null,
}, null, 2));
console.log(`\n${pass}/${pass + fail} PASS`);
server.close();
process.exit(fail ? 1 : 0);
