// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 真调用上游派单登记 slipSpecs/registerGate + 登记查询 querySpecs/registrationQueryGate（14单/预期782封）派生逐单状态；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费不删除不真归档
// ③输出: 采集派单登记归档前置包——14单登记归档面（谁提谁批、提议算不算已归档、只归已完成未完成提前归档怎样挡、归档层与目的地白名单、清单行数预期校验和钉版、原件保留不删、恢复路径必填、缺单部分归档、不缩短留存、原因必填、载荷白名单、限额限速、幂等、夜里离线挂队、ack与宣称）
// ④唯一操作人: liudi-s3（登记席提案）；不自销账不自验收，待指挥官验收；C波三路与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真登记0、真归档0、真派发0、完整三锁0/17、登记0/83如实标，归档齐≠已归档≠已登记≠已派发≠已销账≠下批解锁≠已删除
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { slipSpecs, registerGate, CHANNEL } from './sansuo-receipt-dispatch-slip-registration-precondition-core.mjs';
import { querySpecs, registrationQueryGate } from './sansuo-receipt-dispatch-registration-query-precondition-core.mjs';
import { REGISTRAR } from './sansuo-receipt-delivery-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = (s, n = 12) => createHash('sha256').update(s).digest('hex').slice(0, n);
export const BATCH_MAX = 14;
export const RATE_MAX = 10;
export const RETENTION_MIN_DAYS = 30;
export const ARCHIVE_TIERS = ['warm', 'cold'];
export const ARCHIVE_DESTINATION = 'local-evidence';
export const PAYLOAD_FIELDS = ['slipNo', 'nodeKey', 'kind', 'depth', 'expectedReceipts', 'archiveState', 'fingerprint'];
export const CRITERIA = [
  'proposer-approver-seats', 'proposal-not-archived', 'completed-only-eligibility',
  'archive-tier-whitelist', 'destination-local-evidence-only',
  'manifest-rowcount-expected-checksum-pinned', 'original-retained-no-delete',
  'restore-ref-required', 'missing-slip-partial-archive-marked', 'retention-not-shortened',
  'payload-whitelist', 'batch-rate-idempotent-night-queue',
];
export function archiveSpecs() {
  const q = Object.fromEntries(querySpecs().map(s => [s.nodeKey, s]));
  return slipSpecs().map(s => {
    const base = { slipNo: s.slipNo, nodeKey: s.nodeKey, kind: s.kind,
      deps: s.deps, depth: s.depth, expectedReceipts: s.expectedReceipts, registrar: REGISTRAR,
      rulerSeat: 'commander', channel: CHANNEL, slipFingerprint: s.fingerprint,
      queryFingerprint: q[s.nodeKey].fingerprint };
    base.fingerprint = sha(JSON.stringify({ ...base, face: 'registration-archive' }));
    return base;
  });
}
export function manifestFor(nodeKeys) {
  const specs = archiveSpecs(), byKey = Object.fromEntries(specs.map(s => [s.nodeKey, s]));
  const keys = nodeKeys.filter(k => byKey[k]);
  return { rowCount: keys.length,
    expectedReceipts: keys.reduce((a, k) => a + byKey[k].expectedReceipts, 0),
    checksum: sha('manifest|' + keys.map(k => byKey[k].fingerprint).join('|')) };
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
  const q = registrationQueryGate({ purpose: req.purpose || 'sim', seat: REGISTRAR,
    queryRef: 'Q-ARCHIVE-1', type: 'summary', registrations, completed });
  if (!q.valid) bad.push('upstream-query-invalid:' + q.bad.join(','));
  const completedSet = new Set(completed);
  const registeredKeys = new Set(registrations.map(r => r.nodeKey));
  const stateOf = k => completedSet.has(k) ? 'completed'
    : reg.ready.includes(k) ? 'ready'
    : registeredKeys.has(k) ? 'registered-waiting-deps' : 'unregistered';
  return { stateOf };
}
export function registrationArchiveGate(req = {}) {
  const specs = archiveSpecs(), byKey = Object.fromEntries(specs.map(s => [s.nodeKey, s]));
  const bad = [];
  if (scanForbidden(req).length) bad.push('forbidden-key');
  if (req.claimClosed || req.claimArchived || req.claimDispatched || req.claimSupplied || req.claimAck || req.claimNextBatchUnlocked || req.claimDeleted || req.claimRegistered || req.claimImmutable || req.claimWorm) bad.push('false-claim');
  if (!req.purpose) bad.push('purpose-missing');
  if (!req.archiveRef) bad.push('archive-ref-missing');
  const action = req.action || 'archive';
  if (!['archive', 'summary'].includes(action)) bad.push('action-invalid:' + action);
  const seat = req.seat;
  if (seat === 'james') { if (action !== 'summary') bad.push('james-detail-blocked'); }
  else if (![REGISTRAR, 'commander'].includes(seat)) bad.push('seat-blocked:' + seat);
  const proposalOnly = !!req.proposalOnly;
  const nodeKeys = req.nodeKeys || [];
  if (action === 'archive') {
    if (!req.reason) bad.push('reason-missing');
    const tier = req.tier === undefined ? 'cold' : req.tier;
    if (!ARCHIVE_TIERS.includes(tier)) bad.push('tier-not-whitelisted:' + tier);
    const dest = req.destination === undefined ? ARCHIVE_DESTINATION : req.destination;
    if (dest !== ARCHIVE_DESTINATION) bad.push('destination-not-local-evidence:' + dest);
    if (!req.restoreRef) bad.push('restore-ref-missing');
    else if (req.restoreRef === req.archiveRef) bad.push('restore-ref-reuse');
    const retention = req.retentionDays === undefined ? 365 : req.retentionDays;
    if (!Number.isInteger(retention) || retention < RETENTION_MIN_DAYS) bad.push('retention-too-short:' + retention);
    if (req.shortenRetention) bad.push('shorten-retention-blocked');
    if (req.manifest) {
      const want = manifestFor(nodeKeys);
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
      else if (req.approvalLetterRef === req.archiveRef) bad.push('approval-letter-reuse');
    }
  }
  if (req.deleteOriginal || req.overwriteOriginal) bad.push('original-mutation-blocked');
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
  const { stateOf } = action === 'archive' ? deriveStates(req, bad) : { stateOf: () => null };
  if (action === 'archive') {
    for (const k of nodeKeys) if (byKey[k] && stateOf(k) !== 'completed')
      bad.push('not-completed-ineligible:' + k + ':' + stateOf(k));
  }
  const scope = new Set(nodeKeys.filter(k => byKey[k]));
  let internalDeps = 0, danglingDeps = 0;
  for (const k of scope) for (const d of byKey[k].deps) {
    if (scope.has(d)) internalDeps++; else danglingDeps++;
  }
  let dup = 0;
  const paramHash = sha(JSON.stringify({ action, seat, nodeKeys, tier: req.tier || 'cold',
    destination: req.destination || ARCHIVE_DESTINATION, retentionDays: req.retentionDays || 365 }));
  if (req.seenArchiveRef) {
    if (req.seenArchiveRef.ref === req.archiveRef && req.seenArchiveRef.paramHash !== paramHash) bad.push('archive-ref-reuse-diff-params');
    else if (req.seenArchiveRef.ref === req.archiveRef) dup = 1;
  }
  const queued = !!(req.night || req.offline);
  const valid = bad.length === 0;
  let rows = [], archiveNow = 0;
  if (valid && !queued && action !== 'summary' && !proposalOnly) {
    const fields = req.fields && req.fields.length ? req.fields : PAYLOAD_FIELDS;
    rows = nodeKeys.map(k => { const s = byKey[k];
      const full = { slipNo: s.slipNo, nodeKey: s.nodeKey, kind: s.kind, depth: s.depth,
        expectedReceipts: s.expectedReceipts, archiveState: 'archive-pending', fingerprint: s.fingerprint };
      return { sourceState: stateOf(k), tier: req.tier || 'cold', originalRetained: true,
        ...Object.fromEntries(fields.map(f => [f, full[f]])) }; });
    archiveNow = rows.length;
  }
  const counts = {};
  if (action === 'archive') for (const k of nodeKeys) if (byKey[k]) counts[stateOf(k)] = (counts[stateOf(k)] || 0) + 1;
  return { valid, bad, dup, queued: valid && queued ? 1 : 0, action, counts, rows, rowCount: rows.length,
    internalDeps, danglingDeps, manifest: manifestFor(nodeKeys),
    partialArchive: action === 'archive' && nodeKeys.length > 0 && nodeKeys.length < specs.length,
    archiveNow, proposalOnly, paramHash, originalRetained: true,
    dispatchUnlocked: 0, registeredByArchive: 0, archiveDone: false, archived: false, dispatched: 0,
    closed: false, nextBatchUnlocked: 0, ackProduced: false, deleted: false, executable: false };
}
function regAll(extra = {}) {
  return { registrations: slipSpecs().map(s => ({ nodeKey: s.nodeKey, slipNo: s.slipNo,
    antiDupCode: s.antiDupCode, fingerprint: s.fingerprint, registrar: REGISTRAR,
    rulerSeat: 'commander', letterRef: `REG-${s.nodeKey}` })), ...extra };
}
export function scenes() {
  const specs = archiveSpecs(), all = specs.map(s => s.nodeKey);
  const frontier = specs.filter(s => s.deps.length === 0).map(s => s.nodeKey);
  const base = { purpose: 'sim', seat: REGISTRAR, archiveRef: 'AR-1', reason: 'completed-retention',
    tier: 'cold', destination: ARCHIVE_DESTINATION, restoreRef: 'RESTORE-AR-1', retentionDays: 365,
    approver: 'commander', approval: 'approve', approvalLetterRef: 'CMD-ARCHIVE-1',
    ...regAll({ completed: all }) };
  const S = (name, r) => ({ name, valid: r.valid, bad: r.bad, dup: r.dup, queued: r.queued, counts: r.counts,
    rowCount: r.rowCount, rows: r.rows, internalDeps: r.internalDeps, danglingDeps: r.danglingDeps,
    manifest: r.manifest, partialArchive: r.partialArchive, archiveNow: r.archiveNow,
    dispatchUnlocked: r.dispatchUnlocked, closed: r.closed, dispatched: r.dispatched });
  const drift = regAll({ completed: all });
  drift.registrations = drift.registrations.map((r, i) => i === 2 ? { ...r, fingerprint: 'x' } : r);
  const first = registrationArchiveGate({ ...base, action: 'archive', nodeKeys: all });
  const man = manifestFor(all);
  return [
    S('archive-all-completed', first),
    S('archive-warm-tier', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: all, tier: 'warm' })),
    S('archive-manifest-pinned', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: all, manifest: man })),
    S('archive-retention-min', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: all, retentionDays: 30 })),
    S('archive-partial-frontier', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: frontier })),
    S('archive-partial-three', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: all.slice(0, 3) })),
    S('proposal-only', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: all, proposalOnly: true,
      approver: undefined, approval: undefined, approvalLetterRef: undefined })),
    S('summary-james', registrationArchiveGate({ purpose: 'sim', seat: 'james', archiveRef: 'AR-1', action: 'summary' })),
    S('summary-commander', registrationArchiveGate({ purpose: 'sim', seat: 'commander', archiveRef: 'AR-1', action: 'summary' })),
    S('field-subset', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: frontier, fields: ['slipNo', 'archiveState'] })),
    S('repeat-idempotent', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: all,
      seenArchiveRef: { ref: 'AR-1', paramHash: first.paramHash } })),
    S('night-queue', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: all, night: true })),
    S('offline-queue', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: all, offline: true })),
    S('archive-registered-not-completed-blocked', registrationArchiveGate({ ...base, ...regAll({ completed: [] }), action: 'archive', nodeKeys: all })),
    S('archive-unregistered-blocked', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: all, registrations: [], completed: [] })),
    S('archive-partial-completed-blocked', registrationArchiveGate({ ...base, ...regAll({ completed: frontier }), action: 'archive', nodeKeys: all })),
    S('archive-single-not-completed-blocked', registrationArchiveGate({ ...base, ...regAll({ completed: all.slice(1) }), action: 'archive', nodeKeys: [all[0]] })),
    S('tier-hot-blocked', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: all, tier: 'hot' })),
    S('tier-unknown-blocked', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: all, tier: 'deep' })),
    S('destination-external-blocked', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: all, destination: 'external-cloud' })),
    S('restore-ref-missing', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: all, restoreRef: undefined })),
    S('restore-ref-reuse', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: all, restoreRef: 'AR-1' })),
    S('retention-too-short', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: all, retentionDays: 29 })),
    S('retention-fraction', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: all, retentionDays: 30.5 })),
    S('shorten-retention-blocked', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: all, shortenRetention: true })),
    S('manifest-rowcount-drift', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: all, manifest: { ...man, rowCount: 13 } })),
    S('manifest-expected-drift', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: all, manifest: { ...man, expectedReceipts: 847 } })),
    S('manifest-checksum-drift', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: all, manifest: { ...man, checksum: 'x' } })),
    S('registrar-true-archive-no-approval', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: all,
      approver: undefined, approval: undefined, approvalLetterRef: undefined })),
    S('self-approve-blocked', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: all, approver: REGISTRAR })),
    S('conditional-approval-blocked', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: all, approvalConditional: true })),
    S('approval-rejected-blocked', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: all, approval: 'reject' })),
    S('approval-letter-reuse', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: all, approvalLetterRef: 'AR-1' })),
    S('approval-letter-missing', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: all, approvalLetterRef: undefined })),
    S('reason-missing', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: all, reason: undefined })),
    S('delete-original-blocked', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: all, deleteOriginal: true })),
    S('overwrite-original-blocked', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: all, overwriteOriginal: true })),
    S('james-detail-blocked', registrationArchiveGate({ ...base, seat: 'james', action: 'archive', nodeKeys: all })),
    S('public-blocked', registrationArchiveGate({ purpose: 'sim', seat: 'public', archiveRef: 'AR-1', action: 'summary' })),
    S('unknown-seat-blocked', registrationArchiveGate({ purpose: 'sim', seat: 'nobody', archiveRef: 'AR-1', action: 'summary' })),
    S('purpose-missing', registrationArchiveGate({ seat: REGISTRAR, archiveRef: 'AR-1', action: 'summary' })),
    S('archive-ref-missing', registrationArchiveGate({ purpose: 'sim', seat: REGISTRAR, action: 'summary' })),
    S('action-invalid', registrationArchiveGate({ ...base, action: 'store', nodeKeys: all })),
    S('node-keys-missing', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: [] })),
    S('node-keys-over-limit', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: [...all, all[0]] })),
    S('unknown-slip', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: ['nope'] })),
    S('duplicate-slip', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: [frontier[0], frontier[0]] })),
    S('summary-with-slips', registrationArchiveGate({ purpose: 'sim', seat: 'commander', archiveRef: 'AR-1',
      action: 'summary', nodeKeys: frontier })),
    S('rate-11', registrationArchiveGate({ purpose: 'sim', seat: 'commander', archiveRef: 'AR-1',
      action: 'summary', ratePerMinute: 11 })),
    S('antidup-field-blocked', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: frontier,
      fields: ['slipNo', 'antiDupCode'] })),
    S('evidence-field-blocked', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: frontier, fields: ['evidence'] })),
    S('letterref-field-blocked', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: frontier, fields: ['letterRef'] })),
    S('ref-reuse-diff-params', registrationArchiveGate({ ...base, action: 'archive', nodeKeys: frontier,
      seenArchiveRef: { ref: 'AR-1', paramHash: first.paramHash } })),
    S('upstream-drift', registrationArchiveGate({ ...base, ...drift, action: 'archive', nodeKeys: all })),
    S('ack-claim-blocked', registrationArchiveGate({ purpose: 'sim', seat: 'commander', archiveRef: 'AR-1',
      action: 'summary', claimAck: true })),
    S('archived-claim-blocked', registrationArchiveGate({ purpose: 'sim', seat: 'commander', archiveRef: 'AR-1',
      action: 'summary', claimArchived: true })),
    S('deleted-claim-blocked', registrationArchiveGate({ purpose: 'sim', seat: 'commander', archiveRef: 'AR-1',
      action: 'summary', claimDeleted: true })),
    S('worm-claim-blocked', registrationArchiveGate({ purpose: 'sim', seat: 'commander', archiveRef: 'AR-1',
      action: 'summary', claimWorm: true })),
    S('closed-claim-blocked', registrationArchiveGate({ purpose: 'sim', seat: 'commander', archiveRef: 'AR-1',
      action: 'summary', claimClosed: true })),
    S('credential-key-blocked', registrationArchiveGate({ purpose: 'sim', seat: 'commander', archiveRef: 'AR-1',
      action: 'summary', credential: 'x' })),
  ];
}
export function buildPackage() {
  const specs = archiveSpecs(), sc = scenes();
  const totalFingerprint = sha(specs.map(s => s.fingerprint).join('|'));
  return {
    package: 'sansuo-receipt-dispatch-registration-archive-precondition',
    date: '2026-12-23', organ: 'collection+bus', operator: REGISTRAR,
    criteria: CRITERIA, batchMax: BATCH_MAX, rateMax: RATE_MAX, retentionMinDays: RETENTION_MIN_DAYS,
    archiveTiers: ARCHIVE_TIERS, archiveDestination: ARCHIVE_DESTINATION, payloadFields: PAYLOAD_FIELDS,
    specs, specCount: specs.length, fieldsPerSpec: Object.keys(specs[0]).length,
    dependencyEdges: specs.reduce((a, s) => a + s.deps.length, 0),
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 65, ledgerNote: '台账65封为逐层载荷子集，不与782混计（提案待裁）',
    manifest: manifestFor(specs.map(s => s.nodeKey)),
    totalFingerprint, scenes: sc,
    trueState: { registered: 0, archived: 0, dispatched: 0, counted: 0, closed: false, nextBatchUnlocked: 0,
      threeLocksComplete: '0/17', registration: '0/83', captureAllowed: false, inLake: false,
      supplied: false, charging: false, price: null },
    boundary: { registered: false, archived: false, dispatched: false, accepted: false, closed: false,
      cardShown: false, deleted: false, executed: false, ruling: null, pending_unique_total: null },
    judgment: 'dispatch-registration-archive-precondition-awaiting-completions',
  };
}
export function validate(p = buildPackage()) {
  const bad = [];
  if (p.specCount !== 14) bad.push('spec-count');
  if (p.expectedReceipts !== 782) bad.push('expected-782');
  if (p.dependencyEdges !== 16) bad.push('dependency-edges-16');
  if (new Set(p.specs.map(s => s.fingerprint)).size !== 14) bad.push('fingerprint-unique');
  if (new Set(p.specs.map(s => s.slipNo)).size !== 14) bad.push('slipno-unique');
  if (p.specs.some(s => s.fingerprint === s.queryFingerprint)) bad.push('archive-fingerprint-fresh');
  if (p.manifest.rowCount !== 14 || p.manifest.expectedReceipts !== 782) bad.push('manifest-14-782');
  const sc = Object.fromEntries(p.scenes.map(s => [s.name, s]));
  const allS = sc['archive-all-completed'];
  if (!allS.valid || allS.archiveNow !== 14 || allS.counts.completed !== 14) bad.push('archive-all-completed14');
  if (allS.closed !== false || allS.dispatched !== 0 || allS.dispatchUnlocked !== 0) bad.push('archive-not-closed-not-unlocked');
  if (allS.partialArchive !== false || sc['archive-partial-three'].partialArchive !== true) bad.push('partial-marked');
  if (allS.internalDeps !== 16 || allS.danglingDeps !== 0) bad.push('internal-deps-16');
  if (allS.rows.some(r => r.archiveState !== 'archive-pending' || r.originalRetained !== true || r.sourceState !== 'completed')) bad.push('archive-pending-original-retained');
  if (Object.keys(allS.rows[0]).length !== 10 || 'antiDupCode' in allS.rows[0] || 'letterRef' in allS.rows[0]) bad.push('whitelist-7-plus-meta');
  if (sc['archive-registered-not-completed-blocked'].bad.filter(b => b.startsWith('not-completed-ineligible:')).length !== 14) bad.push('ineligible-14-named');
  if (sc['archive-partial-completed-blocked'].bad.filter(b => b.startsWith('not-completed-ineligible:')).length !== 12) bad.push('ineligible-12-named');
  if (!sc['proposal-only'].valid || sc['proposal-only'].archiveNow !== 0) bad.push('proposal-not-archived');
  if (sc['summary-james'].valid !== true || sc['summary-james'].rowCount !== 0) bad.push('james-summary-only');
  if (sc['repeat-idempotent'].dup !== 1) bad.push('idempotent');
  if (sc['night-queue'].queued !== 1 || sc['night-queue'].rowCount !== 0) bad.push('night-queue');
  for (const n of ['archive-registered-not-completed-blocked','archive-unregistered-blocked',
    'archive-partial-completed-blocked','archive-single-not-completed-blocked','tier-hot-blocked',
    'tier-unknown-blocked','destination-external-blocked','restore-ref-missing','restore-ref-reuse',
    'retention-too-short','retention-fraction','shorten-retention-blocked','manifest-rowcount-drift',
    'manifest-expected-drift','manifest-checksum-drift','registrar-true-archive-no-approval',
    'self-approve-blocked','conditional-approval-blocked','approval-rejected-blocked','approval-letter-reuse',
    'approval-letter-missing','reason-missing','delete-original-blocked','overwrite-original-blocked',
    'james-detail-blocked','public-blocked','unknown-seat-blocked','purpose-missing','archive-ref-missing',
    'action-invalid','node-keys-missing','node-keys-over-limit','unknown-slip','duplicate-slip',
    'summary-with-slips','rate-11','antidup-field-blocked','evidence-field-blocked','letterref-field-blocked',
    'ref-reuse-diff-params','upstream-drift','ack-claim-blocked','archived-claim-blocked','deleted-claim-blocked',
    'worm-claim-blocked','closed-claim-blocked','credential-key-blocked'])
    if (sc[n].valid) bad.push('should-block:' + n);
  return { valid: bad.length === 0, bad };
}
export function renderPage(p = buildPackage()) {
  return `# 采集派单登记归档前置包（2026-12-23，未发送）\n\n14单登记归档规格、预期782封（不与台账65混计）、只归completed、归档层${ARCHIVE_TIERS.join('/')}、目的地${ARCHIVE_DESTINATION}、清单钉版、原件保留、恢复路径必填、留存>=${RETENTION_MIN_DAYS}天、限速${RATE_MAX}提案。真登记0、真归档0、真派发0、完整三锁0/17、登记0/83。归档齐≠已归档≠已登记≠已销账≠已删除。待指挥官验收，不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--archive')) { console.error('拒绝：前置包不真归档'); process.exit(2); }
  const p = buildPackage(), v = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-registration-archive-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-registration-archive-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ specCount: p.specCount, expectedReceipts: p.expectedReceipts,
    totalFingerprint: p.totalFingerprint, manifest: p.manifest, scenes: p.scenes.length, valid: v.valid, bad: v.bad }, null, 2));
  if (!v.valid) process.exit(1);
}
