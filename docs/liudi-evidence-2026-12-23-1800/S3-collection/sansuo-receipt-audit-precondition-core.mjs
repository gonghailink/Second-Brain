// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 回执导入前置importSpecs()65封+导出exportGate()真调用派生逐封当前状态与汇总核验事件覆盖；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费不删除不覆盖不真审计
// ③输出: 采集回执审计前置包——谁能审计（登记席全量/指挥官本席明细+汇总/James只汇总/公开挡）、事件种类与字段白名单防凭证与证据内容混入、哈希链串联防篡改、序号缺口检、越席审他人封挡、未钉held封显什么状态、重复审计幂等、限额、审计改不改状态/覆盖/删原件
// ④唯一操作人: liudi-s3（登记席审计核验）；不自销账不自验收，待指挥官验收；C波三路（登记层James5封）与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真审计0、真计入0、真归档0、完整三锁0/17、登记0/83如实标，审计核验≠已计入≠已销账≠下批解锁
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { importSpecs } from './sansuo-receipt-import-precondition-core.mjs';
import { exportGate, DESTINATION } from './sansuo-receipt-export-precondition-core.mjs';
import { archiveSpecs, RETENTION_DAYS } from './sansuo-receipt-archive-precondition-core.mjs';
import { deliverySpecs, REGISTRAR } from './sansuo-receipt-delivery-precondition-core.mjs';
import { confirmationSpecs } from './sansuo-receipt-confirmation-precondition-core.mjs';
import { CHANNEL } from './sansuo-receipt-arrival-precondition-core.mjs';
import { receiptSpecs } from './sansuo-full-chain-receipt-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = (s, n = 12) => createHash('sha256').update(s).digest('hex').slice(0, n);
export const AUDIT_TYPES = ['full', 'by-layer', 'by-state', 'summary'];
export const AUDIT_ACTIONS = ['delivery', 'arrival', 'ack', 'return', 'archive', 'query', 'export', 'import'];
export const EVENT_FIELDS = ['seq', 'actorSeat', 'action', 'receiptId', 'prevAuditHash', 'eventHash'];
export const AUDIT_EVENT_CAP = 520; // 提案单次上限65封×8动作，未裁
export const AUDIT_RATE_CAP = 10; // 提案同席限速，未裁
export const eventHashOf = e => sha(`${e.prevAuditHash}|${e.seq}|${e.actorSeat}|${e.action}|${e.receiptId}`);
let cache = null;
export function auditSpecs() {
  if (cache) return cache;
  cache = importSpecs().map(s => {
    const spec = { id: s.id, layer: s.layer, kind: s.kind, rulerSeat: s.rulerSeat, pinnedToSlip: s.pinnedToSlip,
      seq: s.seq, registrar: REGISTRAR, types: AUDIT_TYPES, actions: AUDIT_ACTIONS, eventFields: EVENT_FIELDS,
      auditFields: ['auditRef', 'auditor', 'type', 'layer', 'state', 'purpose', 'events', 'summary', 'importFingerprint'],
      importFingerprint: s.fingerprint, onFile: false };
    spec.fingerprint = sha(JSON.stringify(spec));
    return spec;
  });
  return cache;
}
// 审计闸：真调用exportGate得当前派生行/汇总，核验事件覆盖与哈希链；审计只核验不改状态不覆盖不删原件
export function auditGate(deliveries = [], arrivals = [], acks = [], returns = [], archives = [], aud = {}, opts = {}) {
  const specs = auditSpecs();
  const empty = { valid: false, counted: 0, held: 0, returned: 0, archived: 0, total: 0, eventCount: 0, covered: 0,
    summary: {}, invalidAudits: [], duplicateAudits: 0, closed: 0, nextBatchUnlocked: 0, executable: false };
  if (![deliveries, arrivals, acks, returns, archives].every(Array.isArray) || !aud || typeof aud !== 'object')
    return { ...empty, invalidAudits: [{ why: 'not-array-or-audit' }] };
  const bad = why => ({ ...empty, invalidAudits: [{ why }] });
  if (['token', 'password', 'secret', 'apiKey'].some(k => k in aud)) return bad('credential-key');
  if (aud.price != null || aud.chargingClaim || aud.closedClaim || aud.commercialClaim) return bad('price-closed-or-commercial-claim');
  if (!aud.auditRef || !aud.auditor || !aud.type || !aud.purpose) return bad('audit-field-missing');
  if (!AUDIT_TYPES.includes(aud.type)) return bad('audit-type-invalid');
  if (aud.mutate) return bad('audit-must-not-mutate');
  if (aud.overwrite) return bad('audit-must-not-overwrite');
  if (aud.deleteOriginal) return bad('audit-must-not-delete-original');
  if ((aud.auditCount ?? 1) > AUDIT_RATE_CAP) return bad('rate-cap-exceeded');
  const seen = opts.seenAuditRefs || {};
  const sig = sha(JSON.stringify([aud.auditor, aud.type, aud.layer ?? null, aud.state ?? null, (aud.events || []).map(e => e?.receiptId)]));
  if (seen[aud.auditRef] && seen[aud.auditRef] !== sig) return bad('audit-ref-reused-for-different-audit');
  const duplicateAudits = seen[aud.auditRef] ? 1 : 0;
  const truth = exportGate(deliveries, arrivals, acks, returns, archives,
    { exportRef: 'AUD-TRUTH', exporter: REGISTRAR, type: 'full', format: 'json', destination: DESTINATION, purpose: 'audit' }, opts);
  const sum = exportGate(deliveries, arrivals, acks, returns, archives,
    { exportRef: 'AUD-SUM', exporter: REGISTRAR, type: 'summary', format: 'json', destination: DESTINATION, purpose: 'audit' }, opts);
  const out = { ...empty, counted: truth.counted, held: truth.held, returned: truth.returned, archived: truth.archived, summary: sum.summary, duplicateAudits };
  const badOut = why => ({ ...out, invalidAudits: [{ why }] });
  if (aud.type === 'summary') {
    if (![REGISTRAR, 'commander', 'james'].includes(aud.auditor)) return badOut('auditor-not-allowed');
    if (!aud.summary || typeof aud.summary !== 'object') return badOut('summary-missing');
    for (const [k, v] of Object.entries(sum.summary)) if (aud.summary[k] !== v) return badOut('summary-mismatch-stale');
    if (Object.keys(aud.summary).length !== Object.keys(sum.summary).length) return badOut('summary-mismatch-stale');
    return { ...out, valid: true, total: specs.length };
  }
  if (![REGISTRAR, 'commander'].includes(aud.auditor))
    return badOut(aud.auditor === 'james' ? 'james-summary-only-detail-blocked' : 'auditor-not-allowed');
  if (!Array.isArray(aud.events)) return badOut('events-missing');
  if (aud.events.length > AUDIT_EVENT_CAP) return badOut('audit-event-cap-exceeded');
  const truthById = new Map(truth.rows.map(r => [r.id, r]));
  let prev = 'GENESIS';
  const covered = new Set();
  for (let i = 0; i < aud.events.length; i++) {
    const e = aud.events[i];
    if (!e || typeof e !== 'object') return badOut('event-invalid');
    if (Object.keys(e).some(k => !EVENT_FIELDS.includes(k))) return badOut('event-extra-field-blocked');
    if (EVENT_FIELDS.some(f => !(f in e))) return badOut('event-field-missing');
    if (e.seq !== i + 1) return badOut('seq-gap');
    if (!AUDIT_ACTIONS.includes(e.action)) return badOut('action-not-whitelisted');
    const t = truthById.get(e.receiptId);
    if (!t) return badOut('unknown-receipt');
    if (aud.auditor === 'commander' && t.rulerSeat !== 'commander') return badOut('cross-seat-event-blocked');
    if (aud.type === 'by-layer' && t.layer !== aud.layer) return badOut('layer-filter-mismatch');
    if (aud.type === 'by-state' && t.state !== aud.state) return badOut('state-filter-mismatch');
    if (e.prevAuditHash !== prev) return badOut('hash-chain-broken');
    if (e.eventHash !== eventHashOf(e)) return badOut('event-hash-mismatch');
    prev = e.eventHash;
    covered.add(e.receiptId);
  }
  if (aud.type === 'full') {
    const expected = aud.auditor === 'commander' ? truth.rows.filter(r => r.rulerSeat === 'commander') : truth.rows;
    if (covered.size !== expected.length || expected.some(r => !covered.has(r.id))) return badOut('full-coverage-missing');
  }
  return { ...out, valid: true, total: specs.length, eventCount: aud.events.length, covered: covered.size };
}
const evidenceKindOf = id => receiptSpecs().find(r => r.id === id).evidenceKind;
const simArrivals = specs => specs.map(s => ({ id: s.id, layer: s.layer, letterRef: `SIM-${s.id}`, rulerSeat: s.rulerSeat,
  decision: 'approve', conditional: false, evidencePath: 'comms-methods/sim-evidence.md', evidenceKind: evidenceKindOf(s.id),
  verify: '1/0', registrar: REGISTRAR, arrivedDayOffset: 0, supersedes: null, channel: CHANNEL, seq: s.seq, acked: false, dispatchedBefore: true }));
const simAcks = (specs, arrivals) => specs.map((s, i) => ({ id: s.id, letterRef: arrivals.find(e => e.id === s.id).letterRef,
  ackRef: `ACK-${s.id}`, confirmer: REGISTRAR, ackSeq: 1000 + i,
  intakeFingerprint: confirmationSpecs().find(c => c.id === s.id).intakeFingerprint, ackType: 'receipt-ack' }));
const simDeliveries = specs => deliverySpecs().map((s, i) => ({ id: s.id, letterRef: `SIM-${s.id}`, deliveryRef: `DLV-${s.id}`,
  deliverer: s.deliverer, channel: CHANNEL, attempt: 1, deliverySeq: i + 1, confirmationFingerprint: s.confirmationFingerprint,
  dispatchedBefore: true, night: false, offline: false, queued: false, registrar: REGISTRAR }));
const simArchives = (list) => { let prev = 'GENESIS'; return list.map(([spec, category]) => {
  const as = archiveSpecs().find(s => s.id === spec.id);
  const a = { id: spec.id, letterRef: `SIM-${spec.id}`, archiveRef: `ARC-${spec.id}`, archiver: REGISTRAR,
    category, channel: CHANNEL, retentionDays: RETENTION_DAYS, deleteApprovalDeclared: true,
    prevArchiveHash: prev, returnFingerprint: as.returnFingerprint, registrar: REGISTRAR };
  prev = sha(`${prev}|${a.id}|${a.archiveRef}|${a.category}`); return a; }); };
const simEvents = (rows, action = 'archive') => { let prev = 'GENESIS'; return rows.map((r, i) => {
  const e = { seq: i + 1, actorSeat: REGISTRAR, action, receiptId: r.id, prevAuditHash: prev };
  e.eventHash = eventHashOf(e); prev = e.eventHash; return e; }); };
export function scenes() {
  const specs = auditSpecs(), all = simArrivals(specs), acks = simAcks(specs, all), dlv = simDeliveries(specs);
  const fullArchived = simArchives(specs.map(s => [s, 'counted-final']));
  const exp = (opts = { unpinnedRuled: true }) => exportGate(dlv, all, acks, [], fullArchived,
    { exportRef: 'SC-EXP', exporter: REGISTRAR, type: 'full', format: 'json', destination: DESTINATION, purpose: 'audit' }, opts);
  const expFull = exp();
  const heldExp = exportGate(dlv, all, acks, [], [], { exportRef: 'SC-H', exporter: REGISTRAR, type: 'full', format: 'json', destination: DESTINATION, purpose: 'audit' });
  const cmdRows = expFull.rows.filter(r => r.rulerSeat === 'commander');
  const au = (auditor, type, extra = {}) => ({ auditRef: `A-${auditor}-${type}`, auditor, type, purpose: 'audit', ...extra });
  const pick = x => ({ valid: x.valid, counted: x.counted, held: x.held, returned: x.returned, archived: x.archived,
    total: x.total, eventCount: x.eventCount, covered: x.covered, summary: x.summary,
    invalidAudits: x.invalidAudits.length, why: x.invalidAudits[0]?.why ?? null,
    duplicateAudits: x.duplicateAudits, closed: x.closed, nextBatchUnlocked: x.nextBatchUnlocked });
  const emptySummary = { archived: 0, counted: 0, returned: 0, held: 0, pending: 0, 'awaiting-ack': 0, 'not-arrived': 65 };
  const ev65 = simEvents(expFull.rows);
  return [
    { id: 'empty-summary', ...pick(auditGate([], [], [], [], [], au(REGISTRAR, 'summary', { summary: emptySummary }))) },
    { id: 'all-archived-full-audit65-unpinned-ruled', ...pick(auditGate(dlv, all, acks, [], fullArchived, au(REGISTRAR, 'full', { events: ev65 }), { unpinnedRuled: true })) },
    { id: 'unpinned-unruled-held45-counted20', ...pick(auditGate(dlv, all, acks, [], [], au(REGISTRAR, 'full', { events: simEvents(heldExp.rows, 'arrival') }))) },
    { id: 'commander-full-own-seat60', ...pick(auditGate(dlv, all, acks, [], fullArchived, au('commander', 'full', { events: simEvents(cmdRows) }), { unpinnedRuled: true })) },
    { id: 'commander-cross-seat-event-blocked', ...pick(auditGate(dlv, all, acks, [], [], au('commander', 'by-layer', { layer: 'registration', events: simEvents(heldExp.rows.filter(r => r.rulerSeat === 'james').slice(0, 1), 'arrival') }))) },
    { id: 'james-summary-only', ...pick(auditGate(dlv, all, acks, [], [], au('james', 'summary', { summary: heldExp.summary }))) },
    { id: 'james-detail-blocked', ...pick(auditGate(dlv, all, acks, [], [], au('james', 'full', { events: simEvents(heldExp.rows, 'arrival') }))) },
    { id: 'by-layer-registration20', ...pick(auditGate(dlv, all, acks, [], [], au(REGISTRAR, 'by-layer', { layer: 'registration', events: simEvents(heldExp.rows.filter(r => r.layer === 'registration'), 'arrival') }))) },
    { id: 'by-state-held45', ...pick(auditGate(dlv, all, acks, [], [], au(REGISTRAR, 'by-state', { state: 'held', events: simEvents(heldExp.rows.filter(r => r.state === 'held'), 'arrival') }))) },
    { id: 'duplicate-audit-idempotent', ...pick(auditGate([], [], [], [], [], au(REGISTRAR, 'summary', { summary: emptySummary }),
      { seenAuditRefs: { [`A-${REGISTRAR}-summary`]: sha(JSON.stringify([REGISTRAR, 'summary', null, null, []])) } })) },
    { id: 'seq-gap-blocked', ...pick(auditGate(dlv, all, acks, [], fullArchived, au(REGISTRAR, 'full', { events: ev65.map((e, i) => i === 2 ? { ...e, seq: 99 } : e) }), { unpinnedRuled: true })) },
    { id: 'hash-chain-broken', ...pick(auditGate(dlv, all, acks, [], fullArchived, au(REGISTRAR, 'full', { events: ev65.map((e, i) => i === 2 ? { ...e, prevAuditHash: 'deadbeef0000' } : e) }), { unpinnedRuled: true })) },
    { id: 'event-hash-mismatch', ...pick(auditGate(dlv, all, acks, [], fullArchived, au(REGISTRAR, 'full', { events: ev65.map((e, i) => i === 0 ? { ...e, eventHash: 'deadbeef0000' } : e) }), { unpinnedRuled: true })) },
    { id: 'full-coverage-missing64', ...pick(auditGate(dlv, all, acks, [], fullArchived, au(REGISTRAR, 'full', { events: simEvents(expFull.rows.slice(0, 64)) }), { unpinnedRuled: true })) },
    { id: 'unknown-receipt', ...pick(auditGate([], [], [], [], [], au(REGISTRAR, 'by-layer', { layer: 'registration', events: simEvents([{ id: 'nope' }], 'arrival') }))) },
    { id: 'action-not-whitelisted', ...pick(auditGate([], [], [], [], [], au(REGISTRAR, 'by-layer', { layer: 'registration', events: simEvents([{ id: specs[0].id }], 'delete') }))) },
    { id: 'extra-evidence-field-blocked', ...pick(auditGate([], [], [], [], [], au(REGISTRAR, 'by-layer', { layer: 'registration', events: simEvents([{ id: specs[0].id }], 'arrival').map(e => ({ ...e, evidencePath: 'x' })) }))) },
    { id: 'layer-filter-mismatch', ...pick(auditGate(dlv, all, acks, [], [], au(REGISTRAR, 'by-layer', { layer: 'capture', events: simEvents(heldExp.rows.filter(r => r.layer === 'registration').slice(0, 1), 'arrival') }))) },
    { id: 'state-filter-mismatch', ...pick(auditGate(dlv, all, acks, [], [], au(REGISTRAR, 'by-state', { state: 'archived', events: simEvents(heldExp.rows.slice(0, 1), 'arrival') }))) },
    { id: 'summary-stale-blocked', ...pick(auditGate([], [], [], [], [], au(REGISTRAR, 'summary', { summary: { ...emptySummary, 'not-arrived': 64 } }))) },
    { id: 'public-audit-blocked', ...pick(auditGate([], [], [], [], [], au('public', 'summary', { summary: emptySummary }))) },
    { id: 'unknown-auditor-blocked', ...pick(auditGate([], [], [], [], [], au('nobody', 'full', { events: [] }))) },
    { id: 'purpose-missing', ...pick(auditGate([], [], [], [], [], { ...au(REGISTRAR, 'full', { events: [] }), purpose: '' })) },
    { id: 'type-invalid', ...pick(auditGate([], [], [], [], [], au(REGISTRAR, 'by-kind', { events: [] }))) },
    { id: 'rate-cap-exceeded', ...pick(auditGate([], [], [], [], [], au(REGISTRAR, 'summary', { summary: emptySummary, auditCount: 11 }))) },
    { id: 'overwrite-blocked', ...pick(auditGate([], [], [], [], [], au(REGISTRAR, 'full', { events: [], overwrite: true }))) },
    { id: 'delete-original-blocked', ...pick(auditGate([], [], [], [], [], au(REGISTRAR, 'full', { events: [], deleteOriginal: true }))) },
    { id: 'audit-ref-reused-different', ...pick(auditGate([], [], [], [], [], au(REGISTRAR, 'full', { events: [] }),
      { seenAuditRefs: { [`A-${REGISTRAR}-full`]: 'deadbeef0000' } })) },
    { id: 'audit-field-missing', ...pick(auditGate([], [], [], [], [], { auditor: REGISTRAR, type: 'full' })) },
    { id: 'credential-key-audit', ...pick(auditGate([], [], [], [], [], { ...au(REGISTRAR, 'summary', { summary: {} }), token: 'x' })) },
    { id: 'closed-claim-audit', ...pick(auditGate([], [], [], [], [], au(REGISTRAR, 'summary', { summary: {}, closedClaim: true }))) },
  ];
}
export function buildPackage() {
  const specs = auditSpecs();
  const p = { title: '采集回执审计前置包', date: '2026-12-23', operator: 'liudi-s3', organ: 'collection+总线',
    specs, requiredReceipts: specs.length, registrar: REGISTRAR, types: AUDIT_TYPES, actions: AUDIT_ACTIONS,
    eventFields: EVENT_FIELDS, eventCap: AUDIT_EVENT_CAP, rateCap: AUDIT_RATE_CAP,
    byLayer: Object.fromEntries(['registration', 'capture', 'lake', 'supply', 'acceptance', 'close', 'card'].map(l => [l, specs.filter(s => s.layer === l).length])),
    rulerSeats: { commander: specs.filter(s => s.rulerSeat === 'commander').length, james: specs.filter(s => s.rulerSeat === 'james').length },
    pinnedToSlip: specs.filter(s => s.pinnedToSlip).length, unpinned: specs.filter(s => !s.pinnedToSlip).length,
    gates: ['审计席分级：登记席liudi-s3全量/指挥官本席60封明细+全汇总/James只汇总计数明细挡/公开未知席挡（提案）', '类型4种full/by-layer/by-state/summary、动作8种白名单、用途必填（提案）', '事件白名单6字段，多余证据字段/凭证混入挡', '序号连续+哈希链GENESIS串联，缺口/断链/事件哈希不符挡', '全量覆盖钉版缺封挡、汇总不符挡、越席事件/层状态过滤不符挡', '未钉held审计显held不冒充计入（未钉未裁held45、计入20）', '单次上限520事件、同席限速10次（提案）', '审计只核验不改状态不覆盖不删原件、重复审计幂等、auditRef异审复用无效', '审计核验≠已确认≠已计入≠已归档≠已销账≠下批自动解锁'],
    scenes: scenes(), trueAudits: 0, trueCounted: 0, trueArchived: 0, closed: 0, nextBatchUnlocked: 0, executable: false,
    verdict: 'receipt-audit-precondition-awaiting-audits', completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, inLake: false, supplied: false, charging: false, price: null,
    registered: false, captured: false, paid: false, executed: false, dispatched: false, deployed: false, accepted: false, cardShown: false, deleted: false, ruling: null,
    nextStep: '待指挥官裁：审计席分级与11字段/审计闸口径、类型动作与事件白名单6字段、序号连续与哈希链串联口径、全量覆盖钉版、用途必填、单次520事件与限速10次、审计留痕落点与登记落点；C波三路与涉钱商用售卖面升James，裁前不弹卡不派发不销账不收费' };
  p.fingerprint = sha(JSON.stringify(specs.map(s => [s.id, s.fingerprint])));
  return p;
}
export function validate(p = buildPackage()) {
  const errs = [], fresh = buildPackage();
  if (p.fingerprint !== fresh.fingerprint) errs.push('fingerprint-drift');
  if (p.requiredReceipts !== 65 || p.pinnedToSlip !== 30 || p.unpinned !== 35 || p.gates?.length !== 9 || p.types?.length !== 4 || p.actions?.length !== 8) errs.push('specs-gates');
  if (p.rulerSeats.commander !== 60 || p.rulerSeats.james !== 5) errs.push('seats');
  if (new Set(p.specs.map(s => s.fingerprint)).size !== 65) errs.push('fingerprint-unique');
  const sc = Object.fromEntries((p.scenes || []).map(s => [s.id, s]));
  if (sc['empty-summary']?.summary?.['not-arrived'] !== 65 || !sc['empty-summary']?.valid) errs.push('scene-empty');
  if (sc['all-archived-full-audit65-unpinned-ruled']?.covered !== 65 || sc['all-archived-full-audit65-unpinned-ruled']?.eventCount !== 65 || sc['all-archived-full-audit65-unpinned-ruled']?.archived !== 65 || sc['all-archived-full-audit65-unpinned-ruled']?.closed !== 0) errs.push('scene-all');
  if (sc['unpinned-unruled-held45-counted20']?.counted !== 20 || sc['unpinned-unruled-held45-counted20']?.held !== 45 || sc['unpinned-unruled-held45-counted20']?.covered !== 65) errs.push('scene-held');
  if (sc['commander-full-own-seat60']?.covered !== 60 || sc['by-layer-registration20']?.covered !== 20 || sc['by-state-held45']?.covered !== 45) errs.push('scene-seats');
  if (sc['duplicate-audit-idempotent']?.duplicateAudits !== 1 || !sc['duplicate-audit-idempotent']?.valid) errs.push('scene-duplicate');
  for (const id of ['commander-cross-seat-event-blocked', 'james-detail-blocked', 'seq-gap-blocked', 'hash-chain-broken', 'event-hash-mismatch', 'full-coverage-missing64', 'unknown-receipt', 'action-not-whitelisted', 'extra-evidence-field-blocked', 'layer-filter-mismatch', 'state-filter-mismatch', 'summary-stale-blocked', 'public-audit-blocked', 'unknown-auditor-blocked', 'purpose-missing', 'type-invalid', 'rate-cap-exceeded', 'overwrite-blocked', 'delete-original-blocked', 'audit-ref-reused-different', 'audit-field-missing', 'credential-key-audit', 'closed-claim-audit'])
    if (!sc[id]?.invalidAudits) errs.push(`scene-${id}`);
  if (p.trueAudits !== 0 || p.trueCounted !== 0 || p.trueArchived !== 0 || p.closed !== 0 || p.nextBatchUnlocked !== 0 || p.executable) errs.push('true-state');
  if (p.completeThreeLocks !== '0/17' || p.registration !== '0/83' || p.price !== null || p.charging || p.accepted || p.dispatched || p.cardShown || p.deleted) errs.push('boundary');
  return errs;
}
export function renderPage(p = buildPackage()) {
  return `# 采集回执审计前置包（2026-12-23，未发送）\n\n判定 \`${p.verdict}\`：65封审计规格，审计席分级提案（登记席全量/指挥官本席明细+汇总/James只汇总/公开挡），类型4种、动作8种白名单、用途必填，事件白名单6字段不带凭证与证据内容，序号连续+哈希链串联、全量覆盖钉版，未钉未裁审计显held45、计入20不冒充，单次520事件、限速10次提案，审计只核验不改状态不覆盖不删原件、重复幂等。\n\n真审计0、真计入0、真归档0、三锁0/17、登记0/83、price=null。审计核验≠已销账。\n\n${p.nextStep}。不自销账，待指挥官验收。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (['--dispatch', '--register', '--close', '--show-card', '--accept', '--supply', '--capture', '--archive', '--delete', '--query', '--export', '--import', '--audit'].some(f => process.argv.includes(f))) { console.error('拒绝：只读前置包不派发不弹卡不销账不真审计'); process.exit(2); }
  const p = buildPackage(), errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-receipt-audit-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-receipt-audit-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ verdict: p.verdict, requiredReceipts: p.requiredReceipts, pinnedToSlip: p.pinnedToSlip, unpinned: p.unpinned, scenes: p.scenes, fingerprint: p.fingerprint, errs }, null, 2));
  process.exit(errs.length ? 1 : 0);
}
