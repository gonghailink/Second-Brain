// CMD035 下一件联测：迟到支付回调闸。
// pending 超 TTL 未被过期扫跑到时，迟到 paid 不履约、当场置 expired+审计、
// 不发权益；重复迟到回调幂等拒；未超 TTL 正常履约不受影响；过期后可重下单。
// price 恒 null。
import { createBackend, PENDING_ORDER_TTL_MS } from './membership-backend.mjs';
import { createCockpitServer } from './cockpit.mjs';

let pass = 0, fail = 0; const log = [];
const t = (name, cond) => { cond ? pass++ : fail++; log.push(`${cond ? 'PASS' : 'FAIL'} ${name}`); };

const { db, methods } = createBackend();
const admin = { userId: 'admin1', role: 'admin' };
const user = { userId: 'user1', role: 'user' };
const statusOf = (id) => db.prepare('SELECT status FROM membership_orders WHERE id=?').get(id).status;
const grantsOf = (uid, f) => db.prepare(
  `SELECT COUNT(*) c FROM entitlement_grants WHERE subject_id=? AND feature_key=? AND status='active'`)
  .get(uid, f).c;

// 未超 TTL 正常履约不受影响
const fresh = methods.create_order(user, 'data_access', 'month', 'mock', 'idem-late-1');
const paidFresh = methods.payment_event(admin, fresh.order_id, 'paid', 'pi_late_1', 'evt_late_1');
t('未超TTL正常履约', paidFresh.ok && paidFresh.status === 'fulfilled' && grantsOf('user1', 'data_access') === 1);

// 超 TTL 未扫：迟到 paid 拒履约
const stale = methods.create_order(user, 'semantic_advanced', 'month', 'mock', 'idem-late-2');
db.prepare('UPDATE membership_orders SET created_at=created_at-? WHERE id=?')
  .run(PENDING_ORDER_TTL_MS + 1000, stale.order_id);
const late = methods.payment_event(admin, stale.order_id, 'paid', 'pi_late_2', 'evt_late_2');
t('迟到paid拒履约', late.ok === false && late.reason === 'order_expired' && late.code === 'ORDER_EXPIRED');
t('迟到paid带文案与过期时点', late.message === '订单已过期，迟到支付不履约，请重新下单'
  && late.pending_expires_at <= Date.now() && late.price === null);
t('迟到单当场置expired', statusOf(stale.order_id) === 'expired' && late.status === 'expired');
t('迟到不发权益', grantsOf('user1', 'semantic_advanced') === 0
  && methods.can_use(user, 'semantic_advanced').allowed === false);
const audit = methods.audit_log(admin).events
  .find((e) => e.event === 'membership_order_expired' && e.payload.order_id === stale.order_id);
t('迟到过期留审计', !!audit && audit.payload.late_payment_event === true
  && audit.payload.sku === 'semantic_advanced' && audit.target_user_id === 'user1');

// 重复迟到回调：仍拒、不重复审计、不复活
const lateAgain = methods.payment_event(admin, stale.order_id, 'paid', 'pi_late_2', 'evt_late_2');
t('重复迟到回调仍拒', lateAgain.ok === false && statusOf(stale.order_id) === 'expired');
t('重复迟到不重复审计', methods.audit_log(admin).events
  .filter((e) => e.event === 'membership_order_expired' && e.payload.order_id === stale.order_id).length === 1);
t('过期扫不再重复扫迟到单', methods.expire_stale_pending_orders(admin).order_ids.includes(stale.order_id) === false);

// 边界：恰在 TTL 内（差1秒）仍可履约
const edge = methods.create_order({ userId: 'user2', role: 'user' }, 'semantic_advanced', 'month', 'mock', 'idem-late-3');
db.prepare('UPDATE membership_orders SET created_at=? WHERE id=?')
  .run(Date.now() - PENDING_ORDER_TTL_MS + 1000, edge.order_id);
t('TTL内边界可履约', methods.payment_event(admin, edge.order_id, 'paid', 'pi_late_3', 'evt_late_3').ok === true);

// 迟到过期后可重新下单并正常履约
const reborn = methods.create_order(user, 'semantic_advanced', 'month', 'mock', 'idem-late-4');
t('迟到过期后可重下单', reborn.ok && reborn.duplicate === false && reborn.order_id !== stale.order_id);
t('重下单正常履约', methods.payment_event(admin, reborn.order_id, 'paid', 'pi_late_4', 'evt_late_4').ok === true
  && grantsOf('user1', 'semantic_advanced') === 1);

t('迟到过期单不可退款事件', methods.payment_event(admin, stale.order_id, 'refunded').ok === false
  && statusOf(stale.order_id) === 'expired');
const colOrder = methods.column(user).orders.list.find((o) => o.id === stale.order_id);
t('订单区显expired不可取消', colOrder.status === 'expired' && colOrder.cancellable === false
  && colOrder.pending_expires_at === null);

// 非 admin 迟到事件仍先拒 admin_only，不动单状态
const stale2 = methods.create_order({ userId: 'user2', role: 'user' }, 'data_access', 'month', 'mock', 'idem-late-5');
db.prepare('UPDATE membership_orders SET created_at=created_at-? WHERE id=?')
  .run(PENDING_ORDER_TTL_MS + 1000, stale2.order_id);
t('非admin迟到事件拒且不动单', methods.payment_event(user, stale2.order_id, 'paid').reason === 'admin_only'
  && statusOf(stale2.order_id) === 'pending');

// HTTP 联测：经驾驶舱 call 面迟到 paid 同闸
const backend2 = createBackend();
const httpStale = backend2.methods.create_order(user, 'data_access', 'month', 'mock', 'idem-late-http-1');
backend2.db.prepare('UPDATE membership_orders SET created_at=created_at-? WHERE id=?')
  .run(PENDING_ORDER_TTL_MS + 1000, httpStale.order_id);
const server = createCockpitServer(backend2);
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const httpLate = (await (await fetch(`${base}/cockpit/api/call`, {
  method: 'POST', headers: { 'x-session-user': 'admin1', 'x-session-role': 'admin', 'content-type': 'application/json' },
  body: JSON.stringify({ column: 'membership-switch', method: 'payment_event', args: [httpStale.order_id, 'paid', 'pi_late_http', 'evt_late_http'] }),
})).json()).result;
t('HTTP迟到paid同闸拒', httpLate.ok === false && httpLate.code === 'ORDER_EXPIRED' && httpLate.price === null);
server.close();

console.log(log.join('\n'));
console.log(`PASS ${pass}/${pass + fail}`);
if (fail) process.exitCode = 1;
