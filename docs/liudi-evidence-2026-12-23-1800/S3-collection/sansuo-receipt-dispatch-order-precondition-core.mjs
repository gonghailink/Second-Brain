// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 17类回执登记前置20单册SHEETS/evaluate/simReceipt真调用；只读本地，不派发不登记不首抓不注册不付费不询价不部署不调API不发信
// ③输出: 采集回执派发序前置——20单分批派发序提案(A先行试点R10→A单单→A双单同批→B口径→C三路James单列)+派发计划闸(覆盖恰一次/波序/双单同批/裁席不混批/批上限/逐单独立letterRef/派发席≠裁席)+逐批累计解锁曲线(真调用登记台模拟批准)
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；C波三路派发升James单列，指挥官不代裁
// ⑤验收: verify全过+证据回读；真派发0、真回执0、完整三锁0/17、登记0/83、captureAllowed=false如实标，派发序齐≠已派发≠已裁≠可登记
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as REG from './sansuo-seventeen-receipt-registry-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const hash = s => createHash('sha256').update(s).digest('hex').slice(0, 12);
const byId = Object.fromEntries(REG.SHEETS.map(s => [s.sheetId, s]));
const WAVE_RANK = { A: 0, B: 1, C: 2 };
export const MAX_BATCH = 6; // 提案口径：单批上限6单，防一封塞满裁席、防合并信刷屏

// 派发序提案（待指挥官裁）：A波唯一能到登记步就绪先行，R10试点单批先裁验回执格式；
// 双单类P+R同批（分批只批一单登记台标pending另一单，徒增往返）；B口径批准不计登记就绪后置；C三路James席单列升报不混指挥官批
export const PROPOSED_BATCHES = [
  { batch: 1, sheets: ['R10'], seat: 'commander', why: '试点批：cat10唯一拟首登记类，单批先裁验回执格式与登记台' },
  { batch: 2, sheets: ['R12', 'R16'], seat: 'commander', why: 'A波单单类续批' },
  { batch: 3, sheets: ['P5', 'R5', 'P8', 'R8'], seat: 'commander', why: 'A波双单类cat5/8 P+R同批双齐' },
  { batch: 4, sheets: ['P15', 'R15'], seat: 'commander', why: 'A波双单类cat15 P+R同批，A波收口' },
  { batch: 5, sheets: ['B1', 'B17', 'B7'], seat: 'commander', why: 'B波口径批一（批准只到calibre-ready，R/C单未立）' },
  { batch: 6, sheets: ['B9', 'B11', 'B13'], seat: 'commander', why: 'B波口径批二' },
  { batch: 7, sheets: ['C2', 'C3', 'C4', 'C6', 'C14'], seat: 'james', why: 'C波三路James席单列升报，不混指挥官批、指挥官不代裁' },
];

// 派发计划闸（纯函数，提案语义待裁）：不真派发，只判计划合不合序
export function evaluatePlan(batches = PROPOSED_BATCHES, dispatcher = 'liudi-s3') {
  const errs = [];
  if (!Array.isArray(batches) || !batches.length) return { valid: false, errs: ['empty-plan'], executable: false };
  const flat = batches.flatMap(b => b.sheets ?? []);
  for (const id of flat) if (!byId[id]) errs.push(`unknown-sheet:${id}`);
  const seen = new Set();
  for (const id of flat) { if (seen.has(id)) errs.push(`duplicate-sheet:${id}`); seen.add(id); }
  for (const s of REG.SHEETS) if (!seen.has(s.sheetId)) errs.push(`missing-sheet:${s.sheetId}`);
  batches.forEach((b, i) => {
    if (!b.sheets?.length) errs.push(`empty-batch:${i + 1}`);
    if ((b.sheets?.length ?? 0) > MAX_BATCH) errs.push(`batch-oversize:${i + 1}:${b.sheets.length}>${MAX_BATCH}`);
    const rulers = [...new Set((b.sheets ?? []).filter(id => byId[id]).map(id => byId[id].ruler))];
    if (rulers.length > 1) errs.push(`mixed-ruler-batch:${i + 1}`);
    if (rulers.length === 1 && b.seat !== rulers[0]) errs.push(`seat-mismatch-batch:${i + 1}:seat=${b.seat}!=ruler=${rulers[0]}`);
    if (dispatcher === b.seat) errs.push(`dispatcher-is-ruler-batch:${i + 1}`);
    // 逐单独立letterRef：登记台同信跨单整组作废，一信批多单回执须逐单独立引用
    if (b.letterRefs) {
      const refs = Object.values(b.letterRefs);
      if (new Set(refs).size !== refs.length) errs.push(`shared-letterRef-batch:${i + 1}`);
      for (const id of b.sheets ?? []) if (!b.letterRefs[id]) errs.push(`missing-letterRef:${id}`);
    }
  });
  // 波序：A全部批次在B前、B在C前（批级波秩单调不降）
  const batchWave = batches.map(b => Math.max(...(b.sheets ?? []).filter(id => byId[id]).map(id => WAVE_RANK[byId[id].wave]), -1));
  for (let i = 1; i < batchWave.length; i++) if (batchWave[i] < batchWave[i - 1]) errs.push(`wave-order-violation:batch${i + 1}`);
  // 双单类P+R同批
  for (const cat of [5, 8, 15]) {
    const idx = [`P${cat}`, `R${cat}`].map(id => batches.findIndex(b => b.sheets?.includes(id)));
    if (idx[0] !== idx[1]) errs.push(`dual-sheet-split:cat${cat}`);
  }
  // 试点：R10须在首批且首批单单（提案口径，格式未验不放大批量）
  if (!batches[0].sheets?.includes('R10')) errs.push('pilot-r10-not-first-batch');
  else if (batches[0].sheets.length !== 1) errs.push('pilot-batch-not-single');
  return { valid: errs.length === 0, errs, batches: batches.length, sheets: flat.length, executable: false };
}

// 逐批累计解锁曲线：假设逐批全批准（SIM-ONLY），真调用登记台evaluate算登记步就绪类进程
export function unlockCurve(batches = PROPOSED_BATCHES) {
  const done = [];
  return batches.map(b => {
    done.push(...b.sheets);
    const ev = REG.evaluate(done.map(id => REG.simReceipt(id)));
    return {
      batch: b.batch, sheets: b.sheets, seat: b.seat,
      items: b.sheets.reduce((n, id) => n + byId[id].items.length, 0),
      cumSheets: done.length, cumRuled: ev.ruledSheets, cumReadySheets: ev.readySheets,
      cumRegistrationReadyCats: ev.registrationReadyCats, cumCalibreReadyCats: ev.calibreReadyCats,
      executable: false,
    };
  });
}

export function buildPackage() {
  const reg = REG.buildPackage();
  const plan = evaluatePlan();
  const curve = unlockCurve();
  const clone = () => JSON.parse(JSON.stringify(PROPOSED_BATCHES));
  const scenes = {
    proposed: plan,
    cFirst: evaluatePlan([...clone().slice(6), ...clone().slice(0, 6)]),
    bBeforeA: evaluatePlan([clone()[0], clone()[4], clone()[1], clone()[2], clone()[3], clone()[5], clone()[6]]),
    dualSplit: evaluatePlan(clone().map((b, i) => i === 2 ? { ...b, sheets: ['P5', 'P8', 'R8'] } : i === 3 ? { ...b, sheets: ['R5', 'P15', 'R15'] } : b)),
    duplicate: evaluatePlan(clone().map((b, i) => i === 1 ? { ...b, sheets: [...b.sheets, 'R10'] } : b)),
    missing: evaluatePlan(clone().map((b, i) => i === 6 ? { ...b, sheets: b.sheets.slice(0, 4) } : b)),
    unknown: evaluatePlan(clone().map((b, i) => i === 1 ? { ...b, sheets: [...b.sheets, 'R99'] } : b)),
    mixedRuler: evaluatePlan(clone().map((b, i) => i === 5 ? { ...b, sheets: [...b.sheets, 'C2'] } : i === 6 ? { ...b, sheets: b.sheets.slice(1) } : b)),
    commanderSeatOnC: evaluatePlan(clone().map((b, i) => i === 6 ? { ...b, seat: 'commander' } : b)),
    oversize: evaluatePlan([{ batch: 1, sheets: ['R10'], seat: 'commander' }, { batch: 2, sheets: ['R12', 'R16', 'P5', 'R5', 'P8', 'R8', 'P15'], seat: 'commander' }, { batch: 3, sheets: ['R15'], seat: 'commander' }, clone()[4], clone()[5], clone()[6]]),
    sharedLetter: evaluatePlan(clone().map((b, i) => i === 1 ? { ...b, letterRefs: { R12: 'SIM-SAME', R16: 'SIM-SAME' } } : b)),
    pilotNotFirst: evaluatePlan([clone()[1], clone()[0], ...clone().slice(2)]),
    pilotNotSingle: evaluatePlan([{ batch: 1, sheets: ['R10', 'R12'], seat: 'commander' }, { batch: 2, sheets: ['R16'], seat: 'commander' }, ...clone().slice(2)]),
    dispatcherIsCommander: evaluatePlan(clone(), 'commander'),
    emptyBatch: evaluatePlan([...clone(), { batch: 8, sheets: [], seat: 'commander' }]),
  };
  return {
    operator: 'liudi-s3', organ: 'collection+总线', date: '2026-12-23',
    batches: PROPOSED_BATCHES, batchesTotal: PROPOSED_BATCHES.length,
    sheetsTotal: REG.SHEETS.length, catsTotal: 17,
    itemsTotal: REG.SHEETS.reduce((n, s) => n + s.items.length, 0),
    commanderBatches: PROPOSED_BATCHES.filter(b => b.seat === 'commander').length,
    jamesBatches: PROPOSED_BATCHES.filter(b => b.seat === 'james').length,
    commanderSheets: REG.SHEETS.filter(s => s.ruler === 'commander').length,
    jamesSheets: REG.SHEETS.filter(s => s.ruler === 'james').length,
    maxBatchSize: Math.max(...PROPOSED_BATCHES.map(b => b.sheets.length)),
    planValid: plan.valid, planErrs: plan.errs, curve,
    upstreamRegistry: { verdict: reg.verdict, valid: REG.validate(reg).length === 0, trueReceiptsOnFile: reg.trueReceiptsOnFile },
    sceneSummary: Object.fromEntries(Object.entries(scenes).map(([k, v]) => [k, { valid: v.valid, errs: v.errs }])),
    trueDispatched: 0, trueReceiptsOnFile: 0, ruledSheets: 0, registrationReadyCats: 0,
    fingerprint: hash(JSON.stringify(PROPOSED_BATCHES.map(b => b.sheets))),
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    verdict: 'receipt-dispatch-order-awaiting-ruling',
    nextStep: '指挥官裁派发序(七批序/R10试点单批/双单同批/单批上限6/逐单独立letterRef)后按批派发,逐批回执入登记台;B口径批准不计登记就绪、C三路升James单列;派发≠批准≠登记≠首抓,登记施工另走批准通道',
  };
}

export function validate(p = buildPackage()) {
  const errs = [];
  if (p.batchesTotal !== 7 || p.sheetsTotal !== 20 || p.catsTotal !== 17 || p.itemsTotal !== 88) errs.push('totals');
  if (p.commanderBatches !== 6 || p.jamesBatches !== 1 || p.commanderSheets !== 15 || p.jamesSheets !== 5) errs.push('seat-split');
  if (p.maxBatchSize !== 5 || p.maxBatchSize > MAX_BATCH) errs.push('maxBatch');
  if (!p.planValid || p.planErrs.length) errs.push('proposed-plan-invalid');
  if (!p.upstreamRegistry.valid || p.upstreamRegistry.trueReceiptsOnFile !== 0) errs.push('upstream-registry');
  const cum = p.curve.map(c => c.cumRegistrationReadyCats);
  if (JSON.stringify(cum) !== JSON.stringify([1, 3, 5, 6, 6, 6, 6])) errs.push(`curve-registration:${cum}`);
  const cal = p.curve.map(c => c.cumCalibreReadyCats);
  if (JSON.stringify(cal) !== JSON.stringify([0, 0, 0, 0, 3, 6, 6])) errs.push(`curve-calibre:${cal}`);
  if (p.curve.at(-1).cumSheets !== 20 || p.curve.at(-1).cumReadySheets !== 20) errs.push('curve-final');
  if (p.curve.reduce((n, c) => n + c.items, 0) !== 88) errs.push('curve-items');
  const sc = p.sceneSummary;
  if (!sc.proposed.valid) errs.push('scene-proposed');
  for (const k of ['cFirst', 'bBeforeA', 'dualSplit', 'duplicate', 'missing', 'unknown', 'mixedRuler', 'commanderSeatOnC', 'oversize', 'sharedLetter', 'pilotNotFirst', 'pilotNotSingle', 'dispatcherIsCommander', 'emptyBatch'])
    if (sc[k].valid || !sc[k].errs.length) errs.push(`scene-${k}-should-reject`);
  if (!sc.dualSplit.errs.some(e => e.startsWith('dual-sheet-split'))) errs.push('dualSplit-reason');
  if (!sc.mixedRuler.errs.some(e => e.startsWith('mixed-ruler'))) errs.push('mixedRuler-reason');
  if (!sc.sharedLetter.errs.some(e => e.startsWith('shared-letterRef'))) errs.push('sharedLetter-reason');
  if (p.trueDispatched !== 0 || p.trueReceiptsOnFile !== 0 || p.ruledSheets !== 0 || p.registrationReadyCats !== 0) errs.push('true-state');
  if (p.completeThreeLocks !== '0/17' || p.registration !== '0/83') errs.push('true-numbers');
  if (p.captureAllowed || p.registered || p.captured || p.paid || p.executed || p.dispatched || p.deployed || p.accepted) errs.push('false-flag');
  if (p.ruling !== null) errs.push('ruling');
  if (p.verdict !== 'receipt-dispatch-order-awaiting-ruling') errs.push('verdict');
  return errs;
}

export function renderPage(p = buildPackage()) {
  return [
    '# S3 采集回执派发序前置（2026-12-23，未发送，待指挥官验收）', '',
    `判定：**${p.verdict}**——真派发 ${p.trueDispatched}、真回执 ${p.trueReceiptsOnFile}、已裁 ${p.ruledSheets}/${p.sheetsTotal}单、登记步就绪类 ${p.registrationReadyCats}/17。完整三锁 ${p.completeThreeLocks}、登记 ${p.registration}、captureAllowed=false。`, '',
    '| 批 | 单 | 裁席 | 项数 | 累计登记就绪类(模拟全批) | 理由 |', '|---|---|---|---|---|---|',
    ...p.batches.map((b, i) => `| ${b.batch} | ${b.sheets.join('+')} | ${b.seat} | ${p.curve[i].items} | ${p.curve[i].cumRegistrationReadyCats}/17 | ${b.why} |`),
    '',
    `总账：${p.batchesTotal}批覆${p.sheetsTotal}单${p.catsTotal}类共${p.itemsTotal}项；指挥官席 ${p.commanderBatches}批${p.commanderSheets}单、James席 ${p.jamesBatches}批${p.jamesSheets}单（C波三路单列）；单批最大 ${p.maxBatchSize} 单（提案上限${MAX_BATCH}）。`,
    '派发序语义（提案待裁）：A波唯一能到登记步就绪先行、R10试点单批验格式；双单类P+R同批双齐；B口径批准不计登记就绪后置（累计曲线批5-6登记就绪停6/17、calibre-ready升6）；C三路James单列。逐单独立letterRef（同信跨单登记台整组作废）；派发席≠裁席。',
    '', `下一步：${p.nextStep}`, '',
    '诚实边界：派发序齐≠已派发≠已裁≠已登记≠可首抓；模拟曲线非真回执，executable恒false，半锁明示不冒充完整三锁，ruling=null。', '',
  ].join('\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(a => ['--dispatch', '--send', '--register', '--capture', '--pay'].includes(a))) { console.error('refused: read-only dispatch-order precondition, no dispatch/send/registration/capture/pay'); process.exit(2); }
  const p = buildPackage(); const errs = validate(p);
  console.log(JSON.stringify({ verdict: p.verdict, batches: p.batchesTotal, sheets: p.sheetsTotal, items: p.itemsTotal, planValid: p.planValid, curveRegistration: p.curve.map(c => c.cumRegistrationReadyCats), curveCalibre: p.curve.map(c => c.cumCalibreReadyCats), fingerprint: p.fingerprint, errs }, null, 1));
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-order-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 1));
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-order-precondition-page-2026-12-23.md'), renderPage(p));
    console.log('written status+page');
  }
  if (errs.length) process.exit(1);
}
