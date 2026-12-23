// 接口卡五栏（S4续真缺口，只读本地不弹卡不接真账）
// ①归件: 器官ERP+面板 ②唯一操作人: liudi-s4（不弹卡、不追加本体、不点亮、不部署、不自销账）
// ③输入: ERP批准卡合并计划buildPlan/validatePlan/buildCards/buildSessions/cardGate
//        +合并脚本登记buildRegistry/validateRegistry/buildSpecs/registerScripts
//        +开卡预告句式登记buildAnnounceRegistry/validateAnnounceRegistry/buildAnnounces/
//        registerAnnounces真调用（16卡三面、已点亮1/待点亮29、149件补丁）；登记/回执仅SIM-ONLY
// ④输出: 三层五件套齐备+逐场三层对版（面/裁席/保留/场次/轮次/卡数/指纹钉）
//        +必需回执台账（施工回执+脚本登记+句式登记）+合并开卡闸情景实算+总判定
// ⑤边界: synthetic=true、appendReady/applied/appendedToBody/panelLit/deployed/executed/
//        accepted/cardShown/announced/scriptWritten/registered=false、ruling=null；
//        总对账齐≠回执已到≠已登记≠已预告≠已弹卡≠已追加≠已点亮≠已接真账；
//        三层口径/登记落点待指挥官裁，真账P5/P11升James不入卡批。
// 真缺口: 合并计划、脚本登记、句式登记三层逐层交付后无总对账面——16场逐场三层
// 指纹/席位/场次是否对版、必需回执共几封归哪席、双登记同喂开卡闸是否一致、
// 回执+双登记齐后夜里/离线/本地未验还挡不挡、五件套是否齐，无一处实算；任一层
// 漂移都可能让开卡闸误判ready。同名件施工前文件0、开关账「ERP开卡前置总对账」
// 命中0。本包真调用三层build/validate与register/cardGate聚合，不复制判定、不改上游。
import { writeFileSync, existsSync, statSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { buildPlan, validatePlan, buildCards, buildSessions, cardGate }
  from './erp-approval-card-merge-plan-precondition-core.mjs';
import { buildRegistry, validateRegistry, buildSpecs, registerScripts }
  from './erp-merged-script-registry-precondition-core.mjs';
import { buildAnnounceRegistry, validateAnnounceRegistry, buildAnnounces,
  registerAnnounces } from './erp-card-announce-phrasing-registry-precondition-core.mjs';
const dir = new URL('./', import.meta.url);
const sha = s => createHash('sha256').update(s).digest('hex');
const LAYER_FILES = {
  plan: ['erp-approval-card-merge-plan-precondition-core.mjs',
    'verify-erp-approval-card-merge-plan-precondition.mjs',
    'erp-approval-card-merge-plan-precondition-status-2026-12-23.json',
    'erp-approval-card-merge-plan-precondition-page-2026-12-23.md',
    'erp-approval-card-merge-plan-precondition-evidence-2026-12-23.md'],
  scripts: ['erp-merged-script-registry-precondition-core.mjs',
    'verify-erp-merged-script-registry-precondition.mjs',
    'erp-merged-script-registry-precondition-status-2026-12-23.json',
    'erp-merged-script-registry-precondition-page-2026-12-23.md',
    'erp-merged-script-registry-precondition-evidence-2026-12-23.md'],
  announces: ['erp-card-announce-phrasing-registry-precondition-core.mjs',
    'verify-erp-card-announce-phrasing-registry-precondition.mjs',
    'erp-card-announce-phrasing-registry-precondition-status-2026-12-23.json',
    'erp-card-announce-phrasing-registry-precondition-page-2026-12-23.md',
    'erp-card-announce-phrasing-registry-precondition-evidence-2026-12-23.md'],
};
// 合并开卡闸:脚本+句式双登记齐∩cardGate ready(回执序+本地验+非夜里)逐场计;
// 单登记不算,任一层invalid该场不ready。executable恒false,ready只给开卡资格。
export function combinedGate({ order = {}, scriptEvents = [], announceEvents = [],
    localVerified = [], night = false, jamesOnline = true } = {}) {
  const rs = registerScripts(scriptEvents), ra = registerAnnounces(announceEvents);
  const g = cardGate({ order, mergedScripts: rs.registeredSteps,
    localVerified, night, jamesOnline });
  const both = id => rs.registeredSteps.includes(id) && ra.registeredSteps.includes(id);
  const invalid = [...rs.invalid.map(x => ({ layer: 'scripts', ...x })),
    ...ra.invalid.map(x => ({ layer: 'announces', ...x }))];
  return { valid: g.valid, breaches: g.breaches,
    scriptRegistered: rs.registeredSteps, announceRegistered: ra.registeredSteps,
    invalid, readyCards: g.readyCards.filter(both),
    pendingJames: g.pendingJames.filter(both),
    blockedCards: buildCards().map(c => c.stepId).filter(x => !g.readyCards.filter(both).includes(x)),
    executable: false };
}
const simAppend = (scope, extra = {}) => ({ ruler: 'commander', scope,
  decision: 'approve', letterRef: 'SIM-ONLY', ...extra });
const APPEND_ALL = () => [simAppend('patch-execution'), simAppend('style-finalization'),
  ...[1,2,3,4,5,6,7].map(w => simAppend('append-wave', { wave: w }))];
const RECEIPTS9 = ['receipt-patch-execution', 'receipt-style-finalization',
  ...[1,2,3,4,5,6,7].map(w => `receipt-append-wave${w}`)];
const PRE = ['receipt-patch-execution', 'receipt-style-finalization', 'patch-construction',
  'patch-readback', 'style-construction', 'style-readback'];
let cached = null;
export async function buildTotal() {
  if (cached) return structuredClone(cached);
  const built = await buildFresh(); cached = built; return structuredClone(built);
}
async function buildFresh() {
  const plan = await buildPlan(), scriptsPkg = await buildRegistry(),
    announcesPkg = await buildAnnounceRegistry();
  const validations = [await validatePlan(plan), await validateRegistry(scriptsPkg),
    await validateAnnounceRegistry(announcesPkg)];
  const pkgs = [plan, scriptsPkg, announcesPkg];
  const layers = ['plan', 'scripts', 'announces'].map((id, i) => ({ id,
    files: LAYER_FILES[id].map(f => ({ file: f,
      present: existsSync(new URL(f, dir)),
      bytes: existsSync(new URL(f, dir)) ? statSync(new URL(f, dir)).size : 0 })),
    present: LAYER_FILES[id].filter(f => existsSync(new URL(f, dir))).length,
    validatePass: validations[i].valid, totals: pkgs[i].totals,
    fingerprint: pkgs[i].fingerprint || null }));
  const cards = buildCards(), sessions = buildSessions(cards),
    specs = buildSpecs(), announces = buildAnnounces();
  const rows = cards.map((c, i) => {
    const ses = sessions[i], spec = specs.find(s => s.stepId === c.stepId),
      ann = announces.find(a => a.stepId === c.stepId);
    const checks = [
      ['step', !!spec && !!ann],
      ['session', ses.session === spec.session && spec.session === ann.session],
      ['surface', c.surface === spec.surface && spec.surface === ann.surface],
      ['ruler', c.ruler === spec.ruler && spec.ruler === ann.ruler],
      ['retained', c.retained === spec.retained && spec.retained === ann.retained],
      ['round', c.round === spec.round && spec.round === ann.round],
      ['cards', ses.cards === 1 && spec.cards === 1 && ann.cards === 1],
      ['spec-hash-pin', ann.specHash === spec.specHash],
    ].map(([name, ok]) => ({ name, ok }));
    return { stepId: c.stepId, session: ses.session, wave: c.wave, surface: c.surface,
      ruler: c.ruler, retained: c.retained, round: c.round, cards: 1,
      specHash: spec.specHash, announceHash: ann.announceHash, checks,
      aligned: checks.every(x => x.ok), registered: false,
      status: 'blocked-awaiting-receipts-and-registrations', executable: false };
  });
  // 必需回执台账:逐场3封(施工回执+脚本登记+句式登记)×16场,全指挥官席,真在册0
  const receiptLedger = rows.flatMap(r => [
    { stepId: r.stepId, kind: 'construction-receipt', seat: r.ruler, onFile: false },
    { stepId: r.stepId, kind: 'script-registration', seat: r.ruler, onFile: false },
    { stepId: r.stepId, kind: 'announce-registration', seat: r.ruler, onFile: false }]);
  const allIds = rows.map(r => r.stepId);
  const scriptEvents = ids => ids.map(id => ({ stepId: id,
    specHash: specs.find(s => s.stepId === id).specHash,
    letterRef: `SIM-ONLY-REG-${id}`, registrar: 'liudi-s4' }));
  const announceEvents = ids => ids.map(id => ({ stepId: id,
    announceHash: announces.find(a => a.stepId === id).announceHash,
    letterRef: `SIM-ONLY-ANN-${id}`, registrar: 'liudi-s4' }));
  const nine = { completed: RECEIPTS9, appendReceipts: APPEND_ALL() };
  const preDone = [...RECEIPTS9, ...PRE.slice(2)];
  const full = { order: nine, scriptEvents: scriptEvents(allIds),
    announceEvents: announceEvents(allIds), localVerified: allIds };
  const sim = (id, input) => { const g = combinedGate(input);
    return { id, simulatedOnly: true, valid: g.valid,
      scriptRegistered: g.scriptRegistered.length,
      announceRegistered: g.announceRegistered.length, invalid: g.invalid.length,
      readyCards: g.readyCards, pendingJames: g.pendingJames,
      blockedCount: g.blockedCards.length, executable: false }; };
  const scenarios = [
    sim('no-receipt-no-registration', {}),
    sim('receipts-only', { order: nine, localVerified: allIds }),
    sim('script-registration-only', { ...full, announceEvents: [] }),
    sim('announce-registration-only', { ...full, scriptEvents: [] }),
    sim('all-layers-ready', full),
    sim('all-layers-night', { ...full, night: true }),
    sim('all-layers-james-offline', { ...full, jamesOnline: false }),
    sim('all-layers-not-locally-verified', { ...full, localVerified: [] }),
    sim('patch-all-layers', { order: nine,
      scriptEvents: scriptEvents(['patch-construction']),
      announceEvents: announceEvents(['patch-construction']), localVerified: allIds }),
    sim('append-wave1-all-layers', { ...full,
      order: { completed: [...preDone, 'snapshot-wave1'], appendReceipts: APPEND_ALL() } }),
    sim('duplicate-script-registration', { ...full,
      scriptEvents: [...scriptEvents(allIds), { stepId: 'patch-construction',
        specHash: specs[0].specHash, letterRef: 'SIM-ONLY-REG-DUP', registrar: 'liudi-s4' }] }),
    sim('announce-hash-drift', { ...full,
      announceEvents: [...announceEvents(allIds.filter(x => x !== 'patch-construction')),
        { stepId: 'patch-construction', announceHash: 'deadbeefdeadbeef',
          letterRef: 'SIM-ONLY-ANN-DRIFT', registrar: 'liudi-s4' }] }),
  ];
  const totals = { layers: 3,
    layersComplete: layers.filter(l => l.present === 5).length,
    layerFiles: layers.reduce((a, l) => a + l.present, 0),
    layerBytes: layers.reduce((a, l) => a + l.files.reduce((x, f) => x + f.bytes, 0), 0),
    upstreamValidatePass: layers.filter(l => l.validatePass).length,
    sessions: rows.length, alignedSessions: rows.filter(r => r.aligned).length,
    checksPerSession: rows[0].checks.length,
    checksTotal: rows.reduce((a, r) => a + r.checks.length, 0),
    checksPass: rows.reduce((a, r) => a + r.checks.filter(x => x.ok).length, 0),
    surfaces: new Set(rows.map(r => r.surface)).size,
    retainedSessions: rows.filter(r => r.retained).length,
    totalCards: rows.reduce((a, r) => a + r.cards, 0),
    uniqueSpecHashes: new Set(rows.map(r => r.specHash)).size,
    uniqueAnnounceHashes: new Set(rows.map(r => r.announceHash)).size,
    requiredReceipts: receiptLedger.length,
    commanderReceipts: receiptLedger.filter(x => x.seat === 'commander').length,
    jamesReceipts: receiptLedger.filter(x => x.seat === 'james').length,
    mergeablePairs: plan.totals.mergeablePairs, rounds: plan.totals.rounds };
  return { item: 'erp-card-precondition-total-reconciliation', organ: 'ERP+面板',
    operator: 'liudi-s4',
    judgement: 'card-precondition-total-reconciliation-awaiting-receipts-and-registrations',
    upstream: { bodyBytes: plan.upstream.bodyBytes, patchCount: plan.upstream.patchCount,
      waveSizes: plan.upstream.waveSizes },
    layers, rows, receiptLedger, scenarios, totals,
    fingerprint: sha(rows.map(r => `${r.stepId}:${r.specHash}:${r.announceHash}`).join('|')).slice(0, 12),
    receiptsOnFile: 0, registrationsOnFile: 0, readyCards: 0, blockedCards: 16,
    appendedDesks: 0, totalDesks: 29, lit: plan.lit, pendingLit: plan.pendingLit,
    appendReady: false, synthetic: true, applied: false, appendedToBody: false,
    panelLit: false, deployed: false, executed: false, accepted: false, cardShown: false,
    announced: false, scriptWritten: false, registered: false, ruling: null,
    pending_unique_total: null };
}
export async function validateTotal(s) {
  const errs = []; const bad = (c, m) => { if (!c) errs.push(m); };
  bad(s.judgement === 'card-precondition-total-reconciliation-awaiting-receipts-and-registrations', 'bad-judgement');
  bad(s.operator === 'liudi-s4' && s.organ === 'ERP+面板', 'operator-organ');
  const t = s.totals || {};
  bad(t.layers === 3 && t.layersComplete === 3 && t.layerFiles === 15 &&
      t.upstreamValidatePass === 3, 'layers-not-complete');
  bad(t.sessions === 16 && t.alignedSessions === 16 && t.checksTotal === 128 &&
      t.checksPass === 128, 'alignment');
  bad(t.surfaces === 3 && t.retainedSessions === 0 && t.totalCards === 16 &&
      t.uniqueSpecHashes === 16 && t.uniqueAnnounceHashes === 16, 'surfaces-hashes');
  bad(t.requiredReceipts === 48 && t.commanderReceipts === 48 && t.jamesReceipts === 0,
    'receipt-ledger');
  bad(t.mergeablePairs === 0 && t.rounds === 16, 'upstream-plan');
  bad(s.receiptsOnFile === 0 && s.registrationsOnFile === 0 && s.readyCards === 0 &&
      s.blockedCards === 16 && s.appendedDesks === 0 && s.lit === 1 && s.pendingLit === 29,
    'true-state');
  bad(s.upstream?.bodyBytes === 7522363 && s.upstream?.patchCount === 149, 'upstream');
  bad((s.rows || []).every(r => !r.registered && r.aligned && !r.executable), 'row-impersonation');
  bad((s.receiptLedger || []).every(x => !x.onFile), 'receipt-onfile-impersonation');
  const scen = id => (s.scenarios || []).find(x => x.id === id) || {};
  const readyIs = (id, arr, pending = []) =>
    JSON.stringify(scen(id).readyCards) === JSON.stringify(arr) &&
    JSON.stringify(scen(id).pendingJames) === JSON.stringify(pending);
  bad(readyIs('no-receipt-no-registration', []), 'scen-none');
  bad(readyIs('receipts-only', []), 'scen-receipts-only');
  bad(readyIs('script-registration-only', []), 'scen-script-only');
  bad(readyIs('announce-registration-only', []), 'scen-announce-only');
  bad(readyIs('all-layers-ready', ['patch-construction']), 'scen-all');
  bad(readyIs('all-layers-night', []), 'scen-night');
  bad(readyIs('all-layers-james-offline', [], ['patch-construction']), 'scen-offline');
  bad(readyIs('all-layers-not-locally-verified', []), 'scen-no-local');
  bad(readyIs('patch-all-layers', ['patch-construction']), 'scen-patch');
  bad(readyIs('append-wave1-all-layers', ['append-construction-wave1']), 'scen-append1');
  bad(readyIs('duplicate-script-registration', ['patch-construction']) &&
      scen('duplicate-script-registration').invalid === 1, 'scen-duplicate');
  bad(readyIs('announce-hash-drift', []) &&
      scen('announce-hash-drift').invalid === 1, 'scen-drift');
  bad((s.scenarios || []).every(x => x.executable === false), 'scenarios-executable');
  bad(s.appendReady === false && s.applied === false && s.appendedToBody === false &&
      s.panelLit === false && s.deployed === false && s.executed === false &&
      s.accepted === false && s.cardShown === false && s.announced === false &&
      s.scriptWritten === false && s.registered === false && s.ruling === null &&
      s.pending_unique_total === null, 'boundary');
  const fresh = await buildTotal();
  for (const k of ['layers', 'rows', 'receiptLedger', 'scenarios', 'totals', 'fingerprint'])
    bad(JSON.stringify(s[k]) === JSON.stringify(fresh[k]), k + '-drift');
  return { valid: errs.length === 0, errs };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(a => ['--register', '--show-card', '--announce', '--append',
      '--apply', '--deploy', '--light', '--connect-ledger'].includes(a))) {
    console.error('refused: card precondition total reconciliation only, no card shown');
    process.exit(2);
  }
  const pkg = await buildTotal();
  if (process.argv.includes('--write')) {
    writeFileSync(new URL('erp-card-precondition-total-reconciliation-status-2026-12-23.json', dir),
      JSON.stringify(pkg, null, 2) + '\n');
    writeFileSync(new URL('erp-card-precondition-total-reconciliation-page-2026-12-23.md', dir),
      `# ERP开卡前置总对账（一页，未发送）\n\n三层五件套 ${pkg.totals.layersComplete}/3、逐场对版 ${pkg.totals.alignedSessions}/16（检 ${pkg.totals.checksPass}/${pkg.totals.checksTotal}）、必需回执 ${pkg.totals.requiredReceipts}封（指挥官${pkg.totals.commanderReceipts}/James${pkg.totals.jamesReceipts}）在册0、ready卡0、blocked16、已追加0/29、已点亮1/待点亮29。\n总对账齐≠回执已到≠已登记≠已预告≠已弹卡≠已追加≠已接真账；待指挥官验收不自销账，真账P5/P11升James。\n`);
  }
  console.log(JSON.stringify({ judgement: pkg.judgement, totals: pkg.totals,
    fingerprint: pkg.fingerprint, readyCards: pkg.readyCards,
    blockedCards: pkg.blockedCards }, null, 2));
}
