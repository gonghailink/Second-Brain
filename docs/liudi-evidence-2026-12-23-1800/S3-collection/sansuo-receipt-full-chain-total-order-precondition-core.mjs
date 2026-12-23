// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 真调用上游总对账layers()/reconcile()（十二层每层65封）+投递REGISTRAR；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费不删除不覆盖不真排序执行
// ③输出: 采集回执全链总序前置包——十二层+未钉裁定+关闭核统一DAG谁先谁后、依赖边/关键路径/真前沿/解锁曲线、未钉35封裁定插哪步前才准计入超20、跳层/依赖倒置/关闭抢跑怎样挡、总序齐是否等于已派发/已销账
// ④唯一操作人: liudi-s3（登记席提案）；不自销账不自验收，待指挥官验收；C波三路（登记层James5封）与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真提案0、真派发0、真计入0、完整三锁0/17、登记0/83如实标，总序齐≠已派发≠已计入≠已销账≠下批解锁
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { layers, reconcile, PIN_EDGES, UNPINNED_UNRULED_COUNTED_CAP } from './sansuo-receipt-full-chain-total-reconciliation-precondition-core.mjs';
import { REGISTRAR } from './sansuo-receipt-delivery-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = (s, n = 12) => createHash('sha256').update(s).digest('hex').slice(0, n);
export const ORDER_RATE_CAP = 10; // 提案同席限速，未裁
// 统一总序节点提案：十二层 + 未钉裁定（计入超20前置） + 关闭核（末步）
export const NODES = [
  ...layers().map(l => ({ key: l.key, label: l.label, kind: 'layer' })),
  { key: 'unpinned-ruling', label: '未钉35封钉法裁定', kind: 'ruling' },
  { key: 'close-check', label: '全链关闭核', kind: 'close' },
];
export const NODE_KEYS = NODES.map(n => n.key);
// 依赖边提案（流转序）：台账根->全链->投递->到场->确认；确认计入超20须未钉裁定先行（挂confirmation边表达，提案）；
// 回送/归档在确认后；读面查询->导出->导入->审计->留存；关闭核收尾（留存+审计+归档）。
// 施工实算注：指纹钉链十边是规格版本钉、不是运行依赖（投递规格钉确认指纹，流转却投递->到场->确认，入DAG成环），
// 故钉链不入总序DAG，钉链对版归总对账包，本包只记pinEdges数。
export function buildEdges() {
  const edges = [['ledger', 'fullchain'], ['fullchain', 'delivery'], ['delivery', 'arrival'],
    ['arrival', 'confirmation'], ['unpinned-ruling', 'confirmation'], ['confirmation', 'return'],
    ['return', 'archive'], ['archive', 'query'], ['query', 'export'], ['export', 'import'],
    ['import', 'audit'], ['audit', 'retention'], ['archive', 'retention'],
    ['retention', 'close-check'], ['audit', 'close-check'], ['archive', 'close-check']];
  const seen = new Set(), out = [];
  for (const e of edges) { const k = e.join('>'); if (!seen.has(k)) { seen.add(k); out.push(e); } }
  return out;
}
export function orderMetrics(edges = buildEdges()) {
  const deps = Object.fromEntries(NODE_KEYS.map(k => [k, []]));
  const succ = Object.fromEntries(NODE_KEYS.map(k => [k, []]));
  for (const [a, b] of edges) { deps[b].push(a); succ[a].push(b); }
  const depth = {}, order = [], done = new Set(), topoLayers = [];
  let frontier = NODE_KEYS.filter(k => deps[k].length === 0);
  while (frontier.length) {
    topoLayers.push([...frontier]);
    for (const k of frontier) { depth[k] = topoLayers.length; order.push(k); done.add(k); }
    frontier = NODE_KEYS.filter(k => !done.has(k) && deps[k].every(d => done.has(d)));
  }
  const unlockCurve = []; let acc = 0;
  for (const l of topoLayers) { acc += l.length; unlockCurve.push(acc); }
  return { deps, succ, depth, order, topoLayers, cyclic: NODE_KEYS.filter(k => !done.has(k)),
    criticalPath: topoLayers.length, frontier: topoLayers[0] ?? [], unlockCurve, edgeCount: edges.length };
}
// 总序闸：提案序须为拓扑序（依赖先于本步），跳层/环/重复/未知/关闭抢跑/未钉未裁超报/宣称全挡；只读不改状态
export function orderGate(req = {}, opts = {}) {
  const empty = { valid: false, steps: 0, complete: false, counted: 0, held: 0,
    invalidOrders: [], duplicateOrders: 0, dispatched: 0, closed: 0, nextBatchUnlocked: 0, executable: false };
  const bad = why => ({ ...empty, invalidOrders: [{ why }] });
  if (!req || typeof req !== 'object') return bad('not-object');
  if (['token', 'password', 'secret', 'apiKey'].some(k => k in req)) return bad('credential-key');
  if (req.price != null || req.chargingClaim || req.closedClaim || req.dispatchedClaim || req.commercialClaim) return bad('price-closed-dispatched-or-commercial-claim');
  if (!req.orderRef || !req.proposer || !req.purpose) return bad('order-field-missing');
  if (req.mutate || req.overwrite || req.deleteOriginal) return bad('order-must-not-mutate');
  if (![REGISTRAR, 'commander'].includes(req.proposer)) return bad(req.proposer === 'james' ? 'james-summary-only-order-blocked' : 'proposer-not-allowed');
  if ((req.orderCount ?? 1) > ORDER_RATE_CAP) return bad('rate-cap-exceeded');
  const seq = req.sequence ?? [];
  if (!Array.isArray(seq) || !seq.length) return bad('sequence-empty');
  if (seq.some(k => !NODE_KEYS.includes(k))) return bad('unknown-node');
  if (new Set(seq).size !== seq.length) return bad('duplicate-node');
  const seen = opts.seenOrderRefs || {};
  const sig = sha(JSON.stringify([req.proposer, seq]));
  if (seen[req.orderRef] && seen[req.orderRef] !== sig) return bad('order-ref-reused-for-different-order');
  const duplicateOrders = seen[req.orderRef] ? 1 : 0;
  const claimed0 = req.countedClaim ?? 0;
  if (Number.isInteger(claimed0) && claimed0 > UNPINNED_UNRULED_COUNTED_CAP && !opts.unpinnedRuled && !seq.includes('unpinned-ruling'))
    return { ...empty, duplicateOrders, held: 45, invalidOrders: [{ why: 'unpinned-unruled-counted-over-20-held45' }] };
  const { deps } = orderMetrics();
  const pos = Object.fromEntries(seq.map((k, i) => [k, i]));
  for (const k of seq) for (const d of deps[k]) {
    if (!(d in pos)) return { ...empty, duplicateOrders, invalidOrders: [{ why: `dependency-missing:${d}->${k}` }] };
    if (pos[d] > pos[k]) return { ...empty, duplicateOrders, invalidOrders: [{ why: `dependency-after:${d}->${k}` }] };
  }
  if (seq.includes('close-check') && seq.at(-1) !== 'close-check') return bad('close-check-not-last');
  const claimed = req.countedClaim ?? 0;
  if (!Number.isInteger(claimed) || claimed < 0 || claimed > 65) return bad('counted-claim-invalid');
  if (claimed > UNPINNED_UNRULED_COUNTED_CAP && !opts.unpinnedRuled && !seq.includes('unpinned-ruling'))
    return { ...empty, duplicateOrders, held: 45, invalidOrders: [{ why: 'unpinned-unruled-counted-over-20-held45' }] };
  return { ...empty, valid: true, steps: seq.length, complete: seq.length === NODE_KEYS.length,
    counted: claimed, held: opts.unpinnedRuled || seq.includes('unpinned-ruling') ? 0 : (claimed ? 45 : 0), duplicateOrders };
}
export function scenes() {
  const m = orderMetrics(), full = m.order;
  const req = (proposer, extra = {}) => ({ orderRef: `ORD-${proposer}`, proposer, purpose: 'order', sequence: full, ...extra });
  const pick = x => ({ valid: x.valid, steps: x.steps, complete: x.complete, counted: x.counted, held: x.held,
    invalidOrders: x.invalidOrders.length, why: x.invalidOrders[0]?.why ?? null,
    duplicateOrders: x.duplicateOrders, dispatched: x.dispatched, closed: x.closed, nextBatchUnlocked: x.nextBatchUnlocked });
  const swap = [...full]; const i = swap.indexOf('arrival'), j = swap.indexOf('confirmation');
  [swap[i], swap[j]] = [swap[j], swap[i]];
  return [
    { id: 'no-proposal', ...pick(orderGate({ orderRef: 'x', proposer: REGISTRAR, purpose: 'order', sequence: [] })) },
    { id: 'full-order-valid-not-dispatched', ...pick(orderGate(req(REGISTRAR))) },
    { id: 'frontier-only-valid', ...pick(orderGate(req(REGISTRAR, { sequence: m.frontier }))) },
    { id: 'commander-order-valid', ...pick(orderGate(req('commander'))) },
    { id: 'same-depth-reorder-valid', ...pick(orderGate(req(REGISTRAR, { sequence: [...full].reverse().sort((a, b) => m.depth[a] - m.depth[b]) }))) },
    { id: 'duplicate-idempotent', ...pick(orderGate(req(REGISTRAR), { seenOrderRefs: { [`ORD-${REGISTRAR}`]: sha(JSON.stringify([REGISTRAR, full])) } })) },
    { id: 'unpinned-ruled-counted65-still-closed0', ...pick(orderGate(req(REGISTRAR, { countedClaim: 65 }), { unpinnedRuled: true })) },
    { id: 'skip-layer-blocked', ...pick(orderGate(req(REGISTRAR, { sequence: full.filter(k => k !== 'arrival') }))) },
    { id: 'dependency-after-blocked', ...pick(orderGate(req(REGISTRAR, { sequence: swap }))) },
    { id: 'close-check-early-blocked', ...pick(orderGate(req(REGISTRAR, { sequence: ['close-check', ...full.filter(k => k !== 'close-check')] }))) },
    { id: 'unpinned-missing-overclaim-blocked', ...pick(orderGate(req(REGISTRAR, { sequence: full.filter(k => k !== 'unpinned-ruling'), countedClaim: 65 }))) },
    { id: 'unknown-node-blocked', ...pick(orderGate(req(REGISTRAR, { sequence: [...full, 'bogus'] }))) },
    { id: 'duplicate-node-blocked', ...pick(orderGate(req(REGISTRAR, { sequence: [...full, 'ledger'] }))) },
    { id: 'james-order-blocked', ...pick(orderGate(req('james'))) },
    { id: 'public-blocked', ...pick(orderGate(req('public'))) },
    { id: 'unknown-proposer-blocked', ...pick(orderGate(req('nobody'))) },
    { id: 'purpose-missing', ...pick(orderGate({ ...req(REGISTRAR), purpose: '' })) },
    { id: 'rate-cap-exceeded', ...pick(orderGate(req(REGISTRAR, { orderCount: 11 }))) },
    { id: 'ref-reused-different', ...pick(orderGate(req(REGISTRAR), { seenOrderRefs: { [`ORD-${REGISTRAR}`]: 'deadbeef0000' } })) },
    { id: 'mutate-blocked', ...pick(orderGate(req(REGISTRAR, { mutate: true }))) },
    { id: 'field-missing', ...pick(orderGate({ proposer: REGISTRAR })) },
    { id: 'credential-key', ...pick(orderGate({ ...req(REGISTRAR), token: 'x' })) },
    { id: 'closed-claim', ...pick(orderGate(req(REGISTRAR, { closedClaim: true }))) },
    { id: 'dispatched-claim', ...pick(orderGate(req(REGISTRAR, { dispatchedClaim: true }))) },
  ];
}
export function buildPackage() {
  const ls = layers(), r = reconcile(), m = orderMetrics();
  const specs = ls[11].specs;
  const p = { title: '采集回执全链总序前置包', date: '2026-12-23', operator: 'liudi-s3', organ: 'collection+总线',
    nodes: NODES.map(n => ({ ...n, depth: m.depth[n.key], deps: m.deps[n.key], unlocks: m.succ[n.key],
      specs: n.kind === 'layer' ? ls.find(l => l.key === n.key).count : null })),
    nodeCount: NODES.length, layerCount: ls.length, requiredReceipts: 65, totalSpecs: r.totalSpecs,
    matchedReceipts: r.matchedReceipts, reconciled: r.reconciled, pinEdges: PIN_EDGES.length,
    edges: buildEdges(), edgeCount: m.edgeCount, criticalPath: m.criticalPath, frontier: m.frontier,
    topoLayers: m.topoLayers, unlockCurve: m.unlockCurve, cyclicNodes: m.cyclic, proposedOrder: m.order,
    byLayer: Object.fromEntries(['registration', 'capture', 'lake', 'supply', 'acceptance', 'close', 'card'].map(l => [l, specs.filter(s => s.layer === l).length])),
    rulerSeats: { commander: specs.filter(s => s.rulerSeat === 'commander').length, james: specs.filter(s => s.rulerSeat === 'james').length },
    pinnedToSlip: specs.filter(s => s.pinnedToSlip).length, unpinned: specs.filter(s => !s.pinnedToSlip).length,
    rateCap: ORDER_RATE_CAP, unpinnedUnruledCountedCap: UNPINNED_UNRULED_COUNTED_CAP,
    gates: ['统一总序14节点=十二层+未钉裁定+关闭核，提案序须为拓扑序依赖先于本步（提案）',
      '指纹钉链十边为规格版本钉不入DAG（入则与流转序成环），钉链对版归总对账包',
      '未钉裁定插确认计入超20之前，未裁超报挡显held45（提案）', '关闭核末步，抢跑挡',
      '提案席分级：登记席liudi-s3/指挥官可提案，James只汇总、公开未知席挡（提案）',
      '同席限速10次、重复提案幂等、orderRef异序复用无效（提案）',
      '总序只读不改状态不覆盖不删原件', '总序齐≠已派发≠已计入≠已销账≠下批自动解锁≠已供数'],
    scenes: scenes(), trueProposals: 0, trueDispatched: 0, trueCounted: 0, closed: 0, nextBatchUnlocked: 0, executable: false,
    verdict: 'receipt-full-chain-total-order-precondition-awaiting-ruling', completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, inLake: false, supplied: false, charging: false, price: null,
    registered: false, captured: false, paid: false, executed: false, dispatched: false, deployed: false, accepted: false, cardShown: false, deleted: false, ruling: null,
    nextStep: '待指挥官裁：14节点总序与依赖边16口径、钉链不入DAG口径、未钉裁定插位与关闭核末步口径、提案席分级与限速、登记落点；C波三路与涉钱商用售卖面升James，裁前不弹卡不派发不销账不收费' };
  p.fingerprint = sha(JSON.stringify([p.nodes.map(n => [n.key, n.depth, n.deps]), p.edgeCount]));
  return p;
}
export function validate(p = buildPackage()) {
  const errs = [], fresh = buildPackage();
  if (p.fingerprint !== fresh.fingerprint) errs.push('fingerprint-drift');
  if (p.nodeCount !== 14 || p.layerCount !== 12 || p.requiredReceipts !== 65 || p.totalSpecs !== 780 || !p.reconciled) errs.push('nodes-layers');
  if (p.edgeCount !== 16 || p.pinEdges !== 10 || p.cyclicNodes?.length) errs.push('edges-cyclic');
  if (p.proposedOrder?.length !== 14 || p.proposedOrder.at(-1) !== 'close-check') errs.push('order-last');
  if (!p.frontier?.includes('ledger') || !p.frontier?.includes('unpinned-ruling')) errs.push('frontier');
  if (p.unlockCurve?.at(-1) !== 14 || p.gates?.length !== 8) errs.push('curve-gates');
  if (p.pinnedToSlip !== 30 || p.unpinned !== 35) errs.push('pinned');
  if (p.rulerSeats.commander !== 60 || p.rulerSeats.james !== 5) errs.push('seats');
  for (const n of p.nodes) if (n.kind === 'layer' && n.specs !== 65) errs.push(`layer-specs-${n.key}`);
  const sc = Object.fromEntries((p.scenes || []).map(s => [s.id, s]));
  if (!sc['full-order-valid-not-dispatched']?.valid || sc['full-order-valid-not-dispatched']?.steps !== 14
    || !sc['full-order-valid-not-dispatched']?.complete || sc['full-order-valid-not-dispatched']?.dispatched !== 0) errs.push('scene-full');
  if (!sc['frontier-only-valid']?.valid || !sc['commander-order-valid']?.valid || !sc['same-depth-reorder-valid']?.valid) errs.push('scene-valid');
  if (sc['duplicate-idempotent']?.duplicateOrders !== 1 || !sc['duplicate-idempotent']?.valid) errs.push('scene-duplicate');
  if (sc['unpinned-ruled-counted65-still-closed0']?.counted !== 65 || sc['unpinned-ruled-counted65-still-closed0']?.closed !== 0) errs.push('scene-ruled');
  if (sc['unpinned-missing-overclaim-blocked']?.held !== 45) errs.push('scene-held');
  for (const id of ['no-proposal', 'skip-layer-blocked', 'dependency-after-blocked', 'close-check-early-blocked',
    'unpinned-missing-overclaim-blocked', 'unknown-node-blocked', 'duplicate-node-blocked', 'james-order-blocked',
    'public-blocked', 'unknown-proposer-blocked', 'purpose-missing', 'rate-cap-exceeded', 'ref-reused-different',
    'mutate-blocked', 'field-missing', 'credential-key', 'closed-claim', 'dispatched-claim'])
    if (!sc[id]?.invalidOrders) errs.push(`scene-${id}`);
  if (p.trueProposals !== 0 || p.trueDispatched !== 0 || p.trueCounted !== 0 || p.closed !== 0 || p.nextBatchUnlocked !== 0 || p.executable) errs.push('true-state');
  if (p.completeThreeLocks !== '0/17' || p.registration !== '0/83' || p.price !== null || p.charging || p.accepted || p.dispatched || p.cardShown || p.deleted) errs.push('boundary');
  return errs;
}
export function renderPage(p = buildPackage()) {
  return `# 采集回执全链总序前置包（2026-12-23，未发送）\n\n判定 \`${p.verdict}\`：${p.nodeCount}节点（十二层+未钉裁定+关闭核，每层65封）依赖边${p.edgeCount}、关键路径${p.criticalPath}、真前沿${p.frontier.join('+')}、解锁曲线${p.unlockCurve.join('->')}；钉链${p.pinEdges}边为规格版本钉不入DAG，未钉未裁计入上限20显held45。\n\n真提案0、真派发0、真计入0、三锁0/17、登记0/83、price=null。总序齐≠已派发≠已销账。\n\n${p.nextStep}。不自销账，待指挥官验收。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (['--dispatch', '--register', '--close', '--show-card', '--accept', '--supply', '--capture', '--order', '--delete'].some(f => process.argv.includes(f))) { console.error('拒绝：只读前置包不派发不弹卡不销账不真排序执行'); process.exit(2); }
  const p = buildPackage(), errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-receipt-full-chain-total-order-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-receipt-full-chain-total-order-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ verdict: p.verdict, nodeCount: p.nodeCount, edgeCount: p.edgeCount,
    criticalPath: p.criticalPath, frontier: p.frontier, unlockCurve: p.unlockCurve, proposedOrder: p.proposedOrder,
    scenes: p.scenes, fingerprint: p.fingerprint, errs }, null, 2));
  process.exit(errs.length ? 1 : 0);
}
