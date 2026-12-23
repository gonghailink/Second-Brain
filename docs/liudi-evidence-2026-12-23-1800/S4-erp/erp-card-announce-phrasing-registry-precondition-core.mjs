// 接口卡五栏（S4续真缺口，只读本地不弹卡不接真账）
// ①归件: 器官ERP+面板 ②唯一操作人: liudi-s4（不预告、不登记、不弹卡、不追加本体、
//        不点亮、不部署、不自销账）
// ③输入: ERP合并脚本登记buildSpecs/registerScripts/buildRegistry/validateRegistry真调用
//        （16场规格指纹、已点亮1/待点亮29、149件补丁）+批准卡合并计划cardGate真调用判开卡；
//        登记事件仅SIM-ONLY模拟，非真信非真登记
// ④输出: 16场开卡预告句式（六件：点1张卡/干什么/为什么/误点后果/点完回读/不在线挂清单
//        +夜里不弹+超一张先说清等点头）+句式完整性闸+登记闸（回执信件引用+句式指纹对版+
//        登记席≠裁席+同信跨步整拒）+句式脚本双登记喂开卡闸情景实算
// ⑤边界: synthetic=true、appendReady/applied/appendedToBody/panelLit/deployed/executed/
//        accepted/cardShown/announced/scriptWritten/registered=false、ruling=null；
//        句式登记齐≠已预告≠已登记≠已弹卡≠已追加≠已点亮≠已接真账；
//        句式逐场定版/登记落点待指挥官裁，真账P5/P11升James不入句式批。
// 真缺口: 合并脚本规格每场只有一句「点1张卡/步名/误点后果见规格」占位预告——开卡前
//         一句话须说清哪几件、逐场句式怎样钉指纹防漂移、句式未登记齐能不能开卡、
//         单登记（只脚本或只句式）会不会误判ready，无一处实算；预告不清正是
//         2026-12-15/16掌舵人连环点卡不知点什么的事故根。同名件施工前文件0、
//         开关账「ERP开卡预告」命中0。本包补句式登记层，真调用上游cardGate判开卡，
//         不复制判定、不改上游本体。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { buildSpecs, registerScripts, buildRegistry, validateRegistry }
  from './erp-merged-script-registry-precondition-core.mjs';
import { cardGate } from './erp-approval-card-merge-plan-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = s => createHash('sha256').update(s).digest('hex');
const WAVE_SIZES = [4, 4, 4, 5, 7, 3, 2];

// 逐场预告三件（提案待裁）：干什么/为什么/误点后果；余件由批准通道纪律统一带。
// 补丁/式样点名149件与指纹链；追加/点亮逐波点名波次台数与串行挡，不接真账。
function detail(spec) {
  if (spec.stepId === 'patch-construction') return {
    what: '把149件补丁一次写进29台节稿（按钮禁用118+panelLit29+formal计数2）',
    why: '29台节稿按钮118个未禁用，不先补齐追加进本体不合fail-closed',
    misclick: '误点同意也只是改29稿文件不追加本体不接真账，可按58文件快照整批回滚' };
  if (spec.stepId === 'style-construction') return {
    what: '把29台节稿式样一次定版重写（补丁回读过后才跑）',
    why: '式样先行会让补丁指纹漂移，补丁回读后定版才对得上账',
    misclick: '误点同意也只是重写29稿文件不追加本体不接真账，可按58文件快照整批回滚' };
  if (spec.stepId.startsWith('append-construction-wave')) return {
    what: `把ERP第${spec.wave}波${WAVE_SIZES[spec.wave - 1]}台节稿一次追加进驾驶舱本体`,
    why: '逐波串行，上一波回读截图点亮过才轮到这一波，不齐追加防本体漂移',
    misclick: `误点同意也只是追加第${spec.wave}波${WAVE_SIZES[spec.wave - 1]}节不点亮不接真账，可按快照整文件回滚` };
  return {
    what: `把ERP第${spec.wave}波${WAVE_SIZES[spec.wave - 1]}台节稿一次点亮（点亮回执后于截图不预批）`,
    why: '追加回读与截图过指挥官才裁点亮，点亮了才算这一波真进驾驶舱',
    misclick: `误点同意也只是点亮第${spec.wave}波${WAVE_SIZES[spec.wave - 1]}台不接真账不真记账，可按快照回滚记未点亮` };
}
export function announceSpec(spec) {
  const d = detail(spec);
  const a = {
    announceId: `erp-card-announce-${spec.stepId}-2026-12-23`,
    stepId: spec.stepId, session: spec.session, wave: spec.wave,
    surface: spec.surface, ruler: spec.ruler, retained: spec.retained,
    round: spec.round, cards: spec.cards,
    what: d.what, why: d.why, misclick: d.misclick,
    afterClick: '点完我当场回读对版报实数，不对版整场回滚不部分销账',
    offline: '你不在线就不弹卡，挂清单等你，其余活先干，不连环重试',
    night: '夜里不弹新卡，攒到白天一次说清',
    overOne: '本场只点1张卡不用先等点头；若变成多张，开工前一次说清等你点头',
    upstreamAnnounce: spec.announce, specHash: spec.specHash,
    status: 'proposal-awaiting-commander-ruling', executable: false,
  };
  a.sentence = `掌舵人，等下要点${a.cards}张卡：${a.what}。为什么：${a.why}。` +
    `${a.misclick}。${a.afterClick}。${a.offline}；${a.night}。`;
  a.announceHash = sha(JSON.stringify({ ...a, announceHash: undefined })).slice(0, 16);
  return a;
}
let _specs = null, _announces = null;
function specsCached() { if (!_specs) _specs = buildSpecs(); return _specs; }
export function buildAnnounces() {
  if (!_announces) _announces = specsCached().map(announceSpec);
  return _announces;
}
const FORBIDDEN_KEYS = /token|secret_value|password|passphrase|credential_value|api[_-]?key/i;
// 句式完整性闸：六件缺一逐名拒；句面须带卡数/为什么/误点/回读/不在线/夜里不弹
export function validateAnnounce(a) {
  const errs = [];
  const spec = specsCached().find(s => s.stepId === a.stepId);
  if (!spec) errs.push(`unknown-step:${a.stepId}`);
  else {
    if (a.surface !== spec.surface) errs.push('surface-mismatch');
    if (a.specHash !== spec.specHash) errs.push('spec-hash-mismatch');
    if (a.retained !== spec.retained) errs.push('retained-mismatch');
    if (a.cards !== spec.cards) errs.push('cards-mismatch');
    if (a.session !== spec.session || a.round !== spec.round)
      errs.push('session-round-mismatch');
  }
  if (a.retained) errs.push('retained-unexpected');
  if (a.cards !== 1) errs.push(`cards-not-one:${a.cards}`);
  for (const f of ['what', 'why', 'misclick', 'afterClick', 'offline', 'night', 'overOne'])
    if (!a[f]) errs.push(`${f}-missing`);
  for (const k of ['点1张卡', '为什么', '误点', '回读', '不在线', '夜里不弹'])
    if (!a.sentence?.includes(k)) errs.push(`sentence-missing:${k}`);
  if (FORBIDDEN_KEYS.test(JSON.stringify(a))) errs.push('credential-key-in-announce');
  const expect = sha(JSON.stringify({ ...a, announceHash: undefined })).slice(0, 16);
  if (a.announceHash !== expect) errs.push('announce-hash-drift');
  return errs;
}
// 登记闸：登记事件须回执信件引用+句式指纹对版+登记席≠裁席；
// 重复登记/重复指纹/同信跨步整拒该件；句式与脚本双登记齐的场才喂开卡
// （逐场计，单登记不算）。
export function registerAnnounces(events = []) {
  const announces = Object.fromEntries(buildAnnounces().map(a => [a.stepId, a]));
  const registered = {}, invalid = [];
  const seenHash = new Set(), seenLetter = new Map();
  for (const e of events) {
    const a = announces[e.stepId]; const bad = [];
    if (!a) bad.push(`unknown-step:${e.stepId}`);
    else {
      if (!e.letterRef) bad.push('letter-ref-missing');
      if (e.announceHash !== a.announceHash) bad.push('announce-hash-drift');
      if (!e.registrar || e.registrar === a.ruler) bad.push('registrar-equals-ruler');
      if (registered[e.stepId]) bad.push('duplicate-registration');
      if (seenHash.has(e.announceHash) && !registered[e.stepId]) bad.push('duplicate-hash');
      if (e.letterRef && seenLetter.has(e.letterRef) &&
          seenLetter.get(e.letterRef) !== e.stepId) bad.push('same-letter-cross-step');
      if (FORBIDDEN_KEYS.test(JSON.stringify(e))) bad.push('credential-key-in-event');
    }
    if (bad.length) invalid.push({ stepId: e.stepId, errs: bad });
    else {
      registered[e.stepId] = { letterRef: e.letterRef, announceHash: e.announceHash,
        registrar: e.registrar };
      seenHash.add(e.announceHash); seenLetter.set(e.letterRef, e.stepId);
    }
  }
  return { registered, invalid, registeredSteps: Object.keys(registered) };
}

// SIM-ONLY上游序输入（与合并计划/脚本登记情景同口径，非真信）
const simAppend = (scope, extra = {}) => ({ ruler: 'commander', scope,
  decision: 'approve', letterRef: 'SIM-ONLY', ...extra });
const APPEND_ALL = () => [simAppend('patch-execution'), simAppend('style-finalization'),
  ...[1,2,3,4,5,6,7].map(w => simAppend('append-wave', { wave: w }))];
const RECEIPTS9 = ['receipt-patch-execution', 'receipt-style-finalization',
  ...[1,2,3,4,5,6,7].map(w => `receipt-append-wave${w}`)];
const PRE = ['receipt-patch-execution', 'receipt-style-finalization', 'patch-construction',
  'patch-readback', 'style-construction', 'style-readback'];

let cached = null;
export async function buildAnnounceRegistry() {
  if (cached) return structuredClone(cached);
  const built = await buildFresh(); cached = built; return structuredClone(built);
}
async function buildFresh() {
  const registry = await buildRegistry();
  const registryValidation = await validateRegistry(registry);
  const specs = specsCached(), announces = buildAnnounces();
  const announceErrs = announces.flatMap(a =>
    validateAnnounce(a).map(e => `${a.stepId}:${e}`));
  const allIds = announces.map(a => a.stepId);
  const annEvent = id => ({ stepId: id,
    announceHash: announces.find(a => a.stepId === id).announceHash,
    letterRef: `SIM-ONLY-ANN-${id}`, registrar: 'liudi-s4' });
  const scriptEvent = id => ({ stepId: id,
    specHash: specs.find(s => s.stepId === id).specHash,
    letterRef: `SIM-ONLY-REG-${id}`, registrar: 'liudi-s4' });
  // 双登记喂闸：cardGate ready卡 ∩ 句式登记齐 ∩ 脚本登记齐（逐场计）
  const feed = (annEvents, scriptIds, order, extra = {}) => {
    const ra = registerAnnounces(annEvents);
    const rs = registerScripts(scriptIds.map(scriptEvent));
    const g = cardGate({ order, mergedScripts: rs.registeredSteps,
      localVerified: extra.localVerified ?? rs.registeredSteps,
      night: extra.night, jamesOnline: extra.jamesOnline });
    const both = id => ra.registeredSteps.includes(id) && rs.registeredSteps.includes(id);
    return { announceRegistered: ra.registeredSteps.length,
      scriptRegistered: rs.registeredSteps.length,
      invalid: ra.invalid.length + rs.invalid.length,
      valid: g.valid, readyCards: g.readyCards.filter(both),
      pendingJames: g.pendingJames.filter(both), executable: false };
  };
  const nine = { completed: RECEIPTS9, appendReceipts: APPEND_ALL() };
  const preDone = [...RECEIPTS9, ...PRE.slice(2)];
  const scenarios = [
    { id: 'no-registration', ...feed([], [], nine) },
    { id: 'announce-only', ...feed(allIds.map(annEvent), [], nine) },
    { id: 'script-only', ...feed([], allIds, nine) },
    { id: 'both-registered-nine-receipts',
      ...feed(allIds.map(annEvent), allIds, nine) },
    { id: 'only-patch-both-registered',
      ...feed([annEvent('patch-construction')], ['patch-construction'], nine) },
    { id: 'both-registered-append-wave1',
      ...feed(allIds.map(annEvent), allIds,
        { completed: [...preDone, 'snapshot-wave1'], appendReceipts: APPEND_ALL() }) },
    { id: 'both-registered-no-receipt',
      ...feed(allIds.map(annEvent), allIds, {}) },
    { id: 'both-registered-not-local-verified',
      ...feed(allIds.map(annEvent), allIds, nine, { localVerified: [] }) },
    { id: 'both-registered-night',
      ...feed(allIds.map(annEvent), allIds, nine, { night: true }) },
    { id: 'both-registered-james-offline',
      ...feed(allIds.map(annEvent), allIds, nine, { jamesOnline: false }) },
    { id: 'duplicate-announce-registration',
      ...feed([annEvent('patch-construction'),
        { ...annEvent('patch-construction'), letterRef: 'SIM-ONLY-ANN-DUP' }],
        ['patch-construction'], nine) },
    { id: 'announce-hash-drift',
      ...feed([{ ...annEvent('patch-construction'), announceHash: 'deadbeefdeadbeef' }],
        ['patch-construction'], nine) },
  ].map(s => ({ simulatedOnly: true, ...s }));
  return {
    item: 'erp-card-announce-phrasing-registry-precondition', organ: 'ERP+面板',
    operator: 'liudi-s4',
    judgement: 'card-announce-phrasing-registry-precondition-awaiting-registration',
    upstream: { judgement: registry.judgement, valid: registryValidation.valid,
      bodyBytes: registry.upstream.bodyBytes, patchCount: registry.upstream.patchCount,
      specs: registry.totals.specs, cards: registry.totals.cards,
      scriptFingerprint: registry.fingerprint },
    announces, scenarios,
    totals: { announces: announces.length, announceErrs: announceErrs.length,
      surfaces: new Set(announces.map(a => a.surface)).size,
      cards: announces.reduce((x, a) => x + a.cards, 0),
      uniqueHashes: new Set(announces.map(a => a.announceHash)).size,
      retainedAnnounces: announces.filter(a => a.retained).length,
      sentenceChars: announces.reduce((x, a) => x + a.sentence.length, 0) },
    fingerprint: sha(announces.map(a => a.announceHash).join('|')).slice(0, 12),
    receiptsOnFile: 0, registrationsOnFile: 0, readyCards: 0, blockedCards: 16,
    appendedDesks: 0, totalDesks: 29, lit: registry.lit, pendingLit: registry.pendingLit,
    appendReady: false, synthetic: true, applied: false, appendedToBody: false,
    panelLit: false, deployed: false, executed: false, accepted: false, cardShown: false,
    announced: false, scriptWritten: false, registered: false, ruling: null,
    pending_unique_total: null,
  };
}

export async function validateAnnounceRegistry(s) {
  const errs = []; const bad = (c, m) => { if (!c) errs.push(m); };
  bad(s.judgement === 'card-announce-phrasing-registry-precondition-awaiting-registration',
    'bad-judgement');
  bad(s.operator === 'liudi-s4' && s.organ === 'ERP+面板', 'operator-organ');
  bad(s.totals?.announces === 16 && s.totals?.announceErrs === 0 &&
      s.totals?.surfaces === 3 && s.totals?.cards === 16 &&
      s.totals?.uniqueHashes === 16 && s.totals?.retainedAnnounces === 0 &&
      s.totals?.sentenceChars > 0, 'totals');
  bad(s.receiptsOnFile === 0 && s.registrationsOnFile === 0 && s.readyCards === 0 &&
      s.blockedCards === 16 && s.appendedDesks === 0 && s.lit === 1 &&
      s.pendingLit === 29, 'true-state');
  bad(s.upstream?.valid === true && s.upstream?.bodyBytes === 7522363 &&
      s.upstream?.patchCount === 149 && s.upstream?.specs === 16 &&
      s.upstream?.cards === 16, 'upstream');
  const scen = id => (s.scenarios || []).find(x => x.id === id);
  const readyIs = (id, arr, ann, scr, inv, pending = []) => scen(id)?.valid &&
    JSON.stringify(scen(id)?.readyCards) === JSON.stringify(arr) &&
    JSON.stringify(scen(id)?.pendingJames) === JSON.stringify(pending) &&
    scen(id)?.announceRegistered === ann && scen(id)?.scriptRegistered === scr &&
    scen(id)?.invalid === inv;
  bad(readyIs('no-registration', [], 0, 0, 0), 'scen-none');
  bad(readyIs('announce-only', [], 16, 0, 0), 'scen-announce-only');
  bad(readyIs('script-only', [], 0, 16, 0), 'scen-script-only');
  bad(readyIs('both-registered-nine-receipts', ['patch-construction'], 16, 16, 0), 'scen-both');
  bad(readyIs('only-patch-both-registered', ['patch-construction'], 1, 1, 0), 'scen-patch');
  bad(readyIs('both-registered-append-wave1', ['append-construction-wave1'], 16, 16, 0),
    'scen-append1');
  bad(readyIs('both-registered-no-receipt', [], 16, 16, 0), 'scen-no-receipt');
  bad(readyIs('both-registered-not-local-verified', [], 16, 16, 0), 'scen-no-local');
  bad(readyIs('both-registered-night', [], 16, 16, 0), 'scen-night');
  bad(readyIs('both-registered-james-offline', [], 16, 16, 0, ['patch-construction']),
    'scen-offline');
  bad(readyIs('duplicate-announce-registration', ['patch-construction'], 1, 1, 1),
    'scen-duplicate');
  bad(readyIs('announce-hash-drift', [], 0, 1, 1), 'scen-drift');
  bad((s.scenarios || []).every(x => x.executable === false), 'scenarios-executable');
  bad(s.appendReady === false && s.applied === false && s.appendedToBody === false &&
      s.panelLit === false && s.deployed === false && s.executed === false &&
      s.accepted === false && s.cardShown === false && s.announced === false &&
      s.scriptWritten === false && s.registered === false && s.ruling === null &&
      s.pending_unique_total === null, 'boundary');
  const fresh = await buildAnnounceRegistry();
  bad(JSON.stringify(s.announces) === JSON.stringify(fresh.announces), 'announces-drift');
  bad(JSON.stringify(s.scenarios) === JSON.stringify(fresh.scenarios), 'scenarios-drift');
  bad(s.fingerprint === fresh.fingerprint, 'fingerprint-drift');
  return { valid: errs.length === 0, errs };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(a => ['--register', '--show-card', '--announce', '--append',
      '--apply', '--deploy', '--light', '--connect-ledger'].includes(a))) {
    console.error('refused: card announce phrasing registry precondition only, nothing announced');
    process.exit(2);
  }
  const s = await buildAnnounceRegistry(); const v = await validateAnnounceRegistry(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'erp-card-announce-phrasing-registry-precondition-status-2026-12-23.json', dir),
      JSON.stringify({ ...s, valid: v.valid, errs: v.errs }, null, 2) + '\n');
    writeFileSync(new URL(
      'erp-card-announce-phrasing-registry-precondition-page-2026-12-23.md', dir),
`# ERP开卡预告句式登记前置（未发送，待指挥官验收）\n\n判定 ${s.judgement}：真回执0、真登记0、ready卡0、blocked卡${s.blockedCards}、已追加0/29台，已点亮1/待点亮29不变，本体${s.upstream.bodyBytes}B未动。\n\n十六场句式（补丁1+式样1+追加7+点亮7，三执行面，每场1卡合计${s.totals.cards}卡，句式错${s.totals.announceErrs}，句式指纹${s.totals.uniqueHashes}个唯一钉脚本指纹，总指纹${s.fingerprint}，句长合计${s.totals.sentenceChars}字）；每句六件：点1张卡/干什么/为什么/误点后果/点完回读对版/不在线挂清单，另带夜里不弹、超一张开工前一次说清等点头。\n\n模拟${s.scenarios.length}景（SIM-ONLY非真信）：无登记ready0，只句式登记ready0，只脚本登记ready0，双登记+九回执ready补丁卡1（余15卡串行挡），只补丁双登记ready1，双登记+波1快照ready追加波1卡1，双登记无回执/未本地验/夜里ready0，掌舵人不在线ready0+补丁卡挂pending-james，重复句式登记invalid1 ready1，句式指纹漂移invalid1 ready0。登记闸须回执信件引用+句式指纹对版+登记席≠裁席，双登记逐场喂开卡闸单登记不算。\n\n边界：句式登记齐≠已预告≠已登记≠已弹卡≠已追加≠已点亮≠已接真账；appendReady=false、accepted=false、ruling=null。\n`);
  }
  console.log(JSON.stringify({ judgement: s.judgement, totals: s.totals,
    fingerprint: s.fingerprint, readyCards: s.readyCards, blockedCards: s.blockedCards,
    scenarios: s.scenarios.map(x => [x.id, x.announceRegistered, x.scriptRegistered,
      x.invalid, x.readyCards, x.pendingJames]),
    valid: v.valid, errs: v.errs }, null, 2));
  process.exit(v.valid ? 0 : 1);
}
