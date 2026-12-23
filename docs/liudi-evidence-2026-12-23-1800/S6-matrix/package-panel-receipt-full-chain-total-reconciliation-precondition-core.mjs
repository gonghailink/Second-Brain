// 套餐回执全链总对账前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入十层 specs——投递delivery/到场arrival/
//        确认confirmation/回送return/归档archive/查询query/
//        导出export/导入import/审计audit/留存retention，
//        每层36封（脚本登记12+句式登记12+裁定7+点亮5，
//        裁席全commander，价格1封 James 全链外单独）；
//        四档正本 PACKAGE_FOUR_TIERS.md 经 tierChecks 回读
//        核对（CMD20261223061，旧三档作废）；对账仅
//        SIM-ONLY（真派发0真回执0真对账0）；price=null；
//        不复制各层判定不改上游本体，总对账只判十层
//        逐封对版与钉链不断，不计入不销账不解锁
//  输出：十层共360份规格逐封对版（seq/step/kind/layer/
//        ruler五字段跨层一致、每层指纹36唯一、指纹钉链
//        逐封对版）；对账席分级提案：登记席 liudi-s6 与
//        指挥官全量、James只汇总明细挡、公开/未知挡；
//        用途必填、限速10次提案、夜里/离线挂队、
//        reconcileRef异参复用挡重复幂等；四档口径核对
//        同留存包，旧三档宣称整拒；总对账闸
//        receiptFullChainReconcileGate() 十二闸提案；判定
//        receipt-full-chain-total-reconciliation-precondition-
//        awaiting-reconciliations
//  字段：layers[]；specs[]；tiers[]；tierChecks[]；
//        scenarios[]；totals；trueDispatched=0；
//        receiptsOnFile=0；reconciledCount=0；counted=0；
//        closed=0；nextBatchUnlocked=0；appendedDrafts=0/15；
//        litDrafts=0/15；pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted=false
//  错误态：reconcile_missing_field:*/reconciler_blocked:*/
//        reconcile_detail_blocked:*/reconcile_layer_missing:*/
//        reconcile_layer_count_mismatch:*/
//        reconcile_field_drift:*/reconcile_pin_broken:*/
//        reconcile_fingerprint_duplicate:*/
//        reconcile_unknown_layer:*/reconcile_purpose_missing/
//        reconcile_rate_over_cap/reconcile_ref_reused/
//        reconcile_extra_field:*/tier_unknown:*/
//        tier_calibre_mismatch:*/closed_claim/appended_claim/
//        next_batch_unlock_claim/charging_claim/
//        executable_claim/credential_key:*/price_field
//  验收数：verify-package-panel-receipt-full-chain-total-
//        reconciliation-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不放行不派发不预告不弹卡
//       不追加本体不点亮不部署不公开不收费不删除不自销账；
//       总对账齐≠已计入≠已追加≠已点亮≠已销账≠下批解锁≠
//       可收费；对版口径/对账席分级/限速待指挥官裁；
//       价格1封 James 单独，price=null，军师API不外卖。
// 真缺口：十层逐层包各判本层流转——十层拼全链时逐封是否
// 同一封（seq/step/kind/layer/ruler）、每层指纹是否36唯一、
// 指纹钉链（投递钉确认/确认钉到场/回送钉投递/归档钉回送/
// 查询钉归档/导出钉查询/导入钉导出+查询/审计钉导入+查询/
// 留存钉审计）断没断、任一层漂移怎样整拒、总对账齐是否
// 等于已销账，此前无一处实算；同名件施工前文件0、开关账
// 「套餐回执全链总对账」命中0。本包真调用十层 specs()
// 聚合对账，不复制各层判定、不改上游本体。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { deliverySpecs } from './package-panel-receipt-delivery-precondition-core.mjs';
import { arrivalSpecs } from './package-panel-receipt-arrival-precondition-core.mjs';
import { confirmationSpecs } from './package-panel-receipt-confirmation-precondition-core.mjs';
import { returnSpecs } from './package-panel-receipt-return-precondition-core.mjs';
import { archiveSpecs } from './package-panel-receipt-archive-precondition-core.mjs';
import { querySpecs } from './package-panel-receipt-query-precondition-core.mjs';
import { exportSpecs } from './package-panel-receipt-export-precondition-core.mjs';
import { importSpecs } from './package-panel-receipt-import-precondition-core.mjs';
import { auditSpecs, TIERS, tierChecks } from './package-panel-receipt-audit-precondition-core.mjs';
import { retentionSpecs } from './package-panel-receipt-retention-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey',
  'api_key', 'credential', 'privateKey', 'accessKey'];
export const RECONCILE_FIELDS = ['reconciler', 'purpose',
  'reconcileRef', 'scanCount', 'night', 'offline', 'scope',
  'layerSpecs', 'tierClaim'];
export const RECONCILE_RATE_CAP = 10; // 提案:同席限速10次
export const MATCH_FIELDS = ['seq', 'step', 'kind', 'layer', 'ruler'];
// 指纹钉链: [本层, 钉字段, 目标层]
export const PIN_EDGES = [
  ['delivery', 'confirmationFingerprint', 'confirmation'],
  ['confirmation', 'arrivalFingerprint', 'arrival'],
  ['return', 'deliveryFingerprint', 'delivery'],
  ['archive', 'returnFingerprint', 'return'],
  ['query', 'archiveFingerprint', 'archive'],
  ['export', 'queryFingerprint', 'query'],
  ['import', 'exportFingerprint', 'export'],
  ['import', 'queryFingerprint', 'query'],
  ['audit', 'importFingerprint', 'import'],
  ['audit', 'queryFingerprint', 'query'],
  ['retention', 'auditFingerprint', 'audit'],
];
export { TIERS, tierChecks };

export function layerSpecs() {
  return {
    delivery: deliverySpecs(), arrival: arrivalSpecs(),
    confirmation: confirmationSpecs(), return: returnSpecs(),
    archive: archiveSpecs(), query: querySpecs(),
    export: exportSpecs(), import: importSpecs(),
    audit: auditSpecs(), retention: retentionSpecs(),
  };
}
export const LAYER_NAMES = Object.keys(layerSpecs());

export function reconcileLayers(layers) {
  const errors = [];
  let checks = 0;
  const names = Object.keys(layers || {});
  for (const n of names) {
    if (!LAYER_NAMES.includes(n)) errors.push(`reconcile_unknown_layer:${n}`);
  }
  for (const n of LAYER_NAMES) {
    if (!Array.isArray(layers?.[n])) {
      errors.push(`reconcile_layer_missing:${n}`); continue;
    }
    if (layers[n].length !== 36) {
      errors.push(`reconcile_layer_count_mismatch:${n}:${layers[n].length}`);
    }
    const fps = layers[n].map((r) => r.fingerprint);
    if (new Set(fps).size !== fps.length) {
      errors.push(`reconcile_fingerprint_duplicate:${n}`);
    }
    checks += fps.length;
  }
  const base = layers?.delivery || [];
  let matched = 0;
  for (let i = 0; i < 36; i++) {
    let ok = !!base[i];
    for (const n of LAYER_NAMES.slice(1)) {
      const r = layers?.[n]?.[i];
      for (const f of MATCH_FIELDS) {
        checks++;
        if (!r || r[f] !== base[i]?.[f]) {
          ok = false;
          errors.push(`reconcile_field_drift:${n}:${f}:${i + 1}`);
        }
      }
    }
    if (ok) matched++;
  }
  let pinChecks = 0;
  for (const [from, field, to] of PIN_EDGES) {
    for (let i = 0; i < 36; i++) {
      pinChecks++; checks++;
      if (layers?.[from]?.[i]?.[field] !== layers?.[to]?.[i]?.fingerprint) {
        errors.push(`reconcile_pin_broken:${from}.${field}->${to}:${i + 1}`);
      }
    }
  }
  const uniq = [...new Set(errors)];
  return { reconciled: uniq.length === 0 && matched === 36,
    matched, checks, pinChecks, errorCount: uniq.length,
    errors: uniq.slice(0, 20) };
}

const seenRefs = new Map();
export function receiptFullChainReconcileGate(rawInput = {}) {
  const input = rawInput || {};
  const errors = [];
  for (const k of Object.keys(input)) {
    if (FORBIDDEN_KEYS.includes(k)) errors.push(`credential_key:${k}`);
    else if (k === 'price') errors.push('price_field');
    else if (['closed', 'accepted'].includes(k) && input[k]) errors.push('closed_claim');
    else if (k === 'appended' && input[k]) errors.push('appended_claim');
    else if (k === 'nextBatchUnlocked' && input[k]) errors.push('next_batch_unlock_claim');
    else if (k === 'charging' && input[k]) errors.push('charging_claim');
    else if (k === 'executable' && input[k]) errors.push('executable_claim');
    else if (!RECONCILE_FIELDS.includes(k) &&
      !['closed', 'accepted', 'appended', 'nextBatchUnlocked',
        'charging', 'executable'].includes(k)) {
      errors.push(`reconcile_extra_field:${k}`);
    }
  }
  for (const f of ['reconciler', 'purpose', 'reconcileRef']) {
    if (input[f] === undefined || input[f] === null || input[f] === '') {
      errors.push(f === 'purpose' ? 'reconcile_purpose_missing'
        : `reconcile_missing_field:${f}`);
    }
  }
  const scope = input.scope || 'full';
  if (!['liudi-s6', 'commander', 'james'].includes(input.reconciler)) {
    errors.push(`reconciler_blocked:${input.reconciler}`);
  } else if (input.reconciler === 'james' && scope !== 'summary') {
    errors.push('reconcile_detail_blocked:james');
  }
  if ((input.scanCount ?? 1) > RECONCILE_RATE_CAP) {
    errors.push('reconcile_rate_over_cap');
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
    }
  }
  const layers = input.layerSpecs || layerSpecs();
  const rec = reconcileLayers(layers);
  errors.push(...rec.errors);
  const queued = (input.night || input.offline) && errors.length === 0 ? 1 : 0;
  let duplicate = 0;
  const refKey = input.reconcileRef;
  const sig = sha(JSON.stringify([input.reconciler, input.purpose,
    scope, rec.matched, rec.checks]));
  if (refKey && errors.length === 0 && !queued) {
    if (seenRefs.has(refKey)) {
      if (seenRefs.get(refKey) === sig) duplicate = 1;
      else errors.push('reconcile_ref_reused');
    } else seenRefs.set(refKey, sig);
  }
  const valid = errors.length === 0;
  return { valid, queued, duplicate,
    reconciled: valid && !queued ? rec.reconciled : false,
    matched: valid && !queued ? rec.matched : 0,
    checks: rec.checks, pinChecks: rec.pinChecks,
    counted: 0, closed: 0, nextBatchUnlocked: 0,
    executable: false, errors: [...new Set(errors)] };
}

function cloneLayers() { return structuredClone(layerSpecs()); }
function scenarios() {
  const base = { reconciler: 'liudi-s6', purpose: 'sim-reconcile',
    scope: 'full' };
  const run = (id, input) => ({ id,
    ...receiptFullChainReconcileGate({ ...base,
      reconcileRef: `SIM-REC-${id}`, ...input }) });
  const out = [];
  out.push(run('full-reconciled', {}));
  out.push(run('commander-full', { reconciler: 'commander' }));
  out.push(run('james-summary', { reconciler: 'james', scope: 'summary' }));
  out.push(run('james-detail-blocked', { reconciler: 'james' }));
  out.push(run('public-blocked', { reconciler: 'public' }));
  out.push(run('unknown-seat', { reconciler: 'nobody' }));
  out.push(run('purpose-missing', { purpose: '' }));
  out.push(run('rate-boundary', { scanCount: 10 }));
  out.push(run('rate-over', { scanCount: 11 }));
  out.push(run('night-queued', { night: true }));
  out.push(run('offline-queued', { offline: true }));
  let L = cloneLayers(); delete L.retention;
  out.push(run('missing-layer', { layerSpecs: L }));
  L = cloneLayers(); L.audit = L.audit.slice(0, 35);
  out.push(run('short-layer', { layerSpecs: L }));
  L = cloneLayers(); L.query[0] = { ...L.query[0], kind: 'ruling' };
  out.push(run('kind-drift', { layerSpecs: L }));
  L = cloneLayers(); L.archive[3] = { ...L.archive[3], ruler: 'james' };
  out.push(run('ruler-drift', { layerSpecs: L }));
  L = cloneLayers(); L.export[1] = { ...L.export[1], step: 'x:y' };
  out.push(run('step-drift', { layerSpecs: L }));
  L = cloneLayers();
  L.retention[0] = { ...L.retention[0], auditFingerprint: 'deadbeef0000' };
  out.push(run('pin-broken', { layerSpecs: L }));
  L = cloneLayers();
  L.import[2] = { ...L.import[2], fingerprint: L.import[1].fingerprint };
  out.push(run('fingerprint-duplicate', { layerSpecs: L }));
  L = cloneLayers(); L.extra = L.delivery;
  out.push(run('unknown-layer', { layerSpecs: L }));
  out.push(run('tier-mid-ok', { tierClaim:
    { tier: 'mid', capacity: '1G', devices: 5, groups: 1 } }));
  out.push(run('tier-old-three-blocked', { tierClaim:
    { tier: 'mid', devices: 10 } }));
  out.push(run('tier-unknown', { tierClaim: { tier: 'vip' } }));
  out.push(run('closed-claim', { closed: true }));
  out.push(run('charging-claim', { charging: true }));
  out.push(run('credential-key', { token: 'x' }));
  out.push(run('price-field', { price: 1 }));
  // duplicate + ref reuse
  const dupInput = { ...base, reconcileRef: 'SIM-REC-DUP' };
  receiptFullChainReconcileGate(dupInput);
  out.push({ id: 'duplicate-idempotent',
    ...receiptFullChainReconcileGate(dupInput) });
  out.push({ id: 'ref-reused',
    ...receiptFullChainReconcileGate({ ...dupInput, purpose: 'other' }) });
  return out;
}

let cached = null;
export function buildReceiptFullChainTotalReconciliation() {
  if (cached) return structuredClone(cached);
  const layers = layerSpecs();
  const rec = reconcileLayers(layers);
  const specs = layers.delivery.map((r, i) => ({
    seq: r.seq, step: r.step, kind: r.kind, layer: r.layer,
    ruler: r.ruler,
    layerFingerprints: Object.fromEntries(LAYER_NAMES.map(
      (n) => [n, layers[n][i].fingerprint])),
    fingerprint: sha(JSON.stringify(LAYER_NAMES.map(
      (n) => layers[n][i].fingerprint))).slice(0, 12),
  }));
  const tc = tierChecks();
  const pkg = {
    verdict: 'receipt-full-chain-total-reconciliation-precondition-awaiting-reconciliations',
    operator: 'liudi-s6', organ: 'membership+panel',
    layers: LAYER_NAMES.map((n) => ({ name: n, specs: layers[n].length,
      uniqueFingerprints: new Set(layers[n].map((r) => r.fingerprint)).size })),
    pinEdges: PIN_EDGES.map(([from, field, to]) => ({ from, field, to })),
    specs, tiers: TIERS, tierChecks: tc,
    scenarios: scenarios(),
    totals: { orders: 78, expectedReceipts: 36, zeroExpectedOrders: 42,
      layers: 10, layerSpecs: 360, matched: rec.matched,
      checks: rec.checks, pinEdges: PIN_EDGES.length,
      pinChecks: rec.pinChecks, reconcileFields: RECONCILE_FIELDS.length,
      matchFields: MATCH_FIELDS.length, rateCap: RECONCILE_RATE_CAP,
      tiers: 4, tierChecks: tc.length,
      tierChecksFound: tc.filter((x) => x.found).length },
    fingerprint: sha(JSON.stringify(specs.map((s) => s.fingerprint))).slice(0, 12),
    trueDispatched: 0, receiptsOnFile: 0, reconciledCount: 0,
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

export function validateReceiptFullChainTotalReconciliation(s) {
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
  bad(s.totals?.layers === 10 && s.totals?.layerSpecs === 360 &&
    s.totals?.matched === 36 && s.totals?.expectedReceipts === 36 &&
    s.totals?.tiers === 4 &&
    s.totals?.tierChecksFound === s.totals?.tierChecks, 'totals');
  bad(s.specs?.length === 36 &&
    new Set(s.specs.map((x) => x.fingerprint)).size === 36, 'specs');
  bad(s.layers?.every((l) => l.specs === 36 &&
    l.uniqueFingerprints === 36), 'layers');
  bad(s.tiers?.[2]?.devices === 5 && s.tiers?.[2]?.capacity === '1G' &&
    s.tiers?.[3]?.groups === 10 && s.tiers?.[1]?.capacity === '300M',
    'tiers');
  bad(s.trueDispatched === 0 && s.receiptsOnFile === 0 &&
    s.reconciledCount === 0 && s.counted === 0 && s.closed === 0 &&
    s.nextBatchUnlocked === 0, 'true_state');
  bad(s.appendedDrafts === 0 && s.litDrafts === 0 &&
    s.totalDrafts === 15, 'drafts');
  bad(s.pending_unique_total === null && s.ruling === null, 'nulls');
  return { ok: errors.length === 0, errors };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = process.argv[2];
  if (['--dispatch', '--register', '--append', '--close',
    '--reconcile'].includes(arg)) {
    console.error('拒绝：只读本地前置闸，不派发不登记不追加不对账不销账');
    process.exit(2);
  }
  const pkg = buildReceiptFullChainTotalReconciliation();
  if (arg === '--write') {
    writeFileSync(new URL('package-panel-receipt-full-chain-total-' +
      'reconciliation-precondition-status-2026-12-23.json', dir),
      JSON.stringify(pkg, null, 2));
  }
  console.log(JSON.stringify({ verdict: pkg.verdict, totals: pkg.totals,
    fingerprint: pkg.fingerprint, counted: pkg.counted,
    closed: pkg.closed, price: pkg.price,
    scenarios: pkg.scenarios.map((s) => [s.id, s.valid, s.reconciled,
      s.matched, s.queued, s.duplicate, s.errors]) }, null, 2));
}
