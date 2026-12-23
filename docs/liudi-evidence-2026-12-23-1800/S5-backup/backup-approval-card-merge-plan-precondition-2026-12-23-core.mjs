// 接口卡五栏：归件=器官backup｜功能=备份批准卡合并计划前置包(5张施工卡跨步合并/分场/预告/夜里离线处置,只读本地)｜输入=真调用施工序前置gate/STEP_CARDS+批准通道WRITE_PLANS/countCards/combinedCards/precheck/CHANNEL_RULES+回执登记总对账buildTotal｜输出=合并计划投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不真写、不弹卡、不挂载、不落仓、不改workflow、不碰凭证。
// 真缺口:批准通道包只算S07/S08两步2卡,施工序前置只给5卡总数(S07/S08/S09/S10/S12)——五卡各落什么执行面、哪几张能合并一张、依赖序逼出至少几场、>1卡怎样一次说清、回执ready后哪场先开、夜里/不在线挂哪几张,无一处实算;真施工逐个弹卡正是2026-12-15/16事故。本包补合并计划层,不复制上游判定。
// 诚实口径:计划齐≠已预检≠已弹卡≠已施工;回执在册0时五卡全blocked;S09/S12涉workflow/secret保留域James席;批准卡≠裁定回执,两闸分开计。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STEPS } from './backup-four-evidence-construction-order-2026-12-23-core.mjs';
import { gate, STEP_CARDS } from './backup-four-evidence-true-evidence-construction-precondition-2026-12-23-core.mjs';
import { WRITE_PLANS, countCards, combinedCards, precheck, CHANNEL_RULES } from './backup-construction-approved-channel-2026-12-23-core.mjs';
import { buildTotal, validateTotal } from './backup-receipt-registry-total-reconciliation-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
// 五卡执行面(提案待指挥官裁):面不同=无单一execute可合并;同面才谈合并
export const CARD_SURFACES = {
  S07: { surface: 'local-cron-create', retained: false, writes: 'cron job创建+去重状态初始化(WRITE_PLANS实算)' },
  S08: { surface: 'repo-push', retained: false, writes: 'LEDGER.jsonl落仓commit+push(WRITE_PLANS实算)' },
  S09: { surface: 'workflow-secret', retained: true, writes: 'Actions排期核查修复workflow/secret改动(保留域James)' },
  S10: { surface: 'netdisk-write', retained: false, writes: '网盘手动试点同步最新2份只加不删不覆写+回读三同' },
  S12: { surface: 'workflow-sync', retained: true, writes: 'workflow加同步步定时跑+失败报警(保留域James,依赖S10)' },
};
export const CARD_STEPS = Object.keys(CARD_SURFACES);
export function cardCountOf(id) {
  if (WRITE_PLANS[id]) return countCards(WRITE_PLANS[id]).cards; // S07/S08真调用上游实算
  return STEP_CARDS[id] ?? 0;
}
// 合并判定:两步可合并一张 iff 同执行面且无依赖先后且均非保留域跨席
export function mergeable(a, b) {
  const reasons = [];
  if (CARD_SURFACES[a].surface !== CARD_SURFACES[b].surface) reasons.push(`执行面不同:${CARD_SURFACES[a].surface}≠${CARD_SURFACES[b].surface}`);
  const dep = (x, y) => STEPS.find(s => s.id === x).deps.includes(y);
  if (dep(a, b) || dep(b, a)) reasons.push('依赖先后不可同场合并');
  if (CARD_SURFACES[a].retained !== CARD_SURFACES[b].retained) reasons.push('保留域席位不同');
  return { mergeable: reasons.length === 0, reasons };
}
// 分场计划(提案):默认一场一卡免>1卡预告;同场多卡须开工前一次说清等点头
export function sessionPlan(ids = CARD_STEPS) {
  const sessions = ids.map(id => ({ session: `one-card-${id}`, steps: [id], cards: cardCountOf(id),
    surface: CARD_SURFACES[id].surface, retained: CARD_SURFACES[id].retained,
    announce: `点1张卡/${id} ${STEPS.find(s => s.id === id).step}` }));
  return { sessions, sessionCount: sessions.length, totalCards: sessions.reduce((a, s) => a + s.cards, 0),
    maxCardsPerSession: Math.max(...sessions.map(s => s.cards)), overOneCardSessions: sessions.filter(s => s.cards > 1).length };
}
// 开卡闸:回执ready(上游gate)×本地验证×合并脚本×夜里×在线,逐卡判定;executable恒false
export function cardGate(receipts = [], ctx = {}) {
  const { localVerified = true, mergedScriptsReady = false, jamesOnline = true, isNight = false } = ctx;
  const g = gate(receipts);
  const readySet = new Set(g.rows.filter(r => r.ready).map(r => r.id));
  const rows = CARD_STEPS.map(id => {
    const blockers = [];
    if (!readySet.has(id)) blockers.push('receipt-not-ready');
    if (!localVerified) blockers.push('local-not-verified');
    if (!mergedScriptsReady) blockers.push('merged-script-not-ready');
    if (isNight) blockers.push('night-no-new-card');
    let verdict = blockers.length ? 'blocked' : (!jamesOnline ? 'hang-pending-james' : 'ready-one-card-announce-first');
    // S07/S08与上游precheck交叉复核(回执已批口径)
    let upstream = null;
    if (WRITE_PLANS[id]) upstream = precheck({ stepId: id, rulingApproved: readySet.has(id), localVerified, mergedScriptReady: mergedScriptsReady, jamesOnline, isNight, rollbackReady: true }).verdict;
    return { id, surface: CARD_SURFACES[id].surface, retained: CARD_SURFACES[id].retained, cards: cardCountOf(id),
      receiptReady: readySet.has(id), verdict, blockers, upstreamPrecheck: upstream };
  });
  return { rows, readyCards: rows.filter(r => r.verdict.startsWith('ready')).length,
    hangCards: rows.filter(r => r.verdict === 'hang-pending-james').length,
    blockedCards: rows.filter(r => r.verdict === 'blocked').length,
    invalidReceipts: g.invalid.length, executable: false };
}
export async function buildPlan() {
  const total = await buildTotal();
  const pairs = [];
  for (let i = 0; i < CARD_STEPS.length; i++) for (let j = i + 1; j < CARD_STEPS.length; j++)
    pairs.push({ pair: `${CARD_STEPS[i]}+${CARD_STEPS[j]}`, ...mergeable(CARD_STEPS[i], CARD_STEPS[j]) });
  const plan = sessionPlan();
  const R = (stepId, ruler = 'commander') => ({ stepId, ruler, decision: 'approved', letterRef: 'SIM-ONLY', simOnly: true });
  const allR = STEPS.map(s => R(s.id, s.phase === 'retained-gate' ? 'james' : 'commander'));
  const wave1 = ['S01', 'S02', 'S03', 'S04'].map(id => R(id));
  const sc = (name, receipts, ctx) => { const r = cardGate(receipts, ctx); return { name, ready: r.readyCards, hang: r.hangCards, blocked: r.blockedCards, invalid: r.invalidReceipts }; };
  const scenarios = [
    sc('no-receipt', [], { mergedScriptsReady: true }),
    sc('wave1-only', wave1, { mergedScriptsReady: true }),
    sc('all-approved-scripts-ready', allR, { mergedScriptsReady: true }),
    sc('all-approved-no-script', allR, { mergedScriptsReady: false }),
    sc('all-approved-night', allR, { mergedScriptsReady: true, isNight: true }),
    sc('all-approved-offline', allR, { mergedScriptsReady: true, jamesOnline: false }),
    sc('all-approved-not-local-verified', allR, { mergedScriptsReady: true, localVerified: false }),
    sc('s07s08-only-approved', [R('S01'), R('S02'), R('S07'), R('S08')], { mergedScriptsReady: true }),
  ];
  const now = cardGate([], { mergedScriptsReady: false });
  const fingerprint = createHash('sha256').update(pairs.map(p => `${p.pair}:${p.mergeable}`).join('|') + plan.totalCards).digest('hex').slice(0, 12);
  return {
    kind: 'backup-approval-card-merge-plan-precondition', date: '2026-12-23', operator: 'liudi-s5', organ: 'backup',
    cardSteps: CARD_STEPS, surfaces: CARD_SURFACES, pairs, mergeablePairs: pairs.filter(p => p.mergeable).length,
    upstreamCombinedS07S08: combinedCards(), sessionPlan: plan, channelRules: CHANNEL_RULES,
    receiptsOnFile: 0, readyCardsNow: now.readyCards, blockedCardsNow: now.blockedCards,
    registryReceipts: total.receiptsOnFile ?? 0, upstreamValidateErrs: validateTotal(total),
    scenarios, fingerprint, fourEvidence: '0/4',
    judgement: 'merge-plan-mapped-awaiting-receipts-and-scripts',
    boundary: '合并计划齐≠已预检≠已弹卡≠已施工≠四证齐(仍0/4);五卡五面不可跨步合并,一场一卡提案待裁;S09/S12保留域James',
    executed: false, cardShown: false, mounted: false, remoteWritten: false, workflowModified: false,
    credentialTouched: false, deployed: false, accepted: false, sent: false, ruling: null,
  };
}
export function validatePlan(d) {
  const errs = [];
  if (d.cardSteps.join(',') !== 'S07,S08,S09,S10,S12') errs.push('卡步集漂移');
  if (d.sessionPlan.totalCards !== 5 || d.sessionPlan.sessionCount !== 5 || d.sessionPlan.maxCardsPerSession !== 1) errs.push('五卡五场一卡一场漂移');
  if (d.mergeablePairs !== 0) errs.push('跨步可合并冒充');
  if (d.upstreamCombinedS07S08.total !== 2 || d.upstreamCombinedS07S08.mergeableAcrossSteps !== false) errs.push('上游S07S08合计漂移');
  if (d.receiptsOnFile !== 0 || d.readyCardsNow !== 0 || d.blockedCardsNow !== 5) errs.push('真状态冒充');
  if (d.upstreamValidateErrs.length) errs.push('上游validate红');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  if (sc['all-approved-scripts-ready']?.ready !== 5) errs.push('全批就绪非5');
  if (sc['all-approved-night']?.ready !== 0 || sc['all-approved-offline']?.hang !== 5) errs.push('夜里/离线处置漂移');
  if (sc['s07s08-only-approved']?.ready !== 2) errs.push('S07S08先行非2');
  if (d.executed || d.cardShown || d.accepted || d.ruling !== null) errs.push('冒充已执行/弹卡/验收/已裁');
  return errs;
}
export function renderPage(d) {
  return `# 备份批准卡合并计划前置一页 2026-12-23（未发送,待指挥官验收）\n\n五卡${d.cardSteps.join('/')}五执行面、跨步可合并对${d.mergeablePairs}/10、一场一卡共${d.sessionPlan.sessionCount}场合计${d.sessionPlan.totalCards}卡、回执在册${d.receiptsOnFile}、现ready卡${d.readyCardsNow} blocked${d.blockedCardsNow}、四证${d.fourEvidence}。\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--execute', '--show-card', '--mount', '--push', '--construct', '--send'].includes(x))) { console.error('拒绝:合并计划前置包只读本地不弹卡'); process.exit(2); }
  const d = await buildPlan();
  const errs = validatePlan(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-approval-card-merge-plan-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2));
    writeFileSync(join(HERE, 'backup-approval-card-merge-plan-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ cardSteps: d.cardSteps, mergeablePairs: d.mergeablePairs, sessions: d.sessionPlan.sessionCount, totalCards: d.sessionPlan.totalCards, readyNow: d.readyCardsNow, scenarios: d.scenarios, judgement: d.judgement, fingerprint: d.fingerprint, validateErrs: errs }, null, 2));
  if (errs.length) process.exit(1);
  process.exitCode = 1; // 四证0/4报警态
}
