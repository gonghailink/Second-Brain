// CMD033 下一件联测：pending 占位单过期自动关闭。
// 超TTL置expired+审计、幂等再扫0；未到期/已履约/已取消不动；
// 非管理员拒扫；过期单不可履约不可取消。price 恒 null。
import { createBackend, PENDING_ORDER_TTL_MS } from './membership-backend.mjs';
import { cockpitHtml, createCockpitServer } from './cockpit.mjs';

let pass = 0, fail = 0; const log = [];
const t = (name, cond) => { cond ? pass++ : fail++; log.push(`${cond ? 'PASS' : 'FAIL'} ${name}`); };

const { db, methods } = createBackend();
const admin = { userId: 'admin1', role: 'admin' };
const user = { userId: 'user1', role: 'user' };
const ext = { userId: 'ext1', role: 'public' };
const statusOf = (id) => db.prepare('SELECT status FROM membership_orders WHERE id=?').get(id)?.status;
const backdate = (id, ms) => db.prepare('UPDATE membership_orders SET created_at=created_at-? WHERE id=?').run(ms, id);

t('TTL为30分钟', PENDING_ORDER_TTL_MS === 30 * 60e3);
const stale = methods.create_order(user, 'data_access', 'month', 'mock', 'idem-expire-1');
t('建单带pending_expires_at', stale.ok && stale.pending_expires_at > Date.now());
const fresh = methods.create_order(user, 'semantic_advanced', 'month', 'mock', 'idem-expire-2');
backdate(stale.order_id, PENDING_ORDER_TTL_MS + 1000);
const colRow = methods.column(user).orders.list.find((o) => o.id === stale.order_id);
t('column标stale_pending', colRow?.stale_pending === true && colRow?.pending_expires_at <= Date.now());
t('column未到期非stale', methods.column(user).orders.list
  .find((o) => o.id === fresh.order_id)?.stale_pending === false);

// 非管理员拒扫，状态不变
t('普通用户拒扫', methods.expire_stale_pending_orders(user).ok === false
  && statusOf(stale.order_id) === 'pending');
t('外部角色拒扫', methods.expire_stale_pending_orders(ext).ok === false
  && statusOf(stale.order_id) === 'pending');
t('非法now拒', methods.expire_stale_pending_orders(admin, -1).reason === 'invalid_now');

// 已履约/已取消的旧单不动
const fulfilled = methods.record_order(admin, 'user1', 'semantic_advanced', 'month', 'fulfilled', 'mock');
backdate(fulfilled.order_id, PENDING_ORDER_TTL_MS + 1000);
const cancelledOrd = methods.create_order(user, 'data_access', 'month', 'mock', 'idem-expire-3');
methods.cancel_order(user, cancelledOrd.order_id);
backdate(cancelledOrd.order_id, PENDING_ORDER_TTL_MS + 1000);

// 管理员扫：只过期超TTL pending
const swept = methods.expire_stale_pending_orders(admin);
t('扫过期1单', swept.ok && swept.expired === 1 && swept.order_ids[0] === stale.order_id
  && statusOf(stale.order_id) === 'expired' && swept.price === null);
t('未到期pending不动', statusOf(fresh.order_id) === 'pending');
t('已履约/已取消不动', statusOf(fulfilled.order_id) === 'fulfilled'
  && statusOf(cancelledOrd.order_id) === 'cancelled'
  && methods.can_use(user, 'semantic_advanced').allowed === true);
const audit = methods.audit_log(admin);
t('过期留审计', audit.events.some((e) => e.event === 'membership_order_expired'
  && e.payload.order_id === stale.order_id));
t('再扫幂等0', methods.expire_stale_pending_orders(admin).expired === 0);
t('过期单不可履约', methods.payment_event(admin, stale.order_id, 'paid').ok === false);
t('过期单不可取消带码', methods.cancel_order(user, stale.order_id).code === 'ORDER_NOT_CANCELLABLE');

// 前端面：pending 行提示自动关闭
const html = cockpitHtml();
t('前端pending提示自动关闭', html.includes('待支付，30分钟未付自动关闭'));

// HTTP 联测：经驾驶舱 call 面管理员扫过期
const backend2 = createBackend();
const httpOrd = backend2.methods.create_order(user, 'data_access', 'month', 'mock', 'idem-expire-http');
backend2.db.prepare('UPDATE membership_orders SET created_at=created_at-? WHERE id=?')
  .run(PENDING_ORDER_TTL_MS + 1000, httpOrd.order_id);
const server = createCockpitServer(backend2);
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const httpSweep = (await (await fetch(`${base}/cockpit/api/call`, {
  method: 'POST', headers: { 'x-session-user': 'admin1', 'x-session-role': 'admin', 'content-type': 'application/json' },
  body: JSON.stringify({ column: 'membership-switch', method: 'expire_stale_pending_orders', args: [] }),
})).json()).result;
t('HTTP扫过期成功', httpSweep.ok && httpSweep.expired === 1 && httpSweep.price === null);
server.close();

console.log(log.join('\n'));
console.log(`PASS ${pass}/${pass + fail}`);
if (fail) process.exitCode = 1;
