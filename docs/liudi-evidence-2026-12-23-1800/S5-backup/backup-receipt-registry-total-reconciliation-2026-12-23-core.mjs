// 接口卡五栏：归件=器官backup｜功能=备份回执登记层总对账包(第一波四裁登记层+保留域S05S06登记层跨层总对账:合并登记态/同信跨层作废/合并解锁与ready/共享登记台,只读本地)｜输入=真调用两登记层buildRegistry+validateRegistry+register函数与施工序gate｜输出=总对账投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不真写、不真登记、不解密、不碰凭证、不部署不发送。
// 真缺口:两登记层逐层交付后无总对账面——六单27项合并登记态、同一letterRef跨指挥官层与James层怎么判、
// 两层合并解锁/ready多少、netdisk-sync与decrypt-reverify两台被两层共享会不会双记、五件套是否齐,无一处实算。
// 本包跨层聚合,不复制判定(逐封校验/登记态/步闸全真调用上游),跨层同信整组作废为本层新增闸(提案待裁)。
// 诚实口径:总对账齐≠回执已到≠已裁≠James已放行≠可施工≠四证齐;真回执在册0;只有整单approve且conditions空才解锁;
// ready只给施工资格,真写/真解密另走批准通道+保留域放行;回执只记面名不记凭证值。
import { writeFileSync, statSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildRegistry as buildWave1, validateRegistry as validateWave1, registerReceipts } from './backup-first-wave-ruling-receipt-registry-precondition-2026-12-23-core.mjs';
import { buildRegistry as buildRetained, validateRegistry as validateRetained, registerGateReceipts } from './backup-retained-s05s06-receipt-registry-precondition-2026-12-23-core.mjs';
import { SHEETS } from './backup-first-wave-ruling-dispatch-2026-12-23-core.mjs';
import { GATE_SHEETS } from './backup-james-retained-gate-dispatch-2026-12-23-core.mjs';
import { gate } from './backup-four-evidence-true-evidence-construction-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
export const REGISTRAR = 'liudi-s5';
const WAVE1_IDS = SHEETS.map(s => s.stepId);
const RETAINED_IDS = GATE_SHEETS.map(s => s.stepId);
const RULER = Object.fromEntries([...WAVE1_IDS.map(id => [id, 'commander']), ...RETAINED_IDS.map(id => [id, 'james'])]);

// 跨层登记一批回执(干跑投影):先查同letterRef跨层重复整组作废,再分层真调用上游登记函数;
// 合并ready真调用施工序gate(全部approved-unlock行按各自裁席喂闸),executable恒false。
export function registerAll(receipts = [], registrar = REGISTRAR) {
  const invalid = [];
  const known = receipts.filter(r => RULER[r?.sheetId]);
  for (const r of receipts) if (!RULER[r?.sheetId]) invalid.push({ sheetId: r?.sheetId ?? null, errs: ['unknown-sheet'] });
  const refLayers = new Map();
  for (const r of known) {
    const layer = WAVE1_IDS.includes(r.sheetId) ? 'wave1' : 'retained';
    if (!refLayers.has(r.letterRef)) refLayers.set(r.letterRef, new Set());
    refLayers.get(r.letterRef).add(layer);
  }
  const crossRefs = new Set([...refLayers.entries()].filter(([, v]) => v.size > 1).map(([k]) => k));
  const kept = [];
  for (const r of known) {
    if (crossRefs.has(r.letterRef)) invalid.push({ sheetId: r.sheetId, errs: ['cross-layer-duplicate-letter-ref-group-void'] });
    else kept.push(r);
  }
  const w = registerReceipts(kept.filter(r => WAVE1_IDS.includes(r.sheetId)), registrar);
  const upstream = w.rows.filter(r => r.state === 'approved-unlock')
    .map(r => ({ stepId: r.sheetId, ruler: 'commander', decision: 'approved', letterRef: r.letterRef }));
  const t = registerGateReceipts(kept.filter(r => RETAINED_IDS.includes(r.sheetId)), registrar, upstream);
  const rows = [...w.rows.map(r => ({ ...r, layer: 'wave1-commander', ruler: 'commander' })),
    ...t.rows.map(r => ({ ...r, layer: 'retained-james', ruler: 'james' }))];
  const gateReceipts = rows.filter(r => r.state === 'approved-unlock')
    .map(r => ({ stepId: r.sheetId, ruler: r.ruler, decision: 'approved', letterRef: r.letterRef }));
  const g = gate(gateReceipts);
  let prev = 'genesis';
  const events = rows.map(r => {
    const hash = createHash('sha256').update(`${prev}|${r.layer}|${r.sheetId}|${r.state}|${r.letterRef ?? ''}`).digest('hex').slice(0, 12);
    const ev = { sheetId: r.sheetId, layer: r.layer, state: r.state, prev, hash }; prev = hash; return ev;
  });
  return { rows, events, chainTip: prev, invalid: [...invalid, ...w.invalid, ...t.invalid],
    ruledCount: rows.filter(r => !r.state.startsWith('pending')).length,
    unlockCount: rows.filter(r => r.state === 'approved-unlock').length,
    readySteps: g.readyCount, readyIds: g.rows.filter(r => r.ready).map(r => r.id),
    gateInvalid: g.invalid.length, executable: false };
}
const sim = (sheetId, decision = 'approve', extra = {}) => {
  const sheet = [...SHEETS, ...GATE_SHEETS].find(s => s.stepId === sheetId);
  const itemDecisions = sheet.items.map((i, idx) => {
    if (decision === 'approve') return { itemId: i.id, decision: 'approve-proposal' };
    if (decision === 'approve-with-changes') return idx === 0
      ? { itemId: i.id, decision: 'approve-with-changes', note: 'SIM改口径' }
      : { itemId: i.id, decision: 'approve-proposal' };
    return { itemId: i.id, decision, note: 'SIM理由' };
  });
  return { sheetId, ruler: RULER[sheetId], decision, itemDecisions, conditions: [],
    ruledAt: '2026-12-23T00:00:00+08:00', letterRef: 'SIM-ONLY-' + sheetId, simOnly: true, ...extra };
};
const ALL = [...WAVE1_IDS, ...RETAINED_IDS];
const LAYERS = [
  { id: 'wave1-commander', ruler: 'commander', base: 'backup-first-wave-ruling-receipt-registry-precondition',
    core: 'backup-first-wave-ruling-receipt-registry-precondition-2026-12-23-core.mjs',
    verify: 'verify-backup-first-wave-ruling-receipt-registry-precondition-2026-12-23.mjs' },
  { id: 'retained-james', ruler: 'james', base: 'backup-retained-s05s06-receipt-registry-precondition',
    core: 'backup-retained-s05s06-receipt-registry-precondition-2026-12-23-core.mjs',
    verify: 'verify-backup-retained-s05s06-receipt-registry-precondition-2026-12-23.mjs' },
];
function fivePieces(layer) {
  const files = [layer.core, layer.verify, `${layer.base}-status-2026-12-23.json`,
    `${layer.base}-page-2026-12-23.md`, `${layer.base}-evidence-2026-12-23.md`];
  return files.map(f => ({ file: f, present: existsSync(join(HERE, f)),
    bytes: existsSync(join(HERE, f)) ? statSync(join(HERE, f)).size : 0 }));
}
export async function buildTotal() {
  const w = await buildWave1(); const t = buildRetained();
  const real = registerAll([]);
  const S = (name, receipts, registrar) => { const r = registerAll(receipts, registrar);
    return { name, ruled: r.ruledCount, unlock: r.unlockCount, ready: r.readySteps, readyIds: r.readyIds, invalid: r.invalid.length }; };
  const scenarios = [
    S('no-receipt', []),
    S('wave1-all-approved', WAVE1_IDS.map(id => sim(id))),
    S('retained-only-approved', RETAINED_IDS.map(id => sim(id))),
    S('all-six-approved', ALL.map(id => sim(id))),
    S('cross-layer-duplicate-letter-ref', [sim('S03'), sim('S05', 'approve', { letterRef: 'SIM-ONLY-S03' })]),
    S('s01-changes-rest-approved', [sim('S01', 'approve-with-changes'), ...ALL.slice(1).map(id => sim(id))]),
    S('s03-deferred-s05-approved-rest-approved', [sim('S01'), sim('S02'), sim('S03', 'defer'), sim('S04'), sim('S05'), sim('S06')]),
    S('s06-rejected-rest-approved', [...ALL.slice(0, 5).map(id => sim(id)), sim('S06', 'reject')]),
    S('approve-with-conditions-s05', [...WAVE1_IDS.map(id => sim(id)), sim('S05', 'approve', { conditions: ['SIM条件'] })]),
    S('wrong-ruler-s05-commander', [sim('S05', 'approve', { ruler: 'commander' })]),
    S('registrar-is-james', [sim('S05')], 'james'),
    S('registrar-is-commander', [sim('S01')], 'commander'),
    S('credential-field-s06', [sim('S06', 'approve', { secret: 'SIM' })]),
    S('unknown-sheet', [{ sheetId: 'S99', ruler: 'commander', decision: 'approve', letterRef: 'SIM-ONLY-S99' }]),
  ];
  const deskUse = {};
  for (const r of real.rows) for (const d of r.desks) (deskUse[d] ??= []).push(r.sheetId);
  const layers = LAYERS.map((l, i) => {
    const src = i === 0 ? w : t; const pieces = fivePieces(l);
    return { id: l.id, ruler: l.ruler, sheets: src.sheets, totalItems: src.totalItems,
      receiptsOnFile: src.receiptsOnFile, ruledCount: src.ruledCount, unlockCount: src.unlockCount,
      chainTip: src.chainTip, fingerprint: src.fingerprint, judgement: src.judgement,
      validateErrs: i === 0 ? validateWave1(src) : validateRetained(src),
      pieces, piecesPresent: pieces.filter(p => p.present).length,
      piecesBytes: pieces.reduce((a, p) => a + p.bytes, 0) };
  });
  const fingerprint = createHash('sha256')
    .update(real.rows.map(r => `${r.layer}:${r.sheetId}:${r.items}:${r.desks.join(',')}:${r.state}`).join('|')).digest('hex').slice(0, 12);
  return {
    kind: 'backup-receipt-registry-total-reconciliation', date: '2026-12-23', operator: REGISTRAR,
    layers, sheets: real.rows.length, totalItems: real.rows.reduce((a, r) => a + r.items, 0),
    commanderSheets: WAVE1_IDS.length, jamesSheets: RETAINED_IDS.length,
    rows: real.rows, chainTip: real.chainTip, deskUse,
    uniqueDesks: Object.keys(deskUse).length,
    sharedDesks: Object.entries(deskUse).filter(([, v]) => v.length > 1).map(([k, v]) => ({ desk: k, sheets: v })),
    receiptsOnFile: 0, ruledCount: real.ruledCount, unlockCount: real.unlockCount, readySteps: real.readySteps,
    scenarios, fingerprint, fourEvidence: '0/4', satisfiedCount: 0,
    judgement: 'receipt-registry-layers-reconciled-awaiting-receipts',
    boundary: '总对账齐≠回执已到≠已裁≠James已放行≠可真写/真解密≠四证齐(仍0/4);真回执在册0,同信跨层整组作废,改批/缓办/驳回/带条件都不解锁,共享登记台不双记,ready只给施工资格',
    executed: false, registered: false, remoteWritten: false, deleted: false, deployed: false, accepted: false,
    sent: false, decrypted: false, credentialTouched: false, mounted: false, workflowModified: false, ruling: null,
  };
}
export function validateTotal(d) {
  const errs = [];
  if (d.sheets !== 6 || d.totalItems !== 27) errs.push('六单/27项未齐');
  if (d.commanderSheets !== 4 || d.jamesSheets !== 2) errs.push('裁席分账不对');
  if (d.rows.map(r => r.sheetId).join(',') !== 'S01,S02,S03,S04,S05,S06') errs.push('单序不对');
  if (d.rows.some(r => !r.state.startsWith('pending') || r.letterRef !== null)) errs.push('登记态冒充已裁');
  if (d.receiptsOnFile !== 0 || d.ruledCount !== 0 || d.unlockCount !== 0 || d.readySteps !== 0) errs.push('回执/解锁/ready冒充');
  if (d.layers.some(l => l.validateErrs.length || l.piecesPresent !== 5)) errs.push('上游validate红或五件套缺');
  if (d.uniqueDesks !== 4 || d.sharedDesks.length !== 2) errs.push('共享登记台对账不对');
  if (d.fourEvidence !== '0/4' || d.satisfiedCount !== 0) errs.push('四证冒充');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  if (sc['wave1-all-approved']?.ready !== 4 || sc['wave1-all-approved']?.unlock !== 4) errs.push('第一波全批ready非4');
  if (sc['retained-only-approved']?.unlock !== 2 || sc['retained-only-approved']?.ready !== 0) errs.push('只批保留闸未挡ready');
  if (sc['all-six-approved']?.ready !== 6 || sc['all-six-approved']?.unlock !== 6) errs.push('六单全批ready非6');
  if (sc['cross-layer-duplicate-letter-ref']?.unlock !== 0 || sc['cross-layer-duplicate-letter-ref']?.invalid !== 2) errs.push('同信跨层未作废');
  if (sc['s01-changes-rest-approved']?.unlock !== 5 || sc['s01-changes-rest-approved']?.ready !== 5) errs.push('改批未挡解锁');
  if (sc['s03-deferred-s05-approved-rest-approved']?.unlock !== 5 || sc['s03-deferred-s05-approved-rest-approved']?.ready !== 4) errs.push('上游缓办未挡保留闸ready');
  if (sc['s06-rejected-rest-approved']?.unlock !== 5 || sc['s06-rejected-rest-approved']?.ready !== 5) errs.push('驳回未挡解锁');
  if (sc['approve-with-conditions-s05']?.unlock !== 4) errs.push('带条件批准未挡');
  if (sc['wrong-ruler-s05-commander']?.invalid !== 1) errs.push('错席未挡');
  if (sc['registrar-is-james']?.invalid !== 1 || sc['registrar-is-commander']?.invalid !== 1) errs.push('登记席=裁席未挡');
  if (sc['credential-field-s06']?.invalid !== 1 || sc['unknown-sheet']?.invalid !== 1) errs.push('凭证字段/未知单未挡');
  if (d.executed || d.registered || d.remoteWritten || d.decrypted || d.accepted || d.ruling !== null) errs.push('冒充已执行/已登记/验收/已裁');
  return errs;
}
export function renderPage(d) {
  const rows = d.rows.map(r => `| ${r.sheetId} | ${r.layer} | ${r.ruler} | ${r.title} | ${r.items} | ${r.desks.join('/')} | 解锁${r.unlocks.join('/')} | ${r.state} |`).join('\n');
  return `# 备份回执登记层总对账一页 2026-12-23（未发送,待指挥官验收）\n\n六单${d.totalItems}项(指挥官${d.commanderSheets}单+James${d.jamesSheets}单)、真回执在册${d.receiptsOnFile}、已裁${d.ruledCount}/6、解锁${d.unlockCount}、ready${d.readySteps}、四证${d.fourEvidence}。共享登记台${d.sharedDesks.map(s => s.desk).join('/')}不双记。\n\n| 单 | 层 | 裁席 | 标题 | 项 | 登记台 | 解锁 | 登记态 |\n|---|---|---|---|---|---|---|---|\n${rows}\n\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--execute', '--register', '--send', '--delete', '--decrypt', '--mount', '--write-remote', '--dispatch'].includes(x))) { console.error('拒绝:总对账包只读本地,不真登记'); process.exit(2); }
  const d = await buildTotal();
  const errs = validateTotal(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-registry-total-reconciliation-status-2026-12-23.json'), JSON.stringify(d, null, 2));
    writeFileSync(join(HERE, 'backup-receipt-registry-total-reconciliation-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ sheets: d.sheets, totalItems: d.totalItems, rows: d.rows.map(r => `${r.sheetId}:${r.state}`),
    sharedDesks: d.sharedDesks, scenarios: d.scenarios, judgement: d.judgement, fingerprint: d.fingerprint, validateErrs: errs }, null, 2));
  if (errs.length) process.exit(1);
  process.exitCode = 1; // 四证0/4报警态
}
