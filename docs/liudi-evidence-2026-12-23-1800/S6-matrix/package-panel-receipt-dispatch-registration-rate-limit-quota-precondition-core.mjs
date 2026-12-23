// 套餐派单登记限流配额前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入登记权限矩阵 accessMatrixSpecs()/OPERATIONS/
//        SEATS、登记水印 receiptDispatchRegistrationWatermarkGate()/
//        manifestFor()/RESULT_FIELDS/TIERS/tierChecks()/SALT_REF、
//        登记查询 deriveStates() 与登记 slips() 依赖边——13单
//        S6-ORD-R01..R13、预期回执363封（不与台账36封混计，
//        价格1封链外单独）、全登记ready只dispatch1单；四档正本
//        PACKAGE_FOUR_TIERS.md 经 tierChecks 回读核对19/19
//        （CMD20261223061，旧三档作废，中档=个人开发者）；价格
//        与全部数值（容量/互联台数/群数量/入门数据源数量等）
//        会员系统自主设置不写死、改数值不重新发布版本，表内为
//        当前默认值（James 16:23/16:26/16:28/16:31）；限流配额
//        仅 SIM-ONLY 本地配额表与呈递用量测算（真登记0真限流0，
//        不持有盐值不外发，配额齐不证明真限流器已装或真通道无
//        限流口）；price=null；不复制矩阵/分片/水印/脱敏/查询/
//        登记判定不改上游本体（7,522,363B未动），只判13单登记
//        限流配额面，视图行真调用上游水印闸取标记行、依赖边
//        slips()真取
//  输出：限流配额规格13单逐单12字段（序/步/单号/依赖数/预期回
//        执/裁席/登记席/单指纹/权限矩阵指纹/限流策略/操作清单
//        /限流配额指纹），预期回执363封；限流闸12闸提案（核查
//        只认liudi-s6、批准只认指挥官approve非附条件+独立
//        letterRef不复用rateLimitRef、自批挡；受众指挥官/
//        James/其余五席，公开未知本席自发挡；级别承水印闸full
//        只指挥官、masked只其余五席、James只summary，级别受众
//        不对版整拒；席位配额/分钟指挥官60/登记席40/其余五席
//        各20/James汇总10/公开0，席位总210；操作配额/分钟常规
//        30/加密解密签名20/压缩解压导出导入格式转换分片重操作
//        10，32操作总810；全局120/分钟封顶，优先保留24只给指
//        挥官与James，非优先用量超96挤占保留区整拒；窗口只认
//        60/300/3600秒等比缩放，令牌桶突发上限等于每分钟席位
//        配额不随窗口放大；超额Retry-After按超量除回填速率向
//        上取整，超额不静默放行；借/转/通配配额整拒；执行配
//        额恒0；输出白名单11字段不带防重码/letterRef/证据/用
//        量本体；缺单标partialRateLimit；整批一错全拒；原因+
//        用途必填；载荷白名单7字段；单次上限13单、限速10；夜
//        里离线挂队不测算；重复幂等rateLimitRef异参复用挡；只
//        读不改状态不产生ack不宣称已限流已执行）；判定
//        receipt-dispatch-registration-rate-limit-quota-
//        precondition-awaiting-limits
//  字段：rateLimitSpecs[]；tiers[]；tierChecks[]；
//        scenarios[]；totals；trueRegistered=0；
//        trueLimited=0；trueDispatched=0；counted=0；
//        closed=0；nextBatchUnlocked=0；appendedDrafts=0/15；
//        litDrafts=0/15；pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted/limited/enforced/executed/
//        registered/credentialTouched/deleted=false
//  错误态：rate_limit_missing_field:*/checker_blocked:*/
//        approver_blocked:*/self_approve_blocked/
//        audience_blocked:*/level_blocked:*/
//        level_audience_mismatch:*/mode_blocked:*/
//        window_blocked:*/usage_empty/usage_over_cap/
//        usage_seat_unknown:*/usage_operation_unknown:*/
//        usage_count_blocked:*/usage_burst_blocked:*/
//        usage_duplicate:*/seat_quota_exceeded:*/
//        operation_quota_exceeded:*/global_quota_exceeded/
//        reserve_squeezed/burst_exceeded:*/
//        execute_usage_blocked/wildcard_blocked:*/
//        borrow_blocked/transfer_blocked/
//        presented_missing/presented_mismatch:*/
//        presented_extra_field:*/presented_in_plan/
//        completed_without_registration:*/step_unknown:*/
//        steps_missing/steps_empty/steps_over_cap/
//        step_duplicate:*/summary_with_steps/
//        rate_limit_output_extra_field:*/type_unknown:*/
//        reason_missing/purpose_missing/approval_not_approve/
//        approval_conditional/approval_letter_missing/
//        approval_letter_reused/manifest_rows_drift/
//        manifest_expected_drift/manifest_checksum_drift/
//        payload_extra_field:*/rate_over_cap/ack_claim/
//        overwrite_claim/delete_claim/tier_unknown:*/
//        tier_calibre_mismatch:*/values_hardcoded_claim/
//        price_hardcoded_claim/closed_claim/dispatched_claim/
//        registered_claim/limited_claim/enforced_claim/
//        executed_claim/external_destination_claim/
//        charging_claim/executable_claim/credential_key:*/
//        price_field/extra_field:*/rate_limit_ref_reused
//  验收数：verify-package-panel-receipt-dispatch-registration-
//        rate-limit-quota-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不真限流不派发不预告不弹
//       卡不追加本体不点亮不部署不公开不收费不删除不自销账不碰
//       凭证值不外发不外带用量本体；配额齐≠已限流≠已执行≠已登
//       记≠已派发≠已计入≠已追加≠已点亮≠已销账≠下批解锁≠可收
//       费≠已删除；配额表只是前置提案，真限流器与真计数未证，
//       执行配额恒0不证明真通道无限流口；12闸/核查批准受众分
//       级/席位配额60/40/20/10/0/操作配额30/20/10与重操作清
//       单/全局120与优先保留24/窗口60/300/3600与突发不放大/
//       Retry-After/借转通配整拒/partialRateLimit标记/限速10/
//       登记落点待指挥官裁；价格数值会员系统自主设置不写死，具
//       体数按发达国家收入+大厂对比+先收未来钱定（James未
//       定），军师API不外卖，真盐值创建/保管升James保留域。
// 真缺口：权限矩阵只判32操作对9席位逐格谁能提议/批准/看哪级，
// 各登记面闸只各自声明单次13限速10一句，分片传输只判逐片重组，
// 脱敏只判谁看哪级——13单登记限流配额面此前无一处实算（每席每
// 分钟多少/每操作多少/全局封顶/重操作低配额/突发瞬间打满/超额
// Retry-After/指挥官与James汇总被同席挤占/借配额通配/呈递配额
// 表篡改）；同名件施工前文件0、开关账「套餐派单登记限流」命中0
// （ERP/备份同名件判各自单，不混）。本包真调用上游水印闸取视图
// 行，本地配额实算，不复制矩阵/分片/水印/脱敏/查询/登记判定、
// 不改上游本体、不持有盐值、不外带用量本体。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { accessMatrixSpecs, OPERATIONS as MATRIX_OPERATIONS,
  SEATS }
  from './package-panel-receipt-dispatch-registration-access-matrix-precondition-core.mjs';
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
export const RATE_LIMIT_FIELDS = ['checker', 'approver',
  'audience', 'level', 'purpose', 'rateLimitRef', 'reason',
  'type', 'mode', 'steps', 'registered', 'completed', 'manifest',
  'approval', 'scanCount', 'night', 'offline', 'payloadFields',
  'rateLimitOutputFields', 'usage', 'windowSeconds', 'saltRef',
  'presentedQuota', 'tierClaim', 'replayCheck', 'calibreClaim',
  'ack', 'overwrite', 'deletePrior'];
export const RATE_LIMIT_TYPES = ['detail', 'summary'];
export const RATE_LIMIT_MODES = ['plan', 'verify'];
export const CHECKER = 'liudi-s6';
export const RATE_LIMIT_APPROVER = 'commander';
export { AUDIENCES, LEVELS, LEVEL_FOR, RESULT_FIELDS, TIERS,
  tierChecks, manifestFor, accessMatrixSpecs, SEATS };
export const SALT_REF = WATERMARK_SALT_REF;
export const OPERATIONS = [...MATRIX_OPERATIONS, 'rate-limit'];
export const WINDOWS = [60, 300, 3600];
export const SEAT_QUOTA_PER_MIN = { commander: 60,
  'liudi-s6': 40, 'liudi-s1': 20, 'liudi-s2': 20,
  'liudi-s3': 20, 'liudi-s4': 20, 'liudi-s5': 20,
  james: 10, public: 0 };
export const HEAVY_OPS = ['compression', 'decompression',
  'export', 'import', 'format-conversion', 'shard-transfer'];
export const CRYPTO_OPS = ['decryption', 'encryption',
  'signature-verification'];
export const GLOBAL_QUOTA_PER_MIN = 120;
export const RESERVE_QUOTA_PER_MIN = 24;
export const PRIORITY_SEATS = ['commander', 'james'];
export const RATE_LIMIT_OUTPUT_FIELDS = ['operations', 'seats',
  'seatQuotaTotal', 'operationQuotaTotal', 'globalQuota',
  'reserveQuota', 'executeQuota', 'windowSeconds', 'usageTotal',
  'retryAfterSeconds', 'quotaChecksum'];
export const RATE_LIMIT_POLICY =
  'three-layer-quota-priority-reserve-no-execute';
export const RATE_LIMIT_STEP_CAP = 13;
export const RATE_LIMIT_RATE_CAP = 10;
export const USAGE_CAP = 288;

export function operationQuotaPerMin(op) {
  if (!OPERATIONS.includes(op)) {
    throw new Error('usage-operation-unknown:' + op);
  }
  if (HEAVY_OPS.includes(op)) return 10;
  if (CRYPTO_OPS.includes(op)) return 20;
  return 30;
}
export function quotaTable(windowSeconds = 60) {
  const k = windowSeconds / 60;
  const seatQuota = {}; const operationQuota = {};
  for (const s of SEATS) seatQuota[s] = SEAT_QUOTA_PER_MIN[s] * k;
  for (const op of OPERATIONS) {
    operationQuota[op] = operationQuotaPerMin(op) * k;
  }
  const seatQuotaTotal = Object.values(seatQuota)
    .reduce((a, b) => a + b, 0);
  const operationQuotaTotal = Object.values(operationQuota)
    .reduce((a, b) => a + b, 0);
  const table = { windowSeconds, seatQuota, operationQuota,
    seatQuotaTotal, operationQuotaTotal,
    globalQuota: GLOBAL_QUOTA_PER_MIN * k,
    reserveQuota: RESERVE_QUOTA_PER_MIN * k, executeQuota: 0 };
  table.quotaChecksum = sha(JSON.stringify(
    [windowSeconds, seatQuota, operationQuota,
      table.globalQuota, table.reserveQuota])).slice(0, 12);
  return table;
}
export function quotaCounts(windowSeconds = 60, usageTotal = 1,
  retryAfterSeconds = 0) {
  const t = quotaTable(windowSeconds);
  return { operations: OPERATIONS.length, seats: SEATS.length,
    seatQuotaTotal: t.seatQuotaTotal,
    operationQuotaTotal: t.operationQuotaTotal,
    globalQuota: t.globalQuota, reserveQuota: t.reserveQuota,
    executeQuota: 0, windowSeconds, usageTotal,
    retryAfterSeconds, quotaChecksum: t.quotaChecksum };
}
export function evaluateUsage(usage, windowSeconds = 60) {
  const t = quotaTable(windowSeconds);
  const errors = []; const seatTotals = {}; const opTotals = {};
  let total = 0; let nonPriority = 0; let retryAfter = 0;
  const wait = (excess, perMin) => perMin > 0
    ? Math.ceil(excess / (perMin / 60)) : 0;
  for (const u of usage || []) {
    seatTotals[u.seat] = (seatTotals[u.seat] || 0) + u.count;
    opTotals[u.operation] =
      (opTotals[u.operation] || 0) + u.count;
    total += u.count;
    if (!PRIORITY_SEATS.includes(u.seat)) nonPriority += u.count;
    const burstCap = SEAT_QUOTA_PER_MIN[u.seat] ?? 0;
    if ((u.burst ?? 0) > burstCap) {
      errors.push(
        `burst_exceeded:${u.seat}.${u.operation}.${u.burst}>${burstCap}`);
      retryAfter = Math.max(retryAfter,
        wait(u.burst - burstCap, burstCap));
    }
  }
  for (const [seat, n] of Object.entries(seatTotals)) {
    const cap = t.seatQuota[seat];
    if (n > cap) {
      errors.push(`seat_quota_exceeded:${seat}.${n}>${cap}`);
      retryAfter = Math.max(retryAfter,
        wait(n - cap, SEAT_QUOTA_PER_MIN[seat]));
    }
  }
  for (const [op, n] of Object.entries(opTotals)) {
    const cap = t.operationQuota[op];
    if (n > cap) {
      errors.push(`operation_quota_exceeded:${op}.${n}>${cap}`);
      retryAfter = Math.max(retryAfter,
        wait(n - cap, operationQuotaPerMin(op)));
    }
  }
  if (total > t.globalQuota) {
    errors.push('global_quota_exceeded');
    retryAfter = Math.max(retryAfter,
      wait(total - t.globalQuota, GLOBAL_QUOTA_PER_MIN));
  }
  const nonPriorityCap = t.globalQuota - t.reserveQuota;
  if (nonPriority > nonPriorityCap) {
    errors.push('reserve_squeezed');
    retryAfter = Math.max(retryAfter,
      wait(nonPriority - nonPriorityCap, GLOBAL_QUOTA_PER_MIN));
  }
  return { errors, usageTotal: total, nonPriority,
    exceededCount: errors.length, retryAfterSeconds: retryAfter,
    table: t };
}

export function rateLimitSpecs() {
  return accessMatrixSpecs().map((s) => {
    const spec = {
      seq: s.seq, step: s.step, slipId: s.slipId,
      depsCount: s.depsCount, expectedReceipts: s.expectedReceipts,
      ruler: s.ruler, registrar: s.registrar,
      slipFingerprint: s.slipFingerprint,
      accessMatrixFingerprint: s.accessMatrixFingerprint,
      rateLimitPolicy: RATE_LIMIT_POLICY,
      operations: [...OPERATIONS],
    };
    spec.rateLimitFingerprint = sha(JSON.stringify(
      ['rate-limit', spec.slipId,
        spec.accessMatrixFingerprint, spec.registrar]))
      .slice(0, 12);
    return spec;
  });
}

const seenRefs = new Map();
export function receiptDispatchRegistrationRateLimitGate(
  rawInput = {}) {
  const input = rawInput || {};
  const errors = [];
  const CLAIM_KEYS = { closed: 'closed_claim',
    accepted: 'closed_claim', dispatched: 'dispatched_claim',
    registeredClaim: 'registered_claim',
    limited: 'limited_claim', enforced: 'enforced_claim',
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
    else if (!RATE_LIMIT_FIELDS.includes(k) && !CLAIM_KEYS[k]) {
      errors.push(`extra_field:${k}`);
    }
  }
  for (const f of ['checker', 'audience', 'level', 'purpose',
    'rateLimitRef', 'reason', 'saltRef']) {
    if (!input[f]) {
      errors.push(f === 'purpose' ? 'purpose_missing'
        : f === 'reason' ? 'reason_missing'
          : `rate_limit_missing_field:${f}`);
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
  if (!RATE_LIMIT_TYPES.includes(type)) {
    errors.push(`type_unknown:${type}`);
  } else if ((level === 'summary') !== (type === 'summary')) {
    errors.push(`type_unknown:${type}-for-${level}`);
  }
  const mode = input.mode || 'plan';
  if (!RATE_LIMIT_MODES.includes(mode)) {
    errors.push(`mode_blocked:${mode}`);
  }
  if (input.saltRef && input.saltRef !== SALT_REF) {
    errors.push(`salt_ref_blocked:${input.saltRef}`);
  }
  const windowSeconds = input.windowSeconds ?? 60;
  if (!WINDOWS.includes(windowSeconds)) {
    errors.push(`window_blocked:${windowSeconds}`);
  }
  const defaultSeat = SEATS.includes(audience)
    ? audience : 'liudi-s1';
  const usage = input.usage ||
    [{ seat: defaultSeat, operation: 'query', count: 1 }];
  if (input.usage !== undefined && !usage.length) {
    errors.push('usage_empty');
  }
  if (usage.length > USAGE_CAP) errors.push('usage_over_cap');
  const cleanUsage = []; const seenUsage = new Set();
  for (const u of usage) {
    const key = `${u.seat}.${u.operation}`;
    if (u.seat === '*' || u.operation === '*') {
      errors.push(`wildcard_blocked:${key}`); continue;
    }
    if (u.borrowFrom) { errors.push('borrow_blocked'); continue; }
    if (u.transferTo) {
      errors.push('transfer_blocked'); continue;
    }
    if (!SEATS.includes(u.seat)) {
      errors.push(`usage_seat_unknown:${u.seat}`); continue;
    }
    if (u.operation === 'execute') {
      errors.push('execute_usage_blocked'); continue;
    }
    if (!OPERATIONS.includes(u.operation)) {
      errors.push(`usage_operation_unknown:${u.operation}`);
      continue;
    }
    if (!Number.isInteger(u.count) || u.count < 0) {
      errors.push(`usage_count_blocked:${key}.${u.count}`);
      continue;
    }
    if (u.burst !== undefined &&
      (!Number.isInteger(u.burst) || u.burst < 0)) {
      errors.push(`usage_burst_blocked:${key}.${u.burst}`);
      continue;
    }
    if (seenUsage.has(key)) {
      errors.push(`usage_duplicate:${key}`); continue;
    }
    seenUsage.add(key); cleanUsage.push(u);
  }
  const evaluated = evaluateUsage(cleanUsage,
    WINDOWS.includes(windowSeconds) ? windowSeconds : 60);
  errors.push(...evaluated.errors);
  const approval = input.approval;
  let approved = false;
  if (approval !== undefined) {
    if (approval.approver &&
      approval.approver !== RATE_LIMIT_APPROVER) {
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
    } else if (approval.letterRef === input.rateLimitRef) {
      errors.push('approval_letter_reused');
    }
    approved = errors.length === 0;
  }
  if (input.approver &&
    input.approver !== RATE_LIMIT_APPROVER) {
    errors.push(`approver_blocked:${input.approver}`);
  }
  if ((input.scanCount ?? 1) > RATE_LIMIT_RATE_CAP) {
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
  for (const f of input.rateLimitOutputFields || []) {
    if (!RATE_LIMIT_OUTPUT_FIELDS.includes(f)) {
      errors.push(`rate_limit_output_extra_field:${f}`);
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
  const specs = rateLimitSpecs();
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
    if (steps.length > RATE_LIMIT_STEP_CAP) {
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
  const counts = quotaCounts(
    WINDOWS.includes(windowSeconds) ? windowSeconds : 60,
    evaluated.usageTotal, evaluated.retryAfterSeconds);
  let verify = null;
  const presented = input.presentedQuota;
  if (mode === 'verify') {
    if (!presented || typeof presented !== 'object') {
      errors.push('presented_missing');
    } else {
      for (const k of Object.keys(presented)) {
        if (!RATE_LIMIT_OUTPUT_FIELDS.includes(k)) {
          errors.push(`presented_extra_field:${k}`);
        }
      }
      const mismatched = RATE_LIMIT_OUTPUT_FIELDS.filter(
        (f) => presented[f] !== counts[f]);
      if (mismatched.length) {
        errors.push(`presented_mismatch:${mismatched.join(',')}`);
      }
      verify = { mismatched, exact: mismatched.length === 0 };
    }
  } else if (presented) {
    errors.push('presented_in_plan');
  }
  const upstreamRef = 'rl-up-' + sha(JSON.stringify([
    input.rateLimitRef, audience, level, input.purpose,
    [...chosen].sort(), [...registered].sort(),
    [...completed].sort()])).slice(0, 12);
  const view = receiptDispatchRegistrationWatermarkGate({
    watermarker: 'liudi-s6', audience, level,
    purpose: input.purpose || 'rate-limit-view',
    watermarkRef: upstreamRef, reason: 'rate-limit-view',
    type, mode: 'embed',
    steps: type === 'detail' ? [...chosen] : undefined,
    registered, completed, saltRef: WATERMARK_SALT_REF,
    manifest: manifestFor([...chosen].filter((st) => spec[st])),
    approval: { approver: 'commander', decision: 'approve',
      conditional: false, letterRef: 'CMD-RL-UP-1' },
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
    input.rateLimitRef, input.reason, type, mode,
    [...chosen].sort(), expectedSum, usage, windowSeconds,
    [...registered].sort(), [...completed].sort(),
    input.presentedQuota || null,
  ])).slice(0, 12);
  let duplicate = false;
  if (errors.length === 0 && input.rateLimitRef) {
    const prior = seenRefs.get(input.rateLimitRef);
    if (prior && prior !== fingerprint) {
      errors.push('rate_limit_ref_reused');
    } else if (prior) duplicate = true;
    else seenRefs.set(input.rateLimitRef, fingerprint);
  }
  if (input.replayCheck && input.replayCheck.rateLimitRef &&
    input.replayCheck.fingerprint &&
    seenRefs.has(input.replayCheck.rateLimitRef) &&
    seenRefs.get(input.replayCheck.rateLimitRef) !==
      input.replayCheck.fingerprint &&
    input.replayCheck.rateLimitRef !== input.rateLimitRef) {
    errors.push('rate_limit_ref_reused');
  }
  const finalValid = errors.length === 0;
  const active = finalValid && !queued;
  return {
    valid: finalValid, queued, duplicate, approved,
    proposeOnly: !approved, mode,
    matched: active ? chosen.size : 0,
    marked: active ? view.marked : 0,
    suppressed: active ? view.suppressed : 0,
    quotaCounts: active ? counts : null,
    usageTotal: active ? evaluated.usageTotal : 0,
    exceededCount: evaluated.exceededCount,
    retryAfterSeconds: evaluated.retryAfterSeconds,
    summary: active ? view.summary : null,
    suppressedCells: active ? view.suppressedCells : 0,
    verify: active ? verify : null,
    expectedSum: finalValid ? expectedSum : 0,
    withinRateLimitEdges: withinEdges, danglingEdges,
    partialRateLimit: chosen.size > 0 && chosen.size < 13,
    limited: false, enforced: false, executed: false,
    closed: false, nextBatchUnlocked: 0, executable: false,
    manifest: manifestFor([...chosen].filter((st) => spec[st])),
    fingerprint, errors,
  };
}

function scenarios() {
  const specs = rateLimitSpecs();
  const S = specs.map((s) => s.step);
  const part = S.slice(0, 3);
  const appr = { approver: 'commander', decision: 'approve',
    conditional: false, letterRef: 'CMD-RL-1' };
  let n = 0;
  const base = (over = {}) => ({
    checker: 'liudi-s6', audience: 'liudi-s1', level: 'masked',
    purpose: 'share-registration-view',
    rateLimitRef: `rate-limit-${++n}`,
    reason: 'audience-view', type: 'detail', mode: 'plan',
    steps: S, saltRef: SALT_REF, manifest: manifestFor(S),
    approval: appr, ...over });
  const counts = quotaCounts(60, 1, 0);
  const u = (seat, operation, count, extra = {}) =>
    ({ seat, operation, count, ...extra });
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
    ['seat-boundary', base({ usage: [u('liudi-s1', 'query', 20)] })],
    ['registrar-boundary', base({
      usage: [u('liudi-s6', 'query', 30),
        u('liudi-s6', 'export', 10)] })],
    ['commander-boundary', base({
      usage: [u('commander', 'query', 30),
        u('commander', 'export', 10),
        u('commander', 'encryption', 20)] })],
    ['james-boundary', base({ usage: [u('james', 'query', 10)] })],
    ['heavy-boundary', base({ usage: [u('liudi-s1', 'export', 10)] })],
    ['crypto-boundary', base({
      usage: [u('liudi-s1', 'encryption', 20)] })],
    ['global-boundary', base({ usage: [
      u('commander', 'query', 30), u('commander', 'export', 10),
      u('commander', 'encryption', 20),
      u('liudi-s6', 'audit', 30), u('liudi-s6', 'clone', 10),
      u('liudi-s1', 'merge', 20)] })],
    ['reserve-edge', base({ usage: [
      u('liudi-s6', 'query', 30), u('liudi-s6', 'export', 10),
      u('liudi-s1', 'audit', 20), u('liudi-s2', 'clone', 20),
      u('liudi-s3', 'merge', 16)] })],
    ['window-300', base({ windowSeconds: 300,
      usage: [u('liudi-s1', 'query', 100)] })],
    ['window-3600', base({ windowSeconds: 3600,
      usage: [u('liudi-s1', 'query', 1200)] })],
    ['burst-boundary', base({
      usage: [u('liudi-s1', 'query', 20, { burst: 20 })] })],
    ['verify-exact', base({ mode: 'verify',
      presentedQuota: counts })],
    ['field-subset', base({ payloadFields: ['state'],
      rateLimitOutputFields: ['globalQuota', 'executeQuota',
        'quotaChecksum'] })],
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
    ['mode-unknown', base({ mode: 'limit' })],
    ['purpose-missing', base({ purpose: undefined })],
    ['reason-missing', base({ reason: undefined })],
    ['salt-ref-unknown', base({ saltRef: 'saltref:other' })],
    ['salt-value', base({ saltValue: 'x' })],
    ['mapping', base({ mapping: {} })],
    ['window-invalid', base({ windowSeconds: 61 })],
    ['usage-empty', base({ usage: [] })],
    ['seat-over', base({ usage: [u('liudi-s1', 'query', 20),
      u('liudi-s1', 'export', 1)] })],
    ['james-over', base({ usage: [u('james', 'query', 11)] })],
    ['public-usage', base({ usage: [u('public', 'query', 1)] })],
    ['heavy-over', base({ usage: [u('liudi-s1', 'export', 11)] })],
    ['crypto-over', base({
      usage: [u('commander', 'encryption', 21)] })],
    ['operation-over', base({
      usage: [u('commander', 'query', 31)] })],
    ['global-over', base({ usage: [
      u('commander', 'query', 30), u('commander', 'export', 10),
      u('commander', 'encryption', 20),
      u('liudi-s6', 'audit', 30), u('liudi-s6', 'clone', 10),
      u('liudi-s1', 'merge', 20), u('liudi-s2', 'split', 1)] })],
    ['reserve-squeeze', base({ usage: [
      u('liudi-s6', 'query', 30), u('liudi-s6', 'export', 10),
      u('liudi-s1', 'audit', 20), u('liudi-s2', 'clone', 20),
      u('liudi-s3', 'merge', 17)] })],
    ['burst-over', base({
      usage: [u('liudi-s1', 'query', 20, { burst: 21 })] })],
    ['execute-usage', base({ usage: [u('commander', 'execute', 1)] })],
    ['wildcard-seat', base({ usage: [u('*', 'query', 1)] })],
    ['wildcard-operation', base({ usage: [u('liudi-s1', '*', 1)] })],
    ['borrow', base({ usage: [u('liudi-s1', 'query', 1,
      { borrowFrom: 'liudi-s2' })] })],
    ['transfer', base({ usage: [u('liudi-s1', 'query', 1,
      { transferTo: 'liudi-s2' })] })],
    ['usage-seat-unknown', base({ usage: [u('nobody', 'query', 1)] })],
    ['usage-operation-unknown', base({
      usage: [u('liudi-s1', 'teleport', 1)] })],
    ['usage-negative', base({ usage: [u('liudi-s1', 'query', -1)] })],
    ['usage-fractional', base({
      usage: [u('liudi-s1', 'query', 1.5)] })],
    ['usage-duplicate', base({ usage: [u('liudi-s1', 'query', 1),
      u('liudi-s1', 'query', 1)] })],
    ['verify-missing', base({ mode: 'verify' })],
    ['verify-seat-total-tamper', base({ mode: 'verify',
      presentedQuota: { ...counts, seatQuotaTotal: 209 } })],
    ['verify-global-tamper', base({ mode: 'verify',
      presentedQuota: { ...counts, globalQuota: 121 } })],
    ['verify-execute-tamper', base({ mode: 'verify',
      presentedQuota: { ...counts, executeQuota: 1 } })],
    ['verify-extra-field', base({ mode: 'verify',
      presentedQuota: { ...counts, usageBody: [] } })],
    ['presented-in-plan', base({ presentedQuota: counts })],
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
    ['output-extra-usage', base({
      rateLimitOutputFields: ['usageBody'] })],
    ['output-extra-dedupe', base({
      rateLimitOutputFields: ['dedupeCode'] })],
    ['rate-over', base({ scanCount: 11 })],
    ['ack-claim', base({ ack: true })],
    ['limited-claim', base({ limited: true })],
    ['enforced-claim', base({ enforced: true })],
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
    suppressed: r.suppressed, quotaCounts: r.quotaCounts,
    usageTotal: r.usageTotal, exceededCount: r.exceededCount,
    retryAfterSeconds: r.retryAfterSeconds,
    summary: r.summary, suppressedCells: r.suppressedCells,
    verify: r.verify, expectedSum: r.expectedSum,
    withinRateLimitEdges: r.withinRateLimitEdges,
    danglingEdges: r.danglingEdges,
    partialRateLimit: r.partialRateLimit,
    limited: r.limited, enforced: r.enforced,
    closed: r.closed, nextBatchUnlocked: r.nextBatchUnlocked,
    errors: r.errors });
  const out = list.map(([id, input]) => shape(id,
    receiptDispatchRegistrationRateLimitGate(input)));
  const dupInput = base({ rateLimitRef: 'rate-limit-dup-1' });
  receiptDispatchRegistrationRateLimitGate(dupInput);
  out.push(shape('duplicate-idempotent',
    receiptDispatchRegistrationRateLimitGate(dupInput)));
  out.push(shape('rate-limit-ref-reused',
    receiptDispatchRegistrationRateLimitGate(
      base({ rateLimitRef: 'rate-limit-dup-1',
        purpose: 'other-purpose' }))));
  out.push(shape('approval-letter-reused',
    receiptDispatchRegistrationRateLimitGate(
      base({ rateLimitRef: 'rate-limit-letter-1',
        approval: { ...appr,
          letterRef: 'rate-limit-letter-1' } }))));
  return out;
}

export function buildReceiptDispatchRegistrationRateLimit() {
  const specs = rateLimitSpecs();
  const tc = tierChecks();
  const counts = quotaCounts(60, 1, 0);
  const totals = {
    slips: specs.length,
    expectedReceipts: specs.reduce(
      (a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 36, priceReceiptOutsideChain: 1,
    rateLimitFingerprintsUnique: new Set(
      specs.map((s) => s.rateLimitFingerprint)).size,
    accessMatrixFingerprintsUnique: new Set(
      specs.map((s) => s.accessMatrixFingerprint)).size,
    dependencyEdges: slips().reduce((a, s) => a + s.deps.length, 0),
    payloadFieldCount: RESULT_FIELDS.length,
    rateLimitOutputFieldCount: RATE_LIMIT_OUTPUT_FIELDS.length,
    rateLimitStepCap: RATE_LIMIT_STEP_CAP,
    operations: counts.operations, seats: counts.seats,
    seatQuotaTotal: counts.seatQuotaTotal,
    operationQuotaTotal: counts.operationQuotaTotal,
    globalQuota: counts.globalQuota,
    reserveQuota: counts.reserveQuota,
    executeQuota: counts.executeQuota,
    quotaChecksum: counts.quotaChecksum,
    manifestChecksum: manifestFor(specs.map((s) => s.step)).checksum,
    fullRegisteredReady: Object.values(deriveStates(
      specs.map((s) => s.step))).filter((v) => v === 'ready').length,
    tierChecksPassed: tc.filter((x) => x.found).length,
    tierChecksTotal: tc.length,
    totalFingerprint: sha(JSON.stringify(
      specs.map((s) => s.rateLimitFingerprint))).slice(0, 12),
  };
  return {
    package: 'package-panel-receipt-dispatch-registration-rate-limit-quota-precondition',
    operator: 'liudi-s6', organ: 'membership+panel',
    judgement: 'receipt-dispatch-registration-rate-limit-quota-precondition-awaiting-limits',
    synthetic: true, appendReady: false, price: null,
    pending_unique_total: null, ruling: null,
    rateLimitSpecs: specs, tiers: TIERS, tierChecks: tc,
    scenarios: scenarios(), totals,
    trueRegistered: 0, trueLimited: 0, trueDispatched: 0,
    counted: 0, closed: 0, nextBatchUnlocked: 0,
    appendedDrafts: '0/15', litDrafts: '0/15',
    boundary: { applied: false, appendedToBody: false,
      panelLit: false, deployed: false, publicOpen: false,
      charging: false, registeredOnBus: false, executed: false,
      accepted: false, cardShown: false, announced: false,
      scriptWritten: false, registered: false,
      limited: false, enforced: false,
      credentialTouched: false, deleted: false },
  };
}

export function validateReceiptDispatchRegistrationRateLimit(s) {
  const errors = [];
  if (s.totals.slips !== 13) errors.push('slips_not_13');
  if (s.totals.expectedReceipts !== 363) {
    errors.push('expected_not_363');
  }
  if (s.totals.rateLimitFingerprintsUnique !== 13) {
    errors.push('rate_limit_fingerprints_not_unique');
  }
  if (s.totals.seatQuotaTotal !== 210 ||
    s.totals.operationQuotaTotal !== 810 ||
    s.totals.globalQuota !== 120 ||
    s.totals.reserveQuota !== 24 ||
    s.totals.executeQuota !== 0) {
    errors.push('quota_totals_not_210_810_120_24_0');
  }
  if (s.totals.fullRegisteredReady !== 1) {
    errors.push('full_registered_ready_not_1');
  }
  if (s.totals.tierChecksPassed !== s.totals.tierChecksTotal) {
    errors.push('tier_checks_not_all_found');
  }
  if (s.price !== null) errors.push('price_not_null');
  if (s.trueRegistered !== 0 || s.trueLimited !== 0 ||
    s.trueDispatched !== 0 || s.counted !== 0 || s.closed !== 0) {
    errors.push('true_state_not_zero');
  }
  for (const [k, v] of Object.entries(s.boundary)) {
    if (v !== false) errors.push(`boundary_not_false:${k}`);
  }
  return errors;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--limit')) {
    console.error('refused: precondition only, no true limit');
    process.exit(2);
  }
  const s = buildReceiptDispatchRegistrationRateLimit();
  const errors = validateReceiptDispatchRegistrationRateLimit(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'package-panel-receipt-dispatch-registration-rate-limit-quota-precondition-status-2026-12-23.json',
      dir), JSON.stringify(s, null, 2));
  }
  console.log(JSON.stringify({ totals: s.totals,
    scenarios: s.scenarios.map((x) => [x.id, x.valid, x.matched,
      x.marked, x.suppressed,
      x.quotaCounts && x.quotaCounts.seatQuotaTotal,
      x.usageTotal, x.exceededCount, x.retryAfterSeconds,
      x.expectedSum, x.withinRateLimitEdges, x.danglingEdges,
      x.partialRateLimit, x.errors]),
    errors }, null, 2));
  process.exit(errors.length ? 1 : 0);
}
