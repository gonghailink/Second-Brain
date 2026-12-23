// 接口卡五栏（S4续真缺口，只读本地不派发不接真账）
// ①归件: 器官ERP+面板 ②唯一操作人: liudi-s4（不派发、不弹卡、不追加、不点亮、不接真账、不自销账）
// ③输入: ERP派单登记ORDERS/FRONTIER（100单/真前沿10）真导入+回执台账status回读
//        （毛64封/提案去重48封）；派发/回执仅SIM-ONLY模拟（真派发0、真回执0）
// ④输出: 100单逐单预期回执钉版（脚本登记16+句式登记16+施工回执步16=去重48封，
//        其余52单预期0封靠回读判据推进）+全链回执闸10闸（已派先于回执/派发依赖闭合/
//        逐单预期封数/钉派单指纹/独立letterRef/裁席指挥官/approve非附条件/证据验证数齐/
//        登记席≠裁席/依赖未完回执held不计+计满≠已追加≠已销账≠下批解锁；executable恒false）
// ⑤边界: synthetic=true、appendReady/applied/appendedToBody/panelLit/deployed/executed/
//        accepted/cardShown/announced/scriptWritten/registered/trueLedgerConnected=false、
//        ruling=null；全链前置齐≠已派发≠回执已到≠已追加≠已点亮≠已接真账≠已销账；
//        去重48口径/held回执留存/逐单完成判据待指挥官裁，真账P5/P11升James。
// 真缺口: 派单登记只给100单规格、首批回执只覆前沿10步9封、回执台账只数毛64/去重48封
// ——100单逐单回程回执怎样钉派单指纹登记、未派先到/跳依赖回执/超额封/同信跨单怎样挡、
// 逐单完成与前沿推进、计满≠已销账≠下批自动解锁，此前无实算；同名件施工前文件0、
// 开关账「ERP派单回执全链」命中0。本包真导入上游ORDERS聚合，不复制判定、不改上游本体。
import { writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { ORDERS, FRONTIER }
  from './erp-dispatch-slip-registry-precondition-core.mjs';
const dir = new URL('./', import.meta.url);
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey', 'api_key',
  'credential', 'privateKey', 'accessKey'];
export const RECEIPT_FIELDS = ['step', 'letterRef', 'slipFingerprint', 'ruler',
  'decision', 'conditional', 'evidencePath', 'verify', 'registrar'];
// 逐单预期回执钉版（提案，待指挥官裁）：去重48封=脚本登记16+句式登记16+
// 施工回执步16（追加9+点亮7）；毛64中施工回执16封为映射重复，不双计；
// 其余52单预期0封，靠回读判据/证据推进，来封即超额invalid。
const expectedOf = o =>
  (o.layer === 'script-registry' || o.layer === 'phrase-registry' ||
   (o.layer === 'construction' && o.step.startsWith('receipt-'))) ? 1 : 0;
export const CHAIN_SPECS = ORDERS.map(o => {
  const spec = { slipNo: o.slipNo, step: o.step, layer: o.layer,
    deps: [...o.deps], card: o.card, expectedReceipts: expectedOf(o),
    slipFingerprint: o.fingerprint, ruler: 'commander',
    registrar: 'liudi-s4', fields: RECEIPT_FIELDS,
    note: expectedOf(o) ? '预期回执1封，钉派单指纹登记'
      : '预期回执0封，靠回读判据推进，来封即超额invalid' };
  spec.fingerprint = sha(JSON.stringify(spec)).slice(0, 12);
  return spec;
});
const BY_STEP = new Map(CHAIN_SPECS.map(s => [s.step, s]));
export const EXPECTED_TOTAL =
  CHAIN_SPECS.reduce((a, s) => a + s.expectedReceipts, 0);
// 全链闸:派发须依赖闭合;逐封钉指纹登记;依赖未完的干净封held不计(留存口径待裁);
// 逐单完成=已派∩(预期0封或回执计入),fixpoint推进;计满≠已追加≠已销账≠下批解锁。
export function chainGate({ dispatchedSteps = [], receipts = [],
  claims = {} } = {}) {
  const errors = [], dispatched = new Set();
  for (const s of dispatchedSteps) {
    if (!BY_STEP.has(s)) { errors.push(`unknown_dispatch:${s}`); continue; }
    if (dispatched.has(s)) { errors.push(`duplicate_dispatch:${s}`); continue; }
    dispatched.add(s);
  }
  for (const s of dispatched) // 闸2 派发依赖闭合(跳依赖派发挡)
    for (const d of BY_STEP.get(s).deps)
      if (!dispatched.has(d)) errors.push(`dispatch_dep_missing:${s}:${d}`);
  const seenRef = new Set(), seenStep = new Set(), clean = new Map();
  for (const r of receipts) {
    const own = [], spec = BY_STEP.get(r.step);
    if (!spec) { errors.push(`unknown_step:${r.step}`); continue; }
    if (!dispatched.has(r.step))
      own.push(`receipt_before_dispatch:${r.step}`); // 闸1 已派先于回执
    if (spec.expectedReceipts === 0)
      own.push(`excess_receipt_zero_expected:${r.step}`); // 闸3 逐单预期封数
    if (seenStep.has(r.step)) own.push(`duplicate_step:${r.step}`);
    seenStep.add(r.step);
    if (r.slipFingerprint !== spec.slipFingerprint)
      own.push(`fingerprint_drift:${r.step}`); // 闸4 钉派单指纹
    if (!r.letterRef) own.push(`missing_letter_ref:${r.step}`);
    else if (seenRef.has(r.letterRef))
      own.push(`letter_ref_reused:${r.letterRef}`); // 闸5 独立letterRef
    else seenRef.add(r.letterRef);
    if (r.ruler !== 'commander') own.push(`wrong_ruler:${r.ruler}`); // 闸6
    if (r.decision !== 'approve')
      own.push(`decision_not_approve:${r.decision}`); // 闸7
    if (r.conditional === true) own.push(`conditional:${r.step}`);
    if (!r.evidencePath || !/^\d+\/0$/.test(r.verify || ''))
      own.push(`evidence_verify_missing:${r.step}`); // 闸8
    if (!r.registrar || r.registrar === r.ruler ||
        r.registrar === 'commander')
      own.push(`registrar_equals_ruler:${r.step}`); // 闸9 登记席≠裁席
    if (!own.length) clean.set(r.step, r);
    errors.push(...own);
  }
  // 闸10 依赖未完回执held不计;逐单完成fixpoint;计满≠已追加≠已销账≠下批解锁
  const complete = new Set(); let moved = true;
  while (moved) { moved = false;
    for (const s of dispatched) {
      if (complete.has(s)) continue;
      const spec = BY_STEP.get(s);
      if (!spec.deps.every(d => complete.has(d))) continue;
      if (spec.expectedReceipts === 0 || clean.has(s)) {
        complete.add(s); moved = true; }
    } }
  const countedSteps = [...clean.keys()].filter(s => complete.has(s));
  const held = [...clean.keys()].filter(s => !complete.has(s));
  if (claims.closed === true) errors.push('closed_claim');
  if (claims.appended === true) errors.push('appended_claim');
  if (claims.nextBatchUnlocked === true) errors.push('next_batch_unlock_claim');
  if (claims.trueLedgerConnected === true) errors.push('true_ledger_claim');
  if (claims.executable === true) errors.push('executable_claim');
  for (const k of Object.keys(claims)) {
    if (FORBIDDEN_KEYS.includes(k)) errors.push(`credential_key:${k}`);
    if (k === 'price') errors.push('price_field');
  }
  const valid = errors.length === 0;
  const frontierNext = CHAIN_SPECS
    .filter(s => !dispatched.has(s.step) &&
      s.deps.every(d => complete.has(d))).map(s => s.step);
  return { valid, errors, counted: countedSteps.length, held,
    completeOrders: complete.size, frontierNext,
    full: valid && dispatched.size === CHAIN_SPECS.length &&
      countedSteps.length === EXPECTED_TOTAL &&
      complete.size === CHAIN_SPECS.length,
    closed: 0, nextBatchUnlocked: 0, appended: 0, executable: false };
}
const good = s => ({ step: s, letterRef: `SIM-ONLY-RECEIPT-${s}`,
  slipFingerprint: BY_STEP.get(s)?.slipFingerprint ?? 'x', ruler: 'commander',
  decision: 'approve', conditional: false,
  evidencePath: 'files/sim-evidence.md', verify: '1/0',
  registrar: 'liudi-s4' });
const receiptSteps = CHAIN_SPECS.filter(s => s.expectedReceipts)
  .map(s => s.step);
const allSteps = CHAIN_SPECS.map(s => s.step);
const allReceipts = receiptSteps.map(good);
// 依赖闭包:某步连同全部祖先(派发闭合集)
const closure = seeds => { const out = new Set(), stack = [...seeds];
  while (stack.length) { const s = stack.pop();
    if (out.has(s) || !BY_STEP.has(s)) continue;
    out.add(s); stack.push(...BY_STEP.get(s).deps); }
  return [...out]; };
let cached = null;
export function buildChain() {
  if (cached) return structuredClone(cached);
  const led = JSON.parse(readFileSync(new URL(
    'erp-receipt-ledger-total-reconciliation-status-2026-12-23.json', dir),
    'utf8'));
  const sim = (id, input) => { const g = chainGate(input);
    return { id, simulatedOnly: true, valid: g.valid, errors: g.errors,
      counted: g.counted, held: g.held, completeOrders: g.completeOrders,
      frontierNext: g.frontierNext.length, full: g.full, closed: 0,
      nextBatchUnlocked: 0, executable: false }; };
  const wave7 = 'receipt-lighting-wave7';
  const scenarios = [
    sim('empty', {}),
    sim('frontier-only', { dispatchedSteps: [...FRONTIER],
      receipts: FRONTIER.filter(s => BY_STEP.get(s).expectedReceipts)
        .map(good) }),
    sim('all-full', { dispatchedSteps: allSteps, receipts: allReceipts }),
    sim('all-missing-one', { dispatchedSteps: allSteps,
      receipts: allReceipts.slice(1) }),
    sim('receipt-before-dispatch', { dispatchedSteps: [...FRONTIER],
      receipts: [good(receiptSteps.find(s => !FRONTIER.includes(s)))] }),
    sim('skip-dependency-dispatch', { dispatchedSteps: [wave7],
      receipts: [good(wave7)] }),
    sim('held-dep-incomplete', { dispatchedSteps: closure([wave7]),
      receipts: [good(wave7)] }),
    sim('excess-zero-expected', { dispatchedSteps: allSteps,
      receipts: [...allReceipts, good('section-draft-total')] }),
    sim('duplicate-step', { dispatchedSteps: allSteps,
      receipts: [...allReceipts,
        { ...good(receiptSteps[0]), letterRef: 'SIM-ONLY-DUP' }] }),
    sim('letter-ref-reused', { dispatchedSteps: allSteps,
      receipts: allReceipts.map((r, i) =>
        i === 1 ? { ...r, letterRef: allReceipts[0].letterRef } : r) }),
    sim('fingerprint-drift', { dispatchedSteps: allSteps,
      receipts: allReceipts.map((r, i) =>
        i ? r : { ...r, slipFingerprint: 'x' }) }),
    sim('wrong-ruler', { dispatchedSteps: allSteps,
      receipts: allReceipts.map((r, i) => i ? r : { ...r, ruler: 'james' }) }),
    sim('conditional', { dispatchedSteps: allSteps,
      receipts: allReceipts.map((r, i) =>
        i ? r : { ...r, conditional: true }) }),
    sim('decision-reject', { dispatchedSteps: allSteps,
      receipts: allReceipts.map((r, i) =>
        i ? r : { ...r, decision: 'reject' }) }),
    sim('evidence-missing', { dispatchedSteps: allSteps,
      receipts: allReceipts.map((r, i) =>
        i ? r : { ...r, evidencePath: '' }) }),
    sim('registrar-equals-ruler', { dispatchedSteps: allSteps,
      receipts: allReceipts.map((r, i) =>
        i ? r : { ...r, registrar: 'commander' }) }),
    sim('unknown-step', { dispatchedSteps: allSteps,
      receipts: [...allReceipts, good('wave9')] }),
    sim('credential-key', { dispatchedSteps: allSteps,
      receipts: allReceipts, claims: { token: 'x' } }),
    sim('closed-claim', { dispatchedSteps: allSteps,
      receipts: allReceipts, claims: { closed: true } }),
    sim('true-ledger-claim', { dispatchedSteps: allSteps,
      receipts: allReceipts, claims: { trueLedgerConnected: true } }),
  ];
  const byLayer = {};
  for (const s of CHAIN_SPECS) {
    byLayer[s.layer] ??= { orders: 0, expectedReceipts: 0 };
    byLayer[s.layer].orders++;
    byLayer[s.layer].expectedReceipts += s.expectedReceipts;
  }
  const pkg = { item: 'erp-dispatch-receipt-full-chain-precondition',
    organ: 'ERP+面板', operator: 'liudi-s4',
    judgement: 'dispatch-receipt-full-chain-precondition-awaiting-receipts',
    upstream: { grossReceipts: led.totals.grossReceipts,
      dedupedReceiptsProposal: led.totals.dedupedReceiptsProposal,
      mappedPairs: led.totals.mappedPairs, fingerprint: led.fingerprint },
    chainSpecs: CHAIN_SPECS, receiptFields: RECEIPT_FIELDS, gates: 10,
    scenarios,
    totals: { orders: CHAIN_SPECS.length,
      expectedReceipts: EXPECTED_TOTAL,
      zeroExpectedOrders:
        CHAIN_SPECS.filter(s => !s.expectedReceipts).length,
      receiptOrders: receiptSteps.length, fields: RECEIPT_FIELDS.length,
      frontier: FRONTIER.length, byLayer },
    fingerprint: sha(CHAIN_SPECS.map(s => s.fingerprint).join('|'))
      .slice(0, 12),
    trueDispatched: 0, receiptsOnFile: 0, counted: 0, closed: 0,
    nextBatchUnlocked: 0, readyCards: 0, blockedCards: 16,
    appendedDesks: 0, totalDesks: 29, lit: 1, pendingLit: 29,
    appendReady: false, synthetic: true, applied: false,
    appendedToBody: false, panelLit: false, deployed: false,
    executed: false, accepted: false, cardShown: false, announced: false,
    scriptWritten: false, registered: false, trueLedgerConnected: false,
    ruling: null, pending_unique_total: null };
  cached = pkg; return structuredClone(pkg);
}
export function validateChain(s) {
  const errs = []; const bad = (c, m) => { if (!c) errs.push(m); };
  bad(s.judgement ===
    'dispatch-receipt-full-chain-precondition-awaiting-receipts', 'judgement');
  bad(s.operator === 'liudi-s4' && s.organ === 'ERP+面板', 'operator-organ');
  const t = s.totals || {};
  bad(t.orders === 100 && t.expectedReceipts === 48 &&
      t.zeroExpectedOrders === 52 && t.receiptOrders === 48 &&
      t.fields === 9 && t.frontier === 10, 'shape');
  bad(s.gates === 10, 'gates');
  bad(s.upstream?.grossReceipts === 64 &&
      s.upstream?.dedupedReceiptsProposal === 48 &&
      s.upstream?.mappedPairs === 16, 'upstream');
  bad(t.byLayer?.['script-registry']?.expectedReceipts === 16 &&
      t.byLayer?.['phrase-registry']?.expectedReceipts === 16 &&
      t.byLayer?.construction?.expectedReceipts === 16 &&
      t.byLayer?.pre?.expectedReceipts === 0 &&
      t.byLayer?.close?.expectedReceipts === 0, 'by-layer');
  bad(s.trueDispatched === 0 && s.receiptsOnFile === 0 && s.counted === 0 &&
      s.closed === 0 && s.nextBatchUnlocked === 0 &&
      s.appendedDesks === 0 && s.lit === 1 && s.pendingLit === 29,
    'true-state');
  const scen = id => (s.scenarios || []).find(x => x.id === id) || {};
  bad(scen('empty').counted === 0 && scen('empty').completeOrders === 0 &&
      scen('empty').frontierNext === 10, 'scen-empty');
  bad(scen('frontier-only').valid === true &&
      scen('frontier-only').counted === 9 &&
      scen('frontier-only').completeOrders === 10, 'scen-frontier');
  bad(scen('all-full').valid === true && scen('all-full').counted === 48 &&
      scen('all-full').completeOrders === 100 &&
      scen('all-full').full === true && scen('all-full').closed === 0 &&
      scen('all-full').nextBatchUnlocked === 0, 'scen-all-full');
  bad(scen('all-missing-one').counted < 48 &&
      scen('all-missing-one').full === false, 'scen-missing-one');
  bad(scen('held-dep-incomplete').valid === true &&
      scen('held-dep-incomplete').counted === 0 &&
      scen('held-dep-incomplete').held.length === 1, 'scen-held');
  for (const id of ['receipt-before-dispatch', 'skip-dependency-dispatch',
      'excess-zero-expected', 'duplicate-step', 'letter-ref-reused',
      'fingerprint-drift', 'wrong-ruler', 'conditional', 'decision-reject',
      'evidence-missing', 'registrar-equals-ruler', 'unknown-step',
      'credential-key', 'closed-claim', 'true-ledger-claim'])
    bad(scen(id).valid === false && scen(id).full === false &&
        scen(id).errors.length > 0, 'scen-' + id);
  bad((s.scenarios || []).every(x => x.executable === false &&
      x.closed === 0 && x.nextBatchUnlocked === 0), 'scenarios-executable');
  bad(s.appendReady === false && s.applied === false &&
      s.appendedToBody === false && s.panelLit === false &&
      s.deployed === false && s.executed === false && s.accepted === false &&
      s.cardShown === false && s.announced === false &&
      s.scriptWritten === false && s.registered === false &&
      s.trueLedgerConnected === false && s.ruling === null &&
      s.pending_unique_total === null, 'boundary');
  const fresh = buildChain();
  for (const k of ['chainSpecs', 'scenarios', 'totals', 'fingerprint'])
    bad(JSON.stringify(s[k]) === JSON.stringify(fresh[k]), k + '-drift');
  return { valid: errs.length === 0, errs };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(a => ['--register', '--dispatch', '--show-card',
      '--append', '--apply', '--deploy', '--light', '--connect-ledger',
      '--close'].includes(a))) {
    console.error('refused: dispatch receipt full chain precondition only, nothing dispatched');
    process.exit(2);
  }
  const pkg = buildChain();
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'erp-dispatch-receipt-full-chain-precondition-status-2026-12-23.json',
      dir), JSON.stringify(pkg, null, 2) + '\n');
    writeFileSync(new URL(
      'erp-dispatch-receipt-full-chain-precondition-page-2026-12-23.md',
      dir),
      `# ERP派单回执全链前置（一页，未发送）\n\n${pkg.totals.orders}单逐单预期回执钉版${pkg.totals.expectedReceipts}封（脚本16+句式16+施工回执步16，其余52单0封）、全链闸10闸；真派发0、真回执0、已追加0/29、已点亮1/待点亮29。\n计满≠已追加≠已销账≠下批自动解锁；待指挥官验收不自销账。\n`);
  }
  console.log(JSON.stringify({ judgement: pkg.judgement, totals: pkg.totals,
    fingerprint: pkg.fingerprint }, null, 2));
}
