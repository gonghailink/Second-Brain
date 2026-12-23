// 套餐回执导出前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入——回执查询 querySpecs/receiptQueryGate/
//        RESULT_FIELDS/QUERY_STATES（36封/78单/零预期42）；
//        归档/回送/投递/确认/到场 specs 仅构造 SIM 基座；
//        四档正本 PACKAGE_FOUR_TIERS.md 回读核对（CMD20261223061，
//        旧三档作废）；导出仅 SIM-ONLY（真派发0真归档0真查询0
//        真导出0）；price=null；不复制计入/状态判定不改上游本体
//  输出：导出规格36封（脚本登记12+句式登记12+裁定7+点亮5，
//        裁席全commander，价格1封 James 全链外单独）；导出
//        11字段、格式3种(json/csv/md)、范围3种(summary/detail/
//        by-state)、字段白名单=查询结果6字段；导出席分级提案：
//        登记席liudi-s6/指挥官全量明细、James只汇总、公开/未知
//        挡；用途必填、水印必填、校验和随包、行上限36、限速
//        10次提案、夜里/离线挂队不导出、exportRef异参复用挡
//        重复幂等；四档口径核对：免费4M/入门300M自选1源互联
//        2台/中级1G互联5台1群/高级10G互联多台10群，档位宣称
//        与正本不符（旧三档中档互联10台）整拒；导出闸
//        receiptExportGate() 十二闸提案；判定
//        receipt-export-precondition-awaiting-exports
//  字段：specs[]；tiers[]；tierChecks[]；scenarios[]；totals；
//        trueDispatched=0；archived=0；queried=0；exported=0；
//        counted=0；closed=0；deleted=false；nextBatchUnlocked=0；
//        appendedDrafts=0/15；litDrafts=0/15；
//        pending_unique_total=null；price=null；applied/
//        appendedToBody/panelLit/deployed/publicOpen/charging/
//        accepted=false
//  错误态：上游查询闸错误逐名透传 + export_missing_field:*/
//        exporter_blocked:*/export_format_illegal:*/
//        export_scope_illegal:*/export_state_illegal:*/
//        export_detail_blocked:*/export_fields_empty/
//        export_field_blocked:*/export_purpose_missing/
//        export_watermark_missing/export_rows_over_cap/
//        export_rate_over_cap/export_ref_reused/
//        export_extra_field:*/tier_unknown:*/
//        tier_calibre_mismatch:*/closed_claim/deleted_claim/
//        appended_claim/next_batch_unlock_claim/charging_claim/
//        executable_claim/credential_key:*/price_field
//  验收数：verify-package-panel-receipt-export-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不放行不派发不预告不弹卡
//       不追加本体不点亮不部署不公开不收费不删除不自销账；
//       导出齐≠已确认≠已计入≠已归档≠已追加≠已点亮≠
//       已销账≠下批解锁≠可收费；导出席分级/格式/行上限/限速/
//       水印口径待指挥官裁；价格1封 James 单独，price=null，
//       军师API不外卖。
// 真缺口：查询只判谁能查/返回什么/分页限速——导出面无一处实算：
// 谁能导出明细vs只汇总、格式/范围/字段白名单防证据与凭证随包
// 外泄、用途/水印/校验和、行上限限速、夜里离线挂队、重复
// 幂等、导出包带套餐档位口径时怎样按四档正本核对防旧三档
// 口径混入；同名件施工前文件0（erp/junshi导出为他线）、开关账
// 「套餐回执导出」命中0。本包真调用上游 receiptQueryGate
// 分页聚合明细行与汇总，不复制判定、不改上游本体。
import { writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { querySpecs, receiptQueryGate, RESULT_FIELDS, QUERY_STATES }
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
export const EXPORT_FIELDS = ['exporter', 'format', 'scope', 'state',
  'fields', 'purpose', 'exportRef', 'exportCount', 'night',
  'offline', 'watermark'];
export const EXPORT_FORMATS = ['json', 'csv', 'md'];
export const EXPORT_SCOPES = ['summary', 'detail', 'by-state'];
export const ROW_CAP = 36; // 提案:单包行上限36(全链)
export const EXPORT_RATE_CAP = 10; // 提案:同席限速10次
// 四档正本口径（CMD20261223061，旧三档作废；price=null未部署）
export const TIERS = [
  { tier: 'free', name: '免费档', capacity: '4M', devices: 0,
    groups: 0, data: '数据头条浅看' },
  { tier: 'entry', name: '入门档', capacity: '300M', devices: 2,
    groups: 0, data: '自选1个数据源' },
  { tier: 'mid', name: '中级档', capacity: '1G', devices: 5,
    groups: 1, data: '万物互联数据+自带数据源,接口按类型单买' },
  { tier: 'high', name: '高级档', capacity: '10G', devices: '多台',
    groups: 10, data: '所有数据按类型单买+深数据/API大额度' },
];
const TIER_TEXT = readFileSync(new URL(
  '../../../nexus-prime/comms-methods/PACKAGE_FOUR_TIERS.md', dir),
  'utf8');
export function tierChecks() {
  const need = ['CMD20261223061', '之前三个档位口径作废',
    '免费档', '4M', '入门档', '300M', '自选1个数据源',
    '万物互联2台', '中级档', '1G', '万物互联5台', '1个群',
    '高级档', '10G', '万物互联多台', '10个群', 'price=null',
    '功能超集递进', '选择性单买'];
  return need.map((s) => ({ needle: s, found: TIER_TEXT.includes(s) }));
}
export { RESULT_FIELDS };
const ret0 = returnSpecs(); const del0 = deliverySpecs();
const conf0 = confirmationSpecs(); const arr0 = arrivalSpecs();
archiveSpecs();

export function exportSpecs() {
  return querySpecs().map((s) => ({ seq: s.seq, step: s.step,
    kind: s.kind, layer: s.layer, ruler: s.ruler,
    channel: s.channel, queryFingerprint: s.fingerprint,
    fingerprint: sha([s.step, s.fingerprint, 'liudi-s6',
      'export'].join('|')).slice(0, 12) }));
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
const returnOf = (s, reason) => ({ step: s.step,
  letterRef: `SIM-RECEIPT-${s.step}`,
  returnRef: `SIM-RETURN-${s.step}`, returner: 'liudi-s6',
  returnTo: 'commander', channel: 'mesh-repo-events', reason,
  loopCount: 1, resendNewLetterRef: true, oldVoidDeclared: true,
  deliveryFingerprint: del0.find((d) => d.step === s.step)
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

// 导出闸（十二闸提案）：字段/导出席/格式/范围/状态/明细分级/
// 字段白名单/用途水印/行上限限速/exportRef/四档口径/宣称在本层
// 判，明细行与汇总真调用上游 receiptQueryGate 分页聚合，不复制
// 判定；夜里/离线挂队不导出；导出只读不改状态不产生ack。
export function receiptExportGate(rawInput = {}) {
  const input = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const claims = input.claims && typeof input.claims === 'object'
    ? input.claims : {};
  const e = input.export && typeof input.export === 'object'
    ? input.export : {};
  const seen = input.seenExports && typeof input.seenExports === 'object'
    ? input.seenExports : {};
  const errors = [];
  for (const f of ['exporter', 'format', 'scope', 'exportRef']) {
    if (!(f in e) || e[f] === null || e[f] === '') {
      errors.push(`export_missing_field:${f}`);
    }
  }
  for (const k of Object.keys(e)) {
    if (![...EXPORT_FIELDS, 'requestedRows', 'tierClaim']
      .includes(k)) errors.push(`export_extra_field:${k}`);
  }
  const detailSeats = ['liudi-s6', 'commander'];
  if (e.exporter && !detailSeats.includes(e.exporter) &&
      e.exporter !== 'james') {
    errors.push(`exporter_blocked:${e.exporter}`);
  }
  if (e.format && !EXPORT_FORMATS.includes(e.format)) {
    errors.push(`export_format_illegal:${e.format}`);
  }
  if (e.scope && !EXPORT_SCOPES.includes(e.scope)) {
    errors.push(`export_scope_illegal:${e.scope}`);
  }
  if (e.scope === 'by-state' && !QUERY_STATES.includes(e.state)) {
    errors.push(`export_state_illegal:${e.state}`);
  }
  if (e.exporter === 'james' && e.scope && e.scope !== 'summary') {
    errors.push(`export_detail_blocked:${e.scope}`);
  }
  const fields = Array.isArray(e.fields) ? e.fields : RESULT_FIELDS;
  if (Array.isArray(e.fields) && e.fields.length === 0) {
    errors.push('export_fields_empty');
  }
  for (const f of fields) {
    if (!RESULT_FIELDS.includes(f)) {
      errors.push(`export_field_blocked:${f}`);
    }
  }
  if (!e.purpose) errors.push('export_purpose_missing');
  if (e.watermark !== true) errors.push('export_watermark_missing');
  if (typeof e.requestedRows === 'number' &&
      e.requestedRows > ROW_CAP) errors.push('export_rows_over_cap');
  if (typeof e.exportCount === 'number' &&
      e.exportCount > EXPORT_RATE_CAP) {
    errors.push('export_rate_over_cap');
  }
  if (e.tierClaim && typeof e.tierClaim === 'object') {
    const t = TIERS.find((x) => x.tier === e.tierClaim.tier);
    if (!t) errors.push(`tier_unknown:${e.tierClaim.tier}`);
    else {
      for (const k of ['capacity', 'devices', 'groups']) {
        if (k in e.tierClaim && e.tierClaim[k] !== t[k]) {
          errors.push(`tier_calibre_mismatch:${t.tier}.${k}` +
            `=${e.tierClaim[k]}!=${t[k]}`);
        }
      }
    }
  }
  const exportKey = JSON.stringify([e.exporter, e.format, e.scope,
    e.state ?? null, fields.join(',')]);
  let duplicates = 0;
  if (e.exportRef && e.exportRef in seen) {
    if (seen[e.exportRef] === exportKey) duplicates = 1;
    else errors.push('export_ref_reused');
  }
  // 上游查询闸分页聚合（明细行/汇总/计入全归上游判）
  const base = { dispatchedSteps: input.dispatchedSteps,
    receipts: input.receipts, acks: input.acks,
    deliveries: input.deliveries, returns: input.returns,
    archives: input.archives };
  const querier = detailSeats.includes(e.exporter)
    ? e.exporter : 'liudi-s6';
  const sum = receiptQueryGate({ ...base,
    query: { querier, type: 'summary', queryRef: 'SIM-EXP-SUM' } });
  errors.push(...sum.errors);
  let rows = [];
  if (e.scope === 'detail' || e.scope === 'by-state') {
    for (let page = 1; page <= 4; page += 1) {
      const g = receiptQueryGate({ ...base,
        query: { querier,
          type: e.scope === 'detail' ? 'detail' : 'by-state',
          state: e.state, page, pageSize: 10,
          queryRef: `SIM-EXP-P${page}` } });
      if (page === 1) {
        for (const err of g.errors) {
          if (!errors.includes(err)) errors.push(err);
        }
      }
      rows.push(...g.result);
      if (g.resultRows < 10) break;
    }
    rows = rows.map((r) => Object.fromEntries(
      fields.filter((f) => RESULT_FIELDS.includes(f))
        .map((f) => [f, r[f]])));
    if (rows.length > ROW_CAP) errors.push('export_rows_over_cap');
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
  const queued = valid && (e.night === true || e.offline === true)
    ? 1 : 0;
  const exportedRows = valid && !queued ? rows.length : 0;
  return { valid, errors: [...new Set(errors)], summary: sum.summary,
    rows: exportedRows ? rows : [], exportedRows, duplicates,
    queued, watermark: valid && !queued
      ? `liudi-s6-export-${e.exportRef}` : null,
    checksum: valid && !queued
      ? sha(JSON.stringify([sum.summary, rows])).slice(0, 12) : null,
    archived: sum.archived, returned: sum.returned,
    delivered: sum.delivered, confirmed: sum.confirmed,
    counted: sum.counted, held: sum.held, pending: sum.pending,
    expected: sum.expected, completeOrders: sum.completeOrders,
    closed: 0, deleted: false, nextBatchUnlocked: 0, appended: 0,
    ackCreated: false, stateChanged: false,
    executable: false, price: null };
}

let cached = null;
export function buildReceiptExport() {
  if (cached) return structuredClone(cached);
  const up = JSON.parse(readFileSync(new URL(
    'package-panel-receipt-query-precondition-status-' +
    '2026-12-23.json', dir), 'utf8'));
  const specs = exportSpecs();
  const dispatched = RECEIPT_SPECS.map((s) => s.step);
  const receipts = conf0.map(receiptOf);
  const acks = conf0.map(ackOf);
  const deliveries = del0.map(deliveryOf);
  const pilot = ret0.slice(0, 3);
  const base = { dispatchedSteps: dispatched, receipts, acks,
    deliveries, returns: [], archives: chain(ret0) };
  const rejReceipts = receipts.map((r, i) => i < 3
    ? { ...r, decision: 'reject' } : r);
  const heldBase = { ...base, receipts: rejReceipts,
    returns: pilot.map((s) => returnOf(s, 'rejected')),
    archives: chain(ret0.slice(3)) };
  const emptyBase = { dispatchedSteps: dispatched, receipts: [],
    acks: [], deliveries: [], returns: [], archives: [] };
  const x = (over = {}) => ({ exporter: 'liudi-s6', format: 'json',
    scope: 'detail', purpose: '验收对账', watermark: true,
    exportRef: 'SIM-EXPORT-1', ...over });
  const sim = (id, input) => {
    const g = receiptExportGate(input);
    return { id, simulatedOnly: true, valid: g.valid,
      errors: g.errors, summary: g.summary,
      exportedRows: g.exportedRows,
      rowFields: g.rows[0] ? Object.keys(g.rows[0]) : [],
      duplicates: g.duplicates, queued: g.queued,
      watermark: g.watermark, checksum: g.checksum,
      archived: g.archived, returned: g.returned,
      counted: g.counted, held: g.held, expected: g.expected,
      completeOrders: g.completeOrders,
      closed: 0, deleted: false, nextBatchUnlocked: 0,
      ackCreated: false, stateChanged: false,
      executable: false, price: null };
  };
  const scenarios = [
    sim('empty-detail', { ...emptyBase, export: x() }),
    sim('full-detail-json', { ...base, export: x() }),
    sim('full-summary', { ...base, export: x({ scope: 'summary' }) }),
    sim('full-detail-csv', { ...base, export: x({ format: 'csv' }) }),
    sim('full-detail-md', { ...base, export: x({ format: 'md' }) }),
    sim('held-detail', { ...heldBase, export: x() }),
    sim('by-state-archived', { ...base,
      export: x({ scope: 'by-state', state: 'archived' }) }),
    sim('by-state-returned', { ...heldBase,
      export: x({ scope: 'by-state', state: 'returned' }) }),
    sim('commander-detail', { ...base,
      export: x({ exporter: 'commander' }) }),
    sim('james-summary', { ...base,
      export: x({ exporter: 'james', scope: 'summary' }) }),
    sim('fields-subset', { ...base,
      export: x({ fields: ['step', 'state'] }) }),
    sim('duplicate-export', { ...base, export: x(),
      seenExports: { 'SIM-EXPORT-1': JSON.stringify(
        ['liudi-s6', 'json', 'detail', null,
          RESULT_FIELDS.join(',')]) } }),
    sim('night-queued', { ...base, export: x({ night: true }) }),
    sim('offline-queued', { ...base, export: x({ offline: true }) }),
    sim('rate-boundary', { ...base, export: x({ exportCount: 10 }) }),
    sim('tier-claim-mid-ok', { ...base, export: x({
      tierClaim: { tier: 'mid', capacity: '1G', devices: 5,
        groups: 1 } }) }),
    sim('tier-claim-high-ok', { ...base, export: x({
      tierClaim: { tier: 'high', capacity: '10G', groups: 10 } }) }),
    sim('tier-claim-old-three-tier-blocked', { ...base, export: x({
      tierClaim: { tier: 'mid', devices: 10 } }) }),
    sim('tier-claim-entry-capacity-blocked', { ...base, export: x({
      tierClaim: { tier: 'entry', capacity: '1G' } }) }),
    sim('tier-unknown', { ...base, export: x({
      tierClaim: { tier: 'vip' } }) }),
    sim('james-detail-blocked', { ...base,
      export: x({ exporter: 'james' }) }),
    sim('public-blocked', { ...base, export: x({ exporter: 'public' }) }),
    sim('unknown-seat-blocked', { ...base, export: x({ exporter: 'x' }) }),
    sim('format-illegal', { ...base, export: x({ format: 'zip' }) }),
    sim('scope-illegal', { ...base, export: x({ scope: 'dump' }) }),
    sim('state-illegal', { ...base,
      export: x({ scope: 'by-state', state: 'whatever' }) }),
    sim('fields-evidence-blocked', { ...base,
      export: x({ fields: ['step', 'evidence'] }) }),
    sim('fields-empty', { ...base, export: x({ fields: [] }) }),
    sim('purpose-missing', { ...base, export: x({ purpose: '' }) }),
    sim('watermark-missing', { ...base, export: x({ watermark: false }) }),
    sim('rows-over-cap', { ...base, export: x({ requestedRows: 37 }) }),
    sim('rate-over-cap', { ...base, export: x({ exportCount: 11 }) }),
    sim('export-ref-reused', { ...base,
      export: x({ format: 'csv' }),
      seenExports: { 'SIM-EXPORT-1': JSON.stringify(
        ['liudi-s6', 'json', 'detail', null,
          RESULT_FIELDS.join(',')]) } }),
    sim('missing-field', { ...base,
      export: { format: 'json', scope: 'detail',
        exportRef: 'SIM-EXPORT-1', purpose: 'x', watermark: true } }),
    sim('extra-field', { ...base, export: { ...x(), evidence: 'x' } }),
    sim('credential-key', { ...base, export: x(),
      claims: { token: 'x' } }),
    sim('price-field', { ...base, export: x(), claims: { price: 1 } }),
    sim('closed-claim', { ...base, export: x(),
      claims: { closed: true } }),
    sim('deleted-claim', { ...base, export: x(),
      claims: { deleted: true } }),
    sim('appended-claim', { ...base, export: x(),
      claims: { appended: true } }),
    sim('next-batch-unlock-claim', { ...base, export: x(),
      claims: { nextBatchUnlocked: true } }),
    sim('charging-claim', { ...base, export: x(),
      claims: { charging: true } }),
  ];
  const checks = tierChecks();
  const pkg = {
    item: 'package-panel-receipt-export-precondition',
    verdict: 'receipt-export-precondition-awaiting-exports',
    appendReady: false, price: null, synthetic: true,
    applied: false, appendedToBody: false, panelLit: false,
    deployed: false, publicOpen: false, charging: false,
    registeredOnBus: false, executed: false, accepted: false,
    cardShown: false, announced: false, scriptWritten: false,
    registered: false, deleted: false,
    operator: 'liudi-s6', organ: 'membership+panel', ruling: null,
    upstream: { orders: up.totals.orders,
      expectedReceipts: up.totals.expectedReceipts,
      queryFingerprint: up.fingerprint },
    specs, tiers: TIERS, tierChecks: checks,
    exportFields: EXPORT_FIELDS, resultFields: RESULT_FIELDS,
    exportFormats: EXPORT_FORMATS, exportScopes: EXPORT_SCOPES,
    rowCap: ROW_CAP, rateCap: EXPORT_RATE_CAP, gates: 12, scenarios,
    totals: { orders: up.totals.orders,
      expectedReceipts: up.totals.expectedReceipts,
      zeroExpectedOrders: up.totals.zeroExpectedOrders,
      exportFields: EXPORT_FIELDS.length,
      resultFields: RESULT_FIELDS.length,
      exportFormats: EXPORT_FORMATS.length,
      exportScopes: EXPORT_SCOPES.length, tiers: TIERS.length,
      tierChecks: checks.length,
      tierChecksFound: checks.filter((c) => c.found).length,
      gates: 12, priceReceiptOutsideChain: 1 },
    fingerprint: sha(specs.map((s) => s.fingerprint).join('|'))
      .slice(0, 12),
    trueRegistered: 0, trueDispatched: 0, receiptsOnFile: 0,
    delivered: 0, arrived: 0, confirmed: 0, returned: 0, archived: 0,
    queried: 0, exported: 0, counted: 0, queued: 0, waitingAck: 0,
    pending: 0, held: 0, closed: 0, nextBatchUnlocked: 0,
    readyCards: 0, blockedCards: 12,
    appendedDrafts: 0, litDrafts: 0, totalDrafts: 15,
    blockers: [
      { name: 'export-calibre', ruler: 'commander',
        detail: '导出席分级/格式3种/行上限36/限速10/水印口径待裁' },
      { name: 'receipts-on-file-zero', ruler: 'commander',
        detail: '36封真回执在册0、真归档0、真导出0' },
      { name: 'price-and-collection', ruler: 'james',
        detail: 'price=null，价格1封 James 单独不挡追加不入全链' },
    ],
    pending_unique_total: null,
  };
  cached = pkg;
  return structuredClone(pkg);
}

export function validateReceiptExport(s) {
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
    s.totals?.exportFields === 11 && s.totals?.resultFields === 6 &&
    s.totals?.tiers === 4 &&
    s.totals?.tierChecksFound === s.totals?.tierChecks, 'totals');
  bad(s.specs?.length === 36 &&
    new Set(s.specs.map((x) => x.fingerprint)).size === 36, 'specs');
  bad(s.tiers?.[2]?.devices === 5 && s.tiers?.[2]?.capacity === '1G' &&
    s.tiers?.[3]?.groups === 10 && s.tiers?.[1]?.capacity === '300M',
    'tiers');
  bad(s.archived === 0 && s.exported === 0 && s.counted === 0 &&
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
    '--delete'].includes(arg)) {
    console.error('拒绝：只读本地前置闸，不派发不登记不追加不导出不删除不销账');
    process.exit(2);
  }
  const pkg = buildReceiptExport();
  if (arg === '--write') {
    writeFileSync(new URL(
      'package-panel-receipt-export-precondition-status-' +
      '2026-12-23.json', dir), JSON.stringify(pkg, null, 2));
  }
  console.log(JSON.stringify({ verdict: pkg.verdict, totals: pkg.totals,
    fingerprint: pkg.fingerprint, exported: pkg.exported,
    counted: pkg.counted, closed: pkg.closed, price: pkg.price,
    scenarios: pkg.scenarios.map((s) => [s.id, s.valid,
      s.exportedRows, s.counted, s.queued, s.errors]) }, null, 2));
}
