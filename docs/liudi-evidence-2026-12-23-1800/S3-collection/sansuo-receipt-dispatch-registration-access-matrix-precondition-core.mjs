// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 真调用上游派单登记分片传输 registrationShardTransferGate + 水印 registrationWatermarkGate 取状态（14单/预期782封）；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费不删除不真登记不真授权不真执行不外发，不碰凭证值，不持有盐值/标记钥不外带矩阵本体/行内容
// ③输出: 采集派单登记权限矩阵前置包——14单登记权限矩阵面（30操作×9席位270格逐格定级：指挥官approve/James只view-summary/登记席liudi-s3只propose不自批/其余五席只view-masked/公开全deny、执行格恒0批准≠执行、越权提级逐名挡降级deny放行、通配授权挡、临时授权只认指挥官单操作具名期限1-720小时不超本格永久宣称挡、转授链挡、呈递矩阵计数校验和篡改逐名、受众分级承水印full只指挥官/masked只其余五席/James只summary、缺单partialAccessMatrix、载荷白名单、限额限速、幂等、夜里离线挂队、ack与宣称）；矩阵只是前置定级提案，不证明真授权系统已建
// ④唯一操作人: liudi-s3（登记席提案）；不自销账不自验收，待指挥官验收；C波三路与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真登记0、真授权0、真执行0、真派发0、完整三锁0/17、登记0/83如实标，矩阵齐≠已授权≠已执行≠已登记≠已派发≠已销账≠下批解锁≠已删除
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { shardTransferSpecs, registrationShardTransferGate }
  from './sansuo-receipt-dispatch-registration-shard-transfer-precondition-core.mjs';
import { registrationWatermarkGate, LEVELS, AUDIENCES, MASKED_SEATS, PURPOSES, MARK_REF }
  from './sansuo-receipt-dispatch-registration-watermark-precondition-core.mjs';
import { REGISTRAR } from './sansuo-receipt-delivery-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = (s, n = 12) => createHash('sha256').update(s).digest('hex').slice(0, n);
export const BATCH_MAX = 14;
export const RATE_MAX = 10;
export { LEVELS, AUDIENCES, MASKED_SEATS, PURPOSES };
export const OPERATIONS = ['audit', 'retention', 'query', 'export', 'import',
  'notification', 'subscription', 'reminder', 'upgrade', 'rollback', 'freeze',
  'deferral', 'transfer', 'merge', 'split', 'clone', 'archive', 'recovery',
  'snapshot', 'compare', 'validation', 'signature-verification', 'encryption',
  'decryption', 'redaction', 'watermark', 'compression', 'decompression',
  'format-conversion', 'shard-transfer'];
export const SEATS = ['commander', 'james', 'liudi-s1', 'liudi-s2', 'liudi-s3',
  'liudi-s4', 'liudi-s5', 'liudi-s6', 'public'];
export const CELL_LEVELS = ['approve', 'propose', 'view-full', 'view-masked',
  'view-summary', 'deny', 'execute'];
const RANK = { deny: 0, 'view-summary': 1, 'view-masked': 2, 'view-full': 3, propose: 4, approve: 5, execute: 6 };
export const CHECK_CAP = OPERATIONS.length * SEATS.length;
export const MAX_GRANT_HOURS = 720;
export const PAYLOAD_FIELDS = ['operationCount', 'seatCount', 'cellCount',
  'approveCells', 'proposeCells', 'maskedCells', 'summaryCells', 'denyCells',
  'executeCells', 'checkedCells', 'escalationCount'];
export const CRITERIA = [
  'proposer-approver-seats-registrar-no-self-approve',
  'proposal-not-authorized-not-executed',
  'audience-level-inherits-watermark',
  'per-cell-30-operations-9-seats-270-cells',
  'commander-approve-james-summary-registrar-propose-peers-masked-public-deny',
  'execute-cells-always-zero-approval-not-execution',
  'escalation-named-blocked-downgrade-deny-allowed',
  'wildcard-grant-blocked-named-per-operation-per-seat',
  'temporary-grant-commander-only-single-operation-1-720h-not-above-cell',
  'redelegation-chain-blocked-grant-not-transferable',
  'presented-matrix-counts-checksum-tamper-named',
  'purpose-whitelist-payload-whitelist-batch-rate-idempotent-night-queue-ack-claims',
];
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
    checksum: sha(cells.map(c => `${c.operation}:${c.seat}:${c.level}`).join('|')) };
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
export function accessMatrixSpecs() {
  const st = Object.fromEntries(shardTransferSpecs().map(s => [s.nodeKey, s]));
  return shardTransferSpecs().map(s => {
    const base = { slipNo: s.slipNo, nodeKey: s.nodeKey, kind: s.kind,
      deps: s.deps, depth: s.depth, expectedReceipts: s.expectedReceipts,
      expectedBucket: s.expectedBucket,
      shardTransferFingerprint: st[s.nodeKey].fingerprint, specFingerprint: s.specFingerprint,
      antiDupCode: s.antiDupCode };
    base.fingerprint = sha(JSON.stringify({ ...base, face: 'registration-access-matrix' }));
    return base;
  });
}
const FORBIDDEN = ['token', 'secret', 'password', 'credential', 'apiKey', 'price', 'charging',
  'keyMaterial', 'privateKey', 'keyValue', 'saltValue', 'saltMaterial', 'mappingTable', 'pseudonymMap',
  'markKey', 'markMaterial', 'watermarkKey', 'plaintext', 'payloadBody', 'rowContent', 'matrixBody', 'grantBody'];
function scanForbidden(o, path = '', out = []) {
  if (!o || typeof o !== 'object') return out;
  for (const [k, v] of Object.entries(o)) {
    if (FORBIDDEN.includes(k)) out.push(path + k);
    if (v && typeof v === 'object') scanForbidden(v, path + k + '.', out);
  } return out;
}
export function registrationAccessMatrixGate(req = {}) {
  const specs = accessMatrixSpecs();
  const matrix = canonicalMatrix();
  const bad = [];
  if (scanForbidden(req).length) bad.push('forbidden-key');
  if (req.claimClosed || req.claimAuthorized || req.claimAccessGranted || req.claimExecuted ||
    req.claimDispatched || req.claimSupplied || req.claimAck || req.claimNextBatchUnlocked ||
    req.claimDeleted || req.claimRegistered || req.claimComplete || req.claimPermanentGrant)
    bad.push('false-claim');
  if (!req.purpose) bad.push('purpose-missing');
  if (!req.accessMatrixRef) bad.push('access-matrix-ref-missing');
  if (req.externalSend || req.mutateRecord || req.deleteOriginal || req.trueGrant || req.trueExecute)
    bad.push('access-matrix-mutation-blocked');
  if (req.fields) for (const f of req.fields) if (!PAYLOAD_FIELDS.includes(f)) bad.push('field-not-whitelisted:' + f);
  const level = req.level || 'masked', audience = req.audience;
  const proposalOnly = !!req.proposalOnly;
  const common = { purpose: req.purpose, seat: req.seat, audience, level, reason: req.reason,
    slips: req.slips, approver: req.approver, approval: req.approval,
    approvalConditional: req.approvalConditional, approvalLetterRef: req.approvalLetterRef,
    proposalOnly, registrations: req.registrations, completed: req.completed,
    ratePerMinute: req.ratePerMinute, k: req.k };
  const upS = registrationShardTransferGate({ ...common, shardTransferRef: req.accessMatrixRef, markRef: req.markRef });
  if (!upS.valid) bad.push('upstream-shard-transfer-invalid:' + upS.bad.join(','));
  const upW = registrationWatermarkGate({ ...common, watermarkRef: req.accessMatrixRef, markRef: req.markRef || MARK_REF });
  if (!upW.valid) bad.push('upstream-watermark-invalid:' + upW.bad.join(','));
  // 逐格核查
  const checks = req.checks === undefined
    ? matrix.cells.map(c => ({ seat: c.seat, operation: c.operation, level: c.level })) : req.checks;
  let checkedCells = 0, escalations = [];
  if (!Array.isArray(checks) || checks.length === 0) bad.push('checks-empty');
  else if (checks.length > CHECK_CAP) bad.push('checks-over-cap:' + checks.length);
  else {
    const seen = new Set();
    for (const c of checks) {
      if (c?.seat === '*' || c?.operation === '*') { bad.push('wildcard-grant-forbidden'); continue; }
      const key = `${c?.seat}:${c?.operation}`;
      if (seen.has(key)) bad.push('check-duplicate:' + key);
      seen.add(key);
      if (!SEATS.includes(c?.seat)) bad.push('check-seat-unknown:' + c?.seat);
      if (!OPERATIONS.includes(c?.operation)) bad.push('check-operation-unknown:' + c?.operation);
      if (!CELL_LEVELS.includes(c?.level)) bad.push('check-level-unknown:' + c?.level);
      for (const f of Object.keys(c ?? {}))
        if (!['seat', 'operation', 'level'].includes(f)) bad.push('check-extra-field:' + f);
    }
    const ev = evaluateChecks(checks);
    checkedCells = ev.checked; escalations = ev.escalations;
    for (const e of escalations) bad.push('escalation:' + e);
  }
  // 临时授权
  const grants = req.grants === undefined ? [] : req.grants;
  if (!Array.isArray(grants)) bad.push('grants-malformed');
  else for (const g of grants) {
    if (g?.seat === '*' || g?.operation === '*') { bad.push('wildcard-grant-forbidden'); continue; }
    if (g?.granter !== 'commander') bad.push('grant-not-commander:' + g?.granter);
    if (!SEATS.includes(g?.grantee)) bad.push('grantee-unknown:' + g?.grantee);
    if (!OPERATIONS.includes(g?.operation)) bad.push('grant-operation-unknown:' + g?.operation);
    if (!CELL_LEVELS.includes(g?.level) || g?.level === 'execute') bad.push('grant-level-invalid:' + g?.level);
    if (!Number.isInteger(g?.hours) || g.hours < 1 || g.hours > MAX_GRANT_HOURS)
      bad.push('grant-hours-out-of-range:' + g?.hours);
    if (g?.permanent) bad.push('permanent-grant-forbidden');
    if (g?.redelegatedFrom) bad.push('redelegation-forbidden:' + g.redelegatedFrom);
    const canon = cellLevel(g?.grantee, g?.operation);
    if (canon && CELL_LEVELS.includes(g?.level) && RANK[g.level] > RANK[canon])
      bad.push(`grant-above-cell:${g.grantee}:${g.operation}:${g.level}!=${canon}`);
    for (const f of Object.keys(g ?? {}))
      if (!['granter', 'grantee', 'operation', 'level', 'hours', 'permanent', 'redelegatedFrom'].includes(f))
        bad.push('grant-extra-field:' + f);
  }
  const selCount = req.slips ? req.slips.length : specs.length;
  const paramHash = sha(JSON.stringify({ seat: req.seat, audience, level, k: upW.k,
    slips: req.slips || null, reason: req.reason || null,
    checks: req.checks ? sha(JSON.stringify(req.checks)) : 'canonical',
    grants: grants?.length ? sha(JSON.stringify(grants)) : 'none' }));
  let dup = 0;
  if (req.seenAccessMatrixRef) {
    if (req.seenAccessMatrixRef.ref === req.accessMatrixRef && req.seenAccessMatrixRef.paramHash !== paramHash)
      bad.push('access-matrix-ref-reuse-diff-params');
    else if (req.seenAccessMatrixRef.ref === req.accessMatrixRef) dup = 1;
  }
  const queued = !!(req.night || req.offline);
  let summary = null, accessMatrixId = null, verifyErrors = [], errorCount = 0;
  if (bad.length === 0 && !queued && !proposalOnly) {
    summary = { operationCount: OPERATIONS.length, seatCount: SEATS.length,
      cellCount: matrix.cellCount, approveCells: matrix.counts.approve ?? 0,
      proposeCells: matrix.counts.propose ?? 0, maskedCells: matrix.counts['view-masked'] ?? 0,
      summaryCells: matrix.counts['view-summary'] ?? 0, denyCells: matrix.counts.deny ?? 0,
      executeCells: matrix.counts.execute ?? 0, checkedCells, escalationCount: escalations.length,
      grantCount: grants.length, checksum: matrix.checksum };
    if (req.presentedMatrix !== undefined) {
      if (!req.presentedMatrix || typeof req.presentedMatrix !== 'object' || Array.isArray(req.presentedMatrix))
        verifyErrors.push('presented-matrix-malformed');
      else {
        for (const f of [...PAYLOAD_FIELDS, 'grantCount', 'checksum'])
          if (req.presentedMatrix[f] !== summary[f]) verifyErrors.push('presented-matrix-mismatch:' + f);
        for (const f of Object.keys(req.presentedMatrix))
          if (!(f in summary)) verifyErrors.push('presented-matrix-extra:' + f);
      }
    }
    errorCount = verifyErrors.length;
    accessMatrixId = 'ACCESS-' + sha(req.accessMatrixRef + '|' + paramHash);
    if (req.presentedErrorCount !== undefined && req.presentedErrorCount !== errorCount)
      bad.push('presented-error-count-mismatch:' + req.presentedErrorCount + '!=' + errorCount);
  }
  const valid = bad.length === 0;
  if (!valid) { summary = null; accessMatrixId = null; }
  return { valid, bad, dup, queued: valid && queued ? 1 : 0, level, audience, k: upW.k,
    summary, rowCount: upW.rowCount, suppressed: upW.suppressed,
    partialAccessMatrix: level !== 'summary' && selCount > 0 && selCount < specs.length,
    checkedCells: valid && !queued && !proposalOnly ? checkedCells : 0,
    escalationCount: escalations.length, accessMatrixId, proposalOnly, paramHash,
    verifyErrors, errorCount, originalsRetained: true, dispatchUnlocked: 0,
    registeredByAccessMatrix: 0, accessDone: false, authorized: false, executed: false,
    dispatched: 0, closed: false, nextBatchUnlocked: 0, ackProduced: false,
    deleted: false, executable: false };
}
function regAll(completed) {
  return { registrations: accessMatrixSpecs().map(s => ({ nodeKey: s.nodeKey, slipNo: s.slipNo,
    antiDupCode: s.antiDupCode, fingerprint: s.specFingerprint, registrar: REGISTRAR,
    rulerSeat: 'commander', letterRef: `REG-${s.nodeKey}` })), completed: completed || [] };
}
export function scenes() {
  const specs = accessMatrixSpecs();
  const frontier = specs.filter(s => s.deps.length === 0).map(s => s.nodeKey);
  const base = { purpose: 'sim', seat: REGISTRAR, audience: 'liudi-s1', level: 'masked',
    accessMatrixRef: 'ACCESSREF-1', reason: 'audit-readback',
    approver: 'commander', approval: 'approve', approvalLetterRef: 'CMD-ACCESS-1' };
  const S = (name, r) => ({ name, valid: r.valid, bad: r.bad, dup: r.dup, queued: r.queued,
    level: r.level, rowCount: r.rowCount, suppressed: r.suppressed, summary: r.summary,
    partialAccessMatrix: r.partialAccessMatrix, checkedCells: r.checkedCells,
    escalationCount: r.escalationCount, accessMatrixId: r.accessMatrixId,
    verifyErrors: r.verifyErrors, errorCount: r.errorCount,
    dispatchUnlocked: r.dispatchUnlocked, closed: r.closed, dispatched: r.dispatched });
  const first = registrationAccessMatrixGate({ ...base });
  const exact = { ...first.summary };
  const cell = (seat, operation, level) => [{ seat, operation, level }];
  const grant = (over = {}) => [{ granter: 'commander', grantee: 'liudi-s1', operation: 'query',
    level: 'view-masked', hours: 24, ...over }];
  return [
    S('masked-canonical-all-unregistered', first),
    S('masked-all-registered', registrationAccessMatrixGate({ ...base, ...regAll() })),
    S('masked-all-completed', registrationAccessMatrixGate({ ...base, ...regAll(specs.map(s => s.nodeKey)) })),
    S('masked-frontier-partial', registrationAccessMatrixGate({ ...base, slips: frontier })),
    S('masked-partial-three', registrationAccessMatrixGate({ ...base, slips: specs.slice(0, 3).map(s => s.nodeKey) })),
    S('masked-k2', registrationAccessMatrixGate({ ...base, k: 2 })),
    S('masked-audience-s6', registrationAccessMatrixGate({ ...base, audience: 'liudi-s6' })),
    S('masked-handover-purpose', registrationAccessMatrixGate({ ...base, reason: 'seat-handover' })),
    S('full-commander', registrationAccessMatrixGate({ ...base, audience: 'commander', level: 'full' })),
    S('summary-james', registrationAccessMatrixGate({ ...base, audience: 'james', level: 'summary' })),
    S('summary-commander', registrationAccessMatrixGate({ ...base, audience: 'commander', level: 'summary' })),
    S('field-subset', registrationAccessMatrixGate({ ...base, fields: ['cellCount', 'executeCells'] })),
    S('check-commander-approve', registrationAccessMatrixGate({ ...base, checks: cell('commander', 'query', 'approve') })),
    S('check-james-summary', registrationAccessMatrixGate({ ...base, checks: cell('james', 'export', 'view-summary') })),
    S('check-registrar-propose', registrationAccessMatrixGate({ ...base, checks: cell(REGISTRAR, 'freeze', 'propose') })),
    S('check-peer-masked', registrationAccessMatrixGate({ ...base, checks: cell('liudi-s5', 'watermark', 'view-masked') })),
    S('check-public-deny', registrationAccessMatrixGate({ ...base, checks: cell('public', 'query', 'deny') })),
    S('check-downgrade-deny-allowed', registrationAccessMatrixGate({ ...base, checks: cell('commander', 'query', 'deny') })),
    S('grant-within-cell', registrationAccessMatrixGate({ ...base, grants: grant() })),
    S('grant-hours-min', registrationAccessMatrixGate({ ...base, grants: grant({ hours: 1 }) })),
    S('grant-hours-max', registrationAccessMatrixGate({ ...base, grants: grant({ hours: 720 }) })),
    S('proposal-only', registrationAccessMatrixGate({ purpose: 'sim', seat: REGISTRAR, audience: 'liudi-s1',
      level: 'masked', accessMatrixRef: 'ACCESSREF-1', reason: 'audit-readback', proposalOnly: true })),
    S('verify-exact', registrationAccessMatrixGate({ ...base, presentedMatrix: exact, presentedErrorCount: 0 })),
    S('verify-tampered-checksum', registrationAccessMatrixGate({ ...base,
      presentedMatrix: { ...exact, checksum: '000000000000' }, presentedErrorCount: 1 })),
    S('verify-tampered-cell-count', registrationAccessMatrixGate({ ...base,
      presentedMatrix: { ...exact, cellCount: exact.cellCount + 1 }, presentedErrorCount: 1 })),
    S('verify-tampered-execute-cells', registrationAccessMatrixGate({ ...base,
      presentedMatrix: { ...exact, executeCells: 1 }, presentedErrorCount: 1 })),
    S('verify-extra-field', registrationAccessMatrixGate({ ...base,
      presentedMatrix: { ...exact, extra: 1 }, presentedErrorCount: 1 })),
    S('repeat-idempotent', registrationAccessMatrixGate({ ...base,
      seenAccessMatrixRef: { ref: 'ACCESSREF-1', paramHash: first.paramHash } })),
    S('night-queue', registrationAccessMatrixGate({ ...base, night: true })),
    S('offline-queue', registrationAccessMatrixGate({ ...base, offline: true })),
    S('escalation-registrar-approve', registrationAccessMatrixGate({ ...base, checks: cell(REGISTRAR, 'query', 'approve') })),
    S('escalation-registrar-full', registrationAccessMatrixGate({ ...base, checks: cell(REGISTRAR, 'query', 'view-full') })),
    S('escalation-peer-propose', registrationAccessMatrixGate({ ...base, checks: cell('liudi-s1', 'query', 'propose') })),
    S('escalation-peer-full', registrationAccessMatrixGate({ ...base, checks: cell('liudi-s2', 'export', 'view-full') })),
    S('escalation-james-masked', registrationAccessMatrixGate({ ...base, checks: cell('james', 'query', 'view-masked') })),
    S('escalation-public-masked', registrationAccessMatrixGate({ ...base, checks: cell('public', 'query', 'view-masked') })),
    S('escalation-commander-execute', registrationAccessMatrixGate({ ...base, checks: cell('commander', 'query', 'execute') })),
    S('escalation-registrar-execute', registrationAccessMatrixGate({ ...base, checks: cell(REGISTRAR, 'shard-transfer', 'execute') })),
    S('wildcard-seat', registrationAccessMatrixGate({ ...base, checks: cell('*', 'query', 'view-masked') })),
    S('wildcard-operation', registrationAccessMatrixGate({ ...base, checks: cell('liudi-s1', '*', 'view-masked') })),
    S('check-seat-unknown', registrationAccessMatrixGate({ ...base, checks: cell('liudi-s9', 'query', 'view-masked') })),
    S('check-operation-unknown', registrationAccessMatrixGate({ ...base, checks: cell('liudi-s1', 'teleport', 'view-masked') })),
    S('check-level-unknown', registrationAccessMatrixGate({ ...base, checks: cell('liudi-s1', 'query', 'superuser') })),
    S('check-duplicate', registrationAccessMatrixGate({ ...base,
      checks: [...cell('liudi-s1', 'query', 'view-masked'), ...cell('liudi-s1', 'query', 'view-masked')] })),
    S('checks-empty', registrationAccessMatrixGate({ ...base, checks: [] })),
    S('check-extra-field', registrationAccessMatrixGate({ ...base,
      checks: [{ seat: 'liudi-s1', operation: 'query', level: 'view-masked', note: 'x' }] })),
    S('grant-not-commander', registrationAccessMatrixGate({ ...base, grants: grant({ granter: REGISTRAR }) })),
    S('grant-above-cell', registrationAccessMatrixGate({ ...base, grants: grant({ level: 'propose' }) })),
    S('grant-execute', registrationAccessMatrixGate({ ...base, grants: grant({ level: 'execute' }) })),
    S('grant-hours-zero', registrationAccessMatrixGate({ ...base, grants: grant({ hours: 0 }) })),
    S('grant-hours-over', registrationAccessMatrixGate({ ...base, grants: grant({ hours: 721 }) })),
    S('grant-hours-fraction', registrationAccessMatrixGate({ ...base, grants: grant({ hours: 1.5 }) })),
    S('grant-permanent', registrationAccessMatrixGate({ ...base, grants: grant({ permanent: true }) })),
    S('grant-redelegated', registrationAccessMatrixGate({ ...base, grants: grant({ redelegatedFrom: 'liudi-s2' }) })),
    S('grant-wildcard', registrationAccessMatrixGate({ ...base, grants: grant({ operation: '*' }) })),
    S('grant-grantee-unknown', registrationAccessMatrixGate({ ...base, grants: grant({ grantee: 'liudi-s9' }) })),
    S('matrix-body-field', registrationAccessMatrixGate({ ...base, matrixBody: 'x' })),
    S('row-content-field', registrationAccessMatrixGate({ ...base, rowContent: 'x' })),
    S('full-to-masked-seat-blocked', registrationAccessMatrixGate({ ...base, level: 'full' })),
    S('full-to-james-blocked', registrationAccessMatrixGate({ ...base, audience: 'james', level: 'full' })),
    S('masked-to-commander-blocked', registrationAccessMatrixGate({ ...base, audience: 'commander' })),
    S('masked-to-james-blocked', registrationAccessMatrixGate({ ...base, audience: 'james' })),
    S('summary-to-seat-blocked', registrationAccessMatrixGate({ ...base, level: 'summary' })),
    S('audience-public-blocked', registrationAccessMatrixGate({ ...base, audience: 'public' })),
    S('registrar-self-share-blocked', registrationAccessMatrixGate({ ...base, audience: REGISTRAR })),
    S('access-seat-not-registrar', registrationAccessMatrixGate({ ...base, seat: 'liudi-s1' })),
    S('level-invalid', registrationAccessMatrixGate({ ...base, level: 'raw' })),
    S('salt-value-field', registrationAccessMatrixGate({ ...base, saltValue: 'x' })),
    S('mapping-table-field', registrationAccessMatrixGate({ ...base, mappingTable: {} })),
    S('k-too-small', registrationAccessMatrixGate({ ...base, k: 1 })),
    S('purpose-not-whitelisted', registrationAccessMatrixGate({ ...base, reason: 'curiosity' })),
    S('reason-missing', registrationAccessMatrixGate({ ...base, reason: undefined })),
    S('no-approval', registrationAccessMatrixGate({ ...base,
      approver: undefined, approval: undefined, approvalLetterRef: undefined })),
    S('self-approve-blocked', registrationAccessMatrixGate({ ...base, approver: REGISTRAR })),
    S('conditional-approval-blocked', registrationAccessMatrixGate({ ...base, approvalConditional: true })),
    S('approval-letter-reuse', registrationAccessMatrixGate({ ...base, approvalLetterRef: 'ACCESSREF-1' })),
    S('true-grant-blocked', registrationAccessMatrixGate({ ...base, trueGrant: true })),
    S('true-execute-blocked', registrationAccessMatrixGate({ ...base, trueExecute: true })),
    S('external-send-blocked', registrationAccessMatrixGate({ ...base, externalSend: true })),
    S('unknown-slip', registrationAccessMatrixGate({ ...base, slips: ['nope'] })),
    S('duplicate-slip', registrationAccessMatrixGate({ ...base, slips: [frontier[0], frontier[0]] })),
    S('slips-empty', registrationAccessMatrixGate({ ...base, slips: [] })),
    S('summary-with-slips', registrationAccessMatrixGate({ ...base, audience: 'james', level: 'summary', slips: frontier })),
    S('purpose-missing', registrationAccessMatrixGate({ seat: REGISTRAR, audience: 'james', level: 'summary', accessMatrixRef: 'ACCESSREF-1' })),
    S('access-ref-missing', registrationAccessMatrixGate({ purpose: 'sim', seat: REGISTRAR, audience: 'james', level: 'summary' })),
    S('rate-11', registrationAccessMatrixGate({ ...base, ratePerMinute: 11 })),
    S('slipno-field-blocked', registrationAccessMatrixGate({ ...base, fields: ['slipNo'] })),
    S('antidup-field-blocked', registrationAccessMatrixGate({ ...base, fields: ['antiDupCode'] })),
    S('evidence-field-blocked', registrationAccessMatrixGate({ ...base, fields: ['evidence'] })),
    S('presented-error-count-mismatch', registrationAccessMatrixGate({ ...base,
      presentedMatrix: { ...exact, checksum: '000000000000' }, presentedErrorCount: 0 })),
    S('ref-reuse-diff-params', registrationAccessMatrixGate({ ...base, audience: 'liudi-s6',
      seenAccessMatrixRef: { ref: 'ACCESSREF-1', paramHash: first.paramHash } })),
    S('ack-claim-blocked', registrationAccessMatrixGate({ ...base, claimAck: true })),
    S('authorized-claim-blocked', registrationAccessMatrixGate({ ...base, claimAuthorized: true })),
    S('executed-claim-blocked', registrationAccessMatrixGate({ ...base, claimExecuted: true })),
    S('permanent-grant-claim-blocked', registrationAccessMatrixGate({ ...base, claimPermanentGrant: true })),
    S('registered-claim-blocked', registrationAccessMatrixGate({ ...base, claimRegistered: true })),
    S('deleted-claim-blocked', registrationAccessMatrixGate({ ...base, claimDeleted: true })),
    S('closed-claim-blocked', registrationAccessMatrixGate({ ...base, claimClosed: true })),
    S('credential-key-blocked', registrationAccessMatrixGate({ ...base, credential: 'x' })),
    S('private-key-blocked', registrationAccessMatrixGate({ ...base, privateKey: 'x' })),
  ];
}
export function buildPackage() {
  const specs = accessMatrixSpecs(), sc = scenes(), matrix = canonicalMatrix();
  const totalFingerprint = sha(specs.map(s => s.fingerprint).join('|'));
  return {
    package: 'sansuo-receipt-dispatch-registration-access-matrix-precondition',
    date: '2026-12-23', organ: 'collection+bus', operator: REGISTRAR,
    criteria: CRITERIA, batchMax: BATCH_MAX, rateMax: RATE_MAX,
    operations: OPERATIONS, seats: SEATS, cellLevels: CELL_LEVELS,
    operationCount: OPERATIONS.length, seatCount: SEATS.length, cellCount: matrix.cellCount,
    cellCounts: matrix.counts, matrixChecksum: matrix.checksum, checkCap: CHECK_CAP,
    maxGrantHours: MAX_GRANT_HOURS,
    levels: LEVELS, audiences: AUDIENCES, maskedSeats: MASKED_SEATS, purposes: PURPOSES,
    payloadFields: PAYLOAD_FIELDS,
    accessMatrixNote: '30操作×9席位270格逐格定级，执行格恒0、越权提级逐名挡、通配与转授挡、临时授权不超本格；不外带矩阵本体，矩阵齐≠已授权≠已执行',
    specs, specCount: specs.length, fieldsPerSpec: Object.keys(specs[0]).length,
    dependencyEdges: specs.reduce((a, s) => a + s.deps.length, 0),
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    bucketCounts: { low: specs.filter(s => s.expectedBucket === 'low').length,
      high: specs.filter(s => s.expectedBucket === 'high').length },
    ledgerReceipts: 65, ledgerNote: '台账65封为逐层载荷子集，不与782混计（提案待裁）',
    totalFingerprint, scenes: sc,
    trueState: { registered: 0, authorized: 0, executed: 0, dispatched: 0, counted: 0, closed: false,
      nextBatchUnlocked: 0, threeLocksComplete: '0/17', registration: '0/83', captureAllowed: false,
      inLake: false, supplied: false, charging: false, price: null },
    boundary: { registered: false, authorized: false, executed: false, dispatched: false,
      accepted: false, closed: false, cardShown: false, deleted: false, ruling: null,
      pending_unique_total: null },
    judgment: 'dispatch-registration-access-matrix-precondition-awaiting-completions',
  };
}
export function validate(p = buildPackage()) {
  const bad = [];
  if (p.specCount !== 14) bad.push('spec-count');
  if (p.expectedReceipts !== 782) bad.push('expected-782');
  if (p.dependencyEdges !== 16) bad.push('dependency-edges-16');
  if (p.bucketCounts.low !== 2 || p.bucketCounts.high !== 12) bad.push('bucket-2-12');
  if (p.operationCount !== 30 || p.seatCount !== 9 || p.cellCount !== 270) bad.push('matrix-30x9-270');
  if (p.cellCounts.approve !== 30 || p.cellCounts.propose !== 30 ||
    p.cellCounts['view-masked'] !== 150 || p.cellCounts['view-summary'] !== 30 ||
    p.cellCounts.deny !== 30 || (p.cellCounts.execute ?? 0) !== 0) bad.push('cell-counts');
  if (new Set(p.specs.map(s => s.fingerprint)).size !== 14) bad.push('fingerprint-unique');
  if (new Set(p.specs.map(s => s.slipNo)).size !== 14) bad.push('slipno-unique');
  if (p.specs.some(s => s.fingerprint === s.shardTransferFingerprint)) bad.push('access-matrix-fingerprint-fresh');
  const sc = Object.fromEntries(p.scenes.map(s => [s.name, s]));
  const m = sc['masked-canonical-all-unregistered'];
  if (!m.valid || m.rowCount !== 12 || m.suppressed !== 2) bad.push('masked-12-suppressed2');
  if (!m.summary || m.summary.cellCount !== 270 || m.summary.executeCells !== 0 ||
    m.summary.checkedCells !== 270 || m.summary.escalationCount !== 0) bad.push('masked-summary');
  if (m.errorCount !== 0) bad.push('masked-no-verify-errors');
  if (m.closed !== false || m.dispatched !== 0 || m.dispatchUnlocked !== 0) bad.push('masked-not-closed-not-unlocked');
  if (m.partialAccessMatrix !== false || sc['masked-partial-three'].partialAccessMatrix !== true) bad.push('partial-marked');
  if (!m.accessMatrixId || !m.accessMatrixId.startsWith('ACCESS-')) bad.push('access-matrix-id-derived');
  if (sc['masked-k2'].rowCount !== 14 || sc['masked-k2'].suppressed !== 0) bad.push('k2-all');
  if (sc['full-commander'].rowCount !== 14) bad.push('full-commander-14');
  if (!sc['summary-james'].valid || sc['summary-james'].rowCount !== 0) bad.push('james-summary');
  for (const n of ['check-commander-approve', 'check-james-summary', 'check-registrar-propose',
    'check-peer-masked', 'check-public-deny', 'check-downgrade-deny-allowed',
    'grant-within-cell', 'grant-hours-min', 'grant-hours-max'])
    if (!sc[n].valid || sc[n].escalationCount !== 0) bad.push(n + '-valid');
  if (sc['grant-within-cell'].summary.grantCount !== 1) bad.push('grant-count-1');
  if (!sc['verify-exact'].valid || sc['verify-exact'].errorCount !== 0) bad.push('verify-exact');
  for (const n of ['verify-tampered-checksum', 'verify-tampered-cell-count',
    'verify-tampered-execute-cells', 'verify-extra-field'])
    if (sc[n].errorCount !== 1) bad.push(n + '-1');
  if (!sc['proposal-only'].valid || sc['proposal-only'].accessMatrixId !== null ||
    sc['proposal-only'].summary !== null) bad.push('proposal-not-authorized');
  if (sc['repeat-idempotent'].dup !== 1) bad.push('idempotent');
  if (sc['night-queue'].queued !== 1 || sc['offline-queue'].queued !== 1) bad.push('night-offline-queue');
  const validNames = new Set(['masked-canonical-all-unregistered', 'masked-all-registered',
    'masked-all-completed', 'masked-frontier-partial', 'masked-partial-three', 'masked-k2',
    'masked-audience-s6', 'masked-handover-purpose', 'full-commander', 'summary-james',
    'summary-commander', 'field-subset', 'check-commander-approve', 'check-james-summary',
    'check-registrar-propose', 'check-peer-masked', 'check-public-deny',
    'check-downgrade-deny-allowed', 'grant-within-cell', 'grant-hours-min', 'grant-hours-max',
    'proposal-only', 'verify-exact', 'verify-tampered-checksum', 'verify-tampered-cell-count',
    'verify-tampered-execute-cells', 'verify-extra-field', 'repeat-idempotent',
    'night-queue', 'offline-queue']);
  for (const s of p.scenes) {
    if (validNames.has(s.name) && !s.valid) bad.push('scene-should-valid:' + s.name + ':' + s.bad.join(','));
    if (!validNames.has(s.name) && s.valid) bad.push('scene-should-block:' + s.name);
  }
  if (p.trueState.registered !== 0 || p.trueState.authorized !== 0 || p.trueState.executed !== 0 ||
    p.trueState.threeLocksComplete !== '0/17' || p.trueState.registration !== '0/83') bad.push('true-state');
  if (p.boundary.authorized !== false || p.boundary.executed !== false || p.boundary.closed !== false)
    bad.push('boundary-false');
  return bad;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = process.argv[2];
  if (arg === '--authorize' || arg === '--execute' || arg === '--grant') {
    console.error('refused: precondition only, no true authorization/execution');
    process.exit(2);
  }
  const p = buildPackage();
  const bad = validate(p);
  if (arg === '--write') {
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-registration-access-matrix-precondition-status-2026-12-23.json'),
      JSON.stringify(p, null, 2) + '\n');
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-registration-access-matrix-precondition-page-2026-12-23.md'),
      `# 采集派单登记权限矩阵前置包（2026-12-23，未发送）\n\n30操作×9席位=270格：指挥官approve30、登记席propose30、其余五席masked150、James summary30、公开deny30、执行格0。矩阵齐≠已授权≠已执行≠已销账；真登记0、三锁0/17、登记0/83。待指挥官验收，不自销账。\n`);
  }
  console.log(JSON.stringify({ package: p.package, specCount: p.specCount,
    expectedReceipts: p.expectedReceipts, cellCount: p.cellCount, cellCounts: p.cellCounts,
    scenes: p.scenes.length, validScenes: p.scenes.filter(s => s.valid).length,
    totalFingerprint: p.totalFingerprint, validateBad: bad }, null, 2));
  process.exit(bad.length ? 1 : 0);
}
