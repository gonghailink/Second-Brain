// 套餐追加三重回执总对账包（S6续真缺口，只读本地不追加不点亮）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游追加回执闸 buildGate()/appendGate()/validateReceipt()
//        （补丁/式样/逐波三重回执）；补丁执行前置
//        buildPrecondition()/patchExecutionGate()；式样定版前置
//        buildPrecondition()/styleFinalizationGate()；缺口处置
//        buildDisposition() 指纹与式样扫描 scanStyle() 指纹
//        （只读真调用不复制判定）；回执样本仅 SIM-ONLY 模拟
//        （真回执在册0）；口径 CMD20261223052/053 +
//        LIUDI20261223081，price=null
//  输出：三重回执总对账面——必需回执逐名台账（指挥官席7封：补丁1+
//        式样1+逐波5；价格席 James 1封单独计不挡追加）+ 同一套回执
//        同喂三闸的跨闸一致性实算（追加闸 patch/style approved 与
//        补丁/式样闸 receiptStatus 逐景对版）+ 回执外前置缺口逐名
//        （补丁闸6项/式样闸14项）+ 执行证据缺口点名（回执批准只登记、
//        补丁/式样未真执行时追加闸仍可 ready，追加施工前须另验
//        执行回读，本包不冒充已执行）；判定
//        append-triple-receipt-reconciliation-awaiting-receipts
//        （总对账齐≠回执已到≠已追加≠可收费，executable 恒 false）
//  字段：ledger[]；totals{requiredCommanderReceipts,approvedReceipts,
//        readyWaves,patchConstructionReady,styleConstructionReady}；
//        crossGate[]；scenarios[]；receiptsOnFile=0；appendedDrafts=0/15；
//        pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/charging/accepted=false
//  错误态：bad_receipt/seat_mismatch/conditional_approval_not_accepted/
//        duplicate_receipt/cross_gate_mismatch:*/execution_evidence_
//        missing/price_not_null/bad_verdict 逐名
//  验收数：verify-package-panel-append-triple-receipt-reconciliation.mjs 全过
// 边界：只读本地合成样机总对账；不执行补丁不改式样不追加驾驶舱本体
//       不点亮不部署不公开不收费不登记不自销账；模拟回执标 SIM-ONLY
//       非真信；三重回执与执行回读口径待指挥官裁，价格/收款开通升
//       James，军师API不外卖。
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildGate, validateGate, appendGate, RECEIPT_SCOPES }
  from './package-panel-append-receipt-gate-dryrun-core.mjs';
import { buildPrecondition as buildPatch,
  validatePrecondition as validatePatch, patchExecutionGate }
  from './package-panel-patch-execution-precondition-core.mjs';
import { buildPrecondition as buildStyle,
  validatePrecondition as validateStyle, styleFinalizationGate,
  scanStyle, SPEC_PROPOSAL }
  from './package-panel-style-finalization-precondition-core.mjs';
import { buildDisposition }
  from './package-panel-append-gap-disposition-core.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));

// 必需回执台账写死：三重=补丁1+式样1+逐波5，指挥官席；价格席单独计
export const REQUIRED_RECEIPTS = [
  { scope: 'patch-execution', wave: null, ruler: 'commander',
    blocks: 'append-all-waves+patch-construction' },
  { scope: 'style-finalization', wave: null, ruler: 'commander',
    blocks: 'append-all-waves+style-construction' },
  ...[1, 2, 3, 4, 5].map((wave) => ({ scope: 'append-wave', wave,
    ruler: 'commander', blocks: `append-wave-${wave}+later-waves` })),
  { scope: 'price-and-collection', wave: null, ruler: 'james',
    blocks: 'nothing-recorded-only' },
];

// 同一套回执同喂三闸对账：receipts 一份，补丁/式样回执外前置另给
export function reconcileReceipts(rawInput = {}) {
  const input = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const receipts = Array.isArray(input.receipts) ? input.receipts : [];
  const append = appendGate(receipts);
  const patchGate = patchExecutionGate(
    { ...(input.patchInput || {}), receipts });
  const styleGate = styleFinalizationGate(
    { ...(input.styleInput || {}), receipts });

  const seatOf = (scope, wave) => {
    if (scope === 'patch-execution') return append.patch;
    if (scope === 'style-finalization') return append.style;
    if (scope === 'price-and-collection') return append.price;
    return append.waves[wave - 1];
  };
  const ledger = REQUIRED_RECEIPTS.map(({ scope, wave, ruler, blocks }) => {
    const s = seatOf(scope, wave);
    const approved = scope === 'append-wave'
      ? s.receiptPresent && s.receiptPass && s.decision === 'approve'
      : s.approved === true;
    return { scope, wave, ruler, blocks,
      receiptPresent: s.receiptPresent === true,
      decision: s.decision ?? null,
      receiptPass: s.receiptPass === true,
      approved, status: s.status, errors: s.errors || [] };
  });
  const commanderLedger = ledger.filter((r) => r.ruler === 'commander');

  // 跨闸一致性：追加闸的 patch/style approved 须与两前置闸 receiptStatus 对版
  const crossGate = [
    { id: 'patch-approved-consistency',
      appendGate: append.patch.approved,
      preconditionGate: patchGate.receiptStatus ===
        'approved-recorded-only',
      consistent: append.patch.approved ===
        (patchGate.receiptStatus === 'approved-recorded-only') },
    { id: 'style-approved-consistency',
      appendGate: append.style.approved,
      preconditionGate: styleGate.receiptStatus ===
        'approved-recorded-only',
      consistent: append.style.approved ===
        (styleGate.receiptStatus === 'approved-recorded-only') },
    { id: 'price-null-consistency',
      appendGate: append.price.price, preconditionGate: patchGate.price,
      consistent: append.price.price === null &&
        patchGate.price === null && styleGate.price === null &&
        append.price.charging === false },
    { id: 'executable-false-consistency',
      appendGate: append.executable,
      preconditionGate: patchGate.executable,
      consistent: append.executable === false &&
        patchGate.executable === false &&
        styleGate.executable === false },
  ];

  // 执行证据缺口：回执批准只登记，补丁/式样施工未 ready 而追加波已
  // ready 时逐名点名，追加施工前须另验补丁复扫/式样复扫执行回读
  const executionGaps = [];
  if (append.readyWaves > 0 && !patchGate.ready) {
    executionGaps.push('execution_evidence_missing:patch-not-executed');
  }
  if (append.readyWaves > 0 && !styleGate.ready) {
    executionGaps.push('execution_evidence_missing:style-not-executed');
  }

  return {
    ledger,
    totals: {
      requiredCommanderReceipts: commanderLedger.length,
      approvedCommanderReceipts:
        commanderLedger.filter((r) => r.approved).length,
      presentCommanderReceipts:
        commanderLedger.filter((r) => r.receiptPresent).length,
      readyWaves: append.readyWaves,
      patchConstructionReady: patchGate.ready,
      styleConstructionReady: styleGate.ready,
      priceApprovedRecordedOnly: append.price.approved === true,
    },
    appendGate: { patch: append.patch, style: append.style,
      waves: append.waves, readyWaves: append.readyWaves,
      price: append.price, executable: false },
    patchGate, styleGate, crossGate, executionGaps,
    executable: false, price: null, charging: false,
  };
}

const sim = (scope, extra = {}) => ({ ruler: RECEIPT_SCOPES[scope],
  scope, decision: 'approve', letterRef: 'SIM-ONLY', ...extra });
const simWave = (wave, extra = {}) => sim('append-wave', { wave, ...extra });
const PATCH = () => sim('patch-execution');
const STYLE = () => sim('style-finalization');
const ALL7 = () => [PATCH(), STYLE(), 1, 2, 3, 4, 5]
  .map((x) => (typeof x === 'number' ? simWave(x) : x));

function fullInputs() {
  const disp = buildDisposition();
  const scan = scanStyle();
  return {
    patchInput: { observedFingerprints: { ...disp.fingerprints },
      snapshotRef: 'SIM-ONLY-snapshot',
      mergedCardPlan: 'SIM-ONLY-one-card',
      readbackPlan: 'SIM-ONLY-rescan',
      rollbackPlan: 'SIM-ONLY-rollback' },
    styleInput: { ruledDimensions: SPEC_PROPOSAL.map((d) => d.id),
      observedFingerprints: { ...scan.fingerprints },
      snapshotRef: 'SIM-ONLY-snapshot',
      mergedCardPlan: 'SIM-ONLY-one-card',
      readbackPlan: 'SIM-ONLY-rescan-screenshot',
      rollbackPlan: 'SIM-ONLY-rollback' },
  };
}

function buildFresh() {
  const gate = buildGate();
  const patch = buildPatch();
  const style = buildStyle();
  const full = fullInputs();
  const driftedPatch = { ...full.patchInput,
    observedFingerprints: { ...full.patchInput.observedFingerprints } };
  driftedPatch.observedFingerprints[
    Object.keys(driftedPatch.observedFingerprints)[0]] = 'deadbeef';
  const unruledStyle = { ...full.styleInput,
    ruledDimensions: full.styleInput.ruledDimensions.slice(1) };

  const scenarios = [
    { id: 'no-receipt', input: {} },
    { id: 'patch-receipt-only', input: { receipts: [PATCH()] } },
    { id: 'patch-style-receipts-only',
      input: { receipts: [PATCH(), STYLE()] } },
    { id: 'triple-wave1-receipts-only',
      input: { receipts: [PATCH(), STYLE(), simWave(1)] } },
    { id: 'all-seven-receipts-only', input: { receipts: ALL7() } },
    { id: 'all-seven-plus-full-preconditions',
      input: { receipts: ALL7(), ...full } },
    { id: 'all-seven-patch-fingerprint-drift',
      input: { receipts: ALL7(), patchInput: driftedPatch,
        styleInput: full.styleInput } },
    { id: 'all-seven-style-dimension-unruled',
      input: { receipts: ALL7(), patchInput: full.patchInput,
        styleInput: unruledStyle } },
    { id: 'skip-wave1', input: { receipts: [PATCH(), STYLE(),
      simWave(2)] } },
    { id: 'duplicate-patch-receipt',
      input: { receipts: [PATCH(), PATCH(), STYLE(), simWave(1)] } },
    { id: 'james-patch-seat-mismatch',
      input: { receipts: [PATCH(), STYLE(), simWave(1)]
        .map((r, i) => (i === 0 ? { ...r, ruler: 'james' } : r)) } },
    { id: 'conditional-style-receipt',
      input: { receipts: [PATCH(),
        { ...STYLE(), conditional: 'if-cheap' }, simWave(1)] } },
    { id: 'reject-wave1',
      input: { receipts: [PATCH(), STYLE(),
        simWave(1, { decision: 'reject' })] } },
    { id: 'james-price-plus-triple-wave1',
      input: { receipts: [PATCH(), STYLE(), simWave(1),
        sim('price-and-collection')] } },
    { id: 'commander-price-seat-mismatch',
      input: { receipts: [PATCH(), STYLE(), simWave(1),
        sim('price-and-collection', { ruler: 'commander' })] } },
  ].map(({ id, input }) => {
    const r = reconcileReceipts(input);
    return { id, simulatedOnly: true, totals: r.totals,
      crossGateConsistent: r.crossGate.every((c) => c.consistent),
      executionGaps: r.executionGaps,
      patchGateStatus: r.patchGate.status,
      styleGateStatus: r.styleGate.status,
      priceStatus: r.appendGate.price.status,
      executable: false, price: null };
  });

  const real = reconcileReceipts({});
  return {
    item: 'package-panel-append-triple-receipt-reconciliation',
    verdict: 'append-triple-receipt-reconciliation-awaiting-receipts',
    appendReady: false, patchReady: false, styleReady: false,
    price: null, synthetic: true,
    applied: false, appendedToBody: false, panelLit: false,
    deployed: false, publicOpen: false, charging: false,
    registeredOnBus: false, executed: false, accepted: false,
    operator: 'liudi-s6', organ: 'membership+panel', ruling: null,
    upstream: {
      appendGateVerdict: gate.verdict,
      appendGateValidationOk: validateGate(gate).ok,
      patchVerdict: patch.verdict,
      patchValidationOk: validatePatch(patch).ok,
      styleVerdict: style.verdict,
      styleValidationOk: validateStyle(style).ok,
      bodyBytes: gate.upstream.bodyBytes,
      patchCount: patch.upstream.patchCount,
      patchFingerprintFiles: patch.upstream.fingerprintFiles,
      styleDimensions: style.specProposal.length,
      totalDrafts: 15,
    },
    ledger: real.ledger,
    totals: real.totals,
    crossGate: real.crossGate,
    executionGaps: real.executionGaps,
    // 回执外前置缺口逐名（真状态三闸 blockers 原样登记，不合并去重冒充总数）
    preconditionBlockers: {
      patch: real.patchGate.blockers,
      style: real.styleGate.blockers,
      appendWaves: real.appendGate.waves.map((w) => w.status),
    },
    scenarios,
    receiptsOnFile: 0, appendedDrafts: 0, totalDrafts: 15,
    blockers: [
      { name: 'triple-receipts-commander', ruler: 'commander',
        detail: '补丁1+式样1+逐波5共7封回执未到，真回执在册0' },
      { name: 'patch-style-preconditions', ruler: 'commander',
        detail: '补丁闸回执外5项/式样闸回执外13项前置未齐' },
      { name: 'execution-readback-before-append', ruler: 'commander',
        detail: '回执批准只登记，追加施工前须另验补丁/式样执行回读口径待裁' },
      { name: 'price-and-collection', ruler: 'james',
        detail: 'price=null，价格/收款开通升 James，不挡追加' },
    ],
    pending_unique_total: null,
  };
}

let cached = null;
export function buildReconciliation() {
  if (!cached) cached = buildFresh();
  return structuredClone(cached);
}

export function validateReconciliation(s) {
  const errors = [];
  if (!s || typeof s !== 'object') return { ok: false, errors: ['bad_state'] };
  if (s.price !== null) errors.push('price_not_null');
  for (const f of ['applied', 'appendedToBody', 'panelLit', 'deployed',
    'publicOpen', 'charging', 'registeredOnBus', 'executed', 'accepted',
    'appendReady', 'patchReady', 'styleReady']) {
    if (s[f] !== false) errors.push(`${f}_not_false`);
  }
  if (s.operator !== 'liudi-s6') errors.push('bad_operator');
  if (s.verdict !==
      'append-triple-receipt-reconciliation-awaiting-receipts') {
    errors.push('bad_verdict');
  }
  if (s.pending_unique_total !== null) errors.push('pending_total_not_null');
  if (s.receiptsOnFile !== 0) errors.push('receipts_on_file_not_zero');
  if (s.appendedDrafts !== 0) errors.push('appended_drafts_not_zero');
  const fresh = buildReconciliation();
  for (const k of ['ledger', 'totals', 'crossGate', 'executionGaps',
    'preconditionBlockers', 'scenarios', 'upstream']) {
    if (JSON.stringify(s[k]) !== JSON.stringify(fresh[k])) {
      errors.push(`${k}_drift_from_disk`);
    }
  }
  if ((s.ledger || []).length !== 8 ||
      s.ledger.filter((r) => r.ruler === 'commander').length !== 7 ||
      s.ledger.some((r) => r.receiptPresent || r.approved)) {
    errors.push('ledger_impersonation');
  }
  if (s.totals?.requiredCommanderReceipts !== 7 ||
      s.totals?.approvedCommanderReceipts !== 0 ||
      s.totals?.readyWaves !== 0 ||
      s.totals?.patchConstructionReady !== false ||
      s.totals?.styleConstructionReady !== false) {
    errors.push('totals_impersonation');
  }
  if ((s.crossGate || []).some((c) => !c.consistent)) {
    errors.push('cross_gate_mismatch');
  }
  const scen = (id) => (s.scenarios || []).find((x) => x.id === id);
  const expect = {
    'no-receipt': [0, 0, false, false],
    'patch-receipt-only': [1, 0, false, false],
    'patch-style-receipts-only': [2, 0, false, false],
    'triple-wave1-receipts-only': [3, 1, false, false],
    'all-seven-receipts-only': [7, 5, false, false],
    'all-seven-plus-full-preconditions': [7, 5, true, true],
    'all-seven-patch-fingerprint-drift': [7, 5, false, true],
    'all-seven-style-dimension-unruled': [7, 5, true, false],
    'skip-wave1': [3, 0, false, false],
    'duplicate-patch-receipt': [2, 0, false, false],
    'james-patch-seat-mismatch': [2, 0, false, false],
    'conditional-style-receipt': [2, 0, false, false],
    'reject-wave1': [2, 0, false, false],
    'james-price-plus-triple-wave1': [3, 1, false, false],
    'commander-price-seat-mismatch': [3, 1, false, false],
  };
  for (const [id, [approved, ready, patchReady, styleReady]] of
      Object.entries(expect)) {
    const x = scen(id);
    if (!x || x.totals.approvedCommanderReceipts !== approved ||
        x.totals.readyWaves !== ready ||
        x.totals.patchConstructionReady !== patchReady ||
        x.totals.styleConstructionReady !== styleReady) {
      errors.push(`scenario:${id}`);
    }
    if (x?.executable !== false || x?.price !== null ||
        x?.crossGateConsistent !== true) {
      errors.push(`scenario_flags:${id}`);
    }
  }
  // 执行证据缺口：回执齐而施工未 ready 的景必须逐名点名，全齐景无缺口
  if (scen('all-seven-receipts-only')?.executionGaps.length !== 2) {
    errors.push('scenario_execution_gaps');
  }
  if (scen('all-seven-plus-full-preconditions')?.executionGaps
      .length !== 0) errors.push('scenario_execution_gaps_full');
  if (scen('all-seven-patch-fingerprint-drift')?.executionGaps
      .join() !== 'execution_evidence_missing:patch-not-executed') {
    errors.push('scenario_execution_gap_patch');
  }
  return { ok: errors.length === 0, errors, price: null, accepted: false };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  if (args.some((a) => ['--apply', '--append', '--deploy', '--charge',
    '--publish', '--execute', '--light', '--restyle'].includes(a))) {
    console.error('refused: triple receipt reconciliation only');
    process.exit(2);
  }
  const s = buildReconciliation();
  const v = validateReconciliation(s);
  console.log(JSON.stringify({ ok: v.ok, errors: v.errors,
    verdict: s.verdict, totals: s.totals,
    preconditionBlockers: {
      patch: s.preconditionBlockers.patch.length,
      style: s.preconditionBlockers.style.length,
      appendWaves: s.preconditionBlockers.appendWaves },
    crossGate: s.crossGate.map((c) => [c.id, c.consistent]),
    scenarios: s.scenarios.map((x) => [x.id,
      x.totals.approvedCommanderReceipts, x.totals.readyWaves,
      x.totals.patchConstructionReady,
      x.totals.styleConstructionReady, x.executionGaps.length]),
    price: null }, null, 2));
  if (args.includes('--write')) {
    writeFileSync(join(HERE,
      'package-panel-append-triple-receipt-reconciliation-status-2026-12-23.json'),
      JSON.stringify({ ...s, validation: v }, null, 2) + '\n');
    writeFileSync(join(HERE,
      'package-panel-append-triple-receipt-reconciliation-page-2026-12-23.md'),
      '# 套餐追加三重回执总对账（未发送）\n\n' +
      `必需回执指挥官席${s.totals.requiredCommanderReceipts}封` +
      '（补丁1+式样1+逐波5），价格席 James 1封单独计不挡追加；' +
      `真回执在册${s.receiptsOnFile}、已批准` +
      `${s.totals.approvedCommanderReceipts}、ready波` +
      `${s.totals.readyWaves}/5、已追加${s.appendedDrafts}/` +
      `${s.totalDrafts}稿。\n` +
      `回执外前置缺口：补丁闸${s.preconditionBlockers.patch.length}项、` +
      `式样闸${s.preconditionBlockers.style.length}项逐名在册；` +
      '同一套回执同喂三闸跨闸一致性逐景对版。\n' +
      '诚实缺口：回执批准只登记，补丁/式样未真执行时追加闸仍可 ' +
      'ready，追加施工前须另验执行回读（模拟景逐名点名 ' +
      'execution_evidence_missing）。\n' +
      `判定 ${s.verdict}，price=null，不追加本体不点亮。\n`);
  }
  process.exit(v.ok ? 0 : 1);
}
