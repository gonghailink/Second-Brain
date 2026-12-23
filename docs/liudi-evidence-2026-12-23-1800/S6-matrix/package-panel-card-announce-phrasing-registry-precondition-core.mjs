// 套餐开卡预告句式登记前置包（S6续真缺口，只读本地不追加不点亮）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游合并脚本登记 buildSpecs()/registerScripts()/
//        validateRegistry()（12场规格指纹，只读真调用不复制判定）
//        + 批准卡合并计划 cardGate()（真调用判开卡）；回执/登记
//        事件仅 SIM-ONLY 模拟（真回执/真登记在册0）；口径
//        CMD20261223052/053+LIUDI20261223081，price=null
//  输出：12场开卡预告句式（六件：点1张卡/干什么/为什么/误点
//        后果/点完回读/不在线挂清单，另带夜里不弹+超一张先说清
//        等点头）+ 句式完整性闸 validateAnnounce() + 登记闸
//        registerAnnounces()（回执信件引用+句式指纹对版+登记席
//        ≠裁席）+ 句式与脚本双登记逐场喂上游开卡闸情景实算；
//        判定 card-announce-phrasing-registry-precondition-
//        awaiting-receipts（句式登记齐≠已预告≠已登记≠已弹卡≠
//        已追加≠已点亮≠可收费，executable 恒 false，真开卡另走
//        批准通道预检+合并一次 execute）
//  字段：announces[]；scenarios[]；totals；receiptsOnFile=0；
//        announceRegistrationsOnFile=0；scriptRegistrationsOnFile=0；
//        appendedDrafts=0/15；litDrafts=0/15；
//        pending_unique_total=null；price=null；applied/
//        appendedToBody/panelLit/deployed/charging/accepted=false
//  错误态：unknown_step:*/surface_mismatch/ruler_mismatch/
//        session_mismatch/round_mismatch/spec_hash_mismatch/
//        cards_not_one/what_missing/why_missing/misclick_missing/
//        after_click_missing/offline_missing/night_missing/
//        over_one_missing/sentence_missing:*/credential_field/
//        price_not_null/announce_hash_drift/duplicate_registration/
//        duplicate_hash/same_letter_cross_step/registrar_is_ruler/
//        missing_letter_ref/missing_registrar 逐名
//  验收数：verify-package-panel-card-announce-phrasing-registry-
//        precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不预告不登记不弹卡不执行补丁
//       不改式样不追加驾驶舱本体不点亮不部署不公开不收费不自
//       销账；12场句式/登记口径为提案待指挥官裁，价格/收款开通
//       升 James，军师API不外卖。
// 真缺口：合并脚本规格每场只有一句「点1张卡/步名/误点后果见
// 规格」占位预告——开卡前一句话须说清哪几件、逐场句式怎样钉
// 指纹防漂移、句式未登记齐能不能开卡、单登记（只脚本或只句式）
// 会不会误判 ready，无一处实算；预告不清正是2026-12-15/16掌舵人
// 连环点卡不知点什么的事故根。本包补句式登记层，真调用上游
// cardGate 判开卡，不改上游本体。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSpecs, registerScripts, buildRegistry,
  validateRegistry }
  from './package-panel-merged-script-registry-precondition-core.mjs';
import { cardGate }
  from './package-panel-approval-card-merge-plan-precondition-core.mjs';
import { simPatchEvidence, simStyleEvidence }
  from './package-panel-append-execution-readback-precondition-core.mjs';
import { buildDisposition, APPEND_WAVES_PROPOSAL }
  from './package-panel-append-gap-disposition-core.mjs';
import { scanStyle, SPEC_PROPOSAL }
  from './package-panel-style-finalization-precondition-core.mjs';
import { RECEIPT_SCOPES }
  from './package-panel-append-receipt-gate-dryrun-core.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const sha = (s) => createHash('sha256').update(s).digest('hex');
let specsCache = null;
function specs() {
  if (!specsCache) specsCache = buildSpecs();
  return specsCache;
}
const SPEC_BY_ID = () => new Map(specs().map((s) => [s.stepId, s]));

// 逐场预告三件（提案待裁）：干什么/为什么/误点后果；余件由批准
// 通道纪律统一带。补丁/式样先行清缺口，追加逐波串行、点亮凭
// 追加回读+截图后于追加，句式逐波点名；全场不收费 price=null。
const DETAIL = {
  'patch-execution': {
    what: '把套餐15稿的35件补丁（补字段/禁用18个按钮/统一命名/登记别名）一次写进稿文件',
    why: '按钮不禁用就追加等于把能点的假按钮放进驾驶舱，先清缺口才许追加',
    misclick: '误点同意也只是改15稿草稿文件，不追加本体不点亮不收费，可按快照整批回滚' },
  'style-execution': {
    what: '把套餐15稿按八维式样规格一次重写统一（等补丁回读过）',
    why: '15稿式样六处不一致，不统一追加进去驾驶舱就是拼凑脸',
    misclick: '误点同意也只是改15稿草稿文件，不追加本体不点亮不收费，可按快照整批回滚' },
};
for (let w = 1; w <= 5; w++) {
  DETAIL[`append-wave${w}-append`] = {
    what: `把套餐第${w}波3稿节稿一次追加进驾驶舱本体` +
      (w === 1 ? '（等补丁与式样回读过）' : `（等第${w - 1}波点亮回读过）`),
    why: '逐波串行，上一波对版才轮到这一波，不齐追加防本体漂移',
    misclick: `误点同意也只是追加第${w}波3节，不点亮不部署不收费，可按快照整文件回滚` };
  DETAIL[`lighting-wave${w}-construction`] = {
    what: `把套餐第${w}波3稿在驾驶舱里点亮（等本波追加回读与截图过）`,
    why: '追加进本体不等于能用，凭回读加截图逐波点亮才算数',
    misclick: `误点同意也只是点亮第${w}波3节，不部署不公开不收费，价格仍未定，可按快照回滚` };
}
export function announceSpec(spec) {
  const d = DETAIL[spec.stepId];
  const a = {
    announceId: `package-card-announce-${spec.stepId}-2026-12-23`,
    stepId: spec.stepId, session: spec.session, phase: spec.phase,
    wave: spec.wave, surface: spec.surface, ruler: spec.ruler,
    retained: false, round: spec.round, cards: 1,
    what: d.what, why: d.why, misclick: d.misclick,
    afterClick: '点完我当场回读对版报实数，不对版整场回滚不部分销账',
    offline: '你不在线就不弹卡，挂pending清单等你，其余活先干，不连环重试',
    night: '夜里不弹新卡，攒到白天一次说清',
    overOne: '本场只点1张卡不用先等点头；若变成多张，开工前一次说清等你点头',
    upstreamAnnounce: spec.announce, specHash: spec.specHash,
    price: null, executable: false,
    status: 'proposal-awaiting-commander-ruling',
  };
  a.sentence = `掌舵人，等下要点${a.cards}张卡：${a.what}。` +
    `为什么：${a.why}。误点后果：${a.misclick}。${a.afterClick}。` +
    `${a.offline}；${a.night}。${a.overOne}。`;
  a.announceHash = sha(JSON.stringify({ ...a, announceHash: undefined }));
  return a;
}
let announcesCache = null;
export function buildAnnounces() {
  if (!announcesCache) announcesCache = specs().map(announceSpec);
  return structuredClone(announcesCache);
}
const CRED = /token|secret|password|passphrase|credential|api[_-]?key/i;
function scanCred(v, path = '') {
  if (!v || typeof v !== 'object') return [];
  const out = [];
  for (const [k, x] of Object.entries(v)) {
    if (CRED.test(k)) out.push(`credential_field:${path}${k}`);
    out.push(...scanCred(x, `${path}${k}.`));
  }
  return out;
}
// 句式完整性闸：六件缺一逐名拒；句面须带卡数/为什么/误点/回读/
// 不在线/夜里不弹；句式指纹钉脚本规格指纹防漂移。
export function validateAnnounce(a) {
  const errors = [];
  if (!a || typeof a !== 'object') return { ok: false, errors: ['bad_announce'] };
  const spec = SPEC_BY_ID().get(a.stepId);
  if (!spec) errors.push(`unknown_step:${a.stepId}`);
  else {
    if (a.surface !== spec.surface) errors.push('surface_mismatch');
    if (a.ruler !== spec.ruler) errors.push('ruler_mismatch');
    if (a.session !== spec.session) errors.push('session_mismatch');
    if (a.round !== spec.round) errors.push('round_mismatch');
    if (a.specHash !== spec.specHash) errors.push('spec_hash_mismatch');
  }
  if (a.cards !== 1) errors.push('cards_not_one');
  for (const [f, name] of [['what', 'what_missing'], ['why', 'why_missing'],
    ['misclick', 'misclick_missing'], ['afterClick', 'after_click_missing'],
    ['offline', 'offline_missing'], ['night', 'night_missing'],
    ['overOne', 'over_one_missing']]) {
    if (!a[f]) errors.push(name);
  }
  for (const k of ['点1张卡', '为什么', '误点', '回读', '不在线', '夜里不弹']) {
    if (!a.sentence?.includes(k)) errors.push(`sentence_missing:${k}`);
  }
  if (a.price !== null) errors.push('price_not_null');
  if (a.executable !== false) errors.push('executable_not_false');
  errors.push(...scanCred(a));
  const expect = sha(JSON.stringify({ ...a, announceHash: undefined }));
  if (a.announceHash !== expect) errors.push('announce_hash_drift');
  return { ok: errors.length === 0, errors };
}
// 登记闸：逐场登记须回执信件引用+句式指纹对版+登记席≠裁席；
// 重复登记/重复指纹/同信跨步/凭证键/未知步整拒该条；句式与
// 脚本双登记齐的场才喂上游开卡闸（逐场计，单登记不算）。
export function registerAnnounces(events = []) {
  const announces = new Map(buildAnnounces().map((a) => [a.stepId, a]));
  const invalid = [], registered = [];
  const seenStep = new Set(), seenHash = new Set(), seenLetter = new Set();
  for (const ev of Array.isArray(events) ? events : []) {
    const errs = [];
    if (!ev || typeof ev !== 'object') {
      invalid.push({ stepId: null, errs: ['bad_event'] }); continue;
    }
    errs.push(...scanCred(ev));
    if ('price' in ev && ev.price !== null) errs.push('price_not_null');
    const a = announces.get(ev.stepId);
    if (!a) errs.push(`unknown_step:${ev.stepId}`);
    else {
      if (ev.announceHash !== a.announceHash) errs.push('announce_hash_drift');
      if (!ev.letterRef) errs.push('missing_letter_ref');
      if (!ev.registrar) errs.push('missing_registrar');
      else if (ev.registrar === a.ruler) errs.push('registrar_is_ruler');
      if (seenStep.has(ev.stepId)) errs.push('duplicate_registration');
      if (ev.announceHash && seenHash.has(ev.announceHash)) {
        errs.push('duplicate_hash');
      }
      if (ev.letterRef && seenLetter.has(ev.letterRef)) {
        errs.push('same_letter_cross_step');
      }
    }
    if (errs.length) { invalid.push({ stepId: ev.stepId ?? null, errs }); continue; }
    seenStep.add(ev.stepId); seenHash.add(ev.announceHash);
    seenLetter.add(ev.letterRef); registered.push(ev.stepId);
  }
  return { registered, invalid, valid: invalid.length === 0,
    executable: false, price: null };
}

// 情景输入复刻上游合并脚本登记 SIM-ONLY 口径（真调用 cardGate）
const sim = (scope, extra = {}) => ({ ruler: RECEIPT_SCOPES[scope],
  scope, decision: 'approve', letterRef: 'SIM-ONLY', ...extra });
const ALL7 = () => [sim('patch-execution'), sim('style-finalization'),
  ...[1, 2, 3, 4, 5].map((wave) => sim('append-wave', { wave }))];
let fullInputsCache = null;
function fullInputs() {
  if (fullInputsCache) return structuredClone(fullInputsCache);
  const disp = buildDisposition(); const scan = scanStyle();
  fullInputsCache = {
    patchInput: { observedFingerprints: { ...disp.fingerprints },
      snapshotRef: 'SIM-ONLY-snapshot', mergedCardPlan: 'SIM-ONLY-one-card',
      readbackPlan: 'SIM-ONLY-rescan', rollbackPlan: 'SIM-ONLY-rollback' },
    styleInput: { ruledDimensions: SPEC_PROPOSAL.map((d) => d.id),
      observedFingerprints: { ...scan.fingerprints },
      snapshotRef: 'SIM-ONLY-snapshot', mergedCardPlan: 'SIM-ONLY-one-card',
      readbackPlan: 'SIM-ONLY-rescan-screenshot',
      rollbackPlan: 'SIM-ONLY-rollback' } };
  return structuredClone(fullInputsCache);
}
const simLighting = () => ({
  lightingReceipts: [1, 2, 3, 4, 5].map((wave) => ({
    ruler: 'commander', scope: 'lighting-wave', wave,
    decision: 'approve', letterRef: 'SIM-ONLY' })),
  evidenceByWave: Object.fromEntries([1, 2, 3, 4, 5].map((w) => [w, {
    sectionIdCounts: Object.fromEntries(
      APPEND_WAVES_PROPOSAL[w - 1].map((id) => [id, 1])),
    sectionOpen: 4221 + w * 3, sectionClose: 4221 + w * 3,
    screenshotRef: 'SIM-ONLY', enabledButtons: 0,
    copyForbiddenHits: 0, rollbackRef: 'SIM-ONLY' }])) });
const FULL = () => ({ receipts: ALL7(), ...fullInputs(),
  patchEvidence: simPatchEvidence(), styleEvidence: simStyleEvidence(),
  ...simLighting() });
const PRE_WAVE = ['patch-receipt', 'style-receipt',
  'append-wave1-receipt', 'append-wave2-receipt', 'append-wave3-receipt',
  'append-wave4-receipt', 'append-wave5-receipt',
  'patch-construction-precondition', 'style-construction-precondition',
  'patch-execution', 'patch-execution-readback', 'style-execution',
  'style-execution-readback'];
const ALL_IDS = () => specs().map((s) => s.stepId);
const annEvent = (stepId, extra = {}) => {
  const a = buildAnnounces().find((x) => x.stepId === stepId);
  return { stepId, announceHash: a.announceHash,
    letterRef: `SIM-ONLY-ANN-${stepId}`, registrar: 'liudi-s6', ...extra };
};
const scrEvent = (stepId, extra = {}) => {
  const s = specs().find((x) => x.stepId === stepId);
  return { stepId, specHash: s.specHash,
    letterRef: `SIM-ONLY-REG-${stepId}`, registrar: 'liudi-s6', ...extra };
};
const READY1 = (dual, extra = {}) => ({ ...FULL(),
  completedSteps: [...PRE_WAVE, 'append-wave1-snapshot'],
  mergedScripts: dual, localVerified: ALL_IDS(), ...extra });

function buildFresh() {
  const announces = buildAnnounces();
  const upstream = buildRegistry();
  const W1 = 'append-wave1-append';
  const scenDefs = [
    { id: 'no-registration', ann: [], scr: [],
      input: (d) => READY1(d) },
    { id: 'announce-only-wave1', ann: [annEvent(W1)], scr: [],
      input: (d) => READY1(d) },
    { id: 'script-only-wave1', ann: [], scr: [scrEvent(W1)],
      input: (d) => READY1(d) },
    { id: 'dual-wave1', ann: [annEvent(W1)], scr: [scrEvent(W1)],
      input: (d) => READY1(d) },
    { id: 'dual-all-twelve',
      ann: ALL_IDS().map((id) => annEvent(id)),
      scr: ALL_IDS().map((id) => scrEvent(id)),
      input: (d) => READY1(d) },
    { id: 'dual-no-receipt', ann: [annEvent(W1)], scr: [scrEvent(W1)],
      input: (d) => ({ mergedScripts: d, localVerified: ALL_IDS() }) },
    { id: 'dual-local-unverified', ann: [annEvent(W1)],
      scr: [scrEvent(W1)],
      input: (d) => READY1(d, { localVerified: [] }) },
    { id: 'dual-night', ann: [annEvent(W1)], scr: [scrEvent(W1)],
      input: (d) => READY1(d, { night: true }) },
    { id: 'dual-james-offline', ann: [annEvent(W1)],
      scr: [scrEvent(W1)],
      input: (d) => READY1(d, { jamesOffline: true }) },
    { id: 'duplicate-announce-registration',
      ann: [annEvent(W1),
        annEvent(W1, { letterRef: 'SIM-ONLY-ANN-DUP' })],
      scr: [scrEvent(W1)], input: (d) => READY1(d) },
    { id: 'announce-hash-drift',
      ann: [annEvent(W1, { announceHash: 'deadbeef'.repeat(8) })],
      scr: [scrEvent(W1)], input: (d) => READY1(d) },
    { id: 'same-letter-cross-step',
      ann: [annEvent(W1), annEvent('lighting-wave1-construction',
        { letterRef: `SIM-ONLY-ANN-${W1}` })],
      scr: [scrEvent(W1)], input: (d) => READY1(d) },
  ];
  const scenarios = scenDefs.map(({ id, ann, scr, input }) => {
    const ra = registerAnnounces(ann);
    const rs = registerScripts(scr);
    const dual = ra.registered.filter((x) => rs.registered.includes(x));
    const g = cardGate(input(dual));
    return { id, simulatedOnly: true,
      announceRegistered: ra.registered, scriptRegistered: rs.registered,
      dualRegistered: dual,
      invalid: [...ra.invalid, ...rs.invalid],
      gateValid: g.valid, readyCards: g.readyCards,
      pendingJames: g.pendingJames, breaches: g.breaches,
      executable: false, price: null };
  });
  const real = cardGate({});
  return {
    item: 'package-panel-card-announce-phrasing-registry-precondition',
    verdict: 'card-announce-phrasing-registry-precondition-awaiting-receipts',
    appendReady: false, price: null, synthetic: true,
    applied: false, appendedToBody: false, panelLit: false,
    deployed: false, publicOpen: false, charging: false,
    registeredOnBus: false, executed: false, accepted: false,
    cardShown: false, announced: false, scriptWritten: false,
    registered: false,
    operator: 'liudi-s6', organ: 'membership+panel', ruling: null,
    upstream: { registryVerdict: upstream.verdict,
      registryValidationOk: validateRegistry(upstream).ok,
      specs: upstream.totals.specs, cards: upstream.totals.cards,
      bodyBytes: upstream.upstream.bodyBytes },
    announces, scenarios,
    totals: { announces: announces.length,
      surfaces: [...new Set(announces.map((a) => a.surface))].length,
      cards: announces.reduce((n, a) => n + a.cards, 0),
      announceErrors: announces.reduce((n, a) =>
        n + validateAnnounce(a).errors.length, 0),
      uniqueHashes: new Set(announces.map((a) => a.announceHash)).size,
      retainedAnnounces: announces.filter((a) => a.retained).length,
      sentenceChars: announces.reduce((n, a) => n + a.sentence.length, 0),
      readyCards: real.readyCards.length,
      blockedCards: real.blockedCards.length },
    fingerprint: sha(announces.map((a) => a.announceHash).join('|'))
      .slice(0, 12),
    receiptsOnFile: 0, announceRegistrationsOnFile: 0,
    scriptRegistrationsOnFile: 0,
    appendedDrafts: 0, litDrafts: 0, totalDrafts: 15,
    blockers: [
      { name: 'triple-receipts-commander', ruler: 'commander',
        detail: '补丁1+式样1+逐波5共7封回执未到，真回执在册0' },
      { name: 'announce-phrasing-finalization', ruler: 'commander',
        detail: '12场句式逐场定版（干什么/为什么/误点口径）待裁' },
      { name: 'dual-registration-receipts', ruler: 'commander',
        detail: '句式与脚本双登记回执格式与落点待裁，真登记在册0' },
      { name: 'price-and-collection', ruler: 'james',
        detail: 'price=null，价格/收款开通升 James，不挡追加' },
    ],
    pending_unique_total: null,
  };
}
let cached = null;
export function buildAnnounceRegistry() {
  if (!cached) cached = buildFresh();
  return structuredClone(cached);
}
export function validateAnnounceRegistry(s) {
  const errors = [];
  if (!s || typeof s !== 'object') return { ok: false, errors: ['bad_state'] };
  if (s.price !== null) errors.push('price_not_null');
  for (const f of ['applied', 'appendedToBody', 'panelLit', 'deployed',
    'publicOpen', 'charging', 'registeredOnBus', 'executed', 'accepted',
    'appendReady', 'cardShown', 'announced', 'scriptWritten',
    'registered']) {
    if (s[f] !== false) errors.push(`${f}_not_false`);
  }
  if (s.operator !== 'liudi-s6') errors.push('bad_operator');
  if (s.verdict !==
      'card-announce-phrasing-registry-precondition-awaiting-receipts') {
    errors.push('bad_verdict');
  }
  if (s.pending_unique_total !== null) errors.push('pending_total_not_null');
  if (s.receiptsOnFile !== 0 || s.announceRegistrationsOnFile !== 0 ||
      s.scriptRegistrationsOnFile !== 0) {
    errors.push('on_file_not_zero');
  }
  if (s.appendedDrafts !== 0 || s.litDrafts !== 0) {
    errors.push('drafts_not_zero');
  }
  const fresh = buildAnnounceRegistry();
  for (const k of ['announces', 'scenarios', 'totals', 'upstream',
    'fingerprint']) {
    if (JSON.stringify(s[k]) !== JSON.stringify(fresh[k])) {
      errors.push(`${k}_drift_from_disk`);
    }
  }
  if (s.totals?.announces !== 12 || s.totals?.surfaces !== 3 ||
      s.totals?.cards !== 12 || s.totals?.announceErrors !== 0 ||
      s.totals?.uniqueHashes !== 12 ||
      s.totals?.retainedAnnounces !== 0 ||
      s.totals?.readyCards !== 0 || s.totals?.blockedCards !== 12) {
    errors.push('totals_impersonation');
  }
  const scen = (id) => (s.scenarios || []).find((x) => x.id === id);
  // [announceReg, scriptReg, dual, ready, pending, invalid]
  const expect = {
    'no-registration': [0, 0, 0, 0, 0, 0],
    'announce-only-wave1': [1, 0, 0, 0, 0, 0],
    'script-only-wave1': [0, 1, 0, 0, 0, 0],
    'dual-wave1': [1, 1, 1, 1, 0, 0],
    'dual-all-twelve': [12, 12, 12, 1, 0, 0],
    'dual-no-receipt': [1, 1, 1, 0, 0, 0],
    'dual-local-unverified': [1, 1, 1, 0, 0, 0],
    'dual-night': [1, 1, 1, 0, 0, 0],
    'dual-james-offline': [1, 1, 1, 0, 1, 0],
    'duplicate-announce-registration': [1, 1, 1, 1, 0, 1],
    'announce-hash-drift': [0, 1, 0, 0, 0, 1],
    'same-letter-cross-step': [1, 1, 1, 1, 0, 1],
  };
  for (const [id, [ann, scr, dual, ready, pending, inv]] of
      Object.entries(expect)) {
    const x = scen(id);
    if (!x || x.announceRegistered.length !== ann ||
        x.scriptRegistered.length !== scr ||
        x.dualRegistered.length !== dual ||
        x.readyCards.length !== ready ||
        x.pendingJames.length !== pending ||
        x.invalid.length !== inv ||
        x.executable !== false || x.price !== null) {
      errors.push(`scenario:${id}`);
    }
  }
  if (!scen('dual-wave1')?.readyCards.includes('append-wave1-append') ||
      !scen('announce-hash-drift')?.invalid[0]?.errs
        .includes('announce_hash_drift') ||
      !scen('duplicate-announce-registration')?.invalid[0]?.errs
        .includes('duplicate_registration')) {
    errors.push('scenario_detail');
  }
  return { ok: errors.length === 0, errors, price: null, accepted: false };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  if (args.some((a) => ['--apply', '--append', '--deploy', '--charge',
    '--publish', '--execute', '--light', '--show-card', '--register',
    '--announce'].includes(a))) {
    console.error('refused: card announce phrasing registry precondition only');
    process.exit(2);
  }
  const s = buildAnnounceRegistry();
  const v = validateAnnounceRegistry(s);
  console.log(JSON.stringify({ ok: v.ok, errors: v.errors,
    verdict: s.verdict, announces: s.totals.announces,
    cards: s.totals.cards, announceErrors: s.totals.announceErrors,
    uniqueHashes: s.totals.uniqueHashes,
    sentenceChars: s.totals.sentenceChars,
    readyCards: s.totals.readyCards, fingerprint: s.fingerprint,
    price: null }, null, 1));
  if (args.includes('--write')) {
    writeFileSync(join(HERE,
      'package-panel-card-announce-phrasing-registry-precondition-' +
      'status-2026-12-23.json'), JSON.stringify(s, null, 1) + '\n');
    writeFileSync(join(HERE,
      'package-panel-card-announce-phrasing-registry-precondition-' +
      'page-2026-12-23.md'),
      '# 套餐开卡预告句式登记前置包（一页，未发送）\n\n' +
      `- 12场句式三执行面，每场1卡合计${s.totals.cards}卡，` +
      `句式错${s.totals.announceErrors}，指纹${s.totals.uniqueHashes}个唯一，` +
      `句长合计${s.totals.sentenceChars}字\n` +
      '- 真状态：真回执0、真登记0、ready卡0、已追加0/15、已点亮0/15，' +
      'price=null\n' +
      '- 双登记才喂开卡闸：只句式/只脚本ready0，双登记波1 ready1。\n' +
      '- 判定 card-announce-phrasing-registry-precondition-' +
      'awaiting-receipts，待指挥官裁句式与登记口径；价格升 James。\n');
  }
  process.exit(v.ok ? 0 : 1);
}
