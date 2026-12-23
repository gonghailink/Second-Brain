// 接口卡五栏：归件=器官backup｜功能=备份四证第一波四裁定回执登记前置包(四裁回执登记层:逐裁登记态/改批缓办解锁语义/重复信与重复裁作废/登记席≠裁席/事件哈希链/喂施工序闸,只读本地)｜输入=真调用首波派单SHEETS+validateReceipt与施工序前置gate/STEP_DESKS｜输出=登记投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不真写、不真登记、不解密、不碰凭证、不部署不发送。
// 真缺口:派单包有四裁19项与回执格式、施工序前置有14步回执闸,但两层之间无登记层——指挥官四封回执回来往哪登记、
// approve-with-changes算不算解锁、defer/reject登记成什么态、同一裁两封/同一信引用两裁怎么判、登记人能不能是裁席本人,
// 无一处实算;回执到了只能手工拼数。本包补登记层,不复制判定(逐项校验与步闸全真调用上游)。
// 诚实口径:登记前置齐≠回执已到≠已裁≠可施工;真回执在册0;只有整裁approve且conditions空才喂闸解锁,
// 改批=已裁待返工不解锁,缓办/驳回=已裁未批准不解锁;ready只给施工资格,施工另走批准通道+保留域闸。
import { writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SHEETS, validateReceipt as validateSheetReceipt, RECEIPT_SCHEMA } from './backup-first-wave-ruling-dispatch-2026-12-23-core.mjs';
import { gate, STEP_DESKS, buildPrecondition, validatePrecondition } from './backup-four-evidence-true-evidence-construction-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
export const REGISTRAR = 'liudi-s5';
// 登记态语义(提案,待指挥官裁):整裁approve+无条件=approved-unlock;改批=ruled-changes-pending-rework;
// 缓办=ruled-deferred;驳回=ruled-rejected;无回执=pending-ruling。后三者与改批都不喂闸。
export function sheetState(receipt) {
  if (!receipt) return 'pending-ruling';
  if (receipt.decision === 'approve' && !(receipt.conditions?.length)) return 'approved-unlock';
  if (receipt.decision === 'approve') return 'ruled-conditional-pending'; // approve带条件:派单schema许填,施工序闸拒conditional,不解锁
  if (receipt.decision === 'approve-with-changes') return 'ruled-changes-pending-rework';
  if (receipt.decision === 'defer') return 'ruled-deferred';
  return 'ruled-rejected';
}
// 登记一批回执(干跑投影,不落真登记册):逐封真调用派单校验器;同裁多封整组作废;同letterRef跨裁整组作废;
// 登记席须≠裁席commander(自裁自登记整拒);凭证类键整拒。作废组不占登记态,回pending-ruling如实标。
export function registerReceipts(receipts = [], registrar = REGISTRAR) {
  const invalid = [];
  const bySheet = new Map();
  for (const r of receipts) {
    const sheet = SHEETS.find(s => s.stepId === r?.sheetId);
    if (!sheet) { invalid.push({ sheetId: r?.sheetId ?? null, errs: ['unknown-sheet'] }); continue; }
    const errs = [...validateSheetReceipt(sheet, r).errors];
    for (const k of Object.keys(r)) if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) errs.push('forbidden-key:' + k);
    if (registrar === r.ruler) errs.push('registrar-equals-ruler');
    if (errs.length) { invalid.push({ sheetId: r.sheetId, errs }); continue; }
    if (bySheet.has(r.sheetId)) bySheet.get(r.sheetId).push(r); else bySheet.set(r.sheetId, [r]);
  }
  for (const [k, v] of [...bySheet.entries()]) if (v.length > 1) {
    invalid.push({ sheetId: k, errs: ['duplicate-sheet-receipt-group-void'] }); bySheet.delete(k);
  }
  const refSeen = new Map();
  for (const [k, v] of bySheet) {
    const ref = v[0].letterRef;
    if (refSeen.has(ref)) {
      invalid.push({ sheetId: k, errs: ['duplicate-letter-ref-group-void'] });
      invalid.push({ sheetId: refSeen.get(ref), errs: ['duplicate-letter-ref-group-void'] });
      bySheet.delete(k); bySheet.delete(refSeen.get(ref));
    } else refSeen.set(ref, k);
  }
  const rows = SHEETS.map(s => {
    const r = bySheet.get(s.stepId)?.[0] ?? null;
    return { sheetId: s.stepId, title: s.title, items: s.items.length, desks: STEP_DESKS[s.stepId],
      unlocks: s.unlocks, excludedRetained: s.excludedRetained,
      state: sheetState(r), decision: r?.decision ?? null, letterRef: r?.letterRef ?? null,
      itemApproved: r ? r.itemDecisions.filter(d => d.decision === 'approve-proposal').length : 0 };
  });
  // 只有approved-unlock喂施工序闸;闸真调用上游,executable恒false
  const gateReceipts = rows.filter(r => r.state === 'approved-unlock')
    .map(r => ({ stepId: r.sheetId, ruler: 'commander', decision: 'approved', letterRef: r.letterRef }));
  const g = gate(gateReceipts);
  // 登记事件哈希链(投影):逐裁登记态入链,链尖可复算
  let prev = 'genesis';
  const events = rows.map(r => {
    const hash = createHash('sha256').update(`${prev}|${r.sheetId}|${r.state}|${r.letterRef ?? ''}`).digest('hex').slice(0, 12);
    const ev = { sheetId: r.sheetId, state: r.state, prev, hash }; prev = hash; return ev;
  });
  return { rows, invalid, events, chainTip: prev,
    ruledCount: rows.filter(r => r.state !== 'pending-ruling').length,
    unlockCount: rows.filter(r => r.state === 'approved-unlock').length,
    readySteps: g.readyCount, gateInvalid: g.invalid.length, executable: false };
}
const simReceipt = (sheetId, decision = 'approve', extra = {}) => {
  const sheet = SHEETS.find(s => s.stepId === sheetId);
  const itemDecisions = sheet.items.map((i, idx) => {
    if (decision === 'approve') return { itemId: i.id, decision: 'approve-proposal' };
    if (decision === 'approve-with-changes') return idx === 0
      ? { itemId: i.id, decision: 'approve-with-changes', note: 'SIM改口径' }
      : { itemId: i.id, decision: 'approve-proposal' };
    return { itemId: i.id, decision, note: 'SIM理由' };
  });
  return { sheetId, ruler: 'commander', decision, itemDecisions, conditions: [],
    ruledAt: '2026-12-23T00:00:00+08:00', letterRef: 'SIM-ONLY-' + sheetId, simOnly: true, ...extra };
};
export async function buildRegistry() {
  const pre = await buildPrecondition();
  const real = registerReceipts([]);
  const S = (name, receipts, registrar) => { const r = registerReceipts(receipts, registrar);
    return { name, ruled: r.ruledCount, unlock: r.unlockCount, ready: r.readySteps, invalid: r.invalid.length }; };
  const all = ['S01', 'S02', 'S03', 'S04'];
  const scenarios = [
    S('no-receipt', []),
    S('one-approved', [simReceipt('S01')]),
    S('wave1-all-approved', all.map(id => simReceipt(id))),
    S('one-changes-rest-approved', [simReceipt('S01', 'approve-with-changes'), ...all.slice(1).map(id => simReceipt(id))]),
    S('one-deferred-rest-approved', [simReceipt('S02', 'defer'), ...all.filter(id => id !== 'S02').map(id => simReceipt(id))]),
    S('one-rejected-rest-approved', [simReceipt('S03', 'reject'), ...all.filter(id => id !== 'S03').map(id => simReceipt(id))]),
    S('approve-with-conditions', [simReceipt('S01', 'approve', { conditions: ['SIM条件'] })]),
    S('duplicate-sheet', [simReceipt('S01'), simReceipt('S01', 'approve', { letterRef: 'SIM-ONLY-OTHER' })]),
    S('duplicate-letter-ref', [simReceipt('S01'), simReceipt('S02', 'approve', { letterRef: 'SIM-ONLY-S01' })]),
    S('wrong-ruler-james', [simReceipt('S01', 'approve', { ruler: 'james' })]),
    S('registrar-is-ruler', [simReceipt('S01')], 'commander'),
    S('missing-item', [(() => { const r = simReceipt('S04'); r.itemDecisions = r.itemDecisions.slice(1); return r; })()]),
  ];
  const fingerprint = createHash('sha256')
    .update(real.rows.map(r => `${r.sheetId}:${r.items}:${r.desks.join(',')}:${r.state}`).join('|')).digest('hex').slice(0, 12);
  return {
    kind: 'backup-first-wave-ruling-receipt-registry-precondition', date: '2026-12-23', operator: REGISTRAR,
    sheets: real.rows.length, totalItems: real.rows.reduce((a, r) => a + r.items, 0),
    rows: real.rows, chainTip: real.chainTip,
    receiptsOnFile: 0, ruledCount: real.ruledCount, unlockCount: real.unlockCount, readySteps: real.readySteps,
    receiptFields: RECEIPT_SCHEMA.fields,
    upstreamPreconditionErrs: validatePrecondition(pre), upstreamReadySteps: pre.readySteps,
    scenarios, fingerprint, fourEvidence: '0/4', satisfiedCount: 0,
    judgement: 'receipt-registry-precondition-mapped-awaiting-wave1-receipts',
    boundary: '登记前置齐≠回执已到≠已裁≠可施工≠四证齐(仍0/4);真回执在册0,改批/缓办/驳回/带条件都不解锁,ready只给施工资格',
    executed: false, registered: false, remoteWritten: false, deleted: false, deployed: false, accepted: false,
    sent: false, decrypted: false, credentialTouched: false, mounted: false, workflowModified: false, ruling: null,
  };
}
export function validateRegistry(d) {
  const errs = [];
  if (d.sheets !== 4 || d.totalItems !== 19) errs.push('四裁/19项未齐');
  if (d.rows.map(r => r.sheetId).join(',') !== 'S01,S02,S03,S04') errs.push('裁序不对');
  if (d.rows.some(r => r.state !== 'pending-ruling' || r.letterRef !== null)) errs.push('登记态冒充已裁');
  if (d.receiptsOnFile !== 0 || d.ruledCount !== 0 || d.unlockCount !== 0 || d.readySteps !== 0) errs.push('回执/解锁/ready冒充');
  if (d.fourEvidence !== '0/4' || d.satisfiedCount !== 0) errs.push('四证冒充');
  if (d.upstreamPreconditionErrs.length) errs.push('上游前置validate红');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  if (sc['wave1-all-approved']?.ready !== 4 || sc['wave1-all-approved']?.unlock !== 4) errs.push('模拟四裁全批ready非4');
  if (sc['one-changes-rest-approved']?.ready !== 3) errs.push('改批未挡解锁');
  if (sc['one-deferred-rest-approved']?.ready !== 3) errs.push('缓办未挡解锁');
  if (sc['one-rejected-rest-approved']?.ready !== 3) errs.push('驳回未挡解锁');
  if (sc['approve-with-conditions']?.unlock !== 0) errs.push('带条件批准未挡');
  if (sc['duplicate-sheet']?.unlock !== 0 || sc['duplicate-letter-ref']?.unlock !== 0) errs.push('重复未作废');
  if (sc['wrong-ruler-james']?.invalid !== 1 || sc['registrar-is-ruler']?.invalid !== 1) errs.push('错席未挡');
  if (d.executed || d.registered || d.remoteWritten || d.decrypted || d.accepted || d.ruling !== null) errs.push('冒充已执行/已登记/验收/已裁');
  return errs;
}
export function renderPage(d) {
  const rows = d.rows.map(r => `| ${r.sheetId} | ${r.title} | ${r.items} | ${r.desks.join('/')} | 解锁${r.unlocks.join('/')} | ${r.state} |`).join('\n');
  return `# 备份四证第一波四裁定回执登记前置一页 2026-12-23（未发送,待指挥官验收）\n\n四裁${d.totalItems}项、真回执在册${d.receiptsOnFile}、已裁${d.ruledCount}/4、解锁${d.unlockCount}、ready${d.readySteps}、四证${d.fourEvidence}。\n\n| 裁 | 标题 | 项 | 登记台 | 解锁 | 登记态 |\n|---|---|---|---|---|---|\n${rows}\n\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--execute', '--register', '--send', '--delete', '--decrypt', '--mount', '--write-remote', '--dispatch'].includes(x))) { console.error('拒绝:登记前置包只读本地,不真登记'); process.exit(2); }
  const d = await buildRegistry();
  const errs = validateRegistry(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-first-wave-ruling-receipt-registry-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2));
    writeFileSync(join(HERE, 'backup-first-wave-ruling-receipt-registry-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ sheets: d.sheets, totalItems: d.totalItems, rows: d.rows.map(r => `${r.sheetId}:${r.state}`),
    scenarios: d.scenarios, judgement: d.judgement, fingerprint: d.fingerprint, validateErrs: errs }, null, 2));
  if (errs.length) process.exit(1);
  process.exitCode = 1; // 四证0/4报警态
}
