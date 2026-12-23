// 套餐回执导入前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入——回执导出 exportSpecs/receiptExportGate/
//        TIERS/tierChecks/RESULT_FIELDS（36封/78单/零预期42）；
//        四档正本 PACKAGE_FOUR_TIERS.md 经上游 tierChecks 回读
//        核对（CMD20261223061，旧三档作废）；导入包仅 SIM-ONLY
//        （真派发0真导出0真导入0）；price=null；不复制计入/状态
//        判定不改上游本体，导入只暂存校验不落真账不覆盖
//  输出：导入规格36封（脚本登记12+句式登记12+裁定7+点亮5，
//        裁席全commander，价格1封 James 全链外单独）；导入
//        11字段、格式3种(json/csv/md)、范围2种(detail/summary)、
//        行字段白名单=导出结果6字段；导入席分级提案：登记席
//        liudi-s6/指挥官可导明细、James只汇总、公开/未知挡；
//        校验和重算对版、水印须带导出席与exportRef、逐行指纹
//        对 exportSpecs.queryFingerprint、未知步/重复步/状态
//        非法整拒、与现册冲突只报冲突不覆盖、用途必填、行
//        上限36、限速10次提案、夜里/离线挂队不导入、
//        importRef异参复用挡重复幂等；四档口径核对：免费4M/
//        入门300M自选1源互联2台/中级1G互联5台1群/高级10G
//        互联多台10群，档位宣称与正本不符（旧三档中档互联
//        10台）整拒；导入闸 receiptImportGate() 十二闸提案；
//        判定 receipt-import-precondition-awaiting-imports
//  字段：specs[]；tiers[]；tierChecks[]；scenarios[]；totals；
//        trueDispatched=0；exported=0；imported=0；staged=0；
//        counted=0；closed=0；deleted=false；nextBatchUnlocked=0；
//        appendedDrafts=0/15；litDrafts=0/15；
//        pending_unique_total=null；price=null；applied/
//        appendedToBody/panelLit/deployed/publicOpen/charging/
//        accepted=false
//  错误态：import_missing_field:*/importer_blocked:*/
//        import_format_illegal:*/import_scope_illegal:*/
//        import_detail_blocked:*/import_rows_empty/
//        import_row_field_blocked:*/import_row_missing_field:*/
//        import_unknown_step:*/import_duplicate_step:*/
//        import_fingerprint_mismatch:*/import_state_illegal:*/
//        import_ruler_mismatch:*/import_checksum_mismatch/
//        import_watermark_missing/import_watermark_mismatch/
//        import_purpose_missing/import_rows_over_cap/
//        import_rate_over_cap/import_ref_reused/
//        import_extra_field:*/tier_unknown:*/
//        tier_calibre_mismatch:*/closed_claim/deleted_claim/
//        appended_claim/next_batch_unlock_claim/charging_claim/
//        executable_claim/credential_key:*/price_field
//  验收数：verify-package-panel-receipt-import-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不放行不派发不预告不弹卡
//       不追加本体不点亮不部署不公开不收费不删除不自销账；
//       导入齐≠已确认≠已计入≠已归档≠已追加≠已点亮≠
//       已销账≠下批解锁≠可收费；导入只暂存校验、冲突不覆盖
//       现册；导入席分级/校验和/水印/行上限/限速口径待指挥官
//       裁；价格1封 James 单独，price=null，军师API不外卖。
// 真缺口：导出只判谁能出包/格式/水印/校验和随包——导入回包面
// 无一处实算：谁能导回明细vs只汇总、包校验和重算对不对版、
// 水印是不是原导出席的、逐行字段白名单防证据与凭证随包入、
// 逐行指纹与规格对不对版、未知步/重复步/状态非法怎样整拒、
// 与现册状态冲突时覆不覆盖、重复导入幂等、夜里离线挂队、
// 导入包带套餐档位口径时怎样按四档正本核对防旧三档口径混入；
// 同名件施工前文件0、开关账「套餐回执导入」命中0。本包真调用
// 上游 receiptExportGate 产 SIM 导出包作导入基座、exportSpecs
// 逐行对版，不复制判定、不改上游本体。
import { writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { exportSpecs, receiptExportGate, TIERS, tierChecks,
  RESULT_FIELDS }
  from './package-panel-receipt-export-precondition-core.mjs';
import { QUERY_STATES }
  from './package-panel-receipt-query-precondition-core.mjs';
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
export const IMPORT_FIELDS = ['importer', 'format', 'scope',
  'purpose', 'importRef', 'importCount', 'night', 'offline',
  'sourceExportRef', 'checksum', 'watermark'];
export const IMPORT_FORMATS = ['json', 'csv', 'md'];
export const IMPORT_SCOPES = ['detail', 'summary'];
export const IMPORT_ROW_CAP = 36; // 提案:单包行上限36(全链)
export const IMPORT_RATE_CAP = 10; // 提案:同席限速10次
export { TIERS, tierChecks, RESULT_FIELDS, QUERY_STATES };

const ret0 = returnSpecs(); const del0 = deliverySpecs();
const conf0 = confirmationSpecs(); const arr0 = arrivalSpecs();
archiveSpecs();

export function importSpecs() {
  return exportSpecs().map((s) => ({ seq: s.seq, step: s.step,
    kind: s.kind, layer: s.layer, ruler: s.ruler,
    channel: s.channel, exportFingerprint: s.fingerprint,
    queryFingerprint: s.queryFingerprint,
    fingerprint: sha([s.step, s.fingerprint, 'liudi-s6',
      'import'].join('|')).slice(0, 12) }));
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

// 导入闸（十二闸提案）：字段/导入席/格式/范围/明细分级/行字段
// 白名单/逐行指纹对版/状态合法/校验和重算/水印/用途行上限
// 限速/importRef/四档口径/宣称在本层判；导入只暂存校验，
// 与现册冲突只报数不覆盖、不改状态不产生ack不计入。
export function receiptImportGate(rawInput = {}) {
  const input = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const claims = input.claims && typeof input.claims === 'object'
    ? input.claims : {};
  const m = input.import && typeof input.import === 'object'
    ? input.import : {};
  const pkg = input.package && typeof input.package === 'object'
    ? input.package : {};
  const seen = input.seenImports && typeof input.seenImports === 'object'
    ? input.seenImports : {};
  const current = input.currentStates &&
    typeof input.currentStates === 'object' ? input.currentStates : {};
  const errors = [];
  for (const f of ['importer', 'format', 'scope', 'importRef',
    'sourceExportRef']) {
    if (!(f in m) || m[f] === null || m[f] === '') {
      errors.push(`import_missing_field:${f}`);
    }
  }
  for (const k of Object.keys(m)) {
    if (![...IMPORT_FIELDS, 'tierClaim'].includes(k)) {
      errors.push(`import_extra_field:${k}`);
    }
  }
  const detailSeats = ['liudi-s6', 'commander'];
  if (m.importer && !detailSeats.includes(m.importer) &&
      m.importer !== 'james') {
    errors.push(`importer_blocked:${m.importer}`);
  }
  if (m.format && !IMPORT_FORMATS.includes(m.format)) {
    errors.push(`import_format_illegal:${m.format}`);
  }
  if (m.scope && !IMPORT_SCOPES.includes(m.scope)) {
    errors.push(`import_scope_illegal:${m.scope}`);
  }
  if (m.importer === 'james' && m.scope && m.scope !== 'summary') {
    errors.push(`import_detail_blocked:${m.scope}`);
  }
  if (!m.purpose) errors.push('import_purpose_missing');
  if (typeof m.importCount === 'number' &&
      m.importCount > IMPORT_RATE_CAP) {
    errors.push('import_rate_over_cap');
  }
  const rows = Array.isArray(pkg.rows) ? pkg.rows : [];
  if (m.scope === 'detail' && rows.length === 0) {
    errors.push('import_rows_empty');
  }
  if (rows.length > IMPORT_ROW_CAP) errors.push('import_rows_over_cap');
  const specs = importSpecs();
  const byStep = new Map(specs.map((s) => [s.step, s]));
  const seenSteps = new Set();
  let matched = 0; let conflicts = 0;
  for (const r of rows) {
    if (!r || typeof r !== 'object') {
      errors.push('import_row_missing_field:step'); continue;
    }
    for (const k of Object.keys(r)) {
      if (!RESULT_FIELDS.includes(k)) {
        errors.push(`import_row_field_blocked:${k}`);
      }
      if (FORBIDDEN_KEYS.includes(k)) {
        errors.push(`credential_key:${k}`);
      }
    }
    for (const f of RESULT_FIELDS) {
      if (!(f in r)) errors.push(`import_row_missing_field:${f}`);
    }
    const spec = byStep.get(r.step);
    if (!spec) { errors.push(`import_unknown_step:${r.step}`); continue; }
    if (seenSteps.has(r.step)) {
      errors.push(`import_duplicate_step:${r.step}`);
    }
    seenSteps.add(r.step);
    if (r.fingerprint !== spec.queryFingerprint) {
      errors.push(`import_fingerprint_mismatch:${r.step}`);
    } else matched += 1;
    if (r.kind !== spec.kind || r.layer !== spec.layer) {
      errors.push(`import_fingerprint_mismatch:${r.step}`);
    }
    if (r.ruler !== spec.ruler) {
      errors.push(`import_ruler_mismatch:${r.step}`);
    }
    if (!QUERY_STATES.includes(r.state)) {
      errors.push(`import_state_illegal:${r.state}`);
    }
    if (r.step in current && current[r.step] !== r.state) {
      conflicts += 1; // 只报冲突不覆盖现册
    }
  }
  // 校验和重算（与导出闸同式 sha([summary,rows]) 前12）
  const expectedChecksum = sha(JSON.stringify(
    [pkg.summary ?? null, rows])).slice(0, 12);
  if (m.scope === 'detail' || pkg.summary) {
    if (!m.checksum || m.checksum !== expectedChecksum) {
      errors.push('import_checksum_mismatch');
    }
  }
  if (!m.watermark) errors.push('import_watermark_missing');
  else if (m.sourceExportRef &&
      !String(m.watermark).endsWith(`-${m.sourceExportRef}`)) {
    errors.push('import_watermark_mismatch');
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
  const importKey = JSON.stringify([m.importer, m.format, m.scope,
    m.sourceExportRef, m.checksum ?? null]);
  let duplicates = 0;
  if (m.importRef && m.importRef in seen) {
    if (seen[m.importRef] === importKey) duplicates = 1;
    else errors.push('import_ref_reused');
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
  const stagedRows = valid && !queued && m.scope === 'detail'
    ? rows.length : 0;
  return { valid, errors: [...new Set(errors)], rows: rows.length,
    matchedRows: valid ? matched : 0, stagedRows, conflicts,
    duplicates, queued, checksum: expectedChecksum,
    counted: 0, closed: 0, deleted: false, nextBatchUnlocked: 0,
    appended: 0, ackCreated: false, stateChanged: false,
    overwritten: false, executable: false, price: null };
}

let cached = null;
export function buildReceiptImport() {
  if (cached) return structuredClone(cached);
  const up = JSON.parse(readFileSync(new URL(
    'package-panel-receipt-export-precondition-status-' +
    '2026-12-23.json', dir), 'utf8'));
  const specs = importSpecs();
  const base = { dispatchedSteps: RECEIPT_SPECS.map((s) => s.step),
    receipts: conf0.map(receiptOf), acks: conf0.map(ackOf),
    deliveries: del0.map(deliveryOf), returns: [],
    archives: chain(ret0) };
  const exp = receiptExportGate({ ...base,
    export: { exporter: 'liudi-s6', format: 'json', scope: 'detail',
      purpose: '验收对账', watermark: true,
      exportRef: 'SIM-EXPORT-1' } });
  const fullPkg = { summary: exp.summary, rows: exp.rows };
  const sumPkg = { summary: exp.summary, rows: [] };
  const sumChecksum = sha(JSON.stringify(
    [sumPkg.summary, sumPkg.rows])).slice(0, 12);
  const currentSame = Object.fromEntries(
    exp.rows.map((r) => [r.step, r.state]));
  const currentDiff = { ...currentSame,
    [exp.rows[0].step]: 'not-arrived',
    [exp.rows[1].step]: 'not-arrived',
    [exp.rows[2].step]: 'not-arrived' };
  const m = (over = {}) => ({ importer: 'liudi-s6', format: 'json',
    scope: 'detail', purpose: '验收对账回包',
    importRef: 'SIM-IMPORT-1', sourceExportRef: 'SIM-EXPORT-1',
    checksum: exp.checksum, watermark: exp.watermark, ...over });
  const sim = (id, input) => {
    const g = receiptImportGate(input);
    return { id, simulatedOnly: true, valid: g.valid,
      errors: g.errors, rows: g.rows, matchedRows: g.matchedRows,
      stagedRows: g.stagedRows, conflicts: g.conflicts,
      duplicates: g.duplicates, queued: g.queued,
      counted: 0, closed: 0, deleted: false, nextBatchUnlocked: 0,
      ackCreated: false, stateChanged: false, overwritten: false,
      executable: false, price: null };
  };
  const row0 = exp.rows[0];
  const scenarios = [
    sim('full-detail-json', { package: fullPkg, import: m() }),
    sim('full-detail-csv', { package: fullPkg,
      import: m({ format: 'csv' }) }),
    sim('full-detail-md', { package: fullPkg,
      import: m({ format: 'md' }) }),
    sim('summary-only', { package: sumPkg,
      import: m({ scope: 'summary', checksum: sumChecksum }) }),
    sim('commander-detail', { package: fullPkg,
      import: m({ importer: 'commander' }) }),
    sim('james-summary', { package: sumPkg,
      import: m({ importer: 'james', scope: 'summary',
        checksum: sumChecksum }) }),
    sim('current-same-no-conflict', { package: fullPkg,
      currentStates: currentSame, import: m() }),
    sim('current-conflict-reported-not-overwritten',
      { package: fullPkg, currentStates: currentDiff, import: m() }),
    sim('duplicate-import', { package: fullPkg, import: m(),
      seenImports: { 'SIM-IMPORT-1': JSON.stringify(
        ['liudi-s6', 'json', 'detail', 'SIM-EXPORT-1',
          exp.checksum]) } }),
    sim('night-queued', { package: fullPkg, import: m({ night: true }) }),
    sim('offline-queued', { package: fullPkg,
      import: m({ offline: true }) }),
    sim('rate-boundary', { package: fullPkg,
      import: m({ importCount: 10 }) }),
    sim('tier-claim-mid-ok', { package: fullPkg, import: m({
      tierClaim: { tier: 'mid', capacity: '1G', devices: 5,
        groups: 1 } }) }),
    sim('tier-claim-high-ok', { package: fullPkg, import: m({
      tierClaim: { tier: 'high', capacity: '10G', groups: 10 } }) }),
    sim('tier-claim-old-three-tier-blocked', { package: fullPkg,
      import: m({ tierClaim: { tier: 'mid', devices: 10 } }) }),
    sim('tier-claim-entry-capacity-blocked', { package: fullPkg,
      import: m({ tierClaim: { tier: 'entry', capacity: '1G' } }) }),
    sim('tier-unknown', { package: fullPkg,
      import: m({ tierClaim: { tier: 'vip' } }) }),
    sim('james-detail-blocked', { package: fullPkg,
      import: m({ importer: 'james' }) }),
    sim('public-blocked', { package: fullPkg,
      import: m({ importer: 'public' }) }),
    sim('unknown-seat-blocked', { package: fullPkg,
      import: m({ importer: 'x' }) }),
    sim('format-illegal', { package: fullPkg,
      import: m({ format: 'zip' }) }),
    sim('scope-illegal', { package: fullPkg,
      import: m({ scope: 'dump' }) }),
    sim('rows-empty', { package: { summary: exp.summary, rows: [] },
      import: m({ checksum: sumChecksum }) }),
    sim('row-evidence-field-blocked', { package: { summary: exp.summary,
      rows: [{ ...row0, evidence: 'x' }, ...exp.rows.slice(1)] },
      import: m() }),
    sim('row-credential-field-blocked',
      { package: { summary: exp.summary,
        rows: [{ ...row0, token: 'x' }, ...exp.rows.slice(1)] },
        import: m() }),
    sim('row-missing-field', { package: { summary: exp.summary,
      rows: [Object.fromEntries(Object.entries(row0)
        .filter(([k]) => k !== 'state')), ...exp.rows.slice(1)] },
      import: m() }),
    sim('unknown-step', { package: { summary: exp.summary,
      rows: [{ ...row0, step: 'no-such-step' },
        ...exp.rows.slice(1)] }, import: m() }),
    sim('duplicate-step', { package: { summary: exp.summary,
      rows: [row0, ...exp.rows] }, import: m() }),
    sim('fingerprint-mismatch', { package: { summary: exp.summary,
      rows: [{ ...row0, fingerprint: 'deadbeef0000' },
        ...exp.rows.slice(1)] }, import: m() }),
    sim('state-illegal', { package: { summary: exp.summary,
      rows: [{ ...row0, state: 'whatever' }, ...exp.rows.slice(1)] },
      import: m() }),
    sim('ruler-mismatch', { package: { summary: exp.summary,
      rows: [{ ...row0, ruler: 'james' }, ...exp.rows.slice(1)] },
      import: m() }),
    sim('checksum-mismatch', { package: fullPkg,
      import: m({ checksum: 'deadbeef0000' }) }),
    sim('watermark-missing', { package: fullPkg,
      import: m({ watermark: null }) }),
    sim('watermark-mismatch', { package: fullPkg,
      import: m({ watermark: 'liudi-s6-export-OTHER' }) }),
    sim('purpose-missing', { package: fullPkg,
      import: m({ purpose: '' }) }),
    sim('rate-over-cap', { package: fullPkg,
      import: m({ importCount: 11 }) }),
    sim('import-ref-reused', { package: fullPkg,
      import: m({ format: 'csv' }),
      seenImports: { 'SIM-IMPORT-1': JSON.stringify(
        ['liudi-s6', 'json', 'detail', 'SIM-EXPORT-1',
          exp.checksum]) } }),
    sim('missing-field', { package: fullPkg,
      import: { format: 'json', scope: 'detail',
        importRef: 'SIM-IMPORT-1', purpose: 'x' } }),
    sim('extra-field', { package: fullPkg,
      import: { ...m(), evidence: 'x' } }),
    sim('credential-key', { package: fullPkg, import: m(),
      claims: { token: 'x' } }),
    sim('price-field', { package: fullPkg, import: m(),
      claims: { price: 1 } }),
    sim('closed-claim', { package: fullPkg, import: m(),
      claims: { closed: true } }),
    sim('deleted-claim', { package: fullPkg, import: m(),
      claims: { deleted: true } }),
    sim('appended-claim', { package: fullPkg, import: m(),
      claims: { appended: true } }),
    sim('next-batch-unlock-claim', { package: fullPkg, import: m(),
      claims: { nextBatchUnlocked: true } }),
    sim('charging-claim', { package: fullPkg, import: m(),
      claims: { charging: true } }),
  ];
  const checks = tierChecks();
  const pkg = {
    item: 'package-panel-receipt-import-precondition',
    verdict: 'receipt-import-precondition-awaiting-imports',
    appendReady: false, price: null, synthetic: true,
    applied: false, appendedToBody: false, panelLit: false,
    deployed: false, publicOpen: false, charging: false,
    registeredOnBus: false, executed: false, accepted: false,
    cardShown: false, announced: false, scriptWritten: false,
    registered: false, deleted: false,
    operator: 'liudi-s6', organ: 'membership+panel', ruling: null,
    upstream: { orders: up.totals.orders,
      expectedReceipts: up.totals.expectedReceipts,
      exportFingerprint: up.fingerprint,
      simExportRows: exp.rows.length, simExportCounted: exp.counted },
    specs, tiers: TIERS, tierChecks: checks,
    importFields: IMPORT_FIELDS, resultFields: RESULT_FIELDS,
    importFormats: IMPORT_FORMATS, importScopes: IMPORT_SCOPES,
    rowCap: IMPORT_ROW_CAP, rateCap: IMPORT_RATE_CAP, gates: 12,
    scenarios,
    totals: { orders: up.totals.orders,
      expectedReceipts: up.totals.expectedReceipts,
      zeroExpectedOrders: up.totals.zeroExpectedOrders,
      importFields: IMPORT_FIELDS.length,
      resultFields: RESULT_FIELDS.length,
      importFormats: IMPORT_FORMATS.length,
      importScopes: IMPORT_SCOPES.length, tiers: TIERS.length,
      tierChecks: checks.length,
      tierChecksFound: checks.filter((c) => c.found).length,
      gates: 12, priceReceiptOutsideChain: 1 },
    fingerprint: sha(specs.map((s) => s.fingerprint).join('|'))
      .slice(0, 12),
    trueRegistered: 0, trueDispatched: 0, receiptsOnFile: 0,
    delivered: 0, arrived: 0, confirmed: 0, returned: 0, archived: 0,
    queried: 0, exported: 0, imported: 0, staged: 0, counted: 0,
    queued: 0, waitingAck: 0, pending: 0, held: 0, closed: 0,
    nextBatchUnlocked: 0, readyCards: 0, blockedCards: 12,
    appendedDrafts: 0, litDrafts: 0, totalDrafts: 15,
    blockers: [
      { name: 'import-calibre', ruler: 'commander',
        detail: '导入席分级/校验和重算/水印/冲突不覆盖/行上限36/限速10口径待裁' },
      { name: 'receipts-on-file-zero', ruler: 'commander',
        detail: '36封真回执在册0、真导出0、真导入0' },
      { name: 'price-and-collection', ruler: 'james',
        detail: 'price=null，价格1封 James 单独不挡追加不入全链' },
    ],
    pending_unique_total: null,
  };
  cached = pkg;
  return structuredClone(pkg);
}

export function validateReceiptImport(s) {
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
    s.totals?.importFields === 11 && s.totals?.resultFields === 6 &&
    s.totals?.tiers === 4 &&
    s.totals?.tierChecksFound === s.totals?.tierChecks, 'totals');
  bad(s.specs?.length === 36 &&
    new Set(s.specs.map((x) => x.fingerprint)).size === 36, 'specs');
  bad(s.tiers?.[2]?.devices === 5 && s.tiers?.[2]?.capacity === '1G' &&
    s.tiers?.[3]?.groups === 10 && s.tiers?.[1]?.capacity === '300M',
    'tiers');
  bad(s.exported === 0 && s.imported === 0 && s.staged === 0 &&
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
    '--import', '--delete'].includes(arg)) {
    console.error('拒绝：只读本地前置闸，不派发不登记不追加不导出不导入不删除不销账');
    process.exit(2);
  }
  const pkg = buildReceiptImport();
  if (arg === '--write') {
    writeFileSync(new URL(
      'package-panel-receipt-import-precondition-status-' +
      '2026-12-23.json', dir), JSON.stringify(pkg, null, 2));
  }
  console.log(JSON.stringify({ verdict: pkg.verdict, totals: pkg.totals,
    fingerprint: pkg.fingerprint, imported: pkg.imported,
    counted: pkg.counted, closed: pkg.closed, price: pkg.price,
    scenarios: pkg.scenarios.map((s) => [s.id, s.valid,
      s.stagedRows, s.matchedRows, s.conflicts, s.queued, s.errors]) },
    null, 2));
}
