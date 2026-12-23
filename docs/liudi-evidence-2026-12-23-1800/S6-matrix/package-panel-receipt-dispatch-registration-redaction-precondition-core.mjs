// 套餐派单登记脱敏前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入登记解密 decryptionSpecs()/manifestFor()/
//        RESULT_FIELDS/TIERS/tierChecks()、登记查询 deriveStates()
//        与登记 slips() 依赖边——13单S6-ORD-R01..R13、预期回执
//        363封（十层各36+派发/总对账/关闭核各1，不与台账36封
//        混计，价格1封 James 全链外单独）、全登记ready只dispatch
//        1单；四档正本 PACKAGE_FOUR_TIERS.md 经 tierChecks 回读
//        核对19/19（CMD20261223061，旧三档作废，中档=个人开发
//        者）；价格与全部数值（容量/互联台数/群数量/入门数据源
//        数量等）会员系统自主设置不写死、改数值不重新发布版本，
//        表内为当前默认值（James 16:23/16:26/16:28/16:31）；脱
//        敏仅 SIM-ONLY 本地模拟（真登记0真脱敏0，不持有盐值不
//        产映射表不外发，不宣称匿名）；price=null；不复制解密/
//        加密/查询/登记判定不改上游本体，只判13单登记脱敏面，
//        逐单状态 deriveStates 真派生、清单 manifestFor 真算、
//        依赖边 slips() 真取
//  输出：脱敏规格13单逐单12字段（序/步/单号/依赖数/预期回执/
//        裁席/登记席/单指纹/解密指纹/脱敏策略/脱敏行白名单/脱
//        敏指纹），预期回执363封；脱敏闸12闸提案（脱敏只认
//        liudi-s6、批准只认指挥官approve非附条件+独立letterRef
//        不复用redactRef、自批挡；受众指挥官/James/其余五席，
//        公开未知本席自分享挡；full只给指挥官、masked只给其余
//        五席、James只给summary，级别受众不对版整拒；用途+
//        redactRef+saltRef名必填只记名pkg-reg-redact-salt-ref-
//        v1，盐值/映射表混入整拒；假名按saltRef名+用途+受众+
//        单派生，同用途稳定、跨用途跨受众不可串联；脱敏行白名
//        单3字段pseudonym/state/expectedBucket不带步/单号/序/
//        层/指纹/预期精确/防重码/letterRef/证据；状态+预期分桶
//        组合<k整组抑制，k2-5默认3；汇总小格1至k-1只露<k不露
//        精确；状态与deriveStates对版、已完成须先登记；清单行
//        数+预期+校验和对版；全量13单、缺单标partialRedact；整
//        批一错全拒不产部分行；原因+用途必填；载荷白名单7字段；
//        单次上限13单、限速10；夜里离线挂队不脱敏；重复幂等
//        redactRef异参复用挡；只读不改状态不产生ack不宣称已脱
//        敏已匿名可逆）；判定 receipt-dispatch-registration-
//        redaction-precondition-awaiting-redactions
//  字段：redactionSpecs[]；tiers[]；tierChecks[]；scenarios[]；
//        totals；trueRegistered=0；trueRedacted=0；
//        trueDispatched=0；counted=0；closed=0；
//        nextBatchUnlocked=0；appendedDrafts=0/15；
//        litDrafts=0/15；pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted/redacted/anonymous/registered/
//        credentialTouched/deleted=false
//  错误态：redact_missing_field:*/redactor_blocked:*/
//        approver_blocked:*/self_approve_blocked/
//        audience_blocked:*/level_blocked:*/
//        level_audience_mismatch:*/salt_ref_blocked*/
//        salt_value_blocked/mapping_blocked/k_blocked*/
//        completed_without_registration:*/step_unknown:*/
//        steps_missing/steps_empty/steps_over_cap/
//        step_duplicate:*/summary_with_steps/
//        masked_extra_field:*/summary_exact_small_cell/
//        cross_audience_link_claim/differential_share_claim/
//        type_unknown:*/reason_missing/purpose_missing/
//        approval_not_approve/approval_conditional/
//        approval_letter_missing/approval_letter_reused/
//        manifest_rows_drift/manifest_expected_drift/
//        manifest_checksum_drift/payload_extra_field:*/
//        rate_over_cap/ack_claim/overwrite_claim/delete_claim/
//        tier_unknown:*/tier_calibre_mismatch:*/
//        values_hardcoded_claim/price_hardcoded_claim/
//        closed_claim/dispatched_claim/registered_claim/
//        redacted_claim/anonymous_claim/reversible_claim/
//        reidentify_claim/external_destination_claim/
//        charging_claim/executable_claim/credential_key:*/
//        price_field/extra_field:*/redact_ref_reused
//  验收数：verify-package-panel-receipt-dispatch-registration-
//        redaction-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不真脱敏不派发不预告不弹
//       卡不追加本体不点亮不部署不公开不收费不删除不自销账不碰
//       凭证值不外发；脱敏齐≠已脱敏≠已匿名≠已登记≠已派发≠已
//       计入≠已追加≠已点亮≠已销账≠下批解锁≠可收费≠已删除；
//       假名只是串联令牌不是保密手段，真保护靠准标识符泛化+小
//       组合抑制，不宣称匿名；12闸/脱敏批准受众分级/k默认3与
//       2-5范围/预期分桶/假名派生与saltRef登记落点/重复分享与
//       跨受众串联挡/partialRedact标记/限速10/登记落点待指挥官
//       裁；价格数值会员系统自主设置不写死，具体数按发达国家收
//       入+大厂对比+先收未来钱定（James未定），军师API不外卖，
//       真盐值创建/保管升James保留域。
// 真缺口：登记解密只判信封往返对版、查询只判逐查返回与结果白名
// 单7字段、导出只判整批出包、加密只判信封面，其余登记面各判本
// 面——13单登记脱敏面此前无实算（谁能看全量/谁只能看脱敏明细/
// 谁只能看汇总、脱敏行留哪些字段才不被准标识符反推、假名怎样同
// 用途稳定而跨用途跨受众不可串联、saltRef只记名混盐值映射表怎
// 样整拒、状态+预期分桶小组合与汇总小格怎样抑制、宣称匿名/可逆
// /反查怎样挡、重复分享差分怎样挡）；同名件施工前文件0、开关账
// 「套餐派单登记脱敏」命中0（ERP同名脱敏件判ERP13单，不混）。
// 本包真调用上游 decryptionSpecs()/deriveStates() 聚合派生逐单
// 状态，不复制解密/查询/登记判定、不改上游本体（7,522,363B未
// 动）、不持有盐值不产映射表。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { decryptionSpecs, manifestFor, RESULT_FIELDS, TIERS,
  tierChecks }
  from './package-panel-receipt-dispatch-registration-decryption-precondition-core.mjs';
import { deriveStates }
  from './package-panel-receipt-dispatch-registration-query-precondition-core.mjs';
import { slips }
  from './package-panel-receipt-dispatch-registration-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey',
  'api_key', 'credential', 'privateKey', 'accessKey', 'keyValue',
  'signingKey', 'encryptionKey', 'plaintext', 'ciphertext'];
export const REDACT_FIELDS = ['redactor', 'approver', 'audience',
  'level', 'purpose', 'redactRef', 'reason', 'type', 'steps',
  'registered', 'completed', 'manifest', 'approval', 'scanCount',
  'night', 'offline', 'payloadFields', 'maskedFields', 'k',
  'saltRef', 'summaryCells', 'tierClaim', 'replayCheck',
  'calibreClaim', 'ack', 'overwrite', 'deletePrior'];
export const REDACT_TYPES = ['detail', 'summary'];
export const REDACTOR = 'liudi-s6';
export const REDACT_APPROVER = 'commander';
export const AUDIENCES = ['commander', 'james', 'liudi-s1',
  'liudi-s2', 'liudi-s3', 'liudi-s4', 'liudi-s5'];
export const LEVELS = ['full', 'masked', 'summary'];
export const LEVEL_FOR = (a) => a === 'commander' ? 'full'
  : a === 'james' ? 'summary' : 'masked';
export const SALT_REF = 'pkg-reg-redact-salt-ref-v1';
export const MASKED_FIELDS = ['pseudonym', 'state',
  'expectedBucket'];
export const REDACTION_POLICY = 'k-anonymity-pseudonym-suppression';
export const VALID_STATES = ['unregistered',
  'registered-waiting-deps', 'ready', 'completed'];
export const REDACT_STEP_CAP = 13;
export const REDACT_RATE_CAP = 10;
export const K_DEFAULT = 3;
export { RESULT_FIELDS, TIERS, tierChecks, manifestFor,
  decryptionSpecs };

export const bucketOf = (expected) =>
  expected <= 1 ? 'low' : 'high';
export const pseudonymFor = (saltRef, purpose, audience, step) =>
  'ps-' + sha(JSON.stringify(
    ['redact', saltRef, purpose, audience, step])).slice(0, 12);

export function redactionSpecs() {
  return decryptionSpecs().map((s) => {
    const spec = {
      seq: s.seq, step: s.step, slipId: s.slipId,
      depsCount: s.depsCount, expectedReceipts: s.expectedReceipts,
      ruler: s.ruler, registrar: s.registrar,
      slipFingerprint: s.slipFingerprint,
      decryptionFingerprint: s.decryptionFingerprint,
      redactionPolicy: REDACTION_POLICY,
      maskedFields: [...MASKED_FIELDS],
    };
    spec.redactionFingerprint = sha(JSON.stringify(
      ['redaction', spec.slipId, spec.decryptionFingerprint,
        spec.registrar])).slice(0, 12);
    return spec;
  });
}

const seenRefs = new Map();
export function receiptDispatchRegistrationRedactionGate(
  rawInput = {}) {
  const input = rawInput || {};
  const errors = [];
  const CLAIM_KEYS = { closed: 'closed_claim',
    accepted: 'closed_claim', dispatched: 'dispatched_claim',
    registeredClaim: 'registered_claim',
    redacted: 'redacted_claim', anonymous: 'anonymous_claim',
    reversible: 'reversible_claim',
    reidentify: 'reidentify_claim',
    externalDestination: 'external_destination_claim',
    crossAudienceLink: 'cross_audience_link_claim',
    differentialShare: 'differential_share_claim',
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
    else if (!REDACT_FIELDS.includes(k) && !CLAIM_KEYS[k]) {
      errors.push(`extra_field:${k}`);
    }
  }
  for (const f of ['redactor', 'audience', 'level', 'purpose',
    'redactRef', 'reason', 'saltRef']) {
    if (!input[f]) {
      errors.push(f === 'purpose' ? 'purpose_missing'
        : f === 'reason' ? 'reason_missing'
          : `redact_missing_field:${f}`);
    }
  }
  if (input.redactor && input.redactor !== REDACTOR) {
    errors.push(`redactor_blocked:${input.redactor}`);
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
  if (!REDACT_TYPES.includes(type)) {
    errors.push(`type_unknown:${type}`);
  } else if ((level === 'summary') !== (type === 'summary')) {
    errors.push(`type_unknown:${type}-for-${level}`);
  }
  if (input.saltRef && input.saltRef !== SALT_REF) {
    errors.push(`salt_ref_blocked:${input.saltRef}`);
  }
  const k = input.k ?? K_DEFAULT;
  if (!Number.isInteger(k) || k < 2 || k > 5) {
    errors.push(`k_blocked:${input.k}`);
  }
  const approval = input.approval;
  let approved = false;
  if (approval !== undefined) {
    if (approval.approver &&
      approval.approver !== REDACT_APPROVER) {
      errors.push(`approver_blocked:${approval.approver}`);
    }
    if (approval.approver === input.redactor) {
      errors.push('self_approve_blocked');
    }
    if (approval.decision !== 'approve') {
      errors.push('approval_not_approve');
    }
    if (approval.conditional) errors.push('approval_conditional');
    if (!approval.letterRef) {
      errors.push('approval_letter_missing');
    } else if (approval.letterRef === input.redactRef) {
      errors.push('approval_letter_reused');
    }
    approved = errors.length === 0;
  }
  if (input.approver && input.approver !== REDACT_APPROVER) {
    errors.push(`approver_blocked:${input.approver}`);
  }
  if ((input.scanCount ?? 1) > REDACT_RATE_CAP) {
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
  for (const f of input.maskedFields || []) {
    if (!MASKED_FIELDS.includes(f)) {
      errors.push(`masked_extra_field:${f}`);
    }
  }
  if (input.summaryCells) {
    for (const [cell, v] of Object.entries(input.summaryCells)) {
      if (Number.isInteger(v) && v > 0 && v < k) {
        errors.push(`summary_exact_small_cell:${cell}`);
      }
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
  const specs = redactionSpecs();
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
  const states = deriveStates(
    registered.filter((st) => spec[st]),
    completed.filter((st) => spec[st]));
  const steps = input.steps || [];
  const chosen = new Set();
  if (type === 'detail') {
    if (!input.steps) errors.push('steps_missing');
    else if (!steps.length) errors.push('steps_empty');
    if (steps.length > REDACT_STEP_CAP) {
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
  const queued = !!(input.night || input.offline);
  const valid = errors.length === 0;
  // 脱敏行/汇总只在 valid 且未挂队时产出；整批一错全拒不产部分行
  let rows = []; let exposed = 0; let suppressed = 0;
  let summary = null; let suppressedCells = 0;
  if (valid && !queued) {
    if (level === 'summary') {
      const counts = {};
      for (const st of chosen) {
        counts[states[st]] = (counts[states[st]] || 0) + 1;
      }
      summary = {};
      for (const [cell, v] of Object.entries(counts)) {
        if (v > 0 && v < k) {
          summary[cell] = `<${k}`; suppressedCells += 1;
        } else summary[cell] = v;
      }
    } else {
      const combo = {};
      for (const st of chosen) {
        const key = `${states[st]}|${bucketOf(
          spec[st].expectedReceipts)}`;
        combo[key] = (combo[key] || 0) + 1;
      }
      for (const st of [...chosen].sort(
        (a, b) => spec[a].seq - spec[b].seq)) {
        const bucket = bucketOf(spec[st].expectedReceipts);
        if (level === 'masked' &&
          combo[`${states[st]}|${bucket}`] < k) {
          suppressed += 1; continue;
        }
        exposed += 1;
        rows.push(level === 'full'
          ? { slipId: spec[st].slipId, step: st,
              seq: spec[st].seq, depsCount: spec[st].depsCount,
              expectedReceipts: spec[st].expectedReceipts,
              state: states[st],
              fingerprint: spec[st].slipFingerprint }
          : { pseudonym: pseudonymFor(input.saltRef,
                input.purpose, audience, st),
              state: states[st], expectedBucket: bucket });
      }
    }
  }
  const withinEdges = [...chosen].reduce((a, st) => a +
    depsOf[st].filter((d) => chosen.has(d)).length, 0);
  const danglingEdges = [...chosen].reduce((a, st) => a +
    depsOf[st].filter((d) => !chosen.has(d)).length, 0);
  const fingerprint = sha(JSON.stringify([
    input.redactor, audience, level, input.purpose,
    input.redactRef, input.reason, type, [...chosen].sort(),
    expectedSum, k, input.saltRef,
    [...registered].sort(), [...completed].sort(),
  ])).slice(0, 12);
  let duplicate = false;
  if (valid && input.redactRef) {
    const prior = seenRefs.get(input.redactRef);
    if (prior && prior !== fingerprint) {
      errors.push('redact_ref_reused');
    } else if (prior) duplicate = true;
    else seenRefs.set(input.redactRef, fingerprint);
  }
  if (input.replayCheck && input.replayCheck.redactRef &&
    input.replayCheck.fingerprint &&
    seenRefs.has(input.replayCheck.redactRef) &&
    seenRefs.get(input.replayCheck.redactRef) !==
      input.replayCheck.fingerprint &&
    input.replayCheck.redactRef !== input.redactRef) {
    errors.push('redact_ref_reused');
  }
  const finalValid = errors.length === 0;
  return {
    valid: finalValid, queued, duplicate, approved,
    proposeOnly: !approved,
    matched: finalValid && !queued ? chosen.size : 0,
    exposed: finalValid && !queued ? exposed : 0,
    suppressed: finalValid && !queued ? suppressed : 0,
    rows: finalValid && !queued ? rows : [],
    summary: finalValid && !queued ? summary : null,
    suppressedCells: finalValid && !queued ? suppressedCells : 0,
    expectedSum: finalValid ? expectedSum : 0,
    withinRedactEdges: withinEdges, danglingEdges,
    partialRedact: chosen.size > 0 && chosen.size < 13,
    redactNow: 0, redacted: false, anonymous: false,
    closed: false, nextBatchUnlocked: 0, executable: false,
    manifest: manifestFor([...chosen].filter((st) => spec[st])),
    fingerprint, errors,
  };
}

function scenarios() {
  const specs = redactionSpecs();
  const S = specs.map((s) => s.step);
  const appr = { approver: 'commander', decision: 'approve',
    conditional: false, letterRef: 'CMD-REDACT-1' };
  let n = 0;
  const base = (over = {}) => ({
    redactor: 'liudi-s6', audience: 'liudi-s1', level: 'masked',
    purpose: 'share-registration-view',
    redactRef: `redact-${++n}`, reason: 'audience-view',
    type: 'detail', steps: [...S], saltRef: SALT_REF,
    manifest: manifestFor(S), approval: appr, ...over });
  const part = S.slice(0, 3);
  const list = [
    ['masked-full-registered', base()],
    ['masked-unregistered', base({ registered: [] })],
    ['masked-all-completed', base({ completed: [...S] })],
    ['masked-partial3', base({ steps: part,
      manifest: manifestFor(part) })],
    ['full-commander', base({ audience: 'commander',
      level: 'full' })],
    ['summary-james', base({ audience: 'james',
      level: 'summary', type: 'summary', steps: undefined })],
    ['summary-commander-mismatch', base({ audience: 'commander',
      level: 'summary', type: 'summary', steps: undefined })],
    ['masked-other-seat', base({ audience: 'liudi-s5' })],
    ['k2', base({ k: 2 })],
    ['k5', base({ k: 5 })],
    ['k-boundary-summary', base({ audience: 'james',
      level: 'summary', type: 'summary', steps: undefined,
      k: 2 })],
    ['propose-only', base({ approval: undefined })],
    ['payload-subset', base({ payloadFields: ['state'] })],
    ['masked-fields-subset', base({
      maskedFields: ['pseudonym', 'state'] })],
    ['rate-boundary', base({ scanCount: 10 })],
    ['night-queued', base({ night: true })],
    ['offline-queued', base({ offline: true })],
    ['redactor-wrong', base({ redactor: 'liudi-s1' })],
    ['approver-james', base({ approval: { ...appr,
      approver: 'james' } })],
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
    ['audience-self-share', base({ audience: 'liudi-s6' })],
    ['full-to-seat', base({ level: 'full' })],
    ['full-to-james', base({ audience: 'james', level: 'full' })],
    ['masked-to-james', base({ audience: 'james' })],
    ['masked-to-commander', base({ audience: 'commander' })],
    ['summary-to-seat', base({ level: 'summary',
      type: 'summary', steps: undefined })],
    ['level-unknown', base({ level: 'partial' })],
    ['type-unknown', base({ type: 'bulk' })],
    ['purpose-missing', base({ purpose: undefined })],
    ['reason-missing', base({ reason: undefined })],
    ['salt-ref-missing', base({ saltRef: undefined })],
    ['salt-ref-unknown', base({ saltRef: 'salt-x' })],
    ['salt-value', base({ saltValue: 'x' })],
    ['mapping', base({ mapping: {} })],
    ['k-too-small', base({ k: 1 })],
    ['k-too-big', base({ k: 6 })],
    ['k-non-integer', base({ k: 2.5 })],
    ['masked-field-step', base({ maskedFields: ['step'] })],
    ['masked-field-slip', base({ maskedFields: ['slipId'] })],
    ['masked-field-fingerprint', base({
      maskedFields: ['fingerprint'] })],
    ['masked-field-expected', base({
      maskedFields: ['expectedReceipts'] })],
    ['masked-field-dedupe', base({
      maskedFields: ['dedupeCode'] })],
    ['masked-field-letter', base({
      maskedFields: ['letterRef'] })],
    ['masked-field-evidence', base({
      maskedFields: ['evidence'] })],
    ['summary-exact-small', base({ audience: 'james',
      level: 'summary', type: 'summary', steps: undefined,
      summaryCells: { ready: 1 } })],
    ['cross-audience-link', base({ crossAudienceLink: true })],
    ['differential-share', base({ differentialShare: true })],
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
    ['rate-over', base({ scanCount: 11 })],
    ['ack-claim', base({ ack: true })],
    ['redacted-claim', base({ redacted: true })],
    ['anonymous-claim', base({ anonymous: true })],
    ['reversible-claim', base({ reversible: true })],
    ['reidentify-claim', base({ reidentify: true })],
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
  const out = list.map(([id, input]) => {
    const r = receiptDispatchRegistrationRedactionGate(input);
    return { id, valid: r.valid, queued: r.queued,
      duplicate: r.duplicate, matched: r.matched,
      exposed: r.exposed, suppressed: r.suppressed,
      expectedSum: r.expectedSum,
      withinRedactEdges: r.withinRedactEdges,
      danglingEdges: r.danglingEdges,
      partialRedact: r.partialRedact, redactNow: r.redactNow,
      redacted: r.redacted, anonymous: r.anonymous,
      closed: r.closed, nextBatchUnlocked: r.nextBatchUnlocked,
      summary: r.summary, suppressedCells: r.suppressedCells,
      rows: r.rows, errors: r.errors };
  });
  // 重复幂等与异参复用
  const dupInput = base({ redactRef: 'redact-dup-1' });
  receiptDispatchRegistrationRedactionGate(dupInput);
  const dup = receiptDispatchRegistrationRedactionGate(dupInput);
  out.push({ id: 'duplicate-idempotent', valid: dup.valid,
    queued: dup.queued, duplicate: dup.duplicate,
    matched: dup.matched, exposed: dup.exposed,
    suppressed: dup.suppressed, expectedSum: dup.expectedSum,
    withinRedactEdges: dup.withinRedactEdges,
    danglingEdges: dup.danglingEdges,
    partialRedact: dup.partialRedact, redactNow: dup.redactNow,
    redacted: dup.redacted, anonymous: dup.anonymous,
    closed: dup.closed, nextBatchUnlocked: dup.nextBatchUnlocked,
    summary: dup.summary, suppressedCells: dup.suppressedCells,
    rows: dup.rows, errors: dup.errors });
  const reused = receiptDispatchRegistrationRedactionGate(
    base({ redactRef: 'redact-dup-1', purpose: 'other' }));
  out.push({ id: 'redact-ref-reused', valid: reused.valid,
    queued: reused.queued, duplicate: reused.duplicate,
    matched: reused.matched, exposed: reused.exposed,
    suppressed: reused.suppressed,
    expectedSum: reused.expectedSum,
    withinRedactEdges: reused.withinRedactEdges,
    danglingEdges: reused.danglingEdges,
    partialRedact: reused.partialRedact,
    redactNow: reused.redactNow, redacted: reused.redacted,
    anonymous: reused.anonymous, closed: reused.closed,
    nextBatchUnlocked: reused.nextBatchUnlocked,
    summary: reused.summary,
    suppressedCells: reused.suppressedCells, rows: reused.rows,
    errors: reused.errors });
  const letterReused = receiptDispatchRegistrationRedactionGate(
    base({ redactRef: 'redact-letter-1', approval: { ...appr,
      letterRef: 'redact-letter-1' } }));
  out.push({ id: 'approval-letter-reused',
    valid: letterReused.valid, queued: letterReused.queued,
    duplicate: letterReused.duplicate,
    matched: letterReused.matched, exposed: letterReused.exposed,
    suppressed: letterReused.suppressed,
    expectedSum: letterReused.expectedSum,
    withinRedactEdges: letterReused.withinRedactEdges,
    danglingEdges: letterReused.danglingEdges,
    partialRedact: letterReused.partialRedact,
    redactNow: letterReused.redactNow,
    redacted: letterReused.redacted,
    anonymous: letterReused.anonymous,
    closed: letterReused.closed,
    nextBatchUnlocked: letterReused.nextBatchUnlocked,
    summary: letterReused.summary,
    suppressedCells: letterReused.suppressedCells,
    rows: letterReused.rows, errors: letterReused.errors });
  return out;
}

export function buildReceiptDispatchRegistrationRedaction() {
  const specs = redactionSpecs();
  const tc = tierChecks();
  const totals = {
    slips: specs.length,
    expectedReceipts: specs.reduce(
      (a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 36, priceReceiptOutsideChain: 1,
    redactionFingerprintsUnique: new Set(
      specs.map((s) => s.redactionFingerprint)).size,
    decryptionFingerprintsUnique: new Set(
      specs.map((s) => s.decryptionFingerprint)).size,
    dependencyEdges: slips().reduce((a, s) => a + s.deps.length, 0),
    payloadFieldCount: RESULT_FIELDS.length,
    maskedFieldCount: MASKED_FIELDS.length,
    redactStepCap: REDACT_STEP_CAP,
    manifestChecksum: manifestFor(specs.map((s) => s.step)).checksum,
    fullRegisteredReady: Object.values(deriveStates(
      specs.map((s) => s.step))).filter((v) => v === 'ready').length,
    lowBucket: specs.filter(
      (s) => bucketOf(s.expectedReceipts) === 'low').length,
    highBucket: specs.filter(
      (s) => bucketOf(s.expectedReceipts) === 'high').length,
    tierChecksPassed: tc.filter((x) => x.found).length,
    tierChecksTotal: tc.length,
    totalFingerprint: sha(JSON.stringify(
      specs.map((s) => s.redactionFingerprint))).slice(0, 12),
  };
  return {
    package: 'package-panel-receipt-dispatch-registration-redaction-precondition',
    operator: 'liudi-s6', organ: 'membership+panel',
    judgement: 'receipt-dispatch-registration-redaction-precondition-awaiting-redactions',
    synthetic: true, appendReady: false, price: null,
    pending_unique_total: null, ruling: null,
    redactionSpecs: specs, tiers: TIERS, tierChecks: tc,
    scenarios: scenarios(), totals,
    trueRegistered: 0, trueRedacted: 0, trueDispatched: 0,
    counted: 0, closed: 0, nextBatchUnlocked: 0,
    appendedDrafts: '0/15', litDrafts: '0/15',
    boundary: { applied: false, appendedToBody: false,
      panelLit: false, deployed: false, publicOpen: false,
      charging: false, registeredOnBus: false, executed: false,
      accepted: false, cardShown: false, announced: false,
      scriptWritten: false, registered: false, redacted: false,
      anonymous: false, credentialTouched: false, deleted: false },
  };
}

export function validateReceiptDispatchRegistrationRedaction(s) {
  const errors = [];
  if (s.totals.slips !== 13) errors.push('slips_not_13');
  if (s.totals.expectedReceipts !== 363) {
    errors.push('expected_not_363');
  }
  if (s.totals.redactionFingerprintsUnique !== 13) {
    errors.push('redaction_fingerprints_not_unique');
  }
  if (s.totals.fullRegisteredReady !== 1) {
    errors.push('full_registered_ready_not_1');
  }
  if (s.totals.tierChecksPassed !== s.totals.tierChecksTotal) {
    errors.push('tier_checks_not_all_found');
  }
  if (s.price !== null) errors.push('price_not_null');
  if (s.trueRegistered !== 0 || s.trueRedacted !== 0 ||
    s.trueDispatched !== 0 || s.counted !== 0 || s.closed !== 0) {
    errors.push('true_state_not_zero');
  }
  for (const [k, v] of Object.entries(s.boundary)) {
    if (v !== false) errors.push(`boundary_not_false:${k}`);
  }
  return errors;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--redact')) {
    console.error('refused: precondition only, no true redact');
    process.exit(2);
  }
  const s = buildReceiptDispatchRegistrationRedaction();
  const errors = validateReceiptDispatchRegistrationRedaction(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'package-panel-receipt-dispatch-registration-redaction-precondition-status-2026-12-23.json',
      dir), JSON.stringify(s, null, 2));
  }
  console.log(JSON.stringify({ totals: s.totals,
    scenarios: s.scenarios.map((x) => [x.id, x.valid, x.matched,
      x.exposed, x.suppressed, x.expectedSum,
      x.withinRedactEdges, x.danglingEdges, x.partialRedact,
      x.errors]), errors }, null, 2));
  process.exit(errors.length ? 1 : 0);
}
