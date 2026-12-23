// 套餐追加执行回读前置包（S6续真缺口，只读本地不追加不点亮）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游三重回执总对账 reconcileReceipts()（同一套回执同喂
//        追加/补丁/式样三闸，只读真调用不复制判定）；缺口处置
//        buildDisposition()（35件补丁逐类数+复扫清零口径）；式样扫描
//        scanStyle()+SPEC_PROPOSAL（六维不一致+八维规格）；执行证据
//        样本仅 SIM-ONLY 模拟（真执行证据在册0）；口径
//        CMD20261223052/053 + LIUDI20261223081，price=null
//  输出：追加执行回读闸 appendExecutionGate()——逐波追加施工资格 =
//        追加闸该波 ready（补丁/式样/逐波三重回执齐）且补丁/式样
//        施工前置 ready 且补丁执行回读过（35件全执行/panelLit缺0/
//        未禁用按钮0/organ命名1种/verify别名登记4/上游verify复跑
//        pass/快照+执行后指纹12文件/执行席≠批准席）且式样执行回读
//        过（八维全应用/不一致维0/截图引用/快照+执行后指纹15文件/
//        执行席≠批准席）；回执批准只登记、施工 ready 只给资格，
//        两者都不等于已执行，缺执行回读逐名挡下；判定
//        append-execution-readback-precondition-awaiting-evidence
//        （闸齐≠已执行≠已追加≠可收费，executable 恒 false，真追加
//        施工另走批准通道合并卡+追加前快照+追加后回读截图）
//  字段：criteria{patch[],style[]}；gate{waves[],constructionReadyWaves,
//        patchEvidence,styleEvidence,executionGaps[]}；scenarios[]；
//        evidenceOnFile=0；receiptsOnFile=0；appendedDrafts=0/15；
//        pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/charging/accepted=false
//  错误态：execution_evidence_missing:*/patch_evidence_*/style_
//        evidence_*/execution_without_construction_gate/forbidden_key:*/
//        price_field_forbidden/partial_execution/executor_equals_
//        approver/price_not_null/bad_verdict 逐名
//  验收数：verify-package-panel-append-execution-readback-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不执行补丁不改式样不追加驾驶舱本体
//       不点亮不部署不公开不收费不登记不自销账；模拟回执与模拟执行
//       证据标 SIM-ONLY 非真信非真执行；执行回读口径与三重回执待
//       指挥官裁，价格/收款开通升 James，军师API不外卖。
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildReconciliation, validateReconciliation,
  reconcileReceipts }
  from './package-panel-append-triple-receipt-reconciliation-core.mjs';
import { buildDisposition, validateDisposition }
  from './package-panel-append-gap-disposition-core.mjs';
import { scanStyle, SPEC_PROPOSAL }
  from './package-panel-style-finalization-precondition-core.mjs';
import { RECEIPT_SCOPES }
  from './package-panel-append-receipt-gate-dryrun-core.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey', 'api_key',
  'credential', 'privateKey', 'accessKey'];

// 执行回读判据写死（提案口径，指挥官裁定前不施工不追加）
export const PATCH_READBACK_CRITERIA = [
  'executed-items-35-of-35', 'panelLit-missing-after-0',
  'enabled-buttons-after-0', 'organ-naming-single-canonical',
  'verify-alias-registered-4', 'upstream-verify-rerun-pass',
  'snapshot-ref-present', 'after-fingerprint-files-12',
  'executor-not-approver', 'evidence-ref-present',
];
export const STYLE_READBACK_CRITERIA = [
  'applied-dimensions-8-of-8', 'inconsistent-dimensions-after-0',
  'screenshot-ref-present', 'snapshot-ref-present',
  'after-fingerprint-files-15', 'executor-not-approver',
  'evidence-ref-present',
];

function scanForbidden(value, path, errors) {
  if (!value || typeof value !== 'object') return;
  for (const [k, v] of Object.entries(value)) {
    if (FORBIDDEN_KEYS.includes(k)) {
      errors.push(`forbidden_key:${path}${k}`);
    }
    if (k === 'price' && v !== null) errors.push('price_field_forbidden');
    scanForbidden(v, `${path}${k}.`, errors);
  }
}

export function validatePatchEvidence(ev) {
  const disp = buildDisposition();
  const errors = [];
  if (!ev || typeof ev !== 'object' || Array.isArray(ev)) {
    return { pass: false, errors: ['patch_evidence_missing'] };
  }
  scanForbidden(ev, '', errors);
  if (ev.executedItems !== disp.patchCount) {
    errors.push(ev.executedItems < disp.patchCount
      ? `partial_execution:${ev.executedItems ?? 'none'}-of-${disp.patchCount}`
      : `patch_evidence_executed_items:${ev.executedItems}`);
  }
  if (ev.panelLitMissingAfter !== 0) {
    errors.push(`patch_evidence_panelLit_missing:${ev.panelLitMissingAfter}`);
  }
  if (ev.enabledButtonsAfter !== 0) {
    errors.push(`patch_evidence_enabled_buttons:${ev.enabledButtonsAfter}`);
  }
  if (JSON.stringify(ev.organNamingAfter) !==
      JSON.stringify(['membership+panel'])) {
    errors.push('patch_evidence_organ_naming_not_single_canonical');
  }
  if (ev.verifyAliasRegistered !== disp.byCategory['verify-alias-register']) {
    errors.push(`patch_evidence_verify_alias:${ev.verifyAliasRegistered}`);
  }
  if (ev.upstreamVerifyRerun !== 'pass') {
    errors.push('patch_evidence_upstream_verify_not_pass');
  }
  if (!ev.snapshotRef) errors.push('patch_evidence_snapshot_ref_missing');
  if (ev.afterFingerprintFiles !== 12) {
    errors.push(`patch_evidence_after_fingerprints:${ev.afterFingerprintFiles}`);
  }
  if (!ev.executor || !ev.approver) {
    errors.push('patch_evidence_executor_or_approver_missing');
  } else if (ev.executor === ev.approver) {
    errors.push('executor_equals_approver:patch');
  }
  if (!ev.evidenceRef) errors.push('patch_evidence_ref_missing');
  return { pass: errors.length === 0, errors };
}

export function validateStyleEvidence(ev) {
  const errors = [];
  if (!ev || typeof ev !== 'object' || Array.isArray(ev)) {
    return { pass: false, errors: ['style_evidence_missing'] };
  }
  scanForbidden(ev, '', errors);
  if (ev.appliedDimensions !== SPEC_PROPOSAL.length) {
    errors.push(ev.appliedDimensions < SPEC_PROPOSAL.length
      ? `partial_execution:style-${ev.appliedDimensions ?? 'none'}-of-${SPEC_PROPOSAL.length}`
      : `style_evidence_applied_dimensions:${ev.appliedDimensions}`);
  }
  if (ev.inconsistentDimensionsAfter !== 0) {
    errors.push(
      `style_evidence_inconsistent_dimensions:${ev.inconsistentDimensionsAfter}`);
  }
  if (!ev.screenshotRef) errors.push('style_evidence_screenshot_ref_missing');
  if (!ev.snapshotRef) errors.push('style_evidence_snapshot_ref_missing');
  if (ev.afterFingerprintFiles !== 15) {
    errors.push(`style_evidence_after_fingerprints:${ev.afterFingerprintFiles}`);
  }
  if (!ev.executor || !ev.approver) {
    errors.push('style_evidence_executor_or_approver_missing');
  } else if (ev.executor === ev.approver) {
    errors.push('executor_equals_approver:style');
  }
  if (!ev.evidenceRef) errors.push('style_evidence_ref_missing');
  return { pass: errors.length === 0, errors };
}

// 追加执行回读闸：回执 ready + 施工前置 ready + 执行回读过，三齐才
// 给逐波追加施工资格；executable 恒 false
export function appendExecutionGate(rawInput = {}) {
  const input = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const rec = reconcileReceipts(input);
  const patchEvidence = validatePatchEvidence(input.patchEvidence);
  const styleEvidence = validateStyleEvidence(input.styleEvidence);
  const executionGaps = [];
  // 声称已执行但施工前置未 ready（无回执/前置未齐就施工）整挡
  if (input.patchEvidence && !rec.totals.patchConstructionReady) {
    executionGaps.push('execution_without_construction_gate:patch');
  }
  if (input.styleEvidence && !rec.totals.styleConstructionReady) {
    executionGaps.push('execution_without_construction_gate:style');
  }
  if (rec.totals.readyWaves > 0 && !patchEvidence.pass) {
    executionGaps.push('execution_evidence_missing:patch-not-executed');
  }
  if (rec.totals.readyWaves > 0 && !styleEvidence.pass) {
    executionGaps.push('execution_evidence_missing:style-not-executed');
  }
  const evidenceOk = patchEvidence.pass && styleEvidence.pass &&
    rec.totals.patchConstructionReady && rec.totals.styleConstructionReady;
  const waves = rec.appendGate.waves.map((w) => ({
    wave: w.wave, receiptReady: w.ready === true,
    constructionReady: w.ready === true && evidenceOk,
    status: w.ready !== true ? w.status
      : evidenceOk ? 'ready-for-append-construction'
        : 'blocked-execution-readback-missing',
  }));
  return {
    waves,
    receiptReadyWaves: rec.totals.readyWaves,
    constructionReadyWaves: waves.filter((w) => w.constructionReady).length,
    patchConstructionReady: rec.totals.patchConstructionReady,
    styleConstructionReady: rec.totals.styleConstructionReady,
    patchEvidence, styleEvidence, executionGaps,
    approvedCommanderReceipts: rec.totals.approvedCommanderReceipts,
    executable: false, price: null, charging: false,
  };
}

const sim = (scope, extra = {}) => ({ ruler: RECEIPT_SCOPES[scope],
  scope, decision: 'approve', letterRef: 'SIM-ONLY', ...extra });
const simWave = (wave, extra = {}) => sim('append-wave', { wave, ...extra });
const ALL7 = () => [sim('patch-execution'), sim('style-finalization'),
  simWave(1), simWave(2), simWave(3), simWave(4), simWave(5)];

function fullInputs() {
  const disp = buildDisposition();
  const scan = scanStyle();
  return {
    patchInput: { observedFingerprints: { ...disp.fingerprints },
      snapshotRef: 'SIM-ONLY-snapshot', mergedCardPlan: 'SIM-ONLY-one-card',
      readbackPlan: 'SIM-ONLY-rescan', rollbackPlan: 'SIM-ONLY-rollback' },
    styleInput: { ruledDimensions: SPEC_PROPOSAL.map((d) => d.id),
      observedFingerprints: { ...scan.fingerprints },
      snapshotRef: 'SIM-ONLY-snapshot', mergedCardPlan: 'SIM-ONLY-one-card',
      readbackPlan: 'SIM-ONLY-rescan-screenshot',
      rollbackPlan: 'SIM-ONLY-rollback' },
  };
}

export const simPatchEvidence = (extra = {}) => ({
  executedItems: 35, panelLitMissingAfter: 0, enabledButtonsAfter: 0,
  organNamingAfter: ['membership+panel'], verifyAliasRegistered: 4,
  upstreamVerifyRerun: 'pass', snapshotRef: 'SIM-ONLY-snapshot',
  afterFingerprintFiles: 12, executor: 'liudi-s6', approver: 'commander',
  evidenceRef: 'SIM-ONLY-patch-readback', ...extra });
export const simStyleEvidence = (extra = {}) => ({
  appliedDimensions: 8, inconsistentDimensionsAfter: 0,
  screenshotRef: 'SIM-ONLY-screenshot', snapshotRef: 'SIM-ONLY-snapshot',
  afterFingerprintFiles: 15, executor: 'liudi-s6', approver: 'commander',
  evidenceRef: 'SIM-ONLY-style-readback', ...extra });

function buildFresh() {
  const recon = buildReconciliation();
  const disp = buildDisposition();
  const scan = scanStyle();
  const full = fullInputs();
  const both = { patchEvidence: simPatchEvidence(),
    styleEvidence: simStyleEvidence() };
  const scenarios = [
    { id: 'no-receipt-no-evidence', input: {} },
    { id: 'all-seven-receipts-only', input: { receipts: ALL7() } },
    { id: 'all-seven-full-preconditions-no-evidence',
      input: { receipts: ALL7(), ...full } },
    { id: 'patch-evidence-only',
      input: { receipts: ALL7(), ...full,
        patchEvidence: simPatchEvidence() } },
    { id: 'style-evidence-only',
      input: { receipts: ALL7(), ...full,
        styleEvidence: simStyleEvidence() } },
    { id: 'both-evidence-full',
      input: { receipts: ALL7(), ...full, ...both } },
    { id: 'evidence-without-construction-gate',
      input: { receipts: ALL7(), ...both } },
    { id: 'patch-partial-34-of-35',
      input: { receipts: ALL7(), ...full, ...both,
        patchEvidence: simPatchEvidence({ executedItems: 34 }) } },
    { id: 'patch-enabled-buttons-3',
      input: { receipts: ALL7(), ...full, ...both,
        patchEvidence: simPatchEvidence({ enabledButtonsAfter: 3 }) } },
    { id: 'patch-panelLit-missing-1',
      input: { receipts: ALL7(), ...full, ...both,
        patchEvidence: simPatchEvidence({ panelLitMissingAfter: 1 }) } },
    { id: 'patch-organ-two-kinds',
      input: { receipts: ALL7(), ...full, ...both,
        patchEvidence: simPatchEvidence(
          { organNamingAfter: ['membership+panel', '会员+面板'] }) } },
    { id: 'style-inconsistent-1',
      input: { receipts: ALL7(), ...full, ...both,
        styleEvidence: simStyleEvidence(
          { inconsistentDimensionsAfter: 1 }) } },
    { id: 'style-screenshot-missing',
      input: { receipts: ALL7(), ...full, ...both,
        styleEvidence: simStyleEvidence({ screenshotRef: null }) } },
    { id: 'executor-equals-approver',
      input: { receipts: ALL7(), ...full, ...both,
        patchEvidence: simPatchEvidence({ approver: 'liudi-s6' }) } },
    { id: 'evidence-price-field',
      input: { receipts: ALL7(), ...full, ...both,
        styleEvidence: simStyleEvidence({ price: 100 }) } },
    { id: 'wave1-triple-plus-evidence',
      input: { receipts: [sim('patch-execution'),
        sim('style-finalization'), simWave(1)], ...full, ...both } },
  ].map(({ id, input }) => {
    const g = appendExecutionGate(input);
    return { id, simulatedOnly: true,
      approvedCommanderReceipts: g.approvedCommanderReceipts,
      receiptReadyWaves: g.receiptReadyWaves,
      constructionReadyWaves: g.constructionReadyWaves,
      patchEvidencePass: g.patchEvidence.pass,
      styleEvidencePass: g.styleEvidence.pass,
      executionGaps: g.executionGaps,
      patchEvidenceErrors: g.patchEvidence.errors,
      styleEvidenceErrors: g.styleEvidence.errors,
      executable: false, price: null };
  });

  const real = appendExecutionGate({});
  return {
    item: 'package-panel-append-execution-readback-precondition',
    verdict: 'append-execution-readback-precondition-awaiting-evidence',
    appendReady: false, patchReady: false, styleReady: false,
    price: null, synthetic: true,
    applied: false, appendedToBody: false, panelLit: false,
    deployed: false, publicOpen: false, charging: false,
    registeredOnBus: false, executed: false, accepted: false,
    operator: 'liudi-s6', organ: 'membership+panel', ruling: null,
    upstream: {
      reconciliationVerdict: recon.verdict,
      reconciliationValidationOk: validateReconciliation(recon).ok,
      dispositionVerdict: disp.verdict,
      dispositionValidationOk: validateDisposition(disp).ok,
      patchCount: disp.patchCount, patchByCategory: disp.byCategory,
      simulation: disp.simulation,
      styleInconsistentDimensions: scan.totals.inconsistentDimensions,
      styleSpecDimensions: SPEC_PROPOSAL.length,
      bodyBytes: recon.upstream.bodyBytes, totalDrafts: 15,
    },
    criteria: { patch: PATCH_READBACK_CRITERIA,
      style: STYLE_READBACK_CRITERIA },
    gate: real, scenarios,
    evidenceOnFile: 0, receiptsOnFile: 0,
    appendedDrafts: 0, totalDrafts: 15,
    blockers: [
      { name: 'triple-receipts-commander', ruler: 'commander',
        detail: '补丁1+式样1+逐波5共7封回执未到，真回执在册0' },
      { name: 'patch-style-construction-preconditions', ruler: 'commander',
        detail: '补丁/式样施工前置未 ready，真执行证据在册0' },
      { name: 'execution-readback-criteria', ruler: 'commander',
        detail: '补丁复扫/式样复扫截图执行回读判据口径待裁' },
      { name: 'price-and-collection', ruler: 'james',
        detail: 'price=null，价格/收款开通升 James，不挡追加' },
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
    'appendReady', 'patchReady', 'styleReady']) {
    if (s[f] !== false) errors.push(`${f}_not_false`);
  }
  if (s.operator !== 'liudi-s6') errors.push('bad_operator');
  if (s.verdict !==
      'append-execution-readback-precondition-awaiting-evidence') {
    errors.push('bad_verdict');
  }
  if (s.pending_unique_total !== null) errors.push('pending_total_not_null');
  if (s.evidenceOnFile !== 0) errors.push('evidence_on_file_not_zero');
  if (s.receiptsOnFile !== 0) errors.push('receipts_on_file_not_zero');
  if (s.appendedDrafts !== 0) errors.push('appended_drafts_not_zero');
  const fresh = buildPrecondition();
  for (const k of ['criteria', 'gate', 'scenarios', 'upstream']) {
    if (JSON.stringify(s[k]) !== JSON.stringify(fresh[k])) {
      errors.push(`${k}_drift_from_disk`);
    }
  }
  if (s.gate?.constructionReadyWaves !== 0 ||
      s.gate?.receiptReadyWaves !== 0 ||
      s.gate?.patchEvidence?.pass !== false ||
      s.gate?.styleEvidence?.pass !== false ||
      s.gate?.executable !== false) {
    errors.push('gate_impersonation');
  }
  const scen = (id) => (s.scenarios || []).find((x) => x.id === id);
  const expect = {
    'no-receipt-no-evidence': [0, 0, 0],
    'all-seven-receipts-only': [7, 5, 0],
    'all-seven-full-preconditions-no-evidence': [7, 5, 0],
    'patch-evidence-only': [7, 5, 0],
    'style-evidence-only': [7, 5, 0],
    'both-evidence-full': [7, 5, 5],
    'evidence-without-construction-gate': [7, 5, 0],
    'patch-partial-34-of-35': [7, 5, 0],
    'patch-enabled-buttons-3': [7, 5, 0],
    'patch-panelLit-missing-1': [7, 5, 0],
    'patch-organ-two-kinds': [7, 5, 0],
    'style-inconsistent-1': [7, 5, 0],
    'style-screenshot-missing': [7, 5, 0],
    'executor-equals-approver': [7, 5, 0],
    'evidence-price-field': [7, 5, 0],
    'wave1-triple-plus-evidence': [3, 1, 1],
  };
  for (const [id, [approved, receiptReady, constructionReady]] of
      Object.entries(expect)) {
    const x = scen(id);
    if (!x || x.approvedCommanderReceipts !== approved ||
        x.receiptReadyWaves !== receiptReady ||
        x.constructionReadyWaves !== constructionReady) {
      errors.push(`scenario:${id}`);
    }
    if (x?.executable !== false || x?.price !== null) {
      errors.push(`scenario_flags:${id}`);
    }
  }
  if (scen('all-seven-receipts-only')?.executionGaps.length !== 2 ||
      scen('all-seven-full-preconditions-no-evidence')
        ?.executionGaps.length !== 2 ||
      scen('both-evidence-full')?.executionGaps.length !== 0 ||
      !scen('evidence-without-construction-gate')?.executionGaps
        .includes('execution_without_construction_gate:patch') ||
      !scen('patch-partial-34-of-35')?.patchEvidenceErrors
        .includes('partial_execution:34-of-35') ||
      !scen('evidence-price-field')?.styleEvidenceErrors
        .includes('price_field_forbidden')) {
    errors.push('scenario_execution_gaps');
  }
  return { ok: errors.length === 0, errors, price: null, accepted: false };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  if (args.some((a) => ['--apply', '--append', '--deploy', '--charge',
    '--publish', '--execute', '--light', '--restyle'].includes(a))) {
    console.error('refused: append execution readback precondition only');
    process.exit(2);
  }
  const s = buildPrecondition();
  const v = validatePrecondition(s);
  console.log(JSON.stringify({ ok: v.ok, errors: v.errors,
    verdict: s.verdict,
    gate: { receiptReadyWaves: s.gate.receiptReadyWaves,
      constructionReadyWaves: s.gate.constructionReadyWaves,
      patchEvidence: s.gate.patchEvidence,
      styleEvidence: s.gate.styleEvidence },
    criteria: { patch: s.criteria.patch.length,
      style: s.criteria.style.length },
    scenarios: s.scenarios.map((x) => [x.id,
      x.approvedCommanderReceipts, x.receiptReadyWaves,
      x.constructionReadyWaves, x.executionGaps.length]),
    price: null }, null, 2));
  if (args.includes('--write')) {
    writeFileSync(join(HERE,
      'package-panel-append-execution-readback-precondition-status-2026-12-23.json'),
      JSON.stringify({ ...s, validation: v }, null, 2) + '\n');
    writeFileSync(join(HERE,
      'package-panel-append-execution-readback-precondition-page-2026-12-23.md'),
      '# 套餐追加执行回读前置（未发送）\n\n' +
      '逐波追加施工资格=三重回执齐+补丁/式样施工前置 ready+' +
      '补丁执行回读过（35件全执行、panelLit缺0、未禁用按钮0、' +
      'organ命名1种、verify别名登记4、上游verify复跑pass）+' +
      '式样执行回读过（八维全应用、不一致维0、截图引用）。\n' +
      `真状态：真回执在册${s.receiptsOnFile}、真执行证据在册` +
      `${s.evidenceOnFile}、回执 ready波${s.gate.receiptReadyWaves}/5、` +
      `施工 ready波${s.gate.constructionReadyWaves}/5、已追加` +
      `${s.appendedDrafts}/${s.totalDrafts}稿。\n` +
      '诚实边界：回执批准只登记、施工 ready 只给资格，两者都不等于' +
      '已执行；模拟景实证回执齐+前置齐但无执行回读时施工 ready 仍0。\n' +
      `判定 ${s.verdict}，price=null，不追加本体不点亮。\n`);
  }
  process.exit(v.ok ? 0 : 1);
}
