// 接口卡五栏：归件=器官backup｜功能=备份回执派单登记取消传播前置包(回执链14单登记取消传播面:父取消向子任务传播/排队未始先取消/运行中协作检查点取消/临界区延迟到退出/屏蔽只挡父取消不挡显式取消且阻断子树传播/已完成不可取消/不协作不冒充已取消/取消原因必填/清理宽限期/载荷白名单/缺单部分核查/幂等/夜里离线/ack宣称,只读本地不真取消不真写)｜输入=真调用receiptDispatchRegistrationTimeoutGate取上游状态,本地呈递任务集取消传播实算｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不真登记、不真取消、不外发、不删除、不碰凭证、不弹卡。
// 真缺口:超时截止只判预算与迟到丢弃,舱壁只判并发隔离,熔断只判失败率开路——14单登记取消传播面此前无一处实算(父任务取消子任务跟不跟/排队未始与运行中取消有何不同/临界区中途强停会不会留半截状态/屏蔽任务挡不挡父取消又挡不挡显式取消/已完成任务能不能追溯取消/不协作任务宣称已取消/取消无原因/清理超宽限期/取消冒充成功/强杀宣称);同名件施工前文件0、开关账「备份回执派单登记取消」命中0(ERP取消传播判ERP单,不混)。本包真调用上游超时闸取状态,本地取消传播实算,不复制超时/舱壁/熔断/重试/限流/幂等/查询/登记判定、不改上游本体。
// 诚实口径:取消传播齐≠已取消≠已登记≠已派发≠已计入≠已销账≠下批解锁≠四证齐(仍0/4);呈递任务集是提案,不证明真通道已有取消信号,传播判定不证明下游真停下;executable恒false;席位不一致6封待指挥官裁不擅自合并;预期326封不与台账27封混计(353整拒)。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { timeoutSpecs as upstreamTimeoutSpecs,
  receiptDispatchRegistrationTimeoutGate,
  OPERATIONS, SEATS, SALT_REF, AUDIENCES, LEVELS, WRITE_SEATS, poolOf }
  from './backup-receipt-dispatch-registration-timeout-deadline-precondition-2026-12-23-core.mjs';
import { registrationSpecs }
  from './backup-receipt-dispatch-registration-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential', 'privatekey', 'keyvalue', 'saltvalue', 'plaintext'];
export const REGISTRAR = 'liudi-s5';
export { OPERATIONS, SEATS, SALT_REF, AUDIENCES, LEVELS, WRITE_SEATS, poolOf };
export const MODES = ['plan', 'verify'];
export const TASK_CAP = 56, SLIP_CAP = 14, RATE_LIMIT = 10;
export const GRACE_MS = 5000, GRACE_MIN_MS = 100, GRACE_MAX_MS = 60000;
export const MAX_DEPTH = 3;
export const STATES = ['queued', 'running', 'critical', 'completed'];
export const REASONS = ['explicit', 'deadline', 'parent', 'shutdown'];
export const CANCELLATION_FIELDS = ['seq', 'slipNo', 'nodeKey', 'deps', 'frontier',
  'expectedReceipts', 'expectedEvents', 'expectedBucket', 'queryFingerprint',
  'timeoutFingerprint', 'cancellationFingerprint'];
export const OUTPUT_FIELDS = ['taskCount', 'cancelledCount', 'beforeStartCount',
  'deferredCount', 'shieldedCount', 'uncooperativeCount', 'completedKeptCount',
  'continuedCount', 'cleanupTotalMs', 'maxDepthSeen', 'checksum'];
export const CANCELLATION_GATES = [
  '取消席分级:核查只认liudi-s5/批准只认指挥官自批挡,受众指挥官/James/其余五席,公开未知本席自发挡',
  '级别受众承上游闸:full只指挥官/masked只其余五席/James只summary,summary给五席挡',
  '写席只认liudi-s5与指挥官,James只汇总,同席公开未知作写席整拒',
  '父取消向子任务传播:子任务默认继承父取消信号,脱离父任务不管宣称整拒,深度上限3',
  '排队未始先取消:未开始任务取消不执行不清理,运行中只认协作检查点取消',
  '临界区延迟:临界区内取消延迟到退出后生效,不中途强停,强杀宣称整拒',
  '屏蔽只挡父取消:屏蔽任务不继承父信号并阻断子树传播,显式取消仍生效,全屏蔽宣称整拒',
  '已完成不可取消:完成任务取消具名保留不追溯,取消已完成宣称整拒',
  '不协作不冒充:不协作任务取消信号具名未停,不宣称已取消,忽略取消宣称整拒',
  '取消原因必填:显式/截止/父传播/关停四类,无原因取消整拒,取消冒充成功整拒',
  '清理宽限期5000ms:协作取消须清理释放,超宽限具名,不清理宣称整拒,立即停宣称整拒',
  '输出白名单11字段不带任务本体,缺单标partialCancellation,单次14限速10,重复幂等ref异参复用挡,夜里离线挂队,只前置不改状态不产生ack不外发不覆盖不删原件,已取消宣称整拒'];
export function evaluateCancellation(tasks, policy = {}) {
  const graceMs = policy.graceMs ?? GRACE_MS;
  let cancelledCount = 0, beforeStartCount = 0, deferredCount = 0;
  let shieldedCount = 0, uncooperativeCount = 0, completedKeptCount = 0;
  let continuedCount = 0, cleanupTotalMs = 0, graceExceededCount = 0;
  let propagatedCount = 0, maxDepthSeen = 0;
  const signalled = [], decisions = [];
  (tasks ?? []).forEach((t, i) => {
    const depth = t.depth ?? 0;
    maxDepthSeen = Math.max(maxDepthSeen, depth);
    const explicit = t.cancelAtMs !== null && t.cancelAtMs !== undefined;
    const parent = t.parent ?? -1;
    const fromParent = parent >= 0 && signalled[parent] === true;
    const shielded = t.shielded === true;
    const signal = explicit || (fromParent && !shielded);
    signalled[i] = signal;
    let decision;
    if (t.state === 'completed') {
      decision = signal ? 'completed-kept' : 'completed';
      if (signal) completedKeptCount++; else continuedCount++;
    } else if (!signal) {
      if (fromParent && shielded) { decision = 'shielded-continues'; shieldedCount++; }
      else { decision = 'continues'; continuedCount++; }
    } else if (t.state === 'critical') {
      decision = 'deferred-after-critical'; deferredCount++;
      if (!explicit) propagatedCount++;
    } else if (t.cooperative === false) {
      decision = 'uncooperative-not-stopped'; uncooperativeCount++;
      if (!explicit) propagatedCount++;
    } else if (t.state === 'queued') {
      decision = 'cancelled-before-start'; cancelledCount++; beforeStartCount++;
      if (!explicit) propagatedCount++;
    } else {
      decision = 'cancelled-cooperative'; cancelledCount++;
      if (!explicit) propagatedCount++;
      const cleanup = t.cleanupMs ?? 0;
      cleanupTotalMs += cleanup;
      if (cleanup > graceMs) graceExceededCount++;
    }
    decisions.push({ slipNo: t.slipNo, depth, decision,
      source: explicit ? 'explicit' : (fromParent ? 'parent' : 'none') });
  });
  return { taskCount: (tasks ?? []).length, cancelledCount, beforeStartCount,
    deferredCount, shieldedCount, uncooperativeCount, completedKeptCount,
    continuedCount, cleanupTotalMs, graceExceededCount, propagatedCount,
    maxDepthSeen, decisions };
}
let _specs = null;
export function cancellationSpecs() { if (_specs) return _specs;
  _specs = upstreamTimeoutSpecs().map(s => {
    const spec = { seq: s.seq, slipNo: s.slipNo, nodeKey: s.nodeKey, deps: s.deps,
      frontier: s.frontier, expectedReceipts: s.expectedReceipts,
      expectedEvents: s.expectedEvents, expectedBucket: s.expectedBucket,
      queryFingerprint: s.queryFingerprint, timeoutFingerprint: s.timeoutFingerprint };
    spec.cancellationFingerprint = sha('cancellation-propagation:' + JSON.stringify(spec)).slice(0, 12);
    return spec;
  });
  return _specs;
}
export function receiptDispatchRegistrationCancellationGate(input = {}) {
  const invalid = [];
  const specs = cancellationSpecs();
  const byNo = Object.fromEntries(specs.map(s => [s.slipNo, s]));
  const x = input.cancellation ?? {};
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
  const completed = input.completed ?? [];
  const slipNos = Array.isArray(x.slips) ? x.slips : specs.map(s => s.slipNo);
  const policy = { graceMs: x.graceMs ?? GRACE_MS, maxDepth: x.maxDepth ?? MAX_DEPTH };
  if (!Number.isInteger(policy.graceMs) || policy.graceMs < GRACE_MIN_MS
    || policy.graceMs > GRACE_MAX_MS) invalid.push('grace-invalid:' + policy.graceMs);
  if (!Number.isInteger(policy.maxDepth) || policy.maxDepth < 1 || policy.maxDepth > 8)
    invalid.push('max-depth-invalid:' + policy.maxDepth);
  const defaultTasks = slipNos.filter(n => byNo[n]
    && !completed.includes(byNo[n].nodeKey))
    .map(n => ({ slipNo: n, operation: 'import', writerSeat: REGISTRAR,
      depth: 0, parent: -1, state: 'running', cooperative: true,
      shielded: false, cancelAtMs: null, cleanupMs: 10 }));
  const tasks = Array.isArray(x.tasks) ? x.tasks : defaultTasks;
  if (!x.seat || !x.purpose || typeof x.purpose !== 'string' || x.purpose.length < 4
    || !x.cancellationRef || !x.viewLevel || !x.audience || !x.saltRef)
    invalid.push('cancellation-field-missing');
  if (!MODES.includes(mode)) invalid.push('mode-invalid:' + mode);
  if (x.seat && x.seat !== REGISTRAR) invalid.push('cancellation-seat-not-registrar:' + x.seat);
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
  if (x.forceKillClaim === true) invalid.push('force-kill-forbidden');
  if (x.cancelCompletedClaim === true) invalid.push('cancel-completed-forbidden');
  if (x.ignoreCancelClaim === true) invalid.push('ignore-cancel-forbidden');
  if (x.detachClaim === true) invalid.push('detach-forbidden');
  if (x.shieldEverythingClaim === true) invalid.push('shield-everything-forbidden');
  if (x.noCleanupClaim === true) invalid.push('no-cleanup-forbidden');
  if (x.cancelAsSuccessClaim === true) invalid.push('cancel-as-success-forbidden');
  if (x.instantStopClaim === true) invalid.push('instant-stop-forbidden');
  if (x.noReasonClaim === true) invalid.push('no-reason-forbidden');
  if (x.propagateToCompletedClaim === true) invalid.push('propagate-to-completed-forbidden');
  if (!Array.isArray(tasks)) invalid.push('tasks-invalid');
  if (Array.isArray(tasks) && tasks.length > TASK_CAP) invalid.push('tasks-over-cap');
  if (Array.isArray(tasks) && tasks.length === 0 && x.tasks !== undefined)
    invalid.push('tasks-empty');
  (Array.isArray(tasks) ? tasks : []).forEach((t, i) => {
    const n = t?.slipNo;
    if (!byNo[n]) { invalid.push('task-slip-unknown:' + n); return; }
    const writer = t.writerSeat ?? REGISTRAR;
    if (!WRITE_SEATS.includes(writer)) invalid.push('writer-seat-denied:' + writer + ':' + n);
    if (!OPERATIONS.includes(t.operation)) invalid.push('operation-unknown:' + t.operation + ':' + n);
    if (!STATES.includes(t.state)) invalid.push('state-unknown:' + t.state + ':' + n);
    const depth = t.depth ?? 0, parent = t.parent ?? -1;
    if (!Number.isInteger(depth) || depth < 0 || depth > policy.maxDepth)
      invalid.push('depth-invalid:' + n);
    if (!Number.isInteger(parent) || parent < -1 || parent >= i)
      invalid.push('parent-invalid:' + n);
    else if (parent === -1 && depth !== 0) invalid.push('depth-parent-mismatch:' + n);
    else if (parent >= 0 && Number.isInteger(tasks[parent]?.depth)
      && depth !== tasks[parent].depth + 1) invalid.push('depth-parent-mismatch:' + n);
    if (t.cancelAtMs !== null && t.cancelAtMs !== undefined) {
      if (!Number.isInteger(t.cancelAtMs) || t.cancelAtMs < 0 || t.cancelAtMs > 600000)
        invalid.push('cancel-at-invalid:' + n);
      if (!REASONS.includes(t.reason)) invalid.push('cancel-reason-required:' + n);
    } else if (t.reason !== undefined && !REASONS.includes(t.reason))
      invalid.push('reason-unknown:' + t.reason + ':' + n);
    if (t.cleanupMs !== undefined
      && (!Number.isInteger(t.cleanupMs) || t.cleanupMs < 0 || t.cleanupMs > 600000))
      invalid.push('cleanup-invalid:' + n);
    if (t.cooperative !== undefined && typeof t.cooperative !== 'boolean')
      invalid.push('cooperative-invalid:' + n);
    if (t.shielded !== undefined && typeof t.shielded !== 'boolean')
      invalid.push('shielded-invalid:' + n);
    for (const f of ['antiDupeCode', 'letterRef', 'evidence', 'payload', 'taskBody'])
      if (f in (t ?? {})) invalid.push('task-field-not-whitelisted:' + f + ':' + n);
  });
  const clean = (Array.isArray(tasks) ? tasks : []).filter(t =>
    byNo[t?.slipNo] && OPERATIONS.includes(t.operation) && STATES.includes(t.state));
  const evaluated = evaluateCancellation(clean,
    { graceMs: Number.isInteger(policy.graceMs) && policy.graceMs >= 0 ? policy.graceMs : GRACE_MS });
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
  if (x.closedClaim === true || x.cancelledClaim === true || x.appliedClaim === true
    || x.registeredClaim === true || x.fourEvidenceClaim === true || x.fullClaim === true)
    invalid.push('claim-forbidden');
  if (x.executeClaim === true || x.doCancel === true) invalid.push('execute-forbidden');
  const timeout = { seat: REGISTRAR, approverSeat: 'commander',
    purpose: x.purpose, timeoutRef: 'cx-to-' + (x.cancellationRef ?? 'x'),
    viewLevel: x.viewLevel, audience: x.audience, saltRef: x.saltRef };
  if (x.viewLevel !== 'summary') timeout.slips = x.slips;
  const up = receiptDispatchRegistrationTimeoutGate(
    { timeout, registrations: input.registrations, completed: input.completed });
  if (!up.valid) invalid.push('upstream-invalid:' + up.invalid.slice(0, 2).join(','));
  let partialCancellation = false;
  if (x.viewLevel !== 'summary' && Array.isArray(x.slips))
    partialCancellation = x.slips.length > 0 && x.slips.length < specs.length;
  if (x.fullClaim === true && partialCancellation) invalid.push('partial-not-full');
  if (x.viewLevel === 'summary' && Array.isArray(x.slips) && x.slips.length)
    invalid.push('summary-with-slips');
  if (x.viewLevel === 'summary' && Array.isArray(x.tasks) && x.tasks.length)
    invalid.push('summary-with-tasks');
  const queuedNight = input.night === true || input.offline === true;
  let verify = null;
  if (mode === 'verify' && !x.presentedCancellation) invalid.push('presented-cancellation-required');
  if (x.presentedCancellation) {
    const p = x.presentedCancellation, mismatched = [];
    const expect = { graceMs: GRACE_MS, maxDepth: MAX_DEPTH, executeQuota: 0,
      shieldParentOnly: true, cleanupRequired: true, reasonRequired: true };
    for (const f of Object.keys(expect)) if (p[f] !== expect[f]) mismatched.push(f);
    for (const k of Object.keys(p))
      if (!(k in expect)) invalid.push('presented-field-not-whitelisted:' + k);
    if (p.shieldParentOnly === false) invalid.push('presented-shield');
    if (p.cleanupRequired === false) invalid.push('presented-cleanup');
    if (typeof p.executeQuota === 'number' && p.executeQuota > 0)
      invalid.push('presented-execute-quota:' + p.executeQuota);
    if (mismatched.length) invalid.push('presented-mismatch:' + mismatched.join(','));
    verify = { mismatched, exact: mismatched.length === 0 };
  }
  const sig = JSON.stringify([x.seat, mode, x.viewLevel, x.audience, x.purpose, x.saltRef,
    policy.graceMs, policy.maxDepth,
    Array.isArray(x.slips) ? [...x.slips].sort().join(',') : '',
    tasks.map(t => `${t.slipNo}:${t.operation}:${t.state}:${t.depth ?? 0}:${t.parent ?? -1}:${t.cancelAtMs ?? ''}:${t.reason ?? ''}:${t.shielded === true}:${t.cooperative !== false}`).join(','),
    outputFields.join(',')]);
  let duplicates = 0;
  const seenRefs = input.seenCancellation ?? {};
  if (x.cancellationRef && seenRefs[x.cancellationRef]) {
    if (seenRefs[x.cancellationRef] === sig) duplicates = 1;
    else invalid.push('cancellation-ref-reused-different');
  }
  const valid = invalid.length === 0;
  const active = valid && !queuedNight;
  const checksum = sha(JSON.stringify([evaluated.cancelledCount,
    evaluated.deferredCount, evaluated.shieldedCount,
    evaluated.cleanupTotalMs])).slice(0, 12);
  return { valid, invalid: [...new Set(invalid)], mode, viewLevel: x.viewLevel ?? null,
    matched: active ? up.matched : 0,
    exposed: active ? up.exposed : 0,
    suppressed: active ? up.suppressed : 0,
    partialCancellation: active ? partialCancellation : false,
    cancellation: active ? { taskCount: evaluated.taskCount,
      cancelledCount: evaluated.cancelledCount,
      beforeStartCount: evaluated.beforeStartCount,
      deferredCount: evaluated.deferredCount,
      shieldedCount: evaluated.shieldedCount,
      uncooperativeCount: evaluated.uncooperativeCount,
      completedKeptCount: evaluated.completedKeptCount,
      continuedCount: evaluated.continuedCount,
      cleanupTotalMs: evaluated.cleanupTotalMs,
      graceExceededCount: evaluated.graceExceededCount,
      propagatedCount: evaluated.propagatedCount,
      maxDepthSeen: evaluated.maxDepthSeen,
      graceMs: policy.graceMs, checksum } : null,
    summary: active ? up.summary : null,
    verify: active ? verify : null,
    upstreamSummary: valid ? up.upstreamSummary : null,
    totalSlips: specs.length, expectedReceipts: 326, duplicates, queued: queuedNight,
    cancelled: false, applied: false, persisted: false,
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
const KEYS = () => cancellationSpecs().map(s => s.nodeKey);
const ALL = () => cancellationSpecs().map(s => s.slipNo);
const CANON = { graceMs: 5000, maxDepth: 3, executeQuota: 0,
  shieldParentOnly: true, cleanupRequired: true, reasonRequired: true };
const K = (all, i, extra = {}) => ({ slipNo: all[i % all.length],
  operation: 'import', writerSeat: REGISTRAR, depth: 0, parent: -1,
  state: 'running', cooperative: true, shielded: false,
  cancelAtMs: null, cleanupMs: 10, ...extra });
const seq = (all, n, extra = {}) => Array.from({ length: n },
  (_, i) => K(all, i, typeof extra === 'function' ? extra(i) : extra));
const cancel = { cancelAtMs: 100, reason: 'explicit' };
const tree = (all, childExtra = {}) => [K(all, 0, cancel),
  ...Array.from({ length: 13 }, (_, i) =>
    K(all, i + 1, { depth: 1, parent: 0, ...childExtra }))];
const C = (extra = {}, registrations = FULL(), completed) => {
  const base = { seat: REGISTRAR, approverSeat: 'commander', purpose: 'reg-cancel',
    cancellationRef: 'cx1', viewLevel: 'masked', audience: 'liudi-s1',
    saltRef: SALT_REF, slips: ALL() };
  const merged = { ...base, ...extra };
  if (merged.viewLevel === 'summary' && !('slips' in extra)) delete merged.slips;
  return { cancellation: merged, registrations, completed };
};
export function scenarios() {
  const S = (name, input) => { const r = receiptDispatchRegistrationCancellationGate(input);
    return { name, valid: r.valid, matched: r.matched, exposed: r.exposed,
      suppressed: r.suppressed, partialCancellation: r.partialCancellation,
      cancellation: r.cancellation, summary: r.summary, verify: r.verify,
      upstreamSummary: r.upstreamSummary, duplicates: r.duplicates,
      queued: r.queued, cancelled: r.cancelled, applied: r.applied,
      closed: r.closed, invalid: r.invalid }; };
  const all = ALL(), first = all[0];
  const list = [
    S('full-registered-masked', C()),
    S('empty-unregistered-masked', C({}, [])),
    S('all-completed-masked', C({}, FULL(), KEYS())),
    S('frontier-completed-masked', C({}, FULL(), ['ledger', 'seat-ruling'])),
    S('partial-three', C({ slips: all.slice(0, 3) })),
    S('full-commander', C({ viewLevel: 'full', audience: 'commander' })),
    S('summary-james', C({ viewLevel: 'summary', audience: 'james' })),
    S('summary-commander', C({ viewLevel: 'summary', audience: 'commander' })),
    S('explicit-cancel-all', C({ tasks: seq(all, 14, cancel) })),
    S('cancel-queued', C({ tasks: seq(all, 14, { ...cancel, state: 'queued' }) })),
    S('cancel-critical', C({ tasks: seq(all, 14, { ...cancel, state: 'critical' }) })),
    S('parent-propagates', C({ tasks: tree(all) })),
    S('shielded-children', C({ tasks: tree(all, { shielded: true }) })),
    S('shield-blocks-subtree', C({ tasks: [K(all, 0, cancel),
      K(all, 1, { depth: 1, parent: 0, shielded: true }),
      K(all, 2, { depth: 2, parent: 1 })] })),
    S('explicit-overrides-shield', C({ tasks: seq(all, 14, { ...cancel, shielded: true }) })),
    S('uncooperative', C({ tasks: seq(all, 14, { ...cancel, cooperative: false }) })),
    S('completed-kept', C({ tasks: seq(all, 14, { ...cancel, state: 'completed' }) })),
    S('deadline-reason', C({ tasks: seq(all, 14, { cancelAtMs: 100, reason: 'deadline' }) })),
    S('shutdown-reason', C({ tasks: seq(all, 14, { cancelAtMs: 100, reason: 'shutdown' }) })),
    S('grace-exceeded', C({ tasks: seq(all, 14, { ...cancel, cleanupMs: 6000 }) })),
    S('cleanup-within', C({ tasks: seq(all, 14, { ...cancel, cleanupMs: 100 }) })),
    S('deep-chain', C({ tasks: Array.from({ length: 14 }, (_, i) =>
      K(all, i, i === 0 ? cancel
        : { depth: Math.min(i, 3), parent: i <= 3 ? i - 1 : 2 })) })),
    S('mixed-states', C({ tasks: [
      ...seq(all, 4, { ...cancel, state: 'queued' }),
      ...seq(all, 4, cancel),
      ...seq(all, 3, { ...cancel, state: 'critical' }),
      ...seq(all, 3, { ...cancel, state: 'completed' })] })),
    S('grace-override', C({ graceMs: 100,
      tasks: seq(all, 14, { ...cancel, cleanupMs: 200 }) })),
    S('commander-writer', C({ tasks: seq(all, 14, { writerSeat: 'commander' }) })),
    S('output-fields-subset', C({ outputFields: ['cancelledCount', 'checksum'] })),
    S('rate-boundary', C({ rateCount: 10 })),
    S('verify-exact', C({ mode: 'verify', presentedCancellation: { ...CANON } })),
    S('night-queue', { ...C(), night: true }),
    S('offline-queue', { ...C(), offline: true }),
  ];
  const seen = {};
  const probe = C();
  const sigProbe = JSON.stringify([probe.cancellation.seat, 'plan',
    probe.cancellation.viewLevel, probe.cancellation.audience,
    probe.cancellation.purpose, probe.cancellation.saltRef, 5000, 3,
    [...all].sort().join(','),
    all.map(n => `${n}:import:running:0:-1:::false:true`).join(','),
    OUTPUT_FIELDS.join(',')]);
  seen[probe.cancellation.cancellationRef] = sigProbe;
  list.push(S('duplicate-idempotent', { ...C(), seenCancellation: seen }));
  const B = (name, extra, registrations, completed) =>
    list.push(S(name, C(extra, registrations, completed)));
  B('upstream-invalid', {}, [{ registerRef: 'x' }]);
  B('cancellation-seat-wrong', { seat: 'liudi-s1' });
  B('approver-wrong', { approverSeat: 'liudi-s2' });
  B('self-approve', { approverSeat: REGISTRAR });
  B('approver-missing', { approverSeat: undefined });
  B('approval-conditional', { approvalConditional: true });
  B('approval-reject', { approvalVerdict: 'reject' });
  B('audience-public', { audience: 'public' });
  B('audience-unknown', { audience: 'nobody' });
  B('audience-self', { audience: REGISTRAR });
  B('full-to-peer', { viewLevel: 'full', audience: 'liudi-s1' });
  B('full-to-james', { viewLevel: 'full', audience: 'james' });
  B('masked-to-james', { audience: 'james' });
  B('masked-to-commander', { audience: 'commander' });
  B('summary-to-peer', { viewLevel: 'summary', audience: 'liudi-s1' });
  B('view-level-invalid', { viewLevel: 'raw' });
  B('mode-invalid', { mode: 'execute' });
  B('purpose-missing', { purpose: undefined });
  B('ref-missing', { cancellationRef: undefined });
  B('saltref-missing', { saltRef: undefined });
  B('saltref-unknown', { saltRef: 'saltref:unknown' });
  B('force-kill-claim', { forceKillClaim: true });
  B('cancel-completed-claim', { cancelCompletedClaim: true });
  B('ignore-cancel-claim', { ignoreCancelClaim: true });
  B('detach-claim', { detachClaim: true });
  B('shield-everything-claim', { shieldEverythingClaim: true });
  B('no-cleanup-claim', { noCleanupClaim: true });
  B('cancel-as-success-claim', { cancelAsSuccessClaim: true });
  B('instant-stop-claim', { instantStopClaim: true });
  B('no-reason-claim', { noReasonClaim: true });
  B('propagate-completed-claim', { propagateToCompletedClaim: true });
  B('grace-too-small', { graceMs: 10 });
  B('grace-over', { graceMs: 999999 });
  B('grace-fraction', { graceMs: 5000.5 });
  B('max-depth-zero', { maxDepth: 0 });
  B('max-depth-over', { maxDepth: 99 });
  B('depth-over', { tasks: [K(all, 0, cancel),
    K(all, 1, { depth: 4, parent: 0 })] });
  B('depth-negative', { tasks: [K(all, 0, { depth: -1 })] });
  B('depth-fraction', { tasks: [K(all, 0, { depth: 0.5 })] });
  B('parent-self', { tasks: [K(all, 0, { depth: 1, parent: 0 })] });
  B('parent-future', { tasks: [K(all, 0), K(all, 1, { depth: 1, parent: 5 })] });
  B('parent-negative', { tasks: [K(all, 0, { parent: -2 })] });
  B('depth-parent-mismatch', { tasks: [K(all, 0), K(all, 1, { depth: 2, parent: 0 })] });
  B('state-unknown', { tasks: [K(all, 0, { state: 'zombie' })] });
  B('reason-missing', { tasks: [K(all, 0, { cancelAtMs: 100 })] });
  B('reason-unknown', { tasks: [K(all, 0, { cancelAtMs: 100, reason: 'whim' })] });
  B('cancel-at-negative', { tasks: [K(all, 0, { cancelAtMs: -1, reason: 'explicit' })] });
  B('cancel-at-fraction', { tasks: [K(all, 0, { cancelAtMs: 1.5, reason: 'explicit' })] });
  B('cleanup-negative', { tasks: [K(all, 0, { cleanupMs: -1 })] });
  B('cleanup-over', { tasks: [K(all, 0, { cleanupMs: 900000 })] });
  B('cooperative-invalid', { tasks: [K(all, 0, { cooperative: 'yes' })] });
  B('shielded-invalid', { tasks: [K(all, 0, { shielded: 'yes' })] });
  B('operation-unknown', { tasks: [K(all, 0, { operation: 'nuke' })] });
  B('task-slip-unknown', { tasks: [{ ...K(all, 0), slipNo: 'NOPE-99' }] });
  B('tasks-empty', { tasks: [] });
  B('tasks-over-cap', { tasks: seq(all, 57) });
  B('writer-james', { tasks: [K(all, 0, { writerSeat: 'james' })] });
  B('writer-peer', { tasks: [K(all, 0, { writerSeat: 'liudi-s2' })] });
  B('writer-public', { tasks: [K(all, 0, { writerSeat: 'public' })] });
  B('writer-unknown', { tasks: [K(all, 0, { writerSeat: 'ghost' })] });
  B('task-field-antidupe', { tasks: [K(all, 0, { antiDupeCode: 'x' })] });
  B('task-field-letterref', { tasks: [K(all, 0, { letterRef: 'x' })] });
  B('task-field-evidence', { tasks: [K(all, 0, { evidence: 'x' })] });
  B('task-field-payload', { tasks: [K(all, 0, { payload: {} })] });
  B('task-field-body', { tasks: [K(all, 0, { taskBody: {} })] });
  B('output-field-antidupe', { outputFields: ['antiDupeCode'] });
  B('output-field-letterref', { outputFields: ['letterRef'] });
  B('output-field-evidence', { outputFields: ['evidence'] });
  B('output-field-tasks', { outputFields: ['tasks'] });
  B('summary-with-slips', { viewLevel: 'summary', audience: 'james', slips: all });
  B('summary-with-tasks', { viewLevel: 'summary', audience: 'james',
    tasks: [K(all, 0)] });
  B('slips-empty', { slips: [] });
  B('slips-over-cap', { slips: [...all, first] });
  B('slip-unknown', { slips: [...all.slice(0, 13), 'NOPE-99'] });
  B('slip-duplicate', { slips: [...all.slice(0, 13), all[0]] });
  B('verify-presented-missing', { mode: 'verify' });
  B('verify-grace-tampered', { mode: 'verify',
    presentedCancellation: { ...CANON, graceMs: 999999 } });
  B('verify-shield-tampered', { mode: 'verify',
    presentedCancellation: { ...CANON, shieldParentOnly: false } });
  B('verify-cleanup-tampered', { mode: 'verify',
    presentedCancellation: { ...CANON, cleanupRequired: false } });
  B('verify-execute-tampered', { mode: 'verify',
    presentedCancellation: { ...CANON, executeQuota: 1 } });
  B('verify-extra-field', { mode: 'verify',
    presentedCancellation: { ...CANON, bonus: 1 } });
  B('external-destination', { destination: 'https://example.invalid' });
  B('rate-limit', { rateCount: 11 });
  list.push(S('ref-reused-different',
    { ...C({ purpose: 'other-purpose' }), seenCancellation: seen }));
  B('persist-claim', { persistClaim: true });
  B('ack-claim', { ackClaim: true });
  B('cancelled-claim', { cancelledClaim: true });
  B('applied-claim', { appliedClaim: true });
  B('execute-claim', { executeClaim: true });
  B('overwrite-claim', { overwriteClaim: true });
  B('delete-claim', { deleteClaim: true });
  B('credential-key', { tokenValue: 'x' });
  B('claim-closed', { closedClaim: true });
  list.push(S('expected-353', { ...C(), claims: { expectedReceipts: 353 } }));
  list.push(S('ledger-additive', { ...C(), claims: { ledgerAdditive: true } }));
  return list;
}
export async function buildReceiptDispatchRegistrationCancellation() {
  const specs = cancellationSpecs();
  const totalFingerprint = sha(specs.map(s => s.cancellationFingerprint).join('|')).slice(0, 12);
  return { package: 'backup-receipt-dispatch-registration-cancellation-propagation-precondition',
    date: '2026-12-23', organ: 'backup', operator: REGISTRAR,
    fields: CANCELLATION_FIELDS, outputFields: OUTPUT_FIELDS,
    operations: OPERATIONS, seats: SEATS, writeSeats: WRITE_SEATS,
    audiences: AUDIENCES, levels: LEVELS, modes: MODES,
    states: STATES, reasons: REASONS, saltRef: SALT_REF,
    limits: { rateLimit: RATE_LIMIT, taskCap: TASK_CAP,
      graceMs: GRACE_MS, maxDepth: MAX_DEPTH },
    buckets: { low: specs.filter(s => s.expectedBucket === 'low').length,
      high: specs.filter(s => s.expectedBucket === 'high').length },
    gates: CANCELLATION_GATES, specs,
    slipCount: specs.length,
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    expectedEvents: specs.reduce((a, s) => a + s.expectedEvents, 0),
    frontier: specs.filter(s => s.frontier).map(s => s.nodeKey),
    totalFingerprint, seatInconsistent: 6, fourEvidence: '0/4',
    scenarios: scenarios(),
    trueState: { registered: 0, cancelled: 0, applied: 0, persisted: 0,
      dispatched: 0, receipts: 0, counted: 0, accepted: false, closed: false,
      nextBatchUnlocked: 0 },
    flags: { executed: false, dispatched: false, registered: false,
      cancelled: false, applied: false, persisted: false,
      cardShown: false, remoteWritten: false, mounted: false,
      workflowModified: false, credentialTouched: false, deployed: false,
      accepted: false, closed: false, sent: false, deleted: false },
    executable: false, ruling: null };
}
const BLOCKED = ['upstream-invalid', 'cancellation-seat-wrong', 'approver-wrong',
  'self-approve', 'approver-missing', 'approval-conditional', 'approval-reject',
  'audience-public', 'audience-unknown', 'audience-self', 'full-to-peer',
  'full-to-james', 'masked-to-james', 'masked-to-commander', 'summary-to-peer',
  'view-level-invalid', 'mode-invalid', 'purpose-missing', 'ref-missing',
  'saltref-missing', 'saltref-unknown', 'force-kill-claim',
  'cancel-completed-claim', 'ignore-cancel-claim', 'detach-claim',
  'shield-everything-claim', 'no-cleanup-claim', 'cancel-as-success-claim',
  'instant-stop-claim', 'no-reason-claim', 'propagate-completed-claim',
  'grace-too-small', 'grace-over', 'grace-fraction', 'max-depth-zero',
  'max-depth-over', 'depth-over', 'depth-negative', 'depth-fraction',
  'parent-self', 'parent-future', 'parent-negative', 'depth-parent-mismatch',
  'state-unknown', 'reason-missing', 'reason-unknown', 'cancel-at-negative',
  'cancel-at-fraction', 'cleanup-negative', 'cleanup-over',
  'cooperative-invalid', 'shielded-invalid', 'operation-unknown',
  'task-slip-unknown', 'tasks-empty', 'tasks-over-cap', 'writer-james',
  'writer-peer', 'writer-public', 'writer-unknown', 'task-field-antidupe',
  'task-field-letterref', 'task-field-evidence', 'task-field-payload',
  'task-field-body', 'output-field-antidupe', 'output-field-letterref',
  'output-field-evidence', 'output-field-tasks', 'summary-with-slips',
  'summary-with-tasks', 'slips-empty', 'slips-over-cap', 'slip-unknown',
  'slip-duplicate', 'verify-presented-missing', 'verify-grace-tampered',
  'verify-shield-tampered', 'verify-cleanup-tampered', 'verify-execute-tampered',
  'verify-extra-field', 'external-destination', 'rate-limit',
  'ref-reused-different', 'persist-claim', 'ack-claim', 'cancelled-claim',
  'applied-claim', 'execute-claim', 'overwrite-claim', 'delete-claim',
  'credential-key', 'claim-closed', 'expected-353', 'ledger-additive'];
export function validateReceiptDispatchRegistrationCancellation(d) {
  const errs = [];
  if (d.slipCount !== 14 || d.expectedReceipts !== 326 || d.expectedEvents !== 342
    || d.seatInconsistent !== 6 || d.fields.length !== 11
    || d.outputFields.length !== 11 || d.gates.length !== 12
    || d.operations.length !== 31 || d.seats.length !== 9
    || JSON.stringify(d.writeSeats) !== JSON.stringify(['liudi-s5', 'commander'])
    || d.limits.taskCap !== 56 || d.limits.graceMs !== 5000
    || d.limits.maxDepth !== 3
    || JSON.stringify(d.states) !== JSON.stringify(STATES)
    || JSON.stringify(d.reasons) !== JSON.stringify(REASONS)
    || d.saltRef !== SALT_REF
    || d.buckets.low !== 2 || d.buckets.high !== 12
    || JSON.stringify(d.audiences) !== JSON.stringify(AUDIENCES)
    || JSON.stringify(d.frontier) !== JSON.stringify(['ledger', 'seat-ruling'])
    || new Set(d.specs.map(s => s.cancellationFingerprint)).size !== 14
    || new Set(d.specs.map(s => s.slipNo)).size !== 14
    || d.specs.some(s => s.cancellationFingerprint === s.timeoutFingerprint))
    errs.push('shape');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  const ok = (n, matched, exposed, suppressed, partial) => { const s = sc[n];
    if (!s?.valid || s.matched !== matched || s.exposed !== exposed
      || s.suppressed !== suppressed || s.partialCancellation !== partial
      || s.cancelled !== false || s.applied !== false || s.closed !== false) errs.push(n); };
  ok('full-registered-masked', 11, 11, 3, false);
  ok('empty-unregistered-masked', 12, 12, 2, false);
  ok('all-completed-masked', 12, 12, 2, false);
  ok('frontier-completed-masked', 10, 10, 4, false);
  ok('partial-three', 0, 0, 3, true);
  ok('full-commander', 14, 14, 0, false);
  ok('summary-james', 0, 0, 0, false);
  ok('summary-commander', 0, 0, 0, false);
  for (const n of ['explicit-cancel-all', 'cancel-queued', 'cancel-critical',
    'parent-propagates', 'shielded-children', 'shield-blocks-subtree',
    'explicit-overrides-shield', 'uncooperative', 'completed-kept',
    'deadline-reason', 'shutdown-reason', 'grace-exceeded', 'cleanup-within',
    'deep-chain', 'mixed-states', 'grace-override', 'commander-writer',
    'output-fields-subset', 'rate-boundary', 'verify-exact'])
    ok(n, 11, 11, 3, false);
  ok('night-queue', 0, 0, 0, false);
  ok('offline-queue', 0, 0, 0, false);
  const c = sc['full-registered-masked']?.cancellation;
  if (!c || c.taskCount !== 14 || c.cancelledCount !== 0 || c.continuedCount !== 14
    || sc['full-registered-masked']?.upstreamSummary?.ready !== 2
    || sc['full-registered-masked']?.upstreamSummary?.['registered-waiting-deps'] !== 12
    || sc['empty-unregistered-masked']?.upstreamSummary?.unregistered !== 14
    || sc['all-completed-masked']?.upstreamSummary?.completed !== 14) errs.push('cancellation-state');
  if (sc['explicit-cancel-all']?.cancellation?.cancelledCount !== 14
    || sc['explicit-cancel-all']?.cancellation?.propagatedCount !== 0
    || sc['cancel-queued']?.cancellation?.beforeStartCount !== 14
    || sc['cancel-queued']?.cancellation?.cleanupTotalMs !== 0
    || sc['cancel-critical']?.cancellation?.deferredCount !== 14
    || sc['cancel-critical']?.cancellation?.cancelledCount !== 0) errs.push('cancellation-states');
  if (sc['parent-propagates']?.cancellation?.cancelledCount !== 14
    || sc['parent-propagates']?.cancellation?.propagatedCount !== 13
    || sc['shielded-children']?.cancellation?.cancelledCount !== 1
    || sc['shielded-children']?.cancellation?.shieldedCount !== 13
    || sc['explicit-overrides-shield']?.cancellation?.cancelledCount !== 14)
    errs.push('cancellation-propagation');
  const sb = sc['shield-blocks-subtree']?.cancellation;
  if (!sb || sb.cancelledCount !== 1 || sb.shieldedCount !== 1 || sb.continuedCount !== 1)
    errs.push('cancellation-shield-subtree');
  if (sc['uncooperative']?.cancellation?.uncooperativeCount !== 14
    || sc['uncooperative']?.cancellation?.cancelledCount !== 0
    || sc['completed-kept']?.cancellation?.completedKeptCount !== 14
    || sc['completed-kept']?.cancellation?.cancelledCount !== 0) errs.push('cancellation-kept');
  if (sc['grace-exceeded']?.cancellation?.graceExceededCount !== 14
    || sc['grace-exceeded']?.cancellation?.cleanupTotalMs !== 84000
    || sc['cleanup-within']?.cancellation?.graceExceededCount !== 0
    || sc['grace-override']?.cancellation?.graceExceededCount !== 14) errs.push('cancellation-grace');
  if (sc['deep-chain']?.cancellation?.cancelledCount !== 14
    || sc['deep-chain']?.cancellation?.maxDepthSeen !== 3) errs.push('cancellation-depth');
  const mx = sc['mixed-states']?.cancellation;
  if (!mx || mx.cancelledCount !== 8 || mx.beforeStartCount !== 4
    || mx.deferredCount !== 3 || mx.completedKeptCount !== 3) errs.push('cancellation-mixed');
  if (sc['all-completed-masked']?.cancellation?.taskCount !== 0) errs.push('cancellation-terminal');
  if (sc['frontier-completed-masked']?.cancellation?.taskCount !== 12) errs.push('cancellation-frontier');
  if (sc['verify-exact']?.verify?.exact !== true
    || sc['verify-exact']?.verify?.mismatched?.length !== 0) errs.push('verify-exact');
  if (sc['summary-james']?.summary?.ready !== '<3') errs.push('summary');
  if (!sc['night-queue']?.queued || !sc['offline-queue']?.queued) errs.push('queued');
  if (sc['duplicate-idempotent']?.duplicates !== 1 || !sc['duplicate-idempotent']?.valid)
    errs.push('dup');
  for (const n of BLOCKED) if (sc[n]?.valid) errs.push(n + '-not-blocked');
  if (d.trueState.registered !== 0 || d.trueState.cancelled !== 0
    || d.trueState.applied !== 0 || d.trueState.counted !== 0
    || d.executable !== false || d.ruling !== null) errs.push('true-state');
  for (const k of Object.keys(d.flags)) if (d.flags[k] !== false) errs.push('flag:' + k);
  return errs;
}
export function renderPage(d) {
  const c = d.scenarios.find(s => s.name === 'full-registered-masked')?.cancellation;
  return `# 备份回执派单登记取消传播前置包(未发送)\n\n14单预期回执${d.expectedReceipts}封,任务${c?.taskCount}取消${c?.cancelledCount}仍cancelled=false未真取消,真登记0真应用0真派发0,席位不一致${d.seatInconsistent}封未裁,四证${d.fourEvidence}。取消传播齐≠已取消≠已登记≠已销账。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--cancel', '--apply', '--register', '--dispatch', '--execute', '--close', '--delete', '--persist', '--send'].includes(x))) {
    console.error('refused: precondition only, no cancel/register/dispatch/delete/send'); process.exit(2); }
  const d = await buildReceiptDispatchRegistrationCancellation();
  const errs = validateReceiptDispatchRegistrationCancellation(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-cancellation-propagation-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-receipt-dispatch-registration-cancellation-propagation-precondition-page-2026-12-23.md'), renderPage(d));
  }
  const c = d.scenarios.find(s => s.name === 'full-registered-masked')?.cancellation;
  console.log(JSON.stringify({ slips: d.slipCount, expectedReceipts: d.expectedReceipts,
    expectedEvents: d.expectedEvents, frontier: d.frontier,
    totalFingerprint: d.totalFingerprint, cancellation: c, errs,
    scenes: d.scenarios.map(s => `${s.name}:valid=${s.valid},matched=${s.matched}`) }));
  process.exit(1); // 四证0/4报警态
}
