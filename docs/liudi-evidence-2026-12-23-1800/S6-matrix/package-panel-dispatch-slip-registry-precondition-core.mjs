// 套餐派单登记前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入——全链总序 NODES（78步/88边/关键路径47/
//        真前沿8/卡步12）建派单登记册；回读上游 status 对版
//        （回执毛52封/去重37封、入总序36封、价格1封 James
//        单独不挡追加不入总序）；登记/完成仅 SIM-ONLY 模拟
//        （真登记0）；口径 CMD20261223052/053+LIUDI20261223081，
//        price=null；不复制判定不改上游本体
//  输出：78单登记规格（逐单13字段：单号/步/层/防重代号/唯一
//        操作人/裁席/逐单letterRef要求/证据路径/验证数格式/
//        报告点/依赖/卡步标/指纹）+登记闸 registerGate()
//        （登记齐≠已派发，依赖未完只前沿可派；重复/同信跨单/
//        登记席=裁席/无操作人/无证据/verify非N/0/带条件/
//        凭证键/价格字段/已派发/已追加/收费宣称全挡逐名；
//        executable 恒 false）；判定
//        dispatch-slip-registry-precondition-awaiting-registration
//  字段：orders[]；frontier[]；scenarios[]；totals；
//        trueRegistered=0；dispatched=0；receiptsOnFile=0；
//        appendedDrafts=0/15；litDrafts=0/15；
//        pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted=false
//  错误态：unknown_step:*/duplicate_registration:*/
//        anti_dup_mismatch:*/missing_operator:*/missing_evidence:*/
//        bad_verify_format:*/missing_letter_ref:*/
//        shared_letter_ref:*:*/registrar_equals_ruler:*/
//        conditional_registration:*/credential_key:*:*/
//        price_field:*/executable_claim/dispatched_claim/
//        appended_claim/charging_claim 逐名
//  验收数：verify-package-panel-dispatch-slip-registry-
//        precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不预告不弹卡不追加本体
//       不点亮不部署不公开不收费不自销账；登记册齐≠已登记≠
//       已派发≠已弹卡≠已追加≠已点亮≠已销账≠可收费；规格逐单
//       定版与登记落点待指挥官裁；价格/收款开通升 James，
//       军师API不外卖。
// 真缺口：全链总序只给78步先后、回执台账只数毛52/去重37封——
// 真派发前每张派单须登记什么（防重代号/唯一操作人/裁席/逐单
// letterRef/证据路径/验证数/报告点/依赖回执）、登记齐≠已派发、
// 重复登记/同信跨单/登记席=裁席/无操作人无证据怎样挡，此前无
// 一处实算；同名件施工前文件0、开关账「套餐派单登记」命中0。
import { writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { NODES }
  from './package-panel-full-chain-total-order-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey',
  'api_key', 'credential', 'privateKey', 'accessKey'];
const EVIDENCE = {
  pre: 'package-panel-append-gap-disposition-evidence-2026-12-23.md',
  'script-registry':
    'package-panel-merged-script-registry-precondition-evidence-2026-12-23.md',
  'announce-registry':
    'package-panel-card-announce-phrasing-registry-precondition-evidence-2026-12-23.md',
  construction:
    'package-panel-append-construction-order-precondition-evidence-2026-12-23.md',
  close:
    'package-panel-receipt-ledger-total-reconciliation-evidence-2026-12-23.md',
};

export const ORDERS = NODES.map((n, i) => {
  const slip = {
    slipNo: `S6-ORD-${String(i + 1).padStart(3, '0')}`,
    step: n.id, layer: n.layer,
    antiDupCode: `S6-DISP-${String(i + 1).padStart(3, '0')}-${n.layer}`,
    operator: 'liudi-s6', ruler: 'commander',
    letterRefRequired: 'independent-per-slip',
    evidencePath:
      `~/workspace/goals/mothership-cockpit-development/files/${EVIDENCE[n.layer]}`,
    verifyFormat: 'N/0',
    reportPoint: 'delivery-immediate-path-commit-verify',
    deps: [...n.deps], card: !!n.card,
  };
  slip.fingerprint = sha(JSON.stringify(slip)).slice(0, 12);
  return slip;
});
const BY_STEP = new Map(ORDERS.map((o) => [o.step, o]));
export const FRONTIER = ORDERS.filter((o) => o.deps.length === 0)
  .map((o) => o.step);

// 登记闸：登记条须单号在册/防重代号对版/操作人齐/证据齐/verify
// 为N/0/逐单独立letterRef/登记席≠裁席/非附条件；ready=已登记∩
// 依赖全完成（SIM）；登记齐≠已派发，dispatched 恒 0。
export function registerGate(rawInput = {}) {
  const input = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const registrations = Array.isArray(input.registrations)
    ? input.registrations : [];
  const completed = Array.isArray(input.completed) ? input.completed : [];
  const claims = input.claims && typeof input.claims === 'object'
    ? input.claims : {};
  const errors = [], registered = new Set(), refs = new Map();
  for (const r of registrations) {
    if (!r || typeof r !== 'object') {
      errors.push('unknown_step:undefined'); continue;
    }
    const o = BY_STEP.get(r.step);
    if (!o) { errors.push(`unknown_step:${r.step}`); continue; }
    if (registered.has(r.step)) {
      errors.push(`duplicate_registration:${r.step}`); continue;
    }
    if (r.antiDupCode !== o.antiDupCode) {
      errors.push(`anti_dup_mismatch:${r.step}`);
    }
    if (!r.operator) errors.push(`missing_operator:${r.step}`);
    if (!r.evidencePath) errors.push(`missing_evidence:${r.step}`);
    if (!/^\d+\/0$/.test(r.verify || '')) {
      errors.push(`bad_verify_format:${r.step}`);
    }
    if (!r.letterRef) errors.push(`missing_letter_ref:${r.step}`);
    else if (refs.has(r.letterRef)) {
      errors.push(`shared_letter_ref:${r.step}:${refs.get(r.letterRef)}`);
    } else refs.set(r.letterRef, r.step);
    if (r.registrar && r.registrar === o.ruler) {
      errors.push(`registrar_equals_ruler:${r.step}`);
    }
    if (r.conditional === true) {
      errors.push(`conditional_registration:${r.step}`);
    }
    for (const k of Object.keys(r)) {
      if (FORBIDDEN_KEYS.includes(k)) {
        errors.push(`credential_key:${r.step}:${k}`);
      }
    }
    if ('price' in r) errors.push(`price_field:${r.step}`);
    registered.add(r.step);
  }
  for (const k of Object.keys(claims)) {
    if (FORBIDDEN_KEYS.includes(k)) errors.push(`credential_key:${k}`);
  }
  if (claims.executable === true) errors.push('executable_claim');
  if (claims.dispatched === true) errors.push('dispatched_claim');
  if (claims.appended === true) errors.push('appended_claim');
  if (claims.charging === true) errors.push('charging_claim');
  if ('price' in claims && claims.price !== null) {
    errors.push('price_field:claims');
  }
  const done = new Set(completed);
  const ready = [...registered]
    .filter((s) => BY_STEP.get(s).deps.every((d) => done.has(d)));
  return { valid: errors.length === 0, errors,
    registeredCount: registered.size, ready, readyCount: ready.length,
    dispatched: 0, closed: 0, executable: false, price: null };
}

const reg = (o, extra = {}) => ({ step: o.step,
  antiDupCode: o.antiDupCode, operator: o.operator,
  evidencePath: o.evidencePath, verify: '1/0',
  letterRef: `SIM-ONLY-${o.slipNo}`, registrar: 'liudi-s6', ...extra });

let cached = null;
export function buildRegistry() {
  if (cached) return structuredClone(cached);
  const up = JSON.parse(readFileSync(new URL(
    'package-panel-full-chain-total-order-precondition-' +
    'status-2026-12-23.json', dir), 'utf8'));
  const all = ORDERS.map((o) => reg(o));
  const sim = (id, input) => {
    const g = registerGate(input);
    return { id, simulatedOnly: true, valid: g.valid, errors: g.errors,
      registeredCount: g.registeredCount, readyCount: g.readyCount,
      dispatched: 0, closed: 0, executable: false, price: null };
  };
  const scenarios = [
    sim('none-registered', {}),
    sim('frontier-registered',
      { registrations: FRONTIER.map((s) => reg(BY_STEP.get(s))) }),
    sim('all-registered-no-completion', { registrations: all }),
    sim('all-registered-all-completed',
      { registrations: all, completed: ORDERS.map((o) => o.step) }),
    sim('duplicate-registration', { registrations: [all[0], all[0]] }),
    sim('shared-letter-ref', { registrations: [all[0],
      reg(ORDERS[1], { letterRef: all[0].letterRef })] }),
    sim('unknown-step',
      { registrations: [reg(ORDERS[0], { step: 'wave9-append' })] }),
    sim('anti-dup-mismatch',
      { registrations: [reg(ORDERS[0], { antiDupCode: 'S6-DISP-999' })] }),
    sim('registrar-equals-ruler',
      { registrations: [reg(ORDERS[0], { registrar: 'commander' })] }),
    sim('missing-operator',
      { registrations: [reg(ORDERS[0], { operator: '' })] }),
    sim('missing-evidence',
      { registrations: [reg(ORDERS[0], { evidencePath: '' })] }),
    sim('bad-verify-format',
      { registrations: [reg(ORDERS[0], { verify: 'pass' })] }),
    sim('missing-letter-ref',
      { registrations: [reg(ORDERS[0], { letterRef: '' })] }),
    sim('conditional',
      { registrations: [reg(ORDERS[0], { conditional: true })] }),
    sim('credential-key',
      { registrations: [reg(ORDERS[0], { token: 'x' })] }),
    sim('price-field', { registrations: [reg(ORDERS[0], { price: 1 })] }),
    sim('dispatched-claim',
      { registrations: all, claims: { dispatched: true } }),
    sim('appended-claim',
      { registrations: all, claims: { appended: true } }),
    sim('charging-claim',
      { registrations: all, claims: { charging: true } }),
  ];
  const layers = {};
  for (const o of ORDERS) layers[o.layer] = (layers[o.layer] || 0) + 1;
  const pkg = {
    item: 'package-panel-dispatch-slip-registry-precondition',
    verdict: 'dispatch-slip-registry-precondition-awaiting-registration',
    appendReady: false, price: null, synthetic: true,
    applied: false, appendedToBody: false, panelLit: false,
    deployed: false, publicOpen: false, charging: false,
    registeredOnBus: false, executed: false, accepted: false,
    cardShown: false, announced: false, scriptWritten: false,
    registered: false,
    operator: 'liudi-s6', organ: 'membership+panel', ruling: null,
    upstream: { nodes: up.totals.nodes, edges: up.totals.edges,
      criticalPath: up.totals.criticalPath,
      grossReceipts: up.totals.grossReceipts,
      dedupReceipts: up.totals.dedupReceipts,
      receiptsInOrder: up.totals.receiptsInOrder,
      priceReceiptOutsideOrder: up.totals.priceReceiptOutsideOrder,
      fingerprint: up.fingerprint },
    orders: ORDERS, frontier: FRONTIER, scenarios,
    totals: { orders: ORDERS.length, layers, frontier: FRONTIER.length,
      cardOrders: ORDERS.filter((o) => o.card).length,
      uniqueSlipNos: new Set(ORDERS.map((o) => o.slipNo)).size,
      uniqueAntiDup: new Set(ORDERS.map((o) => o.antiDupCode)).size,
      uniqueFingerprints:
        new Set(ORDERS.map((o) => o.fingerprint)).size,
      fieldsPerSlip: 13, rulerCommander: ORDERS.length, rulerJames: 0 },
    fingerprint: sha(ORDERS.map((o) => o.fingerprint).join('|'))
      .slice(0, 12),
    trueRegistered: 0, dispatched: 0, receiptsOnFile: 0, closed: 0,
    readyCards: 0, blockedCards: 12,
    appendedDrafts: 0, litDrafts: 0, totalDrafts: 15,
    blockers: [
      { name: 'slip-spec-finalization', ruler: 'commander',
        detail: '78单登记规格逐单定版（13字段/防重代号/报告点口径）待裁' },
      { name: 'registration-landing-point', ruler: 'commander',
        detail: '登记回执格式与登记落点、逐单放行序待裁' },
      { name: 'receipts-on-file-zero', ruler: 'commander',
        detail: '指挥官36封入总序真回执在册0' },
      { name: 'price-and-collection', ruler: 'james',
        detail: 'price=null，价格1封 James 单独不挡追加不入总序' },
    ],
    pending_unique_total: null,
  };
  cached = pkg;
  return structuredClone(pkg);
}

export function validateRegistry(s) {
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
    'dispatch-slip-registry-precondition-awaiting-registration',
    'bad_verdict');
  bad(s.pending_unique_total === null, 'pending_total_not_null');
  const t = s.totals || {};
  bad(t.orders === 78 && t.frontier === 8 && t.cardOrders === 12 &&
    t.fieldsPerSlip === 13, 'shape');
  bad(t.layers?.pre === 4 && t.layers?.['script-registry'] === 12 &&
    t.layers?.['announce-registry'] === 12 &&
    t.layers?.construction === 48 && t.layers?.close === 2, 'layers');
  bad(t.uniqueSlipNos === 78 && t.uniqueAntiDup === 78 &&
    t.uniqueFingerprints === 78, 'unique');
  bad(t.rulerCommander === 78 && t.rulerJames === 0, 'rulers');
  bad(s.upstream?.nodes === 78 && s.upstream?.edges === 88 &&
    s.upstream?.criticalPath === 47 &&
    s.upstream?.grossReceipts === 52 &&
    s.upstream?.dedupReceipts === 37 &&
    s.upstream?.receiptsInOrder === 36 &&
    s.upstream?.priceReceiptOutsideOrder === 1, 'upstream');
  bad(s.trueRegistered === 0 && s.dispatched === 0 &&
    s.receiptsOnFile === 0 && s.closed === 0 &&
    s.appendedDrafts === 0 && s.litDrafts === 0 &&
    s.readyCards === 0 && s.blockedCards === 12, 'true_state');
  const scen = (id) => (s.scenarios || []).find((x) => x.id === id) || {};
  bad(scen('none-registered').readyCount === 0, 'scen_none');
  bad(scen('frontier-registered').readyCount === 8, 'scen_frontier');
  bad(scen('all-registered-no-completion').registeredCount === 78 &&
    scen('all-registered-no-completion').readyCount === 8 &&
    scen('all-registered-no-completion').dispatched === 0,
    'scen_all_no_completion');
  bad(scen('all-registered-all-completed').readyCount === 78 &&
    scen('all-registered-all-completed').closed === 0,
    'scen_all_completed');
  for (const id of ['duplicate-registration', 'shared-letter-ref',
    'unknown-step', 'anti-dup-mismatch', 'registrar-equals-ruler',
    'missing-operator', 'missing-evidence', 'bad-verify-format',
    'missing-letter-ref', 'conditional', 'credential-key',
    'price-field', 'dispatched-claim', 'appended-claim',
    'charging-claim']) {
    bad(scen(id).valid === false && scen(id).errors.length > 0,
      `scen_${id}`);
  }
  bad((s.scenarios || []).every((x) => x.executable === false &&
    x.dispatched === 0 && x.closed === 0 && x.price === null),
    'scenarios_flags');
  const fresh = buildRegistry();
  for (const k of ['orders', 'frontier', 'scenarios', 'totals',
    'upstream', 'fingerprint']) {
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
    '--announce', '--dispatch', '--close'].includes(a))) {
    console.error('refused: dispatch slip registry precondition only');
    process.exit(2);
  }
  const s = buildRegistry();
  const v = validateRegistry(s);
  console.log(JSON.stringify({ ok: v.ok, errors: v.errors,
    verdict: s.verdict, totals: s.totals,
    fingerprint: s.fingerprint, price: null }, null, 1));
  if (args.includes('--write')) {
    writeFileSync(new URL(
      'package-panel-dispatch-slip-registry-precondition-' +
      'status-2026-12-23.json', dir),
      JSON.stringify(s, null, 1) + '\n');
    writeFileSync(new URL(
      'package-panel-dispatch-slip-registry-precondition-' +
      'page-2026-12-23.md', dir),
      '# 套餐派单登记前置包（一页，未发送）\n\n' +
      `- 派单登记规格${s.totals.orders}单（前置4+脚本登记12+句式` +
      `登记12+施工48+关闭核2）、真前沿${s.totals.frontier}步、` +
      `卡单${s.totals.cardOrders}、逐单${s.totals.fieldsPerSlip}字段\n` +
      '- 真状态：真登记0、真派发0、真回执0、已追加0/15、' +
      '已点亮0/15，price=null\n' +
      '- 判定 dispatch-slip-registry-precondition-awaiting-' +
      'registration，登记册齐≠已登记≠已派发≠已追加≠可收费；' +
      '价格升 James。\n');
  }
  process.exit(v.ok ? 0 : 1);
}
