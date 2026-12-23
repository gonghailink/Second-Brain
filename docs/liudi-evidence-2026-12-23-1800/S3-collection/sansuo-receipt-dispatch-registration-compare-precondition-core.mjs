// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 真调用上游登记快照 snapshotSpecs/snapshotManifestFor（14单/预期782封）+ 派单登记 registerGate + 登记查询 registrationQueryGate 两页派生左右两切点逐单状态；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费不删除不真快照不真比对落库
// ③输出: 采集派单登记比对前置包——14单登记比对面（谁提谁批、提议算不算已比对、左右切点cutSeq时序与同切点异状态怎样挡、逐单新增/移除/变更/未变四类差分、左右清单行数预期校验和钉版、差分计数呈递对版、只比规格状态不带回执防重码、缺单部分比对、原因必填、载荷白名单、限额限速、幂等、夜里离线挂队、ack与宣称）
// ④唯一操作人: liudi-s3（登记席提案）；不自销账不自验收，待指挥官验收；C波三路与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真登记0、真比对0、真派发0、完整三锁0/17、登记0/83如实标，比对齐≠已比对≠已登记≠已派发≠已销账≠下批解锁≠已删除
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { slipSpecs, registerGate, CHANNEL } from './sansuo-receipt-dispatch-slip-registration-precondition-core.mjs';
import { registrationQueryGate, STATES } from './sansuo-receipt-dispatch-registration-query-precondition-core.mjs';
import { snapshotSpecs, snapshotManifestFor } from './sansuo-receipt-dispatch-registration-snapshot-precondition-core.mjs';
import { REGISTRAR } from './sansuo-receipt-delivery-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = (s, n = 12) => createHash('sha256').update(s).digest('hex').slice(0, n);
export const BATCH_MAX = 14;
export const RATE_MAX = 10;
export const PAYLOAD_FIELDS = ['slipNo', 'nodeKey', 'kind', 'leftState', 'rightState', 'changeType', 'fingerprint'];
export const CHANGE_TYPES = ['added', 'removed', 'changed', 'unchanged'];
export const CRITERIA = [
  'proposer-approver-seats', 'proposal-not-compared', 'cut-seq-order',
  'same-cut-same-state', 'per-slip-four-way-diff', 'left-right-manifest-pinned',
  'diff-counts-presented-match', 'no-receipt-antidup-in-diff',
  'missing-slip-partial-compare-marked', 'originals-retained-no-mutation',
  'identical-compare-zero-diff', 'payload-whitelist-batch-rate-idempotent-night-queue',
];
export function compareSpecs() {
  return snapshotSpecs().map(s => {
    const base = { slipNo: s.slipNo, nodeKey: s.nodeKey, kind: s.kind,
      deps: s.deps, depth: s.depth, expectedReceipts: s.expectedReceipts, registrar: REGISTRAR,
      rulerSeat: 'commander', channel: CHANNEL, snapshotFingerprint: s.fingerprint,
      queryFingerprint: s.queryFingerprint };
    base.fingerprint = sha(JSON.stringify({ ...base, face: 'registration-compare' }));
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
function deriveStates(req, side, bad) {
  const registrations = req[side + 'Registrations'] || [], completed = req[side + 'Completed'] || [];
  const reg = registerGate({ purpose: req.purpose || 'sim', seat: REGISTRAR, registrations, completed });
  if (!reg.valid) bad.push('upstream-' + side + '-registration-invalid:' + reg.bad.join(','));
  const stateOf = {};
  for (const page of [1, 2]) {
    const q = registrationQueryGate({ purpose: req.purpose || 'sim', seat: REGISTRAR,
      queryRef: 'Q-COMPARE-' + side + '-' + page, type: 'detail', page, pageSize: 10, registrations, completed });
    if (!q.valid) { bad.push('upstream-' + side + '-query-invalid:' + q.bad.join(',')); break; }
    for (const r of q.rows) stateOf[r.nodeKey] = r.state;
  }
  return stateOf;
}
export function registrationCompareGate(req = {}) {
  const specs = compareSpecs(), byKey = Object.fromEntries(specs.map(s => [s.nodeKey, s]));
  const bad = [];
  if (scanForbidden(req).length) bad.push('forbidden-key');
  if (req.claimClosed || req.claimCompared || req.claimCompareDone || req.claimDispatched || req.claimSupplied || req.claimAck || req.claimNextBatchUnlocked || req.claimDeleted || req.claimRegistered || req.claimSnapshotted || req.claimIdenticalProven) bad.push('false-claim');
  if (!req.purpose) bad.push('purpose-missing');
  if (!req.compareRef) bad.push('compare-ref-missing');
  const action = req.action || 'compare';
  if (!['compare', 'summary'].includes(action)) bad.push('action-invalid:' + action);
  const seat = req.seat;
  if (seat === 'james') { if (action !== 'summary') bad.push('james-detail-blocked'); }
  else if (![REGISTRAR, 'commander'].includes(seat)) bad.push('seat-blocked:' + seat);
  const proposalOnly = !!req.proposalOnly;
  const leftKeys = req.leftNodeKeys || [], rightKeys = req.rightNodeKeys || [];
  const leftStateOf = action === 'compare' ? deriveStates(req, 'left', bad) : {};
  const rightStateOf = action === 'compare' ? deriveStates(req, 'right', bad) : {};
  if (action === 'compare') {
    if (!req.reason) bad.push('reason-missing');
    for (const [name, v] of [['leftCutSeq', req.leftCutSeq], ['rightCutSeq', req.rightCutSeq]])
      if (!Number.isInteger(v) || v < 0) bad.push(name + '-invalid:' + v);
    if (Number.isInteger(req.leftCutSeq) && Number.isInteger(req.rightCutSeq)) {
      if (req.rightCutSeq < req.leftCutSeq) bad.push('cut-seq-reversed');
      if (req.rightCutSeq === req.leftCutSeq) {
        const both = leftKeys.filter(k => rightKeys.includes(k));
        if (both.some(k => (leftStateOf[k] || 'unregistered') !== (rightStateOf[k] || 'unregistered')))
          bad.push('same-cut-different-state');
      }
    }
    if (req.leftSnapshotRef && req.leftSnapshotRef === req.rightSnapshotRef && req.leftCutSeq !== req.rightCutSeq)
      bad.push('same-snapshot-ref-different-cut');
    for (const [side, keys, stateOf, man] of [
      ['left', leftKeys, leftStateOf, req.leftManifest],
      ['right', rightKeys, rightStateOf, req.rightManifest]]) {
      if (man) {
        const want = snapshotManifestFor(keys, stateOf);
        if (man.rowCount !== want.rowCount) bad.push(side + '-manifest-rowcount-drift');
        if (man.expectedReceipts !== want.expectedReceipts) bad.push(side + '-manifest-expected-drift');
        if (man.checksum !== want.checksum) bad.push(side + '-manifest-checksum-drift');
      }
    }
    if (!proposalOnly) {
      if (req.approver !== 'commander') bad.push('approver-not-commander:' + req.approver);
      if (req.approver && req.approver === seat && seat !== 'commander') bad.push('self-approve-blocked');
      if (req.approval !== 'approve') bad.push('approval-not-approve:' + req.approval);
      if (req.approvalConditional) bad.push('approval-conditional-blocked');
      if (!req.approvalLetterRef) bad.push('approval-letter-missing');
      else if (req.approvalLetterRef === req.compareRef) bad.push('approval-letter-reuse');
    }
  }
  if (req.deleteOriginal || req.overwriteSnapshot || req.mutateSnapshot || req.applyDiff) bad.push('compare-mutation-blocked');
  const rate = req.ratePerMinute === undefined ? 1 : req.ratePerMinute;
  if (!Number.isInteger(rate) || rate < 1 || rate > RATE_MAX) bad.push('rate-invalid:' + rate);
  if (req.fields) for (const f of req.fields) if (!PAYLOAD_FIELDS.includes(f)) bad.push('field-not-whitelisted:' + f);
  if (action !== 'summary') {
    for (const [side, keys] of [['left', leftKeys], ['right', rightKeys]]) {
      if (!Array.isArray(keys) || keys.length === 0) bad.push(side + '-node-keys-missing');
      else {
        if (keys.length > BATCH_MAX) bad.push(side + '-batch-over-limit:' + keys.length);
        if (new Set(keys).size !== keys.length) bad.push(side + '-node-key-duplicate');
        for (const k of keys) if (!byKey[k]) bad.push(side + '-unknown-slip:' + k);
      }
    }
  } else if (leftKeys.length || rightKeys.length) bad.push('summary-with-slips-blocked');
  const leftSet = new Set(leftKeys.filter(k => byKey[k])), rightSet = new Set(rightKeys.filter(k => byKey[k]));
  const union = specs.map(s => s.nodeKey).filter(k => leftSet.has(k) || rightSet.has(k));
  const diffCounts = { added: 0, removed: 0, changed: 0, unchanged: 0 };
  const changeOf = {};
  for (const k of union) {
    const ls = leftStateOf[k] || 'unregistered', rs = rightStateOf[k] || 'unregistered';
    const ct = !leftSet.has(k) ? 'added' : !rightSet.has(k) ? 'removed' : ls !== rs ? 'changed' : 'unchanged';
    changeOf[k] = ct; diffCounts[ct]++;
  }
  if (action === 'compare' && req.presentedDiffCounts) {
    for (const ct of CHANGE_TYPES)
      if (req.presentedDiffCounts[ct] !== diffCounts[ct]) bad.push('diff-count-drift:' + ct);
  }
  const leftManifest = snapshotManifestFor(leftKeys, leftStateOf);
  const rightManifest = snapshotManifestFor(rightKeys, rightStateOf);
  let dup = 0;
  const paramHash = sha(JSON.stringify({ action, seat, leftKeys, rightKeys,
    leftCutSeq: req.leftCutSeq ?? null, rightCutSeq: req.rightCutSeq ?? null,
    leftChecksum: leftManifest.checksum, rightChecksum: rightManifest.checksum }));
  if (req.seenCompareRef) {
    if (req.seenCompareRef.ref === req.compareRef && req.seenCompareRef.paramHash !== paramHash) bad.push('compare-ref-reuse-diff-params');
    else if (req.seenCompareRef.ref === req.compareRef) dup = 1;
  }
  const queued = !!(req.night || req.offline);
  const valid = bad.length === 0;
  let rows = [], compareNow = 0, compareId = null;
  if (valid && !queued && action !== 'summary' && !proposalOnly) {
    const fields = req.fields && req.fields.length ? req.fields : PAYLOAD_FIELDS;
    rows = union.map(k => { const s = byKey[k];
      const full = { slipNo: s.slipNo, nodeKey: s.nodeKey, kind: s.kind,
        leftState: leftSet.has(k) ? (leftStateOf[k] || 'unregistered') : null,
        rightState: rightSet.has(k) ? (rightStateOf[k] || 'unregistered') : null,
        changeType: changeOf[k], fingerprint: s.fingerprint };
      return { leftCutSeq: req.leftCutSeq, rightCutSeq: req.rightCutSeq, originalsRetained: true,
        ...Object.fromEntries(fields.map(f => [f, full[f]])) }; });
    compareNow = rows.length;
    compareId = 'CMP-' + sha(req.compareRef + '|' + leftManifest.checksum + '|' + rightManifest.checksum);
  }
  return { valid, bad, dup, queued: valid && queued ? 1 : 0, action, rows, rowCount: rows.length,
    diffCounts, leftManifest, rightManifest,
    partialCompare: action === 'compare' && union.length > 0 && union.length < specs.length,
    identical: diffCounts.added + diffCounts.removed + diffCounts.changed === 0 && union.length > 0,
    compareNow, compareId, proposalOnly, paramHash, originalsRetained: true,
    dispatchUnlocked: 0, registeredByCompare: 0, compareDone: false, compared: false, dispatched: 0,
    closed: false, nextBatchUnlocked: 0, ackProduced: false, deleted: false, executable: false };
}
function regAll(prefix, extra = {}) {
  return { registrations: slipSpecs().map(s => ({ nodeKey: s.nodeKey, slipNo: s.slipNo,
    antiDupCode: s.antiDupCode, fingerprint: s.fingerprint, registrar: REGISTRAR,
    rulerSeat: 'commander', letterRef: `${prefix}-${s.nodeKey}` })), ...extra };
}
export function scenes() {
  const specs = compareSpecs(), all = specs.map(s => s.nodeKey);
  const frontier = specs.filter(s => s.deps.length === 0).map(s => s.nodeKey);
  const left = regAll('REG-L'), rightDone = regAll('REG-R', { completed: all });
  const base = { purpose: 'sim', seat: REGISTRAR, compareRef: 'CMPREF-1', reason: 'drift-audit',
    leftCutSeq: 100, rightCutSeq: 782, leftNodeKeys: all, rightNodeKeys: all,
    leftSnapshotRef: 'SNAPREF-L', rightSnapshotRef: 'SNAPREF-R',
    approver: 'commander', approval: 'approve', approvalLetterRef: 'CMD-COMPARE-1',
    leftRegistrations: left.registrations, leftCompleted: [],
    rightRegistrations: rightDone.registrations, rightCompleted: all };
  const S = (name, r) => ({ name, valid: r.valid, bad: r.bad, dup: r.dup, queued: r.queued,
    rowCount: r.rowCount, rows: r.rows, diffCounts: r.diffCounts,
    leftManifest: r.leftManifest, rightManifest: r.rightManifest,
    partialCompare: r.partialCompare, identical: r.identical,
    compareNow: r.compareNow, compareId: r.compareId,
    dispatchUnlocked: r.dispatchUnlocked, closed: r.closed, dispatched: r.dispatched });
  const drift = regAll('REG-D');
  drift.registrations = drift.registrations.map((r, i) => i === 2 ? { ...r, fingerprint: 'x' } : r);
  const first = registrationCompareGate({ ...base, action: 'compare' });
  return [
    S('compare-registered-to-completed', first),
    S('compare-identical', registrationCompareGate({ ...base, action: 'compare',
      rightRegistrations: left.registrations, rightCompleted: [] })),
    S('compare-none-to-registered', registrationCompareGate({ ...base, action: 'compare',
      leftRegistrations: [], leftCompleted: [], rightRegistrations: left.registrations, rightCompleted: [] })),
    S('compare-frontier-completed', registrationCompareGate({ ...base, action: 'compare',
      rightCompleted: frontier })),
    S('compare-added-removed', registrationCompareGate({ ...base, action: 'compare',
      leftNodeKeys: all.slice(0, 12), rightNodeKeys: all.slice(2),
      rightRegistrations: left.registrations, rightCompleted: [] })),
    S('compare-manifests-pinned', registrationCompareGate({ ...base, action: 'compare',
      leftManifest: first.leftManifest, rightManifest: first.rightManifest })),
    S('compare-diff-counts-pinned', registrationCompareGate({ ...base, action: 'compare',
      presentedDiffCounts: first.diffCounts })),
    S('compare-same-cut-identical', registrationCompareGate({ ...base, action: 'compare',
      leftCutSeq: 500, rightCutSeq: 500, rightRegistrations: left.registrations, rightCompleted: [] })),
    S('compare-partial-three', registrationCompareGate({ ...base, action: 'compare',
      leftNodeKeys: all.slice(0, 3), rightNodeKeys: all.slice(0, 3) })),
    S('proposal-only', registrationCompareGate({ ...base, action: 'compare', proposalOnly: true,
      approver: undefined, approval: undefined, approvalLetterRef: undefined })),
    S('summary-james', registrationCompareGate({ purpose: 'sim', seat: 'james', compareRef: 'CMPREF-1', action: 'summary' })),
    S('summary-commander', registrationCompareGate({ purpose: 'sim', seat: 'commander', compareRef: 'CMPREF-1', action: 'summary' })),
    S('field-subset', registrationCompareGate({ ...base, action: 'compare',
      leftNodeKeys: frontier, rightNodeKeys: frontier, fields: ['slipNo', 'changeType'] })),
    S('repeat-idempotent', registrationCompareGate({ ...base, action: 'compare',
      seenCompareRef: { ref: 'CMPREF-1', paramHash: first.paramHash } })),
    S('night-queue', registrationCompareGate({ ...base, action: 'compare', night: true })),
    S('offline-queue', registrationCompareGate({ ...base, action: 'compare', offline: true })),
    S('cut-seq-reversed', registrationCompareGate({ ...base, action: 'compare', leftCutSeq: 782, rightCutSeq: 100 })),
    S('same-cut-different-state', registrationCompareGate({ ...base, action: 'compare', leftCutSeq: 500, rightCutSeq: 500 })),
    S('left-cut-invalid', registrationCompareGate({ ...base, action: 'compare', leftCutSeq: -1 })),
    S('right-cut-fraction', registrationCompareGate({ ...base, action: 'compare', rightCutSeq: 1.5 })),
    S('same-snapshot-ref-different-cut', registrationCompareGate({ ...base, action: 'compare', rightSnapshotRef: 'SNAPREF-L' })),
    S('left-manifest-checksum-drift', registrationCompareGate({ ...base, action: 'compare',
      leftManifest: { ...first.leftManifest, checksum: 'x' } })),
    S('right-manifest-rowcount-drift', registrationCompareGate({ ...base, action: 'compare',
      rightManifest: { ...first.rightManifest, rowCount: 13 } })),
    S('right-manifest-expected-drift', registrationCompareGate({ ...base, action: 'compare',
      rightManifest: { ...first.rightManifest, expectedReceipts: 847 } })),
    S('diff-count-drift', registrationCompareGate({ ...base, action: 'compare',
      presentedDiffCounts: { ...first.diffCounts, changed: 0, unchanged: 14 } })),
    S('apply-diff-blocked', registrationCompareGate({ ...base, action: 'compare', applyDiff: true })),
    S('overwrite-snapshot-blocked', registrationCompareGate({ ...base, action: 'compare', overwriteSnapshot: true })),
    S('delete-original-blocked', registrationCompareGate({ ...base, action: 'compare', deleteOriginal: true })),
    S('registrar-true-compare-no-approval', registrationCompareGate({ ...base, action: 'compare',
      approver: undefined, approval: undefined, approvalLetterRef: undefined })),
    S('self-approve-blocked', registrationCompareGate({ ...base, action: 'compare', approver: REGISTRAR })),
    S('conditional-approval-blocked', registrationCompareGate({ ...base, action: 'compare', approvalConditional: true })),
    S('approval-rejected-blocked', registrationCompareGate({ ...base, action: 'compare', approval: 'reject' })),
    S('approval-letter-reuse', registrationCompareGate({ ...base, action: 'compare', approvalLetterRef: 'CMPREF-1' })),
    S('approval-letter-missing', registrationCompareGate({ ...base, action: 'compare', approvalLetterRef: undefined })),
    S('reason-missing', registrationCompareGate({ ...base, action: 'compare', reason: undefined })),
    S('james-detail-blocked', registrationCompareGate({ ...base, seat: 'james', action: 'compare' })),
    S('public-blocked', registrationCompareGate({ purpose: 'sim', seat: 'public', compareRef: 'CMPREF-1', action: 'summary' })),
    S('unknown-seat-blocked', registrationCompareGate({ purpose: 'sim', seat: 'nobody', compareRef: 'CMPREF-1', action: 'summary' })),
    S('purpose-missing', registrationCompareGate({ seat: REGISTRAR, compareRef: 'CMPREF-1', action: 'summary' })),
    S('compare-ref-missing', registrationCompareGate({ purpose: 'sim', seat: REGISTRAR, action: 'summary' })),
    S('action-invalid', registrationCompareGate({ ...base, action: 'diff-now' })),
    S('left-node-keys-missing', registrationCompareGate({ ...base, action: 'compare', leftNodeKeys: [] })),
    S('right-node-keys-over-limit', registrationCompareGate({ ...base, action: 'compare', rightNodeKeys: [...all, all[0]] })),
    S('unknown-slip', registrationCompareGate({ ...base, action: 'compare', rightNodeKeys: ['nope'] })),
    S('duplicate-slip', registrationCompareGate({ ...base, action: 'compare', leftNodeKeys: [frontier[0], frontier[0]] })),
    S('summary-with-slips', registrationCompareGate({ purpose: 'sim', seat: 'commander', compareRef: 'CMPREF-1',
      action: 'summary', leftNodeKeys: frontier })),
    S('rate-11', registrationCompareGate({ purpose: 'sim', seat: 'commander', compareRef: 'CMPREF-1',
      action: 'summary', ratePerMinute: 11 })),
    S('antidup-field-blocked', registrationCompareGate({ ...base, action: 'compare',
      leftNodeKeys: frontier, rightNodeKeys: frontier, fields: ['slipNo', 'antiDupCode'] })),
    S('evidence-field-blocked', registrationCompareGate({ ...base, action: 'compare',
      leftNodeKeys: frontier, rightNodeKeys: frontier, fields: ['evidence'] })),
    S('letterref-field-blocked', registrationCompareGate({ ...base, action: 'compare',
      leftNodeKeys: frontier, rightNodeKeys: frontier, fields: ['letterRef'] })),
    S('ref-reuse-diff-params', registrationCompareGate({ ...base, action: 'compare',
      leftNodeKeys: frontier, rightNodeKeys: frontier,
      seenCompareRef: { ref: 'CMPREF-1', paramHash: first.paramHash } })),
    S('upstream-drift', registrationCompareGate({ ...base, action: 'compare', rightRegistrations: drift.registrations })),
    S('ack-claim-blocked', registrationCompareGate({ purpose: 'sim', seat: 'commander', compareRef: 'CMPREF-1',
      action: 'summary', claimAck: true })),
    S('compared-claim-blocked', registrationCompareGate({ purpose: 'sim', seat: 'commander', compareRef: 'CMPREF-1',
      action: 'summary', claimCompared: true })),
    S('identical-proven-claim-blocked', registrationCompareGate({ purpose: 'sim', seat: 'commander', compareRef: 'CMPREF-1',
      action: 'summary', claimIdenticalProven: true })),
    S('deleted-claim-blocked', registrationCompareGate({ purpose: 'sim', seat: 'commander', compareRef: 'CMPREF-1',
      action: 'summary', claimDeleted: true })),
    S('closed-claim-blocked', registrationCompareGate({ purpose: 'sim', seat: 'commander', compareRef: 'CMPREF-1',
      action: 'summary', claimClosed: true })),
    S('credential-key-blocked', registrationCompareGate({ purpose: 'sim', seat: 'commander', compareRef: 'CMPREF-1',
      action: 'summary', credential: 'x' })),
  ];
}
export function buildPackage() {
  const specs = compareSpecs(), sc = scenes();
  const totalFingerprint = sha(specs.map(s => s.fingerprint).join('|'));
  return {
    package: 'sansuo-receipt-dispatch-registration-compare-precondition',
    date: '2026-12-23', organ: 'collection+bus', operator: REGISTRAR,
    criteria: CRITERIA, batchMax: BATCH_MAX, rateMax: RATE_MAX,
    payloadFields: PAYLOAD_FIELDS, changeTypes: CHANGE_TYPES, states: STATES,
    specs, specCount: specs.length, fieldsPerSpec: Object.keys(specs[0]).length,
    dependencyEdges: specs.reduce((a, s) => a + s.deps.length, 0),
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 65, ledgerNote: '台账65封为逐层载荷子集，不与782混计（提案待裁）',
    leftManifest: sc[0].leftManifest, rightManifest: sc[0].rightManifest,
    totalFingerprint, scenes: sc,
    trueState: { registered: 0, compared: 0, dispatched: 0, counted: 0, closed: false, nextBatchUnlocked: 0,
      threeLocksComplete: '0/17', registration: '0/83', captureAllowed: false, inLake: false,
      supplied: false, charging: false, price: null },
    boundary: { registered: false, compared: false, dispatched: false, accepted: false, closed: false,
      cardShown: false, deleted: false, executed: false, ruling: null, pending_unique_total: null },
    judgment: 'dispatch-registration-compare-precondition-awaiting-completions',
  };
}
export function validate(p = buildPackage()) {
  const bad = [];
  if (p.specCount !== 14) bad.push('spec-count');
  if (p.expectedReceipts !== 782) bad.push('expected-782');
  if (p.dependencyEdges !== 16) bad.push('dependency-edges-16');
  if (new Set(p.specs.map(s => s.fingerprint)).size !== 14) bad.push('fingerprint-unique');
  if (new Set(p.specs.map(s => s.slipNo)).size !== 14) bad.push('slipno-unique');
  if (p.specs.some(s => s.fingerprint === s.snapshotFingerprint)) bad.push('compare-fingerprint-fresh');
  if (p.leftManifest.rowCount !== 14 || p.rightManifest.expectedReceipts !== 782) bad.push('manifests-14-782');
  if (p.leftManifest.checksum === p.rightManifest.checksum) bad.push('manifest-state-sensitive');
  const sc = Object.fromEntries(p.scenes.map(s => [s.name, s]));
  const allC = sc['compare-registered-to-completed'];
  if (!allC.valid || allC.compareNow !== 14) bad.push('compare-all14');
  if (allC.diffCounts.changed !== 14 || allC.diffCounts.unchanged !== 0) bad.push('all-changed14');
  if (allC.closed !== false || allC.dispatched !== 0 || allC.dispatchUnlocked !== 0) bad.push('compare-not-closed-not-unlocked');
  if (allC.partialCompare !== false || sc['compare-partial-three'].partialCompare !== true) bad.push('partial-marked');
  if (allC.rows.some(r => r.changeType !== 'changed' || r.rightState !== 'completed' || r.originalsRetained !== true)) bad.push('rows-changed-completed');
  if (Object.keys(allC.rows[0]).length !== 10 || 'antiDupCode' in allC.rows[0] || 'letterRef' in allC.rows[0]) bad.push('whitelist-7-plus-meta');
  if (!allC.compareId || !allC.compareId.startsWith('CMP-')) bad.push('compare-id-derived');
  const idem = sc['compare-identical'];
  if (!idem.valid || idem.identical !== true || idem.diffCounts.unchanged !== 14) bad.push('identical-zero-diff');
  if (sc['compare-none-to-registered'].diffCounts.changed !== 14) bad.push('none-to-registered-changed14');
  const ar = sc['compare-added-removed'];
  if (ar.diffCounts.added !== 2 || ar.diffCounts.removed !== 2 || ar.diffCounts.unchanged !== 10) bad.push('added-removed-2-2-10');
  if (ar.rows.filter(r => r.changeType === 'added').some(r => r.leftState !== null)) bad.push('added-left-null');
  if (ar.rows.filter(r => r.changeType === 'removed').some(r => r.rightState !== null)) bad.push('removed-right-null');
  if (!sc['proposal-only'].valid || sc['proposal-only'].compareNow !== 0 || sc['proposal-only'].compareId !== null) bad.push('proposal-not-compared');
  if (sc['summary-james'].valid !== true || sc['summary-james'].rowCount !== 0) bad.push('james-summary-only');
  if (sc['repeat-idempotent'].dup !== 1) bad.push('idempotent');
  if (sc['night-queue'].queued !== 1 || sc['night-queue'].rowCount !== 0) bad.push('night-queue');
  for (const n of ['cut-seq-reversed','same-cut-different-state','left-cut-invalid','right-cut-fraction',
    'same-snapshot-ref-different-cut','left-manifest-checksum-drift','right-manifest-rowcount-drift',
    'right-manifest-expected-drift','diff-count-drift','apply-diff-blocked','overwrite-snapshot-blocked',
    'delete-original-blocked','registrar-true-compare-no-approval','self-approve-blocked',
    'conditional-approval-blocked','approval-rejected-blocked','approval-letter-reuse','approval-letter-missing',
    'reason-missing','james-detail-blocked','public-blocked','unknown-seat-blocked','purpose-missing',
    'compare-ref-missing','action-invalid','left-node-keys-missing','right-node-keys-over-limit','unknown-slip',
    'duplicate-slip','summary-with-slips','rate-11','antidup-field-blocked','evidence-field-blocked',
    'letterref-field-blocked','ref-reuse-diff-params','upstream-drift','ack-claim-blocked',
    'compared-claim-blocked','identical-proven-claim-blocked','deleted-claim-blocked','closed-claim-blocked',
    'credential-key-blocked'])
    if (sc[n].valid) bad.push('should-block:' + n);
  return { valid: bad.length === 0, bad };
}
export function renderPage(p = buildPackage()) {
  return `# 采集派单登记比对前置包（2026-12-23，未发送）\n\n14单登记比对规格、预期782封（不与台账65混计）、左右切点时序、新增/移除/变更/未变四类差分、左右清单钉版、限速${RATE_MAX}提案。真登记0、真比对0、真派发0、完整三锁0/17、登记0/83。比对齐≠已比对≠已登记≠已销账≠已删除。待指挥官验收，不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--compare')) { console.error('拒绝：前置包不真比对'); process.exit(2); }
  const p = buildPackage(), v = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-registration-compare-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-registration-compare-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ specCount: p.specCount, expectedReceipts: p.expectedReceipts,
    totalFingerprint: p.totalFingerprint, leftManifest: p.leftManifest, rightManifest: p.rightManifest,
    scenes: p.scenes.length, valid: v.valid, bad: v.bad }, null, 2));
  if (!v.valid) process.exit(1);
}
