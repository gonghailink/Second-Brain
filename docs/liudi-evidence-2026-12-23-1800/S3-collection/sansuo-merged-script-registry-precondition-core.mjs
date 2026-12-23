// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 批准卡合并计划(5卡5面一场一卡)真调用cardGate/buildPackage聚合；只读本地，不弹卡不派发不立单不销账不首抓不入湖不供数不收费不部署不发信
// ③输出: 采集合并脚本登记前置包——5场脚本规格(写步/快照/回滚/回读/幂等/预告)+规格指纹+完整性闸+登记闸(逐场喂开卡闸)
// ④唯一操作人: liudi-s3；不自销账不自验收，待指挥官验收；C波三路与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真登记0、ready卡0、完整三锁0/17、登记0/83如实标，登记册齐≠脚本已写≠已登记≠已弹卡≠已销账
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as PLAN from './sansuo-approval-card-merge-plan-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');

// 5场脚本规格（提案待裁）：每场单mergeGroup=1卡，卡写步合并一次execute，非卡步只回读
const WRITES = {
  'reg-construction-readback-a': [
    { id: 'REG-W1', do: 'A波6类登记施工合并一次execute(登记面写入,回读不过不进首抓)', card: true, mergeGroup: 'reg-write-a' },
    { id: 'REG-W2', do: '回读登记面逐类对版(登记≠首抓,captureAllowed仍false)', card: false, mergeGroup: null }],
  'dispatch-capture-a': [
    { id: 'CAP-W1', do: 'A波首抓+样本隔离施工合并一次execute(样本只进隔离区不入湖)', card: true, mergeGroup: 'capture-isolation-a' },
    { id: 'CAP-W2', do: '回读样本判定与隔离计数(判定不过不进湖)', card: false, mergeGroup: null }],
  'dispatch-lake-a': [
    { id: 'LAKE-W1', do: 'A波入湖+湖面施工合并一次execute(出口恒关不供数)', card: true, mergeGroup: 'lake-write-a' },
    { id: 'LAKE-W2', do: '回读湖面血缘与署名随行(入湖≠供数)', card: false, mergeGroup: null }],
  'dispatch-supply-a': [
    { id: 'SUP-W1', do: 'A波供数+开关票据施工合并一次execute(开关默认关,涉钱面另升James不混卡)', card: true, mergeGroup: 'supply-switch-a' },
    { id: 'SUP-W2', do: '回读开关默认关与无票拒绝(供数≠售卖,price=null)', card: false, mergeGroup: null }],
  'dispatch-bc-downstream': [
    { id: 'BC-W1', do: 'B/C下游逐段施工合并一次execute(等B口径/C三路裁后,涉钱面升James)', card: true, mergeGroup: 'bc-downstream' },
    { id: 'BC-W2', do: '回读B/C下游逐段计数与闸态(半锁明示不冒充完整三锁)', card: false, mergeGroup: null }],
};
export function countCards(spec) {
  const groups = new Set((spec.writes ?? []).filter(w => w.card).map(w => w.mergeGroup ?? w.id));
  return { cards: groups.size + (spec.downloads ?? 0) };
}
export function scriptSpec(card) {
  const spec = {
    scriptId: `sansuo-merged-script-${card.step}-2026-12-23`, session: card.round, step: card.step,
    surface: card.surface, rulerSeat: 'commander', retained: false,
    writes: WRITES[card.step], downloads: 0,
    snapshot: `施工前快照:${card.surface}现态指纹+上游闸态留存`,
    rollback: ['未执行:规格弃置零痕迹', '已执行不符:按快照整场回滚(再一张卡开工前一次说清)', '回滚后对应段记未就绪不冒充'],
    readback: ['回读面名/计数/指纹与规格逐项对版', '回读闸态:captureAllowed/inLake/supplied/charging与本场口径一致', '不符整场判失败不部分销账'],
    idempotency: '同规格指纹重复登记拒;执行重跑先查现态已达目标则零写步退出',
    announce: `点1张卡/${card.step} ${card.why}/合并脚本一次execute/误点后果见规格回滚`,
    status: 'proposal-awaiting-commander-ruling',
  };
  spec.cards = countCards(spec).cards;
  spec.specHash = sha(JSON.stringify({ ...spec, specHash: undefined })).slice(0, 16);
  return spec;
}
export const SPECS = Object.fromEntries(PLAN.CARDS.map(c => [c.step, scriptSpec(c)]));
const FORBIDDEN_KEYS = /token|secret_value|password|passphrase|credential_value|api[_-]?key/i;

// 规格完整性闸：逐名拒
export function validateSpec(spec) {
  const errs = [];
  const card = PLAN.CARDS.find(c => c.step === spec.step);
  if (!card) errs.push(`unknown-step:${spec.step}`);
  else {
    if (spec.surface !== card.surface) errs.push('surface-mismatch');
    if (spec.session !== card.round) errs.push('session-mismatch');
  }
  if (spec.rulerSeat !== 'commander') errs.push('ruler-seat-mismatch');
  if (!spec.writes?.some(w => w.card)) errs.push('no-card-write');
  if (countCards(spec).cards !== 1) errs.push(`cards-not-one:${countCards(spec).cards}`);
  if (spec.downloads > 0) errs.push('downloads-unmerged');
  if (!spec.snapshot) errs.push('snapshot-missing');
  if (!spec.rollback?.length) errs.push('rollback-missing');
  if (!spec.readback?.length) errs.push('readback-missing');
  if (!spec.idempotency) errs.push('idempotency-missing');
  if (!spec.announce) errs.push('announce-missing');
  if (FORBIDDEN_KEYS.test(JSON.stringify(spec.writes))) errs.push('credential-key-in-spec');
  if (spec.price !== undefined && spec.price !== null) errs.push('price-not-null');
  const expect = sha(JSON.stringify({ ...spec, specHash: undefined })).slice(0, 16);
  if (spec.specHash !== expect) errs.push('spec-hash-drift');
  return errs;
}

// 登记闸：须回执信件引用+规格指纹对版+登记席≠裁席；逐场喂开卡闸（非全有全无）
export function registerScripts(events = []) {
  const registered = {}, invalid = [], seenHash = new Set(), seenLetter = new Set();
  for (const e of events) {
    const spec = SPECS[e.step], bad = [];
    if (!spec) bad.push('unknown-step');
    else {
      if (e.specHash !== spec.specHash) bad.push('hash-drift');
      if (!e.letterRef) bad.push('letter-ref-missing');
      if (e.registrar === spec.rulerSeat) bad.push('registrar-equals-ruler');
      if (registered[e.step]) bad.push('duplicate-registration');
      if (seenHash.has(e.specHash)) bad.push('duplicate-hash');
      if (e.letterRef && seenLetter.has(e.letterRef)) bad.push('same-letter-across-steps');
      if (FORBIDDEN_KEYS.test(JSON.stringify(e))) bad.push('credential-key');
      if (e.price !== undefined && e.price !== null) bad.push('price-not-null');
    }
    if (bad.length) invalid.push({ step: e.step, reasons: bad });
    else { registered[e.step] = e; seenHash.add(e.specHash); seenLetter.add(e.letterRef); }
  }
  return { registered, registeredSteps: Object.keys(registered), invalid };
}

let _cache = null;
export function buildPackage() {
  if (_cache) return structuredClone(_cache);
  const plan = PLAN.buildPackage();
  const rows = PLAN.CARDS.map(c => {
    const s = SPECS[c.step];
    return { step: c.step, session: c.round, scriptId: s.scriptId, surface: s.surface, rulerSeat: s.rulerSeat,
      writes: s.writes.length, cardWrites: s.writes.filter(w => w.card).length, cards: s.cards,
      specHash: s.specHash, specErrs: validateSpec(s), registered: false };
  });
  const aChainPre = ['establish-a-acceptance-close', 'dispatch-reg-batch1', 'dispatch-reg-batch2', 'dispatch-reg-batch3', 'dispatch-reg-batch4'];
  const reg = ids => registerScripts(ids.map((id, i) => ({ step: id, specHash: SPECS[id].specHash, letterRef: `SIM-ONLY-${i}-${id}`, registrar: 'liudi-s3' })));
  const allSteps = PLAN.CARDS.map(c => c.step);
  const scene = (completed, regIds, opts = {}) => {
    const r = reg(regIds);
    const g = PLAN.cardGate({ completed, scripts: r.registeredSteps, localVerified: opts.localVerified ?? true, night: !!opts.night, jamesOffline: !!opts.jamesOffline });
    return { registered: r.registeredSteps.length, invalid: r.invalid.length, valid: g.valid, readyCards: g.readyCards, pendingJames: g.pendingJames };
  };
  const dup = registerScripts([
    { step: allSteps[0], specHash: SPECS[allSteps[0]].specHash, letterRef: 'SIM-ONLY-A', registrar: 'liudi-s3' },
    { step: allSteps[0], specHash: SPECS[allSteps[0]].specHash, letterRef: 'SIM-ONLY-B', registrar: 'liudi-s3' }]);
  const drift = registerScripts([{ step: allSteps[0], specHash: 'deadbeefdeadbeef', letterRef: 'SIM-ONLY', registrar: 'liudi-s3' }]);
  const sameLetter = registerScripts(allSteps.slice(0, 2).map(id => ({ step: id, specHash: SPECS[id].specHash, letterRef: 'SIM-ONLY-SAME', registrar: 'liudi-s3' })));
  const scenes = {
    noRegistration: scene(aChainPre, []),
    regRegisteredOnly: scene(aChainPre, [allSteps[0]]),
    allRegisteredAtRegStage: scene(aChainPre, allSteps),
    allRegisteredAtCaptureStage: scene([...aChainPre, allSteps[0]], allSteps),
    registeredNoReceipt: scene([], allSteps),
    registeredLocalUnverified: scene(aChainPre, allSteps, { localVerified: false }),
    duplicateRegistration: { registered: dup.registeredSteps.length, invalid: dup.invalid.length },
    hashDrift: { registered: drift.registeredSteps.length, invalid: drift.invalid.length },
    sameLetterAcrossSteps: { registered: sameLetter.registeredSteps.length, invalid: sameLetter.invalid.length },
  };
  const p = {
    title: '采集合并脚本登记前置包', date: '2026-12-23', operator: 'liudi-s3', organ: 'collection+总线',
    rows, specCount: rows.length, specErrTotal: rows.reduce((a, r) => a + r.specErrs.length, 0),
    totalCards: rows.reduce((a, r) => a + r.cards, 0), sessions: rows.length, maxCardsPerSession: 1,
    upstream: { planVerdict: plan.verdict, planValid: PLAN.validate(plan).length === 0, cardsTotal: plan.cardsTotal, mergeablePairs: plan.mergeablePairs },
    scenes,
    trueReceiptsOnFile: 0, registeredOnFile: 0, readyCards: 0, blockedCards: rows.length,
    verdict: 'merged-script-registry-awaiting-registration-receipts',
    completeThreeLocks: '0/17', registration: '0/83', captureAllowed: false, inLake: false, supplied: false, charging: false, price: null,
    registered: false, captured: false, paid: false, executed: false, dispatched: false, deployed: false, accepted: false, closed: false, cardShown: false, scriptWritten: false,
    ruling: null,
    nextStep: '待指挥官裁：5场规格逐场定版(写步/快照/回滚/回读口径)、登记回执格式与落点、脚本真写施工序与开卡预告句式；C波三路与涉钱/商用/售卖面升James，裁前不弹卡不派发不销账不收费',
  };
  p.fingerprint = sha(rows.map(r => `${r.step}:${r.specHash}`).join('|')).slice(0, 12);
  _cache = structuredClone(p);
  return p;
}

export function validate(p = buildPackage()) {
  const errs = []; const fresh = buildPackage();
  if (p.fingerprint !== fresh.fingerprint) errs.push('fingerprint-drift');
  if (p.specCount !== 5 || p.specErrTotal !== 0 || p.totalCards !== 5 || p.rows?.some(r => r.cards !== 1)) errs.push('spec-count-drift');
  if (new Set(p.rows?.map(r => r.specHash)).size !== 5) errs.push('spec-hash-not-unique');
  if (!p.upstream?.planValid || p.upstream?.cardsTotal !== 5 || p.upstream?.mergeablePairs !== 0) errs.push('upstream-drift');
  const sc = p.scenes ?? {};
  if (sc.noRegistration?.readyCards?.length !== 0) errs.push('scene-noRegistration');
  if (JSON.stringify(sc.regRegisteredOnly?.readyCards) !== JSON.stringify(['reg-construction-readback-a'])) errs.push('scene-regRegisteredOnly');
  if (JSON.stringify(sc.allRegisteredAtRegStage?.readyCards) !== JSON.stringify(['reg-construction-readback-a'])) errs.push('scene-allRegisteredAtRegStage');
  if (JSON.stringify(sc.allRegisteredAtCaptureStage?.readyCards) !== JSON.stringify(['dispatch-capture-a'])) errs.push('scene-allRegisteredAtCaptureStage');
  for (const k of ['registeredNoReceipt', 'registeredLocalUnverified']) if (sc[k]?.readyCards?.length !== 0) errs.push(`scene-${k}`);
  if (sc.duplicateRegistration?.invalid !== 1 || sc.hashDrift?.invalid !== 1 || sc.sameLetterAcrossSteps?.invalid !== 1) errs.push('scene-registration-rejects');
  if (p.trueReceiptsOnFile !== 0 || p.registeredOnFile !== 0 || p.readyCards !== 0 || p.blockedCards !== 5) errs.push('true-state-drift');
  if (p.completeThreeLocks !== '0/17' || p.registration !== '0/83' || p.captureAllowed !== false || p.charging !== false || p.price !== null) errs.push('true-numbers-drift');
  if (p.registered || p.executed || p.dispatched || p.accepted || p.closed || p.cardShown || p.scriptWritten) errs.push('boundary-drift');
  return errs;
}

export function renderPage(p = buildPackage()) {
  return `# 采集合并脚本登记前置包（2026-12-23，未发送）\n\n- 5场规格${p.specCount}件各1卡合计${p.totalCards}卡、规格错${p.specErrTotal}、指纹${p.fingerprint}\n- 真回执0、真登记0、ready卡0、blocked卡${p.blockedCards}；完整三锁0/17、登记0/83、price=null\n- 判定 ${p.verdict}；登记册齐≠脚本已写≠已登记≠已弹卡≠已销账\n- ${p.nextStep}\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--show-card', '--dispatch', '--register', '--execute', '--close'].includes(x))) { console.error('拒绝：只读前置包不弹卡不派发不登记不销账'); process.exit(2); }
  const p = buildPackage(); const errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-merged-script-registry-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-merged-script-registry-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ verdict: p.verdict, specs: p.specCount, totalCards: p.totalCards, specErrTotal: p.specErrTotal, fingerprint: p.fingerprint, errs }, null, 2));
  process.exit(errs.length ? 1 : 0);
}
