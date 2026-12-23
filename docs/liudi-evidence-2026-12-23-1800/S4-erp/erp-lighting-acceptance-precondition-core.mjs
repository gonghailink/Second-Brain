// 接口卡五栏（S4续真缺口，停轮刷；只读本地不点亮不接真账）
// ①归件: 器官ERP+面板 ②唯一操作人: liudi-s4（不追加本体、不点亮、不部署、不自销账）
// ③输入: ERP追加回执闸buildGate/validateGate/appendGate真调用（七波4/4/4/5/7/3/2覆29台、
//        149件补丁、已点亮1/待点亮29）；点亮回执与验收证据样本仅SIM-ONLY模拟（真在册0）
// ④输出: 点亮回执校验validateLightingReceipt（席位指挥官/波号/决定/信件引用/附条件/
//        可执行宣称/凭证字段逐名拒）+点亮验收闸lightingGate（逐波追加ready+点亮回执批准
//        +验收证据齐[追加回读节id恰1次/节开闭平衡/未禁用按钮0/截图引用/回滚快照引用]
//        +前波点亮ready才ready；真账P5/P11单独归James席、不挡点亮、批了只登记不接真账）
//        +模拟场景实算；判定lighting-acceptance-precondition-awaiting-evidence
//        （executable恒false，点亮施工另走批准通道合并卡+点亮前快照+点亮后回读截图）
// ⑤边界: synthetic=true、applied/appendedToBody/panelLit/deployed/executed/accepted=false、
//        ruling=null、lightingReady=false、已点亮1/待点亮29不变；闸可判≠已追加≠已点亮≠
//        已接真账；点亮逐波回执与证据判据待指挥官裁，真账P5/P11升James。
// 真缺口: 追加回执闸只判ready-for-append-construction，未建点亮验收闸——追加后拿什么
//         证据才许逐波点亮、截图/回读/回滚缺一怎么挡、跳波点亮/错席/附条件/重复回执
//         怎么挡、真账席混不混点亮批，此前无一处实算；同名件施工前文件0、开关账
//         「ERP点亮验收」命中0。本包真调用上游追加闸判定，不复制判定、不改上游本体。
import { writeFileSync } from 'node:fs';
import { buildGate, validateGate, appendGate } from './erp-append-receipt-gate-dryrun-core.mjs';

const dir = new URL('./', import.meta.url);
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey', 'api_key',
  'credential', 'privateKey', 'accessKey'];

export function validateLightingReceipt(r) {
  const errors = [];
  if (!r || typeof r !== 'object' || Array.isArray(r)) return { pass: false, errors: ['bad_receipt'] };
  for (const k of Object.keys(r)) if (FORBIDDEN_KEYS.includes(k)) errors.push(`forbidden_key:${k}`);
  if (r.scope !== 'lighting-wave') errors.push('unknown_scope');
  if (r.ruler !== 'commander') errors.push('seat_mismatch:lighting-wave:requires-commander');
  if (!Number.isInteger(r.wave) || r.wave < 1 || r.wave > 7) errors.push('bad_wave');
  if (!['approve', 'reject'].includes(r.decision)) errors.push('bad_decision');
  if (typeof r.letterRef !== 'string' || r.letterRef.trim() === '') errors.push('letter_ref_missing');
  if (r.conditional) errors.push('conditional_approval_not_accepted');
  if (r.executable === true) errors.push('executable_claim_forbidden');
  return { pass: errors.length === 0, errors };
}

export function evidenceMissing(ev) {
  if (!ev || typeof ev !== 'object' || Array.isArray(ev)) return ['evidence_missing'];
  const missing = [];
  const rb = ev.appendReadback;
  if (!rb || typeof rb !== 'object') missing.push('append_readback_missing');
  else {
    if (rb.sectionIdsExactlyOnce !== true) missing.push('section_ids_not_exactly_once');
    if (rb.sectionBalance !== true) missing.push('section_balance_unproven');
    if (rb.undisabledButtons !== 0) missing.push('undisabled_buttons_not_zero');
  }
  if (typeof ev.screenshotRef !== 'string' || ev.screenshotRef.trim() === '')
    missing.push('screenshot_ref_missing');
  if (typeof ev.rollbackSnapshotRef !== 'string' || ev.rollbackSnapshotRef.trim() === '')
    missing.push('rollback_snapshot_ref_missing');
  for (const k of Object.keys(ev)) if (FORBIDDEN_KEYS.includes(k)) missing.push(`forbidden_key:${k}`);
  return missing;
}

export function lightingGate({ appendReceipts = [], lightingReceipts = [], evidence = {} } = {}) {
  const append = appendGate(appendReceipts);
  const list = Array.isArray(lightingReceipts) ? lightingReceipts : [];
  const counts = {};
  for (const r of list) counts[r && r.wave] = (counts[r && r.wave] || 0) + 1;
  const byWave = new Map();
  for (const r of list) byWave.set(r && r.wave, { receipt: r,
    validation: counts[r && r.wave] > 1
      ? { pass: false, errors: ['duplicate_receipt'] } : validateLightingReceipt(r) });
  let priorReady = true;
  const waves = append.waves.map(aw => {
    const e = byWave.get(aw.wave);
    const missing = evidenceMissing(evidence[aw.wave]);
    let status;
    if (!aw.ready) status = 'blocked-append-not-ready';
    else if (!e) status = 'blocked-awaiting-lighting-receipt';
    else if (!e.validation.pass) status = 'blocked-invalid-lighting-receipt';
    else if (e.receipt.decision !== 'approve') status = 'blocked-rejected';
    else if (missing.length) status = 'blocked-acceptance-evidence-incomplete';
    else if (!priorReady) status = 'blocked-prior-wave-not-lit-ready';
    else status = 'ready-for-lighting-construction';
    const ready = status === 'ready-for-lighting-construction';
    priorReady = ready;
    return { wave: aw.wave, sectionIds: aw.sectionIds, appendStatus: aw.status,
      appendReady: aw.ready, receiptPresent: !!e,
      decision: e ? (e.receipt.decision ?? null) : null,
      receiptPass: e ? e.validation.pass : false, errors: e ? e.validation.errors : [],
      evidenceMissing: missing, status, ready, lit: false, executed: false, executable: false,
      constructionGate: 'approval-channel-merged-card+pre-lighting-snapshot+post-lighting-readback-screenshot' };
  });
  return { appendReadyWaves: append.readyWaves, waves,
    readyWaves: waves.filter(w => w.ready).length,
    trueLedger: { ...append.trueLedger, blocksLighting: false }, executable: false };
}

const simAppend = (scope, extra = {}) => ({ ruler: scope === 'true-ledger-p5p11' ? 'james' : 'commander',
  scope, decision: 'approve', letterRef: 'SIM-ONLY', ...extra });
const appendWave = w => simAppend('append-wave', { wave: w });
const APPEND_ALL = () => [simAppend('patch-execution'), simAppend('style-finalization'),
  ...[1,2,3,4,5,6,7].map(appendWave)];
const APPEND1 = () => [simAppend('patch-execution'), simAppend('style-finalization'), appendWave(1)];
const light = (wave, extra = {}) => ({ ruler: 'commander', scope: 'lighting-wave',
  wave, decision: 'approve', letterRef: 'SIM-ONLY', ...extra });
const fullEv = w => ({ appendReadback: { sectionIdsExactlyOnce: true, sectionBalance: true,
  undisabledButtons: 0 }, screenshotRef: `SIM-ONLY-shot-wave${w}`,
  rollbackSnapshotRef: `SIM-ONLY-snapshot-wave${w}` });
const evAll = () => Object.fromEntries([1,2,3,4,5,6,7].map(w => [w, fullEv(w)]));

let cached = null;
export async function buildLighting() {
  if (cached) return structuredClone(cached);
  const built = await buildFresh(); cached = built; return structuredClone(built);
}
async function buildFresh() {
  const gate = await buildGate();
  const gateValidation = await validateGate(gate);
  const scenarios = [
    { id: 'no-receipt', input: {} },
    { id: 'append-all-no-lighting', input: { appendReceipts: APPEND_ALL() } },
    { id: 'lighting-wave1-no-append', input: { lightingReceipts: [light(1)], evidence: { 1: fullEv(1) } } },
    { id: 'append1-lighting1-no-evidence', input: { appendReceipts: APPEND1(), lightingReceipts: [light(1)] } },
    { id: 'append1-lighting1-full-evidence', input: { appendReceipts: APPEND1(),
      lightingReceipts: [light(1)], evidence: { 1: fullEv(1) } } },
    { id: 'append-all-lighting-all-full-evidence', input: { appendReceipts: APPEND_ALL(),
      lightingReceipts: [1,2,3,4,5,6,7].map(w => light(w)), evidence: evAll() } },
    { id: 'lighting-wave2-skip-wave1', input: { appendReceipts: APPEND_ALL(),
      lightingReceipts: [light(2)], evidence: { 2: fullEv(2) } } },
    { id: 'reject-lighting-wave1', input: { appendReceipts: APPEND1(),
      lightingReceipts: [light(1, { decision: 'reject' })], evidence: { 1: fullEv(1) } } },
    { id: 'james-lighting-seat-mismatch', input: { appendReceipts: APPEND1(),
      lightingReceipts: [light(1, { ruler: 'james' })], evidence: { 1: fullEv(1) } } },
    { id: 'conditional-lighting-wave1', input: { appendReceipts: APPEND1(),
      lightingReceipts: [light(1, { conditional: 'if-cheap' })], evidence: { 1: fullEv(1) } } },
    { id: 'duplicate-lighting-wave1', input: { appendReceipts: APPEND1(),
      lightingReceipts: [light(1), light(1, { decision: 'reject' })], evidence: { 1: fullEv(1) } } },
    { id: 'evidence-undisabled-buttons', input: { appendReceipts: APPEND1(),
      lightingReceipts: [light(1)], evidence: { 1: { ...fullEv(1),
        appendReadback: { sectionIdsExactlyOnce: true, sectionBalance: true, undisabledButtons: 4 } } } } },
    { id: 'evidence-no-screenshot', input: { appendReceipts: APPEND1(),
      lightingReceipts: [light(1)], evidence: { 1: { ...fullEv(1), screenshotRef: '' } } } },
    { id: 'evidence-no-rollback', input: { appendReceipts: APPEND1(),
      lightingReceipts: [light(1)], evidence: { 1: { ...fullEv(1), rollbackSnapshotRef: '' } } } },
    { id: 'evidence-section-balance-unproven', input: { appendReceipts: APPEND1(),
      lightingReceipts: [light(1)], evidence: { 1: { ...fullEv(1),
        appendReadback: { sectionIdsExactlyOnce: true, sectionBalance: false, undisabledButtons: 0 } } } } },
    { id: 'executable-claim-lighting-wave1', input: { appendReceipts: APPEND1(),
      lightingReceipts: [light(1, { executable: true })], evidence: { 1: fullEv(1) } } },
    { id: 'james-ledger-recorded-only', input: { appendReceipts: [...APPEND1(), simAppend('true-ledger-p5p11')],
      lightingReceipts: [light(1)], evidence: { 1: fullEv(1) } } },
  ].map(({ id, input }) => {
    const g = lightingGate(input);
    return { id, simulatedOnly: true, appendReadyWaves: g.appendReadyWaves,
      readyWaves: g.readyWaves, waveStatuses: g.waves.map(w => w.status),
      wave1EvidenceMissing: g.waves[0].evidenceMissing,
      ledgerStatus: g.trueLedger.status, executable: false };
  });
  return {
    item: 'erp-lighting-acceptance-precondition', organ: 'ERP+面板', operator: 'liudi-s4',
    judgement: 'lighting-acceptance-precondition-awaiting-evidence',
    upstream: { judgement: gate.judgement, valid: gateValidation.valid,
      bodyBytes: gate.upstream.bodyBytes, patchCount: gate.upstream.patchCount,
      waveSizes: gate.upstream.waveSizes, receiptsOnFile: gate.receiptsOnFile,
      readyWaves: gate.readyWaves, appendedDesks: gate.appendedDesks },
    lightingReceiptsOnFile: 0, acceptanceEvidenceOnFile: 0, readyWaves: 0,
    appendedDesks: 0, totalDesks: 29, lit: gate.lit, pendingLit: gate.pendingLit,
    gate: lightingGate({}), scenarios,
    lightingReady: false, appendReady: false, synthetic: true, applied: false,
    appendedToBody: false, panelLit: false, deployed: false, executed: false,
    accepted: false, ruling: null, pending_unique_total: null,
  };
}

const EXPECT = { 'no-receipt': 0, 'append-all-no-lighting': 0, 'lighting-wave1-no-append': 0,
  'append1-lighting1-no-evidence': 0, 'append1-lighting1-full-evidence': 1,
  'append-all-lighting-all-full-evidence': 7, 'lighting-wave2-skip-wave1': 0,
  'reject-lighting-wave1': 0, 'james-lighting-seat-mismatch': 0,
  'conditional-lighting-wave1': 0, 'duplicate-lighting-wave1': 0,
  'evidence-undisabled-buttons': 0, 'evidence-no-screenshot': 0, 'evidence-no-rollback': 0,
  'evidence-section-balance-unproven': 0, 'executable-claim-lighting-wave1': 0,
  'james-ledger-recorded-only': 1 };

export async function validateLighting(s) {
  const errs = []; const bad = (c, m) => { if (!c) errs.push(m); };
  bad(s.judgement === 'lighting-acceptance-precondition-awaiting-evidence', 'bad-judgement');
  bad(s.operator === 'liudi-s4' && s.organ === 'ERP+面板', 'operator-organ');
  bad(s.lightingReceiptsOnFile === 0 && s.acceptanceEvidenceOnFile === 0 &&
      s.readyWaves === 0 && s.appendedDesks === 0 && s.totalDesks === 29, 'true-state');
  bad(s.lit === 1 && s.pendingLit === 29, 'lit');
  bad(s.upstream?.valid === true && s.upstream?.bodyBytes === 7522363 &&
      s.upstream?.patchCount === 149 && s.upstream?.receiptsOnFile === 0 &&
      s.upstream?.readyWaves === 0 && s.upstream?.appendedDesks === 0, 'upstream');
  bad(JSON.stringify(s.upstream?.waveSizes) === JSON.stringify([4,4,4,5,7,3,2]), 'wave-sizes');
  bad(s.gate?.executable === false && s.gate?.readyWaves === 0 &&
      s.gate?.appendReadyWaves === 0, 'gate-executable');
  bad(s.gate?.trueLedger?.blocksLighting === false &&
      s.gate?.trueLedger?.connected === false, 'ledger-seat');
  bad((s.gate?.waves || []).length === 7 &&
      s.gate.waves.every(w => !w.ready && !w.lit && !w.executed && !w.executable &&
        w.status === 'blocked-append-not-ready'), 'waves-blocked');
  bad(s.gate.waves.reduce((a, w) => a + w.sectionIds.length, 0) === 29, 'wave-desks-29');
  const scen = id => (s.scenarios || []).find(x => x.id === id);
  for (const [id, n] of Object.entries(EXPECT)) {
    bad(scen(id)?.readyWaves === n, `scenario:${id}`);
    bad(scen(id)?.executable === false, `scenario-flags:${id}`);
  }
  bad(scen('append-all-no-lighting')?.appendReadyWaves === 7 &&
      scen('append-all-no-lighting')?.waveStatuses?.[0] === 'blocked-awaiting-lighting-receipt', 'append-not-lighting');
  bad(scen('append1-lighting1-no-evidence')?.waveStatuses?.[0] ===
      'blocked-acceptance-evidence-incomplete', 'evidence-gate');
  bad(scen('lighting-wave2-skip-wave1')?.waveStatuses?.[1] ===
      'blocked-prior-wave-not-lit-ready', 'prior-gate');
  bad(scen('evidence-undisabled-buttons')?.wave1EvidenceMissing
      ?.includes('undisabled_buttons_not_zero'), 'undisabled-gate');
  bad(scen('evidence-no-screenshot')?.wave1EvidenceMissing
      ?.includes('screenshot_ref_missing'), 'screenshot-gate');
  bad(scen('james-ledger-recorded-only')?.ledgerStatus === 'approved-recorded-only', 'ledger-recorded');
  bad(s.lightingReady === false && s.appendReady === false && s.applied === false &&
      s.appendedToBody === false && s.panelLit === false && s.deployed === false &&
      s.executed === false && s.accepted === false && s.ruling === null &&
      s.pending_unique_total === null, 'boundary');
  const fresh = await buildLighting();
  bad(JSON.stringify(s.gate) === JSON.stringify(fresh.gate), 'gate-drift');
  bad(JSON.stringify(s.scenarios) === JSON.stringify(fresh.scenarios), 'scenarios-drift');
  bad(JSON.stringify(s.upstream) === JSON.stringify(fresh.upstream), 'upstream-drift');
  return { valid: errs.length === 0, errs };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(a => ['--append','--apply','--deploy','--light','--release',
      '--connect-ledger'].includes(a))) {
    console.error('refused: lighting acceptance precondition only, nothing lit'); process.exit(2);
  }
  const s = await buildLighting(); const v = await validateLighting(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL('erp-lighting-acceptance-precondition-status-2026-12-23.json', dir),
      JSON.stringify({ ...s, valid: v.valid, errs: v.errs }, null, 2) + '\n');
    writeFileSync(new URL('erp-lighting-acceptance-precondition-page-2026-12-23.md', dir),
`# ERP点亮验收前置（未发送，待指挥官验收）\n\n判定 ${s.judgement}：真点亮回执在册0、真验收证据在册0、ready波0/7、已追加0/29台，七波全blocked-append-not-ready；已点亮1/待点亮29不变，本体${s.upstream.bodyBytes}B未动。\n\n闸序：逐波追加ready+指挥官点亮回执批准+验收证据齐（追加回读节id恰1次/节开闭平衡/未禁用按钮0/截图引用/回滚快照引用）+前波点亮ready，该波才ready-for-lighting-construction（executable恒false，施工另走批准通道合并卡+点亮前快照+点亮后回读截图）；真账P5/P11单独归James席、不挡点亮、批了只登记不接真账。\n\n模拟${s.scenarios.length}景（SIM-ONLY非真信）：追加全ready无点亮回执ready0，波1三齐ready1、七波全齐ready7，跳波/驳回/错席/附条件/重复/证据缺项/可执行宣称全ready0。\n\n边界：闸可判≠已追加≠已点亮≠已接真账；lightingReady=false、accepted=false、ruling=null。\n`);
  }
  console.log(JSON.stringify({ judgement: s.judgement,
    lightingReceiptsOnFile: s.lightingReceiptsOnFile, readyWaves: s.readyWaves,
    waveStatuses: s.gate.waves.map(w => w.status),
    scenarios: s.scenarios.map(x => [x.id, x.readyWaves]), valid: v.valid, errs: v.errs }, null, 2));
  process.exit(v.valid ? 0 : 1);
}
