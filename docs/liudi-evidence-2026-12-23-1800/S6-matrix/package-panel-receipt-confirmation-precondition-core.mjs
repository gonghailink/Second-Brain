// 套餐回执确认前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入——回执到场 arrivalSpecs/receiptArrivalGate
//        （36封/78单/零预期42）；回读到场 status 对版；确认仅
//        SIM-ONLY 模拟（真派发0真到场0真确认0）；口径
//        CMD20261223052/053+LIUDI20261223081，price=null；
//        不复制计入判定不改上游本体
//  输出：确认规格36封（脚本登记12+句式登记12+裁定7+点亮5，
//        裁席全commander，价格1封 James 全链外单独）；逐封
//        8字段；确认席 liudi-s6≠裁席、ackType receipt-ack
//        提案；确认序号须在到场序号之后、序号连续、ackRef
//        独立、重复确认幂等、pending封确认仍pending、未确认
//        waitingAck不计入（均提案）；确认闸
//        receiptConfirmationGate() 十一闸提案；判定
//        receipt-confirmation-precondition-awaiting-acks
//  字段：specs[]；scenarios[]；totals；trueDispatched=0；
//        arrived=0；confirmed=0；counted=0；waitingAck=0；
//        closed=0；nextBatchUnlocked=0；appendedDrafts=0/15；
//        litDrafts=0/15；pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted=false
//  错误态：上游到场闸错误逐名透传 + ack_unknown_arrival:*/
//        ack_before_arrival:*/confirmer_is_ruler:*/
//        ack_type_invalid:*/ack_ref_reused/sequence_gap:*/
//        duplicate_ack_idempotent/closed_claim/appended_claim/
//        next_batch_unlock_claim/charging_claim/executable_claim/
//        credential_key:*/price_field
//  验收数：verify-package-panel-receipt-confirmation-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不放行不派发不预告不弹卡
//       不追加本体不点亮不部署不公开不收费不自销账；确认齐
//       ≠已计入≠已追加≠已点亮≠已销账≠下批解锁≠可收费；
//       确认席/序号/ackRef口径待指挥官裁；价格1封 James 单独，
//       price=null，军师API不外卖。
// 真缺口：到场只判渠道/裁定值/过期/替代/未确认不计入——36封
// 逐封确认规格（确认席≠裁席/ackType/序号先后连续/ackRef独立/
// 重复幂等/pending确认/waitingAck）此前无一处实算；同名件
// 施工前文件0、开关账「套餐回执确认」命中0。
import { writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { arrivalSpecs, receiptArrivalGate }
  from './package-panel-receipt-arrival-precondition-core.mjs';
import { RECEIPT_SPECS }
  from './package-panel-dispatch-receipt-full-chain-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey',
  'api_key', 'credential', 'privateKey', 'accessKey'];
export const ACK_FIELDS = ['step', 'letterRef', 'ackRef', 'confirmer',
  'ackType', 'arrivalSeq', 'confirmSeq', 'arrivalFingerprint'];
const specs0 = arrivalSpecs();

export function confirmationSpecs() {
  return specs0.map((s) => ({
    seq: s.seq, step: s.step, kind: s.kind, layer: s.layer,
    ruler: s.ruler, confirmer: 'liudi-s6', ackType: 'receipt-ack',
    arrivalFingerprint: s.fingerprint,
    fingerprint: sha([s.step, s.fingerprint, 'liudi-s6'].join('|'))
      .slice(0, 12),
  }));
}

const goodReceipt = (s) => ({ step: s.step,
  letterRef: `SIM-RECEIPT-${s.step}`,
  slipFingerprint: undefined, ruler: 'commander', decision: 'approve',
  conditional: false, evidencePath: 'files/sim-evidence.md',
  verify: '1/0', registrar: 'liudi-s6', channel: 'mesh-repo-events',
  acked: false, ageDays: 0 });
// slipFingerprint 由到场规格钉版补齐（上游 chainGate 逐名核）
const receiptOf = (s, arrivalSpec) => ({ ...goodReceipt(s),
  slipFingerprint: arrivalSpec.slipFingerprint });
const goodAck = (s, i) => ({ step: s.step,
  letterRef: `SIM-RECEIPT-${s.step}`, ackRef: `SIM-ACK-${s.step}`,
  confirmer: 'liudi-s6', ackType: 'receipt-ack',
  arrivalSeq: i + 1, confirmSeq: 100 + i + 1,
  arrivalFingerprint: s.fingerprint });

// 确认闸（十一闸提案）：确认席/序号/ackRef 在本层判，计入真调用
// 上游 receiptArrivalGate（acked 由有效确认置位），不复制判定。
export function receiptConfirmationGate(rawInput = {}) {
  const input = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const claims = input.claims && typeof input.claims === 'object'
    ? input.claims : {};
  const receipts = Array.isArray(input.receipts) ? input.receipts : [];
  const acks = Array.isArray(input.acks) ? input.acks : [];
  const errors = [];
  const arrivedSteps = new Set(receipts.map((r) => r && r.step));
  const seenAckRef = new Set();
  const confirmedSteps = new Set();
  const confirmSeqs = [];
  let duplicates = 0;
  for (const a of acks) {
    if (!a || typeof a !== 'object') continue;
    if (!arrivedSteps.has(a.step)) {
      errors.push(`ack_unknown_arrival:${a.step}`); continue;
    }
    if (a.confirmer === 'commander' || a.confirmer === a.ruler) {
      errors.push(`confirmer_is_ruler:${a.step}`); continue;
    }
    if (a.ackType !== 'receipt-ack') {
      errors.push(`ack_type_invalid:${a.step}`); continue;
    }
    if (typeof a.confirmSeq === 'number' &&
        typeof a.arrivalSeq === 'number' &&
        a.confirmSeq <= a.arrivalSeq) {
      errors.push(`ack_before_arrival:${a.step}`); continue;
    }
    if (a.ackRef && seenAckRef.has(a.ackRef) &&
        !confirmedSteps.has(a.step)) {
      errors.push('ack_ref_reused'); continue;
    }
    if (confirmedSteps.has(a.step)) { duplicates += 1; continue; }
    if (a.ackRef) seenAckRef.add(a.ackRef);
    confirmedSteps.add(a.step);
    if (typeof a.confirmSeq === 'number') confirmSeqs.push(a.confirmSeq);
  }
  const sorted = [...confirmSeqs].sort((x, y) => x - y);
  for (let i = 1; i < sorted.length; i += 1) {
    if (sorted[i] !== sorted[i - 1] + 1) {
      errors.push(`sequence_gap:${sorted[i - 1] + 1}`); break;
    }
  }
  const patched = receipts.map((r) => ({ ...r,
    acked: confirmedSteps.has(r.step) }));
  const g = receiptArrivalGate({ dispatchedSteps: input.dispatchedSteps,
    receipts: patched });
  // 上游 unacked_not_counted 是 waitingAck 正常态，不算闸错误
  errors.push(...g.errors.filter((e) =>
    !e.startsWith('unacked_not_counted')));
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
  const waitingAck = receipts.filter((r) =>
    !confirmedSteps.has(r.step)).length;
  return { valid, errors, confirmed: confirmedSteps.size, duplicates,
    waitingAck, counted: g.counted, held: g.held, pending: g.pending,
    expected: g.expected, completeOrders: g.completeOrders,
    full: valid && g.counted === g.expected &&
      g.completeOrders === 78,
    closed: 0, nextBatchUnlocked: 0, appended: 0,
    executable: false, price: null };
}

let cached = null;
export function buildReceiptConfirmation() {
  if (cached) return structuredClone(cached);
  const up = JSON.parse(readFileSync(new URL(
    'package-panel-receipt-arrival-precondition-status-' +
    '2026-12-23.json', dir), 'utf8'));
  const specs = confirmationSpecs();
  const allSteps = up.specs.map((s) => s.step);
  // 全派发步集：到场 status 只存36封规格，78单步集取上游 totals
  // 对版后由场景 dispatchedSteps 显式给全（SIM），真状态仍0。
  const dispatched = RECEIPT_SPECS.map((s) => s.step);
  const receipts = specs0.map((s) => receiptOf(s, s));
  const acks = specs.map((s, i) => goodAck(s, i));
  const sim = (id, input) => {
    const g = receiptConfirmationGate(input);
    return { id, simulatedOnly: true, valid: g.valid, errors: g.errors,
      confirmed: g.confirmed, duplicates: g.duplicates,
      waitingAck: g.waitingAck, counted: g.counted, held: g.held,
      pending: g.pending, expected: g.expected,
      completeOrders: g.completeOrders, full: g.full, closed: 0,
      nextBatchUnlocked: 0, executable: false, price: null };
  };
  const base = { dispatchedSteps: dispatched, receipts, acks };
  const patchAck = (i, p) => acks.map((a, j) =>
    j === i ? { ...a, ...p } : a);
  const patchReceipt = (i, p) => receipts.map((r, j) =>
    j === i ? { ...r, ...p } : r);
  const scenarios = [
    sim('none-arrived', { dispatchedSteps: dispatched,
      receipts: [], acks: [] }),
    sim('all-confirmed', base),
    sim('none-confirmed', { ...base, acks: [] }),
    sim('partial-10-confirmed', { ...base, acks: acks.slice(0, 10) }),
    sim('one-unconfirmed', { ...base, acks: acks.slice(1) }),
    sim('duplicate-ack', { ...base, acks: [...acks, acks[0]] }),
    sim('ack-ref-reused', { ...base,
      acks: patchAck(1, { ackRef: acks[0].ackRef }) }),
    sim('sequence-gap', { ...base,
      acks: acks.filter((_, i) => i !== 2) }),
    sim('ack-before-arrival', { ...base,
      acks: patchAck(0, { confirmSeq: 1, arrivalSeq: 5 }) }),
    sim('confirmer-is-ruler', { ...base,
      acks: patchAck(0, { confirmer: 'commander' }) }),
    sim('ack-type-invalid', { ...base,
      acks: patchAck(0, { ackType: 'seen' }) }),
    sim('ack-unknown-arrival', { ...base,
      acks: [...acks, { ...acks[0], step: 'no-such-step',
        ackRef: 'SIM-ACK-X', confirmSeq: 137 }] }),
    sim('pending-confirmed-still-pending', { ...base,
      receipts: patchReceipt(0, { decision: 'reject' }) }),
    sim('conditional-confirmed-still-pending', { ...base,
      receipts: patchReceipt(0, { conditional: true }) }),
    sim('chat-relay-confirmed', { ...base,
      receipts: patchReceipt(0, { channel: 'chat-relay' }) }),
    sim('expired-confirmed', { ...base,
      receipts: patchReceipt(0, { ageDays: 31 }) }),
    sim('wrong-ruler-james', { ...base,
      receipts: patchReceipt(0, { ruler: 'james' }) }),
    sim('letter-ref-reused', { ...base,
      receipts: patchReceipt(1, { letterRef: receipts[0].letterRef }) }),
    sim('credential-key', { ...base, claims: { token: 'x' } }),
    sim('price-field', { ...base, claims: { price: 1 } }),
    sim('closed-claim', { ...base, claims: { closed: true } }),
    sim('appended-claim', { ...base, claims: { appended: true } }),
    sim('next-batch-unlock-claim',
      { ...base, claims: { nextBatchUnlocked: true } }),
    sim('charging-claim', { ...base, claims: { charging: true } }),
  ];
  const pkg = {
    item: 'package-panel-receipt-confirmation-precondition',
    verdict: 'receipt-confirmation-precondition-awaiting-acks',
    appendReady: false, price: null, synthetic: true,
    applied: false, appendedToBody: false, panelLit: false,
    deployed: false, publicOpen: false, charging: false,
    registeredOnBus: false, executed: false, accepted: false,
    cardShown: false, announced: false, scriptWritten: false,
    registered: false,
    operator: 'liudi-s6', organ: 'membership+panel', ruling: null,
    upstream: { orders: up.totals.orders,
      expectedReceipts: up.totals.expectedReceipts,
      arrivalFingerprint: up.fingerprint },
    specs, ackFields: ACK_FIELDS, ackType: 'receipt-ack',
    confirmer: 'liudi-s6', gates: 11, scenarios,
    totals: { orders: up.totals.orders,
      expectedReceipts: up.totals.expectedReceipts,
      zeroExpectedOrders: up.totals.zeroExpectedOrders,
      ackFields: ACK_FIELDS.length, gates: 11,
      priceReceiptOutsideChain: 1 },
    fingerprint: sha(specs.map((s) => s.fingerprint).join('|'))
      .slice(0, 12),
    trueRegistered: 0, trueDispatched: 0, receiptsOnFile: 0,
    arrived: 0, confirmed: 0, counted: 0, waitingAck: 0, pending: 0,
    held: 0, closed: 0, nextBatchUnlocked: 0, readyCards: 0,
    blockedCards: 12, appendedDrafts: 0, litDrafts: 0, totalDrafts: 15,
    blockers: [
      { name: 'confirmation-calibre', ruler: 'commander',
        detail: '确认席liudi-s6≠裁席/ackType/序号先后连续/' +
          'ackRef独立口径待裁' },
      { name: 'receipts-on-file-zero', ruler: 'commander',
        detail: '36封真回执在册0、真到场0、真确认0' },
      { name: 'price-and-collection', ruler: 'james',
        detail: 'price=null，价格1封 James 单独不挡追加不入全链' },
    ],
    pending_unique_total: null,
  };
  cached = pkg;
  return structuredClone(pkg);
}

export function validateReceiptConfirmation(s) {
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
  bad(s.arrived === 0 && s.confirmed === 0 && s.counted === 0 &&
    s.waitingAck === 0 && s.closed === 0 && s.trueDispatched === 0 &&
    s.receiptsOnFile === 0, 'true_state');
  bad(s.appendedDrafts === 0 && s.litDrafts === 0 &&
    s.totalDrafts === 15, 'drafts');
  bad(s.pending_unique_total === null && s.ruling === null, 'nulls');
  return { ok: errors.length === 0, errors };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = process.argv[2];
  if (arg === '--dispatch' || arg === '--register' ||
      arg === '--append' || arg === '--close' || arg === '--ack') {
    console.error('拒绝：只读本地前置闸，不派发不登记不追加不销账');
    process.exit(2);
  }
  const pkg = buildReceiptConfirmation();
  if (arg === '--write') {
    writeFileSync(new URL(
      'package-panel-receipt-confirmation-precondition-status-' +
      '2026-12-23.json', dir), JSON.stringify(pkg, null, 2));
  }
  console.log(JSON.stringify({ verdict: pkg.verdict, totals: pkg.totals,
    fingerprint: pkg.fingerprint, confirmed: pkg.confirmed,
    counted: pkg.counted, closed: pkg.closed, price: pkg.price },
  null, 2));
}
