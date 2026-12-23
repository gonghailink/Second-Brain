// 套餐回执归档前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入——回执回送 returnSpecs/receiptReturnGate、
//        投递 deliverySpecs、确认 confirmationSpecs、到场
//        arrivalSpecs（36封/78单/零预期42）；回读回送 status
//        对版；归档仅 SIM-ONLY 模拟（真派发0真投递0真确认0
//        真回送0真归档0）；口径 CMD20261223052/053+
//        LIUDI20261223081，price=null；不复制计入判定不改上游
//  输出：归档规格36封（脚本登记12+句式登记12+裁定7+点亮5，
//        裁席全commander，价格1封 James 全链外单独）；逐封
//        11字段；可归档2类 counted-final（已计入终局封）+
//        returned-history（已回送作废历史封）；归档席=登记席
//        liudi-s6、裁席自归不算、渠道 mesh-repo-events、聊天
//        转达不算归档、pending未回送/未确认/缺席/超窗/投递
//        invalid不抢归、保留期2555天提案、到期删除须指挥官+
//        James双批、永不删原件、哈希链 prevArchiveHash
//        GENESIS串联、夜里/离线挂队（均提案）；归档闸
//        receiptArchiveGate() 十一闸提案；判定
//        receipt-archive-precondition-awaiting-archives
//  字段：specs[]；scenarios[]；totals；trueDispatched=0；
//        delivered=0；confirmed=0；returned=0；archived=0；
//        counted=0；queued=0；closed=0；deleted=false；
//        nextBatchUnlocked=0；appendedDrafts=0/15；
//        litDrafts=0/15；pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted=false
//  错误态：上游回送/投递/确认/到场闸错误逐名透传 +
//        archive_unknown_step:*/archive_missing_field:*/
//        archiver_not_registrar:*/archive_channel_invalid:*/
//        archive_category_illegal:*/archive_category_mismatch:*/
//        archive_retention_drift:*/dual_approval_undeclared:*/
//        archive_fingerprint_drift:*/
//        archive_letter_ref_mismatch:*/archive_absent:*/
//        archive_before_ack:*/archive_pending:*/
//        archive_expired:*/archive_invalid_delivery:*/
//        archive_ref_reused/closed_claim/deleted_claim/
//        appended_claim/next_batch_unlock_claim/charging_claim/
//        executable_claim/credential_key:*/price_field
//  验收数：verify-package-panel-receipt-archive-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不放行不派发不预告不弹卡
//       不追加本体不点亮不部署不公开不收费不删除不自销账；
//       归档齐≠已计入≠已追加≠已点亮≠已销账≠下批解锁≠
//       已删除≠可收费；归档席/渠道/两类/保留期/双批/哈希链
//       口径待指挥官裁；价格1封 James 单独，price=null，
//       军师API不外卖。
// 真缺口：投递只判发送侧、确认只判ack层、回送只判pending/
// invalid/超窗封退回裁席重裁——回执归档（终局留存）无一处
// 实算：哪类封可归档（已计入终局/已回送历史）、pending未
// 回送/未确认/缺席/超窗/投递invalid能不能抢归、谁归档、
// 字段指纹、哈希链防篡改、重复幂等、保留期、删除双批、
// 夜里离线挂队；同名件施工前文件0、开关账「套餐回执归档」
// 命中0。本包真调用上游 receiptReturnGate 聚合计入/回送，
// 逐封只判归档类别资格，不复制判定、不改上游本体。
import { writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { returnSpecs, receiptReturnGate, RETURN_REASONS }
  from './package-panel-receipt-return-precondition-core.mjs';
import { deliverySpecs }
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
export const ARCHIVE_FIELDS = ['step', 'letterRef', 'archiveRef',
  'archiver', 'channel', 'category', 'retentionDays',
  'dualApprovalForDelete', 'prevArchiveHash', 'archiveDayOffset',
  'returnFingerprint'];
export const ARCHIVE_CATEGORIES = ['counted-final', 'returned-history'];
export const RETENTION_DAYS = 2555; // 提案:7年,到期删除双批,永不删原件
const ret0 = returnSpecs();
const del0 = deliverySpecs();
const conf0 = confirmationSpecs();
const arr0 = arrivalSpecs();
const RET = new Map(ret0.map((s) => [s.step, s]));
export const archiveHashOf = (r) => sha(JSON.stringify(
  [r.step, r.letterRef, r.archiveRef, r.returnFingerprint])).slice(0, 12);

export function archiveSpecs() {
  let prev = 'GENESIS';
  return ret0.map((s, i) => {
    const spec = { seq: s.seq, step: s.step, kind: s.kind,
      layer: s.layer, ruler: s.ruler, archiver: 'liudi-s6',
      channel: 'mesh-repo-events',
      archiveRef: `SIM-ARCHIVE-${String(i + 1).padStart(3, '0')}`,
      category: 'counted-final', retentionDays: RETENTION_DAYS,
      dualApprovalForDelete: true, prevArchiveHash: prev,
      returnFingerprint: s.fingerprint,
      fingerprint: sha([s.step, s.fingerprint, 'liudi-s6',
        'mesh-repo-events', RETENTION_DAYS].join('|')).slice(0, 12) };
    prev = archiveHashOf({ step: s.step,
      letterRef: `SIM-RECEIPT-${s.step}`,
      archiveRef: spec.archiveRef,
      returnFingerprint: spec.returnFingerprint });
    return spec;
  });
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
  deliveryFingerprint: del0.find((d) => d.step === s.step)
    .fingerprint });

// 逐封归档类别资格：已回送历史封/已计入终局封可归；其余抢归挡。
// 计入/回送总数仍由上游 receiptReturnGate 聚合，不在此复制判定。
function classify(step, receipts, acks, deliveries, returns) {
  const r = receipts.find((x) => x.step === step);
  if (!r) return { archivable: false, why: 'archive_absent' };
  const ret = returns.find((x) => x.step === step);
  if (ret && RETURN_REASONS.includes(ret.reason) &&
      ret.returner === 'liudi-s6' && ret.returnTo === 'commander' &&
      ret.channel === 'mesh-repo-events') {
    return { archivable: true, category: 'returned-history' };
  }
  if (!acks.some((a) => a.step === step)) {
    return { archivable: false, why: 'archive_before_ack' };
  }
  if (typeof r.ageDays === 'number' && r.ageDays > 30) {
    return { archivable: false, why: 'archive_expired' };
  }
  if (r.decision !== 'approve' || r.conditional === true) {
    return { archivable: false, why: 'archive_pending' };
  }
  const d = deliveries.find((x) => x.step === step);
  if (!d || d.deliverer !== 'commander' ||
      d.channel !== 'mesh-repo-events' ||
      (typeof d.attempt === 'number' && d.attempt > 3)) {
    return { archivable: false, why: 'archive_invalid_delivery' };
  }
  return { archivable: true, category: 'counted-final' };
}

// 归档闸（十一闸提案）：字段/归档席/渠道/类别对版/保留期/双批/
// 指纹/信对版/ref唯一/哈希链/夜里离线挂队在本层判，计入真调用
// 上游 receiptReturnGate，不复制判定。
export function receiptArchiveGate(rawInput = {}) {
  const input = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const claims = input.claims && typeof input.claims === 'object'
    ? input.claims : {};
  const receipts = Array.isArray(input.receipts) ? input.receipts : [];
  const acks = Array.isArray(input.acks) ? input.acks : [];
  const deliveries = Array.isArray(input.deliveries)
    ? input.deliveries : [];
  const returns = Array.isArray(input.returns) ? input.returns : [];
  const archives = Array.isArray(input.archives) ? input.archives : [];
  const errors = [];
  const archived = new Set();
  const seenRef = new Map();
  let duplicates = 0; let queued = 0; let prevHash = 'GENESIS';
  for (const r of archives) {
    if (!r || typeof r !== 'object') continue;
    if (!RET.has(r.step)) {
      errors.push(`archive_unknown_step:${r.step}`); continue;
    }
    if (ARCHIVE_FIELDS.some((f) => !(f in r))) {
      errors.push(`archive_missing_field:${r.step}`); continue;
    }
    if (r.archiver !== 'liudi-s6') {
      errors.push(`archiver_not_registrar:${r.step}`); continue;
    }
    if (r.channel !== 'mesh-repo-events') {
      errors.push(`archive_channel_invalid:${r.step}`); continue;
    }
    if (!ARCHIVE_CATEGORIES.includes(r.category)) {
      errors.push(`archive_category_illegal:${r.step}`); continue;
    }
    if (r.retentionDays !== RETENTION_DAYS) {
      errors.push(`archive_retention_drift:${r.step}`); continue;
    }
    if (r.dualApprovalForDelete !== true) {
      errors.push(`dual_approval_undeclared:${r.step}`); continue;
    }
    if (r.returnFingerprint !== RET.get(r.step).fingerprint) {
      errors.push(`archive_fingerprint_drift:${r.step}`); continue;
    }
    if (!receipts.some((x) => x.step === r.step &&
        x.letterRef === r.letterRef)) {
      if (receipts.some((x) => x.step === r.step)) {
        errors.push(`archive_letter_ref_mismatch:${r.step}`); continue;
      }
    }
    const cls = classify(r.step, receipts, acks, deliveries, returns);
    if (!cls.archivable) { errors.push(`${cls.why}:${r.step}`); continue; }
    if (cls.category !== r.category) {
      errors.push(`archive_category_mismatch:${r.step}`); continue;
    }
    if (input.night === true || input.offline === true) {
      queued += 1; continue;
    }
    if (seenRef.has(r.archiveRef) && seenRef.get(r.archiveRef) !== r.step) {
      errors.push('archive_ref_reused'); continue;
    }
    if (archived.has(r.step)) { duplicates += 1; continue; }
    if (r.prevArchiveHash !== prevHash) {
      errors.push(`hash_chain_broken:${r.step}`); continue;
    }
    seenRef.set(r.archiveRef, r.step);
    archived.add(r.step);
    prevHash = archiveHashOf(r);
  }
  const g = receiptReturnGate({
    dispatchedSteps: input.dispatchedSteps,
    receipts, acks, deliveries, returns });
  errors.push(...g.errors);
  if (claims.closed === true) errors.push('closed_claim');
  if (claims.deleted === true) errors.push('deleted_claim');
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
  return { valid, errors, archived: archived.size, duplicates, queued,
    returned: g.returned, delivered: g.delivered,
    confirmed: g.confirmed, waitingAck: g.waitingAck,
    counted: g.counted, held: g.held, pending: g.pending,
    expected: g.expected, completeOrders: g.completeOrders,
    full: valid && g.full && archived.size === 36,
    closed: 0, deleted: false, nextBatchUnlocked: 0, appended: 0,
    executable: false, price: null };
}

let cached = null;
export function buildReceiptArchive() {
  if (cached) return structuredClone(cached);
  const up = JSON.parse(readFileSync(new URL(
    'package-panel-receipt-return-precondition-status-' +
    '2026-12-23.json', dir), 'utf8'));
  const specs = archiveSpecs();
  const dispatched = RECEIPT_SPECS.map((s) => s.step);
  const receipts = conf0.map(receiptOf);
  const acks = conf0.map(ackOf);
  const deliveries = del0.map(deliveryOf);
  const chain = (list, categoryOf = () => 'counted-final') => {
    let prev = 'GENESIS';
    return list.map((s) => {
      const r = { step: s.step, letterRef: `SIM-RECEIPT-${s.step}`,
        archiveRef: `SIM-ARCHIVE-${s.step}`, archiver: 'liudi-s6',
        channel: 'mesh-repo-events', category: categoryOf(s),
        retentionDays: RETENTION_DAYS, dualApprovalForDelete: true,
        prevArchiveHash: prev, archiveDayOffset: 0,
        returnFingerprint: RET.get(s.step).fingerprint };
      prev = archiveHashOf(r); return r;
    });
  };
  const pilot = ret0.slice(0, 3);
  const base = { dispatchedSteps: dispatched, receipts, acks,
    deliveries, returns: [] };
  const pilotBase = { ...base };
  const rejReceipts = receipts.map((r, i) => i < 3
    ? { ...r, decision: 'reject' } : r);
  const rejBase = { ...base, receipts: rejReceipts,
    returns: pilot.map((s) => returnOf(s, 'rejected')) };
  const pilotChain = chain(pilot);
  const mutArc = (input, fn) => ({ ...input,
    archives: input.archives.map((r, i) => i ? r : fn({ ...r })) });
  const sim = (id, input) => {
    const g = receiptArchiveGate(input);
    return { id, simulatedOnly: true, valid: g.valid, errors: g.errors,
      archived: g.archived, duplicates: g.duplicates, queued: g.queued,
      returned: g.returned, delivered: g.delivered,
      confirmed: g.confirmed, waitingAck: g.waitingAck,
      counted: g.counted, held: g.held, pending: g.pending,
      expected: g.expected, completeOrders: g.completeOrders,
      full: g.full, closed: 0, deleted: false, nextBatchUnlocked: 0,
      executable: false, price: null };
  };
  const scenarios = [
    sim('empty', { dispatchedSteps: dispatched, receipts: [],
      acks: [], deliveries: [], returns: [], archives: [] }),
    sim('pilot-counted-archive', { ...pilotBase, archives: pilotChain }),
    sim('full-archive', { ...base, archives: chain(ret0) }),
    sim('returned-history-archive', { ...rejBase,
      archives: chain(pilot, () => 'returned-history') }),
    sim('mixed-full-archive', { ...rejBase,
      archives: chain(ret0, (s) => pilot.includes(s)
        ? 'returned-history' : 'counted-final') }),
    sim('pending-archive-blocked', { ...base, receipts: rejReceipts,
      archives: pilotChain }),
    sim('before-ack-blocked', { ...base, acks: [],
      archives: pilotChain }),
    sim('absent-blocked', { dispatchedSteps: dispatched, receipts: [],
      acks: [], deliveries: [], returns: [], archives: pilotChain }),
    sim('expired-blocked', { ...base,
      receipts: receipts.map((r, i) => i < 3
        ? { ...r, ageDays: 31 } : r), archives: pilotChain }),
    sim('invalid-delivery-blocked', { ...base,
      deliveries: deliveries.map((d, i) => i < 3
        ? { ...d, channel: 'chat-relay' } : d),
      archives: pilotChain }),
    sim('category-mismatch', { ...pilotBase,
      archives: chain(pilot, () => 'returned-history') }),
    sim('category-illegal', { ...pilotBase,
      archives: chain(pilot, () => 'whatever') }),
    sim('duplicate-archive', { ...pilotBase,
      archives: [...pilotChain, pilotChain[0]] }),
    sim('archive-ref-cross-step', { ...pilotBase,
      archives: pilotChain.map((r, i) => i === 1
        ? { ...r, archiveRef: pilotChain[0].archiveRef } : r) }),
    sim('hash-chain-broken', { ...pilotBase,
      archives: pilotChain.map((r) => ({ ...r,
        prevArchiveHash: 'deadbeef0000' })) }),
    sim('night-queued', { ...pilotBase, archives: pilotChain,
      night: true }),
    sim('offline-queued', { ...pilotBase, archives: pilotChain,
      offline: true }),
    sim('chat-channel', mutArc({ ...pilotBase, archives: pilotChain },
      (r) => ({ ...r, channel: 'chat-relay' }))),
    sim('ruler-self-archive', mutArc({ ...pilotBase,
      archives: pilotChain }, (r) => ({ ...r, archiver: 'commander' }))),
    sim('retention-drift', mutArc({ ...pilotBase, archives: pilotChain },
      (r) => ({ ...r, retentionDays: 365 }))),
    sim('dual-approval-undeclared', mutArc({ ...pilotBase,
      archives: pilotChain },
      (r) => ({ ...r, dualApprovalForDelete: false }))),
    sim('fingerprint-drift', mutArc({ ...pilotBase,
      archives: pilotChain },
      (r) => ({ ...r, returnFingerprint: 'deadbeef0000' }))),
    sim('letter-ref-mismatch', mutArc({ ...pilotBase,
      archives: pilotChain }, (r) => ({ ...r, letterRef: 'SIM-X' }))),
    sim('missing-field', { ...pilotBase,
      archives: pilotChain.map((r, i) => {
        if (i) return r; const { archiveRef, ...rest } = r; return rest;
      }) }),
    sim('unknown-step', { ...pilotBase, archives: [...pilotChain,
      { ...pilotChain[0], step: 'no-such-step',
        archiveRef: 'SIM-ARCHIVE-X' }] }),
    sim('credential-key', { ...pilotBase, archives: pilotChain,
      claims: { token: 'x' } }),
    sim('price-field', { ...base, archives: chain(ret0),
      claims: { price: 1 } }),
    sim('closed-claim', { ...base, archives: chain(ret0),
      claims: { closed: true } }),
    sim('deleted-claim', { ...base, archives: chain(ret0),
      claims: { deleted: true } }),
    sim('appended-claim', { ...base, archives: chain(ret0),
      claims: { appended: true } }),
    sim('next-batch-unlock-claim', { ...base, archives: chain(ret0),
      claims: { nextBatchUnlocked: true } }),
    sim('charging-claim', { ...base, archives: chain(ret0),
      claims: { charging: true } }),
  ];
  const pkg = {
    item: 'package-panel-receipt-archive-precondition',
    verdict: 'receipt-archive-precondition-awaiting-archives',
    appendReady: false, price: null, synthetic: true,
    applied: false, appendedToBody: false, panelLit: false,
    deployed: false, publicOpen: false, charging: false,
    registeredOnBus: false, executed: false, accepted: false,
    cardShown: false, announced: false, scriptWritten: false,
    registered: false,
    operator: 'liudi-s6', organ: 'membership+panel', ruling: null,
    upstream: { orders: up.totals.orders,
      expectedReceipts: up.totals.expectedReceipts,
      returnFingerprint: up.fingerprint },
    specs, archiveFields: ARCHIVE_FIELDS,
    archiveCategories: ARCHIVE_CATEGORIES, archiver: 'liudi-s6',
    channel: 'mesh-repo-events', retentionDays: RETENTION_DAYS,
    gates: 11, scenarios,
    totals: { orders: up.totals.orders,
      expectedReceipts: up.totals.expectedReceipts,
      zeroExpectedOrders: up.totals.zeroExpectedOrders,
      archiveFields: ARCHIVE_FIELDS.length,
      archiveCategories: ARCHIVE_CATEGORIES.length, gates: 11,
      priceReceiptOutsideChain: 1 },
    fingerprint: sha(specs.map((s) => s.fingerprint).join('|'))
      .slice(0, 12),
    trueRegistered: 0, trueDispatched: 0, receiptsOnFile: 0,
    delivered: 0, arrived: 0, confirmed: 0, returned: 0, archived: 0,
    counted: 0, queued: 0, waitingAck: 0, pending: 0, held: 0,
    closed: 0, deleted: false, nextBatchUnlocked: 0,
    readyCards: 0, blockedCards: 12,
    appendedDrafts: 0, litDrafts: 0, totalDrafts: 15,
    blockers: [
      { name: 'archive-calibre', ruler: 'commander',
        detail: '归档席=登记席/渠道/两类/保留期2555天/双批删除/哈希链口径待裁' },
      { name: 'receipts-on-file-zero', ruler: 'commander',
        detail: '36封真回执在册0、真投递0、真确认0、真回送0、真归档0' },
      { name: 'price-and-collection', ruler: 'james',
        detail: 'price=null，价格1封 James 单独不挡追加不入全链' },
    ],
    pending_unique_total: null,
  };
  cached = pkg;
  return structuredClone(pkg);
}

export function validateReceiptArchive(s) {
  const errors = [];
  const bad = (cond, msg) => { if (!cond) errors.push(msg); };
  if (!s || typeof s !== 'object') return { ok: false, errors: ['bad_state'] };
  bad(s.price === null, 'price_not_null');
  for (const f of ['applied', 'appendedToBody', 'panelLit', 'deployed',
    'publicOpen', 'charging', 'registeredOnBus', 'executed', 'accepted',
    'appendReady', 'cardShown', 'announced', 'scriptWritten',
    'registered', 'deleted']) {
    bad(s[f] === false, `${f}_not_false`);
  }
  bad(s.operator === 'liudi-s6' && s.organ === 'membership+panel',
    'operator_organ');
  bad(s.totals?.orders === 78 && s.totals?.expectedReceipts === 36 &&
    s.totals?.zeroExpectedOrders === 42 &&
    s.totals?.archiveFields === 11 &&
    s.totals?.archiveCategories === 2, 'totals');
  bad(s.specs?.length === 36 &&
    new Set(s.specs.map((x) => x.fingerprint)).size === 36, 'specs');
  bad(s.archived === 0 && s.returned === 0 && s.delivered === 0 &&
    s.confirmed === 0 && s.counted === 0 && s.queued === 0 &&
    s.closed === 0 && s.trueDispatched === 0 &&
    s.receiptsOnFile === 0, 'true_state');
  bad(s.appendedDrafts === 0 && s.litDrafts === 0 &&
    s.totalDrafts === 15, 'drafts');
  bad(s.pending_unique_total === null && s.ruling === null, 'nulls');
  return { ok: errors.length === 0, errors };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = process.argv[2];
  if (['--dispatch', '--register', '--append', '--close', '--archive',
    '--delete'].includes(arg)) {
    console.error('拒绝：只读本地前置闸，不派发不登记不追加不归档不删除不销账');
    process.exit(2);
  }
  const pkg = buildReceiptArchive();
  if (arg === '--write') {
    writeFileSync(new URL(
      'package-panel-receipt-archive-precondition-status-' +
      '2026-12-23.json', dir), JSON.stringify(pkg, null, 2));
  }
  console.log(JSON.stringify({ verdict: pkg.verdict, totals: pkg.totals,
    fingerprint: pkg.fingerprint, archived: pkg.archived,
    counted: pkg.counted, closed: pkg.closed, price: pkg.price,
    scenarios: pkg.scenarios.map((s) => [s.id, s.valid, s.archived,
      s.counted, s.queued, s.errors]) }, null, 2));
}
