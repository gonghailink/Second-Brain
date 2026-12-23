// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 真调用上游登记归档 archiveSpecs/manifestFor（14单/预期782封）+ 派单登记 registerGate + 登记查询 registrationQueryGate 派生状态；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费不删除不真恢复
// ③输出: 采集派单登记恢复前置包——14单登记恢复面（谁提谁批、提议算不算已恢复、只从已归档恢复未归档怎样挡、源层与恢复目的地白名单、清单钉版与完整性校验、归档过期、依赖闭合、覆盖活登记挡、归档件保留不删、缺单部分恢复、原因必填、载荷白名单、限额限速、幂等、夜里离线挂队、ack与宣称）
// ④唯一操作人: liudi-s3（登记席提案）；不自销账不自验收，待指挥官验收；C波三路与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真登记0、真恢复0、真派发0、完整三锁0/17、登记0/83如实标，恢复齐≠已恢复≠已登记≠已派发≠已销账≠下批解锁≠已删除
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { slipSpecs, registerGate, CHANNEL } from './sansuo-receipt-dispatch-slip-registration-precondition-core.mjs';
import { registrationQueryGate } from './sansuo-receipt-dispatch-registration-query-precondition-core.mjs';
import { archiveSpecs, manifestFor, ARCHIVE_TIERS } from './sansuo-receipt-dispatch-registration-archive-precondition-core.mjs';
import { REGISTRAR } from './sansuo-receipt-delivery-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = (s, n = 12) => createHash('sha256').update(s).digest('hex').slice(0, n);
export const BATCH_MAX = 14;
export const RATE_MAX = 10;
export const SOURCE_TIERS = ARCHIVE_TIERS;
export const RECOVERY_DESTINATION = 'local-evidence-recovery';
export const PAYLOAD_FIELDS = ['slipNo', 'nodeKey', 'kind', 'depth', 'expectedReceipts', 'recoveryState', 'fingerprint'];
export const CRITERIA = [
  'proposer-approver-seats', 'proposal-not-recovered', 'archived-only-eligibility',
  'source-tier-whitelist', 'destination-recovery-namespace-only',
  'manifest-pinned-integrity-verified', 'archive-not-expired',
  'dependency-closure-or-deps-live', 'no-overwrite-live-or-archive',
  'archive-retained-after-recovery', 'missing-slip-partial-recovery-marked',
  'payload-whitelist-batch-rate-idempotent-night-queue',
];
export function recoverySpecs() {
  return archiveSpecs().map(s => {
    const base = { slipNo: s.slipNo, nodeKey: s.nodeKey, kind: s.kind,
      deps: s.deps, depth: s.depth, expectedReceipts: s.expectedReceipts, registrar: REGISTRAR,
      rulerSeat: 'commander', channel: CHANNEL, archiveFingerprint: s.fingerprint,
      queryFingerprint: s.queryFingerprint };
    base.fingerprint = sha(JSON.stringify({ ...base, face: 'registration-recovery' }));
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
function deriveStates(req, bad) {
  const registrations = req.registrations || [], completed = req.completed || [];
  const reg = registerGate({ purpose: req.purpose || 'sim', seat: REGISTRAR, registrations, completed });
  if (!reg.valid) bad.push('upstream-registration-invalid:' + reg.bad.join(','));
  const q = registrationQueryGate({ purpose: req.purpose || 'sim', seat: REGISTRAR,
    queryRef: 'Q-RECOVERY-1', type: 'summary', registrations, completed });
  if (!q.valid) bad.push('upstream-query-invalid:' + q.bad.join(','));
}
export function registrationRecoveryGate(req = {}) {
  const specs = recoverySpecs(), byKey = Object.fromEntries(specs.map(s => [s.nodeKey, s]));
  const bad = [];
  if (scanForbidden(req).length) bad.push('forbidden-key');
  if (req.claimClosed || req.claimRecovered || req.claimRestored || req.claimDispatched || req.claimSupplied || req.claimAck || req.claimNextBatchUnlocked || req.claimDeleted || req.claimRegistered || req.claimArchived) bad.push('false-claim');
  if (!req.purpose) bad.push('purpose-missing');
  if (!req.recoveryRef) bad.push('recovery-ref-missing');
  const action = req.action || 'recover';
  if (!['recover', 'summary'].includes(action)) bad.push('action-invalid:' + action);
  const seat = req.seat;
  if (seat === 'james') { if (action !== 'summary') bad.push('james-detail-blocked'); }
  else if (![REGISTRAR, 'commander'].includes(seat)) bad.push('seat-blocked:' + seat);
  const proposalOnly = !!req.proposalOnly;
  const nodeKeys = req.nodeKeys || [];
  const archivedKeys = req.archivedKeys || [];
  const liveKeys = req.liveKeys || [];
  if (action === 'recover') {
    if (!req.reason) bad.push('reason-missing');
    if (!req.archiveRef) bad.push('archive-ref-missing');
    else if (req.archiveRef === req.recoveryRef) bad.push('archive-ref-reuse');
    const tier = req.sourceTier === undefined ? 'cold' : req.sourceTier;
    if (!SOURCE_TIERS.includes(tier)) bad.push('source-tier-not-whitelisted:' + tier);
    const dest = req.destination === undefined ? RECOVERY_DESTINATION : req.destination;
    if (dest !== RECOVERY_DESTINATION) bad.push('destination-not-recovery-namespace:' + dest);
    if (req.integrityVerified !== true) bad.push('integrity-not-verified');
    const retention = req.retentionDays === undefined ? 365 : req.retentionDays;
    const age = req.archiveAgeDays === undefined ? 0 : req.archiveAgeDays;
    if (!Number.isInteger(retention) || retention < 1) bad.push('retention-invalid:' + retention);
    if (!Number.isInteger(age) || age < 0) bad.push('archive-age-invalid:' + age);
    else if (Number.isInteger(retention) && age > retention) bad.push('archive-expired:' + age + '>' + retention);
    if (req.manifest) {
      const want = manifestFor(nodeKeys);
      if (req.manifest.rowCount !== want.rowCount) bad.push('manifest-rowcount-drift');
      if (req.manifest.expectedReceipts !== want.expectedReceipts) bad.push('manifest-expected-drift');
      if (req.manifest.checksum !== want.checksum) bad.push('manifest-checksum-drift');
    }
    for (const k of archivedKeys) if (!byKey[k]) bad.push('unknown-archived-slip:' + k);
    for (const k of liveKeys) if (!byKey[k]) bad.push('unknown-live-slip:' + k);
    if (!proposalOnly) {
      if (req.approver !== 'commander') bad.push('approver-not-commander:' + req.approver);
      if (req.approver && req.approver === seat && seat !== 'commander') bad.push('self-approve-blocked');
      if (req.approval !== 'approve') bad.push('approval-not-approve:' + req.approval);
      if (req.approvalConditional) bad.push('approval-conditional-blocked');
      if (!req.approvalLetterRef) bad.push('approval-letter-missing');
      else if (req.approvalLetterRef === req.recoveryRef) bad.push('approval-letter-reuse');
    }
  }
  if (req.deleteArchive || req.overwriteArchive || req.deleteOriginal) bad.push('archive-mutation-blocked');
  if (req.overwriteLive) bad.push('overwrite-live-blocked');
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
  if (action === 'recover') deriveStates(req, bad);
  const archivedSet = new Set(archivedKeys), liveSet = new Set(liveKeys);
  if (action === 'recover') {
    for (const k of nodeKeys) if (byKey[k] && !archivedSet.has(k))
      bad.push('not-archived-ineligible:' + k);
    for (const k of nodeKeys) if (byKey[k] && liveSet.has(k) && !req.keepLiveDeclared)
      bad.push('live-conflict-undeclared:' + k);
  }
  const scope = new Set(nodeKeys.filter(k => byKey[k]));
  let internalDeps = 0, danglingDeps = 0;
  for (const k of scope) for (const d of byKey[k].deps) {
    if (scope.has(d)) internalDeps++; else danglingDeps++;
  }
  if (action === 'recover' && danglingDeps > 0 && !req.depsAlreadyLive)
    bad.push('dependency-not-closed:dangling-' + danglingDeps);
  let dup = 0;
  const paramHash = sha(JSON.stringify({ action, seat, nodeKeys, sourceTier: req.sourceTier || 'cold',
    destination: req.destination || RECOVERY_DESTINATION, archiveRef: req.archiveRef || null }));
  if (req.seenRecoveryRef) {
    if (req.seenRecoveryRef.ref === req.recoveryRef && req.seenRecoveryRef.paramHash !== paramHash) bad.push('recovery-ref-reuse-diff-params');
    else if (req.seenRecoveryRef.ref === req.recoveryRef) dup = 1;
  }
  const queued = !!(req.night || req.offline);
  const valid = bad.length === 0;
  let rows = [], recoverNow = 0;
  if (valid && !queued && action !== 'summary' && !proposalOnly) {
    const fields = req.fields && req.fields.length ? req.fields : PAYLOAD_FIELDS;
    rows = nodeKeys.map(k => { const s = byKey[k];
      const full = { slipNo: s.slipNo, nodeKey: s.nodeKey, kind: s.kind, depth: s.depth,
        expectedReceipts: s.expectedReceipts, recoveryState: 'recovery-pending', fingerprint: s.fingerprint };
      return { sourceState: 'archived', sourceTier: req.sourceTier || 'cold', archiveRetained: true,
        ...Object.fromEntries(fields.map(f => [f, full[f]])) }; });
    recoverNow = rows.length;
  }
  return { valid, bad, dup, queued: valid && queued ? 1 : 0, action, rows, rowCount: rows.length,
    internalDeps, danglingDeps, manifest: manifestFor(nodeKeys),
    partialRecovery: action === 'recover' && nodeKeys.length > 0 && nodeKeys.length < specs.length,
    recoverNow, proposalOnly, paramHash, archiveRetained: true,
    dispatchUnlocked: 0, registeredByRecovery: 0, recoveryDone: false, recovered: false, dispatched: 0,
    closed: false, nextBatchUnlocked: 0, ackProduced: false, deleted: false, executable: false };
}
function regAll(extra = {}) {
  return { registrations: slipSpecs().map(s => ({ nodeKey: s.nodeKey, slipNo: s.slipNo,
    antiDupCode: s.antiDupCode, fingerprint: s.fingerprint, registrar: REGISTRAR,
    rulerSeat: 'commander', letterRef: `REG-${s.nodeKey}` })), ...extra };
}
export function scenes() {
  const specs = recoverySpecs(), all = specs.map(s => s.nodeKey);
  const frontier = specs.filter(s => s.deps.length === 0).map(s => s.nodeKey);
  const base = { purpose: 'sim', seat: REGISTRAR, recoveryRef: 'REC-1', reason: 'archive-restore-drill',
    archiveRef: 'AR-1', sourceTier: 'cold', destination: RECOVERY_DESTINATION, integrityVerified: true,
    archiveAgeDays: 10, retentionDays: 365, archivedKeys: all,
    approver: 'commander', approval: 'approve', approvalLetterRef: 'CMD-RECOVERY-1',
    ...regAll({ completed: all }) };
  const S = (name, r) => ({ name, valid: r.valid, bad: r.bad, dup: r.dup, queued: r.queued,
    rowCount: r.rowCount, rows: r.rows, internalDeps: r.internalDeps, danglingDeps: r.danglingDeps,
    manifest: r.manifest, partialRecovery: r.partialRecovery, recoverNow: r.recoverNow,
    dispatchUnlocked: r.dispatchUnlocked, closed: r.closed, dispatched: r.dispatched });
  const drift = regAll({ completed: all });
  drift.registrations = drift.registrations.map((r, i) => i === 2 ? { ...r, fingerprint: 'x' } : r);
  const first = registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all });
  const man = manifestFor(all);
  return [
    S('recover-all-archived', first),
    S('recover-warm-source', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all, sourceTier: 'warm' })),
    S('recover-manifest-pinned', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all, manifest: man })),
    S('recover-age-at-retention', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all, archiveAgeDays: 365 })),
    S('recover-partial-frontier', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: frontier })),
    S('recover-partial-three-deps-live', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all.slice(0, 3), depsAlreadyLive: true })),
    S('recover-live-keep-declared', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: frontier, liveKeys: frontier, keepLiveDeclared: true })),
    S('proposal-only', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all, proposalOnly: true,
      approver: undefined, approval: undefined, approvalLetterRef: undefined })),
    S('summary-james', registrationRecoveryGate({ purpose: 'sim', seat: 'james', recoveryRef: 'REC-1', action: 'summary' })),
    S('summary-commander', registrationRecoveryGate({ purpose: 'sim', seat: 'commander', recoveryRef: 'REC-1', action: 'summary' })),
    S('field-subset', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: frontier, fields: ['slipNo', 'recoveryState'] })),
    S('repeat-idempotent', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all,
      seenRecoveryRef: { ref: 'REC-1', paramHash: first.paramHash } })),
    S('night-queue', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all, night: true })),
    S('offline-queue', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all, offline: true })),
    S('recover-none-archived-blocked', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all, archivedKeys: [] })),
    S('recover-partial-archived-blocked', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all, archivedKeys: frontier })),
    S('recover-single-not-archived-blocked', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: [all[0]], archivedKeys: all.slice(1) })),
    S('source-tier-hot-blocked', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all, sourceTier: 'hot' })),
    S('source-tier-unknown-blocked', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all, sourceTier: 'deep' })),
    S('destination-live-namespace-blocked', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all, destination: 'local-evidence' })),
    S('destination-external-blocked', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all, destination: 'external-cloud' })),
    S('integrity-not-verified', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all, integrityVerified: false })),
    S('integrity-missing', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all, integrityVerified: undefined })),
    S('archive-expired-blocked', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all, archiveAgeDays: 366 })),
    S('archive-age-fraction', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all, archiveAgeDays: 10.5 })),
    S('archive-age-negative', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all, archiveAgeDays: -1 })),
    S('manifest-rowcount-drift', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all, manifest: { ...man, rowCount: 13 } })),
    S('manifest-expected-drift', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all, manifest: { ...man, expectedReceipts: 847 } })),
    S('manifest-checksum-drift', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all, manifest: { ...man, checksum: 'x' } })),
    S('dependency-not-closed-blocked', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: ['delivery'] })),
    S('live-conflict-undeclared-blocked', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: frontier, liveKeys: frontier })),
    S('overwrite-live-blocked', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all, overwriteLive: true })),
    S('delete-archive-blocked', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all, deleteArchive: true })),
    S('overwrite-archive-blocked', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all, overwriteArchive: true })),
    S('archive-ref-missing', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all, archiveRef: undefined })),
    S('archive-ref-reuse', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all, archiveRef: 'REC-1' })),
    S('registrar-true-recovery-no-approval', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all,
      approver: undefined, approval: undefined, approvalLetterRef: undefined })),
    S('self-approve-blocked', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all, approver: REGISTRAR })),
    S('conditional-approval-blocked', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all, approvalConditional: true })),
    S('approval-rejected-blocked', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all, approval: 'reject' })),
    S('approval-letter-reuse', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all, approvalLetterRef: 'REC-1' })),
    S('approval-letter-missing', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all, approvalLetterRef: undefined })),
    S('reason-missing', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: all, reason: undefined })),
    S('james-detail-blocked', registrationRecoveryGate({ ...base, seat: 'james', action: 'recover', nodeKeys: all })),
    S('public-blocked', registrationRecoveryGate({ purpose: 'sim', seat: 'public', recoveryRef: 'REC-1', action: 'summary' })),
    S('unknown-seat-blocked', registrationRecoveryGate({ purpose: 'sim', seat: 'nobody', recoveryRef: 'REC-1', action: 'summary' })),
    S('purpose-missing', registrationRecoveryGate({ seat: REGISTRAR, recoveryRef: 'REC-1', action: 'summary' })),
    S('recovery-ref-missing', registrationRecoveryGate({ purpose: 'sim', seat: REGISTRAR, action: 'summary' })),
    S('action-invalid', registrationRecoveryGate({ ...base, action: 'restore-now', nodeKeys: all })),
    S('node-keys-missing', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: [] })),
    S('node-keys-over-limit', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: [...all, all[0]] })),
    S('unknown-slip', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: ['nope'] })),
    S('unknown-archived-slip', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: frontier, archivedKeys: [...frontier, 'nope'] })),
    S('duplicate-slip', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: [frontier[0], frontier[0]] })),
    S('summary-with-slips', registrationRecoveryGate({ purpose: 'sim', seat: 'commander', recoveryRef: 'REC-1',
      action: 'summary', nodeKeys: frontier })),
    S('rate-11', registrationRecoveryGate({ purpose: 'sim', seat: 'commander', recoveryRef: 'REC-1',
      action: 'summary', ratePerMinute: 11 })),
    S('antidup-field-blocked', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: frontier,
      fields: ['slipNo', 'antiDupCode'] })),
    S('evidence-field-blocked', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: frontier, fields: ['evidence'] })),
    S('letterref-field-blocked', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: frontier, fields: ['letterRef'] })),
    S('ref-reuse-diff-params', registrationRecoveryGate({ ...base, action: 'recover', nodeKeys: frontier,
      seenRecoveryRef: { ref: 'REC-1', paramHash: first.paramHash } })),
    S('upstream-drift', registrationRecoveryGate({ ...base, ...drift, action: 'recover', nodeKeys: all })),
    S('ack-claim-blocked', registrationRecoveryGate({ purpose: 'sim', seat: 'commander', recoveryRef: 'REC-1',
      action: 'summary', claimAck: true })),
    S('recovered-claim-blocked', registrationRecoveryGate({ purpose: 'sim', seat: 'commander', recoveryRef: 'REC-1',
      action: 'summary', claimRecovered: true })),
    S('deleted-claim-blocked', registrationRecoveryGate({ purpose: 'sim', seat: 'commander', recoveryRef: 'REC-1',
      action: 'summary', claimDeleted: true })),
    S('closed-claim-blocked', registrationRecoveryGate({ purpose: 'sim', seat: 'commander', recoveryRef: 'REC-1',
      action: 'summary', claimClosed: true })),
    S('credential-key-blocked', registrationRecoveryGate({ purpose: 'sim', seat: 'commander', recoveryRef: 'REC-1',
      action: 'summary', credential: 'x' })),
  ];
}
export function buildPackage() {
  const specs = recoverySpecs(), sc = scenes();
  const totalFingerprint = sha(specs.map(s => s.fingerprint).join('|'));
  return {
    package: 'sansuo-receipt-dispatch-registration-recovery-precondition',
    date: '2026-12-23', organ: 'collection+bus', operator: REGISTRAR,
    criteria: CRITERIA, batchMax: BATCH_MAX, rateMax: RATE_MAX,
    sourceTiers: SOURCE_TIERS, recoveryDestination: RECOVERY_DESTINATION, payloadFields: PAYLOAD_FIELDS,
    specs, specCount: specs.length, fieldsPerSpec: Object.keys(specs[0]).length,
    dependencyEdges: specs.reduce((a, s) => a + s.deps.length, 0),
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 65, ledgerNote: '台账65封为逐层载荷子集，不与782混计（提案待裁）',
    manifest: manifestFor(specs.map(s => s.nodeKey)),
    totalFingerprint, scenes: sc,
    trueState: { registered: 0, recovered: 0, dispatched: 0, counted: 0, closed: false, nextBatchUnlocked: 0,
      threeLocksComplete: '0/17', registration: '0/83', captureAllowed: false, inLake: false,
      supplied: false, charging: false, price: null },
    boundary: { registered: false, recovered: false, dispatched: false, accepted: false, closed: false,
      cardShown: false, deleted: false, executed: false, ruling: null, pending_unique_total: null },
    judgment: 'dispatch-registration-recovery-precondition-awaiting-completions',
  };
}
export function validate(p = buildPackage()) {
  const bad = [];
  if (p.specCount !== 14) bad.push('spec-count');
  if (p.expectedReceipts !== 782) bad.push('expected-782');
  if (p.dependencyEdges !== 16) bad.push('dependency-edges-16');
  if (new Set(p.specs.map(s => s.fingerprint)).size !== 14) bad.push('fingerprint-unique');
  if (new Set(p.specs.map(s => s.slipNo)).size !== 14) bad.push('slipno-unique');
  if (p.specs.some(s => s.fingerprint === s.archiveFingerprint)) bad.push('recovery-fingerprint-fresh');
  if (p.manifest.rowCount !== 14 || p.manifest.expectedReceipts !== 782) bad.push('manifest-14-782');
  const sc = Object.fromEntries(p.scenes.map(s => [s.name, s]));
  const allS = sc['recover-all-archived'];
  if (!allS.valid || allS.recoverNow !== 14) bad.push('recover-all-archived14');
  if (allS.closed !== false || allS.dispatched !== 0 || allS.dispatchUnlocked !== 0) bad.push('recovery-not-closed-not-unlocked');
  if (allS.partialRecovery !== false || sc['recover-partial-three-deps-live'].partialRecovery !== true) bad.push('partial-marked');
  if (allS.internalDeps !== 16 || allS.danglingDeps !== 0) bad.push('internal-deps-16');
  if (allS.rows.some(r => r.recoveryState !== 'recovery-pending' || r.archiveRetained !== true || r.sourceState !== 'archived')) bad.push('recovery-pending-archive-retained');
  if (Object.keys(allS.rows[0]).length !== 10 || 'antiDupCode' in allS.rows[0] || 'letterRef' in allS.rows[0]) bad.push('whitelist-7-plus-meta');
  if (sc['recover-none-archived-blocked'].bad.filter(b => b.startsWith('not-archived-ineligible:')).length !== 14) bad.push('ineligible-14-named');
  if (sc['recover-partial-archived-blocked'].bad.filter(b => b.startsWith('not-archived-ineligible:')).length !== 12) bad.push('ineligible-12-named');
  if (!sc['proposal-only'].valid || sc['proposal-only'].recoverNow !== 0) bad.push('proposal-not-recovered');
  if (sc['summary-james'].valid !== true || sc['summary-james'].rowCount !== 0) bad.push('james-summary-only');
  if (sc['repeat-idempotent'].dup !== 1) bad.push('idempotent');
  if (sc['night-queue'].queued !== 1 || sc['night-queue'].rowCount !== 0) bad.push('night-queue');
  for (const n of ['recover-none-archived-blocked','recover-partial-archived-blocked',
    'recover-single-not-archived-blocked','source-tier-hot-blocked','source-tier-unknown-blocked',
    'destination-live-namespace-blocked','destination-external-blocked','integrity-not-verified',
    'integrity-missing','archive-expired-blocked','archive-age-fraction','archive-age-negative',
    'manifest-rowcount-drift','manifest-expected-drift','manifest-checksum-drift',
    'dependency-not-closed-blocked','live-conflict-undeclared-blocked','overwrite-live-blocked',
    'delete-archive-blocked','overwrite-archive-blocked','archive-ref-missing','archive-ref-reuse',
    'registrar-true-recovery-no-approval','self-approve-blocked','conditional-approval-blocked',
    'approval-rejected-blocked','approval-letter-reuse','approval-letter-missing','reason-missing',
    'james-detail-blocked','public-blocked','unknown-seat-blocked','purpose-missing','recovery-ref-missing',
    'action-invalid','node-keys-missing','node-keys-over-limit','unknown-slip','unknown-archived-slip',
    'duplicate-slip','summary-with-slips','rate-11','antidup-field-blocked','evidence-field-blocked',
    'letterref-field-blocked','ref-reuse-diff-params','upstream-drift','ack-claim-blocked',
    'recovered-claim-blocked','deleted-claim-blocked','closed-claim-blocked','credential-key-blocked'])
    if (sc[n].valid) bad.push('should-block:' + n);
  return { valid: bad.length === 0, bad };
}
export function renderPage(p = buildPackage()) {
  return `# 采集派单登记恢复前置包（2026-12-23，未发送）\n\n14单登记恢复规格、预期782封（不与台账65混计）、只从已归档恢复、源层${SOURCE_TIERS.join('/')}、目的地${RECOVERY_DESTINATION}、清单钉版+完整性校验、归档未过期、依赖闭合、不覆盖活登记、归档件保留、限速${RATE_MAX}提案。真登记0、真恢复0、真派发0、完整三锁0/17、登记0/83。恢复齐≠已恢复≠已登记≠已销账≠已删除。待指挥官验收，不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--recover')) { console.error('拒绝：前置包不真恢复'); process.exit(2); }
  const p = buildPackage(), v = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-registration-recovery-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-registration-recovery-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ specCount: p.specCount, expectedReceipts: p.expectedReceipts,
    totalFingerprint: p.totalFingerprint, manifest: p.manifest, scenes: p.scenes.length, valid: v.valid, bad: v.bad }, null, 2));
  if (!v.valid) process.exit(1);
}
