// 套餐派单登记幂等键前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入登记乐观并发 optimisticSpecs()/OPERATIONS/
//        SEATS、登记水印 receiptDispatchRegistrationWatermarkGate()/
//        manifestFor()/RESULT_FIELDS/TIERS/tierChecks()/SALT_REF、
//        登记查询 deriveStates() 与登记 slips() 依赖边——13单
//        S6-ORD-R01..R13、预期回执363封（不与台账36封混计，
//        价格1封链外单独）、全登记ready只dispatch1单；四档正本
//        PACKAGE_FOUR_TIERS.md 经 tierChecks 回读核对19/19
//        （CMD20261223061，旧三档作废，中档=个人开发者）；价格
//        与全部数值（容量/互联台数/群数量/入门数据源数量等）
//        会员系统自主设置不写死、改数值不重新发布版本，表内为
//        当前默认值（James 16:23/16:26/16:28/16:31）；幂等键仅
//        SIM-ONLY 本地呈递尝试集与已存键集测算（真登记0真去重0
//        真应用0，不持有盐值不外发不外带键本体，幂等键齐不证明
//        真存储已有幂等表或下游真回原结果）；price=null；不复制
//        乐观并发/限流/矩阵/分片/水印/脱敏/查询/登记判定不改
//        上游本体（7,522,363B未动），只判13单登记幂等键面，视图
//        行真调用上游水印闸取标记行、依赖边 slips()真取
//  输出：幂等键规格13单逐单12字段（序/步/单号/依赖数/预期回执
//        /裁席/登记席/单指纹/乐观并发指纹/幂等策略/键作用域规则
//        /幂等键指纹），预期回执363封；幂等键闸12闸提案（核查只
//        认liudi-s6、批准只认指挥官approve非附条件+独立letterRef
//        不复用idempotencyRef、自批挡；受众指挥官/James/其余五
//        席，公开未知本席自发挡；级别承水印闸full只指挥官、
//        masked只其余五席、James只summary，级别受众不对版整拒；
//        写席只认liudi-s6与指挥官，James只汇总、同席/公开/未知
//        作写席整拒；写入必带客户端生幂等键，缺键/服务端生键整
//        拒、键长8-128字符集钉版；作用域绑写席+操作+单号，跨席
//        跨操作跨单复用整拒；同作用域同键同载荷摘要重放回原结
//        果不重复应用，同键异载荷冲突整拒具名；在途同键重复不
//        双执行计inFlight、失败键不存结果可重试；保留默认168小
//        时上限720，过期完成键按新尝试标expired、宣称过期仍回
//        原结果整拒；只读query带键整拒；输出白名单11字段不带键
//        本体/防重码/letterRef/证据；缺单标partialIdempotencyKey；
//        整批一错全拒；原因+用途必填；载荷白名单7字段；单次上
//        限13单/尝试26条、限速10；夜里离线挂队不测算；重复幂
//        等idempotencyRef异参复用挡；只读不改状态不产生ack不宣
//        称已去重已应用）；判定 receipt-dispatch-registration-
//        idempotency-key-precondition-awaiting-keys
//  字段：idempotencySpecs[]；tiers[]；tierChecks[]；
//        scenarios[]；totals；trueRegistered=0；
//        trueDeduped=0；trueDispatched=0；counted=0；
//        closed=0；nextBatchUnlocked=0；appendedDrafts=0/15；
//        litDrafts=0/15；pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted/deduped/executed/registered/
//        credentialTouched/deleted=false
//  错误态：idempotency_missing_field:*/checker_blocked:*/
//        approver_blocked:*/self_approve_blocked/
//        audience_blocked:*/level_blocked:*/
//        level_audience_mismatch:*/mode_blocked:*/
//        missing_key_blocked:*/key_length_blocked:*/
//        key_charset_blocked:*/server_generated_key_blocked/
//        query_key_blocked:*/operation_unknown:*/
//        payload_digest_missing:*/payload_digest_blocked:*/
//        payload_conflict:*/cross_scope_key_reuse:*/
//        expired_replay_claim/retention_blocked:*/
//        writer_blocked:*/attempt_unknown:*/
//        attempt_outside_steps:*/attempts_empty/
//        attempts_over_cap/attempt_extra_field:*/
//        stored_unknown:*/stored_operation_unknown:*/
//        stored_writer_blocked:*/stored_status_unknown:*/
//        stored_age_blocked:*/stored_duplicate:*/
//        stored_extra_field:*/presented_missing/
//        presented_mismatch:*/presented_extra_field:*/
//        presented_in_plan/completed_without_registration:*/
//        step_unknown:*/steps_missing/steps_empty/
//        steps_over_cap/step_duplicate:*/summary_with_steps/
//        idempotency_output_extra_field:*/type_unknown:*/
//        reason_missing/purpose_missing/approval_not_approve/
//        approval_conditional/approval_letter_missing/
//        approval_letter_reused/manifest_rows_drift/
//        manifest_expected_drift/manifest_checksum_drift/
//        payload_extra_field:*/rate_over_cap/ack_claim/
//        overwrite_claim/delete_claim/tier_unknown:*/
//        tier_calibre_mismatch:*/values_hardcoded_claim/
//        price_hardcoded_claim/closed_claim/dispatched_claim/
//        registered_claim/deduped_claim/applied_claim/
//        executed_claim/external_destination_claim/
//        charging_claim/executable_claim/credential_key:*/
//        price_field/extra_field:*/idempotency_ref_reused
//  验收数：verify-package-panel-receipt-dispatch-registration-
//        idempotency-key-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不真去重不真应用不派发不
//       预告不弹卡不追加本体不点亮不部署不公开不收费不删除不自
//       销账不碰凭证值不外发不外带键本体；幂等键齐≠已去重≠已
//       应用≠已登记≠已派发≠已计入≠已追加≠已点亮≠已销账≠下批
//       解锁≠可收费≠已删除；已存键集是呈递提案，不证明真存储已
//       有幂等表，重放判定不证明下游真回原结果；12闸/核查批准写
//       席分级/键长8-128字符集/作用域绑席位操作单号/同键异载荷
//       冲突/在途不双执行/失败可重试/保留168-720过期按新/客户端
//       生键/query不带键/partialIdempotencyKey标记/限速10/登记落
//       点待指挥官裁；价格数值会员系统自主设置不写死，具体数按发
//       达国家收入+大厂对比+先收未来钱定（James未定），军师API
//       不外卖，真盐值创建/保管升James保留域。
// 真缺口：乐观并发只判版本CAS与盲写挡，限流只判三层配额，各登记
// 面闸只各自声明ref异参复用挡一句——13单登记幂等键面此前无一处
// 实算（网络重试同请求再来会不会重复登记/同键换载荷怎样挡/键跨
// 席跨操作跨单复用/在途未完重复请求双执行/失败后同键能不能重试
// /键保留多久过期重放怎样判/谁生键/只读查询要不要键）；同名件施
// 工前文件0、开关账「套餐派单登记幂等」命中0（ERP/备份同名件判
// 各自单，不混）。本包真调用上游水印闸取视图行，本地幂等实算，
// 不复制乐观并发/限流/矩阵/分片/水印/脱敏/查询/登记判定、不改上
// 游本体、不持有盐值、不外带键本体。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { optimisticSpecs, OPERATIONS as OPTIMISTIC_OPERATIONS,
  SEATS }
  from './package-panel-receipt-dispatch-registration-optimistic-concurrency-precondition-core.mjs';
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
export const IDEMPOTENCY_FIELDS = ['checker', 'approver',
  'audience', 'level', 'purpose', 'idempotencyRef', 'reason',
  'type', 'mode', 'steps', 'registered', 'completed', 'manifest',
  'approval', 'scanCount', 'night', 'offline', 'payloadFields',
  'idempotencyOutputFields', 'attempts', 'storedKeys',
  'retentionHours', 'saltRef', 'presentedIdempotency',
  'tierClaim', 'replayCheck', 'calibreClaim', 'ack', 'overwrite',
  'deletePrior'];
export const IDEMPOTENCY_TYPES = ['detail', 'summary'];
export const IDEMPOTENCY_MODES = ['plan', 'verify'];
export const CHECKER = 'liudi-s6';
export const IDEMPOTENCY_APPROVER = 'commander';
export { AUDIENCES, LEVELS, LEVEL_FOR, RESULT_FIELDS, TIERS,
  tierChecks, manifestFor, optimisticSpecs, SEATS };
export const SALT_REF = WATERMARK_SALT_REF;
export const OPERATIONS = [...OPTIMISTIC_OPERATIONS,
  'idempotency-key'];
export const WRITE_SEATS = ['liudi-s6', 'commander'];
export const KEY_MIN = 8;
export const KEY_MAX = 128;
export const KEY_CHARSET = /^[A-Za-z0-9._:-]+$/;
export const RETENTION_DEFAULT_HOURS = 168;
export const RETENTION_MAX_HOURS = 720;
export const STORED_STATUSES = ['completed', 'in-flight',
  'failed'];
export const IDEMPOTENCY_OUTPUT_FIELDS = ['steps', 'attempts',
  'newAttempts', 'replays', 'inFlight', 'expired',
  'failedRetryable', 'willExecute', 'retentionHours',
  'executeAttempts', 'idempotencyChecksum'];
export const IDEMPOTENCY_POLICY =
  'client-key-scope-writer-operation-step-replay-original';
export const IDEMPOTENCY_STEP_CAP = 13;
export const IDEMPOTENCY_RATE_CAP = 10;
export const ATTEMPT_CAP = 26;

export function payloadDigestFor(step, operation = 'registration') {
  return sha(JSON.stringify(['payload', step, operation]))
    .slice(0, 16);
}
export function defaultAttempts(steps, completed = []) {
  return steps.filter((st) => !completed.includes(st))
    .map((st) => ({ step: st, operation: 'registration',
      writer: CHECKER, idempotencyKey: `idem-${st}-v1-key`,
      payloadDigest: payloadDigestFor(st),
      keyOrigin: 'client' }));
}
const scopeOf = (a) =>
  `${a.writer || CHECKER}|${a.operation || 'registration'}|${a.step}`;
export function evaluateIdempotency(attempts, steps,
  storedKeys = [], retentionHours = RETENTION_DEFAULT_HOURS) {
  const stored = new Map();
  for (const s of storedKeys || []) {
    stored.set(`${scopeOf(s)}|${s.idempotencyKey}`, s);
  }
  const batch = new Map();
  let newAttempts = 0; let replays = 0; let inFlight = 0;
  let expired = 0; let failedRetryable = 0;
  for (const a of attempts || []) {
    const id = `${scopeOf(a)}|${a.idempotencyKey}`;
    const priorBatch = batch.get(id);
    if (priorBatch) { replays += 1; continue; }
    batch.set(id, a);
    const hit = stored.get(id);
    if (!hit) { newAttempts += 1; continue; }
    if (hit.status === 'in-flight') { inFlight += 1; continue; }
    if (hit.status === 'failed') {
      failedRetryable += 1; newAttempts += 1; continue;
    }
    if ((hit.ageHours || 0) > retentionHours) {
      expired += 1; newAttempts += 1; continue;
    }
    replays += 1;
  }
  const counts = { steps: steps.length,
    attempts: (attempts || []).length,
    newAttempts, replays, inFlight, expired, failedRetryable,
    willExecute: newAttempts, retentionHours,
    executeAttempts: 0 };
  counts.idempotencyChecksum = sha(JSON.stringify(
    [counts.steps, counts.attempts,
      counts.newAttempts, counts.replays, counts.inFlight,
      counts.expired, counts.failedRetryable, counts.willExecute,
      counts.retentionHours, counts.executeAttempts]))
    .slice(0, 12);
  return { counts, newAttempts, replays, inFlight, expired,
    failedRetryable, willExecute: newAttempts };
}
export function idempotencyCounts(steps, completed = [],
  storedKeys = [], retentionHours = RETENTION_DEFAULT_HOURS) {
  return evaluateIdempotency(
    defaultAttempts(steps, completed), steps, storedKeys,
    retentionHours).counts;
}

export function idempotencySpecs() {
  return optimisticSpecs().map((s) => {
    const spec = {
      seq: s.seq, step: s.step, slipId: s.slipId,
      depsCount: s.depsCount, expectedReceipts: s.expectedReceipts,
      ruler: s.ruler, registrar: s.registrar,
      slipFingerprint: s.slipFingerprint,
      optimisticFingerprint: s.optimisticFingerprint,
      idempotencyPolicy: IDEMPOTENCY_POLICY,
      keyScopeRule: 'writer+operation+step+client-key',
    };
    spec.idempotencyFingerprint = sha(JSON.stringify(
      ['idempotency-key', spec.slipId,
        spec.optimisticFingerprint, spec.registrar]))
      .slice(0, 12);
    return spec;
  });
}

const seenRefs = new Map();
function keyErrors(key, step, errors, prefix = '') {
  if (!key) {
    errors.push(`missing_key_blocked:${step}`); return false;
  }
  if (typeof key !== 'string' || key.length < KEY_MIN ||
    key.length > KEY_MAX) {
    errors.push(`key_length_blocked:${step}.${String(key).length}`);
    return false;
  }
  if (!KEY_CHARSET.test(key)) {
    errors.push(`key_charset_blocked:${step}`); return false;
  }
  return true;
}
function digestErrors(digest, step, errors) {
  if (!digest) {
    errors.push(`payload_digest_missing:${step}`); return false;
  }
  if (typeof digest !== 'string' ||
    !/^[0-9a-f]{8,64}$/.test(digest)) {
    errors.push(`payload_digest_blocked:${step}`); return false;
  }
  return true;
}
export function receiptDispatchRegistrationIdempotencyGate(
  rawInput = {}) {
  const input = rawInput || {};
  const errors = [];
  const CLAIM_KEYS = { closed: 'closed_claim',
    accepted: 'closed_claim', dispatched: 'dispatched_claim',
    registeredClaim: 'registered_claim',
    deduped: 'deduped_claim', applied: 'applied_claim',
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
    else if (!IDEMPOTENCY_FIELDS.includes(k) && !CLAIM_KEYS[k]) {
      errors.push(`extra_field:${k}`);
    }
  }
  for (const f of ['checker', 'audience', 'level', 'purpose',
    'idempotencyRef', 'reason', 'saltRef']) {
    if (!input[f]) {
      errors.push(f === 'purpose' ? 'purpose_missing'
        : f === 'reason' ? 'reason_missing'
          : `idempotency_missing_field:${f}`);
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
  if (!IDEMPOTENCY_TYPES.includes(type)) {
    errors.push(`type_unknown:${type}`);
  } else if ((level === 'summary') !== (type === 'summary')) {
    errors.push(`type_unknown:${type}-for-${level}`);
  }
  const mode = input.mode || 'plan';
  if (!IDEMPOTENCY_MODES.includes(mode)) {
    errors.push(`mode_blocked:${mode}`);
  }
  if (input.saltRef && input.saltRef !== SALT_REF) {
    errors.push(`salt_ref_blocked:${input.saltRef}`);
  }
  const retentionHours = input.retentionHours ??
    RETENTION_DEFAULT_HOURS;
  if (!Number.isInteger(retentionHours) || retentionHours < 1 ||
    retentionHours > RETENTION_MAX_HOURS) {
    errors.push(`retention_blocked:${retentionHours}`);
  }
  const specs = idempotencySpecs();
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
    if (steps.length > IDEMPOTENCY_STEP_CAP) {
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
  const chosenList = [...chosen];
  // 已存键集校验
  const storedKeys = input.storedKeys || [];
  const cleanStored = []; const seenStored = new Set();
  const keyScope = new Map(); // key -> scope (stored+attempts)
  for (const s of storedKeys) {
    for (const k of Object.keys(s)) {
      if (!['step', 'operation', 'writer', 'idempotencyKey',
        'payloadDigest', 'status', 'ageHours'].includes(k)) {
        errors.push(`stored_extra_field:${k}`);
      }
    }
    if (!spec[s.step]) {
      errors.push(`stored_unknown:${s.step}`); continue;
    }
    const operation = s.operation || 'registration';
    if (!OPERATIONS.includes(operation)) {
      errors.push(`stored_operation_unknown:${operation}`);
      continue;
    }
    const writer = s.writer || CHECKER;
    if (!WRITE_SEATS.includes(writer)) {
      errors.push(`stored_writer_blocked:${writer}`); continue;
    }
    if (!STORED_STATUSES.includes(s.status)) {
      errors.push(`stored_status_unknown:${s.status}`); continue;
    }
    const age = s.ageHours ?? 0;
    if (!Number.isInteger(age) || age < 0) {
      errors.push(`stored_age_blocked:${s.step}.${age}`); continue;
    }
    if (!keyErrors(s.idempotencyKey, s.step, errors)) continue;
    if (!digestErrors(s.payloadDigest, s.step, errors)) continue;
    const id = `${scopeOf({ ...s, writer, operation })}|` +
      s.idempotencyKey;
    if (seenStored.has(id)) {
      errors.push(`stored_duplicate:${s.step}`); continue;
    }
    seenStored.add(id);
    const priorScope = keyScope.get(s.idempotencyKey);
    const scope = scopeOf({ ...s, writer, operation });
    if (priorScope && priorScope !== scope) {
      errors.push(`cross_scope_key_reuse:${s.step}`); continue;
    }
    keyScope.set(s.idempotencyKey, scope);
    cleanStored.push({ ...s, writer, operation, ageHours: age });
  }
  const storedById = new Map(cleanStored.map((s) =>
    [`${scopeOf(s)}|${s.idempotencyKey}`, s]));
  // 尝试集校验
  const attempts = input.attempts !== undefined ? input.attempts
    : defaultAttempts(chosenList, completed);
  if (input.attempts !== undefined && !attempts.length &&
    chosenList.some((st) => !completed.includes(st))) {
    errors.push('attempts_empty');
  }
  if (attempts.length > ATTEMPT_CAP) {
    errors.push('attempts_over_cap');
  }
  const cleanAttempts = []; const batchById = new Map();
  for (const a of attempts) {
    for (const k of Object.keys(a)) {
      if (!['step', 'operation', 'writer', 'idempotencyKey',
        'payloadDigest', 'keyOrigin'].includes(k)) {
        errors.push(`attempt_extra_field:${k}`);
      }
    }
    if (!spec[a.step]) {
      errors.push(`attempt_unknown:${a.step}`); continue;
    }
    if (!chosen.has(a.step)) {
      errors.push(`attempt_outside_steps:${a.step}`); continue;
    }
    const operation = a.operation || 'registration';
    if (!OPERATIONS.includes(operation)) {
      errors.push(`operation_unknown:${operation}`); continue;
    }
    const writer = a.writer || CHECKER;
    if (!WRITE_SEATS.includes(writer)) {
      errors.push(`writer_blocked:${writer}`); continue;
    }
    if (a.keyOrigin && a.keyOrigin !== 'client') {
      errors.push('server_generated_key_blocked'); continue;
    }
    if (operation === 'query' && a.idempotencyKey) {
      errors.push(`query_key_blocked:${a.step}`); continue;
    }
    if (!keyErrors(a.idempotencyKey, a.step, errors)) continue;
    if (!digestErrors(a.payloadDigest, a.step, errors)) continue;
    const scope = scopeOf({ ...a, writer, operation });
    const priorScope = keyScope.get(a.idempotencyKey);
    if (priorScope && priorScope !== scope) {
      errors.push(`cross_scope_key_reuse:${a.step}`); continue;
    }
    keyScope.set(a.idempotencyKey, scope);
    const id = `${scope}|${a.idempotencyKey}`;
    const hit = storedById.get(id);
    if (hit && hit.payloadDigest !== a.payloadDigest) {
      errors.push(`payload_conflict:${a.step}`); continue;
    }
    const priorBatch = batchById.get(id);
    if (priorBatch &&
      priorBatch.payloadDigest !== a.payloadDigest) {
      errors.push(`payload_conflict:${a.step}`); continue;
    }
    if (!priorBatch) batchById.set(id, a);
    cleanAttempts.push({ ...a, writer, operation });
  }
  const evaluated = evaluateIdempotency(cleanAttempts, chosenList,
    cleanStored, Number.isInteger(retentionHours) &&
    retentionHours >= 1 && retentionHours <= RETENTION_MAX_HOURS
      ? retentionHours : RETENTION_DEFAULT_HOURS);
  const approval = input.approval;
  let approved = false;
  if (approval !== undefined) {
    if (approval.approver &&
      approval.approver !== IDEMPOTENCY_APPROVER) {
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
    } else if (approval.letterRef === input.idempotencyRef) {
      errors.push('approval_letter_reused');
    }
    approved = errors.length === 0;
  }
  if (input.approver &&
    input.approver !== IDEMPOTENCY_APPROVER) {
    errors.push(`approver_blocked:${input.approver}`);
  }
  if ((input.scanCount ?? 1) > IDEMPOTENCY_RATE_CAP) {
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
  for (const f of input.idempotencyOutputFields || []) {
    if (!IDEMPOTENCY_OUTPUT_FIELDS.includes(f)) {
      errors.push(`idempotency_output_extra_field:${f}`);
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
    if (input.calibreClaim.expiredStillReplay) {
      errors.push('expired_replay_claim');
    }
    if (input.calibreClaim.serverGeneratedKey) {
      errors.push('server_generated_key_blocked');
    }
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
  const counts = evaluated.counts;
  let verify = null;
  const presented = input.presentedIdempotency;
  if (mode === 'verify') {
    if (!presented || typeof presented !== 'object') {
      errors.push('presented_missing');
    } else {
      for (const k of Object.keys(presented)) {
        if (!IDEMPOTENCY_OUTPUT_FIELDS.includes(k)) {
          errors.push(`presented_extra_field:${k}`);
        }
      }
      const mismatched = IDEMPOTENCY_OUTPUT_FIELDS.filter(
        (f) => presented[f] !== counts[f]);
      if (mismatched.length) {
        errors.push(`presented_mismatch:${mismatched.join(',')}`);
      }
      verify = { mismatched, exact: mismatched.length === 0 };
    }
  } else if (presented) {
    errors.push('presented_in_plan');
  }
  const upstreamRef = 'ik-up-' + sha(JSON.stringify([
    input.idempotencyRef, audience, level, input.purpose,
    [...chosen].sort(), [...registered].sort(),
    [...completed].sort()])).slice(0, 12);
  const view = receiptDispatchRegistrationWatermarkGate({
    watermarker: 'liudi-s6', audience, level,
    purpose: input.purpose || 'idempotency-view',
    watermarkRef: upstreamRef, reason: 'idempotency-view',
    type, mode: 'embed',
    steps: type === 'detail' ? [...chosen] : undefined,
    registered, completed, saltRef: WATERMARK_SALT_REF,
    manifest: manifestFor([...chosen].filter((st) => spec[st])),
    approval: { approver: 'commander', decision: 'approve',
      conditional: false, letterRef: 'CMD-IK-UP-1' },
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
    input.idempotencyRef, input.reason, type, mode,
    [...chosen].sort(), expectedSum,
    attempts.map((a) => [a.step, a.operation, a.writer,
      a.idempotencyKey, a.payloadDigest]),
    storedKeys.map((s) => [s.step, s.operation, s.writer,
      s.idempotencyKey, s.payloadDigest, s.status, s.ageHours]),
    retentionHours,
    [...registered].sort(), [...completed].sort(),
    input.presentedIdempotency || null,
  ])).slice(0, 12);
  let duplicate = false;
  if (errors.length === 0 && input.idempotencyRef) {
    const prior = seenRefs.get(input.idempotencyRef);
    if (prior && prior !== fingerprint) {
      errors.push('idempotency_ref_reused');
    } else if (prior) duplicate = true;
    else seenRefs.set(input.idempotencyRef, fingerprint);
  }
  if (input.replayCheck && input.replayCheck.idempotencyRef &&
    input.replayCheck.fingerprint &&
    seenRefs.has(input.replayCheck.idempotencyRef) &&
    seenRefs.get(input.replayCheck.idempotencyRef) !==
      input.replayCheck.fingerprint &&
    input.replayCheck.idempotencyRef !== input.idempotencyRef) {
    errors.push('idempotency_ref_reused');
  }
  const finalValid = errors.length === 0;
  const active = finalValid && !queued;
  return {
    valid: finalValid, queued, duplicate, approved,
    proposeOnly: !approved, mode,
    matched: active ? chosen.size : 0,
    marked: active ? view.marked : 0,
    suppressed: active ? view.suppressed : 0,
    idempotencyCounts: active ? counts : null,
    newAttempts: evaluated.newAttempts,
    replays: evaluated.replays, inFlight: evaluated.inFlight,
    expired: evaluated.expired,
    failedRetryable: evaluated.failedRetryable,
    willExecute: active ? evaluated.willExecute : 0,
    summary: active ? view.summary : null,
    suppressedCells: active ? view.suppressedCells : 0,
    verify: active ? verify : null,
    expectedSum: finalValid ? expectedSum : 0,
    withinIdempotencyEdges: withinEdges, danglingEdges,
    partialIdempotencyKey: chosen.size > 0 && chosen.size < 13,
    deduped: false, applied: false, executed: false,
    closed: false, nextBatchUnlocked: 0, executable: false,
    manifest: manifestFor([...chosen].filter((st) => spec[st])),
    fingerprint, errors,
  };
}

function scenarios() {
  const specs = idempotencySpecs();
  const S = specs.map((s) => s.step);
  const part = S.slice(0, 3);
  const appr = { approver: 'commander', decision: 'approve',
    conditional: false, letterRef: 'CMD-IK-1' };
  let n = 0;
  const base = (over = {}) => ({
    checker: 'liudi-s6', audience: 'liudi-s1', level: 'masked',
    purpose: 'share-registration-view',
    idempotencyRef: `idempotency-${++n}`,
    reason: 'audience-view', type: 'detail', mode: 'plan',
    steps: S, saltRef: SALT_REF, manifest: manifestFor(S),
    approval: appr, ...over });
  const counts = idempotencyCounts(S, []);
  const att = (step, extra = {}) => ({
    step, operation: 'registration', writer: 'liudi-s6',
    idempotencyKey: `idem-${step}-v1-key`,
    payloadDigest: payloadDigestFor(step),
    keyOrigin: 'client', ...extra });
  const allAtt = () => S.map((st) => att(st));
  const storedFor = (steps, status = 'completed', ageHours = 1,
    extra = {}) => steps.map((st) => ({
      step: st, operation: 'registration', writer: 'liudi-s6',
      idempotencyKey: `idem-${st}-v1-key`,
      payloadDigest: payloadDigestFor(st), status, ageHours,
      ...extra }));
  const list = [
    ['all-registered-masked', base()],
    ['unregistered', base({ registered: [] })],
    ['all-completed', base({ completed: S })],
    ['frontier-completed', base({ completed: S.slice(0, 2) })],
    ['full-commander', base({ audience: 'commander',
      level: 'full' })],
    ['summary-james', base({ audience: 'james',
      level: 'summary', type: 'summary', steps: undefined })],
    ['partial-3', base({ steps: part,
      manifest: manifestFor(part) })],
    ['propose-only', base({ approval: undefined })],
    ['all-replay', base({ storedKeys: storedFor(S) })],
    ['replay-1', base({ storedKeys: storedFor([S[0]]) })],
    ['inflight-1', base({
      storedKeys: storedFor([S[0]], 'in-flight') })],
    ['failed-retry-1', base({
      storedKeys: storedFor([S[0]], 'failed') })],
    ['expired-1', base({
      storedKeys: storedFor([S[0]], 'completed', 169) })],
    ['retention-boundary', base({
      storedKeys: storedFor([S[0]], 'completed', 168) })],
    ['batch-duplicate', base({
      attempts: [...allAtt(), att(S[0])] })],
    ['commander-writer', base({
      attempts: S.map((st) => att(st, { writer: 'commander' })) })],
    ['key-length-8', base({ attempts: allAtt().map(
      (x, i) => i === 0 ? { ...x, idempotencyKey: 'abcd1234' }
        : x) })],
    ['key-length-128', base({ attempts: allAtt().map(
      (x, i) => i === 0
        ? { ...x, idempotencyKey: 'k'.repeat(128) } : x) })],
    ['retention-720', base({ retentionHours: 720 })],
    ['retention-1', base({ retentionHours: 1 })],
    ['verify-exact', base({ mode: 'verify',
      presentedIdempotency: counts })],
    ['field-subset', base({ payloadFields: ['state'],
      idempotencyOutputFields: ['willExecute', 'executeAttempts',
        'idempotencyChecksum'] })],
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
    ['mode-unknown', base({ mode: 'dedup' })],
    ['purpose-missing', base({ purpose: undefined })],
    ['reason-missing', base({ reason: undefined })],
    ['salt-ref-unknown', base({ saltRef: 'saltref:other' })],
    ['salt-value', base({ saltValue: 'x' })],
    ['mapping', base({ mapping: {} })],
    ['missing-key', base({ attempts: allAtt().map(
      (x, i) => i === 0 ? { ...x, idempotencyKey: undefined }
        : x) })],
    ['key-short', base({ attempts: allAtt().map(
      (x, i) => i === 0 ? { ...x, idempotencyKey: 'abc1234' }
        : x) })],
    ['key-long', base({ attempts: allAtt().map(
      (x, i) => i === 0
        ? { ...x, idempotencyKey: 'k'.repeat(129) } : x) })],
    ['key-charset', base({ attempts: allAtt().map(
      (x, i) => i === 0
        ? { ...x, idempotencyKey: 'bad key!!' } : x) })],
    ['server-generated', base({ attempts: allAtt().map(
      (x, i) => i === 0 ? { ...x, keyOrigin: 'server' } : x) })],
    ['query-key', base({ attempts: allAtt().map(
      (x, i) => i === 0 ? { ...x, operation: 'query' } : x) })],
    ['operation-unknown', base({ attempts: allAtt().map(
      (x, i) => i === 0 ? { ...x, operation: 'nope-op' } : x) })],
    ['digest-missing', base({ attempts: allAtt().map(
      (x, i) => i === 0 ? { ...x, payloadDigest: undefined }
        : x) })],
    ['digest-format', base({ attempts: allAtt().map(
      (x, i) => i === 0 ? { ...x, payloadDigest: 'XYZ!' } : x) })],
    ['payload-conflict-stored', base({
      storedKeys: storedFor([S[0]], 'completed', 1,
        { payloadDigest: '0123456789abcdef' }) })],
    ['payload-conflict-batch', base({
      attempts: [...allAtt(),
        att(S[0], { payloadDigest: '0123456789abcdef' })] })],
    ['cross-step-reuse', base({ attempts: allAtt().map(
      (x, i) => i === 1
        ? { ...x, idempotencyKey: `idem-${S[0]}-v1-key` } : x) })],
    ['cross-operation-reuse', base({ attempts: allAtt().map(
      (x, i) => i === 0 ? { ...x, operation: 'export' } : x),
      storedKeys: storedFor([S[0]]) })],
    ['cross-writer-reuse', base({
      storedKeys: storedFor([S[0]], 'completed', 1,
        { writer: 'commander' }) })],
    ['expired-replay-claim', base({ calibreClaim:
      { expiredStillReplay: true } })],
    ['server-key-claim', base({ calibreClaim:
      { serverGeneratedKey: true } })],
    ['retention-zero', base({ retentionHours: 0 })],
    ['retention-over', base({ retentionHours: 721 })],
    ['retention-fractional', base({ retentionHours: 1.5 })],
    ['writer-james', base({ attempts: allAtt().map(
      (x, i) => i === 0 ? { ...x, writer: 'james' } : x) })],
    ['writer-seat', base({ attempts: allAtt().map(
      (x, i) => i === 0 ? { ...x, writer: 'liudi-s1' } : x) })],
    ['writer-public', base({ attempts: allAtt().map(
      (x, i) => i === 0 ? { ...x, writer: 'public' } : x) })],
    ['writer-unknown', base({ attempts: allAtt().map(
      (x, i) => i === 0 ? { ...x, writer: 'nobody' } : x) })],
    ['attempt-unknown', base({
      attempts: [att('nope'), ...allAtt().slice(1)] })],
    ['attempt-outside-steps', base({ steps: part,
      manifest: manifestFor(part), attempts: [att(S[5])] })],
    ['attempts-empty', base({ attempts: [] })],
    ['attempts-over-cap', base({
      attempts: [...allAtt(), ...allAtt(), att(S[0])] })],
    ['attempt-extra-payload', base({ attempts: allAtt().map(
      (x, i) => i === 0 ? { ...x, payload: {} } : x) })],
    ['attempt-extra-dedupe', base({ attempts: allAtt().map(
      (x, i) => i === 0 ? { ...x, dedupeCode: 'x' } : x) })],
    ['attempt-extra-letter', base({ attempts: allAtt().map(
      (x, i) => i === 0 ? { ...x, letterRef: 'x' } : x) })],
    ['attempt-extra-evidence', base({ attempts: allAtt().map(
      (x, i) => i === 0 ? { ...x, evidence: 'x' } : x) })],
    ['stored-unknown', base({
      storedKeys: storedFor(['nope']) })],
    ['stored-operation-unknown', base({
      storedKeys: storedFor([S[0]], 'completed', 1,
        { operation: 'nope-op' }) })],
    ['stored-writer-james', base({
      storedKeys: storedFor([S[0]], 'completed', 1,
        { writer: 'james' }) })],
    ['stored-status-unknown', base({
      storedKeys: storedFor([S[0]], 'done') })],
    ['stored-age-negative', base({
      storedKeys: storedFor([S[0]], 'completed', -1) })],
    ['stored-age-fractional', base({
      storedKeys: storedFor([S[0]], 'completed', 1.5) })],
    ['stored-duplicate', base({
      storedKeys: [...storedFor([S[0]]),
        ...storedFor([S[0]])] })],
    ['stored-extra-field', base({
      storedKeys: storedFor([S[0]], 'completed', 1,
        { resultBody: {} }) })],
    ['verify-missing', base({ mode: 'verify' })],
    ['verify-will-execute-tamper', base({ mode: 'verify',
      presentedIdempotency: { ...counts, willExecute: 12 } })],
    ['verify-replays-tamper', base({ mode: 'verify',
      presentedIdempotency: { ...counts, replays: 1 } })],
    ['verify-execute-tamper', base({ mode: 'verify',
      presentedIdempotency: { ...counts, executeAttempts: 1 } })],
    ['verify-extra-field', base({ mode: 'verify',
      presentedIdempotency: { ...counts, keyBody: [] } })],
    ['presented-in-plan', base({
      presentedIdempotency: counts })],
    ['steps-missing', base({ steps: undefined })],
    ['steps-empty', base({ steps: [] })],
    ['steps-over-cap', base({ steps: [...S, S[0]] })],
    ['step-unknown', base({ steps: ['nope'],
      manifest: undefined })],
    ['step-duplicate', base({ steps: [S[0], S[0]],
      manifest: undefined })],
    ['summary-with-steps', base({ audience: 'james',
      level: 'summary', type: 'summary' })],
    ['completed-unregistered', base({ registered: [],
      completed: [S[0]] })],
    ['manifest-rows-drift', base({ manifest:
      { ...manifestFor(S), rows: 12 } })],
    ['manifest-expected-drift', base({ manifest:
      { ...manifestFor(S), expectedReceipts: 362 } })],
    ['manifest-checksum-drift', base({ manifest:
      { ...manifestFor(S), checksum: 'deadbeef0000' } })],
    ['payload-extra', base({ payloadFields: ['dedupeCode'] })],
    ['output-extra-key', base({
      idempotencyOutputFields: ['keyBody'] })],
    ['output-extra-dedupe', base({
      idempotencyOutputFields: ['dedupeCode'] })],
    ['rate-over', base({ scanCount: 11 })],
    ['ack-claim', base({ ack: true })],
    ['deduped-claim', base({ deduped: true })],
    ['applied-claim', base({ applied: true })],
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
    suppressed: r.suppressed,
    idempotencyCounts: r.idempotencyCounts,
    newAttempts: r.newAttempts, replays: r.replays,
    inFlight: r.inFlight, expired: r.expired,
    failedRetryable: r.failedRetryable,
    willExecute: r.willExecute,
    summary: r.summary, suppressedCells: r.suppressedCells,
    verify: r.verify, expectedSum: r.expectedSum,
    withinIdempotencyEdges: r.withinIdempotencyEdges,
    danglingEdges: r.danglingEdges,
    partialIdempotencyKey: r.partialIdempotencyKey,
    deduped: r.deduped, applied: r.applied,
    closed: r.closed, nextBatchUnlocked: r.nextBatchUnlocked,
    errors: r.errors });
  const out = list.map(([id, input]) => shape(id,
    receiptDispatchRegistrationIdempotencyGate(input)));
  const dupInput = base({ idempotencyRef: 'idempotency-dup-1' });
  receiptDispatchRegistrationIdempotencyGate(dupInput);
  out.push(shape('duplicate-idempotent',
    receiptDispatchRegistrationIdempotencyGate(dupInput)));
  out.push(shape('idempotency-ref-reused',
    receiptDispatchRegistrationIdempotencyGate(
      base({ idempotencyRef: 'idempotency-dup-1',
        purpose: 'other-purpose' }))));
  out.push(shape('approval-letter-reused',
    receiptDispatchRegistrationIdempotencyGate(
      base({ idempotencyRef: 'idempotency-letter-1',
        approval: { ...appr,
          letterRef: 'idempotency-letter-1' } }))));
  return out;
}

export function buildReceiptDispatchRegistrationIdempotency() {
  const specs = idempotencySpecs();
  const tc = tierChecks();
  const counts = idempotencyCounts(specs.map((s) => s.step), []);
  const totals = {
    slips: specs.length,
    expectedReceipts: specs.reduce(
      (a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 36, priceReceiptOutsideChain: 1,
    idempotencyFingerprintsUnique: new Set(
      specs.map((s) => s.idempotencyFingerprint)).size,
    optimisticFingerprintsUnique: new Set(
      specs.map((s) => s.optimisticFingerprint)).size,
    dependencyEdges: slips().reduce((a, s) => a + s.deps.length, 0),
    payloadFieldCount: RESULT_FIELDS.length,
    idempotencyOutputFieldCount: IDEMPOTENCY_OUTPUT_FIELDS.length,
    idempotencyStepCap: IDEMPOTENCY_STEP_CAP,
    operations: OPERATIONS.length, seats: SEATS.length,
    attempts: counts.attempts, newAttempts: counts.newAttempts,
    replays: counts.replays, inFlight: counts.inFlight,
    expired: counts.expired,
    failedRetryable: counts.failedRetryable,
    willExecute: counts.willExecute,
    retentionHours: counts.retentionHours,
    executeAttempts: counts.executeAttempts,
    idempotencyChecksum: counts.idempotencyChecksum,
    manifestChecksum: manifestFor(specs.map((s) => s.step)).checksum,
    fullRegisteredReady: Object.values(deriveStates(
      specs.map((s) => s.step))).filter((v) => v === 'ready').length,
    tierChecksPassed: tc.filter((x) => x.found).length,
    tierChecksTotal: tc.length,
    totalFingerprint: sha(JSON.stringify(
      specs.map((s) => s.idempotencyFingerprint))).slice(0, 12),
  };
  return {
    package: 'package-panel-receipt-dispatch-registration-idempotency-key-precondition',
    operator: 'liudi-s6', organ: 'membership+panel',
    judgement: 'receipt-dispatch-registration-idempotency-key-precondition-awaiting-keys',
    synthetic: true, appendReady: false, price: null,
    pending_unique_total: null, ruling: null,
    idempotencySpecs: specs, tiers: TIERS, tierChecks: tc,
    scenarios: scenarios(), totals,
    trueRegistered: 0, trueDeduped: 0, trueDispatched: 0,
    counted: 0, closed: 0, nextBatchUnlocked: 0,
    appendedDrafts: '0/15', litDrafts: '0/15',
    boundary: { applied: false, appendedToBody: false,
      panelLit: false, deployed: false, publicOpen: false,
      charging: false, registeredOnBus: false, executed: false,
      accepted: false, cardShown: false, announced: false,
      scriptWritten: false, registered: false,
      deduped: false,
      credentialTouched: false, deleted: false },
  };
}

export function validateReceiptDispatchRegistrationIdempotency(s) {
  const errors = [];
  if (s.totals.slips !== 13) errors.push('slips_not_13');
  if (s.totals.expectedReceipts !== 363) {
    errors.push('expected_not_363');
  }
  if (s.totals.idempotencyFingerprintsUnique !== 13) {
    errors.push('idempotency_fingerprints_not_unique');
  }
  if (s.totals.attempts !== 13 ||
    s.totals.newAttempts !== 13 ||
    s.totals.replays !== 0 || s.totals.inFlight !== 0 ||
    s.totals.expired !== 0 || s.totals.failedRetryable !== 0 ||
    s.totals.willExecute !== 13 ||
    s.totals.retentionHours !== 168 ||
    s.totals.executeAttempts !== 0) {
    errors.push('idempotency_totals_not_13_13_0_0_0_0_13_168_0');
  }
  if (s.totals.fullRegisteredReady !== 1) {
    errors.push('full_registered_ready_not_1');
  }
  if (s.totals.tierChecksPassed !== s.totals.tierChecksTotal) {
    errors.push('tier_checks_not_all_found');
  }
  if (s.price !== null) errors.push('price_not_null');
  if (s.trueRegistered !== 0 || s.trueDeduped !== 0 ||
    s.trueDispatched !== 0 || s.counted !== 0 || s.closed !== 0) {
    errors.push('true_state_not_zero');
  }
  for (const [k, v] of Object.entries(s.boundary)) {
    if (v !== false) errors.push(`boundary_not_false:${k}`);
  }
  return errors;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--dedup')) {
    console.error('refused: precondition only, no true dedup');
    process.exit(2);
  }
  const s = buildReceiptDispatchRegistrationIdempotency();
  const errors = validateReceiptDispatchRegistrationIdempotency(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'package-panel-receipt-dispatch-registration-idempotency-key-precondition-status-2026-12-23.json',
      dir), JSON.stringify(s, null, 2));
  }
  console.log(JSON.stringify({ totals: s.totals,
    scenarios: s.scenarios.map((x) => [x.id, x.valid, x.matched,
      x.marked, x.suppressed,
      x.idempotencyCounts && x.idempotencyCounts.willExecute,
      x.newAttempts, x.replays, x.inFlight, x.expired,
      x.failedRetryable, x.willExecute,
      x.expectedSum, x.withinIdempotencyEdges, x.danglingEdges,
      x.partialIdempotencyKey, x.errors]),
    errors }, null, 2));
  process.exit(errors.length ? 1 : 0);
}
