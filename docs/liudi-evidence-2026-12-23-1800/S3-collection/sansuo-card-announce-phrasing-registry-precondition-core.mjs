// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 合并计划(5卡5面一场一卡)真调用cardGate + 合并脚本登记(SPECS/registerScripts/buildPackage)聚合；只读本地，不弹卡不派发不立单不销账不首抓不入湖不供数不收费不部署不发信
// ③输出: 采集开卡预告句式登记前置包——5场预告句式(点几张/干什么/为什么/误点后果/点完回读/不在线挂清单/夜里不弹)+句式指纹钉脚本指纹+完整性闸+登记闸(句式与脚本双登记齐才喂开卡闸)
// ④唯一操作人: liudi-s3；不自销账不自验收，待指挥官验收；C波三路与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真登记0、ready卡0、完整三锁0/17、登记0/83如实标，句式登记齐≠已预告≠已弹卡≠已施工≠已销账
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as PLAN from './sansuo-approval-card-merge-plan-precondition-core.mjs';
import * as SCRIPT from './sansuo-merged-script-registry-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');

// 逐场预告三件（提案待裁）：干什么/为什么/误点后果，余件统一带；句面只记面名不记凭证值
const DETAIL = {
  'reg-construction-readback-a': { what: '把A波6类采集源的登记施工一次做完并回读对版', why: '登记是全链第一段,回读不过就不进首抓,先把登记面钉死', misclick: '误点同意也只是登记落面,不抓数据不入湖不供数,可按快照整场回滚' },
  'dispatch-capture-a': { what: '对A波6类做首抓,样本只进隔离区并判定', why: '样本判定过才谈得上入湖,隔离区先验真伪与口径', misclick: '误点同意样本也只进隔离区,不入湖不供数不售卖,判定不过整批销毁' },
  'dispatch-lake-a': { what: '把判定过的A波样本入湖并建湖面血缘', why: '入湖才有可追溯的货架,署名随行防出处丢失', misclick: '误点同意湖出口仍恒关,不供数不收费,可按快照回滚出湖' },
  'dispatch-supply-a': { what: '给A波供数面装开关与验票,开关默认关', why: '没买看不见不能调,先装开关验票才谈得上供数', misclick: '误点同意开关仍默认关,不售卖不收费price=null,涉钱面另升掌舵人不混这张卡' },
  'dispatch-bc-downstream': { what: 'B/C波下游逐段施工,等B口径与C三路裁后才开', why: 'B/C口径未裁先施工必返工,逐段串行回读不过不进下段', misclick: '误点同意也只动下游逐段面,半锁明示不冒充完整三锁,涉钱面另升掌舵人' },
};
export function announceSpec(card) {
  const spec = SCRIPT.SPECS[card.step], d = DETAIL[card.step];
  const a = {
    announceId: `sansuo-card-announce-${card.step}-2026-12-23`, step: card.step, session: card.round,
    surface: card.surface, cards: spec.cards, rulerSeat: spec.rulerSeat, retained: spec.retained,
    what: d.what, why: d.why, misclick: d.misclick,
    afterClick: '点完我当场回读对版,报实数,不对版整场回滚不部分销账',
    offline: '你不在线就不弹卡,挂清单等你,其余活先干,不连环重试',
    night: '夜里不弹新卡,攒到白天一次说清',
    overOne: '本场只点1张卡,不用先等点头;若变成多张,开工前一次说清等你点头',
    specHash: spec.specHash, status: 'proposal-awaiting-commander-ruling',
  };
  a.sentence = `掌舵人,等下要点${a.cards}张卡:${a.what}。为什么:${a.why}。${a.misclick}。${a.afterClick}。${a.offline};${a.night}。`;
  a.announceHash = sha(JSON.stringify({ ...a, announceHash: undefined })).slice(0, 16);
  return a;
}
export const ANNOUNCES = Object.fromEntries(PLAN.CARDS.map(c => [c.step, announceSpec(c)]));
const FORBIDDEN_KEYS = /token|secret_value|password|passphrase|credential_value|api[_-]?key/i;

// 句式完整性闸：六件缺一逐名拒；句面须带卡数/为什么/误点/回读/不在线/夜里；指纹钉脚本指纹防漂移
export function validateAnnounce(a) {
  const errs = [];
  const card = PLAN.CARDS.find(c => c.step === a.step);
  if (!card) errs.push(`unknown-step:${a.step}`);
  else {
    if (a.surface !== card.surface) errs.push('surface-mismatch');
    if (a.session !== card.round) errs.push('session-mismatch');
    if (a.specHash !== SCRIPT.SPECS[a.step].specHash) errs.push('spec-hash-mismatch');
  }
  if (a.rulerSeat !== 'commander') errs.push('ruler-seat-mismatch');
  if (a.cards !== 1) errs.push(`cards-not-one:${a.cards}`);
  for (const f of ['what', 'why', 'misclick', 'afterClick', 'offline', 'night', 'overOne']) if (!a[f]) errs.push(`${f}-missing`);
  for (const k of ['点1张卡', '为什么', '误点', '回读', '不在线', '夜里不弹']) if (!a.sentence?.includes(k)) errs.push(`sentence-missing:${k}`);
  if (FORBIDDEN_KEYS.test(JSON.stringify(a))) errs.push('credential-key-in-announce');
  if (a.price !== undefined && a.price !== null) errs.push('price-not-null');
  const expect = sha(JSON.stringify({ ...a, announceHash: undefined })).slice(0, 16);
  if (a.announceHash !== expect) errs.push('announce-hash-drift');
  return errs;
}

// 登记闸：须回执信件引用+句式指纹对版+登记席≠裁席+逐单独立letterRef；逐场计（非全有全无）
export function registerAnnounces(events = []) {
  const registered = {}, invalid = [], seenHash = new Set(), seenLetter = new Set();
  for (const e of events) {
    const a = ANNOUNCES[e.step], bad = [];
    if (!a) bad.push('unknown-step');
    else {
      if (e.announceHash !== a.announceHash) bad.push('hash-drift');
      if (!e.letterRef) bad.push('letter-ref-missing');
      if (e.registrar === a.rulerSeat) bad.push('registrar-equals-ruler');
      if (registered[e.step]) bad.push('duplicate-registration');
      if (seenHash.has(e.announceHash)) bad.push('duplicate-hash');
      if (e.letterRef && seenLetter.has(e.letterRef)) bad.push('same-letter-across-steps');
      if (FORBIDDEN_KEYS.test(JSON.stringify(e))) bad.push('credential-key');
      if (e.price !== undefined && e.price !== null) bad.push('price-not-null');
    }
    if (bad.length) invalid.push({ step: e.step, reasons: bad });
    else { registered[e.step] = e; seenHash.add(e.announceHash); seenLetter.add(e.letterRef); }
  }
  return { registered, registeredSteps: Object.keys(registered), invalid };
}

// 双登记开卡闸：真调用PLAN.cardGate判步ready，句式与脚本双登记齐才ready；单登记不算
export function combinedGate({ completed = [], announceEvents = [], scriptEvents = [], localVerified = true, night = false, jamesOffline = false } = {}) {
  const ra = registerAnnounces(announceEvents), rs = SCRIPT.registerScripts(scriptEvents);
  const g = PLAN.cardGate({ completed, scripts: rs.registeredSteps, localVerified, night, jamesOffline });
  const readyCards = g.readyCards.filter(s => ra.registeredSteps.includes(s));
  const blocked = [...(g.blocked ?? []), ...g.readyCards.filter(s => !ra.registeredSteps.includes(s)).map(s => ({ step: s, why: 'no-announce-registration' }))];
  return { valid: g.valid, errs: g.errs, readyCards, pendingJames: g.pendingJames, blocked,
    announceRegistered: ra.registeredSteps.length, scriptRegistered: rs.registeredSteps.length,
    invalid: ra.invalid.length + rs.invalid.length, executable: false };
}

let _cache = null;
export function buildPackage() {
  if (_cache) return structuredClone(_cache);
  const upstreamScript = SCRIPT.buildPackage();
  const rows = PLAN.CARDS.map(c => {
    const a = ANNOUNCES[c.step];
    return { step: c.step, session: c.round, announceId: a.announceId, surface: a.surface, cards: a.cards,
      rulerSeat: a.rulerSeat, retained: a.retained, announceHash: a.announceHash, specHash: a.specHash,
      sentenceChars: a.sentence.length, sentence: a.sentence, errs: validateAnnounce(a),
      upstreamAnnounce: SCRIPT.SPECS[c.step].announce, registered: false };
  });
  const allSteps = PLAN.CARDS.map(c => c.step);
  const aChainPre = ['establish-a-acceptance-close', 'dispatch-reg-batch1', 'dispatch-reg-batch2', 'dispatch-reg-batch3', 'dispatch-reg-batch4'];
  const ann = ids => ids.map((id, i) => ({ step: id, announceHash: ANNOUNCES[id].announceHash, letterRef: `SIM-ONLY-A${i}-${id}`, registrar: 'liudi-s3' }));
  const scr = ids => ids.map((id, i) => ({ step: id, specHash: SCRIPT.SPECS[id].specHash, letterRef: `SIM-ONLY-S${i}-${id}`, registrar: 'liudi-s3' }));
  const scene = (completed, annIds, scrIds, opts = {}) => {
    const g = combinedGate({ completed, announceEvents: ann(annIds), scriptEvents: scr(scrIds), ...opts });
    return { valid: g.valid, readyCards: g.readyCards, pendingJames: g.pendingJames,
      announceRegistered: g.announceRegistered, scriptRegistered: g.scriptRegistered, invalid: g.invalid };
  };
  const dup = registerAnnounces([...ann([allSteps[0]]), { step: allSteps[0], announceHash: ANNOUNCES[allSteps[0]].announceHash, letterRef: 'SIM-ONLY-DUP', registrar: 'liudi-s3' }]);
  const drift = registerAnnounces([{ step: allSteps[0], announceHash: 'deadbeefdeadbeef', letterRef: 'SIM-ONLY', registrar: 'liudi-s3' }]);
  const sameLetter = registerAnnounces(allSteps.slice(0, 2).map(id => ({ step: id, announceHash: ANNOUNCES[id].announceHash, letterRef: 'SIM-ONLY-SAME', registrar: 'liudi-s3' })));
  const scenes = {
    noRegistration: scene(aChainPre, [], []),
    announceOnly: scene(aChainPre, allSteps, []),
    scriptOnly: scene(aChainPre, [], allSteps),
    bothAtRegStage: scene(aChainPre, allSteps, allSteps),
    bothAtCaptureStage: scene([...aChainPre, allSteps[0]], allSteps, allSteps),
    bothNoReceipt: scene([], allSteps, allSteps),
    bothNight: scene(aChainPre, allSteps, allSteps, { night: true }),
    bothOffline: scene(aChainPre, allSteps, allSteps, { jamesOffline: true }),
    regBothOnly: scene(aChainPre, [allSteps[0]], [allSteps[0]]),
    duplicateAnnounce: { registered: dup.registeredSteps.length, invalid: dup.invalid.length },
    hashDrift: { registered: drift.registeredSteps.length, invalid: drift.invalid.length },
    sameLetterAcrossSteps: { registered: sameLetter.registeredSteps.length, invalid: sameLetter.invalid.length },
  };
  const p = {
    title: '采集开卡预告句式登记前置包', date: '2026-12-23', operator: 'liudi-s3', organ: 'collection+总线',
    rows, announceCount: rows.length, errTotal: rows.reduce((a, r) => a + r.errs.length, 0),
    totalCards: rows.reduce((a, r) => a + r.cards, 0), sessions: rows.length, maxCardsPerSession: 1,
    sentenceCharsTotal: rows.reduce((a, r) => a + r.sentenceChars, 0),
    upstream: { scriptVerdict: upstreamScript.verdict, scriptValid: SCRIPT.validate(upstreamScript).length === 0,
      specCount: upstreamScript.specCount, totalCards: upstreamScript.totalCards },
    scenes,
    trueReceiptsOnFile: 0, registeredOnFile: 0, readyCards: 0, blockedCards: rows.length,
    verdict: 'card-announce-phrasing-registry-awaiting-registration-receipts',
    completeThreeLocks: '0/17', registration: '0/83', captureAllowed: false, inLake: false, supplied: false, charging: false, price: null,
    registered: false, captured: false, paid: false, executed: false, dispatched: false, deployed: false,
    accepted: false, closed: false, cardShown: false, announced: false, scriptWritten: false,
    ruling: null,
    nextStep: '待指挥官裁：5场句式逐场定版(干什么/为什么/误点口径)、登记回执格式与落点、双登记喂闸口径与开卡施工序；C波三路与涉钱/商用/售卖面升James，裁前不弹卡不派发不销账不收费',
  };
  p.fingerprint = sha(rows.map(r => `${r.step}:${r.announceHash}`).join('|')).slice(0, 12);
  _cache = structuredClone(p);
  return p;
}

export function validate(p = buildPackage()) {
  const errs = []; const fresh = buildPackage();
  if (p.fingerprint !== fresh.fingerprint) errs.push('fingerprint-drift');
  if (p.announceCount !== 5 || p.errTotal !== 0 || p.totalCards !== 5 || p.rows?.some(r => r.cards !== 1)) errs.push('announce-count-drift');
  if (new Set(p.rows?.map(r => r.announceHash)).size !== 5) errs.push('announce-hash-not-unique');
  if (!p.upstream?.scriptValid || p.upstream?.specCount !== 5 || p.upstream?.totalCards !== 5) errs.push('upstream-drift');
  const sc = p.scenes ?? {};
  for (const k of ['noRegistration', 'announceOnly', 'scriptOnly', 'bothNoReceipt', 'bothNight'])
    if (sc[k]?.readyCards?.length !== 0) errs.push(`scene-${k}`);
  if (JSON.stringify(sc.bothAtRegStage?.readyCards) !== JSON.stringify(['reg-construction-readback-a'])) errs.push('scene-bothAtRegStage');
  if (JSON.stringify(sc.bothAtCaptureStage?.readyCards) !== JSON.stringify(['dispatch-capture-a'])) errs.push('scene-bothAtCaptureStage');
  if (JSON.stringify(sc.regBothOnly?.readyCards) !== JSON.stringify(['reg-construction-readback-a'])) errs.push('scene-regBothOnly');
  if (sc.bothOffline?.readyCards?.length !== 0 || sc.bothOffline?.pendingJames?.length !== 1) errs.push('scene-bothOffline');
  if (sc.duplicateAnnounce?.invalid !== 1 || sc.hashDrift?.invalid !== 1 || sc.sameLetterAcrossSteps?.invalid !== 1) errs.push('scene-registration-rejects');
  if (p.trueReceiptsOnFile !== 0 || p.registeredOnFile !== 0 || p.readyCards !== 0 || p.blockedCards !== 5) errs.push('true-state-drift');
  if (p.completeThreeLocks !== '0/17' || p.registration !== '0/83' || p.captureAllowed !== false || p.charging !== false || p.price !== null) errs.push('true-numbers-drift');
  if (p.registered || p.executed || p.dispatched || p.accepted || p.closed || p.cardShown || p.announced) errs.push('boundary-drift');
  return errs;
}

export function renderPage(p = buildPackage()) {
  return `# 采集开卡预告句式登记前置包（2026-12-23，未发送）\n\n- 5场句式${p.announceCount}件各1卡合计${p.totalCards}卡、句式错${p.errTotal}、句长合计${p.sentenceCharsTotal}字、指纹${p.fingerprint}\n- 真回执0、真登记0、ready卡0、blocked卡${p.blockedCards}；完整三锁0/17、登记0/83、price=null\n- 判定 ${p.verdict}；句式登记齐≠已预告≠已弹卡≠已销账，句式与脚本双登记齐才喂开卡闸\n- ${p.nextStep}\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--show-card', '--dispatch', '--register', '--announce', '--execute', '--close'].includes(x))) { console.error('拒绝：只读前置包不弹卡不预告不登记不销账'); process.exit(2); }
  const p = buildPackage(); const errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-card-announce-phrasing-registry-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-card-announce-phrasing-registry-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ verdict: p.verdict, announces: p.announceCount, totalCards: p.totalCards, errTotal: p.errTotal, fingerprint: p.fingerprint, errs }, null, 2));
  process.exit(errs.length ? 1 : 0);
}
