// 套餐回执留存前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入——回执审计 auditSpecs/receiptAuditGate/
//        TIERS/tierChecks（36封/78单/零预期42）；归档
//        RETENTION_DAYS=2555天提案/双批删除/永不删原件；
//        四档正本 PACKAGE_FOUR_TIERS.md 经 tierChecks 回读
//        核对（CMD20261223061，旧三档作废）；留存扫描仅
//        SIM-ONLY（真派发0真归档0真留存扫描0真删除0）；
//        price=null；不复制计入/归档/审计判定不改上游本体，
//        留存只判到期/冻结/删除资格不真删不销账不解锁
//  输出：留存规格36封（脚本登记12+句式登记12+裁定7+点亮5，
//        裁席全commander，价格1封 James 全链外单独）；留存
//        11字段、处置3种(retain/eligible-delete-review/held)、
//        冻结因4种(audit-findings-open/audit-pending/
//        legal-hold/pending-unreturned)；扫描席分级提案：
//        登记席 liudi-s6 可扫描、指挥官可复核、James只汇总、
//        公开/未知挡；未到期一律retain、到期+审计pass+无冻结
//        才eligible（只进删除复核队列不真删）、到期但冻结
//        held、删除须指挥官+James双批且原件永不删、提前删除
//        宣称整拒、用途必填、单次扫描上限36、限速10次提案、
//        夜里/离线挂队、retentionRef异参复用挡重复幂等；
//        四档口径核对同审计包，旧三档宣称整拒；留存闸
//        receiptRetentionGate() 十二闸提案；判定
//        receipt-retention-precondition-awaiting-retention-scans
//  字段：specs[]；tiers[]；tierChecks[]；scenarios[]；totals；
//        trueDispatched=0；archived=0；retentionScanned=0；
//        eligible=0；held=0；deleted=false；counted=0；closed=0；
//        nextBatchUnlocked=0；appendedDrafts=0/15；
//        litDrafts=0/15；pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted=false
//  错误态：retention_missing_field:*/scanner_blocked:*/
//        retention_detail_blocked:*/retention_rows_empty/
//        retention_row_field_blocked:*/
//        retention_row_missing_field:*/retention_unknown_step:*/
//        retention_duplicate_step:*/retention_age_illegal:*/
//        retention_category_illegal:*/
//        retention_audit_conclusion_illegal:*/
//        retention_purpose_missing/retention_rows_over_cap/
//        retention_rate_over_cap/retention_ref_reused/
//        retention_extra_field:*/tier_unknown:*/
//        tier_calibre_mismatch:*/early_delete_claim/
//        deleted_claim/closed_claim/appended_claim/
//        next_batch_unlock_claim/charging_claim/
//        executable_claim/credential_key:*/price_field
//  验收数：verify-package-panel-receipt-retention-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不放行不派发不预告不弹卡
//       不追加本体不点亮不部署不公开不收费不删除不自销账；
//       留存齐≠已归档≠已计入≠已追加≠已点亮≠已销账≠
//       下批解锁≠已删除≠可收费；eligible只进删除复核、
//       真删除另走双批；留存期/冻结因/双批口径待指挥官裁；
//       价格1封 James 单独，price=null，军师API不外卖。
// 真缺口：归档只判终局留存类别/保留期2555天/哈希链、审计只判
// 发现——留存执行面无一处实算：到期怎样扫描判定、未到期能不能
// 提前删、到期但审计findings-open/pending或legal-hold或
// pending未回送冻结怎样挡删除资格、eligible是否等于已删除、
// 谁能扫描vs只汇总、删除双批与原件永不删怎样钉、重复扫描幂等、
// 夜里离线挂队、带档位口径时按四档正本核对；同名件施工前文件0、
// 开关账「套餐回执留存」命中0。本包真调用上游
// receiptAuditGate 产 SIM 审计基座、auditSpecs 逐封对版，
// 不复制判定、不改上游本体。
import { writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { auditSpecs, receiptAuditGate, TIERS, tierChecks }
  from './package-panel-receipt-audit-precondition-core.mjs';
import { RETENTION_DAYS }
  from './package-panel-receipt-archive-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey',
  'api_key', 'credential', 'privateKey', 'accessKey'];
export const RETENTION_FIELDS = ['scanner', 'purpose',
  'retentionRef', 'scanCount', 'night', 'offline',
  'sourceAuditRef', 'retentionDays', 'dualApprovalForDelete',
  'originalNeverDeleted', 'scope'];
export const RETENTION_DISPOSITIONS = ['retain',
  'eligible-delete-review', 'held'];
export const RETENTION_HOLD_REASONS = ['audit-findings-open',
  'audit-pending', 'legal-hold', 'pending-unreturned'];
export const RETENTION_ROW_FIELDS = ['step', 'ageDays',
  'category', 'auditConclusion', 'legalHold',
  'pendingUnreturned'];
export const RETENTION_CATEGORIES = ['counted-final',
  'returned-history'];
export const RETENTION_ROW_CAP = 36; // 提案:单次扫描上限36
export const RETENTION_RATE_CAP = 10; // 提案:同席限速10次
export { TIERS, tierChecks, RETENTION_DAYS };

export function retentionSpecs() {
  return auditSpecs().map((s) => ({ seq: s.seq, step: s.step,
    kind: s.kind, layer: s.layer, ruler: s.ruler,
    channel: s.channel, auditFingerprint: s.fingerprint,
    retentionDays: RETENTION_DAYS,
    fingerprint: sha([s.step, s.fingerprint, 'liudi-s6',
      'retention', RETENTION_DAYS].join('|')).slice(0, 12) }));
}

// 留存闸（十二闸提案）：字段/扫描席/明细分级/行白名单/逐行步
// 对版/年龄类别审计结论合法/到期判定/冻结判定/双批与原件钉/
// 用途行上限限速/retentionRef/四档口径/宣称在本层判；
// eligible只进删除复核不真删，未到期提前删宣称整拒。
export function receiptRetentionGate(rawInput = {}) {
  const input = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const claims = input.claims && typeof input.claims === 'object'
    ? input.claims : {};
  const m = input.retention && typeof input.retention === 'object'
    ? input.retention : {};
  const seen = input.seenScans && typeof input.seenScans === 'object'
    ? input.seenScans : {};
  const errors = [];
  for (const f of ['scanner', 'retentionRef', 'sourceAuditRef']) {
    if (!(f in m) || m[f] === null || m[f] === '') {
      errors.push(`retention_missing_field:${f}`);
    }
  }
  for (const k of Object.keys(m)) {
    if (![...RETENTION_FIELDS, 'tierClaim'].includes(k)) {
      errors.push(`retention_extra_field:${k}`);
    }
  }
  if (m.scanner && !['liudi-s6', 'commander', 'james']
      .includes(m.scanner)) {
    errors.push(`scanner_blocked:${m.scanner}`);
  }
  if (m.scanner === 'james' && m.scope && m.scope !== 'summary') {
    errors.push(`retention_detail_blocked:${m.scope}`);
  }
  if (!m.purpose) errors.push('retention_purpose_missing');
  if (m.retentionDays !== undefined &&
      m.retentionDays !== RETENTION_DAYS) {
    errors.push(`retention_age_illegal:retentionDays=${m.retentionDays}`);
  }
  if (m.dualApprovalForDelete !== undefined &&
      m.dualApprovalForDelete !== true) {
    errors.push('retention_age_illegal:dualApprovalForDelete');
  }
  if (m.originalNeverDeleted !== undefined &&
      m.originalNeverDeleted !== true) {
    errors.push('retention_age_illegal:originalNeverDeleted');
  }
  if (typeof m.scanCount === 'number' &&
      m.scanCount > RETENTION_RATE_CAP) {
    errors.push('retention_rate_over_cap');
  }
  const rows = Array.isArray(input.rows) ? input.rows : [];
  if (rows.length === 0) errors.push('retention_rows_empty');
  if (rows.length > RETENTION_ROW_CAP) {
    errors.push('retention_rows_over_cap');
  }
  const specs = retentionSpecs();
  const byStep = new Map(specs.map((s) => [s.step, s]));
  const seenSteps = new Set();
  let retain = 0; let eligible = 0; let held = 0;
  const holdReasons = {};
  for (const r of rows) {
    if (!r || typeof r !== 'object') {
      errors.push('retention_row_missing_field:step'); continue;
    }
    for (const k of Object.keys(r)) {
      if (!RETENTION_ROW_FIELDS.includes(k)) {
        errors.push(`retention_row_field_blocked:${k}`);
      }
      if (FORBIDDEN_KEYS.includes(k)) {
        errors.push(`credential_key:${k}`);
      }
    }
    for (const f of RETENTION_ROW_FIELDS) {
      if (!(f in r)) errors.push(`retention_row_missing_field:${f}`);
    }
    if (!byStep.has(r.step)) {
      errors.push(`retention_unknown_step:${r.step}`); continue;
    }
    if (seenSteps.has(r.step)) {
      errors.push(`retention_duplicate_step:${r.step}`);
    }
    seenSteps.add(r.step);
    if (typeof r.ageDays !== 'number' || r.ageDays < 0 ||
        !Number.isInteger(r.ageDays)) {
      errors.push(`retention_age_illegal:${r.step}`); continue;
    }
    if (!RETENTION_CATEGORIES.includes(r.category)) {
      errors.push(`retention_category_illegal:${r.category}`);
      continue;
    }
    if (!['pass', 'findings-open', 'pending', null]
        .includes(r.auditConclusion)) {
      errors.push('retention_audit_conclusion_illegal:' +
        `${r.auditConclusion}`);
      continue;
    }
    const expired = r.ageDays >= RETENTION_DAYS;
    const reasons = [];
    if (r.auditConclusion === 'findings-open') {
      reasons.push('audit-findings-open');
    }
    if (r.auditConclusion === 'pending' ||
        r.auditConclusion === null) reasons.push('audit-pending');
    if (r.legalHold === true) reasons.push('legal-hold');
    if (r.category === 'returned-history' && r.pendingUnreturned) {
      reasons.push('pending-unreturned');
    }
    if (!expired) retain += 1;
    else if (reasons.length > 0) {
      held += 1;
      for (const x of reasons) holdReasons[x] = (holdReasons[x] || 0) + 1;
    } else eligible += 1;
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
  const scanKey = JSON.stringify([m.scanner, m.sourceAuditRef,
    rows.length, retain, eligible, held]);
  let duplicates = 0;
  if (m.retentionRef && m.retentionRef in seen) {
    if (seen[m.retentionRef] === scanKey) duplicates = 1;
    else errors.push('retention_ref_reused');
  }
  if (claims.earlyDelete === true) errors.push('early_delete_claim');
  if (claims.deleted === true) errors.push('deleted_claim');
  if (claims.closed === true) errors.push('closed_claim');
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
  const scanned = valid && !queued ? rows.length : 0;
  return { valid, errors: [...new Set(errors)], rows: rows.length,
    scanned, retain: valid && !queued ? retain : 0,
    eligible: valid && !queued ? eligible : 0,
    held: valid && !queued ? held : 0,
    holdReasons: valid && !queued ? holdReasons : {},
    duplicates, queued, retentionDays: RETENTION_DAYS,
    counted: 0, closed: 0, deleted: false, nextBatchUnlocked: 0,
    appended: 0, ackCreated: false, stateChanged: false,
    accepted: false, executable: false, price: null };
}

let cached = null;
export function buildReceiptRetention() {
  if (cached) return structuredClone(cached);
  const up = JSON.parse(readFileSync(new URL(
    'package-panel-receipt-audit-precondition-status-' +
    '2026-12-23.json', dir), 'utf8'));
  const specs = retentionSpecs();
  const allPass = specs.map((s) => ({ step: s.step,
    verdict: 'pass', severity: 'info' }));
  const cks = sha(JSON.stringify(allPass)).slice(0, 12);
  const aud = receiptAuditGate({ findings: allPass,
    audit: { auditor: 'commander', scope: 'full',
      purpose: '验收审计', auditRef: 'SIM-AUDIT-1',
      sourceImportRef: 'SIM-IMPORT-1', checksum: cks } });
  const row = (s, over = {}) => ({ step: s.step, ageDays: 0,
    category: 'counted-final', auditConclusion: 'pass',
    legalHold: false, pendingUnreturned: false, ...over });
  const fresh = specs.map((s) => row(s));
  const expiredAll = specs.map((s) => row(s,
    { ageDays: RETENTION_DAYS }));
  const boundary = specs.map((s) => row(s,
    { ageDays: RETENTION_DAYS - 1 }));
  const mixed = specs.map((s, i) => i < 10
    ? row(s, { ageDays: RETENTION_DAYS + 30 })
    : i < 13 ? row(s, { ageDays: RETENTION_DAYS,
        auditConclusion: 'findings-open' })
    : i < 15 ? row(s, { ageDays: RETENTION_DAYS,
        auditConclusion: 'pending' })
    : i < 16 ? row(s, { ageDays: RETENTION_DAYS, legalHold: true })
    : row(s));
  const m = (over = {}) => ({ scanner: 'liudi-s6',
    purpose: '留存到期扫描', retentionRef: 'SIM-RETENTION-1',
    sourceAuditRef: 'SIM-AUDIT-1',
    retentionDays: RETENTION_DAYS, dualApprovalForDelete: true,
    originalNeverDeleted: true, scope: 'detail', ...over });
  const sim = (id, input) => {
    const g = receiptRetentionGate(input);
    return { id, simulatedOnly: true, valid: g.valid,
      errors: g.errors, rows: g.rows, scanned: g.scanned,
      retain: g.retain, eligible: g.eligible, held: g.held,
      holdReasons: g.holdReasons, duplicates: g.duplicates,
      queued: g.queued, counted: 0, closed: 0, deleted: false,
      nextBatchUnlocked: 0, ackCreated: false, stateChanged: false,
      accepted: false, executable: false, price: null };
  };
  const r0 = fresh[0];
  const scenarios = [
    sim('fresh-all-retain', { rows: fresh, retention: m() }),
    sim('expired-all-eligible', { rows: expiredAll, retention: m() }),
    sim('boundary-not-expired', { rows: boundary, retention: m() }),
    sim('mixed-dispositions', { rows: mixed, retention: m() }),
    sim('commander-rescan', { rows: fresh,
      retention: m({ scanner: 'commander' }) }),
    sim('james-summary', { rows: fresh,
      retention: m({ scanner: 'james', scope: 'summary' }) }),
    sim('duplicate-scan', { rows: fresh, retention: m(),
      seenScans: { 'SIM-RETENTION-1': JSON.stringify(
        ['liudi-s6', 'SIM-AUDIT-1', 36, 36, 0, 0]) } }),
    sim('night-queued', { rows: expiredAll,
      retention: m({ night: true }) }),
    sim('offline-queued', { rows: expiredAll,
      retention: m({ offline: true }) }),
    sim('rate-boundary', { rows: fresh,
      retention: m({ scanCount: 10 }) }),
    sim('tier-claim-mid-ok', { rows: fresh, retention: m({
      tierClaim: { tier: 'mid', capacity: '1G', devices: 5,
        groups: 1 } }) }),
    sim('tier-claim-high-ok', { rows: fresh, retention: m({
      tierClaim: { tier: 'high', capacity: '10G', groups: 10 } }) }),
    sim('tier-claim-old-three-tier-blocked', { rows: fresh,
      retention: m({ tierClaim: { tier: 'mid', devices: 10 } }) }),
    sim('tier-claim-entry-capacity-blocked', { rows: fresh,
      retention: m({ tierClaim: { tier: 'entry', capacity: '1G' } }) }),
    sim('tier-unknown', { rows: fresh,
      retention: m({ tierClaim: { tier: 'vip' } }) }),
    sim('james-detail-blocked', { rows: fresh,
      retention: m({ scanner: 'james', scope: 'detail' }) }),
    sim('public-blocked', { rows: fresh,
      retention: m({ scanner: 'public' }) }),
    sim('unknown-seat-blocked', { rows: fresh,
      retention: m({ scanner: 'x' }) }),
    sim('rows-empty', { rows: [], retention: m() }),
    sim('row-evidence-field-blocked',
      { rows: [{ ...r0, evidence: 'x' }, ...fresh.slice(1)],
        retention: m() }),
    sim('row-credential-field-blocked',
      { rows: [{ ...r0, token: 'x' }, ...fresh.slice(1)],
        retention: m() }),
    sim('row-missing-field',
      { rows: [Object.fromEntries(Object.entries(r0)
          .filter(([k]) => k !== 'ageDays')), ...fresh.slice(1)],
        retention: m() }),
    sim('unknown-step',
      { rows: [{ ...r0, step: 'no-such-step' }, ...fresh.slice(1)],
        retention: m() }),
    sim('duplicate-step', { rows: [r0, ...fresh], retention: m() }),
    sim('age-illegal',
      { rows: [{ ...r0, ageDays: -1 }, ...fresh.slice(1)],
        retention: m() }),
    sim('category-illegal',
      { rows: [{ ...r0, category: 'whatever' }, ...fresh.slice(1)],
        retention: m() }),
    sim('audit-conclusion-illegal',
      { rows: [{ ...r0, auditConclusion: 'whatever' },
          ...fresh.slice(1)], retention: m() }),
    sim('retention-days-drift', { rows: fresh,
      retention: m({ retentionDays: 365 }) }),
    sim('dual-approval-missing', { rows: fresh,
      retention: m({ dualApprovalForDelete: false }) }),
    sim('original-delete-allowed-blocked', { rows: fresh,
      retention: m({ originalNeverDeleted: false }) }),
    sim('purpose-missing', { rows: fresh,
      retention: m({ purpose: '' }) }),
    sim('rate-over-cap', { rows: fresh,
      retention: m({ scanCount: 11 }) }),
    sim('retention-ref-reused', { rows: expiredAll, retention: m(),
      seenScans: { 'SIM-RETENTION-1': JSON.stringify(
        ['liudi-s6', 'SIM-AUDIT-1', 36, 36, 0, 0]) } }),
    sim('missing-field', { rows: fresh,
      retention: { purpose: 'x', retentionRef: 'SIM-RETENTION-1' } }),
    sim('extra-field', { rows: fresh,
      retention: { ...m(), evidence: 'x' } }),
    sim('credential-key', { rows: fresh, retention: m(),
      claims: { token: 'x' } }),
    sim('price-field', { rows: fresh, retention: m(),
      claims: { price: 1 } }),
    sim('early-delete-claim', { rows: fresh, retention: m(),
      claims: { earlyDelete: true } }),
    sim('deleted-claim', { rows: expiredAll, retention: m(),
      claims: { deleted: true } }),
    sim('closed-claim', { rows: fresh, retention: m(),
      claims: { closed: true } }),
    sim('appended-claim', { rows: fresh, retention: m(),
      claims: { appended: true } }),
    sim('next-batch-unlock-claim', { rows: fresh, retention: m(),
      claims: { nextBatchUnlocked: true } }),
    sim('charging-claim', { rows: fresh, retention: m(),
      claims: { charging: true } }),
  ];
  const checks = tierChecks();
  const pkg = {
    item: 'package-panel-receipt-retention-precondition',
    verdict: 'receipt-retention-precondition-awaiting-retention-scans',
    appendReady: false, price: null, synthetic: true,
    applied: false, appendedToBody: false, panelLit: false,
    deployed: false, publicOpen: false, charging: false,
    registeredOnBus: false, executed: false, accepted: false,
    cardShown: false, announced: false, scriptWritten: false,
    registered: false, deleted: false,
    operator: 'liudi-s6', organ: 'membership+panel', ruling: null,
    upstream: { orders: up.totals.orders,
      expectedReceipts: up.totals.expectedReceipts,
      auditFingerprint: up.fingerprint,
      simAuditConclusion: aud.conclusion,
      simAuditCounted: aud.counted },
    specs, tiers: TIERS, tierChecks: checks,
    retentionFields: RETENTION_FIELDS,
    rowFields: RETENTION_ROW_FIELDS,
    dispositions: RETENTION_DISPOSITIONS,
    holdReasons: RETENTION_HOLD_REASONS,
    categories: RETENTION_CATEGORIES,
    retentionDays: RETENTION_DAYS,
    rowCap: RETENTION_ROW_CAP, rateCap: RETENTION_RATE_CAP,
    gates: 12, scenarios,
    totals: { orders: up.totals.orders,
      expectedReceipts: up.totals.expectedReceipts,
      zeroExpectedOrders: up.totals.zeroExpectedOrders,
      retentionFields: RETENTION_FIELDS.length,
      rowFields: RETENTION_ROW_FIELDS.length,
      dispositions: RETENTION_DISPOSITIONS.length,
      holdReasons: RETENTION_HOLD_REASONS.length,
      categories: RETENTION_CATEGORIES.length,
      retentionDays: RETENTION_DAYS,
      tiers: TIERS.length, tierChecks: checks.length,
      tierChecksFound: checks.filter((c) => c.found).length,
      gates: 12, priceReceiptOutsideChain: 1 },
    fingerprint: sha(specs.map((s) => s.fingerprint).join('|'))
      .slice(0, 12),
    trueRegistered: 0, trueDispatched: 0, receiptsOnFile: 0,
    delivered: 0, arrived: 0, confirmed: 0, returned: 0, archived: 0,
    queried: 0, exported: 0, imported: 0, audited: 0,
    retentionScanned: 0, eligible: 0, held: 0, counted: 0,
    queued: 0, waitingAck: 0, pending: 0, closed: 0,
    nextBatchUnlocked: 0, readyCards: 0, blockedCards: 12,
    appendedDrafts: 0, litDrafts: 0, totalDrafts: 15,
    blockers: [
      { name: 'retention-calibre', ruler: 'commander',
        detail: '留存期2555天/冻结因四种/eligible只进复核/双批口径待裁' },
      { name: 'receipts-on-file-zero', ruler: 'commander',
        detail: '36封真回执在册0、真归档0、真留存扫描0、真删除0' },
      { name: 'price-and-collection', ruler: 'james',
        detail: 'price=null，价格1封 James 单独不挡追加不入全链' },
    ],
    pending_unique_total: null,
  };
  cached = pkg;
  return structuredClone(pkg);
}

export function validateReceiptRetention(s) {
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
    s.totals?.retentionFields === 11 && s.totals?.rowFields === 6 &&
    s.totals?.retentionDays === RETENTION_DAYS &&
    s.totals?.tiers === 4 &&
    s.totals?.tierChecksFound === s.totals?.tierChecks, 'totals');
  bad(s.specs?.length === 36 &&
    new Set(s.specs.map((x) => x.fingerprint)).size === 36, 'specs');
  bad(s.tiers?.[2]?.devices === 5 && s.tiers?.[2]?.capacity === '1G' &&
    s.tiers?.[3]?.groups === 10 && s.tiers?.[1]?.capacity === '300M',
    'tiers');
  bad(s.archived === 0 && s.retentionScanned === 0 &&
    s.eligible === 0 && s.held === 0 && s.counted === 0 &&
    s.closed === 0 && s.trueDispatched === 0 &&
    s.receiptsOnFile === 0, 'true_state');
  bad(s.appendedDrafts === 0 && s.litDrafts === 0 &&
    s.totalDrafts === 15, 'drafts');
  bad(s.pending_unique_total === null && s.ruling === null, 'nulls');
  return { ok: errors.length === 0, errors };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = process.argv[2];
  if (['--dispatch', '--register', '--append', '--close', '--export',
    '--import', '--audit', '--retain', '--delete'].includes(arg)) {
    console.error('拒绝：只读本地前置闸，不派发不登记不追加不审计不留存扫描不删除不销账');
    process.exit(2);
  }
  const pkg = buildReceiptRetention();
  if (arg === '--write') {
    writeFileSync(new URL(
      'package-panel-receipt-retention-precondition-status-' +
      '2026-12-23.json', dir), JSON.stringify(pkg, null, 2));
  }
  console.log(JSON.stringify({ verdict: pkg.verdict, totals: pkg.totals,
    fingerprint: pkg.fingerprint,
    retentionScanned: pkg.retentionScanned,
    counted: pkg.counted, closed: pkg.closed, price: pkg.price,
    scenarios: pkg.scenarios.map((s) => [s.id, s.valid, s.scanned,
      s.retain, s.eligible, s.held, s.queued, s.errors]) }, null, 2));
}
