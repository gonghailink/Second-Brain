// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 回执投递前置deliverySpecs()65封+deliveryGate()真调用判可回送集（pending/invalid/held）与计入；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费
// ③输出: 采集回执回送前置包——带条件/驳回/缓办/改批pending封、投递invalid隔离封、未钉35封held怎样回送裁席重裁，谁回送/回送至谁/字段指纹/通道/已计入与未确认能不能回送/回送环上限/重发新信旧封作废/重复幂等/夜里离线挂队
// ④唯一操作人: liudi-s3（登记席回送，裁席自退自收不算）；不自销账不自验收，待指挥官验收；C波三路（登记层James5封）与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真回送0、真投递0、真计入0、完整三锁0/17、登记0/83如实标，回送≠终裁≠已计入≠已销账
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deliverySpecs, deliveryGate, REGISTRAR } from './sansuo-receipt-delivery-precondition-core.mjs';
import { confirmationSpecs } from './sansuo-receipt-confirmation-precondition-core.mjs';
import { CHANNEL } from './sansuo-receipt-arrival-precondition-core.mjs';
import { receiptSpecs } from './sansuo-full-chain-receipt-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex').slice(0, 12);
export const MAX_LOOPS = 2; // 提案：回送环上限2次，超限挂人工，未裁
export const RETURN_CAUSES = ['conditional', 'rejected', 'deferred', 'amended', 'invalid-delivery', 'unpinned-held', 'attempt-over-max'];
let cache = null;
export function returnSpecs() {
  if (cache) return cache;
  cache = deliverySpecs().map(s => {
    const spec = { id: s.id, layer: s.layer, kind: s.kind, rulerSeat: s.rulerSeat, pinnedToSlip: s.pinnedToSlip,
      seq: s.seq, returner: REGISTRAR, returnTo: s.rulerSeat, channel: CHANNEL, maxLoops: MAX_LOOPS, causes: RETURN_CAUSES,
      returnFields: ['id', 'letterRef', 'returnRef', 'returner', 'returnTo', 'cause', 'loop', 'channel', 'deliveryFingerprint', 'resendNewLetterDeclared', 'registrar'],
      deliveryFingerprint: s.fingerprint, onFile: false };
    spec.fingerprint = sha(JSON.stringify(spec));
    return spec;
  });
  return cache;
}
// 回送闸：真调用deliveryGate得counted/held/invalid，pending按到场decision分类；只有可回送集准回送，不复制投递/到场/确认判定
export function returnGate(deliveries = [], arrivals = [], acks = [], returns = [], opts = {}) {
  const specs = returnSpecs(), byId = Object.fromEntries(specs.map(s => [s.id, s]));
  const empty = { valid: false, counted: 0, held: 0, returned: 0, invalidReturns: [], duplicateReturns: 0, queued: 0, closed: 0, nextBatchUnlocked: 0, executable: false };
  if (![deliveries, arrivals, acks, returns].every(Array.isArray)) return { ...empty, invalidReturns: [{ id: null, why: 'not-array' }] };
  const base = deliveryGate(deliveries, arrivals, acks, opts);
  const countedIds = new Set(base.countedIds || []), heldIds = new Set(base.heldIds || []);
  const invalidDeliveryIds = new Set((base.invalidDeliveries || []).map(x => x.id));
  const overMaxIds = new Set((base.invalidDeliveries || []).filter(x => x.why === 'attempt-over-max-hold-manual').map(x => x.id));
  const arrivalById = new Map(); for (const e of arrivals) if (e?.id && !arrivalById.has(e.id)) arrivalById.set(e.id, e);
  const ackedIds = new Set(acks.map(a => a?.id));
  const causeOf = id => {
    const dec = arrivalById.get(id)?.decision;
    if (['conditional', 'reject', 'deferred', 'amended'].includes(dec)) return dec === 'reject' ? 'rejected' : dec;
    if (overMaxIds.has(id)) return 'attempt-over-max';
    if (invalidDeliveryIds.has(id)) return 'invalid-delivery';
    if (heldIds.has(id)) return 'unpinned-held';
    return null;
  };
  const invalidReturns = [], returnedIds = new Set(), returnRefOwner = new Map();
  let duplicateReturns = 0, queued = 0;
  for (const r of returns) {
    const spec = byId[r?.id];
    const bad = why => invalidReturns.push({ id: r?.id ?? null, why });
    if (!spec) { bad('unknown-receipt'); continue; }
    if (['token', 'password', 'secret', 'apiKey'].some(k => k in r)) { bad('credential-key'); continue; }
    if (r.price != null || r.chargingClaim || r.closedClaim || r.commercialClaim) { bad('price-closed-or-commercial-claim'); continue; }
    if (r.returner === spec.rulerSeat) { bad('ruler-self-return'); continue; }
    if (r.returner !== REGISTRAR) { bad('returner-not-registrar'); continue; }
    if (r.returnTo !== spec.returnTo) { bad('return-to-not-ruler-seat'); continue; }
    if (r.channel !== CHANNEL) { bad('channel-not-mesh-repo-events'); continue; }
    if (!RETURN_CAUSES.includes(r.cause)) { bad('cause-invalid'); continue; }
    if (r.deliveryFingerprint !== spec.deliveryFingerprint) { bad('fingerprint-drift'); continue; }
    if (!r.letterRef || r.letterRef !== arrivalById.get(r.id)?.letterRef) { bad('letter-ref-mismatch'); continue; }
    if (!r.resendNewLetterDeclared) { bad('resend-new-letter-not-declared'); continue; }
    if (!Number.isInteger(r.loop) || r.loop < 1) { bad('loop-invalid'); continue; }
    if (r.loop > MAX_LOOPS) { bad('loop-over-max-hold-manual'); continue; }
    if (countedIds.has(r.id)) { bad('counted-receipt-not-returnable'); continue; }
    if (!arrivalById.has(r.id)) { bad('absent-receipt-not-returnable'); continue; }
    const want = causeOf(r.id);
    if (!want) { bad(ackedIds.has(r.id) ? 'not-returnable' : 'unacked-not-returnable'); continue; }
    if (r.cause !== want) { bad('cause-mismatch'); continue; }
    if (!r.returnRef) { bad('return-ref-missing'); continue; }
    const owner = returnRefOwner.get(r.returnRef);
    if (owner && owner !== r.id) { bad('return-ref-reused-across-receipts'); continue; }
    if (returnedIds.has(r.id)) { duplicateReturns++; continue; }
    if (r.night || r.offline) { queued++; continue; }
    returnRefOwner.set(r.returnRef, r.id); returnedIds.add(r.id);
  }
  return { valid: invalidReturns.length === 0, counted: base.counted, countedIds: [...countedIds], held: base.held,
    returned: returnedIds.size, returnedIds: [...returnedIds], invalidReturns, duplicateReturns, queued,
    closed: 0, nextBatchUnlocked: 0, executable: false };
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
const simReturn = (spec, cause) => ({ id: spec.id, letterRef: `SIM-${spec.id}`, returnRef: `RTN-${spec.id}`,
  returner: REGISTRAR, returnTo: spec.returnTo, cause, loop: 1, channel: CHANNEL,
  deliveryFingerprint: spec.deliveryFingerprint, resendNewLetterDeclared: true, registrar: REGISTRAR });
export function scenes() {
  const specs = returnSpecs(), all = simArrivals(specs), acks = simAcks(specs, all), dlv = simDeliveries(specs);
  const first = all[0], firstAck = acks[0], firstDlv = dlv[0], firstSpec = specs[0];
  const pick = x => ({ valid: x.valid, counted: x.counted, held: x.held, returned: x.returned,
    invalidReturns: x.invalidReturns.length, duplicateReturns: x.duplicateReturns, queued: x.queued,
    closed: x.closed, nextBatchUnlocked: x.nextBatchUnlocked });
  const pendingScene = (decision, cause) => pick(returnGate([firstDlv], [{ ...first, decision, conditional: decision === 'conditional' }], [firstAck], [simReturn(firstSpec, cause)]));
  const unpinned = specs.filter(s => !s.pinnedToSlip);
  return [
    { id: 'none', ...pick(returnGate([], [], [], [])) },
    { id: 'conditional-returned', ...pendingScene('conditional', 'conditional') },
    { id: 'rejected-returned', ...pendingScene('reject', 'rejected') },
    { id: 'deferred-returned', ...pendingScene('deferred', 'deferred') },
    { id: 'amended-returned', ...pendingScene('amended', 'amended') },
    { id: 'invalid-delivery-returned', ...pick(returnGate([{ ...firstDlv, channel: 'chat-relay' }], [first], [firstAck], [simReturn(firstSpec, 'invalid-delivery')])) },
    { id: 'attempt-over-max-returned', ...pick(returnGate([{ ...firstDlv, attempt: 4 }], [first], [firstAck], [simReturn(firstSpec, 'attempt-over-max')])) },
    { id: 'unpinned-held-returned-counted-unchanged', ...pick(returnGate(dlv, all, acks, unpinned.map(s => simReturn(s, 'unpinned-held')))) },
    { id: 'counted-receipt-return-blocked', ...pick(returnGate([firstDlv], [first], [firstAck], [simReturn(firstSpec, 'conditional')])) },
    { id: 'unacked-return-blocked', ...pick(returnGate([firstDlv], [first], [], [simReturn(firstSpec, 'conditional')])) },
    { id: 'absent-return-blocked', ...pick(returnGate([], [], [], [simReturn(firstSpec, 'conditional')])) },
    { id: 'duplicate-return-idempotent', ...pick(returnGate([firstDlv], [{ ...first, decision: 'conditional', conditional: true }], [firstAck], [simReturn(firstSpec, 'conditional'), simReturn(firstSpec, 'conditional')])) },
    { id: 'return-ref-reused-across-receipts', ...pick(returnGate([firstDlv, dlv[1]], [{ ...first, decision: 'conditional', conditional: true }, { ...all[1], decision: 'conditional', conditional: true }], [firstAck, acks[1]], [simReturn(firstSpec, 'conditional'), { ...simReturn(specs[1], 'conditional'), returnRef: `RTN-${firstSpec.id}` }])) },
    { id: 'ruler-self-return', ...pick(returnGate([firstDlv], [{ ...first, decision: 'conditional', conditional: true }], [firstAck], [{ ...simReturn(firstSpec, 'conditional'), returner: 'commander' }])) },
    { id: 'return-to-not-ruler', ...pick(returnGate([firstDlv], [{ ...first, decision: 'conditional', conditional: true }], [firstAck], [{ ...simReturn(firstSpec, 'conditional'), returnTo: 'james' }])) },
    { id: 'chat-channel-return', ...pick(returnGate([firstDlv], [{ ...first, decision: 'conditional', conditional: true }], [firstAck], [{ ...simReturn(firstSpec, 'conditional'), channel: 'chat-relay' }])) },
    { id: 'cause-mismatch', ...pick(returnGate([firstDlv], [{ ...first, decision: 'conditional', conditional: true }], [firstAck], [simReturn(firstSpec, 'rejected')])) },
    { id: 'loop-2-returned', ...pick(returnGate([firstDlv], [{ ...first, decision: 'conditional', conditional: true }], [firstAck], [{ ...simReturn(firstSpec, 'conditional'), loop: 2 }])) },
    { id: 'loop-over-max-hold-manual', ...pick(returnGate([firstDlv], [{ ...first, decision: 'conditional', conditional: true }], [firstAck], [{ ...simReturn(firstSpec, 'conditional'), loop: 3 }])) },
    { id: 'resend-new-letter-not-declared', ...pick(returnGate([firstDlv], [{ ...first, decision: 'conditional', conditional: true }], [firstAck], [{ ...simReturn(firstSpec, 'conditional'), resendNewLetterDeclared: false }])) },
    { id: 'night-return-queued', ...pick(returnGate([firstDlv], [{ ...first, decision: 'conditional', conditional: true }], [firstAck], [{ ...simReturn(firstSpec, 'conditional'), night: true }])) },
    { id: 'offline-return-queued', ...pick(returnGate([firstDlv], [{ ...first, decision: 'conditional', conditional: true }], [firstAck], [{ ...simReturn(firstSpec, 'conditional'), offline: true }])) },
    { id: 'fingerprint-drift', ...pick(returnGate([firstDlv], [{ ...first, decision: 'conditional', conditional: true }], [firstAck], [{ ...simReturn(firstSpec, 'conditional'), deliveryFingerprint: 'deadbeef0000' }])) },
    { id: 'unknown-receipt-return', ...pick(returnGate([firstDlv], [first], [firstAck], [{ ...simReturn(firstSpec, 'conditional'), id: 'NOPE' }])) },
    { id: 'credential-key-return', ...pick(returnGate([firstDlv], [{ ...first, decision: 'conditional', conditional: true }], [firstAck], [{ ...simReturn(firstSpec, 'conditional'), token: 'x' }])) },
    { id: 'closed-claim-return', ...pick(returnGate([firstDlv], [{ ...first, decision: 'conditional', conditional: true }], [firstAck], [{ ...simReturn(firstSpec, 'conditional'), closedClaim: true }])) },
  ];
}
export function buildPackage() {
  const specs = returnSpecs();
  const p = { title: '采集回执回送前置包', date: '2026-12-23', operator: 'liudi-s3', organ: 'collection+总线',
    specs, requiredReceipts: specs.length, channel: CHANNEL, maxLoops: MAX_LOOPS, causes: RETURN_CAUSES, registrar: REGISTRAR,
    byLayer: Object.fromEntries(['registration', 'capture', 'lake', 'supply', 'acceptance', 'close', 'card'].map(l => [l, specs.filter(s => s.layer === l).length])),
    rulerSeats: { commander: specs.filter(s => s.rulerSeat === 'commander').length, james: specs.filter(s => s.rulerSeat === 'james').length },
    pinnedToSlip: specs.filter(s => s.pinnedToSlip).length, unpinned: specs.filter(s => !s.pinnedToSlip).length,
    gates: ['回送席=登记席liudi-s3退回裁席、裁席自退自收不算（提案）', '回送11字段钉投递规格指纹（提案）', '通道唯一mesh-repo-events、聊天转述不算回送（提案）', '回送因7种：带条件/驳回/缓办/改批/投递invalid/未钉held/重试超限，须与实况对版', '已计入封不回送、未确认抢先回送挡、缺席封挡', '重复回送幂等不双计、returnRef跨封复用无效', '回送环上限2次、超限挂人工（提案）', '重发须新letterRef、旧封作废，须声明', '夜里/离线挂队不连环重试、不计回送', '回送≠终裁≠已计入≠已销账≠下批自动解锁'],
    scenes: scenes(), trueReturned: 0, trueDelivered: 0, trueCounted: 0, closed: 0, nextBatchUnlocked: 0, executable: false,
    verdict: 'receipt-return-precondition-awaiting-returns', completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, inLake: false, supplied: false, charging: false, price: null,
    registered: false, captured: false, paid: false, executed: false, dispatched: false, deployed: false, accepted: false, cardShown: false, ruling: null,
    nextStep: '待指挥官裁：回送席=登记席与11字段/通道唯一口径、回送因7种与可回送集口径、回送环上限2次与超限挂人工口径、重发新信旧封作废与夜里/离线挂队口径、未钉35封回送标注挂起是否硬挡、登记落点；C波三路与涉钱商用售卖面升James，裁前不弹卡不派发不销账不收费' };
  p.fingerprint = sha(JSON.stringify(specs.map(s => [s.id, s.fingerprint])));
  return p;
}
export function validate(p = buildPackage()) {
  const errs = [], fresh = buildPackage();
  if (p.fingerprint !== fresh.fingerprint) errs.push('fingerprint-drift');
  if (p.requiredReceipts !== 65 || p.pinnedToSlip !== 30 || p.unpinned !== 35 || p.gates?.length !== 10 || p.causes?.length !== 7) errs.push('specs-gates');
  if (p.rulerSeats.commander !== 60 || p.rulerSeats.james !== 5) errs.push('seats');
  if (new Set(p.specs.map(s => s.fingerprint)).size !== 65) errs.push('fingerprint-unique');
  const sc = Object.fromEntries((p.scenes || []).map(s => [s.id, s]));
  for (const id of ['conditional-returned', 'rejected-returned', 'deferred-returned', 'amended-returned', 'invalid-delivery-returned', 'attempt-over-max-returned', 'loop-2-returned'])
    if (sc[id]?.returned !== 1 || sc[id]?.counted !== 0) errs.push(`scene-${id}`);
  if (sc['unpinned-held-returned-counted-unchanged']?.returned !== 35 || sc['unpinned-held-returned-counted-unchanged']?.counted !== 20 || sc['unpinned-held-returned-counted-unchanged']?.held !== 45) errs.push('scene-unpinned');
  if (sc['counted-receipt-return-blocked']?.counted !== 1 || !sc['counted-receipt-return-blocked']?.invalidReturns) errs.push('scene-counted-blocked');
  if (sc['duplicate-return-idempotent']?.returned !== 1 || sc['duplicate-return-idempotent']?.duplicateReturns !== 1) errs.push('scene-duplicate');
  if (sc['night-return-queued']?.queued !== 1 || sc['night-return-queued']?.returned !== 0 || sc['offline-return-queued']?.queued !== 1) errs.push('scene-queued');
  for (const id of ['unacked-return-blocked', 'absent-return-blocked', 'return-ref-reused-across-receipts', 'ruler-self-return', 'return-to-not-ruler', 'chat-channel-return', 'cause-mismatch', 'loop-over-max-hold-manual', 'resend-new-letter-not-declared', 'fingerprint-drift', 'unknown-receipt-return', 'credential-key-return', 'closed-claim-return'])
    if (!sc[id]?.invalidReturns) errs.push(`scene-${id}`);
  if (p.trueReturned !== 0 || p.trueDelivered !== 0 || p.trueCounted !== 0 || p.closed !== 0 || p.nextBatchUnlocked !== 0 || p.executable) errs.push('true-state');
  if (p.completeThreeLocks !== '0/17' || p.registration !== '0/83' || p.price !== null || p.charging || p.accepted || p.dispatched || p.cardShown) errs.push('boundary');
  return errs;
}
export function renderPage(p = buildPackage()) {
  return `# 采集回执回送前置包（2026-12-23，未发送）\n\n判定 \`${p.verdict}\`：65封回送规格，回送席提案=登记席退回裁席、裁席自退不算，通道唯一信即门铃仓内信件，回送因7种须与实况对版，已计入封不回送、未确认抢先挡，回送环上限2次超限挂人工，重发须新信旧封作废，夜里/离线挂队。未钉35封held回送标注挂起不改计入（全投递全确认未钉未裁计20、held45、回送35）。\n\n真回送0、真投递0、真计入0、三锁0/17、登记0/83、price=null。回送≠终裁≠已计入≠已销账。\n\n${p.nextStep}。不自销账，待指挥官验收。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (['--dispatch', '--register', '--close', '--show-card', '--accept', '--supply', '--capture', '--deliver', '--return'].some(f => process.argv.includes(f))) { console.error('拒绝：只读前置包不派发不弹卡不销账不真回送'); process.exit(2); }
  const p = buildPackage(), errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-receipt-return-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-receipt-return-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ verdict: p.verdict, requiredReceipts: p.requiredReceipts, pinnedToSlip: p.pinnedToSlip, unpinned: p.unpinned, scenes: p.scenes, fingerprint: p.fingerprint, errs }, null, 2));
  process.exit(errs.length ? 1 : 0);
}
