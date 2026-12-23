// 接口卡五栏：归件=器官backup｜功能=备份回执审计前置包(27封回执流转审计留痕只读核验:审计席/事件白名单/哈希链/序号,只读本地)｜输入=真调用importSpecs(回执导入前置)+receiptStates(回执查询前置)+REGISTRAR｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真审计生产、不真登记、不真写、不覆盖、不删除、不解密、不碰凭证、不弹卡。
// 真缺口:投递/到场/确认/回送/归档/查询/导出/导入只判流转、留存、逐查、整批导出与回程核验,各包审计留痕
// 均只列待裁——回执审计面无实算:谁能审计(登记席全量vs裁席只审本席vs公开)、审计事件种类白名单、事件字段
// 白名单怎样防凭证与证据内容混入、哈希链怎样串防篡改、序号缺口怎样检、越席审他人保留域封怎样挡、
// 席位不一致6封审计显什么状态、重复审计幂等、审计限额、审计会不会改状态/覆盖/删原件,无一处实算;
// 同名件施工前文件0、开关账「回执审计」命中0。本包真调用上游importSpecs派生规格、receiptStates派生逐封
// 当前状态,不复制流转判定、不改上游本体。
// 诚实口径:审计核验≠已确认≠已计入≠已归档≠已关闭≠四证齐(仍0/4);executable恒false;审计只核验不改状态
// 不覆盖不删原件;公开一律挡;证据只记面名不记凭证值。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { importSpecs } from './backup-receipt-import-precondition-2026-12-23-core.mjs';
import { receiptStates, QUERY_STATES } from './backup-receipt-query-precondition-2026-12-23-core.mjs';
import { deliverySpecs } from './backup-receipt-delivery-precondition-2026-12-23-core.mjs';
import { confirmationSpecs, ACK_TYPE } from './backup-receipt-confirmation-precondition-2026-12-23-core.mjs';
import { archiveSpecs } from './backup-receipt-archive-precondition-2026-12-23-core.mjs';
import { ARRIVAL_CHANNEL } from './backup-receipt-arrival-precondition-2026-12-23-core.mjs';
import { receiptSpecs, REGISTRAR } from './backup-full-chain-receipt-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
export const AUDIT_SEATS = [REGISTRAR, 'commander', 'james']; // 提案:登记席全量,裁席只审本席明细+全汇总,公开不审
export const AUDIT_TYPES = ['full', 'by-batch', 'by-state', 'summary'];
export const AUDIT_ACTIONS = ['delivery', 'arrival', 'ack', 'return', 'archive', 'query', 'export', 'import']; // 提案事件种类白名单
export const AUDIT_EVENT_FIELDS = ['seq', 'actorSeat', 'action', 'receiptId', 'prevAuditHash', 'eventHash']; // 提案,不带凭证与证据内容
export const MAX_AUDIT_EVENTS = 216; // 提案:单次审计事件上限27封x8类,超限挡
export const AUDIT_RATE_LIMIT_PER_SEAT = 10; // 提案:同席单批审计上限10次,超限挡不连环重试
export const eventHashOf = e => sha([e.prevAuditHash, e.seq, e.actorSeat, e.action, e.receiptId].join('|')).slice(0, 12);
export function auditSpecs() {
  return importSpecs().map(s => {
    const spec = {
      id: s.id, layer: s.layer, rulerSeat: s.rulerSeat, dispatchBatch: s.dispatchBatch,
      seatConsistent: s.seatConsistent, channel: ARRIVAL_CHANNEL,
      auditSeats: AUDIT_SEATS, auditTypes: AUDIT_TYPES, auditActions: AUDIT_ACTIONS,
      auditEventFields: AUDIT_EVENT_FIELDS,
      maxAuditEvents: MAX_AUDIT_EVENTS, rateLimitPerSeat: AUDIT_RATE_LIMIT_PER_SEAT,
      registrarFullAudit: true, rulerOwnDetailOnly: true, publicAuditDenied: true,
      purposeRequired: true, hashChainRequired: true, seqContiguousRequired: true,
      auditReadOnlyNoStateChange: true, auditNeverOverwrites: true,
      auditNeverDeletesOriginal: true, duplicateAuditIdempotent: true,
      seatMismatchStateVisibleHeld: !s.seatConsistent,
      importSpecHash: s.specHash,
    };
    spec.specHash = sha(JSON.stringify({ ...spec, specHash: undefined })).slice(0, 12);
    return spec;
  });
}
export function validateAuditSpec(spec) {
  const errs = [], want = auditSpecs().find(s => s.id === spec?.id);
  if (!want) return [`unknown-receipt-${spec?.id}`];
  if (JSON.stringify(spec.auditSeats) !== JSON.stringify(AUDIT_SEATS)) errs.push(`${spec.id}:seats-drift`);
  if (JSON.stringify(spec.auditTypes) !== JSON.stringify(AUDIT_TYPES)) errs.push(`${spec.id}:types-drift`);
  if (JSON.stringify(spec.auditActions) !== JSON.stringify(AUDIT_ACTIONS)) errs.push(`${spec.id}:actions-drift`);
  if (JSON.stringify(spec.auditEventFields) !== JSON.stringify(AUDIT_EVENT_FIELDS)) errs.push(`${spec.id}:fields-drift`);
  if (spec.maxAuditEvents !== MAX_AUDIT_EVENTS || spec.rateLimitPerSeat !== AUDIT_RATE_LIMIT_PER_SEAT) errs.push(`${spec.id}:limit-drift`);
  if (spec.dispatchBatch !== want.dispatchBatch) errs.push(`${spec.id}:batch-mismatch`);
  if (!spec.registrarFullAudit || !spec.rulerOwnDetailOnly || !spec.publicAuditDenied || !spec.purposeRequired || !spec.hashChainRequired || !spec.seqContiguousRequired || !spec.auditReadOnlyNoStateChange || !spec.auditNeverOverwrites || !spec.auditNeverDeletesOriginal || !spec.duplicateAuditIdempotent)
    errs.push(`${spec.id}:audit-clause-missing`);
  if (spec.seatMismatchStateVisibleHeld !== want.seatMismatchStateVisibleHeld) errs.push(`${spec.id}:seat-held-drift`);
  if (spec.importSpecHash !== want.importSpecHash) errs.push(`${spec.id}:import-hash-drift`);
  if (spec.specHash !== want.specHash) errs.push(`${spec.id}:spec-hash-drift`);
  for (const k of Object.keys(spec)) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('forbidden-key:' + k);
  if (spec.executable === true || spec.closed === true || spec.audited === true) errs.push('claim-forbidden');
  return errs;
}
// 审计闸(干跑投影):逐件过审计层(席位∩类型∩用途∩限额∩auditRef唯一∩只读声明),
// 事件逐条对版(字段白名单/动作白名单/已知封/审计席可见/序号连续/哈希链串联),
// 审计只核验不改状态不覆盖不删原件,前后counted/archived须一致。
export function auditGate({ audits = [], archives = [], returns = [], deliveries = [], acks = [], dispatchedIds = [], watermark = 0, seatRuled = false } = {}) {
  const specs = auditSpecs(), byId = new Map(specs.map(s => [s.id, s]));
  const { states, gate } = receiptStates({ archives, returns, deliveries, acks, dispatchedIds, watermark, seatRuled });
  const visible = (seat, s) => seat === REGISTRAR || seat === s.rulerSeat;
  const invalid = [], duplicates = [], results = [], seenRef = new Map(), perSeat = {};
  for (const e of audits) {
    const events = Array.isArray(e?.events) ? e.events : null;
    const sig = JSON.stringify([e?.auditorSeat, e?.auditType, e?.batch ?? null, e?.state ?? null,
      events?.map(x => x?.eventHash) ?? null]);
    if (e?.auditRef && seenRef.has(e.auditRef)) {
      if (seenRef.get(e.auditRef) === sig) { duplicates.push({ auditRef: e.auditRef, why: 'duplicate-audit-idempotent' }); continue; }
      invalid.push({ auditRef: e.auditRef, why: 'audit-ref-reused-different-audit' }); continue;
    }
    const errs = [];
    for (const k of Object.keys(e ?? {})) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('credential-field');
    if (e?.mutate === true || e?.ack === true || e?.close === true || e?.delete === true || e?.deleteOriginal === true || e?.overwrite === true) errs.push('audit-must-be-readonly');
    if (!AUDIT_SEATS.includes(e?.auditorSeat)) errs.push(e?.auditorSeat === 'public' ? 'public-audit-denied' : 'auditor-seat-unknown');
    if (!AUDIT_TYPES.includes(e?.auditType)) errs.push('audit-type-invalid');
    if (!e?.purpose || typeof e.purpose !== 'string' || e.purpose.length < 4) errs.push('purpose-required');
    if (!e?.auditRef) errs.push('audit-ref-missing');
    if (!events) errs.push('events-missing');
    if (!errs.length) {
      perSeat[e.auditorSeat] = (perSeat[e.auditorSeat] ?? 0) + 1;
      if (perSeat[e.auditorSeat] > AUDIT_RATE_LIMIT_PER_SEAT) errs.push('rate-limit-exceeded');
    }
    if (!errs.length && events.length > MAX_AUDIT_EVENTS) errs.push('audit-events-over-limit');
    if (!errs.length) {
      let prev = 'GENESIS';
      events.forEach((x, i) => {
        for (const k of Object.keys(x ?? {})) {
          if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('event-credential-field');
          else if (!AUDIT_EVENT_FIELDS.includes(k)) errs.push('event-field-not-whitelisted:' + k);
        }
        if (x?.seq !== i + 1) errs.push('seq-gap:' + (i + 1));
        if (!AUDIT_ACTIONS.includes(x?.action)) errs.push('action-invalid:' + x?.action);
        if (!AUDIT_SEATS.includes(x?.actorSeat)) errs.push('actor-seat-unknown:' + x?.actorSeat);
        const s = byId.get(x?.receiptId);
        if (!s) { errs.push('unknown-receipt:' + x?.receiptId); return; }
        if (!visible(e.auditorSeat, s)) errs.push('cross-seat-event:' + x.receiptId);
        if (e.auditType === 'by-batch' && s.dispatchBatch !== e.batch) errs.push('event-batch-mismatch:' + x.receiptId);
        if (e.auditType === 'by-state' && states[x.receiptId] !== e.state) errs.push('event-state-mismatch:' + x.receiptId);
        if (x.prevAuditHash !== prev) errs.push('hash-chain-broken:' + (i + 1));
        else if (x.eventHash !== eventHashOf(x)) errs.push('event-hash-mismatch:' + (i + 1));
        prev = x.eventHash;
      });
      if (e.auditType === 'by-batch' && !specs.some(s => s.dispatchBatch === e.batch)) errs.push('batch-unknown');
      if (e.auditType === 'by-state' && !QUERY_STATES.includes(e.state)) errs.push('state-invalid');
      if (e.auditType === 'summary') {
        if (events.length) errs.push('summary-events-must-be-empty');
        const want = Object.fromEntries(QUERY_STATES.map(st => [st, specs.filter(s => states[s.id] === st).length]));
        if (JSON.stringify(e.summary ?? null) !== JSON.stringify(want)) errs.push('summary-mismatch');
      }
    }
    if (errs.length) { invalid.push({ auditRef: e?.auditRef ?? null, why: [...new Set(errs)].join('+') }); continue; }
    seenRef.set(e.auditRef, sig);
    results.push({ auditRef: e.auditRef, auditorSeat: e.auditorSeat, auditType: e.auditType,
      total: events.length, events, summary: e.summary ?? null,
      tipHash: events.length ? events[events.length - 1].eventHash : 'GENESIS',
      states: [...new Set(events.map(x => states[x.receiptId]))] });
  }
  return { audits: audits.length, results, invalid, duplicates, states,
    counted: gate.counted, archived: gate.archived.length,
    fullChainCounted: gate.fullChainCounted, closed: false, executable: false };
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
  prevArchiveHash: prev, retentionDays: 2555, deleteRequiresDualApproval: true,
  returnSpecHash: archiveSpecs().find(x => x.id === s.id).returnSpecHash, simOnly: true,
});
const chainArchives = specs => {
  let tip = 'GENESIS';
  return specs.map((s, i) => { const a = simArchive(s, i, tip); tip = sha(tip + '|' + a.id + '|' + a.archiveRef).slice(0, 12); return a; });
};
const chainEvents = (rows, actorSeat = REGISTRAR, action = 'archive') => {
  let prev = 'GENESIS';
  return rows.map((s, i) => {
    const e = { seq: i + 1, actorSeat, action, receiptId: s.id, prevAuditHash: prev };
    e.eventHash = eventHashOf(e); prev = e.eventHash; return e;
  });
};
export async function buildAudit() {
  const specs = auditSpecs(), all = simDeliveries(), acks = simAcks(), allIds = specs.map(s => s.id);
  const full = { deliveries: all, acks, dispatchedIds: allIds, seatRuled: true, archives: chainArchives(specs) };
  const unruled = { deliveries: all, acks, dispatchedIds: allIds };
  const summaryOf = ctx => Object.fromEntries(QUERY_STATES.map(st =>
    [st, specs.filter(s => receiptStates(ctx).states[s.id] === st).length]));
  const A = (seat, type = 'full', over = {}, rows = null) => ({
    auditRef: 'SIM-ONLY-a1', auditorSeat: seat, auditType: type, purpose: 'SIM-ONLY-audit',
    events: rows ?? chainEvents(specs.filter(s => seat === REGISTRAR || s.rulerSeat === seat)),
    simOnly: true, ...over });
  const gap = A(REGISTRAR); gap.events = gap.events.filter((_, i) => i !== 1);
  const broken = A(REGISTRAR);
  broken.events = broken.events.map((x, i) => i === 2 ? { ...x, prevAuditHash: 'deadbeef0000' } : x);
  const extraField = A(REGISTRAR, 'full', {}, chainEvents(specs.slice(0, 3)));
  extraField.events = extraField.events.map((x, i) => i === 0 ? { ...x, evidenceRef: 'SIM-ONLY-ref' } : x);
  const R = (name, opts) => { const r = auditGate(opts);
    return { name, counted: r.counted, archived: r.archived,
      results: r.results.map(x => ({ auditType: x.auditType, total: x.total, tipHash: x.tipHash,
        summary: x.summary, states: x.states })),
      invalid: r.invalid, duplicates: r.duplicates.length, full: r.fullChainCounted }; };
  const scenes = [
    R('no-audit', {}),
    R('registrar-summary-empty', { audits: [A(REGISTRAR, 'summary', { events: [], summary: summaryOf({}) })] }),
    R('registrar-full-not-arrived', { audits: [A(REGISTRAR)] }),
    R('all-archived-full', { ...full, audits: [A(REGISTRAR)] }),
    R('commander-full-own-only', { ...full, audits: [A('commander')] }),
    R('james-full-own-only', { ...full, audits: [A('james')] }),
    R('commander-summary-all-counts', { ...full, audits: [A('commander', 'summary', { events: [], summary: summaryOf(full) })] }),
    R('registrar-by-batch-3', { ...full, audits: [A(REGISTRAR, 'by-batch', { batch: 3 }, chainEvents(specs.filter(s => s.dispatchBatch === 3)))] }),
    R('registrar-by-state-archived', { ...full, audits: [A(REGISTRAR, 'by-state', { state: 'archived' })] }),
    R('cross-seat-events-denied', { ...full, audits: [A(REGISTRAR, 'full', { auditorSeat: 'commander' })] }),
    R('seat-mismatch-held-visible', { ...unruled, audits: [A(REGISTRAR)] }),
    R('duplicate-audit-idempotent', { audits: [A(REGISTRAR, 'summary', { events: [], summary: summaryOf({}) }), A(REGISTRAR, 'summary', { events: [], summary: summaryOf({}) })] }),
    R('audit-ref-reused-different', { audits: [A(REGISTRAR, 'summary', { events: [], summary: summaryOf({}) }), A(REGISTRAR)] }),
    R('public-denied', { audits: [A(REGISTRAR, 'summary', { auditorSeat: 'public', events: [], summary: summaryOf({}) })] }),
    R('unknown-seat-denied', { audits: [A(REGISTRAR, 'summary', { auditorSeat: 'stranger', events: [], summary: summaryOf({}) })] }),
    R('purpose-missing', { audits: [A(REGISTRAR, 'summary', { purpose: '', events: [], summary: summaryOf({}) })] }),
    R('rate-limit-exceeded', { audits: Array.from({ length: AUDIT_RATE_LIMIT_PER_SEAT + 1 }, (_, i) =>
      A(REGISTRAR, 'summary', { auditRef: 'SIM-ONLY-a' + i, events: [], summary: summaryOf({}) })) }),
    R('seq-gap-denied', { audits: [gap] }),
    R('hash-chain-broken-denied', { audits: [broken] }),
    R('unknown-receipt-denied', { audits: [A(REGISTRAR, 'full', {}, chainEvents([{ id: 'RULING-S99' }]))] }),
    R('action-invalid-denied', { audits: [A(REGISTRAR, 'full', {}, chainEvents(specs.slice(0, 3), REGISTRAR, 'purge'))] }),
    R('extra-field-denied', { audits: [extraField] }),
    R('batch-unknown-denied', { audits: [A(REGISTRAR, 'by-batch', { batch: 99, events: [] })] }),
    R('state-invalid-denied', { audits: [A(REGISTRAR, 'by-state', { state: 'gone', events: [] })] }),
    R('overwrite-denied', { audits: [A(REGISTRAR, 'summary', { overwrite: true, events: [], summary: summaryOf({}) })] }),
    R('delete-original-denied', { audits: [A(REGISTRAR, 'summary', { deleteOriginal: true, events: [], summary: summaryOf({}) })] }),
    R('credential-field-invalid', { audits: [A(REGISTRAR, 'summary', { secret: 'SIM', events: [], summary: summaryOf({}) })] }),
    R('summary-mismatch-denied', { audits: [A(REGISTRAR, 'summary', { events: [], summary: { ...summaryOf({}), archived: 27 } })] }),
  ];
  const fingerprint = sha(specs.map(s => `${s.id}:${s.specHash}`).join('|')).slice(0, 12);
  return {
    kind: 'backup-receipt-audit-precondition', date: '2026-12-23',
    operator: REGISTRAR, organ: 'backup', specs, scenes, fingerprint,
    channel: ARRIVAL_CHANNEL, auditSeats: AUDIT_SEATS, auditTypes: AUDIT_TYPES,
    auditActions: AUDIT_ACTIONS, auditEventFields: AUDIT_EVENT_FIELDS,
    maxAuditEvents: MAX_AUDIT_EVENTS, rateLimitPerSeat: AUDIT_RATE_LIMIT_PER_SEAT,
    totalReceipts: specs.length,
    batchSizes: Object.fromEntries([...new Set(specs.map(s => s.dispatchBatch))].sort((x, y) => x - y)
      .map(b => [b, specs.filter(s => s.dispatchBatch === b).length])),
    commanderReceipts: specs.filter(s => s.rulerSeat === 'commander').length,
    jamesReceipts: specs.filter(s => s.rulerSeat === 'james').length,
    seatMismatchReceipts: specs.filter(s => !s.seatConsistent).length,
    seatMismatchBatches: [...new Set(specs.filter(s => !s.seatConsistent).map(s => s.dispatchBatch))].sort(),
    specErrors: specs.flatMap(validateAuditSpec),
    uniqueSpecHashes: new Set(specs.map(s => s.specHash)).size,
    upstreamCountedNow: receiptStates({}).gate.counted,
    trueAudits: 0, trueCounted: 0, fourEvidence: '0/4',
    judgement: 'receipt-audit-precondition-awaiting-audits',
    boundary: '审计核验≠已确认≠已计入≠已归档≠已关闭≠四证齐(仍0/4);登记席全量审计,裁席只审本席明细加全汇总计数,公开一律挡,事件种类白名单delivery/arrival/ack/return/archive/query/export/import,事件只收白名单字段不带凭证与证据内容,序号连续与哈希链串联防篡改,审计只核验不改状态不覆盖不删原件,重复审计幂等,单次上限216事件与同席限速10次提案,席位不一致6封未裁审计显held待指挥官裁',
    executed: false, dispatched: false, registered: false, cardShown: false, remoteWritten: false,
    decrypted: false, mounted: false, workflowModified: false, credentialTouched: false,
    deployed: false, accepted: false, closed: false, sent: false, deleted: false, ruling: null,
  };
}
export function validateAudit(d) {
  const errs = [];
  if (d.totalReceipts !== 27 || d.commanderReceipts !== 19 || d.jamesReceipts !== 8) errs.push('封数/裁席漂移');
  if (JSON.stringify(d.batchSizes) !== JSON.stringify({ 1: 4, 2: 2, 3: 9, 4: 3, 5: 3, 7: 5, 8: 1 })) errs.push('批封数漂移:' + JSON.stringify(d.batchSizes));
  if (d.seatMismatchReceipts !== 6 || d.seatMismatchBatches.join(',') !== '3,5') errs.push('席位不一致漂移');
  if (d.specErrors.length || d.uniqueSpecHashes !== 27) errs.push('规格闸/指纹漂移');
  if (JSON.stringify(d.auditSeats) !== JSON.stringify(AUDIT_SEATS)) errs.push('审计席漂移');
  if (JSON.stringify(d.auditActions) !== JSON.stringify(AUDIT_ACTIONS)) errs.push('动作白名单漂移');
  if (JSON.stringify(d.auditEventFields) !== JSON.stringify(AUDIT_EVENT_FIELDS)) errs.push('字段白名单漂移');
  if (d.maxAuditEvents !== MAX_AUDIT_EVENTS || d.rateLimitPerSeat !== AUDIT_RATE_LIMIT_PER_SEAT) errs.push('限额漂移');
  if (d.upstreamCountedNow !== 0) errs.push('上游真计入漂移');
  const sc = Object.fromEntries(d.scenes.map(s => [s.name, s]));
  if (sc['no-audit']?.results.length !== 0 || sc['no-audit']?.counted !== 0) errs.push('基础场景漂移');
  if (sc['registrar-summary-empty']?.results[0]?.summary?.['not-arrived'] !== 27) errs.push('空汇总漂移');
  if (sc['registrar-full-not-arrived']?.results[0]?.total !== 27 || sc['registrar-full-not-arrived']?.results[0]?.states[0] !== 'not-arrived') errs.push('全量未到场漂移');
  if (sc['all-archived-full']?.results[0]?.total !== 27 || sc['all-archived-full']?.counted !== 27) errs.push('全归档审计漂移');
  if (sc['commander-full-own-only']?.results[0]?.total !== 19) errs.push('指挥官本席审计漂移');
  if (sc['james-full-own-only']?.results[0]?.total !== 8) errs.push('James本席审计漂移');
  if (sc['commander-summary-all-counts']?.results[0]?.summary?.archived !== 27) errs.push('裁席汇总漂移');
  if (sc['registrar-by-batch-3']?.results[0]?.total !== 9) errs.push('按批审计漂移');
  if (sc['registrar-by-state-archived']?.results[0]?.total !== 27) errs.push('按状态审计漂移');
  if (sc['seat-mismatch-held-visible']?.counted !== 12 || !sc['seat-mismatch-held-visible']?.results[0]?.states.includes('held')) errs.push('席位不一致held漂移');
  if (sc['duplicate-audit-idempotent']?.results.length !== 1 || sc['duplicate-audit-idempotent']?.duplicates !== 1) errs.push('重复审计双审');
  if (sc['rate-limit-exceeded']?.results.length !== AUDIT_RATE_LIMIT_PER_SEAT || !sc['rate-limit-exceeded']?.invalid.length) errs.push('限速漂移');
  for (const n of ['cross-seat-events-denied', 'audit-ref-reused-different', 'public-denied', 'unknown-seat-denied',
    'purpose-missing', 'seq-gap-denied', 'hash-chain-broken-denied', 'unknown-receipt-denied',
    'action-invalid-denied', 'extra-field-denied', 'batch-unknown-denied', 'state-invalid-denied',
    'overwrite-denied', 'delete-original-denied', 'credential-field-invalid', 'summary-mismatch-denied'])
    if (!sc[n]?.invalid?.length) errs.push(n + '未挡');
  if (d.trueAudits || d.trueCounted || d.fourEvidence !== '0/4') errs.push('真数漂移');
  for (const k of ['executed', 'dispatched', 'registered', 'cardShown', 'accepted', 'closed', 'sent', 'deleted'])
    if (d[k] !== false) errs.push(`${k}须false`);
  if (d.ruling !== null) errs.push('ruling须null');
  return errs;
}
export function renderPage(d) {
  return `# 备份回执审计前置包(2026-12-23,未发送)\n\n判定 ${d.judgement};${d.totalReceipts}封审计规格(登记席全量/裁席本席明细+汇总/公开挡,事件${d.auditActions.join('/')},字段白名单${d.auditEventFields.join('/')},单次≤${d.maxAuditEvents}事件限速${d.rateLimitPerSeat}提案,批封数${JSON.stringify(d.batchSizes)},指挥官${d.commanderReceipts}/James${d.jamesReceipts})真审计0、席位不一致${d.seatMismatchReceipts}封(批${d.seatMismatchBatches.join('/')})未裁显held、四证0/4。\n\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--execute', '--dispatch', '--register', '--show-card', '--close', '--send', '--ack', '--deliver', '--return', '--archive', '--delete', '--query', '--export', '--import', '--audit'].includes(x))) {
    console.error('拒绝:回执审计前置包只读本地不派发不真审计生产不登记不真写'); process.exit(2);
  }
  const d = await buildAudit();
  const errs = validateAudit(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-audit-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2) + '\n');
    writeFileSync(join(HERE, 'backup-receipt-audit-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ judgement: d.judgement, totalReceipts: d.totalReceipts, batchSizes: d.batchSizes,
    scenes: d.scenes.map(s => `${s.name}:results${s.results.length}/counted${s.counted}/archived${s.archived}/invalid${s.invalid.length}`),
    fourEvidence: d.fourEvidence, fingerprint: d.fingerprint, validateErrs: errs }, null, 2));
  process.exit(1); // 四证0/4报警态
}
