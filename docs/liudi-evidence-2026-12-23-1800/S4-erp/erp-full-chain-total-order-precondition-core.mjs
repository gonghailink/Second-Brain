// 接口卡五栏（S4续真缺口，只读本地不弹卡不接真账）
// ①归件: 器官ERP+面板 ②唯一操作人: liudi-s4（不弹卡、不追加本体、不点亮、不部署、不自销账）
// ③输入: ERP追加施工序STEPS/buildOrder/validateOrder（62步/67边/关键路径54/卡16）
//        +回执台账总对账buildLedger/validateLedger（毛64封/提案去重48封）真调用；
//        完成步/序宣称仅SIM-ONLY模拟（真完成0）
// ④输出: 全链总序图100步（前置4：节稿总对账→补丁处置→追加模拟→合并计划；
//        脚本登记16+句式登记16逐场钉版；施工62步原依赖+卡步加挂本场句式登记；
//        回执台账关闭核+验收关闭核2）+依赖边120+关键路径61+真前沿10步
//        +逐层解锁曲线+总序闸（跳前置/卡步先于双登记/关闭抢跑/缺步/重复/未知/
//        同信跨步/可执行宣称/接真账宣称全挡逐名；executable恒false）
// ⑤边界: synthetic=true、appendReady/applied/appendedToBody/panelLit/deployed/executed/
//        accepted/cardShown/announced/scriptWritten/registered/trueLedgerConnected=false、
//        ruling=null；总序齐≠已派发≠已弹卡≠已追加≠已点亮≠已接真账≠已销账；
//        总序定版/去重口径待指挥官裁，真账P5/P11升James。
// 真缺口: 施工序只排62步、开卡三层只排16场双登记、回执台账只数64/48封——四面拼成
// 一条全链时谁先谁后、双登记插在哪步之前、关键路径多长、真前沿几步、跳步宣称怎样挡，
// 此前无一处实算；同名件施工前文件0、开关账「ERP全链总序」命中0。本包真调用上游
// build/validate聚合建统一DAG，不复制判定、不改上游本体。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { STEPS, buildOrder, validateOrder }
  from './erp-append-construction-order-precondition-core.mjs';
import { buildLedger, validateLedger }
  from './erp-receipt-ledger-total-reconciliation-core.mjs';
const dir = new URL('./', import.meta.url);
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey', 'api_key',
  'credential', 'privateKey', 'accessKey'];
export const SESSIONS = STEPS.filter(s => s.card).map(s => s.id);
export const NODES = (() => {
  const nodes = [
    { id: 'section-draft-total', layer: 'pre', deps: [] },
    { id: 'append-gap-disposition', layer: 'pre', deps: ['section-draft-total'] },
    { id: 'append-simulation-dryrun', layer: 'pre', deps: ['append-gap-disposition'] },
    { id: 'card-merge-plan', layer: 'pre', deps: ['append-simulation-dryrun'] },
  ];
  for (const s of SESSIONS) {
    nodes.push({ id: `script-registry:${s}`, layer: 'script-registry',
      session: s, deps: ['card-merge-plan'] });
    nodes.push({ id: `phrase-registry:${s}`, layer: 'phrase-registry',
      session: s, deps: [`script-registry:${s}`] });
  }
  for (const s of STEPS)
    nodes.push({ id: s.id, layer: 'construction', kind: s.kind,
      ...(s.wave ? { wave: s.wave } : {}), ...(s.card ? { card: true } : {}),
      deps: s.card ? [...s.deps, `phrase-registry:${s.id}`] : [...s.deps] });
  nodes.push({ id: 'receipt-ledger-close-check', layer: 'close',
    deps: ['lighting-readback-wave7'] });
  nodes.push({ id: 'acceptance-close-check', layer: 'close',
    deps: ['receipt-ledger-close-check'] });
  return nodes;
})();
const BY_ID = new Map(NODES.map(n => [n.id, n]));
function depth(id, memo = {}) {
  if (memo[id]) return memo[id];
  const n = BY_ID.get(id);
  memo[id] = n.deps.length ? 1 + Math.max(...n.deps.map(d => depth(d, memo))) : 1;
  return memo[id];
}
// 总序闸:宣称序须为完整拓扑序(100步全在/无重复/依赖在前);同层换序仍valid;
// 跳步/抢跑/缺步/未知/同信跨步/凭证键/可执行或接真账宣称逐名invalid。
export function totalOrderGate({ sequence = [], claims = {} } = {}) {
  const errors = [];
  const list = Array.isArray(sequence) ? sequence : [];
  const pos = new Map();
  list.forEach((id, i) => {
    if (typeof id !== 'string' || !BY_ID.has(id)) errors.push(`unknown_step:${id}`);
    else if (pos.has(id)) errors.push(`duplicate_step:${id}`);
    else pos.set(id, i);
  });
  for (const n of NODES) if (!pos.has(n.id)) errors.push(`missing_step:${n.id}`);
  for (const n of NODES) if (pos.has(n.id))
    for (const d of n.deps)
      if (pos.has(d) && pos.get(d) > pos.get(n.id))
        errors.push(`dependency_after:${n.id}:needs:${d}`);
  const refs = claims.letterRefs || {};
  const seen = new Map();
  for (const [step, ref] of Object.entries(refs)) {
    if (!BY_ID.has(step)) errors.push(`unknown_step:${step}`);
    else if (seen.has(ref)) errors.push(`shared_letter_ref:${step}:${seen.get(ref)}`);
    else seen.set(ref, step);
  }
  for (const k of Object.keys(claims))
    if (FORBIDDEN_KEYS.includes(k)) errors.push(`credential_key:${k}`);
  if (claims.executable === true) errors.push('executable_claim');
  if (claims.trueLedgerConnected === true) errors.push('true_ledger_claim');
  if (claims.appended === true) errors.push('appended_claim');
  if (claims.dispatched === true) errors.push('dispatched_claim');
  const valid = errors.length === 0;
  return { valid, errors, stepCount: valid ? list.length : 0,
    dispatched: 0, closed: 0, executable: false };
}
const topo = () => [...NODES].sort((a, b) =>
  depth(a.id) - depth(b.id) || a.id.localeCompare(b.id)).map(n => n.id);
let cached = null;
export async function buildTotalOrder() {
  if (cached) return structuredClone(cached);
  const built = await buildFresh(); cached = built; return structuredClone(built);
}
async function buildFresh() {
  const order = await buildOrder(), ledger = await buildLedger();
  const validations = [await validateOrder(order), await validateLedger(ledger)];
  const seq = topo();
  const swap = [...seq];
  const i1 = swap.indexOf('receipt-patch-execution');
  const i2 = swap.indexOf('receipt-style-finalization');
  [swap[i1], swap[i2]] = [swap[i2], swap[i1]];
  const moveBefore = (id, before) => {
    const s = seq.filter(x => x !== id);
    s.splice(s.indexOf(before), 0, id); return s;
  };
  const sim = (id, input) => {
    const g = totalOrderGate(input);
    return { id, simulatedOnly: true, valid: g.valid, errors: g.errors,
      dispatched: 0, closed: 0, executable: false };
  };
  const scenarios = [
    sim('proposed-total-order', { sequence: seq }),
    sim('same-layer-swap', { sequence: swap }),
    sim('card-before-dual-registry',
      { sequence: moveBefore('patch-construction', 'phrase-registry:patch-construction') }),
    sim('close-check-first',
      { sequence: moveBefore('acceptance-close-check', 'section-draft-total') }),
    sim('lighting-wave7-before-wave1',
      { sequence: moveBefore('lighting-construction-wave7', 'append-construction-wave1') }),
    sim('missing-ledger-close',
      { sequence: seq.filter(x => x !== 'receipt-ledger-close-check') }),
    sim('duplicate-step', { sequence: [...seq, 'section-draft-total'] }),
    sim('unknown-step', { sequence: [...seq.slice(1), 'wave9-construction'] }),
    sim('shared-letter-ref', { sequence: seq, claims: { letterRefs: {
      'patch-construction': 'SIM-ONLY-SHARED',
      'style-construction': 'SIM-ONLY-SHARED' } } }),
    sim('credential-key', { sequence: seq, claims: { token: 'x' } }),
    sim('executable-claim', { sequence: seq, claims: { executable: true } }),
    sim('true-ledger-claim', { sequence: seq, claims: { trueLedgerConnected: true } }),
    sim('dispatched-claim', { sequence: seq, claims: { dispatched: true } }),
  ];
  const layers = {};
  for (const n of NODES) layers[n.layer] = (layers[n.layer] || 0) + 1;
  const byDepth = {};
  for (const n of NODES) byDepth[depth(n.id)] = (byDepth[depth(n.id)] || 0) + 1;
  const unlockCurve = [];
  let acc = 0;
  for (const d of Object.keys(byDepth).map(Number).sort((a, b) => a - b)) {
    acc += byDepth[d]; unlockCurve.push(acc);
  }
  const totals = { nodes: NODES.length, layers,
    edges: NODES.reduce((a, n) => a + n.deps.length, 0),
    criticalPath: Math.max(...NODES.map(n => depth(n.id))),
    frontier: NODES.filter(n => n.deps.length === 0).map(n => n.id),
    sessions: SESSIONS.length, constructionSteps: order.stepCount,
    constructionEdges: order.edgeCount, constructionCriticalPath: order.criticalPath,
    grossReceipts: ledger.totals.grossReceipts,
    dedupedReceiptsProposal: ledger.totals.dedupedReceiptsProposal,
    upstreamValidatePass: validations.filter(v => v.valid).length };
  return { item: 'erp-full-chain-total-order-precondition', organ: 'ERP+面板',
    operator: 'liudi-s4',
    judgement: 'full-chain-total-order-precondition-awaiting-ruling',
    upstream: { bodyBytes: ledger.upstream.bodyBytes,
      patchCount: ledger.upstream.patchCount },
    nodes: NODES.map(n => ({ ...n, depth: depth(n.id) })),
    sequence: seq, unlockCurve, scenarios, totals,
    fingerprint: sha(seq.join('|')).slice(0, 12),
    receiptsOnFile: 0, completedSteps: 0, dispatched: 0, closed: 0,
    readyCards: 0, blockedCards: 16, appendedDesks: 0, totalDesks: 29,
    lit: ledger.lit, pendingLit: ledger.pendingLit,
    appendReady: false, synthetic: true, applied: false, appendedToBody: false,
    panelLit: false, deployed: false, executed: false, accepted: false,
    cardShown: false, announced: false, scriptWritten: false, registered: false,
    trueLedgerConnected: false, ruling: null, pending_unique_total: null };
}
export async function validateTotalOrder(s) {
  const errs = []; const bad = (c, m) => { if (!c) errs.push(m); };
  bad(s.judgement === 'full-chain-total-order-precondition-awaiting-ruling', 'bad-judgement');
  bad(s.operator === 'liudi-s4' && s.organ === 'ERP+面板', 'operator-organ');
  const t = s.totals || {};
  bad(t.nodes === 100 && t.edges === 120 && t.criticalPath === 61, 'order-shape');
  bad(t.layers?.pre === 4 && t.layers?.['script-registry'] === 16 &&
      t.layers?.['phrase-registry'] === 16 && t.layers?.construction === 62 &&
      t.layers?.close === 2, 'layers');
  bad(t.frontier?.length === 10 && t.frontier.includes('section-draft-total') &&
      t.frontier.filter(id => id.startsWith('receipt-')).length === 9, 'frontier');
  bad(t.sessions === 16 && t.constructionSteps === 62 && t.constructionEdges === 67 &&
      t.constructionCriticalPath === 54, 'construction-upstream');
  bad(t.grossReceipts === 64 && t.dedupedReceiptsProposal === 48 &&
      t.upstreamValidatePass === 2, 'ledger-upstream');
  bad(s.unlockCurve?.length === 61 && s.unlockCurve[60] === 100, 'unlock-curve');
  bad(s.receiptsOnFile === 0 && s.completedSteps === 0 && s.dispatched === 0 &&
      s.closed === 0 && s.readyCards === 0 && s.blockedCards === 16 &&
      s.appendedDesks === 0 && s.lit === 1 && s.pendingLit === 29, 'true-state');
  bad(s.upstream?.bodyBytes === 7522363 && s.upstream?.patchCount === 149, 'upstream');
  const scen = id => (s.scenarios || []).find(x => x.id === id) || {};
  bad(scen('proposed-total-order').valid === true &&
      scen('proposed-total-order').dispatched === 0, 'scen-proposed');
  bad(scen('same-layer-swap').valid === true, 'scen-swap');
  for (const id of ['card-before-dual-registry', 'close-check-first',
      'lighting-wave7-before-wave1', 'missing-ledger-close', 'duplicate-step',
      'unknown-step', 'shared-letter-ref', 'credential-key', 'executable-claim',
      'true-ledger-claim', 'dispatched-claim'])
    bad(scen(id).valid === false && scen(id).errors.length > 0, 'scen-' + id);
  bad((s.scenarios || []).every(x => x.executable === false && x.closed === 0 &&
      x.dispatched === 0), 'scenarios-executable');
  bad(s.appendReady === false && s.applied === false && s.appendedToBody === false &&
      s.panelLit === false && s.deployed === false && s.executed === false &&
      s.accepted === false && s.cardShown === false && s.announced === false &&
      s.scriptWritten === false && s.registered === false &&
      s.trueLedgerConnected === false && s.ruling === null &&
      s.pending_unique_total === null, 'boundary');
  const fresh = await buildTotalOrder();
  for (const k of ['nodes', 'sequence', 'unlockCurve', 'scenarios', 'totals', 'fingerprint'])
    bad(JSON.stringify(s[k]) === JSON.stringify(fresh[k]), k + '-drift');
  return { valid: errs.length === 0, errs };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(a => ['--dispatch', '--show-card', '--append', '--apply',
      '--deploy', '--light', '--connect-ledger', '--close'].includes(a))) {
    console.error('refused: full-chain total order precondition only, nothing dispatched');
    process.exit(2);
  }
  const pkg = await buildTotalOrder();
  if (process.argv.includes('--write')) {
    writeFileSync(new URL('erp-full-chain-total-order-precondition-status-2026-12-23.json', dir),
      JSON.stringify(pkg, null, 2) + '\n');
    writeFileSync(new URL('erp-full-chain-total-order-precondition-page-2026-12-23.md', dir),
      `# ERP全链总序前置（一页，未发送）\n\n统一总序${pkg.totals.nodes}步（前置4+脚本登记16+句式登记16+施工62+关闭核2）、依赖边${pkg.totals.edges}、关键路径${pkg.totals.criticalPath}、真前沿${pkg.totals.frontier.length}步；回执毛${pkg.totals.grossReceipts}封/提案去重${pkg.totals.dedupedReceiptsProposal}封；真派发0、真回执0、已追加0/29、已点亮1/待点亮29。\n总序齐≠已派发≠已弹卡≠已追加≠已接真账；待指挥官验收不自销账。\n`);
  }
  console.log(JSON.stringify({ judgement: pkg.judgement, totals: pkg.totals,
    fingerprint: pkg.fingerprint }, null, 2));
}
