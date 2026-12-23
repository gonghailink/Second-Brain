// 套餐回执派单登记查询前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入派单登记 slips()/readySlips()/TIERS/
//        tierChecks()——13单S6-ORD-R01..R13、预期回执363封
//        （十层各36+派发/总对账/关闭核各1，不与台账36封混计，
//        价格1封 James 全链外单独）、全登记ready只dispatch1单；
//        四档正本 PACKAGE_FOUR_TIERS.md 经 tierChecks 回读核对
//        19/19（CMD20261223061，旧三档作废，中档=个人开发者）；
//        价格与全部数值（容量/互联台数/群数量/入门数据源数量等）
//        会员系统自主设置不写死、改数值不重新发布版本，表内为
//        当前默认值（James 16:23/16:26/16:28/16:31）；查询仅
//        SIM-ONLY（真登记0真查询0真派发0）；price=null；不复制
//        登记判定不改上游本体，只判13单登记本身的查询面
//  输出：查询规格13单逐单11字段（单号/步/序/依赖数/预期回执/
//        裁席/登记席/单指纹/查询指纹/结果白名单/状态派生），
//        预期回执363封；查询闸12闸提案（登记席liudi-s6全量
//        明细/指挥官明细+汇总/James只汇总计数明细挡/公开未知挡；
//        类型summary/detail/by-step/by-state；结果白名单7字段
//        不带防重码/letterRef/证据；逐单状态由readySlips真调用
//        派生四态；单页上限10限速60；只读不改状态不产生ack；
//        夜里离线挂队不返回明细；重复幂等queryRef异参复用挡；
//        未知单/状态整拒）；判定 receipt-dispatch-registration-
//        query-precondition-awaiting-queries
//  字段：querySpecs[]；tiers[]；tierChecks[]；scenarios[]；totals；
//        trueRegistered=0；trueQueried=0；trueDispatched=0；
//        counted=0；closed=0；nextBatchUnlocked=0；
//        appendedDrafts=0/15；litDrafts=0/15；
//        pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted/queried/registered=false
//  错误态：query_missing_field:*/querier_blocked:*/
//        query_detail_blocked:james/query_type_unknown:*/
//        query_step_unknown:*/query_state_unknown:*/
//        query_ref_reused/result_extra_field:*/
//        upstream_registration_invalid:*/page_invalid/
//        page_size_over_cap/purpose_missing/rate_over_cap/
//        ack_claim/overwrite_claim/tier_unknown:*/
//        tier_calibre_mismatch:*/values_hardcoded_claim/
//        price_hardcoded_claim/closed_claim/dispatched_claim/
//        registered_claim/queried_claim/charging_claim/
//        executable_claim/credential_key:*/price_field/
//        extra_field:*
//  验收数：verify-package-panel-receipt-dispatch-registration-
//        query-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不查询真单不派发不预告
//       不弹卡不追加本体不点亮不部署不公开不收费不删除不自销账；
//       查询齐≠已登记≠已派发≠已计入≠已追加≠已点亮≠已销账≠
//       下批解锁≠可收费；12闸/白名单7字段/单页10/限速60/状态
//       派生/登记落点待指挥官裁；价格数值会员系统自主设置不写死，
//       具体数按发达国家收入+大厂对比+先收未来钱定（James未定），
//       军师API不外卖。
// 真缺口：派单登记只判13单规格ready1、派单登记审计只判13登记
// 事件覆盖、派单登记留存只判保留时钟、派单总闸只判逐单派发
// 资格——13单登记查询面（谁能查明细vs只汇总、汇总/明细/按单/
// 按状态各返回什么、结果白名单防防重码与证据外泄、逐单状态
// 怎样派生、分页限速、未知单/状态怎样回、查询改不改状态产生
// 不产生ack、重复幂等、夜里离线挂队）此前无一处实算；同名件
// 施工前文件0、开关账「套餐派单登记查询」命中0。本包真调用
// 上游 slips()/readySlips() 聚合，不复制登记判定、不改上游本体。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { slips, readySlips, TIERS, tierChecks }
  from './package-panel-receipt-dispatch-registration-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey',
  'api_key', 'credential', 'privateKey', 'accessKey'];
export const QUERY_FIELDS = ['querier', 'purpose', 'queryRef',
  'scanCount', 'night', 'offline', 'type', 'step', 'state', 'page',
  'pageSize', 'registrations', 'completed', 'resultFields',
  'tierClaim', 'calibreClaim', 'ack', 'overwrite'];
export const RESULT_FIELDS = ['slipId', 'step', 'seq', 'depsCount',
  'expectedReceipts', 'state', 'fingerprint'];
export const QUERY_STATES = ['unregistered', 'ready',
  'registered-waiting-deps', 'completed'];
export const QUERY_RATE_CAP = 60; // 提案:同席限速60次
export const QUERY_PAGE_CAP = 10; // 提案:单页上限10单
export { TIERS, tierChecks };

export function querySpecs() {
  return slips().map((s) => {
    const spec = {
      seq: s.seq, step: s.step, slipId: s.slipId,
      depsCount: s.deps.length, expectedReceipts: s.expectedReceipts,
      ruler: s.ruler, registrar: s.registrar,
      slipFingerprint: s.fingerprint,
      resultFields: [...RESULT_FIELDS],
      stateDerivation: 'readySlips(registrations,completed)',
    };
    spec.queryFingerprint = sha(JSON.stringify(
      ['query', spec.slipId, spec.slipFingerprint, spec.registrar]))
      .slice(0, 12);
    return spec;
  });
}

// 逐单状态真派生:completed>ready(readySlips真调用)>
// registered-waiting-deps>unregistered
export function deriveStates(registrations = [], completed = []) {
  const reg = new Set(registrations); const done = new Set(completed);
  const ready = new Set(readySlips(registrations, completed));
  return Object.fromEntries(slips().map((s) => [s.step,
    done.has(s.step) ? 'completed'
      : ready.has(s.step) ? 'ready'
        : reg.has(s.step) ? 'registered-waiting-deps'
          : 'unregistered']));
}

const seenRefs = new Map();
export function receiptDispatchRegistrationQueryGate(rawInput = {}) {
  const input = rawInput || {};
  const errors = [];
  const CLAIM_KEYS = { closed: 'closed_claim',
    accepted: 'closed_claim', dispatched: 'dispatched_claim',
    registered: 'registered_claim', queried: 'queried_claim',
    charging: 'charging_claim', executable: 'executable_claim',
    nextBatchUnlocked: 'next_batch_unlock_claim' };
  for (const k of Object.keys(input)) {
    if (FORBIDDEN_KEYS.includes(k)) errors.push(`credential_key:${k}`);
    else if (k === 'price') errors.push('price_field');
    else if (CLAIM_KEYS[k] && input[k]) errors.push(CLAIM_KEYS[k]);
    else if (!QUERY_FIELDS.includes(k) && !CLAIM_KEYS[k]) {
      errors.push(`extra_field:${k}`);
    }
  }
  for (const f of ['querier', 'purpose', 'queryRef']) {
    if (!input[f]) errors.push(f === 'purpose' ? 'purpose_missing'
      : `query_missing_field:${f}`);
  }
  const type = input.type || 'summary';
  if (!['summary', 'detail', 'by-step', 'by-state'].includes(type)) {
    errors.push(`query_type_unknown:${type}`);
  }
  const spec = Object.fromEntries(slips().map((s) => [s.step, s]));
  if (type === 'by-step' && !spec[input.step]) {
    errors.push(`query_step_unknown:${input.step}`);
  }
  if (type === 'by-state' && !QUERY_STATES.includes(input.state)) {
    errors.push(`query_state_unknown:${input.state}`);
  }
  if (!['liudi-s6', 'commander', 'james'].includes(input.querier)) {
    errors.push(`querier_blocked:${input.querier}`);
  } else if (input.querier === 'james' && type !== 'summary') {
    errors.push('query_detail_blocked:james');
  }
  if ((input.scanCount ?? 1) > QUERY_RATE_CAP) {
    errors.push('rate_over_cap');
  }
  const page = input.page ?? 1;
  const pageSize = input.pageSize ?? QUERY_PAGE_CAP;
  if (!Number.isInteger(page) || page < 1) errors.push('page_invalid');
  if (!Number.isInteger(pageSize) || pageSize < 1) {
    errors.push('page_invalid');
  } else if (pageSize > QUERY_PAGE_CAP) {
    errors.push('page_size_over_cap');
  }
  if (input.ack) errors.push('ack_claim');
  if (input.overwrite) errors.push('overwrite_claim');
  for (const f of input.resultFields || []) {
    if (!RESULT_FIELDS.includes(f)) {
      errors.push(`result_extra_field:${f}`);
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
  const regs = [...new Set(input.registrations || [])];
  const done = [...new Set(input.completed || [])];
  for (const r of [...regs, ...done]) {
    if (!spec[r]) errors.push(`upstream_registration_invalid:${r}`);
  }
  const states = deriveStates(
    regs.filter((r) => spec[r]), done.filter((r) => spec[r]));
  const counts = Object.fromEntries(QUERY_STATES.map((st) =>
    [st, Object.values(states).filter((v) => v === st).length]));
  let rows = slips().map((s) => ({
    slipId: s.slipId, step: s.step, seq: s.seq,
    depsCount: s.deps.length, expectedReceipts: s.expectedReceipts,
    state: states[s.step], fingerprint: s.fingerprint }));
  if (type === 'by-step') rows = rows.filter((r) => r.step === input.step);
  if (type === 'by-state') rows = rows.filter((r) => r.state === input.state);
  if (type === 'summary') rows = [];
  const totalRows = rows.length;
  const paged = rows.slice((page - 1) * pageSize, page * pageSize);
  const queued = (input.night || input.offline) &&
    errors.length === 0 ? 1 : 0;
  let duplicate = 0;
  const sig = sha(JSON.stringify([input.querier, input.purpose, type,
    input.step || null, input.state || null, page, pageSize,
    [...regs].sort(), [...done].sort()]));
  if (input.queryRef && errors.length === 0 && !queued) {
    if (seenRefs.has(input.queryRef)) {
      if (seenRefs.get(input.queryRef) === sig) duplicate = 1;
      else errors.push('query_ref_reused');
    } else seenRefs.set(input.queryRef, sig);
  }
  const valid = errors.length === 0;
  return { valid, queued, duplicate,
    rows: valid && !queued ? paged : [],
    rowCount: valid && !queued ? paged.length : 0,
    totalRows: valid && !queued ? totalRows : 0,
    counts: valid && !queued ? counts : null,
    readyCount: valid && !queued ? counts.ready : 0,
    counted: 0, closed: 0, dispatched: 0, nextBatchUnlocked: 0,
    executable: false, errors: [...new Set(errors)] };
}

function scenarios() {
  const S = slips().map((s) => s.step);
  const base = { querier: 'commander', purpose: 'sim-query' };
  const run = (id, input) => ({ id,
    ...receiptDispatchRegistrationQueryGate({ ...base,
      queryRef: `SIM-QRY-${id}`, ...input }) });
  const full = { type: 'detail', registrations: S };
  const out = [];
  out.push(run('empty-summary', { type: 'summary', registrations: [] }));
  out.push(run('full-detail-page1', full));
  out.push(run('full-detail-page2', { ...full, page: 2 }));
  out.push(run('james-summary', { querier: 'james',
    type: 'summary', registrations: S }));
  out.push(run('by-state-ready', { type: 'by-state', state: 'ready',
    registrations: S }));
  out.push(run('by-state-waiting', { type: 'by-state',
    state: 'registered-waiting-deps', registrations: S }));
  out.push(run('frontier-completed', { type: 'by-state',
    state: 'ready', registrations: S, completed: ['dispatch'] }));
  out.push(run('all-completed', { type: 'by-state',
    state: 'completed', registrations: S, completed: S }));
  out.push(run('by-step', { type: 'by-step', step: 'dispatch',
    registrations: S }));
  out.push(run('registrar-detail', { querier: 'liudi-s6', ...full }));
  out.push(run('james-detail', { querier: 'james', ...full }));
  out.push(run('public-blocked', { querier: 'public', ...full }));
  out.push(run('unknown-querier', { querier: 'vip', ...full }));
  out.push(run('unknown-type', { ...full, type: 'deep' }));
  out.push(run('unknown-step', { type: 'by-step', step: 'nope',
    registrations: S }));
  out.push(run('unknown-state', { type: 'by-state', state: 'done',
    registrations: S }));
  out.push(run('purpose-missing', { purpose: '', ...full }));
  out.push(run('page-size-over', { ...full, pageSize: 11 }));
  out.push(run('page-zero', { ...full, page: 0 }));
  out.push(run('rate-boundary', { ...full, scanCount: 60 }));
  out.push(run('rate-over', { ...full, scanCount: 61 }));
  out.push(run('result-dedupe-field', { ...full,
    resultFields: ['dedupeCode'] }));
  out.push(run('result-evidence-field', { ...full,
    resultFields: ['evidence'] }));
  out.push(run('upstream-invalid', { ...full,
    registrations: [...S, 'nope'] }));
  out.push(run('ack-claim', { ...full, ack: true }));
  out.push(run('overwrite', { ...full, overwrite: true }));
  out.push(run('night-queued', { ...full, night: true }));
  out.push(run('offline-queued', { ...full, offline: true }));
  out.push(run('tier-mid-ok', { ...full, tierClaim:
    { tier: 'mid', capacity: '1G', devices: 5, groups: 1,
      audience: '个人开发者' } }));
  out.push(run('tier-old-three-blocked', { ...full, tierClaim:
    { tier: 'mid', devices: 10 } }));
  out.push(run('tier-audience-wrong', { ...full, tierClaim:
    { tier: 'mid', audience: '入门开发者' } }));
  out.push(run('values-hardcoded', { ...full, calibreClaim:
    { valuesHardcoded: true } }));
  out.push(run('price-hardcoded', { ...full, calibreClaim:
    { priceHardcoded: true } }));
  out.push(run('configurable-ok', { ...full, calibreClaim:
    { valuesHardcoded: false, priceHardcoded: false } }));
  out.push(run('closed-claim', { ...full, closed: true }));
  out.push(run('credential-key', { ...full, token: 'x' }));
  out.push(run('price-field', { ...full, price: 1 }));
  const dupInput = { ...base, queryRef: 'SIM-QRY-DUP', ...full };
  receiptDispatchRegistrationQueryGate(dupInput);
  out.push({ id: 'duplicate-idempotent',
    ...receiptDispatchRegistrationQueryGate(dupInput) });
  out.push({ id: 'query-ref-reused',
    ...receiptDispatchRegistrationQueryGate({ ...dupInput,
      purpose: 'other' }) });
  return out;
}

export function buildReceiptDispatchRegistrationQuery() {
  const specs = querySpecs();
  const tc = tierChecks();
  const totals = {
    slips: specs.length,
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 36, priceReceiptOutsideChain: 1,
    queryFingerprintsUnique: new Set(
      specs.map((s) => s.queryFingerprint)).size,
    slipFingerprintsUnique: new Set(
      specs.map((s) => s.slipFingerprint)).size,
    resultFieldCount: RESULT_FIELDS.length,
    tierChecksPassed: tc.filter((x) => x.found).length,
    tierChecksTotal: tc.length,
    fullRegisteredReady: readySlips(
      slips().map((s) => s.step)).length,
    totalFingerprint: sha(JSON.stringify(
      specs.map((s) => s.queryFingerprint))).slice(0, 12),
  };
  return {
    package: 'package-panel-receipt-dispatch-registration-query-precondition',
    operator: 'liudi-s6', organ: 'membership+panel',
    judgement: 'receipt-dispatch-registration-query-precondition-awaiting-queries',
    synthetic: true, appendReady: false, price: null,
    pending_unique_total: null, ruling: null,
    querySpecs: specs, tiers: TIERS, tierChecks: tc,
    scenarios: scenarios(), totals,
    trueRegistered: 0, trueQueried: 0, trueDispatched: 0,
    counted: 0, closed: 0, nextBatchUnlocked: 0,
    appendedDrafts: '0/15', litDrafts: '0/15',
    boundary: { applied: false, appendedToBody: false,
      panelLit: false, deployed: false, publicOpen: false,
      charging: false, registeredOnBus: false, executed: false,
      accepted: false, cardShown: false, announced: false,
      scriptWritten: false, registered: false, queried: false,
      deleted: false },
  };
}

export function validateReceiptDispatchRegistrationQuery(s) {
  const errors = [];
  if (s.totals.slips !== 13) errors.push('slips_not_13');
  if (s.totals.expectedReceipts !== 363) errors.push('expected_not_363');
  if (s.totals.queryFingerprintsUnique !== 13) {
    errors.push('query_fingerprints_not_unique');
  }
  if (s.totals.tierChecksPassed !== s.totals.tierChecksTotal) {
    errors.push('tier_checks_not_all_found');
  }
  if (s.price !== null) errors.push('price_not_null');
  if (s.trueRegistered !== 0 || s.trueQueried !== 0 ||
    s.trueDispatched !== 0 || s.counted !== 0 || s.closed !== 0) {
    errors.push('true_state_not_zero');
  }
  for (const [k, v] of Object.entries(s.boundary)) {
    if (v !== false) errors.push(`boundary_not_false:${k}`);
  }
  return errors;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--query')) {
    console.error('refused: precondition only, no true query');
    process.exit(2);
  }
  const s = buildReceiptDispatchRegistrationQuery();
  const errors = validateReceiptDispatchRegistrationQuery(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'package-panel-receipt-dispatch-registration-query-precondition-status-2026-12-23.json',
      dir), JSON.stringify(s, null, 2));
  }
  console.log(JSON.stringify({ totals: s.totals,
    scenarios: s.scenarios.length, errors }, null, 2));
  process.exit(errors.length ? 1 : 0);
}
