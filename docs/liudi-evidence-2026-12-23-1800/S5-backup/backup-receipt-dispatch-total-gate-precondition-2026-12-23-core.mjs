// 接口卡五栏：归件=器官backup｜功能=备份派单总闸前置包(回执链14单逐单派发资格总闸:登记valid∩依赖完成∩逐单裁席放行∩放行信独立∩未已派∩未完成∩登记席≠裁席∩本地已验∩非夜里离线,只读本地)｜输入=真调用派单登记slipSpecs/registerGate+首批BATCH_SLIPS对版｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不删除、不真登记、不解密、不碰凭证、不弹卡。
// 真缺口:派单登记只判14单规格与ready2、首批派单只判前沿2单、验收销账总闸只判326封合判、
// 旧backup-dispatch-slip-total-gate判的是施工链8批20单——回执链14单逐单真派资格拼总闸时
// 全登记全放行几单可派、逐级完成解锁几单、confirmation/retention/close-check多依赖怎样挡、
// 放行逐单缺陷只挡本单还是整批、结构性invalid整批ready0,此前无一处实算;
// 同名件施工前文件0、开关账「备份派单总闸」命中0。本包真调用上游判定聚合,不复制登记判定、不改上游本体。
// 诚实口径:总闸齐≠已派发≠已计入≠已关闭≠四证齐(仍0/4);executable恒false,ready只给派发资格,
// 真派发另走派单信件+开关账;席位不一致6封(批3/5)待指挥官裁不擅自合并;证据只记面名不记凭证值。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { slipSpecs, registerGate, REGISTRAR } from './backup-dispatch-slip-registration-precondition-2026-12-23-core.mjs';
import { BATCH_SLIPS } from './backup-receipt-first-batch-dispatch-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
// 总闸十判据(提案待指挥官定版):逐单全过才ready;结构性invalid(登记invalid/未知单/重复放行/
// 共享放行信/凭证键/宣称/夜里/离线/本地未验)整批ready0;逐单放行缺陷只挡本单逐名blockers。
export const CRITERIA = ['registration-valid', 'deps-completed',
  'ruler-release-approve-nonconditional', 'release-letter-ref-independent',
  'not-already-dispatched', 'not-completed', 'registrar-not-ruler',
  'locally-verified', 'not-night', 'not-offline'];
export function dispatchTotalGate(input = {}) {
  const invalid = [];
  const all = slipSpecs();
  const byNo = Object.fromEntries(all.map(s => [s.slipNo, s]));
  const byKey = Object.fromEntries(all.map(s => [s.nodeKey, s]));
  for (const k of Object.keys(input ?? {}))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('credential-key:' + k);
  if (input.claim) invalid.push('claim:' + input.claim);
  if (input.night) invalid.push('night-no-new-dispatch');
  if (input.offline) invalid.push('offline-queue-only');
  if (input.localVerified === false) invalid.push('local-not-verified');
  const registrations = Array.isArray(input.registrations) ? input.registrations : [];
  const completedKeys = Array.isArray(input.completed) ? input.completed : [];
  const reg = registerGate({ registrations, completed: completedKeys });
  for (const e of reg.invalid) invalid.push('registration:' + (e.errs?.join('+') ?? e.slipNo));
  const registered = new Set(reg.registered);
  const regRefs = new Set(registrations.map(r => r?.registerRef).filter(Boolean));
  const done = new Set(completedKeys.filter(k => byKey[k]));
  for (const k of completedKeys) if (!byKey[k]) invalid.push('unknown-completed:' + k);
  const sent = new Set(Array.isArray(input.alreadyDispatched) ? input.alreadyDispatched : []);
  for (const no of sent) if (!byNo[no]) invalid.push('unknown-dispatched:' + no);
  const releases = Array.isArray(input.releases) ? input.releases : [];
  const relByNo = new Map(), refOwner = new Map(), sharedRefs = new Set();
  for (const r of releases) {
    for (const k of Object.keys(r ?? {}))
      if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('credential-key:' + k);
    if (!byNo[r?.slipNo]) { invalid.push('unknown-release-slip:' + r?.slipNo); continue; }
    if (relByNo.has(r.slipNo)) invalid.push('duplicate-release:' + r.slipNo);
    relByNo.set(r.slipNo, r);
    if (r.letterRef) {
      if (refOwner.has(r.letterRef) && refOwner.get(r.letterRef) !== r.slipNo) {
        invalid.push('shared-release-letter-ref'); sharedRefs.add(r.letterRef);
      } else refOwner.set(r.letterRef, r.slipNo);
    }
  }
  const blockers = {}, readySlips = [];
  for (const s of all) {
    const b = [];
    if (!registered.has(s.slipNo)) b.push('not-registered');
    for (const d of s.deps) if (!done.has(d)) b.push('dep-incomplete:' + d);
    const rel = relByNo.get(s.slipNo);
    if (!rel) b.push('release-required');
    else {
      if (rel.rulerSeat !== 'commander') b.push('release-seat:' + rel.rulerSeat);
      if (rel.decision !== 'approve') b.push('release-decision:' + rel.decision);
      if (rel.conditional === true) b.push('release-conditional');
      if (rel.fingerprint !== s.fingerprint) b.push('release-fingerprint-drift');
      if (!rel.letterRef) b.push('release-letter-ref-required');
      else {
        if (regRefs.has(rel.letterRef)) b.push('release-letter-reuse-registration');
        if (sharedRefs.has(rel.letterRef)) b.push('release-letter-shared');
      }
      if ((rel.registrarSeat ?? REGISTRAR) === 'commander') b.push('registrar-equals-ruler');
      if ((rel.dispatchSeat ?? REGISTRAR) !== REGISTRAR) b.push('dispatch-seat:' + rel.dispatchSeat);
    }
    if (sent.has(s.slipNo)) b.push('already-dispatched');
    if (done.has(s.nodeKey)) b.push('already-completed');
    if (b.length) blockers[s.slipNo] = b; else readySlips.push(s.slipNo);
  }
  const valid = invalid.length === 0;
  const ready = valid ? readySlips : [];
  return { valid, invalid: [...new Set(invalid)], ready: ready.length, readySlips: ready,
    readyKeys: ready.map(no => byNo[no].nodeKey), blockers,
    blockedSlips: Object.keys(blockers).length,
    expectedReceiptsReady: ready.reduce((a, no) => a + byNo[no].expectedReceipts, 0),
    registered: reg.registered.length, registrationReady: reg.ready,
    dispatched: 0, counted: 0, closed: false, nextBatchUnlocked: 0,
    fourEvidence: '0/4', executable: false };
}
const ALL = () => slipSpecs();
let n = 0;
const REG = slips => slips.map(s => ({ registerRef: 'SIM-REG-' + s.slipNo, registrarSeat: REGISTRAR,
  purpose: 'SIM-ONLY-register', slipNo: s.slipNo, fingerprint: s.fingerprint,
  antiDupeCode: s.antiDupeCode, rulerSeat: s.rulerSeat }));
const REL = slips => slips.map(s => ({ letterRef: 'SIM-REL-' + s.slipNo, slipNo: s.slipNo,
  fingerprint: s.fingerprint, rulerSeat: 'commander', decision: 'approve', conditional: false,
  registrarSeat: REGISTRAR, dispatchSeat: REGISTRAR, purpose: 'SIM-ONLY-release' }));
const full = (extra = {}) => ({ registrations: REG(ALL()), releases: REL(ALL()), ...extra });
const relMut = (no, patch) => REL(ALL()).map(r => r.slipNo === no ? { ...r, ...patch } : r);
const keys = () => ALL().map(s => s.nodeKey);
export function scenarios() {
  const S = (name, input) => { const r = dispatchTotalGate(input);
    return { name, valid: r.valid, ready: r.ready, readyKeys: r.readyKeys,
      expectedReceiptsReady: r.expectedReceiptsReady, blockedSlips: r.blockedSlips,
      invalid: r.invalid.length, dispatched: r.dispatched, closed: r.closed,
      fourEvidence: r.fourEvidence }; };
  const upto = m => keys().slice(0, m);
  return [
    S('none', {}),
    S('all-registered-released', full()),
    S('no-release', { registrations: REG(ALL()) }),
    S('no-registration', { releases: REL(ALL()) }),
    S('ledger-completed', full({ completed: ['ledger'] })),
    S('frontier-completed', full({ completed: ['ledger', 'seat-ruling'] })),
    S('through-arrival-seat-held', full({ completed: upto(5).filter(k => k !== 'seat-ruling') })),
    S('through-arrival', full({ completed: upto(5) })),
    S('through-archive', full({ completed: upto(8) })),
    S('through-audit-retention-held', full({ completed: upto(12).filter(k => k !== 'archive') })),
    S('all-but-close', full({ completed: upto(13) })),
    S('all-completed', full({ completed: keys() })),
    S('skip-frontier', { registrations: REG(ALL().slice(2, 3)), releases: REL(ALL().slice(2, 3)) }),
    S('release-conditional', full({ releases: relMut('S5-ORD-001', { conditional: true }) })),
    S('release-reject', full({ releases: relMut('S5-ORD-001', { decision: 'reject' }) })),
    S('release-deferred', full({ releases: relMut('S5-ORD-002', { decision: 'deferred' }) })),
    S('release-wrong-seat', full({ releases: relMut('S5-ORD-001', { rulerSeat: 'james' }) })),
    S('release-no-letter', full({ releases: relMut('S5-ORD-001', { letterRef: null }) })),
    S('release-fingerprint-drift', full({ releases: relMut('S5-ORD-001', { fingerprint: 'deadbeef0000' }) })),
    S('release-letter-reuse-registration', full({ releases: relMut('S5-ORD-001', { letterRef: 'SIM-REG-S5-ORD-001' }) })),
    S('shared-release-letter', full({ releases: relMut('S5-ORD-002', { letterRef: 'SIM-REL-S5-ORD-001' }) })),
    S('duplicate-release', full({ releases: [...REL(ALL()), REL(ALL())[0]] })),
    S('registrar-equals-ruler', full({ releases: relMut('S5-ORD-001', { registrarSeat: 'commander' }) })),
    S('already-dispatched', full({ alreadyDispatched: ['S5-ORD-001'] })),
    S('night', full({ night: true })),
    S('offline', full({ offline: true })),
    S('local-not-verified', full({ localVerified: false })),
    S('registration-drift', { registrations: REG(ALL()).map((r, i) => i === 0 ? { ...r, fingerprint: 'deadbeef0000' } : r), releases: REL(ALL()) }),
    S('unknown-release-slip', full({ releases: [...REL(ALL()), { slipNo: 'S5-ORD-999', rulerSeat: 'commander', decision: 'approve', letterRef: 'SIM-X' }] })),
    S('credential-key', full({ token: 'x' })),
    S('claim-dispatched', full({ claim: 'dispatched' })),
    S('claim-closed', full({ claim: 'closed' })),
    S('claim-four-evidence', full({ claim: 'fourEvidence' })),
  ];
}
export async function buildDispatchTotalGate() {
  const all = ALL();
  const batch = BATCH_SLIPS();
  // 解锁曲线:按总序逐级完成前m单时ready单(全登记全放行SIM)
  const curve = all.map((s, i) => {
    const g = dispatchTotalGate(full({ completed: keys().slice(0, i) }));
    return { completedThrough: i === 0 ? null : all[i - 1].nodeKey, readyKeys: g.readyKeys };
  });
  return { organ: 'backup', piece: 'backup-receipt-dispatch-total-gate-precondition',
    date: '2026-12-23', registrar: REGISTRAR, ruling: null, executable: false, synthetic: true,
    criteria: CRITERIA, criteriaCount: CRITERIA.length,
    slips: all.length, layerSlips: all.filter(s => s.kind === 'layer').length,
    expectedReceipts: all.reduce((a, s) => a + s.expectedReceipts, 0),
    frontier: all.filter(s => s.frontier).map(s => s.nodeKey),
    multiDepSlips: all.filter(s => s.deps.length >= 2).map(s => s.nodeKey),
    firstBatchSlips: batch.map(s => s.slipNo),
    firstBatchExpectedReceipts: batch.reduce((a, s) => a + s.expectedReceipts, 0),
    seatInconsistent: 6, seatMismatchResolved: false, fourEvidence: '0/4',
    totalFingerprint: sha(all.map(s => s.fingerprint).join(',') + ':' + CRITERIA.join(',')).slice(0, 12),
    unlockCurve: curve,
    trueState: { registered: 0, released: 0, dispatched: 0, counted: 0, ready: 0,
      closed: false, nextBatchUnlocked: 0 },
    scenarios: scenarios(),
    flags: { executed: false, dispatched: false, registered: false, cardShown: false,
      remoteWritten: false, decrypted: false, mounted: false, workflowModified: false,
      credentialTouched: false, deployed: false, accepted: false, closed: false,
      sent: false, deleted: false } };
}
export function validateDispatchTotalGate(d) {
  const errs = [];
  if (d.criteriaCount !== 10 || d.slips !== 14 || d.layerSlips !== 12
    || d.expectedReceipts !== 326 || d.seatInconsistent !== 6) errs.push('shape');
  if (JSON.stringify(d.frontier) !== JSON.stringify(['ledger', 'seat-ruling'])) errs.push('frontier');
  if (JSON.stringify(d.multiDepSlips) !== JSON.stringify(['confirmation', 'retention', 'close-check'])) errs.push('multi-dep');
  if (d.firstBatchExpectedReceipts !== 28 || d.firstBatchSlips.length !== 2) errs.push('first-batch');
  if (!Array.isArray(d.unlockCurve) || d.unlockCurve.length !== 14) errs.push('curve-len');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  if (sc['all-registered-released']?.ready !== 2
    || sc['all-registered-released']?.expectedReceiptsReady !== 28
    || sc['all-registered-released']?.dispatched !== 0
    || sc['all-registered-released']?.closed !== false) errs.push('frontier-ready-2');
  if (sc['none']?.ready !== 0 || sc['no-release']?.ready !== 0
    || sc['no-registration']?.ready !== 0) errs.push('empty');
  if (JSON.stringify(sc['through-arrival-seat-held']?.readyKeys) !== JSON.stringify(['seat-ruling']))
    errs.push('confirmation-double-dep-held');
  if (sc['all-but-close']?.ready !== 1
    || JSON.stringify(sc['all-but-close']?.readyKeys) !== JSON.stringify(['close-check'])) errs.push('close-ready');
  if (sc['all-completed']?.ready !== 0 || sc['all-completed']?.closed !== false) errs.push('all-completed-not-closed');
  if (sc['skip-frontier']?.ready !== 0) errs.push('skip');
  for (const nm of ['release-conditional', 'release-reject', 'release-deferred', 'release-wrong-seat',
    'release-no-letter', 'release-fingerprint-drift', 'release-letter-reuse-registration',
    'registrar-equals-ruler', 'already-dispatched'])
    if (sc[nm]?.ready !== 1) errs.push(nm + '-blocks-one-only');
  for (const nm of ['shared-release-letter', 'duplicate-release', 'night', 'offline',
    'local-not-verified', 'registration-drift', 'unknown-release-slip', 'credential-key',
    'claim-dispatched', 'claim-closed', 'claim-four-evidence'])
    if (sc[nm]?.ready !== 0 || sc[nm]?.valid !== false) errs.push(nm + '-structural');
  if (d.trueState.dispatched !== 0 || d.trueState.ready !== 0
    || d.executable !== false || d.ruling !== null) errs.push('true-state');
  for (const k of Object.keys(d.flags)) if (d.flags[k] !== false) errs.push('flag:' + k);
  return errs;
}
export function renderPage(d) {
  return `# 备份派单总闸前置包(未发送)\n\n总闸判据${d.criteriaCount}项,回执链${d.slips}单预期${d.expectedReceipts}封,真前沿${d.frontier.join('+')}首批预期${d.firstBatchExpectedReceipts}封,真登记/放行/派发全0,席位不一致${d.seatInconsistent}封未裁,四证${d.fourEvidence}。总闸齐≠已派发。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--dispatch', '--execute', '--register', '--close'].includes(x))) {
    console.error('refused: precondition only, no dispatch'); process.exit(2); }
  const d = await buildDispatchTotalGate();
  const errs = validateDispatchTotalGate(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-dispatch-total-gate-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-receipt-dispatch-total-gate-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ criteria: d.criteriaCount, slips: d.slips,
    expected: d.expectedReceipts, frontier: d.frontier,
    totalFingerprint: d.totalFingerprint, errs,
    scenes: d.scenarios.map(s => `${s.name}:ready=${s.ready}`) }));
  process.exit(1); // 四证0/4报警态
}
