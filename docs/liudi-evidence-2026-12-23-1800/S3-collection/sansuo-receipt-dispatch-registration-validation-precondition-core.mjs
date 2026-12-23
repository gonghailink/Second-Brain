// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 真调用上游派单登记 slipSpecs（14单规格/预期782封）+ 登记比对 compareSpecs 派生钉版基底；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费不删除不真登记不真校验落库
// ③输出: 采集派单登记校验前置包——14单登记候选逐字段校验面（谁提谁批、提议算不算已校验、候选12字段必填/类型/格式/枚举/钉版值、未知多余字段、字符串数字不强转、依赖数组序与集、跨候选单号/防重码/节点重复、错误逐单逐字段具名聚合不首错即停、不自动修复不补默认值、缺单部分校验、原因必填、载荷白名单、限额限速、幂等、夜里离线挂队、ack与宣称）
// ④唯一操作人: liudi-s3（登记席提案）；不自销账不自验收，待指挥官验收；C波三路与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真登记0、真校验0、真派发0、完整三锁0/17、登记0/83如实标，校验齐≠已校验≠已登记≠已派发≠已销账≠下批解锁≠已删除
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { slipSpecs, CHANNEL } from './sansuo-receipt-dispatch-slip-registration-precondition-core.mjs';
import { compareSpecs } from './sansuo-receipt-dispatch-registration-compare-precondition-core.mjs';
import { REGISTRAR } from './sansuo-receipt-delivery-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = (s, n = 12) => createHash('sha256').update(s).digest('hex').slice(0, n);
export const BATCH_MAX = 14;
export const RATE_MAX = 10;
export const CANDIDATE_FIELDS = ['slipNo', 'nodeKey', 'label', 'kind', 'registrar', 'rulerSeat',
  'channel', 'expectedReceipts', 'deps', 'depth', 'antiDupCode', 'fingerprint'];
export const PAYLOAD_FIELDS = ['slipNo', 'nodeKey', 'kind', 'verdict', 'errorCount', 'fieldsChecked', 'fingerprint'];
export const KINDS = ['layer', 'ruling', 'close'];
export const CRITERIA = [
  'proposer-approver-seats', 'proposal-not-validated', 'candidate-twelve-fields-required',
  'per-field-type-format-enum', 'pinned-values-match-spec', 'unknown-extra-field-rejected',
  'no-coercion-no-autofix-no-defaults', 'deps-array-exact-order-set',
  'cross-candidate-duplicates-named', 'errors-aggregated-per-slip-field',
  'missing-slip-partial-validation-marked', 'payload-whitelist-batch-rate-idempotent-night-queue',
];
export function validationSpecs() {
  const cmp = Object.fromEntries(compareSpecs().map(s => [s.nodeKey, s]));
  return slipSpecs().map(s => {
    const base = { slipNo: s.slipNo, nodeKey: s.nodeKey, kind: s.kind,
      deps: s.deps, depth: s.depth, expectedReceipts: s.expectedReceipts, registrar: REGISTRAR,
      rulerSeat: 'commander', channel: CHANNEL, compareFingerprint: cmp[s.nodeKey].fingerprint,
      specFingerprint: s.fingerprint };
    base.fingerprint = sha(JSON.stringify({ ...base, face: 'registration-validation' }));
    return base;
  });
}
const FORBIDDEN = ['token', 'secret', 'password', 'credential', 'apiKey', 'price', 'charging'];
function scanForbidden(o, path = '', out = []) {
  if (!o || typeof o !== 'object') return out;
  for (const [k, v] of Object.entries(o)) {
    if (FORBIDDEN.includes(k)) out.push(path + k);
    if (v && typeof v === 'object') scanForbidden(v, path + k + '.', out);
  } return out;
}
const HEX12 = /^[0-9a-f]{12}$/, HEX10 = /^[0-9a-f]{10}$/, SLIPNO = /^S3-ORD-\d{3}$/;
function checkCandidate(c, spec, errs) {
  const tag = (c && c.nodeKey) || '?';
  if (!c || typeof c !== 'object' || Array.isArray(c)) { errs.push('candidate-not-object:' + tag); return; }
  for (const k of Object.keys(c)) if (!CANDIDATE_FIELDS.includes(k)) errs.push('unknown-field:' + tag + ':' + k);
  for (const f of CANDIDATE_FIELDS) if (!(f in c)) errs.push('field-missing:' + tag + ':' + f);
  const has = f => f in c;
  if (has('slipNo') && (typeof c.slipNo !== 'string' || !SLIPNO.test(c.slipNo))) errs.push('slipno-format:' + tag);
  if (has('nodeKey') && typeof c.nodeKey !== 'string') errs.push('nodekey-type:' + tag);
  if (has('label') && (typeof c.label !== 'string' || !c.label)) errs.push('label-type:' + tag);
  if (has('kind') && !KINDS.includes(c.kind)) errs.push('kind-enum:' + tag + ':' + c.kind);
  if (has('registrar') && c.registrar !== REGISTRAR) errs.push('registrar-mismatch:' + tag);
  if (has('rulerSeat') && c.rulerSeat !== 'commander') errs.push('ruler-mismatch:' + tag);
  if (has('registrar') && has('rulerSeat') && c.registrar === c.rulerSeat) errs.push('registrar-eq-ruler:' + tag);
  if (has('channel') && c.channel !== CHANNEL) errs.push('channel-mismatch:' + tag);
  if (has('expectedReceipts') && !Number.isInteger(c.expectedReceipts)) errs.push('expected-type:' + tag);
  if (has('depth') && !Number.isInteger(c.depth)) errs.push('depth-type:' + tag);
  if (has('deps') && !Array.isArray(c.deps)) errs.push('deps-type:' + tag);
  if (has('antiDupCode') && (typeof c.antiDupCode !== 'string' || !HEX10.test(c.antiDupCode))) errs.push('antidup-format:' + tag);
  if (has('fingerprint') && (typeof c.fingerprint !== 'string' || !HEX12.test(c.fingerprint))) errs.push('fingerprint-format:' + tag);
  if (!spec) return;
  for (const f of ['slipNo', 'label', 'kind', 'expectedReceipts', 'depth', 'antiDupCode', 'fingerprint'])
    if (has(f) && c[f] !== spec[f]) errs.push('pinned-drift:' + tag + ':' + f);
  if (has('deps') && Array.isArray(c.deps)) {
    if (c.deps.some(d => typeof d !== 'string')) errs.push('deps-element-type:' + tag);
    else if (JSON.stringify(c.deps) !== JSON.stringify(spec.deps)) errs.push('deps-drift:' + tag);
  }
}
export function registrationValidationGate(req = {}) {
  const specs = validationSpecs(), slip = Object.fromEntries(slipSpecs().map(s => [s.nodeKey, s]));
  const byKey = Object.fromEntries(specs.map(s => [s.nodeKey, s]));
  const bad = [], errors = [];
  if (scanForbidden(req).length) bad.push('forbidden-key');
  if (req.claimClosed || req.claimValidated || req.claimValidationDone || req.claimDispatched || req.claimSupplied || req.claimAck || req.claimNextBatchUnlocked || req.claimDeleted || req.claimRegistered || req.claimCompared) bad.push('false-claim');
  if (req.autoFix || req.coerceTypes || req.fillDefaults) bad.push('autofix-coerce-defaults-blocked');
  if (!req.purpose) bad.push('purpose-missing');
  if (!req.validationRef) bad.push('validation-ref-missing');
  const action = req.action || 'validate';
  if (!['validate', 'summary'].includes(action)) bad.push('action-invalid:' + action);
  const seat = req.seat;
  if (seat === 'james') { if (action !== 'summary') bad.push('james-detail-blocked'); }
  else if (![REGISTRAR, 'commander'].includes(seat)) bad.push('seat-blocked:' + seat);
  const proposalOnly = !!req.proposalOnly;
  const candidates = req.candidates || [];
  if (action === 'validate') {
    if (!req.reason) bad.push('reason-missing');
    if (!proposalOnly) {
      if (req.approver !== 'commander') bad.push('approver-not-commander:' + req.approver);
      if (req.approver && req.approver === seat && seat !== 'commander') bad.push('self-approve-blocked');
      if (req.approval !== 'approve') bad.push('approval-not-approve:' + req.approval);
      if (req.approvalConditional) bad.push('approval-conditional-blocked');
      if (!req.approvalLetterRef) bad.push('approval-letter-missing');
      else if (req.approvalLetterRef === req.validationRef) bad.push('approval-letter-reuse');
    }
    if (!Array.isArray(candidates) || candidates.length === 0) bad.push('candidates-missing');
    else if (candidates.length > BATCH_MAX) bad.push('batch-over-limit:' + candidates.length);
    const seenNode = new Set(), seenSlip = new Set(), seenAnti = new Set();
    for (const c of candidates) {
      if (c && typeof c === 'object') {
        if (c.nodeKey && !byKey[c.nodeKey]) errors.push('unknown-slip:' + c.nodeKey);
        if (c.nodeKey && seenNode.has(c.nodeKey)) errors.push('duplicate-node:' + c.nodeKey);
        if (c.nodeKey) seenNode.add(c.nodeKey);
        if (c.slipNo && seenSlip.has(c.slipNo)) errors.push('duplicate-slipno:' + c.slipNo);
        if (c.slipNo) seenSlip.add(c.slipNo);
        if (c.antiDupCode && seenAnti.has(c.antiDupCode)) errors.push('duplicate-antidup:' + c.nodeKey);
        if (c.antiDupCode) seenAnti.add(c.antiDupCode);
      }
      checkCandidate(c, c && slip[c.nodeKey], errors);
    }
    if (req.presentedErrorCount !== undefined && req.presentedErrorCount !== errors.length)
      bad.push('error-count-drift:' + req.presentedErrorCount + '!=' + errors.length);
  } else if (candidates.length) bad.push('summary-with-candidates-blocked');
  if (req.deleteOriginal || req.overwriteSpec || req.mutateCandidate) bad.push('validation-mutation-blocked');
  const rate = req.ratePerMinute === undefined ? 1 : req.ratePerMinute;
  if (!Number.isInteger(rate) || rate < 1 || rate > RATE_MAX) bad.push('rate-invalid:' + rate);
  if (req.fields) for (const f of req.fields) if (!PAYLOAD_FIELDS.includes(f)) bad.push('field-not-whitelisted:' + f);
  const candKeys = candidates.map(c => c && c.nodeKey).filter(k => byKey[k]);
  const paramHash = sha(JSON.stringify({ action, seat, candKeys,
    candHash: sha(JSON.stringify(candidates)) }));
  let dup = 0;
  if (req.seenValidationRef) {
    if (req.seenValidationRef.ref === req.validationRef && req.seenValidationRef.paramHash !== paramHash) bad.push('validation-ref-reuse-diff-params');
    else if (req.seenValidationRef.ref === req.validationRef) dup = 1;
  }
  const queued = !!(req.night || req.offline);
  const valid = bad.length === 0;
  const candidatesValid = errors.length === 0;
  let rows = [], validateNow = 0, validationId = null;
  if (valid && !queued && action !== 'summary' && !proposalOnly) {
    const fields = req.fields && req.fields.length ? req.fields : PAYLOAD_FIELDS;
    rows = candidates.filter(c => c && byKey[c.nodeKey]).map(c => {
      const s = byKey[c.nodeKey];
      const mine = errors.filter(e => e.includes(':' + c.nodeKey) || e.endsWith(':' + c.slipNo));
      const full = { slipNo: s.slipNo, nodeKey: s.nodeKey, kind: s.kind,
        verdict: mine.length ? 'invalid' : 'valid', errorCount: mine.length,
        fieldsChecked: CANDIDATE_FIELDS.length, fingerprint: s.fingerprint };
      return { originalsRetained: true, ...Object.fromEntries(fields.map(f => [f, full[f]])) };
    });
    validateNow = rows.length;
    validationId = 'VAL-' + sha(req.validationRef + '|' + paramHash);
  }
  return { valid, bad, errors, errorCount: errors.length, candidatesValid, dup,
    queued: valid && queued ? 1 : 0, action, rows, rowCount: rows.length,
    partialValidation: action === 'validate' && candKeys.length > 0 && candKeys.length < specs.length,
    validateNow, validationId, proposalOnly, paramHash, originalsRetained: true,
    dispatchUnlocked: 0, registeredByValidation: 0, validationDone: false, validated: false,
    dispatched: 0, closed: false, nextBatchUnlocked: 0, ackProduced: false, deleted: false, executable: false };
}
function candAll(mut) {
  const cs = slipSpecs().map(s => ({ ...s, deps: [...s.deps] }));
  return mut ? mut(cs) : cs;
}
export function scenes() {
  const specs = validationSpecs(), all = specs.map(s => s.nodeKey);
  const frontier = specs.filter(s => s.deps.length === 0).map(s => s.nodeKey);
  const base = { purpose: 'sim', seat: REGISTRAR, validationRef: 'VALREF-1', reason: 'pre-registration-check',
    approver: 'commander', approval: 'approve', approvalLetterRef: 'CMD-VALIDATE-1',
    candidates: candAll() };
  const S = (name, r) => ({ name, valid: r.valid, bad: r.bad, errors: r.errors, errorCount: r.errorCount,
    candidatesValid: r.candidatesValid, dup: r.dup, queued: r.queued, rowCount: r.rowCount, rows: r.rows,
    partialValidation: r.partialValidation, validateNow: r.validateNow, validationId: r.validationId,
    dispatchUnlocked: r.dispatchUnlocked, closed: r.closed, dispatched: r.dispatched });
  const first = registrationValidationGate({ ...base, action: 'validate' });
  const mut = fn => candAll(cs => { fn(cs); return cs; });
  return [
    S('validate-all-valid', first),
    S('validate-frontier', registrationValidationGate({ ...base, action: 'validate',
      candidates: candAll().filter(c => frontier.includes(c.nodeKey)) })),
    S('validate-partial-three', registrationValidationGate({ ...base, action: 'validate',
      candidates: candAll().slice(0, 3) })),
    S('error-count-pinned', registrationValidationGate({ ...base, action: 'validate', presentedErrorCount: 0 })),
    S('proposal-only', registrationValidationGate({ ...base, action: 'validate', proposalOnly: true,
      approver: undefined, approval: undefined, approvalLetterRef: undefined })),
    S('summary-james', registrationValidationGate({ purpose: 'sim', seat: 'james', validationRef: 'VALREF-1', action: 'summary' })),
    S('summary-commander', registrationValidationGate({ purpose: 'sim', seat: 'commander', validationRef: 'VALREF-1', action: 'summary' })),
    S('field-subset', registrationValidationGate({ ...base, action: 'validate',
      candidates: candAll().slice(0, 2), fields: ['slipNo', 'verdict'] })),
    S('repeat-idempotent', registrationValidationGate({ ...base, action: 'validate',
      seenValidationRef: { ref: 'VALREF-1', paramHash: first.paramHash } })),
    S('night-queue', registrationValidationGate({ ...base, action: 'validate', night: true })),
    S('offline-queue', registrationValidationGate({ ...base, action: 'validate', offline: true })),
    S('candidate-field-missing', registrationValidationGate({ ...base, action: 'validate',
      candidates: mut(cs => delete cs[0].label) })),
    S('candidate-unknown-field', registrationValidationGate({ ...base, action: 'validate',
      candidates: mut(cs => cs[0].letterRef = 'REG-x') })),
    S('expected-string-no-coerce', registrationValidationGate({ ...base, action: 'validate',
      candidates: mut(cs => cs[0].expectedReceipts = '65') })),
    S('depth-fraction', registrationValidationGate({ ...base, action: 'validate',
      candidates: mut(cs => cs[1].depth = 1.5) })),
    S('kind-enum-invalid', registrationValidationGate({ ...base, action: 'validate',
      candidates: mut(cs => cs[0].kind = 'weird') })),
    S('slipno-format-invalid', registrationValidationGate({ ...base, action: 'validate',
      candidates: mut(cs => cs[0].slipNo = 'X-1') })),
    S('fingerprint-format-invalid', registrationValidationGate({ ...base, action: 'validate',
      candidates: mut(cs => cs[0].fingerprint = 'ZZZ') })),
    S('antidup-format-invalid', registrationValidationGate({ ...base, action: 'validate',
      candidates: mut(cs => cs[0].antiDupCode = 'short') })),
    S('pinned-expected-drift', registrationValidationGate({ ...base, action: 'validate',
      candidates: mut(cs => cs[0].expectedReceipts = 66) })),
    S('pinned-label-drift', registrationValidationGate({ ...base, action: 'validate',
      candidates: mut(cs => cs[0].label = '改名') })),
    S('deps-drift', registrationValidationGate({ ...base, action: 'validate',
      candidates: mut(cs => cs[1].deps = []) })),
    S('deps-type-invalid', registrationValidationGate({ ...base, action: 'validate',
      candidates: mut(cs => cs[1].deps = 'ledger') })),
    S('registrar-mismatch', registrationValidationGate({ ...base, action: 'validate',
      candidates: mut(cs => cs[0].registrar = 'liudi-s1') })),
    S('ruler-mismatch', registrationValidationGate({ ...base, action: 'validate',
      candidates: mut(cs => cs[0].rulerSeat = 'james') })),
    S('channel-mismatch', registrationValidationGate({ ...base, action: 'validate',
      candidates: mut(cs => cs[0].channel = 'other') })),
    S('duplicate-node', registrationValidationGate({ ...base, action: 'validate',
      candidates: [...candAll().slice(0, 2), candAll()[0]] })),
    S('unknown-slip', registrationValidationGate({ ...base, action: 'validate',
      candidates: mut(cs => cs[0].nodeKey = 'nope') })),
    S('multi-error-aggregated', registrationValidationGate({ ...base, action: 'validate',
      candidates: mut(cs => { cs[0].kind = 'weird'; cs[1].depth = 'x'; delete cs[2].label; }) })),
    S('error-count-drift', registrationValidationGate({ ...base, action: 'validate', presentedErrorCount: 5 })),
    S('autofix-blocked', registrationValidationGate({ ...base, action: 'validate', autoFix: true })),
    S('coerce-blocked', registrationValidationGate({ ...base, action: 'validate', coerceTypes: true })),
    S('fill-defaults-blocked', registrationValidationGate({ ...base, action: 'validate', fillDefaults: true })),
    S('mutate-candidate-blocked', registrationValidationGate({ ...base, action: 'validate', mutateCandidate: true })),
    S('registrar-true-validate-no-approval', registrationValidationGate({ ...base, action: 'validate',
      approver: undefined, approval: undefined, approvalLetterRef: undefined })),
    S('self-approve-blocked', registrationValidationGate({ ...base, action: 'validate', approver: REGISTRAR })),
    S('conditional-approval-blocked', registrationValidationGate({ ...base, action: 'validate', approvalConditional: true })),
    S('approval-rejected-blocked', registrationValidationGate({ ...base, action: 'validate', approval: 'reject' })),
    S('approval-letter-reuse', registrationValidationGate({ ...base, action: 'validate', approvalLetterRef: 'VALREF-1' })),
    S('approval-letter-missing', registrationValidationGate({ ...base, action: 'validate', approvalLetterRef: undefined })),
    S('reason-missing', registrationValidationGate({ ...base, action: 'validate', reason: undefined })),
    S('james-detail-blocked', registrationValidationGate({ ...base, seat: 'james', action: 'validate' })),
    S('public-blocked', registrationValidationGate({ purpose: 'sim', seat: 'public', validationRef: 'VALREF-1', action: 'summary' })),
    S('unknown-seat-blocked', registrationValidationGate({ purpose: 'sim', seat: 'nobody', validationRef: 'VALREF-1', action: 'summary' })),
    S('purpose-missing', registrationValidationGate({ seat: REGISTRAR, validationRef: 'VALREF-1', action: 'summary' })),
    S('validation-ref-missing', registrationValidationGate({ purpose: 'sim', seat: REGISTRAR, action: 'summary' })),
    S('action-invalid', registrationValidationGate({ ...base, action: 'check-now' })),
    S('candidates-missing', registrationValidationGate({ ...base, action: 'validate', candidates: [] })),
    S('candidates-over-limit', registrationValidationGate({ ...base, action: 'validate',
      candidates: [...candAll(), candAll()[0]] })),
    S('summary-with-candidates', registrationValidationGate({ purpose: 'sim', seat: 'commander',
      validationRef: 'VALREF-1', action: 'summary', candidates: candAll().slice(0, 1) })),
    S('rate-11', registrationValidationGate({ purpose: 'sim', seat: 'commander', validationRef: 'VALREF-1',
      action: 'summary', ratePerMinute: 11 })),
    S('antidup-field-blocked', registrationValidationGate({ ...base, action: 'validate',
      candidates: candAll().slice(0, 2), fields: ['slipNo', 'antiDupCode'] })),
    S('evidence-field-blocked', registrationValidationGate({ ...base, action: 'validate',
      candidates: candAll().slice(0, 2), fields: ['evidence'] })),
    S('letterref-field-blocked', registrationValidationGate({ ...base, action: 'validate',
      candidates: candAll().slice(0, 2), fields: ['letterRef'] })),
    S('ref-reuse-diff-params', registrationValidationGate({ ...base, action: 'validate',
      candidates: candAll().slice(0, 2),
      seenValidationRef: { ref: 'VALREF-1', paramHash: first.paramHash } })),
    S('ack-claim-blocked', registrationValidationGate({ purpose: 'sim', seat: 'commander', validationRef: 'VALREF-1',
      action: 'summary', claimAck: true })),
    S('validated-claim-blocked', registrationValidationGate({ purpose: 'sim', seat: 'commander', validationRef: 'VALREF-1',
      action: 'summary', claimValidated: true })),
    S('registered-claim-blocked', registrationValidationGate({ purpose: 'sim', seat: 'commander', validationRef: 'VALREF-1',
      action: 'summary', claimRegistered: true })),
    S('deleted-claim-blocked', registrationValidationGate({ purpose: 'sim', seat: 'commander', validationRef: 'VALREF-1',
      action: 'summary', claimDeleted: true })),
    S('closed-claim-blocked', registrationValidationGate({ purpose: 'sim', seat: 'commander', validationRef: 'VALREF-1',
      action: 'summary', claimClosed: true })),
    S('credential-key-blocked', registrationValidationGate({ purpose: 'sim', seat: 'commander', validationRef: 'VALREF-1',
      action: 'summary', credential: 'x' })),
  ];
}
export function buildPackage() {
  const specs = validationSpecs(), sc = scenes();
  const totalFingerprint = sha(specs.map(s => s.fingerprint).join('|'));
  return {
    package: 'sansuo-receipt-dispatch-registration-validation-precondition',
    date: '2026-12-23', organ: 'collection+bus', operator: REGISTRAR,
    criteria: CRITERIA, batchMax: BATCH_MAX, rateMax: RATE_MAX,
    candidateFields: CANDIDATE_FIELDS, payloadFields: PAYLOAD_FIELDS, kinds: KINDS,
    specs, specCount: specs.length, fieldsPerSpec: Object.keys(specs[0]).length,
    dependencyEdges: specs.reduce((a, s) => a + s.deps.length, 0),
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 65, ledgerNote: '台账65封为逐层载荷子集，不与782混计（提案待裁）',
    totalFingerprint, scenes: sc,
    trueState: { registered: 0, validated: 0, dispatched: 0, counted: 0, closed: false, nextBatchUnlocked: 0,
      threeLocksComplete: '0/17', registration: '0/83', captureAllowed: false, inLake: false,
      supplied: false, charging: false, price: null },
    boundary: { registered: false, validated: false, dispatched: false, accepted: false, closed: false,
      cardShown: false, deleted: false, executed: false, ruling: null, pending_unique_total: null },
    judgment: 'dispatch-registration-validation-precondition-awaiting-completions',
  };
}
export function validate(p = buildPackage()) {
  const bad = [];
  if (p.specCount !== 14) bad.push('spec-count');
  if (p.expectedReceipts !== 782) bad.push('expected-782');
  if (p.dependencyEdges !== 16) bad.push('dependency-edges-16');
  if (new Set(p.specs.map(s => s.fingerprint)).size !== 14) bad.push('fingerprint-unique');
  if (new Set(p.specs.map(s => s.slipNo)).size !== 14) bad.push('slipno-unique');
  if (p.specs.some(s => s.fingerprint === s.compareFingerprint)) bad.push('validation-fingerprint-fresh');
  const sc = Object.fromEntries(p.scenes.map(s => [s.name, s]));
  const allV = sc['validate-all-valid'];
  if (!allV.valid || allV.validateNow !== 14 || allV.errorCount !== 0 || !allV.candidatesValid) bad.push('validate-all14');
  if (allV.closed !== false || allV.dispatched !== 0 || allV.dispatchUnlocked !== 0) bad.push('validate-not-closed-not-unlocked');
  if (allV.partialValidation !== false || sc['validate-partial-three'].partialValidation !== true) bad.push('partial-marked');
  if (allV.rows.some(r => r.verdict !== 'valid' || r.errorCount !== 0 || r.fieldsChecked !== 12 || r.originalsRetained !== true)) bad.push('rows-valid-12fields');
  if (Object.keys(allV.rows[0]).length !== 8 || 'antiDupCode' in allV.rows[0] || 'letterRef' in allV.rows[0]) bad.push('whitelist-7-plus-meta');
  if (!allV.validationId || !allV.validationId.startsWith('VAL-')) bad.push('validation-id-derived');
  if (sc['validate-frontier'].validateNow !== 2) bad.push('frontier-2');
  const multi = sc['multi-error-aggregated'];
  if (multi.candidatesValid || multi.errorCount < 3) bad.push('multi-error-aggregated');
  if (!multi.errors.some(e => e.startsWith('kind-enum:')) || !multi.errors.some(e => e.startsWith('field-missing:'))) bad.push('errors-named-per-field');
  for (const n of ['candidate-field-missing','candidate-unknown-field','expected-string-no-coerce','depth-fraction',
    'kind-enum-invalid','slipno-format-invalid','fingerprint-format-invalid','antidup-format-invalid',
    'pinned-expected-drift','pinned-label-drift','deps-drift','deps-type-invalid','registrar-mismatch',
    'ruler-mismatch','channel-mismatch','duplicate-node','unknown-slip'])
    if (sc[n].candidatesValid || sc[n].errorCount === 0) bad.push('should-error:' + n);
  if (!sc['proposal-only'].valid || sc['proposal-only'].validateNow !== 0 || sc['proposal-only'].validationId !== null) bad.push('proposal-not-validated');
  if (sc['summary-james'].valid !== true || sc['summary-james'].rowCount !== 0) bad.push('james-summary-only');
  if (sc['repeat-idempotent'].dup !== 1) bad.push('idempotent');
  if (sc['night-queue'].queued !== 1 || sc['night-queue'].rowCount !== 0) bad.push('night-queue');
  for (const n of ['error-count-drift','autofix-blocked','coerce-blocked','fill-defaults-blocked',
    'mutate-candidate-blocked','registrar-true-validate-no-approval','self-approve-blocked',
    'conditional-approval-blocked','approval-rejected-blocked','approval-letter-reuse','approval-letter-missing',
    'reason-missing','james-detail-blocked','public-blocked','unknown-seat-blocked','purpose-missing',
    'validation-ref-missing','action-invalid','candidates-missing','candidates-over-limit',
    'summary-with-candidates','rate-11','antidup-field-blocked','evidence-field-blocked',
    'letterref-field-blocked','ref-reuse-diff-params','ack-claim-blocked','validated-claim-blocked',
    'registered-claim-blocked','deleted-claim-blocked','closed-claim-blocked','credential-key-blocked'])
    if (sc[n].valid) bad.push('should-block:' + n);
  return { valid: bad.length === 0, bad };
}
export function renderPage(p = buildPackage()) {
  return `# 采集派单登记校验前置包（2026-12-23，未发送）\n\n14单登记候选12字段逐字段校验、预期782封（不与台账65混计）、类型格式枚举钉版、未知字段整拒、不强转不自动修复、错误逐单具名聚合、限速${RATE_MAX}提案。真登记0、真校验0、真派发0、完整三锁0/17、登记0/83。校验齐≠已校验≠已登记≠已销账≠已删除。待指挥官验收，不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--validate')) { console.error('拒绝：前置包不真校验'); process.exit(2); }
  const p = buildPackage(), v = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-registration-validation-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-registration-validation-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ specCount: p.specCount, expectedReceipts: p.expectedReceipts,
    totalFingerprint: p.totalFingerprint, scenes: p.scenes.length, valid: v.valid, bad: v.bad }, null, 2));
  if (!v.valid) process.exit(1);
}
