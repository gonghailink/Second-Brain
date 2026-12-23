// 套餐回执回送前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入——回执投递 deliverySpecs/
//        receiptDeliveryGate、确认 confirmationSpecs、到场
//        arrivalSpecs（36封/78单/零预期42）；回读投递 status
//        对版；回送仅 SIM-ONLY 模拟（真派发0真投递0真到场0
//        真确认0真回送0）；口径 CMD20261223052/053+
//        LIUDI20261223081，price=null；不复制计入判定不改上游
//  输出：回送规格36封（脚本登记12+句式登记12+裁定7+点亮5，
//        裁席全commander，价格1封 James 全链外单独）；逐封
//        11字段；回送席=登记席liudi-s6退回裁席commander、
//        裁席自退自收不算、渠道 mesh-repo-events、聊天转达
//        不算回送、回送因7种须与实况对版、回送环上限2次
//        超限挂人工、重发须新letterRef且旧封作废须声明、
//        已计入不退、未确认不抢先回送、夜里/离线挂队
//        （均提案）；回送闸 receiptReturnGate() 十一闸提案；
//        判定 receipt-return-precondition-awaiting-returns
//  字段：specs[]；scenarios[]；totals；trueDispatched=0；
//        delivered=0；arrived=0；confirmed=0；returned=0；
//        counted=0；queued=0；closed=0；nextBatchUnlocked=0；
//        appendedDrafts=0/15；litDrafts=0/15；
//        pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted=false
//  错误态：上游投递/确认/到场闸错误逐名透传（已回送封过滤后）
//        + return_unknown_step:*/return_missing_field:*/
//        returner_not_registrar:*/return_to_not_ruler:*/
//        return_channel_invalid:*/return_reason_illegal:*/
//        return_reason_mismatch:*:*/return_fingerprint_drift:*/
//        return_letter_ref_mismatch:*/return_loop_over_max:*/
//        resend_not_declared:*/old_void_not_declared:*/
//        return_absent:*/return_before_ack:*/
//        return_counted_blocked:*/return_ref_reused/
//        closed_claim/appended_claim/next_batch_unlock_claim/
//        charging_claim/executable_claim/credential_key:*/
//        price_field
//  验收数：verify-package-panel-receipt-return-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不放行不派发不预告不弹卡
//       不追加本体不点亮不部署不公开不收费不自销账；回送齐
//       ≠已重裁≠已计入≠已追加≠已点亮≠已销账≠下批解锁≠
//       可收费；回送席/渠道/回送因/环上限口径待指挥官裁；
//       价格1封 James 单独，price=null，军师API不外卖。
// 真缺口：投递只判发送侧、到场只判裁定值pending/过期/替代、
// 确认只判ack层——带条件/驳回/缓办/改批pending封、投递
// invalid隔离封、超窗封怎样回送裁席重裁，谁回送/回送至谁/
// 字段指纹/通道/已计入与未确认能不能回送/回送环上限/重发
// 新信旧封作废/重复幂等/夜里离线挂队，此前无一处实算；
// 同名件施工前文件0、开关账「套餐回执回送」命中0。
import { writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { deliverySpecs, receiptDeliveryGate }
  from './package-panel-receipt-delivery-precondition-core.mjs';
import { confirmationSpecs }
  from './package-panel-receipt-confirmation-precondition-core.mjs';
import { arrivalSpecs }
  from './package-panel-receipt-arrival-precondition-core.mjs';
import { RECEIPT_SPECS }
  from './package-panel-dispatch-receipt-full-chain-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey',
  'api_key', 'credential', 'privateKey', 'accessKey'];
export const RETURN_FIELDS = ['step', 'letterRef', 'returnRef',
  'returner', 'returnTo', 'channel', 'reason', 'loopCount',
  'resendNewLetterRef', 'oldVoidDeclared', 'deliveryFingerprint'];
export const RETURN_REASONS = ['conditional', 'rejected', 'deferred',
  'amended', 'invalid-delivery', 'expired', 'attempt-over-max'];
export const MAX_LOOP = 2;
const del0 = deliverySpecs();
const conf0 = confirmationSpecs();
const arr0 = arrivalSpecs();
const DEL = new Map(del0.map((s) => [s.step, s]));

export function returnSpecs() {
  return del0.map((s) => ({
    seq: s.seq, step: s.step, kind: s.kind, layer: s.layer,
    ruler: s.ruler, returner: 'liudi-s6', returnTo: 'commander',
    channel: 'mesh-repo-events', maxLoop: MAX_LOOP,
    deliveryFingerprint: s.fingerprint,
    fingerprint: sha([s.step, s.fingerprint, 'liudi-s6',
      'commander'].join('|')).slice(0, 12),
  }));
}

const receiptOf = (s) => ({ step: s.step,
  letterRef: `SIM-RECEIPT-${s.step}`,
  slipFingerprint: arr0.find((a) => a.step === s.step)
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
  confirmationFingerprint: conf0.find((c) => c.step === s.step)
    .fingerprint });
const returnOf = (s, reason) => ({ step: s.step,
  letterRef: `SIM-RECEIPT-${s.step}`,
  returnRef: `SIM-RETURN-${s.step}`, returner: 'liudi-s6',
  returnTo: 'commander', channel: 'mesh-repo-events', reason,
  loopCount: 1, resendNewLetterRef: true, oldVoidDeclared: true,
  deliveryFingerprint: DEL.get(s.step).fingerprint });

// 逐封实况分类：pending决定/超窗/投递invalid为可回送集；正常
// approve封不可回送（已计入或held靠依赖推进）；未到场/未确认
// 不可回送。
function classify(step, receipts, acks, deliveries) {
  const r = receipts.find((x) => x.step === step);
  if (!r) return 'absent';
  const d = deliveries.find((x) => x.step === step);
  if (d && (d.channel !== 'mesh-repo-events' ||
      d.deliverer !== 'commander')) return 'invalid-delivery';
  if (d && typeof d.attempt === 'number' && d.attempt > 3) {
    return 'attempt-over-max';
  }
  if (!acks.some((a) => a.step === step)) return 'unconfirmed';
  if (typeof r.ageDays === 'number' && r.ageDays > 30) return 'expired';
  if (r.decision === 'conditional' || r.conditional === true) {
    return 'conditional';
  }
  if (r.decision === 'reject') return 'rejected';
  if (r.decision === 'deferred') return 'deferred';
  if (r.decision === 'amended') return 'amended';
  return 'normal';
}

// 回送闸（十一闸提案）：回送席/渠道/因对版/环上限在本层判，
// 计入真调用上游 receiptDeliveryGate（过滤已回送封，待重发），
// 不复制判定。
export function receiptReturnGate(rawInput = {}) {
  const input = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const claims = input.claims && typeof input.claims === 'object'
    ? input.claims : {};
  const receipts = Array.isArray(input.receipts) ? input.receipts : [];
  const acks = Array.isArray(input.acks) ? input.acks : [];
  const deliveries = Array.isArray(input.deliveries)
    ? input.deliveries : [];
  const returns = Array.isArray(input.returns) ? input.returns : [];
  const errors = [];
  const returned = new Set();
  const queuedSteps = new Set();
  const seenRef = new Map();
  let duplicates = 0; let queued = 0;
  for (const r of returns) {
    if (!r || typeof r !== 'object') continue;
    if (!DEL.has(r.step)) {
      errors.push(`return_unknown_step:${r.step}`); continue;
    }
    if (RETURN_FIELDS.some((f) => !(f in r))) {
      errors.push(`return_missing_field:${r.step}`); continue;
    }
    if (r.returner !== 'liudi-s6') {
      errors.push(`returner_not_registrar:${r.step}`); continue;
    }
    if (r.returnTo !== 'commander') {
      errors.push(`return_to_not_ruler:${r.step}`); continue;
    }
    if (r.channel !== 'mesh-repo-events') {
      errors.push(`return_channel_invalid:${r.step}`); continue;
    }
    if (!RETURN_REASONS.includes(r.reason)) {
      errors.push(`return_reason_illegal:${r.step}`); continue;
    }
    if (r.deliveryFingerprint !== DEL.get(r.step).fingerprint) {
      errors.push(`return_fingerprint_drift:${r.step}`); continue;
    }
    if (!receipts.some((x) => x.step === r.step &&
        x.letterRef === r.letterRef)) {
      // absent封走 return_absent，不在此误报信不符
      if (receipts.some((x) => x.step === r.step)) {
        errors.push(`return_letter_ref_mismatch:${r.step}`); continue;
      }
    }
    if (!Number.isInteger(r.loopCount) || r.loopCount < 1 ||
        r.loopCount > MAX_LOOP) {
      errors.push(`return_loop_over_max:${r.step}`); continue;
    }
    if (r.resendNewLetterRef !== true) {
      errors.push(`resend_not_declared:${r.step}`); continue;
    }
    if (r.oldVoidDeclared !== true) {
      errors.push(`old_void_not_declared:${r.step}`); continue;
    }
    const state = classify(r.step, receipts, acks, deliveries);
    if (state === 'absent') {
      errors.push(`return_absent:${r.step}`); continue;
    }
    if (state === 'unconfirmed') {
      errors.push(`return_before_ack:${r.step}`); continue;
    }
    if (state === 'normal') {
      errors.push(`return_counted_blocked:${r.step}`); continue;
    }
    if (state !== r.reason) {
      errors.push(`return_reason_mismatch:${r.step}:${state}`);
      continue;
    }
    if (seenRef.has(r.returnRef) && seenRef.get(r.returnRef) !== r.step) {
      errors.push('return_ref_reused'); continue;
    }
    if (returned.has(r.step)) { duplicates += 1; continue; }
    seenRef.set(r.returnRef, r.step);
    if (input.night === true || input.offline === true) {
      queued += 1; queuedSteps.add(r.step); continue;
    }
    returned.add(r.step);
  }
  const keep = (x) => !returned.has(x.step) && !queuedSteps.has(x.step);
  const g = receiptDeliveryGate({
    dispatchedSteps: input.dispatchedSteps,
    receipts: receipts.filter(keep), acks: acks.filter(keep),
    deliveries: deliveries.filter(keep) });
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
  return { valid, errors, returned: returned.size, duplicates, queued,
    delivered: g.delivered, confirmed: g.confirmed,
    waitingAck: g.waitingAck, counted: g.counted, held: g.held,
    pending: g.pending, expected: g.expected,
    completeOrders: g.completeOrders,
    full: valid && returned.size === 0 && g.counted === g.expected &&
      g.completeOrders === 78,
    closed: 0, nextBatchUnlocked: 0, appended: 0,
    executable: false, price: null };
}

let cached = null;
export function buildReceiptReturn() {
  if (cached) return structuredClone(cached);
  const up = JSON.parse(readFileSync(new URL(
    'package-panel-receipt-delivery-precondition-status-' +
    '2026-12-23.json', dir), 'utf8'));
  const specs = returnSpecs();
  const dispatched = RECEIPT_SPECS.map((s) => s.step);
  const receipts = conf0.map(receiptOf);
  const acks = conf0.map(ackOf);
  const deliveries = del0.map(deliveryOf);
  const sim = (id, input) => {
    const g = receiptReturnGate(input);
    return { id, simulatedOnly: true, valid: g.valid, errors: g.errors,
      returned: g.returned, duplicates: g.duplicates, queued: g.queued,
      delivered: g.delivered, confirmed: g.confirmed,
      waitingAck: g.waitingAck, counted: g.counted, held: g.held,
      pending: g.pending, expected: g.expected,
      completeOrders: g.completeOrders, full: g.full, closed: 0,
      nextBatchUnlocked: 0, executable: false, price: null };
  };
  const base = { dispatchedSteps: dispatched, receipts, acks,
    deliveries, returns: [] };
  const pend = (decision, reason, extra = {}) => ({
    dispatchedSteps: dispatched,
    receipts: receipts.map((r, i) => i < 3
      ? { ...r, decision,
          conditional: decision === 'conditional', ...extra } : r),
    acks, deliveries,
    returns: del0.slice(0, 3).map((s) => returnOf(s, reason)) });
  const rej = pend('reject', 'rejected');
  const mutRet = (input, fn) => ({ ...input,
    returns: input.returns.map((r, i) => i ? r : fn({ ...r })) });
  const scenarios = [
    sim('empty', { dispatchedSteps: dispatched, receipts: [],
      acks: [], deliveries: [], returns: [] }),
    sim('full-no-return', base),
    sim('return-conditional', pend('conditional', 'conditional')),
    sim('return-rejected', rej),
    sim('return-deferred', pend('deferred', 'deferred')),
    sim('return-amended', pend('amended', 'amended')),
    sim('return-expired', pend('approve', 'expired', { ageDays: 31 })),
    sim('return-invalid-delivery', { ...base,
      deliveries: deliveries.map((d, i) => i < 3
        ? { ...d, channel: 'chat-relay' } : d),
      returns: del0.slice(0, 3)
        .map((s) => returnOf(s, 'invalid-delivery')) }),
    sim('return-attempt-over-max', { ...base,
      deliveries: deliveries.map((d, i) => i < 3
        ? { ...d, attempt: 4 } : d),
      returns: del0.slice(0, 3)
        .map((s) => returnOf(s, 'attempt-over-max')) }),
    sim('return-counted-blocked', { ...base,
      returns: del0.slice(0, 3).map((s) => returnOf(s, 'rejected')) }),
    sim('return-before-ack', { ...rej, acks: [] }),
    sim('return-absent', { dispatchedSteps: dispatched, receipts: [],
      acks: [], deliveries: [],
      returns: [returnOf(del0[0], 'rejected')] }),
    sim('duplicate-return', { ...rej,
      returns: [...rej.returns, rej.returns[0]] }),
    sim('return-ref-cross-step', { ...rej,
      returns: rej.returns.map((r, i) => i === 1
        ? { ...r, returnRef: rej.returns[0].returnRef } : r) }),
    sim('loop-2', mutRet(rej, (r) => ({ ...r, loopCount: 2 }))),
    sim('loop-over-max', { ...rej,
      returns: rej.returns.map((r) => ({ ...r, loopCount: 3 })) }),
    sim('night-queued', { ...rej, night: true }),
    sim('offline-queued', { ...rej, offline: true }),
    sim('chat-channel', mutRet(rej, (r) => ({ ...r,
      channel: 'chat-relay' }))),
    sim('ruler-self-return', mutRet(rej, (r) => ({ ...r,
      returner: 'commander' }))),
    sim('return-to-james', mutRet(rej, (r) => ({ ...r,
      returnTo: 'james' }))),
    sim('reason-illegal', mutRet(rej, (r) => ({ ...r,
      reason: 'other' }))),
    sim('reason-mismatch', mutRet(rej, (r) => ({ ...r,
      reason: 'conditional' }))),
    sim('fingerprint-drift', mutRet(rej, (r) => ({ ...r,
      deliveryFingerprint: 'deadbeef0000' }))),
    sim('resend-not-declared', mutRet(rej, (r) => ({ ...r,
      resendNewLetterRef: false }))),
    sim('old-void-not-declared', mutRet(rej, (r) => ({ ...r,
      oldVoidDeclared: false }))),
    sim('missing-field', { ...rej, returns: rej.returns.map((r, i) => {
      if (i) return r; const { returnRef, ...rest } = r; return rest;
    }) }),
    sim('unknown-step', { ...rej, returns: [...rej.returns,
      { ...rej.returns[0], step: 'no-such-step',
        returnRef: 'SIM-RETURN-X' }] }),
    sim('credential-key', { ...rej, claims: { token: 'x' } }),
    sim('price-field', { ...base, claims: { price: 1 } }),
    sim('closed-claim', { ...base, claims: { closed: true } }),
    sim('appended-claim', { ...base, claims: { appended: true } }),
    sim('next-batch-unlock-claim',
      { ...base, claims: { nextBatchUnlocked: true } }),
    sim('charging-claim', { ...base, claims: { charging: true } }),
  ];
  const pkg = {
    item: 'package-panel-receipt-return-precondition',
    verdict: 'receipt-return-precondition-awaiting-returns',
    appendReady: false, price: null, synthetic: true,
    applied: false, appendedToBody: false, panelLit: false,
    deployed: false, publicOpen: false, charging: false,
    registeredOnBus: false, executed: false, accepted: false,
    cardShown: false, announced: false, scriptWritten: false,
    registered: false,
    operator: 'liudi-s6', organ: 'membership+panel', ruling: null,
    upstream: { orders: up.totals.orders,
      expectedReceipts: up.totals.expectedReceipts,
      deliveryFingerprint: up.fingerprint },
    specs, returnFields: RETURN_FIELDS, returnReasons: RETURN_REASONS,
    returner: 'liudi-s6', returnTo: 'commander',
    channel: 'mesh-repo-events', maxLoop: MAX_LOOP, gates: 11,
    scenarios,
    totals: { orders: up.totals.orders,
      expectedReceipts: up.totals.expectedReceipts,
      zeroExpectedOrders: up.totals.zeroExpectedOrders,
      returnFields: RETURN_FIELDS.length,
      returnReasons: RETURN_REASONS.length, gates: 11,
      priceReceiptOutsideChain: 1 },
    fingerprint: sha(specs.map((s) => s.fingerprint).join('|'))
      .slice(0, 12),
    trueRegistered: 0, trueDispatched: 0, receiptsOnFile: 0,
    delivered: 0, arrived: 0, confirmed: 0, returned: 0, counted: 0,
    queued: 0, waitingAck: 0, pending: 0, held: 0, closed: 0,
    nextBatchUnlocked: 0, readyCards: 0, blockedCards: 12,
    appendedDrafts: 0, litDrafts: 0, totalDrafts: 15,
    blockers: [
      { name: 'return-calibre', ruler: 'commander',
        detail: '回送席=登记席退回裁席/渠道/回送因7种/环上限2/重发新信旧封作废口径待裁' },
      { name: 'receipts-on-file-zero', ruler: 'commander',
        detail: '36封真回执在册0、真投递0、真确认0、真回送0' },
      { name: 'price-and-collection', ruler: 'james',
        detail: 'price=null，价格1封 James 单独不挡追加不入全链' },
    ],
    pending_unique_total: null,
  };
  cached = pkg;
  return structuredClone(pkg);
}

export function validateReceiptReturn(s) {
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
  bad(s.returned === 0 && s.delivered === 0 && s.confirmed === 0 &&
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
      arg === '--append' || arg === '--close' || arg === '--return') {
    console.error('拒绝：只读本地前置闸，不派发不登记不追加不销账');
    process.exit(2);
  }
  const pkg = buildReceiptReturn();
  if (arg === '--write') {
    writeFileSync(new URL(
      'package-panel-receipt-return-precondition-status-' +
      '2026-12-23.json', dir), JSON.stringify(pkg, null, 2));
  }
  console.log(JSON.stringify({ verdict: pkg.verdict, totals: pkg.totals,
    fingerprint: pkg.fingerprint, returned: pkg.returned,
    counted: pkg.counted, closed: pkg.closed, price: pkg.price,
    scenarios: pkg.scenarios.map((s) => [s.id, s.valid, s.returned,
      s.counted, s.queued, s.errors]) }, null, 2));
}
