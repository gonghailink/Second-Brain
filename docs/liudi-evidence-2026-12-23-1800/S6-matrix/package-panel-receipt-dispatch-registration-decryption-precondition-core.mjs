// 套餐派单登记解密前置包（S6续真缺口，只读本地不追加 price=null）
// 唯一操作人 liudi-s6。归件：器官会员+面板。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：上游真导入登记加密 encryptionSpecs()/envelopeRecords()/
//        syntheticEnvelope()/manifestFor()/RESULT_FIELDS/TIERS/
//        tierChecks()、登记查询 deriveStates() 与登记 slips()
//        依赖边——13单S6-ORD-R01..R13、预期回执363封（十层各
//        36+派发/总对账/关闭核各1，不与台账36封混计，价格1封
//        James 全链外单独）、全登记ready只dispatch1单；四档正本
//        PACKAGE_FOUR_TIERS.md 经 tierChecks 回读核对19/19
//        （CMD20261223061，旧三档作废，中档=个人开发者）；价格
//        与全部数值（容量/互联台数/群数量/入门数据源数量等）会
//        员系统自主设置不写死、改数值不重新发布版本，表内为当前
//        默认值（James 16:23/16:26/16:28/16:31）；解密仅
//        SIM-ONLY本地模拟信封往返对版（真登记0真加密0真解密0，
//        不持有不读取任何钥匙/凭证值，不产明文不产密文，不宣称
//        真解密）；price=null；不复制加密/签名/校验/查询/登记判
//        定不改上游本体，只判13单登记解密面，逐单状态
//        deriveStates真派生、信封envelopeRecords上游真生成、
//        清单manifestFor真算、依赖边slips()真取
//  输出：解密规格13单逐单12字段（序/步/单号/依赖数/预期回执/
//        裁席/登记席/单指纹/加密指纹/解密策略/信封白名单/解密
//        指纹），预期回执363封；解密闸12闸提案（解密只认信封接
//        收席本人、非接收席代解挡、James/公开/未知作解密席挡；
//        批准只认指挥官approve非附条件+独立letterRef不复用
//        decryptRef、自批挡、James只汇总明细挡、公开未知挡；套
//        件须与信封对版只认xchacha20-poly1305-v1/aes-256-
//        gcm-v1，明文/弱算法/降级/不对版整拒；keyRef只记名
//        pkg-reg-enc-key-ref-v1须与信封对版，混钥匙值字段整
//        拒，密钥版本1-2旧版信封可读未来版挡；nonceRef须与信封
//        对版不重用；呈递信封逐单AAD与模拟指纹上游重算对版，
//        篡改/状态漂移陈旧信封逐单具名挡；同信封换新
//        decryptRef重放挡、同引用同参幂等异参复用挡；呈递信封
//        记录必填9字段step/slipId/state/fingerprint/recipient/
//        suite/keyRef/nonceRef/envelope逐单具名缺失整批拒；信
//        封白名单12字段多余混入逐名挡，不带明文/密文/防重码/
//        letterRef/证据；状态与deriveStates对版陈旧挡、已完成
//        须先登记；清单行数+预期+校验和对版；全量13单、缺单标
//        partialDecrypt；整批一错全拒不产部分行；原因+用途必
//        填；明文输出字段白名单7字段不外带明文；单次上限13单、
//        限速10；夜里离线挂队不解密；只读不改状态不产生ack不
//        宣称已解密已加密已登记已关闭）；判定
//        receipt-dispatch-registration-decryption-precondition-
//        awaiting-decryptions
//  字段：decryptionSpecs[]；tiers[]；tierChecks[]；scenarios[]；
//        totals；trueRegistered=0；trueEncrypted=0；
//        trueDecrypted=0；trueDispatched=0；counted=0；closed=0；
//        nextBatchUnlocked=0；appendedDrafts=0/15；
//        litDrafts=0/15；pending_unique_total=null；price=null；
//        applied/appendedToBody/panelLit/deployed/publicOpen/
//        charging/accepted/encrypted/decrypted/registered/
//        credentialTouched/deleted=false
//  错误态：decrypt_missing_field:*/decryptor_blocked:*/
//        decryptor_not_recipient:*/approver_blocked:*/
//        self_approve_blocked/decrypt_detail_blocked:james/
//        viewer_blocked:*/recipient_blocked:*/suite_blocked:*/
//        key_ref_blocked:*/key_version_blocked:*/
//        nonce_duplicate:*/completed_without_registration:*/
//        step_unknown:*/record_missing_field:*.*/
//        record_extra_field:*.*/slip_mismatch:*/
//        fingerprint_mismatch:*/state_unknown:*.*/
//        state_mismatch:*.*/envelope_mismatch:*/
//        envelope_duplicate:*/envelope_replay:*/type_unknown:*/
//        reason_missing/purpose_missing/approval_not_approve/
//        approval_conditional/approval_letter_missing/
//        approval_letter_reused/manifest_rows_drift/
//        manifest_expected_drift/manifest_checksum_drift/
//        records_missing/records_empty/records_over_cap/
//        record_duplicate:*/summary_with_records/
//        payload_extra_field:*/rate_over_cap/ack_claim/
//        overwrite_claim/delete_claim/tier_unknown:*/
//        tier_calibre_mismatch:*/values_hardcoded_claim/
//        price_hardcoded_claim/closed_claim/dispatched_claim/
//        registered_claim/encrypted_claim/decrypted_claim/
//        charging_claim/executable_claim/credential_key:*/
//        price_field/extra_field:*/decrypt_ref_reused
//  验收数：verify-package-panel-receipt-dispatch-registration-
//        decryption-precondition.mjs 全过
// 边界：只读本地合成样机前置闸；不登记不真加密不真解密不派发不
//       预告不弹卡不追加本体不点亮不部署不公开不收费不删除不自
//       销账不碰凭证值；解密齐≠已解密≠已加密≠已登记≠已派发≠
//       已计入≠已追加≠已点亮≠已销账≠下批解锁≠可收费≠已删除；
//       12闸/解密批准接收席分级/套件对版/keyRef命名与版本/
//       nonce与信封对版/重放挡/整批全拒/partialDecrypt标记/
//       限速10/登记落点待指挥官裁；价格数值会员系统自主设置不写
//       死，具体数按发达国家收入+大厂对比+先收未来钱定（James
//       未定），军师API不外卖，真钥匙创建/保管/真解密升James
//       保留域。
// 真缺口：登记加密只判加密面（谁加密/接收席/套件/keyRef名/
// nonce不重用/AAD绑定/信封模拟指纹），其余登记面各判本面——
// 13单登记解密面（信封到手谁能解、非接收席代解、谁批准自批、
// 套件与信封不对版或降级、keyRef混钥匙值、旧版信封可读/未来
// 版挡、nonce对版、AAD/信封指纹篡改或状态漂移陈旧信封、同信
// 封换新引用重放、部分解密、明文字段白名单、限速夜里离线、
// ack与已解密宣称）此前无一处实算；同名件施工前文件0、开关账
// 「套餐派单登记解密」命中0（ERP同名解密件判ERP13单，不混）。
// 本包真调用上游 encryptionSpecs()/envelopeRecords()/
// syntheticEnvelope() 生成模拟信封往返对版，不复制加密/查询/登
// 记判定、不改上游本体（7,522,363B未动）、不产明文。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { encryptionSpecs, envelopeRecords, syntheticEnvelope,
  ENC_KEY_REF, RECIPIENTS, SUITES, RECORD_REQUIRED, RECORD_FIELDS,
  manifestFor, RESULT_FIELDS, TIERS, tierChecks }
  from './package-panel-receipt-dispatch-registration-encryption-precondition-core.mjs';
import { deriveStates }
  from './package-panel-receipt-dispatch-registration-query-precondition-core.mjs';
import { slips }
  from './package-panel-receipt-dispatch-registration-precondition-core.mjs';

const dir = new URL('./', import.meta.url);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const FORBIDDEN_KEYS = ['token', 'secret', 'password', 'apiKey',
  'api_key', 'credential', 'privateKey', 'accessKey', 'keyValue',
  'signingKey', 'encryptionKey', 'plaintext', 'ciphertext'];
export const DECRYPT_FIELDS = ['decryptor', 'approver', 'viewer',
  'purpose', 'decryptRef', 'reason', 'type', 'records',
  'registered', 'completed', 'manifest', 'approval', 'scanCount',
  'night', 'offline', 'payloadFields', 'tierClaim', 'replayCheck',
  'calibreClaim', 'ack', 'overwrite', 'deletePrior'];
export const DECRYPT_TYPES = ['detail', 'summary'];
export const DECRYPTORS = RECIPIENTS;
export const DECRYPT_APPROVER = 'commander';
export const DECRYPT_VIEWERS = ['commander', 'liudi-s6', 'james'];
export const DECRYPTION_POLICY = 'synthetic-envelope-roundtrip-check';
export const VALID_STATES = ['unregistered',
  'registered-waiting-deps', 'ready', 'completed'];
export const DECRYPT_STEP_CAP = 13;
export const DECRYPT_RATE_CAP = 10;
export { RESULT_FIELDS, TIERS, tierChecks, manifestFor,
  encryptionSpecs, envelopeRecords, syntheticEnvelope, ENC_KEY_REF,
  RECIPIENTS, SUITES, RECORD_REQUIRED, RECORD_FIELDS };

export function decryptionSpecs() {
  return encryptionSpecs().map((s) => {
    const spec = {
      seq: s.seq, step: s.step, slipId: s.slipId,
      depsCount: s.depsCount, expectedReceipts: s.expectedReceipts,
      ruler: s.ruler, registrar: s.registrar,
      slipFingerprint: s.slipFingerprint,
      encryptionFingerprint: s.encryptionFingerprint,
      decryptionPolicy: DECRYPTION_POLICY,
      recordFields: [...RECORD_FIELDS],
    };
    spec.decryptionFingerprint = sha(JSON.stringify(
      ['decryption', spec.slipId, spec.signatureFingerprint,
        spec.registrar])).slice(0, 12);
    return spec;
  });
}

const seenRefs = new Map();
const seenEnvelopes = new Map();
const valid0 = (e) => e.length === 0;
export function receiptDispatchRegistrationDecryptionGate(
  rawInput = {}) {
  const input = rawInput || {};
  const errors = [];
  const CLAIM_KEYS = { closed: 'closed_claim',
    accepted: 'closed_claim', dispatched: 'dispatched_claim',
    registered: 'registered_claim', encrypted: 'encrypted_claim',
    decrypted: 'decrypted_claim', charging: 'charging_claim',
    executable: 'executable_claim',
    nextBatchUnlocked: 'next_batch_unlock_claim' };
  for (const k of Object.keys(input)) {
    if (FORBIDDEN_KEYS.includes(k)) errors.push(`credential_key:${k}`);
    else if (k === 'price') errors.push('price_field');
    else if (CLAIM_KEYS[k] && input[k] &&
      !DECRYPT_FIELDS.includes(k)) errors.push(CLAIM_KEYS[k]);
    else if (!DECRYPT_FIELDS.includes(k) && !CLAIM_KEYS[k]) {
      errors.push(`extra_field:${k}`);
    }
  }
  for (const f of ['decryptor', 'purpose', 'decryptRef', 'reason']) {
    if (!input[f]) {
      errors.push(f === 'purpose' ? 'purpose_missing'
        : f === 'reason' ? 'reason_missing'
          : `decrypt_missing_field:${f}`);
    }
  }
  if (input.decryptor && !RECIPIENTS.includes(input.decryptor)) {
    errors.push(`decryptor_blocked:${input.decryptor}`);
  }
  const type = input.type || 'summary';
  if (!DECRYPT_TYPES.includes(type)) {
    errors.push(`type_unknown:${type}`);
  }
  const viewer = input.viewer || 'commander';
  if (!DECRYPT_VIEWERS.includes(viewer)) {
    errors.push(`viewer_blocked:${viewer}`);
  }
  if (viewer === 'james' && type !== 'summary') {
    errors.push('decrypt_detail_blocked:james');
  }
  const approval = input.approval;
  let approved = false;
  if (approval !== undefined) {
    if (approval.approver &&
      approval.approver !== DECRYPT_APPROVER) {
      errors.push(`approver_blocked:${approval.approver}`);
    }
    if (approval.approver === input.decryptor) {
      errors.push('self_approve_blocked');
    }
    if (approval.decision !== 'approve') {
      errors.push('approval_not_approve');
    }
    if (approval.conditional) errors.push('approval_conditional');
    if (!approval.letterRef) errors.push('approval_letter_missing');
    else if (approval.letterRef === input.decryptRef) {
      errors.push('approval_letter_reused');
    }
    approved = errors.length === 0;
  }
  if (input.approver && input.approver !== DECRYPT_APPROVER) {
    errors.push(`approver_blocked:${input.approver}`);
  }
  if ((input.scanCount ?? 1) > DECRYPT_RATE_CAP) {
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
  const specs = decryptionSpecs();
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
  const records = input.records || [];
  const chosen = new Set();
  const envSeen = new Set();
  const nonceSeen = new Set();
  let matched = 0; let expectedSum = 0;
  if (type === 'detail') {
    if (!input.records) errors.push('records_missing');
    else if (!records.length) errors.push('records_empty');
    if (records.length > DECRYPT_STEP_CAP) {
      errors.push('records_over_cap');
    }
    for (const r of records) {
      const st = r && r.step;
      for (const f of RECORD_REQUIRED) {
        if (!r || r[f] === undefined || r[f] === '') {
          errors.push(`record_missing_field:${st || '?'}.${f}`);
        }
      }
      for (const k of Object.keys(r || {})) {
        if (FORBIDDEN_KEYS.includes(k)) {
          errors.push(`credential_key:${st || '?'}.${k}`);
        } else if (!RECORD_FIELDS.includes(k)) {
          errors.push(`record_extra_field:${st || '?'}.${k}`);
        }
      }
      if (!st || !spec[st]) {
        if (st) errors.push(`step_unknown:${st}`);
        continue;
      }
      if (chosen.has(st)) {
        errors.push(`record_duplicate:${st}`);
        continue;
      }
      chosen.add(st);
      const s = spec[st];
      if (r.slipId !== undefined && r.slipId !== s.slipId) {
        errors.push(`slip_mismatch:${st}`);
      }
      if (r.fingerprint !== undefined &&
        r.fingerprint !== s.encryptionFingerprint) {
        errors.push(`fingerprint_mismatch:${st}`);
      }
      if (r.state !== undefined) {
        if (!VALID_STATES.includes(r.state)) {
          errors.push(`state_unknown:${st}.${r.state}`);
        } else if (r.state !== states[st]) {
          errors.push(`state_mismatch:${st}.${r.state}`);
        }
      }
      if (r.recipient !== undefined &&
        !RECIPIENTS.includes(r.recipient)) {
        errors.push(`recipient_blocked:${st}.${r.recipient}`);
      }
      if (r.recipient !== undefined && input.decryptor &&
        r.recipient !== input.decryptor) {
        errors.push(`decryptor_not_recipient:${st}.${input.decryptor}`);
      }
      if (r.suite !== undefined && !SUITES.includes(r.suite)) {
        errors.push(`suite_blocked:${st}.${r.suite}`);
      }
      if (r.keyRef !== undefined && r.keyRef !== ENC_KEY_REF) {
        errors.push(`key_ref_blocked:${st}.${r.keyRef}`);
      }
      const kv = r.keyVersion ?? 1;
      if (!Number.isInteger(kv) || kv < 1 || kv > 2) {
        errors.push(`key_version_blocked:${st}.${kv}`);
      }
      if (r.nonceRef) {
        if (nonceSeen.has(r.nonceRef)) {
          errors.push(`nonce_duplicate:${st}`);
        } else nonceSeen.add(r.nonceRef);
      }
      if (r.envelope) {
        if (envSeen.has(r.envelope)) {
          errors.push(`envelope_duplicate:${st}`);
        } else envSeen.add(r.envelope);
        if (r.envelope !== syntheticEnvelope(r)) {
          errors.push(`envelope_mismatch:${st}`);
        }
      }
      matched += 1;
      expectedSum += s.expectedReceipts;
    }
    if (input.manifest !== undefined) {
      const want = manifestFor([...chosen].filter((st) => spec[st]));
      if (input.manifest.rows !== want.rows) {
        errors.push('manifest_rows_drift');
      }
      if (input.manifest.expectedReceipts !==
        want.expectedReceipts) {
        errors.push('manifest_expected_drift');
      }
      if (input.manifest.checksum !== want.checksum) {
        errors.push('manifest_checksum_drift');
      }
    }
  } else if (type === 'summary' && records.length) {
    errors.push('summary_with_records');
  }
  let withinDecryptEdges = 0; let danglingEdges = 0;
  for (const st of chosen) {
    for (const d of depsOf[st] || []) {
      if (chosen.has(d)) withinDecryptEdges += 1;
      else danglingEdges += 1;
    }
  }
  const partialDecrypt = type === 'detail' &&
    matched < specs.length ? 1 : 0;
  const queued = (input.night || input.offline) &&
    errors.length === 0 ? 1 : 0;
  let duplicate = 0;
  const sig = sha(JSON.stringify([input.decryptor, input.purpose,
    input.reason, type, [...chosen].sort(), expectedSum,
    approved]));
  if (input.replayCheck && valid0(errors) && !queued && type === 'detail') {
    for (const r of records) {
      if (r.envelope && seenEnvelopes.has(r.envelope) &&
        seenEnvelopes.get(r.envelope) !== input.decryptRef) {
        errors.push(`envelope_replay:${r.step}`);
      }
    }
  }
  if (input.decryptRef && errors.length === 0 && !queued) {
    for (const r of records) {
      if (r.envelope) seenEnvelopes.set(r.envelope, input.decryptRef);
    }
    if (seenRefs.has(input.decryptRef)) {
      if (seenRefs.get(input.decryptRef) === sig) duplicate = 1;
      else errors.push('decrypt_ref_reused');
    } else seenRefs.set(input.decryptRef, sig);
  }
  const valid = errors.length === 0;
  const active = valid && !queued && approved && !duplicate;
  const rows = valid && !queued && type === 'detail'
    ? records.map((r) => ({
      slipId: r.slipId, step: r.step,
      seq: spec[r.step].seq, depsCount: spec[r.step].depsCount,
      expectedReceipts: spec[r.step].expectedReceipts,
      state: r.state, fingerprint: r.fingerprint,
      recipient: r.recipient, suite: r.suite,
    })) : [];
  return { valid, queued, duplicate, approved,
    proposalOnly: valid && !approved ? 1 : 0,
    encrypted: false, decrypted: false, registered: false,
    deleted: false, rows,
    manifest: valid && type === 'detail'
      ? manifestFor([...chosen]) : null,
    matched: valid ? matched : 0,
    expectedSum: valid ? expectedSum : 0,
    partialDecrypt: valid ? partialDecrypt : 0,
    withinDecryptEdges: valid ? withinDecryptEdges : 0,
    danglingEdges: valid ? danglingEdges : 0,
    decryptNow: active ? matched : 0,
    counted: 0, closed: 0, dispatched: 0, nextBatchUnlocked: 0,
    executable: false, errors: [...new Set(errors)] };
}

function scenarios() {
  const S = decryptionSpecs().map((s) => s.step);
  const appr = { approver: 'commander', decision: 'approve',
    conditional: false, letterRef: 'CMD-SIM-DECRYPT' };
  const base = { decryptor: 'liudi-s6', purpose: 'sim-decrypt',
    reason: 'envelope-roundtrip-check', type: 'detail',
    records: envelopeRecords(S, [], null, 'liudi-s6'), registered: S, completed: [],
    manifest: manifestFor(S), approval: appr };
  const run = (id, input) => ({ id,
    ...receiptDispatchRegistrationDecryptionGate({ ...base,
      decryptRef: `SIM-DEC-${id}`, ...input }) });
  const part = ['dispatch', 'delivery', 'arrival'];
  const mut = (fn) => {
    const recs = envelopeRecords(S, [], null, 'liudi-s6');
    fn(recs); return recs;
  };
  const reseal = (r) => { r.envelope = syntheticEnvelope(r); };
  const out = [];
  out.push(run('all-decrypt', {}));
  out.push(run('aes-suite', {
    records: envelopeRecords(S, [], null, 'liudi-s6',
      'aes-256-gcm-v1') }));
  out.push(run('seat-recipient', { decryptor: 'liudi-s1',
    records: envelopeRecords(S, [], null, 'liudi-s1') }));
  out.push(run('self-recipient', {
    records: envelopeRecords(S, [], null, 'liudi-s6') }));
  out.push(run('key-version-2', {
    records: envelopeRecords(S, [], null, 'liudi-s6',
      'xchacha20-poly1305-v1', 2) }));
  out.push(run('unregistered-set', { registered: [],
    records: envelopeRecords([], [], null, 'liudi-s6') }));
  out.push(run('completed-set', { completed: S,
    records: envelopeRecords(S, S, null, 'liudi-s6') }));
  out.push(run('partial-three', {
    records: envelopeRecords(S, [], part, 'liudi-s6'),
    manifest: manifestFor(part) }));
  out.push(run('manifest-absent', { manifest: undefined }));
  out.push(run('proposal-only', { approval: undefined }));
  out.push(run('summary-all', { type: 'summary',
    records: undefined, manifest: undefined }));
  out.push(run('james-summary', { type: 'summary',
    records: undefined, manifest: undefined, viewer: 'james' }));
  out.push(run('payload-subset', { payloadFields: ['slipId',
    'step'] }));
  out.push(run('rate-boundary', { scanCount: 10 }));
  out.push(run('night-queued', { night: true }));
  out.push(run('offline-queued', { offline: true }));
  out.push(run('tier-mid-ok', { tierClaim: { tier: 'mid',
    capacity: '1G', devices: 5, groups: 1,
    audience: '个人开发者' } }));
  out.push(run('configurable-ok', { calibreClaim:
    { valuesHardcoded: false, priceHardcoded: false } }));
  for (const f of RECORD_REQUIRED) {
    out.push(run(`missing-${f}`, { records: mut((recs) => {
      delete recs[0][f]; }) }));
  }
  out.push(run('record-extra-dedupe', { records: mut((recs) => {
    recs[0].dedupeCode = 'x'; }) }));
  out.push(run('record-extra-evidence', { records: mut((recs) => {
    recs[0].evidence = 'x'; }) }));
  out.push(run('record-key-value', { records: mut((recs) => {
    recs[0].keyValue = 'x'; }) }));
  out.push(run('record-private-key', { records: mut((recs) => {
    recs[0].privateKey = 'x'; }) }));
  out.push(run('record-plaintext', { records: mut((recs) => {
    recs[0].plaintext = 'x'; }) }));
  out.push(run('record-ciphertext', { records: mut((recs) => {
    recs[0].ciphertext = 'x'; }) }));
  out.push(run('slip-mismatch', { records: mut((recs) => {
    recs[0].slipId = 'S6-ORD-XXX'; reseal(recs[0]); }) }));
  out.push(run('fingerprint-mismatch', { records: mut((recs) => {
    recs[0].fingerprint = 'deadbeef0000'; reseal(recs[0]); }) }));
  out.push(run('state-stale-ready', { records: mut((recs) => {
    const r = recs.find((x) => x.state ===
      'registered-waiting-deps'); r.state = 'ready'; reseal(r); }) }));
  out.push(run('state-unknown', { records: mut((recs) => {
    recs[0].state = 'done'; reseal(recs[0]); }) }));
  out.push(run('recipient-james', { records: mut((recs) => {
    recs[0].recipient = 'james'; reseal(recs[0]); }) }));
  out.push(run('recipient-public', { records: mut((recs) => {
    recs[0].recipient = 'public'; reseal(recs[0]); }) }));
  out.push(run('suite-none', { records: mut((recs) => {
    recs[0].suite = 'none'; reseal(recs[0]); }) }));
  out.push(run('suite-weak', { records: mut((recs) => {
    recs[0].suite = 'des-v0'; reseal(recs[0]); }) }));
  out.push(run('key-ref-wrong', { records: mut((recs) => {
    recs[0].keyRef = 'other-key'; reseal(recs[0]); }) }));
  out.push(run('key-version-old', { records: mut((recs) => {
    recs[0].keyVersion = 0; reseal(recs[0]); }) }));
  out.push(run('key-version-future', { records: mut((recs) => {
    recs[0].keyVersion = 3; reseal(recs[0]); }) }));
  out.push(run('nonce-reused', { records: mut((recs) => {
    recs[1].nonceRef = recs[0].nonceRef; reseal(recs[1]); }) }));
  out.push(run('envelope-tampered', { records: mut((recs) => {
    recs[0].envelope = 'deadbeefdeadbeef'; }) }));
  out.push(run('envelope-replay', { records: mut((recs) => {
    recs[1].envelope = recs[0].envelope; }) }));
  out.push(run('aad-recipient-swap', { records: mut((recs) => {
    recs[0].recipient = 'liudi-s2'; }) }));
  out.push(run('completed-without-registration', {
    registered: S.filter((x) => x !== 'dispatch'),
    completed: ['dispatch'],
    records: envelopeRecords(S.filter((x) => x !== 'dispatch'),
      [], null, 'liudi-s6') }));
  out.push(run('manifest-rows-drift', { manifest:
    { ...manifestFor(S), rows: 12 } }));
  out.push(run('manifest-expected-drift', { manifest:
    { ...manifestFor(S), expectedReceipts: 362 } }));
  out.push(run('manifest-checksum-drift', { manifest:
    { ...manifestFor(S), checksum: 'deadbeef0000' } }));
  out.push(run('records-missing', { records: undefined }));
  out.push(run('records-empty', { records: [] }));
  out.push(run('records-over-cap', {
    records: [...envelopeRecords(S, [], null, 'liudi-s6'),
      envelopeRecords(S, [], null, 'liudi-s6')[0]] }));
  out.push(run('record-unknown', {
    records: [{ step: 'nope', slipId: 'x', state: 'ready',
      fingerprint: 'x', recipient: 'commander',
      suite: 'xchacha20-poly1305-v1', keyRef: ENC_KEY_REF,
      nonceRef: 'n-x', envelope: 'x' }], manifest: undefined }));
  out.push(run('record-duplicate', {
    records: [envelopeRecords(S, [], null, 'liudi-s6')[0],
      envelopeRecords(S, [], null, 'liudi-s6')[0]], manifest: undefined }));
  out.push(run('summary-with-records', { type: 'summary' }));
  out.push(run('decryptor-not-recipient', { decryptor: 'liudi-s1' }));
  out.push(run('decryptor-james', { decryptor: 'james' }));
  out.push(run('decryptor-public', { decryptor: 'public' }));
  out.push(run('james-detail', { viewer: 'james' }));
  out.push(run('viewer-public', { viewer: 'public',
    type: 'summary', records: undefined, manifest: undefined }));
  out.push(run('purpose-missing', { purpose: '' }));
  out.push(run('reason-missing', { reason: '' }));
  out.push(run('type-unknown', { type: 'full' }));
  out.push(run('approval-reject', { approval: { ...appr,
    decision: 'reject' } }));
  out.push(run('approval-conditional', { approval: { ...appr,
    conditional: true } }));
  out.push(run('approval-wrong-seat', { approval: { ...appr,
    approver: 'liudi-s1' } }));
  out.push(run('approval-self', { approval: { ...appr,
    approver: 'liudi-s6' } }));
  out.push(run('approval-letter-missing', { approval:
    { approver: 'commander', decision: 'approve' } }));
  out.push(run('approval-letter-reused', {
    decryptRef: 'SIM-DEC-SAME',
    approval: { ...appr, letterRef: 'SIM-DEC-SAME' } }));
  out.push(run('payload-dedupe', { payloadFields:
    ['dedupeCode'] }));
  out.push(run('payload-evidence', { payloadFields:
    ['evidence'] }));
  out.push(run('rate-over', { scanCount: 11 }));
  out.push(run('ack-claim', { ack: true }));
  out.push(run('encrypted-claim', { encrypted: true }));
  out.push(run('decrypted-claim', { decrypted: true }));
  out.push(run('overwrite', { overwrite: true }));
  out.push(run('delete-prior', { deletePrior: true }));
  out.push(run('tier-old-three', { tierClaim: { tier: 'mid',
    devices: 10 } }));
  out.push(run('tier-audience-wrong', { tierClaim:
    { tier: 'mid', audience: '入门开发者' } }));
  out.push(run('values-hardcoded', { calibreClaim:
    { valuesHardcoded: true } }));
  out.push(run('price-hardcoded', { calibreClaim:
    { priceHardcoded: true } }));
  out.push(run('closed-claim', { closed: true }));
  out.push(run('credential-key', { token: 'x' }));
  out.push(run('price-field', { price: 1 }));
  const dupInput = { ...base, decryptRef: 'SIM-DEC-DUP' };
  receiptDispatchRegistrationDecryptionGate(dupInput);
  out.push({ id: 'duplicate-idempotent',
    ...receiptDispatchRegistrationDecryptionGate(dupInput) });
  out.push({ id: 'envelope-replay-new-ref',
    ...receiptDispatchRegistrationDecryptionGate({ ...dupInput,
      decryptRef: 'SIM-DEC-REPLAY', replayCheck: true }) });
  out.push({ id: 'decrypt-ref-reused',
    ...receiptDispatchRegistrationDecryptionGate({ ...dupInput,
      purpose: 'other' }) });
  return out;
}

export function buildReceiptDispatchRegistrationDecryption() {
  const specs = decryptionSpecs();
  const tc = tierChecks();
  const totals = {
    slips: specs.length,
    expectedReceipts: specs.reduce(
      (a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 36, priceReceiptOutsideChain: 1,
    decryptionFingerprintsUnique: new Set(
      specs.map((s) => s.decryptionFingerprint)).size,
    encryptionFingerprintsUnique: new Set(
      specs.map((s) => s.encryptionFingerprint)).size,
    dependencyEdges: slips().reduce((a, s) => a + s.deps.length, 0),
    payloadFieldCount: RESULT_FIELDS.length,
    recordRequiredCount: RECORD_REQUIRED.length,
    recordFieldCount: RECORD_FIELDS.length,
    decryptStepCap: DECRYPT_STEP_CAP,
    manifestChecksum: manifestFor(specs.map((s) => s.step)).checksum,
    fullRegisteredReady: Object.values(deriveStates(
      specs.map((s) => s.step))).filter((v) => v === 'ready').length,
    tierChecksPassed: tc.filter((x) => x.found).length,
    tierChecksTotal: tc.length,
    totalFingerprint: sha(JSON.stringify(
      specs.map((s) => s.decryptionFingerprint))).slice(0, 12),
  };
  return {
    package: 'package-panel-receipt-dispatch-registration-decryption-precondition',
    operator: 'liudi-s6', organ: 'membership+panel',
    judgement: 'receipt-dispatch-registration-decryption-precondition-awaiting-decryptions',
    synthetic: true, appendReady: false, price: null,
    pending_unique_total: null, ruling: null,
    decryptionSpecs: specs, tiers: TIERS, tierChecks: tc,
    scenarios: scenarios(), totals,
    trueRegistered: 0, trueEncrypted: 0, trueDecrypted: 0,
    trueDispatched: 0, counted: 0, closed: 0,
    nextBatchUnlocked: 0,
    appendedDrafts: '0/15', litDrafts: '0/15',
    boundary: { applied: false, appendedToBody: false,
      panelLit: false, deployed: false, publicOpen: false,
      charging: false, registeredOnBus: false, executed: false,
      accepted: false, cardShown: false, announced: false,
      scriptWritten: false, registered: false, encrypted: false,
      decrypted: false, credentialTouched: false, deleted: false },
  };
}

export function validateReceiptDispatchRegistrationDecryption(s) {
  const errors = [];
  if (s.totals.slips !== 13) errors.push('slips_not_13');
  if (s.totals.expectedReceipts !== 363) {
    errors.push('expected_not_363');
  }
  if (s.totals.decryptionFingerprintsUnique !== 13) {
    errors.push('encryption_fingerprints_not_unique');
  }
  if (s.totals.fullRegisteredReady !== 1) {
    errors.push('full_registered_ready_not_1');
  }
  if (s.totals.tierChecksPassed !== s.totals.tierChecksTotal) {
    errors.push('tier_checks_not_all_found');
  }
  if (s.price !== null) errors.push('price_not_null');
  if (s.trueRegistered !== 0 || s.trueEncrypted !== 0 ||
    s.trueDecrypted !== 0 || s.trueDispatched !== 0 ||
    s.counted !== 0 || s.closed !== 0) {
    errors.push('true_state_not_zero');
  }
  for (const [k, v] of Object.entries(s.boundary)) {
    if (v !== false) errors.push(`boundary_not_false:${k}`);
  }
  return errors;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--decrypt')) {
    console.error('refused: precondition only, no true decrypt');
    process.exit(2);
  }
  const s = buildReceiptDispatchRegistrationDecryption();
  const errors = validateReceiptDispatchRegistrationDecryption(s);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL(
      'package-panel-receipt-dispatch-registration-decryption-precondition-status-2026-12-23.json',
      dir), JSON.stringify(s, null, 2));
  }
  console.log(JSON.stringify({ totals: s.totals,
    scenarios: s.scenarios.map((x) => [x.id, x.valid, x.matched,
      x.expectedSum, x.withinDecryptEdges, x.danglingEdges,
      x.partialDecrypt, x.decryptNow, x.errors]), errors },
  null, 2));
  process.exit(errors.length ? 1 : 0);
}
