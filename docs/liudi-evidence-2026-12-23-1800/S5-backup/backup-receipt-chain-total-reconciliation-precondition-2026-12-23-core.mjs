// 接口卡五栏：归件=器官backup｜功能=备份回执链总对账前置包(回执链各包跨包数对版,只读本地)｜输入=真调用slipSpecs/chainSpecs/layerSpecs+reconcileGate/NODES+orderMetrics/三闸CRITERIA/auditSpecs+expectedEvents/chainRetentionSpecs｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不删除、不真登记、不解密、不碰凭证、不弹卡。
// 真缺口:十二层总对账只判12层逐封同封、派单回执全链只判326计入级联、链审计只判342事件覆盖、
// 验收/派单/下一批三闸各判本闸——回执链各包的数(14单/326封/324层规格+2单封/台账27/总序14节点
// 边16关键路径13/342事件/三闸判据各10)拼起来互相对不对版、326与台账27会不会重复计(353)、
// 任一包漂移怎样整拒、总对账齐是否等于已销账，此前无一处实算;同名件施工前文件0、
// 开关账「备份回执链总对账」命中0。本包真调用上游聚合对账,不复制各包判定、不改上游本体。
// 诚实口径:总对账齐≠已计入≠已验收≠已销账≠已解锁≠四证齐(仍0/4);executable恒false;席位不一致6封待裁。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { slipSpecs, REGISTRAR } from './backup-dispatch-slip-registration-precondition-2026-12-23-core.mjs';
import { chainSpecs } from './backup-receipt-dispatch-receipt-full-chain-precondition-2026-12-23-core.mjs';
import { layerSpecs, reconcileGate, LAYER_KEYS } from './backup-receipt-full-chain-total-reconciliation-precondition-2026-12-23-core.mjs';
import { NODES, orderMetrics } from './backup-receipt-full-chain-total-order-precondition-2026-12-23-core.mjs';
import { CRITERIA as ACCEPT_CRITERIA } from './backup-receipt-acceptance-close-total-gate-precondition-2026-12-23-core.mjs';
import { CRITERIA as DISPATCH_CRITERIA } from './backup-receipt-dispatch-total-gate-precondition-2026-12-23-core.mjs';
import { CRITERIA as NEXT_CRITERIA } from './backup-next-batch-unlock-precondition-2026-12-23-core.mjs';
import { auditSpecs, expectedEvents } from './backup-receipt-chain-audit-precondition-2026-12-23-core.mjs';
import { chainRetentionSpecs } from './backup-receipt-chain-retention-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
export const RATE_LIMIT = 10; // 提案同席单批对账上限
export function chainFacts() {
  const slips = slipSpecs(), chain = chainSpecs(), layers = layerSpecs();
  const metrics = orderMetrics(), audit = auditSpecs(), retention = chainRetentionSpecs();
  const layerTotal = LAYER_KEYS.reduce((a, k) => a + layers[k].length, 0);
  const singles = slips.filter(s => s.expectedReceipts === 1);
  const rec = reconcileGate({ reconciliations: [{ reconcilerSeat: REGISTRAR,
    purpose: 'sim-reconcile', reconcileRef: 'SIM-CHAIN-REC-1', claims: {} }] });
  return {
    slips: slips.length, nodes: NODES.length, auditSpecs: audit.length,
    retentionSpecs: retention.length,
    nodeKeysMatch: JSON.stringify(slips.map(s => s.nodeKey).sort())
      === JSON.stringify(NODES.map(n => n.key).sort()),
    slipNosUnique: new Set(slips.map(s => s.slipNo)).size,
    slipFingerprintsUnique: new Set(slips.map(s => s.fingerprint)).size,
    expectedReceipts: slips.reduce((a, s) => a + s.expectedReceipts, 0),
    chainReceipts: chain.length,
    layerCount: LAYER_KEYS.length, layerSpecsTotal: layerTotal,
    perLayer: LAYER_KEYS.map(k => layers[k].length),
    singleSlips: singles.length, singleKeys: singles.map(s => s.nodeKey),
    ledgerReceipts: layers.ledger.length, ledgerNotAdditive: true, // 提案:台账27为逐层载荷同一批,不与326相加
    chainPinsSlip: chain.every(r => slips.some(s => s.slipNo === r.slipNo
      && s.fingerprint === r.slipFingerprint && s.nodeKey === r.nodeKey)),
    auditPinsSlip: audit.every(a => slips.some(s => s.slipNo === a.slipNo
      && s.fingerprint === a.slipFingerprint)),
    retentionPinsAudit: retention.every(r => audit.some(a => a.slipNo === r.slipNo
      && a.fingerprint === r.auditFingerprint)),
    expectedEvents: expectedEvents().length,
    edges: metrics.edgeCount, criticalPath: metrics.criticalPath,
    frontier: metrics.frontier,
    criteria: { dispatch: DISPATCH_CRITERIA.length, acceptance: ACCEPT_CRITERIA.length,
      nextBatch: NEXT_CRITERIA.length },
    layerReconcileValid: rec.invalid.length === 0,
    seatInconsistent: 6,
  };
}
// 链总对账闸(提案):对账席分级(登记席全量/指挥官本席/James只汇总明细挡/公开挡)/用途必填/
// 限速10/ref异参复用挡重复幂等/宣称数与chainFacts逐项对版/台账混计整拒/无宣称无凭证键。
export function chainReconcileGate(input = {}) {
  const invalid = [];
  for (const k of Object.keys(input))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('forbidden-key:' + k);
  if (input.claim) invalid.push('claim:' + input.claim);
  const seat = input.reconcilerSeat, detail = input.detail === true;
  if (![REGISTRAR, 'commander', 'james'].includes(seat)) invalid.push('reconciler-seat:' + seat);
  if (seat === 'james' && detail) invalid.push('james-detail-forbidden');
  if (!input.purpose) invalid.push('purpose-required');
  if ((input.reconcileCount ?? 1) > RATE_LIMIT) invalid.push('rate-limit');
  if (!input.reconcileRef) invalid.push('reconcile-ref-missing');
  else if ((input.priorRefs ?? []).includes(input.reconcileRef)
    && input.priorDigest !== input.digest) invalid.push('reconcile-ref-reused');
  const facts = chainFacts();
  const claims = input.claims ?? {};
  const check = (key, actual) => {
    if (claims[key] !== undefined && claims[key] !== actual)
      invalid.push(`claim-mismatch:${key}=${claims[key]}!=${actual}`);
  };
  check('slips', facts.slips); check('expectedReceipts', facts.expectedReceipts);
  check('chainReceipts', facts.chainReceipts);
  check('layerSpecsTotal', facts.layerSpecsTotal);
  check('singleSlips', facts.singleSlips);
  check('ledgerReceipts', facts.ledgerReceipts);
  check('expectedEvents', facts.expectedEvents);
  check('edges', facts.edges); check('criticalPath', facts.criticalPath);
  check('layerCount', facts.layerCount);
  if (claims.ledgerAdditive === true) invalid.push('ledger-additive-forbidden:326+27=353');
  if (claims.criteria !== undefined
    && JSON.stringify(claims.criteria) !== JSON.stringify(facts.criteria))
    invalid.push('claim-mismatch:criteria');
  const identity = facts.expectedReceipts === facts.layerSpecsTotal + facts.singleSlips
    && facts.expectedReceipts === facts.chainReceipts
    && facts.expectedEvents === facts.slips + facts.chainReceipts + 2
    && facts.nodeKeysMatch && facts.chainPinsSlip && facts.auditPinsSlip
    && facts.retentionPinsAudit && facts.layerReconcileValid;
  if (!identity) invalid.push('identity-broken');
  const valid = invalid.length === 0;
  return { valid, invalid: [...new Set(invalid)], reconciled: valid, facts,
    counted: 0, closed: false, accepted: false, unlocked: 0, nextBatchUnlocked: 0,
    fourEvidence: '0/4', executable: false };
}
const base = over => ({ reconcilerSeat: REGISTRAR, purpose: 'sim-chain-reconcile',
  reconcileRef: 'SIM-CR-1', reconcileCount: 1, claims: {}, ...over });
export function scenarios() {
  const f = chainFacts();
  const full = { slips: 14, expectedReceipts: 326, chainReceipts: 326,
    layerSpecsTotal: 324, singleSlips: 2, ledgerReceipts: 27, expectedEvents: 342,
    edges: 16, criticalPath: 13, layerCount: 12, criteria: f.criteria };
  const S = (name, input) => { const r = chainReconcileGate(input);
    return { name, valid: r.valid, reconciled: r.reconciled, counted: r.counted,
      closed: r.closed, unlocked: r.unlocked, invalid: r.invalid.slice(0, 4) }; };
  return [
    S('empty-claims', base({})),
    S('full-claims', base({ claims: full })),
    S('commander', base({ reconcilerSeat: 'commander', detail: true, claims: full })),
    S('james-summary', base({ reconcilerSeat: 'james', claims: full })),
    S('james-detail', base({ reconcilerSeat: 'james', detail: true, claims: full })),
    S('duplicate-ref-idempotent', base({ claims: full, priorRefs: ['SIM-CR-1'], priorDigest: 'x', digest: 'x' })),
    S('rate-limit-boundary', base({ reconcileCount: 10, claims: full })),
    S('expected-325', base({ claims: { ...full, expectedReceipts: 325 } })),
    S('ledger-mixed-353', base({ claims: { ...full, expectedReceipts: 353 } })),
    S('ledger-additive-claim', base({ claims: { ...full, ledgerAdditive: true } })),
    S('layer-total-323', base({ claims: { ...full, layerSpecsTotal: 323 } })),
    S('singles-1', base({ claims: { ...full, singleSlips: 1 } })),
    S('ledger-26', base({ claims: { ...full, ledgerReceipts: 26 } })),
    S('slips-13', base({ claims: { ...full, slips: 13 } })),
    S('events-341', base({ claims: { ...full, expectedEvents: 341 } })),
    S('edges-15', base({ claims: { ...full, edges: 15 } })),
    S('critical-12', base({ claims: { ...full, criticalPath: 12 } })),
    S('layers-11', base({ claims: { ...full, layerCount: 11 } })),
    S('criteria-drift', base({ claims: { ...full, criteria: { dispatch: 10, acceptance: 9, nextBatch: 10 } } })),
    S('public-seat', base({ reconcilerSeat: 'public', claims: full })),
    S('unknown-seat', base({ reconcilerSeat: 'nobody', claims: full })),
    S('purpose-missing', base({ purpose: '', claims: full })),
    S('rate-limit', base({ reconcileCount: 11, claims: full })),
    S('ref-reused', base({ claims: full, priorRefs: ['SIM-CR-1'], priorDigest: 'x', digest: 'y' })),
    S('ref-missing', base({ reconcileRef: '', claims: full })),
    S('credential-key', base({ claims: full, apiToken: 'x' })),
    S('claim-closed', base({ claim: 'closed', claims: full })),
    S('claim-unlocked', base({ claim: 'unlocked', claims: full })),
    S('claim-four-evidence', base({ claim: 'four-evidence', claims: full })),
  ];
}
export async function buildChainReconcile() {
  const facts = chainFacts();
  const totalFingerprint = sha(JSON.stringify(facts)).slice(0, 12);
  return { package: 'backup-receipt-chain-total-reconciliation-precondition',
    date: '2026-12-23', organ: 'backup', operator: 'liudi-s5', facts,
    identity: '326=324(12层x27)+2(席位裁定+关闭核各1);342=14派发+326回执+验收1+解锁1;台账27不混计',
    totalFingerprint, seatInconsistent: 6, fourEvidence: '0/4',
    scenarios: scenarios(),
    trueState: { dispatched: 0, receipts: 0, reconciled: 0, counted: 0,
      accepted: false, closed: false, unlocked: 0 },
    flags: { executed: false, dispatched: false, registered: false, cardShown: false,
      remoteWritten: false, decrypted: false, mounted: false, workflowModified: false,
      credentialTouched: false, deployed: false, accepted: false, closed: false,
      sent: false, deleted: false },
    executable: false, ruling: null };
}
export function validateChainReconcile(d) {
  const errs = [], f = d.facts;
  if (f.slips !== 14 || f.nodes !== 14 || f.expectedReceipts !== 326
    || f.chainReceipts !== 326 || f.layerSpecsTotal !== 324 || f.singleSlips !== 2
    || f.ledgerReceipts !== 27 || f.expectedEvents !== 342 || f.edges !== 16
    || f.criticalPath !== 13 || f.layerCount !== 12 || !f.nodeKeysMatch
    || !f.chainPinsSlip || !f.auditPinsSlip || !f.retentionPinsAudit
    || !f.layerReconcileValid || f.seatInconsistent !== 6
    || JSON.stringify(f.frontier) !== JSON.stringify(['ledger', 'seat-ruling'])
    || f.criteria.dispatch !== 10 || f.criteria.acceptance !== 10
    || f.criteria.nextBatch !== 10) errs.push('shape');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  for (const n of ['empty-claims', 'full-claims', 'commander', 'james-summary',
    'duplicate-ref-idempotent', 'rate-limit-boundary'])
    if (!sc[n]?.valid || sc[n]?.counted !== 0 || sc[n]?.closed !== false
      || sc[n]?.unlocked !== 0) errs.push(n);
  for (const n of ['james-detail', 'expected-325', 'ledger-mixed-353',
    'ledger-additive-claim', 'layer-total-323', 'singles-1', 'ledger-26', 'slips-13',
    'events-341', 'edges-15', 'critical-12', 'layers-11', 'criteria-drift',
    'public-seat', 'unknown-seat', 'purpose-missing', 'rate-limit', 'ref-reused',
    'ref-missing', 'credential-key', 'claim-closed', 'claim-unlocked',
    'claim-four-evidence'])
    if (sc[n]?.valid) errs.push(n + '-not-blocked');
  if (d.trueState.counted !== 0 || d.trueState.reconciled !== 0
    || d.executable !== false || d.ruling !== null) errs.push('true-state');
  for (const k of Object.keys(d.flags)) if (d.flags[k] !== false) errs.push('flag:' + k);
  return errs;
}
export function renderPage(d) {
  return `# 备份回执链总对账前置包(未发送)\n\n${d.identity}。真对账0真计入0,席位不一致${d.seatInconsistent}封未裁,四证${d.fourEvidence}。总对账齐≠已销账。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--reconcile', '--dispatch', '--execute', '--register', '--close'].includes(x))) {
    console.error('refused: precondition only, no reconcile/dispatch'); process.exit(2); }
  const d = await buildChainReconcile();
  const errs = validateChainReconcile(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-chain-total-reconciliation-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-receipt-chain-total-reconciliation-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ slips: d.facts.slips, expectedReceipts: d.facts.expectedReceipts,
    totalFingerprint: d.totalFingerprint, errs,
    scenes: d.scenarios.map(s => `${s.name}:valid=${s.valid}`) }));
  process.exit(1); // 四证0/4报警态
}
