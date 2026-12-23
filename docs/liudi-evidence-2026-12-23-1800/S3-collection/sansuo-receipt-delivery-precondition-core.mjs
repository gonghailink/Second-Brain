// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 回执确认前置confirmationSpecs()65封+confirmationGate()真调用聚合（只有有效投递封才喂到场/确认计数）；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费
// ③输出: 采集回执投递前置包——谁能投递（裁席发信vs登记席自投自收）、投递字段/指纹钉版、通道唯一、重复投递/重试上限幂等、未派先投隔离、夜里不新投/离线挂队不连环重试、未钉35封投递先行确认仍held
// ④唯一操作人: liudi-s3（登记席，不自投）；不自销账不自验收，待指挥官验收；C波三路（登记层James5封）与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真投递0、真到场0、真确认0、真计入0、完整三锁0/17、登记0/83如实标，投递≠到场≠确认≠已计入≠已销账
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { confirmationSpecs, confirmationGate } from './sansuo-receipt-confirmation-precondition-core.mjs';
import { CHANNEL } from './sansuo-receipt-arrival-precondition-core.mjs';
import { receiptSpecs } from './sansuo-full-chain-receipt-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex').slice(0, 12);
export const MAX_ATTEMPTS = 3; // 提案：重试上限3次，超限挂人工，未裁
export const REGISTRAR = 'liudi-s3';
let cache = null;
export function deliverySpecs() {
  if (cache) return cache;
  cache = confirmationSpecs().map(s => {
    const spec = { id: s.id, layer: s.layer, kind: s.kind, rulerSeat: s.rulerSeat, pinnedToSlip: s.pinnedToSlip,
      seq: s.seq, deliverer: s.rulerSeat, registrar: REGISTRAR, channel: CHANNEL, maxAttempts: MAX_ATTEMPTS,
      deliveryFields: ['id', 'letterRef', 'deliveryRef', 'deliverer', 'channel', 'attempt', 'deliverySeq', 'confirmationFingerprint', 'dispatchedBefore', 'night', 'offline', 'queued', 'registrar'],
      confirmationFingerprint: s.fingerprint, onFile: false };
    spec.fingerprint = sha(JSON.stringify(spec));
    return spec;
  });
  return cache;
}
// 投递闸：逐封校验投递（发送侧），有效投递才把到场事件喂上游confirmationGate计数，不复制到场/确认/格式判定
export function deliveryGate(deliveries = [], arrivals = [], acks = [], opts = {}) {
  const specs = deliverySpecs(), byId = Object.fromEntries(specs.map(s => [s.id, s]));
  const empty = { valid: false, counted: 0, held: 0, waitingAck: 0, pending: 0, validDeliveries: 0, invalidDeliveries: [], duplicateDeliveries: 0, queued: 0, quarantined: 0, closed: 0, nextBatchUnlocked: 0, executable: false };
  if (!Array.isArray(deliveries) || !Array.isArray(arrivals) || !Array.isArray(acks)) return { ...empty, invalidDeliveries: [{ id: null, why: 'not-array' }] };
  const arrivalById = new Map();
  for (const e of arrivals) if (e?.id && !arrivalById.has(e.id)) arrivalById.set(e.id, e);
  const invalidDeliveries = [], deliveredIds = new Set(), deliveryRefOwner = new Map();
  let duplicateDeliveries = 0, queued = 0;
  for (const d of deliveries) {
    const spec = byId[d?.id];
    const bad = why => invalidDeliveries.push({ id: d?.id ?? null, why });
    if (!spec) { bad('unknown-receipt'); continue; }
    if (['token', 'password', 'secret', 'apiKey'].some(k => k in d)) { bad('credential-key'); continue; }
    if (d.price != null || d.chargingClaim) { bad('price-or-charging-claim'); continue; }
    if (d.closedClaim || d.commercialClaim) { bad('closed-or-commercial-claim'); continue; }
    if (d.deliverer === REGISTRAR) { bad('registrar-self-delivery'); continue; }
    if (d.deliverer !== spec.deliverer) { bad('deliverer-not-ruler-seat'); continue; }
    if (d.channel !== CHANNEL) { bad('channel-not-mesh-repo-events'); continue; }
    if (!d.dispatchedBefore) { bad('delivered-before-dispatch'); continue; }
    if (d.confirmationFingerprint !== spec.confirmationFingerprint) { bad('fingerprint-drift'); continue; }
    if (!d.letterRef || d.letterRef !== arrivalById.get(d.id)?.letterRef) { bad('letter-ref-mismatch'); continue; }
    if (!Number.isInteger(d.attempt) || d.attempt < 1) { bad('attempt-invalid'); continue; }
    if (d.attempt > MAX_ATTEMPTS) { bad('attempt-over-max-hold-manual'); continue; }
    if (!d.deliveryRef) { bad('delivery-ref-missing'); continue; }
    const owner = deliveryRefOwner.get(d.deliveryRef);
    if (owner && owner !== d.id) { bad('delivery-ref-reused-across-receipts'); continue; }
    if (deliveredIds.has(d.id)) { duplicateDeliveries++; continue; } // 重复投递幂等，不双计
    if (d.night || d.offline) { queued++; continue; } // 夜里不新投/离线挂队，不连环重试、不计入
    deliveryRefOwner.set(d.deliveryRef, d.id); deliveredIds.add(d.id);
  }
  const fedArrivals = arrivals.filter(e => deliveredIds.has(e.id));
  const fedAcks = acks.filter(a => deliveredIds.has(a.id));
  const r = confirmationGate(fedArrivals, fedAcks, opts);
  return { valid: invalidDeliveries.length === 0 && r.valid, counted: r.counted, countedIds: r.countedIds, held: r.held, heldIds: r.heldIds,
    waitingAck: r.waitingAck, pending: r.pending, validDeliveries: deliveredIds.size, validAcks: r.validAcks,
    invalidDeliveries, duplicateDeliveries, queued, quarantined: r.quarantined, seqGaps: r.seqGaps,
    closed: 0, nextBatchUnlocked: 0, executable: false };
}
const evidenceKindOf = id => receiptSpecs().find(r => r.id === id).evidenceKind;
const simArrivals = specs => specs.map(s => ({ id: s.id, layer: s.layer, letterRef: `SIM-${s.id}`, rulerSeat: s.rulerSeat,
  decision: 'approve', conditional: false, evidencePath: 'comms-methods/sim-evidence.md', evidenceKind: evidenceKindOf(s.id),
  verify: '1/0', registrar: REGISTRAR, arrivedDayOffset: 0, supersedes: null, channel: CHANNEL, seq: s.seq, acked: false, dispatchedBefore: true }));
const simAcks = (specs, arrivals) => specs.map((s, i) => ({ id: s.id, letterRef: arrivals.find(e => e.id === s.id).letterRef,
  ackRef: `ACK-${s.id}`, confirmer: REGISTRAR, ackSeq: 1000 + i,
  intakeFingerprint: confirmationSpecs().find(c => c.id === s.id).intakeFingerprint, ackType: 'receipt-ack' }));
const simDeliveries = specs => specs.map((s, i) => ({ id: s.id, letterRef: `SIM-${s.id}`, deliveryRef: `DLV-${s.id}`,
  deliverer: s.deliverer, channel: CHANNEL, attempt: 1, deliverySeq: i + 1, confirmationFingerprint: s.confirmationFingerprint,
  dispatchedBefore: true, night: false, offline: false, queued: false, registrar: REGISTRAR }));
export function scenes() {
  const specs = deliverySpecs(), all = simArrivals(specs), acks = simAcks(specs, all), dlv = simDeliveries(specs);
  const first = all[0], firstAck = acks[0], firstDlv = dlv[0];
  const jamesSpec = specs.find(s => s.rulerSeat === 'james');
  const jamesArr = all.find(e => e.id === jamesSpec.id), jamesAck = acks.find(a => a.id === jamesSpec.id), jamesDlv = dlv.find(d => d.id === jamesSpec.id);
  const pick = x => ({ valid: x.valid, counted: x.counted, held: x.held, waitingAck: x.waitingAck, pending: x.pending,
    validDeliveries: x.validDeliveries, invalidDeliveries: x.invalidDeliveries.length, duplicateDeliveries: x.duplicateDeliveries,
    queued: x.queued, closed: x.closed, nextBatchUnlocked: x.nextBatchUnlocked });
  return [
    { id: 'none', ...pick(deliveryGate([], [], [])) },
    { id: 'frontier-delivered-acked-counted', ...pick(deliveryGate([firstDlv], [first], [firstAck])) },
    { id: 'delivered-unacked-not-counted', ...pick(deliveryGate([firstDlv], [first], [])) },
    { id: 'arrived-acked-undelivered-not-counted', ...pick(deliveryGate([], [first], [firstAck])) },
    { id: 'all-65-delivered-acked-unpinned-unruled-held45', ...pick(deliveryGate(dlv, all, acks)) },
    { id: 'all-65-delivered-acked-unpinned-ruled-counted-not-closed', ...pick(deliveryGate(dlv, all, acks, { unpinnedRuled: true })) },
    { id: 'all-65-delivered-none-acked', ...pick(deliveryGate(dlv, all, [], { unpinnedRuled: true })) },
    { id: 'james-seat-delivered-acked-held-unpinned', ...pick(deliveryGate([jamesDlv], [jamesArr], [jamesAck])) },
    { id: 'duplicate-delivery-idempotent', ...pick(deliveryGate([firstDlv, { ...firstDlv }], [first], [firstAck])) },
    { id: 'delivery-ref-reused-across-receipts', ...pick(deliveryGate([firstDlv, { ...dlv[1], deliveryRef: firstDlv.deliveryRef }], [first, all[1]], [firstAck, acks[1]])) },
    { id: 'registrar-self-delivery', ...pick(deliveryGate([{ ...firstDlv, deliverer: REGISTRAR }], [first], [firstAck])) },
    { id: 'deliverer-not-ruler-seat', ...pick(deliveryGate([{ ...firstDlv, deliverer: 'james' }], [first], [firstAck])) },
    { id: 'commander-delivers-james-seat', ...pick(deliveryGate([{ ...jamesDlv, deliverer: 'commander' }], [jamesArr], [jamesAck])) },
    { id: 'chat-channel-delivery', ...pick(deliveryGate([{ ...firstDlv, channel: 'chat-relay' }], [first], [firstAck])) },
    { id: 'delivered-before-dispatch', ...pick(deliveryGate([{ ...firstDlv, dispatchedBefore: false }], [first], [firstAck])) },
    { id: 'retry-attempt-2-counted', ...pick(deliveryGate([{ ...firstDlv, attempt: 2 }], [first], [firstAck])) },
    { id: 'attempt-over-max-hold-manual', ...pick(deliveryGate([{ ...firstDlv, attempt: 4 }], [first], [firstAck])) },
    { id: 'night-delivery-queued', ...pick(deliveryGate([{ ...firstDlv, night: true }], [first], [firstAck])) },
    { id: 'offline-delivery-queued', ...pick(deliveryGate([{ ...firstDlv, offline: true }], [first], [firstAck])) },
    { id: 'fingerprint-drift', ...pick(deliveryGate([{ ...firstDlv, confirmationFingerprint: 'deadbeef0000' }], [first], [firstAck])) },
    { id: 'letter-ref-mismatch', ...pick(deliveryGate([{ ...firstDlv, letterRef: 'SIM-OTHER' }], [first], [firstAck])) },
    { id: 'pending-conditional-delivered-not-counted', ...pick(deliveryGate([firstDlv], [{ ...first, decision: 'conditional', conditional: true }], [firstAck])) },
    { id: 'unknown-receipt-delivery', ...pick(deliveryGate([{ ...firstDlv, id: 'NOPE' }], [first], [firstAck])) },
    { id: 'credential-key-delivery', ...pick(deliveryGate([{ ...firstDlv, token: 'x' }], [first], [firstAck])) },
    { id: 'closed-claim-delivery', ...pick(deliveryGate([{ ...firstDlv, closedClaim: true }], [first], [firstAck])) },
  ];
}
export function buildPackage() {
  const specs = deliverySpecs();
  const p = { title: '采集回执投递前置包', date: '2026-12-23', operator: 'liudi-s3', organ: 'collection+总线',
    specs, requiredReceipts: specs.length, channel: CHANNEL, maxAttempts: MAX_ATTEMPTS, registrar: REGISTRAR,
    byLayer: Object.fromEntries(['registration', 'capture', 'lake', 'supply', 'acceptance', 'close', 'card'].map(l => [l, specs.filter(s => s.layer === l).length])),
    rulerSeats: { commander: specs.filter(s => s.rulerSeat === 'commander').length, james: specs.filter(s => s.rulerSeat === 'james').length },
    pinnedToSlip: specs.filter(s => s.pinnedToSlip).length, unpinned: specs.filter(s => !s.pinnedToSlip).length,
    gates: ['投递席=裁席发信、登记席liudi-s3自投自收不算（提案）', '投递13字段钉确认规格指纹（提案）', '通道唯一mesh-repo-events、聊天转述不算投递（提案）', '未派先投隔离不计入', '重复投递幂等不双计、deliveryRef跨封复用无效', '重试上限3次、超限挂人工（提案）', '夜里不新投/离线挂队不连环重试、不计入', '未投递到场确认不计入（投递为计入前置）', '未钉35封投递先行确认仍held、投递不释放挂起', '投递齐≠到场≠确认≠已计入≠已销账≠下批自动解锁'],
    scenes: scenes(), trueDelivered: 0, trueArrived: 0, trueAcked: 0, trueCounted: 0, closed: 0, nextBatchUnlocked: 0, executable: false,
    verdict: 'receipt-delivery-precondition-awaiting-deliveries', completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, inLake: false, supplied: false, charging: false, price: null,
    registered: false, captured: false, paid: false, executed: false, dispatched: false, deployed: false, accepted: false, cardShown: false, ruling: null,
    nextStep: '待指挥官裁：投递席=裁席与13字段/通道唯一口径、重试上限3次与超限挂人工口径、夜里/离线挂队与重复投递幂等口径、未钉35封投递挂起是否硬挡、登记落点；C波三路与涉钱商用售卖面升James，裁前不弹卡不派发不销账不收费' };
  p.fingerprint = sha(JSON.stringify(specs.map(s => [s.id, s.fingerprint])));
  return p;
}
export function validate(p = buildPackage()) {
  const errs = [], fresh = buildPackage();
  if (p.fingerprint !== fresh.fingerprint) errs.push('fingerprint-drift');
  if (p.requiredReceipts !== 65 || p.pinnedToSlip !== 30 || p.unpinned !== 35 || p.gates?.length !== 10) errs.push('specs-gates');
  if (p.rulerSeats.commander !== 60 || p.rulerSeats.james !== 5) errs.push('seats');
  if (new Set(p.specs.map(s => s.fingerprint)).size !== 65) errs.push('fingerprint-unique');
  const sc = Object.fromEntries((p.scenes || []).map(s => [s.id, s]));
  if (sc['frontier-delivered-acked-counted']?.counted !== 1 || sc['delivered-unacked-not-counted']?.waitingAck !== 1) errs.push('scene-frontier');
  if (sc['arrived-acked-undelivered-not-counted']?.counted !== 0 || sc['arrived-acked-undelivered-not-counted']?.validDeliveries !== 0) errs.push('scene-undelivered');
  if (sc['all-65-delivered-acked-unpinned-unruled-held45']?.counted !== 20 || sc['all-65-delivered-acked-unpinned-unruled-held45']?.held !== 45 || sc['all-65-delivered-acked-unpinned-unruled-held45']?.validDeliveries !== 65) errs.push('scene-unpinned-held');
  if (sc['all-65-delivered-acked-unpinned-ruled-counted-not-closed']?.counted !== 65 || sc['all-65-delivered-acked-unpinned-ruled-counted-not-closed']?.closed !== 0) errs.push('scene-all');
  if (sc['all-65-delivered-none-acked']?.counted !== 0 || sc['all-65-delivered-none-acked']?.waitingAck !== 65) errs.push('scene-none-acked');
  if (sc['duplicate-delivery-idempotent']?.counted !== 1 || sc['duplicate-delivery-idempotent']?.duplicateDeliveries !== 1) errs.push('scene-duplicate');
  if (sc['retry-attempt-2-counted']?.counted !== 1) errs.push('scene-retry');
  if (sc['night-delivery-queued']?.queued !== 1 || sc['night-delivery-queued']?.counted !== 0 || sc['offline-delivery-queued']?.queued !== 1) errs.push('scene-queued');
  if (sc['pending-conditional-delivered-not-counted']?.pending !== 1 || sc['pending-conditional-delivered-not-counted']?.counted !== 0) errs.push('scene-pending');
  for (const id of ['delivery-ref-reused-across-receipts', 'registrar-self-delivery', 'deliverer-not-ruler-seat', 'commander-delivers-james-seat', 'chat-channel-delivery', 'delivered-before-dispatch', 'attempt-over-max-hold-manual', 'fingerprint-drift', 'letter-ref-mismatch', 'unknown-receipt-delivery', 'credential-key-delivery', 'closed-claim-delivery'])
    if (!sc[id]?.invalidDeliveries) errs.push(`scene-${id}`);
  if (p.trueDelivered !== 0 || p.trueArrived !== 0 || p.trueAcked !== 0 || p.trueCounted !== 0 || p.closed !== 0 || p.nextBatchUnlocked !== 0 || p.executable) errs.push('true-state');
  if (p.completeThreeLocks !== '0/17' || p.registration !== '0/83' || p.price !== null || p.charging || p.accepted || p.dispatched || p.cardShown) errs.push('boundary');
  return errs;
}
export function renderPage(p = buildPackage()) {
  return `# 采集回执投递前置包（2026-12-23，未发送）\n\n判定 \`${p.verdict}\`：65封投递规格，投递席提案=裁席发信、登记席自投不算，通道唯一信即门铃仓内信件，重复投递幂等、重试上限3次超限挂人工，夜里/离线挂队不计入，未钉35封投递先行确认仍held（全投递全确认未钉未裁只计20、held45）。\n\n真投递0、真到场0、真确认0、真计入0、三锁0/17、登记0/83、price=null。投递≠到场≠确认≠已计入≠已销账。\n\n${p.nextStep}。不自销账，待指挥官验收。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (['--dispatch', '--register', '--close', '--show-card', '--accept', '--supply', '--capture', '--deliver'].some(f => process.argv.includes(f))) { console.error('拒绝：只读前置包不派发不弹卡不销账不真投递'); process.exit(2); }
  const p = buildPackage(), errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-receipt-delivery-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-receipt-delivery-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ verdict: p.verdict, requiredReceipts: p.requiredReceipts, pinnedToSlip: p.pinnedToSlip, unpinned: p.unpinned, scenes: p.scenes, fingerprint: p.fingerprint, errs }, null, 2));
  process.exit(errs.length ? 1 : 0);
}
