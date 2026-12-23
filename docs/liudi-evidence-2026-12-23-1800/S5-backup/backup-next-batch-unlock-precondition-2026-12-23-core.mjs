// 接口卡五栏：归件=器官backup｜功能=备份下一批解锁前置包(上批回执链验收总闸ready∩指挥官解锁回执∩下批范围定义,只读本地)｜输入=真调用totalGate/chainSpecs/slipSpecs｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不删除、不真登记、不解密、不碰凭证、不弹卡。
// 真缺口:验收销账总闸只判readyForCloseOut(nextBatchUnlocked恒0)、派单总闸只判本批14单逐单派发资格——
// 本批验收齐后下一批怎样才算可解锁(解锁回执approve非附条件独立信不复用326封/验收信、下批范围先定义、
// 已解锁防重、夜里离线挂队、资格齐是否等于已解锁/已派发/四证齐)此前无实算;同名件施工前文件0、
// 开关账「备份下一批解锁」命中0。本包真调用上游totalGate聚合,不复制验收判定、不改上游本体。
// 诚实口径:解锁资格齐≠已解锁≠已派发≠已销账≠四证齐(仍0/4);executable恒false;席位不一致6封待裁。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { totalGate } from './backup-receipt-acceptance-close-total-gate-precondition-2026-12-23-core.mjs';
import { chainSpecs } from './backup-receipt-dispatch-receipt-full-chain-precondition-2026-12-23-core.mjs';
import { reconcileGate, LAYER_KEYS } from './backup-receipt-full-chain-total-reconciliation-precondition-2026-12-23-core.mjs';
import { orderMetrics } from './backup-receipt-full-chain-total-order-precondition-2026-12-23-core.mjs';
import { slipSpecs, REGISTRAR } from './backup-dispatch-slip-registration-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
export const CRITERIA = ['prev-acceptance-ready-for-closeout',
  'unlock-receipt-commander-approve-nonconditional',
  'unlock-letter-independent-not-reused', 'next-batch-scope-defined',
  'not-already-unlocked', 'registrar-not-ruler',
  'evidence-and-ledger-reference', 'unresolved-blockers-zero',
  'not-night-not-offline-locally-verified',
  'unlock-eligible-not-unlocked-not-dispatched'];
export function nextBatchGate(input = {}) {
  const invalid = [];
  for (const k of Object.keys(input))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('forbidden-key:' + k);
  if (input.claim) invalid.push('claim:' + input.claim);
  const prevIn = input.prev || {};
  const prev = totalGate(prevIn);
  invalid.push(...prev.invalid);
  const usedRefs = new Set([...(prevIn.chain?.receipts ?? []).map(r => r?.letterRef),
    prevIn.acceptance?.letterRef].filter(Boolean));
  const u = input.unlockReceipt; let unlockOk = false, letterOk = false;
  if (u) {
    for (const k of Object.keys(u))
      if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('forbidden-key:' + k);
    if (u.rulerSeat !== 'commander') invalid.push('unlock-seat:' + u.rulerSeat);
    if (u.decision !== 'approve') invalid.push('unlock-decision:' + u.decision);
    if (u.conditional === true) invalid.push('unlock-conditional');
    if (!u.letterRef) invalid.push('unlock-letter-required');
    else if (usedRefs.has(u.letterRef)) invalid.push('unlock-letter-reused');
    else letterOk = true;
    if (u.channel !== 'mesh-repo-events') invalid.push('unlock-channel:' + u.channel);
    if (u.registrarSeat === 'commander' || u.registrarSeat === 'james')
      invalid.push('registrar-equals-ruler');
    unlockOk = u.rulerSeat === 'commander' && u.decision === 'approve'
      && u.conditional !== true && letterOk && u.channel === 'mesh-repo-events';
  }
  const scope = input.nextBatch || {};
  const checks = {
    'prev-acceptance-ready-for-closeout': prev.readyForCloseOut === true,
    'unlock-receipt-commander-approve-nonconditional': unlockOk,
    'unlock-letter-independent-not-reused': letterOk,
    'next-batch-scope-defined': typeof scope.batchId === 'string' && scope.batchId.trim() !== ''
      && typeof scope.scopeRef === 'string' && scope.scopeRef.trim() !== '',
    'not-already-unlocked': input.alreadyUnlocked !== true,
    'registrar-not-ruler': !!u && u.registrarSeat === REGISTRAR,
    'evidence-and-ledger-reference': typeof input.evidencePackRef === 'string'
      && input.evidencePackRef.trim() !== '' && typeof input.ledgerRef === 'string'
      && input.ledgerRef.trim() !== '',
    'unresolved-blockers-zero': input.unresolvedBlockers === 0,
    'not-night-not-offline-locally-verified': !input.night && !input.offline
      && input.localVerified !== false,
    'unlock-eligible-not-unlocked-not-dispatched': !input.claim,
  };
  const blockers = CRITERIA.filter(c => !checks[c]);
  const eligible = invalid.length === 0 && blockers.length === 0;
  return { checks, blockers, invalid: [...new Set(invalid)], eligible,
    unlockableBatches: eligible ? 1 : 0, unlocked: 0, nextBatchUnlocked: 0,
    dispatched: 0, prevReady: prev.readyForCloseOut, prevCounted: prev.counted,
    prevCompleteOrders: prev.completeOrders, prevBlockedBy: prev.blockedBy,
    accepted: false, closed: false, fourEvidence: '0/4', executable: false };
}
const mkReceipt = s => ({ receiptId: s.receiptId, slipFingerprint: s.slipFingerprint,
  rulerSeat: s.rulerSeat, registrarSeat: REGISTRAR, decision: 'approve', conditional: false,
  letterRef: 'SIM-' + s.receiptId, evidenceRef: 'sim-evidence', channel: 'mesh-repo-events' });
const PREV = (over = {}) => ({ chain: { dispatched: slipSpecs().map(s => s.slipNo),
    receipts: chainSpecs().map(mkReceipt) },
  reconcile: { reconciliations: [{ reconcilerSeat: REGISTRAR, purpose: 'sim-reconcile',
    reconcileRef: 'SIM-REC-1', claims: Object.fromEntries(LAYER_KEYS.map(k => [k, 27])) }] },
  order: { proposals: [{ proposerSeat: REGISTRAR, purpose: 'sim-order',
    orderRef: 'SIM-ORD-1', sequence: orderMetrics().order, countedClaim: 27 }] },
  acceptance: { rulerSeat: 'commander', registrarSeat: REGISTRAR, decision: 'approve',
    conditional: false, letterRef: 'SIM-ACCEPTANCE-1', channel: 'mesh-repo-events',
    evidencePackRef: 'SIM-EVIDENCE-PACK', ledgerRef: 'SIM-LEDGER', openBlockers: 0 },
  seatMismatchResolved: true, ...over });
const UNLOCK = (over = {}) => ({ rulerSeat: 'commander', registrarSeat: REGISTRAR,
  decision: 'approve', conditional: false, letterRef: 'SIM-UNLOCK-NEXT-1',
  channel: 'mesh-repo-events', ...over });
const FULL = (over = {}) => ({ prev: PREV(), unlockReceipt: UNLOCK(),
  nextBatch: { batchId: 'BACKUP-NEXT-SIM', scopeRef: 'SIM-NEXT-SCOPE' },
  evidencePackRef: 'SIM-EVIDENCE-PACK', ledgerRef: 'SIM-LEDGER',
  unresolvedBlockers: 0, ...over });
export function scenarios() {
  const S = (name, input) => { const r = nextBatchGate(input);
    return { name, eligible: r.eligible, unlockable: r.unlockableBatches,
      unlocked: r.unlocked, dispatched: r.dispatched, prevReady: r.prevReady,
      prevCounted: r.prevCounted, blockers: r.blockers, invalid: r.invalid,
      closed: r.closed, fourEvidence: r.fourEvidence }; };
  const missOne = PREV(); missOne.chain = { ...missOne.chain,
    receipts: missOne.chain.receipts.slice(1) };
  return [
    S('empty', {}),
    S('full-eligible', FULL()),
    S('only-prev-ready', { prev: PREV() }),
    S('prev-seat-unresolved', FULL({ prev: PREV({ seatMismatchResolved: false }) })),
    S('prev-chain-missing-one', FULL({ prev: missOne })),
    S('prev-no-acceptance', FULL({ prev: PREV({ acceptance: null }) })),
    S('unlock-conditional', FULL({ unlockReceipt: UNLOCK({ conditional: true }) })),
    S('unlock-reject', FULL({ unlockReceipt: UNLOCK({ decision: 'reject' }) })),
    S('unlock-deferred', FULL({ unlockReceipt: UNLOCK({ decision: 'defer' }) })),
    S('unlock-james-seat', FULL({ unlockReceipt: UNLOCK({ rulerSeat: 'james' }) })),
    S('unlock-letter-reused-chain', FULL({ unlockReceipt: UNLOCK({ letterRef: 'SIM-ledger-01' }) })),
    S('unlock-letter-reused-acceptance', FULL({ unlockReceipt: UNLOCK({ letterRef: 'SIM-ACCEPTANCE-1' }) })),
    S('unlock-letter-missing', FULL({ unlockReceipt: UNLOCK({ letterRef: '' }) })),
    S('unlock-chat-relay', FULL({ unlockReceipt: UNLOCK({ channel: 'chat' }) })),
    S('scope-missing', FULL({ nextBatch: {} })),
    S('scope-batch-only', FULL({ nextBatch: { batchId: 'B2' } })),
    S('already-unlocked', FULL({ alreadyUnlocked: true })),
    S('registrar-is-ruler', FULL({ unlockReceipt: UNLOCK({ registrarSeat: 'commander' }) })),
    S('refs-missing', FULL({ evidencePackRef: '', ledgerRef: '' })),
    S('blockers-two', FULL({ unresolvedBlockers: 2 })),
    S('night', FULL({ night: true })),
    S('offline', FULL({ offline: true })),
    S('local-unverified', FULL({ localVerified: false })),
    S('claim-unlocked', FULL({ claim: 'unlocked' })),
    S('claim-four-evidence', FULL({ claim: 'four-evidence-complete' })),
    S('credential-key', FULL({ token: 'x' })),
  ];
}
export async function buildNextBatch() {
  return { organ: 'backup', piece: 'backup-next-batch-unlock-precondition',
    date: '2026-12-23', registrar: REGISTRAR, ruling: null, executable: false,
    synthetic: true, criteria: CRITERIA, criteriaCount: CRITERIA.length,
    slips: slipSpecs().length, expectedReceipts: chainSpecs().length,
    seatInconsistent: 6, fourEvidence: '0/4',
    totalFingerprint: sha(CRITERIA.join('|') + ':326:14:next').slice(0, 12),
    trueState: { dispatched: 0, receipts: 0, counted: 0, readyForCloseOut: false,
      eligible: false, unlocked: 0, nextBatchUnlocked: 0, accepted: false, closed: false },
    scenarios: scenarios(),
    flags: { executed: false, dispatched: false, registered: false, cardShown: false,
      remoteWritten: false, decrypted: false, mounted: false, workflowModified: false,
      credentialTouched: false, deployed: false, accepted: false, closed: false,
      sent: false, deleted: false, unlocked: false } };
}
export function validateNextBatch(d) {
  const errs = [];
  if (d.criteriaCount !== 10 || d.expectedReceipts !== 326 || d.slips !== 14
    || d.seatInconsistent !== 6) errs.push('shape');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  if (!sc['full-eligible']?.eligible || sc['full-eligible']?.unlockable !== 1
    || sc['full-eligible']?.unlocked !== 0 || sc['full-eligible']?.dispatched !== 0
    || sc['full-eligible']?.prevCounted !== 326 || sc['full-eligible']?.closed !== false
    || sc['full-eligible']?.fourEvidence !== '0/4') errs.push('full-eligible');
  if (sc['empty']?.eligible || sc['only-prev-ready']?.eligible
    || sc['only-prev-ready']?.blockers?.length !== 6) errs.push('partial');
  for (const n of ['prev-seat-unresolved','prev-chain-missing-one','prev-no-acceptance',
    'unlock-conditional','unlock-reject','unlock-deferred','unlock-james-seat',
    'unlock-letter-reused-chain','unlock-letter-reused-acceptance','unlock-letter-missing',
    'unlock-chat-relay','scope-missing','scope-batch-only','already-unlocked',
    'registrar-is-ruler','refs-missing','blockers-two','night','offline',
    'local-unverified','claim-unlocked','claim-four-evidence','credential-key'])
    if (sc[n]?.eligible) errs.push(n + '-not-blocked');
  if (d.trueState.unlocked !== 0 || d.trueState.eligible !== false
    || d.executable !== false || d.ruling !== null) errs.push('true-state');
  for (const k of Object.keys(d.flags)) if (d.flags[k] !== false) errs.push('flag:' + k);
  return errs;
}
export function renderPage(d) {
  return `# 备份下一批解锁前置包(未发送)\n\n解锁判据${d.criteriaCount}项,上批回执链${d.slips}单预期${d.expectedReceipts}封真计入0,席位不一致${d.seatInconsistent}封未裁,四证${d.fourEvidence},真解锁0。资格齐≠已解锁。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--unlock','--dispatch','--execute','--register'].includes(x))) {
    console.error('refused: precondition only, no unlock/dispatch'); process.exit(2); }
  const d = await buildNextBatch();
  const errs = validateNextBatch(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-next-batch-unlock-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-next-batch-unlock-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ criteria: d.criteriaCount, expected: d.expectedReceipts,
    totalFingerprint: d.totalFingerprint, errs,
    scenes: d.scenarios.map(s => `${s.name}:eligible=${s.eligible}`) }));
  process.exit(1); // 四证0/4报警态
}
