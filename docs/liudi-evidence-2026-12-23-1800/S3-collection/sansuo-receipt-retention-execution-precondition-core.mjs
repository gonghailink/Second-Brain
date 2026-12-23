// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 回执审计前置auditSpecs()65封+导出exportGate()真调用派生逐封当前状态；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费不删除不覆盖不真评估
// ③输出: 采集回执留存执行前置包——逐封未到期/预警/到期宽限/删除候选怎样判、谁能评估（登记席全量/指挥官本席/James只汇总/公开挡）、冻结压过到期、延期怎样批、双批齐是否就能删（本包永不删）、未归档/未钉held封能否进留存执行、字段白名单、重复幂等、夜里/离线挂队
// ④唯一操作人: liudi-s3（登记席留存评估）；不自销账不自验收，待指挥官验收；C波三路（登记层James5封）与涉钱/商用/售卖/真删除面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真评估0、真计入0、真删除0、完整三锁0/17、登记0/83如实标，留存评估≠已删除≠已销账≠下批解锁
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditSpecs } from './sansuo-receipt-audit-precondition-core.mjs';
import { exportGate, DESTINATION } from './sansuo-receipt-export-precondition-core.mjs';
import { archiveSpecs, RETENTION_DAYS } from './sansuo-receipt-archive-precondition-core.mjs';
import { deliverySpecs, REGISTRAR } from './sansuo-receipt-delivery-precondition-core.mjs';
import { confirmationSpecs } from './sansuo-receipt-confirmation-precondition-core.mjs';
import { CHANNEL } from './sansuo-receipt-arrival-precondition-core.mjs';
import { receiptSpecs } from './sansuo-full-chain-receipt-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = (s, n = 12) => createHash('sha256').update(s).digest('hex').slice(0, n);
export const WARN_WINDOW_DAYS = 90; // 提案：剩余<=90天预警，未裁
export const GRACE_DAYS = 30; // 提案：到期后30天宽限，未裁
export const RETENTION_PHASES = ['active', 'warn', 'expired-grace', 'delete-candidate', 'held-frozen', 'not-archived'];
export const HOLD_REASONS = ['audit-open', 'dispute-open', 'unpinned-unruled', 'commander-order']; // 提案冻结因白名单
export const ITEM_FIELDS = ['id', 'ageDays', 'holdReason', 'extensionDays', 'commanderApproved', 'jamesApproved', 'auditFingerprint']; // 提案白名单7字段，不带凭证与证据内容
export const RETENTION_CAP = 65; // 提案单次上限，未裁
export const RETENTION_RATE_CAP = 10; // 提案同席限速，未裁
let cache = null;
export function retentionSpecs() {
  if (cache) return cache;
  cache = auditSpecs().map(s => {
    const spec = { id: s.id, layer: s.layer, kind: s.kind, rulerSeat: s.rulerSeat, pinnedToSlip: s.pinnedToSlip,
      seq: s.seq, registrar: REGISTRAR, retentionDays: RETENTION_DAYS, warnWindowDays: WARN_WINDOW_DAYS, graceDays: GRACE_DAYS,
      phases: RETENTION_PHASES, holdReasons: HOLD_REASONS, itemFields: ITEM_FIELDS,
      retentionFields: ['retentionRef', 'evaluator', 'purpose', 'items', 'night', 'offline', 'auditFingerprint'],
      auditFingerprint: s.fingerprint, onFile: false };
    spec.fingerprint = sha(JSON.stringify(spec));
    return spec;
  });
  return cache;
}
// 留存执行闸：真调用exportGate得逐封当前状态，只评已归档封；候选永不在本包删除
export function retentionGate(deliveries = [], arrivals = [], acks = [], returns = [], archives = [], ev = {}, opts = {}) {
  const specs = retentionSpecs(), byId = new Map(specs.map(s => [s.id, s]));
  const empty = { valid: false, counted: 0, held: 0, archived: 0, total: 0, evaluated: 0,
    phases: Object.fromEntries(RETENTION_PHASES.map(p => [p, 0])), deleteCandidates: 0, deleted: 0,
    invalidEvaluations: [], duplicateEvaluations: 0, queued: 0, closed: 0, nextBatchUnlocked: 0, executable: false };
  if (![deliveries, arrivals, acks, returns, archives].every(Array.isArray) || !ev || typeof ev !== 'object')
    return { ...empty, invalidEvaluations: [{ why: 'not-array-or-evaluation' }] };
  const bad = why => ({ ...empty, invalidEvaluations: [{ why }] });
  if (['token', 'password', 'secret', 'apiKey'].some(k => k in ev)) return bad('credential-key');
  if (ev.price != null || ev.chargingClaim || ev.closedClaim || ev.commercialClaim) return bad('price-closed-or-commercial-claim');
  if (!ev.retentionRef || !ev.evaluator || !ev.purpose) return bad('retention-field-missing');
  if (ev.mutate || ev.overwrite) return bad('retention-must-not-mutate');
  if (ev.deleteNow || ev.deleteOriginal) return bad('candidate-never-deletes-here');
  if ((ev.evaluationCount ?? 1) > RETENTION_RATE_CAP) return bad('rate-cap-exceeded');
  const seen = opts.seenRetentionRefs || {};
  const sig = sha(JSON.stringify([ev.evaluator, (ev.items || []).map(x => [x?.id, x?.ageDays, x?.holdReason ?? null, x?.extensionDays ?? 0])]));
  if (seen[ev.retentionRef] && seen[ev.retentionRef] !== sig) return bad('retention-ref-reused-for-different-evaluation');
  const duplicateEvaluations = seen[ev.retentionRef] ? 1 : 0;
  const truth = exportGate(deliveries, arrivals, acks, returns, archives,
    { exportRef: 'RET-TRUTH', exporter: REGISTRAR, type: 'full', format: 'json', destination: DESTINATION, purpose: 'retention' }, opts);
  const out = { ...empty, counted: truth.counted, held: truth.held, archived: truth.archived, duplicateEvaluations };
  const badOut = why => ({ ...out, invalidEvaluations: [{ why }] });
  if (ev.evaluator === 'james') {
    if (Array.isArray(ev.items) && ev.items.length) return badOut('james-summary-only-detail-blocked');
    return { ...out, valid: true, total: specs.length };
  }
  if (![REGISTRAR, 'commander'].includes(ev.evaluator)) return badOut('evaluator-not-allowed');
  if (!Array.isArray(ev.items)) return badOut('items-missing');
  if (ev.items.length > RETENTION_CAP) return badOut('retention-cap-exceeded');
  const truthById = new Map(truth.rows.map(r => [r.id, r]));
  const phases = Object.fromEntries(RETENTION_PHASES.map(p => [p, 0]));
  const seenId = new Set();
  for (const x of ev.items) {
    if (!x || typeof x !== 'object') return badOut('item-invalid');
    if (Object.keys(x).some(k => !ITEM_FIELDS.includes(k))) return badOut('item-extra-field-blocked');
    const s = byId.get(x.id);
    if (!s) return badOut('unknown-receipt');
    if (seenId.has(x.id)) return badOut('duplicate-item');
    seenId.add(x.id);
    if (ev.evaluator === 'commander' && s.rulerSeat !== 'commander') return badOut('cross-seat-item-blocked');
    if (!Number.isInteger(x.ageDays) || x.ageDays < 0) return badOut('age-days-invalid');
    if (x.holdReason != null && !HOLD_REASONS.includes(x.holdReason)) return badOut('hold-reason-invalid');
    const ext = x.extensionDays ?? 0;
    if (!Number.isInteger(ext) || ext < 0) return badOut('extension-days-invalid');
    if (ext > 0 && x.commanderApproved !== true) return badOut('extension-requires-commander-approval');
    if (x.auditFingerprint !== s.auditFingerprint) return badOut('audit-fingerprint-drift');
    const state = truthById.get(x.id)?.state;
    const effective = RETENTION_DAYS + ext, remaining = effective - x.ageDays;
    let phase;
    if (state !== 'archived') phase = 'not-archived';
    else if (x.holdReason != null || (!s.pinnedToSlip && !opts.unpinnedRuled)) phase = 'held-frozen';
    else if (remaining > WARN_WINDOW_DAYS) phase = 'active';
    else if (remaining > 0) phase = 'warn';
    else if (x.ageDays < effective + GRACE_DAYS) phase = 'expired-grace';
    else phase = (x.commanderApproved === true && x.jamesApproved === true) ? 'delete-candidate' : 'expired-grace';
    phases[phase]++;
  }
  if (ev.night || ev.offline) return { ...out, valid: true, total: specs.length, queued: 1 };
  return { ...out, valid: true, total: specs.length, evaluated: ev.items.length, phases,
    deleteCandidates: phases['delete-candidate'] };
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
export function scenes() {
  const specs = retentionSpecs(), all = simArrivals(specs), acks = simAcks(specs, all), dlv = simDeliveries(specs);
  const fullArchived = simArchives(specs.map(s => [s, 'counted-final']));
  const items = (list, ageDays, extra = {}) => list.map(s => ({ id: s.id, ageDays, auditFingerprint: s.auditFingerprint, ...extra }));
  const ev = (evaluator, list, extra = {}) => ({ retentionRef: `R-${evaluator}`, evaluator, purpose: 'retention', items: list, ...extra });
  const pick = x => ({ valid: x.valid, counted: x.counted, held: x.held, archived: x.archived, total: x.total,
    evaluated: x.evaluated, phases: x.phases, deleteCandidates: x.deleteCandidates, deleted: x.deleted,
    invalidEvaluations: x.invalidEvaluations.length, why: x.invalidEvaluations[0]?.why ?? null,
    duplicateEvaluations: x.duplicateEvaluations, queued: x.queued, closed: x.closed, nextBatchUnlocked: x.nextBatchUnlocked });
  const R = RETENTION_DAYS, ruled = { unpinnedRuled: true };
  const cmd = specs.filter(s => s.rulerSeat === 'commander');
  return [
    { id: 'not-archived65', ...pick(retentionGate([], [], [], [], [], ev(REGISTRAR, items(specs, 10)))) },
    { id: 'all-archived-active65', ...pick(retentionGate(dlv, all, acks, [], fullArchived, ev(REGISTRAR, items(specs, 10)), ruled)) },
    { id: 'warn-window65', ...pick(retentionGate(dlv, all, acks, [], fullArchived, ev(REGISTRAR, items(specs, R - 30)), ruled)) },
    { id: 'expired-grace65', ...pick(retentionGate(dlv, all, acks, [], fullArchived, ev(REGISTRAR, items(specs, R + 10)), ruled)) },
    { id: 'past-grace-no-dual-approval-candidate0', ...pick(retentionGate(dlv, all, acks, [], fullArchived, ev(REGISTRAR, items(specs, R + GRACE_DAYS + 1)), ruled)) },
    { id: 'past-grace-dual-approval-candidate65-deleted0', ...pick(retentionGate(dlv, all, acks, [], fullArchived,
      ev(REGISTRAR, items(specs, R + GRACE_DAYS + 1, { commanderApproved: true, jamesApproved: true })), ruled)) },
    { id: 'unpinned-unruled-held45-counted20', ...pick(retentionGate(dlv, all, acks, [], fullArchived, ev(REGISTRAR, items(specs, 10)))) },
    { id: 'hold-overrides-expiry', ...pick(retentionGate(dlv, all, acks, [], fullArchived,
      ev(REGISTRAR, items(specs.slice(0, 3), R + GRACE_DAYS + 1, { commanderApproved: true, jamesApproved: true, holdReason: 'audit-open' })), ruled)) },
    { id: 'commander-own-seat60', ...pick(retentionGate(dlv, all, acks, [], fullArchived, ev('commander', items(cmd, 10)), ruled)) },
    { id: 'commander-cross-seat-blocked', ...pick(retentionGate(dlv, all, acks, [], [], ev('commander', items(specs.filter(s => s.rulerSeat === 'james').slice(0, 1), 10)))) },
    { id: 'james-summary-only', ...pick(retentionGate(dlv, all, acks, [], [], { retentionRef: 'R-james', evaluator: 'james', purpose: 'retention', items: [] })) },
    { id: 'james-detail-blocked', ...pick(retentionGate([], [], [], [], [], ev('james', items(specs.slice(0, 1), 10)))) },
    { id: 'extension-approved-active', ...pick(retentionGate(dlv, all, acks, [], fullArchived,
      ev(REGISTRAR, items(specs.slice(0, 3), R + 10, { extensionDays: 365, commanderApproved: true })), ruled)) },
    { id: 'extension-unapproved-blocked', ...pick(retentionGate([], [], [], [], [], ev(REGISTRAR, items(specs.slice(0, 1), 10, { extensionDays: 365 })))) },
    { id: 'duplicate-evaluation-idempotent', ...pick(retentionGate([], [], [], [], [], ev(REGISTRAR, items(specs.slice(0, 1), 10)),
      { seenRetentionRefs: { [`R-${REGISTRAR}`]: sha(JSON.stringify([REGISTRAR, [[specs[0].id, 10, null, 0]]])) } })) },
    { id: 'night-queue-held', ...pick(retentionGate([], [], [], [], [], ev(REGISTRAR, items(specs.slice(0, 1), 10), { night: true }))) },
    { id: 'offline-queue-held', ...pick(retentionGate([], [], [], [], [], ev(REGISTRAR, items(specs.slice(0, 1), 10), { offline: true }))) },
    { id: 'public-blocked', ...pick(retentionGate([], [], [], [], [], ev('public', items(specs.slice(0, 1), 10)))) },
    { id: 'unknown-evaluator-blocked', ...pick(retentionGate([], [], [], [], [], ev('nobody', items(specs.slice(0, 1), 10)))) },
    { id: 'purpose-missing', ...pick(retentionGate([], [], [], [], [], { ...ev(REGISTRAR, []), purpose: '' })) },
    { id: 'unknown-receipt', ...pick(retentionGate([], [], [], [], [], ev(REGISTRAR, [{ id: 'nope', ageDays: 1, auditFingerprint: 'x' }]))) },
    { id: 'age-invalid', ...pick(retentionGate([], [], [], [], [], ev(REGISTRAR, items(specs.slice(0, 1), -1)))) },
    { id: 'hold-reason-invalid', ...pick(retentionGate([], [], [], [], [], ev(REGISTRAR, items(specs.slice(0, 1), 10, { holdReason: 'whatever' })))) },
    { id: 'extra-field-blocked', ...pick(retentionGate([], [], [], [], [], ev(REGISTRAR, items(specs.slice(0, 1), 10, { evidencePath: 'x' })))) },
    { id: 'fingerprint-drift', ...pick(retentionGate([], [], [], [], [], ev(REGISTRAR, [{ ...items(specs.slice(0, 1), 10)[0], auditFingerprint: 'deadbeef0000' }]))) },
    { id: 'delete-now-blocked', ...pick(retentionGate([], [], [], [], [], ev(REGISTRAR, items(specs.slice(0, 1), 10), { deleteNow: true }))) },
    { id: 'rate-cap-exceeded', ...pick(retentionGate([], [], [], [], [], ev(REGISTRAR, [], { evaluationCount: 11 }))) },
    { id: 'ref-reused-different', ...pick(retentionGate([], [], [], [], [], ev(REGISTRAR, items(specs.slice(0, 1), 10)),
      { seenRetentionRefs: { [`R-${REGISTRAR}`]: 'deadbeef0000' } })) },
    { id: 'field-missing', ...pick(retentionGate([], [], [], [], [], { evaluator: REGISTRAR })) },
    { id: 'credential-key', ...pick(retentionGate([], [], [], [], [], { ...ev(REGISTRAR, []), token: 'x' })) },
    { id: 'closed-claim', ...pick(retentionGate([], [], [], [], [], ev(REGISTRAR, [], { closedClaim: true }))) },
  ];
}
export function buildPackage() {
  const specs = retentionSpecs();
  const p = { title: '采集回执留存执行前置包', date: '2026-12-23', operator: 'liudi-s3', organ: 'collection+总线',
    specs, requiredReceipts: specs.length, registrar: REGISTRAR, retentionDays: RETENTION_DAYS,
    warnWindowDays: WARN_WINDOW_DAYS, graceDays: GRACE_DAYS, phases: RETENTION_PHASES, holdReasons: HOLD_REASONS,
    itemFields: ITEM_FIELDS, cap: RETENTION_CAP, rateCap: RETENTION_RATE_CAP,
    byLayer: Object.fromEntries(['registration', 'capture', 'lake', 'supply', 'acceptance', 'close', 'card'].map(l => [l, specs.filter(s => s.layer === l).length])),
    rulerSeats: { commander: specs.filter(s => s.rulerSeat === 'commander').length, james: specs.filter(s => s.rulerSeat === 'james').length },
    pinnedToSlip: specs.filter(s => s.pinnedToSlip).length, unpinned: specs.filter(s => !s.pinnedToSlip).length,
    gates: ['评估席分级：登记席liudi-s3全量/指挥官本席60封/James只汇总计数明细挡/公开未知席挡（提案）', '只评已归档封，未归档/未钉held显not-archived不冒充', '保留2555天、剩余≤90天预警、到期30天宽限（均提案）', '过宽限且指挥官+James双批齐才列删除候选，候选永不在本包删除', '冻结因白名单4种压过到期；未钉未裁显held45、计入20不进留存执行（提案）', '延期须指挥官批；行白名单7字段不带凭证与证据内容、指纹钉审计规格', '单次上限65封、同席限速10次、夜里/离线挂队（提案）', '评估只读不改状态不覆盖不删原件、重复评估幂等、retentionRef异评复用无效', '留存评估≠已到期删除≠已删除≠已销账≠下批自动解锁'],
    scenes: scenes(), trueEvaluations: 0, trueCounted: 0, trueDeleted: 0, closed: 0, nextBatchUnlocked: 0, executable: false,
    verdict: 'receipt-retention-execution-precondition-awaiting-evaluations', completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, inLake: false, supplied: false, charging: false, price: null,
    registered: false, captured: false, paid: false, executed: false, dispatched: false, deployed: false, accepted: false, cardShown: false, deleted: false, ruling: null,
    nextStep: '待指挥官裁：评估席分级与11字段/留存闸口径、预警90天/宽限30天窗口、冻结因白名单与未钉冻结口径、延期批席、双批候选后真删除执行面与登记落点、单次65封与限速10次；C波三路与涉钱商用售卖/真删除面升James，裁前不弹卡不派发不销账不收费不删除' };
  p.fingerprint = sha(JSON.stringify(specs.map(s => [s.id, s.fingerprint])));
  return p;
}
export function validate(p = buildPackage()) {
  const errs = [], fresh = buildPackage();
  if (p.fingerprint !== fresh.fingerprint) errs.push('fingerprint-drift');
  if (p.requiredReceipts !== 65 || p.pinnedToSlip !== 30 || p.unpinned !== 35 || p.gates?.length !== 9 || p.phases?.length !== 6 || p.holdReasons?.length !== 4) errs.push('specs-gates');
  if (p.rulerSeats.commander !== 60 || p.rulerSeats.james !== 5) errs.push('seats');
  if (new Set(p.specs.map(s => s.fingerprint)).size !== 65) errs.push('fingerprint-unique');
  const sc = Object.fromEntries((p.scenes || []).map(s => [s.id, s]));
  if (sc['not-archived65']?.phases?.['not-archived'] !== 65 || !sc['not-archived65']?.valid) errs.push('scene-not-archived');
  if (sc['all-archived-active65']?.phases?.active !== 65 || sc['all-archived-active65']?.archived !== 65 || sc['all-archived-active65']?.closed !== 0) errs.push('scene-active');
  if (sc['warn-window65']?.phases?.warn !== 65 || sc['expired-grace65']?.phases?.['expired-grace'] !== 65) errs.push('scene-warn-grace');
  if (sc['past-grace-no-dual-approval-candidate0']?.deleteCandidates !== 0) errs.push('scene-no-dual');
  if (sc['past-grace-dual-approval-candidate65-deleted0']?.deleteCandidates !== 65 || sc['past-grace-dual-approval-candidate65-deleted0']?.deleted !== 0) errs.push('scene-candidate');
  if (sc['unpinned-unruled-held45-counted20']?.held !== 45 || sc['unpinned-unruled-held45-counted20']?.counted !== 20 || sc['unpinned-unruled-held45-counted20']?.phases?.active !== 20 || sc['unpinned-unruled-held45-counted20']?.phases?.['not-archived'] !== 45) errs.push('scene-unpinned-frozen');
  if (sc['hold-overrides-expiry']?.phases?.['held-frozen'] !== 3 || sc['hold-overrides-expiry']?.deleteCandidates !== 0) errs.push('scene-hold');
  if (sc['commander-own-seat60']?.evaluated !== 60 || sc['extension-approved-active']?.phases?.active !== 3) errs.push('scene-seats-extension');
  if (sc['duplicate-evaluation-idempotent']?.duplicateEvaluations !== 1 || !sc['duplicate-evaluation-idempotent']?.valid) errs.push('scene-duplicate');
  if (sc['night-queue-held']?.queued !== 1 || sc['offline-queue-held']?.queued !== 1) errs.push('scene-queue');
  for (const id of ['commander-cross-seat-blocked', 'james-detail-blocked', 'extension-unapproved-blocked', 'public-blocked', 'unknown-evaluator-blocked', 'purpose-missing', 'unknown-receipt', 'age-invalid', 'hold-reason-invalid', 'extra-field-blocked', 'fingerprint-drift', 'delete-now-blocked', 'rate-cap-exceeded', 'ref-reused-different', 'field-missing', 'credential-key', 'closed-claim'])
    if (!sc[id]?.invalidEvaluations) errs.push(`scene-${id}`);
  if (p.trueEvaluations !== 0 || p.trueCounted !== 0 || p.trueDeleted !== 0 || p.closed !== 0 || p.nextBatchUnlocked !== 0 || p.executable) errs.push('true-state');
  if (p.completeThreeLocks !== '0/17' || p.registration !== '0/83' || p.price !== null || p.charging || p.accepted || p.dispatched || p.cardShown || p.deleted) errs.push('boundary');
  return errs;
}
export function renderPage(p = buildPackage()) {
  return `# 采集回执留存执行前置包（2026-12-23，未发送）\n\n判定 \`${p.verdict}\`：65封留存规格，只评已归档封；保留2555天、预警90天、宽限30天（提案），过宽限双批齐才列删除候选且永不在本包删除，冻结压过到期、未钉未裁显held45计入20，延期须指挥官批，评估席分级提案、行白名单7字段，夜里/离线挂队，重复评估幂等。\n\n真评估0、真计入0、真删除0、三锁0/17、登记0/83、price=null。留存评估≠已删除≠已销账。\n\n${p.nextStep}。不自销账，待指挥官验收。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (['--dispatch', '--register', '--close', '--show-card', '--accept', '--supply', '--capture', '--archive', '--delete', '--query', '--export', '--import', '--audit', '--evaluate'].some(f => process.argv.includes(f))) { console.error('拒绝：只读前置包不派发不弹卡不销账不删除不真评估'); process.exit(2); }
  const p = buildPackage(), errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-receipt-retention-execution-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-receipt-retention-execution-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ verdict: p.verdict, requiredReceipts: p.requiredReceipts, pinnedToSlip: p.pinnedToSlip, unpinned: p.unpinned, scenes: p.scenes, fingerprint: p.fingerprint, errs }, null, 2));
  process.exit(errs.length ? 1 : 0);
}
