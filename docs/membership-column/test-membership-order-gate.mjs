// CMD030 下一件联测：套餐区下单占位关闸。
// price=null / purchasable=false：前端点击拦截提示不发请求，后端 place_order
// 同闸拒单带原因码且不落单；bundle sellable=0 不露面且下单拒；
// 定价被 schema CHECK 硬闸挡住，定价迁移前 purchasable 恒 false。price 恒 null。
import { createBackend } from './membership-backend.mjs';
import { cockpitHtml, createCockpitServer } from './cockpit.mjs';

let pass = 0, fail = 0; const log = [];
const t = (name, cond) => { cond ? pass++ : fail++; log.push(`${cond ? 'PASS' : 'FAIL'} ${name}`); };

const { db, methods } = createBackend();
const admin = { userId: 'admin1', role: 'admin' };
const user = { userId: 'user1', role: 'user' };
const ext = { userId: 'ext1', role: 'public' };
const orderCount = () => db.prepare('SELECT COUNT(*) c FROM membership_orders').get().c;

// 套餐区字段：未定价行 purchasable=false + 关闸码/文案，bundle 不露面
const area = methods.package_area(user);
t('套餐区只露sellable行bundle不露面', area.ok
  && area.packages.map((p) => p.sku).sort().join(',') === 'data_access,semantic_advanced');
t('未定价行关闸字段齐', area.packages.every((p) => p.price === null && p.purchasable === false
  && p.order_blocked === true && p.order_block_code === 'ORDER_PRICE_PENDING'
  && p.order_block_message === '价格待定，暂不可下单'));

// 后端拒单：原因码 + 不落单（绕过前端直调同样拒）
const before = orderCount();
const rej = methods.place_order(user, 'data_access');
t('未定价下单拒带原因码', rej.ok === false && rej.reason === 'price_null_not_purchasable'
  && rej.code === 'ORDER_PRICE_PENDING' && rej.message === '价格待定，暂不可下单'
  && rej.purchasable === false && rej.price === null);
t('bundle下单拒not_sellable码', (() => { const r = methods.place_order(user, 'bundle_data_semantic');
  return r.ok === false && r.reason === 'sellable_off' && r.code === 'ORDER_NOT_SELLABLE'; })());
t('未知sku拒码', methods.place_order(user, 'nope').code === 'ORDER_UNKNOWN_SKU');
t('外部角色下单拒码', methods.place_order(ext, 'data_access').code === 'ORDER_EXTERNAL_FORBIDDEN');
t('真渠道create_order同码', methods.create_order(user, 'data_access', 'month', 'stripe').code === 'ORDER_PRICE_PENDING');
t('拒单不落单', orderCount() === before);

// 已开通：套餐区 owned + 下单拒 already_owned（不重复下单）
methods.set_entitlement(admin, 'user1', 'data_access', 'grant', Date.now() + 30 * 864e5);
const area2 = methods.package_area(user);
const ownedRow = area2.packages.find((p) => p.sku === 'data_access');
t('已开通行关闸already_owned', ownedRow.owned === true && ownedRow.purchasable === false
  && ownedRow.order_block_code === 'ORDER_ALREADY_OWNED');
t('已开通重复下单拒', methods.place_order(user, 'data_access').code === 'ORDER_ALREADY_OWNED'
  && orderCount() === before);

// 前端面：按钮带 purchasable/block-message，placeOrder 先拦截后才调后端
const html = cockpitHtml();
t('前端套餐卡带下单按钮与关闸数据', html.includes('onclick="placeOrder(this)"')
  && html.includes('data-purchasable=') && html.includes('data-block-message='));
const fn = html.slice(html.indexOf('async function placeOrder'), html.indexOf('async function setEnt'));
t('前端未定价点击拦截提示不发请求', fn.includes("btn.dataset.purchasable!=='true'")
  && fn.includes('价格待定，暂不可下单') && fn.includes('return false')
  && fn.indexOf("purchasable!=='true'") < fn.indexOf("call('place_order'"));

// HTTP 联测：经驾驶舱 call 面直调 place_order 同样拒、套餐区同字段
const server = createCockpitServer(createBackend());
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const callHttp = async (method, args) => (await (await fetch(`${base}/cockpit/api/call`, {
  method: 'POST', headers: { 'x-session-user': 'user1', 'x-session-role': 'user', 'content-type': 'application/json' },
  body: JSON.stringify({ column: 'membership-switch', method, args }),
})).json()).result;
const httpRej = await callHttp('place_order', ['semantic_advanced']);
t('HTTP下单口未定价拒码', httpRej.ok === false && httpRej.code === 'ORDER_PRICE_PENDING');
const httpArea = await callHttp('package_area', []);
t('HTTP套餐区关闸字段', httpArea.packages.every((p) => p.order_blocked === true
  && p.order_block_code === 'ORDER_PRICE_PENDING'));
server.close();

// 定价本身被 schema CHECK(price_cents IS NULL) 硬闸挡住：掌舵人定价前
// 谁也写不进价格，purchasable 恒 false；place_order 定价分支待定价迁移后才通。
let priceWriteBlocked = false;
try { db.prepare(`UPDATE entitlement_catalog SET price_cents=100 WHERE feature_key='semantic_advanced'`).run(); }
catch { priceWriteBlocked = true; }
t('schema硬闸挡定价写入', priceWriteBlocked
  && methods.package_area(user).packages.every((p) => p.price === null));

// 内部 mock 骨架链不受用户下单闸影响（CMD026 既有口径）
const mock = methods.create_order(user, 'semantic_advanced', 'month', 'mock', 'idem-mock-gate');
t('mock骨架链仍可走', mock.ok && mock.status === 'pending');

console.log(log.join('\n'));
console.log(`PASS ${pass}/${pass + fail}`);
if (fail) process.exitCode = 1;
