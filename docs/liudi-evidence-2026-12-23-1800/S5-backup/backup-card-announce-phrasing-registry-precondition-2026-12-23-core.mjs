// 接口卡五栏：归件=器官backup｜功能=备份开卡预告句式登记前置包(五场开卡前一句话预告句式登记/完整性闸,只读本地)｜输入=真调用五场合并脚本登记SPECS/registerScripts+合并计划sessionPlan/cardGate+批准通道CHANNEL_RULES/precheck｜输出=句式登记册投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不弹卡、不真写、不碰凭证。
// 真缺口:五场规格与合并计划各只有一句「点1张卡/步名」预告,批准通道只给ready-one-card-announce-first判定——预告须说清哪几件(点几张/干什么/为什么/误点后果/点完怎样/不在线挂起/夜里不弹)、逐场句式怎样钉指纹、句式未登记齐能不能开卡,无一处实算;预告不清正是掌舵人连环点卡不知点什么的事故根。本包补句式登记层,不复制上游判定,句式为提案待指挥官裁。
// 诚实口径:句式登记齐≠已预告≠已弹卡≠已施工;真登记在册0时五场全blocked;S09/S12保留域James席,句式只记面名不记凭证值。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHANNEL_RULES, precheck, WRITE_PLANS } from './backup-construction-approved-channel-2026-12-23-core.mjs';
import { CARD_STEPS, sessionPlan, cardGate } from './backup-approval-card-merge-plan-precondition-2026-12-23-core.mjs';
import { SPECS, registerScripts, buildRegistry, validateRegistry } from './backup-five-session-merged-script-registry-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
// 逐场预告六件(提案待裁):干什么/为什么/误点后果,余三件由通道规则统一带
const DETAIL = {
  S07: { what: '在本机装一个定时提醒,到点查备份有没有新包', why: '证四报警要挂载,先有定时才谈得上报警', misclick: '误点同意也只是装上定时,不删不改任何备份包,可随时卸掉' },
  S08: { what: '把备份台账推到团队仓留底', why: '证一台账要落仓,两席才对得上同一本账', misclick: '误点同意只是多推一版台账,不动备份包本体,可回滚上一版' },
  S09: { what: '修云端定时任务的排期核查(只记面名不记值)', why: '证一排期要实跑留痕,先修核查才证得了', misclick: '误点同意只改排期核查面,不删包不改包,可按快照回滚' },
  S10: { what: '把最新2份备份包同步到网盘,只加不删不覆写', why: '证二异地要有真副本,网盘先试点2份验三同', misclick: '误点同意只多2份副本,不删本地不覆写旧包,可删副本退回' },
  S12: { what: '给云端定时任务加同步步并带失败报警(等S10先行)', why: '证二同步要常态跑,失败要有人知道', misclick: '误点同意只加同步与报警步,不删包,可按快照回滚' },
};
export function announceSpec(id) {
  const spec = SPECS[id], d = DETAIL[id];
  const a = {
    announceId: `card-announce-${id.toLowerCase()}-2026-12-23`, step: id, session: spec.session,
    cards: spec.cards, retained: spec.retained, rulerSeat: spec.rulerSeat, surface: spec.surface,
    what: d.what, why: d.why, misclick: d.misclick,
    afterClick: '点完我当场回读对版,报实数给你,不对版整场回滚不部分销账',
    offline: '你不在线就不弹卡,挂清单等你,其余活先干,不连环重试',
    night: '夜里不弹新卡,攒到白天一次说清',
    overOne: '本场只点1张卡,不用先等点头;若变成多张,开工前一次说清等你点头',
    specHash: spec.specHash, status: 'proposal-awaiting-commander-ruling',
  };
  a.sentence = `掌舵人,等下要点${a.cards}张卡:${a.what}。为什么:${a.why}。${a.misclick}。${a.afterClick}。${a.offline};${a.night}。`;
  a.announceHash = sha(JSON.stringify({ ...a, announceHash: undefined })).slice(0, 16);
  return a;
}
export const ANNOUNCES = Object.fromEntries(CARD_STEPS.map(id => [id, announceSpec(id)]));
const FORBIDDEN_KEYS = /token|secret_value|password|passphrase|credential_value|api[_-]?key/i;
// 句式完整性闸:六件缺一逐名拒;句面须带卡数/误点/不在线/夜里
export function validateAnnounce(a) {
  const errs = [];
  if (!CARD_STEPS.includes(a.step)) errs.push(`unknown-step:${a.step}`);
  else {
    if (a.specHash !== SPECS[a.step].specHash) errs.push('spec-hash-mismatch');
    if (a.retained !== SPECS[a.step].retained) errs.push('retained-mismatch');
  }
  if (a.retained && a.rulerSeat !== 'james') errs.push('retained-seat-not-james');
  if (a.cards !== 1) errs.push(`cards-not-one:${a.cards}`);
  for (const f of ['what', 'why', 'misclick', 'afterClick', 'offline', 'night', 'overOne']) if (!a[f]) errs.push(`${f}-missing`);
  for (const k of ['点1张卡', '为什么', '误点', '回读', '不在线', '夜里不弹']) if (!a.sentence?.includes(k)) errs.push(`sentence-missing:${k}`);
  if (FORBIDDEN_KEYS.test(JSON.stringify(a))) errs.push('credential-key-in-announce');
  const expect = sha(JSON.stringify({ ...a, announceHash: undefined })).slice(0, 16);
  if (a.announceHash !== expect) errs.push('announce-hash-drift');
  return errs;
}
// 登记闸:须回执引用+句式指纹对版+登记席≠裁席;句式与脚本双登记齐才喂开卡(逐场计)
export function registerAnnounces(events = []) {
  const registered = {}, invalid = [], seenHash = new Set();
  for (const e of events) {
    const a = ANNOUNCES[e.step], bad = [];
    if (!a) bad.push('unknown-step');
    else {
      if (e.announceHash !== a.announceHash) bad.push('hash-drift');
      if (!e.letterRef) bad.push('letter-ref-missing');
      if (e.registrar === a.rulerSeat) bad.push('registrar-equals-ruler');
      if (registered[e.step]) bad.push('duplicate-registration');
      if (seenHash.has(e.announceHash)) bad.push('duplicate-hash');
      if (FORBIDDEN_KEYS.test(JSON.stringify(e))) bad.push('credential-key');
    }
    if (bad.length) invalid.push({ step: e.step, reasons: bad });
    else { registered[e.step] = e; seenHash.add(e.announceHash); }
  }
  return { registered, registeredSteps: Object.keys(registered), invalid };
}
export async function buildAnnounceRegistry() {
  const upstream = await buildRegistry();
  const sessions = sessionPlan().sessions;
  const rows = CARD_STEPS.map(id => ({ step: id, session: sessions.find(s => s.steps[0] === id).session,
    announceId: ANNOUNCES[id].announceId, cards: ANNOUNCES[id].cards, retained: ANNOUNCES[id].retained,
    rulerSeat: ANNOUNCES[id].rulerSeat, announceHash: ANNOUNCES[id].announceHash,
    sentenceChars: ANNOUNCES[id].sentence.length, errs: validateAnnounce(ANNOUNCES[id]),
    upstreamAnnounce: SPECS[id].announce,
    upstreamPrecheck: WRITE_PLANS[id] ? precheck({ stepId: id, rulingApproved: true, localVerified: true, mergedScriptReady: true, jamesOnline: true, isNight: false, rollbackReady: true }).verdict : null,
    registered: false }));
  const R = (stepId, ruler = 'commander') => ({ stepId, ruler, decision: 'approved', letterRef: 'SIM-ONLY', simOnly: true });
  const allR = CARD_STEPS.concat(['S01','S02','S03','S04','S05','S06','S11','S13','S14']).map(id => R(id, ['S05','S06','S09','S12'].includes(id) ? 'james' : 'commander'));
  const regA = ids => registerAnnounces(ids.map(id => ({ step: id, announceHash: ANNOUNCES[id].announceHash, letterRef: 'SIM-ONLY', registrar: 'liudi-s5' })));
  const regS = ids => registerScripts(ids.map(id => ({ step: id, specHash: SPECS[id].specHash, letterRef: 'SIM-ONLY', registrar: 'liudi-s5' })));
  const sc = (name, receipts, annIds, scriptIds) => {
    const ra = regA(annIds), rs = regS(scriptIds);
    const g = cardGate(receipts, { mergedScriptsReady: true });
    const ready = g.rows.filter(row => row.verdict.startsWith('ready')
      && ra.registeredSteps.includes(row.id) && rs.registeredSteps.includes(row.id)).length;
    return { name, announceRegistered: ra.registeredSteps.length, scriptRegistered: rs.registeredSteps.length,
      invalid: ra.invalid.length + rs.invalid.length, readyCards: ready };
  };
  const scenarios = [
    sc('no-registration', allR, [], []),
    sc('announce-only', allR, CARD_STEPS, []),
    sc('script-only', allR, [], CARD_STEPS),
    sc('both-registered', allR, CARD_STEPS, CARD_STEPS),
    sc('s07s08-both', allR, ['S07','S08'], ['S07','S08']),
    sc('both-no-receipt', [], CARD_STEPS, CARD_STEPS),
    sc('duplicate-announce', allR, ['S07','S07'], CARD_STEPS),
  ];
  const drift = registerAnnounces([{ step: 'S07', announceHash: 'deadbeefdeadbeef', letterRef: 'SIM-ONLY', registrar: 'liudi-s5' }]);
  const fingerprint = sha(rows.map(r => `${r.step}:${r.announceHash}`).join('|')).slice(0, 12);
  return {
    kind: 'backup-card-announce-phrasing-registry-precondition', date: '2026-12-23', operator: 'liudi-s5', organ: 'backup',
    channelRules: CHANNEL_RULES, rows, announceCount: rows.length,
    errTotal: rows.reduce((a, r) => a + r.errs.length, 0),
    totalCards: rows.reduce((a, r) => a + r.cards, 0), retainedAnnounces: rows.filter(r => r.retained).length,
    registeredOnFile: 0, readyCardsNow: 0, upstreamRegistryErrs: validateRegistry(upstream),
    scenarios, driftInvalid: drift.invalid.length, fingerprint, fourEvidence: '0/4',
    judgement: 'announce-phrasings-mapped-awaiting-registration-receipts',
    boundary: '句式登记齐≠已预告≠已弹卡≠已施工≠四证齐(仍0/4);五场各一句式提案待裁,句式与脚本双登记齐才喂开卡,登记后指纹漂移整拒',
    executed: false, announced: false, registered: false, cardShown: false, mounted: false,
    remoteWritten: false, workflowModified: false, credentialTouched: false, deployed: false,
    accepted: false, sent: false, ruling: null,
  };
}
export function validateAnnounceRegistry(d) {
  const errs = [];
  if (d.rows.map(r => r.step).join(',') !== 'S07,S08,S09,S10,S12') errs.push('五场集漂移');
  if (d.errTotal !== 0 || d.totalCards !== 5 || d.rows.some(r => r.cards !== 1)) errs.push('句式完整性/一卡一场漂移');
  if (new Set(d.rows.map(r => r.announceHash)).size !== 5) errs.push('指纹不唯一');
  if (d.retainedAnnounces !== 2) errs.push('保留域句式非2');
  if (d.registeredOnFile !== 0 || d.readyCardsNow !== 0) errs.push('真状态冒充');
  if (d.upstreamRegistryErrs.length) errs.push('上游validate红');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  if (sc['both-registered']?.readyCards !== 5) errs.push('双登记就绪非5');
  if (sc['announce-only']?.readyCards !== 0 || sc['script-only']?.readyCards !== 0 || sc['no-registration']?.readyCards !== 0) errs.push('单登记冒充双齐');
  if (sc['s07s08-both']?.readyCards !== 2) errs.push('逐场喂闸非2');
  if (sc['both-no-receipt']?.readyCards !== 0) errs.push('无回执冒充就绪');
  if (sc['duplicate-announce']?.invalid !== 1 || d.driftInvalid !== 1) errs.push('重复/漂移未挡');
  if (d.executed || d.announced || d.registered || d.cardShown || d.accepted || d.ruling !== null) errs.push('冒充已预告/登记/弹卡/验收/已裁');
  return errs;
}
export function renderPage(d) {
  return `# 备份开卡预告句式登记前置一页 2026-12-23（未发送,待指挥官验收）\n\n五场句式${d.announceCount}件各1卡合计${d.totalCards}卡、句式错${d.errTotal}、保留域句式${d.retainedAnnounces}、真登记在册${d.registeredOnFile}、现ready卡${d.readyCardsNow}、四证${d.fourEvidence}。\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--execute', '--show-card', '--register', '--announce', '--send'].includes(x))) { console.error('拒绝:句式登记前置包只读本地不弹卡不真写'); process.exit(2); }
  const d = await buildAnnounceRegistry();
  const errs = validateAnnounceRegistry(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-card-announce-phrasing-registry-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2));
    writeFileSync(join(HERE, 'backup-card-announce-phrasing-registry-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ rows: d.rows.map(r => `${r.step}:${r.cards}卡:${r.announceHash}`), scenarios: d.scenarios, judgement: d.judgement, fingerprint: d.fingerprint, validateErrs: errs }, null, 2));
  if (errs.length) process.exit(1);
  process.exitCode = 1; // 四证0/4报警态
}
