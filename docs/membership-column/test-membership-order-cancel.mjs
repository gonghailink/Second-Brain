// CMD032 下一件联测：订单区取消占位单。
// 本人 pending 可取消+审计，重复取消幂等；他人/外部拒且不露存在性；
// 已履约不可取消（不撤权益，退款走 payment_event）。price 恒 null。
import { createBackend } from './membership-backend.mjs';
import { cockpitHtml, createCockpitServer } from './cockpit.mjs';

let pass = 0, fail = 0; const log = [];
const t = (name, cond) => { cond ? pass++ : fail++; log.push(`${cond ? 'PASS' : 'FAIL'} ${name}`); };

const { db, methods } = createBackend();
const admin = { userId: 'admin1', role: 'admin' };
const user = { userId: 'user1', role: 'user' };
const other = { userId: 'user2', role: 'user' };
const ext = { userId: 'ext1', role: 'public' };
const statusOf = (id) => db.prepare('SELECT status FROM membership_orders WHERE id=?').get(id)?.status;

// pending 占位单（mock 骨架链建单）+ column cancellable 标记
const ord = methods.create_order(user, 'data_access', 'month', 'mock', 'idem-cancel-1');
t('mock建pending单', ord.ok && ord.status === 'pending');
const col = methods.column(user);
t('column订单带cancellable标记', col.orders.list.find((o) => o.id === ord.order_id)?.cancellable === true);

// 他人/外部/不存在：同码或外部码，单状态不变
const byOther = methods.cancel_order(other, ord.order_id);
t('他人取消拒不露存在性', byOther.ok === false && byOther.code === 'ORDER_NOT_FOUND'
  && statusOf(ord.order_id) === 'pending');
t('不存在单同码', methods.cancel_order(user, 'no-such-order').code === 'ORDER_NOT_FOUND');
t('外部角色取消拒', methods.cancel_order(ext, ord.order_id).code === 'ORDER_EXTERNAL_FORBIDDEN'
  && statusOf(ord.order_id) === 'pending');

// 本人取消 + 审计 + 幂等
const cancelled = methods.cancel_order(user, ord.order_id);
t('本人取消pending成功', cancelled.ok && cancelled.duplicate === false
  && cancelled.status === 'cancelled' && statusOf(ord.order_id) === 'cancelled');
const audit = methods.audit_log(user);
t('取消留审计', audit.events.some((e) => e.event === 'membership_order_cancelled'
  && e.payload.order_id === ord.order_id));
const again = methods.cancel_order(user, ord.order_id);
t('重复取消幂等', again.ok && again.duplicate === true && again.status === 'cancelled');
t('取消后column不可再取消', methods.column(user).orders.list
  .find((o) => o.id === ord.order_id)?.cancellable === false);
// 取消单不能再被支付履约
t('已取消单不可履约', methods.payment_event(admin, ord.order_id, 'paid').ok === false);

// 已履约单不可取消、权益不被撤
const fulfilled = methods.record_order(admin, 'user1', 'semantic_advanced', 'month', 'fulfilled', 'mock');
const rejFulfilled = methods.cancel_order(user, fulfilled.order_id);
t('已履约取消拒带码', rejFulfilled.ok === false && rejFulfilled.code === 'ORDER_NOT_CANCELLABLE'
  && statusOf(fulfilled.order_id) === 'fulfilled');
t('已履约权益未被撤', methods.can_use(user, 'semantic_advanced').allowed === true);

// 管理员可取消他人 pending（客服面）
const ord2 = methods.create_order(other, 'data_access', 'month', 'mock', 'idem-cancel-2');
t('管理员取消pending成功', methods.cancel_order(admin, ord2.order_id).ok
  && statusOf(ord2.order_id) === 'cancelled');

// 前端面：pending 行才有取消按钮，cancelOrder 调后端 cancel_order
const html = cockpitHtml();
t('前端订单行pending带取消按钮', html.includes('onclick="cancelOrder(this)"')
  && html.includes('o.cancellable') && html.includes('取消订单'));
const fn = html.slice(html.indexOf('async function cancelOrder'), html.indexOf('async function setEnt'));
t('前端cancelOrder调后端', fn.includes("call('cancel_order'") && fn.includes('订单已取消'));

// HTTP 联测：经驾驶舱 call 面取消本人 pending 单
const backend2 = createBackend();
const httpOrd = backend2.methods.create_order(user, 'data_access', 'month', 'mock', 'idem-cancel-http');
const server = createCockpitServer(backend2);
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const httpCancel = (await (await fetch(`${base}/cockpit/api/call`, {
  method: 'POST', headers: { 'x-session-user': 'user1', 'x-session-role': 'user', 'content-type': 'application/json' },
  body: JSON.stringify({ column: 'membership-switch', method: 'cancel_order', args: [httpOrd.order_id] }),
})).json()).result;
t('HTTP取消pending成功', httpCancel.ok && httpCancel.status === 'cancelled' && httpCancel.price === null);
server.close();

console.log(log.join('\n'));
console.log(`PASS ${pass}/${pass + fail}`);
if (fail) process.exitCode = 1;
