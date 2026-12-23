// 接口卡五栏：归件=器官backup｜功能=备份回执派单登记权限矩阵前置包(回执链14单登记权限矩阵面:31操作×9席位279格逐格定级/指挥官批准全量/James只汇总/登记席只提议不自批/同席只脱敏/公开全拒/执行格恒0前置不真执行/越权提级逐名挡/通配授权挡/临时授权期限与不超本格/转授链挡/呈递矩阵篡改逐名检出/输出白名单不带防重码/缺单部分核查/限速/幂等/夜里离线/ack宣称,只读本地不真授权不真执行)｜输入=真调用receiptDispatchRegistrationShardTransferGate取上游状态,本地逐格矩阵实算与呈递核查｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不真登记、不真授权、不外发、不删除、不碰凭证、不弹卡。
// 真缺口:各登记面闸只各自声明席位分级(谁提谁批谁看哪级),分片传输只判逐片重组,脱敏只判谁看哪级,水印只判逐行标记——14单登记权限矩阵面此前无一处实算(31操作对9席位逐格谁能提议/批准/看全量/看脱敏/看汇总/全拒无总表,越权提级/通配授权/临时授权超格/转授链/呈递矩阵篡改无实算);同名件施工前文件0、开关账「备份回执派单登记权限」命中0(ERP权限矩阵判ERP单、truepack权限判真包,不混)。本包真调用上游分片闸取状态,本地逐格实算,不复制分片/水印/脱敏/查询/登记判定、不改上游本体。
// 诚实口径:矩阵齐≠已授权≠已执行≠已登记≠已派发≠已计入≠已销账≠下批解锁≠四证齐(仍0/4);矩阵只是前置定级提案,真授权系统与真执行未证,执行格恒0;executable恒false;席位不一致6封待指挥官裁不擅自合并;预期326封不与台账27封混计(353整拒)。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { shardTransferSpecs, receiptDispatchRegistrationShardTransferGate, SALT_REF, AUDIENCES, LEVELS }
  from './backup-receipt-dispatch-registration-shard-transfer-precondition-2026-12-23-core.mjs';
import { registrationSpecs }
  from './backup-receipt-dispatch-registration-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential', 'privatekey', 'keyvalue', 'saltvalue', 'plaintext'];
export const REGISTRAR = 'liudi-s5';
export { SALT_REF, AUDIENCES, LEVELS };
export const MODES = ['plan', 'verify'];
export const OPERATIONS = ['archive', 'audit', 'clone', 'compare', 'compression',
  'decompression', 'decryption', 'deferral', 'encryption', 'export',
  'format-conversion', 'freeze', 'import', 'merge', 'notification', 'query',
  'recovery', 'redaction', 'reminder', 'retention', 'rollback', 'shard-transfer',
  'signature-verification', 'snapshot', 'split', 'subscription', 'total-order',
  'transfer', 'upgrade', 'validation', 'watermark'];
export const SEATS = ['commander', 'james', 'liudi-s1', 'liudi-s2', 'liudi-s3',
  'liudi-s4', 'liudi-s5', 'liudi-s6', 'public'];
export const CELL_LEVELS = ['approve', 'propose', 'view-full', 'view-masked',
  'view-summary', 'deny', 'execute'];
export const SLIP_CAP = 14, RATE_LIMIT = 10, CHECK_CAP = 279;
export const MAX_GRANT_HOURS = 720;
export const ACCESS_MATRIX_FIELDS = ['seq', 'slipNo', 'nodeKey', 'deps', 'frontier',
  'expectedReceipts', 'expectedEvents', 'expectedBucket', 'queryFingerprint',
  'shardTransferFingerprint', 'accessMatrixFingerprint'];
export const OUTPUT_FIELDS = ['operationCount', 'seatCount', 'cellCount',
  'approveCells', 'proposeCells', 'maskedCells', 'summaryCells', 'denyCells',
  'executeCells', 'checkedCells', 'escalationCount'];
export const ACCESS_MATRIX_GATES = [
  '矩阵席分级:核查只认liudi-s5/批准只认指挥官自批挡,受众指挥官/James/其余五席,公开未知本席自发挡',
  '级别受众承上游闸:full只指挥官/masked只其余五席/James只summary,summary给五席挡',
  '逐格定级31操作×9席位279格:指挥官approve/James只view-summary/登记席liudi-s5只propose/其余五席只view-masked/公开全deny',
  '执行格恒0:任何席位任何操作execute整拒,前置包不真执行不真授权,批准不等于执行',
  '登记席不自批:liudi-s5对任一操作approve/view-full整拒,提议与批准分离',
  '越权提级逐名挡:呈递核查级别不等于本格定级且非deny即提级整拒,降级为deny放行',
  '通配授权挡:操作或席位通配符整拒,授权须逐操作逐席位具名',
  '临时授权只认指挥官授出/单操作具名/期限1-720小时/不超本格定级,永久授权宣称整拒',
  '转授链挡:受授席再转授整拒,授权不可传递,同席代行整拒',
  '输出白名单11字段不带防重码/letterRef/证据/矩阵本体外带,呈递矩阵计数篡改逐名挡',
  '缺单标partialAccessMatrix部分核查不冒充全量,未知单重复单整拒,单次14限速10提案',
  '重复幂等accessMatrixRef异参复用覆盖挡,夜里离线挂队不核查,只前置不改状态不产生ack不外发不覆盖不删原件,已授权宣称整拒'];
export function cellLevel(seat, operation) {
  if (!SEATS.includes(seat) || !OPERATIONS.includes(operation)) return null;
  if (seat === 'commander') return 'approve';
  if (seat === 'james') return 'view-summary';
  if (seat === REGISTRAR) return 'propose';
  if (seat === 'public') return 'deny';
  return 'view-masked';
}
export function canonicalMatrix() {
  const cells = [];
  for (const operation of OPERATIONS)
    for (const seat of SEATS) cells.push({ operation, seat, level: cellLevel(seat, operation) });
  const counts = {};
  for (const c of cells) counts[c.level] = (counts[c.level] ?? 0) + 1;
  return { cells, counts, cellCount: cells.length,
    checksum: sha(cells.map(c => `${c.operation}:${c.seat}:${c.level}`).join('|')).slice(0, 12) };
}
export function evaluateChecks(checks) {
  const escalations = [], unknown = [];
  for (const c of checks ?? []) {
    const canon = cellLevel(c?.seat, c?.operation);
    if (canon === null || !CELL_LEVELS.includes(c?.level)) { unknown.push(c); continue; }
    if (c.level !== canon && c.level !== 'deny')
      escalations.push(`${c.seat}:${c.operation}:${c.level}!=${canon}`);
  }
  return { checked: (checks ?? []).length, escalations, unknown: unknown.length };
}
let _specs = null;
export function accessMatrixSpecs() { if (_specs) return _specs;
  _specs = shardTransferSpecs().map(s => {
    const spec = { seq: s.seq, slipNo: s.slipNo, nodeKey: s.nodeKey, deps: s.deps,
      frontier: s.frontier, expectedReceipts: s.expectedReceipts,
      expectedEvents: s.expectedEvents, expectedBucket: s.expectedBucket,
      queryFingerprint: s.queryFingerprint,
      shardTransferFingerprint: s.shardTransferFingerprint };
    spec.accessMatrixFingerprint = sha('access-matrix:' + JSON.stringify(spec)).slice(0, 12);
    return spec;
  });
  return _specs;
}
export function receiptDispatchRegistrationAccessMatrixGate(input = {}) {
  const invalid = [];
  const specs = accessMatrixSpecs();
  const matrix = canonicalMatrix();
  const x = input.accessMatrix ?? {};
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
  const checks = Array.isArray(x.checks) ? x.checks
    : matrix.cells.map(c => ({ seat: c.seat, operation: c.operation, level: c.level }));
  if (!x.seat || !x.purpose || typeof x.purpose !== 'string' || x.purpose.length < 4
    || !x.accessMatrixRef || !x.viewLevel || !x.audience || !x.saltRef)
    invalid.push('access-matrix-field-missing');
  if (!MODES.includes(mode)) invalid.push('mode-invalid:' + mode);
  if (x.seat && x.seat !== REGISTRAR) invalid.push('access-matrix-seat-not-registrar:' + x.seat);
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
  if (!Array.isArray(checks) || checks.length === 0) invalid.push('checks-empty');
  if (Array.isArray(checks) && checks.length > CHECK_CAP) invalid.push('checks-over-cap');
  const seenCells = new Set();
  for (const c of Array.isArray(checks) ? checks : []) {
    if (c?.seat === '*' || c?.operation === '*') { invalid.push('wildcard-grant-forbidden'); continue; }
    const key = `${c?.seat}:${c?.operation}`;
    if (seenCells.has(key)) invalid.push('check-duplicate:' + key);
    seenCells.add(key);
    if (!SEATS.includes(c?.seat)) invalid.push('check-seat-unknown:' + c?.seat);
    if (!OPERATIONS.includes(c?.operation)) invalid.push('check-operation-unknown:' + c?.operation);
    if (!CELL_LEVELS.includes(c?.level)) invalid.push('check-level-unknown:' + c?.level);
    if (c?.level === 'execute') invalid.push('execute-cell-forbidden:' + key);
  }
  const evaluated = evaluateChecks(Array.isArray(checks) ? checks : []);
  for (const e of evaluated.escalations) invalid.push('escalation:' + e);
  if (x.grant) {
    const g = x.grant;
    if (g.grantor !== 'commander') invalid.push('grantor-not-commander:' + g.grantor);
    if (g.operation === '*' || g.grantee === '*') invalid.push('wildcard-grant-forbidden');
    if (!SEATS.includes(g.grantee)) invalid.push('grantee-unknown:' + g.grantee);
    if (!OPERATIONS.includes(g.operation)) invalid.push('grant-operation-unknown:' + g.operation);
    if (!CELL_LEVELS.includes(g.level)) invalid.push('grant-level-unknown:' + g.level);
    if (g.level === 'execute') invalid.push('execute-cell-forbidden:grant');
    if (!Number.isInteger(g.hours) || g.hours < 1 || g.hours > MAX_GRANT_HOURS)
      invalid.push('grant-hours-out-of-range:' + g.hours);
    if (g.permanent === true) invalid.push('permanent-grant-forbidden');
    if (g.redelegate === true || (g.chainDepth ?? 0) > 0) invalid.push('redelegation-forbidden');
    const canon = cellLevel(g.grantee, g.operation);
    if (canon && g.level !== canon && g.level !== 'deny')
      invalid.push(`grant-exceeds-cell:${g.grantee}:${g.operation}:${g.level}!=${canon}`);
  }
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
  if (x.closedClaim === true || x.grantedClaim === true || x.authorizedClaim === true
    || x.registeredClaim === true || x.fourEvidenceClaim === true || x.fullClaim === true)
    invalid.push('claim-forbidden');
  if (x.executeClaim === true || x.doGrant === true) invalid.push('execute-forbidden');
  const shardTransfer = { seat: REGISTRAR, approverSeat: 'commander',
    purpose: x.purpose, shardTransferRef: 'am-st-' + (x.accessMatrixRef ?? 'x'),
    viewLevel: x.viewLevel, audience: x.audience, saltRef: x.saltRef, chunkBytes: 512 };
  if (x.viewLevel !== 'summary') shardTransfer.slips = x.slips;
  const up = receiptDispatchRegistrationShardTransferGate(
    { shardTransfer, registrations: input.registrations, completed: input.completed });
  if (!up.valid) invalid.push('upstream-invalid:' + up.invalid.slice(0, 2).join(','));
  let partialAccessMatrix = false;
  if (x.viewLevel !== 'summary' && Array.isArray(x.slips))
    partialAccessMatrix = x.slips.length > 0 && x.slips.length < specs.length;
  if (x.fullClaim === true && partialAccessMatrix) invalid.push('partial-not-full');
  if (x.viewLevel === 'summary' && Array.isArray(x.slips) && x.slips.length)
    invalid.push('summary-with-slips');
  const queued = input.night === true || input.offline === true;
  let verify = null;
  if (mode === 'verify' && !x.presentedCounts) invalid.push('presented-counts-required');
  if (x.presentedCounts) {
    const p = x.presentedCounts, mismatched = [];
    const expect = { approve: 31, propose: 31, 'view-masked': 155,
      'view-summary': 31, deny: 31, execute: 0, 'view-full': 0, cellCount: 279 };
    for (const f of Object.keys(expect)) if (p[f] !== expect[f]) mismatched.push(f);
    for (const k of Object.keys(p))
      if (!(k in expect)) invalid.push('presented-field-not-whitelisted:' + k);
    if (typeof p.execute === 'number' && p.execute > 0)
      invalid.push('presented-execute-cells:' + p.execute);
    if (mismatched.length) invalid.push('presented-mismatch:' + mismatched.join(','));
    verify = { mismatched, exact: mismatched.length === 0 };
  }
  const sig = JSON.stringify([x.seat, mode, x.viewLevel, x.audience, x.purpose, x.saltRef,
    Array.isArray(x.slips) ? [...x.slips].sort().join(',') : '',
    checks.map(c => `${c.seat}:${c.operation}:${c.level}`).sort().join(','),
    x.grant ? JSON.stringify(x.grant) : '', outputFields.join(',')]);
  let duplicates = 0;
  const seenRefs = input.seenAccessMatrices ?? {};
  if (x.accessMatrixRef && seenRefs[x.accessMatrixRef]) {
    if (seenRefs[x.accessMatrixRef] === sig) duplicates = 1;
    else invalid.push('access-matrix-ref-reused-different');
  }
  const valid = invalid.length === 0;
  const active = valid && !queued;
  return { valid, invalid: [...new Set(invalid)], mode, viewLevel: x.viewLevel ?? null,
    matched: active ? up.matched : 0,
    exposed: active ? up.exposed : 0,
    suppressed: active ? up.suppressed : 0,
    partialAccessMatrix: active ? partialAccessMatrix : false,
    matrix: active ? { operationCount: OPERATIONS.length, seatCount: SEATS.length,
      cellCount: matrix.cellCount, approveCells: matrix.counts.approve ?? 0,
      proposeCells: matrix.counts.propose ?? 0,
      maskedCells: matrix.counts['view-masked'] ?? 0,
      summaryCells: matrix.counts['view-summary'] ?? 0,
      denyCells: matrix.counts.deny ?? 0, executeCells: matrix.counts.execute ?? 0,
      checkedCells: evaluated.checked, escalationCount: evaluated.escalations.length,
      checksum: matrix.checksum } : null,
    summary: active ? up.summary : null,
    verify: active ? verify : null,
    upstreamSummary: valid ? up.upstreamSummary : null,
    totalSlips: specs.length, expectedReceipts: 326, duplicates, queued,
    granted: false, authorized: false, persisted: false,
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
const KEYS = () => accessMatrixSpecs().map(s => s.nodeKey);
const ALL = () => accessMatrixSpecs().map(s => s.slipNo);
const CANON_COUNTS = { approve: 31, propose: 31, 'view-masked': 155,
  'view-summary': 31, deny: 31, execute: 0, 'view-full': 0, cellCount: 279 };
const C = (extra = {}, registrations = FULL(), completed) => {
  const base = { seat: REGISTRAR, approverSeat: 'commander', purpose: 'reg-access-matrix',
    accessMatrixRef: 'am1', viewLevel: 'masked', audience: 'liudi-s1', saltRef: SALT_REF,
    slips: ALL() };
  const merged = { ...base, ...extra };
  if (merged.viewLevel === 'summary' && !('slips' in extra)) delete merged.slips;
  return { accessMatrix: merged, registrations, completed };
};
export function scenarios() {
  const S = (name, input) => { const r = receiptDispatchRegistrationAccessMatrixGate(input);
    return { name, valid: r.valid, matched: r.matched, exposed: r.exposed,
      suppressed: r.suppressed, partialAccessMatrix: r.partialAccessMatrix,
      matrix: r.matrix, summary: r.summary, verify: r.verify,
      upstreamSummary: r.upstreamSummary,
      duplicates: r.duplicates, queued: r.queued,
      granted: r.granted, authorized: r.authorized, closed: r.closed,
      invalid: r.invalid.slice(0, 3) }; };
  const cells = canonicalMatrix().cells;
  const sigFull = JSON.stringify([REGISTRAR, 'plan', 'masked', 'liudi-s1',
    'reg-access-matrix', SALT_REF, [...ALL()].sort().join(','),
    cells.map(c => `${c.seat}:${c.operation}:${c.level}`).sort().join(','), '',
    OUTPUT_FIELDS.join(',')]);
  const list = [
    S('full-registered-masked-allcells', C()),
    S('empty-unregistered-masked', C({}, [])),
    S('all-completed-masked', C({}, FULL(), KEYS())),
    S('frontier-completed-masked', C({}, FULL(), ['ledger', 'seat-ruling'])),
    S('partial-three', C({ slips: ALL().slice(0, 3) })),
    S('full-commander', C({ viewLevel: 'full', audience: 'commander' })),
    S('summary-james', C({ viewLevel: 'summary', audience: 'james' })),
    S('summary-commander', C({ viewLevel: 'summary', audience: 'commander' })),
    S('check-commander-approve', C({ checks: [{ seat: 'commander', operation: 'encryption', level: 'approve' }] })),
    S('check-james-summary', C({ checks: [{ seat: 'james', operation: 'query', level: 'view-summary' }] })),
    S('check-registrar-propose', C({ checks: [{ seat: 'liudi-s5', operation: 'archive', level: 'propose' }] })),
    S('check-peer-masked', C({ checks: [{ seat: 'liudi-s3', operation: 'export', level: 'view-masked' }] })),
    S('check-public-deny', C({ checks: [{ seat: 'public', operation: 'query', level: 'deny' }] })),
    S('check-downgrade-deny', C({ checks: [{ seat: 'commander', operation: 'query', level: 'deny' }] })),
    S('grant-reaffirm-720h', C({ grant: { grantor: 'commander', grantee: 'liudi-s1', operation: 'query', level: 'view-masked', hours: 720 } })),
    S('grant-1h', C({ grant: { grantor: 'commander', grantee: 'james', operation: 'query', level: 'view-summary', hours: 1 } })),
    S('output-fields-subset', C({ outputFields: ['cellCount', 'executeCells'] })),
    S('rate-boundary', C({ rateCount: 10 })),
    S('verify-exact', C({ mode: 'verify', presentedCounts: { ...CANON_COUNTS } })),
    S('duplicate-idempotent', { ...C(), seenAccessMatrices: { am1: sigFull } }),
    S('night-queue', { ...C(), night: true }),
    S('offline-queue', { ...C(), offline: true }),
    S('upstream-invalid', C({}, FULL().map((e, i) => i === 0 ? { ...e, fingerprint: 'deadbeef0000' } : e))),
    S('access-matrix-seat-wrong', C({ seat: 'liudi-s1' })),
    S('approver-wrong', C({ approverSeat: 'liudi-s1' })),
    S('self-approve', C({ approverSeat: REGISTRAR })),
    S('approver-missing', (() => { const i = C(); delete i.accessMatrix.approverSeat; return i; })()),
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
    S('mode-invalid', C({ mode: 'enforce' })),
    S('purpose-missing', (() => { const i = C(); delete i.accessMatrix.purpose; return i; })()),
    S('ref-missing', (() => { const i = C(); delete i.accessMatrix.accessMatrixRef; return i; })()),
    S('saltref-missing', (() => { const i = C(); delete i.accessMatrix.saltRef; return i; })()),
    S('saltref-unknown', C({ saltRef: 'saltref:other-v9' })),
    S('escalation-james-full', C({ checks: [{ seat: 'james', operation: 'query', level: 'view-full' }] })),
    S('escalation-james-approve', C({ checks: [{ seat: 'james', operation: 'archive', level: 'approve' }] })),
    S('escalation-peer-approve', C({ checks: [{ seat: 'liudi-s1', operation: 'export', level: 'approve' }] })),
    S('escalation-peer-propose', C({ checks: [{ seat: 'liudi-s2', operation: 'import', level: 'propose' }] })),
    S('escalation-peer-full', C({ checks: [{ seat: 'liudi-s6', operation: 'decryption', level: 'view-full' }] })),
    S('escalation-registrar-approve', C({ checks: [{ seat: 'liudi-s5', operation: 'encryption', level: 'approve' }] })),
    S('escalation-registrar-full', C({ checks: [{ seat: 'liudi-s5', operation: 'query', level: 'view-full' }] })),
    S('escalation-public-masked', C({ checks: [{ seat: 'public', operation: 'query', level: 'view-masked' }] })),
    S('escalation-public-summary', C({ checks: [{ seat: 'public', operation: 'query', level: 'view-summary' }] })),
    S('execute-commander', C({ checks: [{ seat: 'commander', operation: 'archive', level: 'execute' }] })),
    S('execute-registrar', C({ checks: [{ seat: 'liudi-s5', operation: 'recovery', level: 'execute' }] })),
    S('wildcard-operation', C({ checks: [{ seat: 'liudi-s1', operation: '*', level: 'view-masked' }] })),
    S('wildcard-seat', C({ checks: [{ seat: '*', operation: 'query', level: 'deny' }] })),
    S('check-seat-unknown', C({ checks: [{ seat: 'nobody', operation: 'query', level: 'deny' }] })),
    S('check-operation-unknown', C({ checks: [{ seat: 'james', operation: 'delete-all', level: 'deny' }] })),
    S('check-level-unknown', C({ checks: [{ seat: 'james', operation: 'query', level: 'admin' }] })),
    S('check-duplicate', C({ checks: [{ seat: 'james', operation: 'query', level: 'view-summary' }, { seat: 'james', operation: 'query', level: 'view-summary' }] })),
    S('checks-empty', C({ checks: [] })),
    S('grantor-not-commander', C({ grant: { grantor: 'liudi-s5', grantee: 'liudi-s1', operation: 'query', level: 'view-masked', hours: 24 } })),
    S('grant-exceeds-cell', C({ grant: { grantor: 'commander', grantee: 'liudi-s1', operation: 'export', level: 'approve', hours: 24 } })),
    S('grant-james-full', C({ grant: { grantor: 'commander', grantee: 'james', operation: 'query', level: 'view-full', hours: 24 } })),
    S('grant-execute', C({ grant: { grantor: 'commander', grantee: 'liudi-s5', operation: 'archive', level: 'execute', hours: 24 } })),
    S('grant-wildcard', C({ grant: { grantor: 'commander', grantee: 'liudi-s1', operation: '*', level: 'view-masked', hours: 24 } })),
    S('grant-hours-over', C({ grant: { grantor: 'commander', grantee: 'liudi-s1', operation: 'query', level: 'view-masked', hours: 721 } })),
    S('grant-hours-zero', C({ grant: { grantor: 'commander', grantee: 'liudi-s1', operation: 'query', level: 'view-masked', hours: 0 } })),
    S('grant-permanent', C({ grant: { grantor: 'commander', grantee: 'liudi-s1', operation: 'query', level: 'view-masked', hours: 24, permanent: true } })),
    S('grant-redelegate', C({ grant: { grantor: 'commander', grantee: 'liudi-s1', operation: 'query', level: 'view-masked', hours: 24, redelegate: true } })),
    S('grant-chain', C({ grant: { grantor: 'commander', grantee: 'liudi-s1', operation: 'query', level: 'view-masked', hours: 24, chainDepth: 2 } })),
    S('output-field-antidupe', C({ outputFields: ['cellCount', 'antiDupeCode'] })),
    S('output-field-letterref', C({ outputFields: ['cellCount', 'letterRef'] })),
    S('output-field-evidence', C({ outputFields: ['cellCount', 'evidence'] })),
    S('output-field-cells', C({ outputFields: ['cellCount', 'cells'] })),
    S('summary-with-slips', C({ viewLevel: 'summary', audience: 'james', slips: ALL() })),
    S('slips-missing', (() => { const i = C(); delete i.accessMatrix.slips; return i; })()),
    S('slips-empty', C({ slips: [] })),
    S('slips-over-cap', C({ slips: [...ALL(), ALL()[0]] })),
    S('slip-unknown', C({ slips: ['S5-ORD-099'] })),
    S('slip-duplicate', C({ slips: [ALL()[0], ALL()[0]] })),
    S('verify-presented-missing', C({ mode: 'verify' })),
    S('verify-approve-tampered', C({ mode: 'verify', presentedCounts: { ...CANON_COUNTS, approve: 32 } })),
    S('verify-execute-tampered', C({ mode: 'verify', presentedCounts: { ...CANON_COUNTS, execute: 1 } })),
    S('verify-deny-tampered', C({ mode: 'verify', presentedCounts: { ...CANON_COUNTS, deny: 0 } })),
    S('verify-extra-field', C({ mode: 'verify', presentedCounts: { ...CANON_COUNTS, antiDupeCode: 'x' } })),
    S('external-destination', C({ destination: 'public-web' })),
    S('rate-limit', C({ rateCount: 11 })),
    S('ref-reused-different', { ...C(), seenAccessMatrices: { am1: 'other-sig' } }),
    S('persist-claim', C({ persistClaim: true })),
    S('ack-claim', C({ ackClaim: true })),
    S('granted-claim', C({ grantedClaim: true })),
    S('authorized-claim', C({ authorizedClaim: true })),
    S('execute-claim', C({ doGrant: true })),
    S('overwrite-claim', C({ overwriteClaim: true })),
    S('delete-claim', C({ deleteClaim: true })),
    S('credential-key', { ...C(), apiToken: 'x' }),
    S('claim-closed', { ...C(), claim: 'closed' }),
    S('expected-353', { ...C(), claims: { expectedReceipts: 353 } }),
    S('ledger-additive', { ...C(), claims: { ledgerAdditive: true } }),
  ];
  return list;
}
export async function buildReceiptDispatchRegistrationAccessMatrix() {
  const specs = accessMatrixSpecs();
  const matrix = canonicalMatrix();
  const totalFingerprint = sha(specs.map(s => s.accessMatrixFingerprint).join('|')).slice(0, 12);
  return { package: 'backup-receipt-dispatch-registration-access-matrix-precondition',
    date: '2026-12-23', organ: 'backup', operator: REGISTRAR,
    fields: ACCESS_MATRIX_FIELDS, outputFields: OUTPUT_FIELDS,
    operations: OPERATIONS, seats: SEATS, cellLevels: CELL_LEVELS,
    audiences: AUDIENCES, levels: LEVELS, modes: MODES, saltRef: SALT_REF,
    limits: { checkCap: CHECK_CAP, maxGrantHours: MAX_GRANT_HOURS, rateLimit: RATE_LIMIT },
    buckets: { low: specs.filter(s => s.expectedBucket === 'low').length,
      high: specs.filter(s => s.expectedBucket === 'high').length },
    gates: ACCESS_MATRIX_GATES, specs,
    matrix: { operationCount: OPERATIONS.length, seatCount: SEATS.length,
      cellCount: matrix.cellCount, counts: matrix.counts, checksum: matrix.checksum },
    slipCount: specs.length,
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    expectedEvents: specs.reduce((a, s) => a + s.expectedEvents, 0),
    frontier: specs.filter(s => s.frontier).map(s => s.nodeKey),
    totalFingerprint, seatInconsistent: 6, fourEvidence: '0/4',
    scenarios: scenarios(),
    trueState: { registered: 0, granted: 0, authorized: 0, persisted: 0,
      dispatched: 0, receipts: 0, counted: 0, accepted: false, closed: false,
      nextBatchUnlocked: 0 },
    flags: { executed: false, dispatched: false, registered: false,
      granted: false, authorized: false, persisted: false,
      cardShown: false, remoteWritten: false, mounted: false,
      workflowModified: false, credentialTouched: false, deployed: false,
      accepted: false, closed: false, sent: false, deleted: false },
    executable: false, ruling: null };
}
const BLOCKED = ['upstream-invalid', 'access-matrix-seat-wrong', 'approver-wrong',
  'self-approve', 'approver-missing', 'approval-conditional', 'approval-reject',
  'audience-public', 'audience-unknown', 'audience-self', 'full-to-peer',
  'full-to-james', 'masked-to-james', 'masked-to-commander', 'summary-to-peer',
  'view-level-invalid', 'mode-invalid', 'purpose-missing', 'ref-missing',
  'saltref-missing', 'saltref-unknown', 'escalation-james-full',
  'escalation-james-approve', 'escalation-peer-approve', 'escalation-peer-propose',
  'escalation-peer-full', 'escalation-registrar-approve', 'escalation-registrar-full',
  'escalation-public-masked', 'escalation-public-summary', 'execute-commander',
  'execute-registrar', 'wildcard-operation', 'wildcard-seat', 'check-seat-unknown',
  'check-operation-unknown', 'check-level-unknown', 'check-duplicate', 'checks-empty',
  'grantor-not-commander', 'grant-exceeds-cell', 'grant-james-full', 'grant-execute',
  'grant-wildcard', 'grant-hours-over', 'grant-hours-zero', 'grant-permanent',
  'grant-redelegate', 'grant-chain', 'output-field-antidupe', 'output-field-letterref',
  'output-field-evidence', 'output-field-cells', 'summary-with-slips', 'slips-missing',
  'slips-empty', 'slips-over-cap', 'slip-unknown', 'slip-duplicate',
  'verify-presented-missing', 'verify-approve-tampered', 'verify-execute-tampered',
  'verify-deny-tampered', 'verify-extra-field', 'external-destination', 'rate-limit',
  'ref-reused-different', 'persist-claim', 'ack-claim', 'granted-claim',
  'authorized-claim', 'execute-claim', 'overwrite-claim', 'delete-claim',
  'credential-key', 'claim-closed', 'expected-353', 'ledger-additive'];
export function validateReceiptDispatchRegistrationAccessMatrix(d) {
  const errs = [];
  if (d.slipCount !== 14 || d.expectedReceipts !== 326 || d.expectedEvents !== 342
    || d.seatInconsistent !== 6 || d.fields.length !== 11
    || d.outputFields.length !== 11 || d.gates.length !== 12
    || d.operations.length !== 31 || d.seats.length !== 9
    || d.matrix.cellCount !== 279 || d.matrix.counts.approve !== 31
    || d.matrix.counts.propose !== 31 || d.matrix.counts['view-masked'] !== 155
    || d.matrix.counts['view-summary'] !== 31 || d.matrix.counts.deny !== 31
    || (d.matrix.counts.execute ?? 0) !== 0 || (d.matrix.counts['view-full'] ?? 0) !== 0
    || d.saltRef !== SALT_REF
    || d.buckets.low !== 2 || d.buckets.high !== 12
    || JSON.stringify(d.audiences) !== JSON.stringify(AUDIENCES)
    || JSON.stringify(d.frontier) !== JSON.stringify(['ledger', 'seat-ruling'])
    || new Set(d.specs.map(s => s.accessMatrixFingerprint)).size !== 14
    || new Set(d.specs.map(s => s.slipNo)).size !== 14
    || d.specs.some(s => s.accessMatrixFingerprint === s.shardTransferFingerprint))
    errs.push('shape');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  const ok = (n, matched, exposed, suppressed, partial) => { const s = sc[n];
    if (!s?.valid || s.matched !== matched || s.exposed !== exposed
      || s.suppressed !== suppressed || s.partialAccessMatrix !== partial
      || s.granted !== false || s.authorized !== false || s.closed !== false) errs.push(n); };
  ok('full-registered-masked-allcells', 11, 11, 3, false);
  ok('empty-unregistered-masked', 12, 12, 2, false);
  ok('all-completed-masked', 12, 12, 2, false);
  ok('frontier-completed-masked', 10, 10, 4, false);
  ok('partial-three', 0, 0, 3, true);
  ok('full-commander', 14, 14, 0, false);
  ok('summary-james', 0, 0, 0, false);
  ok('summary-commander', 0, 0, 0, false);
  for (const n of ['check-commander-approve', 'check-james-summary',
    'check-registrar-propose', 'check-peer-masked', 'check-public-deny',
    'check-downgrade-deny', 'grant-reaffirm-720h', 'grant-1h',
    'output-fields-subset', 'rate-boundary', 'verify-exact'])
    ok(n, 11, 11, 3, false);
  ok('night-queue', 0, 0, 0, false);
  ok('offline-queue', 0, 0, 0, false);
  const m = sc['full-registered-masked-allcells']?.matrix;
  if (!m || m.operationCount !== 31 || m.seatCount !== 9 || m.cellCount !== 279
    || m.approveCells !== 31 || m.proposeCells !== 31 || m.maskedCells !== 155
    || m.summaryCells !== 31 || m.denyCells !== 31 || m.executeCells !== 0
    || m.checkedCells !== 279 || m.escalationCount !== 0
    || sc['full-registered-masked-allcells']?.upstreamSummary?.ready !== 2
    || sc['full-registered-masked-allcells']?.upstreamSummary?.['registered-waiting-deps'] !== 12
    || sc['empty-unregistered-masked']?.upstreamSummary?.unregistered !== 14
    || sc['all-completed-masked']?.upstreamSummary?.completed !== 14) errs.push('matrix-state');
  if (sc['check-commander-approve']?.matrix?.checkedCells !== 1) errs.push('single-check');
  if (sc['verify-exact']?.verify?.exact !== true
    || sc['verify-exact']?.verify?.mismatched?.length !== 0) errs.push('verify-exact');
  if (sc['summary-james']?.summary?.ready !== '<3') errs.push('summary');
  if (!sc['night-queue']?.queued || !sc['offline-queue']?.queued) errs.push('queued');
  if (sc['duplicate-idempotent']?.duplicates !== 1 || !sc['duplicate-idempotent']?.valid)
    errs.push('dup');
  for (const n of BLOCKED) if (sc[n]?.valid) errs.push(n + '-not-blocked');
  if (d.trueState.registered !== 0 || d.trueState.granted !== 0
    || d.trueState.authorized !== 0 || d.trueState.counted !== 0
    || d.executable !== false || d.ruling !== null) errs.push('true-state');
  for (const k of Object.keys(d.flags)) if (d.flags[k] !== false) errs.push('flag:' + k);
  return errs;
}
export function renderPage(d) {
  const m = d.scenarios.find(s => s.name === 'full-registered-masked-allcells')?.matrix;
  return `# 备份回执派单登记权限矩阵前置包(未发送)\n\n14单预期回执${d.expectedReceipts}封,${m?.operationCount}操作×${m?.seatCount}席位=${m?.cellCount}格逐格定级(approve${m?.approveCells}/propose${m?.proposeCells}/masked${m?.maskedCells}/summary${m?.summaryCells}/deny${m?.denyCells}/execute${m?.executeCells})仍granted=false未真授权,真登记0真授权0真派发0,席位不一致${d.seatInconsistent}封未裁,四证${d.fourEvidence}。矩阵齐≠已授权≠已执行≠已销账。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--grant', '--authorize', '--register', '--dispatch', '--execute', '--close', '--delete', '--persist', '--send'].includes(x))) {
    console.error('refused: precondition only, no grant/authorize/register/dispatch/delete/send'); process.exit(2); }
  const d = await buildReceiptDispatchRegistrationAccessMatrix();
  const errs = validateReceiptDispatchRegistrationAccessMatrix(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-access-matrix-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-access-matrix-precondition-page-2026-12-23.md'), renderPage(d));
  }
  const m = d.scenarios.find(s => s.name === 'full-registered-masked-allcells')?.matrix;
  console.log(JSON.stringify({ slips: d.slipCount, expectedReceipts: d.expectedReceipts,
    expectedEvents: d.expectedEvents, frontier: d.frontier,
    totalFingerprint: d.totalFingerprint, matrix: m, errs,
    scenes: d.scenarios.map(s => `${s.name}:valid=${s.valid},matched=${s.matched}`) }));
  process.exit(1); // 四证0/4报警态
}
