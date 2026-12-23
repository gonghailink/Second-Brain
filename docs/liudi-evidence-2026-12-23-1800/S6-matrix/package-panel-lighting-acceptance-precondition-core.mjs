// 套餐面板点亮验收前置包（S6续真缺口，只读本地不追加不点亮）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游追加回执闸 buildGate()/appendGate()/validateReceipt()
//        （补丁/式样/逐波追加三重回执，只读真调用不复制判定）；
//        总对账 snapshot()（15稿五件套/跨稿口径8/8/缺口逐名）；
//        APPEND_WAVES_PROPOSAL 五波15稿；点亮回执与验收证据样本
//        仅 SIM-ONLY 模拟（真回执/真截图/真追加回读在册0）；
//        口径 CMD20261223052/053 + LIUDI20261223081，price=null
//  输出：点亮回执校验 validateLightingReceipt()（逐波归指挥官，
//        错席/附条件/可执行宣称/带价逐名拒）+ 验收证据校验
//        validateEvidence()（追加回读节id恰1次+节平衡、截图引用、
//        未禁用按钮0、文案禁词0、回滚快照引用逐名拒）+ 点亮闸
//        lightingGate()（该波追加闸ready + 点亮回执批准 + 验收证据
//        齐 + 前波ready 才 ready-for-lighting-construction；价格席
//        单独归 James、不挡点亮、批了只登记 price 仍 null）+
//        模拟场景实算；判定
//        lighting-acceptance-precondition-awaiting-append-and-receipts
//        （前置可判≠已追加≠已点亮≠可收费，executable 恒 false，
//        点亮施工另走批准通道合并卡+追加后截图回读）
//  字段：gate{waves[],price,readyWaves}；scenarios[]；
//        receiptsOnFile=0；evidenceOnFile=0；appendedDrafts=0/15；
//        litDrafts=0/15；readyWaves=0；pending_unique_total=null；
//        price=null；appendedToBody/panelLit/deployed/charging/
//        accepted=false
//  错误态：bad_ruler/seat_mismatch/unknown_scope/bad_wave/bad_decision/
//        letter_ref_missing/conditional_approval_not_accepted/
//        executable_claim_forbidden/forbidden_key:*/duplicate_receipt/
//        price_not_null/evidence_missing:*/section_id_count_not_one/
//        section_unbalanced/enabled_buttons_present/copy_forbidden_hits/
//        screenshot_ref_missing/rollback_ref_missing/bad_verdict 逐名
//  验收数：verify-package-panel-lighting-acceptance-precondition.mjs 全过
// 边界：只读本地合成样机干跑；不追加驾驶舱本体不点亮不部署不公开
//       不收费不登记不自销账；模拟回执/证据标 SIM-ONLY 非真信非真图；
//       追加与逐波点亮回执、式样定版待指挥官裁，价格/收款开通升 James。
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildGate, appendGate, validateGate }
  from './package-panel-append-receipt-gate-dryrun-core.mjs';
import { snapshot as totalSnapshot }
  from './package-panel-section-draft-total-reconciliation-core.mjs';
import { APPEND_WAVES_PROPOSAL }
  from './package-panel-append-gap-disposition-core.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey', 'api_key',
  'credential', 'privateKey', 'accessKey'];

export function validateLightingReceipt(r) {
  const errors = [];
  if (!r || typeof r !== 'object' || Array.isArray(r)) {
    return { pass: false, errors: ['bad_receipt'] };
  }
  for (const k of Object.keys(r)) {
    if (FORBIDDEN_KEYS.includes(k)) errors.push(`forbidden_key:${k}`);
  }
  if (!['commander', 'james'].includes(r.ruler)) errors.push('bad_ruler');
  if (r.scope !== 'lighting-wave') errors.push('unknown_scope');
  else if (r.ruler === 'james') {
    errors.push('seat_mismatch:lighting-wave:requires-commander');
  }
  if (!Number.isInteger(r.wave) || r.wave < 1 || r.wave > 5) {
    errors.push('bad_wave');
  }
  if (!['approve', 'reject'].includes(r.decision)) errors.push('bad_decision');
  if (typeof r.letterRef !== 'string' || r.letterRef.trim() === '') {
    errors.push('letter_ref_missing');
  }
  if (r.conditional) errors.push('conditional_approval_not_accepted');
  if (r.executable === true) errors.push('executable_claim_forbidden');
  if ('price' in r && r.price !== null) errors.push('price_not_null');
  return { pass: errors.length === 0, errors };
}

// 逐波验收证据：追加后回读（3稿节id各恰1次+节开闭平衡）、截图引用、
// 未禁用按钮0（fail-closed）、文案禁词0、回滚快照引用。缺一逐名拒。
export function validateEvidence(ev, wave) {
  const errors = [];
  if (!ev || typeof ev !== 'object' || Array.isArray(ev)) {
    return { pass: false, errors: ['evidence_missing:wave'] };
  }
  for (const k of Object.keys(ev)) {
    if (FORBIDDEN_KEYS.includes(k)) errors.push(`forbidden_key:${k}`);
  }
  const ids = APPEND_WAVES_PROPOSAL[wave - 1] || [];
  const counts = ev.sectionIdCounts || {};
  for (const id of ids) {
    if (counts[id] !== 1) errors.push(`section_id_count_not_one:${id}`);
  }
  if (!Number.isInteger(ev.sectionOpen) || !Number.isInteger(ev.sectionClose) ||
      ev.sectionOpen !== ev.sectionClose || ev.sectionOpen <= 0) {
    errors.push('section_unbalanced');
  }
  if (typeof ev.screenshotRef !== 'string' || ev.screenshotRef.trim() === '') {
    errors.push('screenshot_ref_missing');
  }
  if (ev.enabledButtons !== 0) errors.push('enabled_buttons_present');
  if (ev.copyForbiddenHits !== 0) errors.push('copy_forbidden_hits');
  if (typeof ev.rollbackRef !== 'string' || ev.rollbackRef.trim() === '') {
    errors.push('rollback_ref_missing');
  }
  if ('price' in ev && ev.price !== null) errors.push('price_not_null');
  return { pass: errors.length === 0, errors };
}

export function lightingGate({ appendReceipts = [], lightingReceipts = [],
  evidenceByWave = {} } = {}) {
  const append = appendGate(appendReceipts);
  const counts = {};
  for (const r of lightingReceipts) {
    const k = `lighting-wave:${r && r.wave}`;
    counts[k] = (counts[k] || 0) + 1;
  }
  const byWave = new Map();
  for (const r of lightingReceipts) {
    const dup = counts[`lighting-wave:${r && r.wave}`] > 1;
    byWave.set(r && r.wave, { receipt: r, validation: dup
      ? { pass: false, errors: ['duplicate_receipt'] }
      : validateLightingReceipt(r) });
  }
  let priorReady = true;
  const waves = APPEND_WAVES_PROPOSAL.map((ids, i) => {
    const wave = i + 1;
    const e = byWave.get(wave);
    const ev = evidenceByWave[wave] ?? evidenceByWave[String(wave)];
    const evValidation = validateEvidence(ev, wave);
    let status;
    if (!append.waves[i].ready) status = 'blocked-append-not-ready';
    else if (!e) status = 'blocked-awaiting-lighting-receipt';
    else if (!e.validation.pass) status = 'blocked-invalid-receipt';
    else if (e.receipt.decision !== 'approve') status = 'blocked-rejected';
    else if (!evValidation.pass) status = 'blocked-acceptance-evidence';
    else if (!priorReady) status = 'blocked-prior-wave-not-ready';
    else status = 'ready-for-lighting-construction';
    const ready = status === 'ready-for-lighting-construction';
    priorReady = ready;
    return { wave, sectionIds: ids,
      appendStatus: append.waves[i].status,
      receiptPresent: !!e,
      decision: e ? (e.receipt.decision ?? null) : null,
      receiptPass: e ? e.validation.pass : false,
      receiptErrors: e ? e.validation.errors : [],
      evidencePass: evValidation.pass, evidenceErrors: evValidation.errors,
      status, ready, lit: false, executed: false, executable: false,
      constructionGate:
        'approval-channel-merged-card+post-append-screenshot-readback' };
  });
  return { waves, readyWaves: waves.filter((w) => w.ready).length,
    appendReadyWaves: append.readyWaves,
    price: { ...append.price, blocksLighting: false },
    executable: false };
}

const simAppend = () => ([
  { ruler: 'commander', scope: 'patch-execution', decision: 'approve',
    letterRef: 'SIM-ONLY' },
  { ruler: 'commander', scope: 'style-finalization', decision: 'approve',
    letterRef: 'SIM-ONLY' },
  ...[1, 2, 3, 4, 5].map((wave) => ({ ruler: 'commander',
    scope: 'append-wave', wave, decision: 'approve', letterRef: 'SIM-ONLY' })),
]);
const simLight = (wave, extra = {}) => ({ ruler: 'commander',
  scope: 'lighting-wave', wave, decision: 'approve',
  letterRef: 'SIM-ONLY', ...extra });
const simEvidence = (wave, extra = {}) => ({
  sectionIdCounts: Object.fromEntries(
    APPEND_WAVES_PROPOSAL[wave - 1].map((id) => [id, 1])),
  sectionOpen: 4221 + wave * 3, sectionClose: 4221 + wave * 3,
  screenshotRef: 'SIM-ONLY', enabledButtons: 0, copyForbiddenHits: 0,
  rollbackRef: 'SIM-ONLY', ...extra });
const allEvidence = () => Object.fromEntries(
  [1, 2, 3, 4, 5].map((w) => [w, simEvidence(w)]));

function buildFresh() {
  const gate0 = buildGate();
  const gateValidation = validateGate(gate0);
  const total = totalSnapshot();
  const A = simAppend;
  const scenarios = [
    { id: 'no-receipt-no-evidence', input: {} },
    { id: 'append-ready-no-lighting-receipt',
      input: { appendReceipts: A(), evidenceByWave: allEvidence() } },
    { id: 'append-lighting-wave1-no-evidence',
      input: { appendReceipts: A(), lightingReceipts: [simLight(1)] } },
    { id: 'append-lighting-evidence-wave1',
      input: { appendReceipts: A(), lightingReceipts: [simLight(1)],
        evidenceByWave: { 1: simEvidence(1) } } },
    { id: 'all-five-ready',
      input: { appendReceipts: A(),
        lightingReceipts: [1, 2, 3, 4, 5].map((w) => simLight(w)),
        evidenceByWave: allEvidence() } },
    { id: 'skip-wave1-light-wave2',
      input: { appendReceipts: A(), lightingReceipts: [simLight(2)],
        evidenceByWave: allEvidence() } },
    { id: 'reject-wave1',
      input: { appendReceipts: A(),
        lightingReceipts: [simLight(1, { decision: 'reject' })],
        evidenceByWave: allEvidence() } },
    { id: 'james-lights-wave1-seat-mismatch',
      input: { appendReceipts: A(),
        lightingReceipts: [simLight(1, { ruler: 'james' })],
        evidenceByWave: allEvidence() } },
    { id: 'conditional-wave1',
      input: { appendReceipts: A(),
        lightingReceipts: [simLight(1, { conditional: 'if-cheap' })],
        evidenceByWave: allEvidence() } },
    { id: 'duplicate-wave1',
      input: { appendReceipts: A(),
        lightingReceipts: [simLight(1), simLight(1, { decision: 'reject' })],
        evidenceByWave: allEvidence() } },
    { id: 'enabled-buttons-evidence',
      input: { appendReceipts: A(), lightingReceipts: [simLight(1)],
        evidenceByWave: { 1: simEvidence(1, { enabledButtons: 3 }) } } },
    { id: 'screenshot-missing-evidence',
      input: { appendReceipts: A(), lightingReceipts: [simLight(1)],
        evidenceByWave: { 1: simEvidence(1, { screenshotRef: '' }) } } },
    { id: 'section-id-missing-evidence',
      input: { appendReceipts: A(), lightingReceipts: [simLight(1)],
        evidenceByWave: { 1: simEvidence(1, { sectionIdCounts: {} }) } } },
  ].map(({ id, input }) => {
    const g = lightingGate(input);
    return { id, simulatedOnly: true, readyWaves: g.readyWaves,
      appendReadyWaves: g.appendReadyWaves,
      waveStatuses: g.waves.map((w) => w.status),
      evidenceErrorsWave1: g.waves[0].evidenceErrors,
      price: null, executable: false };
  });

  return {
    item: 'package-panel-lighting-acceptance-precondition',
    verdict: 'lighting-acceptance-precondition-awaiting-append-and-receipts',
    lightingReady: false, appendReady: false,
    price: null, synthetic: true,
    applied: false, appendedToBody: false, panelLit: false,
    deployed: false, publicOpen: false, charging: false,
    registeredOnBus: false, executed: false, accepted: false,
    operator: 'liudi-s6', organ: 'membership+panel', ruling: null,
    upstream: { appendGateVerdict: gate0.verdict,
      appendGateValidationOk: gateValidation.ok,
      receiptsOnFile: gate0.receiptsOnFile,
      appendReadyWaves: gate0.readyWaves,
      totalVerdict: total.verdict, bodyBytes: total.bodyBytes,
      crossChecksOk: total.crossChecks.filter((c) => c.ok).length,
      crossChecksTotal: total.crossChecks.length,
      gaps: total.gaps },
    receiptsOnFile: 0, evidenceOnFile: 0,
    appendedDrafts: 0, litDrafts: 0, totalDrafts: 15, readyWaves: 0,
    gate: lightingGate({}),
    scenarios,
    blockers: [
      { name: 'append-not-executed', ruler: 'commander',
        detail: '15稿未追加本体，追加回读/截图证据无从产生' },
      { name: 'lighting-wave-receipts', ruler: 'commander',
        detail: '逐波点亮回执未裁，真回执在册0' },
      { name: 'acceptance-evidence', ruler: 'commander',
        detail: '追加后截图+节id回读+按钮禁用+文案禁词证据未在册' },
      { name: 'price-and-collection', ruler: 'james',
        detail: 'price=null，价格/收款开通升 James，不挡点亮前置判定' },
    ],
    pending_unique_total: null,
  };
}

let cached = null;
export function buildLighting() {
  if (!cached) cached = buildFresh();
  return structuredClone(cached);
}

export function validateLighting(s) {
  const errors = [];
  if (!s || typeof s !== 'object') return { ok: false, errors: ['bad_state'] };
  if (s.price !== null) errors.push('price_not_null');
  for (const f of ['applied', 'appendedToBody', 'panelLit', 'deployed',
    'publicOpen', 'charging', 'registeredOnBus', 'executed', 'accepted',
    'appendReady', 'lightingReady']) {
    if (s[f] !== false) errors.push(`${f}_not_false`);
  }
  if (s.operator !== 'liudi-s6') errors.push('bad_operator');
  if (s.verdict !==
      'lighting-acceptance-precondition-awaiting-append-and-receipts') {
    errors.push('bad_verdict');
  }
  if (s.pending_unique_total !== null) errors.push('pending_total_not_null');
  for (const f of ['receiptsOnFile', 'evidenceOnFile', 'appendedDrafts',
    'litDrafts', 'readyWaves']) {
    if (s[f] !== 0) errors.push(`${f}_not_zero`);
  }
  const fresh = buildLighting();
  if (JSON.stringify(s.gate) !== JSON.stringify(fresh.gate)) {
    errors.push('gate_drift_from_disk');
  }
  if (JSON.stringify(s.scenarios) !== JSON.stringify(fresh.scenarios)) {
    errors.push('scenarios_drift_from_disk');
  }
  if (JSON.stringify(s.upstream) !== JSON.stringify(fresh.upstream)) {
    errors.push('upstream_drift_from_disk');
  }
  if (s.gate?.executable !== false) errors.push('gate_executable_not_false');
  for (const w of s.gate?.waves || []) {
    if (w.ready || w.lit || w.executed || w.executable) {
      errors.push(`wave_impersonation:${w.wave}`);
    }
    if (w.status !== 'blocked-append-not-ready') {
      errors.push(`wave_status:${w.wave}`);
    }
  }
  const scen = (id) => (s.scenarios || []).find((x) => x.id === id);
  const expect = {
    'no-receipt-no-evidence': 0, 'append-ready-no-lighting-receipt': 0,
    'append-lighting-wave1-no-evidence': 0,
    'append-lighting-evidence-wave1': 1, 'all-five-ready': 5,
    'skip-wave1-light-wave2': 0, 'reject-wave1': 0,
    'james-lights-wave1-seat-mismatch': 0, 'conditional-wave1': 0,
    'duplicate-wave1': 0, 'enabled-buttons-evidence': 0,
    'screenshot-missing-evidence': 0, 'section-id-missing-evidence': 0,
  };
  for (const [id, n] of Object.entries(expect)) {
    if (scen(id)?.readyWaves !== n) errors.push(`scenario:${id}`);
    if (scen(id)?.executable !== false || scen(id)?.price !== null) {
      errors.push(`scenario_flags:${id}`);
    }
  }
  if (scen('append-ready-no-lighting-receipt')?.waveStatuses?.[0] !==
      'blocked-awaiting-lighting-receipt') errors.push('scenario_receipt_gate');
  if (scen('append-lighting-wave1-no-evidence')?.waveStatuses?.[0] !==
      'blocked-acceptance-evidence') errors.push('scenario_evidence_gate');
  if (scen('skip-wave1-light-wave2')?.waveStatuses?.[1] !==
      'blocked-prior-wave-not-ready') errors.push('scenario_prior_gate');
  if (!scen('enabled-buttons-evidence')?.evidenceErrorsWave1
      ?.includes('enabled_buttons_present')) errors.push('scenario_buttons');
  if (!scen('screenshot-missing-evidence')?.evidenceErrorsWave1
      ?.includes('screenshot_ref_missing')) errors.push('scenario_screenshot');
  return { ok: errors.length === 0, errors, price: null, accepted: false };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  if (args.some((a) => ['--append', '--apply', '--deploy', '--charge',
    '--publish', '--write-body', '--release', '--light'].includes(a))) {
    console.error('refused: lighting precondition dry-run only, nothing lit');
    process.exit(2);
  }
  const s = buildLighting();
  const v = validateLighting(s);
  console.log(JSON.stringify({ ok: v.ok, errors: v.errors,
    verdict: s.verdict, receiptsOnFile: s.receiptsOnFile,
    evidenceOnFile: s.evidenceOnFile, litDrafts: s.litDrafts,
    readyWaves: s.readyWaves,
    waveStatuses: s.gate.waves.map((w) => w.status),
    scenarios: s.scenarios.map((x) => [x.id, x.readyWaves]),
    price: null }, null, 2));
  if (args.includes('--write')) {
    writeFileSync(join(HERE,
      'package-panel-lighting-acceptance-precondition-status-2026-12-23.json'),
      JSON.stringify({ ...s, validation: v }, null, 2) + '\n');
    writeFileSync(join(HERE,
      'package-panel-lighting-acceptance-precondition-page-2026-12-23.md'),
      '# 套餐面板点亮验收前置（未发送）\n\n' +
      `真回执在册${s.receiptsOnFile}、真验收证据在册${s.evidenceOnFile}、` +
      `已追加${s.appendedDrafts}/${s.totalDrafts}稿、` +
      `已点亮${s.litDrafts}/${s.totalDrafts}稿、ready波${s.readyWaves}/5；` +
      '五波全blocked-append-not-ready。\n' +
      '闸序：该波追加闸ready+逐波点亮回执批准（指挥官席）+验收证据齐' +
      '（追加回读节id各恰1次+节平衡+截图引用+未禁用按钮0+文案禁词0+' +
      '回滚快照引用）+前波ready，才ready-for-lighting-construction' +
      '（executable恒false，施工另走批准通道合并卡+追加后截图回读）；' +
      '价格席单独归James、不挡点亮、批了只登记price仍null。\n' +
      `模拟场景${s.scenarios.length}景（SIM-ONLY非真信非真图）：` +
      '无回执ready0、追加ready无点亮回执ready0、有回执无证据ready0、' +
      '三齐波1 ready1、五波全齐ready5、跳波/驳回/错席/附条件/重复/' +
      '未禁用按钮/缺截图/缺节id全ready0。\n' +
      `判定 ${s.verdict}，price=null，不追加不点亮。\n`);
  }
  process.exit(v.ok ? 0 : 1);
}
