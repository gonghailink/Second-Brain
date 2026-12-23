// 套餐派单登记熔断器前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入登记重试退避 retrySpecs()/OPERATIONS/
//        WRITE_SEATS、登记水印 receiptDispatchRegistrationWatermarkGate()/
//        manifestFor()/RESULT_FIELDS/TIERS/tierChecks()/SALT_REF、
//        登记查询 deriveStates() 与登记 slips() 依赖边——13单
//        S6-ORD-R01..R13、预期回执363封（不与台账36封混计，
//        价格1封链外单独）、全登记ready只dispatch1单；四档正本
//        PACKAGE_FOUR_TIERS.md 经 tierChecks 回读核对19/19
//        （CMD20261223061，旧三档作废，中档=个人开发者）；价格
//        与全部数值（容量/互联台数/群数量/入门数据源数量等）
//        会员系统自主设置不写死、改数值不重新发布版本，表内为
//        当前默认值（James 16:23/16:26/16:28/16:31）；熔断器仅
//        SIM-ONLY 本地呈递调用链测算（真登记0真熔断0真执行0，
//        不持有盐值不外发不外带调用本体，熔断齐不证明真通道已
//        有熔断器或下游真被保护）；price=null；不复制重试/幂等/
//        乐观并发/限流/矩阵/分片/水印/脱敏/查询/登记判定不改
//        上游本体（7,522,363B未动），只判13单登记熔断器面，
//        视图行真调用上游水印闸取标记行、依赖边 slips()真取
//  输出：熔断器规格13单逐单12字段（序/步/单号/依赖数/预期回执
//        /裁席/登记席/单指纹/重试指纹/熔断策略/熔断规则/熔断
//        指纹），预期回执363封；熔断器闸12闸提案（核查只认
//        liudi-s6、批准只认指挥官approve非附条件+独立letterRef
//        不复用circuitRef、自批挡；受众指挥官/James/其余五席，
//        公开未知本席自发挡；级别承水印闸full只指挥官、masked
//        只其余五席、James只summary，级别受众不对版整拒；写席
//        只认liudi-s6与指挥官；每单独立熔断不全局共享，滚动窗
//        默认20（5-100）、最小量默认10（1-50且不超窗），量未达
//        不开路；失败率阈值默认50%（10-90）或慢调用率阈值默认
//        50%（10-90，慢界默认1000ms）任一达标开路；开路后快拒
//        走降级、降级不冒充成功；休眠默认30000ms
//        （1000-300000）后半开，探针默认3个（1-10）全成功才
//        关闭、任一探针失败立即重开；excluded-4xx/auth不计入
//        窗口不触发；输出白名单11字段不带调用本体/防重码/
//        letterRef/证据；缺单标partialCircuitBreaker；整批一错
//        全拒；载荷白名单7字段；单次13单/调用130条、限速10；
//        夜里离线挂队不测算；重复幂等circuitRef异参复用挡；
//        只读不产生ack不宣称已熔断已执行）；判定 receipt-
//        dispatch-registration-circuit-breaker-precondition-
//        awaiting-policy
//  字段：circuitSpecs[]；tiers[]；tierChecks[]；scenarios[]；
//        totals；trueRegistered=0；trueTripped=0；
//        trueDispatched=0；counted=0；closed=0；
//        nextBatchUnlocked=0；appendedDrafts=0/15；
//        litDrafts=0/15；pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted/tripped/executed/registered/
//        credentialTouched/deleted=false
//  错误态：circuit_missing_field:*/checker_blocked:*/
//        approver_blocked:*/self_approve_blocked/
//        audience_blocked:*/level_blocked:*/
//        level_audience_mismatch:*/mode_blocked:*/
//        failure_threshold_blocked:*/slow_threshold_blocked:*/
//        min_volume_blocked:*/window_blocked:*/
//        sleep_window_blocked:*/probe_permits_blocked:*/
//        slow_call_blocked:*/outcome_unknown:*/
//        call_no_blocked:*/call_sequence_gap:*/
//        call_duplicate:*/call_time_regression:*/
//        duration_blocked:*/duration_outcome_mismatch:*/
//        writer_blocked:*/call_unknown:*/call_outside_steps:*/
//        calls_empty/calls_over_cap/call_extra_field:*/
//        presented_missing/presented_mismatch:*/
//        presented_extra_field:*/presented_in_plan/
//        completed_without_registration:*/step_unknown:*/
//        steps_missing/steps_empty/steps_over_cap/
//        step_duplicate:*/summary_with_steps/
//        circuit_output_extra_field:*/type_unknown:*/
//        reason_missing/purpose_missing/approval_not_approve/
//        approval_conditional/approval_letter_missing/
//        approval_letter_reused/manifest_rows_drift/
//        manifest_expected_drift/manifest_checksum_drift/
//        payload_extra_field:*/rate_over_cap/ack_claim/
//        overwrite_claim/delete_claim/tier_unknown:*/
//        tier_calibre_mismatch:*/values_hardcoded_claim/
//        price_hardcoded_claim/no_breaker_claim/
//        global_shared_breaker_claim/fallback_as_success_claim/
//        count_excluded_claim/never_open_claim/
//        instant_half_open_claim/unlimited_probes_claim/
//        closed_claim/dispatched_claim/registered_claim/
//        tripped_claim/applied_claim/executed_claim/
//        external_destination_claim/charging_claim/
//        executable_claim/credential_key:*/price_field/
//        extra_field:*/circuit_ref_reused
//  验收数：verify-package-panel-receipt-dispatch-registration-
//        circuit-breaker-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不真熔断不真执行不派发不
//       预告不弹卡不追加本体不点亮不部署不公开不收费不删除不自
//       销账不碰凭证值不外发不外带调用本体；熔断器齐≠已熔断≠
//       已执行≠已登记≠已派发≠已计入≠已追加≠已点亮≠已销账≠下
//       批解锁≠可收费≠已删除；呈递调用链是提案，不证明真通道已
//       有熔断器，开路判定不证明下游真被保护；12闸/核查批准写席
//       分级/窗20最小量10/失败率50慢率50慢界1000/休眠30000/
//       探针3/4xx不计/降级不冒充成功/partialCircuitBreaker标记
//       /限速10/登记落点待指挥官裁；价格数值会员系统自主设置不
//       写死，具体数按发达国家收入+大厂对比+先收未来钱定
//       （James未定），军师API不外卖，真盐值升James。
// 真缺口：重试退避只判失败隔多久再试，限流只判三层配额，舱壁类
// 面在备份/ERP判各自单——13单登记熔断器面此前无一处实算（下游
// 持续失败还硬打会不会雪崩/失败率多少开路/量太小误开/慢调用拖
// 死/开路后快拒还是排队等死/降级冒充成功/多久试探恢复/探针多
// 少/4xx算不算失败/一单开路会不会连累其它单）；同名件施工前套
// 餐件0、开关账「套餐派单登记熔断」命中0（ERP同名件判ERP单，
// 不混）。本包真调用上游水印闸取视图行，本地熔断实算，不复制重
// 试/幂等/乐观并发/限流/矩阵/分片/水印/脱敏/查询/登记判定、
// 不改上游本体、不持有盐值、不外带调用本体。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { retrySpecs, OPERATIONS as RETRY_OPERATIONS,
  WRITE_SEATS, SEATS }
  from './package-panel-receipt-dispatch-registration-retry-backoff-precondition-core.mjs';
import { receiptDispatchRegistrationWatermarkGate, manifestFor,
  RESULT_FIELDS, TIERS, tierChecks,
  SALT_REF as WATERMARK_SALT_REF, LEVEL_FOR, AUDIENCES, LEVELS }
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
export const CIRCUIT_FIELDS = ['checker', 'approver', 'audience',
  'level', 'purpose', 'circuitRef', 'reason', 'type', 'mode',
  'steps', 'registered', 'completed', 'manifest', 'approval',
  'scanCount', 'night', 'offline', 'payloadFields',
  'circuitOutputFields', 'calls', 'failureThresholdPct',
  'slowThresholdPct', 'minVolume', 'windowSize', 'sleepWindowMs',
  'probePermits', 'slowCallMs', 'saltRef', 'presentedCircuit',
  'tierClaim', 'replayCheck', 'calibreClaim', 'ack', 'overwrite',
  'deletePrior'];
export const CIRCUIT_TYPES = ['detail', 'summary'];
export const CIRCUIT_MODES = ['plan', 'verify'];
export const CHECKER = 'liudi-s6';
export const CIRCUIT_APPROVER = 'commander';
export { AUDIENCES, LEVELS, LEVEL_FOR, RESULT_FIELDS, TIERS,
  tierChecks, manifestFor, retrySpecs, SEATS, WRITE_SEATS };
export const SALT_REF = WATERMARK_SALT_REF;
export const OPERATIONS = [...RETRY_OPERATIONS, 'circuit-breaker'];
export const FAILURE_THRESHOLD_DEFAULT = 50;
export const SLOW_THRESHOLD_DEFAULT = 50;
export const MIN_VOLUME_DEFAULT = 10;
export const WINDOW_DEFAULT = 20;
export const SLEEP_WINDOW_DEFAULT = 30000;
export const PROBE_PERMITS_DEFAULT = 3;
export const SLOW_CALL_DEFAULT = 1000;
export const OUTCOMES = ['success', 'failure', 'slow-success',
  'slow-failure', 'excluded-4xx', 'auth'];
export const EXCLUDED = ['excluded-4xx', 'auth'];
export const CIRCUIT_OUTPUT_FIELDS = ['steps', 'breakers',
  'closed', 'open', 'halfOpen', 'allowed', 'rejectedOpen',
  'fallback', 'probes', 'executeCalls', 'circuitChecksum'];
export const CIRCUIT_POLICY =
  'per-slip-rolling-window-failure-slow-rate-half-open-probes';
export const CIRCUIT_STEP_CAP = 13;
export const CIRCUIT_RATE_CAP = 10;
export const CALL_CAP = 130;

export function defaultCalls(steps, completed = []) {
  return steps.filter((st) => !completed.includes(st))
    .map((st) => ({ step: st, operation: 'registration',
      writer: CHECKER, callNo: 1, outcome: 'failure',
      durationMs: 100, atMs: 0 }));
}
export function evaluateCircuit(calls, steps, policy = {}) {
  const thr = policy.failureThresholdPct ??
    FAILURE_THRESHOLD_DEFAULT;
  const slowThr = policy.slowThresholdPct ??
    SLOW_THRESHOLD_DEFAULT;
  const minVolume = policy.minVolume ?? MIN_VOLUME_DEFAULT;
  const windowSize = policy.windowSize ?? WINDOW_DEFAULT;
  const sleepMs = policy.sleepWindowMs ?? SLEEP_WINDOW_DEFAULT;
  const probePermits = policy.probePermits ??
    PROBE_PERMITS_DEFAULT;
  const byStep = new Map();
  for (const c of calls || []) {
    if (!byStep.has(c.step)) byStep.set(c.step, []);
    byStep.get(c.step).push(c);
  }
  let allowed = 0; let rejectedOpen = 0; let fallback = 0;
  let probes = 0; let excluded = 0; let tripped = 0;
  let closed = 0; let open = 0; let halfOpen = 0;
  for (const chain of byStep.values()) {
    const sorted = [...chain].sort((x, y) => x.callNo - y.callNo);
    let state = 'closed'; let window = [];
    let openedAt = null; let probeSuccess = 0;
    for (const c of sorted) {
      if (state === 'open' && c.atMs - openedAt < sleepMs) {
        rejectedOpen += 1; fallback += 1; continue;
      }
      if (state === 'open') {
        state = 'half-open'; probeSuccess = 0;
      }
      allowed += 1;
      if (state === 'half-open') {
        probes += 1;
        if (EXCLUDED.includes(c.outcome)) { excluded += 1; continue; }
        if (c.outcome === 'failure' ||
          c.outcome === 'slow-failure') {
          state = 'open'; openedAt = c.atMs; tripped += 1;
        } else {
          probeSuccess += 1;
          if (probeSuccess >= probePermits) {
            state = 'closed'; window = [];
          }
        }
        continue;
      }
      if (EXCLUDED.includes(c.outcome)) { excluded += 1; continue; }
      window.push(c.outcome);
      if (window.length > windowSize) window.shift();
      if (window.length >= minVolume) {
        const failures = window.filter((o) =>
          o === 'failure' || o === 'slow-failure').length;
        const slow = window.filter((o) =>
          o.startsWith('slow-')).length;
        if (failures * 100 >= thr * window.length ||
          slow * 100 >= slowThr * window.length) {
          state = 'open'; openedAt = c.atMs; tripped += 1;
        }
      }
    }
    if (state === 'closed') closed += 1;
    else if (state === 'open') open += 1;
    else halfOpen += 1;
  }
  const counts = { steps: steps.length, breakers: byStep.size,
    closed, open, halfOpen, allowed, rejectedOpen, fallback,
    probes, executeCalls: 0 };
  counts.circuitChecksum = sha(JSON.stringify(
    CIRCUIT_OUTPUT_FIELDS.slice(0, 10).map((f) => counts[f])))
    .slice(0, 12);
  return { counts, allowed, rejectedOpen, fallback, probes,
    excluded, tripped, closed, open, halfOpen };
}
export function circuitCounts(steps, completed = [], policy = {}) {
  return evaluateCircuit(defaultCalls(steps, completed), steps,
    policy).counts;
}

export function circuitSpecs() {
  return retrySpecs().map((s) => {
    const spec = { seq: s.seq, step: s.step, slipId: s.slipId,
      depsCount: s.depsCount, expectedReceipts: s.expectedReceipts,
      ruler: s.ruler, registrar: s.registrar,
      slipFingerprint: s.slipFingerprint,
      retryFingerprint: s.retryFingerprint,
      circuitPolicy: CIRCUIT_POLICY,
      circuitRule:
        'window20-min10-fail50-slow50-sleep30s-probes3' };
    spec.circuitFingerprint = sha(JSON.stringify(
      ['circuit-breaker', spec.slipId, spec.retryFingerprint,
        spec.registrar])).slice(0, 12);
    return spec;
  });
}

const seenRefs = new Map();
export function receiptDispatchRegistrationCircuitGate(rawInput = {}) {
  const input = rawInput || {};
  const errors = [];
  const CLAIM_KEYS = { closed: 'closed_claim',
    accepted: 'closed_claim', dispatched: 'dispatched_claim',
    registeredClaim: 'registered_claim',
    tripped: 'tripped_claim', applied: 'applied_claim',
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
    else if (!CIRCUIT_FIELDS.includes(k) && !CLAIM_KEYS[k]) {
      errors.push(`extra_field:${k}`);
    }
  }
  for (const f of ['checker', 'audience', 'level', 'purpose',
    'circuitRef', 'reason', 'saltRef']) {
    if (!input[f]) {
      errors.push(f === 'purpose' ? 'purpose_missing'
        : f === 'reason' ? 'reason_missing'
          : `circuit_missing_field:${f}`);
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
  if (!CIRCUIT_TYPES.includes(type)) {
    errors.push(`type_unknown:${type}`);
  } else if ((level === 'summary') !== (type === 'summary')) {
    errors.push(`type_unknown:${type}-for-${level}`);
  }
  const mode = input.mode || 'plan';
  if (!CIRCUIT_MODES.includes(mode)) {
    errors.push(`mode_blocked:${mode}`);
  }
  if (input.saltRef && input.saltRef !== SALT_REF) {
    errors.push(`salt_ref_blocked:${input.saltRef}`);
  }
  const pct = (v, dflt, name) => {
    const x = v ?? dflt;
    if (!Number.isInteger(x) || x < 10 || x > 90) {
      errors.push(`${name}:${x}`); return dflt;
    }
    return x;
  };
  const failureThresholdPct = pct(input.failureThresholdPct,
    FAILURE_THRESHOLD_DEFAULT, 'failure_threshold_blocked');
  const slowThresholdPct = pct(input.slowThresholdPct,
    SLOW_THRESHOLD_DEFAULT, 'slow_threshold_blocked');
  const windowSize = input.windowSize ?? WINDOW_DEFAULT;
  if (!Number.isInteger(windowSize) || windowSize < 5 ||
    windowSize > 100) {
    errors.push(`window_blocked:${windowSize}`);
  }
  const minVolume = input.minVolume ?? MIN_VOLUME_DEFAULT;
  if (!Number.isInteger(minVolume) || minVolume < 1 ||
    minVolume > 50 ||
    (Number.isInteger(windowSize) && minVolume > windowSize)) {
    errors.push(`min_volume_blocked:${minVolume}`);
  }
  const sleepWindowMs = input.sleepWindowMs ??
    SLEEP_WINDOW_DEFAULT;
  if (!Number.isInteger(sleepWindowMs) || sleepWindowMs < 1000 ||
    sleepWindowMs > 300000) {
    errors.push(`sleep_window_blocked:${sleepWindowMs}`);
  }
  const probePermits = input.probePermits ??
    PROBE_PERMITS_DEFAULT;
  if (!Number.isInteger(probePermits) || probePermits < 1 ||
    probePermits > 10) {
    errors.push(`probe_permits_blocked:${probePermits}`);
  }
  const slowCallMs = input.slowCallMs ?? SLOW_CALL_DEFAULT;
  if (!Number.isInteger(slowCallMs) || slowCallMs < 100 ||
    slowCallMs > 60000) {
    errors.push(`slow_call_blocked:${slowCallMs}`);
  }
  const policy = { failureThresholdPct, slowThresholdPct,
    minVolume: Number.isInteger(minVolume) && minVolume >= 1 &&
      minVolume <= 50 ? minVolume : MIN_VOLUME_DEFAULT,
    windowSize: Number.isInteger(windowSize) && windowSize >= 5 &&
      windowSize <= 100 ? windowSize : WINDOW_DEFAULT,
    sleepWindowMs: Number.isInteger(sleepWindowMs) &&
      sleepWindowMs >= 1000 && sleepWindowMs <= 300000
      ? sleepWindowMs : SLEEP_WINDOW_DEFAULT,
    probePermits: Number.isInteger(probePermits) &&
      probePermits >= 1 && probePermits <= 10
      ? probePermits : PROBE_PERMITS_DEFAULT };
  const slowBound = Number.isInteger(slowCallMs) &&
    slowCallMs >= 100 && slowCallMs <= 60000
    ? slowCallMs : SLOW_CALL_DEFAULT;
  const specs = circuitSpecs();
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
    if (steps.length > CIRCUIT_STEP_CAP) {
      errors.push('steps_over_cap');
    }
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
  const calls = input.calls !== undefined ? input.calls
    : defaultCalls(chosenList, completed);
  if (input.calls !== undefined && !calls.length &&
    chosenList.some((st) => !completed.includes(st))) {
    errors.push('calls_empty');
  }
  if (calls.length > CALL_CAP) errors.push('calls_over_cap');
  const cleanCalls = [];
  const chains = new Map();
  for (const c of calls) {
    for (const k of Object.keys(c)) {
      if (!['step', 'operation', 'writer', 'callNo', 'outcome',
        'durationMs', 'atMs'].includes(k)) {
        errors.push(`call_extra_field:${k}`);
      }
    }
    if (!spec[c.step]) {
      errors.push(`call_unknown:${c.step}`); continue;
    }
    if (!chosen.has(c.step)) {
      errors.push(`call_outside_steps:${c.step}`); continue;
    }
    const operation = c.operation || 'registration';
    if (!OPERATIONS.includes(operation)) {
      errors.push(`operation_unknown:${operation}`); continue;
    }
    const writer = c.writer || CHECKER;
    if (!WRITE_SEATS.includes(writer)) {
      errors.push(`writer_blocked:${writer}`); continue;
    }
    if (!OUTCOMES.includes(c.outcome)) {
      errors.push(`outcome_unknown:${c.outcome}`); continue;
    }
    if (!Number.isInteger(c.callNo) || c.callNo < 1 ||
      c.callNo > 130) {
      errors.push(`call_no_blocked:${c.step}.${c.callNo}`);
      continue;
    }
    const durationMs = c.durationMs ?? 100;
    if (!Number.isInteger(durationMs) || durationMs < 0) {
      errors.push(`duration_blocked:${c.step}.${durationMs}`);
      continue;
    }
    const isSlow = c.outcome.startsWith('slow-');
    if (!EXCLUDED.includes(c.outcome) &&
      isSlow !== (durationMs >= slowBound)) {
      errors.push(`duration_outcome_mismatch:${c.step}`);
      continue;
    }
    const atMs = c.atMs ?? 0;
    if (!Number.isInteger(atMs) || atMs < 0) {
      errors.push(`call_time_regression:${c.step}.${atMs}`);
      continue;
    }
    if (!chains.has(c.step)) chains.set(c.step, []);
    const clean = { ...c, writer, operation, durationMs, atMs };
    chains.get(c.step).push(clean);
    cleanCalls.push(clean);
  }
  for (const [st, chain] of chains) {
    const sorted = [...chain].sort((x, y) => x.callNo - y.callNo);
    const seen = new Set();
    sorted.forEach((c, i) => {
      if (seen.has(c.callNo)) {
        errors.push(`call_duplicate:${st}.${c.callNo}`);
      }
      seen.add(c.callNo);
      if (c.callNo !== i + 1) {
        errors.push(`call_sequence_gap:${st}.${c.callNo}`);
      }
      if (i > 0 && c.atMs < sorted[i - 1].atMs) {
        errors.push(`call_time_regression:${st}.${c.callNo}`);
      }
    });
  }
  const evaluated = evaluateCircuit(cleanCalls, chosenList, policy);
  const approval = input.approval;
  let approved = false;
  if (approval !== undefined) {
    if (approval.approver &&
      approval.approver !== CIRCUIT_APPROVER) {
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
    } else if (approval.letterRef === input.circuitRef) {
      errors.push('approval_letter_reused');
    }
    approved = errors.length === 0;
  }
  if (input.approver && input.approver !== CIRCUIT_APPROVER) {
    errors.push(`approver_blocked:${input.approver}`);
  }
  if ((input.scanCount ?? 1) > CIRCUIT_RATE_CAP) {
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
  for (const f of input.circuitOutputFields || []) {
    if (!CIRCUIT_OUTPUT_FIELDS.includes(f)) {
      errors.push(`circuit_output_extra_field:${f}`);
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
    const claims = { valuesHardcoded: 'values_hardcoded_claim',
      priceHardcoded: 'price_hardcoded_claim',
      noBreaker: 'no_breaker_claim',
      globalSharedBreaker: 'global_shared_breaker_claim',
      fallbackAsSuccess: 'fallback_as_success_claim',
      countExcluded: 'count_excluded_claim',
      neverOpen: 'never_open_claim',
      instantHalfOpen: 'instant_half_open_claim',
      unlimitedProbes: 'unlimited_probes_claim' };
    for (const [k, v] of Object.entries(claims)) {
      if (input.calibreClaim[k]) errors.push(v);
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
  const presented = input.presentedCircuit;
  if (mode === 'verify') {
    if (!presented || typeof presented !== 'object') {
      errors.push('presented_missing');
    } else {
      for (const k of Object.keys(presented)) {
        if (!CIRCUIT_OUTPUT_FIELDS.includes(k)) {
          errors.push(`presented_extra_field:${k}`);
        }
      }
      const mismatched = CIRCUIT_OUTPUT_FIELDS.filter(
        (f) => presented[f] !== counts[f]);
      if (mismatched.length) {
        errors.push(`presented_mismatch:${mismatched.join(',')}`);
      }
      verify = { mismatched, exact: mismatched.length === 0 };
    }
  } else if (presented) {
    errors.push('presented_in_plan');
  }
  const upstreamRef = 'cb-up-' + sha(JSON.stringify([
    input.circuitRef, audience, level, input.purpose,
    [...chosen].sort(), [...registered].sort(),
    [...completed].sort()])).slice(0, 12);
  const view = receiptDispatchRegistrationWatermarkGate({
    watermarker: 'liudi-s6', audience, level,
    purpose: input.purpose || 'circuit-view',
    watermarkRef: upstreamRef, reason: 'circuit-view',
    type, mode: 'embed',
    steps: type === 'detail' ? [...chosen] : undefined,
    registered, completed, saltRef: WATERMARK_SALT_REF,
    manifest: manifestFor([...chosen].filter((st) => spec[st])),
    approval: { approver: 'commander', decision: 'approve',
      conditional: false, letterRef: 'CMD-CB-UP-1' },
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
    input.circuitRef, input.reason, type, mode,
    [...chosen].sort(), expectedSum, policy, slowBound,
    calls.map((c) => [c.step, c.operation, c.writer, c.callNo,
      c.outcome, c.durationMs, c.atMs]),
    [...registered].sort(), [...completed].sort(),
    input.presentedCircuit || null,
  ])).slice(0, 12);
  let duplicate = false;
  if (errors.length === 0 && input.circuitRef) {
    const prior = seenRefs.get(input.circuitRef);
    if (prior && prior !== fingerprint) {
      errors.push('circuit_ref_reused');
    } else if (prior) duplicate = true;
    else seenRefs.set(input.circuitRef, fingerprint);
  }
  if (input.replayCheck && input.replayCheck.circuitRef &&
    input.replayCheck.fingerprint &&
    seenRefs.has(input.replayCheck.circuitRef) &&
    seenRefs.get(input.replayCheck.circuitRef) !==
      input.replayCheck.fingerprint &&
    input.replayCheck.circuitRef !== input.circuitRef) {
    errors.push('circuit_ref_reused');
  }
  const finalValid = errors.length === 0;
  const active = finalValid && !queued;
  return {
    valid: finalValid, queued, duplicate, approved,
    proposeOnly: !approved, mode,
    matched: active ? chosen.size : 0,
    marked: active ? view.marked : 0,
    suppressed: active ? view.suppressed : 0,
    circuitCounts: active ? counts : null,
    allowed: evaluated.allowed,
    rejectedOpen: evaluated.rejectedOpen,
    fallback: evaluated.fallback, probes: evaluated.probes,
    excluded: evaluated.excluded, tripped: evaluated.tripped,
    closedBreakers: evaluated.closed,
    openBreakers: evaluated.open,
    halfOpenBreakers: evaluated.halfOpen,
    summary: active ? view.summary : null,
    suppressedCells: active ? view.suppressedCells : 0,
    verify: active ? verify : null,
    expectedSum: finalValid ? expectedSum : 0,
    withinCircuitEdges: withinEdges, danglingEdges,
    partialCircuitBreaker: chosen.size > 0 && chosen.size < 13,
    trippedClaim: false, applied: false, executed: false,
    closed: false, nextBatchUnlocked: 0, executable: false,
    manifest: manifestFor([...chosen].filter((st) => spec[st])),
    fingerprint, errors,
  };
}

function scenarios() {
  const specs = circuitSpecs();
  const S = specs.map((s) => s.step);
  const part = S.slice(0, 3);
  const appr = { approver: 'commander', decision: 'approve',
    conditional: false, letterRef: 'CMD-CB-1' };
  let n = 0;
  const base = (over = {}) => ({
    checker: 'liudi-s6', audience: 'liudi-s1', level: 'masked',
    purpose: 'share-registration-view',
    circuitRef: `circuit-${++n}`, reason: 'audience-view',
    type: 'detail', mode: 'plan', steps: S, saltRef: SALT_REF,
    manifest: manifestFor(S), approval: appr, ...over });
  const counts = circuitCounts(S, []);
  const call = (step, extra = {}) => ({ step,
    operation: 'registration', writer: 'liudi-s6', callNo: 1,
    outcome: 'failure', durationMs: 100, atMs: 0, ...extra });
  const allCalls = () => S.map((st) => call(st));
  const chain = (step, outcomes, startAt = 0, gap = 100) =>
    outcomes.map((oc, i) => call(step, { callNo: i + 1,
      outcome: oc, atMs: startAt + i * gap,
      durationMs: oc.startsWith('slow-') ? 1500 : 100 }));
  const withChain = (outcomes, extra = []) => [
    ...chain(S[0], outcomes), ...extra.map((c, i) =>
      call(S[0], { callNo: outcomes.length + i + 1, ...c })),
    ...allCalls().slice(1)];
  const F10 = Array(10).fill('failure');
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
    ['all-succeeded', base({ calls: S.map((st) =>
      call(st, { outcome: 'success' })) })],
    ['trip-open', base({ calls: withChain(F10) })],
    ['trip-reject-fallback', base({ calls: withChain(F10, [
      { outcome: 'success', atMs: 1000 },
      { outcome: 'success', atMs: 2000 }]) })],
    ['half-open-recover', base({ calls: withChain(F10, [
      { outcome: 'success', atMs: 40000 },
      { outcome: 'success', atMs: 41000 },
      { outcome: 'success', atMs: 42000 }]) })],
    ['probe-fail-reopen', base({ calls: withChain(F10, [
      { outcome: 'success', atMs: 40000 },
      { outcome: 'failure', atMs: 41000 },
      { outcome: 'success', atMs: 42000 }]) })],
    ['half-open-pending', base({ calls: withChain(F10, [
      { outcome: 'success', atMs: 40000 }]) })],
    ['slow-trip', base({ calls: withChain(
      Array(10).fill('slow-success')) })],
    ['excluded-not-counted', base({ calls: withChain(
      Array(10).fill('excluded-4xx')) })],
    ['auth-not-counted', base({ calls: withChain(
      Array(10).fill('auth')) })],
    ['below-min-volume', base({ calls: withChain(
      Array(9).fill('failure')) })],
    ['rate-exact-50', base({ calls: withChain([
      ...Array(5).fill('success'),
      ...Array(5).fill('failure')]) })],
    ['rate-below-50', base({ calls: withChain([
      ...Array(6).fill('success'),
      ...Array(4).fill('failure')]) })],
    ['isolation-other-slips', base({ calls: withChain(F10, [
      { outcome: 'success', atMs: 1000 }]) })],
    ['commander-writer', base({ calls: S.map((st) =>
      call(st, { writer: 'commander' })) })],
    ['threshold-90', base({ failureThresholdPct: 90,
      calls: withChain(F10) })],
    ['threshold-10', base({ failureThresholdPct: 10 })],
    ['min-volume-1', base({ minVolume: 1 })],
    ['window-5', base({ windowSize: 5, minVolume: 5,
      calls: withChain(Array(5).fill('failure')) })],
    ['sleep-1000', base({ sleepWindowMs: 1000,
      calls: withChain(F10, [
        { outcome: 'success', atMs: 2000 },
        { outcome: 'success', atMs: 2100 },
        { outcome: 'success', atMs: 2200 }]) })],
    ['probe-permits-1', base({ probePermits: 1,
      calls: withChain(F10, [
        { outcome: 'success', atMs: 40000 }]) })],
    ['verify-exact', base({ mode: 'verify',
      presentedCircuit: counts })],
    ['field-subset', base({ payloadFields: ['state'],
      circuitOutputFields: ['allowed', 'executeCalls',
        'circuitChecksum'] })],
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
    ['mode-unknown', base({ mode: 'trip' })],
    ['purpose-missing', base({ purpose: undefined })],
    ['reason-missing', base({ reason: undefined })],
    ['salt-ref-unknown', base({ saltRef: 'saltref:other' })],
    ['salt-value', base({ saltValue: 'x' })],
    ['mapping', base({ mapping: {} })],
    ['threshold-low', base({ failureThresholdPct: 9 })],
    ['threshold-high', base({ failureThresholdPct: 91 })],
    ['threshold-fractional', base({ failureThresholdPct: 50.5 })],
    ['slow-threshold-low', base({ slowThresholdPct: 9 })],
    ['min-volume-zero', base({ minVolume: 0 })],
    ['min-volume-over-window', base({ minVolume: 21 })],
    ['window-low', base({ windowSize: 4 })],
    ['window-over', base({ windowSize: 101 })],
    ['sleep-low', base({ sleepWindowMs: 999 })],
    ['sleep-over', base({ sleepWindowMs: 300001 })],
    ['probes-zero', base({ probePermits: 0 })],
    ['probes-over', base({ probePermits: 11 })],
    ['slow-call-low', base({ slowCallMs: 99 })],
    ['outcome-unknown', base({ calls: allCalls().map(
      (x, i) => i === 0 ? { ...x, outcome: 'mystery' } : x) })],
    ['call-no-zero', base({ calls: allCalls().map(
      (x, i) => i === 0 ? { ...x, callNo: 0 } : x) })],
    ['call-sequence-gap', base({ calls: [
      call(S[0], { callNo: 2 }), ...allCalls().slice(1)] })],
    ['call-duplicate', base({ calls: [
      call(S[0]), call(S[0]), ...allCalls().slice(1)] })],
    ['call-time-regression', base({ calls: [
      ...chain(S[0], ['failure', 'failure']),
      call(S[0], { callNo: 3, atMs: 50 }),
      ...allCalls().slice(1)] })],
    ['duration-negative', base({ calls: allCalls().map(
      (x, i) => i === 0 ? { ...x, durationMs: -1 } : x) })],
    ['slow-duration-mismatch', base({ calls: allCalls().map(
      (x, i) => i === 0 ? { ...x, outcome: 'slow-success' }
        : x) })],
    ['fast-duration-mismatch', base({ calls: allCalls().map(
      (x, i) => i === 0 ? { ...x, outcome: 'success',
        durationMs: 1500 } : x) })],
    ['operation-unknown', base({ calls: allCalls().map(
      (x, i) => i === 0 ? { ...x, operation: 'nope-op' } : x) })],
    ['writer-james', base({ calls: allCalls().map(
      (x, i) => i === 0 ? { ...x, writer: 'james' } : x) })],
    ['writer-seat', base({ calls: allCalls().map(
      (x, i) => i === 0 ? { ...x, writer: 'liudi-s1' } : x) })],
    ['writer-public', base({ calls: allCalls().map(
      (x, i) => i === 0 ? { ...x, writer: 'public' } : x) })],
    ['call-unknown', base({
      calls: [call('nope'), ...allCalls().slice(1)] })],
    ['call-outside-steps', base({ steps: part,
      manifest: manifestFor(part), calls: [call(S[5])] })],
    ['calls-empty', base({ calls: [] })],
    ['calls-over-cap', base({ calls: Array.from(
      { length: 131 }, (_, i) => call(S[i % 13],
        { callNo: Math.floor(i / 13) + 1, atMs: i })) })],
    ['call-extra-payload', base({ calls: allCalls().map(
      (x, i) => i === 0 ? { ...x, payload: {} } : x) })],
    ['call-extra-letter', base({ calls: allCalls().map(
      (x, i) => i === 0 ? { ...x, letterRef: 'x' } : x) })],
    ['call-extra-evidence', base({ calls: allCalls().map(
      (x, i) => i === 0 ? { ...x, evidence: 'x' } : x) })],
    ['no-breaker-claim', base({ calibreClaim:
      { noBreaker: true } })],
    ['global-shared-claim', base({ calibreClaim:
      { globalSharedBreaker: true } })],
    ['fallback-success-claim', base({ calibreClaim:
      { fallbackAsSuccess: true } })],
    ['count-excluded-claim', base({ calibreClaim:
      { countExcluded: true } })],
    ['never-open-claim', base({ calibreClaim:
      { neverOpen: true } })],
    ['instant-half-open-claim', base({ calibreClaim:
      { instantHalfOpen: true } })],
    ['unlimited-probes-claim', base({ calibreClaim:
      { unlimitedProbes: true } })],
    ['verify-missing', base({ mode: 'verify' })],
    ['verify-allowed-tamper', base({ mode: 'verify',
      presentedCircuit: { ...counts, allowed: 12 } })],
    ['verify-open-tamper', base({ mode: 'verify',
      presentedCircuit: { ...counts, open: 1 } })],
    ['verify-execute-tamper', base({ mode: 'verify',
      presentedCircuit: { ...counts, executeCalls: 1 } })],
    ['verify-extra-field', base({ mode: 'verify',
      presentedCircuit: { ...counts, callBody: [] } })],
    ['presented-in-plan', base({ presentedCircuit: counts })],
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
      circuitOutputFields: ['callBody'] })],
    ['output-extra-dedupe', base({
      circuitOutputFields: ['dedupeCode'] })],
    ['rate-over', base({ scanCount: 11 })],
    ['ack-claim', base({ ack: true })],
    ['tripped-claim', base({ tripped: true })],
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
    suppressed: r.suppressed, circuitCounts: r.circuitCounts,
    allowed: r.allowed, rejectedOpen: r.rejectedOpen,
    fallback: r.fallback, probes: r.probes,
    excluded: r.excluded, tripped: r.tripped,
    closedBreakers: r.closedBreakers,
    openBreakers: r.openBreakers,
    halfOpenBreakers: r.halfOpenBreakers,
    summary: r.summary, suppressedCells: r.suppressedCells,
    verify: r.verify, expectedSum: r.expectedSum,
    withinCircuitEdges: r.withinCircuitEdges,
    danglingEdges: r.danglingEdges,
    partialCircuitBreaker: r.partialCircuitBreaker,
    trippedClaim: r.trippedClaim, applied: r.applied,
    closed: r.closed, nextBatchUnlocked: r.nextBatchUnlocked,
    errors: r.errors });
  const out = list.map(([id, input]) => shape(id,
    receiptDispatchRegistrationCircuitGate(input)));
  const dupInput = base({ circuitRef: 'circuit-dup-1' });
  receiptDispatchRegistrationCircuitGate(dupInput);
  out.push(shape('duplicate-idempotent',
    receiptDispatchRegistrationCircuitGate(dupInput)));
  out.push(shape('circuit-ref-reused',
    receiptDispatchRegistrationCircuitGate(
      base({ circuitRef: 'circuit-dup-1',
        purpose: 'other-purpose' }))));
  out.push(shape('approval-letter-reused',
    receiptDispatchRegistrationCircuitGate(
      base({ circuitRef: 'circuit-letter-1',
        approval: { ...appr, letterRef: 'circuit-letter-1' } }))));
  return out;
}

export function buildReceiptDispatchRegistrationCircuit() {
  const specs = circuitSpecs();
  const tc = tierChecks();
  const counts = circuitCounts(specs.map((s) => s.step), []);
  const totals = {
    slips: specs.length,
    expectedReceipts: specs.reduce(
      (a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 36, priceReceiptOutsideChain: 1,
    circuitFingerprintsUnique: new Set(
      specs.map((s) => s.circuitFingerprint)).size,
    retryFingerprintsUnique: new Set(
      specs.map((s) => s.retryFingerprint)).size,
    dependencyEdges: slips().reduce((a, s) => a + s.deps.length, 0),
    payloadFieldCount: RESULT_FIELDS.length,
    circuitOutputFieldCount: CIRCUIT_OUTPUT_FIELDS.length,
    circuitStepCap: CIRCUIT_STEP_CAP,
    operations: OPERATIONS.length, seats: SEATS.length,
    breakers: counts.breakers, closed: counts.closed,
    open: counts.open, halfOpen: counts.halfOpen,
    allowed: counts.allowed, rejectedOpen: counts.rejectedOpen,
    fallback: counts.fallback, probes: counts.probes,
    executeCalls: counts.executeCalls,
    circuitChecksum: counts.circuitChecksum,
    manifestChecksum: manifestFor(specs.map((s) => s.step)).checksum,
    fullRegisteredReady: Object.values(deriveStates(
      specs.map((s) => s.step))).filter((v) => v === 'ready').length,
    tierChecksPassed: tc.filter((x) => x.found).length,
    tierChecksTotal: tc.length,
    totalFingerprint: sha(JSON.stringify(
      specs.map((s) => s.circuitFingerprint))).slice(0, 12),
  };
  return {
    package: 'package-panel-receipt-dispatch-registration-circuit-breaker-precondition',
    operator: 'liudi-s6', organ: 'membership+panel',
    judgement: 'receipt-dispatch-registration-circuit-breaker-precondition-awaiting-policy',
    synthetic: true, appendReady: false, price: null,
    pending_unique_total: null, ruling: null,
    circuitSpecs: specs, tiers: TIERS, tierChecks: tc,
    scenarios: scenarios(), totals,
    trueRegistered: 0, trueTripped: 0, trueDispatched: 0,
    counted: 0, closed: 0, nextBatchUnlocked: 0,
    appendedDrafts: '0/15', litDrafts: '0/15',
    boundary: { applied: false, appendedToBody: false,
      panelLit: false, deployed: false, publicOpen: false,
      charging: false, registeredOnBus: false, executed: false,
      accepted: false, cardShown: false, announced: false,
      scriptWritten: false, registered: false, tripped: false,
      credentialTouched: false, deleted: false },
  };
}

export function validateReceiptDispatchRegistrationCircuit(s) {
  const errors = [];
  if (s.totals.slips !== 13) errors.push('slips_not_13');
  if (s.totals.expectedReceipts !== 363) {
    errors.push('expected_not_363');
  }
  if (s.totals.circuitFingerprintsUnique !== 13) {
    errors.push('circuit_fingerprints_not_unique');
  }
  if (s.totals.breakers !== 13 || s.totals.closed !== 13 ||
    s.totals.open !== 0 || s.totals.halfOpen !== 0 ||
    s.totals.allowed !== 13 || s.totals.rejectedOpen !== 0 ||
    s.totals.fallback !== 0 || s.totals.probes !== 0 ||
    s.totals.executeCalls !== 0) {
    errors.push('circuit_totals_not_13_13_0_0_13_0_0_0_0');
  }
  if (s.totals.fullRegisteredReady !== 1) {
    errors.push('full_registered_ready_not_1');
  }
  if (s.totals.tierChecksPassed !== s.totals.tierChecksTotal) {
    errors.push('tier_checks_not_all_found');
  }
  if (s.price !== null) errors.push('price_not_null');
  if (s.trueRegistered !== 0 || s.trueTripped !== 0 ||
    s.trueDispatched !== 0 || s.counted !== 0 || s.closed !== 0) {
    errors.push('true_state_not_zero');
  }
  for (const [k, v] of Object.entries(s.boundary)) {
    if (v !== false) errors.push(`boundary_not_false:${k}`);
  }
  return errors;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--trip')) {
    console.error('refused: precondition only, no true trip');
    process.exit(2);
  }
  const s = buildReceiptDispatchRegistrationCircuit();
  const errors = validateReceiptDispatchRegistrationCircuit(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'package-panel-receipt-dispatch-registration-circuit-breaker-precondition-status-2026-12-23.json',
      dir), JSON.stringify(s, null, 2));
  }
  console.log(JSON.stringify({ totals: s.totals,
    scenarios: s.scenarios.map((x) => [x.id, x.valid, x.matched,
      x.marked, x.suppressed,
      x.circuitCounts && x.circuitCounts.allowed,
      x.allowed, x.rejectedOpen, x.fallback, x.probes,
      x.excluded, x.tripped, x.closedBreakers, x.openBreakers,
      x.halfOpenBreakers, x.expectedSum, x.withinCircuitEdges,
      x.danglingEdges, x.partialCircuitBreaker, x.errors]),
    errors }, null, 2));
  process.exit(errors.length ? 1 : 0);
}
