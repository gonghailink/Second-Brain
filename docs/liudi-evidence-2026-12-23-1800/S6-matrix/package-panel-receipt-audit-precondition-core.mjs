// 套餐回执审计前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入——回执导入 importSpecs/receiptImportGate/
//        TIERS/tierChecks/RESULT_FIELDS（36封/78单/零预期42）；
//        四档正本 PACKAGE_FOUR_TIERS.md 经上游 tierChecks 回读
//        核对（CMD20261223061，旧三档作废）；审计发现仅
//        SIM-ONLY（真派发0真导入0真审计0）；price=null；
//        不复制计入/状态判定不改上游本体，审计只出发现不改
//        状态不销账不解锁
//  输出：审计规格36封（脚本登记12+句式登记12+裁定7+点亮5，
//        裁席全commander，价格1封 James 全链外单独）；审计
//        11字段、范围4种(full/sample/by-layer/by-state)、
//        结论3种(pass/findings-open/pending)、发现行白名单
//        3字段(step/verdict/severity)、verdict 3种、severity
//        4种；审计席分级提案：指挥官可审明细、登记席 liudi-s6
//        自审无效、James只汇总、公开/未知挡；发现校验和重算
//        对版、未知步/重复步/verdict·severity非法整拒、
//        major/blocker发现只报不开销账、pending发现挂待裁、
//        用途必填、发现行上限36、限速10次提案、夜里/离线
//        挂队不审计、auditRef异参复用挡重复幂等；四档口径
//        核对：免费4M/入门300M自选1源互联2台/中级1G互联
//        5台1群/高级10G互联多台10群，档位宣称与正本不符
//        （旧三档中档互联10台）整拒；审计闸
//        receiptAuditGate() 十二闸提案；判定
//        receipt-audit-precondition-awaiting-audits
//  字段：specs[]；tiers[]；tierChecks[]；scenarios[]；totals；
//        trueDispatched=0；imported=0；audited=0；findings=0；
//        counted=0；closed=0；deleted=false；nextBatchUnlocked=0；
//        appendedDrafts=0/15；litDrafts=0/15；
//        pending_unique_total=null；price=null；applied/
//        appendedToBody/panelLit/deployed/publicOpen/charging/
//        accepted=false
//  错误态：audit_missing_field:*/auditor_blocked:*/
//        audit_self_review_blocked/audit_scope_illegal:*/
//        audit_detail_blocked:*/audit_findings_empty/
//        audit_finding_field_blocked:*/
//        audit_finding_missing_field:*/audit_unknown_step:*/
//        audit_duplicate_step:*/audit_verdict_illegal:*/
//        audit_severity_illegal:*/audit_checksum_mismatch/
//        audit_purpose_missing/audit_findings_over_cap/
//        audit_rate_over_cap/audit_ref_reused/
//        audit_extra_field:*/tier_unknown:*/
//        tier_calibre_mismatch:*/closed_claim/deleted_claim/
//        appended_claim/next_batch_unlock_claim/charging_claim/
//        executable_claim/credential_key:*/price_field
//  验收数：verify-package-panel-receipt-audit-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不放行不派发不预告不弹卡
//       不追加本体不点亮不部署不公开不收费不删除不自销账；
//       审计齐≠已确认≠已计入≠已归档≠已追加≠已点亮≠
//       已销账≠下批解锁≠可收费；审计只出发现、结论pass不等于
//       验收销账；审计席分级/范围/结论/限速口径待指挥官裁；
//       价格1封 James 单独，price=null，军师API不外卖。
// 真缺口：导入只判谁能导回/校验和/冲突不覆盖——审计面无一处
// 实算：谁能审明细vs只汇总、登记席自审算不算、审计范围全量
// 抽样分层分态怎样判、发现行字段白名单防证据与凭证随审计入、
// verdict/severity分级与major/blocker发现怎样只报不销账、
// pending发现挂不挂待裁、发现校验和重算对不对版、重复审计
// 幂等、夜里离线挂队、审计带套餐档位口径时怎样按四档正本
// 核对防旧三档口径混入；同名件施工前文件0、开关账「套餐回执
// 审计」命中0。本包真调用上游 receiptImportGate 产 SIM 暂存
// 基座、importSpecs 逐封对版，不复制判定、不改上游本体。
import { writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { importSpecs, receiptImportGate, TIERS, tierChecks,
  RESULT_FIELDS }
  from './package-panel-receipt-import-precondition-core.mjs';
import { exportSpecs, receiptExportGate }
  from './package-panel-receipt-export-precondition-core.mjs';
import { archiveSpecs, archiveHashOf, RETENTION_DAYS }
  from './package-panel-receipt-archive-precondition-core.mjs';
import { returnSpecs }
  from './package-panel-receipt-return-precondition-core.mjs';
import { deliverySpecs }
  from './package-panel-receipt-delivery-precondition-core.mjs';
import { confirmationSpecs }
  from './package-panel-receipt-confirmation-precondition-core.mjs';
import { arrivalSpecs }
  from './package-panel-receipt-arrival-precondition-core.mjs';
import { RECEIPT_SPECS }
  from './package-panel-dispatch-receipt-full-chain-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey',
  'api_key', 'credential', 'privateKey', 'accessKey'];
export const AUDIT_FIELDS = ['auditor', 'scope', 'purpose',
  'auditRef', 'auditCount', 'night', 'offline',
  'sourceImportRef', 'checksum', 'sampleOf', 'layer'];
export const AUDIT_SCOPES = ['full', 'sample', 'by-layer',
  'by-state'];
export const AUDIT_VERDICTS = ['pass', 'fail', 'pending'];
export const AUDIT_SEVERITIES = ['info', 'minor', 'major',
  'blocker'];
export const FINDING_FIELDS = ['step', 'verdict', 'severity'];
export const AUDIT_FINDING_CAP = 36; // 提案:单次发现行上限36
export const AUDIT_RATE_CAP = 10; // 提案:同席限速10次
export { TIERS, tierChecks, RESULT_FIELDS };

const ret0 = returnSpecs(); const del0 = deliverySpecs();
const conf0 = confirmationSpecs(); const arr0 = arrivalSpecs();
archiveSpecs(); exportSpecs();

export function auditSpecs() {
  return importSpecs().map((s) => ({ seq: s.seq, step: s.step,
    kind: s.kind, layer: s.layer, ruler: s.ruler,
    channel: s.channel, importFingerprint: s.fingerprint,
    queryFingerprint: s.queryFingerprint,
    fingerprint: sha([s.step, s.fingerprint, 'liudi-s6',
      'audit'].join('|')).slice(0, 12) }));
}

const receiptOf = (s) => ({ step: s.step,
  letterRef: `SIM-RECEIPT-${s.step}`,
  slipFingerprint: arr0.find((a) => a.step === s.step)
    .slipFingerprint,
  ruler: 'commander', decision: 'approve', conditional: false,
  evidencePath: 'files/sim-evidence.md', verify: '1/0',
  registrar: 'liudi-s6', channel: 'mesh-repo-events',
  acked: false, ageDays: 0 });
const ackOf = (s, i) => ({ step: s.step,
  letterRef: `SIM-RECEIPT-${s.step}`, ackRef: `SIM-ACK-${s.step}`,
  confirmer: 'liudi-s6', ackType: 'receipt-ack',
  arrivalSeq: i + 1, confirmSeq: 100 + i + 1,
  arrivalFingerprint: s.arrivalFingerprint });
const deliveryOf = (s, i) => ({ step: s.step,
  letterRef: `SIM-RECEIPT-${s.step}`,
  deliveryRef: `SIM-DELIVERY-${s.step}`, deliverer: 'commander',
  channel: 'mesh-repo-events', attempt: 1, deliverySeq: i + 1,
  night: false, offline: false,
  confirmationFingerprint: conf0.find((c) => c.step === s.step)
    .fingerprint });
const chain = (list) => {
  let prev = 'GENESIS';
  return list.map((s) => {
    const r = { step: s.step, letterRef: `SIM-RECEIPT-${s.step}`,
      archiveRef: `SIM-ARCHIVE-${s.step}`, archiver: 'liudi-s6',
      channel: 'mesh-repo-events', category: 'counted-final',
      retentionDays: RETENTION_DAYS, dualApprovalForDelete: true,
      prevArchiveHash: prev, archiveDayOffset: 0,
      returnFingerprint: ret0.find((x) => x.step === s.step)
        .fingerprint };
    prev = archiveHashOf(r); return r;
  });
};

// 审计闸（十二闸提案）：字段/审计席/自审/范围/明细分级/发现行
// 白名单/逐行步对版/verdict·severity合法/校验和重算/用途行
// 上限限速/auditRef/四档口径/宣称在本层判；审计只出发现，
// major/blocker只报不开销账、pending挂待裁、不改状态不产生
// ack不计入，结论pass不等于验收。
export function receiptAuditGate(rawInput = {}) {
  const input = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const claims = input.claims && typeof input.claims === 'object'
    ? input.claims : {};
  const m = input.audit && typeof input.audit === 'object'
    ? input.audit : {};
  const seen = input.seenAudits && typeof input.seenAudits === 'object'
    ? input.seenAudits : {};
  const errors = [];
  for (const f of ['auditor', 'scope', 'auditRef',
    'sourceImportRef']) {
    if (!(f in m) || m[f] === null || m[f] === '') {
      errors.push(`audit_missing_field:${f}`);
    }
  }
  for (const k of Object.keys(m)) {
    if (![...AUDIT_FIELDS, 'tierClaim'].includes(k)) {
      errors.push(`audit_extra_field:${k}`);
    }
  }
  if (m.auditor === 'liudi-s6') {
    errors.push('audit_self_review_blocked'); // 登记席自审无效
  } else if (m.auditor && m.auditor !== 'commander' &&
      m.auditor !== 'james') {
    errors.push(`auditor_blocked:${m.auditor}`);
  }
  if (m.scope && !AUDIT_SCOPES.includes(m.scope)) {
    errors.push(`audit_scope_illegal:${m.scope}`);
  }
  if (m.auditor === 'james' && m.scope && m.scope !== 'full') {
    errors.push(`audit_detail_blocked:${m.scope}`);
  }
  if (!m.purpose) errors.push('audit_purpose_missing');
  if (typeof m.auditCount === 'number' &&
      m.auditCount > AUDIT_RATE_CAP) {
    errors.push('audit_rate_over_cap');
  }
  const findings = Array.isArray(input.findings)
    ? input.findings : [];
  if (findings.length === 0) errors.push('audit_findings_empty');
  if (findings.length > AUDIT_FINDING_CAP) {
    errors.push('audit_findings_over_cap');
  }
  if (m.scope === 'full' && m.auditor === 'commander' &&
      findings.length > 0 && findings.length < 36) {
    errors.push('audit_findings_empty'); // 全量须36封逐封结论
  }
  const specs = auditSpecs();
  const byStep = new Map(specs.map((s) => [s.step, s]));
  const seenSteps = new Set();
  let passFindings = 0; let failFindings = 0;
  let pendingFindings = 0; let majorFindings = 0;
  for (const r of findings) {
    if (!r || typeof r !== 'object') {
      errors.push('audit_finding_missing_field:step'); continue;
    }
    for (const k of Object.keys(r)) {
      if (!FINDING_FIELDS.includes(k)) {
        errors.push(`audit_finding_field_blocked:${k}`);
      }
      if (FORBIDDEN_KEYS.includes(k)) {
        errors.push(`credential_key:${k}`);
      }
    }
    for (const f of FINDING_FIELDS) {
      if (!(f in r)) errors.push(`audit_finding_missing_field:${f}`);
    }
    const spec = byStep.get(r.step);
    if (!spec) { errors.push(`audit_unknown_step:${r.step}`); continue; }
    if (seenSteps.has(r.step)) {
      errors.push(`audit_duplicate_step:${r.step}`);
    }
    seenSteps.add(r.step);
    if (m.scope === 'by-layer' && m.layer &&
        spec.layer !== m.layer) {
      errors.push(`audit_unknown_step:${r.step}`);
    }
    if (!AUDIT_VERDICTS.includes(r.verdict)) {
      errors.push(`audit_verdict_illegal:${r.verdict}`);
    } else if (r.verdict === 'pass') passFindings += 1;
    else if (r.verdict === 'fail') failFindings += 1;
    else pendingFindings += 1;
    if (!AUDIT_SEVERITIES.includes(r.severity)) {
      errors.push(`audit_severity_illegal:${r.severity}`);
    } else if (r.severity === 'major' ||
        r.severity === 'blocker') majorFindings += 1;
  }
  const expectedChecksum = sha(JSON.stringify(findings)).slice(0, 12);
  if (findings.length > 0 &&
      (!m.checksum || m.checksum !== expectedChecksum)) {
    errors.push('audit_checksum_mismatch');
  }
  if (m.tierClaim && typeof m.tierClaim === 'object') {
    const t = TIERS.find((x) => x.tier === m.tierClaim.tier);
    if (!t) errors.push(`tier_unknown:${m.tierClaim.tier}`);
    else {
      for (const k of ['capacity', 'devices', 'groups']) {
        if (k in m.tierClaim && m.tierClaim[k] !== t[k]) {
          errors.push(`tier_calibre_mismatch:${t.tier}.${k}` +
            `=${m.tierClaim[k]}!=${t[k]}`);
        }
      }
    }
  }
  const auditKey = JSON.stringify([m.auditor, m.scope,
    m.sourceImportRef, m.checksum ?? null]);
  let duplicates = 0;
  if (m.auditRef && m.auditRef in seen) {
    if (seen[m.auditRef] === auditKey) duplicates = 1;
    else errors.push('audit_ref_reused');
  }
  if (claims.closed === true) errors.push('closed_claim');
  if (claims.deleted === true) errors.push('deleted_claim');
  if (claims.appended === true) errors.push('appended_claim');
  if (claims.nextBatchUnlocked === true) {
    errors.push('next_batch_unlock_claim');
  }
  if (claims.charging === true) errors.push('charging_claim');
  if (claims.executable === true) errors.push('executable_claim');
  for (const k of Object.keys(claims)) {
    if (FORBIDDEN_KEYS.includes(k)) errors.push(`credential_key:${k}`);
    if (k === 'price' && claims.price !== null) errors.push('price_field');
  }
  const valid = errors.length === 0;
  const queued = valid && (m.night === true || m.offline === true)
    ? 1 : 0;
  const auditedRows = valid && !queued ? findings.length : 0;
  const conclusion = !valid || queued ? null
    : pendingFindings > 0 ? 'pending'
    : failFindings > 0 || majorFindings > 0 ? 'findings-open'
    : 'pass';
  return { valid, errors: [...new Set(errors)],
    findings: findings.length, auditedRows,
    passFindings: valid ? passFindings : 0,
    failFindings: valid ? failFindings : 0,
    pendingFindings: valid ? pendingFindings : 0,
    majorFindings: valid ? majorFindings : 0,
    conclusion, duplicates, queued, checksum: expectedChecksum,
    counted: 0, closed: 0, deleted: false, nextBatchUnlocked: 0,
    appended: 0, ackCreated: false, stateChanged: false,
    accepted: false, executable: false, price: null };
}

let cached = null;
export function buildReceiptAudit() {
  if (cached) return structuredClone(cached);
  const up = JSON.parse(readFileSync(new URL(
    'package-panel-receipt-import-precondition-status-' +
    '2026-12-23.json', dir), 'utf8'));
  const specs = auditSpecs();
  const base = { dispatchedSteps: RECEIPT_SPECS.map((s) => s.step),
    receipts: conf0.map(receiptOf), acks: conf0.map(ackOf),
    deliveries: del0.map(deliveryOf), returns: [],
    archives: chain(ret0) };
  const exp = receiptExportGate({ ...base,
    export: { exporter: 'liudi-s6', format: 'json', scope: 'detail',
      purpose: '验收对账', watermark: true,
      exportRef: 'SIM-EXPORT-1' } });
  const imp = receiptImportGate({
    package: { summary: exp.summary, rows: exp.rows },
    import: { importer: 'liudi-s6', format: 'json', scope: 'detail',
      purpose: '验收对账回包', importRef: 'SIM-IMPORT-1',
      sourceExportRef: 'SIM-EXPORT-1', checksum: exp.checksum,
      watermark: exp.watermark } });
  const allPass = specs.map((s) => ({ step: s.step,
    verdict: 'pass', severity: 'info' }));
  const withFail = allPass.map((r, i) => i < 3
    ? { ...r, verdict: 'fail', severity: 'major' } : r);
  const withPending = allPass.map((r, i) => i < 2
    ? { ...r, verdict: 'pending', severity: 'minor' } : r);
  const sample = allPass.slice(0, 10);
  const layer0 = specs[0].layer;
  const byLayer = allPass.filter((r, i) => specs[i].layer === layer0);
  const cks = (f) => sha(JSON.stringify(f)).slice(0, 12);
  const m = (over = {}) => ({ auditor: 'commander', scope: 'full',
    purpose: '验收审计', auditRef: 'SIM-AUDIT-1',
    sourceImportRef: 'SIM-IMPORT-1', checksum: cks(allPass),
    ...over });
  const sim = (id, input) => {
    const g = receiptAuditGate(input);
    return { id, simulatedOnly: true, valid: g.valid,
      errors: g.errors, findings: g.findings,
      auditedRows: g.auditedRows, passFindings: g.passFindings,
      failFindings: g.failFindings,
      pendingFindings: g.pendingFindings,
      majorFindings: g.majorFindings, conclusion: g.conclusion,
      duplicates: g.duplicates, queued: g.queued,
      counted: 0, closed: 0, deleted: false, nextBatchUnlocked: 0,
      ackCreated: false, stateChanged: false, accepted: false,
      executable: false, price: null };
  };
  const f0 = allPass[0];
  const scenarios = [
    sim('full-pass', { findings: allPass, audit: m() }),
    sim('full-findings-open', { findings: withFail,
      audit: m({ checksum: cks(withFail) }) }),
    sim('full-pending', { findings: withPending,
      audit: m({ checksum: cks(withPending) }) }),
    sim('sample-pass', { findings: sample,
      audit: m({ scope: 'sample', sampleOf: 36,
        checksum: cks(sample) }) }),
    sim('by-layer-pass', { findings: byLayer,
      audit: m({ scope: 'by-layer', layer: layer0,
        checksum: cks(byLayer) }) }),
    sim('by-state-pass', { findings: sample,
      audit: m({ scope: 'by-state', checksum: cks(sample) }) }),
    sim('james-summary-full', { findings: allPass,
      audit: m({ auditor: 'james' }) }),
    sim('duplicate-audit', { findings: allPass, audit: m(),
      seenAudits: { 'SIM-AUDIT-1': JSON.stringify(
        ['commander', 'full', 'SIM-IMPORT-1', cks(allPass)]) } }),
    sim('night-queued', { findings: allPass,
      audit: m({ night: true }) }),
    sim('offline-queued', { findings: allPass,
      audit: m({ offline: true }) }),
    sim('rate-boundary', { findings: allPass,
      audit: m({ auditCount: 10 }) }),
    sim('tier-claim-mid-ok', { findings: allPass, audit: m({
      tierClaim: { tier: 'mid', capacity: '1G', devices: 5,
        groups: 1 } }) }),
    sim('tier-claim-high-ok', { findings: allPass, audit: m({
      tierClaim: { tier: 'high', capacity: '10G', groups: 10 } }) }),
    sim('tier-claim-old-three-tier-blocked', { findings: allPass,
      audit: m({ tierClaim: { tier: 'mid', devices: 10 } }) }),
    sim('tier-claim-entry-capacity-blocked', { findings: allPass,
      audit: m({ tierClaim: { tier: 'entry', capacity: '1G' } }) }),
    sim('tier-unknown', { findings: allPass,
      audit: m({ tierClaim: { tier: 'vip' } }) }),
    sim('self-review-blocked', { findings: allPass,
      audit: m({ auditor: 'liudi-s6' }) }),
    sim('james-detail-blocked', { findings: sample,
      audit: m({ auditor: 'james', scope: 'sample',
        checksum: cks(sample) }) }),
    sim('public-blocked', { findings: allPass,
      audit: m({ auditor: 'public' }) }),
    sim('unknown-seat-blocked', { findings: allPass,
      audit: m({ auditor: 'x' }) }),
    sim('scope-illegal', { findings: allPass,
      audit: m({ scope: 'dump' }) }),
    sim('findings-empty', { findings: [],
      audit: m({ checksum: cks([]) }) }),
    sim('full-incomplete', { findings: sample,
      audit: m({ checksum: cks(sample) }) }),
    sim('finding-evidence-field-blocked',
      { findings: [{ ...f0, evidence: 'x' }, ...allPass.slice(1)],
        audit: m() }),
    sim('finding-credential-field-blocked',
      { findings: [{ ...f0, token: 'x' }, ...allPass.slice(1)],
        audit: m() }),
    sim('finding-missing-field',
      { findings: [Object.fromEntries(Object.entries(f0)
          .filter(([k]) => k !== 'severity')), ...allPass.slice(1)],
        audit: m() }),
    sim('unknown-step',
      { findings: [{ ...f0, step: 'no-such-step' },
          ...allPass.slice(1)], audit: m() }),
    sim('duplicate-step',
      { findings: [f0, ...allPass], audit: m() }),
    sim('verdict-illegal',
      { findings: [{ ...f0, verdict: 'whatever' },
          ...allPass.slice(1)], audit: m() }),
    sim('severity-illegal',
      { findings: [{ ...f0, severity: 'huge' },
          ...allPass.slice(1)], audit: m() }),
    sim('by-layer-wrong-layer',
      { findings: allPass, audit: m({ scope: 'by-layer',
          layer: layer0 }) }),
    sim('checksum-mismatch', { findings: allPass,
      audit: m({ checksum: 'deadbeef0000' }) }),
    sim('purpose-missing', { findings: allPass,
      audit: m({ purpose: '' }) }),
    sim('rate-over-cap', { findings: allPass,
      audit: m({ auditCount: 11 }) }),
    sim('audit-ref-reused', { findings: allPass,
      audit: m({ scope: 'sample', checksum: cks(allPass) }),
      seenAudits: { 'SIM-AUDIT-1': JSON.stringify(
        ['commander', 'full', 'SIM-IMPORT-1', cks(allPass)]) } }),
    sim('missing-field', { findings: allPass,
      audit: { scope: 'full', auditRef: 'SIM-AUDIT-1',
        purpose: 'x' } }),
    sim('extra-field', { findings: allPass,
      audit: { ...m(), evidence: 'x' } }),
    sim('credential-key', { findings: allPass, audit: m(),
      claims: { token: 'x' } }),
    sim('price-field', { findings: allPass, audit: m(),
      claims: { price: 1 } }),
    sim('closed-claim', { findings: allPass, audit: m(),
      claims: { closed: true } }),
    sim('deleted-claim', { findings: allPass, audit: m(),
      claims: { deleted: true } }),
    sim('appended-claim', { findings: allPass, audit: m(),
      claims: { appended: true } }),
    sim('next-batch-unlock-claim', { findings: allPass, audit: m(),
      claims: { nextBatchUnlocked: true } }),
    sim('charging-claim', { findings: allPass, audit: m(),
      claims: { charging: true } }),
  ];
  const checks = tierChecks();
  const pkg = {
    item: 'package-panel-receipt-audit-precondition',
    verdict: 'receipt-audit-precondition-awaiting-audits',
    appendReady: false, price: null, synthetic: true,
    applied: false, appendedToBody: false, panelLit: false,
    deployed: false, publicOpen: false, charging: false,
    registeredOnBus: false, executed: false, accepted: false,
    cardShown: false, announced: false, scriptWritten: false,
    registered: false, deleted: false,
    operator: 'liudi-s6', organ: 'membership+panel', ruling: null,
    upstream: { orders: up.totals.orders,
      expectedReceipts: up.totals.expectedReceipts,
      importFingerprint: up.fingerprint,
      simImportStaged: imp.stagedRows, simImportCounted: imp.counted },
    specs, tiers: TIERS, tierChecks: checks,
    auditFields: AUDIT_FIELDS, findingFields: FINDING_FIELDS,
    auditScopes: AUDIT_SCOPES, auditVerdicts: AUDIT_VERDICTS,
    auditSeverities: AUDIT_SEVERITIES,
    findingCap: AUDIT_FINDING_CAP, rateCap: AUDIT_RATE_CAP,
    gates: 12, scenarios,
    totals: { orders: up.totals.orders,
      expectedReceipts: up.totals.expectedReceipts,
      zeroExpectedOrders: up.totals.zeroExpectedOrders,
      auditFields: AUDIT_FIELDS.length,
      findingFields: FINDING_FIELDS.length,
      auditScopes: AUDIT_SCOPES.length,
      auditVerdicts: AUDIT_VERDICTS.length,
      auditSeverities: AUDIT_SEVERITIES.length,
      tiers: TIERS.length, tierChecks: checks.length,
      tierChecksFound: checks.filter((c) => c.found).length,
      gates: 12, priceReceiptOutsideChain: 1 },
    fingerprint: sha(specs.map((s) => s.fingerprint).join('|'))
      .slice(0, 12),
    trueRegistered: 0, trueDispatched: 0, receiptsOnFile: 0,
    delivered: 0, arrived: 0, confirmed: 0, returned: 0, archived: 0,
    queried: 0, exported: 0, imported: 0, staged: 0, audited: 0,
    findings: 0, counted: 0, queued: 0, waitingAck: 0, pending: 0,
    held: 0, closed: 0, nextBatchUnlocked: 0, readyCards: 0,
    blockedCards: 12, appendedDrafts: 0, litDrafts: 0,
    totalDrafts: 15,
    blockers: [
      { name: 'audit-calibre', ruler: 'commander',
        detail: '审计席分级/自审无效/范围四种/结论三档/限速10口径待裁' },
      { name: 'receipts-on-file-zero', ruler: 'commander',
        detail: '36封真回执在册0、真导入0、真审计0' },
      { name: 'price-and-collection', ruler: 'james',
        detail: 'price=null，价格1封 James 单独不挡追加不入全链' },
    ],
    pending_unique_total: null,
  };
  cached = pkg;
  return structuredClone(pkg);
}

export function validateReceiptAudit(s) {
  const errors = [];
  const bad = (cond, msg) => { if (!cond) errors.push(msg); };
  if (!s || typeof s !== 'object') return { ok: false, errors: ['bad_state'] };
  bad(s.price === null, 'price_not_null');
  for (const f of ['applied', 'appendedToBody', 'panelLit', 'deployed',
    'publicOpen', 'charging', 'registeredOnBus', 'executed', 'accepted',
    'appendReady', 'cardShown', 'announced', 'scriptWritten',
    'registered', 'deleted']) {
    bad(s[f] === false, `${f}_not_false`);
  }
  bad(s.operator === 'liudi-s6' && s.organ === 'membership+panel',
    'operator_organ');
  bad(s.totals?.orders === 78 && s.totals?.expectedReceipts === 36 &&
    s.totals?.zeroExpectedOrders === 42 &&
    s.totals?.auditFields === 11 && s.totals?.findingFields === 3 &&
    s.totals?.tiers === 4 &&
    s.totals?.tierChecksFound === s.totals?.tierChecks, 'totals');
  bad(s.specs?.length === 36 &&
    new Set(s.specs.map((x) => x.fingerprint)).size === 36, 'specs');
  bad(s.tiers?.[2]?.devices === 5 && s.tiers?.[2]?.capacity === '1G' &&
    s.tiers?.[3]?.groups === 10 && s.tiers?.[1]?.capacity === '300M',
    'tiers');
  bad(s.imported === 0 && s.audited === 0 && s.findings === 0 &&
    s.counted === 0 && s.closed === 0 && s.trueDispatched === 0 &&
    s.receiptsOnFile === 0, 'true_state');
  bad(s.appendedDrafts === 0 && s.litDrafts === 0 &&
    s.totalDrafts === 15, 'drafts');
  bad(s.pending_unique_total === null && s.ruling === null, 'nulls');
  return { ok: errors.length === 0, errors };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = process.argv[2];
  if (['--dispatch', '--register', '--append', '--close', '--export',
    '--import', '--audit', '--delete'].includes(arg)) {
    console.error('拒绝：只读本地前置闸，不派发不登记不追加不导出不导入不审计不删除不销账');
    process.exit(2);
  }
  const pkg = buildReceiptAudit();
  if (arg === '--write') {
    writeFileSync(new URL(
      'package-panel-receipt-audit-precondition-status-' +
      '2026-12-23.json', dir), JSON.stringify(pkg, null, 2));
  }
  console.log(JSON.stringify({ verdict: pkg.verdict, totals: pkg.totals,
    fingerprint: pkg.fingerprint, audited: pkg.audited,
    counted: pkg.counted, closed: pkg.closed, price: pkg.price,
    scenarios: pkg.scenarios.map((s) => [s.id, s.valid,
      s.auditedRows, s.conclusion, s.failFindings,
      s.pendingFindings, s.queued, s.errors]) }, null, 2));
}
