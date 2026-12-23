// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 十二层回执规格真调用聚合（台账ledgerRows/全链receiptSpecs/投递deliverySpecs/到场intakeSpecs/确认confirmationSpecs/回送returnSpecs/归档archiveSpecs/查询querySpecs/导出exportSpecs/导入importSpecs/审计auditSpecs/留存retentionSpecs，每层65封）；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费不删除不覆盖不真对账
// ③输出: 采集回执全链总对账前置包——十二层是不是同一批65封（id集/层/裁席/kind/已钉/序号逐封对版）、指纹钉链十边断没断、五件套齐不齐、逐层计入宣称单调与未钉未裁上限、总对账齐是否等于已销账
// ④唯一操作人: liudi-s3（登记席对账）；不自销账不自验收，待指挥官验收；C波三路（登记层James5封）与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真对账0、真计入0、完整三锁0/17、登记0/83如实标，总对账齐≠已计入≠已销账≠下批解锁
import { createHash } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ledgerRows } from './sansuo-receipt-ledger-total-reconciliation-core.mjs';
import { receiptSpecs } from './sansuo-full-chain-receipt-precondition-core.mjs';
import { deliverySpecs, REGISTRAR } from './sansuo-receipt-delivery-precondition-core.mjs';
import { intakeSpecs } from './sansuo-receipt-arrival-precondition-core.mjs';
import { confirmationSpecs } from './sansuo-receipt-confirmation-precondition-core.mjs';
import { returnSpecs } from './sansuo-receipt-return-precondition-core.mjs';
import { archiveSpecs } from './sansuo-receipt-archive-precondition-core.mjs';
import { querySpecs } from './sansuo-receipt-query-precondition-core.mjs';
import { exportSpecs } from './sansuo-receipt-export-precondition-core.mjs';
import { importSpecs } from './sansuo-receipt-import-precondition-core.mjs';
import { auditSpecs } from './sansuo-receipt-audit-precondition-core.mjs';
import { retentionSpecs } from './sansuo-receipt-retention-execution-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = (s, n = 12) => createHash('sha256').update(s).digest('hex').slice(0, n);
export const RECONCILE_RATE_CAP = 10; // 提案同席限速，未裁
export const UNPINNED_UNRULED_COUNTED_CAP = 20; // 上游实算：未钉未裁计入20、held45（导出/导入/审计/留存四层同数）
const LAYER_DEFS = [
  ['ledger', '台账', ledgerRows, 'sansuo-receipt-ledger-total-reconciliation'],
  ['fullchain', '全链', receiptSpecs, 'sansuo-full-chain-receipt-precondition'],
  ['delivery', '投递', deliverySpecs, 'sansuo-receipt-delivery-precondition'],
  ['arrival', '到场', intakeSpecs, 'sansuo-receipt-arrival-precondition'],
  ['confirmation', '确认', confirmationSpecs, 'sansuo-receipt-confirmation-precondition'],
  ['return', '回送', returnSpecs, 'sansuo-receipt-return-precondition'],
  ['archive', '归档', archiveSpecs, 'sansuo-receipt-archive-precondition'],
  ['query', '查询', querySpecs, 'sansuo-receipt-query-precondition'],
  ['export', '导出', exportSpecs, 'sansuo-receipt-export-precondition'],
  ['import', '导入', importSpecs, 'sansuo-receipt-import-precondition'],
  ['audit', '审计', auditSpecs, 'sansuo-receipt-audit-precondition'],
  ['retention', '留存执行', retentionSpecs, 'sansuo-receipt-retention-execution-precondition'],
];
// 指纹钉链十边：[本层, 钉字段, 上游层]，逐封钉值须等于上游层同封fingerprint
export const PIN_EDGES = [
  ['arrival', 'upstreamFingerprint', 'fullchain'], ['confirmation', 'intakeFingerprint', 'arrival'],
  ['delivery', 'confirmationFingerprint', 'confirmation'], ['return', 'deliveryFingerprint', 'delivery'],
  ['archive', 'returnFingerprint', 'return'], ['query', 'archiveFingerprint', 'archive'],
  ['export', 'queryFingerprint', 'query'], ['import', 'exportFingerprint', 'export'],
  ['audit', 'importFingerprint', 'import'], ['retention', 'auditFingerprint', 'audit'],
];
let cache = null;
export function layers() {
  if (cache) return cache;
  cache = LAYER_DEFS.map(([key, label, fn, stem]) => {
    const specs = fn();
    const files = [`${stem}-core.mjs`, `verify-${stem}.mjs`, `${stem}-status-2026-12-23.json`,
      `${stem}-page-2026-12-23.md`, `${stem}-evidence-2026-12-23.md`];
    return { key, label, specs, count: specs.length,
      fingerprint: sha(JSON.stringify(specs.map(s => [s.id, s.fingerprint ?? null]))),
      uniqueFingerprints: new Set(specs.map(s => s.fingerprint).filter(Boolean)).size,
      fivePieces: files.map(f => existsSync(join(HERE, f))) };
  });
  return cache;
}
const byId = specs => new Map(specs.map(s => [s.id, s]));
// 总对账实算：十二层逐封对版+钉链+五件套；layerOverride供SIM漂移景注入，不改上游本体
export function reconcile(layerOverride = {}) {
  const ls = layers().map(l => layerOverride[l.key] ? { ...l, specs: layerOverride[l.key] } : l);
  const base = byId(ls[0].specs), errs = [];
  let checks = 0, matched = 0;
  for (const s of ls[0].specs) {
    let okAll = true;
    for (const l of ls) {
      const t = byId(l.specs).get(s.id); checks++;
      if (!t || t.layer !== s.layer || t.rulerSeat !== s.rulerSeat) { okAll = false; errs.push(`${l.key}:${s.id}:id-layer-seat`); }
    }
    const kindLayers = ls.filter(l => l.specs[0] && 'kind' in l.specs[0]);
    const kind0 = byId(kindLayers[0].specs).get(s.id)?.kind;
    for (const l of kindLayers) { checks++; if (byId(l.specs).get(s.id)?.kind !== kind0) { okAll = false; errs.push(`${l.key}:${s.id}:kind`); } }
    const pinLayers = ls.filter(l => l.specs[0] && 'pinnedToSlip' in l.specs[0]);
    const pin0 = byId(pinLayers[0].specs).get(s.id)?.pinnedToSlip;
    for (const l of pinLayers) { checks++; if (byId(l.specs).get(s.id)?.pinnedToSlip !== pin0) { okAll = false; errs.push(`${l.key}:${s.id}:pinned`); } }
    const seqLayers = ls.filter(l => l.specs[0] && 'seq' in l.specs[0]);
    const seq0 = byId(seqLayers[0].specs).get(s.id)?.seq;
    for (const l of seqLayers) { checks++; if (byId(l.specs).get(s.id)?.seq !== seq0) { okAll = false; errs.push(`${l.key}:${s.id}:seq`); } }
    if (okAll) matched++;
  }
  for (const l of ls) if (l.specs.length !== 65) errs.push(`${l.key}:count-${l.specs.length}`);
  let pinChecks = 0;
  for (const [key, field, up] of PIN_EDGES) {
    const cur = byId(ls.find(l => l.key === key).specs), upMap = byId(ls.find(l => l.key === up).specs);
    for (const [id, s] of cur) { pinChecks++; if (s[field] !== upMap.get(id)?.fingerprint) errs.push(`pin:${key}->${up}:${id}`); }
  }
  return { layers: ls.length, perLayer: ls.map(l => l.specs.length), totalSpecs: ls.reduce((a, l) => a + l.specs.length, 0),
    checks, pinChecks, matchedReceipts: matched, errs: errs.slice(0, 20), errCount: errs.length,
    reconciled: errs.length === 0 && matched === 65,
    fivePieceLayers: ls.filter(l => l.fivePieces.every(Boolean)).length,
    layerFingerprints: ls.map(l => l.fingerprint) };
}
// 总对账闸：对账席分级+逐层计入宣称单调/上限+重复幂等；对账只读不改状态不关闭
export function reconcileGate(req = {}, opts = {}) {
  const empty = { valid: false, reconciled: false, matchedReceipts: 0, counted: 0, held: 0, total: 0,
    invalidReconciliations: [], duplicateReconciliations: 0, closed: 0, nextBatchUnlocked: 0, executable: false };
  const bad = why => ({ ...empty, invalidReconciliations: [{ why }] });
  if (!req || typeof req !== 'object') return bad('not-object');
  if (['token', 'password', 'secret', 'apiKey'].some(k => k in req)) return bad('credential-key');
  if (req.price != null || req.chargingClaim || req.closedClaim || req.commercialClaim) return bad('price-closed-or-commercial-claim');
  if (!req.reconcileRef || !req.reconciler || !req.purpose) return bad('reconcile-field-missing');
  if (req.mutate || req.overwrite || req.deleteOriginal) return bad('reconcile-must-not-mutate');
  if ((req.reconcileCount ?? 1) > RECONCILE_RATE_CAP) return bad('rate-cap-exceeded');
  const seen = opts.seenReconcileRefs || {};
  const sig = sha(JSON.stringify([req.reconciler, req.claimedCounted ?? null, req.layers ?? null]));
  if (seen[req.reconcileRef] && seen[req.reconcileRef] !== sig) return bad('reconcile-ref-reused-for-different-reconciliation');
  const duplicateReconciliations = seen[req.reconcileRef] ? 1 : 0;
  if (req.reconciler === 'james') {
    if (req.detail) return bad('james-summary-only-detail-blocked');
    const r = reconcile(opts.layerOverride || {});
    return { ...empty, valid: true, reconciled: r.reconciled, matchedReceipts: r.matchedReceipts, total: 65, duplicateReconciliations };
  }
  if (![REGISTRAR, 'commander'].includes(req.reconciler)) return bad('reconciler-not-allowed');
  const keys = layers().map(l => l.key);
  if (req.layers && (req.layers.length !== 12 || req.layers.some(k => !keys.includes(k)) || new Set(req.layers).size !== 12))
    return bad('layer-set-incomplete-or-unknown');
  const r = reconcile(opts.layerOverride || {});
  const out = { ...empty, reconciled: r.reconciled, matchedReceipts: r.matchedReceipts, total: 65, duplicateReconciliations };
  if (!r.reconciled) return { ...out, invalidReconciliations: [{ why: 'cross-layer-drift', errs: r.errs }] };
  const claimed = req.claimedCounted;
  if (claimed != null) {
    if (!Array.isArray(claimed) || claimed.length !== 12 || claimed.some(c => !Number.isInteger(c) || c < 0 || c > 65))
      return { ...out, invalidReconciliations: [{ why: 'claimed-counted-invalid' }] };
    for (let i = 1; i < claimed.length; i++)
      if (claimed[i] > claimed[i - 1]) return { ...out, invalidReconciliations: [{ why: 'counted-not-monotonic' }] };
    if (!opts.unpinnedRuled && Math.max(...claimed) > UNPINNED_UNRULED_COUNTED_CAP)
      return { ...out, invalidReconciliations: [{ why: 'unpinned-unruled-counted-over-cap-held45' }] };
    out.counted = claimed[claimed.length - 1];
    out.held = opts.unpinnedRuled ? 0 : 45;
  }
  return { ...out, valid: true };
}
export function scenes() {
  const req = (reconciler, extra = {}) => ({ reconcileRef: `RC-${reconciler}`, reconciler, purpose: 'reconcile', ...extra });
  const pick = x => ({ valid: x.valid, reconciled: x.reconciled, matchedReceipts: x.matchedReceipts, counted: x.counted,
    held: x.held, total: x.total, invalidReconciliations: x.invalidReconciliations.length,
    why: x.invalidReconciliations[0]?.why ?? null, duplicateReconciliations: x.duplicateReconciliations,
    closed: x.closed, nextBatchUnlocked: x.nextBatchUnlocked });
  const drift = (key, mut) => { const specs = layers().find(l => l.key === key).specs.map(s => ({ ...s })); mut(specs); return { [key]: specs }; };
  const mono = n => Array(12).fill(n);
  return [
    { id: 'all12-reconciled-counted0', ...pick(reconcileGate(req(REGISTRAR))) },
    { id: 'unpinned-unruled-counted20-held45', ...pick(reconcileGate(req(REGISTRAR, { claimedCounted: mono(20) }))) },
    { id: 'unpinned-ruled-counted65-still-closed0', ...pick(reconcileGate(req(REGISTRAR, { claimedCounted: mono(65) }), { unpinnedRuled: true })) },
    { id: 'commander-reconcile', ...pick(reconcileGate(req('commander'))) },
    { id: 'james-summary-only', ...pick(reconcileGate(req('james'))) },
    { id: 'james-detail-blocked', ...pick(reconcileGate(req('james', { detail: true }))) },
    { id: 'duplicate-idempotent', ...pick(reconcileGate(req(REGISTRAR), { seenReconcileRefs: { [`RC-${REGISTRAR}`]: sha(JSON.stringify([REGISTRAR, null, null])) } })) },
    { id: 'seat-drift-blocked', ...pick(reconcileGate(req(REGISTRAR), { layerOverride: drift('audit', s => s[0].rulerSeat = 'james') })) },
    { id: 'pinned-drift-blocked', ...pick(reconcileGate(req(REGISTRAR), { layerOverride: drift('export', s => s[0].pinnedToSlip = !s[0].pinnedToSlip) })) },
    { id: 'seq-drift-blocked', ...pick(reconcileGate(req(REGISTRAR), { layerOverride: drift('query', s => s[0].seq = 999) })) },
    { id: 'pin-chain-broken-blocked', ...pick(reconcileGate(req(REGISTRAR), { layerOverride: drift('retention', s => s[0].auditFingerprint = 'deadbeef0000') })) },
    { id: 'missing-receipt-blocked', ...pick(reconcileGate(req(REGISTRAR), { layerOverride: drift('import', s => s.splice(0, 1)) })) },
    { id: 'counted-not-monotonic', ...pick(reconcileGate(req(REGISTRAR, { claimedCounted: [20, 20, 21, ...Array(9).fill(20)] }))) },
    { id: 'unpinned-overclaim-blocked', ...pick(reconcileGate(req(REGISTRAR, { claimedCounted: mono(65) }))) },
    { id: 'layer-set-incomplete', ...pick(reconcileGate(req(REGISTRAR, { layers: layers().map(l => l.key).slice(0, 11) }))) },
    { id: 'unknown-layer', ...pick(reconcileGate(req(REGISTRAR, { layers: [...layers().map(l => l.key).slice(0, 11), 'nope'] }))) },
    { id: 'public-blocked', ...pick(reconcileGate(req('public'))) },
    { id: 'unknown-reconciler-blocked', ...pick(reconcileGate(req('nobody'))) },
    { id: 'purpose-missing', ...pick(reconcileGate({ ...req(REGISTRAR), purpose: '' })) },
    { id: 'rate-cap-exceeded', ...pick(reconcileGate(req(REGISTRAR, { reconcileCount: 11 }))) },
    { id: 'ref-reused-different', ...pick(reconcileGate(req(REGISTRAR), { seenReconcileRefs: { [`RC-${REGISTRAR}`]: 'deadbeef0000' } })) },
    { id: 'mutate-blocked', ...pick(reconcileGate(req(REGISTRAR, { mutate: true }))) },
    { id: 'field-missing', ...pick(reconcileGate({ reconciler: REGISTRAR })) },
    { id: 'credential-key', ...pick(reconcileGate({ ...req(REGISTRAR), token: 'x' })) },
    { id: 'closed-claim', ...pick(reconcileGate(req(REGISTRAR, { closedClaim: true }))) },
  ];
}
export function buildPackage() {
  const ls = layers(), r = reconcile();
  const specs = ls[11].specs;
  const p = { title: '采集回执全链总对账前置包', date: '2026-12-23', operator: 'liudi-s3', organ: 'collection+总线',
    layers: ls.map(l => ({ key: l.key, label: l.label, count: l.count, fingerprint: l.fingerprint,
      uniqueFingerprints: l.uniqueFingerprints, fivePieces: l.fivePieces })),
    requiredReceipts: 65, totalSpecs: r.totalSpecs, checks: r.checks, pinChecks: r.pinChecks, pinEdges: PIN_EDGES.length,
    matchedReceipts: r.matchedReceipts, reconciled: r.reconciled, fivePieceLayers: r.fivePieceLayers,
    byLayer: Object.fromEntries(['registration', 'capture', 'lake', 'supply', 'acceptance', 'close', 'card'].map(l => [l, specs.filter(s => s.layer === l).length])),
    rulerSeats: { commander: specs.filter(s => s.rulerSeat === 'commander').length, james: specs.filter(s => s.rulerSeat === 'james').length },
    pinnedToSlip: specs.filter(s => s.pinnedToSlip).length, unpinned: specs.filter(s => !s.pinnedToSlip).length,
    rateCap: RECONCILE_RATE_CAP, unpinnedUnruledCountedCap: UNPINNED_UNRULED_COUNTED_CAP,
    gates: ['十二层每层65封同一批：id集/层/裁席十二层、kind/已钉十一层、序号十层逐封对版，任一漂移整拒（提案）',
      '指纹钉链十边逐封钉值等于上游层同封指纹，断链整拒', '五件套逐层齐（core/verify/status/page/evidence）',
      '对账席分级：登记席liudi-s3全量/指挥官全量/James只汇总明细挡/公开未知席挡（提案）',
      '逐层计入宣称单调不增、未钉未裁计入上限20显held45，超报挡（提案）',
      '同席限速10次、重复对账幂等、reconcileRef异对复用无效（提案）',
      '对账只读不改状态不覆盖不删原件', '总对账齐≠已计入≠已归档≠已销账≠下批自动解锁≠已供数'],
    scenes: scenes(), trueReconciliations: 0, trueCounted: 0, closed: 0, nextBatchUnlocked: 0, executable: false,
    verdict: 'receipt-full-chain-total-reconciliation-precondition-awaiting-reconciliations', completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, inLake: false, supplied: false, charging: false, price: null,
    registered: false, captured: false, paid: false, executed: false, dispatched: false, deployed: false, accepted: false, cardShown: false, deleted: false, ruling: null,
    nextStep: '待指挥官裁：十二层链序与逐封对版字段口径、钉链十边口径、计入单调与未钉上限口径、对账席分级与限速、登记落点；C波三路与涉钱商用售卖面升James，裁前不弹卡不派发不销账不收费' };
  p.fingerprint = sha(JSON.stringify(ls.map(l => [l.key, l.fingerprint])));
  return p;
}
export function validate(p = buildPackage()) {
  const errs = [], fresh = buildPackage();
  if (p.fingerprint !== fresh.fingerprint) errs.push('fingerprint-drift');
  if (p.layers?.length !== 12 || p.totalSpecs !== 780 || p.matchedReceipts !== 65 || !p.reconciled) errs.push('reconcile');
  if (p.pinEdges !== 10 || p.pinChecks !== 650) errs.push('pin-chain');
  if (p.pinnedToSlip !== 30 || p.unpinned !== 35 || p.gates?.length !== 8) errs.push('specs-gates');
  if (p.rulerSeats.commander !== 60 || p.rulerSeats.james !== 5) errs.push('seats');
  if (new Set(p.layers.map(l => l.fingerprint)).size !== 12) errs.push('layer-fingerprint-unique');
  const sc = Object.fromEntries((p.scenes || []).map(s => [s.id, s]));
  if (!sc['all12-reconciled-counted0']?.valid || sc['all12-reconciled-counted0']?.matchedReceipts !== 65 || sc['all12-reconciled-counted0']?.closed !== 0) errs.push('scene-all12');
  if (sc['unpinned-unruled-counted20-held45']?.counted !== 20 || sc['unpinned-unruled-counted20-held45']?.held !== 45) errs.push('scene-held');
  if (sc['unpinned-ruled-counted65-still-closed0']?.counted !== 65 || sc['unpinned-ruled-counted65-still-closed0']?.closed !== 0) errs.push('scene-ruled');
  if (sc['duplicate-idempotent']?.duplicateReconciliations !== 1 || !sc['duplicate-idempotent']?.valid) errs.push('scene-duplicate');
  for (const id of ['james-detail-blocked', 'seat-drift-blocked', 'pinned-drift-blocked', 'seq-drift-blocked', 'pin-chain-broken-blocked',
    'missing-receipt-blocked', 'counted-not-monotonic', 'unpinned-overclaim-blocked', 'layer-set-incomplete', 'unknown-layer',
    'public-blocked', 'unknown-reconciler-blocked', 'purpose-missing', 'rate-cap-exceeded', 'ref-reused-different',
    'mutate-blocked', 'field-missing', 'credential-key', 'closed-claim'])
    if (!sc[id]?.invalidReconciliations) errs.push(`scene-${id}`);
  if (p.trueReconciliations !== 0 || p.trueCounted !== 0 || p.closed !== 0 || p.nextBatchUnlocked !== 0 || p.executable) errs.push('true-state');
  if (p.completeThreeLocks !== '0/17' || p.registration !== '0/83' || p.price !== null || p.charging || p.accepted || p.dispatched || p.cardShown || p.deleted) errs.push('boundary');
  return errs;
}
export function renderPage(p = buildPackage()) {
  return `# 采集回执全链总对账前置包（2026-12-23，未发送）\n\n判定 \`${p.verdict}\`：十二层每层65封共${p.totalSpecs}份规格逐封对版${p.matchedReceipts}/65、钉链${p.pinEdges}边${p.pinChecks}检、五件套${p.fivePieceLayers}/12层齐；未钉未裁计入上限20显held45，逐层计入单调，对账席分级提案，重复对账幂等。\n\n真对账0、真计入0、三锁0/17、登记0/83、price=null。总对账齐≠已销账。\n\n${p.nextStep}。不自销账，待指挥官验收。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (['--dispatch', '--register', '--close', '--show-card', '--accept', '--supply', '--capture', '--reconcile', '--delete'].some(f => process.argv.includes(f))) { console.error('拒绝：只读前置包不派发不弹卡不销账不真对账'); process.exit(2); }
  const p = buildPackage(), errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-receipt-full-chain-total-reconciliation-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-receipt-full-chain-total-reconciliation-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ verdict: p.verdict, layers: p.layers.length, totalSpecs: p.totalSpecs, checks: p.checks,
    pinChecks: p.pinChecks, matchedReceipts: p.matchedReceipts, fivePieceLayers: p.fivePieceLayers, scenes: p.scenes, fingerprint: p.fingerprint, errs }, null, 2));
  process.exit(errs.length ? 1 : 0);
}
