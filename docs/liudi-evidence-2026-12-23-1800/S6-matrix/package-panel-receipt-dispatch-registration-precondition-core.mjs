// 套餐回执派单登记前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入回执全链总序 steps()/frontier()/EDGES
//        ——13步派发+十层+总对账+关闭核、依赖边17、真前沿
//        仅dispatch；四档正本 PACKAGE_FOUR_TIERS.md 经
//        tierChecks 回读核对（CMD20261223061，旧三档作废）；
//        登记仅 SIM-ONLY（真登记0真派发0真回执0）；price=null；
//        不复制总序判定不改上游本体，只判13单逐单登记规格与
//        ready，不登记不派发不计入不销账不解锁
//  输出：登记规格13单逐单13字段（单号S6-ORD-R01..R13/防重码/
//        指纹钉步指纹/逐单预期回执/裁席/登记席/渠道），预期
//        回执提案363封（十层层单各36、派发/总对账/关闭核各1，
//        不与台账36封混计，价格1封 James 全链外单独）；
//        ready=已登记∩依赖完成，全登记ready只dispatch1单
//        （登记齐≠可全派）；登记闸十二闸提案；判定
//        receipt-dispatch-registration-precondition-
//        awaiting-registrations
//  字段：slips[]；tiers[]；tierChecks[]；scenarios[]；totals；
//        trueRegistered=0；trueDispatched=0；receiptsOnFile=0；
//        counted=0；closed=0；nextBatchUnlocked=0；
//        appendedDrafts=0/15；litDrafts=0/15；
//        pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted=false
//  错误态：registration_missing_field:*/registrar_blocked:*/
//        registration_detail_blocked:*/unknown_slip:*/
//        slip_duplicate:*/letter_ref_reused/
//        fingerprint_drift:*/slip_id_drift:*/dedupe_drift:*/
//        ruler_drift:*/registrar_equals_ruler/
//        purpose_missing/rate_over_cap/extra_field:*/
//        tier_unknown:*/tier_calibre_mismatch:*/
//        closed_claim/dispatched_claim/registered_claim/
//        next_batch_unlock_claim/charging_claim/
//        executable_claim/credential_key:*/price_field
//  验收数：verify-package-panel-receipt-dispatch-registration-
//        precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不放行不派发不预告不弹卡
//       不追加本体不点亮不部署不公开不收费不删除不自销账；
//       登记齐≠已登记≠已派发≠已计入≠已追加≠已点亮≠已销账≠
//       下批解锁≠可收费；13字段/预期363/ready判据/登记落点待
//       指挥官裁；价格1封 James 单独，price=null，军师API不外卖。
// 真缺口：施工链派单登记只判78单、回执全链总序只判13步谁先
// 谁后——13步逐单登记什么（单号/防重码/指纹钉步指纹/逐单预期
// 回执/真前沿/全登记几单ready/跳前沿与同信复用与指纹漂移怎样
// 挡）此前无实算；同名件施工前文件0、开关账「套餐回执派单
// 登记」命中0（旧套餐派单登记为施工78单链，不混）。本包真调用
// 总序 steps()/frontier() 聚合，不复制判定、不改上游本体。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { steps, frontier, EDGES, STEP_NAMES, TIERS, tierChecks }
  from './package-panel-receipt-full-chain-total-order-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey',
  'api_key', 'credential', 'privateKey', 'accessKey'];
export const REGISTRATION_FIELDS = ['registrar', 'purpose',
  'letterRef', 'scanCount', 'night', 'offline', 'scope',
  'registrations', 'completed', 'tierClaim'];
export const REGISTRATION_RATE_CAP = 10; // 提案:同席限速10次
export { TIERS, tierChecks };

export function slips() {
  return steps().map((s, i) => {
    const expected = s.payloadSpecs > 0 && s.name !== 'reconciliation'
      ? 36 : 1;
    const slip = {
      seq: i + 1, step: s.name,
      slipId: `S6-ORD-R${String(i + 1).padStart(2, '0')}`,
      dedupeCode: sha(`dedupe:${s.name}:${s.fingerprint}`).slice(0, 12),
      stepFingerprint: s.fingerprint, deps: s.deps,
      payloadSpecs: s.payloadSpecs, expectedReceipts: expected,
      ruler: 'commander', registrar: 'liudi-s6',
      channel: 'mesh-repo-events', price: null,
    };
    slip.fingerprint = sha(JSON.stringify([slip.slipId,
      slip.dedupeCode, slip.stepFingerprint, slip.deps,
      slip.expectedReceipts, slip.ruler, slip.registrar]))
      .slice(0, 12);
    return slip;
  });
}
export function readySlips(registered = [], completed = []) {
  const reg = new Set(registered); const done = new Set(completed);
  return slips().filter((s) => reg.has(s.step) && !done.has(s.step) &&
    s.deps.every((d) => done.has(d))).map((s) => s.step);
}

const seenRefs = new Map();
export function receiptDispatchRegistrationGate(rawInput = {}) {
  const input = rawInput || {};
  const errors = [];
  for (const k of Object.keys(input)) {
    if (FORBIDDEN_KEYS.includes(k)) errors.push(`credential_key:${k}`);
    else if (k === 'price') errors.push('price_field');
    else if (['closed', 'accepted'].includes(k) && input[k]) errors.push('closed_claim');
    else if (k === 'dispatched' && input[k]) errors.push('dispatched_claim');
    else if (k === 'registered' && input[k]) errors.push('registered_claim');
    else if (k === 'nextBatchUnlocked' && input[k]) errors.push('next_batch_unlock_claim');
    else if (k === 'charging' && input[k]) errors.push('charging_claim');
    else if (k === 'executable' && input[k]) errors.push('executable_claim');
    else if (!REGISTRATION_FIELDS.includes(k) &&
      !['closed', 'accepted', 'dispatched', 'registered',
        'nextBatchUnlocked', 'charging', 'executable'].includes(k)) {
      errors.push(`extra_field:${k}`);
    }
  }
  for (const f of ['registrar', 'purpose', 'letterRef']) {
    if (!input[f]) errors.push(f === 'purpose' ? 'purpose_missing'
      : `registration_missing_field:${f}`);
  }
  const scope = input.scope || 'full';
  if (!['liudi-s6', 'commander', 'james'].includes(input.registrar)) {
    errors.push(`registrar_blocked:${input.registrar}`);
  } else if (input.registrar === 'james' && scope !== 'summary') {
    errors.push('registration_detail_blocked:james');
  }
  if ((input.scanCount ?? 1) > REGISTRATION_RATE_CAP) {
    errors.push('rate_over_cap');
  }
  if (input.tierClaim) {
    const t = TIERS.find((x) => x.tier === input.tierClaim.tier);
    if (!t) errors.push(`tier_unknown:${input.tierClaim.tier}`);
    else for (const f of ['capacity', 'devices', 'groups']) {
      if (input.tierClaim[f] !== undefined &&
        String(input.tierClaim[f]) !== String(t[f])) {
        errors.push(`tier_calibre_mismatch:${t.tier}.${f}`);
      }
    }
  }
  const spec = Object.fromEntries(slips().map((s) => [s.step, s]));
  const regs = input.registrations || [];
  const seen = new Set(); let dup = 0;
  for (const r of regs) {
    const step = typeof r === 'string' ? r : r.step;
    if (!STEP_NAMES.includes(step)) { errors.push(`unknown_slip:${step}`); continue; }
    if (seen.has(step)) dup++;
    seen.add(step);
    if (typeof r === 'object') {
      const s = spec[step];
      if (r.fingerprint && r.fingerprint !== s.fingerprint) errors.push(`fingerprint_drift:${step}`);
      if (r.slipId && r.slipId !== s.slipId) errors.push(`slip_id_drift:${step}`);
      if (r.dedupeCode && r.dedupeCode !== s.dedupeCode) errors.push(`dedupe_drift:${step}`);
      if (r.ruler && r.ruler !== s.ruler) errors.push(`ruler_drift:${step}`);
      if (r.registrar && r.registrar === s.ruler) errors.push('registrar_equals_ruler');
    }
  }
  const completed = input.completed || [];
  for (const c of completed) {
    if (!STEP_NAMES.includes(c)) errors.push(`unknown_slip:${c}`);
  }
  const queued = (input.night || input.offline) && errors.length === 0 ? 1 : 0;
  let duplicate = 0;
  const sig = sha(JSON.stringify([input.registrar, input.purpose,
    scope, [...seen].sort(), completed]));
  if (input.letterRef && errors.length === 0 && !queued) {
    if (seenRefs.has(input.letterRef)) {
      if (seenRefs.get(input.letterRef) === sig) duplicate = 1;
      else errors.push('letter_ref_reused');
    } else seenRefs.set(input.letterRef, sig);
  }
  const valid = errors.length === 0;
  const ready = valid && !queued
    ? readySlips([...seen], completed) : [];
  return { valid, queued, duplicate, dup,
    registeredSim: valid && !queued ? seen.size : 0,
    ready, readyCount: ready.length,
    frontier: frontier(completed), counted: 0, closed: 0,
    nextBatchUnlocked: 0, executable: false,
    errors: [...new Set(errors)] };
}

function scenarios() {
  const base = { registrar: 'liudi-s6', purpose: 'sim-register',
    scope: 'full' };
  const run = (id, input) => ({ id,
    ...receiptDispatchRegistrationGate({ ...base,
      letterRef: `SIM-REG-${id}`, ...input }) });
  const S = STEP_NAMES; const spec = slips();
  const out = [];
  out.push(run('none-registered', { registrations: [] }));
  out.push(run('all-registered', { registrations: S }));
  out.push(run('frontier-only', { registrations: ['dispatch'] }));
  out.push(run('skip-frontier-archive', { registrations: ['archive'] }));
  out.push(run('frontier-done', { registrations: S,
    completed: ['dispatch'] }));
  out.push(run('through-confirmation', { registrations: S,
    completed: ['dispatch', 'delivery', 'arrival', 'confirmation'] }));
  out.push(run('all-completed', { registrations: S, completed: S }));
  out.push(run('duplicate-slip', { registrations: ['dispatch', 'dispatch'] }));
  out.push(run('unknown-slip', { registrations: ['vip'] }));
  out.push(run('fingerprint-drift', { registrations:
    [{ step: 'dispatch', fingerprint: 'deadbeef0000' }] }));
  out.push(run('slip-id-drift', { registrations:
    [{ step: 'dispatch', slipId: 'S6-ORD-R99' }] }));
  out.push(run('dedupe-drift', { registrations:
    [{ step: 'dispatch', dedupeCode: 'deadbeef0000' }] }));
  out.push(run('ruler-drift', { registrations:
    [{ step: 'dispatch', ruler: 'james' }] }));
  out.push(run('registrar-equals-ruler', { registrations:
    [{ step: 'dispatch', registrar: 'commander' }] }));
  out.push(run('commander-full', { registrar: 'commander',
    registrations: S }));
  out.push(run('james-summary', { registrar: 'james',
    scope: 'summary', registrations: S }));
  out.push(run('james-detail-blocked', { registrar: 'james',
    registrations: S }));
  out.push(run('public-blocked', { registrar: 'public',
    registrations: S }));
  out.push(run('purpose-missing', { purpose: '', registrations: S }));
  out.push(run('rate-boundary', { scanCount: 10, registrations: S }));
  out.push(run('rate-over', { scanCount: 11, registrations: S }));
  out.push(run('night-queued', { night: true, registrations: S }));
  out.push(run('offline-queued', { offline: true, registrations: S }));
  out.push(run('tier-mid-ok', { registrations: S, tierClaim:
    { tier: 'mid', capacity: '1G', devices: 5, groups: 1 } }));
  out.push(run('tier-old-three-blocked', { registrations: S,
    tierClaim: { tier: 'mid', devices: 10 } }));
  out.push(run('tier-unknown', { registrations: S,
    tierClaim: { tier: 'vip' } }));
  out.push(run('closed-claim', { registrations: S, closed: true }));
  out.push(run('dispatched-claim', { registrations: S, dispatched: true }));
  out.push(run('charging-claim', { registrations: S, charging: true }));
  out.push(run('credential-key', { registrations: S, token: 'x' }));
  out.push(run('price-field', { registrations: S, price: 1 }));
  const dupInput = { ...base, letterRef: 'SIM-REG-DUP',
    registrations: S };
  receiptDispatchRegistrationGate(dupInput);
  out.push({ id: 'duplicate-idempotent',
    ...receiptDispatchRegistrationGate(dupInput) });
  out.push({ id: 'letter-ref-reused',
    ...receiptDispatchRegistrationGate({ ...dupInput,
      purpose: 'other' }) });
  void spec;
  return out;
}

let cached = null;
export function buildReceiptDispatchRegistration() {
  if (cached) return structuredClone(cached);
  const sl = slips(); const tc = tierChecks();
  const pkg = {
    verdict: 'receipt-dispatch-registration-precondition-awaiting-registrations',
    operator: 'liudi-s6', organ: 'membership+panel',
    slips: sl, edges: EDGES.map(([from, to]) => ({ from, to })),
    frontier: frontier(), tiers: TIERS, tierChecks: tc,
    scenarios: scenarios(),
    totals: { slips: sl.length, slipFields: 13,
      expectedReceipts: sl.reduce((a, s) => a + s.expectedReceipts, 0),
      layerSlips: 10, layerExpectedEach: 36, ledgerReceipts: 36,
      edges: EDGES.length, frontierSteps: frontier().length,
      allRegisteredReady: readySlips(STEP_NAMES).length,
      registrationFields: REGISTRATION_FIELDS.length,
      rateCap: REGISTRATION_RATE_CAP, tiers: 4,
      tierChecks: tc.length,
      tierChecksFound: tc.filter((x) => x.found).length },
    fingerprint: sha(JSON.stringify(sl.map((s) => s.fingerprint)))
      .slice(0, 12),
    trueRegistered: 0, trueDispatched: 0, receiptsOnFile: 0,
    counted: 0, closed: 0, nextBatchUnlocked: 0,
    appendedDrafts: 0, litDrafts: 0, totalDrafts: 15,
    price: null, ruling: null, pending_unique_total: null,
    applied: false, appendedToBody: false, panelLit: false,
    deployed: false, publicOpen: false, charging: false,
    registeredOnBus: false, executed: false, accepted: false,
    appendReady: false, cardShown: false, announced: false,
    scriptWritten: false, registered: false, deleted: false,
    synthetic: true,
  };
  cached = pkg;
  return structuredClone(pkg);
}

export function validateReceiptDispatchRegistration(s) {
  const errors = [];
  const bad = (cond, msg) => { if (!cond) errors.push(msg); };
  if (!s || typeof s !== 'object') return { ok: false, errors: ['bad_state'] };
  bad(s.price === null, 'price_not_null');
  for (const f of ['applied', 'appendedToBody', 'panelLit', 'deployed',
    'publicOpen', 'charging', 'registeredOnBus', 'executed', 'accepted',
    'appendReady', 'cardShown', 'announced', 'scriptWritten',
    'registered', 'deleted']) bad(s[f] === false, `${f}_not_false`);
  bad(s.operator === 'liudi-s6' && s.organ === 'membership+panel',
    'operator_organ');
  bad(s.totals?.slips === 13 && s.totals?.expectedReceipts === 363 &&
    s.totals?.edges === 17 && s.totals?.frontierSteps === 1 &&
    s.totals?.allRegisteredReady === 1 && s.totals?.tiers === 4 &&
    s.totals?.tierChecksFound === s.totals?.tierChecks, 'totals');
  bad(s.slips?.length === 13 &&
    new Set(s.slips.map((x) => x.fingerprint)).size === 13 &&
    new Set(s.slips.map((x) => x.slipId)).size === 13 &&
    new Set(s.slips.map((x) => x.dedupeCode)).size === 13 &&
    s.slips[0].step === 'dispatch' &&
    s.slips[12].step === 'close-check' &&
    s.slips.every((x) => x.ruler === 'commander' &&
      x.registrar === 'liudi-s6' && x.price === null), 'slips');
  bad(JSON.stringify(s.frontier) === JSON.stringify(['dispatch']),
    'frontier');
  bad(s.tiers?.[2]?.devices === 5 && s.tiers?.[2]?.capacity === '1G' &&
    s.tiers?.[3]?.groups === 10 && s.tiers?.[1]?.capacity === '300M',
    'tiers');
  bad(s.trueRegistered === 0 && s.trueDispatched === 0 &&
    s.receiptsOnFile === 0 && s.counted === 0 && s.closed === 0 &&
    s.nextBatchUnlocked === 0, 'true_state');
  bad(s.appendedDrafts === 0 && s.litDrafts === 0 &&
    s.totalDrafts === 15, 'drafts');
  bad(s.pending_unique_total === null && s.ruling === null, 'nulls');
  return { ok: errors.length === 0, errors };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = process.argv[2];
  if (['--dispatch', '--register', '--append', '--close']
    .includes(arg)) {
    console.error('拒绝：只读本地前置闸，不登记不派发不追加不销账');
    process.exit(2);
  }
  const pkg = buildReceiptDispatchRegistration();
  if (arg === '--write') {
    writeFileSync(new URL('package-panel-receipt-dispatch-' +
      'registration-precondition-status-2026-12-23.json', dir),
      JSON.stringify(pkg, null, 2));
  }
  console.log(JSON.stringify({ verdict: pkg.verdict, totals: pkg.totals,
    fingerprint: pkg.fingerprint, frontier: pkg.frontier,
    counted: pkg.counted, closed: pkg.closed, price: pkg.price,
    scenarios: pkg.scenarios.map((s) => [s.id, s.valid,
      s.registeredSim, s.ready, s.queued, s.duplicate, s.errors]) },
  null, 2));
}
