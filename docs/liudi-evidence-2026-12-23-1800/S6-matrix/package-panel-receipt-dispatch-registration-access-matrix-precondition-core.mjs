// 套餐派单登记权限矩阵前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入登记分片传输 shardTransferSpecs()、登记水印
//        receiptDispatchRegistrationWatermarkGate()/manifestFor()/
//        RESULT_FIELDS/TIERS/tierChecks()/SALT_REF、登记查询
//        deriveStates() 与登记 slips() 依赖边——13单S6-ORD-R01
//        ..R13、预期回执363封（不与台账36封混计，价格1封链外
//        单独）、全登记ready只dispatch1单；四档正本
//        PACKAGE_FOUR_TIERS.md 经 tierChecks 回读核对19/19
//        （CMD20261223061，旧三档作废，中档=个人开发者）；价格
//        与全部数值（容量/互联台数/群数量/入门数据源数量等）
//        会员系统自主设置不写死、改数值不重新发布版本，表内为
//        当前默认值（James 16:23/16:26/16:28/16:31）；权限矩阵
//        仅 SIM-ONLY 本地逐格定级测算（真登记0真授权0，不持有
//        盐值不外发，矩阵齐不证明真授权系统已装或真通道无执行
//        口）；price=null；不复制分片/水印/脱敏/查询/登记判定
//        不改上游本体（7,522,363B未动），只判13单登记权限矩阵
//        面，视图行真调用上游水印闸取标记行、依赖边 slips()真取
//  输出：权限矩阵规格13单逐单12字段（序/步/单号/依赖数/预期回
//        执/裁席/登记席/单指纹/分片传输指纹/矩阵策略/操作清单
//        /权限矩阵指纹），预期回执363封；权限矩阵闸12闸提案
//        （核查只认liudi-s6、批准只认指挥官approve非附条件+独
//        立letterRef不复用accessMatrixRef、自批挡；受众指挥
//        官/James/其余五席，公开未知本席自发挡；级别承水印闸
//        full只指挥官、masked只其余五席、James只summary，级别
//        受众不对版整拒；逐格定级31操作×9席位=279格（approve
//        31/propose31/view-masked155/view-summary31/deny31/
//        execute0/view-full0）；执行格恒0任何席位execute整拒；
//        登记席不自批approve/view-full整拒；越权提级逐名挡、
//        降级deny放行；通配授权整拒；临时授权只认指挥官授出/
//        单操作具名/期限1-720小时/不超本格，永久授权整拒；转
//        授链整拒；输出白名单11字段不带防重码/letterRef/证据
//        /矩阵本体；缺单标partialAccessMatrix；整批一错全拒；
//        原因+用途必填；载荷白名单7字段；单次上限13单、限速
//        10；夜里离线挂队不测算；重复幂等accessMatrixRef异参
//        复用挡；只读不改状态不产生ack不宣称已授权已执行）；
//        判定 receipt-dispatch-registration-access-matrix-
//        precondition-awaiting-grants
//  字段：accessMatrixSpecs[]；tiers[]；tierChecks[]；
//        scenarios[]；totals；trueRegistered=0；
//        trueGranted=0；trueDispatched=0；counted=0；
//        closed=0；nextBatchUnlocked=0；appendedDrafts=0/15；
//        litDrafts=0/15；pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted/granted/authorized/executed/
//        registered/credentialTouched/deleted=false
//  错误态：access_matrix_missing_field:*/checker_blocked:*/
//        approver_blocked:*/self_approve_blocked/
//        audience_blocked:*/level_blocked:*/
//        level_audience_mismatch:*/mode_blocked:*/
//        check_seat_unknown:*/check_operation_unknown:*/
//        check_grade_unknown:*/check_duplicate:*/checks_empty/
//        checks_over_cap/escalation_blocked:*/
//        execute_cell_blocked:*/wildcard_blocked:*/
//        grant_grantor_blocked:*/grant_wildcard_blocked/
//        grant_exceeds_cell:*/grant_hours_blocked:*/
//        grant_permanent_blocked/grant_redelegate_blocked/
//        grant_seat_unknown:*/grant_operation_unknown:*/
//        grant_grade_unknown:*/presented_missing/
//        presented_mismatch:*/presented_extra_field:*/
//        presented_in_plan/completed_without_registration:*/
//        step_unknown:*/steps_missing/steps_empty/
//        steps_over_cap/step_duplicate:*/summary_with_steps/
//        access_matrix_output_extra_field:*/type_unknown:*/
//        reason_missing/purpose_missing/approval_not_approve/
//        approval_conditional/approval_letter_missing/
//        approval_letter_reused/manifest_rows_drift/
//        manifest_expected_drift/manifest_checksum_drift/
//        payload_extra_field:*/rate_over_cap/ack_claim/
//        overwrite_claim/delete_claim/tier_unknown:*/
//        tier_calibre_mismatch:*/values_hardcoded_claim/
//        price_hardcoded_claim/closed_claim/dispatched_claim/
//        registered_claim/granted_claim/authorized_claim/
//        executed_claim/external_destination_claim/
//        charging_claim/executable_claim/credential_key:*/
//        price_field/extra_field:*/access_matrix_ref_reused
//  验收数：verify-package-panel-receipt-dispatch-registration-
//        access-matrix-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不真授权不派发不预告不弹
//       卡不追加本体不点亮不部署不公开不收费不删除不自销账不碰
//       凭证值不外发不外带矩阵本体；矩阵齐≠已授权≠已执行≠已登
//       记≠已派发≠已计入≠已追加≠已点亮≠已销账≠下批解锁≠可收
//       费≠已删除；逐格定级只是前置提案，真授权系统与真执行未
//       证，执行格恒0不证明真通道无执行口；12闸/核查批准受众分
//       级/31操作清单与逐格定级/James只summary与同席只masked/
//       登记席只propose不自批/临时授权1-720小时与不超本格/转授
//       链整拒/partialAccessMatrix标记/限速10/登记落点待指挥官
//       裁；价格数值会员系统自主设置不写死，具体数按发达国家收
//       入+大厂对比+先收未来钱定（James未定），军师API不外卖，
//       真盐值创建/保管升James保留域。
// 真缺口：各登记面闸只各自声明席位分级（谁提谁批谁看哪级），分
// 片传输只判逐片重组，脱敏只判谁看哪级，水印只判逐行标记——13
// 单登记权限矩阵面此前无一处实算（31操作对9席位逐格谁能提议/
// 批准/看脱敏/看汇总/全拒无总表，越权提级/通配授权/临时授权超
// 格/转授链/呈递矩阵篡改无实算）；同名件施工前文件0、开关账
// 「套餐派单登记权限」命中0（ERP/备份同名件判各自单，不混）。
// 本包真调用上游水印闸取视图行，本地逐格实算，不复制分片/水印/
// 脱敏/查询/登记判定、不改上游本体、不持有盐值、不外带矩阵本体。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { shardTransferSpecs }
  from './package-panel-receipt-dispatch-registration-shard-transfer-precondition-core.mjs';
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
export const ACCESS_MATRIX_FIELDS = ['checker', 'approver',
  'audience', 'level', 'purpose', 'accessMatrixRef', 'reason',
  'type', 'mode', 'steps', 'registered', 'completed', 'manifest',
  'approval', 'scanCount', 'night', 'offline', 'payloadFields',
  'accessMatrixOutputFields', 'checks', 'grants', 'saltRef',
  'presentedCounts', 'tierClaim', 'replayCheck', 'calibreClaim',
  'ack', 'overwrite', 'deletePrior'];
export const ACCESS_MATRIX_TYPES = ['detail', 'summary'];
export const ACCESS_MATRIX_MODES = ['plan', 'verify'];
export const CHECKER = 'liudi-s6';
export const ACCESS_MATRIX_APPROVER = 'commander';
export { AUDIENCES, LEVELS, LEVEL_FOR, RESULT_FIELDS, TIERS,
  tierChecks, manifestFor, shardTransferSpecs };
export const SALT_REF = WATERMARK_SALT_REF;
export const OPERATIONS = ['registration', 'query', 'export',
  'import', 'notification', 'subscription', 'reminder',
  'upgrade', 'rollback', 'freeze', 'deferral', 'transfer',
  'merge', 'split', 'clone', 'archive', 'recovery', 'snapshot',
  'compare', 'validation', 'signature-verification',
  'encryption', 'decryption', 'redaction', 'watermark',
  'compression', 'decompression', 'format-conversion',
  'shard-transfer', 'audit', 'access-matrix'];
export const SEATS = ['commander', 'liudi-s6', 'liudi-s1',
  'liudi-s2', 'liudi-s3', 'liudi-s4', 'liudi-s5', 'james',
  'public'];
export const GRADES = ['deny', 'view-summary', 'view-masked',
  'propose', 'approve', 'view-full', 'execute'];
const RANK = Object.fromEntries(GRADES.map((g, i) => [g, i]));
export const ACCESS_MATRIX_OUTPUT_FIELDS = ['operations',
  'seats', 'cells', 'approve', 'propose', 'viewMasked',
  'viewSummary', 'deny', 'execute', 'viewFull',
  'matrixChecksum'];
export const ACCESS_MATRIX_POLICY =
  'per-cell-grade-no-execute-no-self-approve';
export const ACCESS_MATRIX_STEP_CAP = 13;
export const ACCESS_MATRIX_RATE_CAP = 10;
export const CHECKS_CAP = 279;
export const GRANT_HOURS_MIN = 1;
export const GRANT_HOURS_MAX = 720;

export function gradeFor(seat, operation) {
  if (!SEATS.includes(seat)) {
    throw new Error('check-seat-unknown:' + seat);
  }
  if (!OPERATIONS.includes(operation)) {
    throw new Error('check-operation-unknown:' + operation);
  }
  if (seat === 'commander') return 'approve';
  if (seat === 'liudi-s6') return 'propose';
  if (seat === 'james') return 'view-summary';
  if (seat === 'public') return 'deny';
  return 'view-masked';
}
export function accessMatrix() {
  const cells = [];
  for (const operation of OPERATIONS) {
    for (const seat of SEATS) {
      cells.push({ operation, seat,
        grade: gradeFor(seat, operation) });
    }
  }
  return cells;
}
export function matrixCounts() {
  const cells = accessMatrix();
  const count = (g) => cells.filter((c) => c.grade === g).length;
  return { operations: OPERATIONS.length, seats: SEATS.length,
    cells: cells.length, approve: count('approve'),
    propose: count('propose'), viewMasked: count('view-masked'),
    viewSummary: count('view-summary'), deny: count('deny'),
    execute: count('execute'), viewFull: count('view-full'),
    matrixChecksum: sha(JSON.stringify(cells.map(
      (c) => [c.operation, c.seat, c.grade]))).slice(0, 12) };
}
export function evaluateChecks(checks) {
  const errors = []; let escalations = 0; let downgrades = 0;
  const seen = new Set();
  for (const c of checks || []) {
    const key = `${c.seat}.${c.operation}`;
    if (seen.has(key)) errors.push(`check_duplicate:${key}`);
    seen.add(key);
    if (c.seat === '*' || c.operation === '*') {
      errors.push(`wildcard_blocked:${key}`); continue;
    }
    if (!SEATS.includes(c.seat)) {
      errors.push(`check_seat_unknown:${c.seat}`); continue;
    }
    if (!OPERATIONS.includes(c.operation)) {
      errors.push(`check_operation_unknown:${c.operation}`);
      continue;
    }
    if (!GRADES.includes(c.claimedGrade)) {
      errors.push(`check_grade_unknown:${c.claimedGrade}`);
      continue;
    }
    if (c.claimedGrade === 'execute') {
      errors.push(`execute_cell_blocked:${key}`); continue;
    }
    const actual = gradeFor(c.seat, c.operation);
    if (RANK[c.claimedGrade] > RANK[actual]) {
      escalations += 1;
      errors.push(
        `escalation_blocked:${key}.${c.claimedGrade}>${actual}`);
    } else if (RANK[c.claimedGrade] < RANK[actual]) {
      downgrades += 1;
    }
  }
  return { errors, escalations, downgrades,
    checked: (checks || []).length };
}
export function evaluateGrants(grants) {
  const errors = [];
  for (const g of grants || []) {
    if (g.grantor !== 'commander') {
      errors.push(`grant_grantor_blocked:${g.grantor}`);
    }
    if (g.seat === '*' || g.operation === '*') {
      errors.push('grant_wildcard_blocked'); continue;
    }
    if (!SEATS.includes(g.seat)) {
      errors.push(`grant_seat_unknown:${g.seat}`); continue;
    }
    if (!OPERATIONS.includes(g.operation)) {
      errors.push(`grant_operation_unknown:${g.operation}`);
      continue;
    }
    if (!GRADES.includes(g.grade)) {
      errors.push(`grant_grade_unknown:${g.grade}`); continue;
    }
    if (g.grade === 'execute' || g.grade === 'view-full' ||
      RANK[g.grade] > RANK[gradeFor(g.seat, g.operation)]) {
      errors.push(
        `grant_exceeds_cell:${g.seat}.${g.operation}.${g.grade}`);
    }
    if (!Number.isInteger(g.hours) ||
      g.hours < GRANT_HOURS_MIN || g.hours > GRANT_HOURS_MAX) {
      errors.push(`grant_hours_blocked:${g.hours}`);
    }
    if (g.permanent) errors.push('grant_permanent_blocked');
    if (g.delegatedFrom) {
      errors.push('grant_redelegate_blocked');
    }
  }
  return { errors, granted: 0 };
}

export function accessMatrixSpecs() {
  return shardTransferSpecs().map((s) => {
    const spec = {
      seq: s.seq, step: s.step, slipId: s.slipId,
      depsCount: s.depsCount, expectedReceipts: s.expectedReceipts,
      ruler: s.ruler, registrar: s.registrar,
      slipFingerprint: s.slipFingerprint,
      shardTransferFingerprint: s.shardTransferFingerprint,
      accessMatrixPolicy: ACCESS_MATRIX_POLICY,
      operations: [...OPERATIONS],
    };
    spec.accessMatrixFingerprint = sha(JSON.stringify(
      ['access-matrix', spec.slipId,
        spec.shardTransferFingerprint, spec.registrar]))
      .slice(0, 12);
    return spec;
  });
}

const seenRefs = new Map();
export function receiptDispatchRegistrationAccessMatrixGate(
  rawInput = {}) {
  const input = rawInput || {};
  const errors = [];
  const CLAIM_KEYS = { closed: 'closed_claim',
    accepted: 'closed_claim', dispatched: 'dispatched_claim',
    registeredClaim: 'registered_claim',
    granted: 'granted_claim', authorized: 'authorized_claim',
    executed: 'executed_claim',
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
    else if (!ACCESS_MATRIX_FIELDS.includes(k) &&
      !CLAIM_KEYS[k]) {
      errors.push(`extra_field:${k}`);
    }
  }
  for (const f of ['checker', 'audience', 'level', 'purpose',
    'accessMatrixRef', 'reason', 'saltRef']) {
    if (!input[f]) {
      errors.push(f === 'purpose' ? 'purpose_missing'
        : f === 'reason' ? 'reason_missing'
          : `access_matrix_missing_field:${f}`);
    }
  }
  if (input.checker && input.checker !== CHECKER) {
    errors.push(`checker_blocked:${input.checker}`);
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
  if (!ACCESS_MATRIX_TYPES.includes(type)) {
    errors.push(`type_unknown:${type}`);
  } else if ((level === 'summary') !== (type === 'summary')) {
    errors.push(`type_unknown:${type}-for-${level}`);
  }
  const mode = input.mode || 'plan';
  if (!ACCESS_MATRIX_MODES.includes(mode)) {
    errors.push(`mode_blocked:${mode}`);
  }
  if (input.saltRef && input.saltRef !== SALT_REF) {
    errors.push(`salt_ref_blocked:${input.saltRef}`);
  }
  const checks = input.checks || [];
  if (input.checks !== undefined && !checks.length) {
    errors.push('checks_empty');
  }
  if (checks.length > CHECKS_CAP) errors.push('checks_over_cap');
  const checkEval = evaluateChecks(checks);
  errors.push(...checkEval.errors);
  const grantEval = evaluateGrants(input.grants || []);
  errors.push(...grantEval.errors);
  const approval = input.approval;
  let approved = false;
  if (approval !== undefined) {
    if (approval.approver &&
      approval.approver !== ACCESS_MATRIX_APPROVER) {
      errors.push(`approver_blocked:${approval.approver}`);
    }
    if (approval.approver === input.checker) {
      errors.push('self_approve_blocked');
    }
    if (approval.decision !== 'approve') {
      errors.push('approval_not_approve');
    }
    if (approval.conditional) errors.push('approval_conditional');
    if (!approval.letterRef) {
      errors.push('approval_letter_missing');
    } else if (approval.letterRef === input.accessMatrixRef) {
      errors.push('approval_letter_reused');
    }
    approved = errors.length === 0;
  }
  if (input.approver &&
    input.approver !== ACCESS_MATRIX_APPROVER) {
    errors.push(`approver_blocked:${input.approver}`);
  }
  if ((input.scanCount ?? 1) > ACCESS_MATRIX_RATE_CAP) {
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
  for (const f of input.accessMatrixOutputFields || []) {
    if (!ACCESS_MATRIX_OUTPUT_FIELDS.includes(f)) {
      errors.push(`access_matrix_output_extra_field:${f}`);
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
  const specs = accessMatrixSpecs();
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
    if (steps.length > ACCESS_MATRIX_STEP_CAP) {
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
  const counts = matrixCounts();
  let verify = null;
  const presented = input.presentedCounts;
  if (mode === 'verify') {
    if (!presented || typeof presented !== 'object') {
      errors.push('presented_missing');
    } else {
      for (const k of Object.keys(presented)) {
        if (!ACCESS_MATRIX_OUTPUT_FIELDS.includes(k)) {
          errors.push(`presented_extra_field:${k}`);
        }
      }
      const mismatched = ACCESS_MATRIX_OUTPUT_FIELDS.filter(
        (f) => presented[f] !== counts[f]);
      if (mismatched.length) {
        errors.push(`presented_mismatch:${mismatched.join(',')}`);
      }
      verify = { mismatched, exact: mismatched.length === 0 };
    }
  } else if (presented) {
    errors.push('presented_in_plan');
  }
  const upstreamRef = 'am-up-' + sha(JSON.stringify([
    input.accessMatrixRef, audience, level, input.purpose,
    [...chosen].sort(), [...registered].sort(),
    [...completed].sort()])).slice(0, 12);
  const view = receiptDispatchRegistrationWatermarkGate({
    watermarker: 'liudi-s6', audience, level,
    purpose: input.purpose || 'access-matrix-view',
    watermarkRef: upstreamRef, reason: 'access-matrix-view',
    type, mode: 'embed',
    steps: type === 'detail' ? [...chosen] : undefined,
    registered, completed, saltRef: WATERMARK_SALT_REF,
    manifest: manifestFor([...chosen].filter((st) => spec[st])),
    approval: { approver: 'commander', decision: 'approve',
      conditional: false, letterRef: 'CMD-AM-UP-1' },
  });
  const queued = !!(input.night || input.offline);
  if (!view.valid && errors.length === 0) {
    errors.push('upstream_view_invalid');
  }
  const withinEdges = [...chosen].reduce((a, st) => a +
    depsOf[st].filter((d) => chosen.has(d)).length, 0);
  const danglingEdges = [...chosen].reduce((a, st) => a +
    depsOf[st].filter((d) => !chosen.has(d)).length, 0);
  const fingerprint = sha(JSON.stringify([
    input.checker, audience, level, input.purpose,
    input.accessMatrixRef, input.reason, type, mode,
    [...chosen].sort(), expectedSum, checks, input.grants || [],
    [...registered].sort(), [...completed].sort(),
    input.presentedCounts || null,
  ])).slice(0, 12);
  let duplicate = false;
  if (errors.length === 0 && input.accessMatrixRef) {
    const prior = seenRefs.get(input.accessMatrixRef);
    if (prior && prior !== fingerprint) {
      errors.push('access_matrix_ref_reused');
    } else if (prior) duplicate = true;
    else seenRefs.set(input.accessMatrixRef, fingerprint);
  }
  if (input.replayCheck &&
    input.replayCheck.accessMatrixRef &&
    input.replayCheck.fingerprint &&
    seenRefs.has(input.replayCheck.accessMatrixRef) &&
    seenRefs.get(input.replayCheck.accessMatrixRef) !==
      input.replayCheck.fingerprint &&
    input.replayCheck.accessMatrixRef !==
      input.accessMatrixRef) {
    errors.push('access_matrix_ref_reused');
  }
  const finalValid = errors.length === 0;
  const active = finalValid && !queued;
  return {
    valid: finalValid, queued, duplicate, approved,
    proposeOnly: !approved, mode,
    matched: active ? chosen.size : 0,
    marked: active ? view.marked : 0,
    suppressed: active ? view.suppressed : 0,
    matrixCounts: active ? counts : null,
    checked: active ? checkEval.checked : 0,
    escalations: checkEval.escalations,
    downgrades: active ? checkEval.downgrades : 0,
    summary: active ? view.summary : null,
    suppressedCells: active ? view.suppressedCells : 0,
    verify: active ? verify : null,
    expectedSum: finalValid ? expectedSum : 0,
    withinAccessMatrixEdges: withinEdges, danglingEdges,
    partialAccessMatrix: chosen.size > 0 && chosen.size < 13,
    granted: false, authorized: false, executed: false,
    closed: false, nextBatchUnlocked: 0, executable: false,
    manifest: manifestFor([...chosen].filter((st) => spec[st])),
    fingerprint, errors,
  };
}

function scenarios() {
  const specs = accessMatrixSpecs();
  const S = specs.map((s) => s.step);
  const part = S.slice(0, 3);
  const appr = { approver: 'commander', decision: 'approve',
    conditional: false, letterRef: 'CMD-AM-1' };
  let n = 0;
  const base = (over = {}) => ({
    checker: 'liudi-s6', audience: 'liudi-s1', level: 'masked',
    purpose: 'share-registration-view',
    accessMatrixRef: `access-matrix-${++n}`,
    reason: 'audience-view', type: 'detail', mode: 'plan',
    steps: S, saltRef: SALT_REF, manifest: manifestFor(S),
    approval: appr, ...over });
  const counts = matrixCounts();
  const sixWay = [
    { seat: 'commander', operation: 'query',
      claimedGrade: 'approve' },
    { seat: 'liudi-s6', operation: 'query',
      claimedGrade: 'propose' },
    { seat: 'liudi-s1', operation: 'query',
      claimedGrade: 'view-masked' },
    { seat: 'james', operation: 'query',
      claimedGrade: 'view-summary' },
    { seat: 'public', operation: 'query',
      claimedGrade: 'deny' },
    { seat: 'commander', operation: 'export',
      claimedGrade: 'deny' },
  ];
  const list = [
    ['all-registered-masked', base()],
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
    ['check-six-way', base({ checks: sixWay })],
    ['check-downgrade', base({ checks: [
      { seat: 'liudi-s6', operation: 'export',
        claimedGrade: 'view-masked' }] })],
    ['grant-720h', base({ grants: [{ grantor: 'commander',
      seat: 'liudi-s1', operation: 'query',
      grade: 'view-masked', hours: 720 }] })],
    ['grant-1h', base({ grants: [{ grantor: 'commander',
      seat: 'james', operation: 'query',
      grade: 'view-summary', hours: 1 }] })],
    ['verify-exact', base({ mode: 'verify',
      presentedCounts: counts })],
    ['field-subset', base({ payloadFields: ['state'],
      accessMatrixOutputFields: ['cells', 'approve',
        'execute'] })],
    ['rate-boundary', base({ scanCount: 10 })],
    ['night-queued', base({ night: true })],
    ['offline-queued', base({ offline: true })],
    // 挡景逐名
    ['checker-wrong', base({ checker: 'liudi-s1' })],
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
    ['mode-unknown', base({ mode: 'grant' })],
    ['purpose-missing', base({ purpose: undefined })],
    ['reason-missing', base({ reason: undefined })],
    ['salt-ref-unknown', base({ saltRef: 'saltref:other' })],
    ['salt-value', base({ saltValue: 'x' })],
    ['mapping', base({ mapping: {} })],
    ['esc-james-full', base({ checks: [{ seat: 'james',
      operation: 'query', claimedGrade: 'view-full' }] })],
    ['esc-james-approve', base({ checks: [{ seat: 'james',
      operation: 'query', claimedGrade: 'approve' }] })],
    ['esc-seat-approve', base({ checks: [{ seat: 'liudi-s1',
      operation: 'query', claimedGrade: 'approve' }] })],
    ['esc-seat-propose', base({ checks: [{ seat: 'liudi-s2',
      operation: 'query', claimedGrade: 'propose' }] })],
    ['esc-seat-full', base({ checks: [{ seat: 'liudi-s3',
      operation: 'query', claimedGrade: 'view-full' }] })],
    ['esc-registrar-approve', base({ checks: [{
      seat: 'liudi-s6', operation: 'query',
      claimedGrade: 'approve' }] })],
    ['esc-registrar-full', base({ checks: [{
      seat: 'liudi-s6', operation: 'query',
      claimedGrade: 'view-full' }] })],
    ['esc-public-masked', base({ checks: [{ seat: 'public',
      operation: 'query', claimedGrade: 'view-masked' }] })],
    ['esc-public-summary', base({ checks: [{ seat: 'public',
      operation: 'query', claimedGrade: 'view-summary' }] })],
    ['esc-commander-full', base({ checks: [{
      seat: 'commander', operation: 'query',
      claimedGrade: 'view-full' }] })],
    ['execute-commander', base({ checks: [{
      seat: 'commander', operation: 'query',
      claimedGrade: 'execute' }] })],
    ['execute-registrar', base({ checks: [{
      seat: 'liudi-s6', operation: 'query',
      claimedGrade: 'execute' }] })],
    ['wildcard-seat', base({ checks: [{ seat: '*',
      operation: 'query', claimedGrade: 'deny' }] })],
    ['wildcard-operation', base({ checks: [{
      seat: 'liudi-s1', operation: '*',
      claimedGrade: 'deny' }] })],
    ['check-seat-unknown', base({ checks: [{ seat: 'nobody',
      operation: 'query', claimedGrade: 'deny' }] })],
    ['check-operation-unknown', base({ checks: [{
      seat: 'liudi-s1', operation: 'teleport',
      claimedGrade: 'deny' }] })],
    ['check-grade-unknown', base({ checks: [{
      seat: 'liudi-s1', operation: 'query',
      claimedGrade: 'superuser' }] })],
    ['check-duplicate', base({ checks: [sixWay[2], sixWay[2]] })],
    ['checks-empty', base({ checks: [] })],
    ['grant-grantor-wrong', base({ grants: [{
      grantor: 'liudi-s6', seat: 'liudi-s1',
      operation: 'query', grade: 'view-masked', hours: 24 }] })],
    ['grant-exceeds-seat', base({ grants: [{
      grantor: 'commander', seat: 'liudi-s1',
      operation: 'query', grade: 'propose', hours: 24 }] })],
    ['grant-james-full', base({ grants: [{
      grantor: 'commander', seat: 'james',
      operation: 'query', grade: 'view-full', hours: 24 }] })],
    ['grant-execute', base({ grants: [{
      grantor: 'commander', seat: 'commander',
      operation: 'query', grade: 'execute', hours: 24 }] })],
    ['grant-wildcard', base({ grants: [{
      grantor: 'commander', seat: '*', operation: 'query',
      grade: 'deny', hours: 24 }] })],
    ['grant-hours-zero', base({ grants: [{
      grantor: 'commander', seat: 'liudi-s1',
      operation: 'query', grade: 'view-masked', hours: 0 }] })],
    ['grant-hours-over', base({ grants: [{
      grantor: 'commander', seat: 'liudi-s1',
      operation: 'query', grade: 'view-masked', hours: 721 }] })],
    ['grant-permanent', base({ grants: [{
      grantor: 'commander', seat: 'liudi-s1',
      operation: 'query', grade: 'view-masked', hours: 24,
      permanent: true }] })],
    ['grant-redelegate', base({ grants: [{
      grantor: 'commander', seat: 'liudi-s1',
      operation: 'query', grade: 'view-masked', hours: 24,
      delegatedFrom: 'liudi-s2' }] })],
    ['verify-missing', base({ mode: 'verify' })],
    ['verify-approve-tamper', base({ mode: 'verify',
      presentedCounts: { ...counts, approve: 30 } })],
    ['verify-execute-tamper', base({ mode: 'verify',
      presentedCounts: { ...counts, execute: 1 } })],
    ['verify-deny-tamper', base({ mode: 'verify',
      presentedCounts: { ...counts, deny: 0 } })],
    ['verify-extra-field', base({ mode: 'verify',
      presentedCounts: { ...counts, cellsBody: [] } })],
    ['presented-in-plan', base({ presentedCounts: counts })],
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
    ['output-extra-cells', base({
      accessMatrixOutputFields: ['cellsBody'] })],
    ['output-extra-dedupe', base({
      accessMatrixOutputFields: ['dedupeCode'] })],
    ['rate-over', base({ scanCount: 11 })],
    ['ack-claim', base({ ack: true })],
    ['granted-claim', base({ granted: true })],
    ['authorized-claim', base({ authorized: true })],
    ['executed-claim', base({ executed: true })],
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
    suppressed: r.suppressed, matrixCounts: r.matrixCounts,
    checked: r.checked, escalations: r.escalations,
    downgrades: r.downgrades, summary: r.summary,
    suppressedCells: r.suppressedCells, verify: r.verify,
    expectedSum: r.expectedSum,
    withinAccessMatrixEdges: r.withinAccessMatrixEdges,
    danglingEdges: r.danglingEdges,
    partialAccessMatrix: r.partialAccessMatrix,
    granted: r.granted, authorized: r.authorized,
    closed: r.closed, nextBatchUnlocked: r.nextBatchUnlocked,
    errors: r.errors });
  const out = list.map(([id, input]) => shape(id,
    receiptDispatchRegistrationAccessMatrixGate(input)));
  const dupInput = base({
    accessMatrixRef: 'access-matrix-dup-1' });
  receiptDispatchRegistrationAccessMatrixGate(dupInput);
  out.push(shape('duplicate-idempotent',
    receiptDispatchRegistrationAccessMatrixGate(dupInput)));
  out.push(shape('access-matrix-ref-reused',
    receiptDispatchRegistrationAccessMatrixGate(
      base({ accessMatrixRef: 'access-matrix-dup-1',
        purpose: 'other-purpose' }))));
  out.push(shape('approval-letter-reused',
    receiptDispatchRegistrationAccessMatrixGate(
      base({ accessMatrixRef: 'access-matrix-letter-1',
        approval: { ...appr,
          letterRef: 'access-matrix-letter-1' } }))));
  return out;
}

export function buildReceiptDispatchRegistrationAccessMatrix() {
  const specs = accessMatrixSpecs();
  const tc = tierChecks();
  const counts = matrixCounts();
  const totals = {
    slips: specs.length,
    expectedReceipts: specs.reduce(
      (a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 36, priceReceiptOutsideChain: 1,
    accessMatrixFingerprintsUnique: new Set(
      specs.map((s) => s.accessMatrixFingerprint)).size,
    shardTransferFingerprintsUnique: new Set(
      specs.map((s) => s.shardTransferFingerprint)).size,
    dependencyEdges: slips().reduce((a, s) => a + s.deps.length, 0),
    payloadFieldCount: RESULT_FIELDS.length,
    accessMatrixOutputFieldCount:
      ACCESS_MATRIX_OUTPUT_FIELDS.length,
    accessMatrixStepCap: ACCESS_MATRIX_STEP_CAP,
    operations: counts.operations, seats: counts.seats,
    cells: counts.cells, approve: counts.approve,
    propose: counts.propose, viewMasked: counts.viewMasked,
    viewSummary: counts.viewSummary, deny: counts.deny,
    execute: counts.execute, viewFull: counts.viewFull,
    matrixChecksum: counts.matrixChecksum,
    manifestChecksum: manifestFor(specs.map((s) => s.step)).checksum,
    fullRegisteredReady: Object.values(deriveStates(
      specs.map((s) => s.step))).filter((v) => v === 'ready').length,
    tierChecksPassed: tc.filter((x) => x.found).length,
    tierChecksTotal: tc.length,
    totalFingerprint: sha(JSON.stringify(
      specs.map((s) => s.accessMatrixFingerprint)))
      .slice(0, 12),
  };
  return {
    package: 'package-panel-receipt-dispatch-registration-access-matrix-precondition',
    operator: 'liudi-s6', organ: 'membership+panel',
    judgement: 'receipt-dispatch-registration-access-matrix-precondition-awaiting-grants',
    synthetic: true, appendReady: false, price: null,
    pending_unique_total: null, ruling: null,
    accessMatrixSpecs: specs, tiers: TIERS, tierChecks: tc,
    scenarios: scenarios(), totals,
    trueRegistered: 0, trueGranted: 0, trueDispatched: 0,
    counted: 0, closed: 0, nextBatchUnlocked: 0,
    appendedDrafts: '0/15', litDrafts: '0/15',
    boundary: { applied: false, appendedToBody: false,
      panelLit: false, deployed: false, publicOpen: false,
      charging: false, registeredOnBus: false, executed: false,
      accepted: false, cardShown: false, announced: false,
      scriptWritten: false, registered: false,
      granted: false, authorized: false,
      credentialTouched: false, deleted: false },
  };
}

export function validateReceiptDispatchRegistrationAccessMatrix(s) {
  const errors = [];
  if (s.totals.slips !== 13) errors.push('slips_not_13');
  if (s.totals.expectedReceipts !== 363) {
    errors.push('expected_not_363');
  }
  if (s.totals.accessMatrixFingerprintsUnique !== 13) {
    errors.push('access_matrix_fingerprints_not_unique');
  }
  if (s.totals.cells !== 279 || s.totals.execute !== 0 ||
    s.totals.viewFull !== 0) {
    errors.push('matrix_cells_not_279_no_execute');
  }
  if (s.totals.fullRegisteredReady !== 1) {
    errors.push('full_registered_ready_not_1');
  }
  if (s.totals.tierChecksPassed !== s.totals.tierChecksTotal) {
    errors.push('tier_checks_not_all_found');
  }
  if (s.price !== null) errors.push('price_not_null');
  if (s.trueRegistered !== 0 || s.trueGranted !== 0 ||
    s.trueDispatched !== 0 || s.counted !== 0 || s.closed !== 0) {
    errors.push('true_state_not_zero');
  }
  for (const [k, v] of Object.entries(s.boundary)) {
    if (v !== false) errors.push(`boundary_not_false:${k}`);
  }
  return errors;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--grant')) {
    console.error('refused: precondition only, no true grant');
    process.exit(2);
  }
  const s = buildReceiptDispatchRegistrationAccessMatrix();
  const errors =
    validateReceiptDispatchRegistrationAccessMatrix(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'package-panel-receipt-dispatch-registration-access-matrix-precondition-status-2026-12-23.json',
      dir), JSON.stringify(s, null, 2));
  }
  console.log(JSON.stringify({ totals: s.totals,
    scenarios: s.scenarios.map((x) => [x.id, x.valid, x.matched,
      x.marked, x.suppressed, x.matrixCounts && x.matrixCounts.cells,
      x.checked, x.escalations, x.expectedSum,
      x.withinAccessMatrixEdges, x.danglingEdges,
      x.partialAccessMatrix, x.errors]),
    errors }, null, 2));
  process.exit(errors.length ? 1 : 0);
}
