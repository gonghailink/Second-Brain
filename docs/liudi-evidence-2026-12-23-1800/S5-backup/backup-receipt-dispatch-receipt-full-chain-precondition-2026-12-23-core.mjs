// 接口卡五栏：归件=器官backup｜功能=备份派单回执全链前置包(14单预期326封逐单计入/held级联,只读本地)｜输入=真调用上游派单登记slipSpecs/registerGate与首批回执登记receiptSpecs对版｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不删除、不真登记、不解密、不碰凭证、不弹卡。
// 真缺口:派单登记只判14单规格ready2、首批回执登记只判首批2单28封——14单全链逐单预期几封、
// 依赖未完后单回执held几封、缺首封级联完成几单、326封齐是否等于已关闭,此前无实算;
// 旧backup-dispatch-receipt-full-chain是8批20单27封施工链,非回执链14单,防混。
// 诚实口径:全链回执齐≠已计入真账≠已关闭≠四证齐(仍0/4)≠下批自动解锁;executable恒false;
// 席位不一致6封(批3/5)待指挥官裁不擅自合并;证据只记面名不记凭证值。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { slipSpecs, registerGate, REGISTRAR } from './backup-dispatch-slip-registration-precondition-2026-12-23-core.mjs';
import { receiptSpecs as firstBatchReceiptSpecs } from './backup-receipt-first-batch-receipt-registration-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
export function chainSpecs() {
  const out = [];
  for (const slip of slipSpecs())
    for (let i = 1; i <= slip.expectedReceipts; i++) {
      const spec = { receiptId: `${slip.nodeKey}-${String(i).padStart(2, '0')}`, slipNo: slip.slipNo,
        nodeKey: slip.nodeKey, index: i, rulerSeat: slip.rulerSeat, registrarSeat: REGISTRAR,
        slipFingerprint: slip.fingerprint, channel: 'mesh-repo-events', deps: slip.deps };
      spec.fingerprint = sha(JSON.stringify(spec)).slice(0, 12);
      out.push(spec);
    }
  return out;
}
// 全链闸十判据(提案):已派先于回执/钉单指纹/裁席指挥官/approve非附条件/独立letterRef/
// 登记席≠裁席/证据引用必填/渠道mesh-repo-events/依赖单未完held不计入/无宣称无凭证键。
export function chainGate({ dispatched = [], receipts = [] } = {}) {
  const specs = chainSpecs(), byId = Object.fromEntries(specs.map(s => [s.receiptId, s]));
  const slips = slipSpecs(), slipByKey = Object.fromEntries(slips.map(s => [s.nodeKey, s]));
  const dispatchedSet = new Set(dispatched);
  const invalid = [], valid = new Map(), seenRef = new Map(); let duplicates = 0;
  for (const e of receipts) {
    const errs = [];
    for (const k of Object.keys(e ?? {})) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('credential-field:' + k);
    const spec = byId[e?.receiptId];
    if (!spec) errs.push('unknown-receipt:' + e?.receiptId);
    else {
      if (!dispatchedSet.has(spec.slipNo)) errs.push('receipt-before-dispatch');
      if (e?.slipFingerprint !== spec.slipFingerprint) errs.push('slip-fingerprint-drift');
      if (e?.rulerSeat !== spec.rulerSeat) errs.push('ruler-seat-mismatch');
      if (e?.registrarSeat !== REGISTRAR) errs.push('registrar-seat-mismatch');
    }
    if (e?.decision !== 'approve') errs.push('decision-not-approve:' + e?.decision);
    if (e?.conditional === true) errs.push('conditional-denied');
    if (!e?.letterRef) errs.push('letter-ref-missing');
    if (!e?.evidenceRef) errs.push('evidence-ref-missing');
    if (e?.channel !== 'mesh-repo-events') errs.push('channel-invalid:' + e?.channel);
    if (e?.closedClaim === true || e?.fourEvidenceClaim === true || e?.nextBatchClaim === true || e?.dispatchedClaim === true) errs.push('chain-claim-forbidden');
    if (!errs.length && seenRef.has(e.letterRef)) {
      if (seenRef.get(e.letterRef) === e.receiptId) { duplicates++; continue; }
      errs.push('letter-ref-shared-across-receipts');
    }
    if (!errs.length && valid.has(e.receiptId)) { duplicates++; continue; }
    if (errs.length) { invalid.push({ receiptId: e?.receiptId ?? null, errs: [...new Set(errs)] }); continue; }
    seenRef.set(e.letterRef, e.receiptId); valid.set(e.receiptId, spec);
  }
  // 依赖级联:单完成=其全部预期封valid且依赖单全完成;迭代到不动点,其余valid封held
  const completeSlips = new Set();
  let changed = true;
  while (changed) { changed = false;
    for (const slip of slips) {
      if (completeSlips.has(slip.nodeKey)) continue;
      const own = specs.filter(s => s.nodeKey === slip.nodeKey);
      if (own.every(s => valid.has(s.receiptId)) && slip.deps.every(d => completeSlips.has(d))) { completeSlips.add(slip.nodeKey); changed = true; }
    } }
  const countedIds = [...valid.values()].filter(s => s.deps.every(d => completeSlips.has(d))).map(s => s.receiptId);
  const heldIds = [...valid.keys()].filter(id => !countedIds.includes(id));
  return { dispatchedSlips: [...dispatchedSet], valid: valid.size, counted: countedIds.length, countedIds,
    held: heldIds.length, heldIds, completeOrders: completeSlips.size, completeSlipKeys: [...completeSlips],
    duplicates, invalid, complete: countedIds.length === specs.length && dispatchedSet.size === slips.length,
    closed: false, nextBatchUnlocked: 0, fourEvidence: '0/4', executable: false };
}
const mkReceipt = (spec, over = {}) => ({ receiptId: spec.receiptId, slipFingerprint: spec.slipFingerprint,
  rulerSeat: spec.rulerSeat, registrarSeat: REGISTRAR, decision: 'approve', conditional: false,
  letterRef: 'SIM-' + spec.receiptId, evidenceRef: 'sim-evidence', channel: 'mesh-repo-events', ...over });
export function scenarios() {
  const specs = chainSpecs(), slips = slipSpecs(), allSlips = slips.map(s => s.slipNo);
  const all = specs.map(s => mkReceipt(s));
  const firstBatch = specs.filter(s => ['ledger', 'seat-ruling'].includes(s.nodeKey));
  const S = (name, input) => ({ name, ...chainGate(input) });
  return [
    S('no-dispatch-no-receipt', {}),
    S('all-dispatched-all-receipts', { dispatched: allSlips, receipts: all }),
    S('first-batch-only', { dispatched: allSlips.slice(0, 2), receipts: firstBatch.map(s => mkReceipt(s)) }),
    S('missing-ledger-one', { dispatched: allSlips, receipts: all.slice(1) }),
    S('missing-close', { dispatched: allSlips, receipts: all.slice(0, -1) }),
    S('later-layer-first', { dispatched: allSlips, receipts: specs.filter(s => s.nodeKey === 'archive').map(s => mkReceipt(s)) }),
    S('seat-ruling-missing', { dispatched: allSlips, receipts: all.filter(r => r.receiptId !== 'seat-ruling-01') }),
    S('duplicate-idempotent', { dispatched: allSlips, receipts: [...all, all[0]] }),
    S('shared-letter-ref', { dispatched: allSlips, receipts: [all[0], { ...all[1], letterRef: all[0].letterRef }] }),
    S('receipt-before-dispatch', { dispatched: [], receipts: [all[0]] }),
    S('conditional', { dispatched: allSlips, receipts: [mkReceipt(specs[0], { conditional: true })] }),
    S('reject', { dispatched: allSlips, receipts: [mkReceipt(specs[0], { decision: 'reject' })] }),
    S('wrong-seat-james', { dispatched: allSlips, receipts: [mkReceipt(specs[0], { rulerSeat: 'james' })] }),
    S('registrar-is-ruler', { dispatched: allSlips, receipts: [mkReceipt(specs[0], { registrarSeat: 'commander' })] }),
    S('fingerprint-drift', { dispatched: allSlips, receipts: [mkReceipt(specs[0], { slipFingerprint: 'deadbeefdead' })] }),
    S('evidence-missing', { dispatched: allSlips, receipts: [mkReceipt(specs[0], { evidenceRef: '' })] }),
    S('chat-relay', { dispatched: allSlips, receipts: [mkReceipt(specs[0], { channel: 'chat' })] }),
    S('unknown-receipt', { dispatched: allSlips, receipts: [mkReceipt(specs[0], { receiptId: 'nope-99' })] }),
    S('closed-claim', { dispatched: allSlips, receipts: [mkReceipt(specs[0], { closedClaim: true })] }),
    S('credential-key', { dispatched: allSlips, receipts: [{ ...all[0], token: 'x' }] }),
  ].map(({ countedIds, heldIds, completeSlipKeys, ...rest }) => rest);
}
export async function buildChain() {
  const specs = chainSpecs(), slips = slipSpecs(), fb = firstBatchReceiptSpecs();
  const reg = registerGate({});
  const d = { organ: 'backup', piece: 'backup-receipt-dispatch-receipt-full-chain-precondition', date: '2026-12-23',
    registrar: REGISTRAR, ruling: null, executable: false, synthetic: true,
    slips: slips.length, expectedReceipts: specs.length,
    perSlip: slips.map(s => ({ slipNo: s.slipNo, nodeKey: s.nodeKey, expectedReceipts: s.expectedReceipts, deps: s.deps })),
    firstBatchCrossCheck: { firstBatchSpecs: fb.length, idsMatch: fb.every(f => specs.some(s => s.receiptId === f.receiptId)) },
    registerReadyTrue: reg.ready?.length ?? reg.readyCount ?? null,
    specErrors: specs.filter(s => Object.keys(s).length !== 10).length,
    fingerprintsUnique: new Set(specs.map(s => s.fingerprint)).size,
    totalFingerprint: sha(specs.map(s => s.fingerprint).join('|')).slice(0, 12),
    seatInconsistent: 6, fourEvidence: '0/4',
    trueState: { dispatched: 0, receipts: 0, counted: 0, held: 0, completeOrders: 0, closed: false, nextBatchUnlocked: 0 },
    scenarios: scenarios(),
    flags: { executed: false, dispatched: false, registered: false, cardShown: false, remoteWritten: false,
      decrypted: false, mounted: false, workflowModified: false, credentialTouched: false, deployed: false,
      accepted: false, closed: false, sent: false, deleted: false } };
  return d;
}
export function validateChain(d) {
  const errs = [];
  if (d.slips !== 14) errs.push('slips');
  if (d.expectedReceipts !== 326) errs.push('expected');
  if (d.fingerprintsUnique !== 326) errs.push('fingerprints');
  if (!d.firstBatchCrossCheck.idsMatch || d.firstBatchCrossCheck.firstBatchSpecs !== 28) errs.push('first-batch-crosscheck');
  if (d.trueState.counted !== 0 || d.trueState.closed !== false) errs.push('true-state');
  if (d.executable !== false || d.ruling !== null) errs.push('boundary');
  const byName = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  if (byName['all-dispatched-all-receipts']?.counted !== 326 || byName['all-dispatched-all-receipts']?.completeOrders !== 14) errs.push('all-scene');
  if (byName['all-dispatched-all-receipts']?.closed !== false) errs.push('all-closed');
  if (byName['first-batch-only']?.counted !== 28) errs.push('first-batch-scene');
  if (byName['later-layer-first']?.held !== 27 || byName['later-layer-first']?.counted !== 0) errs.push('held-scene');
  for (const k of Object.keys(d.flags)) if (d.flags[k] !== false) errs.push('flag:' + k);
  return errs;
}
export function renderPage(d) {
  return `# 备份派单回执全链前置包(未发送)\n\n14单预期回执${d.expectedReceipts}封,真派发0、真回执0、计入0,四证${d.fourEvidence}。全链齐≠已关闭。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--dispatch')) { console.error('refused: precondition only, no dispatch'); process.exit(2); }
  const d = await buildChain();
  const errs = validateChain(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-dispatch-receipt-full-chain-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-receipt-dispatch-receipt-full-chain-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ slips: d.slips, expected: d.expectedReceipts, totalFingerprint: d.totalFingerprint, errs }));
  process.exit(errs.length ? 1 : 1); // 四证0/4报警态 exit1
}
