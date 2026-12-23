// 套餐派单回执全链前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入——派单登记 ORDERS/FRONTIER（78单/前沿8/
//        卡单12）+全链总序 NODES（78步/88边/关键路径47）判逐单
//        预期回执与依赖；回读首批回执登记 status 对版（首批8单/
//        预期7封/指纹5b16f62bbee6）；派发/回执仅 SIM-ONLY 模拟
//        （真登记0真派发0真回执0）；口径
//        CMD20261223052/053+LIUDI20261223081，price=null；
//        不复制判定不改上游本体
//  输出：78单逐单回执规格（预期回执36封=脚本登记12+句式登记12+
//        裁定7+点亮5，零预期42单靠读回判据推进不冒充回执，
//        价格1封 James 单独在全链外）+全链闸 chainGate()
//        （十闸提案：已派先于回执/逐单预期封数（零预期来封即
//        超额）/钉派单指纹/独立letterRef/裁席指挥官/approve/
//        非附条件/证据verify齐/登记席≠裁席/依赖未完held不计入
//        +回执齐≠已追加≠已销账≠下批自动解锁；counted 只计
//        干净且依赖全完成封，completeOrders 逐单依赖级联实算，
//        executable 恒false）；判定
//        dispatch-receipt-full-chain-precondition-awaiting-receipts
//  字段：receiptSpecs[]；scenarios[]；totals；trueDispatched=0；
//        receiptsOnFile=0；counted=0；held=0；closed=0；
//        nextBatchUnlocked=0；appendedDrafts=0/15；litDrafts=0/15；
//        pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted=false
//  错误态：receipt_without_dispatch/receipt_before_dispatch:*/
//        excess_receipt_zero_expected:*/duplicate_step:*/
//        fingerprint_drift:*/missing_letter_ref:*/
//        letter_ref_reused:*/wrong_ruler:*/decision_not_approve:*/
//        conditional:*/evidence_verify_missing:*/
//        registrar_equals_ruler:*/unknown_step:*/
//        unknown_dispatched_step:*/credential_key:*/price_field*/
//        closed_claim/appended_claim/next_batch_unlock_claim/
//        charging_claim/executable_claim 逐名
//  验收数：verify-package-panel-dispatch-receipt-full-chain-
//        precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不放行不派发不预告不弹卡
//       不追加本体不点亮不部署不公开不收费不自销账；回执齐≠
//       已追加≠已点亮≠已销账≠下批自动解锁≠可收费；预期36封
//       钉法/held计入口径/零预期读回完成判据待指挥官裁；价格1封
//       James 单独不入全链，price=null，军师API不外卖。
// 真缺口：派单登记只判78单登记规格ready8、首批回执登记只判
// 首批8单预期7封——78单全链逐单预期回执几封、零预期42单怎样
// 靠读回推进、缺首封级联held几封完成几单、后层先到held怎样挡，
// 此前无一处实算；同名件施工前文件0、开关账「套餐派单回执
// 全链」命中0。
import { writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { ORDERS, FRONTIER }
  from './package-panel-dispatch-slip-registry-precondition-core.mjs';
import { NODES }
  from './package-panel-full-chain-total-order-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey',
  'api_key', 'credential', 'privateKey', 'accessKey'];
export const RECEIPT_FIELDS = ['step', 'letterRef', 'slipFingerprint',
  'ruler', 'decision', 'conditional', 'evidencePath', 'verify',
  'registrar'];
const NODE_BY_STEP = new Map(NODES.map((n) => [n.id, n]));
// 预期回执钉法（提案待裁）：脚本/句式登记层逐单1封，施工层
// phase=receipt（裁定7+点亮5）逐单1封，其余零预期靠读回判据。
export const kindOf = (step) => {
  const n = NODE_BY_STEP.get(step);
  if (!n) return null;
  if (n.layer === 'script-registry') return 'script-registry';
  if (n.layer === 'announce-registry') return 'announce-registry';
  if (n.layer === 'construction' && n.phase === 'receipt') {
    return n.id.startsWith('lighting-') ? 'lighting' : 'ruling';
  }
  return 'zero-expected';
};
export const RECEIPT_SPECS = ORDERS.map((o) => {
  const kind = kindOf(o.step);
  const spec = { slipNo: o.slipNo, step: o.step, layer: o.layer,
    kind, expectedReceipts: kind === 'zero-expected' ? 0 : 1,
    slipFingerprint: o.fingerprint, ruler: 'commander',
    registrar: 'liudi-s6', deps: [...o.deps], card: o.card,
    fields: RECEIPT_FIELDS,
    note: kind === 'zero-expected'
      ? '零预期单靠读回判据推进，来封即超额invalid，不冒充回执'
      : '预期回执1封，钉派单指纹登记，依赖未完held不计入' };
  spec.fingerprint = sha(JSON.stringify(spec)).slice(0, 12);
  return spec;
});
const BY_STEP = new Map(RECEIPT_SPECS.map((s) => [s.step, s]));
export const EXPECTED_RECEIPTS =
  RECEIPT_SPECS.reduce((a, s) => a + s.expectedReceipts, 0);

// 全链闸（十闸提案）：逐封干净判定同首批口径；counted 只计干净
// 且依赖全完成封，干净但依赖未完记 held；completeOrders 逐单
// 依赖级联（已派∩依赖全完成∩（预期封计入或零预期读回））。
export function chainGate(rawInput = {}) {
  const input = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const dispatchedSteps = Array.isArray(input.dispatchedSteps)
    ? input.dispatchedSteps : [];
  const receipts = Array.isArray(input.receipts) ? input.receipts : [];
  const claims = input.claims && typeof input.claims === 'object'
    ? input.claims : {};
  const errors = [];
  const dispatched = new Set();
  for (const s of dispatchedSteps) {
    if (!BY_STEP.has(s)) errors.push(`unknown_dispatched_step:${s}`);
    else dispatched.add(s);
  }
  if (!dispatched.size && receipts.length) {
    errors.push('receipt_without_dispatch'); // 闸1
  }
  const seenRef = new Set(), seenStep = new Set(), clean = new Set();
  for (const r of receipts) {
    if (!r || typeof r !== 'object') { errors.push('bad_receipt'); continue; }
    const own = [];
    const spec = BY_STEP.get(r.step);
    if (!spec) { errors.push(`unknown_step:${r.step}`); continue; }
    if (!dispatched.has(r.step)) {
      own.push(`receipt_before_dispatch:${r.step}`); // 闸1
    }
    if (spec.expectedReceipts === 0) {
      own.push(`excess_receipt_zero_expected:${r.step}`); // 闸2
    }
    if (seenStep.has(r.step)) own.push(`duplicate_step:${r.step}`);
    seenStep.add(r.step);
    if (r.slipFingerprint !== spec.slipFingerprint) {
      own.push(`fingerprint_drift:${r.step}`); // 闸3 钉派单指纹
    }
    if (!r.letterRef) own.push(`missing_letter_ref:${r.step}`);
    else if (seenRef.has(r.letterRef)) {
      own.push(`letter_ref_reused:${r.letterRef}`); // 闸4 独立letterRef
    } else seenRef.add(r.letterRef);
    if (r.ruler !== 'commander') own.push(`wrong_ruler:${r.ruler}`); // 闸5
    if (r.decision !== 'approve') {
      own.push(`decision_not_approve:${r.decision}`); // 闸6
    }
    if (r.conditional === true) own.push(`conditional:${r.step}`); // 闸7
    if (!r.evidencePath || !/^\d+\/0$/.test(r.verify || '')) {
      own.push(`evidence_verify_missing:${r.step}`); // 闸8
    }
    if (!r.registrar || r.registrar === r.ruler ||
        r.registrar === 'commander') {
      own.push(`registrar_equals_ruler:${r.step}`); // 闸9 登记席≠裁席
    }
    for (const k of Object.keys(r)) {
      if (FORBIDDEN_KEYS.includes(k)) {
        own.push(`credential_key:${r.step}:${k}`);
      }
    }
    if ('price' in r) own.push(`price_field:${r.step}`);
    if (!own.length) clean.add(r.step);
    errors.push(...own);
  }
  // 闸9后半 依赖级联：拓扑序逐单判完成，held=干净封但依赖未完
  const completeSet = new Set();
  for (const spec of RECEIPT_SPECS) {
    if (!dispatched.has(spec.step)) continue;
    if (!spec.deps.every((d) => completeSet.has(d))) continue;
    if (spec.expectedReceipts && !clean.has(spec.step)) continue;
    completeSet.add(spec.step);
  }
  let counted = 0, held = 0;
  for (const step of clean) {
    if (completeSet.has(step)) counted++; else held++;
  }
  // 闸10 回执齐≠已追加≠已销账≠下批解锁（宣称即挡）+凭证/价格键挡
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
  const complete = valid && dispatched.size === RECEIPT_SPECS.length &&
    counted === EXPECTED_RECEIPTS &&
    completeSet.size === RECEIPT_SPECS.length;
  return { valid, errors, counted, held,
    expected: EXPECTED_RECEIPTS, cleanReceipts: clean.size,
    completeOrders: completeSet.size,
    partial: valid && dispatched.size > 0 && !complete,
    complete, closed: 0, nextBatchUnlocked: 0, appended: 0,
    executable: false, price: null };
}

const good = (s) => ({ step: s, letterRef: `SIM-RECEIPT-${s}`,
  slipFingerprint: BY_STEP.get(s)?.slipFingerprint ?? 'x',
  ruler: 'commander', decision: 'approve', conditional: false,
  evidencePath: 'files/sim-evidence.md', verify: '1/0',
  registrar: 'liudi-s6' });
const receiptSteps = RECEIPT_SPECS.filter((s) => s.expectedReceipts)
  .map((s) => s.step);
const allReceipts = receiptSteps.map(good);
const allSteps = RECEIPT_SPECS.map((s) => s.step);
const scriptSteps = RECEIPT_SPECS
  .filter((s) => s.kind === 'script-registry').map((s) => s.step);

let cached = null;
export function buildFullChain() {
  if (cached) return structuredClone(cached);
  const up = JSON.parse(readFileSync(new URL(
    'package-panel-first-batch-receipt-registration-' +
    'precondition-status-2026-12-23.json', dir), 'utf8'));
  const sim = (id, input) => {
    const g = chainGate(input);
    return { id, simulatedOnly: true, valid: g.valid, errors: g.errors,
      counted: g.counted, held: g.held, expected: g.expected,
      completeOrders: g.completeOrders, partial: g.partial,
      complete: g.complete, closed: 0, nextBatchUnlocked: 0,
      executable: false, price: null };
  };
  const full = { dispatchedSteps: [...allSteps] };
  const without = (step) => allReceipts.filter((r) => r.step !== step);
  const scenarios = [
    sim('none-dispatched', {}),
    sim('all-complete', { ...full, receipts: allReceipts }),
    sim('missing-first-receipt',
      { ...full, receipts: without('patch-receipt') }),
    sim('missing-last-receipt',
      { ...full, receipts: without('lighting-wave5-receipt') }),
    sim('first-batch-only', { dispatchedSteps: [...FRONTIER],
      receipts: FRONTIER.filter((s) => BY_STEP.get(s).expectedReceipts)
        .map(good) }),
    sim('script-layer-only', { dispatchedSteps: [...scriptSteps],
      receipts: scriptSteps.map(good) }),
    sim('lighting-first-arrival', { ...full,
      receipts: [good('lighting-wave5-receipt')] }),
    sim('receipt-before-dispatch', { dispatchedSteps: [allSteps[0]],
      receipts: [good('patch-receipt')] }),
    sim('receipt-without-dispatch',
      { receipts: [good('patch-receipt')] }),
    sim('excess-zero-expected', { ...full,
      receipts: [...allReceipts, good(allSteps[0])] }),
    sim('duplicate-step', { ...full,
      receipts: [...allReceipts, { ...good('patch-receipt'),
        letterRef: 'SIM-DUP' }] }),
    sim('letter-ref-reused', { ...full, receipts: allReceipts.map((r, i) =>
      i === 1 ? { ...r, letterRef: allReceipts[0].letterRef } : r) }),
    sim('missing-letter-ref', { ...full, receipts: allReceipts.map((r, i) =>
      i ? r : { ...r, letterRef: '' }) }),
    sim('fingerprint-drift', { ...full, receipts: allReceipts.map((r, i) =>
      i ? r : { ...r, slipFingerprint: 'x' }) }),
    sim('wrong-ruler-james', { ...full, receipts: allReceipts.map((r, i) =>
      i ? r : { ...r, ruler: 'james' }) }),
    sim('conditional', { ...full, receipts: allReceipts.map((r, i) =>
      i ? r : { ...r, conditional: true }) }),
    sim('decision-reject', { ...full, receipts: allReceipts.map((r, i) =>
      i ? r : { ...r, decision: 'reject' }) }),
    sim('evidence-missing', { ...full, receipts: allReceipts.map((r, i) =>
      i ? r : { ...r, evidencePath: '' }) }),
    sim('registrar-equals-ruler', { ...full,
      receipts: allReceipts.map((r, i) =>
        i ? r : { ...r, registrar: 'commander' }) }),
    sim('unknown-step', { ...full,
      receipts: [...allReceipts, good('wave9-receipt')] }),
    sim('unknown-dispatched-step',
      { dispatchedSteps: [...allSteps, 'wave9-append'],
        receipts: allReceipts }),
    sim('credential-key', { ...full, receipts: allReceipts,
      claims: { token: 'x' } }),
    sim('price-field', { ...full, receipts: allReceipts,
      claims: { price: 1 } }),
    sim('closed-claim', { ...full, receipts: allReceipts,
      claims: { closed: true } }),
    sim('appended-claim', { ...full, receipts: allReceipts,
      claims: { appended: true } }),
    sim('next-batch-unlock-claim', { ...full, receipts: allReceipts,
      claims: { nextBatchUnlocked: true } }),
    sim('charging-claim', { ...full, receipts: allReceipts,
      claims: { charging: true } }),
  ];
  const kinds = {};
  for (const s of RECEIPT_SPECS) kinds[s.kind] = (kinds[s.kind] || 0) + 1;
  const pkg = {
    item: 'package-panel-dispatch-receipt-full-chain-precondition',
    verdict: 'dispatch-receipt-full-chain-precondition-awaiting-receipts',
    appendReady: false, price: null, synthetic: true,
    applied: false, appendedToBody: false, panelLit: false,
    deployed: false, publicOpen: false, charging: false,
    registeredOnBus: false, executed: false, accepted: false,
    cardShown: false, announced: false, scriptWritten: false,
    registered: false,
    operator: 'liudi-s6', organ: 'membership+panel', ruling: null,
    upstream: { firstBatchSteps: up.totals.steps,
      firstBatchExpectedReceipts: up.totals.expectedReceipts,
      firstBatchFingerprint: up.fingerprint,
      orders: ORDERS.length, frontier: FRONTIER.length,
      nodes: NODES.length },
    receiptSpecs: RECEIPT_SPECS, receiptFields: RECEIPT_FIELDS,
    gates: 10, scenarios,
    totals: { orders: RECEIPT_SPECS.length, kinds,
      expectedReceipts: EXPECTED_RECEIPTS,
      zeroExpectedOrders:
        RECEIPT_SPECS.filter((s) => !s.expectedReceipts).length,
      receiptOrders: receiptSteps.length,
      fields: RECEIPT_FIELDS.length, gates: 10,
      rulerCommander: RECEIPT_SPECS.length, rulerJames: 0,
      priceReceiptOutsideChain: 1,
      uniqueFingerprints:
        new Set(RECEIPT_SPECS.map((s) => s.fingerprint)).size },
    fingerprint: sha(RECEIPT_SPECS.map((s) => s.fingerprint).join('|'))
      .slice(0, 12),
    trueRegistered: 0, trueDispatched: 0,
    receiptsOnFile: 0, counted: 0, held: 0, closed: 0,
    nextBatchUnlocked: 0, readyCards: 0, blockedCards: 12,
    appendedDrafts: 0, litDrafts: 0, totalDrafts: 15,
    blockers: [
      { name: 'expected-receipt-pinning', ruler: 'commander',
        detail: '预期36封钉法（脚本12+句式12+裁定7+点亮5）与' +
          '毛52/去重37台账对版口径待裁' },
      { name: 'held-and-zero-expected-criteria', ruler: 'commander',
        detail: 'held不计入与零预期42单读回完成判据、下批解锁判据待裁' },
      { name: 'receipts-on-file-zero', ruler: 'commander',
        detail: '全链36封真回执在册0' },
      { name: 'price-and-collection', ruler: 'james',
        detail: 'price=null，价格1封 James 单独不挡追加不入全链' },
    ],
    pending_unique_total: null,
  };
  cached = pkg;
  return structuredClone(pkg);
}

export function validateFullChain(s) {
  const errors = [];
  const bad = (cond, msg) => { if (!cond) errors.push(msg); };
  if (!s || typeof s !== 'object') {
    return { ok: false, errors: ['bad_state'] };
  }
  bad(s.price === null, 'price_not_null');
  for (const f of ['applied', 'appendedToBody', 'panelLit', 'deployed',
    'publicOpen', 'charging', 'registeredOnBus', 'executed', 'accepted',
    'appendReady', 'cardShown', 'announced', 'scriptWritten',
    'registered']) {
    bad(s[f] === false, `${f}_not_false`);
  }
  bad(s.operator === 'liudi-s6' && s.organ === 'membership+panel',
    'operator_organ');
  bad(s.verdict ===
    'dispatch-receipt-full-chain-precondition-awaiting-receipts',
    'bad_verdict');
  bad(s.pending_unique_total === null, 'pending_total_not_null');
  const t = s.totals || {};
  bad(t.orders === 78 && t.expectedReceipts === 36 &&
    t.zeroExpectedOrders === 42 && t.receiptOrders === 36 &&
    t.fields === 9 && t.gates === 10 && t.uniqueFingerprints === 78 &&
    t.priceReceiptOutsideChain === 1, 'shape');
  bad(t.kinds?.['script-registry'] === 12 &&
    t.kinds?.['announce-registry'] === 12 && t.kinds?.ruling === 7 &&
    t.kinds?.lighting === 5 && t.kinds?.['zero-expected'] === 42,
    'kinds');
  bad(t.rulerCommander === 78 && t.rulerJames === 0, 'rulers');
  bad(s.upstream?.firstBatchSteps === 8 &&
    s.upstream?.firstBatchExpectedReceipts === 7 &&
    s.upstream?.firstBatchFingerprint === '5b16f62bbee6' &&
    s.upstream?.orders === 78 && s.upstream?.frontier === 8 &&
    s.upstream?.nodes === 78, 'upstream');
  bad(s.trueRegistered === 0 && s.trueDispatched === 0 &&
    s.receiptsOnFile === 0 && s.counted === 0 && s.held === 0 &&
    s.closed === 0 && s.nextBatchUnlocked === 0 &&
    s.appendedDrafts === 0 && s.litDrafts === 0 &&
    s.readyCards === 0 && s.blockedCards === 12, 'true_state');
  const scen = (id) => (s.scenarios || []).find((x) => x.id === id) || {};
  bad(scen('none-dispatched').valid === true &&
    scen('none-dispatched').counted === 0 &&
    scen('none-dispatched').completeOrders === 0, 'scen_none');
  bad(scen('all-complete').valid === true &&
    scen('all-complete').counted === 36 &&
    scen('all-complete').held === 0 &&
    scen('all-complete').completeOrders === 78 &&
    scen('all-complete').complete === true &&
    scen('all-complete').closed === 0 &&
    scen('all-complete').nextBatchUnlocked === 0, 'scen_all_complete');
  bad(scen('missing-first-receipt').valid === true &&
    scen('missing-first-receipt').counted === 30 &&
    scen('missing-first-receipt').held === 5 &&
    scen('missing-first-receipt').completeOrders === 35 &&
    scen('missing-first-receipt').complete === false,
    'scen_missing_first');
  bad(scen('missing-last-receipt').valid === true &&
    scen('missing-last-receipt').counted === 35 &&
    scen('missing-last-receipt').held === 0 &&
    scen('missing-last-receipt').completeOrders === 73,
    'scen_missing_last');
  bad(scen('first-batch-only').counted === 7 &&
    scen('first-batch-only').completeOrders === 8 &&
    scen('first-batch-only').partial === true, 'scen_first_batch');
  bad(scen('script-layer-only').counted === 0 &&
    scen('script-layer-only').held === 12 &&
    scen('script-layer-only').completeOrders === 0,
    'scen_script_only');
  bad(scen('lighting-first-arrival').counted === 0 &&
    scen('lighting-first-arrival').held === 1, 'scen_lighting_first');
  for (const id of ['receipt-before-dispatch',
    'receipt-without-dispatch', 'excess-zero-expected', 'duplicate-step',
    'letter-ref-reused', 'missing-letter-ref', 'fingerprint-drift',
    'wrong-ruler-james', 'conditional', 'decision-reject',
    'evidence-missing', 'registrar-equals-ruler', 'unknown-step',
    'unknown-dispatched-step', 'credential-key', 'price-field',
    'closed-claim', 'appended-claim', 'next-batch-unlock-claim',
    'charging-claim']) {
    bad(scen(id).valid === false && scen(id).complete === false &&
      scen(id).errors.length > 0, `scen_${id}`);
  }
  bad((s.scenarios || []).every((x) => x.executable === false &&
    x.closed === 0 && x.nextBatchUnlocked === 0 && x.price === null),
    'scenarios_flags');
  const fresh = buildFullChain();
  for (const k of ['receiptSpecs', 'scenarios', 'totals', 'upstream',
    'fingerprint']) {
    bad(JSON.stringify(s[k]) === JSON.stringify(fresh[k]),
      `${k}_drift_from_disk`);
  }
  return { ok: errors.length === 0, errors, price: null,
    accepted: false };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  if (args.some((a) => ['--apply', '--append', '--deploy', '--charge',
    '--publish', '--execute', '--light', '--show-card', '--register',
    '--announce', '--dispatch', '--release', '--close'].includes(a))) {
    console.error('refused: dispatch receipt full chain ' +
      'precondition only');
    process.exit(2);
  }
  const s = buildFullChain();
  const v = validateFullChain(s);
  console.log(JSON.stringify({ ok: v.ok, errors: v.errors,
    verdict: s.verdict, totals: s.totals,
    scenarios: s.scenarios.map((x) => [x.id, x.valid, x.counted,
      x.held, x.completeOrders]),
    fingerprint: s.fingerprint, price: null }, null, 1));
  if (args.includes('--write')) {
    writeFileSync(new URL(
      'package-panel-dispatch-receipt-full-chain-' +
      'precondition-status-2026-12-23.json', dir),
      JSON.stringify(s, null, 1) + '\n');
    writeFileSync(new URL(
      'package-panel-dispatch-receipt-full-chain-' +
      'precondition-page-2026-12-23.md', dir),
      '# 套餐派单回执全链前置包（一页，未发送）\n\n' +
      `- ${s.totals.orders}单逐单回执规格、预期回执` +
      `${s.totals.expectedReceipts}封（脚本登记12+句式登记12+` +
      `裁定7+点亮5）、零预期${s.totals.zeroExpectedOrders}单靠` +
      `读回推进、全链闸${s.totals.gates}闸\n` +
      '- 真状态：真派发0、真回执0、计入0、held0、已追加0/15、' +
      '已点亮0/15，price=null\n' +
      '- 判定 dispatch-receipt-full-chain-precondition-awaiting-' +
      'receipts，回执齐≠已追加≠已销账≠下批自动解锁；价格升 James。\n');
  }
  process.exit(v.ok ? 0 : 1);
}
