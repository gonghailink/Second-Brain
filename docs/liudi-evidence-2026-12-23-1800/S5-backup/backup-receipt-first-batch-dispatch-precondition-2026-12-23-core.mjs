// 接口卡五栏：归件=器官backup｜功能=备份回执首批派单前置包(回执全链真前沿2单首批派发闸:登记ready∩裁席放行∩独立信∩指纹钉版,只读本地)｜输入=真调用上游派单登记slipSpecs/registerGate｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不删除、不真登记、不覆盖、不解密、不碰凭证、不弹卡。
// 真缺口:派单登记只判14单规格与ready2、总序只判前沿、旧首批派发只判施工批1四裁——回执全链首批2单
// 真派发资格(登记ready/放行封/独立letterRef/预期回执28封/解锁面/夜里离线/防重派)无一处实算;
// 同名件施工前文件0、开关账「备份回执首批派单」命中0。本包真调用上游registerGate派生ready,不复制登记判定、不改上游本体。
// 诚实口径:首批闸齐≠已派发≠已计入≠已关闭≠四证齐(仍0/4);executable恒false;
// 席位不一致6封(批3/5)待指挥官裁不擅自合并;证据只记面名不记凭证值。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { slipSpecs, registerGate, REGISTRAR } from './backup-dispatch-slip-registration-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
export const BATCH_SLIPS = () => slipSpecs().filter(s => s.frontier);
// 首批派发闸十判据(提案):登记ready/裁席放行approve非附条件/逐单独立letterRef/指纹钉版/
// 派发席=登记席≠裁席/用途必填/非夜里/非离线/未已派防重/无宣称无凭证键。
export function dispatchGate({ registrations = [], releases = [], dispatched = [], night = false, offline = false } = {}) {
  const batch = BATCH_SLIPS();
  const byNo = Object.fromEntries(batch.map(s => [s.slipNo, s]));
  const reg = registerGate({ registrations });
  const readySet = new Set(reg.ready);
  const invalid = [], dispatchable = [], seenRef = new Map();
  let duplicates = 0;
  for (const e of releases) {
    const errs = [];
    for (const k of Object.keys(e ?? {})) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('credential-field:' + k);
    if (e?.mutate === true || e?.deleteOriginal === true || e?.overwrite === true) errs.push('dispatch-must-be-readonly');
    const spec = byNo[e?.slipNo];
    if (!spec) errs.push('not-in-first-batch:' + e?.slipNo);
    else {
      if (!readySet.has(e.slipNo)) errs.push('not-registered-ready');
      if (e?.fingerprint !== spec.fingerprint) errs.push('fingerprint-drift');
      if (e?.rulerSeat !== spec.rulerSeat) errs.push('ruler-seat-mismatch');
    }
    if (e?.decision !== 'approve') errs.push('decision-not-approve:' + e?.decision);
    if (e?.conditional === true) errs.push('conditional-release-denied');
    if (!e?.letterRef) errs.push('letter-ref-missing');
    if (e?.dispatchSeat !== REGISTRAR) errs.push(e?.dispatchSeat === 'public' ? 'public-dispatch-denied' : 'dispatch-seat-mismatch');
    if (!e?.purpose || typeof e.purpose !== 'string' || e.purpose.length < 4) errs.push('purpose-required');
    if (night) errs.push('night-no-new-dispatch');
    if (offline) errs.push('offline-queue-only');
    if (dispatched.includes(e?.slipNo)) errs.push('already-dispatched');
    if (e?.dispatchedClaim === true || e?.closedClaim === true || e?.fourEvidenceClaim === true) errs.push('dispatch-claim-forbidden');
    if (!errs.length && seenRef.has(e.letterRef)) {
      if (seenRef.get(e.letterRef) === e.slipNo) { duplicates++; continue; }
      errs.push('letter-ref-shared-across-slips');
    }
    if (!errs.length && dispatchable.includes(e.slipNo)) { duplicates++; continue; }
    if (errs.length) { invalid.push({ slipNo: e?.slipNo ?? null, errs: [...new Set(errs)] }); continue; }
    seenRef.set(e.letterRef, e.slipNo);
    dispatchable.push(e.slipNo);
  }
  return { ready: reg.ready, dispatchable, invalid, duplicates,
    expectedReceipts: dispatchable.reduce((a, no) => a + byNo[no].expectedReceipts, 0),
    dispatched: 0, closed: false, deleted: false, executable: false };
}
export async function buildFirstBatch() {
  const batch = BATCH_SLIPS();
  const all = slipSpecs();
  let n = 0;
  const reg = slip => ({ registerRef: 'SIM-REG-' + (++n), registrarSeat: REGISTRAR,
    purpose: 'SIM-ONLY-register', slipNo: slip.slipNo, fingerprint: slip.fingerprint,
    antiDupeCode: slip.antiDupeCode, rulerSeat: slip.rulerSeat });
  const rel = (slip, extra = {}) => ({ letterRef: 'SIM-REL-' + (++n), slipNo: slip.slipNo,
    fingerprint: slip.fingerprint, rulerSeat: slip.rulerSeat, decision: 'approve',
    conditional: false, dispatchSeat: REGISTRAR, purpose: 'SIM-ONLY-release', ...extra });
  const regs = () => batch.map(reg);
  const rels = () => batch.map(s => rel(s));
  const mk = (name, opts) => ({ name, ...dispatchGate(opts) });
  const scenes = [
    mk('no-registration-no-release', {}),
    mk('registered-no-release', { registrations: regs() }),
    mk('release-without-registration-denied', { releases: rels() }),
    mk('full-first-batch-dispatchable-not-dispatched', { registrations: regs(), releases: rels() }),
    mk('one-slip-only', { registrations: regs(), releases: [rel(batch[0])] }),
    mk('seat-ruling-only', { registrations: regs(), releases: [rel(batch[1])] }),
    mk('duplicate-release-idempotent', { registrations: regs(), releases: [rel(batch[0]), rel(batch[0])] }),
    mk('shared-letter-ref-denied', { registrations: regs(), releases: [{ ...rel(batch[0]), letterRef: 'SIM-SHARED' }, { ...rel(batch[1]), letterRef: 'SIM-SHARED' }] }),
    mk('not-in-first-batch-denied', { registrations: all.map(reg), releases: [rel(all[2])] }),
    mk('conditional-denied', { registrations: regs(), releases: [rel(batch[0], { conditional: true })] }),
    mk('reject-denied', { registrations: regs(), releases: [rel(batch[0], { decision: 'reject' })] }),
    mk('deferred-denied', { registrations: regs(), releases: [rel(batch[0], { decision: 'deferred' })] }),
    mk('wrong-ruler-james-denied', { registrations: regs(), releases: [rel(batch[0], { rulerSeat: 'james' })] }),
    mk('fingerprint-drift-denied', { registrations: regs(), releases: [rel(batch[0], { fingerprint: 'deadbeef0000' })] }),
    mk('public-dispatch-denied', { registrations: regs(), releases: [rel(batch[0], { dispatchSeat: 'public' })] }),
    mk('purpose-missing', { registrations: regs(), releases: [{ ...rel(batch[0]), purpose: undefined }] }),
    mk('night-queued', { registrations: regs(), releases: rels(), night: true }),
    mk('offline-queued', { registrations: regs(), releases: rels(), offline: true }),
    mk('already-dispatched-denied', { registrations: regs(), releases: rels(), dispatched: [batch[0].slipNo] }),
    mk('dispatched-claim-denied', { registrations: regs(), releases: [rel(batch[0], { dispatchedClaim: true })] }),
    mk('closed-claim-denied', { registrations: regs(), releases: [rel(batch[0], { closedClaim: true })] }),
    mk('four-evidence-claim-denied', { registrations: regs(), releases: [rel(batch[0], { fourEvidenceClaim: true })] }),
    mk('mutate-denied', { registrations: regs(), releases: [rel(batch[0], { mutate: true })] }),
    mk('credential-field-invalid', { registrations: regs(), releases: [rel(batch[0], { apiToken: 'x' })] }),
  ];
  const d = {
    organ: 'backup', operator: REGISTRAR,
    batch: batch.map(s => ({ slipNo: s.slipNo, nodeKey: s.nodeKey, zh: s.zh,
      expectedReceipts: s.expectedReceipts, unlocks: s.unlocks, fingerprint: s.fingerprint })),
    batchCount: batch.length,
    expectedReceiptsTotal: batch.reduce((a, s) => a + s.expectedReceipts, 0),
    unlockTargets: [...new Set(batch.flatMap(s => s.unlocks))],
    gates: ['登记ready', '裁席放行approve', '非附条件', '逐单独立letterRef', '指纹钉版',
      '派发席=登记席≠裁席', '用途必填', '非夜里', '非离线', '未已派防重'],
    gateCount: 10, scenes,
    trueRegistrations: 0, trueReleases: 0, trueDispatched: 0, trueCounted: 0, fourEvidence: '0/4',
    seatMismatchReceipts: 6, seatMismatchBatches: [3, 5],
    judgement: 'receipt-first-batch-dispatch-precondition-awaiting-release',
    boundary: '首批闸齐≠已派发≠已计入≠已关闭≠四证齐(仍0/4);首批=真前沿2单ledger(预期回执27封)+席位裁定(1封)共28封提案,解锁fullchain与confirmation(后者仍等arrival),十闸提案,逐单独立letterRef,夜里/离线挂队不派,已派防重,宣称全挡,席位不一致6封(批3/5)待指挥官裁不擅自合并',
    executed: false, dispatched: false, registered: false, cardShown: false, remoteWritten: false,
    decrypted: false, mounted: false, workflowModified: false, credentialTouched: false,
    deployed: false, accepted: false, closed: false, sent: false, deleted: false, ruling: null,
  };
  d.fingerprint = sha(JSON.stringify(batch.map(s => s.fingerprint))).slice(0, 12);
  return d;
}
export function validateFirstBatch(d) {
  const errs = [];
  if (d.batchCount !== 2) errs.push('首批单数漂移');
  if (d.batch.map(b => b.nodeKey).join(',') !== 'ledger,seat-ruling') errs.push('首批构成漂移');
  if (d.expectedReceiptsTotal !== 28) errs.push('预期回执漂移:' + d.expectedReceiptsTotal);
  if (d.gateCount !== 10) errs.push('闸数漂移');
  if (d.seatMismatchReceipts !== 6 || d.seatMismatchBatches.join(',') !== '3,5') errs.push('席位不一致漂移');
  const sc = Object.fromEntries(d.scenes.map(s => [s.name, s]));
  const full = sc['full-first-batch-dispatchable-not-dispatched'];
  if (full?.dispatchable.length !== 2 || full?.expectedReceipts !== 28
    || full?.dispatched !== 0 || full?.closed !== false) errs.push('全首批漂移');
  if (sc['registered-no-release']?.dispatchable.length !== 0) errs.push('无放行漂移');
  if (sc['one-slip-only']?.expectedReceipts !== 27) errs.push('单单回执漂移');
  if (sc['seat-ruling-only']?.expectedReceipts !== 1) errs.push('席位裁定回执漂移');
  if (sc['duplicate-release-idempotent']?.dispatchable.length !== 1
    || sc['duplicate-release-idempotent']?.duplicates !== 1) errs.push('重复放行双记');
  if (sc['night-queued']?.dispatchable.length !== 0 || sc['offline-queued']?.dispatchable.length !== 0) errs.push('夜里离线漂移');
  if (sc['already-dispatched-denied']?.dispatchable.length !== 1) errs.push('防重派漂移');
  for (const nm of ['release-without-registration-denied', 'shared-letter-ref-denied',
    'not-in-first-batch-denied', 'conditional-denied', 'reject-denied', 'deferred-denied',
    'wrong-ruler-james-denied', 'fingerprint-drift-denied', 'public-dispatch-denied',
    'purpose-missing', 'dispatched-claim-denied', 'closed-claim-denied',
    'four-evidence-claim-denied', 'mutate-denied', 'credential-field-invalid'])
    if (!sc[nm]?.invalid?.length) errs.push(nm + '未挡');
  if (d.trueRegistrations || d.trueReleases || d.trueDispatched || d.trueCounted || d.fourEvidence !== '0/4') errs.push('真数漂移');
  for (const k of ['executed', 'dispatched', 'registered', 'cardShown', 'accepted', 'closed', 'sent', 'deleted'])
    if (d[k] !== false) errs.push(`${k}须false`);
  if (d.ruling !== null) errs.push('ruling须null');
  return errs;
}
export function renderPage(d) {
  return `# 备份回执首批派单前置包(2026-12-23,未发送)\n\n判定 ${d.judgement};首批${d.batchCount}单(${d.batch.map(b => b.slipNo + ' ' + b.nodeKey).join('+')},预期回执共${d.expectedReceiptsTotal}封提案,十闸),真登记0、真放行0、真派发0、席位不一致${d.seatMismatchReceipts}封(批${d.seatMismatchBatches.join('/')})待裁、四证0/4。\n\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--execute', '--dispatch', '--register', '--show-card', '--close', '--send', '--ack', '--deliver', '--return', '--archive', '--delete', '--query', '--export', '--import', '--audit', '--retain', '--purge', '--reconcile', '--order'].includes(x))) {
    console.error('拒绝:回执首批派单前置包只读本地不派发不真写'); process.exit(2);
  }
  const d = await buildFirstBatch();
  const errs = validateFirstBatch(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-first-batch-dispatch-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2) + '\n');
    writeFileSync(join(HERE, 'backup-receipt-first-batch-dispatch-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ judgement: d.judgement, batch: d.batch,
    expectedReceiptsTotal: d.expectedReceiptsTotal, unlockTargets: d.unlockTargets,
    scenes: d.scenes.map(s => `${s.name}:dispatchable${s.dispatchable.length}/invalid${s.invalid.length}`),
    fourEvidence: d.fourEvidence, fingerprint: d.fingerprint, validateErrs: errs }, null, 2));
  process.exit(1); // 四证0/4报警态
}
