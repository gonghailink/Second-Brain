// 接口卡五栏（S4续真缺口，只读本地不派发不接真账不删除）
// ①归件: 器官ERP+面板 ②唯一操作人: liudi-s4（不派发、不弹卡、不追加、不点亮、不接真账、不覆盖、不删除、不自销账）
// ③输入: ERP回执审计真导入（48封，裁席全commander）；
//        留存评估retention{assessor,purpose,retentionRef,ages,freezes,
//        extensions,dualApproval,summaryOnly,night,offline,assessCount,
//        deleteNow}仅SIM-ONLY
// ④输出: 48封逐封留存规格+评估12字段+行白名单7字段+冻结因4种+留存闸11闸
//        （登记席全量/指挥官本席/James只汇总计数明细挡/公开未知席挡/只评已归档封/
//        保留2555天剩余≤90天预警到期30天宽限均提案/过宽限双批齐才列删除候选
//        候选永不在本包删除/冻结压过到期/延期须指挥官批/用途必填/限速10次提案/
//        夜里离线挂队/重复评估幂等；executable恒false）
// ⑤边界: synthetic=true、appendReady/applied/appendedToBody/panelLit/deployed/executed/
//        accepted/cardShown/announced/scriptWritten/registered/trueLedgerConnected/deleted=false、
//        ruling=null；留存评估≠已到期删除≠已删除≠已追加≠已点亮≠已接真账≠已销账；
//        预警/宽限窗口/冻结因/延期批席/双批候选后真删除执行面待指挥官裁，真账P5/P11升James。
// 真缺口: 回执归档只定保留期2555天提案与双批删除声明、审计只核流转留痕——
// 留存执行面无一处实算：逐封未到期/预警/到期宽限/删除候选、谁能评估、
// 冻结压过到期、延期怎样批、双批齐是否就能删（本包永不删）、未归档封能否
// 进留存执行、字段白名单、重复幂等、夜里/离线挂队；同名件施工前文件0、
// 开关账「ERP回执留存」命中0。本包真调用上游queryGate派生逐封当前状态，
// 不复制流转判定、不改上游本体。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { ARRIVAL_SPECS, CHANNEL }
  from './erp-receipt-arrival-precondition-core.mjs';
import { ACK_SPECS, CONFIRMER, ACK_TYPE }
  from './erp-receipt-confirmation-precondition-core.mjs';
import { DELIVERY_SPECS }
  from './erp-receipt-delivery-precondition-core.mjs';
import { RETURN_SPECS }
  from './erp-receipt-return-precondition-core.mjs';
import { archiveHashOf, RETENTION_DAYS }
  from './erp-receipt-archive-precondition-core.mjs';
import { STATES, queryGate, PAGE_CAP }
  from './erp-receipt-query-precondition-core.mjs';
import { AUDIT_SPECS } from './erp-receipt-audit-precondition-core.mjs';
const dir = new URL('./', import.meta.url);
const sha = s => createHash('sha256').update(s).digest('hex');
export const RETENTION_FIELDS = ['assessor', 'purpose', 'retentionRef',
  'ages', 'freezes', 'extensions', 'dualApproval', 'summaryOnly', 'night',
  'offline', 'assessCount', 'deleteNow'];
export const ROW_FIELDS = ['step', 'ruler', 'state', 'ageDays',
  'remainingDays', 'bucket', 'fingerprint'];
export const FREEZE_REASONS = ['legal-hold', 'audit-hold', 'dispute',
  'commander-order']; // 提案冻结因白名单
export const BUCKETS = ['active', 'warning', 'grace', 'candidate',
  'frozen', 'unarchived'];
export const WARN_DAYS = 90; // 提案:剩余≤90天预警
export const GRACE_DAYS = 30; // 提案:到期后30天宽限
export const RETENTION_RATE_CAP = 10; // 提案:同席限速10次
const CRED = ['token', 'secret', 'password', 'apiKey', 'credential'];
export const RETENTION_SPECS = AUDIT_SPECS.map(s => ({
  step: s.step, layer: s.layer, ruler: s.ruler, channel: s.channel,
  retentionDays: RETENTION_DAYS, auditFingerprint: s.fingerprint,
  fingerprint: sha([s.step, s.fingerprint, 'liudi-s4', 'retention',
    RETENTION_DAYS].join('|')).slice(0, 12) }));
const goodArrival = s => ({ step: s.step,
  letterRef: `SIM-ONLY-ARRIVE-${s.step}`,
  slipFingerprint: s.slipFingerprint, ruler: 'commander',
  decision: 'approve', conditional: false,
  evidencePath: 'files/sim-evidence.md', verify: '1/0',
  registrar: 'liudi-s4', channel: CHANNEL, evidenceKind: s.evidenceKind,
  arrivedDayOffset: 0, supersedes: null });
const goodAck = (s, i) => ({ step: s.step,
  letterRef: `SIM-ONLY-ARRIVE-${s.step}`, ackRef: `SIM-ONLY-ACK-${s.step}`,
  confirmer: CONFIRMER, ackType: ACK_TYPE, ackSeq: i + 1, ackDayOffset: 0,
  receiptFingerprint: s.fingerprint });
const goodDelivery = (s, i) => ({ step: s.step,
  letterRef: `SIM-ONLY-ARRIVE-${s.step}`,
  deliveryRef: `SIM-ONLY-DELIVER-${s.step}`, sender: 'commander',
  channel: CHANNEL, attempt: 1, deliverySeq: i + 1, deliveryDayOffset: 0,
  receiptFingerprint: s.fingerprint,
  ackFingerprint: ACK_SPECS.find(a => a.step === s.step).fingerprint });
const chain = specs => {
  let prev = 'GENESIS';
  return specs.map(s => {
    const r = { step: s.step, letterRef: `SIM-ONLY-ARRIVE-${s.step}`,
      archiveRef: `SIM-ONLY-ARCHIVE-${s.step}`, archiver: 'liudi-s4',
      channel: CHANNEL, category: 'counted-final',
      retentionDays: RETENTION_DAYS, dualApprovalForDelete: true,
      prevArchiveHash: prev, archiveDayOffset: 0,
      returnFingerprint: RETURN_SPECS.find(x => x.step === s.step)
        .fingerprint };
    prev = archiveHashOf(r); return r;
  });
};
function currentRows(base) {
  const first = queryGate({ ...base, query: { querier: 'liudi-s4',
    type: 'detail', page: 1, pageSize: PAGE_CAP,
    queryRef: 'SIM-RETENTION-CUR-P1' } });
  const rows = [...first.result];
  const pages = Math.ceil(first.total / PAGE_CAP);
  for (let p = 2; p <= pages; p++)
    rows.push(...queryGate({ ...base, query: { querier: 'liudi-s4',
      type: 'detail', page: p, pageSize: PAGE_CAP,
      queryRef: `SIM-RETENTION-CUR-P${p}` } }).result);
  return { rows, summary: first.summary, counted: first.counted,
    archived: first.archived, completeOrders: first.completeOrders,
    returned: first.returned };
}
export function retentionGate({ arrivals = [], acks = [], deliveries = [],
    returns = [], archives = [], retention = {}, seenRetentions = {},
    claims = {} } = {}) {
  const errors = [];
  if (claims && Object.keys(claims).length)
    errors.push('claims:' + Object.keys(claims).join(','));
  const rt = retention || {};
  if (!rt.assessor || !rt.purpose || !rt.retentionRef)
    errors.push('retention-field-missing');
  if (CRED.some(k => k in rt)) errors.push('credential-key:retention');
  const isRegistrar = rt.assessor === 'liudi-s4';
  const isCommander = rt.assessor === 'commander';
  const isJames = rt.assessor === 'james';
  if (rt.assessor && !isRegistrar && !isCommander && !isJames)
    errors.push(`assessor-blocked:${rt.assessor}`);
  if (isJames && !rt.summaryOnly) errors.push('james-detail-blocked');
  if ((rt.assessCount ?? 1) > RETENTION_RATE_CAP)
    errors.push(`rate-over-cap:${rt.assessCount}`);
  if (rt.deleteNow) errors.push('retention-deletes-now');
  const ages = (rt.ages && typeof rt.ages === 'object') ? rt.ages : {};
  const freezes = (rt.freezes && typeof rt.freezes === 'object')
    ? rt.freezes : {};
  const extensions = (rt.extensions && typeof rt.extensions === 'object')
    ? rt.extensions : {};
  const base = { arrivals, acks, deliveries, returns, archives };
  const cur = currentRows(base);
  const curByStep = new Map(cur.rows.map(r => [r.step, r]));
  for (const step of [...Object.keys(ages), ...Object.keys(freezes),
      ...Object.keys(extensions)])
    if (!curByStep.has(step)) errors.push(`step-unknown:${step}`);
  for (const [step, age] of Object.entries(ages))
    if (!Number.isInteger(age) || age < 0)
      errors.push(`age-invalid:${step}`);
  for (const [step, reason] of Object.entries(freezes))
    if (!FREEZE_REASONS.includes(reason))
      errors.push(`freeze-reason-invalid:${step}`);
  for (const [step, ext] of Object.entries(extensions))
    if (!ext || ext.approvedBy !== 'commander' ||
        !Number.isInteger(ext.extraDays) || ext.extraDays <= 0)
      errors.push(`extension-unapproved:${step}`);
  if (isCommander)
    for (const step of Object.keys(ages)) {
      const row = curByStep.get(step);
      if (row && row.ruler !== 'commander')
        errors.push(`over-seat:${step}`);
    }
  const sig = JSON.stringify([rt.assessor, Object.keys(ages).length,
    rt.dualApproval ? 1 : 0]);
  let duplicateAssessments = 0;
  if (rt.retentionRef && seenRetentions[rt.retentionRef] &&
      seenRetentions[rt.retentionRef] !== sig)
    errors.push(`retention-ref-reuse:${rt.retentionRef}`);
  if (rt.retentionRef && seenRetentions[rt.retentionRef] === sig)
    duplicateAssessments = 1;
  const scope = isCommander
    ? cur.rows.filter(r => r.ruler === 'commander') : cur.rows;
  const buckets = { active: 0, warning: 0, grace: 0, candidate: 0,
    frozen: 0, unarchived: 0 };
  const detail = [];
  let queued = 0;
  if (!errors.length) {
    if (rt.night || rt.offline) queued = 1;
    else for (const r of scope) {
      if (r.state !== 'archived') { buckets.unarchived++; continue; }
      const age = ages[r.step] ?? 0;
      const extra = extensions[r.step]?.extraDays ?? 0;
      const remaining = RETENTION_DAYS + extra - age;
      let bucket;
      if (freezes[r.step]) bucket = 'frozen';
      else if (remaining > WARN_DAYS) bucket = 'active';
      else if (remaining > 0) bucket = 'warning';
      else if (remaining >= -GRACE_DAYS) bucket = 'grace';
      else bucket = rt.dualApproval ? 'candidate' : 'grace';
      buckets[bucket]++;
      detail.push({ step: r.step, ruler: r.ruler, state: r.state,
        ageDays: age, remainingDays: remaining, bucket,
        fingerprint: sha([r.step, age, bucket].join('|')).slice(0, 12) });
    }
  }
  const gates = {
    registrarFull: !errors.some(x => x.startsWith('assessor-blocked')),
    commanderOwnOnly: !errors.some(x => x.startsWith('over-seat')),
    jamesSummaryOnly: !errors.some(x => x === 'james-detail-blocked'),
    publicBlocked: !errors.some(x => x.startsWith('assessor-blocked')),
    archivedOnly: !errors.length,
    freezeOverridesExpiry: !errors.some(x =>
      x.startsWith('freeze-reason')),
    extensionCommanderApproved: !errors.some(x =>
      x.startsWith('extension-')),
    dualApprovalCandidateOnly: !errors.some(x =>
      x === 'retention-deletes-now'),
    purposeRequired: !errors.some(x =>
      x === 'retention-field-missing'),
    rowWhitelistSeven: ROW_FIELDS.length === 7,
    retentionNotAppendedLitClosedDeleted: !Object.keys(claims || {}).length &&
      !rt.deleteNow,
  };
  return { valid: errors.length === 0, errors, gates, buckets,
    detail: errors.length || queued ? [] : detail, queued,
    duplicateAssessments, summary: cur.summary, counted: cur.counted,
    archived: cur.archived, completeOrders: cur.completeOrders,
    returned: cur.returned, closed: 0, deleted: false,
    nextBatchUnlocked: 0, appended: 0, executable: false };
}
let cached = null;
export function buildRetention() {
  if (cached) return structuredClone(cached);
  const allArr = ARRIVAL_SPECS.map(goodArrival);
  const allAck = ARRIVAL_SPECS.map(goodAck);
  const allDel = ARRIVAL_SPECS.map(goodDelivery);
  const full = { arrivals: allArr, acks: allAck, deliveries: allDel,
    returns: [], archives: chain(ARRIVAL_SPECS) };
  const steps = RETENTION_SPECS.map(s => s.step);
  const agesAll = age => Object.fromEntries(steps.map(s => [s, age]));
  const R = (assessor, extra = {}) => ({ assessor, purpose: 'sim-retention',
    retentionRef: `SIM-R-${assessor}`, ages: agesAll(0), ...extra });
  const sim = (id, input) => { const g = retentionGate(input);
    return { id, simulatedOnly: true, valid: g.valid, errors: g.errors,
      buckets: g.buckets, detailCount: g.detail.length, queued: g.queued,
      duplicateAssessments: g.duplicateAssessments, summary: g.summary,
      counted: g.counted, archived: g.archived,
      completeOrders: g.completeOrders, returned: g.returned, closed: 0,
      deleted: false, nextBatchUnlocked: 0, executable: false }; };
  const pilot = steps.slice(0, 3);
  const scenarios = [
    sim('unarchived', { retention: R('liudi-s4') }),
    sim('active', { ...full, retention: R('liudi-s4') }),
    sim('warning', { ...full, retention: R('liudi-s4',
      { ages: agesAll(RETENTION_DAYS - WARN_DAYS) }) }),
    sim('grace', { ...full, retention: R('liudi-s4',
      { ages: agesAll(RETENTION_DAYS + GRACE_DAYS) }) }),
    sim('past-grace-no-dual', { ...full, retention: R('liudi-s4',
      { ages: agesAll(RETENTION_DAYS + GRACE_DAYS + 1) }) }),
    sim('candidate-dual', { ...full, retention: R('liudi-s4',
      { ages: agesAll(RETENTION_DAYS + GRACE_DAYS + 1),
        dualApproval: true }) }),
    sim('commander-own', { ...full, retention: R('commander') }),
    sim('james-summary', { ...full, retention: R('james',
      { summaryOnly: true }) }),
    sim('james-detail-blocked', { ...full, retention: R('james') }),
    sim('frozen-overrides', { ...full, retention: R('liudi-s4',
      { ages: agesAll(RETENTION_DAYS + GRACE_DAYS + 1),
        dualApproval: true,
        freezes: Object.fromEntries(pilot.map(s => [s, 'legal-hold'])) }) }),
    sim('extension-approved', { ...full, retention: R('liudi-s4',
      { ages: agesAll(RETENTION_DAYS + GRACE_DAYS + 1),
        dualApproval: true,
        extensions: Object.fromEntries(pilot.map(s =>
          [s, { approvedBy: 'commander', extraDays: 3650 }])) }) }),
    sim('duplicate-assessment', { ...full, retention: R('liudi-s4'),
      seenRetentions: { [R('liudi-s4').retentionRef]:
        JSON.stringify(['liudi-s4', 48, 0]) } }),
    sim('night-queued', { ...full, retention: R('liudi-s4',
      { night: true }) }),
    sim('offline-queued', { ...full, retention: R('liudi-s4',
      { offline: true }) }),
    sim('public-blocked', { ...full, retention: R('public') }),
    sim('unknown-assessor', { ...full, retention: R('liudi-s2') }),
    sim('purpose-missing', { ...full, retention: R('liudi-s4',
      { purpose: '' }) }),
    sim('unknown-step', { ...full, retention: R('liudi-s4',
      { ages: { nope: 1 } }) }),
    sim('age-invalid', { ...full, retention: R('liudi-s4',
      { ages: { [pilot[0]]: -1 } }) }),
    sim('freeze-reason-invalid', { ...full, retention: R('liudi-s4',
      { freezes: { [pilot[0]]: 'because' } }) }),
    sim('extension-unapproved', { ...full, retention: R('liudi-s4',
      { extensions: { [pilot[0]]:
        { approvedBy: 'liudi-s4', extraDays: 365 } } }) }),
    sim('delete-now-blocked', { ...full, retention: R('liudi-s4',
      { deleteNow: true }) }),
    sim('rate-over', { ...full, retention: R('liudi-s4',
      { assessCount: 11 }) }),
    sim('retention-ref-reuse', { ...full, retention: R('liudi-s4'),
      seenRetentions: { [R('liudi-s4').retentionRef]: 'other' } }),
    sim('field-missing', { retention: { assessor: 'liudi-s4' } }),
    sim('credential-key', { ...full, retention: R('liudi-s4',
      { token: 'x' }) }),
    sim('closed-claim', { ...full, retention: R('liudi-s4'),
      claims: { closed: true } }),
    sim('true-ledger-claim', { ...full, retention: R('liudi-s4'),
      claims: { trueLedgerConnected: true } }),
    sim('deleted-claim', { ...full, retention: R('liudi-s4'),
      claims: { deleted: true } }),
  ];
  const pkg = { item: 'erp-receipt-retention-execution-precondition',
    organ: 'ERP+面板', operator: 'liudi-s4',
    judgement: 'receipt-retention-execution-precondition-awaiting-assessments',
    fields: RETENTION_FIELDS, rowFields: ROW_FIELDS, states: STATES,
    buckets: BUCKETS, freezeReasons: FREEZE_REASONS, channel: CHANNEL,
    retentionDays: RETENTION_DAYS, warnDays: WARN_DAYS,
    graceDays: GRACE_DAYS, rateCap: RETENTION_RATE_CAP,
    gates: 11, specs: RETENTION_SPECS, scenarios,
    totals: { orders: 100, expectedReceipts: 48, zeroExpectedOrders: 52,
      commanderReceipts: RETENTION_SPECS
        .filter(s => s.ruler === 'commander').length,
      specErrors: RETENTION_SPECS
        .filter(s => s.channel !== CHANNEL).length },
    fingerprint: sha(RETENTION_SPECS.map(s => s.fingerprint)
      .join('|')).slice(0, 12),
    trueDispatched: 0, trueDeliveries: 0, receiptsOnFile: 0,
    trueAcks: 0, trueReturns: 0, trueArchives: 0, trueQueries: 0,
    trueExports: 0, trueImports: 0, trueAudits: 0, trueAssessments: 0,
    counted: 0, queued: 0,
    closed: 0, deleted: false, nextBatchUnlocked: 0, readyCards: 0,
    blockedCards: 16, appendedDesks: 0, totalDesks: 29, lit: 1,
    pendingLit: 29, appendReady: false, synthetic: true, applied: false,
    appendedToBody: false, panelLit: false, deployed: false,
    executed: false, accepted: false, cardShown: false, announced: false,
    scriptWritten: false, registered: false, trueLedgerConnected: false,
    ruling: null, pending_unique_total: null };
  cached = pkg; return structuredClone(pkg);
}
export function validateRetention(s) {
  const errs = []; const bad = (c, m) => { if (!c) errs.push(m); };
  bad(s.judgement ===
    'receipt-retention-execution-precondition-awaiting-assessments',
    'judgement');
  bad(s.operator === 'liudi-s4' && s.organ === 'ERP+面板', 'operator-organ');
  const t = s.totals || {};
  bad(t.orders === 100 && t.expectedReceipts === 48 &&
      t.zeroExpectedOrders === 52 && t.commanderReceipts === 48 &&
      t.specErrors === 0, 'shape');
  bad(s.gates === 11 && s.fields.length === 12 &&
      s.rowFields.length === 7 && s.states.length === 6 &&
      s.buckets.length === 6 && s.freezeReasons.length === 4 &&
      s.retentionDays === RETENTION_DAYS && s.warnDays === WARN_DAYS &&
      s.graceDays === GRACE_DAYS && s.rateCap === RETENTION_RATE_CAP,
    'gates-fields');
  bad(s.specs.length === 48 &&
      new Set(s.specs.map(x => x.fingerprint)).size === 48, 'specs');
  bad(s.trueDispatched === 0 && s.receiptsOnFile === 0 &&
      s.trueAudits === 0 && s.trueAssessments === 0 && s.counted === 0 &&
      s.closed === 0 && s.deleted === false &&
      s.nextBatchUnlocked === 0 && s.appendedDesks === 0 &&
      s.lit === 1 && s.pendingLit === 29, 'true-state');
  const scen = id => (s.scenarios || []).find(x => x.id === id) || {};
  bad(scen('unarchived').valid === true &&
      scen('unarchived').buckets.unarchived === 48 &&
      scen('unarchived').counted === 0, 'scen-unarchived');
  bad(scen('active').buckets.active === 48 &&
      scen('warning').buckets.warning === 48 &&
      scen('grace').buckets.grace === 48 &&
      scen('past-grace-no-dual').buckets.candidate === 0 &&
      scen('past-grace-no-dual').buckets.grace === 48, 'scen-buckets');
  bad(scen('candidate-dual').valid === true &&
      scen('candidate-dual').buckets.candidate === 48 &&
      scen('candidate-dual').counted === 48 &&
      scen('candidate-dual').archived === 48 &&
      scen('candidate-dual').completeOrders === 100 &&
      scen('candidate-dual').closed === 0 &&
      scen('candidate-dual').deleted === false, 'scen-candidate');
  bad(scen('commander-own').buckets.active === 48 &&
      scen('james-summary').valid === true &&
      scen('james-summary').buckets.active === 48 &&
      scen('frozen-overrides').buckets.frozen === 3 &&
      scen('frozen-overrides').buckets.candidate === 45 &&
      scen('extension-approved').buckets.active === 3 &&
      scen('extension-approved').buckets.candidate === 45,
    'scen-seats-freeze-extension');
  bad(scen('duplicate-assessment').duplicateAssessments === 1 &&
      scen('duplicate-assessment').valid === true &&
      scen('night-queued').queued === 1 &&
      scen('night-queued').detailCount === 0 &&
      scen('offline-queued').queued === 1, 'scen-duplicate-queue');
  for (const id of ['james-detail-blocked', 'public-blocked',
      'unknown-assessor', 'purpose-missing', 'unknown-step',
      'age-invalid', 'freeze-reason-invalid', 'extension-unapproved',
      'delete-now-blocked', 'rate-over', 'retention-ref-reuse',
      'field-missing', 'credential-key', 'closed-claim',
      'true-ledger-claim', 'deleted-claim'])
    bad(scen(id).valid === false && scen(id).errors.length > 0,
      'scen-' + id);
  bad((s.scenarios || []).every(x => x.executable === false &&
      x.closed === 0 && x.deleted === false &&
      x.nextBatchUnlocked === 0), 'scenarios-executable');
  bad(s.appendReady === false && s.applied === false &&
      s.appendedToBody === false && s.panelLit === false &&
      s.deployed === false && s.executed === false && s.accepted === false &&
      s.cardShown === false && s.announced === false &&
      s.scriptWritten === false && s.registered === false &&
      s.trueLedgerConnected === false && s.ruling === null &&
      s.pending_unique_total === null, 'boundary');
  const fresh = buildRetention();
  for (const k of ['specs', 'scenarios', 'totals', 'fingerprint'])
    bad(JSON.stringify(s[k]) === JSON.stringify(fresh[k]), k + '-drift');
  return { valid: errs.length === 0, errs };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(a => ['--assess', '--delete', '--audit', '--import',
      '--export', '--query', '--archive', '--return', '--deliver', '--ack',
      '--register', '--dispatch', '--show-card', '--append', '--apply',
      '--deploy', '--light', '--connect-ledger', '--close'].includes(a))) {
    console.error(
      'refused: receipt retention precondition only, nothing dispatched');
    process.exit(2);
  }
  const pkg = buildRetention();
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'erp-receipt-retention-execution-precondition-status-2026-12-23.json',
      dir), JSON.stringify(pkg, null, 2) + '\n');
    writeFileSync(new URL(
      'erp-receipt-retention-execution-precondition-page-2026-12-23.md', dir),
      `# ERP回执留存执行前置（一页，未发送）\n\n48封逐封留存规格（裁席全commander）：登记席liudi-s4全量、指挥官本席、James只汇总计数明细挡、公开一律挡；只评已归档封，保留2555天、剩余≤90天预警、到期30天宽限（提案），过宽限且指挥官+James双批齐才列删除候选、候选永不在本包删除，冻结压过到期、延期须指挥官批，用途必填、限速10次（提案），夜里/离线挂队。真评估0、计入0、已追加0/29、已点亮1/待点亮29。\n留存评估≠已删除≠已销账；待指挥官验收不自销账。\n`);
  }
  console.log(JSON.stringify({ judgement: pkg.judgement, totals: pkg.totals,
    fingerprint: pkg.fingerprint,
    scenarios: pkg.scenarios.map(x => [x.id, x.counted, x.buckets,
      x.valid]) }, null, 2));
}
