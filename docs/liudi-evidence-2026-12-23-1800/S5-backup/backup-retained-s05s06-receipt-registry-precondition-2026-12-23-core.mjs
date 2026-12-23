// 接口卡五栏：归件=器官backup｜功能=备份保留域S05S06回执登记前置包(James两闸回执登记层:逐闸登记态/改批缓办解锁语义/重复信与重复闸作废/登记席≠James裁席/事件哈希链/喂施工序闸,只读本地)｜输入=真调用保留闸派单GATE_SHEETS+validateGateReceipt与施工序前置gate/STEP_DESKS｜输出=登记投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不真写、不真登记、不解密、不碰凭证、不部署不发送。
// 真缺口:保留闸派单包有S05/S06两闸8项与James回执格式、施工序前置有14步回执闸、第一波四裁已有登记层,
// 但保留域两闸无登记层——James放行回执回来往哪登记、approve-with-changes算不算解锁S10/S11、defer/reject登记成什么态、
// 同一闸两封/同一信引用两闸怎么判、登记人能不能是James本人、只批保留闸不批上游S03/S04时ready多少,无一处实算。
// 本包补登记层,不复制判定(逐项校验与步闸全真调用上游)。
// 诚实口径:登记前置齐≠回执已到≠James已放行≠可真写/真解密;真回执在册0;只有整闸approve且conditions空才喂闸,
// 改批=已裁待返工不解锁,缓办/驳回=已裁未放行不解锁,带条件=条件未满足不解锁;保留闸批了上游指挥官裁未齐ready仍0;
// ready只给施工资格,真写/真解密另走批准通道+席位分离;回执只记面名不记凭证值。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GATE_SHEETS, validateGateReceipt, GATE_RECEIPT_SCHEMA } from './backup-james-retained-gate-dispatch-2026-12-23-core.mjs';
import { gate, STEP_DESKS } from './backup-four-evidence-true-evidence-construction-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential', 'plaintext', 'key'];
export const REGISTRAR = 'liudi-s5';
// 登记态语义(提案,待指挥官裁):整闸approve+无条件=approved-unlock;改批=ruled-changes-pending-rework;
// 缓办=ruled-deferred;驳回=ruled-rejected;带条件批准=ruled-conditional-pending;无回执=pending-james-ruling。
export function gateState(receipt) {
  if (!receipt) return 'pending-james-ruling';
  if (receipt.decision === 'approve' && !(receipt.conditions?.length)) return 'approved-unlock';
  if (receipt.decision === 'approve') return 'ruled-conditional-pending';
  if (receipt.decision === 'approve-with-changes') return 'ruled-changes-pending-rework';
  if (receipt.decision === 'defer') return 'ruled-deferred';
  return 'ruled-rejected';
}
// 登记一批James回执(干跑投影,不落真登记册):逐封真调用派单校验器;同闸多封整组作废;同letterRef跨闸整组作废;
// 登记席须≠裁席james(自放行自登记整拒);凭证类键整拒。upstreamReceipts=上游指挥官步回执(模拟喂闸用,真状态恒空)。
export function registerGateReceipts(receipts = [], registrar = REGISTRAR, upstreamReceipts = []) {
  const invalid = [];
  const bySheet = new Map();
  for (const r of receipts) {
    const sheet = GATE_SHEETS.find(s => s.stepId === r?.sheetId);
    if (!sheet) { invalid.push({ sheetId: r?.sheetId ?? null, errs: ['unknown-gate-sheet'] }); continue; }
    const errs = [...validateGateReceipt(sheet, r).errors];
    for (const k of Object.keys(r)) if (FORBIDDEN.some(f => k.toLowerCase() === f)) errs.push('forbidden-key:' + k);
    if (registrar === r.ruler) errs.push('registrar-equals-ruler');
    if (errs.length) { invalid.push({ sheetId: r.sheetId, errs: [...new Set(errs)] }); continue; }
    if (bySheet.has(r.sheetId)) bySheet.get(r.sheetId).push(r); else bySheet.set(r.sheetId, [r]);
  }
  for (const [k, v] of [...bySheet.entries()]) if (v.length > 1) {
    invalid.push({ sheetId: k, errs: ['duplicate-gate-receipt-group-void'] }); bySheet.delete(k);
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
  const rows = GATE_SHEETS.map(s => {
    const r = bySheet.get(s.stepId)?.[0] ?? null;
    return { sheetId: s.stepId, title: s.title, items: s.items.length, desks: STEP_DESKS[s.stepId],
      dependsOn: s.dependsOn, unlocks: s.unlocks,
      state: gateState(r), decision: r?.decision ?? null, letterRef: r?.letterRef ?? null,
      itemApproved: r ? r.itemDecisions.filter(d => d.decision === 'approve-proposal').length : 0 };
  });
  // 只有approved-unlock喂施工序闸(ruler=james保留席);闸真调用上游,executable恒false
  const gateReceipts = [...upstreamReceipts, ...rows.filter(r => r.state === 'approved-unlock')
    .map(r => ({ stepId: r.sheetId, ruler: 'james', decision: 'approved', letterRef: r.letterRef }))];
  const g = gate(gateReceipts);
  let prev = 'genesis';
  const events = rows.map(r => {
    const hash = createHash('sha256').update(`${prev}|${r.sheetId}|${r.state}|${r.letterRef ?? ''}`).digest('hex').slice(0, 12);
    const ev = { sheetId: r.sheetId, state: r.state, prev, hash }; prev = hash; return ev;
  });
  return { rows, invalid, events, chainTip: prev,
    ruledCount: rows.filter(r => r.state !== 'pending-james-ruling').length,
    unlockCount: rows.filter(r => r.state === 'approved-unlock').length,
    readySteps: g.readyCount, readyIds: g.rows.filter(r => r.ready).map(r => r.id),
    gateInvalid: g.invalid.length, executable: false };
}
const simReceipt = (sheetId, decision = 'approve', extra = {}) => {
  const sheet = GATE_SHEETS.find(s => s.stepId === sheetId);
  const itemDecisions = sheet.items.map((i, idx) => {
    if (decision === 'approve') return { itemId: i.id, decision: 'approve-proposal' };
    if (decision === 'approve-with-changes') return idx === 0
      ? { itemId: i.id, decision: 'approve-with-changes', note: 'SIM改范围' }
      : { itemId: i.id, decision: 'approve-proposal' };
    return { itemId: i.id, decision, note: 'SIM理由' };
  });
  return { sheetId, ruler: 'james', decision, itemDecisions, conditions: [],
    ruledAt: '2026-12-23T00:00:00+08:00', letterRef: 'SIM-ONLY-' + sheetId, simOnly: true, ...extra };
};
const up = id => ({ stepId: id, ruler: 'commander', decision: 'approved', letterRef: 'SIM-ONLY-' + id, simOnly: true });
export function buildRegistry() {
  const real = registerGateReceipts([]);
  const S = (name, receipts, registrar, upstream) => { const r = registerGateReceipts(receipts, registrar, upstream);
    return { name, ruled: r.ruledCount, unlock: r.unlockCount, ready: r.readySteps, readyIds: r.readyIds, invalid: r.invalid.length }; };
  const scenarios = [
    S('no-receipt', []),
    S('s05-approved-no-upstream', [simReceipt('S05')]),
    S('s05-approved-with-s03', [simReceipt('S05')], REGISTRAR, [up('S03')]),
    S('both-approved-with-upstreams', [simReceipt('S05'), simReceipt('S06')], REGISTRAR, [up('S03'), up('S04')]),
    S('s05-changes-s06-approved', [simReceipt('S05', 'approve-with-changes'), simReceipt('S06')], REGISTRAR, [up('S03'), up('S04')]),
    S('s06-deferred', [simReceipt('S05'), simReceipt('S06', 'defer')], REGISTRAR, [up('S03'), up('S04')]),
    S('s05-rejected', [simReceipt('S05', 'reject'), simReceipt('S06')], REGISTRAR, [up('S03'), up('S04')]),
    S('approve-with-conditions', [simReceipt('S05', 'approve', { conditions: ['SIM条件'] })], REGISTRAR, [up('S03')]),
    S('duplicate-gate', [simReceipt('S05'), simReceipt('S05', 'approve', { letterRef: 'SIM-ONLY-OTHER' })]),
    S('duplicate-letter-ref', [simReceipt('S05'), simReceipt('S06', 'approve', { letterRef: 'SIM-ONLY-S05' })]),
    S('wrong-ruler-commander', [simReceipt('S05', 'approve', { ruler: 'commander' })]),
    S('registrar-is-james', [simReceipt('S05')], 'james'),
    S('missing-item', [(() => { const r = simReceipt('S06'); r.itemDecisions = r.itemDecisions.slice(1); return r; })()]),
    S('credential-field', [simReceipt('S05', 'approve', { secret: 'SIM' })]),
  ];
  const fingerprint = createHash('sha256')
    .update(real.rows.map(r => `${r.sheetId}:${r.items}:${r.desks.join(',')}:${r.dependsOn}:${r.unlocks.join(',')}:${r.state}`).join('|')).digest('hex').slice(0, 12);
  return {
    kind: 'backup-retained-s05s06-receipt-registry-precondition', date: '2026-12-23', operator: REGISTRAR,
    sheets: real.rows.length, totalItems: real.rows.reduce((a, r) => a + r.items, 0),
    rows: real.rows, chainTip: real.chainTip,
    receiptsOnFile: 0, ruledCount: real.ruledCount, unlockCount: real.unlockCount, readySteps: real.readySteps,
    receiptFields: GATE_RECEIPT_SCHEMA.fields,
    scenarios, fingerprint, fourEvidence: '0/4', satisfiedCount: 0,
    judgement: 'retained-receipt-registry-precondition-mapped-awaiting-james-receipts',
    boundary: '登记前置齐≠回执已到≠James已放行≠可真写/真解密≠四证齐(仍0/4);真回执在册0,改批/缓办/驳回/带条件都不解锁,保留闸批了上游未齐ready仍0,ready只给施工资格',
    executed: false, registered: false, remoteWritten: false, deleted: false, deployed: false, accepted: false,
    sent: false, decrypted: false, credentialTouched: false, mounted: false, workflowModified: false, ruling: null,
  };
}
export function validateRegistry(d) {
  const errs = [];
  if (d.sheets !== 2 || d.totalItems !== 8) errs.push('两闸/8项未齐');
  if (d.rows.map(r => r.sheetId).join(',') !== 'S05,S06') errs.push('闸序不对');
  if (d.rows.some(r => r.state !== 'pending-james-ruling' || r.letterRef !== null)) errs.push('登记态冒充已放行');
  if (d.receiptsOnFile !== 0 || d.ruledCount !== 0 || d.unlockCount !== 0 || d.readySteps !== 0) errs.push('回执/解锁/ready冒充');
  if (d.fourEvidence !== '0/4' || d.satisfiedCount !== 0) errs.push('四证冒充');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  if (sc['s05-approved-no-upstream']?.unlock !== 1 || sc['s05-approved-no-upstream']?.ready !== 0) errs.push('只批保留闸未挡ready');
  if (sc['s05-approved-with-s03']?.ready !== 2) errs.push('上游齐ready非2');
  if (sc['both-approved-with-upstreams']?.ready !== 4 || sc['both-approved-with-upstreams']?.unlock !== 2) errs.push('两闸全批ready非4');
  if (sc['s05-changes-s06-approved']?.ready !== 3 || sc['s05-changes-s06-approved']?.unlock !== 1) errs.push('改批未挡解锁');
  if (sc['s06-deferred']?.unlock !== 1 || sc['s05-rejected']?.unlock !== 1) errs.push('缓办/驳回未挡');
  if (sc['approve-with-conditions']?.unlock !== 0) errs.push('带条件批准未挡');
  if (sc['duplicate-gate']?.unlock !== 0 || sc['duplicate-letter-ref']?.unlock !== 0) errs.push('重复未作废');
  if (sc['wrong-ruler-commander']?.invalid !== 1 || sc['registrar-is-james']?.invalid !== 1) errs.push('错席未挡');
  if (sc['missing-item']?.invalid !== 1 || sc['credential-field']?.invalid !== 1) errs.push('缺项/凭证字段未挡');
  if (d.executed || d.registered || d.remoteWritten || d.decrypted || d.accepted || d.ruling !== null) errs.push('冒充已执行/已登记/验收/已裁');
  return errs;
}
export function renderPage(d) {
  const rows = d.rows.map(r => `| ${r.sheetId} | ${r.title} | ${r.items} | 依赖${r.dependsOn} | ${r.desks.join('/')} | 解锁${r.unlocks.join('/')} | ${r.state} |`).join('\n');
  return `# 备份保留域S05S06回执登记前置一页 2026-12-23（未发送,待指挥官验收）\n\n两闸${d.totalItems}项、真回执在册${d.receiptsOnFile}、已裁${d.ruledCount}/2、解锁${d.unlockCount}、ready${d.readySteps}、四证${d.fourEvidence}。谁裁恒James。\n\n| 闸 | 标题 | 项 | 上游 | 登记台 | 解锁 | 登记态 |\n|---|---|---|---|---|---|---|\n${rows}\n\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--execute', '--register', '--send', '--delete', '--decrypt', '--mount', '--write-remote', '--dispatch'].includes(x))) { console.error('拒绝:登记前置包只读本地,不真登记'); process.exit(2); }
  const d = buildRegistry();
  const errs = validateRegistry(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-retained-s05s06-receipt-registry-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2));
    writeFileSync(join(HERE, 'backup-retained-s05s06-receipt-registry-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ sheets: d.sheets, totalItems: d.totalItems, rows: d.rows.map(r => `${r.sheetId}:${r.state}`),
    scenarios: d.scenarios, judgement: d.judgement, fingerprint: d.fingerprint, validateErrs: errs }, null, 2));
  if (errs.length) process.exit(1);
  process.exitCode = 1; // 四证0/4报警态
}
