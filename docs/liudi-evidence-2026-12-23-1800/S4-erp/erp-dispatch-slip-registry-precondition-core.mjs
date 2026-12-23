// 接口卡五栏（S4续真缺口，只读本地不弹卡不接真账）
// ①归件: 器官ERP+面板 ②唯一操作人: liudi-s4（不派发、不弹卡、不追加、不接真账、不自销账）
// ③输入: ERP全链总序NODES（100步/120边/关键路径61/真前沿10）真导入建派单登记册，
//        回读上游status对版（毛64封/去重48封）；登记/完成仅SIM-ONLY模拟（真登记0）
// ④输出: 100单登记规格（逐单12字段：单号/步/层/防重代号/唯一操作人/裁席/逐单letterRef
//        要求/证据路径/验证数/报告点/依赖/指纹）+登记闸（登记齐≠已派发，依赖未完只前沿
//        可派；重复/同信跨单/登记席=裁席/无操作人/无证据/verify非N/0/带条件/凭证键/
//        价格字段/已派发/接真账宣称全挡逐名；executable恒false）
// ⑤边界: synthetic=true、appendReady/applied/appendedToBody/panelLit/deployed/executed/
//        accepted/cardShown/announced/scriptWritten/registered/trueLedgerConnected=false、
//        ruling=null；登记册齐≠已登记≠已派发≠已弹卡≠已追加≠已接真账≠已销账；
//        规格逐单定版/登记落点待指挥官裁，真账P5/P11升James。
// 真缺口: 全链总序只给100步先后、回执台账只数64/48封——真派发前每张派单须登记什么
// （防重代号/唯一操作人/裁席/逐单letterRef/证据路径/验证数/报告点/依赖回执）、登记齐
// ≠已派发、重复登记/同信跨单/登记席=裁席/无操作人无证据怎样挡，此前无实算；同名件
// 施工前文件0、开关账「ERP派单登记」命中0。本包真导入总序NODES建册，不复制判定、
// 不改上游本体。
import { writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { NODES } from './erp-full-chain-total-order-precondition-core.mjs';
const dir = new URL('./', import.meta.url);
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey', 'api_key',
  'credential', 'privateKey', 'accessKey'];
const EVIDENCE = {
  pre: 'erp-append-gap-disposition-evidence-2026-12-23.md',
  'script-registry': 'erp-merged-script-registry-precondition-evidence-2026-12-23.md',
  'phrase-registry': 'erp-card-announce-phrasing-registry-precondition-evidence-2026-12-23.md',
  construction: 'erp-append-construction-order-precondition-evidence-2026-12-23.md',
  close: 'erp-receipt-ledger-total-reconciliation-evidence-2026-12-23.md',
};
export const ORDERS = NODES.map((n, i) => {
  const slip = {
    slipNo: `S4-ORD-${String(i + 1).padStart(3, '0')}`,
    step: n.id, layer: n.layer,
    antiDupCode: `S4-DISP-${String(i + 1).padStart(3, '0')}-${n.layer}`,
    operator: 'liudi-s4', ruler: 'commander',
    letterRefRequired: 'independent-per-slip',
    evidencePath: `~/workspace/goals/mothership-cockpit-development/files/${EVIDENCE[n.layer]}`,
    verifyFormat: 'N/0', reportPoint: 'delivery-immediate-path-commit-verify',
    deps: [...n.deps], card: !!n.card,
  };
  slip.fingerprint = sha(JSON.stringify(slip)).slice(0, 12);
  return slip;
});
const BY_STEP = new Map(ORDERS.map(o => [o.step, o]));
export const FRONTIER = ORDERS.filter(o => o.deps.length === 0).map(o => o.step);
// 登记闸:登记条须单号在册/防重代号对版/操作人齐/证据齐/verify为N/0/逐单独立letterRef/
// 登记席≠裁席/非附条件;ready=已登记∩依赖全完成(SIM);登记齐≠已派发。
export function registerGate({ registrations = [], completed = [], claims = {} } = {}) {
  const errors = [], registered = new Set(), refs = new Map();
  for (const r of registrations) {
    const o = BY_STEP.get(r.step);
    if (!o) { errors.push(`unknown_step:${r.step}`); continue; }
    if (registered.has(r.step)) { errors.push(`duplicate_registration:${r.step}`); continue; }
    if (r.antiDupCode !== o.antiDupCode) errors.push(`anti_dup_mismatch:${r.step}`);
    if (!r.operator) errors.push(`missing_operator:${r.step}`);
    if (!r.evidencePath) errors.push(`missing_evidence:${r.step}`);
    if (!/^\d+\/0$/.test(r.verify || '')) errors.push(`bad_verify_format:${r.step}`);
    if (!r.letterRef) errors.push(`missing_letter_ref:${r.step}`);
    else if (refs.has(r.letterRef)) errors.push(`shared_letter_ref:${r.step}:${refs.get(r.letterRef)}`);
    else refs.set(r.letterRef, r.step);
    if (r.registrar && r.registrar === o.ruler) errors.push(`registrar_equals_ruler:${r.step}`);
    if (r.conditional === true) errors.push(`conditional_registration:${r.step}`);
    for (const k of Object.keys(r))
      if (FORBIDDEN_KEYS.includes(k)) errors.push(`credential_key:${r.step}:${k}`);
    if ('price' in r) errors.push(`price_field:${r.step}`);
    registered.add(r.step);
  }
  for (const k of Object.keys(claims))
    if (FORBIDDEN_KEYS.includes(k)) errors.push(`credential_key:${k}`);
  if (claims.executable === true) errors.push('executable_claim');
  if (claims.dispatched === true) errors.push('dispatched_claim');
  if (claims.trueLedgerConnected === true) errors.push('true_ledger_claim');
  const done = new Set(completed);
  const ready = [...registered].filter(s => BY_STEP.get(s).deps.every(d => done.has(d)));
  return { valid: errors.length === 0, errors, registeredCount: registered.size,
    ready, readyCount: ready.length, dispatched: 0, closed: 0, executable: false };
}
const reg = (o, extra = {}) => ({ step: o.step, antiDupCode: o.antiDupCode,
  operator: o.operator, evidencePath: o.evidencePath, verify: '1/0',
  letterRef: `SIM-ONLY-${o.slipNo}`, registrar: 'liudi-s4', ...extra });
let cached = null;
export function buildRegistry() {
  if (cached) return structuredClone(cached);
  const up = JSON.parse(readFileSync(new URL(
    'erp-full-chain-total-order-precondition-status-2026-12-23.json', dir), 'utf8'));
  const all = ORDERS.map(o => reg(o));
  const sim = (id, input) => { const g = registerGate(input);
    return { id, simulatedOnly: true, valid: g.valid, errors: g.errors,
      registeredCount: g.registeredCount, readyCount: g.readyCount,
      dispatched: 0, closed: 0, executable: false }; };
  const scenarios = [
    sim('none-registered', {}),
    sim('frontier-registered', { registrations: FRONTIER.map(s => reg(BY_STEP.get(s))) }),
    sim('all-registered-no-completion', { registrations: all }),
    sim('all-registered-all-completed',
      { registrations: all, completed: ORDERS.map(o => o.step) }),
    sim('duplicate-registration', { registrations: [all[0], all[0]] }),
    sim('shared-letter-ref', { registrations: [all[0],
      reg(ORDERS[1], { letterRef: all[0].letterRef })] }),
    sim('unknown-step', { registrations: [reg(ORDERS[0], { step: 'wave9' })] }),
    sim('registrar-equals-ruler',
      { registrations: [reg(ORDERS[0], { registrar: 'commander' })] }),
    sim('missing-operator', { registrations: [reg(ORDERS[0], { operator: '' })] }),
    sim('missing-evidence', { registrations: [reg(ORDERS[0], { evidencePath: '' })] }),
    sim('bad-verify-format', { registrations: [reg(ORDERS[0], { verify: 'pass' })] }),
    sim('conditional', { registrations: [reg(ORDERS[0], { conditional: true })] }),
    sim('credential-key', { registrations: [reg(ORDERS[0], { token: 'x' })] }),
    sim('price-field', { registrations: [reg(ORDERS[0], { price: 1 })] }),
    sim('dispatched-claim', { registrations: all, claims: { dispatched: true } }),
    sim('true-ledger-claim', { registrations: all, claims: { trueLedgerConnected: true } }),
  ];
  const layers = {};
  for (const o of ORDERS) layers[o.layer] = (layers[o.layer] || 0) + 1;
  const pkg = { item: 'erp-dispatch-slip-registry-precondition', organ: 'ERP+面板',
    operator: 'liudi-s4',
    judgement: 'dispatch-slip-registry-precondition-awaiting-registration',
    upstream: { nodes: up.totals.nodes, edges: up.totals.edges,
      criticalPath: up.totals.criticalPath, grossReceipts: up.totals.grossReceipts,
      dedupedReceiptsProposal: up.totals.dedupedReceiptsProposal,
      bodyBytes: up.upstream.bodyBytes },
    orders: ORDERS, frontier: FRONTIER, scenarios,
    totals: { orders: ORDERS.length, layers, frontier: FRONTIER.length,
      cardOrders: ORDERS.filter(o => o.card).length,
      uniqueSlipNos: new Set(ORDERS.map(o => o.slipNo)).size,
      uniqueAntiDup: new Set(ORDERS.map(o => o.antiDupCode)).size,
      uniqueFingerprints: new Set(ORDERS.map(o => o.fingerprint)).size,
      fieldsPerSlip: 13 },
    fingerprint: sha(ORDERS.map(o => o.fingerprint).join('|')).slice(0, 12),
    trueRegistered: 0, dispatched: 0, receiptsOnFile: 0, closed: 0,
    readyCards: 0, blockedCards: 16, appendedDesks: 0, totalDesks: 29,
    lit: 1, pendingLit: 29, appendReady: false, synthetic: true, applied: false,
    appendedToBody: false, panelLit: false, deployed: false, executed: false,
    accepted: false, cardShown: false, announced: false, scriptWritten: false,
    registered: false, trueLedgerConnected: false, ruling: null,
    pending_unique_total: null };
  cached = pkg; return structuredClone(pkg);
}
export function validateRegistry(s) {
  const errs = []; const bad = (c, m) => { if (!c) errs.push(m); };
  bad(s.judgement === 'dispatch-slip-registry-precondition-awaiting-registration', 'judgement');
  bad(s.operator === 'liudi-s4' && s.organ === 'ERP+面板', 'operator-organ');
  const t = s.totals || {};
  bad(t.orders === 100 && t.frontier === 10 && t.cardOrders === 16, 'shape');
  bad(t.layers?.pre === 4 && t.layers?.['script-registry'] === 16 &&
      t.layers?.['phrase-registry'] === 16 && t.layers?.construction === 62 &&
      t.layers?.close === 2, 'layers');
  bad(t.uniqueSlipNos === 100 && t.uniqueAntiDup === 100 &&
      t.uniqueFingerprints === 100, 'unique');
  bad(s.upstream?.nodes === 100 && s.upstream?.edges === 120 &&
      s.upstream?.criticalPath === 61 && s.upstream?.grossReceipts === 64 &&
      s.upstream?.dedupedReceiptsProposal === 48 &&
      s.upstream?.bodyBytes === 7522363, 'upstream');
  bad(s.trueRegistered === 0 && s.dispatched === 0 && s.receiptsOnFile === 0 &&
      s.closed === 0 && s.appendedDesks === 0 && s.lit === 1 && s.pendingLit === 29,
    'true-state');
  const scen = id => (s.scenarios || []).find(x => x.id === id) || {};
  bad(scen('none-registered').readyCount === 0, 'scen-none');
  bad(scen('frontier-registered').readyCount === 10, 'scen-frontier');
  bad(scen('all-registered-no-completion').registeredCount === 100 &&
      scen('all-registered-no-completion').readyCount === 10 &&
      scen('all-registered-no-completion').dispatched === 0, 'scen-all-no-completion');
  bad(scen('all-registered-all-completed').readyCount === 100 &&
      scen('all-registered-all-completed').closed === 0, 'scen-all-completed');
  for (const id of ['duplicate-registration', 'shared-letter-ref', 'unknown-step',
      'registrar-equals-ruler', 'missing-operator', 'missing-evidence',
      'bad-verify-format', 'conditional', 'credential-key', 'price-field',
      'dispatched-claim', 'true-ledger-claim'])
    bad(scen(id).valid === false && scen(id).errors.length > 0, 'scen-' + id);
  bad((s.scenarios || []).every(x => x.executable === false && x.dispatched === 0 &&
      x.closed === 0), 'scenarios-executable');
  bad(s.appendReady === false && s.applied === false && s.appendedToBody === false &&
      s.panelLit === false && s.deployed === false && s.executed === false &&
      s.accepted === false && s.cardShown === false && s.announced === false &&
      s.scriptWritten === false && s.registered === false &&
      s.trueLedgerConnected === false && s.ruling === null &&
      s.pending_unique_total === null, 'boundary');
  const fresh = buildRegistry();
  for (const k of ['orders', 'frontier', 'scenarios', 'totals', 'fingerprint'])
    bad(JSON.stringify(s[k]) === JSON.stringify(fresh[k]), k + '-drift');
  return { valid: errs.length === 0, errs };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(a => ['--dispatch', '--register', '--show-card', '--append',
      '--apply', '--deploy', '--light', '--connect-ledger', '--close'].includes(a))) {
    console.error('refused: dispatch slip registry precondition only, nothing dispatched');
    process.exit(2);
  }
  const pkg = buildRegistry();
  if (process.argv.includes('--write')) {
    writeFileSync(new URL('erp-dispatch-slip-registry-precondition-status-2026-12-23.json', dir),
      JSON.stringify(pkg, null, 2) + '\n');
    writeFileSync(new URL('erp-dispatch-slip-registry-precondition-page-2026-12-23.md', dir),
      `# ERP派单登记前置（一页，未发送）\n\n派单登记规格${pkg.totals.orders}单（前置4+脚本登记16+句式登记16+施工62+关闭核2）、真前沿${pkg.totals.frontier}步、卡单${pkg.totals.cardOrders}；真登记0、真派发0、已追加0/29、已点亮1/待点亮29。\n登记册齐≠已登记≠已派发≠已弹卡≠已接真账；待指挥官验收不自销账。\n`);
  }
  console.log(JSON.stringify({ judgement: pkg.judgement, totals: pkg.totals,
    fingerprint: pkg.fingerprint }, null, 2));
}
