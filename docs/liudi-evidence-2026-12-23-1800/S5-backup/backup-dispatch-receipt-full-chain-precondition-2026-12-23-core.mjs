// 接口卡五栏：归件=器官backup｜功能=备份派单回执全链前置包(8批20单27封派发→回执登记→逐批完成→前沿推进全链状态机,只读本地)｜输入=真调用slipSpecs/dispatchGate/ledgerRows/ledgerGate/firstBatchReceiptGate｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真登记、不真写、不解密、不碰凭证、不弹卡。
// 真缺口:首批回执登记只覆批1四单4封、派单登记只判批级派发资格、回执台账只数27封——
// 全链8批逐批派发后回执怎样钉批规格指纹登记、未派先到/跳批回执/前置批未齐先派怎样挡、
// 批6零回执封靠什么完成、逐批完成曲线与下一前沿批怎样推进、27封全计满算不算关闭,无一处实算;
// 同名件施工前文件0、开关账「派单回执全链」命中0。本包真调用上游判定聚合,不复制判定、不改上游本体。
// 诚实口径:全链前置齐≠已派发≠回执已到≠已关闭≠四证齐(仍0/4);executable恒false;
// 批2保留域James、S09/S12席位不一致6封(批3/5)单列待指挥官裁,未擅自改席;证据只记面名不记凭证值。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { slipSpecs, dispatchGate } from './backup-dispatch-slip-registry-precondition-2026-12-23-core.mjs';
import { ledgerRows, ledgerGate } from './backup-receipt-ledger-total-reconciliation-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
export const REGISTRAR = 'liudi-s5';
// 全链逐批回执规格(提案待指挥官定版):每批预期回执封钉批规格指纹,逐封独立letterRef,
// 回执须批已派发且前置批全完成;批6零封靠回读判据证据完成(不冒充回执)。
export function chainSpecs() {
  const rows = ledgerRows();
  return slipSpecs().map(s => {
    const receipts = rows.filter(r => r.dispatchBatch === s.batch);
    const spec = {
      batch: s.batch, rulerSeat: s.rulerSeat, registrarSeat: REGISTRAR, items: [...s.items],
      receiptIds: receipts.map(r => r.id), expectedReceipts: receipts.length,
      seatMismatchReceipts: receipts.filter(r => !r.seatConsistent).length,
      slipSpecHash: s.specHash, priorBatches: [...s.priorBatches],
      completion: receipts.length ? 'all-receipts-counted' : 'readback-criteria-evidence',
      independentLetterRef: true, requiresDispatched: true, requiresPriorComplete: s.batch > 1,
    };
    spec.specHash = sha(JSON.stringify({ ...spec, specHash: undefined })).slice(0, 12);
    return spec;
  });
}
export function validateChainSpec(spec) {
  const errs = [], want = chainSpecs().find(s => s.batch === spec?.batch);
  if (!want) return [`unknown-batch-${spec?.batch}`];
  if (spec.rulerSeat !== want.rulerSeat) errs.push(`batch${spec.batch}:ruler-seat-mismatch`);
  if (spec.registrarSeat === spec.rulerSeat) errs.push(`batch${spec.batch}:registrar-equals-ruler`);
  if (JSON.stringify(spec.receiptIds) !== JSON.stringify(want.receiptIds)) errs.push(`batch${spec.batch}:receipt-ids-mismatch`);
  if (spec.slipSpecHash !== want.slipSpecHash) errs.push(`batch${spec.batch}:slip-spec-hash-drift`);
  if (spec.specHash !== want.specHash) errs.push(`batch${spec.batch}:spec-hash-drift`);
  if (!spec.independentLetterRef || !spec.requiresDispatched) errs.push(`batch${spec.batch}:gate-clause-missing`);
  for (const k of Object.keys(spec)) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('forbidden-key:' + k);
  if (spec.executable === true || spec.dispatched === true || spec.closed === true) errs.push('claim-forbidden');
  return errs;
}
// 全链闸(干跑投影):逐批顺序推进——回执先过派发钉版(批已派∩前置批全完成∩批指纹对版),
// 再真调用ledgerGate判逐封计入;跳批/未派先到整封invalid不占台账;批完成=封全计(批6=判据证据)。
export function chainGate({ dispatchedBatches = [], receipts = [], criteriaEvidenceBatches = [], registrar = REGISTRAR } = {}) {
  const specs = chainSpecs(), rows = ledgerRows(), byId = new Map(rows.map(r => [r.id, r]));
  const dispatched = new Set(dispatchedBatches), invalid = [], accepted = [], seenRef = new Set();
  const countedByBatch = new Map(specs.map(s => [s.batch, 0]));
  // 先按批序迭代:前置完成判定依赖已计封数,故逐批处理其回执
  const complete = new Set();
  for (const spec of specs) {
    const priorOk = spec.priorBatches.every(p => complete.has(p));
    for (const r of receipts.filter(x => byId.get(x?.id)?.dispatchBatch === spec.batch)) {
      if (!dispatched.has(spec.batch)) { invalid.push({ id: r.id, why: 'receipt-before-dispatch' }); continue; }
      if (!priorOk) { invalid.push({ id: r.id, why: 'prior-batch-incomplete-skip' }); continue; }
      if (r.slipSpecHash !== spec.slipSpecHash) { invalid.push({ id: r.id, why: 'slip-spec-hash-drift' }); continue; }
      if (r.letterRef && seenRef.has(r.letterRef)) { invalid.push({ id: r.id, why: 'duplicate-letter-ref-cross-batch' }); continue; }
      if (r.letterRef) seenRef.add(r.letterRef);
      accepted.push(r);
    }
    const g = ledgerGate(accepted.filter(x => byId.get(x.id)?.dispatchBatch === spec.batch), registrar);
    for (const inv of g.invalid) invalid.push({ id: inv.id, why: inv.errs.join('+') });
    countedByBatch.set(spec.batch, g.counted);
    const done = spec.expectedReceipts > 0
      ? g.counted === spec.expectedReceipts
      : dispatched.has(spec.batch) && priorOk && criteriaEvidenceBatches.includes(spec.batch);
    if (done) complete.add(spec.batch);
  }
  for (const r of receipts) if (!byId.has(r?.id)) invalid.push({ id: r?.id ?? null, why: 'unknown-ledger-row' });
  const counted = [...countedByBatch.values()].reduce((a, b) => a + b, 0);
  const frontier = specs.find(s => !complete.has(s.batch))?.batch ?? null;
  return {
    counted, remaining: rows.length - counted, invalid,
    countedByBatch: Object.fromEntries(countedByBatch),
    completedBatches: [...complete].sort((a, b) => a - b),
    frontierBatch: frontier,
    nextDispatchable: frontier && !dispatched.has(frontier)
      && specs[frontier - 1].priorBatches.every(p => complete.has(p)) ? frontier : null,
    fullChainCounted: counted === rows.length && complete.size === specs.length,
    closed: false, executable: false,
  };
}
const simReceipts = batches => {
  const specs = chainSpecs(), rows = ledgerRows();
  return rows.filter(r => batches.includes(r.dispatchBatch)).map(r => ({
    id: r.id, rulerSeat: r.rulerSeat, decision: 'approved', conditions: [],
    letterRef: 'SIM-ONLY-chain-' + r.id, simOnly: true,
    slipSpecHash: specs.find(s => s.batch === r.dispatchBatch).slipSpecHash,
  }));
};
export async function buildChain() {
  const specs = chainSpecs(), all = specs.map(s => s.batch);
  const G = (name, opts) => { const r = chainGate(opts);
    return { name, counted: r.counted, completed: r.completedBatches, frontier: r.frontierBatch,
      next: r.nextDispatchable, full: r.fullChainCounted, invalid: r.invalid }; };
  const scenes = [
    G('no-dispatch-no-receipt', {}),
    G('batch1-dispatched-no-receipt', { dispatchedBatches: [1] }),
    G('receipt-before-dispatch', { receipts: simReceipts([1]) }),
    G('batch1-complete', { dispatchedBatches: [1], receipts: simReceipts([1]) }),
    G('skip-to-batch3', { dispatchedBatches: [1, 3], receipts: simReceipts([3]) }),
    G('batches1-2-complete', { dispatchedBatches: [1, 2], receipts: simReceipts([1, 2]) }),
    G('through-batch5', { dispatchedBatches: [1, 2, 3, 4, 5], receipts: simReceipts([1, 2, 3, 4, 5]) }),
    G('batch6-no-criteria-evidence', { dispatchedBatches: [1, 2, 3, 4, 5, 6], receipts: simReceipts([1, 2, 3, 4, 5]) }),
    G('batch6-with-criteria-evidence', { dispatchedBatches: [1, 2, 3, 4, 5, 6], receipts: simReceipts([1, 2, 3, 4, 5]), criteriaEvidenceBatches: [6] }),
    G('full-chain-all-counted', { dispatchedBatches: all, receipts: simReceipts(all), criteriaEvidenceBatches: [6] }),
    G('full-but-close-missing', { dispatchedBatches: all, receipts: simReceipts(all).filter(r => r.id !== 'CLOSE'), criteriaEvidenceBatches: [6] }),
    G('hash-drift-batch1', { dispatchedBatches: [1], receipts: simReceipts([1]).map((r, i) => i ? r : { ...r, slipSpecHash: 'deadbeef0000' }) }),
    G('duplicate-letter-ref-cross-batch', { dispatchedBatches: [1, 2], receipts: [...simReceipts([1]), ...simReceipts([2]).map((r, i) => i ? r : { ...r, letterRef: 'SIM-ONLY-chain-RULING-S01' })] }),
    G('registrar-is-ruler', { dispatchedBatches: [1], receipts: simReceipts([1]), registrar: 'commander' }),
  ];
  const fingerprint = sha(specs.map(s => `${s.batch}:${s.expectedReceipts}:${s.specHash}`).join('|')).slice(0, 12);
  return {
    kind: 'backup-dispatch-receipt-full-chain-precondition', date: '2026-12-23',
    operator: REGISTRAR, organ: 'backup', specs, scenes, fingerprint,
    totalBatches: specs.length, totalItems: specs.reduce((a, s) => a + s.items.length, 0),
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    commanderReceipts: ledgerRows().filter(r => r.rulerSeat === 'commander').length,
    jamesReceipts: ledgerRows().filter(r => r.rulerSeat === 'james').length,
    seatMismatchReceipts: specs.reduce((a, s) => a + s.seatMismatchReceipts, 0),
    seatMismatchBatches: specs.filter(s => s.seatMismatchReceipts > 0).map(s => s.batch),
    zeroReceiptBatches: specs.filter(s => s.expectedReceipts === 0).map(s => s.batch),
    specErrors: specs.flatMap(validateChainSpec),
    uniqueSpecHashes: new Set(specs.map(s => s.specHash)).size,
    dispatchGateFrontier: dispatchGate({ registered: all }).readyBatches,
    trueDispatched: 0, trueReceipts: 0, trueCounted: 0, completedBatches: 0, fourEvidence: '0/4',
    judgement: 'dispatch-receipt-full-chain-precondition-awaiting-dispatch-and-receipts',
    boundary: '全链前置齐≠已派发≠回执已到≠已关闭≠四证齐(仍0/4);未派先到/跳批回执不登记,批6零封靠回读判据证据不冒充回执,27封全计满仍closed=false另走验收销账,批2保留域James,S09/S12席位不一致6封待指挥官裁',
    executed: false, dispatched: false, registered: false, cardShown: false, remoteWritten: false,
    decrypted: false, mounted: false, workflowModified: false, credentialTouched: false,
    deployed: false, accepted: false, closed: false, sent: false, ruling: null,
  };
}
export function validateChain(d) {
  const errs = [];
  if (d.totalBatches !== 8 || d.totalItems !== 20 || d.expectedReceipts !== 27) errs.push('批/单/封漂移');
  if (d.commanderReceipts !== 19 || d.jamesReceipts !== 8) errs.push('裁席封数漂移');
  if (d.seatMismatchReceipts !== 6 || d.seatMismatchBatches.join(',') !== '3,5') errs.push('席位不一致漂移');
  if (d.zeroReceiptBatches.join(',') !== '6') errs.push('零封批漂移');
  if (d.specErrors.length || d.uniqueSpecHashes !== 8) errs.push('规格闸/指纹漂移');
  if (d.dispatchGateFrontier.join(',') !== '1') errs.push('上游派发前沿漂移');
  const sc = Object.fromEntries(d.scenes.map(s => [s.name, s]));
  if (sc['no-dispatch-no-receipt']?.counted !== 0 || sc['batch1-dispatched-no-receipt']?.counted !== 0) errs.push('无回执误计');
  if (sc['receipt-before-dispatch']?.counted !== 0 || !sc['receipt-before-dispatch']?.invalid?.length) errs.push('未派先到未挡');
  if (sc['batch1-complete']?.counted !== 4 || sc['batch1-complete']?.next !== 2) errs.push('批1完成场景漂移');
  if (sc['skip-to-batch3']?.counted !== 0 || !sc['skip-to-batch3']?.invalid?.length) errs.push('跳批未挡');
  if (sc['batches1-2-complete']?.counted !== 6 || sc['batches1-2-complete']?.next !== 3) errs.push('批1-2场景漂移');
  if (sc['through-batch5']?.counted !== 21 || sc['through-batch5']?.next !== 6) errs.push('至批5场景漂移');
  if (sc['batch6-no-criteria-evidence']?.completed?.includes(6)) errs.push('批6无证据误完成');
  if (!sc['batch6-with-criteria-evidence']?.completed?.includes(6) || sc['batch6-with-criteria-evidence']?.next !== 7) errs.push('批6证据场景漂移');
  if (sc['full-chain-all-counted']?.counted !== 27 || !sc['full-chain-all-counted']?.full) errs.push('全链计满场景漂移');
  if (sc['full-but-close-missing']?.counted !== 26 || sc['full-but-close-missing']?.full) errs.push('缺关闭封场景漂移');
  for (const n of ['hash-drift-batch1', 'registrar-is-ruler'])
    if (!sc[n]?.invalid?.length) errs.push(n + '未挡');
  if (sc['duplicate-letter-ref-cross-batch']?.counted !== 5) errs.push('跨批同信作废漂移:' + sc['duplicate-letter-ref-cross-batch']?.counted);
  if (d.trueDispatched || d.trueReceipts || d.trueCounted || d.completedBatches || d.fourEvidence !== '0/4') errs.push('真数漂移');
  for (const k of ['executed', 'dispatched', 'registered', 'cardShown', 'accepted', 'closed'])
    if (d[k] !== false) errs.push(`${k}须false`);
  if (d.ruling !== null) errs.push('ruling须null');
  return errs;
}
export function renderPage(d) {
  return `# 备份派单回执全链前置包(2026-12-23,未发送)\n\n判定 ${d.judgement};${d.totalBatches}批${d.totalItems}单、预期回执${d.expectedReceipts}封(指挥官${d.commanderReceipts}/James${d.jamesReceipts})在册0、零封批${d.zeroReceiptBatches.join('/')}靠判据证据、席位不一致${d.seatMismatchReceipts}封(批${d.seatMismatchBatches.join('/')})待裁、真派发0、真回执0、四证0/4。\n\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--execute', '--dispatch', '--register', '--show-card', '--close', '--send'].includes(x))) {
    console.error('拒绝:派单回执全链前置包只读本地不派发不登记不真写'); process.exit(2);
  }
  const d = await buildChain();
  const errs = validateChain(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-dispatch-receipt-full-chain-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2) + '\n');
    writeFileSync(join(HERE, 'backup-dispatch-receipt-full-chain-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ judgement: d.judgement, batches: d.totalBatches, items: d.totalItems,
    expectedReceipts: d.expectedReceipts, scenes: d.scenes.map(s => `${s.name}:counted${s.counted}`),
    fourEvidence: d.fourEvidence, fingerprint: d.fingerprint, validateErrs: errs }, null, 2));
  process.exit(1); // 四证0/4报警态
}
