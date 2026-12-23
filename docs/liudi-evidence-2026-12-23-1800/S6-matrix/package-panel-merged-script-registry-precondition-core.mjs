// 套餐合并脚本登记前置包（S6续真缺口，只读本地不追加不点亮）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游批准卡合并计划 buildCards()/buildSessions()/cardGate()
//        （12卡三执行面一场一卡12轮，只读真调用不复制判定）；
//        回执/执行证据/登记事件仅 SIM-ONLY 模拟（真回执/真登记
//        在册0）；口径 CMD20261223052/053+LIUDI20261223081，
//        price=null
//  输出：12场合并脚本规格（写步/快照/回滚/回读/幂等/预告/规格
//        指纹）+ 规格完整性闸 validateSpec() + 登记闸
//        registerScripts()（回执信件引用+指纹对版+登记席≠裁席）
//        + 登记逐场喂上游开卡闸情景实算；判定 merged-script-
//        registry-precondition-awaiting-receipts（登记册齐≠脚本
//        已写≠已登记≠已弹卡≠已追加≠已点亮≠可收费，executable
//        恒 false，真施工另走批准通道预检+合并一次 execute）
//  字段：specs[]；scenarios[]；totals；receiptsOnFile=0；
//        registrationsOnFile=0；appendedDrafts=0/15；litDrafts=0/15；
//        pending_unique_total=null；price=null；applied/
//        appendedToBody/panelLit/deployed/charging/accepted=false
//  错误态：unknown_step:*/surface_mismatch/ruler_mismatch/
//        no_card_write/multiple_merge_groups/download_unmerged/
//        snapshot_missing/rollback_missing/readback_missing/
//        idempotency_missing/announce_missing/credential_field/
//        price_not_null/spec_hash_drift/duplicate_registration/
//        duplicate_hash/same_letter_cross_step/registrar_is_ruler/
//        missing_letter_ref 逐名
//  验收数：verify-package-panel-merged-script-registry-
//        precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不写脚本不登记不弹卡不执行补丁
//       不改式样不追加驾驶舱本体不点亮不部署不公开不收费不自
//       销账；12场规格/登记口径为提案待指挥官裁，价格/收款开通
//       升 James，军师API不外卖。
// 真缺口：合并计划只定一场一卡，开卡闸只收 mergedScripts 步名
// 清单——12场脚本各须写死哪些写步/快照/回滚/回读/幂等、规格
// 指纹怎样钉、登记后漂移怎样挡、哪场登记齐才喂开卡闸，无一处
// 实算；脚本未写死逐条跑正是2026-12-15/16逐张弹卡事故。本包
// 补脚本规格登记层，真调用上游 cardGate 判开卡，不改上游本体。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCards, buildSessions, cardGate, buildPlan,
  validatePlan }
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
const CARD_BY_ID = new Map(buildCards().map((c) => [c.stepId, c]));

// 12场脚本规格（提案待裁）：每场单 mergeGroup=1卡；卡写步合并
// 一次 execute，快照/回读/截图等非卡步同脚本内顺序跑不另弹卡；
// 下载/装机若出现必须并入同一 mergeGroup（本12场无下载步）。
function proposalWrites(card) {
  const w = card.wave;
  if (card.stepId === 'patch-execution') return [
    { id: 'patch-W1', card: true, mergeGroup: 'patch-execution',
      do: '快照30稿文件后35件补丁（panelLit6+按钮禁用18+organ命名7+' +
        'verify别名登记4）一次execute写入15稿status+html' },
    { id: 'patch-W2', card: false, mergeGroup: null,
      do: '复扫回读：panelLit缺0/未禁用按钮0/organ命名1种/别名登记4' },
    { id: 'patch-W3', card: false, mergeGroup: null,
      do: '上游verify复跑全过并登记执行后指纹12文件' }];
  if (card.stepId === 'style-execution') return [
    { id: 'style-W1', card: true, mergeGroup: 'style-execution',
      do: '快照15稿html后八维式样规格一次execute重写15稿html' },
    { id: 'style-W2', card: false, mergeGroup: null,
      do: '复扫回读：不一致维0/根属性1种/标题层级统一' },
    { id: 'style-W3', card: false, mergeGroup: null,
      do: '截图引用登记+执行后指纹15文件登记（缺图挡追加）' }];
  if (card.phase === 'append') return [
    { id: `append-wave${w}-W1`, card: true,
      mergeGroup: `append-wave${w}-append`,
      do: `快照驾驶舱本体后第${w}波3稿节稿一次execute追加进本体` },
    { id: `append-wave${w}-W2`, card: false, mergeGroup: null,
      do: '回读本体字节/节开闭平衡/本波节id各恰1次/未禁用按钮增量0' },
    { id: `append-wave${w}-W3`, card: false, mergeGroup: null,
      do: '追加后截图拍摄并登记引用（缺图挡点亮回执）' }];
  return [
    { id: `lighting-wave${w}-W1`, card: true,
      mergeGroup: `lighting-wave${w}-construction`,
      do: `快照本体后第${w}波3稿点亮状态一次execute写入本体` },
    { id: `lighting-wave${w}-W2`, card: false, mergeGroup: null,
      do: '回读点亮标记/节id恰1次/未禁用按钮0/文案禁词0' },
    { id: `lighting-wave${w}-W3`, card: false, mergeGroup: null,
      do: '点亮后截图登记引用供验收关闭（缺图挡下波）' }];
}
export function scriptSpec(card, session) {
  const spec = {
    scriptId: `package-merged-script-${card.stepId}-2026-12-23`,
    stepId: card.stepId, session: session.session, phase: card.phase,
    wave: card.wave, surface: card.surface, ruler: card.ruler,
    retained: false, round: card.round,
    writes: proposalWrites(card),
    snapshot: card.surface === 'cockpit-body'
      ? '施工前快照驾驶舱本体字节+sha256，引用登记后才许写步'
      : '施工前快照目标稿文件指纹清单，引用登记后才许写步',
    rollback: ['回读任一判据不过整场回滚至快照，不留半成品',
      '回滚后复扫指纹与快照对版才算回滚完成',
      '回滚不删用户数据、不动价格字段（price=null）'],
    readback: ['写步后逐项回读与规格判据对版，缺一不报完成',
      '回读证据登记引用后才呈指挥官验收，不自销账',
      '执行席≠验收席，回读不过不进下一场'],
    idempotency: '同规格指纹重跑先查已执行标记：已对版跳过写步只' +
      '回读，未对版整场回滚重跑，不重复追加/不重复点亮',
    announce: `点1张卡：${card.stepId}合并脚本一次execute；为什么：` +
      '逐条跑会连环弹卡；误点后果：本场写步执行（有快照可回滚）；' +
      '点完回读对版才报完成；不在线挂pending清单，夜里不弹新卡，' +
      '超一张开工前一次说清等点头',
    cards: 1, price: null, executable: false,
  };
  spec.specHash = sha(JSON.stringify({ ...spec, specHash: undefined }));
  return spec;
}
let specsCache = null;
export function buildSpecs() {
  if (!specsCache) {
    const sessions = new Map(buildSessions().map((s) => [s.stepId, s]));
    specsCache = buildCards().map((c) =>
      scriptSpec(c, sessions.get(c.stepId)));
  }
  return structuredClone(specsCache);
}
export function countSpecCards(spec) {
  return new Set((spec.writes || []).filter((x) => x.card)
    .map((x) => x.mergeGroup)).size;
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
export function validateSpec(spec) {
  const errors = [];
  if (!spec || typeof spec !== 'object') {
    return { ok: false, errors: ['bad_spec'] };
  }
  const card = CARD_BY_ID.get(spec.stepId);
  if (!card) errors.push(`unknown_step:${spec.stepId}`);
  else {
    if (spec.surface !== card.surface) errors.push('surface_mismatch');
    if (spec.ruler !== card.ruler) errors.push('ruler_mismatch');
    if (spec.session !== card.session) errors.push('session_mismatch');
    if (spec.round !== card.round) errors.push('round_mismatch');
  }
  const writes = Array.isArray(spec.writes) ? spec.writes : [];
  const cardWrites = writes.filter((x) => x.card);
  if (!cardWrites.length) errors.push('no_card_write');
  if (new Set(cardWrites.map((x) => x.mergeGroup)).size > 1) {
    errors.push('multiple_merge_groups');
  }
  if (cardWrites.some((x) => !x.mergeGroup)) {
    errors.push('card_write_without_merge_group');
  }
  for (const x of writes) {
    if (/下载|装机|拉模型|download|install/i.test(x.do || '') &&
        !(x.card && x.mergeGroup ===
          cardWrites[0]?.mergeGroup)) {
      errors.push(`download_unmerged:${x.id}`);
    }
  }
  if (!spec.snapshot) errors.push('snapshot_missing');
  if (!Array.isArray(spec.rollback) || spec.rollback.length < 3) {
    errors.push('rollback_missing');
  }
  if (!Array.isArray(spec.readback) || spec.readback.length < 3) {
    errors.push('readback_missing');
  }
  if (!spec.idempotency) errors.push('idempotency_missing');
  if (!spec.announce || !spec.announce.includes('点1张卡')) {
    errors.push('announce_missing');
  }
  if (spec.price !== null) errors.push('price_not_null');
  if (spec.executable !== false) errors.push('executable_not_false');
  if (spec.cards !== 1) errors.push('cards_not_one');
  errors.push(...scanCred(spec));
  const expect = sha(JSON.stringify({ ...spec, specHash: undefined }));
  if (spec.specHash !== expect) errors.push('spec_hash_drift');
  return { ok: errors.length === 0, errors };
}
// 登记闸：逐场登记须回执信件引用+规格指纹对版+登记席≠裁席；
// 重复登记/重复指纹/同信跨步/凭证键/未知步整拒该条；登记齐的
// 场逐场喂上游开卡闸 mergedScripts（非全有全无）。
export function registerScripts(events = []) {
  const specs = new Map(buildSpecs().map((s) => [s.stepId, s]));
  const invalid = [], registered = [];
  const seenStep = new Set(), seenHash = new Set(), seenLetter = new Set();
  for (const ev of Array.isArray(events) ? events : []) {
    const errs = [];
    if (!ev || typeof ev !== 'object') { invalid.push({ ev, errs: ['bad_event'] }); continue; }
    errs.push(...scanCred(ev));
    if ('price' in ev && ev.price !== null) errs.push('price_not_null');
    const spec = specs.get(ev.stepId);
    if (!spec) errs.push(`unknown_step:${ev.stepId}`);
    else {
      if (ev.specHash !== spec.specHash) errs.push('spec_hash_drift');
      if (!ev.letterRef) errs.push('missing_letter_ref');
      if (!ev.registrar) errs.push('missing_registrar');
      else if (ev.registrar === spec.ruler) errs.push('registrar_is_ruler');
      if (seenStep.has(ev.stepId)) errs.push('duplicate_registration');
      if (ev.specHash && seenHash.has(ev.specHash)) {
        errs.push('duplicate_hash');
      }
      if (ev.letterRef && seenLetter.has(ev.letterRef)) {
        errs.push('same_letter_cross_step');
      }
    }
    if (errs.length) { invalid.push({ stepId: ev.stepId ?? null, errs }); continue; }
    seenStep.add(ev.stepId); seenHash.add(ev.specHash);
    seenLetter.add(ev.letterRef); registered.push(ev.stepId);
  }
  return { registered, invalid, valid: invalid.length === 0,
    executable: false, price: null };
}

// 情景输入复刻上游合并计划 SIM-ONLY 口径（真调用 cardGate 判定）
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
const ALL_IDS = () => buildCards().map((c) => c.stepId);
const regEvent = (stepId, extra = {}) => {
  const spec = buildSpecs().find((s) => s.stepId === stepId);
  return { stepId, specHash: spec.specHash,
    letterRef: `SIM-ONLY-REG-${stepId}`, registrar: 'liudi-s6', ...extra };
};
const READY1 = (registered) => ({ ...FULL(),
  completedSteps: [...PRE_WAVE, 'append-wave1-snapshot'],
  mergedScripts: registered, localVerified: ALL_IDS() });

function buildFresh() {
  const specs = buildSpecs();
  const plan = buildPlan();
  const scenDefs = [
    { id: 'no-registration', events: [],
      input: (r) => READY1(r) },
    { id: 'wave1-registered-only',
      events: [regEvent('append-wave1-append')],
      input: (r) => READY1(r) },
    { id: 'all-twelve-registered',
      events: ALL_IDS().map((id) => regEvent(id)),
      input: (r) => READY1(r) },
    { id: 'patch-registered-patch-ready',
      events: [regEvent('patch-execution')],
      input: (r) => ({ ...FULL(),
        completedSteps: [...PRE_WAVE.slice(0, 7),
          'patch-construction-precondition'],
        mergedScripts: r, localVerified: ALL_IDS() }) },
    { id: 'registered-no-receipt',
      events: ALL_IDS().map((id) => regEvent(id)),
      input: (r) => ({ mergedScripts: r, localVerified: ALL_IDS() }) },
    { id: 'registered-local-unverified',
      events: [regEvent('append-wave1-append')],
      input: (r) => ({ ...READY1(r), localVerified: [] }) },
    { id: 'duplicate-registration',
      events: [regEvent('append-wave1-append'),
        regEvent('append-wave1-append',
          { letterRef: 'SIM-ONLY-REG-DUP' })],
      input: (r) => READY1(r) },
    { id: 'spec-hash-drift',
      events: [regEvent('append-wave1-append',
        { specHash: 'deadbeef'.repeat(8) })],
      input: (r) => READY1(r) },
    { id: 'same-letter-cross-step',
      events: [regEvent('append-wave1-append'),
        regEvent('lighting-wave1-construction',
          { letterRef: 'SIM-ONLY-REG-append-wave1-append' })],
      input: (r) => READY1(r) },
    { id: 'registrar-is-ruler',
      events: [regEvent('append-wave1-append',
        { registrar: 'commander' })],
      input: (r) => READY1(r) },
  ];
  const scenarios = scenDefs.map(({ id, events, input }) => {
    const reg = registerScripts(events);
    const g = cardGate(input(reg.registered));
    return { id, simulatedOnly: true, registered: reg.registered,
      invalid: reg.invalid, gateValid: g.valid,
      readyCards: g.readyCards, pendingJames: g.pendingJames,
      breaches: g.breaches, executable: false, price: null };
  });
  const real = cardGate({});
  return {
    item: 'package-panel-merged-script-registry-precondition',
    verdict: 'merged-script-registry-precondition-awaiting-receipts',
    appendReady: false, price: null, synthetic: true,
    applied: false, appendedToBody: false, panelLit: false,
    deployed: false, publicOpen: false, charging: false,
    registeredOnBus: false, executed: false, accepted: false,
    cardShown: false, scriptWritten: false, registered: false,
    operator: 'liudi-s6', organ: 'membership+panel', ruling: null,
    upstream: { planVerdict: plan.verdict,
      planValidationOk: validatePlan(plan).ok,
      cards: plan.totals.cards, sessions: plan.totals.sessions,
      rounds: plan.totals.rounds, bodyBytes: plan.upstream.bodyBytes },
    specs, scenarios,
    totals: { specs: specs.length,
      surfaces: [...new Set(specs.map((s) => s.surface))].length,
      cards: specs.reduce((n, s) => n + countSpecCards(s), 0),
      specErrors: specs.reduce((n, s) =>
        n + validateSpec(s).errors.length, 0),
      uniqueHashes: new Set(specs.map((s) => s.specHash)).size,
      retainedSpecs: specs.filter((s) => s.retained).length,
      readyCards: real.readyCards.length,
      blockedCards: real.blockedCards.length },
    fingerprint: sha(specs.map((s) => s.specHash).join('|')).slice(0, 12),
    receiptsOnFile: 0, registrationsOnFile: 0,
    appendedDrafts: 0, litDrafts: 0, totalDrafts: 15,
    blockers: [
      { name: 'triple-receipts-commander', ruler: 'commander',
        detail: '补丁1+式样1+逐波5共7封回执未到，真回执在册0' },
      { name: 'script-spec-finalization', ruler: 'commander',
        detail: '12场规格逐场定版（写步/快照/回滚/回读口径）待裁' },
      { name: 'registration-receipts', ruler: 'commander',
        detail: '登记回执格式与落点待裁，真登记在册0' },
      { name: 'price-and-collection', ruler: 'james',
        detail: 'price=null，价格/收款开通升 James，不挡追加' },
    ],
    pending_unique_total: null,
  };
}
let cached = null;
export function buildRegistry() {
  if (!cached) cached = buildFresh();
  return structuredClone(cached);
}
export function validateRegistry(s) {
  const errors = [];
  if (!s || typeof s !== 'object') return { ok: false, errors: ['bad_state'] };
  if (s.price !== null) errors.push('price_not_null');
  for (const f of ['applied', 'appendedToBody', 'panelLit', 'deployed',
    'publicOpen', 'charging', 'registeredOnBus', 'executed', 'accepted',
    'appendReady', 'cardShown', 'scriptWritten', 'registered']) {
    if (s[f] !== false) errors.push(`${f}_not_false`);
  }
  if (s.operator !== 'liudi-s6') errors.push('bad_operator');
  if (s.verdict !==
      'merged-script-registry-precondition-awaiting-receipts') {
    errors.push('bad_verdict');
  }
  if (s.pending_unique_total !== null) errors.push('pending_total_not_null');
  if (s.receiptsOnFile !== 0 || s.registrationsOnFile !== 0) {
    errors.push('on_file_not_zero');
  }
  if (s.appendedDrafts !== 0 || s.litDrafts !== 0) {
    errors.push('drafts_not_zero');
  }
  const fresh = buildRegistry();
  for (const k of ['specs', 'scenarios', 'totals', 'upstream',
    'fingerprint']) {
    if (JSON.stringify(s[k]) !== JSON.stringify(fresh[k])) {
      errors.push(`${k}_drift_from_disk`);
    }
  }
  if (s.totals?.specs !== 12 || s.totals?.surfaces !== 3 ||
      s.totals?.cards !== 12 || s.totals?.specErrors !== 0 ||
      s.totals?.uniqueHashes !== 12 || s.totals?.retainedSpecs !== 0 ||
      s.totals?.readyCards !== 0 || s.totals?.blockedCards !== 12) {
    errors.push('totals_impersonation');
  }
  const scen = (id) => (s.scenarios || []).find((x) => x.id === id);
  const expect = {
    'no-registration': [0, 0, 0], 'wave1-registered-only': [1, 1, 0],
    'all-twelve-registered': [12, 1, 0],
    'patch-registered-patch-ready': [1, 1, 0],
    'registered-no-receipt': [12, 0, 0],
    'registered-local-unverified': [1, 0, 0],
    'duplicate-registration': [1, 1, 1], 'spec-hash-drift': [0, 0, 1],
    'same-letter-cross-step': [1, 1, 1],
    'registrar-is-ruler': [0, 0, 1],
  };
  for (const [id, [reg, ready, inv]] of Object.entries(expect)) {
    const x = scen(id);
    if (!x || x.registered.length !== reg ||
        x.readyCards.length !== ready || x.invalid.length !== inv ||
        x.executable !== false || x.price !== null) {
      errors.push(`scenario:${id}`);
    }
  }
  if (!scen('wave1-registered-only')?.readyCards
        .includes('append-wave1-append') ||
      !scen('patch-registered-patch-ready')?.readyCards
        .includes('patch-execution') ||
      !scen('spec-hash-drift')?.invalid[0]?.errs
        .includes('spec_hash_drift') ||
      !scen('registrar-is-ruler')?.invalid[0]?.errs
        .includes('registrar_is_ruler')) {
    errors.push('scenario_detail');
  }
  return { ok: errors.length === 0, errors, price: null, accepted: false };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  if (args.some((a) => ['--apply', '--append', '--deploy', '--charge',
    '--publish', '--execute', '--light', '--show-card', '--register']
      .includes(a))) {
    console.error('refused: merged script registry precondition only');
    process.exit(2);
  }
  const s = buildRegistry();
  const v = validateRegistry(s);
  console.log(JSON.stringify({ ok: v.ok, errors: v.errors,
    verdict: s.verdict, specs: s.totals.specs, cards: s.totals.cards,
    specErrors: s.totals.specErrors, uniqueHashes: s.totals.uniqueHashes,
    readyCards: s.totals.readyCards, fingerprint: s.fingerprint,
    price: null }, null, 1));
  if (args.includes('--write')) {
    writeFileSync(join(HERE,
      'package-panel-merged-script-registry-precondition-status-' +
      '2026-12-23.json'), JSON.stringify(s, null, 1) + '\n');
    writeFileSync(join(HERE,
      'package-panel-merged-script-registry-precondition-page-' +
      '2026-12-23.md'),
      '# 套餐合并脚本登记前置包（一页，未发送）\n\n' +
      `- 12场规格三执行面，每场单mergeGroup=1卡合计${s.totals.cards}卡，` +
      `规格错${s.totals.specErrors}，指纹${s.totals.uniqueHashes}个唯一\n` +
      '- 真状态：真回执0、真登记0、ready卡0、已追加0/15、已点亮0/15，' +
      'price=null\n' +
      '- 判定 merged-script-registry-precondition-awaiting-receipts，' +
      '待指挥官裁规格与登记口径；价格升 James。\n');
  }
  process.exit(v.ok ? 0 : 1);
}
