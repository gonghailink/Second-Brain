// 接口卡五栏：归件=器官backup｜功能=备份回执验收销账总闸前置包(回执链14单326封∩总对账12层∩总序14步∩验收回执合判,只读本地)｜输入=真调用chainGate/reconcileGate/orderGate｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不删除、不真登记、不解密、不碰凭证、不弹卡。
// 真缺口:派单回执全链只判326封计入级联(closed恒false)、总对账只判12层对版、总序只判14步谁先谁后,
// 旧backup-acceptance-close-total-gate判的是施工链27封/8批+四证总翻,非回执链——回执链三面拼验收销账
// 总闸时全链齐但对账未过/总序未过/席位不一致6封未裁/验收回执缺失或同信复用怎样挡,此前无实算;
// 同名件施工前文件0、开关账「备份回执验收销账总闸」命中0。
// 诚实口径:总闸齐≠已验收≠已销账≠已关闭≠四证齐(仍0/4,四证翻牌另走旧总闸);ready只给回执链销账资格,
// 真销账另走回执信件+开关账销账;executable恒false;席位不一致6封(批3/5)待裁不擅自合并;证据只记面名不记值。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chainSpecs, chainGate } from './backup-receipt-dispatch-receipt-full-chain-precondition-2026-12-23-core.mjs';
import { reconcileGate, LAYER_KEYS } from './backup-receipt-full-chain-total-reconciliation-precondition-2026-12-23-core.mjs';
import { orderGate, orderMetrics, NODE_KEYS } from './backup-receipt-full-chain-total-order-precondition-2026-12-23-core.mjs';
import { slipSpecs, REGISTRAR } from './backup-dispatch-slip-registration-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
// 总闸十判据(提案待指挥官定版)
export const CRITERIA = ['chain-326-counted', 'orders-14-complete-held-zero',
  'reconcile-12-layers-counted-27', 'order-14-steps-complete', 'seat-mismatch-resolved',
  'acceptance-receipt-approved', 'evidence-pack-ref', 'ledger-ref', 'open-blockers-zero',
  'registrar-not-ruler'];
export function totalGate({ chain = {}, reconcile = {}, order = {}, acceptance = null,
  seatMismatchResolved = false, registrar = REGISTRAR } = {}) {
  const invalid = [];
  const accs = acceptance == null ? [] : (Array.isArray(acceptance) ? acceptance : [acceptance]);
  for (const a of accs) for (const k of Object.keys(a ?? {}))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('forbidden-key:' + k);
  if (accs.some(a => a?.closedClaim === true || a?.fourEvidenceClaim === true || a?.nextBatchClaim === true))
    invalid.push('claim-forbidden');
  const cg = chainGate(chain);
  const rg = reconcileGate({ ...reconcile, seatRuled: seatMismatchResolved });
  const og = orderGate({ ...order, seatRuled: seatMismatchResolved });
  const chainRefs = new Set((chain.receipts ?? []).map(r => r?.letterRef).filter(Boolean));
  const acc = accs.length === 1 ? accs[0] : null;
  const accOk = !!acc && acc.rulerSeat === 'commander' && acc.decision === 'approve'
    && acc.conditional !== true && !!acc.letterRef && !chainRefs.has(acc.letterRef)
    && acc.channel === 'mesh-repo-events';
  const checks = {
    'chain-326-counted': cg.counted === 326 && cg.complete === true,
    'orders-14-complete-held-zero': cg.completeOrders === 14 && cg.held === 0,
    'reconcile-12-layers-counted-27': rg.results.length >= 1
      && rg.results.at(-1).layersReconciled === 12 && rg.counted === 27 && rg.invalid.length === 0,
    'order-14-steps-complete': og.results.length >= 1
      && og.results.at(-1).complete === true && og.results.at(-1).steps === 14 && og.invalid.length === 0,
    'seat-mismatch-resolved': seatMismatchResolved === true,
    'acceptance-receipt-approved': accOk,
    'evidence-pack-ref': !!acc?.evidencePackRef,
    'ledger-ref': !!acc?.ledgerRef,
    'open-blockers-zero': acc?.openBlockers === 0,
    'registrar-not-ruler': registrar !== 'commander' && acc?.registrarSeat === REGISTRAR,
  };
  const blockedBy = CRITERIA.filter(k => !checks[k]);
  return { counted: cg.counted, held: cg.held, completeOrders: cg.completeOrders,
    reconcileCounted: rg.counted, layersReconciled: rg.results.at(-1)?.layersReconciled ?? 0,
    orderSteps: og.results.at(-1)?.steps ?? 0, checks, blockedBy,
    readyForCloseOut: blockedBy.length === 0 && invalid.length === 0,
    chainInvalid: cg.invalid.length, reconcileInvalid: rg.invalid.length,
    orderInvalid: og.invalid.length, invalid,
    accepted: false, closed: false, nextBatchUnlocked: 0, fourEvidence: '0/4', executable: false };
}
const mkReceipt = s => ({ receiptId: s.receiptId, slipFingerprint: s.slipFingerprint,
  rulerSeat: s.rulerSeat, registrarSeat: REGISTRAR, decision: 'approve', conditional: false,
  letterRef: 'SIM-' + s.receiptId, evidenceRef: 'sim-evidence', channel: 'mesh-repo-events' });
const fullChain = () => ({ dispatched: slipSpecs().map(s => s.slipNo),
  receipts: chainSpecs().map(mkReceipt) });
const fullReconcile = () => ({ reconciliations: [{ reconcilerSeat: REGISTRAR,
  purpose: 'sim-reconcile', reconcileRef: 'SIM-REC-1',
  claims: Object.fromEntries(LAYER_KEYS.map(k => [k, 27])) }] });
const fullOrder = () => ({ proposals: [{ proposerSeat: REGISTRAR, purpose: 'sim-order',
  orderRef: 'SIM-ORD-1', sequence: orderMetrics().order, countedClaim: 27 }] });
const ACC = () => ({ rulerSeat: 'commander', registrarSeat: REGISTRAR, decision: 'approve',
  conditional: false, letterRef: 'SIM-ACCEPTANCE-1', channel: 'mesh-repo-events',
  evidencePackRef: 'SIM-EVIDENCE-PACK', ledgerRef: 'SIM-LEDGER', openBlockers: 0 });
const allReady = () => ({ chain: fullChain(), reconcile: fullReconcile(), order: fullOrder(),
  acceptance: ACC(), seatMismatchResolved: true });
export function scenarios() {
  const A = allReady();
  const missOne = fullChain(); missOne.receipts = missOne.receipts.slice(1);
  const G = (name, opts) => { const r = totalGate(opts);
    return { name, counted: r.counted, held: r.held, completeOrders: r.completeOrders,
      reconcileCounted: r.reconcileCounted, orderSteps: r.orderSteps,
      ready: r.readyForCloseOut, blockedBy: r.blockedBy, invalid: r.invalid.length,
      accepted: r.accepted, closed: r.closed, fourEvidence: r.fourEvidence }; };
  return [
    G('empty', {}),
    G('all-ready', A),
    G('chain-only', { chain: fullChain() }),
    G('reconcile-order-only', { reconcile: fullReconcile(), order: fullOrder(), seatMismatchResolved: true }),
    G('no-acceptance', { ...A, acceptance: null }),
    G('seat-unresolved', { ...A, seatMismatchResolved: false }),
    G('missing-ledger-one', { ...A, chain: missOne }),
    G('reconcile-missing', { ...A, reconcile: {} }),
    G('order-missing', { ...A, order: {} }),
    G('acceptance-conditional', { ...A, acceptance: { ...ACC(), conditional: true } }),
    G('acceptance-reject', { ...A, acceptance: { ...ACC(), decision: 'reject' } }),
    G('acceptance-james-seat', { ...A, acceptance: { ...ACC(), rulerSeat: 'james' } }),
    G('acceptance-letter-reused-from-chain', { ...A, acceptance: { ...ACC(), letterRef: 'SIM-ledger-01' } }),
    G('acceptance-duplicate', { ...A, acceptance: [ACC(), ACC()] }),
    G('acceptance-chat-relay', { ...A, acceptance: { ...ACC(), channel: 'chat' } }),
    G('acceptance-no-refs', { ...A, acceptance: { ...ACC(), evidencePackRef: '', ledgerRef: '' } }),
    G('acceptance-open-blockers', { ...A, acceptance: { ...ACC(), openBlockers: 2 } }),
    G('registrar-is-ruler', { ...A, registrar: 'commander' }),
    G('closed-claim', { ...A, acceptance: { ...ACC(), closedClaim: true } }),
    G('credential-key', { ...A, acceptance: { ...ACC(), token: 'x' } }),
  ];
}
export async function buildTotalGate() {
  const specs = chainSpecs();
  return { organ: 'backup', piece: 'backup-receipt-acceptance-close-total-gate-precondition',
    date: '2026-12-23', registrar: REGISTRAR, ruling: null, executable: false, synthetic: true,
    criteria: CRITERIA, criteriaCount: CRITERIA.length, slips: slipSpecs().length,
    expectedReceipts: specs.length, layers: LAYER_KEYS.length, orderNodes: NODE_KEYS.length,
    seatInconsistent: 6, seatMismatchResolved: false, fourEvidence: '0/4',
    totalFingerprint: sha(CRITERIA.join('|') + ':326:14:12:14').slice(0, 12),
    trueState: { dispatched: 0, receipts: 0, counted: 0, held: 0, completeOrders: 0,
      readyForCloseOut: false, accepted: false, closed: false, nextBatchUnlocked: 0 },
    scenarios: scenarios(),
    flags: { executed: false, dispatched: false, registered: false, cardShown: false,
      remoteWritten: false, decrypted: false, mounted: false, workflowModified: false,
      credentialTouched: false, deployed: false, accepted: false, closed: false,
      sent: false, deleted: false } };
}
export function validateTotalGate(d) {
  const errs = [];
  if (d.criteriaCount !== 10 || d.expectedReceipts !== 326 || d.slips !== 14
    || d.layers !== 12 || d.orderNodes !== 14 || d.seatInconsistent !== 6) errs.push('shape');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  if (!sc['all-ready']?.ready || sc['all-ready']?.counted !== 326
    || sc['all-ready']?.completeOrders !== 14 || sc['all-ready']?.closed !== false
    || sc['all-ready']?.accepted !== false || sc['all-ready']?.fourEvidence !== '0/4') errs.push('all-ready');
  if (sc['empty']?.ready || sc['empty']?.counted !== 0) errs.push('empty');
  if (sc['chain-only']?.counted !== 326 || sc['chain-only']?.ready) errs.push('chain-only');
  if (sc['missing-ledger-one']?.counted !== 27 || sc['missing-ledger-one']?.held !== 298
    || sc['missing-ledger-one']?.ready) errs.push('missing-one-cascade');
  for (const n of ['reconcile-order-only','no-acceptance','seat-unresolved','reconcile-missing',
    'order-missing','acceptance-conditional','acceptance-reject','acceptance-james-seat',
    'acceptance-letter-reused-from-chain','acceptance-duplicate','acceptance-chat-relay',
    'acceptance-no-refs','acceptance-open-blockers','registrar-is-ruler','closed-claim','credential-key'])
    if (sc[n]?.ready) errs.push(n + '-not-blocked');
  if (!sc['seat-unresolved']?.blockedBy?.includes('seat-mismatch-resolved')) errs.push('seat-not-listed');
  if (d.trueState.counted !== 0 || d.trueState.readyForCloseOut !== false
    || d.executable !== false || d.ruling !== null) errs.push('true-state');
  for (const k of Object.keys(d.flags)) if (d.flags[k] !== false) errs.push('flag:' + k);
  return errs;
}
export function renderPage(d) {
  return `# 备份回执验收销账总闸前置包(未发送)\n\n总闸判据${d.criteriaCount}项,回执链${d.slips}单预期${d.expectedReceipts}封真计入0,席位不一致${d.seatInconsistent}封未裁,四证${d.fourEvidence},readyForCloseOut=false。总闸齐≠已销账。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--close','--dispatch','--execute','--register'].includes(x))) {
    console.error('refused: precondition only, no close/dispatch'); process.exit(2); }
  const d = await buildTotalGate();
  const errs = validateTotalGate(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-acceptance-close-total-gate-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-receipt-acceptance-close-total-gate-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ criteria: d.criteriaCount, expected: d.expectedReceipts,
    totalFingerprint: d.totalFingerprint, errs,
    scenes: d.scenarios.map(s => `${s.name}:ready=${s.ready},counted=${s.counted}`) }));
  process.exit(1); // 四证0/4报警态
}
