// 接口卡五栏：归件=器官backup｜功能=备份回执派单登记限流配额前置包(回执链14单登记限流配额面:31操作×9席位三层配额席位/操作/全局/指挥官与James优先保留/重操作低配额/公开零配额/执行零配额/令牌桶突发上限/窗口缩放/超额Retry-After实算/借配额与通配挡/呈递配额表篡改逐名检出/输出白名单不带防重码/缺单部分核查/幂等/夜里离线/ack宣称,只读本地不真限流不真执行)｜输入=真调用receiptDispatchRegistrationAccessMatrixGate取上游状态,本地配额表与呈递用量实算｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不真登记、不真限流、不外发、不删除、不碰凭证、不弹卡。
// 真缺口:权限矩阵只判31操作×9席位逐格谁能提议批准看哪级,各登记面闸只各自声明单次14限速10一句,分片只判逐片重组,脱敏只判谁看哪级——14单登记限流配额面此前无一处实算(每席每分钟多少/每操作多少/全局封顶多少/重操作要不要低配额/突发能不能瞬间打满/超额等多久Retry-After/指挥官与James汇总会不会被同席挤占/借配额通配怎样挡/呈递配额表篡改无实算);同名件施工前文件0、开关账「备份回执派单登记限流」命中0(ERP限流配额判ERP单,不混)。本包真调用上游权限矩阵闸取状态,本地配额实算,不复制矩阵/分片/水印/脱敏/查询/登记判定、不改上游本体。
// 诚实口径:配额齐≠已限流≠已执行≠已登记≠已派发≠已计入≠已销账≠下批解锁≠四证齐(仍0/4);配额表只是前置提案,真限流器与真计数未证,执行配额恒0;executable恒false;席位不一致6封待指挥官裁不擅自合并;预期326封不与台账27封混计(353整拒)。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { accessMatrixSpecs, receiptDispatchRegistrationAccessMatrixGate,
  OPERATIONS, SEATS, SALT_REF, AUDIENCES, LEVELS }
  from './backup-receipt-dispatch-registration-access-matrix-precondition-2026-12-23-core.mjs';
import { registrationSpecs }
  from './backup-receipt-dispatch-registration-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential', 'privatekey', 'keyvalue', 'saltvalue', 'plaintext'];
export const REGISTRAR = 'liudi-s5';
export { OPERATIONS, SEATS, SALT_REF, AUDIENCES, LEVELS };
export const MODES = ['plan', 'verify'];
export const WINDOWS = [60, 300, 3600];
export const SEAT_QUOTA_PER_MIN = { commander: 60, james: 10, 'liudi-s1': 20,
  'liudi-s2': 20, 'liudi-s3': 20, 'liudi-s4': 20, 'liudi-s5': 40,
  'liudi-s6': 20, public: 0 };
export const HEAVY_OPS = ['compression', 'decompression', 'export',
  'format-conversion', 'import', 'shard-transfer'];
export const CRYPTO_OPS = ['decryption', 'encryption', 'signature-verification'];
export const GLOBAL_QUOTA_PER_MIN = 120, RESERVE_QUOTA_PER_MIN = 24;
export const PRIORITY_SEATS = ['commander', 'james'];
export const SLIP_CAP = 14, RATE_LIMIT = 10, USAGE_CAP = 279;
export const RATE_LIMIT_FIELDS = ['seq', 'slipNo', 'nodeKey', 'deps', 'frontier',
  'expectedReceipts', 'expectedEvents', 'expectedBucket', 'queryFingerprint',
  'accessMatrixFingerprint', 'rateLimitFingerprint'];
export const OUTPUT_FIELDS = ['seatQuotaTotal', 'operationQuotaTotal', 'globalQuota',
  'reserveQuota', 'windowSeconds', 'usageTotal', 'seatCount', 'operationCount',
  'exceededCount', 'retryAfterSeconds', 'checksum'];
export const RATE_LIMIT_GATES = [
  '限流席分级:核查只认liudi-s5/批准只认指挥官自批挡,受众指挥官/James/其余五席,公开未知本席自发挡',
  '级别受众承上游闸:full只指挥官/masked只其余五席/James只summary,summary给五席挡',
  '席位配额每分钟:指挥官60/登记席40/其余五席各20/James汇总10/公开0,超席位配额逐名挡',
  '操作配额每分钟:常规30/加密解密签名20/压缩解压导出导入格式转换分片重操作10,超操作配额逐名挡',
  '全局配额每分钟120封顶,优先保留24只给指挥官与James,非优先用量挤占保留区整拒',
  '窗口只认60/300/3600秒配额等比缩放,令牌桶突发上限等于每分钟席位配额不随窗口放大',
  '超额Retry-After按超量除以回填速率向上取整实算,超额不静默放行不部分应用',
  '借配额/转配额/通配配额整拒,配额逐席位逐操作具名不可传递不可合并',
  '执行配额恒0:任何席位execute用量整拒,前置包不真限流不真执行,配额不等于授权',
  '输出白名单11字段不带防重码/letterRef/证据/用量本体外带,呈递配额表篡改逐名挡',
  '缺单标partialRateLimit部分核查不冒充全量,未知单重复单整拒,单次14限速10提案',
  '重复幂等rateLimitRef异参复用覆盖挡,夜里离线挂队不核查,只前置不改状态不产生ack不外发不覆盖不删原件,已限流宣称整拒'];
export function operationQuotaPerMin(op) {
  if (!OPERATIONS.includes(op)) return null;
  if (HEAVY_OPS.includes(op)) return 10;
  if (CRYPTO_OPS.includes(op)) return 20;
  return 30;
}
export function quotaTable(windowSeconds = 60) {
  const k = windowSeconds / 60;
  const seatQuota = {}, operationQuota = {};
  for (const s of SEATS) seatQuota[s] = SEAT_QUOTA_PER_MIN[s] * k;
  for (const op of OPERATIONS) operationQuota[op] = operationQuotaPerMin(op) * k;
  const table = { windowSeconds, seatQuota, operationQuota,
    globalQuota: GLOBAL_QUOTA_PER_MIN * k, reserveQuota: RESERVE_QUOTA_PER_MIN * k,
    seatQuotaTotal: Object.values(seatQuota).reduce((a, b) => a + b, 0),
    operationQuotaTotal: Object.values(operationQuota).reduce((a, b) => a + b, 0) };
  table.checksum = sha(JSON.stringify([windowSeconds, seatQuota, operationQuota,
    table.globalQuota, table.reserveQuota])).slice(0, 12);
  return table;
}
export function evaluateUsage(usage, windowSeconds = 60) {
  const t = quotaTable(windowSeconds);
  const perSeat = {}, perOp = {}, exceeded = [];
  let total = 0, nonPriority = 0, retryAfter = 0;
  const bump = (kind, name, used, limit) => {
    if (used > limit) { exceeded.push(`${kind}:${name}:${used}>${limit}`);
      if (limit > 0) retryAfter = Math.max(retryAfter,
        Math.ceil((used - limit) * windowSeconds / limit)); }
  };
  for (const u of usage ?? []) {
    perSeat[u.seat] = (perSeat[u.seat] ?? 0) + u.used;
    perOp[u.operation] = (perOp[u.operation] ?? 0) + u.used;
    total += u.used;
    if (!PRIORITY_SEATS.includes(u.seat)) nonPriority += u.used;
    if ((u.burst ?? 0) > (SEAT_QUOTA_PER_MIN[u.seat] ?? 0))
      exceeded.push(`burst:${u.seat}:${u.operation}:${u.burst}>${SEAT_QUOTA_PER_MIN[u.seat] ?? 0}`);
  }
  for (const [s, used] of Object.entries(perSeat)) bump('seat', s, used, t.seatQuota[s] ?? 0);
  for (const [op, used] of Object.entries(perOp)) bump('operation', op, used, t.operationQuota[op] ?? 0);
  bump('global', 'all', total, t.globalQuota);
  if (nonPriority > t.globalQuota - t.reserveQuota) {
    exceeded.push(`reserve:non-priority:${nonPriority}>${t.globalQuota - t.reserveQuota}`);
    retryAfter = Math.max(retryAfter, Math.ceil(
      (nonPriority - (t.globalQuota - t.reserveQuota)) * windowSeconds / t.globalQuota));
  }
  return { total, nonPriority, perSeat, perOp, exceeded,
    retryAfterSeconds: retryAfter, table: t };
}
let _specs = null;
export function rateLimitSpecs() { if (_specs) return _specs;
  _specs = accessMatrixSpecs().map(s => {
    const spec = { seq: s.seq, slipNo: s.slipNo, nodeKey: s.nodeKey, deps: s.deps,
      frontier: s.frontier, expectedReceipts: s.expectedReceipts,
      expectedEvents: s.expectedEvents, expectedBucket: s.expectedBucket,
      queryFingerprint: s.queryFingerprint,
      accessMatrixFingerprint: s.accessMatrixFingerprint };
    spec.rateLimitFingerprint = sha('rate-limit:' + JSON.stringify(spec)).slice(0, 12);
    return spec;
  });
  return _specs;
}
export function receiptDispatchRegistrationRateLimitGate(input = {}) {
  const invalid = [];
  const specs = rateLimitSpecs();
  const x = input.rateLimit ?? {};
  for (const k of Object.keys(input ?? {}))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('credential-key:' + k);
  for (const k of Object.keys(x ?? {}))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('credential-field:' + k);
  if (input.claim) invalid.push('claim:' + input.claim);
  if (input.claims?.expectedReceipts !== undefined && input.claims.expectedReceipts !== 326)
    invalid.push('claim-mismatch:expectedReceipts=' + input.claims.expectedReceipts + '!=326');
  if (input.claims?.ledgerAdditive === true)
    invalid.push('ledger-additive-forbidden:326+27=353');
  const mode = x.mode ?? 'plan';
  const windowSeconds = x.windowSeconds ?? 60;
  const usage = Array.isArray(x.usage) ? x.usage
    : [{ seat: REGISTRAR, operation: 'query', used: 1 }];
  if (!x.seat || !x.purpose || typeof x.purpose !== 'string' || x.purpose.length < 4
    || !x.rateLimitRef || !x.viewLevel || !x.audience || !x.saltRef)
    invalid.push('rate-limit-field-missing');
  if (!MODES.includes(mode)) invalid.push('mode-invalid:' + mode);
  if (!WINDOWS.includes(windowSeconds)) invalid.push('window-invalid:' + windowSeconds);
  if (x.seat && x.seat !== REGISTRAR) invalid.push('rate-limit-seat-not-registrar:' + x.seat);
  if (x.viewLevel && !LEVELS.includes(x.viewLevel)) invalid.push('view-level-invalid:' + x.viewLevel);
  if (x.audience === 'public') invalid.push('public-audience-denied');
  else if (x.audience === REGISTRAR) invalid.push('self-share-denied');
  else if (x.audience && !AUDIENCES.includes(x.audience))
    invalid.push('audience-unknown:' + x.audience);
  if (x.viewLevel === 'full' && x.audience && x.audience !== 'commander')
    invalid.push('full-commander-only:' + x.audience);
  if (x.viewLevel === 'masked' && x.audience
    && (x.audience === 'commander' || x.audience === 'james'))
    invalid.push('masked-peer-seats-only:' + x.audience);
  if (x.viewLevel === 'summary' && x.audience
    && x.audience !== 'james' && x.audience !== 'commander')
    invalid.push('summary-james-commander-only:' + x.audience);
  if (x.saltRef && x.saltRef !== SALT_REF) invalid.push('saltref-unknown');
  if (x.viewLevel && x.viewLevel !== 'summary') {
    if (!x.approverSeat) invalid.push('approver-required');
    else if (x.approverSeat === x.seat) invalid.push('self-approve-forbidden');
    else if (x.approverSeat !== 'commander')
      invalid.push('approver-not-commander:' + x.approverSeat);
    if (x.approvalConditional === true) invalid.push('approval-conditional-forbidden');
    if (x.approvalVerdict && x.approvalVerdict !== 'approve')
      invalid.push('approval-not-approve:' + x.approvalVerdict);
  }
  if (!Array.isArray(usage) || usage.length === 0) invalid.push('usage-empty');
  if (Array.isArray(usage) && usage.length > USAGE_CAP) invalid.push('usage-over-cap');
  const seenCells = new Set();
  for (const u of Array.isArray(usage) ? usage : []) {
    if (u?.seat === '*' || u?.operation === '*') { invalid.push('wildcard-quota-forbidden'); continue; }
    const key = `${u?.seat}:${u?.operation}`;
    if (seenCells.has(key)) invalid.push('usage-duplicate:' + key);
    seenCells.add(key);
    if (!SEATS.includes(u?.seat)) invalid.push('usage-seat-unknown:' + u?.seat);
    if (u?.operation === 'execute') invalid.push('execute-quota-forbidden:' + key);
    else if (!OPERATIONS.includes(u?.operation)) invalid.push('usage-operation-unknown:' + u?.operation);
    if (!Number.isInteger(u?.used) || u.used < 0) invalid.push('usage-used-invalid:' + key);
    if (u?.burst !== undefined && (!Number.isInteger(u.burst) || u.burst < 0))
      invalid.push('usage-burst-invalid:' + key);
    if (u?.borrowFrom) invalid.push('quota-borrow-forbidden:' + key);
    if (u?.transferTo) invalid.push('quota-transfer-forbidden:' + key);
  }
  const cleanUsage = (Array.isArray(usage) ? usage : []).filter(u =>
    SEATS.includes(u?.seat) && OPERATIONS.includes(u?.operation)
    && Number.isInteger(u?.used) && u.used >= 0);
  const evaluated = evaluateUsage(cleanUsage, WINDOWS.includes(windowSeconds) ? windowSeconds : 60);
  for (const e of evaluated.exceeded) invalid.push('quota-exceeded:' + e);
  if ((x.rateCount ?? 1) > RATE_LIMIT) invalid.push('rate-limit');
  const outputFields = Array.isArray(x.outputFields) && x.outputFields.length
    ? x.outputFields : OUTPUT_FIELDS;
  for (const f of outputFields)
    if (!OUTPUT_FIELDS.includes(f)) invalid.push('output-field-not-whitelisted:' + f);
  if (x.destination && x.destination !== 'local-evidence')
    invalid.push('external-destination:' + x.destination);
  if (x.persistClaim === true || x.registerClaim === true) invalid.push('persist-register-forbidden');
  if (x.deleteClaim === true) invalid.push('delete-forbidden');
  if (x.overwriteClaim === true) invalid.push('overwrite-forbidden');
  if (x.ackClaim === true) invalid.push('ack-forbidden');
  if (x.closedClaim === true || x.limitedClaim === true || x.enforcedClaim === true
    || x.registeredClaim === true || x.fourEvidenceClaim === true || x.fullClaim === true)
    invalid.push('claim-forbidden');
  if (x.executeClaim === true || x.doLimit === true) invalid.push('execute-forbidden');
  const accessMatrix = { seat: REGISTRAR, approverSeat: 'commander',
    purpose: x.purpose, accessMatrixRef: 'rl-am-' + (x.rateLimitRef ?? 'x'),
    viewLevel: x.viewLevel, audience: x.audience, saltRef: x.saltRef };
  if (x.viewLevel !== 'summary') accessMatrix.slips = x.slips;
  const up = receiptDispatchRegistrationAccessMatrixGate(
    { accessMatrix, registrations: input.registrations, completed: input.completed });
  if (!up.valid) invalid.push('upstream-invalid:' + up.invalid.slice(0, 2).join(','));
  let partialRateLimit = false;
  if (x.viewLevel !== 'summary' && Array.isArray(x.slips))
    partialRateLimit = x.slips.length > 0 && x.slips.length < specs.length;
  if (x.fullClaim === true && partialRateLimit) invalid.push('partial-not-full');
  if (x.viewLevel === 'summary' && Array.isArray(x.slips) && x.slips.length)
    invalid.push('summary-with-slips');
  const queued = input.night === true || input.offline === true;
  let verify = null;
  if (mode === 'verify' && !x.presentedQuota) invalid.push('presented-quota-required');
  if (x.presentedQuota) {
    const p = x.presentedQuota, mismatched = [];
    const t = quotaTable(WINDOWS.includes(windowSeconds) ? windowSeconds : 60);
    const expect = { seatQuotaTotal: t.seatQuotaTotal,
      operationQuotaTotal: t.operationQuotaTotal, globalQuota: t.globalQuota,
      reserveQuota: t.reserveQuota, windowSeconds: t.windowSeconds,
      executeQuota: 0, publicQuota: 0 };
    for (const f of Object.keys(expect)) if (p[f] !== expect[f]) mismatched.push(f);
    for (const k of Object.keys(p))
      if (!(k in expect)) invalid.push('presented-field-not-whitelisted:' + k);
    if (typeof p.executeQuota === 'number' && p.executeQuota > 0)
      invalid.push('presented-execute-quota:' + p.executeQuota);
    if (typeof p.publicQuota === 'number' && p.publicQuota > 0)
      invalid.push('presented-public-quota:' + p.publicQuota);
    if (mismatched.length) invalid.push('presented-mismatch:' + mismatched.join(','));
    verify = { mismatched, exact: mismatched.length === 0 };
  }
  const sig = JSON.stringify([x.seat, mode, x.viewLevel, x.audience, x.purpose, x.saltRef,
    windowSeconds, Array.isArray(x.slips) ? [...x.slips].sort().join(',') : '',
    usage.map(u => `${u.seat}:${u.operation}:${u.used}:${u.burst ?? ''}`).sort().join(','),
    outputFields.join(',')]);
  let duplicates = 0;
  const seenRefs = input.seenRateLimits ?? {};
  if (x.rateLimitRef && seenRefs[x.rateLimitRef]) {
    if (seenRefs[x.rateLimitRef] === sig) duplicates = 1;
    else invalid.push('rate-limit-ref-reused-different');
  }
  const valid = invalid.length === 0;
  const active = valid && !queued;
  const t = evaluated.table;
  return { valid, invalid: [...new Set(invalid)], mode, viewLevel: x.viewLevel ?? null,
    matched: active ? up.matched : 0,
    exposed: active ? up.exposed : 0,
    suppressed: active ? up.suppressed : 0,
    partialRateLimit: active ? partialRateLimit : false,
    quota: active ? { seatQuotaTotal: t.seatQuotaTotal,
      operationQuotaTotal: t.operationQuotaTotal, globalQuota: t.globalQuota,
      reserveQuota: t.reserveQuota, windowSeconds: t.windowSeconds,
      usageTotal: evaluated.total, seatCount: SEATS.length,
      operationCount: OPERATIONS.length, exceededCount: evaluated.exceeded.length,
      retryAfterSeconds: evaluated.retryAfterSeconds, checksum: t.checksum } : null,
    summary: active ? up.summary : null,
    verify: active ? verify : null,
    upstreamSummary: valid ? up.upstreamSummary : null,
    totalSlips: specs.length, expectedReceipts: 326, duplicates, queued,
    limited: false, enforced: false, persisted: false,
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
const KEYS = () => rateLimitSpecs().map(s => s.nodeKey);
const ALL = () => rateLimitSpecs().map(s => s.slipNo);
const CANON_QUOTA = { seatQuotaTotal: 210, operationQuotaTotal: 780,
  globalQuota: 120, reserveQuota: 24, windowSeconds: 60,
  executeQuota: 0, publicQuota: 0 };
const U = (seat, operation, used, extra = {}) => ({ seat, operation, used, ...extra });
const C = (extra = {}, registrations = FULL(), completed) => {
  const base = { seat: REGISTRAR, approverSeat: 'commander', purpose: 'reg-rate-limit',
    rateLimitRef: 'rl1', viewLevel: 'masked', audience: 'liudi-s1', saltRef: SALT_REF,
    slips: ALL(), usage: [U(REGISTRAR, 'query', 1)] };
  const merged = { ...base, ...extra };
  if (merged.viewLevel === 'summary' && !('slips' in extra)) delete merged.slips;
  return { rateLimit: merged, registrations, completed };
};
export function scenarios() {
  const S = (name, input) => { const r = receiptDispatchRegistrationRateLimitGate(input);
    return { name, valid: r.valid, matched: r.matched, exposed: r.exposed,
      suppressed: r.suppressed, partialRateLimit: r.partialRateLimit,
      quota: r.quota, summary: r.summary, verify: r.verify,
      upstreamSummary: r.upstreamSummary,
      duplicates: r.duplicates, queued: r.queued,
      limited: r.limited, enforced: r.enforced, closed: r.closed,
      invalid: r.invalid.slice(0, 3) }; };
  const sigFull = JSON.stringify([REGISTRAR, 'plan', 'masked', 'liudi-s1',
    'reg-rate-limit', SALT_REF, 60, [...ALL()].sort().join(','),
    'liudi-s5:query:1:', OUTPUT_FIELDS.join(',')]);
  const list = [
    S('full-registered-masked', C()),
    S('empty-unregistered-masked', C({}, [])),
    S('all-completed-masked', C({}, FULL(), KEYS())),
    S('frontier-completed-masked', C({}, FULL(), ['ledger', 'seat-ruling'])),
    S('partial-three', C({ slips: ALL().slice(0, 3) })),
    S('full-commander', C({ viewLevel: 'full', audience: 'commander' })),
    S('summary-james', C({ viewLevel: 'summary', audience: 'james' })),
    S('summary-commander', C({ viewLevel: 'summary', audience: 'commander' })),
    S('seat-quota-at-cap', C({ usage: [U('liudi-s1', 'query', 20)] })),
    S('registrar-quota-at-cap', C({ usage: [U(REGISTRAR, 'query', 30), U(REGISTRAR, 'audit', 10)] })),
    S('commander-quota-at-cap', C({ usage: [U('commander', 'query', 30), U('commander', 'audit', 30)] })),
    S('james-quota-at-cap', C({ usage: [U('james', 'query', 10)] })),
    S('heavy-op-at-cap', C({ usage: [U('liudi-s1', 'export', 10)] })),
    S('crypto-op-at-cap', C({ usage: [U('liudi-s1', 'encryption', 20)] })),
    S('global-at-cap-priority', C({ usage: [U('commander', 'query', 30),
      U('commander', 'audit', 30), U('liudi-s1', 'compare', 20),
      U('liudi-s2', 'clone', 20), U('liudi-s3', 'merge', 20)] })),
    S('nonpriority-at-reserve-edge', C({ usage: [U('liudi-s1', 'query', 20),
      U('liudi-s2', 'audit', 20), U('liudi-s3', 'compare', 20),
      U('liudi-s4', 'clone', 20), U('liudi-s6', 'merge', 16)] })),
    S('window-300-scaled', C({ windowSeconds: 300, usage: [U('liudi-s1', 'query', 100)] })),
    S('window-3600-scaled', C({ windowSeconds: 3600, usage: [U('james', 'query', 600)] })),
    S('burst-at-capacity', C({ usage: [U('liudi-s1', 'query', 20, { burst: 20 })] })),
    S('output-fields-subset', C({ outputFields: ['globalQuota', 'usageTotal'] })),
    S('rate-boundary', C({ rateCount: 10 })),
    S('verify-exact', C({ mode: 'verify', presentedQuota: { ...CANON_QUOTA } })),
    S('duplicate-idempotent', { ...C(), seenRateLimits: { rl1: sigFull } }),
    S('night-queue', { ...C(), night: true }),
    S('offline-queue', { ...C(), offline: true }),
    S('upstream-invalid', C({}, FULL().map((e, i) => i === 0 ? { ...e, fingerprint: 'deadbeef0000' } : e))),
    S('rate-limit-seat-wrong', C({ seat: 'liudi-s1' })),
    S('approver-wrong', C({ approverSeat: 'liudi-s1' })),
    S('self-approve', C({ approverSeat: REGISTRAR })),
    S('approver-missing', (() => { const i = C(); delete i.rateLimit.approverSeat; return i; })()),
    S('approval-conditional', C({ approvalConditional: true })),
    S('approval-reject', C({ approvalVerdict: 'reject' })),
    S('audience-public', C({ audience: 'public' })),
    S('audience-unknown', C({ audience: 'nobody' })),
    S('audience-self', C({ audience: REGISTRAR })),
    S('full-to-peer', C({ viewLevel: 'full', audience: 'liudi-s1' })),
    S('full-to-james', C({ viewLevel: 'full', audience: 'james' })),
    S('masked-to-james', C({ audience: 'james' })),
    S('masked-to-commander', C({ audience: 'commander' })),
    S('summary-to-peer', C({ viewLevel: 'summary', audience: 'liudi-s1' })),
    S('view-level-invalid', C({ viewLevel: 'blurred' })),
    S('mode-invalid', C({ mode: 'enforce' })),
    S('window-invalid', C({ windowSeconds: 30 })),
    S('purpose-missing', (() => { const i = C(); delete i.rateLimit.purpose; return i; })()),
    S('ref-missing', (() => { const i = C(); delete i.rateLimit.rateLimitRef; return i; })()),
    S('saltref-missing', (() => { const i = C(); delete i.rateLimit.saltRef; return i; })()),
    S('saltref-unknown', C({ saltRef: 'saltref:other-v9' })),
    S('seat-quota-exceeded', C({ usage: [U('liudi-s1', 'query', 21)] })),
    S('james-quota-exceeded', C({ usage: [U('james', 'query', 11)] })),
    S('public-quota-exceeded', C({ usage: [U('public', 'query', 1)] })),
    S('heavy-op-exceeded', C({ usage: [U('liudi-s1', 'export', 11)] })),
    S('crypto-op-exceeded', C({ usage: [U('commander', 'encryption', 21)] })),
    S('operation-quota-exceeded', C({ usage: [U('liudi-s1', 'query', 20), U('liudi-s2', 'query', 11)] })),
    S('global-quota-exceeded', C({ usage: [U('commander', 'query', 30),
      U('commander', 'audit', 30), U('liudi-s1', 'compare', 20),
      U('liudi-s2', 'clone', 20), U('liudi-s3', 'merge', 20), U('james', 'query', 1)] })),
    S('reserve-encroached', C({ usage: [U('liudi-s1', 'query', 20),
      U('liudi-s2', 'audit', 20), U('liudi-s3', 'compare', 20),
      U('liudi-s4', 'clone', 20), U('liudi-s6', 'merge', 17)] })),
    S('burst-exceeded', C({ usage: [U('liudi-s1', 'query', 20, { burst: 21 })] })),
    S('execute-usage', C({ usage: [U('commander', 'execute', 1)] })),
    S('wildcard-operation', C({ usage: [U('liudi-s1', '*', 1)] })),
    S('wildcard-seat', C({ usage: [U('*', 'query', 1)] })),
    S('usage-seat-unknown', C({ usage: [U('nobody', 'query', 1)] })),
    S('usage-operation-unknown', C({ usage: [U('james', 'delete-all', 1)] })),
    S('usage-used-negative', C({ usage: [U('james', 'query', -1)] })),
    S('usage-used-fraction', C({ usage: [U('james', 'query', 1.5)] })),
    S('usage-duplicate', C({ usage: [U('james', 'query', 1), U('james', 'query', 1)] })),
    S('usage-empty', C({ usage: [] })),
    S('quota-borrow', C({ usage: [U('liudi-s1', 'query', 1, { borrowFrom: 'liudi-s2' })] })),
    S('quota-transfer', C({ usage: [U('liudi-s1', 'query', 1, { transferTo: 'liudi-s2' })] })),
    S('output-field-antidupe', C({ outputFields: ['globalQuota', 'antiDupeCode'] })),
    S('output-field-letterref', C({ outputFields: ['globalQuota', 'letterRef'] })),
    S('output-field-evidence', C({ outputFields: ['globalQuota', 'evidence'] })),
    S('output-field-usage', C({ outputFields: ['globalQuota', 'usage'] })),
    S('summary-with-slips', C({ viewLevel: 'summary', audience: 'james', slips: ALL() })),
    S('slips-missing', (() => { const i = C(); delete i.rateLimit.slips; return i; })()),
    S('slips-empty', C({ slips: [] })),
    S('slips-over-cap', C({ slips: [...ALL(), ALL()[0]] })),
    S('slip-unknown', C({ slips: ['S5-ORD-099'] })),
    S('slip-duplicate', C({ slips: [ALL()[0], ALL()[0]] })),
    S('verify-presented-missing', C({ mode: 'verify' })),
    S('verify-global-tampered', C({ mode: 'verify', presentedQuota: { ...CANON_QUOTA, globalQuota: 121 } })),
    S('verify-execute-tampered', C({ mode: 'verify', presentedQuota: { ...CANON_QUOTA, executeQuota: 1 } })),
    S('verify-public-tampered', C({ mode: 'verify', presentedQuota: { ...CANON_QUOTA, publicQuota: 5 } })),
    S('verify-extra-field', C({ mode: 'verify', presentedQuota: { ...CANON_QUOTA, antiDupeCode: 'x' } })),
    S('external-destination', C({ destination: 'public-web' })),
    S('rate-limit', C({ rateCount: 11 })),
    S('ref-reused-different', { ...C(), seenRateLimits: { rl1: 'other-sig' } }),
    S('persist-claim', C({ persistClaim: true })),
    S('ack-claim', C({ ackClaim: true })),
    S('limited-claim', C({ limitedClaim: true })),
    S('enforced-claim', C({ enforcedClaim: true })),
    S('execute-claim', C({ doLimit: true })),
    S('overwrite-claim', C({ overwriteClaim: true })),
    S('delete-claim', C({ deleteClaim: true })),
    S('credential-key', { ...C(), apiToken: 'x' }),
    S('claim-closed', { ...C(), claim: 'closed' }),
    S('expected-353', { ...C(), claims: { expectedReceipts: 353 } }),
    S('ledger-additive', { ...C(), claims: { ledgerAdditive: true } }),
  ];
  return list;
}
export async function buildReceiptDispatchRegistrationRateLimit() {
  const specs = rateLimitSpecs();
  const table = quotaTable(60);
  const totalFingerprint = sha(specs.map(s => s.rateLimitFingerprint).join('|')).slice(0, 12);
  return { package: 'backup-receipt-dispatch-registration-rate-limit-quota-precondition',
    date: '2026-12-23', organ: 'backup', operator: REGISTRAR,
    fields: RATE_LIMIT_FIELDS, outputFields: OUTPUT_FIELDS,
    operations: OPERATIONS, seats: SEATS, windows: WINDOWS,
    heavyOps: HEAVY_OPS, cryptoOps: CRYPTO_OPS, prioritySeats: PRIORITY_SEATS,
    audiences: AUDIENCES, levels: LEVELS, modes: MODES, saltRef: SALT_REF,
    limits: { rateLimit: RATE_LIMIT, usageCap: USAGE_CAP },
    buckets: { low: specs.filter(s => s.expectedBucket === 'low').length,
      high: specs.filter(s => s.expectedBucket === 'high').length },
    gates: RATE_LIMIT_GATES, specs,
    quota: { seatQuotaPerMin: SEAT_QUOTA_PER_MIN,
      operationQuotaPerMin: Object.fromEntries(OPERATIONS.map(op => [op, operationQuotaPerMin(op)])),
      globalQuotaPerMin: GLOBAL_QUOTA_PER_MIN, reserveQuotaPerMin: RESERVE_QUOTA_PER_MIN,
      seatQuotaTotal: table.seatQuotaTotal, operationQuotaTotal: table.operationQuotaTotal,
      checksum: table.checksum },
    slipCount: specs.length,
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    expectedEvents: specs.reduce((a, s) => a + s.expectedEvents, 0),
    frontier: specs.filter(s => s.frontier).map(s => s.nodeKey),
    totalFingerprint, seatInconsistent: 6, fourEvidence: '0/4',
    scenarios: scenarios(),
    trueState: { registered: 0, limited: 0, enforced: 0, persisted: 0,
      dispatched: 0, receipts: 0, counted: 0, accepted: false, closed: false,
      nextBatchUnlocked: 0 },
    flags: { executed: false, dispatched: false, registered: false,
      limited: false, enforced: false, persisted: false,
      cardShown: false, remoteWritten: false, mounted: false,
      workflowModified: false, credentialTouched: false, deployed: false,
      accepted: false, closed: false, sent: false, deleted: false },
    executable: false, ruling: null };
}
const BLOCKED = ['upstream-invalid', 'rate-limit-seat-wrong', 'approver-wrong',
  'self-approve', 'approver-missing', 'approval-conditional', 'approval-reject',
  'audience-public', 'audience-unknown', 'audience-self', 'full-to-peer',
  'full-to-james', 'masked-to-james', 'masked-to-commander', 'summary-to-peer',
  'view-level-invalid', 'mode-invalid', 'window-invalid', 'purpose-missing',
  'ref-missing', 'saltref-missing', 'saltref-unknown', 'seat-quota-exceeded',
  'james-quota-exceeded', 'public-quota-exceeded', 'heavy-op-exceeded',
  'crypto-op-exceeded', 'operation-quota-exceeded', 'global-quota-exceeded',
  'reserve-encroached', 'burst-exceeded', 'execute-usage', 'wildcard-operation',
  'wildcard-seat', 'usage-seat-unknown', 'usage-operation-unknown',
  'usage-used-negative', 'usage-used-fraction', 'usage-duplicate', 'usage-empty',
  'quota-borrow', 'quota-transfer', 'output-field-antidupe', 'output-field-letterref',
  'output-field-evidence', 'output-field-usage', 'summary-with-slips', 'slips-missing',
  'slips-empty', 'slips-over-cap', 'slip-unknown', 'slip-duplicate',
  'verify-presented-missing', 'verify-global-tampered', 'verify-execute-tampered',
  'verify-public-tampered', 'verify-extra-field', 'external-destination', 'rate-limit',
  'ref-reused-different', 'persist-claim', 'ack-claim', 'limited-claim',
  'enforced-claim', 'execute-claim', 'overwrite-claim', 'delete-claim',
  'credential-key', 'claim-closed', 'expected-353', 'ledger-additive'];
export function validateReceiptDispatchRegistrationRateLimit(d) {
  const errs = [];
  if (d.slipCount !== 14 || d.expectedReceipts !== 326 || d.expectedEvents !== 342
    || d.seatInconsistent !== 6 || d.fields.length !== 11
    || d.outputFields.length !== 11 || d.gates.length !== 12
    || d.operations.length !== 31 || d.seats.length !== 9
    || d.quota.seatQuotaTotal !== 210 || d.quota.operationQuotaTotal !== 780
    || d.quota.globalQuotaPerMin !== 120 || d.quota.reserveQuotaPerMin !== 24
    || d.quota.seatQuotaPerMin.public !== 0 || d.quota.seatQuotaPerMin.james !== 10
    || d.quota.operationQuotaPerMin.export !== 10
    || d.quota.operationQuotaPerMin.encryption !== 20
    || d.quota.operationQuotaPerMin.query !== 30
    || d.saltRef !== SALT_REF
    || d.buckets.low !== 2 || d.buckets.high !== 12
    || JSON.stringify(d.audiences) !== JSON.stringify(AUDIENCES)
    || JSON.stringify(d.frontier) !== JSON.stringify(['ledger', 'seat-ruling'])
    || new Set(d.specs.map(s => s.rateLimitFingerprint)).size !== 14
    || new Set(d.specs.map(s => s.slipNo)).size !== 14
    || d.specs.some(s => s.rateLimitFingerprint === s.accessMatrixFingerprint))
    errs.push('shape');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  const ok = (n, matched, exposed, suppressed, partial) => { const s = sc[n];
    if (!s?.valid || s.matched !== matched || s.exposed !== exposed
      || s.suppressed !== suppressed || s.partialRateLimit !== partial
      || s.limited !== false || s.enforced !== false || s.closed !== false) errs.push(n); };
  ok('full-registered-masked', 11, 11, 3, false);
  ok('empty-unregistered-masked', 12, 12, 2, false);
  ok('all-completed-masked', 12, 12, 2, false);
  ok('frontier-completed-masked', 10, 10, 4, false);
  ok('partial-three', 0, 0, 3, true);
  ok('full-commander', 14, 14, 0, false);
  ok('summary-james', 0, 0, 0, false);
  ok('summary-commander', 0, 0, 0, false);
  for (const n of ['seat-quota-at-cap', 'registrar-quota-at-cap',
    'commander-quota-at-cap', 'james-quota-at-cap', 'heavy-op-at-cap',
    'crypto-op-at-cap', 'global-at-cap-priority', 'nonpriority-at-reserve-edge',
    'window-300-scaled', 'window-3600-scaled', 'burst-at-capacity',
    'output-fields-subset', 'rate-boundary', 'verify-exact'])
    ok(n, 11, 11, 3, false);
  ok('night-queue', 0, 0, 0, false);
  ok('offline-queue', 0, 0, 0, false);
  const q = sc['full-registered-masked']?.quota;
  if (!q || q.seatQuotaTotal !== 210 || q.operationQuotaTotal !== 780
    || q.globalQuota !== 120 || q.reserveQuota !== 24 || q.windowSeconds !== 60
    || q.usageTotal !== 1 || q.seatCount !== 9 || q.operationCount !== 31
    || q.exceededCount !== 0 || q.retryAfterSeconds !== 0
    || sc['full-registered-masked']?.upstreamSummary?.ready !== 2
    || sc['full-registered-masked']?.upstreamSummary?.['registered-waiting-deps'] !== 12
    || sc['empty-unregistered-masked']?.upstreamSummary?.unregistered !== 14
    || sc['all-completed-masked']?.upstreamSummary?.completed !== 14) errs.push('quota-state');
  if (sc['global-at-cap-priority']?.quota?.usageTotal !== 120) errs.push('global-cap');
  if (sc['window-300-scaled']?.quota?.globalQuota !== 600
    || sc['window-3600-scaled']?.quota?.globalQuota !== 7200) errs.push('window-scale');
  if (sc['verify-exact']?.verify?.exact !== true
    || sc['verify-exact']?.verify?.mismatched?.length !== 0) errs.push('verify-exact');
  if (sc['summary-james']?.summary?.ready !== '<3') errs.push('summary');
  if (!sc['night-queue']?.queued || !sc['offline-queue']?.queued) errs.push('queued');
  if (sc['duplicate-idempotent']?.duplicates !== 1 || !sc['duplicate-idempotent']?.valid)
    errs.push('dup');
  for (const n of BLOCKED) if (sc[n]?.valid) errs.push(n + '-not-blocked');
  if (d.trueState.registered !== 0 || d.trueState.limited !== 0
    || d.trueState.enforced !== 0 || d.trueState.counted !== 0
    || d.executable !== false || d.ruling !== null) errs.push('true-state');
  for (const k of Object.keys(d.flags)) if (d.flags[k] !== false) errs.push('flag:' + k);
  return errs;
}
export function renderPage(d) {
  const q = d.scenarios.find(s => s.name === 'full-registered-masked')?.quota;
  return `# 备份回执派单登记限流配额前置包(未发送)\n\n14单预期回执${d.expectedReceipts}封,三层配额席位总${q?.seatQuotaTotal}/操作总${q?.operationQuotaTotal}/全局${q?.globalQuota}每分钟(优先保留${q?.reserveQuota})仍limited=false未真限流,真登记0真限流0真派发0,席位不一致${d.seatInconsistent}封未裁,四证${d.fourEvidence}。配额齐≠已限流≠已执行≠已销账。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--limit', '--enforce', '--register', '--dispatch', '--execute', '--close', '--delete', '--persist', '--send'].includes(x))) {
    console.error('refused: precondition only, no limit/enforce/register/dispatch/delete/send'); process.exit(2); }
  const d = await buildReceiptDispatchRegistrationRateLimit();
  const errs = validateReceiptDispatchRegistrationRateLimit(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-rate-limit-quota-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-rate-limit-quota-precondition-page-2026-12-23.md'), renderPage(d));
  }
  const q = d.scenarios.find(s => s.name === 'full-registered-masked')?.quota;
  console.log(JSON.stringify({ slips: d.slipCount, expectedReceipts: d.expectedReceipts,
    expectedEvents: d.expectedEvents, frontier: d.frontier,
    totalFingerprint: d.totalFingerprint, quota: q, errs,
    scenes: d.scenarios.map(s => `${s.name}:valid=${s.valid},matched=${s.matched}`) }));
  process.exit(1); // 四证0/4报警态
}
