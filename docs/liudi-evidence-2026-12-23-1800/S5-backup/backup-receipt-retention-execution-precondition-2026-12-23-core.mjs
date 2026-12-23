// 接口卡五栏：归件=器官backup｜功能=备份回执留存执行前置包(27封归档回执留存到期判定:预警/宽限/冻结/双批删除候选,只读本地)｜输入=真调用auditSpecs(回执审计前置)+archiveSpecs/RETENTION_DAYS(回执归档前置)+receiptStates(回执查询前置)+REGISTRAR｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不删除、不真登记、不覆盖、不解密、不碰凭证、不弹卡。
// 真缺口:归档只定保留期2555天提案与双批删除声明、审计只核流转留痕——留存执行面无实算:归档后
// 逐封怎样判未到期/预警/到期宽限/删除候选、谁能评估(登记席全量vs裁席本席vs公开)、冻结(hold)
// 怎样压过到期、延期怎样批、双批齐了是不是就能删(本包永不删)、未归档/席位不一致held封能不能进
// 留存执行、评估字段白名单防凭证混入、重复评估幂等、夜里/离线挂队、评估改不改状态,无一处实算;
// 同名件施工前文件0、开关账「回执留存执行」命中0。本包真调用上游auditSpecs派生规格、
// receiptStates派生逐封当前状态,不复制流转判定、不改上游本体。
// 诚实口径:留存评估≠已到期删除≠已删除≠已关闭≠四证齐(仍0/4);executable恒false;删除候选只是
// 候选,双批齐也不在本包删原件;公开一律挡;证据只记面名不记凭证值。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditSpecs } from './backup-receipt-audit-precondition-2026-12-23-core.mjs';
import { archiveSpecs, RETENTION_DAYS } from './backup-receipt-archive-precondition-2026-12-23-core.mjs';
import { receiptStates } from './backup-receipt-query-precondition-2026-12-23-core.mjs';
import { deliverySpecs } from './backup-receipt-delivery-precondition-2026-12-23-core.mjs';
import { confirmationSpecs, ACK_TYPE } from './backup-receipt-confirmation-precondition-2026-12-23-core.mjs';
import { ARRIVAL_CHANNEL } from './backup-receipt-arrival-precondition-2026-12-23-core.mjs';
import { receiptSpecs, REGISTRAR } from './backup-full-chain-receipt-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
export const RETENTION_SEATS = [REGISTRAR, 'commander', 'james']; // 提案:登记席全量评估,裁席只评本席,公开不评
export const WARN_WINDOW_DAYS = 90; // 提案:剩余<=90天进预警
export const GRACE_DAYS = 30; // 提案:到期后30天宽限,宽限内只预警不列删除候选
export const RETENTION_PHASES = ['active', 'warn', 'expired-grace', 'delete-candidate', 'held-frozen', 'not-archived'];
export const HOLD_REASONS = ['audit-open', 'dispute-open', 'seat-unruled', 'commander-order']; // 提案冻结因白名单
export const RETENTION_ITEM_FIELDS = ['id', 'ageDays', 'holdReason', 'extensionDays', 'commanderApproved', 'jamesApproved', 'archiveSpecHash']; // 提案,不带凭证与证据内容
export const MAX_RETENTION_ITEMS = 27; // 提案:单次评估上限27封
export const RETENTION_RATE_LIMIT_PER_SEAT = 10; // 提案:同席单批评估上限10次
export function retentionSpecs() {
  const arch = new Map(archiveSpecs().map(s => [s.id, s]));
  return auditSpecs().map(s => {
    const spec = {
      id: s.id, layer: s.layer, rulerSeat: s.rulerSeat, dispatchBatch: s.dispatchBatch,
      seatConsistent: s.seatConsistent, channel: ARRIVAL_CHANNEL,
      retentionDays: RETENTION_DAYS, warnWindowDays: WARN_WINDOW_DAYS, graceDays: GRACE_DAYS,
      retentionSeats: RETENTION_SEATS, retentionPhases: RETENTION_PHASES,
      holdReasons: HOLD_REASONS, retentionItemFields: RETENTION_ITEM_FIELDS,
      maxRetentionItems: MAX_RETENTION_ITEMS, rateLimitPerSeat: RETENTION_RATE_LIMIT_PER_SEAT,
      registrarFullEvaluate: true, rulerOwnOnly: true, publicDenied: true,
      purposeRequired: true, onlyArchivedEvaluated: true, holdOverridesExpiry: true,
      extensionRequiresCommanderApproval: true, deleteCandidateRequiresDualApproval: true,
      candidateNeverDeletesHere: true, evaluationReadOnlyNoStateChange: true,
      duplicateEvaluationIdempotent: true, nightQueueHeld: true, offlineQueueHeld: true,
      seatMismatchFrozenUntilRuled: !s.seatConsistent,
      auditSpecHash: s.specHash, archiveSpecHash: arch.get(s.id).specHash,
    };
    spec.specHash = sha(JSON.stringify({ ...spec, specHash: undefined })).slice(0, 12);
    return spec;
  });
}
export function validateRetentionSpec(spec) {
  const errs = [], want = retentionSpecs().find(s => s.id === spec?.id);
  if (!want) return [`unknown-receipt-${spec?.id}`];
  if (spec.retentionDays !== RETENTION_DAYS) errs.push(`${spec.id}:retention-drift`);
  if (spec.warnWindowDays !== WARN_WINDOW_DAYS || spec.graceDays !== GRACE_DAYS) errs.push(`${spec.id}:window-drift`);
  if (JSON.stringify(spec.retentionSeats) !== JSON.stringify(RETENTION_SEATS)) errs.push(`${spec.id}:seats-drift`);
  if (JSON.stringify(spec.retentionPhases) !== JSON.stringify(RETENTION_PHASES)) errs.push(`${spec.id}:phases-drift`);
  if (JSON.stringify(spec.holdReasons) !== JSON.stringify(HOLD_REASONS)) errs.push(`${spec.id}:hold-reasons-drift`);
  if (JSON.stringify(spec.retentionItemFields) !== JSON.stringify(RETENTION_ITEM_FIELDS)) errs.push(`${spec.id}:fields-drift`);
  if (spec.maxRetentionItems !== MAX_RETENTION_ITEMS || spec.rateLimitPerSeat !== RETENTION_RATE_LIMIT_PER_SEAT) errs.push(`${spec.id}:limit-drift`);
  if (spec.dispatchBatch !== want.dispatchBatch) errs.push(`${spec.id}:batch-mismatch`);
  if (!spec.registrarFullEvaluate || !spec.rulerOwnOnly || !spec.publicDenied || !spec.purposeRequired || !spec.onlyArchivedEvaluated || !spec.holdOverridesExpiry || !spec.extensionRequiresCommanderApproval || !spec.deleteCandidateRequiresDualApproval || !spec.candidateNeverDeletesHere || !spec.evaluationReadOnlyNoStateChange || !spec.duplicateEvaluationIdempotent || !spec.nightQueueHeld || !spec.offlineQueueHeld)
    errs.push(`${spec.id}:retention-clause-missing`);
  if (spec.seatMismatchFrozenUntilRuled !== want.seatMismatchFrozenUntilRuled) errs.push(`${spec.id}:seat-frozen-drift`);
  if (spec.auditSpecHash !== want.auditSpecHash) errs.push(`${spec.id}:audit-hash-drift`);
  if (spec.archiveSpecHash !== want.archiveSpecHash) errs.push(`${spec.id}:archive-hash-drift`);
  if (spec.specHash !== want.specHash) errs.push(`${spec.id}:spec-hash-drift`);
  for (const k of Object.keys(spec)) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('forbidden-key:' + k);
  if (spec.executable === true || spec.closed === true || spec.deleted === true || spec.evaluated === true) errs.push('claim-forbidden');
  return errs;
}
// 留存执行闸(干跑投影):逐件过评估层(席位∩用途∩限额∩retentionRef唯一∩只读声明∩夜里/离线挂队),
// 逐封对版(字段白名单/已知封/评估席可见/年龄整数/冻结因白名单/延期须指挥官批/指纹钉归档规格),
// 阶段由归档状态+年龄+冻结+延期派生;删除候选须过宽限且双批齐,候选永不在本包删除。
export function retentionGate({ evaluations = [], archives = [], returns = [], deliveries = [], acks = [], dispatchedIds = [], watermark = 0, seatRuled = false, night = false, offline = false } = {}) {
  const specs = retentionSpecs(), byId = new Map(specs.map(s => [s.id, s]));
  const { states, gate } = receiptStates({ archives, returns, deliveries, acks, dispatchedIds, watermark, seatRuled });
  const visible = (seat, s) => seat === REGISTRAR || seat === s.rulerSeat;
  const invalid = [], duplicates = [], queued = [], results = [], seenRef = new Map(), perSeat = {};
  for (const e of evaluations) {
    const items = Array.isArray(e?.items) ? e.items : null;
    const sig = JSON.stringify([e?.evaluatorSeat, items?.map(x => [x?.id, x?.ageDays, x?.holdReason ?? null, x?.extensionDays ?? 0]) ?? null]);
    if (e?.retentionRef && seenRef.has(e.retentionRef)) {
      if (seenRef.get(e.retentionRef) === sig) { duplicates.push({ retentionRef: e.retentionRef, why: 'duplicate-evaluation-idempotent' }); continue; }
      invalid.push({ retentionRef: e.retentionRef, why: 'retention-ref-reused-different-evaluation' }); continue;
    }
    const errs = [];
    for (const k of Object.keys(e ?? {})) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('credential-field');
    if (e?.mutate === true || e?.delete === true || e?.deleteOriginal === true || e?.overwrite === true || e?.close === true) errs.push('retention-must-be-readonly-no-delete');
    if (!RETENTION_SEATS.includes(e?.evaluatorSeat)) errs.push(e?.evaluatorSeat === 'public' ? 'public-retention-denied' : 'evaluator-seat-unknown');
    if (!e?.purpose || typeof e.purpose !== 'string' || e.purpose.length < 4) errs.push('purpose-required');
    if (!e?.retentionRef) errs.push('retention-ref-missing');
    if (!items) errs.push('items-missing');
    if (!errs.length) {
      perSeat[e.evaluatorSeat] = (perSeat[e.evaluatorSeat] ?? 0) + 1;
      if (perSeat[e.evaluatorSeat] > RETENTION_RATE_LIMIT_PER_SEAT) errs.push('rate-limit-exceeded');
    }
    if (!errs.length && items.length > MAX_RETENTION_ITEMS) errs.push('retention-items-over-limit');
    const rows = [];
    if (!errs.length) {
      const seenId = new Set();
      for (const x of items) {
        for (const k of Object.keys(x ?? {})) {
          if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('item-credential-field');
          else if (!RETENTION_ITEM_FIELDS.includes(k)) errs.push('item-field-not-whitelisted:' + k);
        }
        const s = byId.get(x?.id);
        if (!s) { errs.push('unknown-receipt:' + x?.id); continue; }
        if (seenId.has(x.id)) errs.push('duplicate-item:' + x.id);
        seenId.add(x.id);
        if (!visible(e.evaluatorSeat, s)) errs.push('cross-seat-item:' + x.id);
        if (!Number.isInteger(x.ageDays) || x.ageDays < 0) errs.push('age-days-invalid:' + x.id);
        if (x.holdReason != null && !HOLD_REASONS.includes(x.holdReason)) errs.push('hold-reason-invalid:' + x.id);
        const ext = x.extensionDays ?? 0;
        if (!Number.isInteger(ext) || ext < 0) errs.push('extension-days-invalid:' + x.id);
        else if (ext > 0 && x.commanderApproved !== true) errs.push('extension-requires-commander-approval:' + x.id);
        if (x.archiveSpecHash !== s.archiveSpecHash) errs.push('archive-hash-drift:' + x.id);
        if (errs.length) continue;
        const effectiveRetention = RETENTION_DAYS + ext;
        const remainingDays = effectiveRetention - x.ageDays;
        let phase;
        if (states[x.id] !== 'archived') phase = 'not-archived';
        else if (x.holdReason != null || (!s.seatConsistent && !seatRuled)) phase = 'held-frozen';
        else if (remainingDays > WARN_WINDOW_DAYS) phase = 'active';
        else if (remainingDays > 0) phase = 'warn';
        else if (x.ageDays < effectiveRetention + GRACE_DAYS) phase = 'expired-grace';
        else phase = (x.commanderApproved === true && x.jamesApproved === true) ? 'delete-candidate' : 'expired-grace';
        rows.push({ id: x.id, state: states[x.id], phase, ageDays: x.ageDays,
          effectiveRetentionDays: effectiveRetention, remainingDays,
          deleteCandidate: phase === 'delete-candidate', deleted: false });
      }
    }
    if (errs.length) { invalid.push({ retentionRef: e?.retentionRef ?? null, why: [...new Set(errs)].join('+') }); continue; }
    if (night || offline) { queued.push({ retentionRef: e.retentionRef, why: night ? 'night-queue-held' : 'offline-queue-held' }); continue; }
    seenRef.set(e.retentionRef, sig);
    results.push({ retentionRef: e.retentionRef, evaluatorSeat: e.evaluatorSeat, total: rows.length, rows,
      phases: Object.fromEntries(RETENTION_PHASES.map(p => [p, rows.filter(r => r.phase === p).length])),
      deleteCandidates: rows.filter(r => r.deleteCandidate).length, deleted: 0 });
  }
  return { evaluations: evaluations.length, results, invalid, duplicates, queued, states,
    counted: gate.counted, archived: gate.archived.length,
    fullChainCounted: gate.fullChainCounted, closed: false, deleted: false, executable: false };
}
const simDeliveries = (rows = deliverySpecs()) => rows.map((s, i) => ({
  id: s.id, letterRef: 'SIM-ONLY-arrival-' + s.id, deliveryRef: 'SIM-ONLY-delivery-' + s.id,
  channel: ARRIVAL_CHANNEL, senderSeat: s.rulerSeat, deliveredSeq: i + 1, attempt: 1,
  decision: 'approved', conditions: [], evidenceRef: 'SIM-ONLY-ref-' + s.id,
  evidenceKind: receiptSpecs()[deliverySpecs().findIndex(x => x.id === s.id)].evidenceKind,
  issuedDay: 0, confirmationSpecHash: s.confirmationSpecHash, simOnly: true,
}));
const simAcks = (rows = confirmationSpecs()) => rows.map((s, i) => ({
  id: s.id, letterRef: 'SIM-ONLY-arrival-' + s.id, ackRef: 'SIM-ONLY-ack-' + s.id,
  ackType: ACK_TYPE, confirmerSeat: REGISTRAR, ackSeq: 100 + i + 1,
  arrivalSpecHash: s.arrivalSpecHash, simOnly: true,
}));
const simArchive = (s, i, prev = 'GENESIS') => ({
  id: s.id, originalLetterRef: 'SIM-ONLY-arrival-' + s.id, archiveRef: 'SIM-ONLY-archive-' + s.id,
  archiveClass: 'counted-final', channel: ARRIVAL_CHANNEL, archiverSeat: REGISTRAR, archivedSeq: 300 + i + 1,
  prevArchiveHash: prev, retentionDays: RETENTION_DAYS, deleteRequiresDualApproval: true,
  returnSpecHash: archiveSpecs().find(x => x.id === s.id).returnSpecHash, simOnly: true,
});
const chainArchives = specs => {
  let tip = 'GENESIS';
  return specs.map((s, i) => { const a = simArchive(s, i, tip); tip = sha(tip + '|' + a.id + '|' + a.archiveRef).slice(0, 12); return a; });
};
export async function buildRetention() {
  const specs = retentionSpecs(), all = simDeliveries(), acks = simAcks(), allIds = specs.map(s => s.id);
  const full = { deliveries: all, acks, dispatchedIds: allIds, seatRuled: true, archives: chainArchives(specs) };
  const unruled = { deliveries: all, acks, dispatchedIds: allIds, archives: chainArchives(specs) };
  const item = (s, over = {}) => ({ id: s.id, ageDays: 0, archiveSpecHash: s.archiveSpecHash, ...over });
  const items = (rows, over = {}) => rows.map(s => item(s, typeof over === 'function' ? over(s) : over));
  const E = (seat, rows, over = {}) => ({
    retentionRef: 'SIM-ONLY-r1', evaluatorSeat: seat, purpose: 'SIM-ONLY-retention',
    items: rows, simOnly: true, ...over });
  const own = seat => specs.filter(s => seat === REGISTRAR || s.rulerSeat === seat);
  const R = (name, opts) => { const r = retentionGate(opts);
    return { name, counted: r.counted, archived: r.archived,
      results: r.results.map(x => ({ total: x.total, phases: x.phases, deleteCandidates: x.deleteCandidates, deleted: x.deleted })),
      invalid: r.invalid, duplicates: r.duplicates.length, queued: r.queued.length, full: r.fullChainCounted }; };
  const scenes = [
    R('no-evaluation', {}),
    R('not-archived-not-retention', { evaluations: [E(REGISTRAR, items(specs))] }),
    R('all-archived-active', { ...full, evaluations: [E(REGISTRAR, items(specs, { ageDays: 100 }))] }),
    R('warn-window', { ...full, evaluations: [E(REGISTRAR, items(specs, { ageDays: RETENTION_DAYS - 30 }))] }),
    R('expired-grace-no-dual', { ...full, evaluations: [E(REGISTRAR, items(specs, { ageDays: RETENTION_DAYS + 10 }))] }),
    R('past-grace-no-dual-still-grace', { ...full, evaluations: [E(REGISTRAR, items(specs, { ageDays: RETENTION_DAYS + GRACE_DAYS + 1 }))] }),
    R('past-grace-dual-candidate-not-deleted', { ...full, evaluations: [E(REGISTRAR, items(specs, { ageDays: RETENTION_DAYS + GRACE_DAYS + 1, commanderApproved: true, jamesApproved: true }))] }),
    R('commander-own-only', { ...full, evaluations: [E('commander', items(own('commander'), { ageDays: 100 }))] }),
    R('james-own-only', { ...full, evaluations: [E('james', items(own('james'), { ageDays: 100 }))] }),
    R('hold-overrides-expiry', { ...full, evaluations: [E(REGISTRAR, items(specs.slice(0, 3), { ageDays: RETENTION_DAYS + 999, holdReason: 'audit-open', commanderApproved: true, jamesApproved: true }))] }),
    R('seat-mismatch-frozen-unruled', { ...unruled, evaluations: [E(REGISTRAR, items(specs, { ageDays: RETENTION_DAYS + GRACE_DAYS + 1, commanderApproved: true, jamesApproved: true }))] }),
    R('extension-approved-stays-active', { ...full, evaluations: [E(REGISTRAR, items(specs.slice(0, 3), { ageDays: RETENTION_DAYS + 10, extensionDays: 365, commanderApproved: true }))] }),
    R('duplicate-evaluation-idempotent', { ...full, evaluations: [E(REGISTRAR, items(specs, { ageDays: 100 })), E(REGISTRAR, items(specs, { ageDays: 100 }))] }),
    R('night-queued', { ...full, night: true, evaluations: [E(REGISTRAR, items(specs, { ageDays: 100 }))] }),
    R('offline-queued', { ...full, offline: true, evaluations: [E(REGISTRAR, items(specs, { ageDays: 100 }))] }),
    R('cross-seat-denied', { ...full, evaluations: [E('commander', items(specs, { ageDays: 100 }))] }),
    R('ref-reused-different', { ...full, evaluations: [E(REGISTRAR, items(specs, { ageDays: 100 })), E(REGISTRAR, items(specs, { ageDays: 200 }))] }),
    R('public-denied', { evaluations: [E('public', items(specs))] }),
    R('unknown-seat-denied', { evaluations: [E('stranger', items(specs))] }),
    R('purpose-missing', { evaluations: [E(REGISTRAR, items(specs), { purpose: '' })] }),
    R('rate-limit-exceeded', { ...full, evaluations: Array.from({ length: RETENTION_RATE_LIMIT_PER_SEAT + 1 }, (_, i) =>
      E(REGISTRAR, items(specs.slice(0, 1), { ageDays: 100 }), { retentionRef: 'SIM-ONLY-r' + i })) }),
    R('unknown-receipt-denied', { ...full, evaluations: [E(REGISTRAR, [{ id: 'RULING-S99', ageDays: 0, archiveSpecHash: 'x' }])] }),
    R('age-invalid-denied', { ...full, evaluations: [E(REGISTRAR, items(specs.slice(0, 1), { ageDays: -1 }))] }),
    R('hold-reason-invalid-denied', { ...full, evaluations: [E(REGISTRAR, items(specs.slice(0, 1), { ageDays: 100, holdReason: 'whatever' }))] }),
    R('extension-unapproved-denied', { ...full, evaluations: [E(REGISTRAR, items(specs.slice(0, 1), { ageDays: 100, extensionDays: 365 }))] }),
    R('extra-field-denied', { ...full, evaluations: [E(REGISTRAR, items(specs.slice(0, 1), { ageDays: 100, evidenceRef: 'SIM' }))] }),
    R('hash-drift-denied', { ...full, evaluations: [E(REGISTRAR, items(specs.slice(0, 1), { ageDays: 100, archiveSpecHash: 'deadbeef0000' }))] }),
    R('delete-denied', { ...full, evaluations: [E(REGISTRAR, items(specs, { ageDays: 100 }), { deleteOriginal: true })] }),
    R('credential-field-invalid', { evaluations: [E(REGISTRAR, items(specs), { secret: 'SIM' })] }),
  ];
  const fingerprint = sha(specs.map(s => `${s.id}:${s.specHash}`).join('|')).slice(0, 12);
  return {
    kind: 'backup-receipt-retention-execution-precondition', date: '2026-12-23',
    operator: REGISTRAR, organ: 'backup', specs, scenes, fingerprint,
    channel: ARRIVAL_CHANNEL, retentionDays: RETENTION_DAYS,
    warnWindowDays: WARN_WINDOW_DAYS, graceDays: GRACE_DAYS,
    retentionSeats: RETENTION_SEATS, retentionPhases: RETENTION_PHASES,
    holdReasons: HOLD_REASONS, retentionItemFields: RETENTION_ITEM_FIELDS,
    maxRetentionItems: MAX_RETENTION_ITEMS, rateLimitPerSeat: RETENTION_RATE_LIMIT_PER_SEAT,
    totalReceipts: specs.length,
    batchSizes: Object.fromEntries([...new Set(specs.map(s => s.dispatchBatch))].sort((x, y) => x - y)
      .map(b => [b, specs.filter(s => s.dispatchBatch === b).length])),
    commanderReceipts: specs.filter(s => s.rulerSeat === 'commander').length,
    jamesReceipts: specs.filter(s => s.rulerSeat === 'james').length,
    seatMismatchReceipts: specs.filter(s => !s.seatConsistent).length,
    seatMismatchBatches: [...new Set(specs.filter(s => !s.seatConsistent).map(s => s.dispatchBatch))].sort(),
    specErrors: specs.flatMap(validateRetentionSpec),
    uniqueSpecHashes: new Set(specs.map(s => s.specHash)).size,
    upstreamCountedNow: receiptStates({}).gate.counted,
    trueEvaluations: 0, trueCounted: 0, trueDeleted: 0, fourEvidence: '0/4',
    judgement: 'receipt-retention-execution-precondition-awaiting-evaluations',
    boundary: '留存评估≠已到期删除≠已删除≠已关闭≠四证齐(仍0/4);登记席全量评估,裁席只评本席,公开一律挡,只评已归档封,剩余<=90天预警提案,到期30天宽限提案,过宽限且指挥官+James双批齐才列删除候选且候选永不在本包删除,冻结压过到期,延期须指挥官批,席位不一致6封未裁未归档不列候选(连带held共15封未归档),夜里/离线挂队,重复评估幂等,单次上限27封与同席限速10次提案',
    executed: false, dispatched: false, registered: false, cardShown: false, remoteWritten: false,
    decrypted: false, mounted: false, workflowModified: false, credentialTouched: false,
    deployed: false, accepted: false, closed: false, sent: false, deleted: false, ruling: null,
  };
}
export function validateRetention(d) {
  const errs = [];
  if (d.totalReceipts !== 27 || d.commanderReceipts !== 19 || d.jamesReceipts !== 8) errs.push('封数/裁席漂移');
  if (JSON.stringify(d.batchSizes) !== JSON.stringify({ 1: 4, 2: 2, 3: 9, 4: 3, 5: 3, 7: 5, 8: 1 })) errs.push('批封数漂移:' + JSON.stringify(d.batchSizes));
  if (d.seatMismatchReceipts !== 6 || d.seatMismatchBatches.join(',') !== '3,5') errs.push('席位不一致漂移');
  if (d.specErrors.length || d.uniqueSpecHashes !== 27) errs.push('规格闸/指纹漂移');
  if (d.retentionDays !== RETENTION_DAYS || d.warnWindowDays !== WARN_WINDOW_DAYS || d.graceDays !== GRACE_DAYS) errs.push('留存窗口漂移');
  if (JSON.stringify(d.retentionSeats) !== JSON.stringify(RETENTION_SEATS)) errs.push('评估席漂移');
  if (JSON.stringify(d.retentionPhases) !== JSON.stringify(RETENTION_PHASES)) errs.push('阶段漂移');
  if (JSON.stringify(d.holdReasons) !== JSON.stringify(HOLD_REASONS)) errs.push('冻结因漂移');
  if (JSON.stringify(d.retentionItemFields) !== JSON.stringify(RETENTION_ITEM_FIELDS)) errs.push('字段白名单漂移');
  if (d.maxRetentionItems !== MAX_RETENTION_ITEMS || d.rateLimitPerSeat !== RETENTION_RATE_LIMIT_PER_SEAT) errs.push('限额漂移');
  if (d.upstreamCountedNow !== 0) errs.push('上游真计入漂移');
  const sc = Object.fromEntries(d.scenes.map(s => [s.name, s]));
  const ph = (n, p) => sc[n]?.results[0]?.phases?.[p];
  if (sc['no-evaluation']?.results.length !== 0 || sc['no-evaluation']?.counted !== 0) errs.push('基础场景漂移');
  if (ph('not-archived-not-retention', 'not-archived') !== 27) errs.push('未归档漂移');
  if (ph('all-archived-active', 'active') !== 27 || sc['all-archived-active']?.counted !== 27) errs.push('全归档活跃漂移');
  if (ph('warn-window', 'warn') !== 27) errs.push('预警漂移');
  if (ph('expired-grace-no-dual', 'expired-grace') !== 27) errs.push('到期宽限漂移');
  if (ph('past-grace-no-dual-still-grace', 'delete-candidate') !== 0 || ph('past-grace-no-dual-still-grace', 'expired-grace') !== 27) errs.push('无双批候选漂移');
  if (ph('past-grace-dual-candidate-not-deleted', 'delete-candidate') !== 27 || sc['past-grace-dual-candidate-not-deleted']?.results[0]?.deleted !== 0) errs.push('双批候选漂移');
  if (sc['commander-own-only']?.results[0]?.total !== 19 || sc['james-own-only']?.results[0]?.total !== 8) errs.push('本席评估漂移');
  if (ph('hold-overrides-expiry', 'held-frozen') !== 3 || sc['hold-overrides-expiry']?.results[0]?.deleteCandidates !== 0) errs.push('冻结压到期漂移');
  if (ph('seat-mismatch-frozen-unruled', 'delete-candidate') !== 12 || ph('seat-mismatch-frozen-unruled', 'not-archived') !== 15) errs.push('席位不一致未裁漂移');
  if (ph('extension-approved-stays-active', 'active') !== 3) errs.push('延期漂移');
  if (sc['duplicate-evaluation-idempotent']?.results.length !== 1 || sc['duplicate-evaluation-idempotent']?.duplicates !== 1) errs.push('重复评估双评');
  if (sc['night-queued']?.queued !== 1 || sc['offline-queued']?.queued !== 1) errs.push('夜里离线挂队漂移');
  if (sc['rate-limit-exceeded']?.results.length !== RETENTION_RATE_LIMIT_PER_SEAT || !sc['rate-limit-exceeded']?.invalid.length) errs.push('限速漂移');
  for (const n of ['cross-seat-denied', 'ref-reused-different', 'public-denied', 'unknown-seat-denied',
    'purpose-missing', 'unknown-receipt-denied', 'age-invalid-denied', 'hold-reason-invalid-denied',
    'extension-unapproved-denied', 'extra-field-denied', 'hash-drift-denied', 'delete-denied',
    'credential-field-invalid'])
    if (!sc[n]?.invalid?.length) errs.push(n + '未挡');
  if (d.trueEvaluations || d.trueCounted || d.trueDeleted || d.fourEvidence !== '0/4') errs.push('真数漂移');
  for (const k of ['executed', 'dispatched', 'registered', 'cardShown', 'accepted', 'closed', 'sent', 'deleted'])
    if (d[k] !== false) errs.push(`${k}须false`);
  if (d.ruling !== null) errs.push('ruling须null');
  return errs;
}
export function renderPage(d) {
  return `# 备份回执留存执行前置包(2026-12-23,未发送)\n\n判定 ${d.judgement};${d.totalReceipts}封留存规格(保留${d.retentionDays}天/预警${d.warnWindowDays}天/宽限${d.graceDays}天提案,登记席全量/裁席本席/公开挡,批封数${JSON.stringify(d.batchSizes)},指挥官${d.commanderReceipts}/James${d.jamesReceipts})真评估0、真删除0、席位不一致${d.seatMismatchReceipts}封(批${d.seatMismatchBatches.join('/')})未裁未归档不列候选、四证0/4。\n\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--execute', '--dispatch', '--register', '--show-card', '--close', '--send', '--ack', '--deliver', '--return', '--archive', '--delete', '--query', '--export', '--import', '--audit', '--retain', '--purge'].includes(x))) {
    console.error('拒绝:回执留存执行前置包只读本地不派发不真写不删除'); process.exit(2);
  }
  const d = await buildRetention();
  const errs = validateRetention(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-retention-execution-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2) + '\n');
    writeFileSync(join(HERE, 'backup-receipt-retention-execution-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ judgement: d.judgement, totalReceipts: d.totalReceipts, batchSizes: d.batchSizes,
    scenes: d.scenes.map(s => `${s.name}:results${s.results.length}/counted${s.counted}/archived${s.archived}/invalid${s.invalid.length}/queued${s.queued}`),
    fourEvidence: d.fourEvidence, fingerprint: d.fingerprint, validateErrs: errs }, null, 2));
  process.exit(1); // 四证0/4报警态
}
