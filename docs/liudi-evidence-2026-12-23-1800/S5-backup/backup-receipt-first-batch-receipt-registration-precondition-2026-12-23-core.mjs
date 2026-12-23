// 接口卡五栏：归件=器官backup｜功能=备份回执首批回执登记前置包(首批2单预期28封逐封登记闸,只读本地)｜输入=真调用上游首批派单dispatchGate/BATCH_SLIPS｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不删除、不真登记、不解密、不碰凭证、不弹卡。
// 真缺口:首批派单只判2单派发资格与预期28封——28封回执逐封登记什么(9字段/钉单指纹/独立letterRef/
// 裁席/证据引用)、未派先到/超额/同信复用/部分到齐怎样挡、28封齐是否等于已关闭,此前无实算;
// 同名件施工前文件0、开关账「备份回执首批回执登记」命中0。本包真调用dispatchGate派生可派单,不复制派单判定、不改上游本体。
// 诚实口径:回执登记齐≠已计入≠已关闭≠四证齐(仍0/4)≠下批自动解锁;executable恒false;
// 席位不一致6封(批3/5)待指挥官裁不擅自合并;证据只记面名不记凭证值。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BATCH_SLIPS, dispatchGate } from './backup-receipt-first-batch-dispatch-precondition-2026-12-23-core.mjs';
import { REGISTRAR } from './backup-dispatch-slip-registration-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
export function receiptSpecs() {
  const out = [];
  for (const slip of BATCH_SLIPS())
    for (let i = 1; i <= slip.expectedReceipts; i++) {
      const spec = { receiptId: `${slip.nodeKey}-${String(i).padStart(2, '0')}`, slipNo: slip.slipNo,
        nodeKey: slip.nodeKey, index: i, rulerSeat: slip.rulerSeat, registrarSeat: REGISTRAR,
        slipFingerprint: slip.fingerprint, channel: 'mesh-repo-events', unlocks: slip.unlocks };
      spec.fingerprint = sha(JSON.stringify(spec)).slice(0, 12);
      out.push(spec);
    }
  return out;
}
// 登记闸十判据(提案):已派先于回执/钉单指纹/裁席指挥官/approve非附条件/独立letterRef/
// 登记席≠裁席/证据引用必填/渠道mesh-repo-events/未超预期/无宣称无凭证键。
export function registrationGate({ registrations = [], releases = [], receipts = [] } = {}) {
  const specs = receiptSpecs(), byId = Object.fromEntries(specs.map(s => [s.receiptId, s]));
  const dispatched = new Set(dispatchGate({ registrations, releases }).dispatchable);
  const invalid = [], counted = [], seenRef = new Map(); let duplicates = 0;
  for (const e of receipts) {
    const errs = [];
    for (const k of Object.keys(e ?? {})) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('credential-field:' + k);
    const spec = byId[e?.receiptId];
    if (!spec) errs.push('unknown-receipt:' + e?.receiptId);
    else {
      if (!dispatched.has(spec.slipNo)) errs.push('receipt-before-dispatch');
      if (e?.slipFingerprint !== spec.slipFingerprint) errs.push('slip-fingerprint-drift');
      if (e?.rulerSeat !== spec.rulerSeat) errs.push('ruler-seat-mismatch');
      if (e?.registrarSeat !== REGISTRAR) errs.push('registrar-seat-mismatch');
    }
    if (e?.decision !== 'approve') errs.push('decision-not-approve:' + e?.decision);
    if (e?.conditional === true) errs.push('conditional-denied');
    if (!e?.letterRef) errs.push('letter-ref-missing');
    if (!e?.evidenceRef) errs.push('evidence-ref-missing');
    if (e?.channel !== 'mesh-repo-events') errs.push('channel-invalid:' + e?.channel);
    if (e?.countedClaim === true || e?.closedClaim === true || e?.fourEvidenceClaim === true || e?.nextBatchClaim === true) errs.push('registration-claim-forbidden');
    if (!errs.length && seenRef.has(e.letterRef)) {
      if (seenRef.get(e.letterRef) === e.receiptId) { duplicates++; continue; }
      errs.push('letter-ref-shared-across-receipts');
    }
    if (!errs.length && counted.includes(e.receiptId)) { duplicates++; continue; }
    if (errs.length) { invalid.push({ receiptId: e?.receiptId ?? null, errs: [...new Set(errs)] }); continue; }
    seenRef.set(e.letterRef, e.receiptId); counted.push(e.receiptId);
  }
  const complete = counted.length === specs.length && dispatched.size === 2;
  return { dispatchedSlips: [...dispatched], counted: counted.length, countedIds: counted,
    invalid, duplicates, complete, closed: false, nextBatchUnlocked: 0, executable: false };
}
export async function buildRegistration() {
  const batch = BATCH_SLIPS(), specs = receiptSpecs(); let n = 0;
  const reg = slip => ({ registerRef: 'SIM-REG-' + (++n), registrarSeat: REGISTRAR, purpose: 'SIM-ONLY-register',
    slipNo: slip.slipNo, fingerprint: slip.fingerprint, antiDupeCode: slip.antiDupeCode, rulerSeat: slip.rulerSeat });
  const rel = slip => ({ letterRef: 'SIM-REL-' + (++n), slipNo: slip.slipNo, fingerprint: slip.fingerprint,
    rulerSeat: slip.rulerSeat, decision: 'approve', conditional: false, dispatchSeat: REGISTRAR, purpose: 'SIM-ONLY-release' });
  const rcpt = (spec, extra = {}) => ({ receiptId: spec.receiptId, slipFingerprint: spec.slipFingerprint,
    rulerSeat: spec.rulerSeat, registrarSeat: REGISTRAR, decision: 'approve', conditional: false,
    letterRef: 'SIM-RCPT-' + (++n), evidenceRef: 'SIM-EVIDENCE', channel: 'mesh-repo-events', ...extra });
  const regs = () => batch.map(reg), rels = () => batch.map(rel), all = () => specs.map(s => rcpt(s));
  const mk = (name, opts) => ({ name, ...registrationGate(opts) });
  const scenes = [
    mk('no-dispatch-no-receipt', {}),
    mk('receipt-before-dispatch-denied', { receipts: all() }),
    mk('full-28-counted-not-closed', { registrations: regs(), releases: rels(), receipts: all() }),
    mk('ledger-only-27-partial', { registrations: regs(), releases: rels(), receipts: specs.slice(0, 27).map(s => rcpt(s)) }),
    mk('seat-ruling-only-1', { registrations: regs(), releases: rels(), receipts: [rcpt(specs[27])] }),
    mk('missing-one-27', { registrations: regs(), releases: rels(), receipts: specs.slice(1).map(s => rcpt(s)) }),
    mk('duplicate-idempotent', { registrations: regs(), releases: rels(), receipts: [rcpt(specs[0]), rcpt(specs[0])] }),
    mk('shared-letter-ref-denied', { registrations: regs(), releases: rels(), receipts: [{ ...rcpt(specs[0]), letterRef: 'SIM-SHARED' }, { ...rcpt(specs[1]), letterRef: 'SIM-SHARED' }] }),
    mk('unknown-receipt-denied', { registrations: regs(), releases: rels(), receipts: [rcpt({ ...specs[0], receiptId: 'ledger-99' })] }),
    mk('conditional-denied', { registrations: regs(), releases: rels(), receipts: [rcpt(specs[0], { conditional: true })] }),
    mk('reject-denied', { registrations: regs(), releases: rels(), receipts: [rcpt(specs[0], { decision: 'reject' })] }),
    mk('wrong-ruler-james-denied', { registrations: regs(), releases: rels(), receipts: [rcpt(specs[0], { rulerSeat: 'james' })] }),
    mk('registrar-equals-ruler-denied', { registrations: regs(), releases: rels(), receipts: [rcpt(specs[0], { registrarSeat: 'commander' })] }),
    mk('fingerprint-drift-denied', { registrations: regs(), releases: rels(), receipts: [rcpt(specs[0], { slipFingerprint: 'deadbeef0000' })] }),
    mk('evidence-missing', { registrations: regs(), releases: rels(), receipts: [{ ...rcpt(specs[0]), evidenceRef: undefined }] }),
    mk('letter-ref-missing', { registrations: regs(), releases: rels(), receipts: [{ ...rcpt(specs[0]), letterRef: undefined }] }),
    mk('chat-relay-denied', { registrations: regs(), releases: rels(), receipts: [rcpt(specs[0], { channel: 'chat-relay' })] }),
    mk('one-slip-dispatched-other-held', { registrations: regs(), releases: [rel(batch[0])], receipts: all() }),
    mk('closed-claim-denied', { registrations: regs(), releases: rels(), receipts: [rcpt(specs[0], { closedClaim: true })] }),
    mk('four-evidence-claim-denied', { registrations: regs(), releases: rels(), receipts: [rcpt(specs[0], { fourEvidenceClaim: true })] }),
    mk('next-batch-claim-denied', { registrations: regs(), releases: rels(), receipts: [rcpt(specs[0], { nextBatchClaim: true })] }),
    mk('credential-field-invalid', { registrations: regs(), releases: rels(), receipts: [rcpt(specs[0], { apiToken: 'x' })] }),
  ];
  const d = { organ: 'backup', operator: REGISTRAR, specs, specCount: specs.length,
    fieldsPerReceipt: 9, gateCount: 10,
    gates: ['已派先于回执', '钉单指纹', '裁席指挥官', 'approve非附条件', '独立letterRef', '登记席≠裁席', '证据引用必填', '渠道mesh-repo-events', '未超预期28封', '无宣称无凭证键'],
    scenes, trueDispatched: 0, trueReceipts: 0, trueCounted: 0, fourEvidence: '0/4',
    seatMismatchReceipts: 6, seatMismatchBatches: [3, 5],
    judgement: 'receipt-first-batch-receipt-registration-precondition-awaiting-receipts',
    boundary: '回执登记齐≠已计入≠已关闭≠四证齐(仍0/4)≠下批自动解锁;首批2单预期28封(ledger27+席位裁定1)逐封9字段十闸提案,未派先到/同信复用/聊天转达/宣称全挡,部分到齐只计部分,席位不一致6封(批3/5)待指挥官裁不擅自合并',
    executed: false, dispatched: false, registered: false, cardShown: false, remoteWritten: false,
    decrypted: false, mounted: false, workflowModified: false, credentialTouched: false,
    deployed: false, accepted: false, closed: false, sent: false, deleted: false, ruling: null };
  d.fingerprint = sha(JSON.stringify(specs.map(s => s.fingerprint))).slice(0, 12);
  return d;
}
export function validateRegistration(d) {
  const errs = [];
  if (d.specCount !== 28) errs.push('规格数漂移:' + d.specCount);
  if (new Set(d.specs.map(s => s.fingerprint)).size !== 28) errs.push('指纹不唯一');
  if (d.specs.filter(s => s.nodeKey === 'ledger').length !== 27) errs.push('ledger封数漂移');
  if (d.gateCount !== 10) errs.push('闸数漂移');
  const sc = Object.fromEntries(d.scenes.map(s => [s.name, s]));
  const full = sc['full-28-counted-not-closed'];
  if (full?.counted !== 28 || full?.complete !== true || full?.closed !== false || full?.nextBatchUnlocked !== 0) errs.push('全28漂移');
  if (sc['ledger-only-27-partial']?.counted !== 27 || sc['ledger-only-27-partial']?.complete !== false) errs.push('部分漂移');
  if (sc['seat-ruling-only-1']?.counted !== 1) errs.push('席位裁定漂移');
  if (sc['duplicate-idempotent']?.counted !== 1 || sc['duplicate-idempotent']?.duplicates !== 1) errs.push('重复双记');
  if (sc['one-slip-dispatched-other-held']?.counted !== 27) errs.push('单单派发漂移');
  for (const nm of ['receipt-before-dispatch-denied', 'shared-letter-ref-denied', 'unknown-receipt-denied',
    'conditional-denied', 'reject-denied', 'wrong-ruler-james-denied', 'registrar-equals-ruler-denied',
    'fingerprint-drift-denied', 'evidence-missing', 'letter-ref-missing', 'chat-relay-denied',
    'closed-claim-denied', 'four-evidence-claim-denied', 'next-batch-claim-denied', 'credential-field-invalid'])
    if (!sc[nm]?.invalid?.length) errs.push(nm + '未挡');
  if (d.trueDispatched || d.trueReceipts || d.trueCounted || d.fourEvidence !== '0/4') errs.push('真数漂移');
  for (const k of ['executed', 'dispatched', 'registered', 'cardShown', 'accepted', 'closed', 'sent', 'deleted'])
    if (d[k] !== false) errs.push(`${k}须false`);
  if (d.ruling !== null) errs.push('ruling须null');
  return errs;
}
export function renderPage(d) {
  return `# 备份回执首批回执登记前置包(2026-12-23,未发送)\n\n判定 ${d.judgement};首批2单预期${d.specCount}封逐封登记(9字段十闸),真派发0、真回执0、计入0、席位不一致${d.seatMismatchReceipts}封(批${d.seatMismatchBatches.join('/')})待裁、四证0/4。\n\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--execute', '--dispatch', '--register', '--show-card', '--close', '--send', '--ack', '--deliver', '--return', '--archive', '--delete', '--query', '--export', '--import', '--audit', '--retain', '--purge', '--reconcile', '--order'].includes(x))) {
    console.error('拒绝:回执首批回执登记前置包只读本地不派发不真写'); process.exit(2);
  }
  const d = await buildRegistration(); const errs = validateRegistration(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-first-batch-receipt-registration-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2) + '\n');
    writeFileSync(join(HERE, 'backup-receipt-first-batch-receipt-registration-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ judgement: d.judgement, specCount: d.specCount,
    scenes: d.scenes.map(s => `${s.name}:counted${s.counted}/invalid${s.invalid.length}`),
    fourEvidence: d.fourEvidence, fingerprint: d.fingerprint, validateErrs: errs }, null, 2));
  process.exit(1);
}
