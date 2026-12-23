// 套餐派单登记乐观并发前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入登记限流 rateLimitSpecs()/OPERATIONS/SEATS、
//        登记水印 receiptDispatchRegistrationWatermarkGate()/
//        manifestFor()/RESULT_FIELDS/TIERS/tierChecks()/SALT_REF、
//        登记查询 deriveStates() 与登记 slips() 依赖边——13单
//        S6-ORD-R01..R13、预期回执363封（不与台账36封混计，
//        价格1封链外单独）、全登记ready只dispatch1单；四档正本
//        PACKAGE_FOUR_TIERS.md 经 tierChecks 回读核对19/19
//        （CMD20261223061，旧三档作废，中档=个人开发者）；价格
//        与全部数值（容量/互联台数/群数量/入门数据源数量等）
//        会员系统自主设置不写死、改数值不重新发布版本，表内为
//        当前默认值（James 16:23/16:26/16:28/16:31）；乐观并发
//        仅 SIM-ONLY 本地版本基底与呈递写集 CAS 测算（真登记0
//        真CAS应用0，不持有盐值不外发，CAS齐不证明真存储已有
//        版本列或下游真已应用）；price=null；不复制限流/矩阵/
//        分片/水印/脱敏/查询/登记判定不改上游本体
//        （7,522,363B未动），只判13单登记乐观并发面，视图行真
//        调用上游水印闸取标记行、依赖边 slips()真取
//  输出：乐观并发规格13单逐单12字段（序/步/单号/依赖数/预期回
//        执/裁席/登记席/单指纹/限流指纹/乐观策略/版本基底规则
//        /乐观并发指纹），预期回执363封；乐观并发闸12闸提案
//        （核查只认liudi-s6、批准只认指挥官approve非附条件+
//        独立letterRef不复用optimisticRef、自批挡；受众指挥
//        官/James/其余五席，公开未知本席自发挡；级别承水印闸
//        full只指挥官、masked只其余五席、James只summary，级
//        别受众不对版整拒；写席只认liudi-s6与指挥官，James只
//        汇总、同席/公开/未知作写席整拒；每写必带
//        expectedVersion，盲写整拒、版本非负整数；陈旧版本逐
//        单具名冲突、整批原子不应用不后写覆盖；未来版本整拒；
//        同批同单重复整拒、写集外单整拒；已完成终态不可写，
//        版本基底未登记0/已登记1/已完成2；版本只增、新版本=
//        当前+1，跳版/回退宣称与强制覆盖整拒；冲突重试须重
//        读、上限3次；输出白名单11字段不带防重码/letterRef/
//        证据/写集本体；缺单标partialOptimisticConcurrency；
//        整批一错全拒；原因+用途必填；载荷白名单7字段；单次
//        上限13单、限速10；夜里离线挂队不测算；重复幂等
//        optimisticRef异参复用挡；只读不改状态不产生ack不宣
//        称已CAS已应用）；判定 receipt-dispatch-registration-
//        optimistic-concurrency-precondition-awaiting-versions
//  字段：optimisticSpecs[]；tiers[]；tierChecks[]；
//        scenarios[]；totals；trueRegistered=0；
//        trueCasApplied=0；trueDispatched=0；counted=0；
//        closed=0；nextBatchUnlocked=0；appendedDrafts=0/15；
//        litDrafts=0/15；pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted/casApplied/executed/registered/
//        credentialTouched/deleted=false
//  错误态：optimistic_missing_field:*/checker_blocked:*/
//        approver_blocked:*/self_approve_blocked/
//        audience_blocked:*/level_blocked:*/
//        level_audience_mismatch:*/mode_blocked:*/
//        blind_write_blocked:*/force_overwrite_blocked/
//        future_version_blocked:*/version_blocked:*/
//        terminal_write_blocked:*/version_skip_blocked:*/
//        version_rollback_blocked:*/
//        retry_without_reread_blocked/retry_over_cap/
//        retry_blocked:*/writer_blocked:*/write_duplicate:*/
//        write_unknown:*/write_outside_steps:*/writes_empty/
//        writes_over_cap/write_extra_field:*/
//        current_version_unknown:*/current_version_blocked:*/
//        presented_missing/presented_mismatch:*/
//        presented_extra_field:*/presented_in_plan/
//        completed_without_registration:*/step_unknown:*/
//        steps_missing/steps_empty/steps_over_cap/
//        step_duplicate:*/summary_with_steps/
//        optimistic_output_extra_field:*/type_unknown:*/
//        reason_missing/purpose_missing/approval_not_approve/
//        approval_conditional/approval_letter_missing/
//        approval_letter_reused/manifest_rows_drift/
//        manifest_expected_drift/manifest_checksum_drift/
//        payload_extra_field:*/rate_over_cap/ack_claim/
//        overwrite_claim/delete_claim/tier_unknown:*/
//        tier_calibre_mismatch:*/values_hardcoded_claim/
//        price_hardcoded_claim/closed_claim/dispatched_claim/
//        registered_claim/cas_applied_claim/applied_claim/
//        executed_claim/external_destination_claim/
//        charging_claim/executable_claim/credential_key:*/
//        price_field/extra_field:*/optimistic_ref_reused
//  验收数：verify-package-panel-receipt-dispatch-registration-
//        optimistic-concurrency-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不真CAS不真应用不派发不预
//       告不弹卡不追加本体不点亮不部署不公开不收费不删除不自销
//       账不碰凭证值不外发不外带写集本体；CAS齐≠已应用≠已登记
//       ≠已派发≠已计入≠已追加≠已点亮≠已销账≠下批解锁≠可收
//       费≠已删除；版本基底是状态派生提案，不证明真存储已有版本
//       列，CAS判定不证明下游真已应用；12闸/核查批准写席分级/版
//       本基底0/1/2/陈旧整批原子不应用/未来版本硬挡/已完成终态
//       挡/重试须重读上限3/partialOptimisticConcurrency标记/
//       限速10/登记落点待指挥官裁；价格数值会员系统自主设置不写
//       死，具体数按发达国家收入+大厂对比+先收未来钱定（James
//       未定），军师API不外卖，真盐值创建/保管升James保留域。
// 真缺口：限流配额只判三层配额与Retry-After，权限矩阵只判逐格
// 定级，各登记面闸只各自声明ref异参复用挡一句——13单登记乐观并
// 发面此前无一处实算（两席同读一单后先后写谁赢/盲写怎样挡/陈
// 旧版本逐单冲突还是后写覆盖/未来版本伪造/同批同单自冲突/已完
// 成终态写/版本跳版回退宣称/冲突后不重读重试/整批一单冲突其余
// 应用还是原子不应用）；同名件施工前文件0、开关账「套餐派单登记
// 乐观」命中0（ERP/备份同名件判各自单，不混）。本包真调用上游
// 水印闸取视图行，本地CAS实算，不复制限流/矩阵/分片/水印/脱敏
// /查询/登记判定、不改上游本体、不持有盐值、不外带写集本体。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { rateLimitSpecs, OPERATIONS as RATE_LIMIT_OPERATIONS,
  SEATS }
  from './package-panel-receipt-dispatch-registration-rate-limit-quota-precondition-core.mjs';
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
export const OPTIMISTIC_FIELDS = ['checker', 'approver',
  'audience', 'level', 'purpose', 'optimisticRef', 'reason',
  'type', 'mode', 'steps', 'registered', 'completed', 'manifest',
  'approval', 'scanCount', 'night', 'offline', 'payloadFields',
  'optimisticOutputFields', 'writes', 'currentVersions', 'retry',
  'saltRef', 'presentedCas', 'tierClaim', 'replayCheck',
  'calibreClaim', 'ack', 'overwrite', 'deletePrior'];
export const OPTIMISTIC_TYPES = ['detail', 'summary'];
export const OPTIMISTIC_MODES = ['plan', 'verify'];
export const CHECKER = 'liudi-s6';
export const OPTIMISTIC_APPROVER = 'commander';
export { AUDIENCES, LEVELS, LEVEL_FOR, RESULT_FIELDS, TIERS,
  tierChecks, manifestFor, rateLimitSpecs, SEATS };
export const SALT_REF = WATERMARK_SALT_REF;
export const OPERATIONS = [...RATE_LIMIT_OPERATIONS,
  'optimistic-concurrency'];
export const VERSION_BASE = { unregistered: 0, registered: 1,
  completed: 2 };
export const RETRY_CAP = 3;
export const WRITE_SEATS = ['liudi-s6', 'commander'];
export const OPTIMISTIC_OUTPUT_FIELDS = ['steps', 'writes',
  'matchedVersions', 'conflicts', 'terminal', 'willApply',
  'versionSumBefore', 'versionSumAfter', 'retryCap',
  'executeWrites', 'casChecksum'];
export const OPTIMISTIC_POLICY =
  'expected-version-cas-atomic-batch-no-blind-write';
export const OPTIMISTIC_STEP_CAP = 13;
export const OPTIMISTIC_RATE_CAP = 10;
export const WRITE_CAP = 13;

export function baseVersion(step, registered = [],
  completed = []) {
  if (completed.includes(step)) return VERSION_BASE.completed;
  if (registered.includes(step)) return VERSION_BASE.registered;
  return VERSION_BASE.unregistered;
}
export function currentVersion(step, registered = [],
  completed = [], currentVersions = {}) {
  if (currentVersions && currentVersions[step] !== undefined) {
    return currentVersions[step];
  }
  return baseVersion(step, registered, completed);
}
export function defaultWrites(steps, registered = [],
  completed = [], currentVersions = {}) {
  return steps.filter((st) => !completed.includes(st))
    .map((st) => ({ step: st,
      expectedVersion: currentVersion(st, registered, completed,
        currentVersions) }));
}
export function evaluateCas(writes, steps, registered = [],
  completed = [], currentVersions = {}) {
  const conflictSteps = [];
  let matchedVersions = 0;
  for (const w of writes || []) {
    const cur = currentVersion(w.step, registered, completed,
      currentVersions);
    if (w.expectedVersion === cur) matchedVersions += 1;
    else if (w.expectedVersion < cur) conflictSteps.push(w.step);
  }
  const terminal = steps.filter(
    (st) => completed.includes(st)).length;
  const versionSumBefore = steps.reduce((a, st) => a +
    currentVersion(st, registered, completed, currentVersions), 0);
  const willApply = conflictSteps.length ? 0 : matchedVersions;
  const counts = { steps: steps.length,
    writes: (writes || []).length, matchedVersions,
    conflicts: conflictSteps.length, terminal, willApply,
    versionSumBefore,
    versionSumAfter: versionSumBefore + willApply,
    retryCap: RETRY_CAP, executeWrites: 0 };
  counts.casChecksum = sha(JSON.stringify(
    [counts.steps, counts.writes, counts.matchedVersions,
      counts.conflicts, counts.terminal, counts.willApply,
      counts.versionSumBefore, counts.versionSumAfter,
      counts.retryCap, counts.executeWrites])).slice(0, 12);
  return { counts, conflictSteps, matchedVersions,
    conflicts: conflictSteps.length, terminal, willApply,
    versionSumBefore,
    versionSumAfter: counts.versionSumAfter };
}
export function casCounts(steps, registered = [], completed = [],
  currentVersions = {}) {
  return evaluateCas(
    defaultWrites(steps, registered, completed, currentVersions),
    steps, registered, completed, currentVersions).counts;
}

export function optimisticSpecs() {
  return rateLimitSpecs().map((s) => {
    const spec = {
      seq: s.seq, step: s.step, slipId: s.slipId,
      depsCount: s.depsCount, expectedReceipts: s.expectedReceipts,
      ruler: s.ruler, registrar: s.registrar,
      slipFingerprint: s.slipFingerprint,
      rateLimitFingerprint: s.rateLimitFingerprint,
      optimisticPolicy: OPTIMISTIC_POLICY,
      versionBaseRule: 'unregistered0-registered1-completed2',
    };
    spec.optimisticFingerprint = sha(JSON.stringify(
      ['optimistic-concurrency', spec.slipId,
        spec.rateLimitFingerprint, spec.registrar]))
      .slice(0, 12);
    return spec;
  });
}

const seenRefs = new Map();
export function receiptDispatchRegistrationOptimisticGate(
  rawInput = {}) {
  const input = rawInput || {};
  const errors = [];
  const CLAIM_KEYS = { closed: 'closed_claim',
    accepted: 'closed_claim', dispatched: 'dispatched_claim',
    registeredClaim: 'registered_claim',
    casApplied: 'cas_applied_claim', applied: 'applied_claim',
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
    else if (!OPTIMISTIC_FIELDS.includes(k) && !CLAIM_KEYS[k]) {
      errors.push(`extra_field:${k}`);
    }
  }
  for (const f of ['checker', 'audience', 'level', 'purpose',
    'optimisticRef', 'reason', 'saltRef']) {
    if (!input[f]) {
      errors.push(f === 'purpose' ? 'purpose_missing'
        : f === 'reason' ? 'reason_missing'
          : `optimistic_missing_field:${f}`);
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
  if (!OPTIMISTIC_TYPES.includes(type)) {
    errors.push(`type_unknown:${type}`);
  } else if ((level === 'summary') !== (type === 'summary')) {
    errors.push(`type_unknown:${type}-for-${level}`);
  }
  const mode = input.mode || 'plan';
  if (!OPTIMISTIC_MODES.includes(mode)) {
    errors.push(`mode_blocked:${mode}`);
  }
  if (input.saltRef && input.saltRef !== SALT_REF) {
    errors.push(`salt_ref_blocked:${input.saltRef}`);
  }
  const specs = optimisticSpecs();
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
    if (steps.length > OPTIMISTIC_STEP_CAP) {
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
  const currentVersions = input.currentVersions || {};
  for (const [st, v] of Object.entries(currentVersions)) {
    if (!spec[st]) {
      errors.push(`current_version_unknown:${st}`);
    } else if (!Number.isInteger(v) || v < 0 ||
      v < baseVersion(st, registered, completed)) {
      errors.push(`current_version_blocked:${st}.${v}`);
    }
  }
  const writes = input.writes !== undefined ? input.writes
    : defaultWrites(chosenList, registered, completed,
      currentVersions);
  if (input.writes !== undefined && !writes.length &&
    chosenList.some((st) => !completed.includes(st))) {
    errors.push('writes_empty');
  }
  if (writes.length > WRITE_CAP) errors.push('writes_over_cap');
  const cleanWrites = []; const seenWrites = new Set();
  for (const w of writes) {
    for (const k of Object.keys(w)) {
      if (!['step', 'expectedVersion', 'writer',
        'newVersionClaim', 'forceOverwrite'].includes(k)) {
        errors.push(`write_extra_field:${k}`);
      }
    }
    if (!spec[w.step]) {
      errors.push(`write_unknown:${w.step}`); continue;
    }
    if (!chosen.has(w.step)) {
      errors.push(`write_outside_steps:${w.step}`); continue;
    }
    if (seenWrites.has(w.step)) {
      errors.push(`write_duplicate:${w.step}`); continue;
    }
    seenWrites.add(w.step);
    const writer = w.writer || CHECKER;
    if (!WRITE_SEATS.includes(writer)) {
      errors.push(`writer_blocked:${writer}`); continue;
    }
    if (w.forceOverwrite) {
      errors.push('force_overwrite_blocked'); continue;
    }
    if (completed.includes(w.step)) {
      errors.push(`terminal_write_blocked:${w.step}`); continue;
    }
    if (w.expectedVersion === undefined ||
      w.expectedVersion === null) {
      errors.push(`blind_write_blocked:${w.step}`); continue;
    }
    if (!Number.isInteger(w.expectedVersion) ||
      w.expectedVersion < 0) {
      errors.push(
        `version_blocked:${w.step}.${w.expectedVersion}`);
      continue;
    }
    const cur = currentVersion(w.step, registered, completed,
      currentVersions);
    if (w.expectedVersion > cur) {
      errors.push(
        `future_version_blocked:${w.step}.${w.expectedVersion}>${cur}`);
      continue;
    }
    if (w.newVersionClaim !== undefined) {
      if (!Number.isInteger(w.newVersionClaim) ||
        w.newVersionClaim <= cur) {
        errors.push(
          `version_rollback_blocked:${w.step}.${w.newVersionClaim}`);
        continue;
      }
      if (w.newVersionClaim > cur + 1) {
        errors.push(
          `version_skip_blocked:${w.step}.${w.newVersionClaim}`);
        continue;
      }
    }
    cleanWrites.push(w);
  }
  if (input.retry !== undefined) {
    const r = input.retry || {};
    if (!Number.isInteger(r.attempts) || r.attempts < 0) {
      errors.push(`retry_blocked:${r.attempts}`);
    } else if (r.attempts > RETRY_CAP) {
      errors.push('retry_over_cap');
    } else if (r.attempts > 0 && !r.reread) {
      errors.push('retry_without_reread_blocked');
    }
  }
  const evaluated = evaluateCas(cleanWrites, chosenList,
    registered, completed, currentVersions);
  const approval = input.approval;
  let approved = false;
  if (approval !== undefined) {
    if (approval.approver &&
      approval.approver !== OPTIMISTIC_APPROVER) {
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
    } else if (approval.letterRef === input.optimisticRef) {
      errors.push('approval_letter_reused');
    }
    approved = errors.length === 0;
  }
  if (input.approver &&
    input.approver !== OPTIMISTIC_APPROVER) {
    errors.push(`approver_blocked:${input.approver}`);
  }
  if ((input.scanCount ?? 1) > OPTIMISTIC_RATE_CAP) {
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
  for (const f of input.optimisticOutputFields || []) {
    if (!OPTIMISTIC_OUTPUT_FIELDS.includes(f)) {
      errors.push(`optimistic_output_extra_field:${f}`);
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
  const presented = input.presentedCas;
  if (mode === 'verify') {
    if (!presented || typeof presented !== 'object') {
      errors.push('presented_missing');
    } else {
      for (const k of Object.keys(presented)) {
        if (!OPTIMISTIC_OUTPUT_FIELDS.includes(k)) {
          errors.push(`presented_extra_field:${k}`);
        }
      }
      const mismatched = OPTIMISTIC_OUTPUT_FIELDS.filter(
        (f) => presented[f] !== counts[f]);
      if (mismatched.length) {
        errors.push(`presented_mismatch:${mismatched.join(',')}`);
      }
      verify = { mismatched, exact: mismatched.length === 0 };
    }
  } else if (presented) {
    errors.push('presented_in_plan');
  }
  const upstreamRef = 'oc-up-' + sha(JSON.stringify([
    input.optimisticRef, audience, level, input.purpose,
    [...chosen].sort(), [...registered].sort(),
    [...completed].sort()])).slice(0, 12);
  const view = receiptDispatchRegistrationWatermarkGate({
    watermarker: 'liudi-s6', audience, level,
    purpose: input.purpose || 'optimistic-view',
    watermarkRef: upstreamRef, reason: 'optimistic-view',
    type, mode: 'embed',
    steps: type === 'detail' ? [...chosen] : undefined,
    registered, completed, saltRef: WATERMARK_SALT_REF,
    manifest: manifestFor([...chosen].filter((st) => spec[st])),
    approval: { approver: 'commander', decision: 'approve',
      conditional: false, letterRef: 'CMD-OC-UP-1' },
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
    input.optimisticRef, input.reason, type, mode,
    [...chosen].sort(), expectedSum, writes, currentVersions,
    input.retry || null,
    [...registered].sort(), [...completed].sort(),
    input.presentedCas || null,
  ])).slice(0, 12);
  let duplicate = false;
  if (errors.length === 0 && input.optimisticRef) {
    const prior = seenRefs.get(input.optimisticRef);
    if (prior && prior !== fingerprint) {
      errors.push('optimistic_ref_reused');
    } else if (prior) duplicate = true;
    else seenRefs.set(input.optimisticRef, fingerprint);
  }
  if (input.replayCheck && input.replayCheck.optimisticRef &&
    input.replayCheck.fingerprint &&
    seenRefs.has(input.replayCheck.optimisticRef) &&
    seenRefs.get(input.replayCheck.optimisticRef) !==
      input.replayCheck.fingerprint &&
    input.replayCheck.optimisticRef !== input.optimisticRef) {
    errors.push('optimistic_ref_reused');
  }
  const finalValid = errors.length === 0;
  const active = finalValid && !queued;
  return {
    valid: finalValid, queued, duplicate, approved,
    proposeOnly: !approved, mode,
    matched: active ? chosen.size : 0,
    marked: active ? view.marked : 0,
    suppressed: active ? view.suppressed : 0,
    casCounts: active ? counts : null,
    conflicts: evaluated.conflicts,
    conflictSteps: evaluated.conflictSteps,
    willApply: active ? evaluated.willApply : 0,
    summary: active ? view.summary : null,
    suppressedCells: active ? view.suppressedCells : 0,
    verify: active ? verify : null,
    expectedSum: finalValid ? expectedSum : 0,
    withinOptimisticEdges: withinEdges, danglingEdges,
    partialOptimisticConcurrency:
      chosen.size > 0 && chosen.size < 13,
    casApplied: false, applied: false, executed: false,
    closed: false, nextBatchUnlocked: 0, executable: false,
    manifest: manifestFor([...chosen].filter((st) => spec[st])),
    fingerprint, errors,
  };
}

function scenarios() {
  const specs = optimisticSpecs();
  const S = specs.map((s) => s.step);
  const part = S.slice(0, 3);
  const appr = { approver: 'commander', decision: 'approve',
    conditional: false, letterRef: 'CMD-OC-1' };
  let n = 0;
  const base = (over = {}) => ({
    checker: 'liudi-s6', audience: 'liudi-s1', level: 'masked',
    purpose: 'share-registration-view',
    optimisticRef: `optimistic-${++n}`,
    reason: 'audience-view', type: 'detail', mode: 'plan',
    steps: S, saltRef: SALT_REF, manifest: manifestFor(S),
    approval: appr, ...over });
  const counts = casCounts(S, S, []);
  const w = (step, expectedVersion, extra = {}) =>
    ({ step, expectedVersion, ...extra });
  const allWrites = (over = {}) => S.map((st) =>
    w(st, over[st] !== undefined ? over[st] : 1));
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
    ['stale-1', base({ writes: allWrites({ [S[0]]: 0 }) })],
    ['stale-all', base({
      writes: S.map((st) => w(st, 0)) })],
    ['concurrent-bump', base({
      currentVersions: { [S[0]]: 2 },
      writes: allWrites({ [S[0]]: 2 }) })],
    ['commander-writer', base({
      writes: S.map((st) => w(st, 1, { writer: 'commander' })) })],
    ['retry-reread', base({
      retry: { attempts: 2, reread: true } })],
    ['retry-cap-boundary', base({
      retry: { attempts: 3, reread: true } })],
    ['new-version-claim-ok', base({
      writes: S.map((st) => w(st, 1, { newVersionClaim: 2 })) })],
    ['verify-exact', base({ mode: 'verify',
      presentedCas: counts })],
    ['field-subset', base({ payloadFields: ['state'],
      optimisticOutputFields: ['willApply', 'executeWrites',
        'casChecksum'] })],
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
    ['mode-unknown', base({ mode: 'apply' })],
    ['purpose-missing', base({ purpose: undefined })],
    ['reason-missing', base({ reason: undefined })],
    ['salt-ref-unknown', base({ saltRef: 'saltref:other' })],
    ['salt-value', base({ saltValue: 'x' })],
    ['mapping', base({ mapping: {} })],
    ['blind-write', base({
      writes: [{ step: S[0] }, ...allWrites().slice(1)] })],
    ['force-overwrite', base({ writes: allWrites().map(
      (x, i) => i === 0 ? { ...x, forceOverwrite: true } : x) })],
    ['future-version', base({ writes: allWrites({ [S[0]]: 2 }) })],
    ['future-version-far', base({
      writes: allWrites({ [S[0]]: 9 }) })],
    ['version-negative', base({
      writes: allWrites({ [S[0]]: -1 }) })],
    ['version-fractional', base({
      writes: allWrites({ [S[0]]: 1.5 }) })],
    ['terminal-write', base({ completed: [S[0]],
      writes: allWrites({ [S[0]]: 2 }) })],
    ['version-skip', base({ writes: allWrites().map(
      (x, i) => i === 0 ? { ...x, newVersionClaim: 3 } : x) })],
    ['version-rollback', base({ writes: allWrites().map(
      (x, i) => i === 0 ? { ...x, newVersionClaim: 1 } : x) })],
    ['retry-no-reread', base({
      retry: { attempts: 2, reread: false } })],
    ['retry-over-cap', base({
      retry: { attempts: 4, reread: true } })],
    ['retry-negative', base({
      retry: { attempts: -1, reread: true } })],
    ['writer-james', base({ writes: allWrites().map(
      (x, i) => i === 0 ? { ...x, writer: 'james' } : x) })],
    ['writer-seat', base({ writes: allWrites().map(
      (x, i) => i === 0 ? { ...x, writer: 'liudi-s1' } : x) })],
    ['writer-public', base({ writes: allWrites().map(
      (x, i) => i === 0 ? { ...x, writer: 'public' } : x) })],
    ['writer-unknown', base({ writes: allWrites().map(
      (x, i) => i === 0 ? { ...x, writer: 'nobody' } : x) })],
    ['write-duplicate', base({
      writes: [...allWrites().slice(0, 12), w(S[0], 1)] })],
    ['write-unknown', base({
      writes: [w('nope', 1), ...allWrites().slice(1)] })],
    ['write-outside-steps', base({ steps: part,
      manifest: manifestFor(part),
      writes: [w(S[5], 1)] })],
    ['writes-empty', base({ writes: [] })],
    ['writes-over-cap', base({
      writes: [...allWrites(), w(S[0], 1)] })],
    ['write-extra-payload', base({ writes: allWrites().map(
      (x, i) => i === 0 ? { ...x, payload: {} } : x) })],
    ['write-extra-dedupe', base({ writes: allWrites().map(
      (x, i) => i === 0 ? { ...x, dedupeCode: 'x' } : x) })],
    ['write-extra-letter', base({ writes: allWrites().map(
      (x, i) => i === 0 ? { ...x, letterRef: 'x' } : x) })],
    ['write-extra-evidence', base({ writes: allWrites().map(
      (x, i) => i === 0 ? { ...x, evidence: 'x' } : x) })],
    ['current-unknown', base({
      currentVersions: { nope: 2 } })],
    ['current-negative', base({
      currentVersions: { [S[0]]: -1 } })],
    ['current-fractional', base({
      currentVersions: { [S[0]]: 1.5 } })],
    ['current-below-base', base({
      currentVersions: { [S[0]]: 0 } })],
    ['verify-missing', base({ mode: 'verify' })],
    ['verify-willapply-tamper', base({ mode: 'verify',
      presentedCas: { ...counts, willApply: 12 } })],
    ['verify-version-sum-tamper', base({ mode: 'verify',
      presentedCas: { ...counts, versionSumAfter: 27 } })],
    ['verify-execute-tamper', base({ mode: 'verify',
      presentedCas: { ...counts, executeWrites: 1 } })],
    ['verify-extra-field', base({ mode: 'verify',
      presentedCas: { ...counts, writeBody: [] } })],
    ['presented-in-plan', base({ presentedCas: counts })],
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
    ['output-extra-write', base({
      optimisticOutputFields: ['writeBody'] })],
    ['output-extra-dedupe', base({
      optimisticOutputFields: ['dedupeCode'] })],
    ['rate-over', base({ scanCount: 11 })],
    ['ack-claim', base({ ack: true })],
    ['cas-applied-claim', base({ casApplied: true })],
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
    suppressed: r.suppressed, casCounts: r.casCounts,
    conflicts: r.conflicts, conflictSteps: r.conflictSteps,
    willApply: r.willApply,
    summary: r.summary, suppressedCells: r.suppressedCells,
    verify: r.verify, expectedSum: r.expectedSum,
    withinOptimisticEdges: r.withinOptimisticEdges,
    danglingEdges: r.danglingEdges,
    partialOptimisticConcurrency:
      r.partialOptimisticConcurrency,
    casApplied: r.casApplied, applied: r.applied,
    closed: r.closed, nextBatchUnlocked: r.nextBatchUnlocked,
    errors: r.errors });
  const out = list.map(([id, input]) => shape(id,
    receiptDispatchRegistrationOptimisticGate(input)));
  const dupInput = base({ optimisticRef: 'optimistic-dup-1' });
  receiptDispatchRegistrationOptimisticGate(dupInput);
  out.push(shape('duplicate-idempotent',
    receiptDispatchRegistrationOptimisticGate(dupInput)));
  out.push(shape('optimistic-ref-reused',
    receiptDispatchRegistrationOptimisticGate(
      base({ optimisticRef: 'optimistic-dup-1',
        purpose: 'other-purpose' }))));
  out.push(shape('approval-letter-reused',
    receiptDispatchRegistrationOptimisticGate(
      base({ optimisticRef: 'optimistic-letter-1',
        approval: { ...appr,
          letterRef: 'optimistic-letter-1' } }))));
  return out;
}

export function buildReceiptDispatchRegistrationOptimistic() {
  const specs = optimisticSpecs();
  const tc = tierChecks();
  const counts = casCounts(specs.map((s) => s.step),
    specs.map((s) => s.step), []);
  const totals = {
    slips: specs.length,
    expectedReceipts: specs.reduce(
      (a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 36, priceReceiptOutsideChain: 1,
    optimisticFingerprintsUnique: new Set(
      specs.map((s) => s.optimisticFingerprint)).size,
    rateLimitFingerprintsUnique: new Set(
      specs.map((s) => s.rateLimitFingerprint)).size,
    dependencyEdges: slips().reduce((a, s) => a + s.deps.length, 0),
    payloadFieldCount: RESULT_FIELDS.length,
    optimisticOutputFieldCount: OPTIMISTIC_OUTPUT_FIELDS.length,
    optimisticStepCap: OPTIMISTIC_STEP_CAP,
    operations: OPERATIONS.length, seats: SEATS.length,
    writes: counts.writes,
    matchedVersions: counts.matchedVersions,
    conflicts: counts.conflicts, terminal: counts.terminal,
    willApply: counts.willApply,
    versionSumBefore: counts.versionSumBefore,
    versionSumAfter: counts.versionSumAfter,
    retryCap: counts.retryCap,
    executeWrites: counts.executeWrites,
    casChecksum: counts.casChecksum,
    manifestChecksum: manifestFor(specs.map((s) => s.step)).checksum,
    fullRegisteredReady: Object.values(deriveStates(
      specs.map((s) => s.step))).filter((v) => v === 'ready').length,
    tierChecksPassed: tc.filter((x) => x.found).length,
    tierChecksTotal: tc.length,
    totalFingerprint: sha(JSON.stringify(
      specs.map((s) => s.optimisticFingerprint))).slice(0, 12),
  };
  return {
    package: 'package-panel-receipt-dispatch-registration-optimistic-concurrency-precondition',
    operator: 'liudi-s6', organ: 'membership+panel',
    judgement: 'receipt-dispatch-registration-optimistic-concurrency-precondition-awaiting-versions',
    synthetic: true, appendReady: false, price: null,
    pending_unique_total: null, ruling: null,
    optimisticSpecs: specs, tiers: TIERS, tierChecks: tc,
    scenarios: scenarios(), totals,
    trueRegistered: 0, trueCasApplied: 0, trueDispatched: 0,
    counted: 0, closed: 0, nextBatchUnlocked: 0,
    appendedDrafts: '0/15', litDrafts: '0/15',
    boundary: { applied: false, appendedToBody: false,
      panelLit: false, deployed: false, publicOpen: false,
      charging: false, registeredOnBus: false, executed: false,
      accepted: false, cardShown: false, announced: false,
      scriptWritten: false, registered: false,
      casApplied: false,
      credentialTouched: false, deleted: false },
  };
}

export function validateReceiptDispatchRegistrationOptimistic(s) {
  const errors = [];
  if (s.totals.slips !== 13) errors.push('slips_not_13');
  if (s.totals.expectedReceipts !== 363) {
    errors.push('expected_not_363');
  }
  if (s.totals.optimisticFingerprintsUnique !== 13) {
    errors.push('optimistic_fingerprints_not_unique');
  }
  if (s.totals.writes !== 13 ||
    s.totals.matchedVersions !== 13 ||
    s.totals.conflicts !== 0 || s.totals.terminal !== 0 ||
    s.totals.willApply !== 13 ||
    s.totals.versionSumBefore !== 13 ||
    s.totals.versionSumAfter !== 26 ||
    s.totals.retryCap !== 3 ||
    s.totals.executeWrites !== 0) {
    errors.push('cas_totals_not_13_13_0_0_13_13_26_3_0');
  }
  if (s.totals.fullRegisteredReady !== 1) {
    errors.push('full_registered_ready_not_1');
  }
  if (s.totals.tierChecksPassed !== s.totals.tierChecksTotal) {
    errors.push('tier_checks_not_all_found');
  }
  if (s.price !== null) errors.push('price_not_null');
  if (s.trueRegistered !== 0 || s.trueCasApplied !== 0 ||
    s.trueDispatched !== 0 || s.counted !== 0 || s.closed !== 0) {
    errors.push('true_state_not_zero');
  }
  for (const [k, v] of Object.entries(s.boundary)) {
    if (v !== false) errors.push(`boundary_not_false:${k}`);
  }
  return errors;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--apply')) {
    console.error('refused: precondition only, no true apply');
    process.exit(2);
  }
  const s = buildReceiptDispatchRegistrationOptimistic();
  const errors = validateReceiptDispatchRegistrationOptimistic(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'package-panel-receipt-dispatch-registration-optimistic-concurrency-precondition-status-2026-12-23.json',
      dir), JSON.stringify(s, null, 2));
  }
  console.log(JSON.stringify({ totals: s.totals,
    scenarios: s.scenarios.map((x) => [x.id, x.valid, x.matched,
      x.marked, x.suppressed,
      x.casCounts && x.casCounts.willApply,
      x.conflicts, x.willApply,
      x.expectedSum, x.withinOptimisticEdges, x.danglingEdges,
      x.partialOptimisticConcurrency, x.errors]),
    errors }, null, 2));
  process.exit(errors.length ? 1 : 0);
}
