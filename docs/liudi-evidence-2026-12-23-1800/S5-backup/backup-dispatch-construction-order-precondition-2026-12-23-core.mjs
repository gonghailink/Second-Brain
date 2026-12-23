// 接口卡五栏：归件=器官backup｜功能=备份派发施工序前置包(20件派发单分批序/逐批解锁曲线/派发计划闸,只读本地)｜输入=真调用施工序STEPS+前置gate+翻牌PROOF_IDS｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不真派发、不真写、不解密、不碰凭证、不弹卡。
// 真缺口:全链总对账只证七层齐、前沿=首波四裁S01-S04——14施工步+翻牌5+关闭1共20件派发单谁先派、分几批、
// James保留域单混不混指挥官批、单批塞多少、一信批多单回执引用怎么算、逐批批完解锁几步,无一处实算;
// 同名件施工前文件0、开关账「派发施工序」命中0。本包真调用gate()算逐批解锁,不复制判定、不改上游本体。
// 诚实口径:派发序齐≠已派发≠已裁≠已施工≠四证齐(仍0/4);模拟曲线非真回执,executable恒false。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STEPS, topoWaves } from './backup-four-evidence-construction-order-2026-12-23-core.mjs';
import { gate, STEP_CARDS } from './backup-four-evidence-true-evidence-construction-precondition-2026-12-23-core.mjs';
import { PROOF_IDS } from './backup-four-evidence-flip-precondition-2026-12-23-core.mjs';
import { buildChain, validateChain } from './backup-full-chain-total-reconciliation-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
// 派发单台账:14施工步+翻牌5(四证+总翻)+关闭1=20单;裁席:保留域闸S05/S06=james,其余commander(S09/S12施工卡涉保留域另注)
export const DISPATCH_ITEMS = [
  ...STEPS.map(s => ({ id: s.id, kind: 'step', phase: s.phase, ruler: s.phase === 'retained-gate' ? 'james' : 'commander',
    retained: s.retained, deps: [...s.deps], cards: STEP_CARDS[s.id] ?? 0 })),
  ...PROOF_IDS.map(p => ({ id: 'FLIP-' + p, kind: 'flip', phase: 'flip', ruler: 'commander', retained: false, deps: ['S14'], cards: 0 })),
  { id: 'FLIP-all', kind: 'flip', phase: 'flip', ruler: 'commander', retained: false, deps: PROOF_IDS.map(p => 'FLIP-' + p), cards: 0 },
  { id: 'CLOSE', kind: 'close', phase: 'close', ruler: 'commander', retained: false, deps: ['FLIP-all'], cards: 0 },
];
// 派发批序(提案待指挥官裁):首波四裁试点批→James保留域单列升报→施工三批→回读→翻牌→关闭;单批上限6
export const MAX_BATCH = 6;
export const DISPATCH_PLAN = [
  { batch: 1, seat: 'commander', items: ['S01', 'S02', 'S03', 'S04'], note: '首波四裁前沿批,验回执格式' },
  { batch: 2, seat: 'james', items: ['S05', 'S06'], note: '保留域单列升报,不混指挥官批' },
  { batch: 3, seat: 'commander', items: ['S07', 'S08', 'S09'], note: '施工批一(S09卡涉保留域)' },
  { batch: 4, seat: 'commander', items: ['S10', 'S11'], note: '施工批二' },
  { batch: 5, seat: 'commander', items: ['S12', 'S13'], note: '施工批三(S12卡涉保留域)' },
  { batch: 6, seat: 'commander', items: ['S14'], note: '回读总验收单批' },
  { batch: 7, seat: 'commander', items: [...PROOF_IDS.map(p => 'FLIP-' + p), 'FLIP-all'], note: '翻牌批' },
  { batch: 8, seat: 'commander', items: ['CLOSE'], note: '验收关闭单批' },
];
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
// 派发计划闸:逐名拒违规计划,executable恒false,ready只给派发资格
export function validatePlan(plan, opts = {}) {
  const errs = [];
  if (!Array.isArray(plan) || !plan.length) return ['plan-empty'];
  const byId = new Map(DISPATCH_ITEMS.map(i => [i.id, i]));
  const seen = new Map(); // id -> batch
  const letterRefs = opts.letterRefs ?? {};
  for (const b of plan) {
    if (!b.items?.length) errs.push(`batch${b.batch}:empty-batch`);
    if ((b.items?.length ?? 0) > MAX_BATCH) errs.push(`batch${b.batch}:batch-over-limit-${MAX_BATCH}`);
    if (b.dispatchSeat && b.dispatchSeat === b.seat) errs.push(`batch${b.batch}:dispatch-seat-equals-ruler`);
    for (const id of b.items ?? []) {
      const item = byId.get(id);
      if (!item) { errs.push(`batch${b.batch}:unknown-item-${id}`); continue; }
      if (seen.has(id)) errs.push(`duplicate-item-${id}`);
      seen.set(id, b.batch);
      if (item.ruler !== b.seat) errs.push(`batch${b.batch}:ruler-mixed-${id}-want-${item.ruler}`);
      if (b.seat === 'commander' && item.phase === 'retained-gate') errs.push(`batch${b.batch}:retained-in-commander-batch-${id}`);
    }
  }
  for (const item of DISPATCH_ITEMS) if (!seen.has(item.id)) errs.push(`missing-item-${item.id}`);
  for (const item of DISPATCH_ITEMS) for (const d of item.deps)
    if (seen.has(item.id) && seen.has(d) && seen.get(d) > seen.get(item.id))
      errs.push(`dep-order-violation-${item.id}-before-${d}`);
  const refs = Object.entries(letterRefs);
  const refCount = {};
  for (const [, r] of refs) refCount[r] = (refCount[r] ?? 0) + 1;
  for (const [id, r] of refs) if (refCount[r] > 1) errs.push(`shared-letter-ref-${id}`);
  for (const k of Object.keys(opts)) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('forbidden-key:' + k);
  if (opts.executable === true) errs.push('executable-claim-forbidden');
  return errs;
}
const R = id => { const s = STEPS.find(x => x.id === id);
  return { stepId: id, ruler: s.phase === 'retained-gate' ? 'james' : 'commander', decision: 'approved', letterRef: 'SIM-ONLY-' + id, simOnly: true }; };
// 逐批累计解锁曲线(SIM-ONLY假设逐批全批准,真调用gate判施工步ready;翻牌/关闭批不增施工步)
export function unlockCurve(plan = DISPATCH_PLAN) {
  const receipts = []; const curve = [];
  for (const b of plan) {
    for (const id of b.items) if (STEPS.some(s => s.id === id)) receipts.push(R(id));
    curve.push({ batch: b.batch, seat: b.seat, items: b.items.length, readySteps: gate(receipts).readyCount });
  }
  return curve;
}
export async function buildDispatch() {
  const chain = await buildChain();
  const { waves, criticalPath } = topoWaves(STEPS);
  const curve = unlockCurve();
  const planErrs = validatePlan(DISPATCH_PLAN);
  const fingerprint = sha(DISPATCH_PLAN.map(b => b.batch + ':' + b.seat + ':' + b.items.join(',')).join('|')).slice(0, 12);
  return { kind: 'backup-dispatch-construction-order-precondition', date: '2026-12-23', operator: 'liudi-s5',
    items: DISPATCH_ITEMS.length, stepItems: STEPS.length, flipItems: PROOF_IDS.length + 1, closeItems: 1,
    batches: DISPATCH_PLAN.length, commanderBatches: DISPATCH_PLAN.filter(b => b.seat === 'commander').length,
    jamesBatches: DISPATCH_PLAN.filter(b => b.seat === 'james').length,
    maxBatchSize: Math.max(...DISPATCH_PLAN.map(b => b.items.length)), maxBatchLimit: MAX_BATCH,
    plan: DISPATCH_PLAN, planErrs, curve, waves: waves.map(w => w.length), criticalPath,
    totalCards: DISPATCH_ITEMS.reduce((a, i) => a + i.cards, 0),
    retainedItems: DISPATCH_ITEMS.filter(i => i.retained).map(i => i.id),
    chainValidateErrs: validateChain(chain), chainLayers: chain.layerCount, frontier: chain.frontier,
    dispatchedOnFile: 0, receiptsOnFile: 0, readySteps: gate([]).readyCount,
    fourEvidence: '0/4', overallFlipped: false, readyForClose: false, fingerprint,
    judgement: 'dispatch-order-mapped-awaiting-commander-ruling',
    boundary: '派发序齐≠已派发≠已裁≠已施工≠四证齐(仍0/4);模拟曲线非真回执,逐单独立letterRef,裁前不派发不弹卡',
    executed: false, dispatched: false, registered: false, remoteWritten: false, decrypted: false, mounted: false,
    workflowModified: false, credentialTouched: false, deployed: false, accepted: false, closed: false, sent: false, ruling: null };
}
export function validateDispatch(d) {
  const errs = [];
  if (d.items !== 20 || d.stepItems !== 14 || d.flipItems !== 5 || d.closeItems !== 1) errs.push('派发单台账漂移');
  if (d.batches !== 8 || d.commanderBatches !== 7 || d.jamesBatches !== 1) errs.push('批数/裁席漂移');
  if (d.maxBatchSize > d.maxBatchLimit) errs.push('单批超上限');
  if (d.planErrs.length) errs.push('派发计划闸未过:' + d.planErrs.join(','));
  const ready = d.curve.map(c => c.readySteps);
  if (JSON.stringify(ready) !== JSON.stringify([4, 6, 9, 11, 13, 14, 14, 14])) errs.push('解锁曲线漂移:' + ready.join(','));
  if (d.totalCards !== 5) errs.push('批准卡总数漂移');
  if (d.chainValidateErrs.length || d.chainLayers !== 7) errs.push('全链上游漂移');
  if (d.dispatchedOnFile || d.receiptsOnFile || d.readySteps) errs.push('真派发/回执/ready冒充');
  if (d.fourEvidence !== '0/4' || d.overallFlipped || d.readyForClose) errs.push('四证/关闭冒充');
  if (d.executed || d.dispatched || d.accepted || d.closed || d.ruling !== null) errs.push('冒充已执行/派发/验收/关闭/已裁');
  return errs;
}
export function renderPage(d) {
  return `# 备份派发施工序一页 2026-12-23（未发送,待指挥官验收）\n\n${d.items}单${d.batches}批(指挥官${d.commanderBatches}/James${d.jamesBatches})、解锁曲线${d.curve.map(c => c.readySteps).join('→')}、四证${d.fourEvidence}。\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--dispatch') || process.argv.includes('--execute')) { console.error('拒绝:只读前置包不真派发不真写'); process.exit(2); }
  const d = await buildDispatch();
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-dispatch-construction-order-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2) + '\n');
    writeFileSync(join(HERE, 'backup-dispatch-construction-order-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ judgement: d.judgement, items: d.items, batches: d.batches,
    curve: d.curve.map(c => c.readySteps), fourEvidence: d.fourEvidence, fingerprint: d.fingerprint, errs: validateDispatch(d) }));
  process.exit(1); // 四证0/4报警态
}
