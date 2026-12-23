// 接口卡五栏（S4续真缺口，停轮刷；只读本地不追加不接真账）
// ①归件: 器官ERP+面板 ②唯一操作人: liudi-s4（不追加本体、不点亮、不部署、不自销账）
// ③输入: ERP追加模拟buildSimulation/validateSimulation真调用+缺口处置七波序提案；
//        回执样本仅SIM-ONLY模拟（真回执在册0）
// ④输出: 回执校验validateReceipt（席位/范围/波号/决定/信件引用/附条件/可执行宣称/
//        凭证字段逐名拒）+追加闸appendGate（149件补丁执行、式样定版、逐波追加三重
//        回执齐且前波ready才ready；真账P5/P11单独归James席、不挡追加、批了只登记
//        不接真账）+模拟场景实算；判定append-receipt-gate-dryrun-awaiting-receipts
//        （executable恒false，施工另走批准通道合并卡+追加前快照+追加后回读截图）
// ⑤边界: synthetic=true、applied/appendedToBody/panelLit/deployed/executed/accepted=false、
//        ruling=null、appendReady=false、已点亮1/待点亮29不变；闸可判≠已放行≠已追加≠
//        已点亮≠已接真账；补丁/式样/逐波回执待指挥官裁，真账P5/P11升James。
// 真缺口: 追加模拟只证逐波拼本体字节/节平衡/回滚/重复整波拒，未建回执闸——149件补丁
//         执行、式样定版、七波逐波放行各归哪席、跳波/错席/附条件/重复回执怎么挡、
//         真账席混不混追加批，此前无一处实算；同名件施工前文件0、开关账命中0。
//         本包真调用上游模拟判定，不复制判定、不改上游本体。
import { writeFileSync } from 'node:fs';
import { buildSimulation, validateSimulation } from './erp-append-simulation-dryrun-core.mjs';
import { buildDisposition } from './erp-append-gap-disposition-core.mjs';

const dir = new URL('./', import.meta.url);

export const RECEIPT_SCOPES = {
  'patch-execution': 'commander',
  'style-finalization': 'commander',
  'append-wave': 'commander',
  'true-ledger-p5p11': 'james',
};
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey', 'api_key',
  'credential', 'privateKey', 'accessKey'];

export function validateReceipt(r) {
  const errors = [];
  if (!r || typeof r !== 'object' || Array.isArray(r)) return { pass: false, errors: ['bad_receipt'] };
  for (const k of Object.keys(r)) if (FORBIDDEN_KEYS.includes(k)) errors.push(`forbidden_key:${k}`);
  if (!['commander', 'james'].includes(r.ruler)) errors.push('bad_ruler');
  if (!(r.scope in RECEIPT_SCOPES)) errors.push('unknown_scope');
  else if (['commander', 'james'].includes(r.ruler) && RECEIPT_SCOPES[r.scope] !== r.ruler)
    errors.push(`seat_mismatch:${r.scope}:requires-${RECEIPT_SCOPES[r.scope]}`);
  if (r.scope === 'append-wave') {
    if (!Number.isInteger(r.wave) || r.wave < 1 || r.wave > 7) errors.push('bad_wave');
  } else if ('wave' in r) errors.push('bad_wave:not-append-scope');
  if (!['approve', 'reject'].includes(r.decision)) errors.push('bad_decision');
  if (typeof r.letterRef !== 'string' || r.letterRef.trim() === '') errors.push('letter_ref_missing');
  if (r.conditional) errors.push('conditional_approval_not_accepted');
  if (r.executable === true) errors.push('executable_claim_forbidden');
  return { pass: errors.length === 0, errors };
}

let waveProposal = null;
export function appendGate(receipts = [], waves = waveProposal) {
  if (!waves) throw new Error('wave-proposal-not-loaded');
  const list = Array.isArray(receipts) ? receipts : [];
  const keyOf = r => r && r.scope === 'append-wave' ? `append-wave:${r.wave}` : String(r && r.scope);
  const counts = {};
  for (const r of list) counts[keyOf(r)] = (counts[keyOf(r)] || 0) + 1;
  const byKey = new Map();
  for (const r of list) byKey.set(keyOf(r), { receipt: r, validation: counts[keyOf(r)] > 1
    ? { pass: false, errors: ['duplicate_receipt'] } : validateReceipt(r) });
  const seat = scope => {
    const e = byKey.get(scope);
    if (!e) return { scope, receiptPresent: false, decision: null, receiptPass: false,
      errors: [], approved: false, status: 'blocked-awaiting-receipt' };
    const approved = e.validation.pass && e.receipt.decision === 'approve';
    return { scope, receiptPresent: true, decision: e.receipt.decision ?? null,
      receiptPass: e.validation.pass, errors: e.validation.errors, approved,
      status: !e.validation.pass ? 'blocked-invalid-receipt'
        : approved ? 'approved-recorded-only' : 'blocked-rejected' };
  };
  const patch = seat('patch-execution'), style = seat('style-finalization');
  const ledger = seat('true-ledger-p5p11');
  let priorReady = true;
  const waveRows = waves.map((ids, i) => {
    const wave = i + 1, e = byKey.get(`append-wave:${wave}`);
    let status;
    if (!e) status = 'blocked-awaiting-commander-receipt';
    else if (!e.validation.pass) status = 'blocked-invalid-receipt';
    else if (e.receipt.decision !== 'approve') status = 'blocked-rejected';
    else if (!patch.approved) status = 'blocked-patch-not-approved';
    else if (!style.approved) status = 'blocked-style-not-finalized';
    else if (!priorReady) status = 'blocked-prior-wave-not-ready';
    else status = 'ready-for-append-construction';
    const ready = status === 'ready-for-append-construction';
    priorReady = ready;
    return { wave, sectionIds: ids, receiptPresent: !!e,
      decision: e ? (e.receipt.decision ?? null) : null,
      receiptPass: e ? e.validation.pass : false, errors: e ? e.validation.errors : [],
      status, ready, executed: false, executable: false,
      constructionGate: 'approval-channel-merged-card+pre-append-snapshot+post-append-readback-screenshot' };
  });
  return { patch: { ...patch, patchCount: 149, executed: false },
    style: { ...style, executed: false }, waves: waveRows,
    readyWaves: waveRows.filter(w => w.ready).length,
    trueLedger: { ...ledger, connected: false, blocksAppend: false },
    executable: false };
}

const sim = (scope, extra = {}) => ({ ruler: RECEIPT_SCOPES[scope], scope,
  decision: 'approve', letterRef: 'SIM-ONLY', ...extra });
const simWave = (wave, extra = {}) => sim('append-wave', { wave, ...extra });
const PATCH = () => sim('patch-execution'), STYLE = () => sim('style-finalization');

let cachedGate = null;
export async function buildGate() {
  if (cachedGate) return structuredClone(cachedGate);
  const built = await buildGateFresh();
  cachedGate = built;
  return structuredClone(built);
}
async function buildGateFresh() {
  const simulation = await buildSimulation();
  const simValidation = validateSimulation(simulation);
  const disp = await buildDisposition();
  waveProposal = disp.appendWavesProposal;
  const allWaves = [1,2,3,4,5,6,7].map(w => simWave(w));
  const scenarios = [
    { id: 'no-receipt', receipts: [] },
    { id: 'patch-only', receipts: [PATCH()] },
    { id: 'wave1-only-no-patch-style', receipts: [simWave(1)] },
    { id: 'patch-wave1-no-style', receipts: [PATCH(), simWave(1)] },
    { id: 'patch-style-wave1', receipts: [PATCH(), STYLE(), simWave(1)] },
    { id: 'patch-style-all-seven', receipts: [PATCH(), STYLE(), ...allWaves] },
    { id: 'patch-style-wave2-skip-wave1', receipts: [PATCH(), STYLE(), simWave(2)] },
    { id: 'patch-style-reject-wave1', receipts: [PATCH(), STYLE(), simWave(1, { decision: 'reject' })] },
    { id: 'james-approves-wave1-seat-mismatch', receipts: [PATCH(), STYLE(), simWave(1, { ruler: 'james' })] },
    { id: 'conditional-wave1', receipts: [PATCH(), STYLE(), simWave(1, { conditional: 'if-cheap' })] },
    { id: 'duplicate-wave1-approve-reject', receipts: [PATCH(), STYLE(), simWave(1), simWave(1, { decision: 'reject' })] },
    { id: 'commander-ledger-seat-mismatch', receipts: [PATCH(), STYLE(), simWave(1), sim('true-ledger-p5p11', { ruler: 'commander' })] },
    { id: 'james-ledger-recorded-only', receipts: [PATCH(), STYLE(), simWave(1), sim('true-ledger-p5p11')] },
    { id: 'bad-wave8', receipts: [PATCH(), STYLE(), simWave(8)] },
    { id: 'executable-claim-wave1', receipts: [PATCH(), STYLE(), simWave(1, { executable: true })] },
  ].map(({ id, receipts }) => {
    const g = appendGate(receipts);
    return { id, simulatedOnly: true, readyWaves: g.readyWaves,
      patchApproved: g.patch.approved, styleApproved: g.style.approved,
      waveStatuses: g.waves.map(w => w.status),
      ledgerStatus: g.trueLedger.status, executable: false };
  });
  return {
    item: 'erp-append-receipt-gate-dryrun', organ: 'ERP+面板', operator: 'liudi-s4',
    judgement: 'append-receipt-gate-dryrun-awaiting-receipts',
    upstream: { judgement: simulation.judgement, valid: simValidation.valid,
      bodyBytes: simulation.baseline.bodyBytes, desks: simulation.desks,
      waveSizes: simulation.waveSizes, patchCount: simulation.patchCount,
      originalFinalBytes: simulation.original.finalBytes,
      patchedFinalBytes: simulation.patched.finalBytes,
      originalUndisabled: simulation.original.undisabledIncrement,
      patchedUndisabled: simulation.patched.undisabledIncrement,
      rollback: simulation.patched.rollbackHashMatches,
      bodyUnchanged: simulation.bodyUnchanged },
    receiptsOnFile: 0, readyWaves: 0, appendedDesks: 0, totalDesks: 29,
    lit: simulation.lit, pendingLit: simulation.pendingLit,
    gate: appendGate([]), scenarios,
    appendReady: false, synthetic: true, applied: false, appendedToBody: false,
    panelLit: false, deployed: false, executed: false, accepted: false,
    ruling: null, pending_unique_total: null,
  };
}

const EXPECT = { 'no-receipt': 0, 'patch-only': 0, 'wave1-only-no-patch-style': 0,
  'patch-wave1-no-style': 0, 'patch-style-wave1': 1, 'patch-style-all-seven': 7,
  'patch-style-wave2-skip-wave1': 0, 'patch-style-reject-wave1': 0,
  'james-approves-wave1-seat-mismatch': 0, 'conditional-wave1': 0,
  'duplicate-wave1-approve-reject': 0, 'commander-ledger-seat-mismatch': 1,
  'james-ledger-recorded-only': 1, 'bad-wave8': 0, 'executable-claim-wave1': 0 };

export async function validateGate(s) {
  const errs = []; const bad = (c, m) => { if (!c) errs.push(m); };
  bad(s.judgement === 'append-receipt-gate-dryrun-awaiting-receipts', 'bad-judgement');
  bad(s.operator === 'liudi-s4' && s.organ === 'ERP+面板', 'operator-organ');
  bad(s.receiptsOnFile === 0 && s.readyWaves === 0 && s.appendedDesks === 0 && s.totalDesks === 29, 'true-state');
  bad(s.lit === 1 && s.pendingLit === 29, 'lit');
  bad(s.upstream?.valid === true && s.upstream?.bodyBytes === 7522363 &&
      s.upstream?.patchCount === 149 && s.upstream?.patchedUndisabled === 0 &&
      s.upstream?.originalUndisabled === 118 && s.upstream?.bodyUnchanged === true, 'upstream');
  bad(JSON.stringify(s.upstream?.waveSizes) === JSON.stringify([4,4,4,5,7,3,2]), 'wave-sizes');
  bad(s.gate?.executable === false && s.gate?.readyWaves === 0, 'gate-executable');
  bad(s.gate?.patch?.patchCount === 149 && s.gate?.patch?.approved === false, 'patch-seat');
  bad(s.gate?.trueLedger?.blocksAppend === false && s.gate?.trueLedger?.connected === false, 'ledger-seat');
  bad((s.gate?.waves || []).length === 7 &&
      s.gate.waves.every(w => !w.ready && !w.executed && !w.executable &&
        w.status === 'blocked-awaiting-commander-receipt'), 'waves-blocked');
  bad(s.gate.waves.reduce((a, w) => a + w.sectionIds.length, 0) === 29, 'wave-desks-29');
  const scen = id => (s.scenarios || []).find(x => x.id === id);
  for (const [id, n] of Object.entries(EXPECT)) {
    bad(scen(id)?.readyWaves === n, `scenario:${id}`);
    bad(scen(id)?.executable === false, `scenario-flags:${id}`);
  }
  bad(scen('wave1-only-no-patch-style')?.waveStatuses?.[0] === 'blocked-patch-not-approved', 'patch-gate');
  bad(scen('patch-wave1-no-style')?.waveStatuses?.[0] === 'blocked-style-not-finalized', 'style-gate');
  bad(scen('patch-style-wave2-skip-wave1')?.waveStatuses?.[1] === 'blocked-prior-wave-not-ready', 'prior-gate');
  bad(scen('commander-ledger-seat-mismatch')?.ledgerStatus === 'blocked-invalid-receipt', 'ledger-seat-mismatch');
  bad(scen('james-ledger-recorded-only')?.ledgerStatus === 'approved-recorded-only', 'ledger-recorded');
  bad(s.appendReady === false && s.applied === false && s.appendedToBody === false &&
      s.panelLit === false && s.deployed === false && s.executed === false &&
      s.accepted === false && s.ruling === null && s.pending_unique_total === null, 'boundary');
  // 与磁盘上游重算对版（防篡改场景/闸面）
  const fresh = await buildGate();
  bad(JSON.stringify(s.gate) === JSON.stringify(fresh.gate), 'gate-drift');
  bad(JSON.stringify(s.scenarios) === JSON.stringify(fresh.scenarios), 'scenarios-drift');
  bad(JSON.stringify(s.upstream) === JSON.stringify(fresh.upstream), 'upstream-drift');
  return { valid: errs.length === 0, errs };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(a => ['--append','--apply','--deploy','--release','--connect-ledger'].includes(a))) {
    console.error('refused: receipt gate dry-run only, nothing appended'); process.exit(2);
  }
  const s = await buildGate(); const v = await validateGate(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL('erp-append-receipt-gate-dryrun-status-2026-12-23.json', dir),
      JSON.stringify({ ...s, valid: v.valid, errs: v.errs }, null, 2) + '\n');
    writeFileSync(new URL('erp-append-receipt-gate-dryrun-page-2026-12-23.md', dir),
`# ERP追加回执闸干跑（未发送，待指挥官验收）\n\n判定 ${s.judgement}：真回执在册0、ready波0/7、已追加0/29台，七波全blocked-awaiting-commander-receipt；已点亮1/待点亮29不变，本体${s.upstream.bodyBytes}B未动。\n\n闸序：149件补丁执行回执+式样定版回执+逐波追加回执三重齐且前波ready，该波才ready-for-append-construction（executable恒false，施工另走批准通道合并卡+追加前快照+追加后回读截图）；真账P5/P11单独归James席、不挡追加、批了只登记不接真账。\n\n模拟${s.scenarios.length}景（SIM-ONLY非真信）：无回执/只补丁/只波1（挡补丁）/补丁+波1（挡式样）ready0，三重齐波1 ready1、七波全批ready7，跳波/驳回/错席/附条件/重复/波号8/可执行宣称全ready0。\n\n边界：闸可判≠已放行≠已追加≠已点亮≠已接真账；appendReady=false、accepted=false、ruling=null。\n`);
  }
  console.log(JSON.stringify({ judgement: s.judgement, receiptsOnFile: s.receiptsOnFile,
    readyWaves: s.readyWaves, waveStatuses: s.gate.waves.map(w => w.status),
    scenarios: s.scenarios.map(x => [x.id, x.readyWaves]), valid: v.valid, errs: v.errs }, null, 2));
  process.exit(v.valid ? 0 : 1);
}
