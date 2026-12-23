// 接口卡五栏：归件=器官backup｜功能=备份开卡前置总对账包(合并计划+五场脚本登记+开卡预告句式登记三层总对账,只读本地)｜输入=真调用buildPlan/validatePlan+buildRegistry/validateRegistry+buildAnnounceRegistry/validateAnnounceRegistry+registerScripts/registerAnnounces+cardGate/sessionPlan/SPECS/ANNOUNCES｜输出=总对账投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不弹卡、不真写、不碰凭证。
// 真缺口:三层逐层交付后无总对账面——五场逐场三层指纹/席位/场次是否对版、必需回执共几封归哪席、同一套登记同喂三闸是否一致、回执+双登记齐后夜里/离线/本地未验还挡不挡、五件套是否齐,无一处实算;任一层漂移都可能让开卡闸误判ready。本包聚合三层,不复制上游判定,不改上游本体。
// 诚实口径:总对账齐≠回执已到≠脚本已写≠已预告≠已弹卡≠已施工≠四证齐(仍0/4);真回执/真登记全0时ready卡0;S09/S12保留域James席,指纹只记面名不记凭证值。
import { writeFileSync, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STEPS } from './backup-four-evidence-construction-order-2026-12-23-core.mjs';
import { CARD_STEPS, CARD_SURFACES, sessionPlan, cardGate, buildPlan, validatePlan } from './backup-approval-card-merge-plan-precondition-2026-12-23-core.mjs';
import { SPECS, registerScripts, buildRegistry, validateRegistry } from './backup-five-session-merged-script-registry-precondition-2026-12-23-core.mjs';
import { ANNOUNCES, registerAnnounces, buildAnnounceRegistry, validateAnnounceRegistry } from './backup-card-announce-phrasing-registry-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
// 三层五件套(core/verify/status/page/evidence)落点
export const LAYERS = [
  { layer: 'merge-plan', label: '批准卡合并计划', files: [
    'backup-approval-card-merge-plan-precondition-2026-12-23-core.mjs',
    'verify-backup-approval-card-merge-plan-precondition-2026-12-23.mjs',
    'backup-approval-card-merge-plan-precondition-status-2026-12-23.json',
    'backup-approval-card-merge-plan-precondition-page-2026-12-23.md',
    'backup-approval-card-merge-plan-precondition-evidence-2026-12-23.md'] },
  { layer: 'script-registry', label: '五场合并脚本登记', files: [
    'backup-five-session-merged-script-registry-precondition-2026-12-23-core.mjs',
    'verify-backup-five-session-merged-script-registry-precondition-2026-12-23.mjs',
    'backup-five-session-merged-script-registry-precondition-status-2026-12-23.json',
    'backup-five-session-merged-script-registry-precondition-page-2026-12-23.md',
    'backup-five-session-merged-script-registry-precondition-evidence-2026-12-23.md'] },
  { layer: 'announce-registry', label: '开卡预告句式登记', files: [
    'backup-card-announce-phrasing-registry-precondition-2026-12-23-core.mjs',
    'verify-backup-card-announce-phrasing-registry-precondition-2026-12-23.mjs',
    'backup-card-announce-phrasing-registry-precondition-status-2026-12-23.json',
    'backup-card-announce-phrasing-registry-precondition-page-2026-12-23.md',
    'backup-card-announce-phrasing-registry-precondition-evidence-2026-12-23.md'] },
];
export function layerPresence() {
  return LAYERS.map(L => {
    const present = L.files.filter(f => existsSync(join(HERE, f)));
    const bytes = present.reduce((a, f) => a + statSync(join(HERE, f)).size, 0);
    return { layer: L.layer, label: L.label, present: present.length, of: L.files.length,
      missing: L.files.filter(f => !existsSync(join(HERE, f))), bytes };
  });
}
// 逐场三层对版:面/保留/席位/场次/卡数/句式钉脚本指纹
export function stepRows() {
  const sessions = sessionPlan().sessions;
  return CARD_STEPS.map(id => {
    const spec = SPECS[id], ann = ANNOUNCES[id], surf = CARD_SURFACES[id];
    const session = sessions.find(s => s.steps[0] === id);
    const checks = {
      surfaceMatch: spec.surface === surf.surface && ann.surface === surf.surface,
      retainedMatch: spec.retained === surf.retained && ann.retained === surf.retained,
      rulerSeatMatch: spec.rulerSeat === ann.rulerSeat && spec.rulerSeat === (surf.retained ? 'james' : 'commander'),
      sessionMatch: spec.session === session.session && ann.session === session.session,
      cardsOne: spec.cards === 1 && ann.cards === 1 && session.cards === 1,
      announcePinsSpec: ann.specHash === spec.specHash,
    };
    return { step: id, session: session.session, surface: surf.surface, retained: surf.retained,
      rulerSeat: spec.rulerSeat, cards: spec.cards, specHash: spec.specHash, announceHash: ann.announceHash,
      checks, consistent: Object.values(checks).every(Boolean) };
  });
}
// 必需回执台账:施工回执(逐场裁席)+脚本登记回执+句式登记回执,逐场三封
export function receiptLedger() {
  const rows = [];
  for (const id of CARD_STEPS) {
    const seat = SPECS[id].rulerSeat;
    rows.push({ step: id, kind: 'construction-ruling', rulerSeat: seat, onFile: 0 });
    rows.push({ step: id, kind: 'script-registration', rulerSeat: seat, onFile: 0 });
    rows.push({ step: id, kind: 'announce-registration', rulerSeat: seat, onFile: 0 });
  }
  return { rows, total: rows.length,
    commander: rows.filter(r => r.rulerSeat === 'commander').length,
    james: rows.filter(r => r.rulerSeat === 'james').length, onFile: 0 };
}
// 合并开卡闸:回执ready(cardGate)×脚本登记×句式登记×夜里/离线/本地验证,逐场计;executable恒false
export function combinedGate(receipts = [], scriptEvents = [], announceEvents = [], ctx = {}) {
  const rs = registerScripts(scriptEvents), ra = registerAnnounces(announceEvents);
  const g = cardGate(receipts, { mergedScriptsReady: true, ...ctx });
  const rows = g.rows.map(row => {
    const blockers = [...row.blockers.filter(b => b !== 'merged-script-not-ready')];
    if (!rs.registeredSteps.includes(row.id)) blockers.push('script-not-registered');
    if (!ra.registeredSteps.includes(row.id)) blockers.push('announce-not-registered');
    let verdict = blockers.length ? 'blocked'
      : (row.verdict === 'hang-pending-james' ? 'hang-pending-james' : 'ready-one-card-announce-first');
    return { id: row.id, verdict, blockers };
  });
  return { rows, readyCards: rows.filter(r => r.verdict.startsWith('ready')).length,
    hangCards: rows.filter(r => r.verdict === 'hang-pending-james').length,
    blockedCards: rows.filter(r => r.verdict === 'blocked').length,
    invalid: rs.invalid.length + ra.invalid.length + g.invalidReceipts, executable: false };
}
export async function buildTotal() {
  const [plan, registry, announce] = [await buildPlan(), await buildRegistry(), await buildAnnounceRegistry()];
  const rows = stepRows(), presence = layerPresence(), ledger = receiptLedger();
  const R = (stepId, ruler = 'commander') => ({ stepId, ruler, decision: 'approved', letterRef: 'SIM-ONLY', simOnly: true });
  const allR = STEPS.map(s => R(s.id, s.phase === 'retained-gate' ? 'james' : 'commander'));
  const regS = ids => ids.map(id => ({ step: id, specHash: SPECS[id].specHash, letterRef: 'SIM-ONLY', registrar: 'liudi-s5' }));
  const regA = ids => ids.map(id => ({ step: id, announceHash: ANNOUNCES[id].announceHash, letterRef: 'SIM-ONLY', registrar: 'liudi-s5' }));
  const sc = (name, receipts, sIds, aIds, ctx = {}) => {
    const r = combinedGate(receipts, regS(sIds), regA(aIds), ctx);
    return { name, ready: r.readyCards, hang: r.hangCards, blocked: r.blockedCards, invalid: r.invalid };
  };
  const scenarios = [
    sc('no-receipt-no-registration', [], [], []),
    sc('receipts-only', allR, [], []),
    sc('script-registration-only', allR, CARD_STEPS, []),
    sc('announce-registration-only', allR, [], CARD_STEPS),
    sc('all-three-layers-ready', allR, CARD_STEPS, CARD_STEPS),
    sc('all-ready-night', allR, CARD_STEPS, CARD_STEPS, { isNight: true }),
    sc('all-ready-offline', allR, CARD_STEPS, CARD_STEPS, { jamesOnline: false }),
    sc('all-ready-not-local-verified', allR, CARD_STEPS, CARD_STEPS, { localVerified: false }),
    sc('s07s08-all-layers', [R('S01'), R('S02'), R('S07'), R('S08')], ['S07', 'S08'], ['S07', 'S08']),
    sc('duplicate-script-registration', allR, ['S07', 'S07'], CARD_STEPS),
    sc('both-registered-no-receipt', [], CARD_STEPS, CARD_STEPS),
  ];
  const fingerprint = sha(rows.map(r => `${r.step}:${r.specHash}:${r.announceHash}`).join('|')).slice(0, 12);
  return {
    kind: 'backup-card-precondition-total-reconciliation', date: '2026-12-23', operator: 'liudi-s5', organ: 'backup',
    rows, consistentSteps: rows.filter(r => r.consistent).length,
    totalCards: rows.reduce((a, r) => a + r.cards, 0),
    retainedSteps: rows.filter(r => r.retained).length,
    presence, presenceComplete: presence.filter(p => p.present === p.of).length,
    presenceBytes: presence.reduce((a, p) => a + p.bytes, 0),
    receiptLedger: ledger,
    upstreamErrs: { plan: validatePlan(plan), registry: validateRegistry(registry), announce: validateAnnounceRegistry(announce) },
    upstreamFingerprints: { plan: plan.fingerprint, registry: registry.fingerprint, announce: announce.fingerprint },
    receiptsOnFile: 0, scriptRegisteredOnFile: 0, announceRegisteredOnFile: 0, readyCardsNow: 0,
    scenarios, fingerprint, fourEvidence: '0/4',
    judgement: 'card-precondition-layers-reconciled-awaiting-receipts-and-registrations',
    boundary: '总对账齐≠回执已到≠脚本已写≠已预告≠已弹卡≠已施工≠四证齐(仍0/4);三层逐场对版提案待裁,回执+双登记+白天在线+本地验证齐才喂开卡',
    executed: false, scriptWritten: false, announced: false, registered: false, cardShown: false,
    mounted: false, remoteWritten: false, workflowModified: false, credentialTouched: false,
    deployed: false, accepted: false, sent: false, ruling: null,
  };
}
export function validateTotal(d) {
  const errs = [];
  if (d.rows.map(r => r.step).join(',') !== 'S07,S08,S09,S10,S12') errs.push('五场集漂移');
  if (d.consistentSteps !== 5 || d.rows.some(r => !r.consistent)) errs.push('三层逐场对版漂移');
  if (d.totalCards !== 5 || d.rows.some(r => r.cards !== 1)) errs.push('一卡一场漂移');
  if (d.retainedSteps !== 2) errs.push('保留域场非2');
  if (new Set(d.rows.map(r => r.specHash)).size !== 5 || new Set(d.rows.map(r => r.announceHash)).size !== 5) errs.push('指纹不唯一');
  if (d.presenceComplete !== 3 || d.presence.some(p => p.missing.length)) errs.push('三层五件套不齐');
  if (d.receiptLedger.total !== 15 || d.receiptLedger.commander !== 9 || d.receiptLedger.james !== 6 || d.receiptLedger.onFile !== 0) errs.push('必需回执台账漂移');
  if (d.upstreamErrs.plan.length || d.upstreamErrs.registry.length || d.upstreamErrs.announce.length) errs.push('上游validate红');
  if (d.receiptsOnFile !== 0 || d.scriptRegisteredOnFile !== 0 || d.announceRegisteredOnFile !== 0 || d.readyCardsNow !== 0) errs.push('真状态冒充');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  if (sc['all-three-layers-ready']?.ready !== 5) errs.push('三层齐就绪非5');
  if (sc['receipts-only']?.ready !== 0 || sc['script-registration-only']?.ready !== 0 || sc['announce-registration-only']?.ready !== 0) errs.push('单层冒充三层齐');
  if (sc['all-ready-night']?.ready !== 0 || sc['all-ready-offline']?.hang !== 5 || sc['all-ready-not-local-verified']?.ready !== 0) errs.push('夜里/离线/本地验证处置漂移');
  if (sc['s07s08-all-layers']?.ready !== 2) errs.push('逐场喂闸非2');
  if (sc['duplicate-script-registration']?.invalid !== 1) errs.push('重复登记未挡');
  if (sc['both-registered-no-receipt']?.ready !== 0) errs.push('无回执冒充就绪');
  if (d.executed || d.scriptWritten || d.announced || d.registered || d.cardShown || d.accepted || d.ruling !== null) errs.push('冒充已写/预告/登记/弹卡/验收/已裁');
  return errs;
}
export function renderPage(d) {
  return `# 备份开卡前置总对账一页 2026-12-23（未发送,待指挥官验收）\n\n三层五件套齐${d.presenceComplete}/3、逐场对版${d.consistentSteps}/5、合计${d.totalCards}卡、保留域${d.retainedSteps}场、必需回执${d.receiptLedger.total}封(指挥官${d.receiptLedger.commander}/James${d.receiptLedger.james})在册${d.receiptLedger.onFile}、现ready卡${d.readyCardsNow}、四证${d.fourEvidence}。\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--execute', '--show-card', '--register', '--announce', '--send'].includes(x))) { console.error('拒绝:开卡前置总对账包只读本地不弹卡不真写'); process.exit(2); }
  const d = await buildTotal();
  const errs = validateTotal(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-card-precondition-total-reconciliation-status-2026-12-23.json'), JSON.stringify(d, null, 2));
    writeFileSync(join(HERE, 'backup-card-precondition-total-reconciliation-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ rows: d.rows.map(r => `${r.step}:${r.consistent ? '对版' : '漂移'}:${r.specHash}/${r.announceHash}`),
    presence: d.presence.map(p => `${p.layer}:${p.present}/${p.of}`), receiptLedger: { total: d.receiptLedger.total, commander: d.receiptLedger.commander, james: d.receiptLedger.james },
    scenarios: d.scenarios, judgement: d.judgement, fingerprint: d.fingerprint, validateErrs: errs }, null, 2));
  if (errs.length) process.exit(1);
  process.exitCode = 1; // 四证0/4报警态
}
