// 套餐派单登记转让前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入登记催办 reminderSpecs()/RESULT_FIELDS/TIERS/
//        tierChecks() 与登记查询 deriveStates()——13单
//        S6-ORD-R01..R13、预期回执363封（十层各36+派发/总对账/
//        关闭核各1，不与台账36封混计，价格1封 James 全链外单独）、
//        全登记ready只dispatch1单；四档正本 PACKAGE_FOUR_TIERS.md
//        经 tierChecks 回读核对19/19（CMD20261223061，旧三档作废，
//        中档=个人开发者）；价格与全部数值（容量/互联台数/群数量/
//        入门数据源数量等）会员系统自主设置不写死、改数值不重新
//        发布版本，表内为当前默认值（James 16:23/16:26/16:28/
//        16:31）；转让仅SIM-ONLY（真登记0真转让0）；price=null；
//        不复制催办/查询/登记判定不改上游本体，只判13单登记
//        本身的转让面，逐单状态由 deriveStates 真派生
//  输出：转让规格13单逐单12字段（序/步/单号/依赖数/预期回执/
//        裁席/登记席/单指纹/催办指纹/可转状态/载荷白名单/转让
//        指纹），预期回执363封；转让闸12闸提案（转出只认登记席
//        liudi-s6、接收只认白名单五席liudi-s1..s5、批准只认指挥官
//        approve非附条件+独立letterRef不复用transferRef、自批挡、
//        James只汇总明细挡、公开未知挡；自转/转指挥官/James/公开
//        挡；可转三态unregistered/registered-waiting-deps/ready，
//        completed不转；交接引用+接收确认+转让原因必填；部分先转
//        标splitCustody分席保管、全量不标；载荷白名单7字段不带
//        防重码/letterRef/证据；单次上限13单/限速10；夜里离线
//        挂队不转让；重复幂等transferRef异参复用挡；转让不改状态
//        不产生ack不删原件）；判定 receipt-dispatch-registration-
//        transfer-precondition-awaiting-transfers
//  字段：transferSpecs[]；tiers[]；tierChecks[]；scenarios[]；
//        totals；trueRegistered=0；trueTransferred=0；
//        trueDispatched=0；counted=0；closed=0；
//        nextBatchUnlocked=0；appendedDrafts=0/15；litDrafts=0/15；
//        pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted/transferred/registered=false
//  错误态：transfer_missing_field:*/from_blocked:*/
//        receiver_blocked:*/self_transfer_blocked/
//        approver_blocked:*/self_approve_blocked/
//        transfer_detail_blocked:james/type_unknown:*/
//        handover_ref_missing/receiver_ack_missing/
//        transfer_reason_missing/completed_not_transferable:*/
//        approval_missing/approval_not_approve/
//        approval_conditional/approval_letter_missing/
//        approval_letter_reused/steps_missing/steps_empty/
//        step_cap_over/step_unknown:*/step_duplicate:*/
//        summary_with_steps/payload_extra_field:*/
//        purpose_missing/rate_over_cap/ack_claim/overwrite_claim/
//        delete_claim/tier_unknown:*/tier_calibre_mismatch:*/
//        values_hardcoded_claim/price_hardcoded_claim/
//        closed_claim/dispatched_claim/registered_claim/
//        transferred_claim/charging_claim/executable_claim/
//        credential_key:*/price_field/extra_field:*/
//        transfer_ref_reused
//  验收数：verify-package-panel-receipt-dispatch-registration-
//        transfer-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不真转让不派发不预告
//       不弹卡不追加本体不点亮不部署不公开不收费不删除不自销账；
//       转让齐≠已转让≠已登记≠已派发≠已计入≠已追加≠已点亮≠
//       已销账≠下批解锁≠可收费；12闸/转出接收批准席分级/接收
//       白名单五席/接收确认硬门/completed不转与分席保管/单次13
//       限速10/登记落点待指挥官裁；价格数值会员系统自主设置
//       不写死，具体数按发达国家收入+大厂对比+先收未来钱定
//       （James未定），军师API不外卖。
// 真缺口：派单登记只判13单规格ready1、登记审计只判13登记事件
// 覆盖、登记留存只判保留时钟、登记查询只判逐查返回、登记导出
// 只判整批出包、登记导入只判入包对版、登记通知只判一次性推送、
// 登记订阅只判常驻订事件、登记催办只判逾期催、登记升级/回滚
// 只判版本面、登记冻结只判冻/解、登记延期只判延/取消——13单
// 登记转让面（转出/接收/批准席分级、接收白名单、自转与转指挥
// 官/James/公开怎样挡、接收确认缺失能不能转、completed能不能
// 转、部分先转分席保管怎样标、交接引用与转让原因、指纹钉席、
// 载荷白名单、限额限速、幂等、夜里离线、ack与宣称）此前无一
// 处实算；同名件施工前文件0、开关账「套餐派单登记转让」命中0。
// 本包真调用上游 reminderSpecs()/deriveStates() 聚合派生逐单
// 状态，不复制催办/查询/登记判定、不改上游本体。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { reminderSpecs, RESULT_FIELDS, TIERS, tierChecks }
  from './package-panel-receipt-dispatch-registration-reminder-precondition-core.mjs';
import { deriveStates }
  from './package-panel-receipt-dispatch-registration-query-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey',
  'api_key', 'credential', 'privateKey', 'accessKey'];
export const TRANSFER_FIELDS = ['from', 'receiver', 'approver',
  'viewer', 'purpose', 'transferRef', 'handoverRef',
  'receiverAck', 'reason', 'type', 'steps', 'registrations',
  'completed', 'approval', 'scanCount', 'night', 'offline',
  'payloadFields', 'tierClaim', 'calibreClaim', 'ack',
  'overwrite', 'deleteOriginal'];
export const TRANSFER_TYPES = ['detail', 'summary'];
export const TRANSFER_FROM = 'liudi-s6';
export const TRANSFER_RECEIVERS = ['liudi-s1', 'liudi-s2',
  'liudi-s3', 'liudi-s4', 'liudi-s5'];
export const TRANSFER_APPROVER = 'commander';
export const TRANSFER_VIEWERS = ['commander', 'liudi-s6', 'james'];
export const TRANSFERABLE_STATES = ['unregistered',
  'registered-waiting-deps', 'ready'];
export const TRANSFER_STEP_CAP = 13;
export const TRANSFER_RATE_CAP = 10;
export { RESULT_FIELDS, TIERS, tierChecks };

export function transferSpecs() {
  return reminderSpecs().map((s) => {
    const spec = {
      seq: s.seq, step: s.step, slipId: s.slipId,
      depsCount: s.depsCount, expectedReceipts: s.expectedReceipts,
      ruler: s.ruler, registrar: s.registrar,
      slipFingerprint: s.slipFingerprint,
      reminderFingerprint: s.reminderFingerprint,
      transferableStates: [...TRANSFERABLE_STATES],
      payloadFields: [...RESULT_FIELDS],
    };
    spec.transferFingerprint = sha(JSON.stringify(
      ['transfer', spec.slipId, spec.reminderFingerprint,
        spec.registrar])).slice(0, 12);
    return spec;
  });
}

const seenRefs = new Map();
export function receiptDispatchRegistrationTransferGate(rawInput = {}) {
  const input = rawInput || {};
  const errors = [];
  const CLAIM_KEYS = { closed: 'closed_claim',
    accepted: 'closed_claim', dispatched: 'dispatched_claim',
    registered: 'registered_claim',
    transferred: 'transferred_claim',
    charging: 'charging_claim', executable: 'executable_claim',
    nextBatchUnlocked: 'next_batch_unlock_claim' };
  for (const k of Object.keys(input)) {
    if (FORBIDDEN_KEYS.includes(k)) errors.push(`credential_key:${k}`);
    else if (k === 'price') errors.push('price_field');
    else if (CLAIM_KEYS[k] && input[k]) errors.push(CLAIM_KEYS[k]);
    else if (!TRANSFER_FIELDS.includes(k) && !CLAIM_KEYS[k]) {
      errors.push(`extra_field:${k}`);
    }
  }
  for (const f of ['from', 'receiver', 'purpose', 'transferRef']) {
    if (!input[f]) errors.push(f === 'purpose' ? 'purpose_missing'
      : `transfer_missing_field:${f}`);
  }
  if (input.from && input.from !== TRANSFER_FROM) {
    errors.push(`from_blocked:${input.from}`);
  }
  if (input.receiver && input.receiver === input.from) {
    errors.push('self_transfer_blocked');
  } else if (input.receiver &&
    !TRANSFER_RECEIVERS.includes(input.receiver)) {
    errors.push(`receiver_blocked:${input.receiver}`);
  }
  const type = input.type || 'summary';
  if (!TRANSFER_TYPES.includes(type)) {
    errors.push(`type_unknown:${type}`);
  }
  const viewer = input.viewer || 'commander';
  if (!TRANSFER_VIEWERS.includes(viewer)) {
    errors.push(`viewer_blocked:${viewer}`);
  }
  if (viewer === 'james' && type !== 'summary') {
    errors.push('transfer_detail_blocked:james');
  }
  if (type === 'detail') {
    if (!input.handoverRef) errors.push('handover_ref_missing');
    if (!input.receiverAck) errors.push('receiver_ack_missing');
    if (!input.reason) errors.push('transfer_reason_missing');
  }
  // 无指挥官批准只算提议,valid 但 transferableNow=0
  const approval = input.approval;
  let approved = false;
  if (approval !== undefined) {
    if (approval.approver && approval.approver !== TRANSFER_APPROVER) {
      errors.push(`approver_blocked:${approval.approver}`);
    }
    if (approval.approver === input.from) {
      errors.push('self_approve_blocked');
    }
    if (approval.decision !== 'approve') {
      errors.push('approval_not_approve');
    }
    if (approval.conditional) errors.push('approval_conditional');
    if (!approval.letterRef) errors.push('approval_letter_missing');
    else if (approval.letterRef === input.transferRef) {
      errors.push('approval_letter_reused');
    }
    approved = errors.length === 0;
  }
  if (input.approver && input.approver !== TRANSFER_APPROVER) {
    errors.push(`approver_blocked:${input.approver}`);
  }
  if ((input.scanCount ?? 1) > TRANSFER_RATE_CAP) {
    errors.push('rate_over_cap');
  }
  if (input.ack) errors.push('ack_claim');
  if (input.overwrite) errors.push('overwrite_claim');
  if (input.deleteOriginal) errors.push('delete_claim');
  for (const f of input.payloadFields || []) {
    if (!RESULT_FIELDS.includes(f)) {
      errors.push(`payload_extra_field:${f}`);
    }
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
          mid: '个人开发者',
          high: '有用户群体的开发者和厂商' }[t.tier];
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
  const specs = transferSpecs();
  const spec = Object.fromEntries(specs.map((s) => [s.step, s]));
  const regs = (input.registrations || []).filter((r) => spec[r]);
  const done = (input.completed || []).filter((r) => spec[r]);
  const states = deriveStates(regs, done);
  const steps = input.steps || [];
  let rows = [];
  if (type === 'detail') {
    if (!input.steps) errors.push('steps_missing');
    else if (!steps.length) errors.push('steps_empty');
    if (steps.length > TRANSFER_STEP_CAP) {
      errors.push('step_cap_over');
    }
    const seen = new Set();
    for (const st of steps) {
      if (!spec[st]) errors.push(`step_unknown:${st}`);
      else if (seen.has(st)) errors.push(`step_duplicate:${st}`);
      else if (!TRANSFERABLE_STATES.includes(states[st])) {
        errors.push(`completed_not_transferable:${st}`);
      }
      seen.add(st);
    }
    rows = steps.filter((st) => spec[st]);
  } else if (type === 'summary') {
    if (steps.length) errors.push('summary_with_steps');
    rows = specs.map((s) => s.step).filter((st) =>
      TRANSFERABLE_STATES.includes(states[st]));
  }
  const queued = (input.night || input.offline) &&
    errors.length === 0 ? 1 : 0;
  let duplicate = 0;
  const sig = sha(JSON.stringify([input.from, input.receiver,
    input.purpose, type, [...steps].sort(), input.handoverRef,
    approved]));
  if (input.transferRef && errors.length === 0 && !queued) {
    if (seenRefs.has(input.transferRef)) {
      if (seenRefs.get(input.transferRef) === sig) duplicate = 1;
      else errors.push('transfer_ref_reused');
    } else seenRefs.set(input.transferRef, sig);
  }
  const valid = errors.length === 0;
  const active = valid && !queued && approved && !duplicate;
  const transferableNow = active ? rows.length : 0;
  return { valid, queued, duplicate, approved,
    proposalOnly: valid && !approved ? 1 : 0,
    transferred: false, registered: false,
    rows: valid && !queued ? rows : [],
    rowCount: valid && !queued ? rows.length : 0,
    transferableNow,
    splitCustody: valid && type === 'detail' &&
      rows.length > 0 && rows.length < specs.length ? 1 : 0,
    receiver: input.receiver || null,
    counted: 0, closed: 0, dispatched: 0, nextBatchUnlocked: 0,
    executable: false, errors: [...new Set(errors)] };
}

function scenarios() {
  const S = transferSpecs().map((s) => s.step);
  const appr = { approver: 'commander', decision: 'approve',
    conditional: false, letterRef: 'CMD-SIM-TRANSFER' };
  const base = { from: 'liudi-s6', receiver: 'liudi-s3',
    purpose: 'sim-transfer', type: 'detail',
    handoverRef: 'HAND-SIM', receiverAck: true,
    reason: 'custody-rebalance', registrations: S,
    approval: appr };
  const run = (id, input) => ({ id,
    ...receiptDispatchRegistrationTransferGate({ ...base,
      transferRef: `SIM-TR-${id}`, ...input }) });
  const out = [];
  out.push(run('all-transfer', { steps: S }));
  out.push(run('partial-split-custody', { steps: ['dispatch'] }));
  out.push(run('unregistered-transfer', { steps: S,
    registrations: [] }));
  out.push(run('proposal-only', { steps: S, approval: undefined }));
  out.push(run('summary-all', { type: 'summary' }));
  out.push(run('james-summary', { type: 'summary',
    viewer: 'james' }));
  out.push(run('receiver-s1', { steps: ['dispatch'],
    receiver: 'liudi-s1' }));
  out.push(run('receiver-s5', { steps: ['dispatch'],
    receiver: 'liudi-s5' }));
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
    calibreClaim: { valuesHardcoded: false,
      priceHardcoded: false } }));
  out.push(run('completed-blocked', { steps: ['dispatch'],
    completed: S }));
  out.push(run('self-transfer', { steps: ['dispatch'],
    receiver: 'liudi-s6' }));
  out.push(run('receiver-commander', { steps: ['dispatch'],
    receiver: 'commander' }));
  out.push(run('receiver-james', { steps: ['dispatch'],
    receiver: 'james' }));
  out.push(run('receiver-public', { steps: ['dispatch'],
    receiver: 'public' }));
  out.push(run('receiver-unknown', { steps: ['dispatch'],
    receiver: 'liudi-s9' }));
  out.push(run('from-wrong', { steps: ['dispatch'],
    from: 'liudi-s1' }));
  out.push(run('james-detail', { viewer: 'james',
    steps: ['dispatch'] }));
  out.push(run('handover-missing', { steps: ['dispatch'],
    handoverRef: '' }));
  out.push(run('receiver-ack-missing', { steps: ['dispatch'],
    receiverAck: false }));
  out.push(run('reason-missing', { steps: ['dispatch'],
    reason: '' }));
  out.push(run('purpose-missing', { purpose: '',
    steps: ['dispatch'] }));
  out.push(run('type-unknown', { type: 'full',
    steps: ['dispatch'] }));
  out.push(run('approval-reject', { steps: ['dispatch'],
    approval: { ...appr, decision: 'reject' } }));
  out.push(run('approval-conditional', { steps: ['dispatch'],
    approval: { ...appr, conditional: true } }));
  out.push(run('approval-wrong-seat', { steps: ['dispatch'],
    approval: { ...appr, approver: 'liudi-s1' } }));
  out.push(run('approval-self', { steps: ['dispatch'],
    approval: { ...appr, approver: 'liudi-s6' } }));
  out.push(run('approval-letter-missing', { steps: ['dispatch'],
    approval: { approver: 'commander', decision: 'approve' } }));
  out.push(run('approval-letter-reused', { steps: ['dispatch'],
    transferRef: 'SIM-TR-SAME',
    approval: { ...appr, letterRef: 'SIM-TR-SAME' } }));
  out.push(run('steps-missing', { steps: undefined }));
  out.push(run('steps-empty', { steps: [] }));
  out.push(run('step-unknown', { steps: ['nope'] }));
  out.push(run('step-duplicate', {
    steps: ['dispatch', 'dispatch'] }));
  out.push(run('summary-with-steps', { type: 'summary',
    steps: ['dispatch'] }));
  out.push(run('payload-dedupe', { steps: ['dispatch'],
    payloadFields: ['dedupeCode'] }));
  out.push(run('payload-evidence', { steps: ['dispatch'],
    payloadFields: ['evidence'] }));
  out.push(run('rate-over', { steps: ['dispatch'], scanCount: 11 }));
  out.push(run('ack-claim', { steps: ['dispatch'], ack: true }));
  out.push(run('transferred-claim', { steps: ['dispatch'],
    transferred: true }));
  out.push(run('overwrite', { steps: ['dispatch'],
    overwrite: true }));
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
  out.push(run('closed-claim', { steps: ['dispatch'],
    closed: true }));
  out.push(run('credential-key', { steps: ['dispatch'],
    token: 'x' }));
  out.push(run('price-field', { steps: ['dispatch'], price: 1 }));
  const dupInput = { ...base, transferRef: 'SIM-TR-DUP',
    steps: ['dispatch'] };
  receiptDispatchRegistrationTransferGate(dupInput);
  out.push({ id: 'duplicate-idempotent',
    ...receiptDispatchRegistrationTransferGate(dupInput) });
  out.push({ id: 'transfer-ref-reused',
    ...receiptDispatchRegistrationTransferGate({ ...dupInput,
      purpose: 'other' }) });
  return out;
}

export function buildReceiptDispatchRegistrationTransfer() {
  const specs = transferSpecs();
  const tc = tierChecks();
  const totals = {
    slips: specs.length,
    expectedReceipts: specs.reduce(
      (a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 36, priceReceiptOutsideChain: 1,
    transferFingerprintsUnique: new Set(
      specs.map((s) => s.transferFingerprint)).size,
    reminderFingerprintsUnique: new Set(
      specs.map((s) => s.reminderFingerprint)).size,
    payloadFieldCount: RESULT_FIELDS.length,
    receiverCount: TRANSFER_RECEIVERS.length,
    fullRegisteredReady: Object.values(deriveStates(
      specs.map((s) => s.step))).filter((v) => v === 'ready').length,
    tierChecksPassed: tc.filter((x) => x.found).length,
    tierChecksTotal: tc.length,
    totalFingerprint: sha(JSON.stringify(
      specs.map((s) => s.transferFingerprint))).slice(0, 12),
  };
  return {
    package: 'package-panel-receipt-dispatch-registration-transfer-precondition',
    operator: 'liudi-s6', organ: 'membership+panel',
    judgement: 'receipt-dispatch-registration-transfer-precondition-awaiting-transfers',
    synthetic: true, appendReady: false, price: null,
    pending_unique_total: null, ruling: null,
    transferSpecs: specs, tiers: TIERS, tierChecks: tc,
    scenarios: scenarios(), totals,
    trueRegistered: 0, trueTransferred: 0, trueDispatched: 0,
    counted: 0, closed: 0, nextBatchUnlocked: 0,
    appendedDrafts: '0/15', litDrafts: '0/15',
    boundary: { applied: false, appendedToBody: false,
      panelLit: false, deployed: false, publicOpen: false,
      charging: false, registeredOnBus: false, executed: false,
      accepted: false, cardShown: false, announced: false,
      scriptWritten: false, registered: false, transferred: false,
      deleted: false },
  };
}

export function validateReceiptDispatchRegistrationTransfer(s) {
  const errors = [];
  if (s.totals.slips !== 13) errors.push('slips_not_13');
  if (s.totals.expectedReceipts !== 363) {
    errors.push('expected_not_363');
  }
  if (s.totals.transferFingerprintsUnique !== 13) {
    errors.push('transfer_fingerprints_not_unique');
  }
  if (s.totals.fullRegisteredReady !== 1) {
    errors.push('full_registered_ready_not_1');
  }
  if (s.totals.tierChecksPassed !== s.totals.tierChecksTotal) {
    errors.push('tier_checks_not_all_found');
  }
  if (s.price !== null) errors.push('price_not_null');
  if (s.trueRegistered !== 0 || s.trueTransferred !== 0 ||
    s.trueDispatched !== 0 || s.counted !== 0 || s.closed !== 0) {
    errors.push('true_state_not_zero');
  }
  for (const [k, v] of Object.entries(s.boundary)) {
    if (v !== false) errors.push(`boundary_not_false:${k}`);
  }
  return errors;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--transfer')) {
    console.error('refused: precondition only, no true transfer');
    process.exit(2);
  }
  const s = buildReceiptDispatchRegistrationTransfer();
  const errors = validateReceiptDispatchRegistrationTransfer(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'package-panel-receipt-dispatch-registration-transfer-precondition-status-2026-12-23.json',
      dir), JSON.stringify(s, null, 2));
  }
  console.log(JSON.stringify({ totals: s.totals,
    scenarios: s.scenarios.length, errors }, null, 2));
  process.exit(errors.length ? 1 : 0);
}
