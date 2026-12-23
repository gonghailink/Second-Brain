// 套餐派单登记格式转换前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入登记解压 decompressionSpecs()、登记水印
//        receiptDispatchRegistrationWatermarkGate()/manifestFor()/
//        RESULT_FIELDS/TIERS/tierChecks()/SALT_REF、登记查询
//        deriveStates() 与登记 slips() 依赖边——13单S6-ORD-R01
//        ..R13、预期回执363封（不与台账36封混计，价格1封链外
//        单独）、全登记ready只dispatch1单；四档正本
//        PACKAGE_FOUR_TIERS.md 经 tierChecks 回读核对19/19
//        （CMD20261223061，旧三档作废，中档=个人开发者）；价格
//        与全部数值（容量/互联台数/群数量/入门数据源数量等）
//        会员系统自主设置不写死、改数值不重新发布版本，表内为
//        当前默认值（James 16:23/16:26/16:28/16:31）；格式转换
//        仅 SIM-ONLY 本地内存真转换往返不落盘不外带行内容（真
//        登记0真转换0，不持有盐值不外发，内存往返不证明已导出
//        或外部系统兼容）；price=null；不复制解压/水印/脱敏/查
//        询/登记判定不改上游本体（7,522,363B未动），只判13单
//        登记格式转换面，视图行真调用上游水印闸取标记行、依赖
//        边 slips()真取
//  输出：格式转换规格13单逐单12字段（序/步/单号/依赖数/预期回
//        执/裁席/登记席/单指纹/解压指纹/转换策略/清单白名单/
//        格式转换指纹），预期回执363封；格式转换闸12闸提案（转
//        换只认liudi-s6、批准只认指挥官approve非附条件+独立
//        letterRef不复用formatConversionRef、自批挡；受众指挥
//        官/James/其余五席，公开未知本席自发挡；级别承水印闸
//        full只指挥官、masked只其余五席、James只summary，级别
//        受众不对版整拒；源目标格式白名单json/jsonl/csv/tsv，
//        未知格式整拒、同格式空转不算转换整拒；csv/tsv无类型
//        格式须声明列类型模式schemaDeclared，否则数字布尔变字
//        符串类型丢失整拒；列序按行键序钉版，呈递列序漂移/多
//        余列（防重码letterRef证据混入）整拒，重复列名整拒；
//        csv字段含逗号引号换行须引号包裹且引号双写，tsv字段
//        含制表符换行不可表示整拒；编码只认utf-8无BOM、行尾
//        钉版LF，BOM/CRLF/utf-16整拒；类型往返保真：数字布
//        尔经模式还原、null与空字符串不混同、同列异构整拒；
//        清单绑定源目标格式行数列数大小校验和，目标不超1MiB
//        且不超源4倍加1024B，呈递文本篡改逐名检出；输出白名
//        单7字段不带行内容/防重码/letterRef/证据；缺单标
//        partialFormatConversion；整批一错全拒；原因+用途必填；
//        载荷白名单7字段；单次上限13单、限速10；夜里离线挂
//        队不测算；重复幂等formatConversionRef异参复用挡；只
//        读不改状态不产生ack不宣称已转换已导出）；判定
//        receipt-dispatch-registration-format-conversion-
//        precondition-awaiting-conversions
//  字段：formatConversionSpecs[]；tiers[]；tierChecks[]；
//        scenarios[]；totals；trueRegistered=0；
//        trueConverted=0；trueDispatched=0；counted=0；
//        closed=0；nextBatchUnlocked=0；appendedDrafts=0/15；
//        litDrafts=0/15；pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted/converted/exported/persisted/
//        registered/credentialTouched/deleted=false
//  错误态：format_conversion_missing_field:*/converter_blocked:*/
//        approver_blocked:*/self_approve_blocked/
//        audience_blocked:*/level_blocked:*/
//        level_audience_mismatch:*/mode_blocked:*/
//        source_format_blocked:*/target_format_blocked:*/
//        same_format_noop:*/schema_required:*/
//        presented_columns_drift/presented_extra_column:*/
//        encoding_blocked:*/bom_blocked/line_ending_blocked:*/
//        lossy_drop_columns_blocked/lossy_claim_blocked/
//        presented_missing/presented_mismatch:*/
//        presented_extra_field:*/presented_in_plan/
//        presented_text_mismatch:*/presented_variant_unknown:*/
//        presented_target_too_large/
//        presented_expansion_over_limit/expansion_over_limit/
//        target_too_large/convert_failed:*/roundtrip_mismatch/
//        completed_without_registration:*/step_unknown:*/
//        steps_missing/steps_empty/steps_over_cap/
//        step_duplicate:*/summary_with_steps/
//        format_conversion_output_extra_field:*/type_unknown:*/
//        reason_missing/purpose_missing/approval_not_approve/
//        approval_conditional/approval_letter_missing/
//        approval_letter_reused/manifest_rows_drift/
//        manifest_expected_drift/manifest_checksum_drift/
//        payload_extra_field:*/rate_over_cap/ack_claim/
//        overwrite_claim/delete_claim/tier_unknown:*/
//        tier_calibre_mismatch:*/values_hardcoded_claim/
//        price_hardcoded_claim/closed_claim/dispatched_claim/
//        registered_claim/converted_claim/exported_claim/
//        persisted_claim/external_destination_claim/
//        charging_claim/executable_claim/credential_key:*/
//        price_field/extra_field:*/format_conversion_ref_reused
//  验收数：verify-package-panel-receipt-dispatch-registration-
//        format-conversion-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不真转换落盘不派发不预告
//       不弹卡不追加本体不点亮不部署不公开不收费不删除不自销账
//       不碰凭证值不外发不外带行内容；转换齐≠已转换落盘≠已导
//       出≠已登记≠已派发≠已计入≠已追加≠已点亮≠已销账≠下批
//       解锁≠可收费≠已删除；内存往返只是前置测算，真目标文件
//       与外部系统兼容未证；12闸/转换批准受众分级/格式白名单四
//       套与同格式空转口径/csv-tsv模式声明口径/列序钉版口径/
//       编码行尾钉版口径/膨胀4倍加1024B与1MiB上限/
//       partialFormatConversion标记/限速10/登记落点待指挥官
//       裁；价格数值会员系统自主设置不写死，具体数按发达国家收
//       入+大厂对比+先收未来钱定（James未定），军师API不外
//       卖，真盐值创建/保管升James保留域。
// 真缺口：登记导出只判整批出包，查询只判逐查，脱敏只判谁看哪
// 级，水印只判逐行标记，压缩解压只判字节体积与炸弹，其余登记面
// 各判本面——13单登记格式转换面此前无实算（json转csv数字布尔
// 变字符串类型丢失/列序漂移/csv逗号引号换行转义/tsv制表符不可
// 表示/BOM与CRLF混入/空字符串与null混同/重复列名/转换后行数校
// 验和对版无实算）；同名件施工前文件0、开关账「套餐派单登记格
// 式转换」命中0（ERP/备份同名件判各自单，不混）。本包真调用上
// 游水印闸取视图行，内存序列化-解析-转换-再解析往返对版，不复
// 制解压/水印/脱敏/查询/登记判定、不改上游本体、不持有盐值、
// 不外带行内容。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { decompressionSpecs }
  from './package-panel-receipt-dispatch-registration-decompression-precondition-core.mjs';
import { receiptDispatchRegistrationWatermarkGate, manifestFor,
  RESULT_FIELDS, TIERS, tierChecks, SALT_REF as WATERMARK_SALT_REF,
  LEVEL_FOR, AUDIENCES, LEVELS }
  from './package-panel-receipt-dispatch-registration-watermark-precondition-core.mjs';
import { deriveStates }
  from './package-panel-receipt-dispatch-registration-query-precondition-core.mjs';
import { slips }
  from './package-panel-receipt-dispatch-registration-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey',
  'api_key', 'credential', 'privateKey', 'accessKey', 'keyValue',
  'signingKey', 'encryptionKey', 'plaintext', 'ciphertext'];
export const FORMAT_CONVERSION_FIELDS = ['converter', 'approver',
  'audience', 'level', 'purpose', 'formatConversionRef', 'reason',
  'type', 'mode', 'steps', 'registered', 'completed', 'manifest',
  'approval', 'scanCount', 'night', 'offline', 'payloadFields',
  'formatConversionOutputFields', 'sourceFormat', 'targetFormat',
  'schemaDeclared', 'encoding', 'bom', 'lineEnding', 'dropColumns',
  'lossyClaim', 'saltRef', 'presentedManifest', 'presentedVariant',
  'presentedColumns', 'tierClaim', 'replayCheck', 'calibreClaim',
  'ack', 'overwrite', 'deletePrior'];
export const FORMAT_CONVERSION_TYPES = ['detail', 'summary'];
export const FORMAT_CONVERSION_MODES = ['plan', 'verify'];
export const CONVERTER = 'liudi-s6';
export const FORMAT_CONVERSION_APPROVER = 'commander';
export { AUDIENCES, LEVELS, LEVEL_FOR, RESULT_FIELDS, TIERS,
  tierChecks, manifestFor, decompressionSpecs };
export const SALT_REF = WATERMARK_SALT_REF;
export const FORMATS = ['json', 'jsonl', 'csv', 'tsv'];
export const FORMAT_CONVERSION_MANIFEST_FIELDS = ['sourceFormat',
  'targetFormat', 'rowCount', 'columnCount', 'sourceBytes',
  'targetBytes', 'sourceChecksum', 'targetChecksum'];
export const FORMAT_CONVERSION_OUTPUT_FIELDS =
  [...FORMAT_CONVERSION_MANIFEST_FIELDS].slice(0, 7);
export const FORMAT_CONVERSION_POLICY =
  'typed-roundtrip-column-pinned-no-lossy';
export const FORMAT_CONVERSION_STEP_CAP = 13;
export const FORMAT_CONVERSION_RATE_CAP = 10;
export const MAX_TARGET_BYTES = 1048576;
export const MAX_EXPANSION_RATIO = 4;
export const PRESENTED_VARIANTS = ['exact', 'truncated',
  'extra-row', 'column-swapped', 'bom-prefixed', 'crlf'];

export function schemaOf(rows) {
  if (!rows.length) return [];
  const names = Object.keys(rows[0]);
  return names.map((name) => {
    const type = rows[0][name] === null ? 'null'
      : typeof rows[0][name];
    for (const r of rows) {
      if (JSON.stringify(Object.keys(r)) !==
        JSON.stringify(names)) {
        throw new Error('row-keys-drift');
      }
      const t = r[name] === null ? 'null' : typeof r[name];
      if (t !== type) {
        throw new Error('column-type-heterogeneous:' + name);
      }
    }
    return { name, type };
  });
}
const csvCell = (v) => {
  const s = v === null ? '' : String(v);
  return /[",\n\r]/.test(s)
    ? '"' + s.replaceAll('"', '""') + '"' : s;
};
export function serializeFormat(rows, format, schema = schemaOf(rows)) {
  if (format === 'json') return JSON.stringify(rows);
  if (format === 'jsonl') {
    return rows.map((r) => JSON.stringify(r)).join('\n') +
      (rows.length ? '\n' : '');
  }
  const names = schema.map((c) => c.name);
  if (!names.length) return '';
  if (format === 'csv') {
    return [names.map(csvCell).join(','),
      ...rows.map((r) => names.map((n) => csvCell(r[n]))
        .join(','))].join('\n') + '\n';
  }
  for (const r of rows) {
    for (const n of names) {
      if (/[\t\n\r]/.test(String(r[n] ?? ''))) {
        throw new Error('tsv-unrepresentable-field:' + n);
      }
    }
  }
  return [names.join('\t'),
    ...rows.map((r) => names.map(
      (n) => r[n] === null ? '' : String(r[n])).join('\t'))]
    .join('\n') + '\n';
}
function parseCsv(text) {
  const rows = []; let row = []; let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n') {
      row.push(cell); rows.push(row); row = []; cell = '';
    } else if (ch !== '\r') cell += ch;
  }
  if (quoted) throw new Error('csv-unterminated-quote');
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
const typed = (s, type) => type === 'number' ? Number(s)
  : type === 'boolean'
    ? (s === 'true' ? true : s === 'false' ? false
      : (() => { throw new Error('boolean-cell-invalid:' + s); })())
    : type === 'null'
      ? (s === '' ? null
        : (() => { throw new Error('null-cell-invalid:' + s); })())
      : s;
export function parseFormat(text, format, schema = []) {
  if (text.charCodeAt(0) === 0xfeff) {
    throw new Error('bom-forbidden');
  }
  if (format === 'json') {
    const v = JSON.parse(text);
    if (!Array.isArray(v)) throw new Error('json-not-array');
    return v;
  }
  if (format === 'jsonl') {
    return text.split('\n').filter((l) => l.length)
      .map((l) => JSON.parse(l));
  }
  if (!text.length) return [];
  const grid = format === 'csv' ? parseCsv(text)
    : text.replace(/\n$/, '').split('\n')
      .map((l) => l.split('\t'));
  const header = grid[0];
  if (new Set(header).size !== header.length) {
    throw new Error('duplicate-column');
  }
  if (JSON.stringify(header) !==
    JSON.stringify(schema.map((c) => c.name))) {
    throw new Error('header-schema-mismatch');
  }
  return grid.slice(1).map((cells) => {
    if (cells.length !== header.length) {
      throw new Error('cell-count-mismatch');
    }
    return Object.fromEntries(schema.map(
      (c, i) => [c.name, typed(cells[i], c.type)]));
  });
}
export function convertRows(rows, sourceFormat, targetFormat) {
  const schema = schemaOf(rows);
  const sourceText = serializeFormat(rows, sourceFormat, schema);
  const parsed = parseFormat(sourceText, sourceFormat, schema);
  const targetText = serializeFormat(parsed, targetFormat, schema);
  const roundtrip = parseFormat(targetText, targetFormat, schema);
  return { schema, sourceText, targetText,
    roundtripOk: JSON.stringify(roundtrip) ===
      JSON.stringify(rows) };
}
export function formatConversionManifestFor(rows, sourceFormat,
  targetFormat) {
  const { schema, sourceText, targetText, roundtripOk } =
    convertRows(rows, sourceFormat, targetFormat);
  return { sourceFormat, targetFormat, rowCount: rows.length,
    columnCount: schema.length,
    sourceBytes: Buffer.byteLength(sourceText, 'utf8'),
    targetBytes: Buffer.byteLength(targetText, 'utf8'),
    sourceChecksum: sha(sourceText).slice(0, 12),
    targetChecksum: sha(targetText).slice(0, 12),
    columns: schema.map((c) => c.name), roundtripOk,
    targetText };
}
export function textVariantOf(targetText, variant) {
  if (variant === 'exact') return targetText;
  if (variant === 'truncated') {
    return targetText.slice(0,
      Math.max(1, targetText.length - 5));
  }
  if (variant === 'extra-row') {
    const lines = targetText.split('\n').filter((l) => l.length);
    return targetText + lines[lines.length - 1] + '\n';
  }
  if (variant === 'column-swapped') {
    const lines = targetText.split('\n');
    const sep = lines[0].includes('\t') ? '\t' : ',';
    lines[0] = lines[0].split(sep).reverse().join(sep);
    return lines.join('\n');
  }
  if (variant === 'bom-prefixed') return '\ufeff' + targetText;
  return targetText.replaceAll('\n', '\r\n'); // crlf
}

export function formatConversionSpecs() {
  return decompressionSpecs().map((s) => {
    const spec = {
      seq: s.seq, step: s.step, slipId: s.slipId,
      depsCount: s.depsCount, expectedReceipts: s.expectedReceipts,
      ruler: s.ruler, registrar: s.registrar,
      slipFingerprint: s.slipFingerprint,
      decompressionFingerprint: s.decompressionFingerprint,
      formatConversionPolicy: FORMAT_CONVERSION_POLICY,
      manifestFields: [...FORMAT_CONVERSION_MANIFEST_FIELDS],
    };
    spec.formatConversionFingerprint = sha(JSON.stringify(
      ['format-conversion', spec.slipId,
        spec.decompressionFingerprint, spec.registrar]))
      .slice(0, 12);
    return spec;
  });
}

const seenRefs = new Map();
export function receiptDispatchRegistrationFormatConversionGate(
  rawInput = {}) {
  const input = rawInput || {};
  const errors = [];
  const CLAIM_KEYS = { closed: 'closed_claim',
    accepted: 'closed_claim', dispatched: 'dispatched_claim',
    registeredClaim: 'registered_claim',
    converted: 'converted_claim', exported: 'exported_claim',
    persisted: 'persisted_claim',
    externalDestination: 'external_destination_claim',
    charging: 'charging_claim', executable: 'executable_claim',
    nextBatchUnlocked: 'next_batch_unlock_claim' };
  for (const k of Object.keys(input)) {
    if (FORBIDDEN_KEYS.includes(k)) {
      errors.push(`credential_key:${k}`);
    } else if (k === 'saltValue' || k === 'salt') {
      errors.push('salt_value_blocked');
    } else if (k === 'mapping' || k === 'pseudonymMap') {
      errors.push('mapping_blocked');
    } else if (k === 'price') errors.push('price_field');
    else if (CLAIM_KEYS[k] && input[k]) errors.push(CLAIM_KEYS[k]);
    else if (!FORMAT_CONVERSION_FIELDS.includes(k) &&
      !CLAIM_KEYS[k]) {
      errors.push(`extra_field:${k}`);
    }
  }
  for (const f of ['converter', 'audience', 'level', 'purpose',
    'formatConversionRef', 'reason', 'saltRef']) {
    if (!input[f]) {
      errors.push(f === 'purpose' ? 'purpose_missing'
        : f === 'reason' ? 'reason_missing'
          : `format_conversion_missing_field:${f}`);
    }
  }
  if (input.converter && input.converter !== CONVERTER) {
    errors.push(`converter_blocked:${input.converter}`);
  }
  const audience = input.audience;
  if (audience && !AUDIENCES.includes(audience)) {
    errors.push(`audience_blocked:${audience}`);
  }
  const level = input.level;
  if (level && !LEVELS.includes(level)) {
    errors.push(`level_blocked:${level}`);
  } else if (level && AUDIENCES.includes(audience) &&
    LEVEL_FOR(audience) !== level) {
    errors.push(`level_audience_mismatch:${audience}.${level}`);
  }
  const type = input.type ||
    (level === 'summary' ? 'summary' : 'detail');
  if (!FORMAT_CONVERSION_TYPES.includes(type)) {
    errors.push(`type_unknown:${type}`);
  } else if ((level === 'summary') !== (type === 'summary')) {
    errors.push(`type_unknown:${type}-for-${level}`);
  }
  const mode = input.mode || 'plan';
  if (!FORMAT_CONVERSION_MODES.includes(mode)) {
    errors.push(`mode_blocked:${mode}`);
  }
  if (input.saltRef && input.saltRef !== SALT_REF) {
    errors.push(`salt_ref_blocked:${input.saltRef}`);
  }
  const sourceFormat = input.sourceFormat || 'json';
  const targetFormat = input.targetFormat || 'csv';
  if (!FORMATS.includes(sourceFormat)) {
    errors.push(`source_format_blocked:${sourceFormat}`);
  }
  if (!FORMATS.includes(targetFormat)) {
    errors.push(`target_format_blocked:${targetFormat}`);
  }
  if (FORMATS.includes(sourceFormat) &&
    sourceFormat === targetFormat) {
    errors.push(`same_format_noop:${sourceFormat}`);
  }
  if (['csv', 'tsv'].includes(targetFormat) &&
    input.schemaDeclared !== true) {
    errors.push(`schema_required:target-${targetFormat}`);
  }
  if (['csv', 'tsv'].includes(sourceFormat) &&
    input.schemaDeclared !== true) {
    errors.push(`schema_required:source-${sourceFormat}`);
  }
  if (input.encoding !== undefined &&
    input.encoding !== 'utf-8') {
    errors.push(`encoding_blocked:${input.encoding}`);
  }
  if (input.bom === true) errors.push('bom_blocked');
  if (input.lineEnding !== undefined &&
    input.lineEnding !== 'lf') {
    errors.push(`line_ending_blocked:${input.lineEnding}`);
  }
  if (Array.isArray(input.dropColumns) &&
    input.dropColumns.length) {
    errors.push('lossy_drop_columns_blocked');
  }
  if (input.lossyClaim === true) {
    errors.push('lossy_claim_blocked');
  }
  const variant = input.presentedVariant || 'exact';
  if (!PRESENTED_VARIANTS.includes(variant)) {
    errors.push(`presented_variant_unknown:${variant}`);
  }
  const approval = input.approval;
  let approved = false;
  if (approval !== undefined) {
    if (approval.approver &&
      approval.approver !== FORMAT_CONVERSION_APPROVER) {
      errors.push(`approver_blocked:${approval.approver}`);
    }
    if (approval.approver === input.converter) {
      errors.push('self_approve_blocked');
    }
    if (approval.decision !== 'approve') {
      errors.push('approval_not_approve');
    }
    if (approval.conditional) errors.push('approval_conditional');
    if (!approval.letterRef) {
      errors.push('approval_letter_missing');
    } else if (approval.letterRef ===
      input.formatConversionRef) {
      errors.push('approval_letter_reused');
    }
    approved = errors.length === 0;
  }
  if (input.approver &&
    input.approver !== FORMAT_CONVERSION_APPROVER) {
    errors.push(`approver_blocked:${input.approver}`);
  }
  if ((input.scanCount ?? 1) > FORMAT_CONVERSION_RATE_CAP) {
    errors.push('rate_over_cap');
  }
  if (input.ack) errors.push('ack_claim');
  if (input.overwrite) errors.push('overwrite_claim');
  if (input.deletePrior) errors.push('delete_claim');
  for (const f of input.payloadFields || []) {
    if (!RESULT_FIELDS.includes(f)) {
      errors.push(`payload_extra_field:${f}`);
    }
  }
  for (const f of input.formatConversionOutputFields || []) {
    if (!FORMAT_CONVERSION_OUTPUT_FIELDS.includes(f)) {
      errors.push(`format_conversion_output_extra_field:${f}`);
    }
  }
  if (input.tierClaim) {
    const t = TIERS.find((x) => x.tier === input.tierClaim.tier);
    if (!t) errors.push(`tier_unknown:${input.tierClaim.tier}`);
    else {
      for (const f of ['capacity', 'devices', 'groups']) {
        if (input.tierClaim[f] !== undefined &&
          String(input.tierClaim[f]) !== String(t[f])) {
          errors.push(`tier_calibre_mismatch:${t.tier}.${f}`);
        }
      }
      if (input.tierClaim.audience !== undefined) {
        const want = { free: '普通用户', entry: '个人',
          mid: '个人开发者',
          high: '有用户群体的开发者和厂商' }[t.tier];
        if (input.tierClaim.audience !== want) {
          errors.push(`tier_calibre_mismatch:${t.tier}.audience`);
        }
      }
    }
  }
  if (input.calibreClaim) {
    if (input.calibreClaim.valuesHardcoded) {
      errors.push('values_hardcoded_claim');
    }
    if (input.calibreClaim.priceHardcoded) {
      errors.push('price_hardcoded_claim');
    }
  }
  const specs = formatConversionSpecs();
  const spec = Object.fromEntries(specs.map((s) => [s.step, s]));
  const depsOf = Object.fromEntries(
    slips().map((s) => [s.step, s.deps]));
  const registered = input.registered || specs.map((s) => s.step);
  const completed = input.completed || [];
  const regSet = new Set(registered);
  for (const st of registered) {
    if (!spec[st]) errors.push(`step_unknown:${st}`);
  }
  for (const st of completed) {
    if (!spec[st]) errors.push(`step_unknown:${st}`);
    else if (!regSet.has(st)) {
      errors.push(`completed_without_registration:${st}`);
    }
  }
  const steps = input.steps || [];
  const chosen = new Set();
  if (type === 'detail') {
    if (!input.steps) errors.push('steps_missing');
    else if (!steps.length) errors.push('steps_empty');
    if (steps.length > FORMAT_CONVERSION_STEP_CAP) {
      errors.push('steps_over_cap');
    }
    for (const st of steps) {
      if (!spec[st]) errors.push(`step_unknown:${st}`);
      else if (chosen.has(st)) {
        errors.push(`step_duplicate:${st}`);
      } else chosen.add(st);
    }
  } else if (steps.length) {
    errors.push('summary_with_steps');
    for (const st of steps) if (spec[st]) chosen.add(st);
  } else {
    for (const s of specs) chosen.add(s.step);
  }
  let expectedSum = 0;
  for (const st of chosen) expectedSum += spec[st].expectedReceipts;
  if (input.manifest) {
    const want = manifestFor([...chosen].filter((st) => spec[st]));
    if (input.manifest.rows !== want.rows) {
      errors.push('manifest_rows_drift');
    }
    if (input.manifest.expectedReceipts !== want.expectedReceipts) {
      errors.push('manifest_expected_drift');
    }
    if (input.manifest.checksum !== want.checksum) {
      errors.push('manifest_checksum_drift');
    }
  }
  // 视图行真调用上游水印闸（内部引用按参数派生防异参复用误挡）
  const upstreamRef = 'fc-up-' + sha(JSON.stringify([
    input.formatConversionRef, audience, level, input.purpose,
    [...chosen].sort(), [...registered].sort(),
    [...completed].sort()])).slice(0, 12);
  const view = receiptDispatchRegistrationWatermarkGate({
    watermarker: 'liudi-s6', audience, level,
    purpose: input.purpose || 'format-conversion-view',
    watermarkRef: upstreamRef, reason: 'format-conversion-view',
    type, mode: 'embed',
    steps: type === 'detail' ? [...chosen] : undefined,
    registered, completed, saltRef: WATERMARK_SALT_REF,
    manifest: manifestFor([...chosen].filter((st) => spec[st])),
    approval: { approver: 'commander', decision: 'approve',
      conditional: false, letterRef: 'CMD-FC-UP-1' },
  });
  // 内存真转换：行=视图标记行（summary=汇总格+汇总标记单行，
  // ready格<3字符串不误转数字、waiting数字保真）
  let fcManifest = null;
  let verify = null;
  const formatsOk = FORMATS.includes(sourceFormat) &&
    FORMATS.includes(targetFormat) &&
    sourceFormat !== targetFormat;
  if (view.valid && formatsOk) {
    const rows = level === 'summary'
      ? [{ ready: view.summary.ready,
          waiting: view.summary['registered-waiting-deps'],
          mark: view.summaryMark.mark,
          recipient: view.summaryMark.recipient,
          purpose: view.summaryMark.purpose,
          level: view.summaryMark.level }]
      : view.marks;
    try {
      const m = formatConversionManifestFor(rows, sourceFormat,
        targetFormat);
      if (!m.roundtripOk) errors.push('roundtrip_mismatch');
      if (m.targetBytes > MAX_TARGET_BYTES) {
        errors.push('target_too_large');
      }
      if (m.targetBytes >
        m.sourceBytes * MAX_EXPANSION_RATIO + 1024) {
        errors.push('expansion_over_limit');
      }
      if (input.presentedColumns !== undefined) {
        const extra = input.presentedColumns.filter(
          (c) => !m.columns.includes(c));
        for (const c of extra) {
          errors.push(`presented_extra_column:${c}`);
        }
        if (!extra.length && JSON.stringify(
          input.presentedColumns) !==
          JSON.stringify(m.columns)) {
          errors.push('presented_columns_drift');
        }
      }
      const presentedText = PRESENTED_VARIANTS.includes(variant)
        ? textVariantOf(m.targetText, variant) : m.targetText;
      const textSizeOk =
        Buffer.byteLength(presentedText, 'utf8') ===
          m.targetBytes;
      const textChecksumOk =
        sha(presentedText).slice(0, 12) === m.targetChecksum;
      const presented = input.presentedManifest;
      if (mode === 'verify') {
        if (!presented || typeof presented !== 'object') {
          errors.push('presented_missing');
        } else {
          for (const k of Object.keys(presented)) {
            if (!FORMAT_CONVERSION_MANIFEST_FIELDS.includes(k)) {
              errors.push(`presented_extra_field:${k}`);
            }
          }
          if (typeof presented.targetBytes === 'number' &&
            presented.targetBytes > MAX_TARGET_BYTES) {
            errors.push('presented_target_too_large');
          }
          if (typeof presented.sourceBytes === 'number' &&
            typeof presented.targetBytes === 'number' &&
            presented.targetBytes >
              presented.sourceBytes * MAX_EXPANSION_RATIO +
                1024) {
            errors.push('presented_expansion_over_limit');
          }
          const mismatched =
            FORMAT_CONVERSION_MANIFEST_FIELDS.filter(
              (f) => presented[f] !== m[f]);
          if (mismatched.length) {
            errors.push(
              `presented_mismatch:${mismatched.join(',')}`);
          }
          verify = { mismatched,
            exact: mismatched.length === 0, variant,
            textSizeOk, textChecksumOk };
        }
        if (!textSizeOk || !textChecksumOk) {
          const bad = [!textSizeOk && 'size',
            !textChecksumOk && 'checksum'].filter(Boolean);
          errors.push(
            `presented_text_mismatch:${variant}:${bad.join(',')}`);
        }
      } else if (presented) {
        errors.push('presented_in_plan');
      }
      fcManifest = { sourceFormat, targetFormat,
        rowCount: m.rowCount, columnCount: m.columnCount,
        sourceBytes: m.sourceBytes, targetBytes: m.targetBytes,
        sourceChecksum: m.sourceChecksum,
        targetChecksum: m.targetChecksum, columns: m.columns,
        roundtripOk: m.roundtripOk, textSizeOk, textChecksumOk };
    } catch (e) {
      errors.push(`convert_failed:${e && e.message || 'error'}`);
    }
  }
  const queued = !!(input.night || input.offline);
  if (!view.valid && errors.length === 0) {
    errors.push('upstream_view_invalid');
  }
  const withinEdges = [...chosen].reduce((a, st) => a +
    depsOf[st].filter((d) => chosen.has(d)).length, 0);
  const danglingEdges = [...chosen].reduce((a, st) => a +
    depsOf[st].filter((d) => !chosen.has(d)).length, 0);
  const fingerprint = sha(JSON.stringify([
    input.converter, audience, level, input.purpose,
    input.formatConversionRef, input.reason, type, mode,
    [...chosen].sort(), expectedSum, sourceFormat, targetFormat,
    input.schemaDeclared === true, input.encoding || null,
    input.bom === true, input.lineEnding || null,
    [...registered].sort(), [...completed].sort(),
    input.presentedManifest || null,
    mode === 'verify' ? variant : null,
    input.presentedColumns || null,
  ])).slice(0, 12);
  let duplicate = false;
  if (errors.length === 0 && input.formatConversionRef) {
    const prior = seenRefs.get(input.formatConversionRef);
    if (prior && prior !== fingerprint) {
      errors.push('format_conversion_ref_reused');
    } else if (prior) duplicate = true;
    else seenRefs.set(input.formatConversionRef, fingerprint);
  }
  if (input.replayCheck &&
    input.replayCheck.formatConversionRef &&
    input.replayCheck.fingerprint &&
    seenRefs.has(input.replayCheck.formatConversionRef) &&
    seenRefs.get(input.replayCheck.formatConversionRef) !==
      input.replayCheck.fingerprint &&
    input.replayCheck.formatConversionRef !==
      input.formatConversionRef) {
    errors.push('format_conversion_ref_reused');
  }
  const finalValid = errors.length === 0;
  const active = finalValid && !queued;
  return {
    valid: finalValid, queued, duplicate, approved,
    proposeOnly: !approved, mode,
    matched: active ? chosen.size : 0,
    marked: active ? view.marked : 0,
    suppressed: active ? view.suppressed : 0,
    formatConversionManifest: active ? fcManifest : null,
    summary: active ? view.summary : null,
    suppressedCells: active ? view.suppressedCells : 0,
    verify: active ? verify : null,
    expectedSum: finalValid ? expectedSum : 0,
    withinFormatConversionEdges: withinEdges, danglingEdges,
    partialFormatConversion: chosen.size > 0 && chosen.size < 13,
    converted: false, exported: false, persisted: false,
    closed: false, nextBatchUnlocked: 0, executable: false,
    manifest: manifestFor([...chosen].filter((st) => spec[st])),
    fingerprint, errors,
  };
}

function scenarios() {
  const specs = formatConversionSpecs();
  const S = specs.map((s) => s.step);
  const part = S.slice(0, 3);
  const appr = { approver: 'commander', decision: 'approve',
    conditional: false, letterRef: 'CMD-FC-1' };
  let n = 0;
  const base = (over = {}) => ({
    converter: 'liudi-s6', audience: 'liudi-s1', level: 'masked',
    purpose: 'share-registration-view',
    formatConversionRef: `format-conversion-${++n}`,
    reason: 'audience-view', type: 'detail', mode: 'plan',
    steps: S, saltRef: SALT_REF, manifest: manifestFor(S),
    sourceFormat: 'json', targetFormat: 'csv',
    schemaDeclared: true, approval: appr, ...over });
  const probe = receiptDispatchRegistrationFormatConversionGate(
    base({ formatConversionRef: 'format-conversion-probe' }));
  const probeManifest = Object.fromEntries(
    FORMAT_CONVERSION_MANIFEST_FIELDS.map(
      (f) => [f, probe.formatConversionManifest[f]]));
  const list = [
    ['all-registered-masked-json-csv', base()],
    ['unregistered', base({ registered: [] })],
    ['all-completed', base({ completed: S })],
    ['frontier-completed', base({ completed: S.slice(0, 2) })],
    ['full-commander', base({ audience: 'commander',
      level: 'full' })],
    ['summary-james', base({ audience: 'james',
      level: 'summary', type: 'summary', steps: undefined })],
    ['summary-commander-mismatch', base({
      audience: 'commander', level: 'summary', type: 'summary',
      steps: undefined })],
    ['partial-3', base({ steps: part,
      manifest: manifestFor(part) })],
    ['propose-only', base({ approval: undefined })],
    ['json-jsonl', base({ targetFormat: 'jsonl',
      schemaDeclared: undefined })],
    ['json-tsv', base({ targetFormat: 'tsv' })],
    ['csv-json', base({ sourceFormat: 'csv',
      targetFormat: 'json' })],
    ['csv-tsv', base({ sourceFormat: 'csv',
      targetFormat: 'tsv' })],
    ['jsonl-csv', base({ sourceFormat: 'jsonl' })],
    ['tsv-json', base({ sourceFormat: 'tsv',
      targetFormat: 'json' })],
    ['summary-json-csv', base({ audience: 'james',
      level: 'summary', type: 'summary', steps: undefined })],
    ['verify-exact', base({ mode: 'verify',
      presentedManifest: probeManifest })],
    ['field-subset', base({
      payloadFields: ['state'],
      formatConversionOutputFields: ['sourceFormat',
        'targetFormat', 'rowCount'] })],
    ['presented-columns-exact', base({
      presentedColumns: probe.formatConversionManifest.columns })],
    ['rate-boundary', base({ scanCount: 10 })],
    ['night-queued', base({ night: true })],
    ['offline-queued', base({ offline: true })],
    // 挡景逐名
    ['converter-wrong', base({ converter: 'liudi-s1' })],
    ['approver-wrong', base({ approval: { ...appr,
      approver: 'liudi-s2' } })],
    ['self-approve', base({ approval: { ...appr,
      approver: 'liudi-s6' } })],
    ['approval-conditional', base({ approval: { ...appr,
      conditional: true } })],
    ['approval-reject', base({ approval: { ...appr,
      decision: 'reject' } })],
    ['approval-letter-missing', base({ approval: { ...appr,
      letterRef: undefined } })],
    ['audience-public', base({ audience: 'public' })],
    ['audience-unknown', base({ audience: 'nobody' })],
    ['audience-self', base({ audience: 'liudi-s6' })],
    ['full-to-seat', base({ level: 'full' })],
    ['masked-to-commander', base({ audience: 'commander' })],
    ['masked-to-james', base({ audience: 'james' })],
    ['summary-to-seat', base({ level: 'summary',
      type: 'summary', steps: undefined })],
    ['level-unknown', base({ level: 'raw' })],
    ['type-unknown', base({ type: 'dump' })],
    ['mode-unknown', base({ mode: 'export' })],
    ['purpose-missing', base({ purpose: undefined })],
    ['reason-missing', base({ reason: undefined })],
    ['salt-ref-unknown', base({ saltRef: 'saltref:other' })],
    ['salt-value', base({ saltValue: 'x' })],
    ['mapping', base({ mapping: {} })],
    ['source-format-unknown', base({ sourceFormat: 'xml' })],
    ['target-format-unknown', base({ targetFormat: 'xlsx' })],
    ['same-format-json', base({ targetFormat: 'json',
      schemaDeclared: undefined })],
    ['same-format-csv', base({ sourceFormat: 'csv' })],
    ['csv-no-schema', base({ schemaDeclared: undefined })],
    ['tsv-no-schema', base({ targetFormat: 'tsv',
      schemaDeclared: false })],
    ['csv-source-no-schema', base({ sourceFormat: 'csv',
      targetFormat: 'json', schemaDeclared: undefined })],
    ['encoding-utf16', base({ encoding: 'utf-16' })],
    ['bom', base({ bom: true })],
    ['line-ending-crlf', base({ lineEnding: 'crlf' })],
    ['drop-columns', base({ dropColumns: ['mark'] })],
    ['lossy-claim', base({ lossyClaim: true })],
    ['presented-columns-swapped', base({
      presentedColumns:
        [...probe.formatConversionManifest.columns].reverse() })],
    ['presented-extra-column-dedupe', base({
      presentedColumns:
        [...probe.formatConversionManifest.columns,
          'dedupeCode'] })],
    ['presented-extra-column-letter', base({
      presentedColumns:
        [...probe.formatConversionManifest.columns,
          'letterRef'] })],
    ['presented-extra-column-evidence', base({
      presentedColumns:
        [...probe.formatConversionManifest.columns,
          'evidence'] })],
    ['verify-missing', base({ mode: 'verify' })],
    ['verify-checksum-tamper', base({ mode: 'verify',
      presentedManifest: { ...probeManifest,
        targetChecksum: 'deadbeef0000' } })],
    ['verify-rowcount-tamper', base({ mode: 'verify',
      presentedManifest: { ...probeManifest,
        rowCount: probeManifest.rowCount + 1 } })],
    ['verify-format-tamper', base({ mode: 'verify',
      presentedManifest: { ...probeManifest,
        targetFormat: 'tsv' } })],
    ['verify-extra-field', base({ mode: 'verify',
      presentedManifest: { ...probeManifest, dedupeCode: 'x' } })],
    ['verify-target-too-large', base({ mode: 'verify',
      presentedManifest: { ...probeManifest,
        targetBytes: MAX_TARGET_BYTES + 1 } })],
    ['verify-expansion-over', base({ mode: 'verify',
      presentedManifest: { ...probeManifest,
        sourceBytes: 10, targetBytes: 100000 } })],
    ['verify-text-truncated', base({ mode: 'verify',
      presentedManifest: probeManifest,
      presentedVariant: 'truncated' })],
    ['verify-text-extra-row', base({ mode: 'verify',
      presentedManifest: probeManifest,
      presentedVariant: 'extra-row' })],
    ['verify-text-column-swapped', base({ mode: 'verify',
      presentedManifest: probeManifest,
      presentedVariant: 'column-swapped' })],
    ['verify-text-bom', base({ mode: 'verify',
      presentedManifest: probeManifest,
      presentedVariant: 'bom-prefixed' })],
    ['verify-text-crlf', base({ mode: 'verify',
      presentedManifest: probeManifest,
      presentedVariant: 'crlf' })],
    ['presented-in-plan', base({
      presentedManifest: probeManifest })],
    ['variant-unknown', base({ mode: 'verify',
      presentedManifest: probeManifest,
      presentedVariant: 'mutated' })],
    ['steps-missing', base({ steps: undefined })],
    ['steps-empty', base({ steps: [] })],
    ['steps-over-cap', base({ steps: [...S, 'dispatch'] })],
    ['step-unknown', base({ steps: ['nope'],
      manifest: undefined })],
    ['step-duplicate', base({ steps: ['dispatch', 'dispatch'],
      manifest: undefined })],
    ['summary-with-steps', base({ audience: 'james',
      level: 'summary', type: 'summary' })],
    ['completed-unregistered', base({ registered: [],
      completed: ['dispatch'] })],
    ['manifest-rows-drift', base({ manifest:
      { ...manifestFor(S), rows: 12 } })],
    ['manifest-expected-drift', base({ manifest:
      { ...manifestFor(S), expectedReceipts: 362 } })],
    ['manifest-checksum-drift', base({ manifest:
      { ...manifestFor(S), checksum: 'deadbeef0000' } })],
    ['payload-extra', base({ payloadFields: ['dedupeCode'] })],
    ['output-extra-row-content', base({
      formatConversionOutputFields: ['rowContent'] })],
    ['output-extra-dedupe', base({
      formatConversionOutputFields: ['dedupeCode'] })],
    ['rate-over', base({ scanCount: 11 })],
    ['ack-claim', base({ ack: true })],
    ['converted-claim', base({ converted: true })],
    ['exported-claim', base({ exported: true })],
    ['persisted-claim', base({ persisted: true })],
    ['external-destination', base({
      externalDestination: true })],
    ['overwrite-claim', base({ overwrite: true })],
    ['delete-claim', base({ deletePrior: true })],
    ['old-three-tier', base({ tierClaim: { tier: 'mid',
      devices: 10 } })],
    ['tier-audience-wrong', base({ tierClaim: { tier: 'mid',
      audience: '入门开发者' } })],
    ['values-hardcoded', base({ calibreClaim:
      { valuesHardcoded: true } })],
    ['price-hardcoded', base({ calibreClaim:
      { priceHardcoded: true } })],
    ['closed-claim', base({ closed: true })],
    ['credential-key', base({ keyValue: 'x' })],
    ['price-field', base({ price: 1 })],
  ];
  const shape = (id, r) => ({ id, valid: r.valid,
    queued: r.queued, duplicate: r.duplicate, mode: r.mode,
    matched: r.matched, marked: r.marked,
    suppressed: r.suppressed,
    formatConversionManifest: r.formatConversionManifest,
    summary: r.summary, suppressedCells: r.suppressedCells,
    verify: r.verify, expectedSum: r.expectedSum,
    withinFormatConversionEdges: r.withinFormatConversionEdges,
    danglingEdges: r.danglingEdges,
    partialFormatConversion: r.partialFormatConversion,
    converted: r.converted, exported: r.exported,
    closed: r.closed, nextBatchUnlocked: r.nextBatchUnlocked,
    errors: r.errors });
  const out = list.map(([id, input]) => shape(id,
    receiptDispatchRegistrationFormatConversionGate(input)));
  const dupInput = base({
    formatConversionRef: 'format-conversion-dup-1' });
  receiptDispatchRegistrationFormatConversionGate(dupInput);
  out.push(shape('duplicate-idempotent',
    receiptDispatchRegistrationFormatConversionGate(dupInput)));
  out.push(shape('format-conversion-ref-reused',
    receiptDispatchRegistrationFormatConversionGate(
      base({ formatConversionRef: 'format-conversion-dup-1',
        purpose: 'other-purpose' }))));
  out.push(shape('approval-letter-reused',
    receiptDispatchRegistrationFormatConversionGate(
      base({ formatConversionRef: 'format-conversion-letter-1',
        approval: { ...appr,
          letterRef: 'format-conversion-letter-1' } }))));
  return out;
}

export function buildReceiptDispatchRegistrationFormatConversion() {
  const specs = formatConversionSpecs();
  const tc = tierChecks();
  const totals = {
    slips: specs.length,
    expectedReceipts: specs.reduce(
      (a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 36, priceReceiptOutsideChain: 1,
    formatConversionFingerprintsUnique: new Set(
      specs.map((s) => s.formatConversionFingerprint)).size,
    decompressionFingerprintsUnique: new Set(
      specs.map((s) => s.decompressionFingerprint)).size,
    dependencyEdges: slips().reduce((a, s) => a + s.deps.length, 0),
    payloadFieldCount: RESULT_FIELDS.length,
    formatConversionOutputFieldCount:
      FORMAT_CONVERSION_OUTPUT_FIELDS.length,
    formatConversionStepCap: FORMAT_CONVERSION_STEP_CAP,
    manifestChecksum: manifestFor(specs.map((s) => s.step)).checksum,
    fullRegisteredReady: Object.values(deriveStates(
      specs.map((s) => s.step))).filter((v) => v === 'ready').length,
    tierChecksPassed: tc.filter((x) => x.found).length,
    tierChecksTotal: tc.length,
    totalFingerprint: sha(JSON.stringify(
      specs.map((s) => s.formatConversionFingerprint)))
      .slice(0, 12),
  };
  return {
    package: 'package-panel-receipt-dispatch-registration-format-conversion-precondition',
    operator: 'liudi-s6', organ: 'membership+panel',
    judgement: 'receipt-dispatch-registration-format-conversion-precondition-awaiting-conversions',
    synthetic: true, appendReady: false, price: null,
    pending_unique_total: null, ruling: null,
    formatConversionSpecs: specs, tiers: TIERS, tierChecks: tc,
    scenarios: scenarios(), totals,
    trueRegistered: 0, trueConverted: 0, trueDispatched: 0,
    counted: 0, closed: 0, nextBatchUnlocked: 0,
    appendedDrafts: '0/15', litDrafts: '0/15',
    boundary: { applied: false, appendedToBody: false,
      panelLit: false, deployed: false, publicOpen: false,
      charging: false, registeredOnBus: false, executed: false,
      accepted: false, cardShown: false, announced: false,
      scriptWritten: false, registered: false,
      converted: false, exported: false, persisted: false,
      credentialTouched: false, deleted: false },
  };
}

export function validateReceiptDispatchRegistrationFormatConversion(s) {
  const errors = [];
  if (s.totals.slips !== 13) errors.push('slips_not_13');
  if (s.totals.expectedReceipts !== 363) {
    errors.push('expected_not_363');
  }
  if (s.totals.formatConversionFingerprintsUnique !== 13) {
    errors.push('format_conversion_fingerprints_not_unique');
  }
  if (s.totals.fullRegisteredReady !== 1) {
    errors.push('full_registered_ready_not_1');
  }
  if (s.totals.tierChecksPassed !== s.totals.tierChecksTotal) {
    errors.push('tier_checks_not_all_found');
  }
  if (s.price !== null) errors.push('price_not_null');
  if (s.trueRegistered !== 0 || s.trueConverted !== 0 ||
    s.trueDispatched !== 0 || s.counted !== 0 || s.closed !== 0) {
    errors.push('true_state_not_zero');
  }
  for (const [k, v] of Object.entries(s.boundary)) {
    if (v !== false) errors.push(`boundary_not_false:${k}`);
  }
  return errors;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--convert')) {
    console.error('refused: precondition only, no true conversion');
    process.exit(2);
  }
  const s = buildReceiptDispatchRegistrationFormatConversion();
  const errors =
    validateReceiptDispatchRegistrationFormatConversion(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'package-panel-receipt-dispatch-registration-format-conversion-precondition-status-2026-12-23.json',
      dir), JSON.stringify(s, null, 2));
  }
  console.log(JSON.stringify({ totals: s.totals,
    scenarios: s.scenarios.map((x) => [x.id, x.valid, x.matched,
      x.marked, x.suppressed,
      x.formatConversionManifest && [
        x.formatConversionManifest.sourceFormat,
        x.formatConversionManifest.targetFormat,
        x.formatConversionManifest.rowCount,
        x.formatConversionManifest.columnCount,
        x.formatConversionManifest.sourceBytes,
        x.formatConversionManifest.targetBytes,
        x.formatConversionManifest.roundtripOk],
      x.expectedSum, x.withinFormatConversionEdges,
      x.danglingEdges, x.partialFormatConversion, x.errors]),
    errors }, null, 2));
  process.exit(errors.length ? 1 : 0);
}
