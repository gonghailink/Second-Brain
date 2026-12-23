// 套餐15稿追加回执闸干跑包（S6续真缺口，只读本地不追加本体）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游追加模拟包 buildSimulation()/validateSimulation()（五波
//        逐波模拟+回滚+重复追加守卫，只读真调用不复制判定）；
//        APPEND_WAVES_PROPOSAL 五波提案；回执样本仅 SIM-ONLY 模拟
//        （真回执在册0）；口径 CMD20261223052/053 +
//        LIUDI20261223081，price=null
//  输出：回执校验 validateReceipt()（席位/范围/决定/信件引用/附条件/
//        可执行宣称/凭证字段逐名拒）+ 追加闸 appendGate()（补丁执行、
//        式样定版、逐波追加三重回执齐且前波 ready 才 ready；价格回执
//        单独归 James 席、不挡追加、批了也只登记 price 仍 null）+
//        模拟回执场景实算；判定
//        append-receipt-gate-dryrun-awaiting-receipts
//        （闸可判≠已放行≠可执行追加，executable 恒 false，施工另走
//        批准通道合并卡+追加前快照）
//  字段：gate{patch,style,waves[],price,readyWaves}；scenarios[]；
//        receiptsOnFile=0；readyWaves=0；appendedDrafts=0/15；
//        pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/charging/accepted=false
//  错误态：bad_ruler/seat_mismatch/unknown_scope/bad_wave/bad_decision/
//        letter_ref_missing/conditional_approval_not_accepted/
//        executable_claim_forbidden/forbidden_key:*/duplicate_receipt/
//        price_not_null/bad_verdict 逐名
//  验收数：verify-package-panel-append-receipt-gate-dryrun.mjs 全过
// 边界：只读本地合成样机干跑；不追加驾驶舱本体不点亮不部署不公开
//       不收费不登记不自销账；模拟回执标 SIM-ONLY 非真信；补丁执行/
//       式样定版/逐波追加回执待指挥官裁，价格/收款开通升 James。
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSimulation, validateSimulation }
  from './package-panel-append-simulation-dryrun-core.mjs';
import { APPEND_WAVES_PROPOSAL }
  from './package-panel-append-gap-disposition-core.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));

// 回执范围与裁席写死：补丁/式样/逐波归指挥官，价格收款归 James
export const RECEIPT_SCOPES = {
  'patch-execution': 'commander',
  'style-finalization': 'commander',
  'append-wave': 'commander',
  'price-and-collection': 'james',
};
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey', 'api_key',
  'credential', 'privateKey', 'accessKey'];

export function validateReceipt(r) {
  const errors = [];
  if (!r || typeof r !== 'object' || Array.isArray(r)) {
    return { pass: false, errors: ['bad_receipt'] };
  }
  for (const k of Object.keys(r)) {
    if (FORBIDDEN_KEYS.includes(k)) errors.push(`forbidden_key:${k}`);
  }
  if (!['commander', 'james'].includes(r.ruler)) errors.push('bad_ruler');
  if (!(r.scope in RECEIPT_SCOPES)) {
    errors.push('unknown_scope');
  } else if (['commander', 'james'].includes(r.ruler) &&
      RECEIPT_SCOPES[r.scope] !== r.ruler) {
    errors.push(`seat_mismatch:${r.scope}:requires-${RECEIPT_SCOPES[r.scope]}`);
  }
  if (r.scope === 'append-wave') {
    if (!Number.isInteger(r.wave) || r.wave < 1 || r.wave > 5) {
      errors.push('bad_wave');
    }
  } else if ('wave' in r) {
    errors.push('bad_wave:not-append-scope');
  }
  if (!['approve', 'reject'].includes(r.decision)) {
    errors.push('bad_decision');
  }
  if (typeof r.letterRef !== 'string' || r.letterRef.trim() === '') {
    errors.push('letter_ref_missing');
  }
  if (r.conditional) errors.push('conditional_approval_not_accepted');
  if (r.executable === true) errors.push('executable_claim_forbidden');
  if ('price' in r && r.price !== null) errors.push('price_not_null');
  return { pass: errors.length === 0, errors };
}

export function appendGate(receipts = []) {
  const list = Array.isArray(receipts) ? receipts : [];
  // 同范围（逐波按波号）重复回执整组作废，防一批一驳混装
  const keyOf = (r) => r && r.scope === 'append-wave'
    ? `append-wave:${r.wave}` : String(r && r.scope);
  const counts = {};
  for (const r of list) counts[keyOf(r)] = (counts[keyOf(r)] || 0) + 1;
  const byKey = new Map();
  for (const r of list) {
    const dup = counts[keyOf(r)] > 1;
    byKey.set(keyOf(r), { receipt: r, validation: dup
      ? { pass: false, errors: ['duplicate_receipt'] }
      : validateReceipt(r) });
  }
  const seat = (scope) => {
    const e = byKey.get(scope);
    if (!e) return { scope, receiptPresent: false, decision: null,
      receiptPass: false, errors: [], approved: false,
      status: 'blocked-awaiting-receipt' };
    const approved = e.validation.pass && e.receipt.decision === 'approve';
    return { scope, receiptPresent: true,
      decision: e.receipt.decision ?? null,
      receiptPass: e.validation.pass, errors: e.validation.errors,
      approved,
      status: !e.validation.pass ? 'blocked-invalid-receipt'
        : approved ? 'approved-recorded-only' : 'blocked-rejected' };
  };
  const patch = seat('patch-execution');
  const style = seat('style-finalization');
  const priceSeat = seat('price-and-collection');

  let priorReady = true;
  const waves = APPEND_WAVES_PROPOSAL.map((ids, i) => {
    const wave = i + 1;
    const e = byKey.get(`append-wave:${wave}`);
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
      receiptPass: e ? e.validation.pass : false,
      errors: e ? e.validation.errors : [],
      status, ready, executed: false, executable: false,
      constructionGate: 'approval-channel-merged-card+pre-append-snapshot' };
  });

  return {
    patch: { ...patch, patchCount: 35, executed: false },
    style: { ...style, executed: false },
    waves,
    readyWaves: waves.filter((w) => w.ready).length,
    // 价格席单独计：批了只登记，本包 price 恒 null、不开通收款、不挡追加
    price: { ...priceSeat, price: null, charging: false,
      blocksAppend: false },
    executable: false,
  };
}

const sim = (scope, extra = {}) => ({ ruler: RECEIPT_SCOPES[scope],
  scope, decision: 'approve', letterRef: 'SIM-ONLY', ...extra });
const simWave = (wave, extra = {}) => sim('append-wave', { wave, ...extra });
const PATCH = () => sim('patch-execution');
const STYLE = () => sim('style-finalization');

function buildGateFresh() {
  const simulation = buildSimulation();
  const simValidation = validateSimulation(simulation);
  const scenarios = [
    { id: 'no-receipt', receipts: [] },
    { id: 'patch-only', receipts: [PATCH()] },
    { id: 'wave1-only-no-patch-style', receipts: [simWave(1)] },
    { id: 'patch-wave1-no-style', receipts: [PATCH(), simWave(1)] },
    { id: 'patch-style-wave1', receipts: [PATCH(), STYLE(), simWave(1)] },
    { id: 'patch-style-all-five',
      receipts: [PATCH(), STYLE(), 1, 2, 3, 4, 5].map((x) =>
        typeof x === 'number' ? simWave(x) : x) },
    { id: 'patch-style-wave2-skip-wave1',
      receipts: [PATCH(), STYLE(), simWave(2)] },
    { id: 'patch-style-reject-wave1',
      receipts: [PATCH(), STYLE(), simWave(1, { decision: 'reject' })] },
    { id: 'james-approves-wave1-seat-mismatch',
      receipts: [PATCH(), STYLE(), simWave(1, { ruler: 'james' })] },
    { id: 'conditional-wave1',
      receipts: [PATCH(), STYLE(), simWave(1, { conditional: 'if-cheap' })] },
    { id: 'duplicate-wave1-approve-reject',
      receipts: [PATCH(), STYLE(), simWave(1),
        simWave(1, { decision: 'reject' })] },
    { id: 'commander-price-seat-mismatch',
      receipts: [PATCH(), STYLE(), simWave(1),
        sim('price-and-collection', { ruler: 'commander' })] },
    { id: 'james-price-recorded-only',
      receipts: [PATCH(), STYLE(), simWave(1),
        sim('price-and-collection')] },
  ].map(({ id, receipts }) => {
    const g = appendGate(receipts);
    return { id, simulatedOnly: true, readyWaves: g.readyWaves,
      patchApproved: g.patch.approved, styleApproved: g.style.approved,
      waveStatuses: g.waves.map((w) => w.status),
      priceStatus: g.price.status, price: null, executable: false };
  });

  return {
    item: 'package-panel-append-receipt-gate-dryrun',
    verdict: 'append-receipt-gate-dryrun-awaiting-receipts',
    appendReady: false,
    price: null, synthetic: true,
    applied: false, appendedToBody: false, panelLit: false,
    deployed: false, publicOpen: false, charging: false,
    registeredOnBus: false, executed: false, accepted: false,
    operator: 'liudi-s6', organ: 'membership+panel', ruling: null,
    upstream: { verdict: simulation.verdict,
      validationOk: simValidation.ok,
      bodyBytes: simulation.body.bytes,
      patchedFinalBytes: simulation.scenarios.patched.finalBytes,
      patchedEnabledDelta:
        simulation.scenarios.patched.enabledButtonDeltaTotal,
      rollbackExact: simulation.rollback.exact,
      fingerprints: simulation.fingerprints },
    receiptsOnFile: 0, readyWaves: 0, appendedDrafts: 0, totalDrafts: 15,
    gate: appendGate([]),
    scenarios,
    blockers: simulation.blockers,
    pending_unique_total: null,
  };
}

let cached = null;
export function buildGate() {
  if (!cached) cached = buildGateFresh();
  return structuredClone(cached);
}

export function validateGate(s) {
  const errors = [];
  if (!s || typeof s !== 'object') return { ok: false, errors: ['bad_state'] };
  if (s.price !== null) errors.push('price_not_null');
  for (const f of ['applied', 'appendedToBody', 'panelLit', 'deployed',
    'publicOpen', 'charging', 'registeredOnBus', 'executed', 'accepted',
    'appendReady']) {
    if (s[f] !== false) errors.push(`${f}_not_false`);
  }
  if (s.operator !== 'liudi-s6') errors.push('bad_operator');
  if (s.verdict !== 'append-receipt-gate-dryrun-awaiting-receipts') {
    errors.push('bad_verdict');
  }
  if (s.pending_unique_total !== null) errors.push('pending_total_not_null');
  if (s.receiptsOnFile !== 0) errors.push('receipts_on_file_not_zero');
  if (s.readyWaves !== 0) errors.push('ready_waves_not_zero');
  if (s.appendedDrafts !== 0) errors.push('appended_drafts_not_zero');
  const fresh = buildGate();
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
    if (w.ready || w.executed || w.executable) {
      errors.push(`wave_impersonation:${w.wave}`);
    }
    if (w.status !== 'blocked-awaiting-commander-receipt') {
      errors.push(`wave_status:${w.wave}`);
    }
  }
  const scen = (id) => (s.scenarios || []).find((x) => x.id === id);
  const expect = {
    'no-receipt': 0, 'patch-only': 0, 'wave1-only-no-patch-style': 0,
    'patch-wave1-no-style': 0, 'patch-style-wave1': 1,
    'patch-style-all-five': 5, 'patch-style-wave2-skip-wave1': 0,
    'patch-style-reject-wave1': 0,
    'james-approves-wave1-seat-mismatch': 0, 'conditional-wave1': 0,
    'duplicate-wave1-approve-reject': 0,
    'commander-price-seat-mismatch': 1, 'james-price-recorded-only': 1,
  };
  for (const [id, n] of Object.entries(expect)) {
    if (scen(id)?.readyWaves !== n) errors.push(`scenario:${id}`);
    if (scen(id)?.executable !== false || scen(id)?.price !== null) {
      errors.push(`scenario_flags:${id}`);
    }
  }
  if (scen('wave1-only-no-patch-style')?.waveStatuses?.[0] !==
      'blocked-patch-not-approved') errors.push('scenario_patch_gate');
  if (scen('patch-wave1-no-style')?.waveStatuses?.[0] !==
      'blocked-style-not-finalized') errors.push('scenario_style_gate');
  if (scen('patch-style-wave2-skip-wave1')?.waveStatuses?.[1] !==
      'blocked-prior-wave-not-ready') errors.push('scenario_prior_gate');
  if (scen('commander-price-seat-mismatch')?.priceStatus !==
      'blocked-invalid-receipt') errors.push('scenario_price_seat');
  if (scen('james-price-recorded-only')?.priceStatus !==
      'approved-recorded-only') errors.push('scenario_price_recorded');
  return { ok: errors.length === 0, errors, price: null, accepted: false };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  if (args.some((a) => ['--append', '--apply', '--deploy', '--charge',
    '--publish', '--write-body', '--release'].includes(a))) {
    console.error('refused: receipt gate dry-run only, nothing appended');
    process.exit(2);
  }
  const s = buildGate();
  const v = validateGate(s);
  console.log(JSON.stringify({ ok: v.ok, errors: v.errors,
    verdict: s.verdict, receiptsOnFile: s.receiptsOnFile,
    readyWaves: s.readyWaves,
    waveStatuses: s.gate.waves.map((w) => w.status),
    scenarios: s.scenarios.map((x) => [x.id, x.readyWaves]),
    price: null }, null, 2));
  if (args.includes('--write')) {
    writeFileSync(join(HERE,
      'package-panel-append-receipt-gate-dryrun-status-2026-12-23.json'),
      JSON.stringify({ ...s, validation: v }, null, 2) + '\n');
    writeFileSync(join(HERE,
      'package-panel-append-receipt-gate-dryrun-page-2026-12-23.md'),
      '# 套餐15稿追加回执闸干跑（未发送）\n\n' +
      `真回执在册${s.receiptsOnFile}、ready波${s.readyWaves}/5、` +
      `已追加${s.appendedDrafts}/${s.totalDrafts}稿；五波全` +
      'blocked-awaiting-commander-receipt。\n' +
      '闸序：补丁执行回执+式样定版回执+逐波回执三重齐且前波ready，' +
      '该波才ready-for-append-construction（executable恒false，施工另走' +
      '批准通道合并卡+追加前快照）；价格回执单独归James席、不挡追加、' +
      '批了只登记price仍null。\n' +
      `模拟场景${s.scenarios.length}景（SIM-ONLY非真信）：无回执ready0、` +
      '只批补丁ready0、只批波1ready0（挡补丁）、补丁+波1ready0（挡式样）、' +
      '三重齐波1 ready1、五波全批ready5、跳波/驳回/错席/附条件/重复回执' +
      '全ready0。\n' +
      `判定 ${s.verdict}，price=null，不追加本体。\n`);
  }
  process.exit(v.ok ? 0 : 1);
}
