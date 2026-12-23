// 会员栏目真数据接线验收：七区全由账表派生，事件入账即时反映，隔离/幂等/禁区。
import { createCockpitServer } from './cockpit.mjs';

const server = createCockpitServer();
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const H = (u, r) => ({ 'x-session-user': u, 'x-session-role': r, 'content-type': 'application/json' });
const call = async (u, r, method, args = []) => {
  const res = await fetch(`${base}/cockpit/api/call`, { method: 'POST', headers: H(u, r),
    body: JSON.stringify({ column: 'membership-switch', method, args }) });
  return (await res.json()).result;
};
let pass = 0, fail = 0; const log = [];
const t = (name, cond) => { cond ? pass++ : fail++; log.push(`${cond ? 'PASS' : 'FAIL'} ${name}`); };

// 初始真账：余额 0 不是演示 970
let col = await call('user1', 'user', 'column');
t('真账标记 demo=false', col.demo === false && col.data_source === 'ledger');
t('钱包初始真余额0', col.wallet.balance_points === 0);
t('渠道未开通明标', col.wallet.recharge_open === false && col.wallet.channels.every((c) => !c.enabled));
t('订单初始空', col.orders.list.length === 0 && col.orders.active_subscriptions === 0);
t('返佣初始0/邀请0', col.referral.balance_points === 0 && col.referral.invitees === 0);
t('数据权限默认聚合关/他人原始不可见', col.data_permission.aggregate_opt_in === false && col.data_permission.other_user_raw === false);

// 钱包事件入账 -> 面板即时反映；幂等重放不重复；超扣拒
t('非admin入账拒', (await call('user1', 'user', 'wallet_event', ['user1', 'recharge', 500, 'evt-1'])).reason === 'admin_only');
const rc = await call('admin1', 'admin', 'wallet_event', ['user1', 'recharge', 500, 'evt-1', 'mock-checkout']);
t('充值入账余额500', rc.ok && rc.balance_points === 500);
t('重放幂等', (await call('admin1', 'admin', 'wallet_event', ['user1', 'recharge', 500, 'evt-1'])).duplicate === true);
t('超扣拒', (await call('admin1', 'admin', 'wallet_event', ['user1', 'charge', -9999, 'evt-2'])).reason === 'insufficient_balance');
col = await call('user1', 'user', 'column');
t('面板钱包=500+流水1笔', col.wallet.balance_points === 500 && col.wallet.recent.length === 1);
t('他人钱包不串', (await call('user2', 'user', 'column')).wallet.balance_points === 0);
t('普通用户看他人栏目拒', (await call('user1', 'user', 'column', ['user2'])).reason === 'cannot_view_other_user');

// 订单履约 -> 权益开关同账亮
const ord = await call('admin1', 'admin', 'record_order', ['user1', 'advanced_charts', 'month', 'fulfilled', 'wallet_points', Date.now() + 30 * 864e5]);
t('订单履约发权益', ord.ok && !!ord.grant_id);
col = await call('user1', 'user', 'column');
t('面板订单1/生效订阅1', col.orders.list.length === 1 && col.orders.active_subscriptions === 1);
t('开关区高级线图亮', col.switches.find((s) => s.feature === 'advanced_charts').allowed === true);
t('我的会员含真grant', col.my_membership.active_grants.some((g) => g.feature_key === 'advanced_charts'));

// 智能体：注册 -> 开关关扣点拒 -> 开通平台算力 -> 扣点入账 -> 面板反映
const ag = await call('user1', 'user', 'register_agent', ['user1', '小助手', ['chart'], 30, 300, 'vault:agent-key-1']);
t('智能体注册', ag.ok && !!ag.agent_id);
t('明文key拒只收vault指针', (await call('user1', 'user', 'register_agent', ['user1', 'x', [], 1, 10, 'sk-plain'])).reason === 'key_ref_must_be_vault_pointer');
t('会员开关关执行拒', (await call('admin1', 'admin', 'agent_execution', ['exec-1', ag.agent_id, 'chart'])).reason === 'membership_switch_off');
await call('admin1', 'admin', 'set_entitlement', ['user1', 'platform_compute', 'grant']);
const ex = await call('admin1', 'admin', 'agent_execution', ['exec-1', ag.agent_id, 'chart']);
t('执行扣30余额470', ex.ok && ex.balance_points === 470);
t('执行重放不重复扣', (await call('admin1', 'admin', 'agent_execution', ['exec-1', ag.agent_id, 'chart'])).duplicate === true);
col = await call('user1', 'user', 'column');
t('面板智能体1/今日扣30', col.agent_wallet.agents.length === 1 && col.agent_wallet.spent_today_points === 30);

// 数据权限落表 -> 面板反映
await call('user1', 'user', 'set_data_permission', ['user1', 'ws1', ['own_workspace_read', 'aggregate_opt_in']]);
col = await call('user1', 'user', 'column');
t('数据权限真落表', col.data_permission.aggregate_opt_in === true && col.data_permission.own_data_export === false);
t('禁区数据权限连admin拒', (await call('admin1', 'admin', 'set_data_permission', ['user1', 'ws1', ['other_user_raw']])).reason === 'FORBIDDEN_SCOPE');

// 返佣绑定+计提 -> 面板反映；自邀拒；绑定不可改
t('自邀拒', (await call('user2', 'user', 'bind_referral', ['user2', 'user2'])).reason === 'self_referral');
t('绑定成功', (await call('user2', 'user', 'bind_referral', ['user2', 'user1', 'code1'])).ok === true);
t('绑定不可改', (await call('admin1', 'admin', 'bind_referral', ['user2', 'admin1'])).ok === false);
const rf = await call('admin1', 'admin', 'referral_event', ['user1', 'user2', 'accrued', 50, 'ref-1', ord.order_id]);
t('返佣计提50', rf.ok && rf.balance_points === 50);
col = await call('user1', 'user', 'column');
t('面板返佣50/邀请1', col.referral.balance_points === 50 && col.referral.invitees === 1);
t('被邀者见绑定人', (await call('user2', 'user', 'column')).referral.bound_inviter === 'user1');
t('price恒null', col.price === null && rc.price === null && ord.price === null);

const html = await (await fetch(`${base}/`)).text();
t('页面无写死演示数', !html.includes('970') && !html.includes('（演示）') && html.includes('真账本'));

server.close();
console.log(log.join('\n'));
console.log(`PASS ${pass}/${pass + fail}`);
if (fail) process.exitCode = 1;
