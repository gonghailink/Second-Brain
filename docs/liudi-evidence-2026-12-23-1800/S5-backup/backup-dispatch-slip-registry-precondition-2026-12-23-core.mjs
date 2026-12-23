// 接口卡五栏：归件=器官backup｜功能=备份派发派单登记前置包(8批派单规格逐批写死单据/裁席/派单席/逐单独立letterRef/前置批门槛/指纹钉版,登记闸+派发资格闸,只读本地)｜输入=真调用DISPATCH_PLAN/ITEMS+validatePlan/totalOrderNodes+validateTotalOrder/ledgerRows｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不解密、不碰凭证、不弹卡。
// 真缺口:派发施工序只排20单8批、全链总序只排20节点顺序——每批派单登记规格无一处实算:
// 逐批派单须写死哪些单据/裁席/派单席≠裁席/逐单独立letterRef/前置批回执门槛/预期回执封数/指纹怎样钉防漂移,
// 哪批登记齐才喂派发资格,保留域批2(James)与S09/S12席位不一致6封在派单面怎样登记,夜里/离线挂哪批,单登记会不会误判可派;
// 同名件施工前文件0、开关账「派发派单登记」命中0。本包真调用上游判定聚合,不复制判定、不改上游本体。
// 诚实口径:登记册齐≠已登记≠已派发≠已裁≠已施工≠四证齐(仍0/4);executable恒false,ready只给派发资格。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DISPATCH_ITEMS, DISPATCH_PLAN, validatePlan } from './backup-dispatch-construction-order-precondition-2026-12-23-core.mjs';
import { totalOrderNodes, validateTotalOrder, PROPOSED_ORDER } from './backup-full-chain-total-order-precondition-2026-12-23-core.mjs';
import { ledgerRows } from './backup-receipt-ledger-total-reconciliation-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
// 8批派单规格(提案待指挥官定版):逐批写死单据/裁席/派单席/独立letterRef/前置批/预期回执/卡/判据
export function slipSpecs() {
  const nodes = totalOrderNodes(), byId = new Map(nodes.map(n => [n.id, n]));
  return DISPATCH_PLAN.map(b => {
    const items = b.items.map(id => byId.get(id));
    const spec = {
      batch: b.batch, rulerSeat: b.seat, dispatchSeat: 'liudi-s5', note: b.note,
      items: [...b.items], itemCount: b.items.length,
      retainedItems: items.filter(n => n.retained).map(n => n.id),
      expectedReceipts: items.reduce((a, n) => a + n.receipts, 0),
      seatMismatchReceipts: items.reduce((a, n) => a + n.seatMismatchReceipts, 0),
      cards: items.reduce((a, n) => a + n.cards, 0),
      criteria: items.reduce((a, n) => a + n.criteria, 0),
      priorBatches: DISPATCH_PLAN.filter(x => x.batch < b.batch).map(x => x.batch),
      independentLetterRefPerItem: true, registrarNotRuler: true,
      precondition: b.batch === 1 ? 'frontier-no-prior-batch' : 'prior-batches-receipt-complete',
    };
    spec.specHash = sha(JSON.stringify({ ...spec, specHash: undefined })).slice(0, 12);
    return spec;
  });
}
// 规格闸:逐名拒漂移/混席/缺条款/凭证键/可执行宣称
export function validateSlipSpec(spec) {
  const errs = [], want = slipSpecs().find(s => s.batch === spec?.batch);
  if (!want) return [`unknown-batch-${spec?.batch}`];
  if (spec.rulerSeat !== want.rulerSeat) errs.push(`batch${spec.batch}:ruler-seat-mismatch`);
  if (spec.dispatchSeat === spec.rulerSeat) errs.push(`batch${spec.batch}:dispatch-seat-equals-ruler`);
  if (JSON.stringify(spec.items) !== JSON.stringify(want.items)) errs.push(`batch${spec.batch}:items-mismatch`);
  if (spec.expectedReceipts !== want.expectedReceipts) errs.push(`batch${spec.batch}:expected-receipts-mismatch`);
  if (!spec.independentLetterRefPerItem) errs.push(`batch${spec.batch}:independent-letter-ref-missing`);
  if (!spec.registrarNotRuler) errs.push(`batch${spec.batch}:registrar-not-ruler-missing`);
  if (JSON.stringify(spec.priorBatches) !== JSON.stringify(want.priorBatches)) errs.push(`batch${spec.batch}:prior-batches-mismatch`);
  if (spec.specHash !== want.specHash) errs.push(`batch${spec.batch}:spec-hash-drift`);
  for (const k of Object.keys(spec)) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('forbidden-key:' + k);
  if (spec.executable === true) errs.push('executable-claim-forbidden');
  if (spec.dispatched === true) errs.push('dispatched-claim-forbidden');
  return errs;
}
// 登记闸:须回执信件引用+规格指纹对版+登记席≠裁席;重复/同信跨批/漂移整拒该条,逐批喂派发闸非全有全无
export function registerSlips(events = []) {
  const specs = new Map(slipSpecs().map(s => [s.batch, s]));
  const registered = [], invalid = [], seenBatch = new Set(), seenRef = new Set();
  for (const e of events) {
    const spec = specs.get(e.batch); let why = null;
    if (!spec) why = 'unknown-batch';
    else if (!e.letterRef) why = 'letter-ref-missing';
    else if (seenBatch.has(e.batch)) why = 'duplicate-batch';
    else if (seenRef.has(e.letterRef)) why = 'shared-letter-ref-across-batches';
    else if (e.specHash !== spec.specHash) why = 'spec-hash-drift';
    else if (e.registrarSeat === spec.rulerSeat) why = 'registrar-equals-ruler';
    else if (Object.keys(e).some(k => FORBIDDEN.some(f => k.toLowerCase().includes(f)))) why = 'forbidden-key';
    else if (e.dispatched === true) why = 'dispatched-claim-forbidden';
    if (why) { invalid.push({ batch: e.batch, why }); continue; }
    seenBatch.add(e.batch); seenRef.add(e.letterRef); registered.push(e.batch);
  }
  return { registered, invalid };
}
// 派发资格闸:登记齐∩前置批回执齐(模拟输入)∩本地验过∩非夜里;离线挂清单不连环重试;ready只给资格
export function dispatchGate({ registered = [], completedBatches = [], night = false, offline = false, localVerified = true } = {}) {
  const specs = slipSpecs(), reg = new Set(registered), done = new Set(completedBatches);
  const frontier = specs.filter(s => reg.has(s.batch) && !done.has(s.batch) && s.priorBatches.every(p => done.has(p))).map(s => s.batch);
  if (night || !localVerified) return { readyBatches: [], hangBatches: [], frontier };
  if (offline) return { readyBatches: [], hangBatches: frontier, frontier };
  return { readyBatches: frontier, hangBatches: [], frontier };
}
const regEvent = s => ({ batch: s.batch, letterRef: 'SIM-ONLY-slip-' + s.batch, registrarSeat: 'liudi-s5', specHash: s.specHash, simOnly: true });
export async function buildSlipRegistry() {
  const specs = slipSpecs(), ledger = ledgerRows();
  const all = specs.map(regEvent);
  const scenes = [
    ['no-registration', dispatchGate({})],
    ['only-batch1-registered', dispatchGate({ registered: registerSlips([all[0]]).registered })],
    ['all-registered-no-completion', dispatchGate({ registered: registerSlips(all).registered })],
    ['all-registered-batch1-complete', dispatchGate({ registered: registerSlips(all).registered, completedBatches: [1] })],
    ['all-registered-batches1-2-complete', dispatchGate({ registered: registerSlips(all).registered, completedBatches: [1, 2] })],
    ['all-registered-all-but-last-complete', dispatchGate({ registered: registerSlips(all).registered, completedBatches: [1, 2, 3, 4, 5, 6, 7] })],
    ['night', dispatchGate({ registered: registerSlips(all).registered, night: true })],
    ['offline-hang', dispatchGate({ registered: registerSlips(all).registered, offline: true })],
    ['local-unverified', dispatchGate({ registered: registerSlips(all).registered, localVerified: false })],
    ['duplicate-registration', registerSlips([all[0], all[0]])],
    ['shared-letter-ref', registerSlips([all[0], { ...all[1], letterRef: all[0].letterRef }])],
    ['hash-drift', registerSlips([{ ...all[0], specHash: 'deadbeef0000' }])],
    ['registrar-equals-ruler', registerSlips([{ ...all[0], registrarSeat: 'commander' }])],
    ['unknown-batch', registerSlips([{ ...all[0], batch: 99 }])],
  ].map(([name, r]) => ({ name, readyBatches: r.readyBatches ?? null, hangBatches: r.hangBatches ?? null,
    registered: r.registered ?? null, invalid: r.invalid ?? null }));
  const fingerprint = sha(specs.map(s => `${s.batch}:${s.rulerSeat}:${s.items.join(',')}:${s.expectedReceipts}:${s.specHash}`).join('|')).slice(0, 12);
  return {
    kind: 'backup-dispatch-slip-registry-precondition', date: '2026-12-23',
    operator: 'liudi-s5', organ: 'backup', specs, scenes,
    totalBatches: specs.length,
    commanderBatches: specs.filter(s => s.rulerSeat === 'commander').length,
    jamesBatches: specs.filter(s => s.rulerSeat === 'james').length,
    totalItems: specs.reduce((a, s) => a + s.itemCount, 0),
    dispatchItems: DISPATCH_ITEMS.length,
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0), ledgerTotal: ledger.length,
    seatMismatchReceipts: specs.reduce((a, s) => a + s.seatMismatchReceipts, 0),
    seatMismatchBatches: specs.filter(s => s.seatMismatchReceipts > 0).map(s => s.batch),
    totalCards: specs.reduce((a, s) => a + s.cards, 0),
    totalCriteria: specs.reduce((a, s) => a + s.criteria, 0),
    specErrors: specs.flatMap(validateSlipSpec),
    uniqueHashes: new Set(specs.map(s => s.specHash)).size,
    planErrs: validatePlan(DISPATCH_PLAN), orderErrs: validateTotalOrder(PROPOSED_ORDER),
    fingerprint,
    trueRegistrations: 0, trueDispatched: 0, readyNow: 0, fourEvidence: '0/4',
    judgement: 'dispatch-slip-registry-precondition-awaiting-registration',
    boundary: '登记册齐≠已登记≠已派发≠已裁≠已施工≠四证齐(仍0/4);批2保留域James单列,S09/S12席位不一致6封在批3/5单列待指挥官裁,逐单独立letterRef,裁前不派发不弹卡不真写',
    executed: false, dispatched: false, registered: false, cardShown: false, remoteWritten: false,
    decrypted: false, mounted: false, workflowModified: false, credentialTouched: false,
    deployed: false, accepted: false, closed: false, sent: false, ruling: null,
  };
}
export function validateSlipRegistry(d) {
  const errs = [];
  if (d.totalBatches !== 8 || d.commanderBatches !== 7 || d.jamesBatches !== 1) errs.push('批数/裁席漂移');
  if (d.totalItems !== 20 || d.dispatchItems !== 20) errs.push('单据台账漂移');
  if (d.expectedReceipts !== 27 || d.ledgerTotal !== 27) errs.push('预期回执漂移');
  if (d.seatMismatchReceipts !== 6 || d.seatMismatchBatches.join(',') !== '3,5') errs.push('席位不一致登记漂移');
  if (d.totalCards !== 5 || d.totalCriteria !== 34) errs.push('卡/判据漂移');
  if (d.specErrors.length || d.uniqueHashes !== 8) errs.push('规格闸/指纹漂移');
  if (d.planErrs.length || d.orderErrs.length) errs.push('上游派发/总序闸未过');
  const sc = Object.fromEntries(d.scenes.map(s => [s.name, s]));
  const ready = n => (sc[n]?.readyBatches ?? []).join(',');
  if (ready('no-registration') !== '') errs.push('无登记误判ready');
  if (ready('only-batch1-registered') !== '1') errs.push('只登记批1场景漂移');
  if (ready('all-registered-no-completion') !== '1') errs.push('全登记无前置完成应只ready批1');
  if (ready('all-registered-batch1-complete') !== '2') errs.push('批1完成场景漂移');
  if (ready('all-registered-batches1-2-complete') !== '3') errs.push('批1-2完成场景漂移');
  if (ready('all-registered-all-but-last-complete') !== '8') errs.push('末批场景漂移');
  if (ready('night') !== '' || ready('local-unverified') !== '') errs.push('夜里/未验误判ready');
  if (ready('offline-hang') !== '' || (sc['offline-hang']?.hangBatches ?? []).join(',') !== '1') errs.push('离线挂单漂移');
  for (const n of ['duplicate-registration', 'shared-letter-ref', 'hash-drift', 'registrar-equals-ruler', 'unknown-batch'])
    if (!(sc[n]?.invalid?.length > 0)) errs.push(n + '未挡');
  if (d.trueRegistrations || d.trueDispatched || d.readyNow || d.fourEvidence !== '0/4') errs.push('真数漂移');
  for (const k of ['executed', 'dispatched', 'registered', 'cardShown', 'accepted', 'closed'])
    if (d[k] !== false) errs.push(`${k}须false`);
  if (d.ruling !== null) errs.push('ruling须null');
  return errs;
}
export function renderPage(d) {
  return `# 备份派发派单登记前置包(2026-12-23,未发送)\n\n判定 ${d.judgement};${d.totalBatches}批(指挥官${d.commanderBatches}/James${d.jamesBatches})、单据${d.totalItems}、预期回执${d.expectedReceipts}封在册0、卡${d.totalCards}、判据${d.totalCriteria}、席位不一致${d.seatMismatchReceipts}封(批${d.seatMismatchBatches.join('/')})待裁、真登记0、真派发0、四证0/4。\n\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--execute', '--dispatch', '--register', '--show-card', '--close', '--send'].includes(x))) {
    console.error('拒绝:派发派单登记前置包只读本地不派发不登记不真写'); process.exit(2);
  }
  const d = await buildSlipRegistry();
  const errs = validateSlipRegistry(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-dispatch-slip-registry-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2) + '\n');
    writeFileSync(join(HERE, 'backup-dispatch-slip-registry-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ judgement: d.judgement, batches: d.totalBatches, items: d.totalItems,
    expectedReceipts: d.expectedReceipts, seatMismatchBatches: d.seatMismatchBatches,
    fourEvidence: d.fourEvidence, fingerprint: d.fingerprint, validateErrs: errs }, null, 2));
  process.exit(1); // 四证0/4报警态
}
