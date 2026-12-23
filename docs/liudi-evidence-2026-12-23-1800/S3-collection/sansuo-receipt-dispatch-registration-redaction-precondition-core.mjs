// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 真调用上游派单登记查询 registrationQueryGate 两页聚合派生逐单状态 + 解密 decryptionSpecs 指纹基底 + slipSpecs 钉版（14单/预期782封）；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费不删除不真登记不真脱敏不外发，不碰凭证值，不持有盐值不产映射表
// ③输出: 采集派单登记脱敏前置包——14单登记脱敏面（谁提谁批、提议算不算已脱敏、受众分级full只指挥官/masked只其余五席/James只summary、登记席自分享挡、公开未知挡、假名按saltRef名+用途+受众+单派生同用途稳定跨用途跨受众不可串联、saltRef只记名混盐值/映射表整拒、脱敏行白名单3字段不带单号节点层指纹预期精确防重码、状态+预期分桶小组合小于k整组抑制、汇总小格只露<k、缺单部分脱敏、重复分享差分挡、不宣称匿名/可逆/可反查、载荷白名单、限额限速、幂等、夜里离线挂队、ack与宣称）；假名只是串联令牌不是保密手段，真保护靠准标识符泛化+小组合抑制，不宣称匿名
// ④唯一操作人: liudi-s3（登记席提案）；不自销账不自验收，待指挥官验收；C波三路与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真登记0、真脱敏0、真派发0、完整三锁0/17、登记0/83如实标，脱敏齐≠已脱敏≠已匿名≠已登记≠已派发≠已销账≠下批解锁≠已删除
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { registrationQueryGate, RESULT_FIELDS, STATES } from './sansuo-receipt-dispatch-registration-query-precondition-core.mjs';
import { decryptionSpecs } from './sansuo-receipt-dispatch-registration-decryption-precondition-core.mjs';
import { slipSpecs } from './sansuo-receipt-dispatch-slip-registration-precondition-core.mjs';
import { REGISTRAR } from './sansuo-receipt-delivery-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = (s, n = 12) => createHash('sha256').update(s).digest('hex').slice(0, n);
export const BATCH_MAX = 14;
export const RATE_MAX = 10;
export const K_MIN = 2, K_MAX = 5, K_DEFAULT = 3;
export const SALT_REF = 'saltref:liudi-s3-reg-redact-v1';
export const LEVELS = ['full', 'masked', 'summary'];
export const MASKED_SEATS = ['liudi-s1', 'liudi-s2', 'liudi-s4', 'liudi-s5', 'liudi-s6'];
export const AUDIENCES = ['commander', 'james', ...MASKED_SEATS];
export const PURPOSES = ['audit-readback', 'seat-handover', 'commander-order'];
export const MASKED_FIELDS = ['pseudonym', 'state', 'expectedBucket'];
export const FULL_FIELDS = RESULT_FIELDS;
export const PAYLOAD_FIELDS = ['pseudonym', 'state', 'expectedBucket', 'level', 'audience', 'verdict', 'fingerprint'];
export const bucketOf = n => (n <= 1 ? 'low' : 'high'); // 预期1封低桶2单/65封高桶12单
export const CRITERIA = [
  'proposer-approver-seats', 'proposal-not-redacted', 'audience-level-full-commander-masked-seats-james-summary',
  'registrar-self-share-blocked-public-unknown-blocked', 'pseudonym-saltref-purpose-audience-slip-unlinkable',
  'saltref-name-only-no-salt-value-no-mapping-table', 'masked-row-whitelist-3-fields',
  'state-bucket-small-group-k-suppression', 'summary-small-cell-lt-k-only',
  'partial-redaction-marked', 'repeat-share-differential-blocked-no-anonymity-claim',
  'purpose-whitelist-payload-whitelist-batch-rate-idempotent-night-queue-ack-claims',
];
export function redactionSpecs() {
  const dec = Object.fromEntries(decryptionSpecs().map(s => [s.nodeKey, s]));
  return slipSpecs().map(s => {
    const base = { slipNo: s.slipNo, nodeKey: s.nodeKey, kind: s.kind,
      deps: s.deps, depth: s.depth, expectedReceipts: s.expectedReceipts,
      expectedBucket: bucketOf(s.expectedReceipts),
      decryptionFingerprint: dec[s.nodeKey].fingerprint, specFingerprint: s.fingerprint,
      antiDupCode: s.antiDupCode };
    base.fingerprint = sha(JSON.stringify({ ...base, face: 'registration-redaction' }));
    return base;
  });
}
export const pseudonymFor = (saltRef, purpose, audience, slipNo) =>
  sha(['pseudonym', saltRef, purpose, audience, slipNo].join(':'));
function upstreamStates(registrations, completed) {
  const pages = [1, 2].map(page => registrationQueryGate({
    purpose: 'redaction-upstream', seat: REGISTRAR, queryRef: 'red-up-' + page,
    type: 'detail', page, pageSize: 10, registrations, completed }));
  const rows = pages.flatMap(p => p.rows);
  return { valid: pages.every(p => p.valid), bad: pages.flatMap(p => p.bad),
    stateByKey: Object.fromEntries(rows.map(r => [r.nodeKey, r.state])),
    counts: pages[0] ? pages[0].counts : null };
}
const FORBIDDEN = ['token', 'secret', 'password', 'credential', 'apiKey', 'price', 'charging',
  'keyMaterial', 'privateKey', 'keyValue', 'saltValue', 'saltMaterial', 'mappingTable', 'pseudonymMap'];
function scanForbidden(o, path = '', out = []) {
  if (!o || typeof o !== 'object') return out;
  for (const [k, v] of Object.entries(o)) {
    if (FORBIDDEN.includes(k)) out.push(path + k);
    if (v && typeof v === 'object') scanForbidden(v, path + k + '.', out);
  } return out;
}
export function registrationRedactionGate(req = {}) {
  const specs = redactionSpecs();
  const byKey = Object.fromEntries(specs.map(s => [s.nodeKey, s]));
  const bad = [];
  if (scanForbidden(req).length) bad.push('forbidden-key');
  if (req.claimClosed || req.claimRedacted || req.claimRedactionDone || req.claimAnonymous ||
    req.claimReversible || req.claimReidentifiable || req.claimDispatched || req.claimSupplied ||
    req.claimAck || req.claimNextBatchUnlocked || req.claimDeleted || req.claimRegistered ||
    req.claimEncrypted || req.claimDecrypted)
    bad.push('false-claim');
  if (!req.purpose) bad.push('purpose-missing');
  if (!req.redactionRef) bad.push('redaction-ref-missing');
  const seat = req.seat, audience = req.audience, level = req.level || 'masked';
  const proposalOnly = !!req.proposalOnly;
  if (!LEVELS.includes(level)) bad.push('level-invalid:' + level);
  if (proposalOnly) { if (seat !== REGISTRAR) bad.push('proposer-not-registrar:' + seat); }
  else if (seat !== REGISTRAR) bad.push('redactor-not-registrar:' + seat);
  if (!AUDIENCES.includes(audience)) bad.push('audience-blocked:' + audience);
  if (audience === REGISTRAR) bad.push('registrar-self-share-blocked');
  // 级别对版：full只指挥官 / masked只其余五席 / summary只James与指挥官
  if (level === 'full' && audience !== 'commander') bad.push('level-audience-mismatch:full:' + audience);
  if (level === 'masked' && !MASKED_SEATS.includes(audience)) bad.push('level-audience-mismatch:masked:' + audience);
  if (level === 'summary' && !['james', 'commander'].includes(audience)) bad.push('level-audience-mismatch:summary:' + audience);
  if (req.saltRef !== undefined && req.saltRef !== SALT_REF) bad.push('saltref-mismatch:' + req.saltRef);
  const k = req.k === undefined ? K_DEFAULT : req.k;
  if (!Number.isInteger(k) || k < K_MIN || k > K_MAX) bad.push('k-invalid:' + k);
  const keys = req.slips || specs.map(s => s.nodeKey);
  if (!Array.isArray(keys) || keys.length === 0) bad.push('slips-missing');
  else if (keys.length > BATCH_MAX) bad.push('batch-over-limit:' + keys.length);
  const seen = new Set();
  for (const key of Array.isArray(keys) ? keys : []) {
    if (!byKey[key]) bad.push('unknown-slip:' + key);
    if (seen.has(key)) bad.push('duplicate-slip:' + key);
    seen.add(key);
  }
  if (level === 'summary' && req.slips) bad.push('summary-with-slips-blocked');
  if (!proposalOnly) {
    if (!req.reason) bad.push('reason-missing');
    else if (!PURPOSES.includes(req.reason)) bad.push('purpose-not-whitelisted:' + req.reason);
    if (req.approver !== 'commander') bad.push('approver-not-commander:' + req.approver);
    if (req.approver && req.approver === seat) bad.push('self-approve-blocked');
    if (req.approval !== 'approve') bad.push('approval-not-approve:' + req.approval);
    if (req.approvalConditional) bad.push('approval-conditional-blocked');
    if (!req.approvalLetterRef) bad.push('approval-letter-missing');
    else if (req.approvalLetterRef === req.redactionRef) bad.push('approval-letter-reuse');
  } else if (req.reason && !PURPOSES.includes(req.reason)) bad.push('purpose-not-whitelisted:' + req.reason);
  // 重复分享差分挡：同受众同用途已分享过再换引用分享整拒（seenShare由调用方账本模拟）
  if (req.seenShare && req.seenShare.audience === audience &&
      req.seenShare.purpose === (req.reason || req.purpose) &&
      req.seenShare.ref !== req.redactionRef)
    bad.push('repeat-share-differential-blocked');
  if (req.crossAudienceLink) bad.push('cross-audience-linkage-blocked');
  if (req.deleteOriginal || req.overwriteSpec || req.mutateRecord || req.externalSend) bad.push('redaction-mutation-blocked');
  const rate = req.ratePerMinute === undefined ? 1 : req.ratePerMinute;
  if (!Number.isInteger(rate) || rate < 1 || rate > RATE_MAX) bad.push('rate-invalid:' + rate);
  if (req.fields) for (const f of req.fields) if (!PAYLOAD_FIELDS.includes(f)) bad.push('field-not-whitelisted:' + f);
  const up = upstreamStates(req.registrations || [], req.completed || []);
  if (!up.valid) bad.push('upstream-query-invalid:' + up.bad.join(','));
  const selKeys = (Array.isArray(keys) ? keys : []).filter(key => byKey[key]);
  const paramHash = sha(JSON.stringify({ seat, audience, level, k, selKeys,
    reason: req.reason || null, saltRef: req.saltRef || SALT_REF }));
  let dup = 0;
  if (req.seenRedactionRef) {
    if (req.seenRedactionRef.ref === req.redactionRef && req.seenRedactionRef.paramHash !== paramHash)
      bad.push('redaction-ref-reuse-diff-params');
    else if (req.seenRedactionRef.ref === req.redactionRef) dup = 1;
  }
  const queued = !!(req.night || req.offline);
  const valid = bad.length === 0;
  let rows = [], suppressed = 0, summary = null, redactNow = 0, redactionId = null;
  if (valid && !queued && !proposalOnly) {
    const purpose = req.reason || req.purpose;
    if (level === 'summary') {
      summary = {};
      for (const st of STATES) {
        const c = up.counts[st];
        // James小格1..k-1只露<k；指挥官汇总精确
        summary[st] = audience === 'james' && c > 0 && c < k ? '<' + k : c;
      }
      summary.total = specs.length;
      summary.expectedReceipts = specs.reduce((a, s) => a + s.expectedReceipts, 0);
    } else if (level === 'full') {
      rows = selKeys.map(key => { const s = byKey[key];
        return { slipNo: s.slipNo, nodeKey: s.nodeKey, kind: s.kind, depth: s.depth,
          expectedReceipts: s.expectedReceipts, state: up.stateByKey[key], fingerprint: s.fingerprint }; });
    } else {
      // masked：状态+预期分桶组合小于k整组抑制
      const groups = {};
      for (const key of selKeys) {
        const g = up.stateByKey[key] + '|' + byKey[key].expectedBucket;
        (groups[g] = groups[g] || []).push(key);
      }
      for (const key of selKeys) {
        const s = byKey[key], g = up.stateByKey[key] + '|' + s.expectedBucket;
        if (groups[g].length < k) { suppressed++; continue; }
        rows.push({ pseudonym: pseudonymFor(SALT_REF, purpose, audience, s.slipNo),
          state: up.stateByKey[key], expectedBucket: s.expectedBucket });
      }
    }
    redactNow = level === 'summary' ? 0 : rows.length;
    redactionId = 'RED-' + sha(req.redactionRef + '|' + paramHash);
  }
  return { valid, bad, dup, queued: valid && queued ? 1 : 0, level, audience, k,
    rows, rowCount: rows.length, suppressed, summary,
    partialRedaction: level !== 'summary' && selKeys.length > 0 && selKeys.length < specs.length,
    redactNow, redactionId, proposalOnly, paramHash, originalsRetained: true,
    dispatchUnlocked: 0, registeredByRedaction: 0, redactionDone: false, redacted: false,
    anonymous: false, dispatched: 0, closed: false, nextBatchUnlocked: 0,
    ackProduced: false, deleted: false, executable: false };
}
function regAll(completed) {
  return { registrations: slipSpecs().map(s => ({ nodeKey: s.nodeKey, slipNo: s.slipNo,
    antiDupCode: s.antiDupCode, fingerprint: s.fingerprint, registrar: REGISTRAR,
    rulerSeat: 'commander', letterRef: `REG-${s.nodeKey}` })),
    completed: completed || [] };
}
export function scenes() {
  const specs = redactionSpecs();
  const frontier = specs.filter(s => s.deps.length === 0).map(s => s.nodeKey);
  const base = { purpose: 'sim', seat: REGISTRAR, audience: 'liudi-s1', level: 'masked',
    redactionRef: 'REDREF-1', reason: 'audit-readback', saltRef: SALT_REF,
    approver: 'commander', approval: 'approve', approvalLetterRef: 'CMD-RED-1' };
  const S = (name, r) => ({ name, valid: r.valid, bad: r.bad, dup: r.dup, queued: r.queued,
    level: r.level, rowCount: r.rowCount, rows: r.rows, suppressed: r.suppressed, summary: r.summary,
    partialRedaction: r.partialRedaction, redactNow: r.redactNow, redactionId: r.redactionId,
    dispatchUnlocked: r.dispatchUnlocked, closed: r.closed, dispatched: r.dispatched });
  const first = registrationRedactionGate({ ...base });
  return [
    S('masked-all-unregistered', first),
    S('masked-all-registered', registrationRedactionGate({ ...base, ...regAll() })),
    S('masked-all-completed', registrationRedactionGate({ ...base, ...regAll(specs.map(s => s.nodeKey)) })),
    S('masked-frontier-partial', registrationRedactionGate({ ...base, slips: frontier })),
    S('masked-partial-three', registrationRedactionGate({ ...base, slips: specs.slice(0, 3).map(s => s.nodeKey) })),
    S('masked-k2', registrationRedactionGate({ ...base, k: 2 })),
    S('masked-k5', registrationRedactionGate({ ...base, k: 5 })),
    S('masked-audience-s6', registrationRedactionGate({ ...base, audience: 'liudi-s6' })),
    S('masked-handover-purpose', registrationRedactionGate({ ...base, reason: 'seat-handover' })),
    S('full-commander', registrationRedactionGate({ ...base, audience: 'commander', level: 'full' })),
    S('summary-james', registrationRedactionGate({ ...base, audience: 'james', level: 'summary' })),
    S('summary-james-registered', registrationRedactionGate({ ...base, audience: 'james', level: 'summary', ...regAll() })),
    S('summary-commander', registrationRedactionGate({ ...base, audience: 'commander', level: 'summary' })),
    S('field-subset', registrationRedactionGate({ ...base, fields: ['pseudonym', 'state'] })),
    S('proposal-only', registrationRedactionGate({ purpose: 'sim', seat: REGISTRAR, audience: 'liudi-s1',
      level: 'masked', redactionRef: 'REDREF-1', reason: 'audit-readback', proposalOnly: true })),
    S('repeat-idempotent', registrationRedactionGate({ ...base,
      seenRedactionRef: { ref: 'REDREF-1', paramHash: first.paramHash } })),
    S('night-queue', registrationRedactionGate({ ...base, night: true })),
    S('offline-queue', registrationRedactionGate({ ...base, offline: true })),
    S('full-to-masked-seat-blocked', registrationRedactionGate({ ...base, level: 'full' })),
    S('full-to-james-blocked', registrationRedactionGate({ ...base, audience: 'james', level: 'full' })),
    S('masked-to-commander-blocked', registrationRedactionGate({ ...base, audience: 'commander', level: 'masked' })),
    S('masked-to-james-blocked', registrationRedactionGate({ ...base, audience: 'james', level: 'masked' })),
    S('summary-to-seat-blocked', registrationRedactionGate({ ...base, level: 'summary' })),
    S('audience-public-blocked', registrationRedactionGate({ ...base, audience: 'public' })),
    S('audience-unknown-blocked', registrationRedactionGate({ ...base, audience: 'nobody' })),
    S('registrar-self-share-blocked', registrationRedactionGate({ ...base, audience: REGISTRAR })),
    S('redactor-not-registrar', registrationRedactionGate({ ...base, seat: 'liudi-s1' })),
    S('level-invalid', registrationRedactionGate({ ...base, level: 'raw' })),
    S('saltref-mismatch', registrationRedactionGate({ ...base, saltRef: 'saltref:other-v1' })),
    S('salt-value-field', registrationRedactionGate({ ...base, saltValue: 'x' })),
    S('mapping-table-field', registrationRedactionGate({ ...base, mappingTable: {} })),
    S('k-too-small', registrationRedactionGate({ ...base, k: 1 })),
    S('k-too-large', registrationRedactionGate({ ...base, k: 6 })),
    S('k-fraction', registrationRedactionGate({ ...base, k: 2.5 })),
    S('purpose-not-whitelisted', registrationRedactionGate({ ...base, reason: 'curiosity' })),
    S('reason-missing', registrationRedactionGate({ ...base, reason: undefined })),
    S('no-approval', registrationRedactionGate({ ...base,
      approver: undefined, approval: undefined, approvalLetterRef: undefined })),
    S('self-approve-blocked', registrationRedactionGate({ ...base, approver: REGISTRAR })),
    S('conditional-approval-blocked', registrationRedactionGate({ ...base, approvalConditional: true })),
    S('approval-rejected-blocked', registrationRedactionGate({ ...base, approval: 'reject' })),
    S('approval-letter-reuse', registrationRedactionGate({ ...base, approvalLetterRef: 'REDREF-1' })),
    S('approval-letter-missing', registrationRedactionGate({ ...base, approvalLetterRef: undefined })),
    S('repeat-share-differential', registrationRedactionGate({ ...base, redactionRef: 'REDREF-2',
      seenShare: { audience: 'liudi-s1', purpose: 'audit-readback', ref: 'REDREF-1' } })),
    S('cross-audience-linkage', registrationRedactionGate({ ...base, crossAudienceLink: true })),
    S('unknown-slip', registrationRedactionGate({ ...base, slips: ['nope'] })),
    S('duplicate-slip', registrationRedactionGate({ ...base, slips: [frontier[0], frontier[0]] })),
    S('slips-empty', registrationRedactionGate({ ...base, slips: [] })),
    S('slips-over-limit', registrationRedactionGate({ ...base,
      slips: [...specs.map(s => s.nodeKey), frontier[0]] })),
    S('summary-with-slips', registrationRedactionGate({ ...base, audience: 'james', level: 'summary', slips: frontier })),
    S('external-send-blocked', registrationRedactionGate({ ...base, externalSend: true })),
    S('mutate-record-blocked', registrationRedactionGate({ ...base, mutateRecord: true })),
    S('purpose-missing', registrationRedactionGate({ seat: REGISTRAR, audience: 'james', level: 'summary', redactionRef: 'REDREF-1' })),
    S('redaction-ref-missing', registrationRedactionGate({ purpose: 'sim', seat: REGISTRAR, audience: 'james', level: 'summary' })),
    S('rate-11', registrationRedactionGate({ ...base, ratePerMinute: 11 })),
    S('slipno-field-blocked', registrationRedactionGate({ ...base, fields: ['slipNo'] })),
    S('antidup-field-blocked', registrationRedactionGate({ ...base, fields: ['antiDupCode'] })),
    S('evidence-field-blocked', registrationRedactionGate({ ...base, fields: ['evidence'] })),
    S('expected-exact-field-blocked', registrationRedactionGate({ ...base, fields: ['expectedReceipts'] })),
    S('ref-reuse-diff-params', registrationRedactionGate({ ...base, audience: 'liudi-s2',
      seenRedactionRef: { ref: 'REDREF-1', paramHash: first.paramHash } })),
    S('ack-claim-blocked', registrationRedactionGate({ ...base, claimAck: true })),
    S('redacted-claim-blocked', registrationRedactionGate({ ...base, claimRedacted: true })),
    S('anonymous-claim-blocked', registrationRedactionGate({ ...base, claimAnonymous: true })),
    S('reversible-claim-blocked', registrationRedactionGate({ ...base, claimReversible: true })),
    S('registered-claim-blocked', registrationRedactionGate({ ...base, claimRegistered: true })),
    S('deleted-claim-blocked', registrationRedactionGate({ ...base, claimDeleted: true })),
    S('closed-claim-blocked', registrationRedactionGate({ ...base, claimClosed: true })),
    S('credential-key-blocked', registrationRedactionGate({ ...base, credential: 'x' })),
    S('private-key-blocked', registrationRedactionGate({ ...base, privateKey: 'x' })),
  ];
}
export function buildPackage() {
  const specs = redactionSpecs(), sc = scenes();
  const totalFingerprint = sha(specs.map(s => s.fingerprint).join('|'));
  return {
    package: 'sansuo-receipt-dispatch-registration-redaction-precondition',
    date: '2026-12-23', organ: 'collection+bus', operator: REGISTRAR,
    criteria: CRITERIA, batchMax: BATCH_MAX, rateMax: RATE_MAX, saltRef: SALT_REF,
    levels: LEVELS, audiences: AUDIENCES, maskedSeats: MASKED_SEATS, purposes: PURPOSES,
    kMin: K_MIN, kMax: K_MAX, kDefault: K_DEFAULT,
    maskedFields: MASKED_FIELDS, fullFields: FULL_FIELDS, payloadFields: PAYLOAD_FIELDS,
    pseudonymNote: '假名按saltRef名+用途+受众+单派生，只是串联令牌不是保密手段；不持有盐值不产映射表，不宣称匿名/可逆/可反查，真保护靠准标识符泛化+小组合抑制',
    specs, specCount: specs.length, fieldsPerSpec: Object.keys(specs[0]).length,
    dependencyEdges: specs.reduce((a, s) => a + s.deps.length, 0),
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    bucketCounts: { low: specs.filter(s => s.expectedBucket === 'low').length,
      high: specs.filter(s => s.expectedBucket === 'high').length },
    ledgerReceipts: 65, ledgerNote: '台账65封为逐层载荷子集，不与782混计（提案待裁）',
    totalFingerprint, scenes: sc,
    trueState: { registered: 0, redacted: 0, dispatched: 0, counted: 0, closed: false,
      nextBatchUnlocked: 0, threeLocksComplete: '0/17', registration: '0/83', captureAllowed: false,
      inLake: false, supplied: false, charging: false, price: null },
    boundary: { registered: false, redacted: false, anonymous: false, dispatched: false, accepted: false,
      closed: false, cardShown: false, deleted: false, executed: false, ruling: null,
      pending_unique_total: null },
    judgment: 'dispatch-registration-redaction-precondition-awaiting-completions',
  };
}
export function validate(p = buildPackage()) {
  const bad = [];
  if (p.specCount !== 14) bad.push('spec-count');
  if (p.expectedReceipts !== 782) bad.push('expected-782');
  if (p.dependencyEdges !== 16) bad.push('dependency-edges-16');
  if (p.bucketCounts.low !== 2 || p.bucketCounts.high !== 12) bad.push('bucket-2-12');
  if (new Set(p.specs.map(s => s.fingerprint)).size !== 14) bad.push('fingerprint-unique');
  if (new Set(p.specs.map(s => s.slipNo)).size !== 14) bad.push('slipno-unique');
  if (p.specs.some(s => s.fingerprint === s.decryptionFingerprint)) bad.push('redaction-fingerprint-fresh');
  const sc = Object.fromEntries(p.scenes.map(s => [s.name, s]));
  const m = sc['masked-all-unregistered'];
  if (!m.valid || m.rowCount !== 12 || m.suppressed !== 2 || m.redactNow !== 12) bad.push('masked-12-suppressed2');
  if (m.closed !== false || m.dispatched !== 0 || m.dispatchUnlocked !== 0) bad.push('masked-not-closed-not-unlocked');
  if (m.partialRedaction !== false || sc['masked-partial-three'].partialRedaction !== true) bad.push('partial-marked');
  if (m.rows.some(r => Object.keys(r).length !== 3 || 'slipNo' in r || 'nodeKey' in r || 'expectedReceipts' in r)) bad.push('masked-whitelist-3');
  if (new Set(m.rows.map(r => r.pseudonym)).size !== 12) bad.push('pseudonym-unique');
  if (!m.redactionId || !m.redactionId.startsWith('RED-')) bad.push('redaction-id-derived');
  if (sc['masked-k2'].rowCount !== 14 || sc['masked-k2'].suppressed !== 0) bad.push('k2-all-exposed');
  if (sc['masked-k5'].rowCount !== 12 || sc['masked-k5'].suppressed !== 2) bad.push('k5-suppressed2');
  if (sc['masked-all-completed'].rowCount !== 12 || sc['masked-all-completed'].suppressed !== 2) bad.push('completed-12-2');
  if (!sc['masked-all-registered'].valid || sc['masked-all-registered'].rowCount + sc['masked-all-registered'].suppressed !== 14) bad.push('registered-rows-plus-suppressed-14');
  if (sc['full-commander'].rowCount !== 14 || sc['full-commander'].suppressed !== 0) bad.push('full-commander-14');
  const sj = sc['summary-james'];
  if (!sj.valid || sj.rowCount !== 0 || sj.summary.unregistered !== 14 || sj.summary.total !== 14) bad.push('james-summary');
  const sjr = sc['summary-james-registered'];
  if (!sjr.valid || !Object.values(sjr.summary).includes('<3')) bad.push('james-small-cell-lt-k');
  if (sc['summary-commander'].summary.unregistered !== 14) bad.push('commander-summary-exact');
  // 假名不可串联：换受众/换用途假名全异
  const s1 = new Set(m.rows.map(r => r.pseudonym));
  if (sc['masked-audience-s6'].rows.some(r => s1.has(r.pseudonym))) bad.push('pseudonym-cross-audience-unlinkable');
  if (sc['masked-handover-purpose'].rows.some(r => s1.has(r.pseudonym))) bad.push('pseudonym-cross-purpose-unlinkable');
  if (!sc['proposal-only'].valid || sc['proposal-only'].redactNow !== 0 || sc['proposal-only'].redactionId !== null) bad.push('proposal-not-redacted');
  if (sc['repeat-idempotent'].dup !== 1) bad.push('idempotent');
  if (sc['night-queue'].queued !== 1 || sc['night-queue'].rowCount !== 0) bad.push('night-queue');
  for (const n of ['full-to-masked-seat-blocked','full-to-james-blocked','masked-to-commander-blocked',
    'masked-to-james-blocked','summary-to-seat-blocked','audience-public-blocked','audience-unknown-blocked',
    'registrar-self-share-blocked','redactor-not-registrar','level-invalid','saltref-mismatch',
    'salt-value-field','mapping-table-field','k-too-small','k-too-large','k-fraction',
    'purpose-not-whitelisted','reason-missing','no-approval','self-approve-blocked',
    'conditional-approval-blocked','approval-rejected-blocked','approval-letter-reuse','approval-letter-missing',
    'repeat-share-differential','cross-audience-linkage','unknown-slip','duplicate-slip','slips-empty',
    'slips-over-limit','summary-with-slips','external-send-blocked','mutate-record-blocked','purpose-missing',
    'redaction-ref-missing','rate-11','slipno-field-blocked','antidup-field-blocked','evidence-field-blocked',
    'expected-exact-field-blocked','ref-reuse-diff-params','ack-claim-blocked','redacted-claim-blocked',
    'anonymous-claim-blocked','reversible-claim-blocked','registered-claim-blocked','deleted-claim-blocked',
    'closed-claim-blocked','credential-key-blocked','private-key-blocked'])
    if (sc[n].valid || sc[n].redactNow !== 0) bad.push('should-block:' + n);
  return { valid: bad.length === 0, bad };
}
export function renderPage(p = buildPackage()) {
  return `# 采集派单登记脱敏前置包（2026-12-23，未发送）\n\n14单登记脱敏、预期782封（不与台账65混计）、full只指挥官/masked只其余五席/James只summary、假名按saltRef名+用途+受众+单派生不可串联、saltRef只记名不碰凭证值、脱敏行白名单3字段、状态+分桶小组合小于k=${K_DEFAULT}整组抑制、汇总小格只露<k、限速${RATE_MAX}提案。真登记0、真脱敏0、真派发0、完整三锁0/17、登记0/83。脱敏齐≠已脱敏≠已匿名≠已登记≠已销账≠已删除。待指挥官验收，不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--redact')) { console.error('拒绝：前置包不真脱敏'); process.exit(2); }
  const p = buildPackage(), v = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-registration-redaction-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-registration-redaction-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ specCount: p.specCount, expectedReceipts: p.expectedReceipts,
    totalFingerprint: p.totalFingerprint, scenes: p.scenes.length, valid: v.valid, bad: v.bad }, null, 2));
  if (!v.valid) process.exit(1);
}
