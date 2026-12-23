// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 真调用上游登记恢复 recoverySpecs（14单/预期782封）+ 派单登记 registerGate + 登记查询 registrationQueryGate 两页派生逐单状态与计数；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费不删除不真快照
// ③输出: 采集派单登记快照前置包——14单登记快照面（谁提谁批、提议算不算已快照、一致性切点cutSeq与在途写未排空怎样挡、逐单状态捕获计数、快照清单行数预期校验和钉版、父快照链与代数、目的地白名单、留存下限、原件保留不删不覆盖、WORM/不可变未实证宣称、缺单部分快照、原因必填、载荷白名单、限额限速、幂等、夜里离线挂队、ack与宣称）
// ④唯一操作人: liudi-s3（登记席提案）；不自销账不自验收，待指挥官验收；C波三路与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真登记0、真快照0、真派发0、完整三锁0/17、登记0/83如实标，快照齐≠已快照≠已登记≠已派发≠已销账≠下批解锁≠已删除
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { slipSpecs, registerGate, CHANNEL } from './sansuo-receipt-dispatch-slip-registration-precondition-core.mjs';
import { registrationQueryGate, STATES } from './sansuo-receipt-dispatch-registration-query-precondition-core.mjs';
import { recoverySpecs } from './sansuo-receipt-dispatch-registration-recovery-precondition-core.mjs';
import { REGISTRAR } from './sansuo-receipt-delivery-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = (s, n = 12) => createHash('sha256').update(s).digest('hex').slice(0, n);
export const BATCH_MAX = 14;
export const RATE_MAX = 10;
export const RETENTION_MIN_DAYS = 30;
export const SNAPSHOT_DESTINATION = 'local-evidence-snapshot';
export const PAYLOAD_FIELDS = ['slipNo', 'nodeKey', 'kind', 'depth', 'expectedReceipts', 'snapshotState', 'fingerprint'];
export const CRITERIA = [
  'proposer-approver-seats', 'proposal-not-snapshotted', 'consistent-cut-declared',
  'pending-writes-drained', 'per-slip-state-captured-counts', 'manifest-pinned',
  'parent-chain-generation', 'destination-snapshot-namespace-only',
  'retention-floor-original-retained', 'worm-immutable-unproven-claim-blocked',
  'missing-slip-partial-snapshot-marked', 'payload-whitelist-batch-rate-idempotent-night-queue',
];
export function snapshotSpecs() {
  return recoverySpecs().map(s => {
    const base = { slipNo: s.slipNo, nodeKey: s.nodeKey, kind: s.kind,
      deps: s.deps, depth: s.depth, expectedReceipts: s.expectedReceipts, registrar: REGISTRAR,
      rulerSeat: 'commander', channel: CHANNEL, recoveryFingerprint: s.fingerprint,
      queryFingerprint: s.queryFingerprint };
    base.fingerprint = sha(JSON.stringify({ ...base, face: 'registration-snapshot' }));
    return base;
  });
}
export function snapshotManifestFor(nodeKeys, stateOf = {}) {
  const specs = snapshotSpecs(), byKey = Object.fromEntries(specs.map(s => [s.nodeKey, s]));
  const keys = nodeKeys.filter(k => byKey[k]);
  return { rowCount: keys.length,
    expectedReceipts: keys.reduce((a, k) => a + byKey[k].expectedReceipts, 0),
    checksum: sha('snapshot-manifest|' + keys.map(k => byKey[k].fingerprint + ':' + (stateOf[k] || 'unregistered')).join('|')) };
}
const FORBIDDEN = ['token', 'secret', 'password', 'credential', 'apiKey', 'price', 'charging'];
function scanForbidden(o, path = '', out = []) {
  if (!o || typeof o !== 'object') return out;
  for (const [k, v] of Object.entries(o)) {
    if (FORBIDDEN.includes(k)) out.push(path + k);
    if (v && typeof v === 'object') scanForbidden(v, path + k + '.', out);
  } return out;
}
function deriveStates(req, bad) {
  const registrations = req.registrations || [], completed = req.completed || [];
  const reg = registerGate({ purpose: req.purpose || 'sim', seat: REGISTRAR, registrations, completed });
  if (!reg.valid) bad.push('upstream-registration-invalid:' + reg.bad.join(','));
  const stateOf = {}, counts = Object.fromEntries(STATES.map(s => [s, 0]));
  for (const page of [1, 2]) {
    const q = registrationQueryGate({ purpose: req.purpose || 'sim', seat: REGISTRAR,
      queryRef: 'Q-SNAPSHOT-' + page, type: 'detail', page, pageSize: 10, registrations, completed });
    if (!q.valid) { bad.push('upstream-query-invalid:' + q.bad.join(',')); break; }
    if (page === 1) Object.assign(counts, q.counts);
    for (const r of q.rows) stateOf[r.nodeKey] = r.state;
  }
  return { stateOf, counts };
}
export function registrationSnapshotGate(req = {}) {
  const specs = snapshotSpecs(), byKey = Object.fromEntries(specs.map(s => [s.nodeKey, s]));
  const bad = [];
  if (scanForbidden(req).length) bad.push('forbidden-key');
  if (req.claimClosed || req.claimSnapshotted || req.claimSnapshotDone || req.claimDispatched || req.claimSupplied || req.claimAck || req.claimNextBatchUnlocked || req.claimDeleted || req.claimRegistered || req.claimImmutable || req.claimWorm) bad.push('false-claim');
  if (!req.purpose) bad.push('purpose-missing');
  if (!req.snapshotRef) bad.push('snapshot-ref-missing');
  const action = req.action || 'snapshot';
  if (!['snapshot', 'summary'].includes(action)) bad.push('action-invalid:' + action);
  const seat = req.seat;
  if (seat === 'james') { if (action !== 'summary') bad.push('james-detail-blocked'); }
  else if (![REGISTRAR, 'commander'].includes(seat)) bad.push('seat-blocked:' + seat);
  const proposalOnly = !!req.proposalOnly;
  const nodeKeys = req.nodeKeys || [];
  const { stateOf, counts } = action === 'snapshot' ? deriveStates(req, bad) : { stateOf: {}, counts: Object.fromEntries(STATES.map(s => [s, 0])) };
  if (action === 'snapshot') {
    if (!req.reason) bad.push('reason-missing');
    if (!Number.isInteger(req.cutSeq) || req.cutSeq < 0) bad.push('cut-seq-invalid:' + req.cutSeq);
    if (req.consistentCutDeclared !== true) bad.push('consistent-cut-not-declared');
    const pending = req.pendingWrites === undefined ? 0 : req.pendingWrites;
    if (!Number.isInteger(pending) || pending < 0) bad.push('pending-writes-invalid:' + pending);
    else if (pending > 0) bad.push('pending-writes-not-drained:' + pending);
    const dest = req.destination === undefined ? SNAPSHOT_DESTINATION : req.destination;
    if (dest !== SNAPSHOT_DESTINATION) bad.push('destination-not-snapshot-namespace:' + dest);
    const retention = req.retentionDays === undefined ? 365 : req.retentionDays;
    if (!Number.isInteger(retention) || retention < RETENTION_MIN_DAYS) bad.push('retention-below-floor:' + retention);
    const generation = req.generation === undefined ? 1 : req.generation;
    if (!Number.isInteger(generation) || generation < 1 || generation > 99) bad.push('generation-invalid:' + generation);
    else if (req.parentSnapshotRef && generation < 2) bad.push('parent-requires-generation-2-plus');
    else if (!req.parentSnapshotRef && generation !== 1) bad.push('generation-without-parent');
    if (req.parentSnapshotRef && req.parentSnapshotRef === req.snapshotRef) bad.push('parent-ref-reuse');
    if (req.manifest) {
      const want = snapshotManifestFor(nodeKeys, stateOf);
      if (req.manifest.rowCount !== want.rowCount) bad.push('manifest-rowcount-drift');
      if (req.manifest.expectedReceipts !== want.expectedReceipts) bad.push('manifest-expected-drift');
      if (req.manifest.checksum !== want.checksum) bad.push('manifest-checksum-drift');
    }
    if (!proposalOnly) {
      if (req.approver !== 'commander') bad.push('approver-not-commander:' + req.approver);
      if (req.approver && req.approver === seat && seat !== 'commander') bad.push('self-approve-blocked');
      if (req.approval !== 'approve') bad.push('approval-not-approve:' + req.approval);
      if (req.approvalConditional) bad.push('approval-conditional-blocked');
      if (!req.approvalLetterRef) bad.push('approval-letter-missing');
      else if (req.approvalLetterRef === req.snapshotRef) bad.push('approval-letter-reuse');
    }
  }
  if (req.deleteOriginal || req.overwriteSnapshot || req.mutateSnapshot) bad.push('snapshot-mutation-blocked');
  const rate = req.ratePerMinute === undefined ? 1 : req.ratePerMinute;
  if (!Number.isInteger(rate) || rate < 1 || rate > RATE_MAX) bad.push('rate-invalid:' + rate);
  if (req.fields) for (const f of req.fields) if (!PAYLOAD_FIELDS.includes(f)) bad.push('field-not-whitelisted:' + f);
  if (action !== 'summary') {
    if (!Array.isArray(nodeKeys) || nodeKeys.length === 0) bad.push('node-keys-missing');
    else {
      if (nodeKeys.length > BATCH_MAX) bad.push('batch-over-limit:' + nodeKeys.length);
      if (new Set(nodeKeys).size !== nodeKeys.length) bad.push('node-key-duplicate');
      for (const k of nodeKeys) if (!byKey[k]) bad.push('unknown-slip:' + k);
    }
  } else if (nodeKeys.length) bad.push('summary-with-slips-blocked');
  const scope = new Set(nodeKeys.filter(k => byKey[k]));
  let internalDeps = 0, danglingDeps = 0;
  for (const k of scope) for (const d of byKey[k].deps) {
    if (scope.has(d)) internalDeps++; else danglingDeps++;
  }
  let dup = 0;
  const manifest = snapshotManifestFor(nodeKeys, stateOf);
  const paramHash = sha(JSON.stringify({ action, seat, nodeKeys, cutSeq: req.cutSeq ?? null,
    destination: req.destination || SNAPSHOT_DESTINATION, parentSnapshotRef: req.parentSnapshotRef || null,
    generation: req.generation || 1, checksum: manifest.checksum }));
  if (req.seenSnapshotRef) {
    if (req.seenSnapshotRef.ref === req.snapshotRef && req.seenSnapshotRef.paramHash !== paramHash) bad.push('snapshot-ref-reuse-diff-params');
    else if (req.seenSnapshotRef.ref === req.snapshotRef) dup = 1;
  }
  const queued = !!(req.night || req.offline);
  const valid = bad.length === 0;
  let rows = [], snapshotNow = 0, snapshotId = null;
  if (valid && !queued && action !== 'summary' && !proposalOnly) {
    const fields = req.fields && req.fields.length ? req.fields : PAYLOAD_FIELDS;
    rows = nodeKeys.map(k => { const s = byKey[k];
      const full = { slipNo: s.slipNo, nodeKey: s.nodeKey, kind: s.kind, depth: s.depth,
        expectedReceipts: s.expectedReceipts, snapshotState: 'snapshot-pending', fingerprint: s.fingerprint };
      return { sourceState: stateOf[k] || 'unregistered', cutSeq: req.cutSeq, originalRetained: true,
        ...Object.fromEntries(fields.map(f => [f, full[f]])) }; });
    snapshotNow = rows.length;
    snapshotId = 'SNAP-' + sha(req.snapshotRef + '|' + req.cutSeq + '|' + manifest.checksum);
  }
  const capturedCounts = Object.fromEntries(STATES.map(s => [s, 0]));
  for (const k of scope) capturedCounts[stateOf[k] || 'unregistered']++;
  return { valid, bad, dup, queued: valid && queued ? 1 : 0, action, rows, rowCount: rows.length,
    counts, capturedCounts, internalDeps, danglingDeps, manifest,
    partialSnapshot: action === 'snapshot' && nodeKeys.length > 0 && nodeKeys.length < specs.length,
    snapshotNow, snapshotId, proposalOnly, paramHash, originalRetained: true,
    dispatchUnlocked: 0, registeredBySnapshot: 0, snapshotDone: false, snapshotted: false, dispatched: 0,
    closed: false, nextBatchUnlocked: 0, ackProduced: false, deleted: false, executable: false };
}
function regAll(extra = {}) {
  return { registrations: slipSpecs().map(s => ({ nodeKey: s.nodeKey, slipNo: s.slipNo,
    antiDupCode: s.antiDupCode, fingerprint: s.fingerprint, registrar: REGISTRAR,
    rulerSeat: 'commander', letterRef: `REG-${s.nodeKey}` })), ...extra };
}
export function scenes() {
  const specs = snapshotSpecs(), all = specs.map(s => s.nodeKey);
  const frontier = specs.filter(s => s.deps.length === 0).map(s => s.nodeKey);
  const base = { purpose: 'sim', seat: REGISTRAR, snapshotRef: 'SNAPREF-1', reason: 'point-in-time-audit',
    cutSeq: 782, consistentCutDeclared: true, pendingWrites: 0, destination: SNAPSHOT_DESTINATION,
    retentionDays: 365, approver: 'commander', approval: 'approve', approvalLetterRef: 'CMD-SNAPSHOT-1',
    ...regAll() };
  const S = (name, r) => ({ name, valid: r.valid, bad: r.bad, dup: r.dup, queued: r.queued,
    rowCount: r.rowCount, rows: r.rows, counts: r.counts, capturedCounts: r.capturedCounts,
    internalDeps: r.internalDeps, danglingDeps: r.danglingDeps, manifest: r.manifest,
    partialSnapshot: r.partialSnapshot, snapshotNow: r.snapshotNow, snapshotId: r.snapshotId,
    dispatchUnlocked: r.dispatchUnlocked, closed: r.closed, dispatched: r.dispatched });
  const drift = regAll();
  drift.registrations = drift.registrations.map((r, i) => i === 2 ? { ...r, fingerprint: 'x' } : r);
  const first = registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all });
  const man = first.manifest;
  return [
    S('snapshot-all-registered', first),
    S('snapshot-none-registered', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, registrations: [], completed: [] })),
    S('snapshot-all-completed', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, ...regAll({ completed: all }) })),
    S('snapshot-frontier-completed', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, ...regAll({ completed: frontier }) })),
    S('snapshot-manifest-pinned', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, manifest: man })),
    S('snapshot-parent-generation2', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, parentSnapshotRef: 'SNAPREF-0', generation: 2 })),
    S('snapshot-retention-floor', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, retentionDays: 30 })),
    S('snapshot-cut-zero', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, cutSeq: 0 })),
    S('snapshot-partial-frontier', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: frontier })),
    S('snapshot-partial-three', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all.slice(0, 3) })),
    S('proposal-only', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, proposalOnly: true,
      approver: undefined, approval: undefined, approvalLetterRef: undefined })),
    S('summary-james', registrationSnapshotGate({ purpose: 'sim', seat: 'james', snapshotRef: 'SNAPREF-1', action: 'summary' })),
    S('summary-commander', registrationSnapshotGate({ purpose: 'sim', seat: 'commander', snapshotRef: 'SNAPREF-1', action: 'summary' })),
    S('field-subset', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: frontier, fields: ['slipNo', 'snapshotState'] })),
    S('repeat-idempotent', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all,
      seenSnapshotRef: { ref: 'SNAPREF-1', paramHash: first.paramHash } })),
    S('night-queue', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, night: true })),
    S('offline-queue', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, offline: true })),
    S('cut-seq-missing', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, cutSeq: undefined })),
    S('cut-seq-negative', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, cutSeq: -1 })),
    S('cut-seq-fraction', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, cutSeq: 1.5 })),
    S('consistent-cut-not-declared', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, consistentCutDeclared: false })),
    S('pending-writes-not-drained', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, pendingWrites: 3 })),
    S('pending-writes-negative', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, pendingWrites: -1 })),
    S('destination-live-namespace-blocked', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, destination: 'local-evidence' })),
    S('destination-external-blocked', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, destination: 'external-cloud' })),
    S('retention-below-floor', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, retentionDays: 29 })),
    S('retention-fraction', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, retentionDays: 30.5 })),
    S('parent-generation1-blocked', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, parentSnapshotRef: 'SNAPREF-0', generation: 1 })),
    S('generation-without-parent-blocked', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, generation: 2 })),
    S('parent-ref-reuse', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, parentSnapshotRef: 'SNAPREF-1', generation: 2 })),
    S('generation-invalid', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, generation: 0 })),
    S('manifest-rowcount-drift', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, manifest: { ...man, rowCount: 13 } })),
    S('manifest-expected-drift', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, manifest: { ...man, expectedReceipts: 847 } })),
    S('manifest-checksum-drift', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, manifest: { ...man, checksum: 'x' } })),
    S('overwrite-snapshot-blocked', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, overwriteSnapshot: true })),
    S('mutate-snapshot-blocked', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, mutateSnapshot: true })),
    S('delete-original-blocked', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, deleteOriginal: true })),
    S('registrar-true-snapshot-no-approval', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all,
      approver: undefined, approval: undefined, approvalLetterRef: undefined })),
    S('self-approve-blocked', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, approver: REGISTRAR })),
    S('conditional-approval-blocked', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, approvalConditional: true })),
    S('approval-rejected-blocked', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, approval: 'reject' })),
    S('approval-letter-reuse', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, approvalLetterRef: 'SNAPREF-1' })),
    S('approval-letter-missing', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, approvalLetterRef: undefined })),
    S('reason-missing', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: all, reason: undefined })),
    S('james-detail-blocked', registrationSnapshotGate({ ...base, seat: 'james', action: 'snapshot', nodeKeys: all })),
    S('public-blocked', registrationSnapshotGate({ purpose: 'sim', seat: 'public', snapshotRef: 'SNAPREF-1', action: 'summary' })),
    S('unknown-seat-blocked', registrationSnapshotGate({ purpose: 'sim', seat: 'nobody', snapshotRef: 'SNAPREF-1', action: 'summary' })),
    S('purpose-missing', registrationSnapshotGate({ seat: REGISTRAR, snapshotRef: 'SNAPREF-1', action: 'summary' })),
    S('snapshot-ref-missing', registrationSnapshotGate({ purpose: 'sim', seat: REGISTRAR, action: 'summary' })),
    S('action-invalid', registrationSnapshotGate({ ...base, action: 'snap-now', nodeKeys: all })),
    S('node-keys-missing', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: [] })),
    S('node-keys-over-limit', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: [...all, all[0]] })),
    S('unknown-slip', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: ['nope'] })),
    S('duplicate-slip', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: [frontier[0], frontier[0]] })),
    S('summary-with-slips', registrationSnapshotGate({ purpose: 'sim', seat: 'commander', snapshotRef: 'SNAPREF-1',
      action: 'summary', nodeKeys: frontier })),
    S('rate-11', registrationSnapshotGate({ purpose: 'sim', seat: 'commander', snapshotRef: 'SNAPREF-1',
      action: 'summary', ratePerMinute: 11 })),
    S('antidup-field-blocked', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: frontier,
      fields: ['slipNo', 'antiDupCode'] })),
    S('evidence-field-blocked', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: frontier, fields: ['evidence'] })),
    S('letterref-field-blocked', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: frontier, fields: ['letterRef'] })),
    S('ref-reuse-diff-params', registrationSnapshotGate({ ...base, action: 'snapshot', nodeKeys: frontier,
      seenSnapshotRef: { ref: 'SNAPREF-1', paramHash: first.paramHash } })),
    S('upstream-drift', registrationSnapshotGate({ ...base, ...drift, action: 'snapshot', nodeKeys: all })),
    S('ack-claim-blocked', registrationSnapshotGate({ purpose: 'sim', seat: 'commander', snapshotRef: 'SNAPREF-1',
      action: 'summary', claimAck: true })),
    S('snapshotted-claim-blocked', registrationSnapshotGate({ purpose: 'sim', seat: 'commander', snapshotRef: 'SNAPREF-1',
      action: 'summary', claimSnapshotted: true })),
    S('immutable-claim-blocked', registrationSnapshotGate({ purpose: 'sim', seat: 'commander', snapshotRef: 'SNAPREF-1',
      action: 'summary', claimImmutable: true })),
    S('worm-claim-blocked', registrationSnapshotGate({ purpose: 'sim', seat: 'commander', snapshotRef: 'SNAPREF-1',
      action: 'summary', claimWorm: true })),
    S('deleted-claim-blocked', registrationSnapshotGate({ purpose: 'sim', seat: 'commander', snapshotRef: 'SNAPREF-1',
      action: 'summary', claimDeleted: true })),
    S('closed-claim-blocked', registrationSnapshotGate({ purpose: 'sim', seat: 'commander', snapshotRef: 'SNAPREF-1',
      action: 'summary', claimClosed: true })),
    S('credential-key-blocked', registrationSnapshotGate({ purpose: 'sim', seat: 'commander', snapshotRef: 'SNAPREF-1',
      action: 'summary', credential: 'x' })),
  ];
}
export function buildPackage() {
  const specs = snapshotSpecs(), sc = scenes();
  const totalFingerprint = sha(specs.map(s => s.fingerprint).join('|'));
  const allState = Object.fromEntries(sc[0].rows.map(r => [r.nodeKey, r.sourceState]));
  return {
    package: 'sansuo-receipt-dispatch-registration-snapshot-precondition',
    date: '2026-12-23', organ: 'collection+bus', operator: REGISTRAR,
    criteria: CRITERIA, batchMax: BATCH_MAX, rateMax: RATE_MAX, retentionMinDays: RETENTION_MIN_DAYS,
    snapshotDestination: SNAPSHOT_DESTINATION, payloadFields: PAYLOAD_FIELDS, states: STATES,
    specs, specCount: specs.length, fieldsPerSpec: Object.keys(specs[0]).length,
    dependencyEdges: specs.reduce((a, s) => a + s.deps.length, 0),
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 65, ledgerNote: '台账65封为逐层载荷子集，不与782混计（提案待裁）',
    manifest: snapshotManifestFor(specs.map(s => s.nodeKey), allState),
    totalFingerprint, scenes: sc,
    trueState: { registered: 0, snapshotted: 0, dispatched: 0, counted: 0, closed: false, nextBatchUnlocked: 0,
      threeLocksComplete: '0/17', registration: '0/83', captureAllowed: false, inLake: false,
      supplied: false, charging: false, price: null },
    boundary: { registered: false, snapshotted: false, dispatched: false, accepted: false, closed: false,
      cardShown: false, deleted: false, executed: false, ruling: null, pending_unique_total: null },
    judgment: 'dispatch-registration-snapshot-precondition-awaiting-completions',
  };
}
export function validate(p = buildPackage()) {
  const bad = [];
  if (p.specCount !== 14) bad.push('spec-count');
  if (p.expectedReceipts !== 782) bad.push('expected-782');
  if (p.dependencyEdges !== 16) bad.push('dependency-edges-16');
  if (new Set(p.specs.map(s => s.fingerprint)).size !== 14) bad.push('fingerprint-unique');
  if (new Set(p.specs.map(s => s.slipNo)).size !== 14) bad.push('slipno-unique');
  if (p.specs.some(s => s.fingerprint === s.recoveryFingerprint)) bad.push('snapshot-fingerprint-fresh');
  if (p.manifest.rowCount !== 14 || p.manifest.expectedReceipts !== 782) bad.push('manifest-14-782');
  const sc = Object.fromEntries(p.scenes.map(s => [s.name, s]));
  const allS = sc['snapshot-all-registered'];
  if (!allS.valid || allS.snapshotNow !== 14) bad.push('snapshot-all14');
  if (allS.closed !== false || allS.dispatched !== 0 || allS.dispatchUnlocked !== 0) bad.push('snapshot-not-closed-not-unlocked');
  if (allS.partialSnapshot !== false || sc['snapshot-partial-three'].partialSnapshot !== true) bad.push('partial-marked');
  if (allS.internalDeps !== 16 || allS.danglingDeps !== 0) bad.push('internal-deps-16');
  if (allS.rows.some(r => r.snapshotState !== 'snapshot-pending' || r.originalRetained !== true || r.cutSeq !== 782)) bad.push('snapshot-pending-original-retained');
  if (Object.keys(allS.rows[0]).length !== 10 || 'antiDupCode' in allS.rows[0] || 'letterRef' in allS.rows[0]) bad.push('whitelist-7-plus-meta');
  if (!allS.snapshotId || !allS.snapshotId.startsWith('SNAP-')) bad.push('snapshot-id-derived');
  const capSum = Object.values(allS.capturedCounts).reduce((a, b) => a + b, 0);
  if (capSum !== 14) bad.push('captured-counts-sum14');
  if (sc['snapshot-none-registered'].capturedCounts.unregistered !== 14) bad.push('none-registered-capture');
  if (sc['snapshot-all-completed'].capturedCounts.completed !== 14) bad.push('all-completed-capture');
  if (sc['snapshot-all-registered'].manifest.checksum === sc['snapshot-all-completed'].manifest.checksum) bad.push('manifest-state-sensitive');
  if (!sc['proposal-only'].valid || sc['proposal-only'].snapshotNow !== 0 || sc['proposal-only'].snapshotId !== null) bad.push('proposal-not-snapshotted');
  if (sc['summary-james'].valid !== true || sc['summary-james'].rowCount !== 0) bad.push('james-summary-only');
  if (sc['repeat-idempotent'].dup !== 1) bad.push('idempotent');
  if (sc['night-queue'].queued !== 1 || sc['night-queue'].rowCount !== 0) bad.push('night-queue');
  for (const n of ['cut-seq-missing','cut-seq-negative','cut-seq-fraction','consistent-cut-not-declared',
    'pending-writes-not-drained','pending-writes-negative','destination-live-namespace-blocked',
    'destination-external-blocked','retention-below-floor','retention-fraction','parent-generation1-blocked',
    'generation-without-parent-blocked','parent-ref-reuse','generation-invalid','manifest-rowcount-drift',
    'manifest-expected-drift','manifest-checksum-drift','overwrite-snapshot-blocked','mutate-snapshot-blocked',
    'delete-original-blocked','registrar-true-snapshot-no-approval','self-approve-blocked',
    'conditional-approval-blocked','approval-rejected-blocked','approval-letter-reuse','approval-letter-missing',
    'reason-missing','james-detail-blocked','public-blocked','unknown-seat-blocked','purpose-missing',
    'snapshot-ref-missing','action-invalid','node-keys-missing','node-keys-over-limit','unknown-slip',
    'duplicate-slip','summary-with-slips','rate-11','antidup-field-blocked','evidence-field-blocked',
    'letterref-field-blocked','ref-reuse-diff-params','upstream-drift','ack-claim-blocked',
    'snapshotted-claim-blocked','immutable-claim-blocked','worm-claim-blocked','deleted-claim-blocked',
    'closed-claim-blocked','credential-key-blocked'])
    if (sc[n].valid) bad.push('should-block:' + n);
  return { valid: bad.length === 0, bad };
}
export function renderPage(p = buildPackage()) {
  return `# 采集派单登记快照前置包（2026-12-23，未发送）\n\n14单登记快照规格、预期782封（不与台账65混计）、一致性切点cutSeq+在途写排空、逐单状态捕获、清单钉版、父链代数、目的地${SNAPSHOT_DESTINATION}、留存>=${RETENTION_MIN_DAYS}天、原件保留、限速${RATE_MAX}提案。真登记0、真快照0、真派发0、完整三锁0/17、登记0/83。快照齐≠已快照≠已登记≠已销账≠已删除。待指挥官验收，不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--snapshot')) { console.error('拒绝：前置包不真快照'); process.exit(2); }
  const p = buildPackage(), v = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-registration-snapshot-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-registration-snapshot-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ specCount: p.specCount, expectedReceipts: p.expectedReceipts,
    totalFingerprint: p.totalFingerprint, manifest: p.manifest, scenes: p.scenes.length, valid: v.valid, bad: v.bad }, null, 2));
  if (!v.valid) process.exit(1);
}
