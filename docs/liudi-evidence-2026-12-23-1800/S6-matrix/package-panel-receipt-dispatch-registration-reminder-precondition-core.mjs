// 套餐派单登记催办前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入登记订阅 subscriptionSpecs()/RESULT_FIELDS/
//        TIERS/tierChecks() 与登记查询 deriveStates()——13单
//        S6-ORD-R01..R13、预期回执363封（十层各36+派发/总对账/
//        关闭核各1，不与台账36封混计，价格1封 James 全链外单独）、
//        全登记ready只dispatch1单；四档正本 PACKAGE_FOUR_TIERS.md
//        经 tierChecks 回读核对19/19（CMD20261223061，旧三档作废，
//        中档=个人开发者）；价格与全部数值（容量/互联台数/群数量/
//        入门数据源数量等）会员系统自主设置不写死、改数值不重新
//        发布版本，表内为当前默认值（James 16:23/16:26/16:28/
//        16:31）；催办仅SIM-ONLY（真登记0真催办0真发送0）；
//        price=null；不复制订阅/查询/登记判定不改上游本体，只判
//        13单登记本身的催办面，逐单状态由 deriveStates 真派生
//  输出：催办规格13单逐单12字段（序/步/单号/依赖数/预期回执/
//        裁席/登记席/单指纹/订阅指纹/可催状态/载荷白名单/催办
//        指纹），预期回执363封；催办闸12闸提案（催办席只认指挥官/
//        登记席、James/公开发催挡；登记席/指挥官明细+汇总、James
//        只收L3汇总升级、自催挡；可催状态只认 unregistered/
//        registered-waiting-deps/ready，completed不可催且逐单状态
//        与派生对版陈旧挡；逾期门槛 L1>=4h/L2>=12h/L3>=24h；
//        等级与已催次数对版 L=已催+1、催满3次挡；冷却
//        L2>=4h/L3>=12h；渠道只认mesh-repo-events；载荷白名单
//        7字段不带防重码/letterRef/证据；单次上限13单/限速10；
//        夜里离线挂队不发送；重复幂等remindRef异参复用挡）；
//        判定 receipt-dispatch-registration-reminder-
//        precondition-awaiting-reminders
//  字段：reminderSpecs[]；tiers[]；tierChecks[]；scenarios[]；
//        totals；trueRegistered=0；trueReminded=0；trueSent=0；
//        trueDispatched=0；counted=0；closed=0；
//        nextBatchUnlocked=0；appendedDrafts=0/15；litDrafts=0/15；
//        pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted/reminded/sent/registered=false
//  错误态：remind_missing_field:*/sender_blocked:*/
//        recipient_blocked:*/self_remind_blocked/
//        remind_detail_blocked:james/james_non_l3_blocked/
//        type_unknown:*/channel_blocked:*/state_unknown:*/
//        completed_not_remindable/state_stale:*/not_overdue:*/
//        reminder_exhausted/cooldown_not_met/cooldown_unknown/
//        steps_missing/steps_empty/step_cap_over/step_unknown:*/
//        step_duplicate:*/summary_with_steps/payload_extra_field:*/
//        purpose_missing/rate_over_cap/ack_claim/delivered_claim/
//        read_claim/overwrite_claim/delete_claim/tier_unknown:*/
//        tier_calibre_mismatch:*/values_hardcoded_claim/
//        price_hardcoded_claim/closed_claim/dispatched_claim/
//        registered_claim/reminded_claim/sent_claim/
//        charging_claim/executable_claim/credential_key:*/
//        price_field/extra_field:*/remind_ref_reused
//  验收数：verify-package-panel-receipt-dispatch-registration-
//        reminder-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不真催办不真发送不派发
//       不预告不弹卡不追加本体不点亮不部署不公开不收费不删除
//       不自销账；催办齐≠已催办≠已送达≠已读≠已登记≠已派发≠
//       已计入≠已追加≠已点亮≠已销账≠下批解锁≠可收费；12闸/
//       逾期门槛4/12/24h冷却4/12h/催满3次处置/James只收L3汇总/
//       催办席分级/登记落点待指挥官裁；价格数值会员系统自主设置
//       不写死，具体数按发达国家收入+大厂对比+先收未来钱定
//       （James未定），军师API不外卖。
// 真缺口：派单登记只判13单规格ready1、登记审计只判13登记事件
// 覆盖、登记留存只判保留时钟、登记查询只判逐查返回、登记导出
// 只判整批出包、登记导入只判入包对版、登记通知只判一次性推送
// 谁发给谁、登记订阅只判常驻订事件——13单登记催办面（哪种状态
// 能催、停滞多久够格、催几次怎样升级、冷却多久、催满怎样挡、
// 谁能催谁、James何时才收汇总升级）此前无一处实算；同名件施工
// 前文件0、开关账「套餐派单登记催办」命中0。本包真调用上游
// subscriptionSpecs()/deriveStates() 聚合派生逐单状态，不复制
// 订阅/查询/登记判定、不改上游本体。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { subscriptionSpecs, RESULT_FIELDS, TIERS, tierChecks }
  from './package-panel-receipt-dispatch-registration-subscription-precondition-core.mjs';
import { deriveStates }
  from './package-panel-receipt-dispatch-registration-query-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey',
  'api_key', 'credential', 'privateKey', 'accessKey'];
export const REMIND_FIELDS = ['sender', 'recipient', 'purpose',
  'remindRef', 'type', 'channel', 'steps', 'state', 'registrations',
  'completed', 'stalledHours', 'priorReminders', 'hoursSinceLast',
  'scanCount', 'night', 'offline', 'payloadFields', 'tierClaim',
  'calibreClaim', 'ack', 'overwrite', 'deleteOriginal'];
export const REMINDABLE_STATES = ['unregistered',
  'registered-waiting-deps', 'ready'];
export const REMIND_TYPES = ['detail', 'summary'];
export const REMIND_CHANNEL = 'mesh-repo-events';
export const REMIND_SENDERS = ['commander', 'liudi-s6'];
export const REMIND_RECIPIENTS = ['liudi-s6', 'commander', 'james'];
export const REMIND_THRESHOLDS = [4, 12, 24]; // 提案:L1/L2/L3逾期h
export const REMIND_COOLDOWNS = [0, 4, 12]; // 提案:L1/L2/L3冷却h
export const REMIND_MAX = 3; // 提案:催满3次挡
export const REMIND_STEP_CAP = 13; // 提案:单次上限13单
export const REMIND_RATE_CAP = 10; // 提案:同席限速10次
export { RESULT_FIELDS, TIERS, tierChecks };

export function reminderSpecs() {
  return subscriptionSpecs().map((s) => {
    const spec = {
      seq: s.seq, step: s.step, slipId: s.slipId,
      depsCount: s.depsCount, expectedReceipts: s.expectedReceipts,
      ruler: s.ruler, registrar: s.registrar,
      slipFingerprint: s.slipFingerprint,
      subscriptionFingerprint: s.subscriptionFingerprint,
      remindableStates: [...REMINDABLE_STATES],
      payloadFields: [...RESULT_FIELDS],
    };
    spec.reminderFingerprint = sha(JSON.stringify(
      ['reminder', spec.slipId, spec.subscriptionFingerprint,
        spec.registrar])).slice(0, 12);
    return spec;
  });
}

const seenRefs = new Map();
export function receiptDispatchRegistrationReminderGate(rawInput = {}) {
  const input = rawInput || {};
  const errors = [];
  const CLAIM_KEYS = { closed: 'closed_claim',
    accepted: 'closed_claim', dispatched: 'dispatched_claim',
    registered: 'registered_claim', reminded: 'reminded_claim',
    sent: 'sent_claim', delivered: 'delivered_claim',
    read: 'read_claim', charging: 'charging_claim',
    executable: 'executable_claim',
    nextBatchUnlocked: 'next_batch_unlock_claim' };
  for (const k of Object.keys(input)) {
    if (FORBIDDEN_KEYS.includes(k)) errors.push(`credential_key:${k}`);
    else if (k === 'price') errors.push('price_field');
    else if (CLAIM_KEYS[k] && input[k]) errors.push(CLAIM_KEYS[k]);
    else if (!REMIND_FIELDS.includes(k) && !CLAIM_KEYS[k]) {
      errors.push(`extra_field:${k}`);
    }
  }
  for (const f of ['sender', 'recipient', 'purpose', 'remindRef']) {
    if (!input[f]) errors.push(f === 'purpose' ? 'purpose_missing'
      : `remind_missing_field:${f}`);
  }
  if (input.sender && !REMIND_SENDERS.includes(input.sender)) {
    errors.push(`sender_blocked:${input.sender}`);
  }
  if (input.recipient && !REMIND_RECIPIENTS.includes(input.recipient)) {
    errors.push(`recipient_blocked:${input.recipient}`);
  }
  if (input.sender && input.sender === input.recipient) {
    errors.push('self_remind_blocked');
  }
  const type = input.type || 'summary';
  if (!REMIND_TYPES.includes(type)) errors.push(`type_unknown:${type}`);
  const prior = input.priorReminders ?? 0;
  const level = prior + 1;
  if (prior >= REMIND_MAX) errors.push('reminder_exhausted');
  if (input.recipient === 'james') {
    if (type !== 'summary') errors.push('remind_detail_blocked:james');
    else if (level !== 3) errors.push('james_non_l3_blocked');
  }
  const channel = input.channel || REMIND_CHANNEL;
  if (channel !== REMIND_CHANNEL) errors.push(`channel_blocked:${channel}`);
  if ((input.scanCount ?? 1) > REMIND_RATE_CAP) errors.push('rate_over_cap');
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
  const state = input.state;
  if (!state || ![...REMINDABLE_STATES, 'completed'].includes(state)) {
    errors.push(`state_unknown:${state}`);
  } else if (state === 'completed') {
    errors.push('completed_not_remindable');
  }
  if (level <= REMIND_MAX) {
    if ((input.stalledHours ?? 0) < REMIND_THRESHOLDS[level - 1]) {
      errors.push(`not_overdue:L${level}`);
    }
    if (prior > 0) {
      if (input.hoursSinceLast === undefined) {
        errors.push('cooldown_unknown');
      } else if (input.hoursSinceLast < REMIND_COOLDOWNS[level - 1]) {
        errors.push('cooldown_not_met');
      }
    }
  }
  const specs = reminderSpecs();
  const spec = Object.fromEntries(specs.map((s) => [s.step, s]));
  const regs = (input.registrations || []).filter((r) => spec[r]);
  const done = (input.completed || []).filter((r) => spec[r]);
  const states = deriveStates(regs, done);
  const steps = input.steps || [];
  let rows = [];
  if (type === 'detail') {
    if (!input.steps) errors.push('steps_missing');
    else if (!steps.length) errors.push('steps_empty');
    if (steps.length > REMIND_STEP_CAP) errors.push('step_cap_over');
    const seen = new Set();
    for (const st of steps) {
      if (!spec[st]) errors.push(`step_unknown:${st}`);
      else if (seen.has(st)) errors.push(`step_duplicate:${st}`);
      else if (REMINDABLE_STATES.includes(state) &&
        states[st] !== state) errors.push(`state_stale:${st}`);
      seen.add(st);
    }
    rows = steps.filter((st) => spec[st] && states[st] === state);
  } else if (type === 'summary') {
    if (steps.length) errors.push('summary_with_steps');
    rows = specs.map((s) => s.step).filter((st) => states[st] === state);
  }
  const queued = (input.night || input.offline) &&
    errors.length === 0 ? 1 : 0;
  let duplicate = 0;
  const sig = sha(JSON.stringify([input.sender, input.recipient,
    input.purpose, type, channel, [...steps].sort(), state,
    input.stalledHours ?? 0, prior]));
  if (input.remindRef && errors.length === 0 && !queued) {
    if (seenRefs.has(input.remindRef)) {
      if (seenRefs.get(input.remindRef) === sig) duplicate = 1;
      else errors.push('remind_ref_reused');
    } else seenRefs.set(input.remindRef, sig);
  }
  const valid = errors.length === 0;
  return { valid, queued, duplicate, reminded: false, sent: false,
    level: valid ? level : null,
    rows: valid && !queued ? rows : [],
    rowCount: valid && !queued ? rows.length : 0,
    stateCount: valid && !queued
      ? specs.filter((s) => states[s.step] === state).length : 0,
    counted: 0, closed: 0, dispatched: 0, nextBatchUnlocked: 0,
    executable: false, errors: [...new Set(errors)] };
}

function scenarios() {
  const S = reminderSpecs().map((s) => s.step);
  const base = { sender: 'commander', recipient: 'liudi-s6',
    purpose: 'sim-remind', type: 'detail', state: 'ready',
    registrations: S, stalledHours: 4, priorReminders: 0 };
  const run = (id, input) => ({ id,
    ...receiptDispatchRegistrationReminderGate({ ...base,
      remindRef: `SIM-REM-${id}`, ...input }) });
  const out = [];
  out.push(run('l1-ready-frontier', { steps: ['dispatch'] }));
  out.push(run('l1-unregistered-all', { state: 'unregistered',
    registrations: [], steps: S }));
  out.push(run('l1-waiting-deps', {
    state: 'registered-waiting-deps',
    steps: S.filter((s) => s !== 'dispatch') }));
  out.push(run('l2-valid', { steps: ['dispatch'], priorReminders: 1,
    stalledHours: 12, hoursSinceLast: 4 }));
  out.push(run('l3-valid', { steps: ['dispatch'], priorReminders: 2,
    stalledHours: 24, hoursSinceLast: 12 }));
  out.push(run('l3-james-summary', { recipient: 'james',
    type: 'summary', priorReminders: 2, stalledHours: 24,
    hoursSinceLast: 12 }));
  out.push(run('commander-summary', { recipient: 'commander',
    sender: 'liudi-s6', type: 'summary' }));
  out.push(run('threshold-boundary', { steps: ['dispatch'],
    stalledHours: 4 }));
  out.push(run('cooldown-boundary', { steps: ['dispatch'],
    priorReminders: 1, stalledHours: 12, hoursSinceLast: 4 }));
  out.push(run('payload-subset', { steps: ['dispatch'],
    payloadFields: ['slipId', 'step'] }));
  out.push(run('rate-boundary', { steps: ['dispatch'],
    scanCount: 10 }));
  out.push(run('night-queued', { steps: ['dispatch'], night: true }));
  out.push(run('offline-queued', { steps: ['dispatch'],
    offline: true }));
  out.push(run('tier-mid-ok', { steps: ['dispatch'], tierClaim:
    { tier: 'mid', capacity: '1G', devices: 5, groups: 1,
      audience: '个人开发者' } }));
  out.push(run('configurable-ok', { steps: ['dispatch'],
    calibreClaim: { valuesHardcoded: false, priceHardcoded: false } }));
  out.push(run('completed-not-remindable', { state: 'completed',
    completed: S, steps: ['dispatch'] }));
  out.push(run('state-stale', { steps: ['dispatch'],
    registrations: [] }));
  out.push(run('state-unknown', { state: 'done',
    steps: ['dispatch'] }));
  out.push(run('not-overdue-l1', { steps: ['dispatch'],
    stalledHours: 3 }));
  out.push(run('not-overdue-l2', { steps: ['dispatch'],
    priorReminders: 1, stalledHours: 11, hoursSinceLast: 4 }));
  out.push(run('not-overdue-l3', { steps: ['dispatch'],
    priorReminders: 2, stalledHours: 23, hoursSinceLast: 12 }));
  out.push(run('reminder-exhausted', { steps: ['dispatch'],
    priorReminders: 3, stalledHours: 48, hoursSinceLast: 24 }));
  out.push(run('cooldown-not-met', { steps: ['dispatch'],
    priorReminders: 1, stalledHours: 12, hoursSinceLast: 3 }));
  out.push(run('cooldown-unknown', { steps: ['dispatch'],
    priorReminders: 1, stalledHours: 12 }));
  out.push(run('james-detail', { recipient: 'james',
    steps: ['dispatch'] }));
  out.push(run('james-non-l3', { recipient: 'james', type: 'summary' }));
  out.push(run('self-remind', { sender: 'liudi-s6',
    steps: ['dispatch'] }));
  out.push(run('sender-james', { sender: 'james',
    steps: ['dispatch'] }));
  out.push(run('sender-public', { sender: 'public',
    steps: ['dispatch'] }));
  out.push(run('recipient-unknown', { recipient: 'vip',
    steps: ['dispatch'] }));
  out.push(run('purpose-missing', { purpose: '',
    steps: ['dispatch'] }));
  out.push(run('type-unknown', { type: 'deep', steps: ['dispatch'] }));
  out.push(run('channel-chat', { channel: 'chat',
    steps: ['dispatch'] }));
  out.push(run('steps-missing', { steps: undefined }));
  out.push(run('steps-empty', { steps: [] }));
  out.push(run('step-unknown', { steps: ['nope'] }));
  out.push(run('step-duplicate', { steps: ['dispatch', 'dispatch'] }));
  out.push(run('summary-with-steps', { type: 'summary',
    steps: ['dispatch'] }));
  out.push(run('payload-dedupe', { steps: ['dispatch'],
    payloadFields: ['dedupeCode'] }));
  out.push(run('rate-over', { steps: ['dispatch'], scanCount: 11 }));
  out.push(run('ack-claim', { steps: ['dispatch'], ack: true }));
  out.push(run('delivered-claim', { steps: ['dispatch'],
    delivered: true }));
  out.push(run('read-claim', { steps: ['dispatch'], read: true }));
  out.push(run('reminded-claim', { steps: ['dispatch'],
    reminded: true }));
  out.push(run('sent-claim', { steps: ['dispatch'], sent: true }));
  out.push(run('overwrite', { steps: ['dispatch'], overwrite: true }));
  out.push(run('delete-original', { steps: ['dispatch'],
    deleteOriginal: true }));
  out.push(run('tier-old-three', { steps: ['dispatch'], tierClaim:
    { tier: 'mid', devices: 10 } }));
  out.push(run('tier-audience-wrong', { steps: ['dispatch'],
    tierClaim: { tier: 'mid', audience: '入门开发者' } }));
  out.push(run('values-hardcoded', { steps: ['dispatch'],
    calibreClaim: { valuesHardcoded: true } }));
  out.push(run('price-hardcoded', { steps: ['dispatch'],
    calibreClaim: { priceHardcoded: true } }));
  out.push(run('closed-claim', { steps: ['dispatch'], closed: true }));
  out.push(run('credential-key', { steps: ['dispatch'], token: 'x' }));
  out.push(run('price-field', { steps: ['dispatch'], price: 1 }));
  const dupInput = { ...base, remindRef: 'SIM-REM-DUP',
    steps: ['dispatch'] };
  receiptDispatchRegistrationReminderGate(dupInput);
  out.push({ id: 'duplicate-idempotent',
    ...receiptDispatchRegistrationReminderGate(dupInput) });
  out.push({ id: 'remind-ref-reused',
    ...receiptDispatchRegistrationReminderGate({ ...dupInput,
      purpose: 'other' }) });
  return out;
}

export function buildReceiptDispatchRegistrationReminder() {
  const specs = reminderSpecs();
  const tc = tierChecks();
  const totals = {
    slips: specs.length,
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 36, priceReceiptOutsideChain: 1,
    reminderFingerprintsUnique: new Set(
      specs.map((s) => s.reminderFingerprint)).size,
    subscriptionFingerprintsUnique: new Set(
      specs.map((s) => s.subscriptionFingerprint)).size,
    payloadFieldCount: RESULT_FIELDS.length,
    remindableStateCount: REMINDABLE_STATES.length,
    fullRegisteredReady: Object.values(deriveStates(
      specs.map((s) => s.step))).filter((v) => v === 'ready').length,
    tierChecksPassed: tc.filter((x) => x.found).length,
    tierChecksTotal: tc.length,
    totalFingerprint: sha(JSON.stringify(
      specs.map((s) => s.reminderFingerprint))).slice(0, 12),
  };
  return {
    package: 'package-panel-receipt-dispatch-registration-reminder-precondition',
    operator: 'liudi-s6', organ: 'membership+panel',
    judgement: 'receipt-dispatch-registration-reminder-precondition-awaiting-reminders',
    synthetic: true, appendReady: false, price: null,
    pending_unique_total: null, ruling: null,
    reminderSpecs: specs, tiers: TIERS, tierChecks: tc,
    scenarios: scenarios(), totals,
    trueRegistered: 0, trueReminded: 0, trueSent: 0,
    trueDispatched: 0, counted: 0, closed: 0, nextBatchUnlocked: 0,
    appendedDrafts: '0/15', litDrafts: '0/15',
    boundary: { applied: false, appendedToBody: false,
      panelLit: false, deployed: false, publicOpen: false,
      charging: false, registeredOnBus: false, executed: false,
      accepted: false, cardShown: false, announced: false,
      scriptWritten: false, registered: false, reminded: false,
      sent: false, deleted: false },
  };
}

export function validateReceiptDispatchRegistrationReminder(s) {
  const errors = [];
  if (s.totals.slips !== 13) errors.push('slips_not_13');
  if (s.totals.expectedReceipts !== 363) errors.push('expected_not_363');
  if (s.totals.reminderFingerprintsUnique !== 13) {
    errors.push('reminder_fingerprints_not_unique');
  }
  if (s.totals.fullRegisteredReady !== 1) {
    errors.push('full_registered_ready_not_1');
  }
  if (s.totals.tierChecksPassed !== s.totals.tierChecksTotal) {
    errors.push('tier_checks_not_all_found');
  }
  if (s.price !== null) errors.push('price_not_null');
  if (s.trueRegistered !== 0 || s.trueReminded !== 0 ||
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
  if (process.argv.includes('--remind')) {
    console.error('refused: precondition only, no true reminder');
    process.exit(2);
  }
  const s = buildReceiptDispatchRegistrationReminder();
  const errors = validateReceiptDispatchRegistrationReminder(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'package-panel-receipt-dispatch-registration-reminder-precondition-status-2026-12-23.json',
      dir), JSON.stringify(s, null, 2));
  }
  console.log(JSON.stringify({ totals: s.totals,
    scenarios: s.scenarios.length, errors }, null, 2));
  process.exit(errors.length ? 1 : 0);
}
