// 会员栏目接驾驶舱本地验收：真 HTTP 全链 + 多用户隔离 + 开关亮灭。
import { createCockpitServer } from './cockpit.mjs';
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const server = createCockpitServer();
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const H = (u, r) => ({ 'x-session-user': u, 'x-session-role': r, 'content-type': 'application/json' });
const call = async (u, r, method, args = []) => {
  const res = await fetch(`${base}/cockpit/api/call`, { method: 'POST', headers: H(u, r),
    body: JSON.stringify({ column: 'membership-switch', method, args }) });
  return { status: res.status, body: await res.json() };
};
let pass = 0, fail = 0; const log = [];
const t = (name, cond) => { cond ? pass++ : fail++; log.push(`${cond ? 'PASS' : 'FAIL'} ${name}`); };

const html = await (await fetch(`${base}/`)).text();
t('驾驶舱页含会员栏目', html.includes('会员栏目') && html.includes('母体驾驶舱'));
t('7区+管理写面在页', (html.match(/data-section=/g) || []).length === 8);
t('中文默认+语言按钮', html.includes('lang="zh-CN"') && html.includes('English'));
t('钱包/热插拔/价格待定明标', html.includes('970 点') && html.includes('Stripe / USDT') && html.includes('价格待定'));
t('不直连DB不持钥匙', html.includes('面板不直连数据库') && html.includes('面板不持钥匙'));

const noSess = await fetch(`${base}/cockpit/api/panel`);
t('无session拒401', noSess.status === 401);
const panel = await (await fetch(`${base}/cockpit/api/panel`, { headers: H('admin1', 'admin') })).json();
t('20节点契约', panel.nodes.length === 20 && panel.summary.a_bus === 17 && panel.summary.b_isolated === 3);
t('membership-switch节点在列', panel.nodes.some((n) => n.id === 'membership-switch'));

const adminPanel = (await call('admin1', 'admin', 'panel')).body.result;
t('多用户:admin见3用户', adminPanel.users.length === 3 && adminPanel.admin_direct === true);
const userPanel = (await call('user1', 'user', 'panel')).body.result;
t('多用户:user只见自己', userPanel.users.length === 1 && userPanel.users[0].user_id === 'user1');

t('basic免费', (await call('user1', 'user', 'can_use', ['chart_basic'])).body.result.allowed === true);
t('advanced默认关', (await call('user1', 'user', 'can_use', ['matrix_social'])).body.result.allowed === false);
const grant = (await call('admin1', 'admin', 'set_entitlement', ['user1', 'matrix_social', 'grant'])).body.result;
t('admin开通落账', grant.ok === true && !!grant.grant_id);
t('开通后亮', (await call('user1', 'user', 'can_use', ['matrix_social'])).body.result.allowed === true);
t('他人不串', (await call('user2', 'user', 'can_use', ['matrix_social'])).body.result.allowed === false);
const revoke = (await call('admin1', 'admin', 'set_entitlement', ['user1', 'matrix_social', 'revoke'])).body.result;
t('admin关闭落账', revoke.ok === true);
t('关闭后灭', (await call('user1', 'user', 'can_use', ['matrix_social'])).body.result.allowed === false);
t('非admin写面服务端拒', (await call('user1', 'user', 'set_entitlement', ['user1', 'data_sale', 'grant'])).body.result.reason === 'admin_only');
t('禁区连admin拒', (await call('admin1', 'admin', 'can_use', ['user_raw_data'])).body.result.allowed === false);
t('admin直通无会员门', (await call('admin1', 'admin', 'can_use', ['platform_compute'])).body.result.allowed === true);
const audit = (await call('admin1', 'admin', 'audit_log', [10])).body.result;
t('审计账有开通+关闭', audit.events.length >= 2);
t('price=null', adminPanel.price === null && grant.price === null);

server.close();
const result = { pass, fail, total: pass + fail, deployed: 0, price: null, gw_production: '0/20', log };
result.cockpit_sha256 = createHash('sha256').update(readFileSync(new URL('./cockpit.mjs', import.meta.url))).digest('hex');
writeFileSync(new URL('./live-result.json', import.meta.url), JSON.stringify(result, null, 2));
console.log(log.join('\n'));
console.log(`PASS ${pass}/${pass + fail}`);
if (fail) process.exitCode = 1;
