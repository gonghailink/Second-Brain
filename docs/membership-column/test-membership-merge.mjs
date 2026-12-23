// 合版验收 CMD025/026：五测（mock回调bundle展开/重复回调幂等/退款立即撤/
// 宽限只读导出算write/sellable=0不可下单）+ 套餐接口外部拒一测。
// price=null 真渠道不可购、0元/mock 只走骨架链，一并验。
import { createBackend, createServer } from './membership-backend.mjs';

let pass = 0, fail = 0; const log = [];
const t = (name, cond) => { cond ? pass++ : fail++; log.push(`${cond ? 'PASS' : 'FAIL'} ${name}`); };

const { db, methods } = createBackend();
const admin = { userId: 'admin1', role: 'admin' };
const user = { userId: 'user1', role: 'user' };
const ext = { userId: 'ext1', role: 'public' };
const exp = Date.now() + 30 * 864e5;

// ⑤ sellable=0 不可下单 + price=null 真渠道不可购 + 未知 sku
t('sellable=0不可下单', methods.create_order(user, 'matrix_social', 'month', 'mock').reason === 'sellable_off');
t('price=null真渠道不可购', methods.create_order(user, 'data_access', 'month', 'stripe').reason === 'price_null_not_purchasable');
t('未知sku拒', methods.create_order(user, 'nope', 'month', 'mock').reason === 'unknown_sku');
t('军师/通话不入catalog', !methods.catalog_list(user).catalog.some((r) => ['strategist', 'call'].includes(r.feature_key)));

// CMD027 Q2：bundle sellable 先改 0 防误售，下单拒；打包售卖后加时再开（此处模拟开售）
t('bundle默认sellable=0不可下单', methods.create_order(user, 'bundle_data_semantic', 'month', 'mock').reason === 'sellable_off');
db.prepare(`UPDATE entitlement_catalog SET sellable=1 WHERE feature_key='bundle_data_semantic'`).run();
// ① mock 下单 bundle -> paid 回调展开两 feature，source=payment、order_ref 落账
const ord = methods.create_order(user, 'bundle_data_semantic', 'month', 'mock', 'idem-1');
t('mock下单bundle pending', ord.ok && ord.status === 'pending' && ord.kind === 'bundle');
t('下单幂等键重放同单', methods.create_order(user, 'bundle_data_semantic', 'month', 'mock', 'idem-1').order_id === ord.order_id);
t('未购开关关', methods.can_use(user, 'data_access').allowed === false);
const paid = methods.payment_event(admin, ord.order_id, 'paid', 'pi_mock_1', 'evt_paid_1', exp, 'cs_mock_1');
t('paid履约展开2件', paid.ok && paid.features.length === 2 && paid.grant_ids.length === 2);
t('展开后两开关亮', methods.can_use(user, 'data_access').allowed && methods.can_use(user, 'semantic_advanced').allowed);
const srcRows = db.prepare(`SELECT source,order_ref FROM entitlement_grants WHERE order_ref=?`).all(ord.order_id);
t('grants source=payment+order_ref', srcRows.length === 2 && srcRows.every((r) => r.source === 'payment'));
// CMD027 Q1：session_id 与 payment_intent 分开存两列
const ordRow = db.prepare(`SELECT provider_order_id,provider_session_id FROM membership_orders WHERE id=?`).get(ord.order_id);
t('provider_session_id与payment_intent分开存', ordRow.provider_order_id === 'pi_mock_1' && ordRow.provider_session_id === 'cs_mock_1');

// ② 重复回调幂等：不重复发权益
const dup = methods.payment_event(admin, ord.order_id, 'paid', 'pi_mock_1', 'evt_paid_1', exp);
t('重复回调幂等', dup.ok && dup.duplicate === true
  && db.prepare(`SELECT COUNT(*) c FROM entitlement_grants WHERE order_ref=?`).get(ord.order_id).c === 2);

// ④ 宽限只读：把到期改到过去、grace_until 仍在未来 -> read 放行、write/导出拒
db.prepare(`UPDATE entitlement_grants SET starts_at=?, expires_at=?, grace_until=? WHERE order_ref=? AND feature_key='data_access'`)
  .run(Date.now() - 31 * 864e5, Date.now() - 1000, Date.now() + 2 * 864e5, ord.order_id);
t('宽限期read放行', methods.can_use(user, 'data_access', 'read').tier === 'grace_read_only');
t('宽限期write/导出拒', methods.can_use(user, 'data_access', 'write').reason === 'grace_read_only');
t('宽限外另一件不受影响', methods.can_use(user, 'semantic_advanced', 'write').allowed === true);

// ③ 退款立即全撤、不进宽限、留审计；重复退款幂等
const refund = methods.payment_event(admin, ord.order_id, 'refunded', 'pi_mock_1', 'evt_refund_1');
t('退款撤销2件', refund.ok && refund.revoked_grants === 2);
t('退款后read也关(不进宽限)', methods.can_use(user, 'data_access', 'read').allowed === false
  && methods.can_use(user, 'semantic_advanced', 'read').allowed === false);
t('退款重复幂等', methods.payment_event(admin, ord.order_id, 'refunded').duplicate === true);
t('退款审计留痕', db.prepare(`SELECT COUNT(*) c FROM entitlement_audit WHERE action='revoked'`).get().c === 2);

// 单项链 + 0元订单同链（手动/试用不另开后门）
const zero = methods.create_order(user, 'semantic_advanced', 'month', 'zero', 'idem-zero');
const zeroPaid = methods.payment_event(admin, zero.order_id, 'paid', null, 'evt_zero', exp);
t('0元订单同链开通单项', zeroPaid.ok && methods.can_use(user, 'semantic_advanced').allowed === true);
t('非admin支付事件拒', methods.payment_event(user, zero.order_id, 'refunded').reason === 'admin_only');

// ⑥ 套餐接口外部拒：方法层 + HTTP 层
t('外部角色catalog拒', methods.catalog_list(ext).reason === 'external_forbidden');
t('外部角色下单拒', methods.create_order(ext, 'data_access', 'month', 'mock').reason === 'external_forbidden');
const server = createServer(createBackend());
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const extRes = await fetch(`${base}/api/membership/catalog`);
t('外部HTTP套餐接口403', extRes.status === 403 && (await extRes.json()).reason === 'external_forbidden');
server.close();

t('price恒null', ord.price === null && paid.price === null && refund.price === null);
console.log(log.join('\n'));
console.log(`PASS ${pass}/${pass + fail}`);
if (fail) process.exitCode = 1;
