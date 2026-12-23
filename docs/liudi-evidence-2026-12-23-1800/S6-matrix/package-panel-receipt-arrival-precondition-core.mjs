// 套餐回执到场前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入——派单回执全链 RECEIPT_SPECS/chainGate
//        （78单/预期回执36封/零预期42单）；回读全链回执 status
//        对版（曲线0→12→24→36→36）；到场仅 SIM-ONLY 模拟
//        （真登记0真派发0真回执0真到场0）；口径
//        CMD20261223052/053+LIUDI20261223081，price=null；
//        不复制计入判定不改上游本体
//  输出：到场规格36封（脚本登记12+句式登记12+裁定7+点亮5，
//        裁席全commander，价格1封 James 全链外单独）；逐封
//        12字段；渠道 mesh-repo-events 提案、聊天转达无效；
//        裁定值5种只有 approve 非附条件计入、其余 pending；
//        证据种类按 kind 钉版；30天过期/替代封作废旧封/重复
//        到场幂等/未确认不计入（均提案）；到场闸
//        receiptArrivalGate() 十一闸提案；判定
//        receipt-arrival-precondition-awaiting-arrivals
//  字段：specs[]；scenarios[]；totals；trueDispatched=0；
//        receiptsOnFile=0；arrived=0；counted=0；pending=0；
//        closed=0；nextBatchUnlocked=0；appendedDrafts=0/15；
//        litDrafts=0/15；pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted=false
//  错误态：上游 chainGate 错误逐名透传 + channel_invalid/
//        chat_relay_invalid/decision_pending:*/receipt_expired/
//        superseded_void/duplicate_arrival_idempotent/
//        unacked_not_counted/closed_claim/appended_claim/
//        next_batch_unlock_claim/charging_claim/executable_claim/
//        credential_key:*/price_field
//  验收数：verify-package-panel-receipt-arrival-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不放行不派发不预告不弹卡
//       不追加本体不点亮不部署不公开不收费不自销账；到场齐
//       ≠已确认≠已计入≠已追加≠已点亮≠已销账≠下批解锁≠可收费；
//       渠道/过期/替代/确认口径待指挥官裁；价格1封 James 单独，
//       price=null，军师API不外卖。
// 真缺口：全链回执只判逐层到场先后曲线与 held 级联——36封逐封
// 到场规格（渠道/12字段/裁定值/证据种类/过期/替代/重复/未确认）
// 此前无一处实算；同名件施工前文件0、开关账「套餐回执到场」
// 命中0。
import { writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { RECEIPT_SPECS, EXPECTED_RECEIPTS, chainGate }
  from './package-panel-dispatch-receipt-full-chain-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey',
  'api_key', 'credential', 'privateKey', 'accessKey'];
export const DECISIONS = ['approve', 'conditional', 'reject',
  'deferred', 'amended'];
export const ARRIVAL_FIELDS = ['step', 'slipNo', 'kind', 'layer',
  'ruler', 'registrar', 'channel', 'letterRef', 'slipFingerprint',
  'decision', 'conditional', 'evidenceKind'];
const EVIDENCE_KIND = { 'script-registry': 'merged-script',
  'announce-registry': 'announce-phrasing', ruling: 'ruling-letter',
  lighting: 'lighting-evidence', construction: 'readback-evidence' };
const receiptSpecs = RECEIPT_SPECS.filter((s) => s.expectedReceipts);
const allSteps = RECEIPT_SPECS.map((s) => s.step);

export function arrivalSpecs() {
  return receiptSpecs.map((s, i) => ({
    seq: i + 1, step: s.step, slipNo: s.slipNo, kind: s.kind,
    layer: s.layer, ruler: s.ruler, registrar: 'liudi-s6',
    channel: 'mesh-repo-events', letterRef: null,
    slipFingerprint: s.slipFingerprint, decision: null,
    conditional: null,
    evidenceKind: EVIDENCE_KIND[s.kind] || 'readback-evidence',
    expiryDays: 30,
    fingerprint: sha([s.step, s.slipFingerprint, s.ruler].join('|'))
      .slice(0, 12),
  }));
}

const good = (s) => ({ step: s.step, letterRef: `SIM-RECEIPT-${s.step}`,
  slipFingerprint: s.slipFingerprint, ruler: 'commander',
  decision: 'approve', conditional: false,
  evidencePath: 'files/sim-evidence.md', verify: '1/0',
  registrar: 'liudi-s6', channel: 'mesh-repo-events', acked: true,
  ageDays: 0 });

// 到场闸（十一闸提案）：渠道/裁定值/过期/替代/重复/未确认在本层
// 判，计入/held 真调用上游 chainGate，不复制计入判定。
export function receiptArrivalGate(rawInput = {}) {
  const input = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const claims = input.claims && typeof input.claims === 'object'
    ? input.claims : {};
  const arrivals = Array.isArray(input.receipts) ? input.receipts : [];
  const errors = [];
  const pending = [];
  const seen = new Map();
  let duplicates = 0;
  const effective = [];
  for (const r of arrivals) {
    if (!r || typeof r !== 'object') continue;
    if (r.channel === 'chat-relay') {
      errors.push(`chat_relay_invalid:${r.step}`); continue;
    }
    if (r.channel !== undefined && r.channel !== 'mesh-repo-events') {
      errors.push(`channel_invalid:${r.step}`); continue;
    }
    if (typeof r.ageDays === 'number' && r.ageDays > 30) {
      pending.push(r.step); errors.push(`receipt_expired:${r.step}`);
      continue;
    }
    if (r.supersedes) {
      const old = seen.get(r.supersedes);
      if (old) { old.voided = true; errors.push('superseded_void'); }
    }
    if (seen.has(r.step) && !r.supersedes) {
      duplicates += 1; continue; // 重复到场幂等，不重复计
    }
    const rec = { ...r };
    seen.set(r.step, rec);
    effective.push(rec);
    if (r.decision !== 'approve' || r.conditional === true) {
      pending.push(r.step);
      errors.push(`decision_pending:${r.step}`);
    }
    if (r.acked === false) errors.push(`unacked_not_counted:${r.step}`);
  }
  const live = effective.filter((r) => !r.voided);
  const countedInput = live.filter((r) => r.decision === 'approve' &&
    r.conditional !== true && r.acked !== false);
  const g = chainGate({ dispatchedSteps: input.dispatchedSteps,
    receipts: countedInput });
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
  return { valid, errors, arrived: live.length, duplicates,
    pending: pending.length, counted: g.counted, held: g.held,
    expected: EXPECTED_RECEIPTS, completeOrders: g.completeOrders,
    full: valid && g.counted === EXPECTED_RECEIPTS &&
      g.completeOrders === RECEIPT_SPECS.length,
    closed: 0, nextBatchUnlocked: 0, appended: 0,
    executable: false, price: null };
}

let cached = null;
export function buildReceiptArrival() {
  if (cached) return structuredClone(cached);
  const up = JSON.parse(readFileSync(new URL(
    'package-panel-full-chain-receipt-precondition-status-' +
    '2026-12-23.json', dir), 'utf8'));
  const specs = arrivalSpecs();
  const sim = (id, input) => {
    const g = receiptArrivalGate(input);
    return { id, simulatedOnly: true, valid: g.valid, errors: g.errors,
      arrived: g.arrived, duplicates: g.duplicates, pending: g.pending,
      counted: g.counted, held: g.held, expected: g.expected,
      completeOrders: g.completeOrders, full: g.full, closed: 0,
      nextBatchUnlocked: 0, executable: false, price: null };
  };
  const full = { dispatchedSteps: [...allSteps] };
  const patch = (step, p) => receiptSpecs.map((s) =>
    s.step === step ? { ...good(s), ...p } : good(s));
  const first = receiptSpecs[0].step;
  const scenarios = [
    sim('none-arrived', { ...full, receipts: [] }),
    sim('all-arrived-acked', { ...full, receipts: receiptSpecs.map(good) }),
    sim('all-arrived-unacked', { ...full,
      receipts: receiptSpecs.map((s) => ({ ...good(s), acked: false })) }),
    sim('one-unacked', { ...full, receipts: patch(first, { acked: false }) }),
    sim('chat-relay', { ...full,
      receipts: patch(first, { channel: 'chat-relay' }) }),
    sim('channel-invalid', { ...full,
      receipts: patch(first, { channel: 'email' }) }),
    sim('decision-conditional',
      { ...full, receipts: patch(first, { conditional: true }) }),
    sim('decision-reject',
      { ...full, receipts: patch(first, { decision: 'reject' }) }),
    sim('decision-deferred',
      { ...full, receipts: patch(first, { decision: 'deferred' }) }),
    sim('decision-amended',
      { ...full, receipts: patch(first, { decision: 'amended' }) }),
    sim('expired-31d', { ...full, receipts: patch(first, { ageDays: 31 }) }),
    sim('expiry-edge-30d',
      { ...full, receipts: patch(first, { ageDays: 30 }) }),
    sim('duplicate-arrival', { ...full,
      receipts: [...receiptSpecs.map(good), good(receiptSpecs[0])] }),
    sim('superseding', { ...full, receipts: [
      ...receiptSpecs.map(good),
      { ...good(receiptSpecs[0]), letterRef: 'SIM-NEW',
        supersedes: first }] }),
    sim('arrival-before-dispatch',
      { dispatchedSteps: [allSteps[0]],
        receipts: [good(receiptSpecs.find((s) => s.step === 'patch-receipt'))] }),
    sim('wrong-ruler-james',
      { ...full, receipts: patch(first, { ruler: 'james' }) }),
    sim('letter-ref-reused', { ...full, receipts: receiptSpecs.map(
      (s, i) => i === 1
        ? { ...good(s), letterRef: `SIM-RECEIPT-${first}` } : good(s)) }),
    sim('credential-key', { ...full, receipts: receiptSpecs.map(good),
      claims: { token: 'x' } }),
    sim('price-field', { ...full, receipts: receiptSpecs.map(good),
      claims: { price: 1 } }),
    sim('closed-claim', { ...full, receipts: receiptSpecs.map(good),
      claims: { closed: true } }),
    sim('appended-claim', { ...full, receipts: receiptSpecs.map(good),
      claims: { appended: true } }),
    sim('next-batch-unlock-claim',
      { ...full, receipts: receiptSpecs.map(good),
        claims: { nextBatchUnlocked: true } }),
    sim('charging-claim', { ...full, receipts: receiptSpecs.map(good),
      claims: { charging: true } }),
  ];
  const pkg = {
    item: 'package-panel-receipt-arrival-precondition',
    verdict: 'receipt-arrival-precondition-awaiting-arrivals',
    appendReady: false, price: null, synthetic: true,
    applied: false, appendedToBody: false, panelLit: false,
    deployed: false, publicOpen: false, charging: false,
    registeredOnBus: false, executed: false, accepted: false,
    cardShown: false, announced: false, scriptWritten: false,
    registered: false,
    operator: 'liudi-s6', organ: 'membership+panel', ruling: null,
    upstream: { orders: up.totals.orders,
      expectedReceipts: up.totals.expectedReceipts,
      curveCounted: up.curve.map((c) => c.counted),
      fingerprint: up.fingerprint },
    specs, decisions: DECISIONS, arrivalFields: ARRIVAL_FIELDS,
    channel: 'mesh-repo-events', gates: 11, scenarios,
    totals: { orders: RECEIPT_SPECS.length,
      expectedReceipts: EXPECTED_RECEIPTS,
      zeroExpectedOrders:
        RECEIPT_SPECS.filter((s) => !s.expectedReceipts).length,
      arrivalFields: ARRIVAL_FIELDS.length, decisions: DECISIONS.length,
      gates: 11, priceReceiptOutsideChain: 1 },
    fingerprint: sha(specs.map((s) => s.fingerprint).join('|'))
      .slice(0, 12),
    trueRegistered: 0, trueDispatched: 0, receiptsOnFile: 0,
    arrived: 0, counted: 0, pending: 0, held: 0, closed: 0,
    nextBatchUnlocked: 0, readyCards: 0, blockedCards: 12,
    appendedDrafts: 0, litDrafts: 0, totalDrafts: 15,
    blockers: [
      { name: 'arrival-calibre', ruler: 'commander',
        detail: '渠道mesh-repo-events/30天过期/替代作废/未确认' +
          '不计入口径待裁' },
      { name: 'receipts-on-file-zero', ruler: 'commander',
        detail: '36封真回执在册0、真到场0' },
      { name: 'price-and-collection', ruler: 'james',
        detail: 'price=null，价格1封 James 单独不挡追加不入全链' },
    ],
    pending_unique_total: null,
  };
  cached = pkg;
  return structuredClone(pkg);
}

export function validateReceiptArrival(s) {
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
  bad(s.arrived === 0 && s.counted === 0 && s.pending === 0 &&
    s.closed === 0 && s.trueDispatched === 0 &&
    s.receiptsOnFile === 0, 'true_state');
  bad(s.appendedDrafts === 0 && s.litDrafts === 0 &&
    s.totalDrafts === 15, 'drafts');
  bad(s.pending_unique_total === null && s.ruling === null, 'nulls');
  return { ok: errors.length === 0, errors };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = process.argv[2];
  if (arg === '--dispatch' || arg === '--register' ||
      arg === '--append' || arg === '--close' || arg === '--arrive') {
    console.error('拒绝：只读本地前置闸，不派发不登记不追加不销账');
    process.exit(2);
  }
  const pkg = buildReceiptArrival();
  if (arg === '--write') {
    writeFileSync(new URL(
      'package-panel-receipt-arrival-precondition-status-' +
      '2026-12-23.json', dir), JSON.stringify(pkg, null, 2));
  }
  console.log(JSON.stringify({ verdict: pkg.verdict, totals: pkg.totals,
    fingerprint: pkg.fingerprint, arrived: pkg.arrived,
    counted: pkg.counted, closed: pkg.closed, price: pkg.price },
  null, 2));
}
