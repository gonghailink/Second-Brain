// 套餐派单登记订阅前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入登记通知 notifySpecs()/
//        receiptDispatchRegistrationNotificationGate()/NOTIFY_EVENTS/
//        RESULT_FIELDS/TIERS/tierChecks()——13单
//        S6-ORD-R01..R13、预期回执363封（十层各36+派发/总对账/
//        关闭核各1，不与台账36封混计，价格1封 James 全链外单独）、
//        全登记ready只dispatch1单；四档正本 PACKAGE_FOUR_TIERS.md
//        经 tierChecks 回读核对19/19（CMD20261223061，旧三档作废，
//        中档=个人开发者）；价格与全部数值（容量/互联台数/群数量/
//        入门数据源数量等）会员系统自主设置不写死、改数值不重新
//        发布版本，表内为当前默认值（James 16:23/16:26/16:28/
//        16:31）；订阅仅SIM-ONLY（真登记0真订阅0真发送0）；
//        price=null；不复制通知/登记判定不改上游本体，只判13单
//        登记本身的常驻订阅面，干跑通知闸对版
//  输出：订阅规格13单逐单12字段（序/步/单号/依赖数/预期回执/
//        裁席/登记席/单指纹/通知指纹/事件四态/载荷白名单/订阅
//        指纹），预期回执363封；订阅闸12闸提案（指挥官明细+汇总/
//        James只汇总计数明细挡/登记席自订挡/公开未知挡；范围
//        all/by-step/by-event；模式detail/summary；渠道只认
//        mesh-repo-events；事件只认四状态；有效期ttl1-90天提案
//        过期挡续订须新subRef；每席订阅上限5提案；重叠同席同单
//        同事件整拒不重复推送；退订只认既有subRef不删历史不删
//        原件；载荷白名单7字段不带防重码/letterRef/证据；夜里
//        离线挂队不激活；重复幂等subRef异参复用挡）；判定
//        receipt-dispatch-registration-subscription-precondition-
//        awaiting-subscriptions
//  字段：subscriptionSpecs[]；tiers[]；tierChecks[]；scenarios[]；
//        totals；trueRegistered=0；trueSubscribed=0；trueSent=0；
//        trueDispatched=0；counted=0；closed=0；
//        nextBatchUnlocked=0；appendedDrafts=0/15；litDrafts=0/15；
//        pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted/subscribed/sent/registered=false
//  错误态：sub_missing_field:*/subscriber_blocked:*/
//        self_subscribe_blocked/sub_detail_blocked:james/
//        scope_unknown:*/mode_unknown:*/channel_blocked:*/
//        event_unknown:*/events_missing/event_duplicate:*/
//        scope_all_with_steps/by_step_steps_missing/step_unknown:*/
//        step_duplicate:*/by_event_with_steps/ttl_out_of_range/
//        subscription_expired/seat_cap_over/overlap_blocked:*/
//        sub_ref_reused/unsubscribe_unknown/unsubscribe_delete_history/
//        payload_extra_field:*/purpose_missing/rate_over_cap/
//        ack_claim/overwrite_claim/delete_claim/
//        upstream_notify_invalid/tier_unknown:*/
//        tier_calibre_mismatch:*/values_hardcoded_claim/
//        price_hardcoded_claim/closed_claim/dispatched_claim/
//        registered_claim/subscribed_claim/sent_claim/
//        charging_claim/executable_claim/credential_key:*/
//        price_field/extra_field:*
//  验收数：verify-package-panel-receipt-dispatch-registration-
//        subscription-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不真订阅不激活不真发送
//       不派发不预告不弹卡不追加本体不点亮不部署不公开不收费
//       不删除不自销账；订阅齐≠已订阅≠已激活≠已发送≠已登记≠
//       已派发≠已计入≠已追加≠已点亮≠已销账≠下批解锁≠可收费；
//       12闸/订席分级/范围模式事件钉法/ttl1-90每席上限5/重叠
//       整拒/退订续订/登记落点待指挥官裁；价格数值会员系统自主
//       设置不写死，具体数按发达国家收入+大厂对比+先收未来钱
//       定（James未定），军师API不外卖。
// 真缺口：派单登记只判13单规格ready1、登记审计只判13登记事件
// 覆盖、登记留存只判保留时钟、登记查询只判逐查返回、登记导出
// 只判整批出包、登记导入只判入包对版、登记通知只判一次性推送
// 谁发给谁——13单登记常驻订阅面（谁能订、范围all/by-step/
// by-event钉单与事件、模式与订席对版、渠道、有效期ttl与过期
// 续订、每席上限、与既有订阅重叠去重还是整拒、退订未知与删不
// 删历史、载荷白名单、重复幂等、夜里离线挂队不激活、干跑通知
// 闸对版）此前无一处实算；同名件施工前文件0、开关账「套餐派单
// 登记订阅」命中0。本包真调用上游 notifySpecs()/
// receiptDispatchRegistrationNotificationGate() 聚合干跑，不复制
// 通知/登记判定、不改上游本体。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { notifySpecs, receiptDispatchRegistrationNotificationGate,
  NOTIFY_EVENTS, RESULT_FIELDS, TIERS, tierChecks }
  from './package-panel-receipt-dispatch-registration-notification-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey',
  'api_key', 'credential', 'privateKey', 'accessKey'];
export const SUB_FIELDS = ['subscriber', 'purpose', 'subRef',
  'action', 'scope', 'mode', 'channel', 'steps', 'events', 'ttlDays',
  'ageDays', 'existing', 'existingCount', 'scanCount', 'night',
  'offline', 'registrations', 'completed', 'payloadFields',
  'tierClaim', 'calibreClaim', 'ack', 'overwrite', 'deleteOriginal',
  'deleteHistory'];
export const SUB_SCOPES = ['all', 'by-step', 'by-event'];
export const SUB_MODES = ['detail', 'summary'];
export const SUB_EVENTS = [...NOTIFY_EVENTS];
export const SUB_CHANNEL = 'mesh-repo-events';
export const SUBSCRIBERS = ['commander', 'james'];
export const SUB_TTL_MIN = 1; // 提案:有效期下限1天
export const SUB_TTL_MAX = 90; // 提案:有效期上限90天
export const SUB_SEAT_CAP = 5; // 提案:每席订阅上限5
export const SUB_RATE_CAP = 10; // 提案:同席限速10次
export { RESULT_FIELDS, TIERS, tierChecks };

export function subscriptionSpecs() {
  return notifySpecs().map((s) => {
    const spec = {
      seq: s.seq, step: s.step, slipId: s.slipId,
      depsCount: s.depsCount, expectedReceipts: s.expectedReceipts,
      ruler: s.ruler, registrar: s.registrar,
      slipFingerprint: s.slipFingerprint,
      notifyFingerprint: s.notifyFingerprint,
      eventStates: [...SUB_EVENTS],
      payloadFields: [...RESULT_FIELDS],
    };
    spec.subscriptionFingerprint = sha(JSON.stringify(
      ['subscription', spec.slipId, spec.notifyFingerprint,
        spec.registrar])).slice(0, 12);
    return spec;
  });
}

const seenRefs = new Map();
export function receiptDispatchRegistrationSubscriptionGate(rawInput = {}) {
  const input = rawInput || {};
  const errors = [];
  const CLAIM_KEYS = { closed: 'closed_claim',
    accepted: 'closed_claim', dispatched: 'dispatched_claim',
    registered: 'registered_claim', subscribed: 'subscribed_claim',
    sent: 'sent_claim', charging: 'charging_claim',
    executable: 'executable_claim',
    nextBatchUnlocked: 'next_batch_unlock_claim' };
  for (const k of Object.keys(input)) {
    if (FORBIDDEN_KEYS.includes(k)) errors.push(`credential_key:${k}`);
    else if (k === 'price') errors.push('price_field');
    else if (CLAIM_KEYS[k] && input[k]) errors.push(CLAIM_KEYS[k]);
    else if (!SUB_FIELDS.includes(k) && !CLAIM_KEYS[k]) {
      errors.push(`extra_field:${k}`);
    }
  }
  for (const f of ['subscriber', 'purpose', 'subRef']) {
    if (!input[f]) errors.push(f === 'purpose' ? 'purpose_missing'
      : `sub_missing_field:${f}`);
  }
  if (input.subscriber === 'liudi-s6') {
    errors.push('self_subscribe_blocked');
  } else if (input.subscriber &&
    !SUBSCRIBERS.includes(input.subscriber)) {
    errors.push(`subscriber_blocked:${input.subscriber}`);
  }
  const action = input.action || 'subscribe';
  const scope = input.scope || 'all';
  const mode = input.mode || 'summary';
  if (!SUB_SCOPES.includes(scope)) errors.push(`scope_unknown:${scope}`);
  if (!SUB_MODES.includes(mode)) errors.push(`mode_unknown:${mode}`);
  else if (input.subscriber === 'james' && mode !== 'summary') {
    errors.push('sub_detail_blocked:james');
  }
  const channel = input.channel || SUB_CHANNEL;
  if (channel !== SUB_CHANNEL) errors.push(`channel_blocked:${channel}`);
  if ((input.scanCount ?? 1) > SUB_RATE_CAP) errors.push('rate_over_cap');
  if (input.ack) errors.push('ack_claim');
  if (input.overwrite) errors.push('overwrite_claim');
  if (input.deleteOriginal) errors.push('delete_claim');
  if (input.deleteHistory) errors.push('unsubscribe_delete_history');
  for (const f of input.payloadFields || []) {
    if (!RESULT_FIELDS.includes(f)) errors.push(`payload_extra_field:${f}`);
  }
  if (input.tierClaim) {
    const t = TIERS.find((x) => x.tier === input.tierClaim.tier);
    if (!t) errors.push(`tier_unknown:${input.tierClaim.tier}`);
    else {
      for (const f of ['capacity', 'devices', 'groups']) {
        if (input.tierClaim[f] !== undefined &&
          String(input.tierClaim[f]) !== String(t[f])) {
          errors.push(`tier_calibre_mismatch:${t.tier}.${f}`);
        }
      }
      if (input.tierClaim.audience !== undefined) {
        const want = { free: '普通用户', entry: '个人',
          mid: '个人开发者', high: '有用户群体的开发者和厂商' }[t.tier];
        if (input.tierClaim.audience !== want) {
          errors.push(`tier_calibre_mismatch:${t.tier}.audience`);
        }
      }
    }
  }
  if (input.calibreClaim) {
    if (input.calibreClaim.valuesHardcoded) {
      errors.push('values_hardcoded_claim');
    }
    if (input.calibreClaim.priceHardcoded) {
      errors.push('price_hardcoded_claim');
    }
  }
  const specs = subscriptionSpecs();
  const spec = Object.fromEntries(specs.map((s) => [s.step, s]));
  const steps = input.steps || [];
  const events = input.events || [];
  let coveredSteps = [];
  if (action === 'unsubscribe') {
    const known = (input.existing || []).some(
      (e) => e.subRef === input.subRef);
    if (!known) errors.push('unsubscribe_unknown');
  } else {
    const ttl = input.ttlDays ?? 30;
    if (ttl < SUB_TTL_MIN || ttl > SUB_TTL_MAX) {
      errors.push('ttl_out_of_range');
    }
    if ((input.ageDays ?? 0) > ttl) errors.push('subscription_expired');
    if ((input.existingCount ?? 0) >= SUB_SEAT_CAP) {
      errors.push('seat_cap_over');
    }
    if (!events.length) errors.push('events_missing');
    const seenEv = new Set();
    for (const ev of events) {
      if (!SUB_EVENTS.includes(ev)) errors.push(`event_unknown:${ev}`);
      else if (seenEv.has(ev)) errors.push(`event_duplicate:${ev}`);
      seenEv.add(ev);
    }
    if (scope === 'all') {
      if (steps.length) errors.push('scope_all_with_steps');
      coveredSteps = specs.map((s) => s.step);
    } else if (scope === 'by-step') {
      if (!steps.length) errors.push('by_step_steps_missing');
      const seen = new Set();
      for (const st of steps) {
        if (!spec[st]) errors.push(`step_unknown:${st}`);
        else if (seen.has(st)) errors.push(`step_duplicate:${st}`);
        seen.add(st);
      }
      coveredSteps = steps.filter((st) => spec[st]);
    } else if (scope === 'by-event') {
      if (steps.length) errors.push('by_event_with_steps');
      coveredSteps = specs.map((s) => s.step);
    }
    for (const e of input.existing || []) {
      if (e.subscriber !== input.subscriber) continue;
      const eSteps = e.steps && e.steps.length
        ? e.steps : specs.map((s) => s.step);
      for (const st of coveredSteps) {
        if (!eSteps.includes(st)) continue;
        for (const ev of events) {
          if ((e.events || []).includes(ev)) {
            errors.push(`overlap_blocked:${st}:${ev}`);
          }
        }
      }
    }
  }
  // 干跑通知闸对版:覆盖单逐事件状态对版时通知闸须valid
  let dryRunNotifyValid = null;
  if (action !== 'unsubscribe' && errors.length === 0 &&
    input.subscriber === 'commander' && mode === 'detail') {
    const regs = input.registrations || specs.map((s) => s.step);
    const dry = receiptDispatchRegistrationNotificationGate({
      sender: 'liudi-s6', recipient: 'commander',
      purpose: 'sim-subscription-dry-run',
      notifyRef: `SIM-SUB-DRY-${input.subRef}`,
      type: 'detail', steps: coveredSteps.slice(0, 1),
      event: events[0], registrations: regs,
      completed: input.completed || [],
    });
    dryRunNotifyValid = dry.valid;
    if (!dry.valid && !(dry.errors || []).some(
      (e) => e.startsWith('event_stale'))) {
      errors.push('upstream_notify_invalid');
    }
  }
  const queued = (input.night || input.offline) &&
    errors.length === 0 ? 1 : 0;
  let duplicate = 0;
  const sig = sha(JSON.stringify([input.subscriber, input.purpose,
    action, scope, mode, channel, [...steps].sort(),
    [...events].sort(), input.ttlDays ?? 30]));
  if (input.subRef && errors.length === 0 && !queued &&
    action !== 'unsubscribe') {
    if (seenRefs.has(input.subRef)) {
      if (seenRefs.get(input.subRef) === sig) duplicate = 1;
      else errors.push('sub_ref_reused');
    } else seenRefs.set(input.subRef, sig);
  }
  const valid = errors.length === 0;
  const pairs = valid && !queued && action !== 'unsubscribe'
    ? coveredSteps.length * events.length : 0;
  return { valid, queued, duplicate, subscribed: false, active: 0,
    coveredSteps: valid && !queued ? coveredSteps : [],
    coveredCount: valid && !queued ? coveredSteps.length : 0,
    pairCount: pairs, dryRunNotifyValid,
    counted: 0, closed: 0, dispatched: 0, nextBatchUnlocked: 0,
    executable: false, errors: [...new Set(errors)] };
}

function scenarios() {
  const S = subscriptionSpecs().map((s) => s.step);
  const base = { subscriber: 'commander', purpose: 'sim-subscribe' };
  const run = (id, input) => ({ id,
    ...receiptDispatchRegistrationSubscriptionGate({ ...base,
      subRef: `SIM-SUB-${id}`, ...input }) });
  const allReady = { scope: 'all', mode: 'detail', events: ['ready'],
    registrations: S };
  const out = [];
  out.push(run('all-ready', allReady));
  out.push(run('all-four-events', { scope: 'all', mode: 'detail',
    events: [...SUB_EVENTS], registrations: S }));
  out.push(run('by-step-one', { scope: 'by-step', mode: 'detail',
    steps: ['dispatch'], events: ['ready'], registrations: S }));
  out.push(run('by-event-completed', { scope: 'by-event',
    mode: 'detail', events: ['completed'], registrations: S,
    completed: S }));
  out.push(run('james-summary', { subscriber: 'james', scope: 'all',
    mode: 'summary', events: ['ready'], registrations: S }));
  out.push(run('commander-summary', { scope: 'all', mode: 'summary',
    events: ['ready'], registrations: S }));
  out.push(run('ttl-boundary-low', { ...allReady, ttlDays: 1 }));
  out.push(run('ttl-boundary-high', { ...allReady, ttlDays: 90 }));
  out.push(run('seat-cap-boundary', { ...allReady, existingCount: 4 }));
  out.push(run('unsubscribe-known', { action: 'unsubscribe',
    existing: [{ subRef: 'SIM-SUB-unsubscribe-known',
      subscriber: 'commander', steps: [], events: ['ready'] }] }));
  out.push(run('overlap-other-seat-ok', { ...allReady,
    existing: [{ subRef: 'X1', subscriber: 'james', steps: [],
      events: ['ready'] }] }));
  out.push(run('overlap-other-event-ok', { ...allReady,
    existing: [{ subRef: 'X2', subscriber: 'commander', steps: [],
      events: ['completed'] }] }));
  out.push(run('night-queued', { ...allReady, night: true }));
  out.push(run('offline-queued', { ...allReady, offline: true }));
  out.push(run('tier-mid-ok', { ...allReady, tierClaim:
    { tier: 'mid', capacity: '1G', devices: 5, groups: 1,
      audience: '个人开发者' } }));
  out.push(run('configurable-ok', { ...allReady, calibreClaim:
    { valuesHardcoded: false, priceHardcoded: false } }));
  out.push(run('james-detail', { subscriber: 'james', ...allReady }));
  out.push(run('self-subscribe', { subscriber: 'liudi-s6',
    ...allReady }));
  out.push(run('public-subscriber', { subscriber: 'public',
    ...allReady }));
  out.push(run('unknown-subscriber', { subscriber: 'vip',
    ...allReady }));
  out.push(run('purpose-missing', { purpose: '', ...allReady }));
  out.push(run('scope-unknown', { ...allReady, scope: 'deep' }));
  out.push(run('mode-unknown', { ...allReady, mode: 'deep' }));
  out.push(run('channel-chat', { ...allReady, channel: 'chat' }));
  out.push(run('scope-all-with-steps', { ...allReady,
    steps: ['dispatch'] }));
  out.push(run('by-step-missing', { scope: 'by-step', mode: 'detail',
    events: ['ready'], registrations: S }));
  out.push(run('step-unknown', { scope: 'by-step', mode: 'detail',
    steps: ['nope'], events: ['ready'], registrations: S }));
  out.push(run('step-duplicate', { scope: 'by-step', mode: 'detail',
    steps: ['dispatch', 'dispatch'], events: ['ready'],
    registrations: S }));
  out.push(run('by-event-with-steps', { scope: 'by-event',
    mode: 'detail', steps: ['dispatch'], events: ['ready'],
    registrations: S }));
  out.push(run('events-missing', { scope: 'all', mode: 'detail',
    events: [], registrations: S }));
  out.push(run('event-unknown', { ...allReady, events: ['done'] }));
  out.push(run('event-duplicate', { ...allReady,
    events: ['ready', 'ready'] }));
  out.push(run('ttl-zero', { ...allReady, ttlDays: 0 }));
  out.push(run('ttl-over', { ...allReady, ttlDays: 91 }));
  out.push(run('expired', { ...allReady, ttlDays: 30, ageDays: 31 }));
  out.push(run('seat-cap-over', { ...allReady, existingCount: 5 }));
  out.push(run('overlap-blocked', { ...allReady,
    existing: [{ subRef: 'X3', subscriber: 'commander', steps: [],
      events: ['ready'] }] }));
  out.push(run('unsubscribe-unknown', { action: 'unsubscribe',
    existing: [] }));
  out.push(run('unsubscribe-delete-history',
    { action: 'unsubscribe', deleteHistory: true,
      existing: [{ subRef: 'SIM-SUB-unsubscribe-delete-history',
        subscriber: 'commander', steps: [], events: ['ready'] }] }));
  out.push(run('payload-dedupe', { ...allReady,
    payloadFields: ['dedupeCode'] }));
  out.push(run('rate-over', { ...allReady, scanCount: 11 }));
  out.push(run('ack-claim', { ...allReady, ack: true }));
  out.push(run('subscribed-claim', { ...allReady, subscribed: true }));
  out.push(run('sent-claim', { ...allReady, sent: true }));
  out.push(run('overwrite', { ...allReady, overwrite: true }));
  out.push(run('delete-original', { ...allReady,
    deleteOriginal: true }));
  out.push(run('tier-old-three', { ...allReady, tierClaim:
    { tier: 'mid', devices: 10 } }));
  out.push(run('tier-audience-wrong', { ...allReady, tierClaim:
    { tier: 'mid', audience: '入门开发者' } }));
  out.push(run('values-hardcoded', { ...allReady, calibreClaim:
    { valuesHardcoded: true } }));
  out.push(run('price-hardcoded', { ...allReady, calibreClaim:
    { priceHardcoded: true } }));
  out.push(run('closed-claim', { ...allReady, closed: true }));
  out.push(run('credential-key', { ...allReady, token: 'x' }));
  out.push(run('price-field', { ...allReady, price: 1 }));
  const dupInput = { ...base, subRef: 'SIM-SUB-DUP', ...allReady };
  receiptDispatchRegistrationSubscriptionGate(dupInput);
  out.push({ id: 'duplicate-idempotent',
    ...receiptDispatchRegistrationSubscriptionGate(dupInput) });
  out.push({ id: 'sub-ref-reused',
    ...receiptDispatchRegistrationSubscriptionGate({ ...dupInput,
      purpose: 'other' }) });
  return out;
}

export function buildReceiptDispatchRegistrationSubscription() {
  const specs = subscriptionSpecs();
  const tc = tierChecks();
  const totals = {
    slips: specs.length,
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 36, priceReceiptOutsideChain: 1,
    subscriptionFingerprintsUnique: new Set(
      specs.map((s) => s.subscriptionFingerprint)).size,
    notifyFingerprintsUnique: new Set(
      specs.map((s) => s.notifyFingerprint)).size,
    payloadFieldCount: RESULT_FIELDS.length,
    eventCount: SUB_EVENTS.length,
    tierChecksPassed: tc.filter((x) => x.found).length,
    tierChecksTotal: tc.length,
    totalFingerprint: sha(JSON.stringify(
      specs.map((s) => s.subscriptionFingerprint))).slice(0, 12),
  };
  return {
    package: 'package-panel-receipt-dispatch-registration-subscription-precondition',
    operator: 'liudi-s6', organ: 'membership+panel',
    judgement: 'receipt-dispatch-registration-subscription-precondition-awaiting-subscriptions',
    synthetic: true, appendReady: false, price: null,
    pending_unique_total: null, ruling: null,
    subscriptionSpecs: specs, tiers: TIERS, tierChecks: tc,
    scenarios: scenarios(), totals,
    trueRegistered: 0, trueSubscribed: 0, trueSent: 0,
    trueDispatched: 0, counted: 0, closed: 0, nextBatchUnlocked: 0,
    appendedDrafts: '0/15', litDrafts: '0/15',
    boundary: { applied: false, appendedToBody: false,
      panelLit: false, deployed: false, publicOpen: false,
      charging: false, registeredOnBus: false, executed: false,
      accepted: false, cardShown: false, announced: false,
      scriptWritten: false, registered: false, subscribed: false,
      sent: false, deleted: false },
  };
}

export function validateReceiptDispatchRegistrationSubscription(s) {
  const errors = [];
  if (s.totals.slips !== 13) errors.push('slips_not_13');
  if (s.totals.expectedReceipts !== 363) errors.push('expected_not_363');
  if (s.totals.subscriptionFingerprintsUnique !== 13) {
    errors.push('subscription_fingerprints_not_unique');
  }
  if (s.totals.tierChecksPassed !== s.totals.tierChecksTotal) {
    errors.push('tier_checks_not_all_found');
  }
  if (s.price !== null) errors.push('price_not_null');
  if (s.trueRegistered !== 0 || s.trueSubscribed !== 0 ||
    s.trueSent !== 0 || s.trueDispatched !== 0 ||
    s.counted !== 0 || s.closed !== 0) {
    errors.push('true_state_not_zero');
  }
  for (const [k, v] of Object.entries(s.boundary)) {
    if (v !== false) errors.push(`boundary_not_false:${k}`);
  }
  return errors;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--subscribe')) {
    console.error('refused: precondition only, no true subscription');
    process.exit(2);
  }
  const s = buildReceiptDispatchRegistrationSubscription();
  const errors = validateReceiptDispatchRegistrationSubscription(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'package-panel-receipt-dispatch-registration-subscription-precondition-status-2026-12-23.json',
      dir), JSON.stringify(s, null, 2));
  }
  console.log(JSON.stringify({ totals: s.totals,
    scenarios: s.scenarios.length, errors }, null, 2));
  process.exit(errors.length ? 1 : 0);
}
