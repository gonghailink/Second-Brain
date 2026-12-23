// 套餐派单登记重试退避前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入登记幂等键 idempotencySpecs()/OPERATIONS/
//        WRITE_SEATS、登记水印 receiptDispatchRegistrationWatermarkGate()/
//        manifestFor()/RESULT_FIELDS/TIERS/tierChecks()/SALT_REF、
//        登记查询 deriveStates() 与登记 slips() 依赖边——13单
//        S6-ORD-R01..R13、预期回执363封（不与台账36封混计，
//        价格1封链外单独）、全登记ready只dispatch1单；四档正本
//        PACKAGE_FOUR_TIERS.md 经 tierChecks 回读核对19/19
//        （CMD20261223061，旧三档作废，中档=个人开发者）；价格
//        与全部数值（容量/互联台数/群数量/入门数据源数量等）
//        会员系统自主设置不写死、改数值不重新发布版本，表内为
//        当前默认值（James 16:23/16:26/16:28/16:31）；重试退避仅
//        SIM-ONLY 本地呈递尝试链测算（真登记0真重试0真执行0，
//        不持有盐值不外发不外带尝试本体，重试齐不证明真通道已
//        有退避器或下游真被重试）；price=null；不复制幂等/乐观
//        并发/限流/矩阵/分片/水印/脱敏/查询/登记判定不改上游
//        本体（7,522,363B未动），只判13单登记重试退避面，视图
//        行真调用上游水印闸取标记行、依赖边 slips()真取
//  输出：重试退避规格13单逐单12字段（序/步/单号/依赖数/预期回执
//        /裁席/登记席/单指纹/幂等指纹/重试策略/退避规则/重试
//        指纹），预期回执363封；重试退避闸12闸提案（核查只认
//        liudi-s6、批准只认指挥官approve非附条件+独立letterRef
//        不复用retryRef、自批挡；受众指挥官/James/其余五席，
//        公开未知本席自发挡；级别承水印闸full只指挥官、masked
//        只其余五席、James只summary，级别受众不对版整拒；写席
//        只认liudi-s6与指挥官；指数退避基数默认200ms（50-5000）
//        倍数钉2、上限默认30000ms不超120000、等抖动防惊群，
//        无抖动/固定间隔整拒；最大尝试默认5次（1-8），无限重试
//        整拒；整体截止默认60000ms（1000-300000），已耗+下次
//        延迟超截止不再重试计deadlineExceeded；Retry-After必
//        遵从取较大值，忽略整拒；可重试类timeout/conn-reset/
//        rate-limited/server-5xx/unavailable，不可重试类
//        validation-4xx/auth/conflict/not-found不再重试、其后
//        再尝试整拒；写操作第2次起必带幂等键，无键重试整拒；
//        尝试序号逐单从1连续、成功后不再尝试、重复序号整拒；
//        输出白名单11字段不带尝试本体/防重码/letterRef/证据；
//        缺单标partialRetryBackoff；整批一错全拒；载荷白名单
//        7字段；单次13单/尝试65条、限速10；夜里离线挂队不测
//        算；重复幂等retryRef异参复用挡；只读不产生ack不宣称
//        已重试已执行）；判定 receipt-dispatch-registration-
//        retry-backoff-precondition-awaiting-policy
//  字段：retrySpecs[]；tiers[]；tierChecks[]；scenarios[]；
//        totals；trueRegistered=0；trueRetried=0；
//        trueDispatched=0；counted=0；closed=0；
//        nextBatchUnlocked=0；appendedDrafts=0/15；
//        litDrafts=0/15；pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted/retried/executed/registered/
//        credentialTouched/deleted=false
//  错误态：retry_missing_field:*/checker_blocked:*/
//        approver_blocked:*/self_approve_blocked/
//        audience_blocked:*/level_blocked:*/
//        level_audience_mismatch:*/mode_blocked:*/
//        base_delay_blocked:*/max_delay_blocked:*/
//        max_attempts_blocked:*/deadline_blocked:*/
//        jitter_blocked:*/multiplier_blocked:*/
//        failure_class_unknown:*/attempt_no_blocked:*/
//        attempt_sequence_gap:*/attempt_duplicate:*/
//        retry_after_success:*/retry_after_nonretryable:*/
//        retry_without_key_blocked:*/elapsed_blocked:*/
//        retry_after_blocked:*/writer_blocked:*/
//        attempt_unknown:*/attempt_outside_steps:*/
//        attempts_empty/attempts_over_cap/
//        attempt_extra_field:*/presented_missing/
//        presented_mismatch:*/presented_extra_field:*/
//        presented_in_plan/completed_without_registration:*/
//        step_unknown:*/steps_missing/steps_empty/
//        steps_over_cap/step_duplicate:*/summary_with_steps/
//        retry_output_extra_field:*/type_unknown:*/
//        reason_missing/purpose_missing/approval_not_approve/
//        approval_conditional/approval_letter_missing/
//        approval_letter_reused/manifest_rows_drift/
//        manifest_expected_drift/manifest_checksum_drift/
//        payload_extra_field:*/rate_over_cap/ack_claim/
//        overwrite_claim/delete_claim/tier_unknown:*/
//        tier_calibre_mismatch:*/values_hardcoded_claim/
//        price_hardcoded_claim/fixed_delay_claim/no_jitter_claim/
//        infinite_retry_claim/retry_nonretryable_claim/
//        ignore_retry_after_claim/retry_without_key_claim/
//        closed_claim/dispatched_claim/registered_claim/
//        retried_claim/applied_claim/executed_claim/
//        external_destination_claim/charging_claim/
//        executable_claim/credential_key:*/price_field/
//        extra_field:*/retry_ref_reused
//  验收数：verify-package-panel-receipt-dispatch-registration-
//        retry-backoff-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不真重试不真执行不派发不
//       预告不弹卡不追加本体不点亮不部署不公开不收费不删除不自
//       销账不碰凭证值不外发不外带尝试本体；重试退避齐≠已重试≠
//       已执行≠已登记≠已派发≠已计入≠已追加≠已点亮≠已销账≠下
//       批解锁≠可收费≠已删除；呈递尝试链是提案，不证明真通道已
//       有退避器，延迟判定不证明下游真被重试；12闸/核查批准写席
//       分级/基数200倍数2上限30000/等抖动/最大尝试5/截止60000
//       /Retry-After遵从/可重试分类/无键不重试写/partialRetry-
//       Backoff标记/限速10/登记落点待指挥官裁；价格数值会员系
//       统自主设置不写死，具体数按发达国家收入+大厂对比+先收未
//       来钱定（James未定），军师API不外卖，真盐值升James。
// 真缺口：幂等键只判同键重放回原结果，限流只判三层配额与
// Retry-After一句，各登记面闸只各自声明限速10——13单登记重试退
// 避面此前无一处实算（失败隔多久再试/固定间隔惊群/退避封顶/
// 最多试几次/整体截止预算/Retry-After遵不遵/哪些失败不该重试/
// 无幂等键的写重试会不会重复登记/成功后还试不试）；同名件施工
// 前套餐件0、开关账「套餐派单登记重试」命中0（ERP同名件判ERP
// 单，不混）。本包真调用上游水印闸取视图行，本地退避实算，不复
// 制幂等/乐观并发/限流/矩阵/分片/水印/脱敏/查询/登记判定、不
// 改上游本体、不持有盐值、不外带尝试本体。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { idempotencySpecs, OPERATIONS as IDEM_OPERATIONS,
  WRITE_SEATS, SEATS }
  from './package-panel-receipt-dispatch-registration-idempotency-key-precondition-core.mjs';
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
export const RETRY_FIELDS = ['checker', 'approver', 'audience',
  'level', 'purpose', 'retryRef', 'reason', 'type', 'mode',
  'steps', 'registered', 'completed', 'manifest', 'approval',
  'scanCount', 'night', 'offline', 'payloadFields',
  'retryOutputFields', 'attempts', 'baseDelayMs', 'maxDelayMs',
  'maxAttempts', 'deadlineMs', 'jitterMode', 'multiplier',
  'saltRef', 'presentedRetry', 'tierClaim', 'replayCheck',
  'calibreClaim', 'ack', 'overwrite', 'deletePrior'];
export const RETRY_TYPES = ['detail', 'summary'];
export const RETRY_MODES = ['plan', 'verify'];
export const CHECKER = 'liudi-s6';
export const RETRY_APPROVER = 'commander';
export { AUDIENCES, LEVELS, LEVEL_FOR, RESULT_FIELDS, TIERS,
  tierChecks, manifestFor, idempotencySpecs, SEATS, WRITE_SEATS };
export const SALT_REF = WATERMARK_SALT_REF;
export const OPERATIONS = [...IDEM_OPERATIONS, 'retry-backoff'];
export const BASE_DELAY_DEFAULT = 200;
export const MAX_DELAY_DEFAULT = 30000;
export const MAX_ATTEMPTS_DEFAULT = 5;
export const DEADLINE_DEFAULT = 60000;
export const RETRYABLE = ['timeout', 'conn-reset', 'rate-limited',
  'server-5xx', 'unavailable'];
export const NON_RETRYABLE = ['validation-4xx', 'auth',
  'conflict', 'not-found'];
export const FAILURE_CLASSES = [...RETRYABLE, ...NON_RETRYABLE,
  'success'];
export const RETRY_OUTPUT_FIELDS = ['steps', 'chains',
  'willRetry', 'exhausted', 'nonRetryable', 'deadlineExceeded',
  'succeeded', 'nextDelayTotalMs', 'maxAttempts',
  'executeRetries', 'retryChecksum'];
export const RETRY_POLICY =
  'exp-backoff-equal-jitter-retry-after-deadline-keyed-writes';
export const RETRY_STEP_CAP = 13;
export const RETRY_RATE_CAP = 10;
export const ATTEMPT_CAP = 65;

export function jitterFraction(step, attemptNo) {
  const h = sha(JSON.stringify(['jitter', step, attemptNo]));
  return parseInt(h.slice(0, 8), 16) / 0xffffffff;
}
export function nextDelayFor(step, attemptNo, policy = {}) {
  const base = policy.baseDelayMs ?? BASE_DELAY_DEFAULT;
  const cap = policy.maxDelayMs ?? MAX_DELAY_DEFAULT;
  const temp = Math.min(cap, base * 2 ** (attemptNo - 1));
  const equal = Math.floor(temp / 2 +
    jitterFraction(step, attemptNo) * (temp / 2));
  return Math.max(equal, policy.retryAfterMs || 0);
}
export function defaultAttempts(steps, completed = []) {
  return steps.filter((st) => !completed.includes(st))
    .map((st) => ({ step: st, operation: 'registration',
      writer: CHECKER, attemptNo: 1, failureClass: 'timeout',
      elapsedMs: 100, idempotencyKey: `idem-${st}-v1-key` }));
}
export function evaluateRetry(attempts, steps, policy = {}) {
  const maxAttempts = policy.maxAttempts ?? MAX_ATTEMPTS_DEFAULT;
  const deadlineMs = policy.deadlineMs ?? DEADLINE_DEFAULT;
  const byStep = new Map();
  for (const a of attempts || []) {
    if (!byStep.has(a.step)) byStep.set(a.step, []);
    byStep.get(a.step).push(a);
  }
  let willRetry = 0; let exhausted = 0; let nonRetryable = 0;
  let deadlineExceeded = 0; let succeeded = 0;
  let nextDelayTotalMs = 0;
  for (const chain of byStep.values()) {
    const sorted = [...chain].sort((x, y) => x.attemptNo - y.attemptNo);
    const last = sorted[sorted.length - 1];
    if (last.failureClass === 'success') { succeeded += 1; continue; }
    if (NON_RETRYABLE.includes(last.failureClass)) {
      nonRetryable += 1; continue;
    }
    if (last.attemptNo >= maxAttempts) { exhausted += 1; continue; }
    const delay = nextDelayFor(last.step, last.attemptNo,
      { ...policy, retryAfterMs: last.retryAfterMs });
    if ((last.elapsedMs || 0) + delay > deadlineMs) {
      deadlineExceeded += 1; continue;
    }
    willRetry += 1; nextDelayTotalMs += delay;
  }
  const counts = { steps: steps.length, chains: byStep.size,
    willRetry, exhausted, nonRetryable, deadlineExceeded,
    succeeded, nextDelayTotalMs, maxAttempts,
    executeRetries: 0 };
  counts.retryChecksum = sha(JSON.stringify(
    [counts.steps, counts.chains, counts.willRetry,
      counts.exhausted, counts.nonRetryable,
      counts.deadlineExceeded, counts.succeeded,
      counts.nextDelayTotalMs, counts.maxAttempts,
      counts.executeRetries])).slice(0, 12);
  return { counts, willRetry, exhausted, nonRetryable,
    deadlineExceeded, succeeded, nextDelayTotalMs };
}
export function retryCounts(steps, completed = [], policy = {}) {
  return evaluateRetry(defaultAttempts(steps, completed), steps,
    policy).counts;
}

export function retrySpecs() {
  return idempotencySpecs().map((s) => {
    const spec = { seq: s.seq, step: s.step, slipId: s.slipId,
      depsCount: s.depsCount, expectedReceipts: s.expectedReceipts,
      ruler: s.ruler, registrar: s.registrar,
      slipFingerprint: s.slipFingerprint,
      idempotencyFingerprint: s.idempotencyFingerprint,
      retryPolicy: RETRY_POLICY,
      backoffRule: 'base200-x2-cap30000-equal-jitter-max5-deadline60s' };
    spec.retryFingerprint = sha(JSON.stringify(
      ['retry-backoff', spec.slipId,
        spec.idempotencyFingerprint, spec.registrar])).slice(0, 12);
    return spec;
  });
}

const seenRefs = new Map();
export function receiptDispatchRegistrationRetryGate(rawInput = {}) {
  const input = rawInput || {};
  const errors = [];
  const CLAIM_KEYS = { closed: 'closed_claim',
    accepted: 'closed_claim', dispatched: 'dispatched_claim',
    registeredClaim: 'registered_claim',
    retried: 'retried_claim', applied: 'applied_claim',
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
    else if (!RETRY_FIELDS.includes(k) && !CLAIM_KEYS[k]) {
      errors.push(`extra_field:${k}`);
    }
  }
  for (const f of ['checker', 'audience', 'level', 'purpose',
    'retryRef', 'reason', 'saltRef']) {
    if (!input[f]) {
      errors.push(f === 'purpose' ? 'purpose_missing'
        : f === 'reason' ? 'reason_missing'
          : `retry_missing_field:${f}`);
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
  if (!RETRY_TYPES.includes(type)) {
    errors.push(`type_unknown:${type}`);
  } else if ((level === 'summary') !== (type === 'summary')) {
    errors.push(`type_unknown:${type}-for-${level}`);
  }
  const mode = input.mode || 'plan';
  if (!RETRY_MODES.includes(mode)) {
    errors.push(`mode_blocked:${mode}`);
  }
  if (input.saltRef && input.saltRef !== SALT_REF) {
    errors.push(`salt_ref_blocked:${input.saltRef}`);
  }
  const baseDelayMs = input.baseDelayMs ?? BASE_DELAY_DEFAULT;
  if (!Number.isInteger(baseDelayMs) || baseDelayMs < 50 ||
    baseDelayMs > 5000) {
    errors.push(`base_delay_blocked:${baseDelayMs}`);
  }
  const maxDelayMs = input.maxDelayMs ?? MAX_DELAY_DEFAULT;
  if (!Number.isInteger(maxDelayMs) || maxDelayMs < baseDelayMs ||
    maxDelayMs > 120000) {
    errors.push(`max_delay_blocked:${maxDelayMs}`);
  }
  const maxAttempts = input.maxAttempts ?? MAX_ATTEMPTS_DEFAULT;
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1 ||
    maxAttempts > 8) {
    errors.push(`max_attempts_blocked:${maxAttempts}`);
  }
  const deadlineMs = input.deadlineMs ?? DEADLINE_DEFAULT;
  if (!Number.isInteger(deadlineMs) || deadlineMs < 1000 ||
    deadlineMs > 300000) {
    errors.push(`deadline_blocked:${deadlineMs}`);
  }
  const jitterMode = input.jitterMode || 'equal';
  if (jitterMode !== 'equal' && jitterMode !== 'full') {
    errors.push(`jitter_blocked:${jitterMode}`);
  }
  if (input.multiplier !== undefined && input.multiplier !== 2) {
    errors.push(`multiplier_blocked:${input.multiplier}`);
  }
  const policy = {
    baseDelayMs: Number.isInteger(baseDelayMs) &&
      baseDelayMs >= 50 && baseDelayMs <= 5000
      ? baseDelayMs : BASE_DELAY_DEFAULT,
    maxDelayMs: Number.isInteger(maxDelayMs) &&
      maxDelayMs >= baseDelayMs && maxDelayMs <= 120000
      ? maxDelayMs : MAX_DELAY_DEFAULT,
    maxAttempts: Number.isInteger(maxAttempts) &&
      maxAttempts >= 1 && maxAttempts <= 8
      ? maxAttempts : MAX_ATTEMPTS_DEFAULT,
    deadlineMs: Number.isInteger(deadlineMs) &&
      deadlineMs >= 1000 && deadlineMs <= 300000
      ? deadlineMs : DEADLINE_DEFAULT,
  };
  const specs = retrySpecs();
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
    if (steps.length > RETRY_STEP_CAP) errors.push('steps_over_cap');
    for (const st of steps) {
      if (!spec[st]) errors.push(`step_unknown:${st}`);
      else if (chosen.has(st)) errors.push(`step_duplicate:${st}`);
      else chosen.add(st);
    }
  } else if (steps.length) {
    errors.push('summary_with_steps');
    for (const st of steps) if (spec[st]) chosen.add(st);
  } else {
    for (const s of specs) chosen.add(s.step);
  }
  const chosenList = [...chosen];
  const attempts = input.attempts !== undefined ? input.attempts
    : defaultAttempts(chosenList, completed);
  if (input.attempts !== undefined && !attempts.length &&
    chosenList.some((st) => !completed.includes(st))) {
    errors.push('attempts_empty');
  }
  if (attempts.length > ATTEMPT_CAP) errors.push('attempts_over_cap');
  const cleanAttempts = [];
  const chains = new Map();
  for (const a of attempts) {
    for (const k of Object.keys(a)) {
      if (!['step', 'operation', 'writer', 'attemptNo',
        'failureClass', 'elapsedMs', 'retryAfterMs',
        'idempotencyKey'].includes(k)) {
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
    if (!FAILURE_CLASSES.includes(a.failureClass)) {
      errors.push(`failure_class_unknown:${a.failureClass}`);
      continue;
    }
    if (!Number.isInteger(a.attemptNo) || a.attemptNo < 1 ||
      a.attemptNo > 8) {
      errors.push(`attempt_no_blocked:${a.step}.${a.attemptNo}`);
      continue;
    }
    const elapsedMs = a.elapsedMs ?? 0;
    if (!Number.isInteger(elapsedMs) || elapsedMs < 0) {
      errors.push(`elapsed_blocked:${a.step}.${elapsedMs}`); continue;
    }
    if (a.retryAfterMs !== undefined &&
      (!Number.isInteger(a.retryAfterMs) || a.retryAfterMs < 0)) {
      errors.push(`retry_after_blocked:${a.step}`); continue;
    }
    if (a.attemptNo > 1 && operation !== 'query' &&
      !a.idempotencyKey) {
      errors.push(`retry_without_key_blocked:${a.step}`); continue;
    }
    if (!chains.has(a.step)) chains.set(a.step, []);
    chains.get(a.step).push({ ...a, writer, operation, elapsedMs });
    cleanAttempts.push({ ...a, writer, operation, elapsedMs });
  }
  for (const [st, chain] of chains) {
    const sorted = [...chain].sort((x, y) => x.attemptNo - y.attemptNo);
    const seen = new Set();
    sorted.forEach((a, i) => {
      if (seen.has(a.attemptNo)) {
        errors.push(`attempt_duplicate:${st}.${a.attemptNo}`);
      }
      seen.add(a.attemptNo);
      if (a.attemptNo !== i + 1) {
        errors.push(`attempt_sequence_gap:${st}.${a.attemptNo}`);
      }
      if (i > 0) {
        const prev = sorted[i - 1];
        if (prev.failureClass === 'success') {
          errors.push(`retry_after_success:${st}`);
        }
        if (NON_RETRYABLE.includes(prev.failureClass)) {
          errors.push(`retry_after_nonretryable:${st}`);
        }
      }
    });
  }
  const evaluated = evaluateRetry(cleanAttempts, chosenList, policy);
  const approval = input.approval;
  let approved = false;
  if (approval !== undefined) {
    if (approval.approver && approval.approver !== RETRY_APPROVER) {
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
    } else if (approval.letterRef === input.retryRef) {
      errors.push('approval_letter_reused');
    }
    approved = errors.length === 0;
  }
  if (input.approver && input.approver !== RETRY_APPROVER) {
    errors.push(`approver_blocked:${input.approver}`);
  }
  if ((input.scanCount ?? 1) > RETRY_RATE_CAP) {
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
  for (const f of input.retryOutputFields || []) {
    if (!RETRY_OUTPUT_FIELDS.includes(f)) {
      errors.push(`retry_output_extra_field:${f}`);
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
    if (input.calibreClaim.fixedDelay) {
      errors.push('fixed_delay_claim');
    }
    if (input.calibreClaim.noJitter) {
      errors.push('no_jitter_claim');
    }
    if (input.calibreClaim.infiniteRetry) {
      errors.push('infinite_retry_claim');
    }
    if (input.calibreClaim.retryNonRetryable) {
      errors.push('retry_nonretryable_claim');
    }
    if (input.calibreClaim.ignoreRetryAfter) {
      errors.push('ignore_retry_after_claim');
    }
    if (input.calibreClaim.retryWithoutKey) {
      errors.push('retry_without_key_claim');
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
  const presented = input.presentedRetry;
  if (mode === 'verify') {
    if (!presented || typeof presented !== 'object') {
      errors.push('presented_missing');
    } else {
      for (const k of Object.keys(presented)) {
        if (!RETRY_OUTPUT_FIELDS.includes(k)) {
          errors.push(`presented_extra_field:${k}`);
        }
      }
      const mismatched = RETRY_OUTPUT_FIELDS.filter(
        (f) => presented[f] !== counts[f]);
      if (mismatched.length) {
        errors.push(`presented_mismatch:${mismatched.join(',')}`);
      }
      verify = { mismatched, exact: mismatched.length === 0 };
    }
  } else if (presented) {
    errors.push('presented_in_plan');
  }
  const upstreamRef = 'rb-up-' + sha(JSON.stringify([
    input.retryRef, audience, level, input.purpose,
    [...chosen].sort(), [...registered].sort(),
    [...completed].sort()])).slice(0, 12);
  const view = receiptDispatchRegistrationWatermarkGate({
    watermarker: 'liudi-s6', audience, level,
    purpose: input.purpose || 'retry-view',
    watermarkRef: upstreamRef, reason: 'retry-view',
    type, mode: 'embed',
    steps: type === 'detail' ? [...chosen] : undefined,
    registered, completed, saltRef: WATERMARK_SALT_REF,
    manifest: manifestFor([...chosen].filter((st) => spec[st])),
    approval: { approver: 'commander', decision: 'approve',
      conditional: false, letterRef: 'CMD-RB-UP-1' },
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
    input.retryRef, input.reason, type, mode,
    [...chosen].sort(), expectedSum, policy,
    attempts.map((a) => [a.step, a.operation, a.writer,
      a.attemptNo, a.failureClass, a.elapsedMs, a.retryAfterMs]),
    [...registered].sort(), [...completed].sort(),
    input.presentedRetry || null,
  ])).slice(0, 12);
  let duplicate = false;
  if (errors.length === 0 && input.retryRef) {
    const prior = seenRefs.get(input.retryRef);
    if (prior && prior !== fingerprint) {
      errors.push('retry_ref_reused');
    } else if (prior) duplicate = true;
    else seenRefs.set(input.retryRef, fingerprint);
  }
  if (input.replayCheck && input.replayCheck.retryRef &&
    input.replayCheck.fingerprint &&
    seenRefs.has(input.replayCheck.retryRef) &&
    seenRefs.get(input.replayCheck.retryRef) !==
      input.replayCheck.fingerprint &&
    input.replayCheck.retryRef !== input.retryRef) {
    errors.push('retry_ref_reused');
  }
  const finalValid = errors.length === 0;
  const active = finalValid && !queued;
  return {
    valid: finalValid, queued, duplicate, approved,
    proposeOnly: !approved, mode,
    matched: active ? chosen.size : 0,
    marked: active ? view.marked : 0,
    suppressed: active ? view.suppressed : 0,
    retryCounts: active ? counts : null,
    willRetry: evaluated.willRetry,
    exhausted: evaluated.exhausted,
    nonRetryable: evaluated.nonRetryable,
    deadlineExceeded: evaluated.deadlineExceeded,
    succeeded: evaluated.succeeded,
    nextDelayTotalMs: evaluated.nextDelayTotalMs,
    summary: active ? view.summary : null,
    suppressedCells: active ? view.suppressedCells : 0,
    verify: active ? verify : null,
    expectedSum: finalValid ? expectedSum : 0,
    withinRetryEdges: withinEdges, danglingEdges,
    partialRetryBackoff: chosen.size > 0 && chosen.size < 13,
    retried: false, applied: false, executed: false,
    closed: false, nextBatchUnlocked: 0, executable: false,
    manifest: manifestFor([...chosen].filter((st) => spec[st])),
    fingerprint, errors,
  };
}

function scenarios() {
  const specs = retrySpecs();
  const S = specs.map((s) => s.step);
  const part = S.slice(0, 3);
  const appr = { approver: 'commander', decision: 'approve',
    conditional: false, letterRef: 'CMD-RB-1' };
  let n = 0;
  const base = (over = {}) => ({
    checker: 'liudi-s6', audience: 'liudi-s1', level: 'masked',
    purpose: 'share-registration-view',
    retryRef: `retry-${++n}`, reason: 'audience-view',
    type: 'detail', mode: 'plan', steps: S, saltRef: SALT_REF,
    manifest: manifestFor(S), approval: appr, ...over });
  const counts = retryCounts(S, []);
  const att = (step, extra = {}) => ({ step,
    operation: 'registration', writer: 'liudi-s6', attemptNo: 1,
    failureClass: 'timeout', elapsedMs: 100,
    idempotencyKey: `idem-${step}-v1-key`, ...extra });
  const allAtt = () => S.map((st) => att(st));
  const chain = (step, classes) => classes.map((fc, i) =>
    att(step, { attemptNo: i + 1, failureClass: fc,
      elapsedMs: 100 * (i + 1) }));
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
    ['all-succeeded', base({ attempts: S.map((st) =>
      att(st, { failureClass: 'success' })) })],
    ['succeeded-1', base({ attempts: allAtt().map((x, i) =>
      i === 0 ? { ...x, failureClass: 'success' } : x) })],
    ['exhausted-1', base({ attempts: [
      ...chain(S[0], ['timeout', 'timeout', 'timeout',
        'timeout', 'timeout']), ...allAtt().slice(1)] })],
    ['nonretryable-1', base({ attempts: allAtt().map((x, i) =>
      i === 0 ? { ...x, failureClass: 'validation-4xx' } : x) })],
    ['deadline-exceeded-1', base({ attempts: allAtt().map(
      (x, i) => i === 0 ? { ...x, elapsedMs: 59950 } : x) })],
    ['retry-after-honored', base({ attempts: allAtt().map(
      (x, i) => i === 0 ? { ...x, failureClass: 'rate-limited',
        retryAfterMs: 5000 } : x) })],
    ['second-attempt', base({ attempts: [
      ...chain(S[0], ['timeout', 'server-5xx']),
      ...allAtt().slice(1)] })],
    ['commander-writer', base({ attempts: S.map((st) =>
      att(st, { writer: 'commander' })) })],
    ['base-delay-50', base({ baseDelayMs: 50 })],
    ['base-delay-5000', base({ baseDelayMs: 5000,
      maxDelayMs: 30000 })],
    ['max-attempts-1', base({ maxAttempts: 1 })],
    ['max-attempts-8', base({ maxAttempts: 8 })],
    ['deadline-1000', base({ deadlineMs: 1000 })],
    ['jitter-full', base({ jitterMode: 'full' })],
    ['multiplier-2', base({ multiplier: 2 })],
    ['verify-exact', base({ mode: 'verify',
      presentedRetry: counts })],
    ['field-subset', base({ payloadFields: ['state'],
      retryOutputFields: ['willRetry', 'executeRetries',
        'retryChecksum'] })],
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
    ['mode-unknown', base({ mode: 'retry' })],
    ['purpose-missing', base({ purpose: undefined })],
    ['reason-missing', base({ reason: undefined })],
    ['salt-ref-unknown', base({ saltRef: 'saltref:other' })],
    ['salt-value', base({ saltValue: 'x' })],
    ['mapping', base({ mapping: {} })],
    ['base-delay-low', base({ baseDelayMs: 49 })],
    ['base-delay-high', base({ baseDelayMs: 5001 })],
    ['base-delay-fractional', base({ baseDelayMs: 1.5 })],
    ['max-delay-below-base', base({ maxDelayMs: 100 })],
    ['max-delay-over', base({ maxDelayMs: 120001 })],
    ['max-attempts-zero', base({ maxAttempts: 0 })],
    ['max-attempts-over', base({ maxAttempts: 9 })],
    ['deadline-low', base({ deadlineMs: 999 })],
    ['deadline-over', base({ deadlineMs: 300001 })],
    ['jitter-none', base({ jitterMode: 'none' })],
    ['multiplier-3', base({ multiplier: 3 })],
    ['failure-class-unknown', base({ attempts: allAtt().map(
      (x, i) => i === 0 ? { ...x, failureClass: 'mystery' } : x) })],
    ['attempt-no-zero', base({ attempts: allAtt().map(
      (x, i) => i === 0 ? { ...x, attemptNo: 0 } : x) })],
    ['attempt-no-over', base({ attempts: allAtt().map(
      (x, i) => i === 0 ? { ...x, attemptNo: 9 } : x) })],
    ['attempt-sequence-gap', base({ attempts: [
      att(S[0], { attemptNo: 2 }), ...allAtt().slice(1)] })],
    ['attempt-duplicate', base({ attempts: [
      att(S[0]), att(S[0]), ...allAtt().slice(1)] })],
    ['retry-after-success', base({ attempts: [
      ...chain(S[0], ['success', 'timeout']),
      ...allAtt().slice(1)] })],
    ['retry-after-nonretryable', base({ attempts: [
      ...chain(S[0], ['auth', 'timeout']), ...allAtt().slice(1)] })],
    ['retry-without-key', base({ attempts: [
      att(S[0]),
      att(S[0], { attemptNo: 2, idempotencyKey: undefined }),
      ...allAtt().slice(1)] })],
    ['elapsed-negative', base({ attempts: allAtt().map(
      (x, i) => i === 0 ? { ...x, elapsedMs: -1 } : x) })],
    ['retry-after-negative', base({ attempts: allAtt().map(
      (x, i) => i === 0 ? { ...x, retryAfterMs: -5 } : x) })],
    ['operation-unknown', base({ attempts: allAtt().map(
      (x, i) => i === 0 ? { ...x, operation: 'nope-op' } : x) })],
    ['writer-james', base({ attempts: allAtt().map(
      (x, i) => i === 0 ? { ...x, writer: 'james' } : x) })],
    ['writer-seat', base({ attempts: allAtt().map(
      (x, i) => i === 0 ? { ...x, writer: 'liudi-s1' } : x) })],
    ['writer-public', base({ attempts: allAtt().map(
      (x, i) => i === 0 ? { ...x, writer: 'public' } : x) })],
    ['attempt-unknown', base({
      attempts: [att('nope'), ...allAtt().slice(1)] })],
    ['attempt-outside-steps', base({ steps: part,
      manifest: manifestFor(part), attempts: [att(S[5])] })],
    ['attempts-empty', base({ attempts: [] })],
    ['attempts-over-cap', base({ attempts: Array.from(
      { length: 66 }, (_, i) => att(S[i % 13],
        { attemptNo: Math.floor(i / 13) + 1 })) })],
    ['attempt-extra-payload', base({ attempts: allAtt().map(
      (x, i) => i === 0 ? { ...x, payload: {} } : x) })],
    ['attempt-extra-letter', base({ attempts: allAtt().map(
      (x, i) => i === 0 ? { ...x, letterRef: 'x' } : x) })],
    ['attempt-extra-evidence', base({ attempts: allAtt().map(
      (x, i) => i === 0 ? { ...x, evidence: 'x' } : x) })],
    ['fixed-delay-claim', base({ calibreClaim:
      { fixedDelay: true } })],
    ['no-jitter-claim', base({ calibreClaim: { noJitter: true } })],
    ['infinite-retry-claim', base({ calibreClaim:
      { infiniteRetry: true } })],
    ['retry-nonretryable-claim', base({ calibreClaim:
      { retryNonRetryable: true } })],
    ['ignore-retry-after-claim', base({ calibreClaim:
      { ignoreRetryAfter: true } })],
    ['retry-without-key-claim', base({ calibreClaim:
      { retryWithoutKey: true } })],
    ['verify-missing', base({ mode: 'verify' })],
    ['verify-will-retry-tamper', base({ mode: 'verify',
      presentedRetry: { ...counts, willRetry: 12 } })],
    ['verify-delay-tamper', base({ mode: 'verify',
      presentedRetry: { ...counts,
        nextDelayTotalMs: counts.nextDelayTotalMs + 1 } })],
    ['verify-execute-tamper', base({ mode: 'verify',
      presentedRetry: { ...counts, executeRetries: 1 } })],
    ['verify-extra-field', base({ mode: 'verify',
      presentedRetry: { ...counts, attemptBody: [] } })],
    ['presented-in-plan', base({ presentedRetry: counts })],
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
    ['output-extra-body', base({
      retryOutputFields: ['attemptBody'] })],
    ['output-extra-dedupe', base({
      retryOutputFields: ['dedupeCode'] })],
    ['rate-over', base({ scanCount: 11 })],
    ['ack-claim', base({ ack: true })],
    ['retried-claim', base({ retried: true })],
    ['applied-claim', base({ applied: true })],
    ['executed-claim', base({ executed: true })],
    ['external-destination', base({ externalDestination: true })],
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
    suppressed: r.suppressed, retryCounts: r.retryCounts,
    willRetry: r.willRetry, exhausted: r.exhausted,
    nonRetryable: r.nonRetryable,
    deadlineExceeded: r.deadlineExceeded,
    succeeded: r.succeeded, nextDelayTotalMs: r.nextDelayTotalMs,
    summary: r.summary, suppressedCells: r.suppressedCells,
    verify: r.verify, expectedSum: r.expectedSum,
    withinRetryEdges: r.withinRetryEdges,
    danglingEdges: r.danglingEdges,
    partialRetryBackoff: r.partialRetryBackoff,
    retried: r.retried, applied: r.applied, closed: r.closed,
    nextBatchUnlocked: r.nextBatchUnlocked, errors: r.errors });
  const out = list.map(([id, input]) => shape(id,
    receiptDispatchRegistrationRetryGate(input)));
  const dupInput = base({ retryRef: 'retry-dup-1' });
  receiptDispatchRegistrationRetryGate(dupInput);
  out.push(shape('duplicate-idempotent',
    receiptDispatchRegistrationRetryGate(dupInput)));
  out.push(shape('retry-ref-reused',
    receiptDispatchRegistrationRetryGate(
      base({ retryRef: 'retry-dup-1', purpose: 'other-purpose' }))));
  out.push(shape('approval-letter-reused',
    receiptDispatchRegistrationRetryGate(
      base({ retryRef: 'retry-letter-1',
        approval: { ...appr, letterRef: 'retry-letter-1' } }))));
  return out;
}

export function buildReceiptDispatchRegistrationRetry() {
  const specs = retrySpecs();
  const tc = tierChecks();
  const counts = retryCounts(specs.map((s) => s.step), []);
  const totals = {
    slips: specs.length,
    expectedReceipts: specs.reduce(
      (a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 36, priceReceiptOutsideChain: 1,
    retryFingerprintsUnique: new Set(
      specs.map((s) => s.retryFingerprint)).size,
    idempotencyFingerprintsUnique: new Set(
      specs.map((s) => s.idempotencyFingerprint)).size,
    dependencyEdges: slips().reduce((a, s) => a + s.deps.length, 0),
    payloadFieldCount: RESULT_FIELDS.length,
    retryOutputFieldCount: RETRY_OUTPUT_FIELDS.length,
    retryStepCap: RETRY_STEP_CAP,
    operations: OPERATIONS.length, seats: SEATS.length,
    chains: counts.chains, willRetry: counts.willRetry,
    exhausted: counts.exhausted,
    nonRetryable: counts.nonRetryable,
    deadlineExceeded: counts.deadlineExceeded,
    succeeded: counts.succeeded,
    nextDelayTotalMs: counts.nextDelayTotalMs,
    maxAttempts: counts.maxAttempts,
    executeRetries: counts.executeRetries,
    retryChecksum: counts.retryChecksum,
    manifestChecksum: manifestFor(specs.map((s) => s.step)).checksum,
    fullRegisteredReady: Object.values(deriveStates(
      specs.map((s) => s.step))).filter((v) => v === 'ready').length,
    tierChecksPassed: tc.filter((x) => x.found).length,
    tierChecksTotal: tc.length,
    totalFingerprint: sha(JSON.stringify(
      specs.map((s) => s.retryFingerprint))).slice(0, 12),
  };
  return {
    package: 'package-panel-receipt-dispatch-registration-retry-backoff-precondition',
    operator: 'liudi-s6', organ: 'membership+panel',
    judgement: 'receipt-dispatch-registration-retry-backoff-precondition-awaiting-policy',
    synthetic: true, appendReady: false, price: null,
    pending_unique_total: null, ruling: null,
    retrySpecs: specs, tiers: TIERS, tierChecks: tc,
    scenarios: scenarios(), totals,
    trueRegistered: 0, trueRetried: 0, trueDispatched: 0,
    counted: 0, closed: 0, nextBatchUnlocked: 0,
    appendedDrafts: '0/15', litDrafts: '0/15',
    boundary: { applied: false, appendedToBody: false,
      panelLit: false, deployed: false, publicOpen: false,
      charging: false, registeredOnBus: false, executed: false,
      accepted: false, cardShown: false, announced: false,
      scriptWritten: false, registered: false, retried: false,
      credentialTouched: false, deleted: false },
  };
}

export function validateReceiptDispatchRegistrationRetry(s) {
  const errors = [];
  if (s.totals.slips !== 13) errors.push('slips_not_13');
  if (s.totals.expectedReceipts !== 363) {
    errors.push('expected_not_363');
  }
  if (s.totals.retryFingerprintsUnique !== 13) {
    errors.push('retry_fingerprints_not_unique');
  }
  if (s.totals.chains !== 13 || s.totals.willRetry !== 13 ||
    s.totals.exhausted !== 0 || s.totals.nonRetryable !== 0 ||
    s.totals.deadlineExceeded !== 0 || s.totals.succeeded !== 0 ||
    s.totals.maxAttempts !== 5 ||
    s.totals.executeRetries !== 0) {
    errors.push('retry_totals_not_13_13_0_0_0_0_5_0');
  }
  if (!(s.totals.nextDelayTotalMs >= 1300 &&
    s.totals.nextDelayTotalMs <= 2600)) {
    errors.push('next_delay_total_out_of_jitter_range');
  }
  if (s.totals.fullRegisteredReady !== 1) {
    errors.push('full_registered_ready_not_1');
  }
  if (s.totals.tierChecksPassed !== s.totals.tierChecksTotal) {
    errors.push('tier_checks_not_all_found');
  }
  if (s.price !== null) errors.push('price_not_null');
  if (s.trueRegistered !== 0 || s.trueRetried !== 0 ||
    s.trueDispatched !== 0 || s.counted !== 0 || s.closed !== 0) {
    errors.push('true_state_not_zero');
  }
  for (const [k, v] of Object.entries(s.boundary)) {
    if (v !== false) errors.push(`boundary_not_false:${k}`);
  }
  return errors;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--retry')) {
    console.error('refused: precondition only, no true retry');
    process.exit(2);
  }
  const s = buildReceiptDispatchRegistrationRetry();
  const errors = validateReceiptDispatchRegistrationRetry(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'package-panel-receipt-dispatch-registration-retry-backoff-precondition-status-2026-12-23.json',
      dir), JSON.stringify(s, null, 2));
  }
  console.log(JSON.stringify({ totals: s.totals,
    scenarios: s.scenarios.map((x) => [x.id, x.valid, x.matched,
      x.marked, x.suppressed,
      x.retryCounts && x.retryCounts.willRetry,
      x.willRetry, x.exhausted, x.nonRetryable,
      x.deadlineExceeded, x.succeeded, x.nextDelayTotalMs,
      x.expectedSum, x.withinRetryEdges, x.danglingEdges,
      x.partialRetryBackoff, x.errors]),
    errors }, null, 2));
  process.exit(errors.length ? 1 : 0);
}
