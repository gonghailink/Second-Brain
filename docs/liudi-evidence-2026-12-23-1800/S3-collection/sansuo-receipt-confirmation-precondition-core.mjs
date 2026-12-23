// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 回执到场前置intakeSpecs()65封+intakeGate()真调用聚合（只有有效确认封才喂ack计入）；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费
// ③输出: 采集回执确认前置包——谁能确认、确认字段/指纹钉版、未到场先确认、对held/隔离封确认、重复确认幂等、裁席自确认、确认序号、未钉35封未裁确认先行仍held
// ④唯一操作人: liudi-s3（确认席=登记席，提案）；不自销账不自验收，待指挥官验收；C波三路（登记层James5封）与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真到场0、真确认0、真计入0、完整三锁0/17、登记0/83如实标，确认≠已登记≠已计入≠已销账
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { intakeSpecs, intakeGate, CHANNEL } from './sansuo-receipt-arrival-precondition-core.mjs';
import { receiptSpecs } from './sansuo-full-chain-receipt-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex').slice(0, 12);
export const ACK_TYPE = 'receipt-ack'; // 提案，未裁
export const CONFIRMER = 'liudi-s3'; // 提案：确认席=登记席≠裁席
let cache = null;
export function confirmationSpecs() {
  if (cache) return cache;
  cache = intakeSpecs().map(s => {
    const spec = { id: s.id, layer: s.layer, kind: s.kind, rulerSeat: s.rulerSeat, pinnedToSlip: s.pinnedToSlip,
      seq: s.seq, confirmer: CONFIRMER, ackType: ACK_TYPE,
      ackFields: ['id', 'letterRef', 'ackRef', 'confirmer', 'ackSeq', 'intakeFingerprint', 'ackType'],
      intakeFingerprint: s.fingerprint, onFile: false };
    spec.fingerprint = sha(JSON.stringify(spec));
    return spec;
  });
  return cache;
}
// 确认闸：逐封校验ack，有效确认才把到场事件acked置真喂上游intakeGate计数，不复制到场/格式判定
export function confirmationGate(arrivals = [], acks = [], opts = {}) {
  const specs = confirmationSpecs(), byId = Object.fromEntries(specs.map(s => [s.id, s]));
  const empty = { valid: false, counted: 0, held: 0, waitingAck: 0, pending: 0, validAcks: 0, invalidAcks: [], duplicateAcks: 0, quarantined: 0, closed: 0, nextBatchUnlocked: 0, executable: false };
  if (!Array.isArray(arrivals) || !Array.isArray(acks)) return { ...empty, invalidAcks: [{ id: null, why: 'not-array' }] };
  const arrivalById = new Map();
  for (const e of arrivals) if (e?.id && !arrivalById.has(e.id)) arrivalById.set(e.id, e);
  const invalidAcks = [], ackedIds = new Set(), ackRefOwner = new Map(); let duplicateAcks = 0;
  for (const a of acks) {
    const spec = byId[a?.id], arr = arrivalById.get(a?.id);
    const bad = why => invalidAcks.push({ id: a?.id ?? null, why });
    if (!spec) { bad('unknown-receipt'); continue; }
    if (['token', 'password', 'secret', 'apiKey'].some(k => k in a)) { bad('credential-key'); continue; }
    if (!arr) { bad('ack-before-arrival'); continue; }
    if (arr.channel !== CHANNEL || !arr.dispatchedBefore) { bad('ack-for-quarantined-arrival'); continue; }
    if (a.letterRef !== arr.letterRef) { bad('letter-ref-mismatch'); continue; }
    if (a.confirmer !== CONFIRMER) { bad(a.confirmer === spec.rulerSeat ? 'ruler-self-ack' : 'confirmer-not-registrar'); continue; }
    if (a.ackType !== ACK_TYPE) { bad('ack-type-mismatch'); continue; }
    if (a.intakeFingerprint !== spec.intakeFingerprint) { bad('fingerprint-drift'); continue; }
    if (!Number.isInteger(a.ackSeq) || a.ackSeq <= arr.seq) { bad('ack-seq-not-after-arrival'); continue; }
    if (!a.ackRef) { bad('ack-ref-missing'); continue; }
    const owner = ackRefOwner.get(a.ackRef);
    if (owner && owner !== a.id) { bad('ack-ref-reused-across-receipts'); continue; }
    if (ackedIds.has(a.id)) { duplicateAcks++; continue; } // 重复确认幂等，不双计
    ackRefOwner.set(a.ackRef, a.id); ackedIds.add(a.id);
  }
  const fed = arrivals.map(e => ({ ...e, acked: ackedIds.has(e.id) }));
  const r = intakeGate(fed, opts);
  return { valid: invalidAcks.length === 0 && r.valid, counted: r.counted, countedIds: r.countedIds, held: r.held, heldIds: r.heldIds,
    waitingAck: r.waitingAck, pending: r.pending, validAcks: ackedIds.size, invalidAcks, duplicateAcks,
    quarantined: r.quarantined.length, seqGaps: r.seqGaps, closed: 0, nextBatchUnlocked: 0, executable: false };
}
const evidenceKindOf = id => receiptSpecs().find(r => r.id === id).evidenceKind;
const simArrivals = specs => specs.map(s => ({ id: s.id, layer: s.layer, letterRef: `SIM-${s.id}`, rulerSeat: s.rulerSeat,
  decision: 'approve', conditional: false, evidencePath: 'comms-methods/sim-evidence.md', evidenceKind: evidenceKindOf(s.id),
  verify: '1/0', registrar: 'liudi-s3', arrivedDayOffset: 0, supersedes: null, channel: CHANNEL, seq: s.seq, acked: false, dispatchedBefore: true }));
const simAcks = (specs, arrivals) => specs.map((s, i) => ({ id: s.id, letterRef: arrivals.find(e => e.id === s.id).letterRef,
  ackRef: `ACK-${s.id}`, confirmer: CONFIRMER, ackSeq: 1000 + i, intakeFingerprint: s.intakeFingerprint, ackType: ACK_TYPE }));
export function scenes() {
  const specs = confirmationSpecs(), all = simArrivals(specs), acks = simAcks(specs, all), first = all[0], firstAck = acks[0];
  const pick = x => ({ valid: x.valid, counted: x.counted, held: x.held, waitingAck: x.waitingAck, pending: x.pending,
    validAcks: x.validAcks, invalidAcks: x.invalidAcks.length, duplicateAcks: x.duplicateAcks, closed: x.closed, nextBatchUnlocked: x.nextBatchUnlocked });
  const closeArr = all.find(e => e.layer === 'close'), closeAck = acks.find(a => a.id === closeArr.id);
  return [
    { id: 'none', ...pick(confirmationGate([], [])) },
    { id: 'frontier-arrived-acked-counted', ...pick(confirmationGate([first], [firstAck])) },
    { id: 'arrived-unacked-not-counted', ...pick(confirmationGate([first], [])) },
    { id: 'all-65-acked-unpinned-unruled-held45', ...pick(confirmationGate(all, acks)) },
    { id: 'all-65-acked-unpinned-ruled-counted-not-closed', ...pick(confirmationGate(all, acks, { unpinnedRuled: true })) },
    { id: 'all-65-arrived-none-acked', ...pick(confirmationGate(all, [], { unpinnedRuled: true })) },
    { id: 'ack-before-arrival', ...pick(confirmationGate([], [firstAck])) },
    { id: 'ack-for-held-close-still-held', ...pick(confirmationGate([closeArr], [closeAck], { unpinnedRuled: true })) },
    { id: 'ack-for-quarantined-chat-arrival', ...pick(confirmationGate([{ ...first, channel: 'chat-relay' }], [firstAck])) },
    { id: 'duplicate-ack-idempotent', ...pick(confirmationGate([first], [firstAck, { ...firstAck }])) },
    { id: 'ack-ref-reused-across-receipts', ...pick(confirmationGate([first, all[1]], [firstAck, { ...acks[1], ackRef: firstAck.ackRef }])) },
    { id: 'ruler-self-ack', ...pick(confirmationGate([first], [{ ...firstAck, confirmer: 'commander' }])) },
    { id: 'confirmer-not-registrar', ...pick(confirmationGate([first], [{ ...firstAck, confirmer: 'liudi-s2' }])) },
    { id: 'letter-ref-mismatch', ...pick(confirmationGate([first], [{ ...firstAck, letterRef: 'SIM-OTHER' }])) },
    { id: 'ack-seq-not-after-arrival', ...pick(confirmationGate([first], [{ ...firstAck, ackSeq: first.seq }])) },
    { id: 'fingerprint-drift', ...pick(confirmationGate([first], [{ ...firstAck, intakeFingerprint: 'deadbeef0000' }])) },
    { id: 'ack-type-mismatch', ...pick(confirmationGate([first], [{ ...firstAck, ackType: 'seen' }])) },
    { id: 'pending-conditional-acked-not-counted', ...pick(confirmationGate([{ ...first, decision: 'conditional', conditional: true }], [firstAck])) },
    { id: 'partial-ack-registration-layer', ...pick(confirmationGate(all.filter(e => e.layer === 'registration'), acks.filter(a => specs.find(s => s.id === a.id).layer === 'registration'))) },
    { id: 'unknown-receipt-ack', ...pick(confirmationGate([first], [{ ...firstAck, id: 'NOPE' }])) },
    { id: 'credential-key-ack', ...pick(confirmationGate([first], [{ ...firstAck, token: 'x' }])) },
    { id: 'closed-claim-arrival-acked', ...pick(confirmationGate([{ ...first, closedClaim: true }], [firstAck])) },
  ];
}
export function buildPackage() {
  const specs = confirmationSpecs();
  const p = { title: '采集回执确认前置包', date: '2026-12-23', operator: 'liudi-s3', organ: 'collection+总线',
    specs, requiredReceipts: specs.length, confirmer: CONFIRMER, ackType: ACK_TYPE,
    byLayer: Object.fromEntries(['registration', 'capture', 'lake', 'supply', 'acceptance', 'close', 'card'].map(l => [l, specs.filter(s => s.layer === l).length])),
    rulerSeats: { commander: specs.filter(s => s.rulerSeat === 'commander').length, james: specs.filter(s => s.rulerSeat === 'james').length },
    pinnedToSlip: specs.filter(s => s.pinnedToSlip).length, unpinned: specs.filter(s => !s.pinnedToSlip).length,
    gates: ['确认席=登记席liudi-s3≠裁席（提案）', '确认7字段钉到场规格指纹（提案）', '未到场先确认无效', '隔离到场（非门铃通道/未派先到）确认无效', 'held封确认有效但不释放held（乱序/未钉挂起照旧）', '重复确认幂等不双计', 'ackRef跨封复用无效', '裁席自确认/非登记席确认无效', '确认序号须后于到场序号（提案）', '确认齐≠已计入≠已销账≠下批自动解锁'],
    scenes: scenes(), trueArrived: 0, trueAcked: 0, trueCounted: 0, closed: 0, nextBatchUnlocked: 0, executable: false,
    verdict: 'receipt-confirmation-precondition-awaiting-acks', completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, inLake: false, supplied: false, charging: false, price: null,
    registered: false, captured: false, paid: false, executed: false, dispatched: false, deployed: false, accepted: false, cardShown: false, ruling: null,
    nextStep: '待指挥官裁：确认席与7字段/ackType口径、未到场先确认与held确认口径、重复确认幂等与序号口径、未钉35封确认挂起是否硬挡、登记落点；C波三路与涉钱商用售卖面升James，裁前不弹卡不派发不销账不收费' };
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
  if (sc['frontier-arrived-acked-counted']?.counted !== 1 || sc['arrived-unacked-not-counted']?.waitingAck !== 1) errs.push('scene-frontier');
  if (sc['all-65-acked-unpinned-unruled-held45']?.counted !== 20 || sc['all-65-acked-unpinned-unruled-held45']?.held !== 45 || sc['all-65-acked-unpinned-unruled-held45']?.validAcks !== 65) errs.push('scene-unpinned-held');
  if (sc['all-65-acked-unpinned-ruled-counted-not-closed']?.counted !== 65 || sc['all-65-acked-unpinned-ruled-counted-not-closed']?.closed !== 0) errs.push('scene-all');
  if (sc['all-65-arrived-none-acked']?.counted !== 0 || sc['all-65-arrived-none-acked']?.waitingAck !== 65) errs.push('scene-none-acked');
  if (sc['ack-for-held-close-still-held']?.validAcks !== 1 || sc['ack-for-held-close-still-held']?.held !== 1 || sc['ack-for-held-close-still-held']?.counted !== 0) errs.push('scene-held-ack');
  if (sc['duplicate-ack-idempotent']?.counted !== 1 || sc['duplicate-ack-idempotent']?.duplicateAcks !== 1) errs.push('scene-duplicate');
  if (sc['pending-conditional-acked-not-counted']?.pending !== 1 || sc['pending-conditional-acked-not-counted']?.counted !== 0) errs.push('scene-pending');
  if (sc['partial-ack-registration-layer']?.counted !== 20 || sc['partial-ack-registration-layer']?.validAcks !== 20) errs.push('scene-partial');
  for (const id of ['ack-before-arrival', 'ack-for-quarantined-chat-arrival', 'ack-ref-reused-across-receipts', 'ruler-self-ack', 'confirmer-not-registrar', 'letter-ref-mismatch', 'ack-seq-not-after-arrival', 'fingerprint-drift', 'ack-type-mismatch', 'unknown-receipt-ack', 'credential-key-ack'])
    if (!sc[id]?.invalidAcks) errs.push(`scene-${id}`);
  if (p.trueArrived !== 0 || p.trueAcked !== 0 || p.trueCounted !== 0 || p.closed !== 0 || p.nextBatchUnlocked !== 0 || p.executable) errs.push('true-state');
  if (p.completeThreeLocks !== '0/17' || p.registration !== '0/83' || p.price !== null || p.charging || p.accepted || p.dispatched || p.cardShown) errs.push('boundary');
  return errs;
}
export function renderPage(p = buildPackage()) {
  return `# 采集回执确认前置包（2026-12-23，未发送）\n\n判定 \`${p.verdict}\`：65封确认规格，确认席提案=登记席liudi-s3≠裁席，未确认不计入，重复确认幂等，未到先确认/隔离封确认无效，held封确认不释放挂起（全确认未钉未裁只计20、held45）。\n\n真到场0、真确认0、真计入0、三锁0/17、登记0/83、price=null。确认≠已登记≠已计入≠已销账。\n\n${p.nextStep}。不自销账，待指挥官验收。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (['--dispatch', '--register', '--close', '--show-card', '--accept', '--supply', '--capture', '--ack'].some(f => process.argv.includes(f))) { console.error('拒绝：只读前置包不派发不弹卡不销账不真确认'); process.exit(2); }
  const p = buildPackage(), errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-receipt-confirmation-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-receipt-confirmation-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ verdict: p.verdict, requiredReceipts: p.requiredReceipts, pinnedToSlip: p.pinnedToSlip, unpinned: p.unpinned, scenes: p.scenes, fingerprint: p.fingerprint, errs }, null, 2));
  process.exit(errs.length ? 1 : 0);
}
