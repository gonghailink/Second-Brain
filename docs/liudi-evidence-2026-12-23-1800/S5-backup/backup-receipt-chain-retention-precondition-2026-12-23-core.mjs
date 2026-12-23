// 接口卡五栏：归件=器官backup｜功能=备份回执链留存前置包(14单342事件链级留存到期判定:预警/宽限/冻结/双批删除候选,只读本地)｜输入=真调用auditSpecs/expectedEvents(回执链审计前置)+RETENTION_DAYS(回执归档前置)+REGISTRAR｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不删除、不真登记、不解密、不碰凭证、不弹卡。
// 真缺口:27封留存执行只判单层归档回执、链审计只判342事件覆盖——回执链整链留存面无实算:
// 14单逐单(派发+回执+验收/解锁事件)怎样判未归档/未到期/预警/到期宽限/删除候选、整链审计未齐
// 能不能列删除候选、席位不一致6封未裁冻结哪几单、冻结/延期/双批怎样压、谁能评估、重复评估幂等、
// 夜里/离线挂队、留存齐是否等于已删除/已销账,此前无一处实算;同名件施工前文件0、
// 开关账「备份回执链留存」命中0。本包真调用上游auditSpecs派生规格,不复制审计判定、不改上游本体。
// 诚实口径:留存评估≠已到期删除≠已删除≠已销账≠四证齐(仍0/4);executable恒false;删除候选只是
// 候选,双批齐也不在本包删原件;席位不一致6封待裁;证据只记面名不记凭证值。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditSpecs, expectedEvents } from './backup-receipt-chain-audit-precondition-2026-12-23-core.mjs';
import { RETENTION_DAYS } from './backup-receipt-archive-precondition-2026-12-23-core.mjs';
import { REGISTRAR } from './backup-dispatch-slip-registration-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
export const WARN_WINDOW_DAYS = 90; // 提案:剩余<=90天进预警
export const GRACE_DAYS = 30; // 提案:到期后30天宽限,宽限内只预警不列删除候选
export const PHASES = ['not-archived', 'active', 'warn', 'expired-grace', 'delete-candidate', 'held-frozen'];
export const HOLD_REASONS = ['audit-open', 'dispute-open', 'seat-unruled', 'commander-order']; // 提案冻结因白名单
export const ITEM_FIELDS = ['slipNo', 'ageDays', 'holdReason', 'extensionDays',
  'commanderApproved', 'jamesApproved', 'auditFingerprint']; // 提案,不带凭证与证据内容
export const RATE_LIMIT = 10; // 提案同席单批评估上限
export function chainRetentionSpecs() {
  return auditSpecs().map(s => {
    const spec = { slipNo: s.slipNo, nodeKey: s.nodeKey, registrarSeat: REGISTRAR,
      rulerSeat: 'commander', expectedReceipts: s.expectedReceipts,
      expectedEvents: s.expectedEvents, retentionDays: RETENTION_DAYS,
      warnWindowDays: WARN_WINDOW_DAYS, graceDays: GRACE_DAYS,
      auditFingerprint: s.fingerprint, channel: 'mesh-repo-events' };
    spec.fingerprint = sha(JSON.stringify(spec)).slice(0, 12);
    return spec;
  });
}
// 链留存闸11闸(提案):评估席分级/用途必填/限速10/retentionRef异评不复用/字段白名单/已知单/
// 指纹钉审计规格/未归档不进到期判/冻结压过到期/延期须指挥官批/删除候选须审计全齐+过宽限+双批,
// 候选永不在本包删除/夜里离线挂队/无宣称无凭证键不删原件。
export function chainRetentionGate(input = {}) {
  const invalid = [], queued = [];
  for (const k of Object.keys(input))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('forbidden-key:' + k);
  if (input.claim) invalid.push('claim:' + input.claim);
  if (input.deleteOriginals === true) invalid.push('delete-originals-forbidden');
  const seat = input.evaluateSeat, detail = input.detail === true;
  if (![REGISTRAR, 'commander', 'james'].includes(seat)) invalid.push('evaluate-seat:' + seat);
  if (seat === 'james' && detail) invalid.push('james-detail-forbidden');
  if (!input.purpose) invalid.push('purpose-required');
  if ((input.evaluateCount ?? 1) > RATE_LIMIT) invalid.push('rate-limit');
  if (!input.retentionRef) invalid.push('retention-ref-required');
  else if ((input.priorRetentionRefs ?? []).includes(input.retentionRef)
    && input.priorDigest !== input.digest) invalid.push('retention-ref-reused');
  const specs = chainRetentionSpecs(), bySlip = new Map(specs.map(s => [s.slipNo, s]));
  const archived = new Set(input.archivedSlips ?? []);
  for (const x of archived) if (!bySlip.has(x)) invalid.push('unknown-archived-slip:' + x);
  const auditCovered = input.auditCovered ?? 0, auditFull = auditCovered === expectedEvents().length;
  if (auditCovered > expectedEvents().length) invalid.push('audit-overclaim:' + auditCovered);
  const phases = {}; let duplicates = 0; const seen = new Set();
  for (const it of input.items ?? []) {
    for (const k of Object.keys(it ?? {})) {
      if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('credential-field:' + k);
      else if (!ITEM_FIELDS.includes(k)) invalid.push('extra-field:' + k);
    }
    const spec = bySlip.get(it.slipNo);
    if (!spec) { invalid.push('unknown-slip:' + it.slipNo); continue; }
    if (seen.has(it.slipNo)) { duplicates++; continue; }
    seen.add(it.slipNo);
    if (it.auditFingerprint !== spec.auditFingerprint) invalid.push('fingerprint-drift:' + it.slipNo);
    if (!Number.isInteger(it.ageDays) || it.ageDays < 0) invalid.push('age-invalid:' + it.slipNo);
    if (it.holdReason != null && !HOLD_REASONS.includes(it.holdReason))
      invalid.push('hold-reason-illegal:' + it.slipNo);
    const ext = it.extensionDays ?? 0;
    if (!Number.isInteger(ext) || ext < 0) invalid.push('extension-invalid:' + it.slipNo);
    if (ext > 0 && it.commanderApproved !== true) invalid.push('extension-unapproved:' + it.slipNo);
    if (input.night || input.offline) { queued.push(it.slipNo); phases[it.slipNo] = 'queued'; continue; }
    const limit = RETENTION_DAYS + ext;
    if (!archived.has(it.slipNo)) phases[it.slipNo] = 'not-archived';
    else if (it.holdReason) phases[it.slipNo] = 'held-frozen';
    else if (it.ageDays > limit + GRACE_DAYS)
      phases[it.slipNo] = (auditFull && it.commanderApproved && it.jamesApproved)
        ? 'delete-candidate' : 'expired-grace';
    else if (it.ageDays > limit) phases[it.slipNo] = 'expired-grace';
    else if (limit - it.ageDays <= WARN_WINDOW_DAYS) phases[it.slipNo] = 'warn';
    else phases[it.slipNo] = 'active';
  }
  const count = p => Object.values(phases).filter(x => x === p).length;
  const valid = invalid.length === 0;
  return { valid, invalid: [...new Set(invalid)], phases, duplicates, queued: queued.length,
    evaluated: seen.size, active: count('active'), warn: count('warn'),
    expiredGrace: count('expired-grace'), deleteCandidates: count('delete-candidate'),
    heldFrozen: count('held-frozen'), notArchived: count('not-archived'),
    auditFull, deleted: false, closed: false, accepted: false, unlocked: 0,
    fourEvidence: '0/4', executable: false };
}
const item = (spec, over = {}) => ({ slipNo: spec.slipNo, ageDays: 10, holdReason: null,
  extensionDays: 0, commanderApproved: false, jamesApproved: false,
  auditFingerprint: spec.auditFingerprint, ...over });
const base = over => ({ evaluateSeat: REGISTRAR, purpose: 'sim-retention',
  retentionRef: 'SIM-RET-1', evaluateCount: 1, items: [], archivedSlips: [], auditCovered: 0, ...over });
export function scenarios() {
  const specs = chainRetentionSpecs(), all = specs.map(s => s.slipNo);
  const old = RETENTION_DAYS + GRACE_DAYS + 1;
  const fullItems = over => specs.map(s => item(s, over));
  const S = (name, input) => { const r = chainRetentionGate(input);
    return { name, valid: r.valid, evaluated: r.evaluated, active: r.active, warn: r.warn,
      expiredGrace: r.expiredGrace, deleteCandidates: r.deleteCandidates,
      heldFrozen: r.heldFrozen, notArchived: r.notArchived, queued: r.queued,
      duplicates: r.duplicates, deleted: r.deleted, closed: r.closed,
      invalid: r.invalid.slice(0, 4) }; };
  const one = (over, extra = {}) => base({ items: [item(specs[0], over)],
    archivedSlips: [specs[0].slipNo], auditCovered: 342, ...extra });
  return [
    S('empty', base({})),
    S('full-active', base({ items: fullItems(), archivedSlips: all, auditCovered: 342 })),
    S('not-archived', base({ items: fullItems(), archivedSlips: [], auditCovered: 342 })),
    S('warn-window', one({ ageDays: RETENTION_DAYS - 90 })),
    S('expired-grace', one({ ageDays: RETENTION_DAYS + 1 })),
    S('delete-candidate-dual', one({ ageDays: old, commanderApproved: true, jamesApproved: true })),
    S('candidate-no-james', one({ ageDays: old, commanderApproved: true })),
    S('candidate-audit-not-full', one({ ageDays: old, commanderApproved: true, jamesApproved: true },
      { auditCovered: 341 })),
    S('held-frozen-overrides', one({ ageDays: old, holdReason: 'seat-unruled',
      commanderApproved: true, jamesApproved: true })),
    S('extension-approved', one({ ageDays: old, extensionDays: 365, commanderApproved: true })),
    S('extension-unapproved', one({ ageDays: old, extensionDays: 365 })),
    S('duplicate-idempotent', base({ items: [item(specs[0]), item(specs[0])],
      archivedSlips: [specs[0].slipNo], auditCovered: 342 })),
    S('night-queued', base({ items: fullItems(), archivedSlips: all, auditCovered: 342, night: true })),
    S('offline-queued', base({ items: fullItems(), archivedSlips: all, auditCovered: 342, offline: true })),
    S('james-summary', base({ evaluateSeat: 'james', items: fullItems(), archivedSlips: all, auditCovered: 342 })),
    S('james-detail', base({ evaluateSeat: 'james', detail: true, items: fullItems(), archivedSlips: all })),
    S('public-seat', base({ evaluateSeat: 'public' })),
    S('unknown-seat', base({ evaluateSeat: 'nobody' })),
    S('purpose-missing', base({ purpose: '' })),
    S('rate-limit', base({ evaluateCount: 11 })),
    S('retention-ref-reused', base({ priorRetentionRefs: ['SIM-RET-1'], priorDigest: 'x', digest: 'y' })),
    S('unknown-slip', base({ items: [{ ...item(specs[0]), slipNo: 'S5-ORD-999' }] })),
    S('fingerprint-drift', one({ auditFingerprint: 'deadbeef0000' })),
    S('hold-reason-illegal', one({ holdReason: 'whatever' })),
    S('age-invalid', one({ ageDays: -1 })),
    S('extra-field', base({ items: [{ ...item(specs[0]), evidenceBody: 'x' }] })),
    S('audit-overclaim', base({ auditCovered: 343 })),
    S('delete-originals', base({ deleteOriginals: true })),
    S('credential-key', base({ secretNote: 'x' })),
    S('claim-deleted', base({ claim: 'deleted' })),
    S('claim-closed', base({ claim: 'closed' })),
  ];
}
export async function buildChainRetention() {
  const specs = chainRetentionSpecs(), expected = expectedEvents();
  const totalFingerprint = sha(specs.map(s => s.fingerprint).join('|')).slice(0, 12);
  return { package: 'backup-receipt-chain-retention-precondition', date: '2026-12-23',
    organ: 'backup', operator: 'liudi-s5', slips: specs.length,
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    expectedEvents: expected.length, retentionDays: RETENTION_DAYS,
    warnWindowDays: WARN_WINDOW_DAYS, graceDays: GRACE_DAYS, specFields: 11,
    fingerprintsUnique: new Set(specs.map(s => s.fingerprint)).size,
    totalFingerprint, seatInconsistent: 6, fourEvidence: '0/4',
    scenarios: scenarios(),
    trueState: { dispatched: 0, receipts: 0, audited: 0, evaluated: 0, counted: 0,
      deleteCandidates: 0, accepted: false, closed: false, deleted: false, unlocked: 0 },
    flags: { executed: false, dispatched: false, registered: false, cardShown: false,
      remoteWritten: false, decrypted: false, mounted: false, workflowModified: false,
      credentialTouched: false, deployed: false, accepted: false, closed: false,
      sent: false, deleted: false, evaluated: false },
    executable: false, ruling: null };
}
export function validateChainRetention(d) {
  const errs = [];
  if (d.slips !== 14 || d.expectedReceipts !== 326 || d.expectedEvents !== 342
    || d.retentionDays !== RETENTION_DAYS || d.seatInconsistent !== 6
    || d.fingerprintsUnique !== 14) errs.push('shape');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  if (!sc['full-active']?.valid || sc['full-active']?.active !== 14
    || sc['full-active']?.deleteCandidates !== 0 || sc['full-active']?.closed !== false)
    errs.push('full-active');
  if (!sc['not-archived']?.valid || sc['not-archived']?.notArchived !== 14) errs.push('not-archived');
  if (sc['delete-candidate-dual']?.deleteCandidates !== 1
    || sc['delete-candidate-dual']?.deleted !== false) errs.push('candidate');
  if (sc['candidate-no-james']?.deleteCandidates !== 0
    || sc['candidate-audit-not-full']?.deleteCandidates !== 0
    || sc['held-frozen-overrides']?.heldFrozen !== 1) errs.push('candidate-guards');
  if (sc['night-queued']?.queued !== 14 || sc['offline-queued']?.queued !== 14) errs.push('queued');
  for (const n of ['james-detail', 'public-seat', 'unknown-seat', 'purpose-missing',
    'rate-limit', 'retention-ref-reused', 'unknown-slip', 'fingerprint-drift',
    'hold-reason-illegal', 'age-invalid', 'extra-field', 'audit-overclaim',
    'extension-unapproved', 'delete-originals', 'credential-key', 'claim-deleted', 'claim-closed'])
    if (sc[n]?.valid) errs.push(n + '-not-blocked');
  if (d.trueState.evaluated !== 0 || d.trueState.deleted !== false
    || d.executable !== false || d.ruling !== null) errs.push('true-state');
  for (const k of Object.keys(d.flags)) if (d.flags[k] !== false) errs.push('flag:' + k);
  return errs;
}
export function renderPage(d) {
  return `# 备份回执链留存前置包(未发送)\n\n${d.slips}单预期事件${d.expectedEvents},保留期${d.retentionDays}天提案,真评估0真删除0,席位不一致${d.seatInconsistent}封未裁,四证${d.fourEvidence}。留存评估≠已删除≠已销账。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--retention', '--delete', '--dispatch', '--execute', '--register', '--close'].includes(x))) {
    console.error('refused: precondition only, no retention/delete'); process.exit(2); }
  const d = await buildChainRetention();
  const errs = validateChainRetention(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-chain-retention-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-receipt-chain-retention-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ slips: d.slips, expectedEvents: d.expectedEvents,
    totalFingerprint: d.totalFingerprint, errs,
    scenes: d.scenarios.map(s => `${s.name}:valid=${s.valid},cand=${s.deleteCandidates}`) }));
  process.exit(1); // 四证0/4报警态
}
