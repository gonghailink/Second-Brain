// ERP五账样机纯逻辑（S3 liudi-erp-proto-s3-1227）
// 驾驶舱内部专用：订单/会员/收入/成本/工单只读派生聚合。
// 真收入0订阅不垫数（无付费事件=真零并明标，不投影不估算）；price=null、sellable=0。
// 不写钱、不改会员状态、不接总线、不部署。未知账/坏行整单拒绝，缺账标 pending 不冒充零。
export const LEDGERS = ['orders', 'membership', 'revenue', 'cost', 'tickets'];
export const LEDGER_ZH = { orders: '订单账', membership: '会员账', revenue: '收入账', cost: '成本账', tickets: '工单账' };
const INTERNAL_ROLES = new Set(['admin', 'team']);

function isInt(n) { return Number.isInteger(n); }

// 内部专用闸：非内部角色整单拒绝（fail-closed），不回任何账面数字
export function gate(actor) {
  if (!actor || !INTERNAL_ROLES.has(actor.role)) return { ok: false, reason: 'internal_only' };
  return { ok: true };
}

// 只读派生：输入 rows 按账分组，event_id 去重；不修改输入（深拷贝计数）
export function aggregate(rows, actor, config = {}) {
  const g = gate(actor);
  if (!g.ok) return { ok: false, reason: g.reason, price: null, sellable: 0 };
  if (!Array.isArray(rows)) return { ok: false, reason: 'rows_not_array', price: null, sellable: 0 };
  const costBudgetCents = isInt(config.costBudgetCents) ? config.costBudgetCents : null;
  const seen = new Set();
  const out = {};
  for (const k of LEDGERS) out[k] = { ledger: k, zh: LEDGER_ZH[k], state: 'pending', count: null, amount_cents: null, alerts: 0 };
  let duplicates = 0, rejected = 0;
  const present = new Set();
  for (const r of rows) {
    if (!r || !LEDGERS.includes(r.ledger) || !r.event_id) { rejected++; continue; }
    if (seen.has(r.event_id)) { duplicates++; continue; }
    seen.add(r.event_id);
    const o = out[r.ledger];
    if (!present.has(r.ledger)) { present.add(r.ledger); o.state = 'ok'; o.count = 0; o.amount_cents = 0; }
    o.count++;
    if (isInt(r.amount_cents)) o.amount_cents += r.amount_cents;
    if (r.level === 'red' || r.level === 'yellow') o.alerts++;
    if (r.ledger === 'tickets' && r.status === 'open' && isInt(r.age_hours) && r.age_hours >= 48) o.alerts++;
    if (r.ledger === 'orders' && r.status === 'payment_failed') o.alerts++;
  }
  // 收入账真零判定：有账面行但无付费订阅事件 => 真零明标，绝不投影垫数
  const paidSubs = [...seen].filter(id => rows.some(r => r && r.event_id === id && r.ledger === 'revenue' && r.kind === 'subscription_paid')).length;
  const revenue = out.revenue;
  revenue.paid_subscriptions = paidSubs;
  revenue.true_zero = revenue.state === 'ok' && paidSubs === 0 && revenue.amount_cents === 0;
  revenue.label = revenue.state !== 'ok' ? 'pending_no_data' : (revenue.true_zero ? 'true_zero_no_paid_subscriptions' : 'has_paid_revenue');
  // 成本账预算闸：超预算告警（预算走 config 不写死；无预算不判定）
  if (out.cost.state === 'ok' && costBudgetCents !== null && out.cost.amount_cents > costBudgetCents) out.cost.alerts++;
  return {
    ok: true, price: null, sellable: 0, charging: false,
    ledgers: LEDGERS.map(k => out[k]),
    duplicates, rejected,
    read_only: true,
  };
}

// 灯面：pending 灰（不冒充正常）、有告警黄、无告警绿
export function lightFor(row) {
  if (!row || row.state !== 'ok') return 'grey';
  return row.alerts > 0 ? 'yellow' : 'green';
}

function selftest() {
  let pass = 0, fail = 0;
  const t = (name, cond) => { if (cond) pass++; else { fail++; console.log('FAIL', name); } };
  const admin = { role: 'admin' }, team = { role: 'team' }, user = { role: 'user' };
  // 真实现状形状：订阅0、收入真零
  const rows = [
    { ledger: 'orders', event_id: 'o1', amount_cents: 0, status: 'created' },
    { ledger: 'membership', event_id: 'm1', amount_cents: 0 },
    { ledger: 'revenue', event_id: 'r1', amount_cents: 0, kind: 'ledger_open' },
    { ledger: 'cost', event_id: 'c1', amount_cents: 1200 },
    { ledger: 'tickets', event_id: 't1', status: 'open', age_hours: 72 },
  ];
  const frozen = JSON.stringify(rows);
  const a = aggregate(rows, admin, { costBudgetCents: 1000 });
  t('admin ok', a.ok === true);
  t('five ledgers', a.ledgers.length === 5);
  t('revenue true zero', a.ledgers[2].true_zero === true && a.ledgers[2].amount_cents === 0 && a.ledgers[2].paid_subscriptions === 0);
  t('revenue label', a.ledgers[2].label === 'true_zero_no_paid_subscriptions');
  t('price null sellable0', a.price === null && a.sellable === 0 && a.charging === false);
  t('cost over budget alert', a.ledgers[3].alerts === 1 && lightFor(a.ledgers[3]) === 'yellow');
  t('ticket aging alert', a.ledgers[4].alerts === 1);
  t('read only input untouched', JSON.stringify(rows) === frozen);
  t('team ok', aggregate(rows, team).ok === true);
  const denied = aggregate(rows, user);
  t('user denied internal only', denied.ok === false && denied.reason === 'internal_only' && !denied.ledgers);
  t('no actor denied', aggregate(rows, null).ok === false);
  // 缺账 pending 不冒充零
  const partial = aggregate([{ ledger: 'orders', event_id: 'o9', amount_cents: 500 }], admin);
  t('missing ledger pending null', partial.ledgers[2].state === 'pending' && partial.ledgers[2].count === null && lightFor(partial.ledgers[2]) === 'grey');
  t('missing revenue not true zero', partial.ledgers[2].true_zero === false && partial.ledgers[2].label === 'pending_no_data');
  // 去重与坏行
  const dup = aggregate([
    { ledger: 'revenue', event_id: 'r2', amount_cents: 1500, kind: 'subscription_paid' },
    { ledger: 'revenue', event_id: 'r2', amount_cents: 1500, kind: 'subscription_paid' },
    { ledger: 'unknown', event_id: 'x1', amount_cents: 999 },
    { ledger: 'orders', amount_cents: 1 },
  ], admin);
  t('dedup', dup.duplicates === 1 && dup.ledgers[2].amount_cents === 1500 && dup.ledgers[2].paid_subscriptions === 2 - 1);
  t('bad rows rejected', dup.rejected === 2);
  t('paid revenue not true zero', dup.ledgers[2].true_zero === false && dup.ledgers[2].label === 'has_paid_revenue');
  t('rows not array rejected', aggregate(null, admin).ok === false);
  t('payment failed alert', aggregate([{ ledger: 'orders', event_id: 'o7', status: 'payment_failed' }], admin).ledgers[0].alerts === 1);
  t('no budget no cost verdict', aggregate(rows, admin).ledgers[3].alerts === 0);
  console.log(`selftest ok pass=${pass} fail=${fail} ledgers=5 price=null sellable=0`);
  process.exit(fail ? 1 : 0);
}
if (process.argv.includes('--selftest')) selftest();
