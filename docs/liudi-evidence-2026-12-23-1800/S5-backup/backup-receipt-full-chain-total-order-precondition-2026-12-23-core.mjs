// 接口卡五栏：归件=器官backup｜功能=备份回执全链总序前置包(12层回执链统一DAG总序:台账/全链/投递/到场/确认/回送/归档/查询/导出/导入/审计/留存+席位裁定+关闭核,只读本地)｜输入=真调用上游总对账LAYERS钉链+layerSpecs+receiptStates｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不删除、不真登记、不覆盖、不解密、不碰凭证、不弹卡。
// 真缺口:总对账只判12层同一批27封逐封对版、逐层包只判本层流转——12层拼成一条全链时谁先谁后、
// 指纹钉链怎样定依赖边、席位不一致6封裁定插在哪步之前才准计入超12、关键路径多长、真前沿几步、
// 逐层完成解锁曲线、跳层宣称/环宣称/关闭抢跑怎样挡、总序齐是不是就等于已派发/已关闭/四证齐,无一处实算;
// 同名件施工前文件0、开关账「备份回执全链总序」命中0。本包真调用上游LAYERS/layerSpecs聚合建统一DAG,
// 不复制流转判定、不改上游本体。
// 诚实口径:总序齐≠已派发≠已计入≠已归档≠已关闭≠四证齐(仍0/4);executable恒false;
// 席位不一致6封(批3/5)待指挥官裁不擅自合并;证据只记面名不记凭证值。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LAYERS, LAYER_KEYS, layerSpecs } from './backup-receipt-full-chain-total-reconciliation-precondition-2026-12-23-core.mjs';
import { receiptStates } from './backup-receipt-query-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
export const REGISTRAR = 'liudi-s5';
// 统一总序节点提案:12层 + 席位裁定(计入超12前置) + 关闭核(末步)
export const NODES = [
  ...LAYERS.map(l => ({ key: l.key, zh: l.zh, kind: 'layer' })),
  { key: 'seat-ruling', zh: '席位不一致裁定', kind: 'ruling' },
  { key: 'close-check', zh: '全链关闭核', kind: 'close' },
];
export const NODE_KEYS = NODES.map(n => n.key);
// 依赖边提案:台账为根->全链;钉链边(被钉层先于钉层);流转序投递->到场->确认;
// 确认计入超12须席位裁定先行(seat-ruling->confirmation-counted 以 confirmation 节点挂边表达,提案);
// 回送/归档在确认后;读面查询->导出->导入->审计->留存;关闭核收尾(留存+审计+归档)。
export function buildEdges() {
  // 施工实算:钉链边与流转序成环(delivery规格钉confirmation指纹,流转却delivery->arrival->confirmation),
  // 故钉链是规格版本钉、不是运行依赖,不入总序DAG;钉链对版归总对账包,本包只记pinEdges数。
  const edges = [['ledger', 'fullchain']];
  edges.push(['fullchain', 'delivery'], ['delivery', 'arrival'], ['arrival', 'confirmation'],
    ['seat-ruling', 'confirmation'], ['confirmation', 'return'], ['return', 'archive'],
    ['archive', 'query'], ['query', 'export'], ['export', 'import'], ['import', 'audit'],
    ['audit', 'retention'], ['archive', 'retention'],
    ['retention', 'close-check'], ['audit', 'close-check'], ['archive', 'close-check']);
  const seen = new Set(), out = [];
  for (const e of edges) { const k = e.join('>'); if (!seen.has(k)) { seen.add(k); out.push(e); } }
  return out;
}
export function orderMetrics(edges = buildEdges()) {
  const deps = Object.fromEntries(NODE_KEYS.map(k => [k, []]));
  const succ = Object.fromEntries(NODE_KEYS.map(k => [k, []]));
  for (const [a, b] of edges) { deps[b].push(a); succ[a].push(b); }
  const depth = {}, order = [], done = new Set();
  let frontier = NODE_KEYS.filter(k => deps[k].length === 0);
  const layers = [];
  while (frontier.length) {
    layers.push([...frontier]);
    for (const k of frontier) { depth[k] = layers.length; order.push(k); done.add(k); }
    frontier = NODE_KEYS.filter(k => !done.has(k) && deps[k].every(d => done.has(d)));
  }
  const cyclic = NODE_KEYS.filter(k => !done.has(k));
  // 解锁曲线:按拓扑层逐层完成,累计可达节点
  const unlockCurve = []; let acc = 0;
  for (const l of layers) { acc += l.length; unlockCurve.push(acc); }
  return { deps, succ, depth, order, layers, cyclic,
    criticalPath: layers.length, frontier: layers[0] ?? [], unlockCurve,
    edgeCount: edges.length };
}
// 总序闸(干跑投影):提案序须为拓扑序(依赖先于本步),跳层/环/重复/未知/关闭抢跑/宣称全挡。
export function orderGate({ proposals = [], seatRuled = false } = {}) {
  const { deps } = orderMetrics();
  const invalid = [], results = [], seenRef = new Map(), perSeat = {};
  let duplicates = 0;
  for (const e of proposals) {
    const errs = [];
    for (const k of Object.keys(e ?? {})) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('credential-field:' + k);
    if (e?.mutate === true || e?.deleteOriginal === true || e?.overwrite === true) errs.push('order-must-be-readonly');
    if (![REGISTRAR, 'commander', 'james'].includes(e?.proposerSeat)) errs.push(e?.proposerSeat === 'public' ? 'public-order-denied' : 'proposer-seat-unknown');
    if (!e?.purpose || typeof e.purpose !== 'string' || e.purpose.length < 4) errs.push('purpose-required');
    if (!e?.orderRef) errs.push('order-ref-missing');
    const seq = e?.sequence ?? [];
    if (!Array.isArray(seq) || !seq.length) errs.push('sequence-empty');
    for (const k of seq) if (!NODE_KEYS.includes(k)) errs.push('unknown-node:' + k);
    if (new Set(seq).size !== seq.length) errs.push('duplicate-node');
    if (!errs.length) {
      perSeat[e.proposerSeat] = (perSeat[e.proposerSeat] ?? 0) + 1;
      if (perSeat[e.proposerSeat] > 10) errs.push('rate-limit-exceeded'); // 提案同席限速10
    }
    if (!errs.length && seenRef.has(e.orderRef)) {
      if (seenRef.get(e.orderRef) === JSON.stringify(seq)) { duplicates++; continue; }
      errs.push('order-ref-reused-different');
    }
    if (!errs.length) {
      const pos = Object.fromEntries(seq.map((k, i) => [k, i]));
      for (const k of seq) for (const d of deps[k])
        if (!(d in pos)) errs.push(`dependency-missing:${d}->${k}`);
        else if (pos[d] > pos[k]) errs.push(`dependency-after:${d}->${k}`);
      if (seq.includes('close-check') && seq.at(-1) !== 'close-check') errs.push('close-check-not-last');
      if ((e?.countedClaim ?? 0) > 12 && !seatRuled && !seq.includes('seat-ruling')) errs.push('seat-unruled-counted-over-12');
      if (e?.closedClaim === true || e?.fourEvidenceClaim === true || e?.dispatchedClaim === true) errs.push('close-claim-forbidden');
    }
    if (errs.length) { invalid.push({ orderRef: e?.orderRef ?? null, errs: [...new Set(errs)] }); continue; }
    seenRef.set(e.orderRef, JSON.stringify(seq));
    results.push({ orderRef: e.orderRef, proposerSeat: e.proposerSeat, steps: seq.length,
      complete: seq.length === NODE_KEYS.length, dispatched: 0, closed: false, fourEvidence: '0/4' });
  }
  return { results, invalid, duplicates, dispatched: 0, closed: false, deleted: false, executable: false };
}
export async function buildOrder() {
  const specsByLayer = layerSpecs();
  const root = specsByLayer.ledger;
  const m = orderMetrics();
  const full = m.order;
  const swap = [...full]; const i = swap.indexOf('arrival'), j = swap.indexOf('confirmation');
  [swap[i], swap[j]] = [swap[j], swap[i]];
  const mk = (name, proposals, opts = {}) => ({ name, ...orderGate({ proposals, ...opts }) });
  let n = 0;
  const one = (sequence, extra = {}) => [{ orderRef: 'SIM-ONLY-' + (++n), proposerSeat: REGISTRAR, purpose: 'SIM-ONLY-order', sequence, ...extra }];
  const scenes = [
    mk('no-proposal', []),
    mk('full-order-valid-not-dispatched', one(full)),
    mk('frontier-only-valid', one(m.frontier)),
    mk('same-layer-reorder-valid', one([...full].reverse().sort((a, b) => m.depth[a] - m.depth[b]))),
    mk('duplicate-order-idempotent', [...one(full).map(x => ({ ...x, orderRef: 'SIM-ONLY-dup' })), ...one(full).map(x => ({ ...x, orderRef: 'SIM-ONLY-dup' }))]),
    mk('skip-layer-denied', one(full.filter(k => k !== 'arrival'))),
    mk('dependency-after-denied', one(swap)),
    mk('close-check-early-denied', one(['close-check', ...full.filter(k => k !== 'close-check')])),
    mk('seat-ruling-missing-overclaim-denied', one(full.filter(k => k !== 'seat-ruling'), { countedClaim: 27 })),
    mk('seat-ruled-overclaim-valid', one(full, { countedClaim: 27 }), { seatRuled: true }),
    mk('unknown-node-denied', one([...full, 'bogus'])),
    mk('duplicate-node-denied', one([...full, 'ledger'])),
    mk('empty-sequence-denied', one([])),
    mk('public-denied', [{ orderRef: 'SIM-ONLY-pub', proposerSeat: 'public', purpose: 'SIM-ONLY-order', sequence: full }]),
    mk('unknown-seat-denied', [{ orderRef: 'SIM-ONLY-unk', proposerSeat: 'nobody', purpose: 'SIM-ONLY-order', sequence: full }]),
    mk('purpose-missing', [{ orderRef: 'SIM-ONLY-np', proposerSeat: REGISTRAR, sequence: full }]),
    mk('ref-reused-different', [...one(full).map(x => ({ ...x, orderRef: 'SIM-ONLY-reuse' })), ...one(m.frontier).map(x => ({ ...x, orderRef: 'SIM-ONLY-reuse' }))]),
    mk('close-claim-denied', one(full, { closedClaim: true })),
    mk('four-evidence-claim-denied', one(full, { fourEvidenceClaim: true })),
    mk('dispatched-claim-denied', one(full, { dispatchedClaim: true })),
    mk('mutate-denied', one(full, { mutate: true })),
    mk('credential-field-invalid', one(full, { apiToken: 'x' })),
    mk('rate-limit-exceeded', Array.from({ length: 11 }, (_, i) => ({ orderRef: 'SIM-ONLY-rate-' + i, proposerSeat: REGISTRAR, purpose: 'SIM-ONLY-order', sequence: full }))),
  ];
  const nodeRows = NODES.map(nd => ({ key: nd.key, zh: nd.zh, kind: nd.kind,
    depth: m.depth[nd.key], deps: m.deps[nd.key], unlocks: m.succ[nd.key],
    specs: nd.kind === 'layer' ? specsByLayer[nd.key].length : null }));
  const d = {
    organ: 'backup', operator: REGISTRAR, nodes: nodeRows, nodeCount: NODES.length,
    layerCount: LAYER_KEYS.length, totalReceipts: root.length,
    batchSizes: Object.fromEntries([...new Set(root.map(s => s.dispatchBatch))].sort((a, b) => a - b).map(b => [b, root.filter(s => s.dispatchBatch === b).length])),
    commanderReceipts: root.filter(s => s.rulerSeat === 'commander').length,
    jamesReceipts: root.filter(s => s.rulerSeat === 'james').length,
    seatMismatchReceipts: root.filter(s => !s.seatConsistent).length,
    seatMismatchBatches: [...new Set(root.filter(s => !s.seatConsistent).map(s => s.dispatchBatch))].sort(),
    edges: buildEdges(), edgeCount: m.edgeCount, pinEdges: LAYERS.reduce((a, l) => a + l.pins.length, 0), criticalPath: m.criticalPath,
    frontier: m.frontier, topoLayers: m.layers, unlockCurve: m.unlockCurve,
    cyclicNodes: m.cyclic, proposedOrder: full,
    upstreamCountedNow: receiptStates({}).gate.counted,
    scenes, trueProposals: 0, trueDispatched: 0, trueCounted: 0, fourEvidence: '0/4',
    judgement: 'receipt-full-chain-total-order-precondition-awaiting-ruling',
    boundary: '总序齐≠已派发≠已计入≠已归档≠已关闭≠四证齐(仍0/4);12层+席位裁定+关闭核统一DAG,依赖边由流转序提案合成(钉链11边为规格版本钉不入DAG,入则与流转序成环实算已证),席位裁定插确认计入超12之前,关闭核末步,跳层/依赖倒置/关闭抢跑/宣称全挡,席位不一致6封(批3/5)待指挥官裁不擅自合并,登记席提案裁席复核公开挡,同席限速10次提案',
    executed: false, dispatched: false, registered: false, cardShown: false, remoteWritten: false,
    decrypted: false, mounted: false, workflowModified: false, credentialTouched: false,
    deployed: false, accepted: false, closed: false, sent: false, deleted: false, ruling: null,
  };
  d.fingerprint = sha(JSON.stringify([nodeRows.map(x => [x.key, x.depth, x.deps]), d.edgeCount])).slice(0, 12);
  return d;
}
export function validateOrder(d) {
  const errs = [];
  if (d.nodeCount !== 14 || d.layerCount !== 12 || d.totalReceipts !== 27) errs.push('节点/层/封数漂移');
  if (d.commanderReceipts !== 19 || d.jamesReceipts !== 8) errs.push('裁席漂移');
  if (JSON.stringify(d.batchSizes) !== JSON.stringify({ 1: 4, 2: 2, 3: 9, 4: 3, 5: 3, 7: 5, 8: 1 })) errs.push('批封数漂移');
  if (d.seatMismatchReceipts !== 6 || d.seatMismatchBatches.join(',') !== '3,5') errs.push('席位不一致漂移');
  if (d.cyclicNodes.length) errs.push('总序有环:' + d.cyclicNodes.join(','));
  if (d.proposedOrder.length !== 14 || d.proposedOrder.at(-1) !== 'close-check') errs.push('总序末步漂移');
  if (!d.frontier.includes('ledger') || !d.frontier.includes('seat-ruling')) errs.push('真前沿漂移:' + d.frontier.join(','));
  if (d.unlockCurve.at(-1) !== 14) errs.push('解锁曲线漂移');
  for (const nd of d.nodes) if (nd.kind === 'layer' && nd.specs !== 27) errs.push('层规格漂移:' + nd.key);
  if (d.upstreamCountedNow !== 0) errs.push('上游真计入漂移');
  const sc = Object.fromEntries(d.scenes.map(s => [s.name, s]));
  if (sc['no-proposal']?.results.length !== 0) errs.push('基础场景漂移');
  const full = sc['full-order-valid-not-dispatched'];
  if (full?.results[0]?.steps !== 14 || full?.results[0]?.complete !== true || full?.dispatched !== 0 || full?.closed !== false) errs.push('全序漂移');
  if (sc['duplicate-order-idempotent']?.results.length !== 1 || sc['duplicate-order-idempotent']?.duplicates !== 1) errs.push('重复总序双记');
  if (sc['rate-limit-exceeded']?.results.length !== 10 || !sc['rate-limit-exceeded']?.invalid.length) errs.push('限速漂移');
  for (const nm of ['skip-layer-denied', 'dependency-after-denied', 'close-check-early-denied',
    'seat-ruling-missing-overclaim-denied', 'unknown-node-denied', 'duplicate-node-denied',
    'empty-sequence-denied', 'public-denied', 'unknown-seat-denied', 'purpose-missing',
    'ref-reused-different', 'close-claim-denied', 'four-evidence-claim-denied',
    'dispatched-claim-denied', 'mutate-denied', 'credential-field-invalid'])
    if (!sc[nm]?.invalid?.length) errs.push(nm + '未挡');
  if (d.trueProposals || d.trueDispatched || d.trueCounted || d.fourEvidence !== '0/4') errs.push('真数漂移');
  for (const k of ['executed', 'dispatched', 'registered', 'cardShown', 'accepted', 'closed', 'sent', 'deleted'])
    if (d[k] !== false) errs.push(`${k}须false`);
  if (d.ruling !== null) errs.push('ruling须null');
  return errs;
}
export function renderPage(d) {
  return `# 备份回执全链总序前置包(2026-12-23,未发送)\n\n判定 ${d.judgement};${d.nodeCount}节点(12层+席位裁定+关闭核,每层${d.totalReceipts}封,批封数${JSON.stringify(d.batchSizes)},指挥官${d.commanderReceipts}/James${d.jamesReceipts})依赖边${d.edgeCount}、关键路径${d.criticalPath}、真前沿${d.frontier.join('+')}、解锁曲线${d.unlockCurve.join('->')},真提案0、真派发0、席位不一致${d.seatMismatchReceipts}封(批${d.seatMismatchBatches.join('/')})待裁、四证0/4。\n\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--execute', '--dispatch', '--register', '--show-card', '--close', '--send', '--ack', '--deliver', '--return', '--archive', '--delete', '--query', '--export', '--import', '--audit', '--retain', '--purge', '--reconcile', '--order'].includes(x))) {
    console.error('拒绝:回执全链总序前置包只读本地不派发不真写'); process.exit(2);
  }
  const d = await buildOrder();
  const errs = validateOrder(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-full-chain-total-order-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2) + '\n');
    writeFileSync(join(HERE, 'backup-receipt-full-chain-total-order-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ judgement: d.judgement, nodeCount: d.nodeCount, edgeCount: d.edgeCount,
    criticalPath: d.criticalPath, frontier: d.frontier, unlockCurve: d.unlockCurve,
    proposedOrder: d.proposedOrder,
    scenes: d.scenes.map(s => `${s.name}:results${s.results.length}/invalid${s.invalid.length}`),
    fourEvidence: d.fourEvidence, fingerprint: d.fingerprint, validateErrs: errs }, null, 2));
  process.exit(1); // 四证0/4报警态
}
