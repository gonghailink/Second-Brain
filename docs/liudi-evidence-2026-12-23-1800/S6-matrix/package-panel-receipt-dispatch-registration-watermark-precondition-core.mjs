// 套餐派单登记水印前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入登记脱敏 redactionSpecs()/
//        receiptDispatchRegistrationRedactionGate()/manifestFor()/
//        RESULT_FIELDS/TIERS/tierChecks()/SALT_REF、登记查询
//        deriveStates() 与登记 slips() 依赖边——13单S6-ORD-R01
//        ..R13、预期回执363封（不与台账36封混计，价格1封链外
//        单独）、全登记ready只dispatch1单；四档正本
//        PACKAGE_FOUR_TIERS.md 经 tierChecks 回读核对19/19
//        （CMD20261223061，旧三档作废，中档=个人开发者）；价格
//        与全部数值（容量/互联台数/群数量/入门数据源数量等）
//        会员系统自主设置不写死、改数值不重新发布版本，表内为
//        当前默认值（James 16:23/16:26/16:28/16:31）；水印仅
//        SIM-ONLY 本地模拟标记（真登记0真水印0，不持有盐值不外
//        发，标记只是溯源候选不防泄漏不证实泄漏源）；
//        price=null；不复制脱敏/解密/查询/登记判定不改上游本体
//        （7,522,363B未动），只判13单登记水印面，视图行真调用
//        上游脱敏闸取、清单 manifestFor 真算、依赖边 slips()真取
//  输出：水印规格13单逐单12字段（序/步/单号/依赖数/预期回执/
//        裁席/登记席/单指纹/脱敏指纹/水印策略/标记白名单/水印
//        指纹），预期回执363封；水印闸12闸提案（水印只认
//        liudi-s6、批准只认指挥官approve非附条件+独立letterRef
//        不复用watermarkRef、自批挡；受众指挥官/James/其余五
//        席，公开未知本席自发挡；级别承脱敏闸full只指挥官、
//        masked只其余五席、James只summary，级别受众不对版整
//        拒；用途+watermarkRef+saltRef名必填只记名pkg-reg-
//        watermark-salt-ref-v1，盐值/标记钥/映射表整拒；逐行
//        标记按saltRef名+用途+受众+级别+行身份（masked假名/
//        full单号）派生，换受众/用途/salt标记全异；同受众同用
//        途同salt重复发新标记挡（priorEmbeds呈递对版）；标记载
//        荷白名单4字段mark/recipient/purpose/level不带防重码/
//        letterRef/证据；汇总无行只出单个汇总标记绑定汇总格且
//        随受众异；模式只认embed/verify，verify须呈递标记，
//        剥离/伪造/混他受众标记逐名检出，候选受众只作候选
//        attributionProven恒false；缺单标partialWatermark；整
//        批一错全拒；原因+用途必填；载荷白名单7字段；单次上限
//        13单、限速10；夜里离线挂队不加水印；重复幂等
//        watermarkRef异参复用挡；只读不改状态不产生ack不宣称
//        已加水印防泄漏溯源已证）；判定 receipt-dispatch-
//        registration-watermark-precondition-awaiting-watermarks
//  字段：watermarkSpecs[]；tiers[]；tierChecks[]；scenarios[]；
//        totals；trueRegistered=0；trueWatermarked=0；
//        trueDispatched=0；counted=0；closed=0；
//        nextBatchUnlocked=0；appendedDrafts=0/15；
//        litDrafts=0/15；pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted/watermarked/leakProof/registered/
//        credentialTouched/deleted=false
//  错误态：watermark_missing_field:*/watermarker_blocked:*/
//        approver_blocked:*/self_approve_blocked/
//        audience_blocked:*/level_blocked:*/
//        level_audience_mismatch:*/mode_blocked:*/
//        salt_ref_blocked*/salt_value_blocked/mapping_blocked/
//        mark_key_blocked/repeat_embed_blocked:*/
//        presented_missing/presented_empty/presented_unknown:*/
//        presented_duplicate:*/presented_in_embed/
//        completed_without_registration:*/step_unknown:*/
//        steps_missing/steps_empty/steps_over_cap/
//        step_duplicate:*/summary_with_steps/mark_extra_field:*/
//        type_unknown:*/reason_missing/purpose_missing/
//        approval_not_approve/approval_conditional/
//        approval_letter_missing/approval_letter_reused/
//        manifest_rows_drift/manifest_expected_drift/
//        manifest_checksum_drift/payload_extra_field:*/
//        rate_over_cap/ack_claim/overwrite_claim/delete_claim/
//        tier_unknown:*/tier_calibre_mismatch:*/
//        values_hardcoded_claim/price_hardcoded_claim/
//        closed_claim/dispatched_claim/registered_claim/
//        watermarked_claim/leak_proof_claim/
//        attribution_proven_claim/dewatermark_claim/
//        forge_watermark_claim/external_destination_claim/
//        charging_claim/executable_claim/credential_key:*/
//        price_field/extra_field:*/watermark_ref_reused
//  验收数：verify-package-panel-receipt-dispatch-registration-
//        watermark-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不真加水印不派发不预告不
//       弹卡不追加本体不点亮不部署不公开不收费不删除不自销账不
//       碰凭证值不外发；水印齐≠已加水印≠防泄漏≠已登记≠已派发
//       ≠已计入≠已追加≠已点亮≠已销账≠下批解锁≠可收费≠已删
//       除；标记只是溯源候选信号，剥离可检出但不防泄漏，检出不
//       等于泄漏源已证实；12闸/水印批准受众分级/标记派生绑定
//       字段集与saltRef登记落点/重复发挡/验标记剥离伪造混受众
//       判定与候选口径/partialWatermark标记/限速10/登记落点待
//       指挥官裁；价格数值会员系统自主设置不写死，具体数按发达
//       国家收入+大厂对比+先收未来钱定（James未定），军师API
//       不外卖，真盐值创建/保管升James保留域。
// 真缺口：登记脱敏只判谁看哪级与假名不可串联、查询只判逐查返
// 回、导出只判整批出包、加密解密只判信封面，其余登记面各判本
// 面——13单登记水印面此前无实算（逐行标记绑定受众+用途+行身份
// 使泄漏副本可溯源候选、汇总标记落点、标记载荷白名单防防重码/
// letterRef/证据/盐值混入、同受众同用途重复发新标记挡、副本呈
// 递剥离/伪造/混他受众标记逐名检出、标记对版不宣称泄漏源已证
// 实或防泄漏、去水印/伪造水印挡、缺单部分水印、限速、幂等、夜
// 里离线、ack宣称）；同名件施工前文件0、开关账「套餐派单登记
// 水印」命中0（ERP/备份同名水印件判各自单，不混）。本包真调用
// 上游 receiptDispatchRegistrationRedactionGate 取视图行，不复
// 制脱敏/查询/登记判定、不改上游本体、不持有盐值。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { redactionSpecs,
  receiptDispatchRegistrationRedactionGate, manifestFor,
  RESULT_FIELDS, TIERS, tierChecks, SALT_REF as REDACT_SALT_REF,
  LEVEL_FOR, AUDIENCES, LEVELS }
  from './package-panel-receipt-dispatch-registration-redaction-precondition-core.mjs';
import { deriveStates }
  from './package-panel-receipt-dispatch-registration-query-precondition-core.mjs';
import { slips }
  from './package-panel-receipt-dispatch-registration-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey',
  'api_key', 'credential', 'privateKey', 'accessKey', 'keyValue',
  'signingKey', 'encryptionKey', 'plaintext', 'ciphertext'];
export const WATERMARK_FIELDS = ['watermarker', 'approver',
  'audience', 'level', 'purpose', 'watermarkRef', 'reason',
  'type', 'mode', 'steps', 'registered', 'completed', 'manifest',
  'approval', 'scanCount', 'night', 'offline', 'payloadFields',
  'markFields', 'saltRef', 'presentedMarks', 'priorEmbeds',
  'tierClaim', 'replayCheck', 'calibreClaim', 'ack', 'overwrite',
  'deletePrior'];
export const WATERMARK_TYPES = ['detail', 'summary'];
export const WATERMARK_MODES = ['embed', 'verify'];
export const WATERMARKER = 'liudi-s6';
export const WATERMARK_APPROVER = 'commander';
export { AUDIENCES, LEVELS, LEVEL_FOR, RESULT_FIELDS, TIERS,
  tierChecks, manifestFor, redactionSpecs };
export const SALT_REF = 'pkg-reg-watermark-salt-ref-v1';
export const MARK_FIELDS = ['mark', 'recipient', 'purpose',
  'level'];
export const WATERMARK_POLICY =
  'per-row-recipient-purpose-bound-mark';
export const WATERMARK_STEP_CAP = 13;
export const WATERMARK_RATE_CAP = 10;

export const markFor = (saltRef, purpose, audience, level,
  identity) => 'wm-' + sha(JSON.stringify(
    ['watermark', saltRef, purpose, audience, level, identity]))
    .slice(0, 12);

export function watermarkSpecs() {
  return redactionSpecs().map((s) => {
    const spec = {
      seq: s.seq, step: s.step, slipId: s.slipId,
      depsCount: s.depsCount, expectedReceipts: s.expectedReceipts,
      ruler: s.ruler, registrar: s.registrar,
      slipFingerprint: s.slipFingerprint,
      redactionFingerprint: s.redactionFingerprint,
      watermarkPolicy: WATERMARK_POLICY,
      markFields: [...MARK_FIELDS],
    };
    spec.watermarkFingerprint = sha(JSON.stringify(
      ['watermark', spec.slipId, spec.redactionFingerprint,
        spec.registrar])).slice(0, 12);
    return spec;
  });
}

const seenRefs = new Map();
export function receiptDispatchRegistrationWatermarkGate(
  rawInput = {}) {
  const input = rawInput || {};
  const errors = [];
  const CLAIM_KEYS = { closed: 'closed_claim',
    accepted: 'closed_claim', dispatched: 'dispatched_claim',
    registeredClaim: 'registered_claim',
    watermarked: 'watermarked_claim',
    leakProof: 'leak_proof_claim',
    attributionProven: 'attribution_proven_claim',
    dewatermark: 'dewatermark_claim',
    removeWatermark: 'dewatermark_claim',
    forgeWatermark: 'forge_watermark_claim',
    externalDestination: 'external_destination_claim',
    charging: 'charging_claim', executable: 'executable_claim',
    nextBatchUnlocked: 'next_batch_unlock_claim' };
  for (const k of Object.keys(input)) {
    if (FORBIDDEN_KEYS.includes(k)) {
      errors.push(`credential_key:${k}`);
    } else if (k === 'saltValue' || k === 'salt') {
      errors.push('salt_value_blocked');
    } else if (k === 'markKey' || k === 'watermarkKey') {
      errors.push('mark_key_blocked');
    } else if (k === 'mapping' || k === 'pseudonymMap') {
      errors.push('mapping_blocked');
    } else if (k === 'price') errors.push('price_field');
    else if (CLAIM_KEYS[k] && input[k]) errors.push(CLAIM_KEYS[k]);
    else if (!WATERMARK_FIELDS.includes(k) && !CLAIM_KEYS[k]) {
      errors.push(`extra_field:${k}`);
    }
  }
  for (const f of ['watermarker', 'audience', 'level', 'purpose',
    'watermarkRef', 'reason', 'saltRef']) {
    if (!input[f]) {
      errors.push(f === 'purpose' ? 'purpose_missing'
        : f === 'reason' ? 'reason_missing'
          : `watermark_missing_field:${f}`);
    }
  }
  if (input.watermarker && input.watermarker !== WATERMARKER) {
    errors.push(`watermarker_blocked:${input.watermarker}`);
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
  if (!WATERMARK_TYPES.includes(type)) {
    errors.push(`type_unknown:${type}`);
  } else if ((level === 'summary') !== (type === 'summary')) {
    errors.push(`type_unknown:${type}-for-${level}`);
  }
  const mode = input.mode || 'embed';
  if (!WATERMARK_MODES.includes(mode)) {
    errors.push(`mode_blocked:${mode}`);
  }
  if (input.saltRef && input.saltRef !== SALT_REF) {
    errors.push(`salt_ref_blocked:${input.saltRef}`);
  }
  const approval = input.approval;
  let approved = false;
  if (approval !== undefined) {
    if (approval.approver &&
      approval.approver !== WATERMARK_APPROVER) {
      errors.push(`approver_blocked:${approval.approver}`);
    }
    if (approval.approver === input.watermarker) {
      errors.push('self_approve_blocked');
    }
    if (approval.decision !== 'approve') {
      errors.push('approval_not_approve');
    }
    if (approval.conditional) errors.push('approval_conditional');
    if (!approval.letterRef) {
      errors.push('approval_letter_missing');
    } else if (approval.letterRef === input.watermarkRef) {
      errors.push('approval_letter_reused');
    }
    approved = errors.length === 0;
  }
  if (input.approver && input.approver !== WATERMARK_APPROVER) {
    errors.push(`approver_blocked:${input.approver}`);
  }
  if ((input.scanCount ?? 1) > WATERMARK_RATE_CAP) {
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
  for (const f of input.markFields || []) {
    if (!MARK_FIELDS.includes(f)) {
      errors.push(`mark_extra_field:${f}`);
    }
  }
  for (const p of input.priorEmbeds || []) {
    if (p.audience === audience && p.purpose === input.purpose &&
      (p.saltRef || SALT_REF) === input.saltRef &&
      p.watermarkRef !== input.watermarkRef) {
      errors.push(`repeat_embed_blocked:${p.watermarkRef}`);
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
  const specs = watermarkSpecs();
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
    if (steps.length > WATERMARK_STEP_CAP) {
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
  // 视图行真调用上游脱敏闸（内部引用按参数派生防异参复用误挡）
  const upstreamRef = 'wm-up-' + sha(JSON.stringify([
    input.watermarkRef, mode, audience, level, input.purpose,
    [...chosen].sort(), [...registered].sort(),
    [...completed].sort()])).slice(0, 12);
  const view = receiptDispatchRegistrationRedactionGate({
    redactor: 'liudi-s6', audience, level,
    purpose: input.purpose || 'watermark-view',
    redactRef: upstreamRef, reason: 'watermark-view',
    type, steps: type === 'detail' ? [...chosen] : undefined,
    registered, completed, saltRef: REDACT_SALT_REF,
    manifest: manifestFor([...chosen].filter((st) => spec[st])),
    approval: { approver: 'commander', decision: 'approve',
      conditional: false, letterRef: 'CMD-WM-UP-1' },
  });
  const identityOf = (row) => level === 'full' ? row.slipId
    : row.pseudonym;
  const expectedMarks = new Map();
  if (level === 'summary') {
    expectedMarks.set('summary', markFor(input.saltRef,
      input.purpose, audience, level,
      'summary:' + JSON.stringify(view.summary)));
  } else {
    for (const row of view.rows) {
      expectedMarks.set(identityOf(row), markFor(input.saltRef,
        input.purpose, audience, level, identityOf(row)));
    }
  }
  const presented = input.presentedMarks;
  if (mode === 'verify') {
    if (!presented) errors.push('presented_missing');
    else if (!presented.length) errors.push('presented_empty');
    else {
      const seenId = new Set();
      for (const p of presented) {
        if (!expectedMarks.has(p.identity)) {
          errors.push(`presented_unknown:${p.identity}`);
        } else if (seenId.has(p.identity)) {
          errors.push(`presented_duplicate:${p.identity}`);
        } else seenId.add(p.identity);
        for (const k of Object.keys(p)) {
          if (!['identity', 'mark'].includes(k)) {
            errors.push(`mark_extra_field:${k}`);
          }
        }
      }
    }
  } else if (presented && presented.length) {
    errors.push('presented_in_embed');
  }
  const queued = !!(input.night || input.offline);
  const valid = errors.length === 0 && view.valid;
  if (!view.valid && errors.length === 0) {
    errors.push('upstream_view_invalid');
  }
  let marks = []; let summaryMark = null;
  let exact = 0; let stripped = 0; let forged = 0; let mixed = 0;
  let candidateRecipient = null;
  if (valid && !queued) {
    if (mode === 'embed') {
      if (level === 'summary') {
        summaryMark = { mark: expectedMarks.get('summary'),
          recipient: audience, purpose: input.purpose, level };
      } else {
        marks = view.rows.map((row) => ({
          identity: identityOf(row),
          mark: expectedMarks.get(identityOf(row)),
          recipient: audience, purpose: input.purpose, level }));
      }
    } else {
      const byId = new Map(presented.map((p) => [p.identity, p]));
      const mixedAudiences = new Set();
      for (const [identity, want] of expectedMarks) {
        const p = byId.get(identity);
        if (!p || !p.mark) { stripped += 1; continue; }
        if (p.mark === want) { exact += 1; continue; }
        const other = AUDIENCES.find((a) => a !== audience &&
          p.mark === markFor(input.saltRef, input.purpose, a,
            level, level === 'summary'
              ? 'summary:' + JSON.stringify(view.summary)
              : identity));
        if (other) { mixed += 1; stripped += 1;
          mixedAudiences.add(other); }
        else forged += 1;
      }
      candidateRecipient = exact > 0 ? audience
        : mixedAudiences.size === 1 ? [...mixedAudiences][0] : null;
    }
  }
  const withinEdges = [...chosen].reduce((a, st) => a +
    depsOf[st].filter((d) => chosen.has(d)).length, 0);
  const danglingEdges = [...chosen].reduce((a, st) => a +
    depsOf[st].filter((d) => !chosen.has(d)).length, 0);
  const fingerprint = sha(JSON.stringify([
    input.watermarker, audience, level, input.purpose,
    input.watermarkRef, input.reason, type, mode,
    [...chosen].sort(), expectedSum, input.saltRef,
    [...registered].sort(), [...completed].sort(),
    presented ? presented.map((p) => [p.identity, p.mark]) : null,
  ])).slice(0, 12);
  let duplicate = false;
  if (errors.length === 0 && input.watermarkRef) {
    const prior = seenRefs.get(input.watermarkRef);
    if (prior && prior !== fingerprint) {
      errors.push('watermark_ref_reused');
    } else if (prior) duplicate = true;
    else seenRefs.set(input.watermarkRef, fingerprint);
  }
  if (input.replayCheck && input.replayCheck.watermarkRef &&
    input.replayCheck.fingerprint &&
    seenRefs.has(input.replayCheck.watermarkRef) &&
    seenRefs.get(input.replayCheck.watermarkRef) !==
      input.replayCheck.fingerprint &&
    input.replayCheck.watermarkRef !== input.watermarkRef) {
    errors.push('watermark_ref_reused');
  }
  const finalValid = errors.length === 0;
  return {
    valid: finalValid, queued, duplicate, approved,
    proposeOnly: !approved, mode,
    matched: finalValid && !queued ? chosen.size : 0,
    marked: finalValid && !queued && mode === 'embed'
      ? (level === 'summary' ? 1 : marks.length) : 0,
    suppressed: finalValid && !queued ? view.suppressed : 0,
    marks: finalValid && !queued ? marks : [],
    summaryMark: finalValid && !queued ? summaryMark : null,
    summary: finalValid && !queued ? view.summary : null,
    suppressedCells: finalValid && !queued
      ? view.suppressedCells : 0,
    exact: finalValid && !queued ? exact : 0,
    stripped: finalValid && !queued ? stripped : 0,
    forged: finalValid && !queued ? forged : 0,
    mixed: finalValid && !queued ? mixed : 0,
    candidateRecipient: finalValid && !queued
      ? candidateRecipient : null,
    attributionProven: false,
    expectedSum: finalValid ? expectedSum : 0,
    withinWatermarkEdges: withinEdges, danglingEdges,
    partialWatermark: chosen.size > 0 && chosen.size < 13,
    watermarkNow: 0, watermarked: false, leakProof: false,
    closed: false, nextBatchUnlocked: 0, executable: false,
    manifest: manifestFor([...chosen].filter((st) => spec[st])),
    fingerprint, errors,
  };
}

function scenarios() {
  const specs = watermarkSpecs();
  const S = specs.map((s) => s.step);
  const appr = { approver: 'commander', decision: 'approve',
    conditional: false, letterRef: 'CMD-WATERMARK-1' };
  let n = 0;
  const base = (over = {}) => ({
    watermarker: 'liudi-s6', audience: 'liudi-s1',
    level: 'masked', purpose: 'share-registration-view',
    watermarkRef: `watermark-${++n}`, reason: 'audience-view',
    type: 'detail', mode: 'embed', steps: [...S],
    saltRef: SALT_REF, manifest: manifestFor(S),
    approval: appr, ...over });
  const part = S.slice(0, 3);
  // 先embed取标记供verify景呈递（同参数同标记）
  const embedProbe = receiptDispatchRegistrationWatermarkGate(
    base({ watermarkRef: 'watermark-probe-embed' }));
  const probeMarks = embedProbe.marks.map((m) => ({
    identity: m.identity, mark: m.mark }));
  const summaryProbe = receiptDispatchRegistrationWatermarkGate(
    base({ watermarkRef: 'watermark-probe-summary',
      audience: 'james', level: 'summary', type: 'summary',
      steps: undefined }));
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
    ['verify-exact', base({ mode: 'verify',
      presentedMarks: probeMarks })],
    ['verify-stripped1', base({ mode: 'verify',
      presentedMarks: probeMarks.slice(1) })],
    ['verify-forged1', base({ mode: 'verify',
      presentedMarks: probeMarks.map((p, i) => i === 0
        ? { ...p, mark: 'wm-000000000000' } : p) })],
    ['verify-mixed1', base({ mode: 'verify',
      presentedMarks: probeMarks.map((p, i) => i === 0
        ? { ...p, mark: markFor(SALT_REF,
            'share-registration-view', 'liudi-s2', 'masked',
            p.identity) } : p) })],
    ['verify-all-stripped', base({ mode: 'verify',
      presentedMarks: probeMarks.map((p) => ({
        identity: p.identity, mark: null })) })],
    ['verify-summary-exact', base({ mode: 'verify',
      audience: 'james', level: 'summary', type: 'summary',
      steps: undefined, presentedMarks: [{ identity: 'summary',
        mark: summaryProbe.summaryMark.mark }] })],
    ['verify-presented-missing', base({ mode: 'verify' })],
    ['verify-presented-empty', base({ mode: 'verify',
      presentedMarks: [] })],
    ['verify-presented-unknown', base({ mode: 'verify',
      presentedMarks: [{ identity: 'ps-nope', mark: 'wm-x' }] })],
    ['verify-presented-duplicate', base({ mode: 'verify',
      presentedMarks: [probeMarks[0], probeMarks[0]] })],
    ['presented-in-embed', base({
      presentedMarks: probeMarks })],
    ['repeat-embed', base({ priorEmbeds: [{
      audience: 'liudi-s1', purpose: 'share-registration-view',
      saltRef: SALT_REF, watermarkRef: 'watermark-prior-1' }] })],
    ['propose-only', base({ approval: undefined })],
    ['payload-subset', base({ payloadFields: ['state'] })],
    ['mark-fields-subset', base({
      markFields: ['mark', 'recipient'] })],
    ['rate-boundary', base({ scanCount: 10 })],
    ['night-queued', base({ night: true })],
    ['offline-queued', base({ offline: true })],
    ['watermarker-wrong', base({ watermarker: 'liudi-s1' })],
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
    ['audience-self', base({ audience: 'liudi-s6' })],
    ['full-to-seat', base({ level: 'full' })],
    ['full-to-james', base({ audience: 'james', level: 'full' })],
    ['masked-to-james', base({ audience: 'james' })],
    ['masked-to-commander', base({ audience: 'commander' })],
    ['summary-to-seat', base({ level: 'summary',
      type: 'summary', steps: undefined })],
    ['level-unknown', base({ level: 'partial' })],
    ['type-unknown', base({ type: 'bulk' })],
    ['mode-unknown', base({ mode: 'strip' })],
    ['purpose-missing', base({ purpose: undefined })],
    ['reason-missing', base({ reason: undefined })],
    ['salt-ref-missing', base({ saltRef: undefined })],
    ['salt-ref-unknown', base({ saltRef: 'salt-x' })],
    ['salt-value', base({ saltValue: 'x' })],
    ['mark-key', base({ markKey: 'x' })],
    ['mapping', base({ mapping: {} })],
    ['mark-field-dedupe', base({ markFields: ['dedupeCode'] })],
    ['mark-field-letter', base({ markFields: ['letterRef'] })],
    ['mark-field-evidence', base({ markFields: ['evidence'] })],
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
    ['watermarked-claim', base({ watermarked: true })],
    ['leak-proof-claim', base({ leakProof: true })],
    ['attribution-claim', base({ attributionProven: true })],
    ['dewatermark-claim', base({ dewatermark: true })],
    ['forge-claim', base({ forgeWatermark: true })],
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
    suppressed: r.suppressed, exact: r.exact,
    stripped: r.stripped, forged: r.forged, mixed: r.mixed,
    candidateRecipient: r.candidateRecipient,
    attributionProven: r.attributionProven,
    expectedSum: r.expectedSum,
    withinWatermarkEdges: r.withinWatermarkEdges,
    danglingEdges: r.danglingEdges,
    partialWatermark: r.partialWatermark,
    watermarkNow: r.watermarkNow, watermarked: r.watermarked,
    leakProof: r.leakProof, closed: r.closed,
    nextBatchUnlocked: r.nextBatchUnlocked,
    summary: r.summary, suppressedCells: r.suppressedCells,
    marks: r.marks, summaryMark: r.summaryMark,
    errors: r.errors });
  const out = list.map(([id, input]) => shape(id,
    receiptDispatchRegistrationWatermarkGate(input)));
  const dupInput = base({ watermarkRef: 'watermark-dup-1' });
  receiptDispatchRegistrationWatermarkGate(dupInput);
  out.push(shape('duplicate-idempotent',
    receiptDispatchRegistrationWatermarkGate(dupInput)));
  out.push(shape('watermark-ref-reused',
    receiptDispatchRegistrationWatermarkGate(
      base({ watermarkRef: 'watermark-dup-1',
        purpose: 'other-purpose' }))));
  out.push(shape('approval-letter-reused',
    receiptDispatchRegistrationWatermarkGate(
      base({ watermarkRef: 'watermark-letter-1',
        approval: { ...appr,
          letterRef: 'watermark-letter-1' } }))));
  return out;
}

export function buildReceiptDispatchRegistrationWatermark() {
  const specs = watermarkSpecs();
  const tc = tierChecks();
  const totals = {
    slips: specs.length,
    expectedReceipts: specs.reduce(
      (a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 36, priceReceiptOutsideChain: 1,
    watermarkFingerprintsUnique: new Set(
      specs.map((s) => s.watermarkFingerprint)).size,
    redactionFingerprintsUnique: new Set(
      specs.map((s) => s.redactionFingerprint)).size,
    dependencyEdges: slips().reduce((a, s) => a + s.deps.length, 0),
    payloadFieldCount: RESULT_FIELDS.length,
    markFieldCount: MARK_FIELDS.length,
    watermarkStepCap: WATERMARK_STEP_CAP,
    manifestChecksum: manifestFor(specs.map((s) => s.step)).checksum,
    fullRegisteredReady: Object.values(deriveStates(
      specs.map((s) => s.step))).filter((v) => v === 'ready').length,
    tierChecksPassed: tc.filter((x) => x.found).length,
    tierChecksTotal: tc.length,
    totalFingerprint: sha(JSON.stringify(
      specs.map((s) => s.watermarkFingerprint))).slice(0, 12),
  };
  return {
    package: 'package-panel-receipt-dispatch-registration-watermark-precondition',
    operator: 'liudi-s6', organ: 'membership+panel',
    judgement: 'receipt-dispatch-registration-watermark-precondition-awaiting-watermarks',
    synthetic: true, appendReady: false, price: null,
    pending_unique_total: null, ruling: null,
    watermarkSpecs: specs, tiers: TIERS, tierChecks: tc,
    scenarios: scenarios(), totals,
    trueRegistered: 0, trueWatermarked: 0, trueDispatched: 0,
    counted: 0, closed: 0, nextBatchUnlocked: 0,
    appendedDrafts: '0/15', litDrafts: '0/15',
    boundary: { applied: false, appendedToBody: false,
      panelLit: false, deployed: false, publicOpen: false,
      charging: false, registeredOnBus: false, executed: false,
      accepted: false, cardShown: false, announced: false,
      scriptWritten: false, registered: false, watermarked: false,
      leakProof: false, credentialTouched: false, deleted: false },
  };
}

export function validateReceiptDispatchRegistrationWatermark(s) {
  const errors = [];
  if (s.totals.slips !== 13) errors.push('slips_not_13');
  if (s.totals.expectedReceipts !== 363) {
    errors.push('expected_not_363');
  }
  if (s.totals.watermarkFingerprintsUnique !== 13) {
    errors.push('watermark_fingerprints_not_unique');
  }
  if (s.totals.fullRegisteredReady !== 1) {
    errors.push('full_registered_ready_not_1');
  }
  if (s.totals.tierChecksPassed !== s.totals.tierChecksTotal) {
    errors.push('tier_checks_not_all_found');
  }
  if (s.price !== null) errors.push('price_not_null');
  if (s.trueRegistered !== 0 || s.trueWatermarked !== 0 ||
    s.trueDispatched !== 0 || s.counted !== 0 || s.closed !== 0) {
    errors.push('true_state_not_zero');
  }
  for (const [k, v] of Object.entries(s.boundary)) {
    if (v !== false) errors.push(`boundary_not_false:${k}`);
  }
  return errors;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--watermark')) {
    console.error('refused: precondition only, no true watermark');
    process.exit(2);
  }
  const s = buildReceiptDispatchRegistrationWatermark();
  const errors = validateReceiptDispatchRegistrationWatermark(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'package-panel-receipt-dispatch-registration-watermark-precondition-status-2026-12-23.json',
      dir), JSON.stringify(s, null, 2));
  }
  console.log(JSON.stringify({ totals: s.totals,
    scenarios: s.scenarios.map((x) => [x.id, x.valid, x.matched,
      x.marked, x.suppressed, x.exact, x.stripped, x.forged,
      x.mixed, x.candidateRecipient, x.expectedSum,
      x.withinWatermarkEdges, x.danglingEdges,
      x.partialWatermark, x.errors]), errors }, null, 2));
  process.exit(errors.length ? 1 : 0);
}
