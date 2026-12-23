// 套餐回执全链总序前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入全链总对账 layerSpecs()/reconcileLayers()
//        ——十层 delivery/arrival/confirmation/return/archive/
//        query/export/import/audit/retention 每层36封共360份
//        规格（脚本登记12+句式登记12+裁定7+点亮5，裁席全
//        commander，价格1封 James 全链外单独）；四档正本
//        PACKAGE_FOUR_TIERS.md 经 tierChecks 回读核对
//        （CMD20261223061，旧三档作废）；总序仅 SIM-ONLY
//        （真派发0真回执0真总序0）；price=null；不复制各层
//        判定不改上游本体，总序只判13步谁先谁后与依赖边，
//        不派发不计入不销账不解锁
//  输出：统一总序13步（派发+十层+总对账+关闭核）、依赖边
//        17、关键路径13、真前沿仅 dispatch 1步、解锁曲线
//        1->13；归档依赖确认+回送、导入依赖导出+查询、
//        审计依赖导入+查询、留存依赖归档+审计、总对账依赖
//        留存+审计、关闭核殿后（均提案）；总序席分级提案：
//        登记席 liudi-s6 与指挥官全量、James只汇总明细挡、
//        公开/未知挡；用途必填、限速10次提案、夜里/离线
//        挂队、orderRef异参复用挡重复幂等；四档口径核对同
//        总对账包，旧三档宣称整拒；总序闸
//        receiptFullChainTotalOrderGate() 十二闸提案；判定
//        receipt-full-chain-total-order-precondition-
//        awaiting-orders
//  字段：steps[]；edges[]；frontier[]；unlockCurve[]；
//        tiers[]；tierChecks[]；scenarios[]；totals；
//        trueDispatched=0；receiptsOnFile=0；trueOrder=0；
//        counted=0；closed=0；nextBatchUnlocked=0；
//        appendedDrafts=0/15；litDrafts=0/15；
//        pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted=false
//  错误态：order_missing_field:*/orderer_blocked:*/
//        order_detail_blocked:*/order_step_missing:*/
//        order_step_duplicate:*/order_unknown_step:*/
//        order_dependency_inverted:*/order_purpose_missing/
//        order_rate_over_cap/order_ref_reused/
//        order_extra_field:*/tier_unknown:*/
//        tier_calibre_mismatch:*/closed_claim/appended_claim/
//        dispatched_claim/next_batch_unlock_claim/
//        charging_claim/executable_claim/credential_key:*/
//        price_field
//  验收数：verify-package-panel-receipt-full-chain-total-
//        order-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不放行不派发不预告不弹卡
//       不追加本体不点亮不部署不公开不收费不删除不自销账；
//       总序齐≠已派发≠已计入≠已追加≠已点亮≠已销账≠下批
//       解锁≠可收费；总序/依赖边/总序席分级/限速待指挥官裁；
//       价格1封 James 单独，price=null，军师API不外卖。
// 真缺口：十层逐层包各判本层流转、总对账只判十层逐封同一封
// 与钉链不断——回执全链真执行时谁先谁后（派发->投递->到场->
// 确认->回送/归档->查询->导出->导入->审计->留存->总对账->
// 关闭核）、依赖边几条、关键路径多长、真前沿几步、跳步/依赖
// 倒置/关闭抢跑怎样挡、总序齐是否等于已派发/已销账，此前无
// 一处实算；同名件施工前文件0、开关账「套餐回执全链总序」
// 命中0。本包真调用总对账 layerSpecs()/reconcileLayers()
// 聚合建DAG，不复制各层判定、不改上游本体。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { layerSpecs, reconcileLayers, LAYER_NAMES, TIERS, tierChecks }
  from './package-panel-receipt-full-chain-total-reconciliation-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey',
  'api_key', 'credential', 'privateKey', 'accessKey'];
export const ORDER_FIELDS = ['orderer', 'purpose', 'orderRef',
  'scanCount', 'night', 'offline', 'scope', 'order', 'tierClaim'];
export const ORDER_RATE_CAP = 10; // 提案:同席限速10次
export { TIERS, tierChecks };

// 总序13步:派发+十层+总对账+关闭核(提案)
export const STEP_NAMES = ['dispatch', ...LAYER_NAMES,
  'reconciliation', 'close-check'];
// 依赖边 [前,后] 提案17边:归档双依赖确认+回送(已回送历史封
// 才可归档)、导入双依赖导出+查询、审计双依赖导入+查询(与
// 审计钉导入+查询指纹对版)、留存双依赖归档+审计、总对账双
// 依赖留存+审计、关闭核殿后
export const EDGES = [
  ['dispatch', 'delivery'], ['delivery', 'arrival'],
  ['arrival', 'confirmation'], ['confirmation', 'return'],
  ['confirmation', 'archive'], ['return', 'archive'],
  ['archive', 'query'], ['query', 'export'],
  ['export', 'import'], ['query', 'import'],
  ['import', 'audit'], ['query', 'audit'],
  ['archive', 'retention'], ['audit', 'retention'],
  ['retention', 'reconciliation'], ['audit', 'reconciliation'],
  ['reconciliation', 'close-check'],
];

export function steps() {
  const layers = layerSpecs();
  return STEP_NAMES.map((name, i) => {
    const payload = LAYER_NAMES.includes(name) ? layers[name].length
      : name === 'reconciliation' ? 36 : 0;
    const deps = EDGES.filter(([, to]) => to === name).map(([f]) => f);
    return { seq: i + 1, name, deps, payloadSpecs: payload,
      fingerprint: sha(JSON.stringify([name, deps, payload,
        LAYER_NAMES.includes(name)
          ? layers[name].map((r) => r.fingerprint) : []])).slice(0, 12) };
  });
}
export function frontier(completed = []) {
  const done = new Set(completed);
  return STEP_NAMES.filter((n) => !done.has(n) &&
    EDGES.filter(([, to]) => to === n).every(([f]) => done.has(f)));
}
export function criticalPath() {
  const memo = {};
  const depth = (n) => memo[n] ??= 1 + Math.max(0,
    ...EDGES.filter(([, to]) => to === n).map(([f]) => depth(f)));
  return Math.max(...STEP_NAMES.map(depth));
}
export function unlockCurve() {
  const done = []; const curve = [];
  while (done.length < STEP_NAMES.length) {
    const f = frontier(done);
    curve.push(done.length + f.length);
    done.push(...f);
  }
  return curve;
}

export function checkOrder(order) {
  const errors = [];
  if (!Array.isArray(order)) return { errors: ['order_step_missing:all'],
    inverted: 0 };
  for (const n of STEP_NAMES) {
    if (!order.includes(n)) errors.push(`order_step_missing:${n}`);
  }
  const seen = new Set();
  for (const n of order) {
    if (!STEP_NAMES.includes(n)) errors.push(`order_unknown_step:${n}`);
    if (seen.has(n)) errors.push(`order_step_duplicate:${n}`);
    seen.add(n);
  }
  let inverted = 0;
  const pos = Object.fromEntries(order.map((n, i) => [n, i]));
  for (const [from, to] of EDGES) {
    if (pos[from] !== undefined && pos[to] !== undefined &&
      pos[from] > pos[to]) {
      inverted++;
      errors.push(`order_dependency_inverted:${from}->${to}`);
    }
  }
  return { errors: [...new Set(errors)], inverted };
}

const seenRefs = new Map();
export function receiptFullChainTotalOrderGate(rawInput = {}) {
  const input = rawInput || {};
  const errors = [];
  for (const k of Object.keys(input)) {
    if (FORBIDDEN_KEYS.includes(k)) errors.push(`credential_key:${k}`);
    else if (k === 'price') errors.push('price_field');
    else if (['closed', 'accepted'].includes(k) && input[k]) errors.push('closed_claim');
    else if (k === 'appended' && input[k]) errors.push('appended_claim');
    else if (k === 'dispatched' && input[k]) errors.push('dispatched_claim');
    else if (k === 'nextBatchUnlocked' && input[k]) errors.push('next_batch_unlock_claim');
    else if (k === 'charging' && input[k]) errors.push('charging_claim');
    else if (k === 'executable' && input[k]) errors.push('executable_claim');
    else if (!ORDER_FIELDS.includes(k) &&
      !['closed', 'accepted', 'appended', 'dispatched',
        'nextBatchUnlocked', 'charging', 'executable'].includes(k)) {
      errors.push(`order_extra_field:${k}`);
    }
  }
  for (const f of ['orderer', 'purpose', 'orderRef']) {
    if (input[f] === undefined || input[f] === null || input[f] === '') {
      errors.push(f === 'purpose' ? 'order_purpose_missing'
        : `order_missing_field:${f}`);
    }
  }
  const scope = input.scope || 'full';
  if (!['liudi-s6', 'commander', 'james'].includes(input.orderer)) {
    errors.push(`orderer_blocked:${input.orderer}`);
  } else if (input.orderer === 'james' && scope !== 'summary') {
    errors.push('order_detail_blocked:james');
  }
  if ((input.scanCount ?? 1) > ORDER_RATE_CAP) {
    errors.push('order_rate_over_cap');
  }
  if (input.tierClaim) {
    const t = TIERS.find((x) => x.tier === input.tierClaim.tier);
    if (!t) errors.push(`tier_unknown:${input.tierClaim.tier}`);
    else {
      for (const f of ['capacity', 'devices', 'groups']) {
        if (input.tierClaim[f] !== undefined &&
          String(input.tierClaim[f]) !== String(t[f])) {
          errors.push(`tier_calibre_mismatch:${t.tier}.${f}`);
        }
      }
    }
  }
  const order = input.order || STEP_NAMES;
  const chk = checkOrder(order);
  errors.push(...chk.errors);
  const rec = reconcileLayers(layerSpecs());
  if (!rec.reconciled) errors.push('order_upstream_unreconciled');
  const queued = (input.night || input.offline) && errors.length === 0 ? 1 : 0;
  let duplicate = 0;
  const sig = sha(JSON.stringify([input.orderer, input.purpose,
    scope, order]));
  if (input.orderRef && errors.length === 0 && !queued) {
    if (seenRefs.has(input.orderRef)) {
      if (seenRefs.get(input.orderRef) === sig) duplicate = 1;
      else errors.push('order_ref_reused');
    } else seenRefs.set(input.orderRef, sig);
  }
  const valid = errors.length === 0;
  return { valid, queued, duplicate,
    ordered: valid && !queued, inverted: chk.inverted,
    steps: STEP_NAMES.length, edges: EDGES.length,
    frontier: frontier(), counted: 0, closed: 0,
    nextBatchUnlocked: 0, executable: false,
    errors: [...new Set(errors)] };
}

function swap(order, a, b) {
  const o = [...order];
  const ia = o.indexOf(a); const ib = o.indexOf(b);
  o[ia] = b; o[ib] = a;
  return o;
}
function scenarios() {
  const base = { orderer: 'liudi-s6', purpose: 'sim-order',
    scope: 'full' };
  const run = (id, input) => ({ id,
    ...receiptFullChainTotalOrderGate({ ...base,
      orderRef: `SIM-ORD-${id}`, ...input }) });
  const S = STEP_NAMES;
  const out = [];
  out.push(run('full-ordered', {}));
  out.push(run('commander-full', { orderer: 'commander' }));
  out.push(run('james-summary', { orderer: 'james', scope: 'summary' }));
  out.push(run('james-detail-blocked', { orderer: 'james' }));
  out.push(run('public-blocked', { orderer: 'public' }));
  out.push(run('unknown-seat', { orderer: 'nobody' }));
  out.push(run('purpose-missing', { purpose: '' }));
  out.push(run('rate-boundary', { scanCount: 10 }));
  out.push(run('rate-over', { scanCount: 11 }));
  out.push(run('night-queued', { night: true }));
  out.push(run('offline-queued', { offline: true }));
  out.push(run('archive-before-return',
    { order: swap(S, 'return', 'archive') }));
  out.push(run('retention-early',
    { order: swap(S, 'audit', 'retention') }));
  out.push(run('query-before-archive',
    { order: swap(S, 'archive', 'query') }));
  out.push(run('confirmation-before-arrival',
    { order: swap(S, 'arrival', 'confirmation') }));
  out.push(run('delivery-before-dispatch',
    { order: swap(S, 'dispatch', 'delivery') }));
  out.push(run('export-import-inverted',
    { order: swap(S, 'export', 'import') }));
  out.push(run('reconciliation-early',
    { order: swap(S, 'retention', 'reconciliation') }));
  out.push(run('close-check-early',
    { order: swap(S, 'reconciliation', 'close-check') }));
  out.push(run('missing-step', { order: S.slice(0, 12) }));
  out.push(run('duplicate-step', { order: [...S, 'delivery'] }));
  out.push(run('unknown-step', { order: [...S.slice(0, 12), 'vip'] }));
  out.push(run('full-reverse', { order: [...S].reverse() }));
  out.push(run('tier-mid-ok', { tierClaim:
    { tier: 'mid', capacity: '1G', devices: 5, groups: 1 } }));
  out.push(run('tier-old-three-blocked', { tierClaim:
    { tier: 'mid', devices: 10 } }));
  out.push(run('tier-unknown', { tierClaim: { tier: 'vip' } }));
  out.push(run('closed-claim', { closed: true }));
  out.push(run('dispatched-claim', { dispatched: true }));
  out.push(run('charging-claim', { charging: true }));
  out.push(run('credential-key', { token: 'x' }));
  out.push(run('price-field', { price: 1 }));
  const dupInput = { ...base, orderRef: 'SIM-ORD-DUP' };
  receiptFullChainTotalOrderGate(dupInput);
  out.push({ id: 'duplicate-idempotent',
    ...receiptFullChainTotalOrderGate(dupInput) });
  out.push({ id: 'ref-reused',
    ...receiptFullChainTotalOrderGate({ ...dupInput, purpose: 'other' }) });
  return out;
}

let cached = null;
export function buildReceiptFullChainTotalOrder() {
  if (cached) return structuredClone(cached);
  const st = steps();
  const rec = reconcileLayers(layerSpecs());
  const tc = tierChecks();
  const pkg = {
    verdict: 'receipt-full-chain-total-order-precondition-awaiting-orders',
    operator: 'liudi-s6', organ: 'membership+panel',
    steps: st,
    edges: EDGES.map(([from, to]) => ({ from, to })),
    frontier: frontier(), unlockCurve: unlockCurve(),
    tiers: TIERS, tierChecks: tc,
    scenarios: scenarios(),
    totals: { orders: 78, expectedReceipts: 36, zeroExpectedOrders: 42,
      steps: STEP_NAMES.length, edges: EDGES.length,
      criticalPath: criticalPath(), frontierSteps: frontier().length,
      layers: 10, layerSpecs: 360, matched: rec.matched,
      orderFields: ORDER_FIELDS.length, rateCap: ORDER_RATE_CAP,
      tiers: 4, tierChecks: tc.length,
      tierChecksFound: tc.filter((x) => x.found).length },
    fingerprint: sha(JSON.stringify(st.map((s) => s.fingerprint))).slice(0, 12),
    trueDispatched: 0, receiptsOnFile: 0, trueOrder: 0,
    counted: 0, closed: 0, nextBatchUnlocked: 0,
    appendedDrafts: 0, litDrafts: 0, totalDrafts: 15,
    price: null, ruling: null, pending_unique_total: null,
    applied: false, appendedToBody: false, panelLit: false,
    deployed: false, publicOpen: false, charging: false,
    registeredOnBus: false, executed: false, accepted: false,
    appendReady: false, cardShown: false, announced: false,
    scriptWritten: false, registered: false, deleted: false,
    synthetic: true,
  };
  cached = pkg;
  return structuredClone(pkg);
}

export function validateReceiptFullChainTotalOrder(s) {
  const errors = [];
  const bad = (cond, msg) => { if (!cond) errors.push(msg); };
  if (!s || typeof s !== 'object') return { ok: false, errors: ['bad_state'] };
  bad(s.price === null, 'price_not_null');
  for (const f of ['applied', 'appendedToBody', 'panelLit', 'deployed',
    'publicOpen', 'charging', 'registeredOnBus', 'executed', 'accepted',
    'appendReady', 'cardShown', 'announced', 'scriptWritten',
    'registered', 'deleted']) bad(s[f] === false, `${f}_not_false`);
  bad(s.operator === 'liudi-s6' && s.organ === 'membership+panel',
    'operator_organ');
  bad(s.totals?.steps === 13 && s.totals?.edges === 17 &&
    s.totals?.criticalPath === 13 && s.totals?.frontierSteps === 1 &&
    s.totals?.layers === 10 && s.totals?.layerSpecs === 360 &&
    s.totals?.matched === 36 && s.totals?.expectedReceipts === 36 &&
    s.totals?.tiers === 4 &&
    s.totals?.tierChecksFound === s.totals?.tierChecks, 'totals');
  bad(s.steps?.length === 13 &&
    new Set(s.steps.map((x) => x.fingerprint)).size === 13 &&
    s.steps[0].name === 'dispatch' &&
    s.steps[12].name === 'close-check', 'steps');
  bad(JSON.stringify(s.frontier) === JSON.stringify(['dispatch']),
    'frontier');
  bad(s.tiers?.[2]?.devices === 5 && s.tiers?.[2]?.capacity === '1G' &&
    s.tiers?.[3]?.groups === 10 && s.tiers?.[1]?.capacity === '300M',
    'tiers');
  bad(s.trueDispatched === 0 && s.receiptsOnFile === 0 &&
    s.trueOrder === 0 && s.counted === 0 && s.closed === 0 &&
    s.nextBatchUnlocked === 0, 'true_state');
  bad(s.appendedDrafts === 0 && s.litDrafts === 0 &&
    s.totalDrafts === 15, 'drafts');
  bad(s.pending_unique_total === null && s.ruling === null, 'nulls');
  return { ok: errors.length === 0, errors };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = process.argv[2];
  if (['--dispatch', '--register', '--append', '--close',
    '--order'].includes(arg)) {
    console.error('拒绝：只读本地前置闸，不派发不登记不追加不排真序不销账');
    process.exit(2);
  }
  const pkg = buildReceiptFullChainTotalOrder();
  if (arg === '--write') {
    writeFileSync(new URL('package-panel-receipt-full-chain-total-' +
      'order-precondition-status-2026-12-23.json', dir),
      JSON.stringify(pkg, null, 2));
  }
  console.log(JSON.stringify({ verdict: pkg.verdict, totals: pkg.totals,
    fingerprint: pkg.fingerprint, frontier: pkg.frontier,
    unlockCurve: pkg.unlockCurve, counted: pkg.counted,
    closed: pkg.closed, price: pkg.price,
    scenarios: pkg.scenarios.map((s) => [s.id, s.valid, s.ordered,
      s.inverted, s.queued, s.duplicate, s.errors]) }, null, 2));
}
