// 套餐15稿补丁执行前置包（S6续真缺口，只读本地不执行补丁不追加不点亮）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游缺口处置 buildDisposition()/validateDisposition()（35件
//        补丁计划+内存模拟清零+30文件指纹，只读真调用不复制判定）；
//        上游追加回执闸 validateReceipt()（patch-execution 归指挥官席，
//        真回执在册0，样本仅 SIM-ONLY）；口径 CMD20261223052/053 +
//        LIUDI20261223081，price=null
//  输出：补丁执行前置面——逐类落点（真写31件落12文件：status 13件/
//        7文件、html按钮18件/5文件；verify别名登记4件只登记不改名
//        不落写）+ 执行序提案六步（快照→status→html→别名登记→
//        复扫回读→不符回滚，全有或全无）+ 执行闸
//        patchExecutionGate()（指挥官补丁回执批准+指纹全对版+快照
//        引用+合并卡计划+回读计划+回滚计划齐才
//        ready-for-patch-execution-construction，executable 恒 false，
//        ready 只给施工资格，真执行另走批准通道）；判定
//        patch-execution-precondition-awaiting-receipt
//  字段：landing{writeItems,writeFiles,statusItems,statusFiles,htmlItems,
//        htmlFiles,registerOnlyItems,perFile[]}；steps[]；gate{status,
//        ready,blockers[]}；scenarios[]；receiptsOnFile=0；
//        executedPatches=0/35；pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/charging/accepted=false
//  错误态：bad_receipt/seat_mismatch/conditional_approval_not_accepted/
//        fingerprint_drift:*/snapshot_ref_missing/merged_card_missing/
//        readback_plan_missing/rollback_plan_missing/partial_execution_
//        forbidden/price_not_null/bad_verdict 逐名
//  验收数：verify-package-panel-patch-execution-precondition.mjs 全过
// 边界：只读本地合成样机前置干跑；不执行35件补丁不改上游节稿不追加
//       驾驶舱本体不点亮不部署不公开不收费不登记不自销账；模拟回执标
//       SIM-ONLY 非真信；补丁执行回执与执行序待指挥官裁，价格/收款
//       开通升 James，军师API不外卖。
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDisposition, validateDisposition }
  from './package-panel-append-gap-disposition-core.mjs';
import { validateReceipt }
  from './package-panel-append-receipt-gate-dryrun-core.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));

// 执行序提案（仅提案，指挥官裁定前不执行；全有或全无，部分执行整拒回滚）
export const EXECUTION_STEPS_PROPOSAL = [
  { step: 1, id: 'pre-patch-snapshot', items: 0, files: 12,
    detail: '12个真写文件执行前快照留存+指纹登记' },
  { step: 2, id: 'status-field-patches', items: 13, files: 7,
    detail: 'panelLit补字段6+organ命名统一7，落7个status文件' },
  { step: 3, id: 'html-button-disable', items: 18, files: 5,
    detail: '未禁用按钮加disabled 18件，落5个html文件，fail-closed' },
  { step: 4, id: 'verify-alias-register', items: 4, files: 0,
    detail: 'verify短名别名登记4件，只登记不改名不断证据引用' },
  { step: 5, id: 'rescan-readback', items: 0, files: 0,
    detail: '复扫panelLit缺0/未禁用按钮0/organ命名1种+上游verify复跑' },
  { step: 6, id: 'rollback-on-mismatch', items: 0, files: 12,
    detail: '任一复扫不符整批回滚至快照，部分执行不留半成品' },
];

function landingOf(disp) {
  const perFileMap = new Map();
  for (const p of disp.patchPlan) {
    const write = p.category !== 'verify-alias-register';
    const e = perFileMap.get(p.file) || { file: p.file, items: 0,
      categories: [], write };
    e.items += 1;
    if (!e.categories.includes(p.category)) e.categories.push(p.category);
    perFileMap.set(p.file, e);
  }
  const perFile = [...perFileMap.values()]
    .sort((a, b) => a.file.localeCompare(b.file));
  const writeFiles = perFile.filter((f) => f.write);
  const statusFiles = writeFiles.filter((f) => f.file.endsWith('.json'));
  const htmlFiles = writeFiles.filter((f) => f.file.endsWith('.html'));
  const count = (cat) => disp.byCategory[cat] || 0;
  return {
    totalItems: disp.patchCount,
    writeItems: disp.patchCount - count('verify-alias-register'),
    writeFiles: writeFiles.length,
    statusItems: count('panelLit-backfill') + count('organ-naming-unify'),
    statusFiles: statusFiles.length,
    htmlItems: count('button-disable'),
    htmlFiles: htmlFiles.length,
    registerOnlyItems: count('verify-alias-register'),
    registerOnlyFiles: perFile.filter((f) => !f.write).length,
    perFile,
  };
}

// 执行闸：回执+指纹+快照+合并卡+回读+回滚六齐才 ready（资格，非执行）
export function patchExecutionGate(rawInput = {}) {
  const input = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const disp = buildDisposition();
  const blockers = [];
  const receipts = Array.isArray(input.receipts) ? input.receipts : [];
  const patchReceipts = receipts.filter((r) => r && r.scope ===
    'patch-execution');
  let receiptStatus;
  if (patchReceipts.length === 0) {
    receiptStatus = 'blocked-awaiting-commander-receipt';
    blockers.push('patch_receipt_missing');
  } else if (patchReceipts.length > 1) {
    receiptStatus = 'blocked-invalid-receipt';
    blockers.push('duplicate_receipt');
  } else {
    const v = validateReceipt(patchReceipts[0]);
    if (!v.pass) {
      receiptStatus = 'blocked-invalid-receipt';
      blockers.push(...v.errors);
    } else if (patchReceipts[0].decision !== 'approve') {
      receiptStatus = 'blocked-rejected';
      blockers.push('patch_receipt_rejected');
    } else receiptStatus = 'approved-recorded-only';
  }
  // 指纹全对版：观测集须与处置包30文件指纹逐名相等，漂移逐名挡
  const observed = input.observedFingerprints || null;
  const drift = [];
  if (!observed || typeof observed !== 'object') {
    blockers.push('fingerprint_observation_missing');
  } else {
    for (const [f, h] of Object.entries(disp.fingerprints)) {
      if (observed[f] !== h) drift.push(f);
    }
    for (const f of Object.keys(observed)) {
      if (!(f in disp.fingerprints)) drift.push(`extra:${f}`);
    }
    for (const f of drift) blockers.push(`fingerprint_drift:${f}`);
  }
  if (!input.snapshotRef) blockers.push('snapshot_ref_missing');
  if (!input.mergedCardPlan) blockers.push('merged_card_missing');
  if (!input.readbackPlan) blockers.push('readback_plan_missing');
  if (!input.rollbackPlan) blockers.push('rollback_plan_missing');
  if (input.partialExecution) blockers.push('partial_execution_forbidden');
  if ('price' in input && input.price !== null) {
    blockers.push('price_not_null');
  }
  const ready = blockers.length === 0;
  return {
    status: ready ? 'ready-for-patch-execution-construction'
      : receiptStatus === 'approved-recorded-only'
        ? 'blocked-precondition-incomplete' : receiptStatus,
    ready, executable: false, executed: false,
    receiptStatus, fingerprintDrift: drift, blockers,
    constructionGate:
      'approval-channel-merged-card+pre-patch-snapshot+rescan-readback',
    price: null, charging: false,
  };
}

const simReceipt = (extra = {}) => ({ ruler: 'commander',
  scope: 'patch-execution', decision: 'approve', letterRef: 'SIM-ONLY',
  ...extra });

function buildFresh() {
  const disp = buildDisposition();
  const dispValidation = validateDisposition(disp);
  const landing = landingOf(disp);
  const full = { receipts: [simReceipt()],
    observedFingerprints: { ...disp.fingerprints },
    snapshotRef: 'SIM-ONLY-snapshot', mergedCardPlan: 'SIM-ONLY-one-card',
    readbackPlan: 'SIM-ONLY-rescan', rollbackPlan: 'SIM-ONLY-rollback' };
  const drifted = { ...disp.fingerprints };
  const firstFile = Object.keys(drifted)[0];
  drifted[firstFile] = 'deadbeef';
  const scenarios = [
    { id: 'no-receipt-no-precondition', input: {} },
    { id: 'receipt-only', input: { receipts: [simReceipt()] } },
    { id: 'receipt-fingerprint-snapshot-no-card',
      input: { ...full, mergedCardPlan: null } },
    { id: 'all-preconditions-ready', input: full },
    { id: 'fingerprint-drift-one-file',
      input: { ...full, observedFingerprints: drifted } },
    { id: 'reject-receipt',
      input: { ...full, receipts: [simReceipt({ decision: 'reject' })] } },
    { id: 'james-seat-mismatch',
      input: { ...full, receipts: [simReceipt({ ruler: 'james' })] } },
    { id: 'conditional-receipt',
      input: { ...full, receipts: [simReceipt({ conditional: 'if-cheap' })] } },
    { id: 'duplicate-receipt',
      input: { ...full, receipts: [simReceipt(),
        simReceipt({ decision: 'reject' })] } },
    { id: 'partial-execution',
      input: { ...full, partialExecution: true } },
    { id: 'no-readback-plan', input: { ...full, readbackPlan: null } },
    { id: 'no-rollback-plan', input: { ...full, rollbackPlan: null } },
  ].map(({ id, input }) => {
    const g = patchExecutionGate(input);
    return { id, simulatedOnly: true, status: g.status, ready: g.ready,
      blockers: g.blockers, executable: false, price: null };
  });

  return {
    item: 'package-panel-patch-execution-precondition',
    verdict: 'patch-execution-precondition-awaiting-receipt',
    appendReady: false, patchReady: false,
    price: null, synthetic: true,
    applied: false, appendedToBody: false, panelLit: false,
    deployed: false, publicOpen: false, charging: false,
    registeredOnBus: false, executed: false, accepted: false,
    operator: 'liudi-s6', organ: 'membership+panel', ruling: null,
    upstream: { verdict: disp.verdict, validationOk: dispValidation.ok,
      patchCount: disp.patchCount, byCategory: disp.byCategory,
      simulation: disp.simulation,
      fingerprintFiles: Object.keys(disp.fingerprints).length },
    landing,
    steps: EXECUTION_STEPS_PROPOSAL,
    receiptsOnFile: 0, executedPatches: 0, totalPatches: disp.patchCount,
    gate: patchExecutionGate({}),
    scenarios,
    blockers: [
      { name: 'patch-execution-receipt', ruler: 'commander',
        detail: '35件补丁执行回执未到，真回执在册0' },
      { name: 'execution-order-and-snapshot', ruler: 'commander',
        detail: '六步执行序/快照落点/合并卡口径待裁' },
      { name: 'append-order-and-timing', ruler: 'commander',
        detail: '补丁齐≠可追加，五波追加序与时点另裁' },
      { name: 'price-and-collection', ruler: 'james',
        detail: 'price=null，价格/收款开通升 James' },
    ],
    pending_unique_total: null,
  };
}

let cached = null;
export function buildPrecondition() {
  if (!cached) cached = buildFresh();
  return structuredClone(cached);
}

export function validatePrecondition(s) {
  const errors = [];
  if (!s || typeof s !== 'object') return { ok: false, errors: ['bad_state'] };
  if (s.price !== null) errors.push('price_not_null');
  for (const f of ['applied', 'appendedToBody', 'panelLit', 'deployed',
    'publicOpen', 'charging', 'registeredOnBus', 'executed', 'accepted',
    'appendReady', 'patchReady']) {
    if (s[f] !== false) errors.push(`${f}_not_false`);
  }
  if (s.operator !== 'liudi-s6') errors.push('bad_operator');
  if (s.verdict !== 'patch-execution-precondition-awaiting-receipt') {
    errors.push('bad_verdict');
  }
  if (s.pending_unique_total !== null) errors.push('pending_total_not_null');
  if (s.receiptsOnFile !== 0) errors.push('receipts_on_file_not_zero');
  if (s.executedPatches !== 0) errors.push('executed_patches_not_zero');
  const fresh = buildPrecondition();
  if (JSON.stringify(s.landing) !== JSON.stringify(fresh.landing)) {
    errors.push('landing_drift_from_disk');
  }
  if (JSON.stringify(s.gate) !== JSON.stringify(fresh.gate)) {
    errors.push('gate_drift_from_disk');
  }
  if (JSON.stringify(s.scenarios) !== JSON.stringify(fresh.scenarios)) {
    errors.push('scenarios_drift_from_disk');
  }
  if (JSON.stringify(s.upstream) !== JSON.stringify(fresh.upstream)) {
    errors.push('upstream_drift_from_disk');
  }
  const L = s.landing || {};
  if (L.totalItems !== 35 || L.writeItems !== 31 || L.writeFiles !== 12 ||
      L.statusItems !== 13 || L.statusFiles !== 7 || L.htmlItems !== 18 ||
      L.htmlFiles !== 5 || L.registerOnlyItems !== 4) {
    errors.push('landing_counts_mismatch');
  }
  if ((s.steps || []).length !== 6 ||
      s.steps.reduce((a, x) => a + x.items, 0) !== 35) {
    errors.push('steps_items_mismatch');
  }
  if (s.gate?.ready !== false || s.gate?.executable !== false ||
      s.gate?.status !== 'blocked-awaiting-commander-receipt') {
    errors.push('gate_impersonation');
  }
  const scen = (id) => (s.scenarios || []).find((x) => x.id === id);
  const expectReady = { 'no-receipt-no-precondition': false,
    'receipt-only': false, 'receipt-fingerprint-snapshot-no-card': false,
    'all-preconditions-ready': true, 'fingerprint-drift-one-file': false,
    'reject-receipt': false, 'james-seat-mismatch': false,
    'conditional-receipt': false, 'duplicate-receipt': false,
    'partial-execution': false, 'no-readback-plan': false,
    'no-rollback-plan': false };
  for (const [id, r] of Object.entries(expectReady)) {
    if (scen(id)?.ready !== r) errors.push(`scenario:${id}`);
    if (scen(id)?.executable !== false || scen(id)?.price !== null) {
      errors.push(`scenario_flags:${id}`);
    }
  }
  if (!scen('fingerprint-drift-one-file')?.blockers
    ?.some((b) => b.startsWith('fingerprint_drift:'))) {
    errors.push('scenario_drift_named');
  }
  if (!scen('partial-execution')?.blockers
    ?.includes('partial_execution_forbidden')) {
    errors.push('scenario_partial_named');
  }
  if (!scen('james-seat-mismatch')?.blockers
    ?.some((b) => b.startsWith('seat_mismatch:'))) {
    errors.push('scenario_seat_named');
  }
  return { ok: errors.length === 0, errors, price: null, accepted: false };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  if (args.some((a) => ['--apply', '--append', '--deploy', '--charge',
    '--publish', '--execute', '--light'].includes(a))) {
    console.error('refused: patch execution precondition only, no apply');
    process.exit(2);
  }
  const s = buildPrecondition();
  const v = validatePrecondition(s);
  console.log(JSON.stringify({ ok: v.ok, errors: v.errors,
    verdict: s.verdict, landing: { totalItems: s.landing.totalItems,
      writeItems: s.landing.writeItems, writeFiles: s.landing.writeFiles,
      statusItems: s.landing.statusItems, statusFiles: s.landing.statusFiles,
      htmlItems: s.landing.htmlItems, htmlFiles: s.landing.htmlFiles,
      registerOnlyItems: s.landing.registerOnlyItems },
    gate: s.gate.status, receiptsOnFile: s.receiptsOnFile,
    executedPatches: s.executedPatches,
    scenarios: s.scenarios.map((x) => [x.id, x.ready]),
    price: null }, null, 2));
  if (args.includes('--write')) {
    writeFileSync(join(HERE,
      'package-panel-patch-execution-precondition-status-2026-12-23.json'),
      JSON.stringify({ ...s, validation: v }, null, 2) + '\n');
    writeFileSync(join(HERE,
      'package-panel-patch-execution-precondition-page-2026-12-23.md'),
      '# 套餐15稿补丁执行前置（未发送）\n\n' +
      `35件补丁落点：真写${s.landing.writeItems}件落` +
      `${s.landing.writeFiles}文件（status ${s.landing.statusItems}件/` +
      `${s.landing.statusFiles}文件、html按钮${s.landing.htmlItems}件/` +
      `${s.landing.htmlFiles}文件），verify别名登记` +
      `${s.landing.registerOnlyItems}件只登记不改名。\n` +
      `真回执在册${s.receiptsOnFile}、已执行${s.executedPatches}/` +
      `${s.totalPatches}件，闸状态${s.gate.status}。\n` +
      '闸序：指挥官补丁回执批准+30文件指纹全对版+快照引用+合并卡计划+' +
      '回读计划+回滚计划六齐才ready-for-patch-execution-construction' +
      '（executable恒false，真执行另走批准通道）；部分执行整拒、指纹漂移' +
      '逐名挡。\n' +
      `判定 ${s.verdict}，price=null，不执行补丁不追加本体不点亮。\n`);
  }
  process.exit(v.ok ? 0 : 1);
}
