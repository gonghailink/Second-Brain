// 接口卡五栏：归件=器官backup｜功能=备份回执派单登记水印前置包(回执链14单登记水印面:逐行标记绑定受众+用途+行身份使泄漏副本可溯源候选/汇总视图标记落点/标记载荷白名单防防重码letterRef证据盐值混入/同受众同用途重复发新标记挡/副本呈递剥离伪造混他受众标记逐名检出/标记对版不宣称泄漏源已证实或防泄漏/去水印伪造水印挡/缺单部分水印/限速/幂等/夜里离线/ack宣称,只读本地)｜输入=真调用receiptDispatchRegistrationRedactionGate取视图行(full/masked/summary)+redactionSpecs指纹基底,不持有盐值｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不真登记、不真加水印、不外发、不删除、不碰凭证、不弹卡。
// 真缺口:登记查询只判逐查返回、导出只判整批出包、脱敏只判谁看哪级与假名不可串联、加密解密只判信封面,其余登记面各判本面——14单登记水印面此前无一处实算(逐行标记绑定/汇总标记/重复发挡/剥离伪造混受众检出无实算);同名件施工前文件0、开关账「备份回执派单登记水印」命中0。本包真调用上游脱敏闸取视图行,不复制脱敏/查询/登记判定、不改上游本体、不持有盐值。
// 诚实口径:水印齐≠已加水印≠防泄漏≠已登记≠已派发≠已计入≠已销账≠下批解锁≠四证齐(仍0/4);标记只是溯源候选信号,剥离可检出但不防泄漏,检出不等于泄漏源已证实;executable恒false;席位不一致6封待指挥官裁不擅自合并;预期326封不与台账27封混计(353整拒)。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { redactionSpecs, receiptDispatchRegistrationRedactionGate, SALT_REF, AUDIENCES, LEVELS }
  from './backup-receipt-dispatch-registration-redaction-precondition-2026-12-23-core.mjs';
import { registrationSpecs }
  from './backup-receipt-dispatch-registration-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential', 'privatekey', 'keyvalue', 'saltvalue', 'saltmaterial', 'mappingtable', 'markkey'];
export const REGISTRAR = 'liudi-s5';
export { SALT_REF, AUDIENCES, LEVELS };
export const MODES = ['embed', 'verify'];
export const SLIP_CAP = 14, RATE_LIMIT = 10;
export const WATERMARK_FIELDS = ['seq', 'slipNo', 'nodeKey', 'deps', 'frontier',
  'expectedReceipts', 'expectedEvents', 'expectedBucket', 'queryFingerprint',
  'redactionFingerprint', 'watermarkFingerprint'];
export const MARK_FIELDS = ['mark', 'recipient', 'purpose', 'level'];
export const WATERMARK_GATES = [
  '水印席分级:水印只认liudi-s5/批准只认指挥官自批挡,受众指挥官/James/其余五席,公开未知本席自发挡',
  '级别受众承脱敏闸:full只指挥官/masked只其余五席/James只summary,summary给五席挡',
  '用途+watermarkRef+saltRef名必填只记名,盐值/标记钥/映射表整拒,不持有盐值',
  '逐行标记按saltRef+用途+受众+级别+行身份派生,换受众换用途换salt标记全异',
  '同受众同用途同salt重复发新标记挡,防差分去标记',
  '标记载荷白名单4字段mark/recipient/purpose/level,不带防重码/letterRef/证据',
  '汇总无行只出单个汇总标记绑定汇总格且随受众异,汇总不带单',
  '验标记逐名检出剥离/伪造/混他受众,只给溯源候选attributionProven恒false',
  '缺单标partialWatermark部分水印不冒充全量,未知单重复单整拒,单次14限速10提案',
  '不宣称已加水印/防泄漏/溯源已证实,标记只是溯源候选信号剥离可检出不防泄漏',
  '重复幂等watermarkRef异参复用覆盖挡,同参重复只记dup',
  '夜里离线挂队不加标记,只前置不改状态不产生ack不外发不覆盖不删原件'];
let _specs = null;
export function watermarkSpecs() { if (_specs) return _specs;
  _specs = redactionSpecs().map(s => {
    const spec = { seq: s.seq, slipNo: s.slipNo, nodeKey: s.nodeKey, deps: s.deps,
      frontier: s.frontier, expectedReceipts: s.expectedReceipts,
      expectedEvents: s.expectedEvents, expectedBucket: s.expectedBucket,
      queryFingerprint: s.queryFingerprint,
      redactionFingerprint: s.redactionFingerprint };
    spec.watermarkFingerprint = sha('watermark:' + JSON.stringify(spec)).slice(0, 12);
    return spec;
  });
  return _specs;
}
export const markFor = (saltRef, purpose, audience, level, identity) =>
  sha(['watermark', saltRef, purpose, audience, level, identity].join(':')).slice(0, 12);
const identityOf = (level, row) => level === 'full' ? row.slipNo : row.pseudonym;
export function receiptDispatchRegistrationWatermarkGate(input = {}) {
  const invalid = [];
  const specs = watermarkSpecs();
  const byNo = Object.fromEntries(specs.map(s => [s.slipNo, s]));
  const x = input.watermark ?? {};
  for (const k of Object.keys(input ?? {}))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('credential-key:' + k);
  for (const k of Object.keys(x ?? {}))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('credential-field:' + k);
  if (input.claim) invalid.push('claim:' + input.claim);
  if (input.claims?.expectedReceipts !== undefined && input.claims.expectedReceipts !== 326)
    invalid.push('claim-mismatch:expectedReceipts=' + input.claims.expectedReceipts + '!=326');
  if (input.claims?.ledgerAdditive === true)
    invalid.push('ledger-additive-forbidden:326+27=353');
  const mode = x.mode ?? 'embed';
  if (!x.seat || !x.purpose || typeof x.purpose !== 'string' || x.purpose.length < 4
    || !x.watermarkRef || !x.level || !x.audience || !x.saltRef)
    invalid.push('watermark-field-missing');
  if (!MODES.includes(mode)) invalid.push('mode-invalid:' + mode);
  if (x.seat && x.seat !== REGISTRAR) invalid.push('watermark-seat-not-registrar:' + x.seat);
  if (x.level && !LEVELS.includes(x.level)) invalid.push('level-invalid:' + x.level);
  if (x.audience === 'public') invalid.push('public-audience-denied');
  else if (x.audience === REGISTRAR) invalid.push('self-share-denied');
  else if (x.audience && !AUDIENCES.includes(x.audience))
    invalid.push('audience-unknown:' + x.audience);
  if (x.level === 'full' && x.audience && x.audience !== 'commander')
    invalid.push('full-commander-only:' + x.audience);
  if (x.level === 'masked' && x.audience
    && (x.audience === 'commander' || x.audience === 'james'))
    invalid.push('masked-peer-seats-only:' + x.audience);
  if (x.level === 'summary' && x.audience
    && x.audience !== 'james' && x.audience !== 'commander')
    invalid.push('summary-james-commander-only:' + x.audience);
  if (x.saltRef && x.saltRef !== SALT_REF) invalid.push('saltref-unknown');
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
  const markFields = Array.isArray(x.markFields) && x.markFields.length ? x.markFields : MARK_FIELDS;
  for (const f of markFields)
    if (!MARK_FIELDS.includes(f)) invalid.push('mark-field-not-whitelisted:' + f);
  if (x.destination && x.destination !== 'local-evidence')
    invalid.push('external-destination:' + x.destination);
  if (x.removeWatermarkClaim === true) invalid.push('remove-watermark-forbidden');
  if (x.forgeClaim === true) invalid.push('forge-forbidden');
  if (x.persistClaim === true || x.registerClaim === true) invalid.push('persist-register-forbidden');
  if (x.deleteClaim === true) invalid.push('delete-forbidden');
  if (x.overwriteClaim === true) invalid.push('overwrite-forbidden');
  if (x.ackClaim === true) invalid.push('ack-forbidden');
  if (x.closedClaim === true || x.watermarkedClaim === true || x.leakProofClaim === true
    || x.attributionProvenClaim === true || x.registeredClaim === true
    || x.fourEvidenceClaim === true || x.fullClaim === true)
    invalid.push('claim-forbidden');
  if (x.executeClaim === true || x.doWatermark === true) invalid.push('execute-forbidden');
  // 上游脱敏视图真调用
  const redaction = { seat: REGISTRAR, approverSeat: 'commander',
    purpose: x.purpose, redactRef: 'wm-up-' + (x.watermarkRef ?? 'x'),
    level: x.level, audience: x.audience, saltRef: x.saltRef };
  if (x.level !== 'summary') redaction.slips = x.slips;
  const up = receiptDispatchRegistrationRedactionGate(
    { redaction, registrations: input.registrations, completed: input.completed });
  if (!up.valid) invalid.push('upstream-invalid:' + up.invalid.slice(0, 2).join(','));
  let partialWatermark = false;
  if (x.level !== 'summary' && Array.isArray(x.slips))
    partialWatermark = x.slips.length > 0 && x.slips.length < specs.length;
  if (x.fullClaim === true && partialWatermark) invalid.push('partial-not-full');
  if (x.level === 'summary' && Array.isArray(x.slips) && x.slips.length)
    invalid.push('summary-with-slips');
  const queued = input.night === true || input.offline === true;
  // 标记派生
  const viewRows = up.valid ? up.rows : [];
  const markedRows = viewRows.map(row => {
    const identity = identityOf(x.level, row);
    return { ...row, identity,
      mark: markFor(x.saltRef, x.purpose, x.audience, x.level, identity),
      recipient: x.audience, purpose: x.purpose, level: x.level };
  });
  const summaryMark = x.level === 'summary' && up.valid
    ? markFor(x.saltRef, x.purpose, x.audience, x.level,
        'summary:' + JSON.stringify(up.summary)) : null;
  // 验标记
  let verify = null;
  if (mode === 'verify') {
    const presented = x.presentedMarks;
    if (!Array.isArray(presented) || !presented.length) invalid.push('presented-marks-required');
    else {
      const expected = new Map();
      if (x.level === 'summary') expected.set('summary', summaryMark);
      else for (const r of markedRows) expected.set(r.identity, r.mark);
      let exact = 0, stripped = 0, forged = 0, mixed = 0;
      const seenId = new Set();
      for (const p of presented) {
        if (!p || !expected.has(p.identity)) { invalid.push('presented-unknown-identity'); continue; }
        if (seenId.has(p.identity)) { invalid.push('presented-duplicate-identity'); continue; }
        seenId.add(p.identity);
        if (!p.mark) { stripped++; continue; }
        if (p.mark === expected.get(p.identity)) { exact++; continue; }
        const other = AUDIENCES.filter(a => a !== x.audience).some(a =>
          p.mark === markFor(x.saltRef, x.purpose, a, x.level,
            p.identity === 'summary'
              ? 'summary:' + JSON.stringify(up.summary) : p.identity));
        if (other) { mixed++; stripped++; } else forged++;
      }
      verify = { exact, stripped, forged, mixed,
        attributionCandidate: exact > 0 ? x.audience : null,
        attributionProven: false };
    }
  }
  for (const p of input.priorEmbeds ?? []) {
    if (p.audience === x.audience && p.purpose === x.purpose
      && p.saltRef === x.saltRef && p.watermarkRef !== x.watermarkRef)
      invalid.push('repeat-embed:' + p.watermarkRef);
  }
  const sig = JSON.stringify([x.seat, mode, x.level, x.audience, x.purpose, x.saltRef,
    Array.isArray(x.slips) ? [...x.slips].sort().join(',') : '', markFields.join(',')]);
  let duplicates = 0;
  const seenRefs = input.seenWatermarks ?? {};
  if (x.watermarkRef && seenRefs[x.watermarkRef]) {
    if (seenRefs[x.watermarkRef] === sig) duplicates = 1;
    else invalid.push('watermark-ref-reused-different');
  }
  const valid = invalid.length === 0;
  const active = valid && !queued;
  return { valid, invalid: [...new Set(invalid)], mode, level: x.level ?? null,
    matched: active ? markedRows.length : 0,
    exposed: active ? up.exposed : 0,
    suppressed: active ? up.suppressed : 0,
    partialWatermark: active ? partialWatermark : false,
    rows: active ? markedRows : [],
    summary: active ? up.summary : null,
    summaryMark: active ? summaryMark : null,
    verify: active ? verify : null,
    upstreamSummary: valid ? up.upstreamSummary : null,
    totalSlips: specs.length, expectedReceipts: 326, duplicates, queued,
    watermarked: false, leakProof: false, attributionProven: false,
    registered: false, ackProduced: false, stateMutated: false,
    credentialTouched: false, dispatched: 0, counted: 0, closed: false,
    nextBatchUnlocked: 0, fourEvidence: '0/4', executable: false };
}
const REG = specs => specs.map(s => ({ registerRef: 'SIM-RREG-' + s.slipNo,
  registrarSeat: REGISTRAR, purpose: 'SIM-ONLY-register', slipNo: s.slipNo,
  fingerprint: s.fingerprint, slipFingerprint: s.slipFingerprint,
  auditFingerprint: s.auditFingerprint, retentionFingerprint: s.retentionFingerprint,
  antiDupeCode: s.antiDupeCode, rulerSeat: s.rulerSeat, channel: s.channel }));
const FULL = () => REG(registrationSpecs());
const KEYS = () => watermarkSpecs().map(s => s.nodeKey);
const ALL = () => watermarkSpecs().map(s => s.slipNo);
const W = (extra = {}, registrations = FULL(), completed) => {
  const base = { seat: REGISTRAR, approverSeat: 'commander', purpose: 'reg-watermark',
    watermarkRef: 'wm1', level: 'masked', audience: 'liudi-s1', saltRef: SALT_REF,
    slips: ALL() };
  const merged = { ...base, ...extra };
  if (merged.level === 'summary' && !('slips' in extra)) delete merged.slips;
  return { watermark: merged, registrations, completed };
};
const embedRows = (extra = {}, registrations = FULL(), completed) =>
  receiptDispatchRegistrationWatermarkGate(W(extra, registrations, completed)).rows;
const presentedOf = rows => rows.map(r => ({ identity: r.identity, mark: r.mark }));
export function scenarios() {
  const S = (name, input) => { const r = receiptDispatchRegistrationWatermarkGate(input);
    return { name, valid: r.valid, matched: r.matched, exposed: r.exposed,
      suppressed: r.suppressed, partialWatermark: r.partialWatermark,
      rowCount: r.rows.length,
      marksUnique: new Set(r.rows.map(x => x.mark)).size,
      summary: r.summary, summaryMark: r.summaryMark,
      verify: r.verify, upstreamSummary: r.upstreamSummary,
      duplicates: r.duplicates, queued: r.queued,
      watermarked: r.watermarked, leakProof: r.leakProof, closed: r.closed,
      invalid: r.invalid.slice(0, 3) }; };
  const sigFull = JSON.stringify([REGISTRAR, 'embed', 'masked', 'liudi-s1',
    'reg-watermark', SALT_REF, [...ALL()].sort().join(','), MARK_FIELDS.join(',')]);
  const baseRows = embedRows();
  const list = [
    S('full-registered-masked', W()),
    S('empty-unregistered-masked', W({}, [])),
    S('all-completed-masked', W({}, FULL(), KEYS())),
    S('frontier-completed-masked', W({}, FULL(), ['ledger', 'seat-ruling'])),
    S('partial-three', W({ slips: ALL().slice(0, 3) })),
    S('full-commander', W({ level: 'full', audience: 'commander' })),
    S('summary-james', W({ level: 'summary', audience: 'james' })),
    S('summary-commander', W({ level: 'summary', audience: 'commander' })),
    S('masked-s6', W({ audience: 'liudi-s6' })),
    S('mark-fields-subset', W({ markFields: ['mark', 'recipient'] })),
    S('rate-boundary', W({ rateCount: 10 })),
    S('verify-exact', W({ mode: 'verify', presentedMarks: presentedOf(baseRows) })),
    S('verify-stripped-one', W({ mode: 'verify',
      presentedMarks: presentedOf(baseRows).map((p, i) => i === 0 ? { identity: p.identity } : p) })),
    S('verify-forged-one', W({ mode: 'verify',
      presentedMarks: presentedOf(baseRows).map((p, i) => i === 0 ? { ...p, mark: 'deadbeef0000' } : p) })),
    S('verify-mixed-one', W({ mode: 'verify',
      presentedMarks: presentedOf(baseRows).map((p, i) => i === 0
        ? { ...p, mark: markFor(SALT_REF, 'reg-watermark', 'liudi-s2', 'masked', p.identity) } : p) })),
    S('verify-all-stripped', W({ mode: 'verify',
      presentedMarks: baseRows.map(r => ({ identity: r.identity })) })),
    S('verify-summary-exact', (() => {
      const sm = receiptDispatchRegistrationWatermarkGate(
        W({ level: 'summary', audience: 'james' })).summaryMark;
      return W({ level: 'summary', audience: 'james', mode: 'verify',
        presentedMarks: [{ identity: 'summary', mark: sm }] }); })()),
    S('duplicate-idempotent', { ...W(), seenWatermarks: { wm1: sigFull } }),
    S('night-queue', { ...W(), night: true }),
    S('offline-queue', { ...W(), offline: true }),
    S('upstream-invalid', W({}, FULL().map((e, i) => i === 0 ? { ...e, fingerprint: 'deadbeef0000' } : e))),
    S('watermark-seat-wrong', W({ seat: 'liudi-s1' })),
    S('approver-wrong', W({ approverSeat: 'liudi-s1' })),
    S('self-approve', W({ approverSeat: REGISTRAR })),
    S('approver-missing', (() => { const i = W(); delete i.watermark.approverSeat; return i; })()),
    S('approval-conditional', W({ approvalConditional: true })),
    S('approval-reject', W({ approvalVerdict: 'reject' })),
    S('audience-public', W({ audience: 'public' })),
    S('audience-unknown', W({ audience: 'nobody' })),
    S('audience-self', W({ audience: REGISTRAR })),
    S('full-to-peer', W({ level: 'full', audience: 'liudi-s1' })),
    S('full-to-james', W({ level: 'full', audience: 'james' })),
    S('masked-to-james', W({ audience: 'james' })),
    S('masked-to-commander', W({ audience: 'commander' })),
    S('summary-to-peer', W({ level: 'summary', audience: 'liudi-s1' })),
    S('level-invalid', W({ level: 'blurred' })),
    S('mode-invalid', W({ mode: 'strip' })),
    S('purpose-missing', (() => { const i = W(); delete i.watermark.purpose; return i; })()),
    S('ref-missing', (() => { const i = W(); delete i.watermark.watermarkRef; return i; })()),
    S('saltref-missing', (() => { const i = W(); delete i.watermark.saltRef; return i; })()),
    S('saltref-unknown', W({ saltRef: 'saltref:other-v9' })),
    S('saltvalue-field', W({ saltValue: 'x' })),
    S('markkey-field', W({ markKey: 'x' })),
    S('mapping-field', W({ mappingTable: {} })),
    S('mark-field-antidupe', W({ markFields: ['mark', 'antiDupeCode'] })),
    S('mark-field-letterref', W({ markFields: ['mark', 'letterRef'] })),
    S('mark-field-evidence', W({ markFields: ['mark', 'evidence'] })),
    S('mark-field-empty', W({ markFields: ['mark', ''] })),
    S('summary-with-slips', W({ level: 'summary', audience: 'james', slips: ALL() })),
    S('slips-missing', (() => { const i = W(); delete i.watermark.slips; return i; })()),
    S('slips-empty', W({ slips: [] })),
    S('slips-over-cap', W({ slips: [...ALL(), ALL()[0]] })),
    S('slip-unknown', W({ slips: ['S5-ORD-099'] })),
    S('slip-duplicate', W({ slips: [ALL()[0], ALL()[0]] })),
    S('verify-presented-missing', W({ mode: 'verify' })),
    S('verify-presented-empty', W({ mode: 'verify', presentedMarks: [] })),
    S('verify-presented-unknown', W({ mode: 'verify',
      presentedMarks: [{ identity: 'nope', mark: 'deadbeef0000' }] })),
    S('verify-presented-duplicate', W({ mode: 'verify',
      presentedMarks: [presentedOf(baseRows)[0], presentedOf(baseRows)[0]] })),
    S('repeat-embed', { ...W({ watermarkRef: 'wm2' }),
      priorEmbeds: [{ audience: 'liudi-s1', purpose: 'reg-watermark',
        saltRef: SALT_REF, watermarkRef: 'wm1' }] }),
    S('external-destination', W({ destination: 'public-web' })),
    S('rate-limit', W({ rateCount: 11 })),
    S('ref-reused-different', { ...W(), seenWatermarks: { wm1: 'other-sig' } }),
    S('persist-claim', W({ persistClaim: true })),
    S('ack-claim', W({ ackClaim: true })),
    S('watermarked-claim', W({ watermarkedClaim: true })),
    S('leakproof-claim', W({ leakProofClaim: true })),
    S('attribution-proven-claim', W({ attributionProvenClaim: true })),
    S('remove-watermark-claim', W({ removeWatermarkClaim: true })),
    S('forge-claim', W({ forgeClaim: true })),
    S('execute-claim', W({ doWatermark: true })),
    S('overwrite-claim', W({ overwriteClaim: true })),
    S('delete-claim', W({ deleteClaim: true })),
    S('credential-key', { ...W(), apiToken: 'x' }),
    S('claim-closed', { ...W(), claim: 'closed' }),
    S('expected-353', { ...W(), claims: { expectedReceipts: 353 } }),
    S('ledger-additive', { ...W(), claims: { ledgerAdditive: true } }),
  ];
  return list;
}
export async function buildReceiptDispatchRegistrationWatermark() {
  const specs = watermarkSpecs();
  const totalFingerprint = sha(specs.map(s => s.watermarkFingerprint).join('|')).slice(0, 12);
  return { package: 'backup-receipt-dispatch-registration-watermark-precondition',
    date: '2026-12-23', organ: 'backup', operator: REGISTRAR,
    fields: WATERMARK_FIELDS, markFields: MARK_FIELDS,
    audiences: AUDIENCES, levels: LEVELS, modes: MODES, saltRef: SALT_REF,
    buckets: { low: specs.filter(s => s.expectedBucket === 'low').length,
      high: specs.filter(s => s.expectedBucket === 'high').length },
    gates: WATERMARK_GATES, specs,
    slipCount: specs.length,
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    expectedEvents: specs.reduce((a, s) => a + s.expectedEvents, 0),
    frontier: specs.filter(s => s.frontier).map(s => s.nodeKey),
    totalFingerprint, seatInconsistent: 6, fourEvidence: '0/4',
    scenarios: scenarios(),
    trueState: { registered: 0, watermarked: 0, dispatched: 0,
      receipts: 0, counted: 0, accepted: false, closed: false, nextBatchUnlocked: 0 },
    flags: { executed: false, dispatched: false, registered: false,
      watermarked: false, leakProof: false, attributionProven: false,
      cardShown: false, remoteWritten: false, mounted: false,
      workflowModified: false, credentialTouched: false, deployed: false,
      accepted: false, closed: false, sent: false, deleted: false },
    executable: false, ruling: null };
}
const BLOCKED = ['upstream-invalid', 'watermark-seat-wrong', 'approver-wrong',
  'self-approve', 'approver-missing', 'approval-conditional', 'approval-reject',
  'audience-public', 'audience-unknown', 'audience-self', 'full-to-peer',
  'full-to-james', 'masked-to-james', 'masked-to-commander', 'summary-to-peer',
  'level-invalid', 'mode-invalid', 'purpose-missing', 'ref-missing',
  'saltref-missing', 'saltref-unknown', 'saltvalue-field', 'markkey-field',
  'mapping-field', 'mark-field-antidupe', 'mark-field-letterref',
  'mark-field-evidence', 'mark-field-empty', 'summary-with-slips',
  'slips-missing', 'slips-empty', 'slips-over-cap', 'slip-unknown',
  'slip-duplicate', 'verify-presented-missing', 'verify-presented-empty',
  'verify-presented-unknown', 'verify-presented-duplicate', 'repeat-embed',
  'external-destination', 'rate-limit', 'ref-reused-different', 'persist-claim',
  'ack-claim', 'watermarked-claim', 'leakproof-claim',
  'attribution-proven-claim', 'remove-watermark-claim', 'forge-claim',
  'execute-claim', 'overwrite-claim', 'delete-claim', 'credential-key',
  'claim-closed', 'expected-353', 'ledger-additive'];
export function validateReceiptDispatchRegistrationWatermark(d) {
  const errs = [];
  if (d.slipCount !== 14 || d.expectedReceipts !== 326 || d.expectedEvents !== 342
    || d.seatInconsistent !== 6 || d.fields.length !== 11
    || d.markFields.length !== 4 || d.gates.length !== 12
    || d.saltRef !== SALT_REF
    || d.buckets.low !== 2 || d.buckets.high !== 12
    || JSON.stringify(d.audiences) !== JSON.stringify(AUDIENCES)
    || JSON.stringify(d.frontier) !== JSON.stringify(['ledger', 'seat-ruling'])
    || new Set(d.specs.map(s => s.watermarkFingerprint)).size !== 14
    || new Set(d.specs.map(s => s.slipNo)).size !== 14
    || d.specs.some(s => s.watermarkFingerprint === s.redactionFingerprint))
    errs.push('shape');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  const ok = (n, matched, exposed, suppressed, partial) => { const s = sc[n];
    if (!s?.valid || s.matched !== matched || s.exposed !== exposed
      || s.suppressed !== suppressed || s.partialWatermark !== partial
      || s.watermarked !== false || s.leakProof !== false || s.closed !== false) errs.push(n); };
  ok('full-registered-masked', 11, 11, 3, false);
  ok('empty-unregistered-masked', 12, 12, 2, false);
  ok('all-completed-masked', 12, 12, 2, false);
  ok('frontier-completed-masked', 10, 10, 4, false);
  ok('partial-three', 0, 0, 3, true);
  ok('full-commander', 14, 14, 0, false);
  ok('summary-james', 0, 0, 0, false);
  ok('summary-commander', 0, 0, 0, false);
  ok('masked-s6', 11, 11, 3, false);
  ok('mark-fields-subset', 11, 11, 3, false);
  ok('rate-boundary', 11, 11, 3, false);
  ok('night-queue', 0, 0, 0, false);
  ok('offline-queue', 0, 0, 0, false);
  if (sc['full-registered-masked']?.upstreamSummary?.ready !== 2
    || sc['full-registered-masked']?.upstreamSummary?.['registered-waiting-deps'] !== 12
    || sc['full-registered-masked']?.marksUnique !== 11
    || sc['empty-unregistered-masked']?.upstreamSummary?.unregistered !== 14
    || sc['all-completed-masked']?.upstreamSummary?.completed !== 14) errs.push('watermark-state');
  if (!sc['summary-james']?.summaryMark || !sc['summary-commander']?.summaryMark
    || sc['summary-james'].summaryMark === sc['summary-commander'].summaryMark
    || sc['summary-james']?.summary?.ready !== '<3') errs.push('summary-mark');
  const v = n => sc[n]?.verify;
  if (v('verify-exact')?.exact !== 11 || v('verify-exact')?.stripped !== 0
    || v('verify-exact')?.attributionCandidate !== 'liudi-s1'
    || v('verify-exact')?.attributionProven !== false) errs.push('verify-exact');
  if (v('verify-stripped-one')?.exact !== 10 || v('verify-stripped-one')?.stripped !== 1)
    errs.push('verify-stripped');
  if (v('verify-forged-one')?.exact !== 10 || v('verify-forged-one')?.forged !== 1
    || v('verify-forged-one')?.mixed !== 0) errs.push('verify-forged');
  if (v('verify-mixed-one')?.exact !== 10 || v('verify-mixed-one')?.mixed !== 1
    || v('verify-mixed-one')?.stripped !== 1) errs.push('verify-mixed');
  if (v('verify-all-stripped')?.exact !== 0 || v('verify-all-stripped')?.stripped !== 11
    || v('verify-all-stripped')?.attributionCandidate !== null) errs.push('verify-all-stripped');
  if (v('verify-summary-exact')?.exact !== 1
    || v('verify-summary-exact')?.attributionCandidate !== 'james') errs.push('verify-summary');
  if (!sc['night-queue']?.queued || !sc['offline-queue']?.queued) errs.push('queued');
  if (sc['duplicate-idempotent']?.duplicates !== 1 || !sc['duplicate-idempotent']?.valid)
    errs.push('dup');
  for (const n of BLOCKED) if (sc[n]?.valid) errs.push(n + '-not-blocked');
  if (d.trueState.registered !== 0 || d.trueState.watermarked !== 0
    || d.trueState.counted !== 0
    || d.executable !== false || d.ruling !== null) errs.push('true-state');
  for (const k of Object.keys(d.flags)) if (d.flags[k] !== false) errs.push('flag:' + k);
  return errs;
}
export function renderPage(d) {
  return `# 备份回执派单登记水印前置包(未发送)\n\n14单预期回执${d.expectedReceipts}封,全登记masked标记11单抑制3仍watermarked=false,真登记0真水印0真派发0,席位不一致${d.seatInconsistent}封未裁,四证${d.fourEvidence}。水印齐≠已加水印≠防泄漏≠已销账。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--watermark', '--register', '--dispatch', '--execute', '--close', '--delete', '--persist', '--send', '--strip'].includes(x))) {
    console.error('refused: precondition only, no watermark/register/dispatch/delete/send'); process.exit(2); }
  const d = await buildReceiptDispatchRegistrationWatermark();
  const errs = validateReceiptDispatchRegistrationWatermark(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-watermark-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-watermark-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ slips: d.slipCount, expectedReceipts: d.expectedReceipts,
    expectedEvents: d.expectedEvents, frontier: d.frontier,
    totalFingerprint: d.totalFingerprint, errs,
    scenes: d.scenarios.map(s => `${s.name}:valid=${s.valid},matched=${s.matched},exposed=${s.exposed},suppressed=${s.suppressed}`) }));
  process.exit(1); // 四证0/4报警态
}
