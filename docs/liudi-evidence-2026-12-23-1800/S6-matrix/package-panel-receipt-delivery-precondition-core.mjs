// 套餐回执投递前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入——回执确认 confirmationSpecs/
//        receiptConfirmationGate（36封/78单/零预期42）；回读确认
//        status 对版；投递仅 SIM-ONLY 模拟（真派发0真投递0
//        真到场0真确认0）；口径 CMD20261223052/053+
//        LIUDI20261223081，price=null；不复制计入判定不改上游
//  输出：投递规格36封（脚本登记12+句式登记12+裁定7+点亮5，
//        裁席全commander，价格1封 James 全链外单独）；逐封
//        10字段；投递席=裁席commander、登记席liudi-s6自投递
//        无效、渠道 mesh-repo-events、聊天转达无效、重试上限
//        3次、夜里/离线挂队不投递、deliveryRef独立、重复
//        投递幂等、未投递回执不进确认计入（均提案）；投递闸
//        receiptDeliveryGate() 十一闸提案；判定
//        receipt-delivery-precondition-awaiting-deliveries
//  字段：specs[]；scenarios[]；totals；trueDispatched=0；
//        delivered=0；arrived=0；confirmed=0；counted=0；
//        queued=0；closed=0；nextBatchUnlocked=0；
//        appendedDrafts=0/15；litDrafts=0/15；
//        pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted=false
//  错误态：上游确认/到场闸错误逐名透传 + delivery_unknown_step:*/
//        deliverer_not_ruler:*/registrar_self_delivery:*/
//        delivery_channel_invalid:*/delivery_ref_reused/
//        retry_cap_exceeded:*/night_queued/offline_queued/
//        undelivered_not_counted:*/closed_claim/appended_claim/
//        next_batch_unlock_claim/charging_claim/executable_claim/
//        credential_key:*/price_field
//  验收数：verify-package-panel-receipt-delivery-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不放行不派发不预告不弹卡
//       不追加本体不点亮不部署不公开不收费不自销账；投递齐
//       ≠已到场≠已确认≠已计入≠已追加≠已点亮≠已销账≠
//       下批解锁≠可收费；投递席/渠道/重试/挂队口径待指挥官裁；
//       价格1封 James 单独，price=null，军师API不外卖。
// 真缺口：确认只判确认席/序号/ackRef/waitingAck——36封逐封
// 投递规格（投递席=裁席/登记席自投递无效/渠道/重试上限/
// 夜里离线挂队/deliveryRef独立/未投递不计入）此前无一处
// 实算；同名件施工前文件0、开关账「套餐回执投递」命中0。
import { writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { confirmationSpecs, receiptConfirmationGate }
  from './package-panel-receipt-confirmation-precondition-core.mjs';
import { arrivalSpecs }
  from './package-panel-receipt-arrival-precondition-core.mjs';
import { RECEIPT_SPECS }
  from './package-panel-dispatch-receipt-full-chain-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey',
  'api_key', 'credential', 'privateKey', 'accessKey'];
export const DELIVERY_FIELDS = ['step', 'letterRef', 'deliveryRef',
  'deliverer', 'channel', 'attempt', 'deliverySeq', 'night',
  'offline', 'confirmationFingerprint'];
const specs0 = confirmationSpecs();
const arrival0 = arrivalSpecs();

export function deliverySpecs() {
  return specs0.map((s) => ({
    seq: s.seq, step: s.step, kind: s.kind, layer: s.layer,
    ruler: s.ruler, deliverer: 'commander',
    channel: 'mesh-repo-events', retryCap: 3,
    confirmationFingerprint: s.fingerprint,
    fingerprint: sha([s.step, s.fingerprint, 'commander'].join('|'))
      .slice(0, 12),
  }));
}

const receiptOf = (s) => ({ step: s.step,
  letterRef: `SIM-RECEIPT-${s.step}`,
  slipFingerprint: arrival0.find((a) => a.step === s.step)
    .slipFingerprint,
  ruler: 'commander', decision: 'approve', conditional: false,
  evidencePath: 'files/sim-evidence.md', verify: '1/0',
  registrar: 'liudi-s6', channel: 'mesh-repo-events',
  acked: false, ageDays: 0 });
const ackOf = (s, i) => ({ step: s.step,
  letterRef: `SIM-RECEIPT-${s.step}`, ackRef: `SIM-ACK-${s.step}`,
  confirmer: 'liudi-s6', ackType: 'receipt-ack',
  arrivalSeq: i + 1, confirmSeq: 100 + i + 1,
  arrivalFingerprint: s.arrivalFingerprint });
const deliveryOf = (s, i) => ({ step: s.step,
  letterRef: `SIM-RECEIPT-${s.step}`,
  deliveryRef: `SIM-DELIVERY-${s.step}`, deliverer: 'commander',
  channel: 'mesh-repo-events', attempt: 1, deliverySeq: i + 1,
  night: false, offline: false,
  confirmationFingerprint: s.fingerprint });

// 投递闸（十一闸提案）：投递席/渠道/重试/挂队在本层判，计入真
// 调用上游 receiptConfirmationGate（只喂已投递回执），不复制判定。
export function receiptDeliveryGate(rawInput = {}) {
  const input = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const claims = input.claims && typeof input.claims === 'object'
    ? input.claims : {};
  const receipts = Array.isArray(input.receipts) ? input.receipts : [];
  const deliveries = Array.isArray(input.deliveries)
    ? input.deliveries : [];
  const known = new Set(specs0.map((s) => s.step));
  const errors = [];
  const deliveredSteps = new Set();
  const seenRef = new Set();
  let duplicates = 0; let queued = 0;
  for (const d of deliveries) {
    if (!d || typeof d !== 'object') continue;
    if (!known.has(d.step)) {
      errors.push(`delivery_unknown_step:${d.step}`); continue;
    }
    if (d.deliverer === 'liudi-s6') {
      errors.push(`registrar_self_delivery:${d.step}`); continue;
    }
    if (d.deliverer !== 'commander') {
      errors.push(`deliverer_not_ruler:${d.step}`); continue;
    }
    if (d.channel !== 'mesh-repo-events') {
      errors.push(`delivery_channel_invalid:${d.step}`); continue;
    }
    if (typeof d.attempt === 'number' && d.attempt > 3) {
      errors.push(`retry_cap_exceeded:${d.step}`); continue;
    }
    if (d.night === true) { queued += 1; continue; }
    if (d.offline === true) { queued += 1; continue; }
    if (d.deliveryRef && seenRef.has(d.deliveryRef) &&
        !deliveredSteps.has(d.step)) {
      errors.push('delivery_ref_reused'); continue;
    }
    if (deliveredSteps.has(d.step)) { duplicates += 1; continue; }
    if (d.deliveryRef) seenRef.add(d.deliveryRef);
    deliveredSteps.add(d.step);
  }
  const fed = receipts.filter((r) => deliveredSteps.has(r.step));
  const fedAcks = (Array.isArray(input.acks) ? input.acks : [])
    .filter((a) => deliveredSteps.has(a.step));
  const g = receiptConfirmationGate({
    dispatchedSteps: input.dispatchedSteps, receipts: fed,
    acks: fedAcks });
  errors.push(...g.errors);
  if (claims.closed === true) errors.push('closed_claim');
  if (claims.appended === true) errors.push('appended_claim');
  if (claims.nextBatchUnlocked === true) {
    errors.push('next_batch_unlock_claim');
  }
  if (claims.charging === true) errors.push('charging_claim');
  if (claims.executable === true) errors.push('executable_claim');
  for (const k of Object.keys(claims)) {
    if (FORBIDDEN_KEYS.includes(k)) errors.push(`credential_key:${k}`);
    if (k === 'price' && claims.price !== null) errors.push('price_field');
  }
  const valid = errors.length === 0;
  return { valid, errors, delivered: deliveredSteps.size, duplicates,
    queued, confirmed: g.confirmed, waitingAck: g.waitingAck,
    counted: g.counted, held: g.held, pending: g.pending,
    expected: g.expected, completeOrders: g.completeOrders,
    full: valid && g.counted === g.expected &&
      g.completeOrders === 78,
    closed: 0, nextBatchUnlocked: 0, appended: 0,
    executable: false, price: null };
}

let cached = null;
export function buildReceiptDelivery() {
  if (cached) return structuredClone(cached);
  const up = JSON.parse(readFileSync(new URL(
    'package-panel-receipt-confirmation-precondition-status-' +
    '2026-12-23.json', dir), 'utf8'));
  const specs = deliverySpecs();
  const dispatched = RECEIPT_SPECS.map((s) => s.step);
  const receipts = specs0.map(receiptOf);
  const acks = specs0.map(ackOf);
  const deliveries = specs.map(deliveryOf);
  const sim = (id, input) => {
    const g = receiptDeliveryGate(input);
    return { id, simulatedOnly: true, valid: g.valid, errors: g.errors,
      delivered: g.delivered, duplicates: g.duplicates,
      queued: g.queued, confirmed: g.confirmed,
      waitingAck: g.waitingAck, counted: g.counted, held: g.held,
      pending: g.pending, expected: g.expected,
      completeOrders: g.completeOrders, full: g.full, closed: 0,
      nextBatchUnlocked: 0, executable: false, price: null };
  };
  const base = { dispatchedSteps: dispatched, receipts, acks, deliveries };
  const patchD = (i, p) => deliveries.map((d, j) =>
    j === i ? { ...d, ...p } : d);
  const scenarios = [
    sim('none-delivered', { ...base, deliveries: [] }),
    sim('all-delivered-confirmed', base),
    sim('delivered-unconfirmed', { ...base, acks: [] }),
    sim('partial-10-delivered', { ...base,
      deliveries: deliveries.slice(0, 10),
      acks: acks.slice(0, 10) }),
    sim('one-undelivered', { ...base, deliveries: deliveries.slice(1),
      acks: acks.slice(1) }),
    sim('duplicate-delivery', { ...base,
      deliveries: [...deliveries, deliveries[0]] }),
    sim('delivery-ref-reused', { ...base,
      deliveries: patchD(1, { deliveryRef: deliveries[0].deliveryRef }) }),
    sim('registrar-self-delivery', { ...base,
      deliveries: patchD(0, { deliverer: 'liudi-s6' }) }),
    sim('deliverer-james', { ...base,
      deliveries: patchD(0, { deliverer: 'james' }) }),
    sim('chat-relay-delivery', { ...base,
      deliveries: patchD(0, { channel: 'chat-relay' }) }),
    sim('retry-cap-exceeded', { ...base,
      deliveries: patchD(0, { attempt: 4 }) }),
    sim('retry-at-cap', { ...base, deliveries: patchD(0, { attempt: 3 }) }),
    sim('night-queued', { ...base,
      deliveries: patchD(0, { night: true }), acks: acks.slice(1) }),
    sim('offline-queued', { ...base,
      deliveries: patchD(0, { offline: true }), acks: acks.slice(1) }),
    sim('unknown-step', { ...base,
      deliveries: [...deliveries, { ...deliveries[0],
        step: 'no-such-step', deliveryRef: 'SIM-DELIVERY-X' }] }),
    sim('pending-delivered-still-pending', { ...base,
      receipts: receipts.map((r, j) => j === 0
        ? { ...r, decision: 'reject' } : r) }),
    sim('ack-before-delivery-seq', { ...base,
      acks: acks.map((a, j) => j === 0
        ? { ...a, confirmSeq: 1, arrivalSeq: 5 } : a) }),
    sim('letter-ref-reused', { ...base,
      receipts: receipts.map((r, j) => j === 1
        ? { ...r, letterRef: receipts[0].letterRef } : r) }),
    sim('credential-key', { ...base, claims: { token: 'x' } }),
    sim('price-field', { ...base, claims: { price: 1 } }),
    sim('closed-claim', { ...base, claims: { closed: true } }),
    sim('appended-claim', { ...base, claims: { appended: true } }),
    sim('next-batch-unlock-claim',
      { ...base, claims: { nextBatchUnlocked: true } }),
    sim('charging-claim', { ...base, claims: { charging: true } }),
  ];
  const pkg = {
    item: 'package-panel-receipt-delivery-precondition',
    verdict: 'receipt-delivery-precondition-awaiting-deliveries',
    appendReady: false, price: null, synthetic: true,
    applied: false, appendedToBody: false, panelLit: false,
    deployed: false, publicOpen: false, charging: false,
    registeredOnBus: false, executed: false, accepted: false,
    cardShown: false, announced: false, scriptWritten: false,
    registered: false,
    operator: 'liudi-s6', organ: 'membership+panel', ruling: null,
    upstream: { orders: up.totals.orders,
      expectedReceipts: up.totals.expectedReceipts,
      confirmationFingerprint: up.fingerprint },
    specs, deliveryFields: DELIVERY_FIELDS, deliverer: 'commander',
    channel: 'mesh-repo-events', retryCap: 3, gates: 11, scenarios,
    totals: { orders: up.totals.orders,
      expectedReceipts: up.totals.expectedReceipts,
      zeroExpectedOrders: up.totals.zeroExpectedOrders,
      deliveryFields: DELIVERY_FIELDS.length, gates: 11,
      priceReceiptOutsideChain: 1 },
    fingerprint: sha(specs.map((s) => s.fingerprint).join('|'))
      .slice(0, 12),
    trueRegistered: 0, trueDispatched: 0, receiptsOnFile: 0,
    delivered: 0, arrived: 0, confirmed: 0, counted: 0, queued: 0,
    waitingAck: 0, pending: 0, held: 0, closed: 0,
    nextBatchUnlocked: 0, readyCards: 0, blockedCards: 12,
    appendedDrafts: 0, litDrafts: 0, totalDrafts: 15,
    blockers: [
      { name: 'delivery-calibre', ruler: 'commander',
        detail: '投递席=裁席/登记席自投递无效/渠道/重试3/夜里离线挂队口径待裁' },
      { name: 'receipts-on-file-zero', ruler: 'commander',
        detail: '36封真回执在册0、真投递0、真到场0、真确认0' },
      { name: 'price-and-collection', ruler: 'james',
        detail: 'price=null，价格1封 James 单独不挡追加不入全链' },
    ],
    pending_unique_total: null,
  };
  cached = pkg;
  return structuredClone(pkg);
}

export function validateReceiptDelivery(s) {
  const errors = [];
  const bad = (cond, msg) => { if (!cond) errors.push(msg); };
  if (!s || typeof s !== 'object') return { ok: false, errors: ['bad_state'] };
  bad(s.price === null, 'price_not_null');
  for (const f of ['applied', 'appendedToBody', 'panelLit', 'deployed',
    'publicOpen', 'charging', 'registeredOnBus', 'executed', 'accepted',
    'appendReady', 'cardShown', 'announced', 'scriptWritten',
    'registered']) {
    bad(s[f] === false, `${f}_not_false`);
  }
  bad(s.operator === 'liudi-s6' && s.organ === 'membership+panel',
    'operator_organ');
  bad(s.totals?.orders === 78 && s.totals?.expectedReceipts === 36 &&
    s.totals?.zeroExpectedOrders === 42, 'totals');
  bad(s.specs?.length === 36 &&
    new Set(s.specs.map((x) => x.fingerprint)).size === 36, 'specs');
  bad(s.delivered === 0 && s.arrived === 0 && s.confirmed === 0 &&
    s.counted === 0 && s.queued === 0 && s.closed === 0 &&
    s.trueDispatched === 0 && s.receiptsOnFile === 0, 'true_state');
  bad(s.appendedDrafts === 0 && s.litDrafts === 0 &&
    s.totalDrafts === 15, 'drafts');
  bad(s.pending_unique_total === null && s.ruling === null, 'nulls');
  return { ok: errors.length === 0, errors };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = process.argv[2];
  if (arg === '--dispatch' || arg === '--register' ||
      arg === '--append' || arg === '--close' || arg === '--deliver') {
    console.error('拒绝：只读本地前置闸，不派发不登记不追加不销账');
    process.exit(2);
  }
  const pkg = buildReceiptDelivery();
  if (arg === '--write') {
    writeFileSync(new URL(
      'package-panel-receipt-delivery-precondition-status-' +
      '2026-12-23.json', dir), JSON.stringify(pkg, null, 2));
  }
  console.log(JSON.stringify({ verdict: pkg.verdict, totals: pkg.totals,
    fingerprint: pkg.fingerprint, delivered: pkg.delivered,
    counted: pkg.counted, closed: pkg.closed, price: pkg.price },
  null, 2));
}
