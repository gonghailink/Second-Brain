// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 派单登记slips()真导入（34单/逐单预期封数/指纹/依赖）+回执台账65封与首批回执status回读；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费
// ③输出: 采集派单回执全链前置包——34单逐单回程回执怎样钉派单指纹登记、未派先到/跳依赖回执/超额封/同信跨单怎样挡、逐单完成与前沿推进、回执计满≠已销账≠下批自动解锁
// ④唯一操作人: liudi-s3；不自销账不自验收，待指挥官验收；C波三路（batch7裁席James）与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真派发0、真回执0、完整三锁0/17、登记0/83如实标
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { slips } from './sansuo-dispatch-slip-registry-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex').slice(0, 12);
const status = n => JSON.parse(readFileSync(join(HERE, n), 'utf8'));
const FORBIDDEN = ['token', 'secret', 'password', 'apiKey', 'credential', 'price', 'charging', 'closedClaim', 'commercialClaim', 'registeredClaim'];
export const RECEIPT_FIELDS = ['stepId', 'letterRef', 'slipFingerprint', 'rulerSeat', 'decision', 'conditional', 'evidence', 'verify', 'registrar'];
export function chainSpecs() {
  return slips().map(s => {
    const spec = { slipNo: s.slipNo, stepId: s.stepId, phase: s.phase, rulerSeat: s.rulerSeat, deps: s.deps,
      receiptsExpected: s.receiptsExpected, slipFingerprint: s.fingerprint, registrar: 'liudi-s3', fields: RECEIPT_FIELDS };
    spec.fingerprint = sha(JSON.stringify(spec));
    return spec;
  });
}
// 全链回执闸10闸：已派先于回执/依赖单先完成（跳依赖挡）/逐单预期封数（超额挡）/钉派单指纹/逐单独立letterRef/裁席对版（batch7=James余指挥官）/approve非附条件/证据验证数齐/登记席≠裁席/计满≠销账≠下批解锁
export function chainGate(input = {}) {
  const errs = [], specs = chainSpecs(), byId = Object.fromEntries(specs.map(s => [s.stepId, s]));
  for (const k of FORBIDDEN) if (k in input) errs.push(`forbidden:${k}`);
  const dispatched = input.dispatched || [];
  for (const id of dispatched) if (!byId[id]) errs.push(`dispatched-unknown-step:${id}`);
  if (new Set(dispatched).size !== dispatched.length) errs.push('dispatched-duplicate');
  const receipts = input.receipts || [], seenRef = new Set(), perStep = {};
  let counted = 0;
  for (const r of receipts) {
    const spec = byId[r.stepId];
    if (!spec) { errs.push(`unknown-step:${r.stepId}`); continue; }
    if (!dispatched.includes(r.stepId)) errs.push(`receipt-before-dispatch:${r.stepId}`);
    perStep[r.stepId] = (perStep[r.stepId] || 0) + 1;
    if (perStep[r.stepId] > spec.receiptsExpected) errs.push(`excess-receipt:${r.stepId}`);
    if (!r.letterRef) errs.push(`missing-letterRef:${r.stepId}`);
    else if (seenRef.has(r.letterRef)) errs.push(`letterRef-reused:${r.letterRef}`); else seenRef.add(r.letterRef);
    if (r.slipFingerprint !== spec.slipFingerprint) errs.push(`fingerprint-drift:${r.stepId}`);
    if (r.rulerSeat !== spec.rulerSeat) errs.push(`wrong-seat:${r.stepId}:${r.rulerSeat}`);
    if (r.decision !== 'approve') errs.push(`decision-not-approve:${r.decision}`);
    if (r.conditional) errs.push(`conditional:${r.stepId}`);
    if (!r.evidence || !/^\d+\/0$/.test(r.verify || '')) errs.push(`evidence-verify-missing:${r.stepId}`);
    if (!r.registrar || r.registrar === r.rulerSeat) errs.push(`registrar-equals-ruler:${r.stepId}`);
    if (!errs.length) counted++;
  }
  // 逐单完成：已派且回执计满预期（预期0单已派即完成，靠回读判据不靠回执）；依赖未完成却已派=跳依赖挡
  const completeSteps = specs.filter(s => dispatched.includes(s.stepId) && (perStep[s.stepId] || 0) === s.receiptsExpected).map(s => s.stepId);
  for (const s of specs) if (dispatched.includes(s.stepId))
    for (const d of s.deps) if (!completeSteps.includes(d)) errs.push(`dispatch-before-dep-complete:${s.stepId}<-${d}`);
  const frontier = specs.filter(s => !dispatched.includes(s.stepId) && s.deps.every(d => completeSteps.includes(d))).map(s => s.stepId);
  const expectedPinned = specs.reduce((a, s) => a + s.receiptsExpected, 0);
  const full = errs.length === 0 && dispatched.length === specs.length && counted === expectedPinned;
  return { valid: errs.length === 0, errs, counted: errs.length ? 0 : counted, expectedPinned,
    completeSteps: errs.length ? [] : completeSteps, frontier: errs.length ? [] : frontier,
    full, closed: 0, nextBatchUnlocked: 0, executable: false };
}
const goodReceipts = (ids) => { const byId = Object.fromEntries(chainSpecs().map(s => [s.stepId, s])); let n = 0;
  return ids.flatMap(id => Array.from({ length: byId[id].receiptsExpected }, () => ({ stepId: id, letterRef: `SIM-REF-${++n}`,
    slipFingerprint: byId[id].slipFingerprint, rulerSeat: byId[id].rulerSeat, decision: 'approve', conditional: false,
    evidence: 'comms-methods/sim-evidence.md', verify: '1/0', registrar: 'liudi-s3' }))); };
export function scenes() {
  const specs = chainSpecs(), all = specs.map(s => s.stepId), first = ['establish-a-acceptance-close', 'dispatch-reg-batch1'];
  const pick = x => ({ valid: x.valid, errs: x.errs.length, counted: x.counted, complete: x.completeSteps.length, frontier: x.frontier.length, full: x.full, closed: x.closed, nextBatchUnlocked: x.nextBatchUnlocked });
  const g1 = goodReceipts(first), gAll = goodReceipts(all);
  return [
    { id: 'full-counted-not-closed', ...pick(chainGate({ dispatched: all, receipts: gAll })) },
    { id: 'none', ...pick(chainGate({})) },
    { id: 'first-batch-complete', ...pick(chainGate({ dispatched: first, receipts: g1 })) },
    { id: 'dispatched-no-receipt', ...pick(chainGate({ dispatched: first, receipts: [] })) },
    { id: 'receipt-before-dispatch', ...pick(chainGate({ dispatched: [], receipts: g1 })) },
    { id: 'skip-dep-dispatch', ...pick(chainGate({ dispatched: ['dispatch-reg-batch2'], receipts: goodReceipts(['dispatch-reg-batch2']) })) },
    { id: 'excess-receipt-zero-expected', ...pick(chainGate({ dispatched: first, receipts: [...g1, { ...g1[0], stepId: first[0], letterRef: 'SIM-REF-X', slipFingerprint: specs[0].slipFingerprint }] })) },
    { id: 'excess-receipt-over-expected', ...pick(chainGate({ dispatched: first, receipts: [...g1, { ...g1[0], letterRef: 'SIM-REF-Y' }] })) },
    { id: 'letterRef-reused-cross-step', ...pick(chainGate({ dispatched: [...first, 'dispatch-reg-batch2'], receipts: [...g1, ...goodReceipts(['dispatch-reg-batch2']).map((r, i) => i === 0 ? { ...r, letterRef: g1[0].letterRef } : r)] })) },
    { id: 'fingerprint-drift', ...pick(chainGate({ dispatched: first, receipts: [{ ...g1[0], slipFingerprint: 'deadbeef0000' }] })) },
    { id: 'wrong-seat-batch7-commander', ...pick(chainGate({ dispatched: all, receipts: gAll.map(r => r.stepId === 'dispatch-reg-batch7' ? { ...r, rulerSeat: 'commander' } : r) })) },
    { id: 'conditional', ...pick(chainGate({ dispatched: first, receipts: [{ ...g1[0], conditional: true }] })) },
    { id: 'decision-reject', ...pick(chainGate({ dispatched: first, receipts: [{ ...g1[0], decision: 'reject' }] })) },
    { id: 'evidence-missing', ...pick(chainGate({ dispatched: first, receipts: [{ ...g1[0], evidence: '', verify: '' }] })) },
    { id: 'registrar-equals-ruler', ...pick(chainGate({ dispatched: first, receipts: [{ ...g1[0], registrar: 'commander' }] })) },
    { id: 'unknown-step', ...pick(chainGate({ dispatched: first, receipts: [{ ...g1[0], stepId: 'no-such-step' }] })) },
    { id: 'credential-key', ...pick(chainGate({ dispatched: first, receipts: g1, token: 'x' })) },
    { id: 'closed-claim', ...pick(chainGate({ dispatched: all, receipts: gAll, closedClaim: true })) },
    { id: 'commercial-claim', ...pick(chainGate({ dispatched: first, receipts: g1, commercialClaim: true })) },
  ];
}
export function buildPackage() {
  const ledger = status('sansuo-receipt-ledger-total-reconciliation-status-2026-12-23.json');
  const slipReg = status('sansuo-dispatch-slip-registry-precondition-status-2026-12-23.json');
  const first = status('sansuo-first-batch-receipt-registration-precondition-status-2026-12-23.json');
  const specs = chainSpecs();
  const pinned = specs.reduce((a, s) => a + s.receiptsExpected, 0);
  const p = { title: '采集派单回执全链前置包', date: '2026-12-23', operator: 'liudi-s3', organ: 'collection+总线',
    specs, slipsTotal: specs.length, receiptsPinned: pinned, ledgerRequired: ledger.requiredReceipts,
    // 诚实发现：派单逐单预期只钉30封，台账65封中35封未钉到派单（A波下游30+开卡计划裁定5），待指挥官裁钉法，未擅自并计
    unpinnedReceipts: ledger.requiredReceipts - pinned,
    unpinnedNote: 'A波下游首抓/入湖/供数/验收/销账各6=30封+开卡计划裁定5封未钉派单预期（对应派单预期0，靠回读判据推进）；登记20+开卡双登记10=30封已钉',
    zeroExpectedSteps: specs.filter(s => s.receiptsExpected === 0).length,
    jamesSeatSteps: specs.filter(s => s.rulerSeat === 'james').map(s => s.stepId),
    receiptFields: RECEIPT_FIELDS,
    gates: ['已派先于回执（未派先到挡）', '依赖单先完成（跳依赖派发挡）', '逐单预期封数（超额挡，预期0单来封即超额）', '回执钉派单指纹', '逐单独立letterRef跨单复用整组作废（提案）', '裁席对版（batch7=James余指挥官）', 'decision=approve非附条件', '证据路径+验证数N/0齐', '登记席≠裁席', '计满≠已销账≠下批自动解锁'],
    upstream: { ledger: { requiredReceipts: ledger.requiredReceipts, fingerprint: ledger.fingerprint },
      slipRegistry: { slipsTotal: slipReg.slipsTotal, fingerprint: slipReg.fingerprint },
      firstBatchReceipt: { steps: first.steps, receiptsExpected: first.receiptsExpected, fingerprint: first.fingerprint } },
    scenes: scenes(), trueDispatched: 0, trueReceiptsOnFile: 0, trueCounted: 0, closed: 0, nextBatchUnlocked: 0, executable: false,
    verdict: 'dispatch-receipt-full-chain-precondition-awaiting-receipts', completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, inLake: false, supplied: false, charging: false, price: null,
    registered: false, captured: false, paid: false, executed: false, dispatched: false, deployed: false, accepted: false, cardShown: false, ruling: null,
    nextStep: '待指挥官裁：全链回执闸10闸口径、未钉35封（A波下游30+开卡计划裁定5）钉派单法、驳回/带条件回执登记口径、逐单完成与前沿推进判据、登记落点；C波三路与涉钱商用售卖面升James，裁前不弹卡不派发不销账不收费' };
  p.fingerprint = sha(JSON.stringify(specs.map(s => [s.stepId, s.fingerprint])));
  return p;
}
export function validate(p = buildPackage()) {
  const errs = [], fresh = buildPackage();
  if (p.fingerprint !== fresh.fingerprint) errs.push('fingerprint-drift');
  if (p.slipsTotal !== 34 || p.receiptsPinned !== 30 || p.ledgerRequired !== 65 || p.unpinnedReceipts !== 35 || p.receiptFields?.length !== 9 || p.gates?.length !== 10) errs.push('specs-gates');
  if (p.jamesSeatSteps?.length !== 1 || p.jamesSeatSteps[0] !== 'dispatch-reg-batch7') errs.push('james-seat');
  if (p.upstream?.ledger?.fingerprint !== fresh.upstream.ledger.fingerprint || p.upstream?.slipRegistry?.fingerprint !== fresh.upstream.slipRegistry.fingerprint) errs.push('upstream');
  const sc = Object.fromEntries((p.scenes || []).map(s => [s.id, s]));
  if (!sc['full-counted-not-closed']?.full || sc['full-counted-not-closed']?.counted !== 30 || sc['full-counted-not-closed']?.complete !== 34 || sc['full-counted-not-closed']?.closed !== 0 || sc['full-counted-not-closed']?.nextBatchUnlocked !== 0) errs.push('scene-full');
  if (sc['none']?.counted !== 0 || sc['none']?.frontier !== 2) errs.push('scene-none');
  if (sc['first-batch-complete']?.counted !== 1 || sc['first-batch-complete']?.complete !== 2 || sc['first-batch-complete']?.frontier !== 1) errs.push('scene-first');
  if (sc['dispatched-no-receipt']?.counted !== 0 || sc['dispatched-no-receipt']?.complete !== 1) errs.push('scene-no-receipt');
  for (const id of ['receipt-before-dispatch', 'skip-dep-dispatch', 'excess-receipt-zero-expected', 'excess-receipt-over-expected', 'letterRef-reused-cross-step', 'fingerprint-drift', 'wrong-seat-batch7-commander', 'conditional', 'decision-reject', 'evidence-missing', 'registrar-equals-ruler', 'unknown-step', 'credential-key', 'closed-claim', 'commercial-claim'])
    if (sc[id]?.valid || !sc[id]?.errs || sc[id]?.counted !== 0) errs.push(`scene-${id}`);
  if (p.trueDispatched !== 0 || p.trueReceiptsOnFile !== 0 || p.trueCounted !== 0 || p.closed !== 0 || p.nextBatchUnlocked !== 0 || p.executable) errs.push('true-state');
  if (p.completeThreeLocks !== '0/17' || p.registration !== '0/83' || p.price !== null || p.charging || p.accepted || p.dispatched || p.cardShown) errs.push('boundary');
  return errs;
}
export function renderPage(p = buildPackage()) {
  return `# 采集派单回执全链前置包（2026-12-23，未发送）\n\n判定 \`${p.verdict}\`：34单逐单回执钉派单指纹登记，预期钉版30封；台账65封中35封未钉派单（A波下游30+开卡计划裁定5）诚实单列待裁。未派先到/跳依赖/超额封挡，计满≠已销账≠下批自动解锁。\n\n真派发0、真回执0、三锁0/17、登记0/83、price=null。\n\n${p.nextStep}。不自销账，待指挥官验收。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (['--dispatch', '--register', '--close', '--show-card', '--accept', '--supply', '--capture'].some(f => process.argv.includes(f))) { console.error('拒绝：只读前置包不派发不弹卡不销账'); process.exit(2); }
  const p = buildPackage(), errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-dispatch-receipt-full-chain-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-dispatch-receipt-full-chain-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ verdict: p.verdict, slipsTotal: p.slipsTotal, receiptsPinned: p.receiptsPinned, unpinnedReceipts: p.unpinnedReceipts, scenes: p.scenes, fingerprint: p.fingerprint, errs }, null, 2));
  process.exit(errs.length ? 1 : 0);
}
