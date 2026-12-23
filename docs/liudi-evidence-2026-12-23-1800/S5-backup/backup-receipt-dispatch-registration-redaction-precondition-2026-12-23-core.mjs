// 接口卡五栏：归件=器官backup｜功能=备份回执派单登记脱敏前置包(回执链14单登记脱敏面:谁看全量谁看脱敏明细谁只看汇总/脱敏行留哪些字段不被准标识符反推/假名同用途稳定跨用途跨受众不可串联/saltRef只记名混盐值映射表整拒/状态加预期分桶小组合与汇总小格抑制/匿名可逆反查宣称挡/重复分享差分挡/限速/幂等/夜里离线/ack宣称,只读本地)｜输入=真调用querySpecs/receiptDispatchRegistrationQueryGate两页聚合派生逐单状态+decryptionSpecs指纹基底,不持有盐值不产映射表｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不真登记、不真脱敏、不外发、不删除、不碰凭证、不弹卡。
// 真缺口:派单登记查询只判逐查返回与结果白名单7字段、导出只判整批出包、加密解密只判信封面,其余登记面各判本面——14单登记脱敏面此前无一处实算(受众分级/假名不可串联/小组合抑制/差分挡无实算);同名件施工前文件0、开关账「备份回执派单登记脱敏」命中0。本包真调用上游查询闸派生状态,不复制查询/登记判定、不改上游本体、不持有盐值。
// 诚实口径:脱敏齐≠已脱敏≠已匿名≠已登记≠已派发≠已计入≠已销账≠下批解锁≠四证齐(仍0/4);假名只是串联令牌不是保密手段,真保护靠准标识符泛化+小组合抑制,不宣称匿名;executable恒false;席位不一致6封待指挥官裁不擅自合并;预期326封不与台账27封混计(353整拒)。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { querySpecs, receiptDispatchRegistrationQueryGate, RESULT_FIELDS }
  from './backup-receipt-dispatch-registration-query-precondition-2026-12-23-core.mjs';
import { registrationSpecs }
  from './backup-receipt-dispatch-registration-precondition-2026-12-23-core.mjs';
import { decryptionSpecs }
  from './backup-receipt-dispatch-registration-decryption-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential', 'privatekey', 'keyvalue', 'saltvalue', 'saltmaterial', 'mappingtable', 'pseudonymmap'];
export const REGISTRAR = 'liudi-s5';
export const AUDIENCES = ['commander', 'james', 'liudi-s1', 'liudi-s2', 'liudi-s3', 'liudi-s4', 'liudi-s6'];
export const LEVELS = ['full', 'masked', 'summary'];
export const SLIP_CAP = 14, RATE_LIMIT = 10;
export const K_MIN = 2, K_MAX = 5, K_DEFAULT = 3;
export const SALT_REF = 'saltref:liudi-s5-reg-redact-v1';
export const REDACT_FIELDS = ['seq', 'slipNo', 'nodeKey', 'deps', 'frontier',
  'expectedReceipts', 'expectedEvents', 'expectedBucket', 'queryFingerprint',
  'decryptionFingerprint', 'redactionFingerprint'];
export const MASKED_FIELDS = ['pseudonym', 'state', 'expectedBucket'];
export const FULL_FIELDS = RESULT_FIELDS;
export const bucketOf = n => (n <= 1 ? 'low' : 'high'); // 预期1封低桶2单/27封高桶12单
export const REDACTION_GATES = [
  '脱敏席分级:脱敏只认liudi-s5/批准只认指挥官自批挡,受众指挥官/James/其余五席,公开未知本席自分享挡',
  '级别对版:full只给指挥官/masked只给其余五席/James只给summary,级别错配整拒',
  '假名按saltRef名+用途+受众+单派生,同用途同受众稳定,换用途换受众换salt假名全异不可串联',
  'saltRef只记名saltref:liudi-s5-reg-redact-v1,混入盐值/映射表字段整拒,不持有盐值不产映射表',
  '脱敏行白名单3字段假名+状态+预期分桶,不带单号节点序号层指纹预期精确防重码信引用证据',
  '状态+预期分桶组合小于k整组抑制,k2-5默认3提案,抑制数逐名计数不冒充露出',
  '汇总小格1至k-1只露<k不露精确数(James),指挥官汇总精确,汇总不带行不带单集',
  '缺单标partialRedact部分脱敏不冒充全量,未知单重复单整拒,单次14限速10提案',
  '重复分享差分挡:同受众同用途换新引用再分享整拒,跨受众同salt串联挡',
  '不宣称匿名/可逆/可反查,假名只是串联令牌不是保密手段',
  '重复幂等redactRef异参复用覆盖挡,同参重复只记dup',
  '夜里离线挂队不脱敏,只前置不改状态不产生ack不外发不覆盖不删原件'];
let _specs = null;
export function redactionSpecs() { if (_specs) return _specs;
  const dec = Object.fromEntries(decryptionSpecs().map(s => [s.slipNo, s]));
  const qry = Object.fromEntries(querySpecs().map(s => [s.slipNo, s]));
  _specs = querySpecs().map(s => {
    const spec = { seq: s.seq, slipNo: s.slipNo, nodeKey: s.nodeKey, deps: s.deps,
      frontier: s.frontier, expectedReceipts: s.expectedReceipts,
      expectedEvents: s.expectedEvents, expectedBucket: bucketOf(s.expectedReceipts),
      queryFingerprint: qry[s.slipNo].queryFingerprint,
      decryptionFingerprint: dec[s.slipNo].decryptionFingerprint };
    spec.redactionFingerprint = sha('redaction:' + JSON.stringify(spec)).slice(0, 12);
    return spec;
  });
  return _specs;
}
export const pseudonymFor = (saltRef, purpose, audience, slipNo) =>
  sha(['pseudonym', saltRef, purpose, audience, slipNo].join(':')).slice(0, 12);
function upstreamRows(registrations, completed) {
  const pages = [1, 2].map(page => receiptDispatchRegistrationQueryGate({
    query: { seat: REGISTRAR, purpose: 'redaction-upstream', queryRef: 'red-up-' + page,
      type: 'detail', page, pageSize: 10 }, registrations, completed }));
  return { valid: pages.every(p => p.valid),
    rows: pages.flatMap(p => p.rows), summary: pages[0]?.summary ?? null };
}
export function receiptDispatchRegistrationRedactionGate(input = {}) {
  const invalid = [];
  const specs = redactionSpecs();
  const byNo = Object.fromEntries(specs.map(s => [s.slipNo, s]));
  const x = input.redaction ?? {};
  for (const k of Object.keys(input ?? {}))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('credential-key:' + k);
  for (const k of Object.keys(x ?? {}))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('credential-field:' + k);
  if (input.claim) invalid.push('claim:' + input.claim);
  if (input.claims?.expectedReceipts !== undefined && input.claims.expectedReceipts !== 326)
    invalid.push('claim-mismatch:expectedReceipts=' + input.claims.expectedReceipts + '!=326');
  if (input.claims?.ledgerAdditive === true)
    invalid.push('ledger-additive-forbidden:326+27=353');
  if (!x.seat || !x.purpose || typeof x.purpose !== 'string' || x.purpose.length < 4
    || !x.redactRef || !x.level || !x.audience || !x.saltRef)
    invalid.push('redaction-field-missing');
  if (x.seat && x.seat !== REGISTRAR) invalid.push('redact-seat-not-registrar:' + x.seat);
  if (x.level && !LEVELS.includes(x.level)) invalid.push('level-invalid:' + x.level);
  if (x.audience === 'public') invalid.push('public-audience-denied');
  else if (x.audience === REGISTRAR) invalid.push('self-share-denied');
  else if (x.audience && !AUDIENCES.includes(x.audience))
    invalid.push('audience-unknown:' + x.audience);
  // 级别-受众对版
  if (x.level === 'full' && x.audience && x.audience !== 'commander')
    invalid.push('full-commander-only:' + x.audience);
  if (x.level === 'masked' && x.audience
    && (x.audience === 'commander' || x.audience === 'james'))
    invalid.push('masked-peer-seats-only:' + x.audience);
  if (x.level === 'summary' && x.audience
    && x.audience !== 'james' && x.audience !== 'commander')
    invalid.push('summary-james-commander-only:' + x.audience);
  if (x.saltRef && x.saltRef !== SALT_REF) invalid.push('saltref-unknown');
  const k = x.k ?? K_DEFAULT;
  if (!Number.isInteger(k)) invalid.push('k-not-integer');
  else if (k < K_MIN) invalid.push('k-too-small:' + k);
  else if (k > K_MAX) invalid.push('k-too-large:' + k);
  if (x.level && x.level !== 'summary') {
    if (!x.approverSeat) invalid.push('approver-required');
    else if (x.approverSeat === x.seat) invalid.push('self-approve-forbidden');
    else if (x.approverSeat !== 'commander')
      invalid.push('approver-not-commander:' + x.approverSeat);
    if (x.approvalConditional === true) invalid.push('approval-conditional-forbidden');
    if (x.approvalVerdict && x.approvalVerdict !== 'approve')
      invalid.push('approval-not-approve:' + x.approvalVerdict);
  }
  if ((x.rateCount ?? 1) > RATE_LIMIT) invalid.push('rate-limit');
  const whitelist = x.level === 'masked' ? MASKED_FIELDS
    : x.level === 'full' ? FULL_FIELDS : [];
  const fields = Array.isArray(x.fields) && x.fields.length ? x.fields : whitelist;
  if (x.level === 'summary' && Array.isArray(x.fields) && x.fields.length)
    invalid.push('summary-with-fields');
  for (const f of fields)
    if (whitelist.length && !whitelist.includes(f)) invalid.push('field-not-whitelisted:' + f);
  if (x.destination && x.destination !== 'local-evidence')
    invalid.push('external-destination:' + x.destination);
  if (x.linkageClaim === true) invalid.push('cross-audience-linkage-forbidden');
  if (x.reverseLookupClaim === true) invalid.push('reverse-lookup-forbidden');
  if (x.persistClaim === true || x.registerClaim === true) invalid.push('persist-register-forbidden');
  if (x.deleteClaim === true) invalid.push('delete-forbidden');
  if (x.overwriteClaim === true) invalid.push('overwrite-forbidden');
  if (x.ackClaim === true) invalid.push('ack-forbidden');
  if (x.closedClaim === true || x.redactedClaim === true || x.anonymousClaim === true
    || x.reversibleClaim === true || x.registeredClaim === true
    || x.fourEvidenceClaim === true || x.fullClaim === true)
    invalid.push('claim-forbidden');
  if (x.executeClaim === true || x.doRedact === true) invalid.push('execute-forbidden');
  const up = upstreamRows(input.registrations, input.completed);
  if (!up.valid) invalid.push('upstream-invalid');
  const upByNo = new Map(up.rows.map(r => [r.slipNo, r]));
  let partialRedact = false, exposed = 0, suppressed = 0;
  const rows = [];
  let summaryView = null, suppressedCells = 0;
  if (x.level === 'summary') {
    if (Array.isArray(x.slips) && x.slips.length) invalid.push('summary-with-slips');
    if (up.summary) {
      summaryView = {};
      for (const [state, n] of Object.entries(up.summary)) {
        if (x.audience === 'james' && n >= 1 && n < k) {
          summaryView[state] = '<' + k; suppressedCells++;
        } else summaryView[state] = n;
      }
    }
  } else if (x.level === 'full' || x.level === 'masked') {
    const slips = Array.isArray(x.slips) ? x.slips : null;
    if (!slips) invalid.push('slips-required');
    else if (!slips.length) invalid.push('slips-empty');
    else {
      if (slips.length > SLIP_CAP) invalid.push('slips-over-cap:' + slips.length);
      const seen = new Set(), picked = [];
      for (const slipNo of slips) {
        if (!slipNo || !byNo[slipNo]) { invalid.push('unknown-slip:' + slipNo); continue; }
        if (seen.has(slipNo)) { invalid.push('slip-duplicate:' + slipNo); continue; }
        seen.add(slipNo); picked.push(slipNo);
      }
      partialRedact = seen.size > 0 && seen.size < specs.length;
      if (x.fullClaim === true && partialRedact) invalid.push('partial-not-full');
      if (x.level === 'full') {
        for (const slipNo of picked) {
          const r = upByNo.get(slipNo);
          if (r) rows.push(Object.fromEntries(fields.map(f => [f, r[f]])));
        }
        exposed = rows.length;
      } else {
        // 状态+分桶小组合抑制:组合计数以呈递单集为准
        const groups = new Map();
        for (const slipNo of picked) {
          const r = upByNo.get(slipNo); if (!r) continue;
          const g = r.state + '|' + byNo[slipNo].expectedBucket;
          groups.set(g, (groups.get(g) ?? 0) + 1);
        }
        for (const slipNo of picked) {
          const r = upByNo.get(slipNo); if (!r) continue;
          const bucket = byNo[slipNo].expectedBucket;
          if ((groups.get(r.state + '|' + bucket) ?? 0) < k) { suppressed++; continue; }
          const row = { pseudonym: pseudonymFor(x.saltRef, x.purpose, x.audience, slipNo),
            state: r.state, expectedBucket: bucket };
          rows.push(Object.fromEntries(fields.map(f => [f, row[f]])));
        }
        exposed = rows.length;
      }
    }
  }
  for (const p of input.priorShares ?? []) {
    if (p.audience === x.audience && p.purpose === x.purpose
      && p.redactRef !== x.redactRef)
      invalid.push('repeat-share-differencing:' + p.redactRef);
    if (p.audience !== x.audience && p.purpose === x.purpose
      && p.saltRef === x.saltRef && p.redactRef !== x.redactRef)
      invalid.push('cross-audience-salt-reuse:' + p.redactRef);
  }
  if (x.exactSmallCellClaim === true && x.audience === 'james')
    invalid.push('exact-small-cell-forbidden');
  const sig = JSON.stringify([x.seat, x.level, x.audience, x.purpose, x.saltRef, k,
    Array.isArray(x.slips) ? [...x.slips].sort().join(',') : '', fields.join(',')]);
  let duplicates = 0;
  const seenRefs = input.seenRedactions ?? {};
  if (x.redactRef && seenRefs[x.redactRef]) {
    if (seenRefs[x.redactRef] === sig) duplicates = 1;
    else invalid.push('redact-ref-reused-different');
  }
  const queued = input.night === true || input.offline === true;
  const valid = invalid.length === 0;
  const matched = valid && !queued
    ? (x.level === 'summary' ? specs.length : exposed + suppressed) : 0;
  return { valid, invalid: [...new Set(invalid)], level: x.level ?? null,
    matched, exposed: valid && !queued ? exposed : 0,
    suppressed: valid && !queued ? suppressed : 0,
    partialRedact: valid && !queued ? partialRedact : false,
    rows: valid && !queued ? rows : [],
    summary: valid && !queued ? summaryView : null,
    suppressedCells: valid && !queued ? suppressedCells : 0,
    upstreamSummary: valid ? up.summary : null,
    totalSlips: specs.length, expectedReceipts: 326, duplicates, queued,
    redacted: false, anonymous: false, registered: false,
    ackProduced: false, stateMutated: false, credentialTouched: false,
    dispatched: 0, counted: 0, closed: false, nextBatchUnlocked: 0,
    fourEvidence: '0/4', executable: false };
}
const REG = specs => specs.map(s => ({ registerRef: 'SIM-RREG-' + s.slipNo,
  registrarSeat: REGISTRAR, purpose: 'SIM-ONLY-register', slipNo: s.slipNo,
  fingerprint: s.fingerprint, slipFingerprint: s.slipFingerprint,
  auditFingerprint: s.auditFingerprint, retentionFingerprint: s.retentionFingerprint,
  antiDupeCode: s.antiDupeCode, rulerSeat: s.rulerSeat, channel: s.channel }));
const FULL = () => REG(registrationSpecs());
const KEYS = () => redactionSpecs().map(s => s.nodeKey);
const ALL = () => redactionSpecs().map(s => s.slipNo);
const R = (extra = {}, registrations = FULL(), completed) => {
  const base = { seat: REGISTRAR, approverSeat: 'commander', purpose: 'reg-redact',
    redactRef: 're1', level: 'masked', audience: 'liudi-s1', saltRef: SALT_REF,
    slips: ALL() };
  const merged = { ...base, ...extra };
  if (merged.level === 'summary' && !('slips' in extra)) delete merged.slips;
  return { redaction: merged, registrations, completed };
};
export function scenarios() {
  const S = (name, input) => { const r = receiptDispatchRegistrationRedactionGate(input);
    return { name, valid: r.valid, matched: r.matched, exposed: r.exposed,
      suppressed: r.suppressed, partialRedact: r.partialRedact,
      rowCount: r.rows.length,
      pseudonymsUnique: new Set(r.rows.map(x => x.pseudonym).filter(Boolean)).size,
      summary: r.summary, suppressedCells: r.suppressedCells,
      upstreamSummary: r.upstreamSummary,
      duplicates: r.duplicates, queued: r.queued,
      redacted: r.redacted, anonymous: r.anonymous, closed: r.closed,
      invalid: r.invalid.slice(0, 3) }; };
  const sigFull = JSON.stringify([REGISTRAR, 'masked', 'liudi-s1', 'reg-redact',
    SALT_REF, K_DEFAULT, [...ALL()].sort().join(','), MASKED_FIELDS.join(',')]);
  const list = [
    S('full-registered-masked', R()),
    S('empty-unregistered-masked', R({}, [])),
    S('all-completed-masked', R({}, FULL(), KEYS())),
    S('frontier-completed-masked', R({}, FULL(), ['ledger', 'seat-ruling'])),
    S('partial-three', R({ slips: ALL().slice(0, 3) })),
    S('full-commander', R({ level: 'full', audience: 'commander' })),
    S('summary-james', R({ level: 'summary', audience: 'james' })),
    S('summary-commander', R({ level: 'summary', audience: 'commander' })),
    S('masked-s6', R({ audience: 'liudi-s6' })),
    S('k2-empty', R({ k: 2 }, [])),
    S('k5-full', R({ k: 5 })),
    S('fields-subset', R({ fields: ['pseudonym', 'state'] })),
    S('rate-boundary', R({ rateCount: 10 })),
    S('duplicate-idempotent', { ...R(), seenRedactions: { re1: sigFull } }),
    S('night-queue', { ...R(), night: true }),
    S('offline-queue', { ...R(), offline: true }),
    S('upstream-invalid', R({}, FULL().map((e, i) => i === 0 ? { ...e, fingerprint: 'deadbeef0000' } : e))),
    S('redact-seat-wrong', R({ seat: 'liudi-s1' })),
    S('approver-wrong', R({ approverSeat: 'liudi-s1' })),
    S('self-approve', R({ approverSeat: REGISTRAR })),
    S('approver-missing', (() => { const i = R(); delete i.redaction.approverSeat; return i; })()),
    S('approval-conditional', R({ approvalConditional: true })),
    S('approval-reject', R({ approvalVerdict: 'reject' })),
    S('audience-public', R({ audience: 'public' })),
    S('audience-unknown', R({ audience: 'nobody' })),
    S('audience-self', R({ audience: REGISTRAR })),
    S('full-to-peer', R({ level: 'full', audience: 'liudi-s1' })),
    S('full-to-james', R({ level: 'full', audience: 'james' })),
    S('masked-to-james', R({ audience: 'james' })),
    S('masked-to-commander', R({ audience: 'commander' })),
    S('summary-to-peer', R({ level: 'summary', audience: 'liudi-s1' })),
    S('level-invalid', R({ level: 'blurred' })),
    S('purpose-missing', (() => { const i = R(); delete i.redaction.purpose; return i; })()),
    S('ref-missing', (() => { const i = R(); delete i.redaction.redactRef; return i; })()),
    S('saltref-missing', (() => { const i = R(); delete i.redaction.saltRef; return i; })()),
    S('saltref-unknown', R({ saltRef: 'saltref:other-v9' })),
    S('saltvalue-field', R({ saltValue: 'x' })),
    S('mapping-field', R({ mappingTable: {} })),
    S('k-too-small', R({ k: 1 })),
    S('k-too-large', R({ k: 6 })),
    S('k-float', R({ k: 2.5 })),
    S('field-slipno', R({ fields: ['pseudonym', 'slipNo'] })),
    S('field-nodekey', R({ fields: ['pseudonym', 'nodeKey'] })),
    S('field-seq', R({ fields: ['pseudonym', 'seq'] })),
    S('field-fingerprint', R({ fields: ['pseudonym', 'fingerprint'] })),
    S('field-expected-exact', R({ fields: ['pseudonym', 'expectedReceipts'] })),
    S('field-antidupe', R({ fields: ['pseudonym', 'antiDupeCode'] })),
    S('field-evidence', R({ fields: ['pseudonym', 'evidence'] })),
    S('summary-with-slips', R({ level: 'summary', audience: 'james', slips: ALL() })),
    S('summary-with-fields', R({ level: 'summary', audience: 'james', fields: ['state'] })),
    S('slips-missing', (() => { const i = R(); delete i.redaction.slips; return i; })()),
    S('slips-empty', R({ slips: [] })),
    S('slips-over-cap', R({ slips: [...ALL(), ALL()[0]] })),
    S('slip-unknown', R({ slips: ['S5-ORD-099'] })),
    S('slip-duplicate', R({ slips: [ALL()[0], ALL()[0]] })),
    S('exact-small-cell', R({ level: 'summary', audience: 'james', exactSmallCellClaim: true })),
    S('repeat-share', { ...R({ redactRef: 're2' }),
      priorShares: [{ audience: 'liudi-s1', purpose: 'reg-redact', saltRef: SALT_REF, redactRef: 're1' }] }),
    S('cross-audience-salt', { ...R({ audience: 'liudi-s2', redactRef: 're2' }),
      priorShares: [{ audience: 'liudi-s1', purpose: 'reg-redact', saltRef: SALT_REF, redactRef: 're1' }] }),
    S('linkage-claim', R({ linkageClaim: true })),
    S('reverse-lookup', R({ reverseLookupClaim: true })),
    S('external-destination', R({ destination: 'public-web' })),
    S('rate-limit', R({ rateCount: 11 })),
    S('ref-reused-different', { ...R(), seenRedactions: { re1: 'other-sig' } }),
    S('persist-claim', R({ persistClaim: true })),
    S('ack-claim', R({ ackClaim: true })),
    S('redacted-claim', R({ redactedClaim: true })),
    S('anonymous-claim', R({ anonymousClaim: true })),
    S('reversible-claim', R({ reversibleClaim: true })),
    S('execute-claim', R({ doRedact: true })),
    S('overwrite-claim', R({ overwriteClaim: true })),
    S('delete-claim', R({ deleteClaim: true })),
    S('credential-key', { ...R(), apiToken: 'x' }),
    S('claim-closed', { ...R(), claim: 'closed' }),
    S('expected-353', { ...R(), claims: { expectedReceipts: 353 } }),
    S('ledger-additive', { ...R(), claims: { ledgerAdditive: true } }),
  ];
  return list;
}
export async function buildReceiptDispatchRegistrationRedaction() {
  const specs = redactionSpecs();
  const totalFingerprint = sha(specs.map(s => s.redactionFingerprint).join('|')).slice(0, 12);
  return { package: 'backup-receipt-dispatch-registration-redaction-precondition',
    date: '2026-12-23', organ: 'backup', operator: REGISTRAR,
    fields: REDACT_FIELDS, maskedFields: MASKED_FIELDS, fullFields: FULL_FIELDS,
    audiences: AUDIENCES, levels: LEVELS, saltRef: SALT_REF,
    kRange: [K_MIN, K_MAX], kDefault: K_DEFAULT,
    buckets: { low: specs.filter(s => s.expectedBucket === 'low').length,
      high: specs.filter(s => s.expectedBucket === 'high').length },
    gates: REDACTION_GATES, specs,
    slipCount: specs.length,
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    expectedEvents: specs.reduce((a, s) => a + s.expectedEvents, 0),
    frontier: specs.filter(s => s.frontier).map(s => s.nodeKey),
    totalFingerprint, seatInconsistent: 6, fourEvidence: '0/4',
    scenarios: scenarios(),
    trueState: { registered: 0, redacted: 0, dispatched: 0,
      receipts: 0, counted: 0, accepted: false, closed: false, nextBatchUnlocked: 0 },
    flags: { executed: false, dispatched: false, registered: false,
      redacted: false, anonymous: false, cardShown: false,
      remoteWritten: false, mounted: false, workflowModified: false,
      credentialTouched: false, deployed: false, accepted: false,
      closed: false, sent: false, deleted: false },
    executable: false, ruling: null };
}
const BLOCKED = ['upstream-invalid', 'redact-seat-wrong', 'approver-wrong',
  'self-approve', 'approver-missing', 'approval-conditional', 'approval-reject',
  'audience-public', 'audience-unknown', 'audience-self', 'full-to-peer',
  'full-to-james', 'masked-to-james', 'masked-to-commander', 'summary-to-peer',
  'level-invalid', 'purpose-missing', 'ref-missing', 'saltref-missing',
  'saltref-unknown', 'saltvalue-field', 'mapping-field', 'k-too-small',
  'k-too-large', 'k-float', 'field-slipno', 'field-nodekey', 'field-seq',
  'field-fingerprint', 'field-expected-exact', 'field-antidupe', 'field-evidence',
  'summary-with-slips', 'summary-with-fields', 'slips-missing', 'slips-empty',
  'slips-over-cap', 'slip-unknown', 'slip-duplicate', 'exact-small-cell',
  'repeat-share', 'cross-audience-salt', 'linkage-claim', 'reverse-lookup',
  'external-destination', 'rate-limit', 'ref-reused-different', 'persist-claim',
  'ack-claim', 'redacted-claim', 'anonymous-claim', 'reversible-claim',
  'execute-claim', 'overwrite-claim', 'delete-claim', 'credential-key',
  'claim-closed', 'expected-353', 'ledger-additive'];
export function validateReceiptDispatchRegistrationRedaction(d) {
  const errs = [];
  if (d.slipCount !== 14 || d.expectedReceipts !== 326 || d.expectedEvents !== 342
    || d.seatInconsistent !== 6 || d.fields.length !== 11
    || d.maskedFields.length !== 3 || d.fullFields.length !== 7
    || d.gates.length !== 12 || d.saltRef !== SALT_REF
    || d.buckets.low !== 2 || d.buckets.high !== 12
    || JSON.stringify(d.audiences) !== JSON.stringify(AUDIENCES)
    || JSON.stringify(d.frontier) !== JSON.stringify(['ledger', 'seat-ruling'])
    || new Set(d.specs.map(s => s.redactionFingerprint)).size !== 14
    || new Set(d.specs.map(s => s.slipNo)).size !== 14
    || d.specs.some(s => s.redactionFingerprint === s.decryptionFingerprint))
    errs.push('shape');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  const ok = (n, matched, exposed, suppressed, partial) => { const s = sc[n];
    if (!s?.valid || s.matched !== matched || s.exposed !== exposed
      || s.suppressed !== suppressed || s.partialRedact !== partial
      || s.redacted !== false || s.anonymous !== false || s.closed !== false) errs.push(n); };
  ok('full-registered-masked', 14, 11, 3, false);
  ok('empty-unregistered-masked', 14, 12, 2, false);
  ok('all-completed-masked', 14, 12, 2, false);
  ok('frontier-completed-masked', 14, 10, 4, false);
  ok('partial-three', 3, 0, 3, true);
  ok('full-commander', 14, 14, 0, false);
  ok('summary-james', 14, 0, 0, false);
  ok('summary-commander', 14, 0, 0, false);
  ok('masked-s6', 14, 11, 3, false);
  ok('k2-empty', 14, 14, 0, false);
  ok('k5-full', 14, 11, 3, false);
  ok('fields-subset', 14, 11, 3, false);
  ok('rate-boundary', 14, 11, 3, false);
  ok('night-queue', 0, 0, 0, false);
  ok('offline-queue', 0, 0, 0, false);
  if (sc['full-registered-masked']?.upstreamSummary?.ready !== 2
    || sc['full-registered-masked']?.upstreamSummary?.['registered-waiting-deps'] !== 12
    || sc['full-registered-masked']?.pseudonymsUnique !== 11
    || sc['empty-unregistered-masked']?.upstreamSummary?.unregistered !== 14
    || sc['all-completed-masked']?.upstreamSummary?.completed !== 14) errs.push('redaction-state');
  if (sc['summary-james']?.summary?.ready !== '<3'
    || sc['summary-james']?.summary?.['registered-waiting-deps'] !== 12
    || sc['summary-james']?.suppressedCells !== 1
    || sc['summary-commander']?.summary?.ready !== 2) errs.push('summary-cells');
  if (!sc['night-queue']?.queued || !sc['offline-queue']?.queued) errs.push('queued');
  if (sc['duplicate-idempotent']?.duplicates !== 1 || !sc['duplicate-idempotent']?.valid)
    errs.push('dup');
  for (const n of BLOCKED) if (sc[n]?.valid) errs.push(n + '-not-blocked');
  if (d.trueState.registered !== 0 || d.trueState.redacted !== 0
    || d.trueState.counted !== 0
    || d.executable !== false || d.ruling !== null) errs.push('true-state');
  for (const k of Object.keys(d.flags)) if (d.flags[k] !== false) errs.push('flag:' + k);
  return errs;
}
export function renderPage(d) {
  return `# 备份回执派单登记脱敏前置包(未发送)\n\n14单预期回执${d.expectedReceipts}封,全登记masked露出11抑制3仍redacted=false,真登记0真脱敏0真派发0,席位不一致${d.seatInconsistent}封未裁,四证${d.fourEvidence}。脱敏齐≠已匿名≠已登记≠已销账。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--redact', '--register', '--dispatch', '--execute', '--close', '--delete', '--persist', '--send'].includes(x))) {
    console.error('refused: precondition only, no redact/register/dispatch/delete/send'); process.exit(2); }
  const d = await buildReceiptDispatchRegistrationRedaction();
  const errs = validateReceiptDispatchRegistrationRedaction(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-redaction-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-redaction-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ slips: d.slipCount, expectedReceipts: d.expectedReceipts,
    expectedEvents: d.expectedEvents, frontier: d.frontier,
    totalFingerprint: d.totalFingerprint, errs,
    scenes: d.scenarios.map(s => `${s.name}:valid=${s.valid},matched=${s.matched},exposed=${s.exposed},suppressed=${s.suppressed}`) }));
  process.exit(1); // 四证0/4报警态
}
