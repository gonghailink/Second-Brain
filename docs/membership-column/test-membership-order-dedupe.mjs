// CMD034 下一件联测：防重复 pending 占位单。
// 同用户同 SKU 未过期 pending 不重复建单（双击/多端/换周期/换幂等键均返回既有单）；
// 他人/异 SKU 不受影响；取消/过期/超 TTL 僵尸单不挡新单；套餐区与前端同闸提示。
// price 恒 null。
import { createBackend, PENDING_ORDER_TTL_MS } from './membership-backend.mjs';
import { cockpitHtml, createCockpitServer } from './cockpit.mjs';

let pass = 0, fail = 0; const log = [];
const t = (name, cond) => { cond ? pass++ : fail++; log.push(`${cond ? 'PASS' : 'FAIL'} ${name}`); };

const { db, methods } = createBackend();
const admin = { userId: 'admin1', role: 'admin' };
const user = { userId: 'user1', role: 'user' };
const other = { userId: 'user2', role: 'user' };
const countPending = (uid, sku) => db.prepare(
  `SELECT COUNT(*) c FROM membership_orders WHERE user_id=? AND COALESCE(sku,feature_key)=? AND status='pending'`)
  .get(uid, sku).c;

const first = methods.create_order(user, 'data_access', 'month', 'mock', 'idem-dedupe-1');
t('首单建单', first.ok && first.duplicate === false && first.status === 'pending');
const again = methods.create_order(user, 'data_access', 'month', 'mock', 'idem-dedupe-2');
t('换幂等键重复返回既有单', again.ok && again.duplicate === true
  && again.duplicate_reason === 'pending_exists' && again.order_id === first.order_id);
t('重复不落新单', countPending('user1', 'data_access') === 1);
t('防重带码与文案', again.code === 'ORDER_PENDING_EXISTS'
  && again.message === '已有待支付订单，不重复下单' && again.price === null);
t('防重带原单过期时点', again.pending_expires_at === first.pending_expires_at
  && again.pending_expires_at > Date.now());
const diffPeriod = methods.create_order(user, 'data_access', 'year', 'mock', 'idem-dedupe-3');
t('换周期仍防重且回原周期', diffPeriod.duplicate === true
  && diffPeriod.order_id === first.order_id && diffPeriod.period === 'month');
t('异SKU可建单', methods.create_order(user, 'semantic_advanced', 'month', 'mock', 'idem-dedupe-4').ok === true);
t('他人同SKU可建单', methods.create_order(other, 'data_access', 'month', 'mock', 'idem-dedupe-5').ok === true);

// 套餐区同闸：本人 pending 行标 has_pending + 防重码，无单用户不受影响
const row = methods.package_area(user).packages.find((p) => p.sku === 'data_access');
t('套餐区标has_pending', row.has_pending === true && row.pending_order_id === first.order_id
  && row.pending_expires_at === first.pending_expires_at);
t('套餐区防重闸', row.state === 'pending' && row.purchasable === false
  && row.order_block_code === 'ORDER_PENDING_EXISTS');
t('无单用户套餐区无pending', methods.package_area(admin).packages
  .every((p) => p.has_pending === false && p.pending_order_id === null));

// 取消后可重新建单
methods.cancel_order(user, first.order_id);
const reborn = methods.create_order(user, 'data_access', 'month', 'mock', 'idem-dedupe-6');
t('取消后可重新建单', reborn.ok && reborn.duplicate === false && reborn.order_id !== first.order_id);

// 超 TTL 僵尸 pending 不挡新单；扫过期后同样不挡
db.prepare('UPDATE membership_orders SET created_at=created_at-? WHERE id=?')
  .run(PENDING_ORDER_TTL_MS + 1000, reborn.order_id);
const afterStale = methods.create_order(user, 'data_access', 'month', 'mock', 'idem-dedupe-7');
t('超TTL僵尸单不挡新单', afterStale.ok && afterStale.duplicate === false
  && afterStale.order_id !== reborn.order_id);
db.prepare('UPDATE membership_orders SET created_at=created_at-? WHERE id=?')
  .run(PENDING_ORDER_TTL_MS + 1000, afterStale.order_id);
methods.expire_stale_pending_orders(admin);
const afterExpire = methods.create_order(user, 'data_access', 'month', 'mock', 'idem-dedupe-8');
t('过期单不挡新单', afterExpire.ok && afterExpire.duplicate === false);

// 前端面：pending 按钮拦截提示不发请求
const html = cockpitHtml();
t('前端pending拦截', html.includes('已有待支付订单，不重复下单')
  && html.includes('data-pending') && html.includes("btn.dataset.pending==='true'"));

// HTTP 联测：经驾驶舱 call 面重复下单返回既有单
const backend2 = createBackend();
const httpFirst = backend2.methods.create_order(user, 'data_access', 'month', 'mock', 'idem-dedupe-http-1');
const server = createCockpitServer(backend2);
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const httpAgain = (await (await fetch(`${base}/cockpit/api/call`, {
  method: 'POST', headers: { 'x-session-user': 'user1', 'x-session-role': 'user', 'content-type': 'application/json' },
  body: JSON.stringify({ column: 'membership-switch', method: 'create_order', args: ['data_access', 'month', 'mock', 'idem-dedupe-http-2'] }),
})).json()).result;
t('HTTP重复下单返回既有单', httpAgain.ok && httpAgain.duplicate === true
  && httpAgain.order_id === httpFirst.order_id && httpAgain.price === null);
server.close();

console.log(log.join('\n'));
console.log(`PASS ${pass}/${pass + fail}`);
if (fail) process.exitCode = 1;
