// 接口卡五栏：归件=器官backup｜功能=备份全链回执前置包(27封逐封回执到场格式/决定值/带条件驳回替代过期前置,只读本地)｜输入=真调用ledgerRows/ledgerGate/chainGate｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真登记、不真写、不解密、不碰凭证、不弹卡。
// 真缺口:回执台账只数27封、派单回执全链只判逐批计入、验收销账总闸只判计满合判——
// 逐封回执真到场时须带什么字段才准进台账计数、决定值哪几种、带条件/驳回/缓办怎样登记不计、
// 替代封(改批重发)旧封怎样作废、回执过期(派发后久未回/回执太旧)怎样挡、证据引用钉什么,无一处实算;
// 同名件施工前文件0、开关账「全链回执前置」命中0。本包真调用上游判定聚合,不复制计数判定、不改上游本体。
// 诚实口径:格式前置齐≠回执已到≠已裁≠已关闭≠四证齐(仍0/4);executable恒false;
// 批2保留域James、S09/S12席位不一致6封单列待指挥官裁,未擅自改席;证据只记面名不记凭证值。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ledgerRows, ledgerGate } from './backup-receipt-ledger-total-reconciliation-precondition-2026-12-23-core.mjs';
import { chainGate } from './backup-dispatch-receipt-full-chain-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
export const REGISTRAR = 'liudi-s5';
// 逐封回执到场规格(提案待指挥官定版):通用9字段+按层证据引用;决定值五种,
// 只有approved非附条件计入台账,conditional/rejected/deferred/amended登记不计且挡该封关闭;
// 替代封须supersedes指向旧letterRef且旧封作废;回执年龄超提案窗(30天)须重确认不直接计。
export const DECISIONS = ['approved', 'conditional', 'rejected', 'deferred', 'amended'];
export const STALE_WINDOW_DAYS = 30;
const LAYER_EVIDENCE = {
  'ruling-registry': 'ruling-sheet-ref',
  card: 'card-session-ref',
  flip: 'readback-evidence-ref',
  close: 'close-evidence-pack-ref',
};
export function receiptSpecs() {
  return ledgerRows().map(r => {
    const spec = {
      id: r.id, layer: r.layer, item: r.item, kind: r.kind, rulerSeat: r.rulerSeat,
      registrarSeat: REGISTRAR, dispatchBatch: r.dispatchBatch, seatConsistent: r.seatConsistent,
      requiredFields: ['id', 'letterRef', 'rulerSeat', 'decision', 'conditions', 'evidenceRef', 'issuedDay', 'registrarSeat'],
      evidenceKind: LAYER_EVIDENCE[r.layer], decisions: [...DECISIONS],
      countableDecision: 'approved', conditionalCounts: false, supersedeRequiresOldRef: true,
      staleWindowDays: STALE_WINDOW_DAYS, independentLetterRef: true,
    };
    spec.specHash = sha(JSON.stringify({ ...spec, specHash: undefined })).slice(0, 12);
    return spec;
  });
}
export function validateReceiptSpec(spec) {
  const errs = [], want = receiptSpecs().find(s => s.id === spec?.id);
  if (!want) return [`unknown-receipt-${spec?.id}`];
  if (spec.rulerSeat !== want.rulerSeat) errs.push(`${spec.id}:ruler-seat-mismatch`);
  if (spec.registrarSeat === spec.rulerSeat) errs.push(`${spec.id}:registrar-equals-ruler`);
  if (JSON.stringify(spec.requiredFields) !== JSON.stringify(want.requiredFields)) errs.push(`${spec.id}:fields-mismatch`);
  if (spec.evidenceKind !== want.evidenceKind) errs.push(`${spec.id}:evidence-kind-mismatch`);
  if (spec.countableDecision !== 'approved' || spec.conditionalCounts !== false) errs.push(`${spec.id}:countable-clause-drift`);
  if (!spec.supersedeRequiresOldRef || !spec.independentLetterRef) errs.push(`${spec.id}:gate-clause-missing`);
  if (spec.specHash !== want.specHash) errs.push(`${spec.id}:spec-hash-drift`);
  for (const k of Object.keys(spec)) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('forbidden-key:' + k);
  if (spec.executable === true || spec.closed === true || spec.counted === true) errs.push('claim-forbidden');
  return errs;
}
// 到场格式闸(干跑投影):逐封先过格式(字段齐/决定值合法/证据引用对层/年龄不超窗/替代钉旧封/
// 登记席≠裁席/逐封独立letterRef),格式过且approved非附条件才喂上游ledgerGate计数;
// conditional/rejected/deferred/amended登记为pending不计;替代封使旧封作废不双计。
export function arrivalGate({ receipts = [], todayDay = 0, registrar = REGISTRAR } = {}) {
  const specs = receiptSpecs(), byId = new Map(specs.map(s => [s.id, s]));
  const invalid = [], pending = [], formatOk = [], seenRef = new Set(), superseded = new Set();
  for (const r of receipts) if (r?.supersedes) superseded.add(r.supersedes);
  for (const r of receipts) {
    const spec = byId.get(r?.id);
    if (!spec) { invalid.push({ id: r?.id ?? null, why: 'unknown-receipt' }); continue; }
    const errs = [];
    for (const k of Object.keys(r)) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('credential-field');
    for (const f of spec.requiredFields) if (r[f] === undefined || r[f] === null || r[f] === '') errs.push(`field-missing:${f}`);
    if (r.rulerSeat !== spec.rulerSeat) errs.push('wrong-ruler-seat');
    if (registrar === spec.rulerSeat || r.registrarSeat === spec.rulerSeat) errs.push('registrar-equals-ruler');
    if (!DECISIONS.includes(r.decision)) errs.push('decision-not-allowed');
    if (r.evidenceKind !== spec.evidenceKind) errs.push('evidence-kind-mismatch');
    if (typeof r.issuedDay === 'number' && todayDay - r.issuedDay > STALE_WINDOW_DAYS) errs.push('stale-receipt-needs-reconfirm');
    if (r.letterRef && seenRef.has(r.letterRef)) errs.push('duplicate-letter-ref');
    if (r.letterRef) seenRef.add(r.letterRef);
    if (r.supersedes && r.supersedes === r.letterRef) errs.push('supersede-self');
    if (superseded.has(r.letterRef)) { invalid.push({ id: r.id, why: 'superseded-by-newer-receipt' }); continue; }
    if (errs.length) { invalid.push({ id: r.id, why: errs.join('+') }); continue; }
    if (r.decision === 'approved' && !(r.conditions?.length)) formatOk.push(r);
    else pending.push({ id: r.id, decision: r.decision, why: 'registered-not-counted' });
  }
  const g = ledgerGate(formatOk.map(r => ({ id: r.id, rulerSeat: r.rulerSeat, decision: 'approved', conditions: [], letterRef: r.letterRef })), registrar);
  return {
    counted: g.counted, remaining: g.remaining, pending, invalid,
    pendingIds: pending.map(p => p.id), supersededRefs: [...superseded],
    fullChainCounted: g.counted === specs.length, closed: false, executable: false,
  };
}
const sim = (rows = receiptSpecs()) => rows.map(s => ({
  id: s.id, letterRef: 'SIM-ONLY-arrival-' + s.id, rulerSeat: s.rulerSeat, decision: 'approved',
  conditions: [], evidenceRef: 'SIM-ONLY-' + s.evidenceKind, evidenceKind: s.evidenceKind,
  issuedDay: 0, registrarSeat: REGISTRAR, simOnly: true,
}));
export async function buildArrival() {
  const specs = receiptSpecs(), all = sim();
  const A = (name, opts) => { const r = arrivalGate(opts);
    return { name, counted: r.counted, pending: r.pendingIds, invalid: r.invalid, full: r.fullChainCounted }; };
  const mod = (i, patch) => all.map((r, j) => j === i ? { ...r, ...patch } : r);
  const scenes = [
    A('no-receipt', {}),
    A('frontier-s01-only', { receipts: all.slice(0, 1) }),
    A('all-27-format-ok', { receipts: all }),
    A('missing-evidence-ref', { receipts: mod(0, { evidenceRef: '' }) }),
    A('evidence-kind-wrong-layer', { receipts: mod(0, { evidenceKind: 'card-session-ref' }) }),
    A('decision-not-allowed', { receipts: mod(0, { decision: 'maybe' }) }),
    A('conditional-pending-not-counted', { receipts: mod(26, { decision: 'conditional', conditions: ['SIM条件'] }) }),
    A('rejected-pending-not-counted', { receipts: mod(0, { decision: 'rejected' }) }),
    A('deferred-pending-not-counted', { receipts: mod(0, { decision: 'deferred' }) }),
    A('amended-pending-not-counted', { receipts: mod(0, { decision: 'amended' }) }),
    A('supersede-old-void-new-counts', { receipts: [...all.slice(0, 1),
      { ...all[0], letterRef: 'SIM-ONLY-arrival-S01-v2', supersedes: all[0].letterRef }] }),
    A('stale-receipt-blocked', { receipts: all.slice(0, 1), todayDay: STALE_WINDOW_DAYS + 1 }),
    A('within-window-counts', { receipts: all.slice(0, 1), todayDay: STALE_WINDOW_DAYS }),
    A('duplicate-letter-ref', { receipts: [...all.slice(0, 1), { ...all[1], letterRef: all[0].letterRef }] }),
    A('james-row-ruled-by-commander', { receipts: mod(4, { rulerSeat: 'commander' }).slice(4, 5) }),
    A('registrar-is-ruler', { receipts: all.slice(0, 1), registrar: 'commander' }),
    A('credential-field', { receipts: [{ ...all[0], secret: 'SIM' }] }),
    A('unknown-receipt', { receipts: [{ ...all[0], id: 'RULING-S99' }] }),
  ];
  const fingerprint = sha(specs.map(s => `${s.id}:${s.specHash}`).join('|')).slice(0, 12);
  return {
    kind: 'backup-full-chain-receipt-precondition', date: '2026-12-23',
    operator: REGISTRAR, organ: 'backup', specs, scenes, fingerprint,
    totalReceipts: specs.length,
    layerCounts: Object.fromEntries([...new Set(specs.map(s => s.layer))].map(l => [l, specs.filter(s => s.layer === l).length])),
    commanderReceipts: specs.filter(s => s.rulerSeat === 'commander').length,
    jamesReceipts: specs.filter(s => s.rulerSeat === 'james').length,
    seatMismatchReceipts: specs.filter(s => !s.seatConsistent).length,
    seatMismatchBatches: [...new Set(specs.filter(s => !s.seatConsistent).map(s => s.dispatchBatch))].sort(),
    decisions: DECISIONS, staleWindowDays: STALE_WINDOW_DAYS,
    specErrors: specs.flatMap(validateReceiptSpec),
    uniqueSpecHashes: new Set(specs.map(s => s.specHash)).size,
    upstreamChainCountedNow: chainGate({}).counted,
    trueReceipts: 0, trueCounted: 0, truePending: 0, fourEvidence: '0/4',
    judgement: 'full-chain-receipt-precondition-awaiting-receipts',
    boundary: '格式前置齐≠回执已到≠已裁≠已关闭≠四证齐(仍0/4);只有approved非附条件计入,带条件/驳回/缓办/改批登记不计,替代封旧封作废不双计,超窗回执须重确认,批2保留域James,S09/S12席位不一致6封待指挥官裁',
    executed: false, dispatched: false, registered: false, cardShown: false, remoteWritten: false,
    decrypted: false, mounted: false, workflowModified: false, credentialTouched: false,
    deployed: false, accepted: false, closed: false, sent: false, ruling: null,
  };
}
export function validateArrival(d) {
  const errs = [];
  if (d.totalReceipts !== 27 || d.commanderReceipts !== 19 || d.jamesReceipts !== 8) errs.push('封数/裁席漂移');
  if (JSON.stringify(d.layerCounts) !== JSON.stringify({ 'ruling-registry': 6, card: 15, flip: 5, close: 1 })) errs.push('层封数漂移:' + JSON.stringify(d.layerCounts));
  if (d.seatMismatchReceipts !== 6 || d.seatMismatchBatches.join(',') !== '3,5') errs.push('席位不一致漂移');
  if (d.specErrors.length || d.uniqueSpecHashes !== 27) errs.push('规格闸/指纹漂移');
  if (d.upstreamChainCountedNow !== 0) errs.push('上游全链真计入漂移');
  const sc = Object.fromEntries(d.scenes.map(s => [s.name, s]));
  if (sc['no-receipt']?.counted !== 0 || sc['frontier-s01-only']?.counted !== 1) errs.push('基础场景漂移');
  if (sc['all-27-format-ok']?.counted !== 27 || !sc['all-27-format-ok']?.full) errs.push('全27格式场景漂移');
  for (const n of ['missing-evidence-ref', 'evidence-kind-wrong-layer', 'decision-not-allowed'])
    if (!sc[n]?.invalid?.length || sc[n]?.counted !== 26) errs.push(n + '未挡');
  for (const n of ['stale-receipt-blocked', 'james-row-ruled-by-commander', 'registrar-is-ruler', 'credential-field', 'unknown-receipt'])
    if (!sc[n]?.invalid?.length || sc[n]?.counted !== 0) errs.push(n + '未挡');
  for (const n of ['conditional-pending-not-counted', 'rejected-pending-not-counted',
    'deferred-pending-not-counted', 'amended-pending-not-counted'])
    if (sc[n]?.pending?.length !== 1) errs.push(n + '未登记pending');
  if (sc['conditional-pending-not-counted']?.counted !== 26) errs.push('带条件误计');
  if (sc['supersede-old-void-new-counts']?.counted !== 1
    || !sc['supersede-old-void-new-counts']?.invalid?.some(i => i.why.includes('superseded'))) errs.push('替代封场景漂移');
  if (sc['within-window-counts']?.counted !== 1) errs.push('窗内回执误挡');
  if (sc['duplicate-letter-ref']?.counted !== 1 || !sc['duplicate-letter-ref']?.invalid?.length) errs.push('同信复用未挡');
  if (d.trueReceipts || d.trueCounted || d.truePending || d.fourEvidence !== '0/4') errs.push('真数漂移');
  for (const k of ['executed', 'dispatched', 'registered', 'cardShown', 'accepted', 'closed'])
    if (d[k] !== false) errs.push(`${k}须false`);
  if (d.ruling !== null) errs.push('ruling须null');
  return errs;
}
export function renderPage(d) {
  return `# 备份全链回执前置包(2026-12-23,未发送)\n\n判定 ${d.judgement};${d.totalReceipts}封逐封到场规格(裁定${d.layerCounts['ruling-registry']}/开卡${d.layerCounts.card}/翻牌${d.layerCounts.flip}/关闭${d.layerCounts.close},指挥官${d.commanderReceipts}/James${d.jamesReceipts})在册0、决定值${d.decisions.join('/')}只有approved非附条件计入、过期窗提案${d.staleWindowDays}天、席位不一致${d.seatMismatchReceipts}封(批${d.seatMismatchBatches.join('/')})待裁、真回执0、四证0/4。\n\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--execute', '--dispatch', '--register', '--show-card', '--close', '--send'].includes(x))) {
    console.error('拒绝:全链回执前置包只读本地不派发不登记不真写'); process.exit(2);
  }
  const d = await buildArrival();
  const errs = validateArrival(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-full-chain-receipt-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2) + '\n');
    writeFileSync(join(HERE, 'backup-full-chain-receipt-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ judgement: d.judgement, totalReceipts: d.totalReceipts, layerCounts: d.layerCounts,
    scenes: d.scenes.map(s => `${s.name}:counted${s.counted}/pending${s.pending.length}`),
    fourEvidence: d.fourEvidence, fingerprint: d.fingerprint, validateErrs: errs }, null, 2));
  process.exit(1); // 四证0/4报警态
}
