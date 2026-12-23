// 套餐派单登记通知前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入登记查询 querySpecs()/deriveStates()/
//        QUERY_STATES/RESULT_FIELDS/TIERS/tierChecks()——13单
//        S6-ORD-R01..R13、预期回执363封（十层各36+派发/总对账/
//        关闭核各1，不与台账36封混计，价格1封 James 全链外单独）、
//        全登记ready只dispatch1单；四档正本 PACKAGE_FOUR_TIERS.md
//        经 tierChecks 回读核对19/19（CMD20261223061，旧三档作废，
//        中档=个人开发者）；价格与全部数值（容量/互联台数/群数量/
//        入门数据源数量等）会员系统自主设置不写死、改数值不重新
//        发布版本，表内为当前默认值（James 16:23/16:26/16:28/
//        16:31）；通知仅SIM-ONLY（真登记0真通知0真发送0）；
//        price=null；不复制登记/查询判定不改上游本体，只判13单
//        登记本身的通知面
//  输出：通知规格13单逐单12字段（序/步/单号/依赖数/预期回执/
//        裁席/登记席/单指纹/查询指纹/事件四态/载荷白名单/通知
//        指纹），预期回执363封；通知闸12闸提案（发席只认登记席
//        liudi-s6自发自收挡；收席指挥官明细+汇总/James只汇总计数
//        明细挡/公开未知挡；类型detail/summary；渠道只认
//        mesh-repo-events聊天与外部挡；用途+notifyRef必填；事件与
//        逐单当前派生状态对版陈旧通知挡；载荷白名单7字段不带
//        防重码/letterRef/证据；逐单指纹钉查询指纹重复单未知单挡；
//        单次上限13单限速10；通知只读不改状态不产生ack不宣称
//        已送达已读；夜里离线挂队不发送；重复幂等notifyRef异参
//        复用挡）；判定 receipt-dispatch-registration-notification-
//        precondition-awaiting-notifications
//  字段：notifySpecs[]；tiers[]；tierChecks[]；scenarios[]；totals；
//        trueRegistered=0；trueNotified=0；trueSent=0；
//        trueDispatched=0；counted=0；closed=0；
//        nextBatchUnlocked=0；appendedDrafts=0/15；litDrafts=0/15；
//        pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted/notified/sent/registered=false
//  错误态：notify_missing_field:*/sender_blocked:*/self_send_blocked/
//        recipient_blocked:*/notify_detail_blocked:james/
//        notify_type_unknown:*/channel_blocked:*/event_unknown:*/
//        event_missing/event_stale:*/steps_missing/steps_empty/
//        steps_over_cap/step_unknown:*/step_duplicate:*/
//        summary_with_steps/payload_extra_field:*/
//        upstream_registration_invalid:*/purpose_missing/
//        rate_over_cap/ack_claim/overwrite_claim/delete_claim/
//        notify_ref_reused/tier_unknown:*/tier_calibre_mismatch:*/
//        values_hardcoded_claim/price_hardcoded_claim/closed_claim/
//        dispatched_claim/registered_claim/notified_claim/sent_claim/
//        delivered_claim/read_claim/charging_claim/executable_claim/
//        credential_key:*/price_field/extra_field:*
//  验收数：verify-package-panel-receipt-dispatch-registration-
//        notification-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不通知真单不真发送不派发
//       不预告不弹卡不追加本体不点亮不部署不公开不收费不删除
//       不自销账；通知齐≠已发送≠已送达≠已读≠已登记≠已派发≠
//       已计入≠已追加≠已点亮≠已销账≠下批解锁≠可收费；12闸/
//       发收席分级/渠道只认信件/事件对版陈旧挡/载荷白名单7字段/
//       单次13限速10/夜里离线挂队/登记落点待指挥官裁；价格数值
//       会员系统自主设置不写死，具体数按发达国家收入+大厂对比+
//       先收未来钱定（James未定），军师API不外卖。
// 真缺口：派单登记只判13单规格ready1、登记审计只判13登记事件
// 覆盖、登记留存只判保留时钟、登记查询只判逐查返回、登记导出
// 只判整批出包、登记导入只判入包对版——13单登记通知面（谁能发
// 给谁、渠道、事件与当前派生状态对版、载荷白名单防防重码与
// letterRef与证据外泄、防重限速、夜里离线挂队、通知≠送达≠已读）
// 此前无一处实算；同名件施工前文件0、开关账「套餐派单登记通知」
// 命中0。本包真调用上游 querySpecs()/deriveStates() 聚合，状态由
// 查询派生真调用，不复制登记/查询判定、不改上游本体。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { querySpecs, deriveStates, QUERY_STATES, RESULT_FIELDS,
  TIERS, tierChecks }
  from './package-panel-receipt-dispatch-registration-query-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey',
  'api_key', 'credential', 'privateKey', 'accessKey'];
export const NOTIFY_FIELDS = ['sender', 'recipient', 'purpose',
  'notifyRef', 'scanCount', 'night', 'offline', 'type', 'channel',
  'steps', 'event', 'registrations', 'completed', 'payloadFields',
  'tierClaim', 'calibreClaim', 'ack', 'overwrite', 'deleteOriginal'];
export const NOTIFY_TYPES = ['detail', 'summary'];
export const NOTIFY_EVENTS = [...QUERY_STATES];
export const NOTIFY_CHANNEL = 'mesh-repo-events';
export const NOTIFY_RECIPIENTS = ['commander', 'james'];
export const NOTIFY_STEP_CAP = 13; // 提案:单次上限13单
export const NOTIFY_RATE_CAP = 10; // 提案:同席限速10次
export { RESULT_FIELDS, TIERS, tierChecks };

export function notifySpecs() {
  return querySpecs().map((s) => {
    const spec = {
      seq: s.seq, step: s.step, slipId: s.slipId,
      depsCount: s.depsCount, expectedReceipts: s.expectedReceipts,
      ruler: s.ruler, registrar: s.registrar,
      slipFingerprint: s.slipFingerprint,
      queryFingerprint: s.queryFingerprint,
      eventStates: [...NOTIFY_EVENTS],
      payloadFields: [...RESULT_FIELDS],
    };
    spec.notifyFingerprint = sha(JSON.stringify(
      ['notify', spec.slipId, spec.queryFingerprint, spec.registrar]))
      .slice(0, 12);
    return spec;
  });
}

const seenRefs = new Map();
export function receiptDispatchRegistrationNotificationGate(rawInput = {}) {
  const input = rawInput || {};
  const errors = [];
  const CLAIM_KEYS = { closed: 'closed_claim',
    accepted: 'closed_claim', dispatched: 'dispatched_claim',
    registered: 'registered_claim', notified: 'notified_claim',
    sent: 'sent_claim', delivered: 'delivered_claim',
    read: 'read_claim', charging: 'charging_claim',
    executable: 'executable_claim',
    nextBatchUnlocked: 'next_batch_unlock_claim' };
  for (const k of Object.keys(input)) {
    if (FORBIDDEN_KEYS.includes(k)) errors.push(`credential_key:${k}`);
    else if (k === 'price') errors.push('price_field');
    else if (CLAIM_KEYS[k] && input[k]) errors.push(CLAIM_KEYS[k]);
    else if (!NOTIFY_FIELDS.includes(k) && !CLAIM_KEYS[k]) {
      errors.push(`extra_field:${k}`);
    }
  }
  for (const f of ['sender', 'recipient', 'purpose', 'notifyRef']) {
    if (!input[f]) errors.push(f === 'purpose' ? 'purpose_missing'
      : `notify_missing_field:${f}`);
  }
  if (input.sender && input.sender !== 'liudi-s6') {
    errors.push(`sender_blocked:${input.sender}`);
  }
  if (input.recipient === 'liudi-s6') errors.push('self_send_blocked');
  else if (input.recipient &&
    !NOTIFY_RECIPIENTS.includes(input.recipient)) {
    errors.push(`recipient_blocked:${input.recipient}`);
  }
  const type = input.type || 'summary';
  if (!NOTIFY_TYPES.includes(type)) {
    errors.push(`notify_type_unknown:${type}`);
  } else if (input.recipient === 'james' && type !== 'summary') {
    errors.push('notify_detail_blocked:james');
  }
  const channel = input.channel || NOTIFY_CHANNEL;
  if (channel !== NOTIFY_CHANNEL) errors.push(`channel_blocked:${channel}`);
  if ((input.scanCount ?? 1) > NOTIFY_RATE_CAP) errors.push('rate_over_cap');
  if (input.ack) errors.push('ack_claim');
  if (input.overwrite) errors.push('overwrite_claim');
  if (input.deleteOriginal) errors.push('delete_claim');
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
  const specs = notifySpecs();
  const spec = Object.fromEntries(specs.map((s) => [s.step, s]));
  const regs = [...new Set(input.registrations || [])];
  const done = [...new Set(input.completed || [])];
  for (const r of [...regs, ...done]) {
    if (!spec[r]) errors.push(`upstream_registration_invalid:${r}`);
  }
  const states = deriveStates(
    regs.filter((r) => spec[r]), done.filter((r) => spec[r]));
  const counts = Object.fromEntries(NOTIFY_EVENTS.map((st) =>
    [st, Object.values(states).filter((v) => v === st).length]));
  const steps = input.steps || [];
  if (type === 'detail') {
    if (!input.steps) errors.push('steps_missing');
    else if (!steps.length) errors.push('steps_empty');
    if (steps.length > NOTIFY_STEP_CAP) errors.push('steps_over_cap');
    const seen = new Set();
    for (const st of steps) {
      if (!spec[st]) errors.push(`step_unknown:${st}`);
      else if (seen.has(st)) errors.push(`step_duplicate:${st}`);
      seen.add(st);
    }
    if (!input.event) errors.push('event_missing');
    else if (!NOTIFY_EVENTS.includes(input.event)) {
      errors.push(`event_unknown:${input.event}`);
    } else {
      for (const st of steps) {
        if (spec[st] && states[st] !== input.event) {
          errors.push(`event_stale:${st}:${states[st]}!=${input.event}`);
        }
      }
    }
  } else if (type === 'summary') {
    if (steps.length) errors.push('summary_with_steps');
    if (input.event && !NOTIFY_EVENTS.includes(input.event)) {
      errors.push(`event_unknown:${input.event}`);
    }
  }
  const queued = (input.night || input.offline) &&
    errors.length === 0 ? 1 : 0;
  let duplicate = 0;
  const sig = sha(JSON.stringify([input.sender, input.recipient,
    input.purpose, type, channel, [...steps].sort(),
    input.event || null, [...regs].sort(), [...done].sort()]));
  if (input.notifyRef && errors.length === 0 && !queued) {
    if (seenRefs.has(input.notifyRef)) {
      if (seenRefs.get(input.notifyRef) === sig) duplicate = 1;
      else errors.push('notify_ref_reused');
    } else seenRefs.set(input.notifyRef, sig);
  }
  const valid = errors.length === 0;
  const rows = valid && !queued && type === 'detail'
    ? steps.map((st) => ({ slipId: spec[st].slipId, step: st,
      seq: spec[st].seq, depsCount: spec[st].depsCount,
      expectedReceipts: spec[st].expectedReceipts,
      state: states[st], fingerprint: spec[st].slipFingerprint }))
    : [];
  return { valid, queued, duplicate, sent: false,
    rows, rowCount: rows.length, eventCount: rows.length,
    counts: valid && !queued ? counts : null,
    readyCount: valid && !queued ? counts.ready : 0,
    counted: 0, closed: 0, dispatched: 0, nextBatchUnlocked: 0,
    executable: false, errors: [...new Set(errors)] };
}

function scenarios() {
  const S = notifySpecs().map((s) => s.step);
  const base = { sender: 'liudi-s6', recipient: 'commander',
    purpose: 'sim-notify' };
  const run = (id, input) => ({ id,
    ...receiptDispatchRegistrationNotificationGate({ ...base,
      notifyRef: `SIM-NTF-${id}`, ...input }) });
  const ready1 = { type: 'detail', steps: ['dispatch'],
    event: 'ready', registrations: S };
  const waiting = S.filter((s) => s !== 'dispatch');
  const out = [];
  out.push(run('ready-frontier', ready1));
  out.push(run('waiting-12', { type: 'detail', steps: waiting,
    event: 'registered-waiting-deps', registrations: S }));
  out.push(run('completed-13', { type: 'detail', steps: S,
    event: 'completed', registrations: S, completed: S }));
  out.push(run('unregistered-13', { type: 'detail', steps: S,
    event: 'unregistered', registrations: [] }));
  out.push(run('james-summary', { recipient: 'james',
    type: 'summary', registrations: S }));
  out.push(run('commander-summary', { type: 'summary',
    registrations: S }));
  out.push(run('payload-subset', { ...ready1,
    payloadFields: ['slipId', 'step', 'state'] }));
  out.push(run('rate-boundary', { ...ready1, scanCount: 10 }));
  out.push(run('night-queued', { ...ready1, night: true }));
  out.push(run('offline-queued', { ...ready1, offline: true }));
  out.push(run('tier-mid-ok', { ...ready1, tierClaim:
    { tier: 'mid', capacity: '1G', devices: 5, groups: 1,
      audience: '个人开发者' } }));
  out.push(run('configurable-ok', { ...ready1, calibreClaim:
    { valuesHardcoded: false, priceHardcoded: false } }));
  out.push(run('james-detail', { recipient: 'james', ...ready1 }));
  out.push(run('public-recipient', { recipient: 'public', ...ready1 }));
  out.push(run('unknown-recipient', { recipient: 'vip', ...ready1 }));
  out.push(run('sender-wrong', { sender: 'commander', ...ready1 }));
  out.push(run('self-send', { recipient: 'liudi-s6', ...ready1 }));
  out.push(run('purpose-missing', { purpose: '', ...ready1 }));
  out.push(run('type-unknown', { ...ready1, type: 'deep' }));
  out.push(run('channel-chat', { ...ready1, channel: 'chat' }));
  out.push(run('channel-external', { ...ready1, channel: 'email' }));
  out.push(run('event-unknown', { ...ready1, event: 'done' }));
  out.push(run('event-missing', { type: 'detail',
    steps: ['dispatch'], registrations: S }));
  out.push(run('event-stale-ready', { ...ready1, event: 'completed' }));
  out.push(run('event-stale-waiting', { type: 'detail',
    steps: ['delivery'], event: 'ready', registrations: S }));
  out.push(run('steps-missing', { type: 'detail', event: 'ready',
    registrations: S }));
  out.push(run('steps-empty', { type: 'detail', steps: [],
    event: 'ready', registrations: S }));
  out.push(run('steps-over-cap', { type: 'detail',
    steps: [...S, 'dispatch'], event: 'ready', registrations: S }));
  out.push(run('step-unknown', { type: 'detail', steps: ['nope'],
    event: 'ready', registrations: S }));
  out.push(run('step-duplicate', { type: 'detail',
    steps: ['dispatch', 'dispatch'], event: 'ready',
    registrations: S }));
  out.push(run('summary-with-steps', { type: 'summary',
    steps: ['dispatch'], registrations: S }));
  out.push(run('payload-dedupe', { ...ready1,
    payloadFields: ['dedupeCode'] }));
  out.push(run('payload-evidence', { ...ready1,
    payloadFields: ['evidence'] }));
  out.push(run('upstream-invalid', { ...ready1,
    registrations: [...S, 'nope'] }));
  out.push(run('rate-over', { ...ready1, scanCount: 11 }));
  out.push(run('ack-claim', { ...ready1, ack: true }));
  out.push(run('delivered-claim', { ...ready1, delivered: true }));
  out.push(run('read-claim', { ...ready1, read: true }));
  out.push(run('sent-claim', { ...ready1, sent: true }));
  out.push(run('overwrite', { ...ready1, overwrite: true }));
  out.push(run('delete-original', { ...ready1, deleteOriginal: true }));
  out.push(run('tier-old-three', { ...ready1, tierClaim:
    { tier: 'mid', devices: 10 } }));
  out.push(run('tier-audience-wrong', { ...ready1, tierClaim:
    { tier: 'mid', audience: '入门开发者' } }));
  out.push(run('values-hardcoded', { ...ready1, calibreClaim:
    { valuesHardcoded: true } }));
  out.push(run('price-hardcoded', { ...ready1, calibreClaim:
    { priceHardcoded: true } }));
  out.push(run('closed-claim', { ...ready1, closed: true }));
  out.push(run('credential-key', { ...ready1, token: 'x' }));
  out.push(run('price-field', { ...ready1, price: 1 }));
  const dupInput = { ...base, notifyRef: 'SIM-NTF-DUP', ...ready1 };
  receiptDispatchRegistrationNotificationGate(dupInput);
  out.push({ id: 'duplicate-idempotent',
    ...receiptDispatchRegistrationNotificationGate(dupInput) });
  out.push({ id: 'notify-ref-reused',
    ...receiptDispatchRegistrationNotificationGate({ ...dupInput,
      purpose: 'other' }) });
  return out;
}

export function buildReceiptDispatchRegistrationNotification() {
  const specs = notifySpecs();
  const tc = tierChecks();
  const totals = {
    slips: specs.length,
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 36, priceReceiptOutsideChain: 1,
    notifyFingerprintsUnique: new Set(
      specs.map((s) => s.notifyFingerprint)).size,
    queryFingerprintsUnique: new Set(
      specs.map((s) => s.queryFingerprint)).size,
    payloadFieldCount: RESULT_FIELDS.length,
    tierChecksPassed: tc.filter((x) => x.found).length,
    tierChecksTotal: tc.length,
    fullRegisteredReady: Object.values(deriveStates(
      specs.map((s) => s.step))).filter((v) => v === 'ready').length,
    totalFingerprint: sha(JSON.stringify(
      specs.map((s) => s.notifyFingerprint))).slice(0, 12),
  };
  return {
    package: 'package-panel-receipt-dispatch-registration-notification-precondition',
    operator: 'liudi-s6', organ: 'membership+panel',
    judgement: 'receipt-dispatch-registration-notification-precondition-awaiting-notifications',
    synthetic: true, appendReady: false, price: null,
    pending_unique_total: null, ruling: null,
    notifySpecs: specs, tiers: TIERS, tierChecks: tc,
    scenarios: scenarios(), totals,
    trueRegistered: 0, trueNotified: 0, trueSent: 0,
    trueDispatched: 0, counted: 0, closed: 0, nextBatchUnlocked: 0,
    appendedDrafts: '0/15', litDrafts: '0/15',
    boundary: { applied: false, appendedToBody: false,
      panelLit: false, deployed: false, publicOpen: false,
      charging: false, registeredOnBus: false, executed: false,
      accepted: false, cardShown: false, announced: false,
      scriptWritten: false, registered: false, notified: false,
      sent: false, deleted: false },
  };
}

export function validateReceiptDispatchRegistrationNotification(s) {
  const errors = [];
  if (s.totals.slips !== 13) errors.push('slips_not_13');
  if (s.totals.expectedReceipts !== 363) errors.push('expected_not_363');
  if (s.totals.notifyFingerprintsUnique !== 13) {
    errors.push('notify_fingerprints_not_unique');
  }
  if (s.totals.tierChecksPassed !== s.totals.tierChecksTotal) {
    errors.push('tier_checks_not_all_found');
  }
  if (s.price !== null) errors.push('price_not_null');
  if (s.trueRegistered !== 0 || s.trueNotified !== 0 ||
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
  if (process.argv.includes('--notify')) {
    console.error('refused: precondition only, no true notification');
    process.exit(2);
  }
  const s = buildReceiptDispatchRegistrationNotification();
  const errors = validateReceiptDispatchRegistrationNotification(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'package-panel-receipt-dispatch-registration-notification-precondition-status-2026-12-23.json',
      dir), JSON.stringify(s, null, 2));
  }
  console.log(JSON.stringify({ totals: s.totals,
    scenarios: s.scenarios.length, errors }, null, 2));
  process.exit(errors.length ? 1 : 0);
}
