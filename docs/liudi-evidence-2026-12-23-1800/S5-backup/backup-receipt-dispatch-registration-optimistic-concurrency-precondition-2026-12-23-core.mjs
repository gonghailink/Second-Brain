// 接口卡五栏：归件=器官backup｜功能=备份回执派单登记乐观并发前置包(回执链14单登记乐观并发面:两席同读一单后先后写谁赢/盲写挡/陈旧版本逐单冲突整批原子不应用不后写覆盖/未来版本伪造挡/同批同单自冲突/已完成终态写挡/版本跳版回退宣称挡/冲突后不重读重试挡/写席分级/载荷白名单/缺单部分核查/幂等/夜里离线/ack宣称,只读本地不真写不真应用)｜输入=真调用receiptDispatchRegistrationRateLimitGate取上游状态,本地版本基底与呈递写集CAS实算｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不真登记、不真应用、不外发、不删除、不碰凭证、不弹卡。
// 真缺口:限流配额只判三层配额与Retry-After,权限矩阵只判逐格定级,各登记面闸只各自声明ref异参复用挡——14单登记乐观并发面此前无一处实算(两席同读后先后写谁赢/盲写怎样挡/陈旧逐单冲突还是后写覆盖/未来版本伪造/同批自冲突/终态写/跳版回退/冲突重试不重读/整批一单冲突其余应用还是原子不应用);同名件施工前文件0、开关账「备份回执派单登记乐观」命中0(ERP乐观并发判ERP单,不混)。本包真调用上游限流闸取状态,本地CAS实算,不复制限流/矩阵/查询/登记判定、不改上游本体。
// 诚实口径:CAS齐≠已应用≠已登记≠已派发≠已计入≠已销账≠下批解锁≠四证齐(仍0/4);版本基底是状态派生提案,不证明真存储已有版本列;executable恒false;席位不一致6封待指挥官裁不擅自合并;预期326封不与台账27封混计(353整拒)。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rateLimitSpecs, receiptDispatchRegistrationRateLimitGate,
  OPERATIONS, SEATS, SALT_REF, AUDIENCES, LEVELS }
  from './backup-receipt-dispatch-registration-rate-limit-quota-precondition-2026-12-23-core.mjs';
import { registrationSpecs }
  from './backup-receipt-dispatch-registration-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential', 'privatekey', 'keyvalue', 'saltvalue', 'plaintext'];
export const REGISTRAR = 'liudi-s5';
export { OPERATIONS, SEATS, SALT_REF, AUDIENCES, LEVELS };
export const MODES = ['plan', 'verify'];
export const WRITE_SEATS = ['liudi-s5', 'commander'];
export const VERSION_BASE = { unregistered: 0, registered: 1, completed: 2 };
export const RETRY_CAP = 3, SLIP_CAP = 14, RATE_LIMIT = 10, WRITE_CAP = 14;
export const OPTIMISTIC_FIELDS = ['seq', 'slipNo', 'nodeKey', 'deps', 'frontier',
  'expectedReceipts', 'expectedEvents', 'expectedBucket', 'queryFingerprint',
  'rateLimitFingerprint', 'optimisticFingerprint'];
export const OUTPUT_FIELDS = ['writeCount', 'matchedCount', 'conflictCount',
  'wouldApply', 'currentVersionSum', 'newVersionSum', 'retryCap', 'writeCap',
  'terminalCount', 'atomicBatch', 'checksum'];
export const OPTIMISTIC_GATES = [
  '并发席分级:核查只认liudi-s5/批准只认指挥官自批挡,受众指挥官/James/其余五席,公开未知本席自发挡',
  '级别受众承上游闸:full只指挥官/masked只其余五席/James只summary,summary给五席挡',
  '写席只认liudi-s5与指挥官,James只汇总,同席公开未知作写席整拒',
  '每写必带expectedVersion,盲写整拒,版本须非负整数',
  '陈旧版本小于当前逐单具名冲突,整批原子不应用不后写覆盖',
  '未来版本大于当前整拒,伪造版本不放行',
  '同批同单重复写整拒自冲突,未知单整拒',
  '已完成终态不可写,版本基底未登记0已登记1已完成2提案',
  '版本只增新版本等于当前加一,跳版回退宣称整拒,强制覆盖整拒',
  '冲突重试须重读,重试上限3次,不重读重试整拒',
  '输出白名单11字段不带防重码/letterRef/证据/写集本体外带,呈递CAS表篡改逐名挡',
  '缺单标partialOptimisticConcurrency,单次14限速10,重复幂等ref异参复用挡,夜里离线挂队,只前置不改状态不产生ack不外发不覆盖不删原件,已应用宣称整拒'];
export function versionBaseFor(slip, registrations, completed) {
  if ((completed ?? []).includes(slip.nodeKey)) return VERSION_BASE.completed;
  const reg = new Set((registrations ?? []).map(r => r.slipNo));
  return reg.has(slip.slipNo) ? VERSION_BASE.registered : VERSION_BASE.unregistered;
}
export function evaluateCas(writes, currentVersions) {
  const matched = [], conflicts = [];
  for (const w of writes ?? []) {
    const cur = currentVersions[w.slipNo];
    if (w.expectedVersion === cur) matched.push(w.slipNo);
    else if (w.expectedVersion < cur) conflicts.push(`${w.slipNo}:${w.expectedVersion}<${cur}`);
  }
  const atomic = conflicts.length > 0;
  return { matched, conflicts, wouldApply: atomic ? 0 : matched.length,
    currentVersionSum: (writes ?? []).reduce((a, w) => a + (currentVersions[w.slipNo] ?? 0), 0),
    newVersionSum: atomic ? (writes ?? []).reduce((a, w) => a + (currentVersions[w.slipNo] ?? 0), 0)
      : matched.reduce((a, n) => a + currentVersions[n] + 1, 0) };
}
let _specs = null;
export function optimisticSpecs() { if (_specs) return _specs;
  _specs = rateLimitSpecs().map(s => {
    const spec = { seq: s.seq, slipNo: s.slipNo, nodeKey: s.nodeKey, deps: s.deps,
      frontier: s.frontier, expectedReceipts: s.expectedReceipts,
      expectedEvents: s.expectedEvents, expectedBucket: s.expectedBucket,
      queryFingerprint: s.queryFingerprint,
      rateLimitFingerprint: s.rateLimitFingerprint };
    spec.optimisticFingerprint = sha('optimistic:' + JSON.stringify(spec)).slice(0, 12);
    return spec;
  });
  return _specs;
}
export function receiptDispatchRegistrationOptimisticGate(input = {}) {
  const invalid = [];
  const specs = optimisticSpecs();
  const byNo = Object.fromEntries(specs.map(s => [s.slipNo, s]));
  const x = input.optimisticConcurrency ?? {};
  for (const k of Object.keys(input ?? {}))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('credential-key:' + k);
  for (const k of Object.keys(x ?? {}))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('credential-field:' + k);
  if (input.claim) invalid.push('claim:' + input.claim);
  if (input.claims?.expectedReceipts !== undefined && input.claims.expectedReceipts !== 326)
    invalid.push('claim-mismatch:expectedReceipts=' + input.claims.expectedReceipts + '!=326');
  if (input.claims?.ledgerAdditive === true)
    invalid.push('ledger-additive-forbidden:326+27=353');
  const mode = x.mode ?? 'plan';
  const registrations = input.registrations ?? [];
  const completed = input.completed ?? [];
  const currentVersions = {};
  for (const s of specs) currentVersions[s.slipNo] =
    x.currentVersions?.[s.slipNo] ?? versionBaseFor(s, registrations, completed);
  for (const [n, v] of Object.entries(x.currentVersions ?? {})) {
    if (!byNo[n]) invalid.push('current-version-unknown-slip:' + n);
    else if (!Number.isInteger(v) || v < 0) invalid.push('current-version-invalid:' + n);
  }
  const slipNos = Array.isArray(x.slips) ? x.slips : specs.map(s => s.slipNo);
  const defaultWrites = slipNos.filter(n => byNo[n]
    && !completed.includes(byNo[n].nodeKey))
    .map(n => ({ slipNo: n, expectedVersion: currentVersions[n], writerSeat: REGISTRAR }));
  const writes = Array.isArray(x.writes) ? x.writes : defaultWrites;
  if (!x.seat || !x.purpose || typeof x.purpose !== 'string' || x.purpose.length < 4
    || !x.optimisticRef || !x.viewLevel || !x.audience || !x.saltRef)
    invalid.push('optimistic-field-missing');
  if (!MODES.includes(mode)) invalid.push('mode-invalid:' + mode);
  if (x.seat && x.seat !== REGISTRAR) invalid.push('optimistic-seat-not-registrar:' + x.seat);
  if (x.viewLevel && !LEVELS.includes(x.viewLevel)) invalid.push('view-level-invalid:' + x.viewLevel);
  if (x.audience === 'public') invalid.push('public-audience-denied');
  else if (x.audience === REGISTRAR) invalid.push('self-share-denied');
  else if (x.audience && !AUDIENCES.includes(x.audience))
    invalid.push('audience-unknown:' + x.audience);
  if (x.viewLevel === 'full' && x.audience && x.audience !== 'commander')
    invalid.push('full-commander-only:' + x.audience);
  if (x.viewLevel === 'masked' && x.audience
    && (x.audience === 'commander' || x.audience === 'james'))
    invalid.push('masked-peer-seats-only:' + x.audience);
  if (x.viewLevel === 'summary' && x.audience
    && x.audience !== 'james' && x.audience !== 'commander')
    invalid.push('summary-james-commander-only:' + x.audience);
  if (x.saltRef && x.saltRef !== SALT_REF) invalid.push('saltref-unknown');
  if (x.viewLevel && x.viewLevel !== 'summary') {
    if (!x.approverSeat) invalid.push('approver-required');
    else if (x.approverSeat === x.seat) invalid.push('self-approve-forbidden');
    else if (x.approverSeat !== 'commander')
      invalid.push('approver-not-commander:' + x.approverSeat);
    if (x.approvalConditional === true) invalid.push('approval-conditional-forbidden');
    if (x.approvalVerdict && x.approvalVerdict !== 'approve')
      invalid.push('approval-not-approve:' + x.approvalVerdict);
  }
  if (!Array.isArray(writes)) invalid.push('writes-invalid');
  if (Array.isArray(writes) && writes.length > WRITE_CAP) invalid.push('writes-over-cap');
  if (Array.isArray(writes) && writes.length === 0 && x.writes !== undefined)
    invalid.push('writes-empty');
  const seenWrites = new Set();
  for (const w of Array.isArray(writes) ? writes : []) {
    const n = w?.slipNo;
    if (!byNo[n]) { invalid.push('write-slip-unknown:' + n); continue; }
    if (seenWrites.has(n)) invalid.push('write-duplicate-slip:' + n);
    seenWrites.add(n);
    const writer = w.writerSeat ?? REGISTRAR;
    if (!WRITE_SEATS.includes(writer)) invalid.push('writer-seat-denied:' + writer + ':' + n);
    if (w.blindWrite === true || w.expectedVersion === undefined || w.expectedVersion === null)
      invalid.push('blind-write-forbidden:' + n);
    else if (!Number.isInteger(w.expectedVersion) || w.expectedVersion < 0)
      invalid.push('expected-version-invalid:' + n);
    else if (w.expectedVersion > currentVersions[n])
      invalid.push(`future-version:${n}:${w.expectedVersion}>${currentVersions[n]}`);
    if (completed.includes(byNo[n].nodeKey)) invalid.push('terminal-completed-write:' + n);
    if (w.forceOverwrite === true) invalid.push('force-overwrite-forbidden:' + n);
    if (w.newVersionClaim !== undefined && Number.isInteger(w.expectedVersion)
      && w.newVersionClaim !== currentVersions[n] + 1)
      invalid.push(`version-claim-invalid:${n}:${w.newVersionClaim}!=${currentVersions[n] + 1}`);
    for (const f of ['antiDupeCode', 'letterRef', 'evidence', 'payload'])
      if (f in (w ?? {})) invalid.push('write-field-not-whitelisted:' + f + ':' + n);
  }
  if (x.retryCount !== undefined && (!Number.isInteger(x.retryCount) || x.retryCount < 0))
    invalid.push('retry-count-invalid');
  if ((x.retryCount ?? 0) > RETRY_CAP) invalid.push('retry-over-cap:' + x.retryCount);
  if ((x.retryCount ?? 0) > 0 && x.rereadDeclared !== true)
    invalid.push('retry-without-reread-forbidden');
  const cleanWrites = (Array.isArray(writes) ? writes : []).filter(w =>
    byNo[w?.slipNo] && Number.isInteger(w?.expectedVersion) && w.expectedVersion >= 0
    && w.expectedVersion <= currentVersions[w.slipNo]);
  const evaluated = evaluateCas(cleanWrites, currentVersions);
  if ((x.rateCount ?? 1) > RATE_LIMIT) invalid.push('rate-limit');
  const outputFields = Array.isArray(x.outputFields) && x.outputFields.length
    ? x.outputFields : OUTPUT_FIELDS;
  for (const f of outputFields)
    if (!OUTPUT_FIELDS.includes(f)) invalid.push('output-field-not-whitelisted:' + f);
  if (x.destination && x.destination !== 'local-evidence')
    invalid.push('external-destination:' + x.destination);
  if (x.persistClaim === true || x.registerClaim === true) invalid.push('persist-register-forbidden');
  if (x.deleteClaim === true) invalid.push('delete-forbidden');
  if (x.overwriteClaim === true) invalid.push('overwrite-forbidden');
  if (x.ackClaim === true) invalid.push('ack-forbidden');
  if (x.closedClaim === true || x.appliedClaim === true || x.casAppliedClaim === true
    || x.registeredClaim === true || x.fourEvidenceClaim === true || x.fullClaim === true)
    invalid.push('claim-forbidden');
  if (x.executeClaim === true || x.doApply === true) invalid.push('execute-forbidden');
  const rateLimit = { seat: REGISTRAR, approverSeat: 'commander',
    purpose: x.purpose, rateLimitRef: 'oc-rl-' + (x.optimisticRef ?? 'x'),
    viewLevel: x.viewLevel, audience: x.audience, saltRef: x.saltRef,
    usage: [{ seat: REGISTRAR, operation: 'query', used: 1 }] };
  if (x.viewLevel !== 'summary') rateLimit.slips = x.slips;
  const up = receiptDispatchRegistrationRateLimitGate(
    { rateLimit, registrations: input.registrations, completed: input.completed });
  if (!up.valid) invalid.push('upstream-invalid:' + up.invalid.slice(0, 2).join(','));
  let partialOptimisticConcurrency = false;
  if (x.viewLevel !== 'summary' && Array.isArray(x.slips))
    partialOptimisticConcurrency = x.slips.length > 0 && x.slips.length < specs.length;
  if (x.fullClaim === true && partialOptimisticConcurrency) invalid.push('partial-not-full');
  if (x.viewLevel === 'summary' && Array.isArray(x.slips) && x.slips.length)
    invalid.push('summary-with-slips');
  if (x.viewLevel === 'summary' && Array.isArray(x.writes) && x.writes.length)
    invalid.push('summary-with-writes');
  const queued = input.night === true || input.offline === true;
  let verify = null;
  if (mode === 'verify' && !x.presentedCas) invalid.push('presented-cas-required');
  if (x.presentedCas) {
    const p = x.presentedCas, mismatched = [];
    const expect = { writeCap: WRITE_CAP, retryCap: RETRY_CAP,
      versionUnregistered: 0, versionRegistered: 1, versionCompleted: 2,
      executeQuota: 0, blindWriteAllowed: false, atomicBatch: true };
    for (const f of Object.keys(expect)) if (p[f] !== expect[f]) mismatched.push(f);
    for (const k of Object.keys(p))
      if (!(k in expect)) invalid.push('presented-field-not-whitelisted:' + k);
    if (p.blindWriteAllowed === true) invalid.push('presented-blind-write-allowed');
    if (p.atomicBatch === false) invalid.push('presented-non-atomic-batch');
    if (typeof p.executeQuota === 'number' && p.executeQuota > 0)
      invalid.push('presented-execute-quota:' + p.executeQuota);
    if (mismatched.length) invalid.push('presented-mismatch:' + mismatched.join(','));
    verify = { mismatched, exact: mismatched.length === 0 };
  }
  const sig = JSON.stringify([x.seat, mode, x.viewLevel, x.audience, x.purpose, x.saltRef,
    Array.isArray(x.slips) ? [...x.slips].sort().join(',') : '',
    writes.map(w => `${w.slipNo}:${w.expectedVersion}:${w.writerSeat ?? REGISTRAR}`).sort().join(','),
    outputFields.join(',')]);
  let duplicates = 0;
  const seenRefs = input.seenOptimistic ?? {};
  if (x.optimisticRef && seenRefs[x.optimisticRef]) {
    if (seenRefs[x.optimisticRef] === sig) duplicates = 1;
    else invalid.push('optimistic-ref-reused-different');
  }
  const valid = invalid.length === 0;
  const active = valid && !queued;
  const casChecksum = sha(JSON.stringify([evaluated.matched, evaluated.conflicts,
    evaluated.wouldApply])).slice(0, 12);
  return { valid, invalid: [...new Set(invalid)], mode, viewLevel: x.viewLevel ?? null,
    matched: active ? up.matched : 0,
    exposed: active ? up.exposed : 0,
    suppressed: active ? up.suppressed : 0,
    partialOptimisticConcurrency: active ? partialOptimisticConcurrency : false,
    cas: active ? { writeCount: cleanWrites.length,
      matchedCount: evaluated.matched.length, conflictCount: evaluated.conflicts.length,
      conflicts: evaluated.conflicts, wouldApply: evaluated.wouldApply,
      currentVersionSum: evaluated.currentVersionSum,
      newVersionSum: evaluated.newVersionSum, retryCap: RETRY_CAP, writeCap: WRITE_CAP,
      terminalCount: completed.length, atomicBatch: true, checksum: casChecksum } : null,
    summary: active ? up.summary : null,
    verify: active ? verify : null,
    upstreamSummary: valid ? up.upstreamSummary : null,
    totalSlips: specs.length, expectedReceipts: 326, duplicates, queued,
    casApplied: false, applied: false, persisted: false,
    registered: false, ackProduced: false, stateMutated: false,
    credentialTouched: false, dispatched: 0, counted: 0, closed: false,
    nextBatchUnlocked: 0, fourEvidence: '0/4', executable: false };
}
const REG = specs => specs.map(s => ({ registerRef: 'SIM-RREG-' + s.slipNo,
  registrarSeat: REGISTRAR, purpose: 'SIM-ONLY-register', slipNo: s.slipNo,
  fingerprint: s.fingerprint, slipFingerprint: s.slipFingerprint,
  auditFingerprint: s.auditFingerprint, retentionFingerprint: s.retentionFingerprint,
  antiDupeCode: s.antiDupeCode, rulerSeat: s.rulerSeat, channel: s.channel }));
const FULL = () => REG(registrationSpecs());
const KEYS = () => optimisticSpecs().map(s => s.nodeKey);
const ALL = () => optimisticSpecs().map(s => s.slipNo);
const CANON_CAS = { writeCap: 14, retryCap: 3, versionUnregistered: 0,
  versionRegistered: 1, versionCompleted: 2, executeQuota: 0,
  blindWriteAllowed: false, atomicBatch: true };
const W = (slipNo, expectedVersion, extra = {}) =>
  ({ slipNo, expectedVersion, writerSeat: REGISTRAR, ...extra });
const C = (extra = {}, registrations = FULL(), completed) => {
  const base = { seat: REGISTRAR, approverSeat: 'commander', purpose: 'reg-optimistic',
    optimisticRef: 'oc1', viewLevel: 'masked', audience: 'liudi-s1', saltRef: SALT_REF,
    slips: ALL() };
  const merged = { ...base, ...extra };
  if (merged.viewLevel === 'summary' && !('slips' in extra)) delete merged.slips;
  return { optimisticConcurrency: merged, registrations, completed };
};
export function scenarios() {
  const S = (name, input) => { const r = receiptDispatchRegistrationOptimisticGate(input);
    return { name, valid: r.valid, matched: r.matched, exposed: r.exposed,
      suppressed: r.suppressed,
      partialOptimisticConcurrency: r.partialOptimisticConcurrency,
      cas: r.cas, summary: r.summary, verify: r.verify,
      upstreamSummary: r.upstreamSummary,
      duplicates: r.duplicates, queued: r.queued,
      casApplied: r.casApplied, applied: r.applied, closed: r.closed,
      invalid: r.invalid.slice(0, 3) }; };
  const sigFull = JSON.stringify([REGISTRAR, 'plan', 'masked', 'liudi-s1',
    'reg-optimistic', SALT_REF, [...ALL()].sort().join(','),
    ALL().map(n => `${n}:1:${REGISTRAR}`).sort().join(','), OUTPUT_FIELDS.join(',')]);
  const list = [
    S('full-registered-masked', C()),
    S('empty-unregistered-masked', C({}, [])),
    S('all-completed-masked', C({}, FULL(), KEYS())),
    S('frontier-completed-masked', C({}, FULL(), ['ledger', 'seat-ruling'])),
    S('partial-three', C({ slips: ALL().slice(0, 3) })),
    S('full-commander', C({ viewLevel: 'full', audience: 'commander' })),
    S('summary-james', C({ viewLevel: 'summary', audience: 'james' })),
    S('summary-commander', C({ viewLevel: 'summary', audience: 'commander' })),
    S('commander-writer', C({ writes: ALL().map(n => W(n, 1, { writerSeat: 'commander' })) })),
    S('stale-one-conflict-atomic', C({ writes: [W(ALL()[0], 0),
      ...ALL().slice(1).map(n => W(n, 1))] })),
    S('stale-all-conflict', C({ writes: ALL().map(n => W(n, 0)) })),
    S('concurrent-bump-then-match', C({ currentVersions: { [ALL()[0]]: 2 },
      writes: [W(ALL()[0], 2), ...ALL().slice(1).map(n => W(n, 1))] })),
    S('retry-reread', C({ retryCount: 1, rereadDeclared: true })),
    S('retry-at-cap', C({ retryCount: 3, rereadDeclared: true })),
    S('new-version-claim-ok', C({ writes: ALL().map(n => W(n, 1, { newVersionClaim: 2 })) })),
    S('output-fields-subset', C({ outputFields: ['wouldApply', 'conflictCount'] })),
    S('rate-boundary', C({ rateCount: 10 })),
    S('verify-exact', C({ mode: 'verify', presentedCas: { ...CANON_CAS } })),
    S('duplicate-idempotent', { ...C(), seenOptimistic: { oc1: sigFull } }),
    S('night-queue', { ...C(), night: true }),
    S('offline-queue', { ...C(), offline: true }),
    S('upstream-invalid', C({}, FULL().map((e, i) => i === 0 ? { ...e, fingerprint: 'deadbeef0000' } : e))),
    S('optimistic-seat-wrong', C({ seat: 'liudi-s1' })),
    S('approver-wrong', C({ approverSeat: 'liudi-s1' })),
    S('self-approve', C({ approverSeat: REGISTRAR })),
    S('approver-missing', (() => { const i = C(); delete i.optimisticConcurrency.approverSeat; return i; })()),
    S('approval-conditional', C({ approvalConditional: true })),
    S('approval-reject', C({ approvalVerdict: 'reject' })),
    S('audience-public', C({ audience: 'public' })),
    S('audience-unknown', C({ audience: 'nobody' })),
    S('audience-self', C({ audience: REGISTRAR })),
    S('full-to-peer', C({ viewLevel: 'full', audience: 'liudi-s1' })),
    S('full-to-james', C({ viewLevel: 'full', audience: 'james' })),
    S('masked-to-james', C({ audience: 'james' })),
    S('masked-to-commander', C({ audience: 'commander' })),
    S('summary-to-peer', C({ viewLevel: 'summary', audience: 'liudi-s1' })),
    S('view-level-invalid', C({ viewLevel: 'blurred' })),
    S('mode-invalid', C({ mode: 'apply' })),
    S('purpose-missing', (() => { const i = C(); delete i.optimisticConcurrency.purpose; return i; })()),
    S('ref-missing', (() => { const i = C(); delete i.optimisticConcurrency.optimisticRef; return i; })()),
    S('saltref-missing', (() => { const i = C(); delete i.optimisticConcurrency.saltRef; return i; })()),
    S('saltref-unknown', C({ saltRef: 'saltref:other-v9' })),
    S('blind-write-missing-version', C({ writes: [{ slipNo: ALL()[0], writerSeat: REGISTRAR }] })),
    S('blind-write-flag', C({ writes: [W(ALL()[0], 1, { blindWrite: true })] })),
    S('force-overwrite', C({ writes: [W(ALL()[0], 1, { forceOverwrite: true })] })),
    S('future-version', C({ writes: [W(ALL()[0], 2)] })),
    S('negative-version', C({ writes: [W(ALL()[0], -1)] })),
    S('fraction-version', C({ writes: [W(ALL()[0], 1.5)] })),
    S('duplicate-write-slip', C({ writes: [W(ALL()[0], 1), W(ALL()[0], 1)] })),
    S('write-slip-unknown', C({ writes: [W('S5-ORD-099', 1)] })),
    S('writes-empty', C({ writes: [] })),
    S('writes-over-cap', C({ writes: [...ALL().map(n => W(n, 1)), W(ALL()[0], 1)] })),
    S('writer-james', C({ writes: [W(ALL()[0], 1, { writerSeat: 'james' })] })),
    S('writer-peer', C({ writes: [W(ALL()[0], 1, { writerSeat: 'liudi-s1' })] })),
    S('writer-public', C({ writes: [W(ALL()[0], 1, { writerSeat: 'public' })] })),
    S('writer-unknown', C({ writes: [W(ALL()[0], 1, { writerSeat: 'nobody' })] })),
    S('terminal-completed-write', C({ writes: [W(ALL()[0], 2)] }, FULL(), [KEYS()[0]])),
    S('version-jump-claim', C({ writes: [W(ALL()[0], 1, { newVersionClaim: 3 })] })),
    S('version-rollback-claim', C({ writes: [W(ALL()[0], 1, { newVersionClaim: 1 })] })),
    S('retry-without-reread', C({ retryCount: 1 })),
    S('retry-over-cap', C({ retryCount: 4, rereadDeclared: true })),
    S('retry-negative', C({ retryCount: -1, rereadDeclared: true })),
    S('current-version-unknown-slip', C({ currentVersions: { 'S5-ORD-099': 1 } })),
    S('current-version-invalid', C({ currentVersions: { [ALL()[0]]: 1.5 } })),
    S('write-field-antidupe', C({ writes: [W(ALL()[0], 1, { antiDupeCode: 'x' })] })),
    S('write-field-letterref', C({ writes: [W(ALL()[0], 1, { letterRef: 'x' })] })),
    S('write-field-evidence', C({ writes: [W(ALL()[0], 1, { evidence: 'x' })] })),
    S('write-field-payload', C({ writes: [W(ALL()[0], 1, { payload: 'x' })] })),
    S('output-field-antidupe', C({ outputFields: ['wouldApply', 'antiDupeCode'] })),
    S('output-field-letterref', C({ outputFields: ['wouldApply', 'letterRef'] })),
    S('output-field-evidence', C({ outputFields: ['wouldApply', 'evidence'] })),
    S('output-field-writes', C({ outputFields: ['wouldApply', 'writes'] })),
    S('summary-with-slips', C({ viewLevel: 'summary', audience: 'james', slips: ALL() })),
    S('summary-with-writes', C({ viewLevel: 'summary', audience: 'james',
      writes: [W(ALL()[0], 1)] })),
    S('slips-missing', (() => { const i = C(); delete i.optimisticConcurrency.slips; return i; })()),
    S('slips-empty', C({ slips: [] })),
    S('slips-over-cap', C({ slips: [...ALL(), ALL()[0]] })),
    S('slip-unknown', C({ slips: ['S5-ORD-099'] })),
    S('slip-duplicate', C({ slips: [ALL()[0], ALL()[0]] })),
    S('verify-presented-missing', C({ mode: 'verify' })),
    S('verify-writecap-tampered', C({ mode: 'verify', presentedCas: { ...CANON_CAS, writeCap: 15 } })),
    S('verify-blind-tampered', C({ mode: 'verify', presentedCas: { ...CANON_CAS, blindWriteAllowed: true } })),
    S('verify-nonatomic-tampered', C({ mode: 'verify', presentedCas: { ...CANON_CAS, atomicBatch: false } })),
    S('verify-execute-tampered', C({ mode: 'verify', presentedCas: { ...CANON_CAS, executeQuota: 1 } })),
    S('verify-extra-field', C({ mode: 'verify', presentedCas: { ...CANON_CAS, antiDupeCode: 'x' } })),
    S('external-destination', C({ destination: 'public-web' })),
    S('rate-limit', C({ rateCount: 11 })),
    S('ref-reused-different', { ...C(), seenOptimistic: { oc1: 'other-sig' } }),
    S('persist-claim', C({ persistClaim: true })),
    S('ack-claim', C({ ackClaim: true })),
    S('applied-claim', C({ appliedClaim: true })),
    S('cas-applied-claim', C({ casAppliedClaim: true })),
    S('execute-claim', C({ doApply: true })),
    S('overwrite-claim', C({ overwriteClaim: true })),
    S('delete-claim', C({ deleteClaim: true })),
    S('credential-key', { ...C(), apiToken: 'x' }),
    S('claim-closed', { ...C(), claim: 'closed' }),
    S('expected-353', { ...C(), claims: { expectedReceipts: 353 } }),
    S('ledger-additive', { ...C(), claims: { ledgerAdditive: true } }),
  ];
  return list;
}
export async function buildReceiptDispatchRegistrationOptimistic() {
  const specs = optimisticSpecs();
  const totalFingerprint = sha(specs.map(s => s.optimisticFingerprint).join('|')).slice(0, 12);
  return { package: 'backup-receipt-dispatch-registration-optimistic-concurrency-precondition',
    date: '2026-12-23', organ: 'backup', operator: REGISTRAR,
    fields: OPTIMISTIC_FIELDS, outputFields: OUTPUT_FIELDS,
    operations: OPERATIONS, seats: SEATS, writeSeats: WRITE_SEATS,
    versionBase: VERSION_BASE, audiences: AUDIENCES, levels: LEVELS, modes: MODES,
    saltRef: SALT_REF,
    limits: { rateLimit: RATE_LIMIT, writeCap: WRITE_CAP, retryCap: RETRY_CAP },
    buckets: { low: specs.filter(s => s.expectedBucket === 'low').length,
      high: specs.filter(s => s.expectedBucket === 'high').length },
    gates: OPTIMISTIC_GATES, specs,
    slipCount: specs.length,
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    expectedEvents: specs.reduce((a, s) => a + s.expectedEvents, 0),
    frontier: specs.filter(s => s.frontier).map(s => s.nodeKey),
    totalFingerprint, seatInconsistent: 6, fourEvidence: '0/4',
    scenarios: scenarios(),
    trueState: { registered: 0, casApplied: 0, applied: 0, persisted: 0,
      dispatched: 0, receipts: 0, counted: 0, accepted: false, closed: false,
      nextBatchUnlocked: 0 },
    flags: { executed: false, dispatched: false, registered: false,
      casApplied: false, applied: false, persisted: false,
      cardShown: false, remoteWritten: false, mounted: false,
      workflowModified: false, credentialTouched: false, deployed: false,
      accepted: false, closed: false, sent: false, deleted: false },
    executable: false, ruling: null };
}
const BLOCKED = ['upstream-invalid', 'optimistic-seat-wrong', 'approver-wrong',
  'self-approve', 'approver-missing', 'approval-conditional', 'approval-reject',
  'audience-public', 'audience-unknown', 'audience-self', 'full-to-peer',
  'full-to-james', 'masked-to-james', 'masked-to-commander', 'summary-to-peer',
  'view-level-invalid', 'mode-invalid', 'purpose-missing', 'ref-missing',
  'saltref-missing', 'saltref-unknown', 'blind-write-missing-version',
  'blind-write-flag', 'force-overwrite', 'future-version', 'negative-version',
  'fraction-version', 'duplicate-write-slip', 'write-slip-unknown', 'writes-empty',
  'writes-over-cap', 'writer-james', 'writer-peer', 'writer-public', 'writer-unknown',
  'terminal-completed-write', 'version-jump-claim', 'version-rollback-claim',
  'retry-without-reread', 'retry-over-cap', 'retry-negative',
  'current-version-unknown-slip', 'current-version-invalid', 'write-field-antidupe',
  'write-field-letterref', 'write-field-evidence', 'write-field-payload',
  'output-field-antidupe', 'output-field-letterref', 'output-field-evidence',
  'output-field-writes', 'summary-with-slips', 'summary-with-writes', 'slips-missing',
  'slips-empty', 'slips-over-cap', 'slip-unknown', 'slip-duplicate',
  'verify-presented-missing', 'verify-writecap-tampered', 'verify-blind-tampered',
  'verify-nonatomic-tampered', 'verify-execute-tampered', 'verify-extra-field',
  'external-destination', 'rate-limit', 'ref-reused-different', 'persist-claim',
  'ack-claim', 'applied-claim', 'cas-applied-claim', 'execute-claim',
  'overwrite-claim', 'delete-claim', 'credential-key', 'claim-closed',
  'expected-353', 'ledger-additive'];
export function validateReceiptDispatchRegistrationOptimistic(d) {
  const errs = [];
  if (d.slipCount !== 14 || d.expectedReceipts !== 326 || d.expectedEvents !== 342
    || d.seatInconsistent !== 6 || d.fields.length !== 11
    || d.outputFields.length !== 11 || d.gates.length !== 12
    || d.operations.length !== 31 || d.seats.length !== 9
    || JSON.stringify(d.writeSeats) !== JSON.stringify(['liudi-s5', 'commander'])
    || d.versionBase.unregistered !== 0 || d.versionBase.registered !== 1
    || d.versionBase.completed !== 2
    || d.limits.writeCap !== 14 || d.limits.retryCap !== 3
    || d.saltRef !== SALT_REF
    || d.buckets.low !== 2 || d.buckets.high !== 12
    || JSON.stringify(d.audiences) !== JSON.stringify(AUDIENCES)
    || JSON.stringify(d.frontier) !== JSON.stringify(['ledger', 'seat-ruling'])
    || new Set(d.specs.map(s => s.optimisticFingerprint)).size !== 14
    || new Set(d.specs.map(s => s.slipNo)).size !== 14
    || d.specs.some(s => s.optimisticFingerprint === s.rateLimitFingerprint))
    errs.push('shape');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  const ok = (n, matched, exposed, suppressed, partial) => { const s = sc[n];
    if (!s?.valid || s.matched !== matched || s.exposed !== exposed
      || s.suppressed !== suppressed || s.partialOptimisticConcurrency !== partial
      || s.casApplied !== false || s.applied !== false || s.closed !== false) errs.push(n); };
  ok('full-registered-masked', 11, 11, 3, false);
  ok('empty-unregistered-masked', 12, 12, 2, false);
  ok('all-completed-masked', 12, 12, 2, false);
  ok('frontier-completed-masked', 10, 10, 4, false);
  ok('partial-three', 0, 0, 3, true);
  ok('full-commander', 14, 14, 0, false);
  ok('summary-james', 0, 0, 0, false);
  ok('summary-commander', 0, 0, 0, false);
  for (const n of ['commander-writer', 'stale-one-conflict-atomic',
    'stale-all-conflict', 'concurrent-bump-then-match', 'retry-reread',
    'retry-at-cap', 'new-version-claim-ok', 'output-fields-subset',
    'rate-boundary', 'verify-exact'])
    ok(n, 11, 11, 3, false);
  ok('night-queue', 0, 0, 0, false);
  ok('offline-queue', 0, 0, 0, false);
  const c = sc['full-registered-masked']?.cas;
  if (!c || c.writeCount !== 14 || c.matchedCount !== 14 || c.conflictCount !== 0
    || c.wouldApply !== 14 || c.currentVersionSum !== 14 || c.newVersionSum !== 28
    || c.retryCap !== 3 || c.writeCap !== 14 || c.terminalCount !== 0
    || c.atomicBatch !== true
    || sc['full-registered-masked']?.upstreamSummary?.ready !== 2
    || sc['full-registered-masked']?.upstreamSummary?.['registered-waiting-deps'] !== 12
    || sc['empty-unregistered-masked']?.upstreamSummary?.unregistered !== 14
    || sc['all-completed-masked']?.upstreamSummary?.completed !== 14) errs.push('cas-state');
  if (sc['empty-unregistered-masked']?.cas?.currentVersionSum !== 0
    || sc['empty-unregistered-masked']?.cas?.newVersionSum !== 14
    || sc['empty-unregistered-masked']?.cas?.wouldApply !== 14) errs.push('cas-unregistered');
  if (sc['all-completed-masked']?.cas?.writeCount !== 0
    || sc['all-completed-masked']?.cas?.terminalCount !== 14) errs.push('cas-terminal');
  if (sc['frontier-completed-masked']?.cas?.writeCount !== 12
    || sc['frontier-completed-masked']?.cas?.terminalCount !== 2) errs.push('cas-frontier');
  const stale = sc['stale-one-conflict-atomic']?.cas;
  if (!stale || stale.matchedCount !== 13 || stale.conflictCount !== 1
    || stale.wouldApply !== 0 || stale.newVersionSum !== stale.currentVersionSum)
    errs.push('cas-stale-atomic');
  if (sc['stale-all-conflict']?.cas?.conflictCount !== 14
    || sc['stale-all-conflict']?.cas?.wouldApply !== 0) errs.push('cas-stale-all');
  if (sc['verify-exact']?.verify?.exact !== true
    || sc['verify-exact']?.verify?.mismatched?.length !== 0) errs.push('verify-exact');
  if (sc['summary-james']?.summary?.ready !== '<3') errs.push('summary');
  if (!sc['night-queue']?.queued || !sc['offline-queue']?.queued) errs.push('queued');
  if (sc['duplicate-idempotent']?.duplicates !== 1 || !sc['duplicate-idempotent']?.valid)
    errs.push('dup');
  for (const n of BLOCKED) if (sc[n]?.valid) errs.push(n + '-not-blocked');
  if (d.trueState.registered !== 0 || d.trueState.casApplied !== 0
    || d.trueState.applied !== 0 || d.trueState.counted !== 0
    || d.executable !== false || d.ruling !== null) errs.push('true-state');
  for (const k of Object.keys(d.flags)) if (d.flags[k] !== false) errs.push('flag:' + k);
  return errs;
}
export function renderPage(d) {
  const c = d.scenarios.find(s => s.name === 'full-registered-masked')?.cas;
  return `# 备份回执派单登记乐观并发前置包(未发送)\n\n14单预期回执${d.expectedReceipts}封,CAS写${c?.writeCount}单对版${c?.matchedCount}冲突${c?.conflictCount}将应用${c?.wouldApply}仍casApplied=false未真应用,真登记0真应用0真派发0,席位不一致${d.seatInconsistent}封未裁,四证${d.fourEvidence}。CAS齐≠已应用≠已登记≠已销账。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--apply', '--cas', '--register', '--dispatch', '--execute', '--close', '--delete', '--persist', '--send'].includes(x))) {
    console.error('refused: precondition only, no apply/register/dispatch/delete/send'); process.exit(2); }
  const d = await buildReceiptDispatchRegistrationOptimistic();
  const errs = validateReceiptDispatchRegistrationOptimistic(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-optimistic-concurrency-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-optimistic-concurrency-precondition-page-2026-12-23.md'), renderPage(d));
  }
  const c = d.scenarios.find(s => s.name === 'full-registered-masked')?.cas;
  console.log(JSON.stringify({ slips: d.slipCount, expectedReceipts: d.expectedReceipts,
    expectedEvents: d.expectedEvents, frontier: d.frontier,
    totalFingerprint: d.totalFingerprint, cas: c, errs,
    scenes: d.scenarios.map(s => `${s.name}:valid=${s.valid},matched=${s.matched}`) }));
  process.exit(1); // 四证0/4报警态
}
