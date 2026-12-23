// 接口卡五栏：归件=器官backup｜功能=备份回执台账总对账前置包(裁定6单+开卡15封+翻牌5+关闭1共27封必需回执跨层总台账,只读本地)｜输入=真调用card receiptLedger/DISPATCH_PLAN/PROOF_IDS+四层status回读｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不真写、不解密、不碰凭证、不弹卡。
// 真缺口:回执登记总对账只覆裁定6单27项、开卡总对账只覆15封、翻牌/关闭各判本层、派发序只覆20单批次——全链到底欠几封回执、归哪席、
// 同一letterRef跨层复用怎么挡、开卡construction-ruling与派发单裁席是否一致(S09/S12),无一处实算;同名件施工前文件0、开关账「回执台账总对账」命中0。
// 诚实口径:总对账齐≠回执已到≠已裁≠已施工≠四证齐(仍0/4);真回执在册0;逐封独立letterRef,同信跨层整组作废(提案待裁);证据只记面名不记凭证值。
import { writeFileSync, existsSync, statSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { receiptLedger } from './backup-card-precondition-total-reconciliation-2026-12-23-core.mjs';
import { DISPATCH_ITEMS, DISPATCH_PLAN } from './backup-dispatch-construction-order-precondition-2026-12-23-core.mjs';
import { PROOF_IDS } from './backup-four-evidence-flip-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const LAYERS = [
  ['ruling-registry', 'backup-receipt-registry-total-reconciliation'],
  ['card', 'backup-card-precondition-total-reconciliation'],
  ['flip', 'backup-four-evidence-flip-precondition'],
  ['close', 'backup-acceptance-close-precondition'],
  ['dispatch', 'backup-dispatch-construction-order-precondition'],
];
const batchOf = itemId => DISPATCH_PLAN.find(b => b.items.includes(itemId))?.batch ?? null;
const dispatchRulerOf = itemId => DISPATCH_ITEMS.find(i => i.id === itemId)?.ruler ?? null;
export function ledgerRows() {
  const rows = [];
  for (const id of ['S01', 'S02', 'S03', 'S04'])
    rows.push({ id: `RULING-${id}`, layer: 'ruling-registry', item: id, kind: 'ruling-sheet', rulerSeat: 'commander', onFile: 0 });
  for (const id of ['S05', 'S06'])
    rows.push({ id: `RULING-${id}`, layer: 'ruling-registry', item: id, kind: 'retained-gate-sheet', rulerSeat: 'james', onFile: 0 });
  for (const r of receiptLedger().rows)
    rows.push({ id: `CARD-${r.step}-${r.kind}`, layer: 'card', item: r.step, kind: r.kind, rulerSeat: r.rulerSeat, onFile: 0 });
  for (const p of PROOF_IDS)
    rows.push({ id: `FLIP-${p}`, layer: 'flip', item: `FLIP-${p}`, kind: 'proof-flip', rulerSeat: 'commander', onFile: 0 });
  rows.push({ id: 'FLIP-all', layer: 'flip', item: 'FLIP-all', kind: 'overall-flip', rulerSeat: 'commander', onFile: 0 });
  rows.push({ id: 'CLOSE', layer: 'close', item: 'CLOSE', kind: 'acceptance-close', rulerSeat: 'commander', onFile: 0 });
  return rows.map(r => ({ ...r, dispatchBatch: batchOf(r.item), dispatchRuler: dispatchRulerOf(r.item),
    seatConsistent: dispatchRulerOf(r.item) === r.rulerSeat }));
}
export function reconcile(rows = ledgerRows()) {
  const errs = [], notes = [];
  if (rows.length !== 27) errs.push(`total-not-27:${rows.length}`);
  const ids = new Set(rows.map(r => r.id));
  if (ids.size !== rows.length) errs.push('duplicate-ledger-id');
  for (const r of rows) {
    if (!r.dispatchBatch) errs.push(`${r.id}:dispatch-batch-missing`);
    if (r.onFile) errs.push(`${r.id}:true-receipt-claim`);
    if (!r.seatConsistent) notes.push(`${r.id}:seat-vs-dispatch-ruler-mismatch ledger=${r.rulerSeat} dispatch=${r.dispatchRuler}`);
  }
  const by = k => rows.filter(r => r[k] === 'commander').length;
  return { errs, notes, total: rows.length, commander: by('rulerSeat'), james: rows.length - by('rulerSeat'),
    layers: Object.fromEntries(LAYERS.map(([l]) => [l, rows.filter(r => r.layer === l).length])),
    seatMismatch: rows.filter(r => !r.seatConsistent).map(r => r.id) };
}
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
// 台账登记闸(SIM投影):逐封独立letterRef跨层复用整组作废/登记席≠裁席/带条件驳回不计/未知封/凭证键整拒;executable恒false
export function ledgerGate(events = [], registrar = 'liudi-s5') {
  const rows = ledgerRows(), byId = new Map(rows.map(r => [r.id, r])), invalid = [];
  const refCount = new Map();
  for (const e of events) if (e?.letterRef) refCount.set(e.letterRef, (refCount.get(e.letterRef) ?? 0) + 1);
  const counted = new Set();
  for (const e of events) {
    const row = byId.get(e?.id);
    if (!row) { invalid.push({ id: e?.id ?? null, errs: ['unknown-ledger-row'] }); continue; }
    const errs = [];
    if (FORBIDDEN.some(k => k in e)) errs.push('credential-field');
    if (!e.letterRef) errs.push('letter-ref-missing');
    if (refCount.get(e.letterRef) > 1) errs.push('duplicate-letter-ref-group-void');
    if (e.rulerSeat !== row.rulerSeat) errs.push('wrong-ruler-seat');
    if (registrar === row.rulerSeat) errs.push('registrar-equals-ruler');
    if (counted.has(e.id)) errs.push('duplicate-row');
    if (errs.length) { invalid.push({ id: e.id, errs }); continue; }
    if (e.decision === 'approved' && !(e.conditions?.length)) counted.add(e.id);
    else invalid.push({ id: e.id, errs: ['not-unconditional-approval'] });
  }
  return { counted: counted.size, countedIds: [...counted], remaining: rows.length - counted.size,
    invalid, executable: false };
}
const simAll = () => ledgerRows().map(r => ({ id: r.id, rulerSeat: r.rulerSeat, decision: 'approved', conditions: [], letterRef: 'SIM-ONLY-' + r.id, simOnly: true }));
export async function buildLedger() {
  const rows = ledgerRows(), rec = reconcile(rows);
  const upstream = LAYERS.map(([id, base]) => {
    const f = `${base}-status-2026-12-23.json`, p = join(HERE, f);
    const d = existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null;
    return { id, statusFile: f, present: Boolean(d), bytes: d ? statSync(p).size : 0,
      receiptsOnFile: d?.receiptsOnFile ?? null, fingerprint: d?.fingerprint ?? null, fourEvidence: d?.fourEvidence ?? null };
  });
  const S = (name, events, registrar) => { const g = ledgerGate(events, registrar);
    return { name, counted: g.counted, remaining: g.remaining, invalid: g.invalid.length }; };
  const all = simAll();
  const scenarios = [
    S('no-receipt', []),
    S('frontier-s01-only', all.slice(0, 1)),
    S('wave1-four-approved', all.slice(0, 4)),
    S('ruling-six-approved', all.slice(0, 6)),
    S('all-27-approved', all),
    S('all-but-close', all.slice(0, 26)),
    S('cross-layer-same-letter-ref', all.map((e, i) => i === 26 ? { ...e, letterRef: all[0].letterRef } : e)),
    S('conditional-close', all.map((e, i) => i === 26 ? { ...e, conditions: ['SIM条件'] } : e)),
    S('james-row-ruled-by-commander', [{ ...all[4], rulerSeat: 'commander' }]),
    S('registrar-is-commander', all.slice(0, 1), 'commander'),
    S('credential-field', [{ ...all[0], secret: 'SIM' }]),
    S('unknown-row', [{ id: 'RULING-S99', rulerSeat: 'commander', decision: 'approved', letterRef: 'SIM-ONLY-X' }]),
  ];
  const fingerprint = sha(rows.map(r => `${r.id}:${r.rulerSeat}:${r.dispatchBatch}`).join('|')).slice(0, 12);
  return { kind: 'backup-receipt-ledger-total-reconciliation-precondition', date: '2026-12-23', operator: 'liudi-s5', organ: 'backup',
    rows, totalRequired: rec.total, commanderRequired: rec.commander, jamesRequired: rec.james, layerCounts: rec.layers,
    seatMismatch: rec.seatMismatch, reconcileErrs: rec.errs, reconcileNotes: rec.notes, upstream,
    receiptsOnFile: 0, countedNow: ledgerGate([]).counted, remainingNow: rec.total, scenarios, fingerprint,
    fourEvidence: '0/4', judgement: 'receipt-ledger-reconciled-awaiting-receipts',
    boundary: '总对账齐≠回执已到≠已裁≠已施工≠四证齐(仍0/4);真回执在册0,逐封独立letterRef跨层复用整组作废,带条件/驳回不计,S09/S12卡席与派发裁席不一致待指挥官裁口径',
    executed: false, dispatched: false, registered: false, cardShown: false, remoteWritten: false, decrypted: false,
    mounted: false, workflowModified: false, credentialTouched: false, deployed: false, accepted: false, closed: false, sent: false, ruling: null };
}
export function validateLedger(d) {
  const errs = [];
  if (d.totalRequired !== 27 || d.commanderRequired !== 19 || d.jamesRequired !== 8) errs.push('totals-mismatch');
  if (d.receiptsOnFile !== 0 || d.countedNow !== 0) errs.push('true-receipt-claim');
  if (d.fourEvidence !== '0/4') errs.push('four-evidence-mismatch');
  if (d.reconcileErrs?.length) errs.push('reconcile-errs:' + d.reconcileErrs.join(','));
  if (d.upstream?.some(u => !u.present || u.receiptsOnFile !== 0)) errs.push('upstream-status-mismatch');
  for (const k of ['executed', 'dispatched', 'registered', 'cardShown', 'remoteWritten', 'decrypted', 'accepted', 'closed', 'sent'])
    if (d[k]) errs.push(k + '-must-be-false');
  if (d.ruling !== null) errs.push('ruling-must-be-null');
  return errs;
}
export function renderPage(d) {
  return `# 备份回执台账总对账前置包(2026-12-23,未发送)\n\n必需回执 ${d.totalRequired} 封(指挥官 ${d.commanderRequired}/James ${d.jamesRequired}),真回执在册 ${d.receiptsOnFile},四证 ${d.fourEvidence}。\n席位不一致待裁:${d.seatMismatch.join(', ') || '无'}。\n判定:${d.judgement}。${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--execute') || process.argv.includes('--dispatch')) { console.error('refused: precondition only'); process.exit(2); }
  const d = await buildLedger();
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-ledger-total-reconciliation-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2) + '\n');
    writeFileSync(join(HERE, 'backup-receipt-ledger-total-reconciliation-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ totalRequired: d.totalRequired, commander: d.commanderRequired, james: d.jamesRequired,
    seatMismatch: d.seatMismatch, receiptsOnFile: d.receiptsOnFile, fingerprint: d.fingerprint, errs: validateLedger(d) }));
  process.exit(1); // 四证0/4报警态
}
