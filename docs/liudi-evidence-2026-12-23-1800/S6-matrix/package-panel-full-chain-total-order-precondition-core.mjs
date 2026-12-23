// 套餐全链总序前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真调用——追加施工序 STEPS/orderMetrics/buildOrder/
//        validateOrder（48步/47边/关键路径41/卡12）；回执台账
//        总对账 buildLedger/validateLedger（毛52封/去重37封，
//        指挥官36+James价格1）；开卡前置总对账 buildTotal/
//        validateTotal（12场/31封/0/66可合并）；只读聚合建统一
//        DAG，不复制判定不改上游本体；口径 CMD20261223052/053
//        +LIUDI20261223081，price=null
//  输出：全链总序图 NODES 78步（前置4：节稿总对账→缺口处置→
//        追加模拟→开卡合并计划；脚本登记12+句式登记12逐场钉版，
//        句式依赖本场脚本；施工48步原依赖+12卡步各加挂本场句式
//        登记；回执台账关闭核+验收关闭核2）+依赖边88+关键路径
//        47+真前沿8步+逐层解锁曲线+总序闸 totalOrderGate()
//        （完整拓扑序才 valid，同层换序仍 valid；卡步先于双登记/
//        关闭抢跑/波次抢跑/缺步/重复/未知/同信跨步/凭证键/价格/
//        可执行/已追加/已派发/收费宣称全挡逐名）；判定
//        full-chain-total-order-precondition-awaiting-ruling
//        （总序齐≠已派发≠已弹卡≠已追加≠已点亮≠可收费，
//        executable 恒 false）
//  字段：nodes[]；sequence[]；unlockCurve[]；scenarios[]；totals；
//        receiptsOnFile=0；completedSteps=0；appendedDrafts=0/15；
//        litDrafts=0/15；pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted=false
//  错误态：unknown_step:*/duplicate_step:*/missing_step:*/
//        dependency_after:*:needs:*/shared_letter_ref:*:*/
//        credential_key:*/price_not_null/executable_claim/
//        appended_claim/dispatched_claim/charging_claim 逐名
//  验收数：verify-package-panel-full-chain-total-order-
//        precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不预告不弹卡不追加本体
//       不点亮不部署不公开不收费不自销账；总序（双登记插卡步前、
//       关闭核末步）与去重口径为提案待指挥官裁；价格回执1封
//       James 单独不挡追加、不入总序；价格/收款开通升 James，
//       军师API不外卖。
// 真缺口：施工序只排48步、开卡三层只排12场双登记、回执台账只
// 数毛52/去重37封——四面拼成一条全链时谁先谁后、双登记插在
// 哪步之前、关键路径多长、真前沿几步、37封各落哪步、跳步宣称
// 怎样挡，此前无一处实算；同名件施工前文件0、开关账「套餐全链
// 总序」命中0。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STEPS, orderMetrics, buildOrder, validateOrder }
  from './package-panel-append-construction-order-precondition-core.mjs';
import { buildLedger, validateLedger }
  from './package-panel-receipt-ledger-total-reconciliation-core.mjs';
import { buildTotal, validateTotal }
  from './package-panel-card-precondition-total-reconciliation-core.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const sha = (x) => createHash('sha256').update(x).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey',
  'api_key', 'credential', 'privateKey', 'accessKey'];

export const SESSIONS = STEPS.filter((s) => s.cards > 0).map((s) => s.id);

export const NODES = (() => {
  const nodes = [
    { id: 'section-draft-total', layer: 'pre', deps: [] },
    { id: 'append-gap-disposition', layer: 'pre',
      deps: ['section-draft-total'] },
    { id: 'append-simulation-dryrun', layer: 'pre',
      deps: ['append-gap-disposition'] },
    { id: 'card-merge-plan', layer: 'pre',
      deps: ['append-simulation-dryrun'] },
  ];
  for (const s of SESSIONS) {
    nodes.push({ id: `script-registry:${s}`, layer: 'script-registry',
      session: s, deps: ['card-merge-plan'] });
    nodes.push({ id: `announce-registry:${s}`,
      layer: 'announce-registry', session: s,
      deps: [`script-registry:${s}`] });
  }
  for (const s of STEPS) {
    nodes.push({ id: s.id, layer: 'construction', phase: s.phase,
      ...(s.wave ? { wave: s.wave } : {}),
      ...(s.cards > 0 ? { card: true } : {}),
      deps: s.cards > 0 ? [...s.deps, `announce-registry:${s.id}`]
        : [...s.deps] });
  }
  nodes.push({ id: 'receipt-ledger-close-check', layer: 'close',
    deps: ['lighting-wave5-acceptance-close'] });
  nodes.push({ id: 'acceptance-close-check', layer: 'close',
    deps: ['receipt-ledger-close-check'] });
  return nodes;
})();
const BY_ID = new Map(NODES.map((n) => [n.id, n]));

function depth(id, memo = new Map()) {
  if (memo.has(id)) return memo.get(id);
  const n = BY_ID.get(id);
  const d = n.deps.length
    ? 1 + Math.max(...n.deps.map((x) => depth(x, memo))) : 1;
  memo.set(id, d);
  return d;
}

// 总序闸：宣称序须为完整拓扑序（78步全在/无重复/依赖在前）；
// 同层换序仍 valid；跳步/抢跑/缺步/未知/同信跨步/凭证键/价格/
// 可执行/已追加/已派发/收费宣称逐名 invalid。ready 只给序资格。
export function totalOrderGate(rawInput = {}) {
  const input = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const errors = [];
  const list = Array.isArray(input.sequence) ? input.sequence : [];
  const claims = input.claims && typeof input.claims === 'object'
    ? input.claims : {};
  const pos = new Map();
  list.forEach((id, i) => {
    if (typeof id !== 'string' || !BY_ID.has(id)) {
      errors.push(`unknown_step:${id}`);
    } else if (pos.has(id)) errors.push(`duplicate_step:${id}`);
    else pos.set(id, i);
  });
  for (const n of NODES) {
    if (!pos.has(n.id)) errors.push(`missing_step:${n.id}`);
  }
  for (const n of NODES) {
    if (!pos.has(n.id)) continue;
    for (const d of n.deps) {
      if (pos.has(d) && pos.get(d) > pos.get(n.id)) {
        errors.push(`dependency_after:${n.id}:needs:${d}`);
      }
    }
  }
  const refs = claims.letterRefs && typeof claims.letterRefs === 'object'
    ? claims.letterRefs : {};
  const seen = new Map();
  for (const [step, ref] of Object.entries(refs)) {
    if (!BY_ID.has(step)) errors.push(`unknown_step:${step}`);
    else if (seen.has(ref)) {
      errors.push(`shared_letter_ref:${step}:${seen.get(ref)}`);
    } else seen.set(ref, step);
  }
  for (const k of Object.keys(claims)) {
    if (FORBIDDEN_KEYS.includes(k)) errors.push(`credential_key:${k}`);
  }
  if ('price' in claims && claims.price !== null) {
    errors.push('price_not_null');
  }
  if (claims.executable === true) errors.push('executable_claim');
  if (claims.appended === true) errors.push('appended_claim');
  if (claims.dispatched === true) errors.push('dispatched_claim');
  if (claims.charging === true) errors.push('charging_claim');
  const valid = errors.length === 0;
  return { valid, errors, stepCount: valid ? list.length : 0,
    dispatched: 0, closed: 0, executable: false, price: null };
}

const topo = () => [...NODES]
  .sort((a, b) => depth(a.id) - depth(b.id) ||
    a.id.localeCompare(b.id)).map((n) => n.id);

function buildFresh() {
  const order = buildOrder();
  const ledger = buildLedger();
  const cardTotal = buildTotal();
  const validations = [validateOrder(order), validateLedger(ledger),
    validateTotal(cardTotal)];
  const metrics = orderMetrics();
  const seq = topo();
  const swap = [...seq];
  const i1 = swap.indexOf('patch-receipt');
  const i2 = swap.indexOf('style-receipt');
  [swap[i1], swap[i2]] = [swap[i2], swap[i1]];
  const moveBefore = (id, before) => {
    const s = seq.filter((x) => x !== id);
    s.splice(s.indexOf(before), 0, id);
    return s;
  };
  const sim = (id, input) => {
    const g = totalOrderGate(input);
    return { id, simulatedOnly: true, valid: g.valid, errors: g.errors,
      dispatched: 0, closed: 0, executable: false, price: null };
  };
  const scenarios = [
    sim('proposed-total-order', { sequence: seq }),
    sim('same-layer-swap', { sequence: swap }),
    sim('card-before-dual-registry', { sequence: moveBefore(
      'patch-execution', 'announce-registry:patch-execution') }),
    sim('announce-before-script', { sequence: moveBefore(
      'announce-registry:patch-execution',
      'script-registry:patch-execution') }),
    sim('close-check-first', { sequence: moveBefore(
      'acceptance-close-check', 'section-draft-total') }),
    sim('wave5-before-wave1', { sequence: moveBefore(
      'append-wave5-append', 'append-wave1-append') }),
    sim('lighting-before-screenshot', { sequence: moveBefore(
      'lighting-wave1-construction', 'append-wave1-screenshot') }),
    sim('missing-ledger-close', { sequence: seq.filter(
      (x) => x !== 'receipt-ledger-close-check') }),
    sim('duplicate-step', { sequence: [...seq, 'section-draft-total'] }),
    sim('unknown-step', { sequence: [...seq.slice(1), 'wave9-append'] }),
    sim('shared-letter-ref', { sequence: seq, claims: { letterRefs: {
      'patch-execution': 'SIM-ONLY-SHARED',
      'style-execution': 'SIM-ONLY-SHARED' } } }),
    sim('credential-key', { sequence: seq, claims: { token: 'x' } }),
    sim('price-claim', { sequence: seq, claims: { price: 100 } }),
    sim('executable-claim', { sequence: seq,
      claims: { executable: true } }),
    sim('appended-claim', { sequence: seq, claims: { appended: true } }),
    sim('dispatched-claim', { sequence: seq,
      claims: { dispatched: true } }),
    sim('charging-claim', { sequence: seq, claims: { charging: true } }),
  ];
  const layers = {};
  for (const n of NODES) layers[n.layer] = (layers[n.layer] || 0) + 1;
  const byDepth = {};
  for (const n of NODES) {
    byDepth[depth(n.id)] = (byDepth[depth(n.id)] || 0) + 1;
  }
  const unlockCurve = [];
  let acc = 0;
  for (const d of Object.keys(byDepth).map(Number)
    .sort((a, b) => a - b)) {
    acc += byDepth[d];
    unlockCurve.push(acc);
  }
  // 37封去重回执落点：裁定7在施工回执步、脚本12/句式12在登记步、
  // 点亮5在施工点亮回执步，共36封入总序；价格1封 James 单独不入。
  const receiptsInOrder = ledger.totals.rulingReceipts +
    ledger.totals.scriptRegistrations +
    ledger.totals.announceRegistrations +
    ledger.totals.lightingReceipts;
  const totals = {
    nodes: NODES.length, layers,
    edges: NODES.reduce((a, n) => a + n.deps.length, 0),
    criticalPath: Math.max(...NODES.map((n) => depth(n.id))),
    frontier: NODES.filter((n) => n.deps.length === 0).map((n) => n.id),
    sessions: SESSIONS.length,
    constructionSteps: metrics.stepCount,
    constructionEdges: metrics.edges,
    constructionCriticalPath: metrics.criticalPath,
    approvalCards: metrics.approvalCards,
    grossReceipts: ledger.totals.grossReceipts,
    dedupReceipts: ledger.totals.dedupReceipts,
    receiptsInOrder,
    priceReceiptOutsideOrder: ledger.totals.jamesSeparateReceipts,
    cardRequiredReceipts: cardTotal.totals.requiredReceipts,
    mergeablePairs: cardTotal.totals.mergeablePairs,
    upstreamValidatePass: validations.filter((v) => v.ok).length,
    receiptsOnFile: 0, completedSteps: 0, dispatched: 0, closed: 0,
    readyCards: 0, blockedCards: 12,
  };
  return {
    item: 'package-panel-full-chain-total-order-precondition',
    verdict: 'full-chain-total-order-precondition-awaiting-ruling',
    appendReady: false, price: null, synthetic: true,
    applied: false, appendedToBody: false, panelLit: false,
    deployed: false, publicOpen: false, charging: false,
    registeredOnBus: false, executed: false, accepted: false,
    cardShown: false, announced: false, scriptWritten: false,
    registered: false,
    operator: 'liudi-s6', organ: 'membership+panel', ruling: null,
    upstream: {
      construction: { steps: metrics.stepCount, edges: metrics.edges,
        criticalPath: metrics.criticalPath,
        approvalCards: metrics.approvalCards,
        frontier: metrics.frontier },
      ledgerTotals: ledger.totals,
      cardTotals: cardTotal.totals,
      validatePass: totals.upstreamValidatePass,
    },
    nodes: NODES.map((n) => ({ ...n, depth: depth(n.id) })),
    sequence: seq, unlockCurve, scenarios, totals,
    fingerprint: sha(seq.join('|')).slice(0, 12),
    receiptsOnFile: 0, completedSteps: 0, dispatched: 0, closed: 0,
    appendedDrafts: 0, litDrafts: 0, totalDrafts: 15,
    blockers: [
      { name: 'total-order-finalization', ruler: 'commander',
        detail: '双登记插卡步前/关闭核末步总序口径待裁' },
      { name: 'dedup-calibre', ruler: 'commander',
        detail: '毛52/去重37两数并列，去重口径待裁' },
      { name: 'receipts-on-file-zero', ruler: 'commander',
        detail: '指挥官36封真回执在册0，入总序36封' },
      { name: 'price-and-collection', ruler: 'james',
        detail: 'price=null，价格1封 James 单独不挡追加不入总序' },
    ],
    pending_unique_total: null,
  };
}

let cached = null;
export function buildTotalOrder() {
  if (!cached) cached = buildFresh();
  return structuredClone(cached);
}

export function validateTotalOrder(s) {
  const errors = [];
  const bad = (cond, msg) => { if (!cond) errors.push(msg); };
  if (!s || typeof s !== 'object') {
    return { ok: false, errors: ['bad_state'] };
  }
  bad(s.price === null, 'price_not_null');
  for (const f of ['applied', 'appendedToBody', 'panelLit', 'deployed',
    'publicOpen', 'charging', 'registeredOnBus', 'executed', 'accepted',
    'appendReady', 'cardShown', 'announced', 'scriptWritten',
    'registered']) {
    bad(s[f] === false, `${f}_not_false`);
  }
  bad(s.operator === 'liudi-s6', 'bad_operator');
  bad(s.verdict ===
    'full-chain-total-order-precondition-awaiting-ruling', 'bad_verdict');
  bad(s.pending_unique_total === null, 'pending_total_not_null');
  const t = s.totals || {};
  bad(t.nodes === 78 && t.edges === 88 && t.criticalPath === 47,
    'order_shape');
  bad(t.layers?.pre === 4 && t.layers?.['script-registry'] === 12 &&
    t.layers?.['announce-registry'] === 12 &&
    t.layers?.construction === 48 && t.layers?.close === 2, 'layers');
  bad(t.frontier?.length === 8 &&
    t.frontier.includes('section-draft-total') &&
    t.frontier.filter((id) => id.endsWith('-receipt')).length === 7,
    'frontier');
  bad(t.sessions === 12 && t.constructionSteps === 48 &&
    t.constructionEdges === 47 && t.constructionCriticalPath === 41 &&
    t.approvalCards === 12, 'construction_upstream');
  bad(t.grossReceipts === 52 && t.dedupReceipts === 37 &&
    t.receiptsInOrder === 36 && t.priceReceiptOutsideOrder === 1 &&
    t.cardRequiredReceipts === 31 && t.mergeablePairs === 0 &&
    t.upstreamValidatePass === 3, 'ledger_upstream');
  bad(s.unlockCurve?.length === 47 && s.unlockCurve[46] === 78,
    'unlock_curve');
  bad(s.receiptsOnFile === 0 && s.completedSteps === 0 &&
    s.dispatched === 0 && s.closed === 0 &&
    s.appendedDrafts === 0 && s.litDrafts === 0, 'true_state');
  const scen = (id) => (s.scenarios || []).find((x) => x.id === id);
  bad(scen('proposed-total-order')?.valid === true &&
    scen('proposed-total-order')?.dispatched === 0, 'scen_proposed');
  bad(scen('same-layer-swap')?.valid === true, 'scen_swap');
  for (const id of ['card-before-dual-registry', 'announce-before-script',
    'close-check-first', 'wave5-before-wave1',
    'lighting-before-screenshot', 'missing-ledger-close',
    'duplicate-step', 'unknown-step', 'shared-letter-ref',
    'credential-key', 'price-claim', 'executable-claim',
    'appended-claim', 'dispatched-claim', 'charging-claim']) {
    bad(scen(id)?.valid === false && scen(id)?.errors.length > 0,
      `scen_${id}`);
  }
  bad((s.scenarios || []).every((x) => x.executable === false &&
    x.closed === 0 && x.dispatched === 0 && x.price === null),
    'scenarios_flags');
  const fresh = buildTotalOrder();
  for (const k of ['nodes', 'sequence', 'unlockCurve', 'scenarios',
    'totals', 'upstream', 'fingerprint']) {
    bad(JSON.stringify(s[k]) === JSON.stringify(fresh[k]),
      `${k}_drift_from_disk`);
  }
  return { ok: errors.length === 0, errors, price: null,
    accepted: false };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  if (args.some((a) => ['--apply', '--append', '--deploy', '--charge',
    '--publish', '--execute', '--light', '--show-card', '--register',
    '--announce', '--dispatch', '--close'].includes(a))) {
    console.error('refused: full-chain total order precondition only');
    process.exit(2);
  }
  const s = buildTotalOrder();
  const v = validateTotalOrder(s);
  console.log(JSON.stringify({ ok: v.ok, errors: v.errors,
    verdict: s.verdict, totals: s.totals,
    fingerprint: s.fingerprint, price: null }, null, 1));
  if (args.includes('--write')) {
    writeFileSync(join(HERE,
      'package-panel-full-chain-total-order-precondition-' +
      'status-2026-12-23.json'), JSON.stringify(s, null, 1) + '\n');
    writeFileSync(join(HERE,
      'package-panel-full-chain-total-order-precondition-' +
      'page-2026-12-23.md'),
      '# 套餐全链总序前置包（一页，未发送）\n\n' +
      `- 统一总序${s.totals.nodes}步（前置4+脚本登记12+句式登记12` +
      `+施工48+关闭核2）、依赖边${s.totals.edges}、关键路径` +
      `${s.totals.criticalPath}、真前沿${s.totals.frontier.length}步\n` +
      `- 回执毛${s.totals.grossReceipts}封/去重${s.totals.dedupReceipts}` +
      `封，入总序${s.totals.receiptsInOrder}封，价格1封 James 单独` +
      '不挡追加不入总序，price=null\n' +
      '- 真状态：真派发0、真回执0、完成步0、已追加0/15、已点亮0/15\n' +
      '- 判定 full-chain-total-order-precondition-awaiting-ruling，' +
      '总序齐≠已派发≠已追加≠可收费；价格升 James。\n');
  }
  process.exit(v.ok ? 0 : 1);
}
