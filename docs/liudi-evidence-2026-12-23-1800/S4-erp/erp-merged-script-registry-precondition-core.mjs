// 接口卡五栏（S4续真缺口，只读本地不弹卡不接真账）
// ①归件: 器官ERP+面板 ②唯一操作人: liudi-s4（不弹卡、不追加本体、不点亮、不部署、不自销账）
// ③输入: ERP批准卡合并计划buildCards/buildSessions/cardGate/buildPlan真调用
//        （16卡三执行面一场一卡16轮、120对0可合并、已点亮1/待点亮29、149件补丁）；
//        登记事件仅SIM-ONLY模拟，非真信非真登记
// ④输出: 16场合并脚本规格（写步/快照/回滚/回读/幂等/预告/指纹）+规格完整性闸
//        +登记闸（回执信件引用+指纹对版+登记席≠裁席）+登记喂开卡闸情景实算
// ⑤边界: synthetic=true、appendReady/applied/appendedToBody/panelLit/deployed/executed/
//        accepted/cardShown/scriptWritten/registered=false、ruling=null；
//        登记册齐≠脚本已写≠已登记≠已弹卡≠已追加≠已点亮≠已接真账；
//        规格逐场定版/登记落点待指挥官裁，真账P5/P11升James不入脚本批。
// 真缺口: 合并计划只定一场一卡，开卡闸只收mergedScripts步名清单——16场脚本各须写死
//         哪些写步/快照/回滚/回读/幂等、规格指纹怎样钉、登记后漂移怎样挡、哪场登记齐
//         才喂开卡闸，无一处实算；脚本未写死逐条跑正是2026-12-15/16逐张弹卡事故。
//         同名件施工前文件0、开关账「ERP合并脚本登记」命中0。本包补脚本规格登记层，
//         真调用上游cardGate判开卡，不复制判定、不改上游本体。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { buildCards, buildSessions, cardGate, buildPlan, validatePlan }
  from './erp-approval-card-merge-plan-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = s => createHash('sha256').update(s).digest('hex');

// 16场脚本规格（提案待裁）：每场单mergeGroup=1卡；卡写步合并一次execute，
// 快照/回读/截图等非卡步同脚本内顺序跑，不另弹卡、不下载未合并件。
function proposalWrites(card) {
  if (card.stepId === 'patch-construction') return [
    { id: 'patch-construction-W1', card: true, mergeGroup: 'patch-construction-apply',
      do: '149件补丁一次execute写入29稿html+29status（按钮禁用118+panelLit29+formal计数2）' },
    { id: 'patch-construction-W2', card: false, mergeGroup: null,
      do: '复扫未禁用按钮0/panelLit缺0/formal缺0并回读58文件指纹' }];
  if (card.stepId === 'style-construction') return [
    { id: 'style-construction-W1', card: true, mergeGroup: 'style-construction-apply',
      do: '式样定版一次execute重写29稿html（补丁回读后才跑，防指纹漂移）' },
    { id: 'style-construction-W2', card: false, mergeGroup: null,
      do: '复扫式样一致性与未禁用按钮0并回读29稿指纹' }];
  if (card.stepId.startsWith('append-construction-wave')) return [
    { id: `${card.stepId}-W1`, card: true, mergeGroup: `${card.stepId}-append`,
      do: `快照本体后第${card.wave}波节稿一次追加进驾驶舱本体（合并一次execute）` },
    { id: `${card.stepId}-W2`, card: false, mergeGroup: null,
      do: '回读本体字节/节开闭平衡/本波节id各恰1次与模拟追加字节对版' },
    { id: `${card.stepId}-W3`, card: false, mergeGroup: null,
      do: '追加后截图验收镜头拍摄并登记引用（缺图挡点亮回执）' }];
  return [
    { id: `${card.stepId}-W1`, card: true, mergeGroup: `${card.stepId}-light`,
      do: `第${card.wave}波点亮一次execute（点亮回执后于截图，不预批）` },
    { id: `${card.stepId}-W2`, card: false, mergeGroup: null,
      do: '回读点亮态/节id恰1次/未禁用按钮0并截图登记引用' }];
}
export function countSpecCards(spec) {
  const groups = new Set((spec.writes || []).filter(w => w.card)
    .map(w => w.mergeGroup || w.id));
  return groups.size + (spec.downloads || 0);
}
export function scriptSpec(card, session) {
  const body = card.surface === 'cockpit-body';
  const spec = {
    scriptId: `merged-script-${card.stepId}-2026-12-23`,
    stepId: card.stepId, session: session.session, wave: card.wave,
    surface: card.surface, ruler: card.ruler, retained: card.retained,
    round: card.round, writes: proposalWrites(card), downloads: 0,
    snapshot: body
      ? '施工前快照:驾驶舱本体整文件+字节数+节开闭数留存'
      : '施工前快照:29稿html+29status共58文件指纹留存',
    rollback: body
      ? ['未执行:规格弃置零痕迹', '已执行不符:按快照整文件回滚(再一张卡开工前说清)',
         '回滚后本波记未追加/未点亮不冒充已点亮']
      : ['未执行:规格弃置零痕迹', '已执行不符:按58文件快照整批回滚(再一张卡开工前说清)',
         '回滚后补丁/式样记未执行不冒充已追加'],
    readback: body
      ? ['回读本体字节与模拟口径对版', '节开闭平衡且本波节id各恰1次', '截图引用在册']
      : ['复扫缺口清零', '58文件指纹与执行后登记对版', '本体字节未动'],
    idempotency: '同规格指纹重复登记拒;执行重跑先查现态已达目标则零写步退出',
    announce: `点1张卡/${card.stepId}合并脚本一次execute/误点后果见规格/点完回读对版/不在线挂清单夜里不弹`,
    status: 'proposal-awaiting-commander-ruling', executable: false,
  };
  spec.cards = countSpecCards(spec);
  spec.specHash = sha(JSON.stringify({ ...spec, specHash: undefined })).slice(0, 16);
  return spec;
}
export function buildSpecs() {
  const cards = buildCards(), sessions = buildSessions(cards);
  return cards.map((c, i) => scriptSpec(c, sessions[i]));
}
const FORBIDDEN_KEYS = /token|secret_value|password|passphrase|credential_value|api[_-]?key/i;
// 规格完整性闸：逐名拒
export function validateSpec(spec) {
  const errs = [];
  const card = buildCards().find(c => c.stepId === spec.stepId);
  if (!card) errs.push(`unknown-step:${spec.stepId}`);
  else {
    if (spec.surface !== card.surface) errs.push('surface-mismatch');
    if (spec.ruler !== card.ruler) errs.push('ruler-mismatch');
    if (spec.session !== card.session || spec.round !== card.round)
      errs.push('session-round-mismatch');
  }
  if (spec.retained) errs.push('retained-unexpected');
  if (!spec.writes?.some(w => w.card)) errs.push('no-card-write');
  if (countSpecCards(spec) !== 1) errs.push(`cards-not-one:${countSpecCards(spec)}`);
  if (spec.downloads > 0) errs.push('downloads-unmerged');
  if (!spec.snapshot) errs.push('snapshot-missing');
  if (!spec.rollback?.length) errs.push('rollback-missing');
  if (!spec.readback?.length) errs.push('readback-missing');
  if (!spec.idempotency) errs.push('idempotency-missing');
  if (!spec.announce) errs.push('announce-missing');
  if (FORBIDDEN_KEYS.test(JSON.stringify(spec.writes))) errs.push('credential-key-in-spec');
  const expect = sha(JSON.stringify({ ...spec, specHash: undefined })).slice(0, 16);
  if (spec.specHash !== expect) errs.push('spec-hash-drift');
  return errs;
}
// 登记闸：登记事件须回执信件引用+规格指纹对版+登记席≠裁席；
// 重复登记/重复指纹/同信跨步整组作废该件；登记齐的场才喂cardGate
// mergedScripts（逐场计，非全有全无）。
export function registerScripts(events = []) {
  const specs = Object.fromEntries(buildSpecs().map(s => [s.stepId, s]));
  const registered = {}, invalid = [];
  const seenHash = new Set(), seenLetter = new Map();
  for (const e of events) {
    const spec = specs[e.stepId]; const bad = [];
    if (!spec) bad.push(`unknown-step:${e.stepId}`);
    else {
      if (!e.letterRef) bad.push('letter-ref-missing');
      if (e.specHash !== spec.specHash) bad.push('spec-hash-drift');
      if (!e.registrar || e.registrar === spec.ruler) bad.push('registrar-equals-ruler');
      if (registered[e.stepId]) bad.push('duplicate-registration');
      if (seenHash.has(e.specHash) && !registered[e.stepId]) bad.push('duplicate-hash');
      if (e.letterRef && seenLetter.has(e.letterRef) &&
          seenLetter.get(e.letterRef) !== e.stepId) bad.push('same-letter-cross-step');
      if (FORBIDDEN_KEYS.test(JSON.stringify(e))) bad.push('credential-key-in-event');
    }
    if (bad.length) invalid.push({ stepId: e.stepId, errs: bad });
    else {
      registered[e.stepId] = { letterRef: e.letterRef, specHash: e.specHash,
        registrar: e.registrar };
      seenHash.add(e.specHash); seenLetter.set(e.letterRef, e.stepId);
    }
  }
  return { registered, invalid, registeredSteps: Object.keys(registered) };
}

// SIM-ONLY上游序输入（与合并计划情景同口径，非真信）
const simAppend = (scope, extra = {}) => ({ ruler: 'commander', scope,
  decision: 'approve', letterRef: 'SIM-ONLY', ...extra });
const APPEND_ALL = () => [simAppend('patch-execution'), simAppend('style-finalization'),
  ...[1,2,3,4,5,6,7].map(w => simAppend('append-wave', { wave: w }))];
const RECEIPTS9 = ['receipt-patch-execution', 'receipt-style-finalization',
  ...[1,2,3,4,5,6,7].map(w => `receipt-append-wave${w}`)];
const PRE = ['receipt-patch-execution', 'receipt-style-finalization', 'patch-construction',
  'patch-readback', 'style-construction', 'style-readback'];
const regEvent = (spec, n) => ({ stepId: spec.stepId, specHash: spec.specHash,
  letterRef: `SIM-ONLY-REG-${n}`, registrar: 'liudi-s4' });

let cached = null;
export async function buildRegistry() {
  if (cached) return structuredClone(cached);
  const built = await buildFresh(); cached = built; return structuredClone(built);
}
async function buildFresh() {
  const plan = await buildPlan();
  const planValidation = await validatePlan(plan);
  const specs = buildSpecs();
  const specErrs = specs.flatMap(s => validateSpec(s).map(e => `${s.stepId}:${e}`));
  const allEvents = specs.map((s, i) => regEvent(s, i + 1));
  const patchSpec = specs.find(s => s.stepId === 'patch-construction');
  const preDone = [...RECEIPTS9, ...PRE.slice(2)];
  const feed = (events, order, extra = {}) => {
    const reg = registerScripts(events);
    const g = cardGate({ order, mergedScripts: reg.registeredSteps,
      localVerified: reg.registeredSteps, ...extra });
    return { registered: reg.registeredSteps.length, invalid: reg.invalid.length,
      valid: g.valid, readyCards: g.readyCards, pendingJames: g.pendingJames,
      executable: false };
  };
  const scenarios = [
    { id: 'no-registration', ...feed([], { completed: RECEIPTS9, appendReceipts: APPEND_ALL() }) },
    { id: 'all-registered-nine-receipts',
      ...feed(allEvents, { completed: RECEIPTS9, appendReceipts: APPEND_ALL() }) },
    { id: 'only-patch-registered',
      ...feed([regEvent(patchSpec, 1)], { completed: RECEIPTS9, appendReceipts: APPEND_ALL() }) },
    { id: 'all-registered-append-wave1',
      ...feed(allEvents, { completed: [...preDone, 'snapshot-wave1'],
        appendReceipts: APPEND_ALL() }) },
    { id: 'registered-no-receipt', ...feed(allEvents, {}) },
    { id: 'registered-not-local-verified', ...(() => {
        const reg = registerScripts(allEvents);
        const g = cardGate({ order: { completed: RECEIPTS9, appendReceipts: APPEND_ALL() },
          mergedScripts: reg.registeredSteps, localVerified: [] });
        return { registered: reg.registeredSteps.length, invalid: reg.invalid.length,
          valid: g.valid, readyCards: g.readyCards, pendingJames: g.pendingJames,
          executable: false }; })() },
    { id: 'duplicate-registration',
      ...feed([regEvent(patchSpec, 1), regEvent(patchSpec, 2)],
        { completed: RECEIPTS9, appendReceipts: APPEND_ALL() }) },
    { id: 'hash-drift', ...feed([{ ...regEvent(patchSpec, 1), specHash: 'deadbeefdeadbeef' }],
        { completed: RECEIPTS9, appendReceipts: APPEND_ALL() }) },
  ].map(s => ({ simulatedOnly: true, ...s }));
  return {
    item: 'erp-merged-script-registry-precondition', organ: 'ERP+面板', operator: 'liudi-s4',
    judgement: 'merged-script-registry-precondition-awaiting-registration',
    upstream: { judgement: plan.judgement, valid: planValidation.valid,
      bodyBytes: plan.upstream.bodyBytes, patchCount: plan.upstream.patchCount,
      cards: plan.totals.cards, surfaces: plan.totals.surfaces,
      sessions: plan.totals.sessions, rounds: plan.totals.rounds },
    specs, scenarios,
    totals: { specs: specs.length, specErrs: specErrs.length,
      surfaces: new Set(specs.map(s => s.surface)).size,
      cards: specs.reduce((a, s) => a + s.cards, 0),
      uniqueHashes: new Set(specs.map(s => s.specHash)).size,
      retainedSpecs: specs.filter(s => s.retained).length },
    fingerprint: sha(specs.map(s => s.specHash).join('|')).slice(0, 12),
    receiptsOnFile: 0, registrationsOnFile: 0, readyCards: 0, blockedCards: 16,
    appendedDesks: 0, totalDesks: 29, lit: plan.lit, pendingLit: plan.pendingLit,
    appendReady: false, synthetic: true, applied: false, appendedToBody: false,
    panelLit: false, deployed: false, executed: false, accepted: false, cardShown: false,
    scriptWritten: false, registered: false, ruling: null, pending_unique_total: null,
  };
}

export async function validateRegistry(s) {
  const errs = []; const bad = (c, m) => { if (!c) errs.push(m); };
  bad(s.judgement === 'merged-script-registry-precondition-awaiting-registration', 'bad-judgement');
  bad(s.operator === 'liudi-s4' && s.organ === 'ERP+面板', 'operator-organ');
  bad(s.totals?.specs === 16 && s.totals?.specErrs === 0 && s.totals?.surfaces === 3 &&
      s.totals?.cards === 16 && s.totals?.uniqueHashes === 16 &&
      s.totals?.retainedSpecs === 0, 'totals');
  bad(s.receiptsOnFile === 0 && s.registrationsOnFile === 0 && s.readyCards === 0 &&
      s.blockedCards === 16 && s.appendedDesks === 0 && s.lit === 1 &&
      s.pendingLit === 29, 'true-state');
  bad(s.upstream?.valid === true && s.upstream?.bodyBytes === 7522363 &&
      s.upstream?.patchCount === 149 && s.upstream?.cards === 16, 'upstream');
  const scen = id => (s.scenarios || []).find(x => x.id === id);
  const readyIs = (id, arr, reg, inv) => scen(id)?.valid &&
    JSON.stringify(scen(id)?.readyCards) === JSON.stringify(arr) &&
    scen(id)?.registered === reg && scen(id)?.invalid === inv;
  bad(readyIs('no-registration', [], 0, 0), 'scen-none');
  bad(readyIs('all-registered-nine-receipts', ['patch-construction'], 16, 0), 'scen-all');
  bad(readyIs('only-patch-registered', ['patch-construction'], 1, 0), 'scen-patch');
  bad(readyIs('all-registered-append-wave1', ['append-construction-wave1'], 16, 0), 'scen-append1');
  bad(readyIs('registered-no-receipt', [], 16, 0), 'scen-no-receipt');
  bad(readyIs('registered-not-local-verified', [], 16, 0), 'scen-no-local');
  bad(readyIs('duplicate-registration', ['patch-construction'], 1, 1), 'scen-duplicate');
  bad(readyIs('hash-drift', [], 0, 1), 'scen-drift');
  bad((s.scenarios || []).every(x => x.executable === false), 'scenarios-executable');
  bad(s.appendReady === false && s.applied === false && s.appendedToBody === false &&
      s.panelLit === false && s.deployed === false && s.executed === false &&
      s.accepted === false && s.cardShown === false && s.scriptWritten === false &&
      s.registered === false && s.ruling === null &&
      s.pending_unique_total === null, 'boundary');
  const fresh = await buildRegistry();
  bad(JSON.stringify(s.specs) === JSON.stringify(fresh.specs), 'specs-drift');
  bad(JSON.stringify(s.scenarios) === JSON.stringify(fresh.scenarios), 'scenarios-drift');
  bad(s.fingerprint === fresh.fingerprint, 'fingerprint-drift');
  return { valid: errs.length === 0, errs };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(a => ['--register','--show-card','--append','--apply','--deploy',
      '--light','--connect-ledger'].includes(a))) {
    console.error('refused: merged script registry precondition only, nothing registered');
    process.exit(2);
  }
  const s = await buildRegistry(); const v = await validateRegistry(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL('erp-merged-script-registry-precondition-status-2026-12-23.json', dir),
      JSON.stringify({ ...s, valid: v.valid, errs: v.errs }, null, 2) + '\n');
    writeFileSync(new URL('erp-merged-script-registry-precondition-page-2026-12-23.md', dir),
`# ERP合并脚本登记前置（未发送，待指挥官验收）\n\n判定 ${s.judgement}：真回执0、真登记0、ready卡0、blocked卡${s.blockedCards}、已追加0/29台，已点亮1/待点亮29不变，本体${s.upstream.bodyBytes}B未动。\n\n十六场规格（补丁1+式样1+追加7+点亮7，三执行面，每场单mergeGroup=1卡合计${s.totals.cards}卡，规格错${s.totals.specErrs}，指纹${s.totals.uniqueHashes}个唯一，总指纹${s.fingerprint}）；每规格写死卡写步1（合并一次execute）+非卡步（回读/截图）+快照+回滚3条+回读3条+幂等+预告。\n\n模拟${s.scenarios.length}景（SIM-ONLY非真信）：无登记ready0，十六登记+九回执ready补丁卡1（余15卡串行挡），只登记补丁ready1，十六登记+波1快照ready追加波1卡1，登记无回执/未本地验ready0，重复登记invalid1 ready1，指纹漂移invalid1 ready0。登记闸须回执信件引用+指纹对版+登记席≠裁席，逐场喂开卡闸非全有全无。\n\n边界：登记册齐≠脚本已写≠已登记≠已弹卡≠已追加≠已点亮≠已接真账；appendReady=false、accepted=false、ruling=null。\n`);
  }
  console.log(JSON.stringify({ judgement: s.judgement, totals: s.totals,
    fingerprint: s.fingerprint, readyCards: s.readyCards, blockedCards: s.blockedCards,
    scenarios: s.scenarios.map(x => [x.id, x.registered, x.invalid, x.readyCards]),
    valid: v.valid, errs: v.errs }, null, 2));
  process.exit(v.valid ? 0 : 1);
}
