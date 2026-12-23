// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 回执台账ledgerRows()65封+派单回执全链chainSpecs()钉版30封真调用聚合；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费
// ③输出: 采集全链回执前置包——65封逐封到场须带什么字段才准进台账计数、决定值哪几种、带条件/驳回/缓办/改批怎样登记不计、替代封旧封怎样作废不双计、超窗怎样挡、证据引用按层钉什么、未钉派单35封到场怎样标
// ④唯一操作人: liudi-s3；不自销账不自验收，待指挥官验收；C波三路（登记层James5封）与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真回执0、真计入0、完整三锁0/17、登记0/83如实标，到场格式齐≠回执已到≠已销账
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ledgerRows } from './sansuo-receipt-ledger-total-reconciliation-core.mjs';
import { chainSpecs } from './sansuo-dispatch-receipt-full-chain-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex').slice(0, 12);
export const FIELDS = ['id', 'layer', 'letterRef', 'rulerSeat', 'decision', 'conditional', 'evidencePath', 'evidenceKind', 'verify', 'registrar', 'arrivedDayOffset', 'supersedes'];
export const DECISIONS = ['approve', 'conditional', 'reject', 'deferred', 'amended'];
export const EVIDENCE_KINDS = { registration: 'registration-sheet', capture: 'capture-gate-sheet', lake: 'lake-gate-sheet', supply: 'supply-gate-sheet', acceptance: 'acceptance-gate-sheet', close: 'close-gate-sheet', card: 'card-session' };
export const WINDOW_DAYS = 30; // 提案：到场偏移超30天须重确认，未裁
const FORBIDDEN = ['token', 'secret', 'password', 'apiKey', 'credential', 'price', 'charging', 'closedClaim', 'commercialClaim', 'registeredClaim'];
let cache = null;
export function receiptSpecs() {
  if (cache) return cache;
  const pinnedExpected = chainSpecs().reduce((a, s) => a + s.receiptsExpected, 0);
  cache = ledgerRows().map(r => {
    // 钉派单口径照派单回执全链：登记20+开卡双登记10=30已钉；下游30+开卡计划裁定5=35未钉
    const pinnedToSlip = r.layer === 'registration' || (r.layer === 'card' && r.kind !== 'merge-plan-ruling');
    const spec = { id: r.id, layer: r.layer, sheetId: r.sheetId, cat: r.cat ?? null, wave: r.wave ?? null, kind: r.kind ?? null,
      rulerSeat: r.rulerSeat, sheetOnFile: r.sheetOnFile, proposalSheet: !!r.proposalSheet, pinnedToSlip,
      evidenceKind: EVIDENCE_KINDS[r.layer], fields: FIELDS, registrar: 'liudi-s3', onFile: false };
    spec.fingerprint = sha(JSON.stringify(spec));
    return spec;
  });
  cache.pinnedExpected = pinnedExpected;
  return cache;
}
// 到场闸：逐封格式/决定/证据种类/超窗/替代/同信复用分类计入、pending、invalid、superseded；只有approve非附条件计入
export function arrivalGate(receipts = []) {
  const specs = receiptSpecs(), byId = Object.fromEntries(specs.map(s => [s.id, s]));
  const invalid = [], pending = [], ok = [];
  if (!Array.isArray(receipts)) return { valid: false, counted: 0, pending: 0, invalid: [{ id: null, why: 'receipts-not-array' }], superseded: 0, closed: 0, nextBatchUnlocked: 0, executable: false };
  for (const r of receipts) {
    const spec = byId[r?.id];
    if (!spec) { invalid.push({ id: r?.id ?? null, why: 'unknown-receipt' }); continue; }
    if (FORBIDDEN.some(k => k in r)) { invalid.push({ id: r.id, why: 'forbidden-field' }); continue; }
    if (r.layer !== spec.layer) { invalid.push({ id: r.id, why: 'layer-mismatch' }); continue; }
    if (!r.letterRef) { invalid.push({ id: r.id, why: 'missing-letterRef' }); continue; }
    if (r.rulerSeat !== spec.rulerSeat) { invalid.push({ id: r.id, why: 'wrong-seat' }); continue; }
    if (!DECISIONS.includes(r.decision)) { invalid.push({ id: r.id, why: 'decision-illegal' }); continue; }
    if (!r.evidencePath || !/^\d+\/0$/.test(r.verify || '')) { invalid.push({ id: r.id, why: 'evidence-verify-missing' }); continue; }
    if (r.evidenceKind !== spec.evidenceKind) { invalid.push({ id: r.id, why: 'evidence-kind-mismatch' }); continue; }
    if (!r.registrar || r.registrar === r.rulerSeat) { invalid.push({ id: r.id, why: 'registrar-equals-ruler' }); continue; }
    if (!Number.isInteger(r.arrivedDayOffset) || r.arrivedDayOffset < 0) { invalid.push({ id: r.id, why: 'arrival-offset-illegal' }); continue; }
    if (r.arrivedDayOffset > WINDOW_DAYS) { invalid.push({ id: r.id, why: 'arrival-over-window-reconfirm' }); continue; }
    if (r.decision !== 'approve' || r.conditional) { pending.push({ id: r.id, why: `pending-${r.decision}${r.conditional ? '-conditional' : ''}` }); continue; }
    ok.push(r);
  }
  // 同信跨封整组作废（提案）；同封重复无替代声明invalid，替代封旧封作废不双计
  const refCount = {}; for (const r of ok) refCount[r.letterRef] = (refCount[r.letterRef] || 0) + 1;
  let superseded = 0; const counted = [];
  const byReceiptId = {};
  for (const r of ok) {
    if (refCount[r.letterRef] > 1) { invalid.push({ id: r.id, why: 'shared-letter-ref-whole-group-void' }); continue; }
    const prev = byReceiptId[r.id];
    if (prev) {
      if (r.supersedes === prev.letterRef) { superseded++; counted.splice(counted.indexOf(prev), 1); byReceiptId[r.id] = r; counted.push(r); }
      else invalid.push({ id: r.id, why: 'duplicate-without-supersedes' });
      continue;
    }
    byReceiptId[r.id] = r; counted.push(r);
  }
  return { valid: invalid.length === 0, counted: counted.length, countedIds: counted.map(r => r.id),
    pending: pending.length, pendingIds: pending.map(p => p.id), invalid, superseded,
    remaining: specs.length - counted.length, closed: 0, nextBatchUnlocked: 0, executable: false };
}
const sim = specs => specs.map(s => ({ id: s.id, layer: s.layer, letterRef: `SIM-${s.id}`, rulerSeat: s.rulerSeat, decision: 'approve',
  conditional: false, evidencePath: 'comms-methods/sim-evidence.md', evidenceKind: s.evidenceKind, verify: '1/0', registrar: 'liudi-s3', arrivedDayOffset: 0, supersedes: null }));
export function scenes() {
  const specs = receiptSpecs(), all = sim(specs), first = all[0];
  const pick = x => ({ valid: x.valid, counted: x.counted, pending: x.pending, invalid: x.invalid.length, superseded: x.superseded, remaining: x.remaining, closed: x.closed, nextBatchUnlocked: x.nextBatchUnlocked });
  const james = specs.find(s => s.rulerSeat === 'james');
  return [
    { id: 'none', ...pick(arrivalGate([])) },
    { id: 'first-one', ...pick(arrivalGate([first])) },
    { id: 'all-65-counted-not-closed', ...pick(arrivalGate(all)) },
    { id: 'pinned-30-only', ...pick(arrivalGate(sim(specs.filter(s => s.pinnedToSlip)))) },
    { id: 'unpinned-35-only', ...pick(arrivalGate(sim(specs.filter(s => !s.pinnedToSlip)))) },
    { id: 'pending-conditional', ...pick(arrivalGate([{ ...first, decision: 'conditional', conditional: true }])) },
    { id: 'pending-reject', ...pick(arrivalGate([{ ...first, decision: 'reject' }])) },
    { id: 'pending-deferred', ...pick(arrivalGate([{ ...first, decision: 'deferred' }])) },
    { id: 'pending-amended', ...pick(arrivalGate([{ ...first, decision: 'amended' }])) },
    { id: 'approve-but-conditional', ...pick(arrivalGate([{ ...first, conditional: true }])) },
    { id: 'decision-illegal', ...pick(arrivalGate([{ ...first, decision: 'yes' }])) },
    { id: 'evidence-kind-wrong-layer', ...pick(arrivalGate([{ ...first, evidenceKind: 'card-session' }])) },
    { id: 'evidence-missing', ...pick(arrivalGate([{ ...first, evidencePath: '', verify: '' }])) },
    { id: 'window-edge-30-counted', ...pick(arrivalGate([{ ...first, arrivedDayOffset: 30 }])) },
    { id: 'over-window-31-blocked', ...pick(arrivalGate([{ ...first, arrivedDayOffset: 31 }])) },
    { id: 'supersede-old-void-no-double', ...pick(arrivalGate([first, { ...first, letterRef: 'SIM-NEW', supersedes: first.letterRef }])) },
    { id: 'duplicate-no-supersedes', ...pick(arrivalGate([first, { ...first, letterRef: 'SIM-DUP' }])) },
    { id: 'shared-ref-void', ...pick(arrivalGate([first, { ...all[1], letterRef: first.letterRef }])) },
    { id: 'wrong-seat-james-by-commander', ...pick(arrivalGate([{ ...sim([james])[0], rulerSeat: 'commander' }])) },
    { id: 'registrar-equals-ruler', ...pick(arrivalGate([{ ...first, registrar: first.rulerSeat }])) },
    { id: 'unknown-receipt', ...pick(arrivalGate([{ ...first, id: 'NOPE' }])) },
    { id: 'credential-key', ...pick(arrivalGate([{ ...first, token: 'x' }])) },
    { id: 'closed-claim', ...pick(arrivalGate([...all, { ...first, id: 'X', closedClaim: true }])) },
    { id: 'commercial-claim', ...pick(arrivalGate([{ ...first, commercialClaim: true }])) },
  ];
}
export function buildPackage() {
  const specs = receiptSpecs();
  const by = k => specs.filter(s => s.layer === k).length;
  const p = { title: '采集全链回执前置包', date: '2026-12-23', operator: 'liudi-s3', organ: 'collection+总线',
    specs, requiredReceipts: specs.length,
    byLayer: { registration: by('registration'), capture: by('capture'), lake: by('lake'), supply: by('supply'), acceptance: by('acceptance'), close: by('close'), card: by('card') },
    rulerSeats: { commander: specs.filter(s => s.rulerSeat === 'commander').length, james: specs.filter(s => s.rulerSeat === 'james').length },
    pinnedToSlip: specs.filter(s => s.pinnedToSlip).length, unpinned: specs.filter(s => !s.pinnedToSlip).length,
    unpinnedNote: '未钉35封=A波下游30+开卡计划裁定5，到场规格照钉证据种类与裁席，但钉派单法未裁前不冒充已钉派单；已钉30=登记20+开卡双登记10，与派单回执全链预期钉版对版',
    proposalSheets: specs.filter(s => s.proposalSheet).length,
    fields: FIELDS, decisions: DECISIONS, evidenceKinds: EVIDENCE_KINDS, windowDays: WINDOW_DAYS,
    gates: ['逐封12字段齐', '层与证据种类按层钉版', '裁席对版（登记层James5封余指挥官）', '决定五种只有approve非附条件计入其余pending登记不计', '证据路径+验证数N/0齐', '登记席≠裁席', '到场偏移≤30天提案窗超窗须重确认', '同信跨封整组作废（提案）', '替代封旧封作废不双计无替代重复挡', '计满≠已销账≠下批自动解锁'],
    scenes: scenes(), trueReceiptsOnFile: 0, trueCounted: 0, truePending: 0, closed: 0, nextBatchUnlocked: 0, executable: false,
    verdict: 'full-chain-receipt-precondition-awaiting-receipts', completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, inLake: false, supplied: false, charging: false, price: null,
    registered: false, captured: false, paid: false, executed: false, dispatched: false, deployed: false, accepted: false, cardShown: false, ruling: null,
    nextStep: '待指挥官裁：逐封12字段与按层证据种类钉版口径、决定五种与pending登记口径、替代封作废与超窗30天重确认口径、未钉35封钉派单法、登记落点；C波三路与涉钱商用售卖面升James，裁前不弹卡不派发不销账不收费' };
  p.fingerprint = sha(JSON.stringify(specs.map(s => [s.id, s.fingerprint])));
  return p;
}
export function validate(p = buildPackage()) {
  const errs = [], fresh = buildPackage();
  if (p.fingerprint !== fresh.fingerprint) errs.push('fingerprint-drift');
  if (p.requiredReceipts !== 65 || p.pinnedToSlip !== 30 || p.unpinned !== 35 || p.fields?.length !== 12 || p.decisions?.length !== 5 || p.gates?.length !== 10) errs.push('specs-gates');
  if (p.rulerSeats.commander !== 60 || p.rulerSeats.james !== 5) errs.push('seats');
  if (new Set(p.specs.map(s => s.fingerprint)).size !== 65) errs.push('fingerprint-unique');
  const sc = Object.fromEntries((p.scenes || []).map(s => [s.id, s]));
  if (sc['all-65-counted-not-closed']?.counted !== 65 || sc['all-65-counted-not-closed']?.closed !== 0 || sc['all-65-counted-not-closed']?.nextBatchUnlocked !== 0) errs.push('scene-all');
  if (sc['pinned-30-only']?.counted !== 30 || sc['unpinned-35-only']?.counted !== 35 || sc['none']?.counted !== 0 || sc['first-one']?.counted !== 1) errs.push('scene-subsets');
  for (const id of ['pending-conditional', 'pending-reject', 'pending-deferred', 'pending-amended', 'approve-but-conditional'])
    if (sc[id]?.counted !== 0 || sc[id]?.pending !== 1) errs.push(`scene-${id}`);
  if (sc['window-edge-30-counted']?.counted !== 1 || sc['over-window-31-blocked']?.counted !== 0 || !sc['over-window-31-blocked']?.invalid) errs.push('scene-window');
  if (sc['supersede-old-void-no-double']?.counted !== 1 || sc['supersede-old-void-no-double']?.superseded !== 1) errs.push('scene-supersede');
  for (const id of ['decision-illegal', 'evidence-kind-wrong-layer', 'evidence-missing', 'duplicate-no-supersedes', 'shared-ref-void', 'wrong-seat-james-by-commander', 'registrar-equals-ruler', 'unknown-receipt', 'credential-key', 'closed-claim', 'commercial-claim'])
    if (!sc[id]?.invalid) errs.push(`scene-${id}`);
  if (p.trueReceiptsOnFile !== 0 || p.trueCounted !== 0 || p.closed !== 0 || p.nextBatchUnlocked !== 0 || p.executable) errs.push('true-state');
  if (p.completeThreeLocks !== '0/17' || p.registration !== '0/83' || p.price !== null || p.charging || p.accepted || p.dispatched || p.cardShown) errs.push('boundary');
  return errs;
}
export function renderPage(p = buildPackage()) {
  return `# 采集全链回执前置包（2026-12-23，未发送）\n\n判定 \`${p.verdict}\`：65封逐封12字段到场规格，决定五种只有approve非附条件计入，其余pending登记不计；替代封旧封作废不双计，超窗30天（提案）须重确认。已钉派单30封、未钉35封诚实标。\n\n真回执0、真计入0、三锁0/17、登记0/83、price=null。计满≠已销账≠下批自动解锁。\n\n${p.nextStep}。不自销账，待指挥官验收。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (['--dispatch', '--register', '--close', '--show-card', '--accept', '--supply', '--capture'].some(f => process.argv.includes(f))) { console.error('拒绝：只读前置包不派发不弹卡不销账'); process.exit(2); }
  const p = buildPackage(), errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-full-chain-receipt-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-full-chain-receipt-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ verdict: p.verdict, requiredReceipts: p.requiredReceipts, pinnedToSlip: p.pinnedToSlip, unpinned: p.unpinned, scenes: p.scenes, fingerprint: p.fingerprint, errs }, null, 2));
  process.exit(errs.length ? 1 : 0);
}
