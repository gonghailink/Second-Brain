// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 真调用上游派单登记脱敏 registrationRedactionGate 取分级视图行（full/masked/summary+抑制数）+ redactionSpecs 指纹基底 + slipSpecs 钉版（14单/预期782封）；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费不删除不真登记不真水印不外发，不碰凭证值，不持有盐值/标记钥不产映射表
// ③输出: 采集派单登记水印前置包——14单登记水印面（谁提谁批、提议算不算已水印、受众分级承脱敏full只指挥官/masked只其余五席/James只summary、逐行标记绑定markRef名+用途+受众+级别+行标识同受众稳定跨受众跨用途全异、markRef只记名混标记钥/盐值/映射表整拒、抑制行不打标记不漏数、汇总单标记、呈递标记验版篡改/行间调包/缺失/多余/重复/跨受众复用逐名检出、去标记/不可追溯/匿名宣称挡、载荷白名单、限额限速、幂等、夜里离线挂队、ack与宣称）；标记只是溯源令牌不是保密手段，不证明真通道已嵌入不可去水印
// ④唯一操作人: liudi-s3（登记席提案）；不自销账不自验收，待指挥官验收；C波三路与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真登记0、真水印0、真派发0、完整三锁0/17、登记0/83如实标，水印齐≠已水印≠已溯源≠已登记≠已派发≠已销账≠下批解锁≠已删除
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { registrationRedactionGate, redactionSpecs, LEVELS, AUDIENCES, MASKED_SEATS, PURPOSES, SALT_REF }
  from './sansuo-receipt-dispatch-registration-redaction-precondition-core.mjs';
import { slipSpecs } from './sansuo-receipt-dispatch-slip-registration-precondition-core.mjs';
import { REGISTRAR } from './sansuo-receipt-delivery-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = (s, n = 12) => createHash('sha256').update(s).digest('hex').slice(0, n);
export const BATCH_MAX = 14;
export const RATE_MAX = 10;
export const MARK_REF = 'markref:liudi-s3-reg-watermark-v1';
export { LEVELS, AUDIENCES, MASKED_SEATS, PURPOSES };
export const PAYLOAD_FIELDS = ['pseudonym', 'state', 'expectedBucket', 'watermark', 'level', 'audience', 'verdict'];
export const CRITERIA = [
  'proposer-approver-seats', 'proposal-not-watermarked', 'audience-level-inherits-redaction',
  'per-row-mark-binds-markref-purpose-audience-level-rowref',
  'markref-name-only-no-mark-key-no-salt-value-no-mapping-table',
  'suppressed-rows-unmarked-count-not-leaked', 'summary-single-mark',
  'presented-marks-verify-tamper-swap-missing-extra-duplicate-named',
  'cross-audience-cross-purpose-marks-unlinkable', 'partial-watermark-marked',
  'strip-untraceable-anonymity-claims-blocked',
  'purpose-whitelist-payload-whitelist-batch-rate-idempotent-night-queue-ack-claims',
];
export function watermarkSpecs() {
  const red = Object.fromEntries(redactionSpecs().map(s => [s.nodeKey, s]));
  return slipSpecs().map(s => {
    const base = { slipNo: s.slipNo, nodeKey: s.nodeKey, kind: s.kind,
      deps: s.deps, depth: s.depth, expectedReceipts: s.expectedReceipts,
      expectedBucket: red[s.nodeKey].expectedBucket,
      redactionFingerprint: red[s.nodeKey].fingerprint, specFingerprint: s.fingerprint,
      antiDupCode: s.antiDupCode };
    base.fingerprint = sha(JSON.stringify({ ...base, face: 'registration-watermark' }));
    return base;
  });
}
export const markFor = (markRef, purpose, audience, level, rowRef) =>
  'WM-' + sha(['watermark', markRef, purpose, audience, level, rowRef].join(':'));
const FORBIDDEN = ['token', 'secret', 'password', 'credential', 'apiKey', 'price', 'charging',
  'keyMaterial', 'privateKey', 'keyValue', 'saltValue', 'saltMaterial', 'mappingTable', 'pseudonymMap',
  'markKey', 'markMaterial', 'watermarkKey'];
function scanForbidden(o, path = '', out = []) {
  if (!o || typeof o !== 'object') return out;
  for (const [k, v] of Object.entries(o)) {
    if (FORBIDDEN.includes(k)) out.push(path + k);
    if (v && typeof v === 'object') scanForbidden(v, path + k + '.', out);
  } return out;
}
export function registrationWatermarkGate(req = {}) {
  const specs = watermarkSpecs();
  const bad = [];
  if (scanForbidden(req).length) bad.push('forbidden-key');
  if (req.claimClosed || req.claimWatermarked || req.claimWatermarkDone || req.claimStripped ||
    req.claimUntraceable || req.claimAnonymous || req.claimTraced || req.claimDispatched ||
    req.claimSupplied || req.claimAck || req.claimNextBatchUnlocked || req.claimDeleted ||
    req.claimRegistered || req.claimRedacted)
    bad.push('false-claim');
  if (!req.purpose) bad.push('purpose-missing');
  if (!req.watermarkRef) bad.push('watermark-ref-missing');
  if (req.markRef !== undefined && req.markRef !== MARK_REF) bad.push('markref-mismatch:' + req.markRef);
  if (req.stripMark || req.removeWatermark || req.externalSend || req.mutateRecord || req.deleteOriginal)
    bad.push('watermark-mutation-blocked');
  if (req.fields) for (const f of req.fields) if (!PAYLOAD_FIELDS.includes(f)) bad.push('field-not-whitelisted:' + f);
  const level = req.level || 'masked', audience = req.audience;
  const proposalOnly = !!req.proposalOnly;
  // 上游脱敏闸真调用：席位/批准/受众级别/用途/k/单集/限速/差分分享全承上游判定
  const up = registrationRedactionGate({ purpose: req.purpose, seat: req.seat, audience, level,
    redactionRef: req.watermarkRef, reason: req.reason, saltRef: req.saltRef || SALT_REF, k: req.k,
    slips: req.slips, approver: req.approver, approval: req.approval,
    approvalConditional: req.approvalConditional, approvalLetterRef: req.approvalLetterRef,
    proposalOnly, registrations: req.registrations, completed: req.completed,
    ratePerMinute: req.ratePerMinute, seenShare: req.seenShare,
    crossAudienceLink: req.crossAudienceLink });
  if (!up.valid) bad.push('upstream-redaction-invalid:' + up.bad.join(','));
  const selCount = req.slips ? req.slips.length : specs.length;
  const paramHash = sha(JSON.stringify({ seat: req.seat, audience, level, k: up.k,
    slips: req.slips || null, reason: req.reason || null, markRef: req.markRef || MARK_REF }));
  let dup = 0;
  if (req.seenWatermarkRef) {
    if (req.seenWatermarkRef.ref === req.watermarkRef && req.seenWatermarkRef.paramHash !== paramHash)
      bad.push('watermark-ref-reuse-diff-params');
    else if (req.seenWatermarkRef.ref === req.watermarkRef) dup = 1;
  }
  const queued = !!(req.night || req.offline);
  const purpose = req.reason || req.purpose;
  let rows = [], summary = null, watermarkNow = 0, watermarkId = null;
  let verifyErrors = [], errorCount = 0;
  const preValid = bad.length === 0;
  if (preValid && !queued && !proposalOnly) {
    if (level === 'summary') {
      summary = { ...up.summary, watermark: markFor(MARK_REF, purpose, audience, level, 'summary') };
      watermarkNow = 1;
    } else {
      rows = up.rows.map(r => {
        const rowRef = level === 'full' ? r.slipNo : r.pseudonym;
        return { ...r, watermark: markFor(MARK_REF, purpose, audience, level, rowRef) };
      });
      watermarkNow = rows.length;
    }
    watermarkId = 'WMID-' + sha(req.watermarkRef + '|' + paramHash);
    // 呈递标记验版：逐行绑定，篡改/调包/缺失/多余/重复逐名
    if (req.presentedMarks !== undefined) {
      const expected = new Map();
      if (level === 'summary') expected.set('summary', summary.watermark);
      else for (const r of rows) expected.set(level === 'full' ? r.slipNo : r.pseudonym, r.watermark);
      if (!Array.isArray(req.presentedMarks)) verifyErrors.push('presented-marks-not-array');
      else {
        const seenRefs = new Set();
        for (const e of req.presentedMarks) {
          if (!e || typeof e.rowRef !== 'string' || typeof e.watermark !== 'string') {
            verifyErrors.push('presented-mark-malformed'); continue;
          }
          if (seenRefs.has(e.rowRef)) verifyErrors.push('presented-mark-duplicate:' + e.rowRef);
          seenRefs.add(e.rowRef);
          if (!expected.has(e.rowRef)) verifyErrors.push('presented-mark-extra:' + e.rowRef);
          else if (expected.get(e.rowRef) !== e.watermark)
            verifyErrors.push('presented-mark-mismatch:' + e.rowRef);
        }
        for (const ref of expected.keys())
          if (!seenRefs.has(ref)) verifyErrors.push('presented-mark-missing:' + ref);
      }
      errorCount = verifyErrors.length;
      if (req.presentedErrorCount !== undefined && req.presentedErrorCount !== errorCount)
        bad.push('presented-error-count-mismatch:' + req.presentedErrorCount + '!=' + errorCount);
    }
  }
  const valid = bad.length === 0;
  if (!valid) { rows = []; summary = null; watermarkNow = 0; watermarkId = null; }
  return { valid, bad, dup, queued: valid && queued ? 1 : 0, level, audience, k: up.k,
    rows, rowCount: rows.length, suppressed: up.suppressed, summary,
    partialWatermark: level !== 'summary' && selCount > 0 && selCount < specs.length,
    watermarkNow, watermarkId, proposalOnly, paramHash, verifyErrors, errorCount,
    originalsRetained: true, dispatchUnlocked: 0, registeredByWatermark: 0,
    watermarkDone: false, watermarked: false, traced: false, dispatched: 0, closed: false,
    nextBatchUnlocked: 0, ackProduced: false, deleted: false, executable: false };
}
function regAll(completed) {
  return { registrations: slipSpecs().map(s => ({ nodeKey: s.nodeKey, slipNo: s.slipNo,
    antiDupCode: s.antiDupCode, fingerprint: s.fingerprint, registrar: REGISTRAR,
    rulerSeat: 'commander', letterRef: `REG-${s.nodeKey}` })),
    completed: completed || [] };
}
export function scenes() {
  const specs = watermarkSpecs();
  const frontier = specs.filter(s => s.deps.length === 0).map(s => s.nodeKey);
  const base = { purpose: 'sim', seat: REGISTRAR, audience: 'liudi-s1', level: 'masked',
    watermarkRef: 'WMREF-1', reason: 'audit-readback', markRef: MARK_REF,
    approver: 'commander', approval: 'approve', approvalLetterRef: 'CMD-WM-1' };
  const S = (name, r) => ({ name, valid: r.valid, bad: r.bad, dup: r.dup, queued: r.queued,
    level: r.level, rowCount: r.rowCount, rows: r.rows, suppressed: r.suppressed, summary: r.summary,
    partialWatermark: r.partialWatermark, watermarkNow: r.watermarkNow, watermarkId: r.watermarkId,
    verifyErrors: r.verifyErrors, errorCount: r.errorCount,
    dispatchUnlocked: r.dispatchUnlocked, closed: r.closed, dispatched: r.dispatched });
  const first = registrationWatermarkGate({ ...base });
  const exactMarks = first.rows.map(r => ({ rowRef: r.pseudonym, watermark: r.watermark }));
  const tampered = exactMarks.map((e, i) => i === 0 ? { ...e, watermark: 'WM-000000000000' } : e);
  const swapped = exactMarks.map((e, i) => i === 0 ? { ...e, watermark: exactMarks[1].watermark }
    : i === 1 ? { ...e, watermark: exactMarks[0].watermark } : e);
  const crossAud = registrationWatermarkGate({ ...base, audience: 'liudi-s6' });
  const crossMarks = crossAud.rows.map(r => ({ rowRef: r.pseudonym, watermark: r.watermark }));
  return [
    S('masked-all-unregistered', first),
    S('masked-all-registered', registrationWatermarkGate({ ...base, ...regAll() })),
    S('masked-all-completed', registrationWatermarkGate({ ...base, ...regAll(specs.map(s => s.nodeKey)) })),
    S('masked-frontier-partial', registrationWatermarkGate({ ...base, slips: frontier })),
    S('masked-partial-three', registrationWatermarkGate({ ...base, slips: specs.slice(0, 3).map(s => s.nodeKey) })),
    S('masked-k2', registrationWatermarkGate({ ...base, k: 2 })),
    S('masked-k5', registrationWatermarkGate({ ...base, k: 5 })),
    S('masked-audience-s6', crossAud),
    S('masked-handover-purpose', registrationWatermarkGate({ ...base, reason: 'seat-handover' })),
    S('full-commander', registrationWatermarkGate({ ...base, audience: 'commander', level: 'full' })),
    S('summary-james', registrationWatermarkGate({ ...base, audience: 'james', level: 'summary' })),
    S('summary-james-registered', registrationWatermarkGate({ ...base, audience: 'james', level: 'summary', ...regAll() })),
    S('summary-commander', registrationWatermarkGate({ ...base, audience: 'commander', level: 'summary' })),
    S('field-subset', registrationWatermarkGate({ ...base, fields: ['pseudonym', 'watermark'] })),
    S('proposal-only', registrationWatermarkGate({ purpose: 'sim', seat: REGISTRAR, audience: 'liudi-s1',
      level: 'masked', watermarkRef: 'WMREF-1', reason: 'audit-readback', proposalOnly: true })),
    S('verify-exact', registrationWatermarkGate({ ...base, presentedMarks: exactMarks, presentedErrorCount: 0 })),
    S('verify-tampered-one', registrationWatermarkGate({ ...base, presentedMarks: tampered, presentedErrorCount: 1 })),
    S('verify-swapped-two', registrationWatermarkGate({ ...base, presentedMarks: swapped, presentedErrorCount: 2 })),
    S('verify-missing-one', registrationWatermarkGate({ ...base, presentedMarks: exactMarks.slice(1), presentedErrorCount: 1 })),
    S('verify-extra-one', registrationWatermarkGate({ ...base,
      presentedMarks: [...exactMarks, { rowRef: 'nope', watermark: 'WM-111111111111' }], presentedErrorCount: 1 })),
    S('verify-duplicate-one', registrationWatermarkGate({ ...base,
      presentedMarks: [...exactMarks, exactMarks[0]], presentedErrorCount: 1 })),
    S('verify-cross-audience-marks', registrationWatermarkGate({ ...base, presentedMarks: crossMarks })),
    S('repeat-idempotent', registrationWatermarkGate({ ...base,
      seenWatermarkRef: { ref: 'WMREF-1', paramHash: first.paramHash } })),
    S('night-queue', registrationWatermarkGate({ ...base, night: true })),
    S('offline-queue', registrationWatermarkGate({ ...base, offline: true })),
    S('full-to-masked-seat-blocked', registrationWatermarkGate({ ...base, level: 'full' })),
    S('full-to-james-blocked', registrationWatermarkGate({ ...base, audience: 'james', level: 'full' })),
    S('masked-to-commander-blocked', registrationWatermarkGate({ ...base, audience: 'commander', level: 'masked' })),
    S('masked-to-james-blocked', registrationWatermarkGate({ ...base, audience: 'james', level: 'masked' })),
    S('summary-to-seat-blocked', registrationWatermarkGate({ ...base, level: 'summary' })),
    S('audience-public-blocked', registrationWatermarkGate({ ...base, audience: 'public' })),
    S('registrar-self-share-blocked', registrationWatermarkGate({ ...base, audience: REGISTRAR })),
    S('watermarker-not-registrar', registrationWatermarkGate({ ...base, seat: 'liudi-s1' })),
    S('level-invalid', registrationWatermarkGate({ ...base, level: 'raw' })),
    S('markref-mismatch', registrationWatermarkGate({ ...base, markRef: 'markref:other-v1' })),
    S('mark-key-field', registrationWatermarkGate({ ...base, markKey: 'x' })),
    S('salt-value-field', registrationWatermarkGate({ ...base, saltValue: 'x' })),
    S('mapping-table-field', registrationWatermarkGate({ ...base, mappingTable: {} })),
    S('k-too-small', registrationWatermarkGate({ ...base, k: 1 })),
    S('purpose-not-whitelisted', registrationWatermarkGate({ ...base, reason: 'curiosity' })),
    S('reason-missing', registrationWatermarkGate({ ...base, reason: undefined })),
    S('no-approval', registrationWatermarkGate({ ...base,
      approver: undefined, approval: undefined, approvalLetterRef: undefined })),
    S('self-approve-blocked', registrationWatermarkGate({ ...base, approver: REGISTRAR })),
    S('conditional-approval-blocked', registrationWatermarkGate({ ...base, approvalConditional: true })),
    S('approval-letter-reuse', registrationWatermarkGate({ ...base, approvalLetterRef: 'WMREF-1' })),
    S('strip-mark-blocked', registrationWatermarkGate({ ...base, stripMark: true })),
    S('external-send-blocked', registrationWatermarkGate({ ...base, externalSend: true })),
    S('unknown-slip', registrationWatermarkGate({ ...base, slips: ['nope'] })),
    S('duplicate-slip', registrationWatermarkGate({ ...base, slips: [frontier[0], frontier[0]] })),
    S('slips-empty', registrationWatermarkGate({ ...base, slips: [] })),
    S('summary-with-slips', registrationWatermarkGate({ ...base, audience: 'james', level: 'summary', slips: frontier })),
    S('purpose-missing', registrationWatermarkGate({ seat: REGISTRAR, audience: 'james', level: 'summary', watermarkRef: 'WMREF-1' })),
    S('watermark-ref-missing', registrationWatermarkGate({ purpose: 'sim', seat: REGISTRAR, audience: 'james', level: 'summary' })),
    S('rate-11', registrationWatermarkGate({ ...base, ratePerMinute: 11 })),
    S('slipno-field-blocked', registrationWatermarkGate({ ...base, fields: ['slipNo'] })),
    S('antidup-field-blocked', registrationWatermarkGate({ ...base, fields: ['antiDupCode'] })),
    S('evidence-field-blocked', registrationWatermarkGate({ ...base, fields: ['evidence'] })),
    S('presented-error-count-mismatch', registrationWatermarkGate({ ...base, presentedMarks: tampered, presentedErrorCount: 0 })),
    S('ref-reuse-diff-params', registrationWatermarkGate({ ...base, audience: 'liudi-s2',
      seenWatermarkRef: { ref: 'WMREF-1', paramHash: first.paramHash } })),
    S('ack-claim-blocked', registrationWatermarkGate({ ...base, claimAck: true })),
    S('watermarked-claim-blocked', registrationWatermarkGate({ ...base, claimWatermarked: true })),
    S('stripped-claim-blocked', registrationWatermarkGate({ ...base, claimStripped: true })),
    S('untraceable-claim-blocked', registrationWatermarkGate({ ...base, claimUntraceable: true })),
    S('anonymous-claim-blocked', registrationWatermarkGate({ ...base, claimAnonymous: true })),
    S('registered-claim-blocked', registrationWatermarkGate({ ...base, claimRegistered: true })),
    S('deleted-claim-blocked', registrationWatermarkGate({ ...base, claimDeleted: true })),
    S('closed-claim-blocked', registrationWatermarkGate({ ...base, claimClosed: true })),
    S('credential-key-blocked', registrationWatermarkGate({ ...base, credential: 'x' })),
    S('private-key-blocked', registrationWatermarkGate({ ...base, privateKey: 'x' })),
  ];
}
export function buildPackage() {
  const specs = watermarkSpecs(), sc = scenes();
  const totalFingerprint = sha(specs.map(s => s.fingerprint).join('|'));
  return {
    package: 'sansuo-receipt-dispatch-registration-watermark-precondition',
    date: '2026-12-23', organ: 'collection+bus', operator: REGISTRAR,
    criteria: CRITERIA, batchMax: BATCH_MAX, rateMax: RATE_MAX, markRef: MARK_REF,
    levels: LEVELS, audiences: AUDIENCES, maskedSeats: MASKED_SEATS, purposes: PURPOSES,
    payloadFields: PAYLOAD_FIELDS,
    markNote: '逐行标记按markRef名+用途+受众+级别+行标识派生，只是溯源令牌不是保密手段；不持有标记钥/盐值不产映射表，不宣称不可去/已溯源/匿名，抑制行不打标记',
    specs, specCount: specs.length, fieldsPerSpec: Object.keys(specs[0]).length,
    dependencyEdges: specs.reduce((a, s) => a + s.deps.length, 0),
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    bucketCounts: { low: specs.filter(s => s.expectedBucket === 'low').length,
      high: specs.filter(s => s.expectedBucket === 'high').length },
    ledgerReceipts: 65, ledgerNote: '台账65封为逐层载荷子集，不与782混计（提案待裁）',
    totalFingerprint, scenes: sc,
    trueState: { registered: 0, watermarked: 0, dispatched: 0, counted: 0, closed: false,
      nextBatchUnlocked: 0, threeLocksComplete: '0/17', registration: '0/83', captureAllowed: false,
      inLake: false, supplied: false, charging: false, price: null },
    boundary: { registered: false, watermarked: false, traced: false, dispatched: false, accepted: false,
      closed: false, cardShown: false, deleted: false, executed: false, ruling: null,
      pending_unique_total: null },
    judgment: 'dispatch-registration-watermark-precondition-awaiting-completions',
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
  if (p.specs.some(s => s.fingerprint === s.redactionFingerprint)) bad.push('watermark-fingerprint-fresh');
  const sc = Object.fromEntries(p.scenes.map(s => [s.name, s]));
  const m = sc['masked-all-unregistered'];
  if (!m.valid || m.rowCount !== 12 || m.suppressed !== 2 || m.watermarkNow !== 12) bad.push('masked-12-suppressed2');
  if (m.closed !== false || m.dispatched !== 0 || m.dispatchUnlocked !== 0) bad.push('masked-not-closed-not-unlocked');
  if (m.partialWatermark !== false || sc['masked-partial-three'].partialWatermark !== true) bad.push('partial-marked');
  if (m.rows.some(r => Object.keys(r).length !== 4 || !r.watermark.startsWith('WM-') || 'slipNo' in r)) bad.push('masked-row-plus-mark');
  if (new Set(m.rows.map(r => r.watermark)).size !== 12) bad.push('mark-unique');
  if (!m.watermarkId || !m.watermarkId.startsWith('WMID-')) bad.push('watermark-id-derived');
  if (sc['masked-k2'].rowCount !== 14 || sc['masked-k2'].suppressed !== 0) bad.push('k2-all-marked');
  if (sc['masked-k5'].rowCount !== 12 || sc['masked-k5'].suppressed !== 2) bad.push('k5-suppressed2');
  if (sc['masked-all-completed'].rowCount !== 12 || sc['masked-all-completed'].suppressed !== 2) bad.push('completed-12-2');
  if (!sc['masked-all-registered'].valid || sc['masked-all-registered'].rowCount + sc['masked-all-registered'].suppressed !== 14) bad.push('registered-rows-plus-suppressed-14');
  if (sc['full-commander'].rowCount !== 14 || sc['full-commander'].watermarkNow !== 14) bad.push('full-commander-14');
  const sj = sc['summary-james'];
  if (!sj.valid || sj.rowCount !== 0 || sj.watermarkNow !== 1 || !sj.summary.watermark.startsWith('WM-')) bad.push('james-summary-single-mark');
  if (!Object.values(sc['summary-james-registered'].summary).includes('<3')) bad.push('james-small-cell-lt-k');
  const marks1 = new Set(m.rows.map(r => r.watermark));
  if (sc['masked-audience-s6'].rows.some(r => marks1.has(r.watermark))) bad.push('mark-cross-audience-unlinkable');
  if (sc['masked-handover-purpose'].rows.some(r => marks1.has(r.watermark))) bad.push('mark-cross-purpose-unlinkable');
  if (!sc['verify-exact'].valid || sc['verify-exact'].errorCount !== 0) bad.push('verify-exact');
  if (sc['verify-tampered-one'].errorCount !== 1) bad.push('verify-tampered-1');
  if (sc['verify-swapped-two'].errorCount !== 2) bad.push('verify-swapped-2');
  if (sc['verify-missing-one'].errorCount !== 1) bad.push('verify-missing-1');
  if (sc['verify-extra-one'].errorCount !== 1) bad.push('verify-extra-1');
  if (sc['verify-duplicate-one'].errorCount !== 1) bad.push('verify-duplicate-1');
  if (!(sc['verify-cross-audience-marks'].errorCount > 0)) bad.push('verify-cross-audience-detected');
  if (!sc['proposal-only'].valid || sc['proposal-only'].watermarkNow !== 0 || sc['proposal-only'].watermarkId !== null) bad.push('proposal-not-watermarked');
  if (sc['repeat-idempotent'].dup !== 1) bad.push('idempotent');
  if (sc['night-queue'].queued !== 1 || sc['night-queue'].rowCount !== 0) bad.push('night-queue');
  for (const n of ['full-to-masked-seat-blocked','full-to-james-blocked','masked-to-commander-blocked',
    'masked-to-james-blocked','summary-to-seat-blocked','audience-public-blocked',
    'registrar-self-share-blocked','watermarker-not-registrar','level-invalid','markref-mismatch',
    'mark-key-field','salt-value-field','mapping-table-field','k-too-small',
    'purpose-not-whitelisted','reason-missing','no-approval','self-approve-blocked',
    'conditional-approval-blocked','approval-letter-reuse','strip-mark-blocked','external-send-blocked',
    'unknown-slip','duplicate-slip','slips-empty','summary-with-slips','purpose-missing',
    'watermark-ref-missing','rate-11','slipno-field-blocked','antidup-field-blocked','evidence-field-blocked',
    'presented-error-count-mismatch','ref-reuse-diff-params','ack-claim-blocked','watermarked-claim-blocked',
    'stripped-claim-blocked','untraceable-claim-blocked','anonymous-claim-blocked','registered-claim-blocked',
    'deleted-claim-blocked','closed-claim-blocked','credential-key-blocked','private-key-blocked'])
    if (sc[n].valid || sc[n].watermarkNow !== 0) bad.push('should-block:' + n);
  return { valid: bad.length === 0, bad };
}
export function renderPage(p = buildPackage()) {
  return `# 采集派单登记水印前置包（2026-12-23，未发送）\n\n14单登记水印、预期782封（不与台账65混计）、分级承脱敏full只指挥官/masked只其余五席/James只summary、逐行标记绑定markRef名+用途+受众+级别+行标识、markRef只记名不碰凭证值、抑制行不打标记、呈递标记验版逐名、限速${RATE_MAX}提案。真登记0、真水印0、真派发0、完整三锁0/17、登记0/83。水印齐≠已水印≠已溯源≠已登记≠已销账≠已删除。待指挥官验收，不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--watermark')) { console.error('拒绝：前置包不真水印'); process.exit(2); }
  const p = buildPackage(), v = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-registration-watermark-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-registration-watermark-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ specCount: p.specCount, expectedReceipts: p.expectedReceipts,
    totalFingerprint: p.totalFingerprint, scenes: p.scenes.length, valid: v.valid, bad: v.bad }, null, 2));
  if (!v.valid) process.exit(1);
}
