// 数据源自动化获取恢复口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收 · liudi-new-s5w182-1225)
//
// 与快照片(snapshot)/续跑片(resume)/检查点片(checkpoint)的分工:快照管
// 整盘时点定格、其 restoreDecision 只判就绪不做;续跑管长跑断了从哪续;
// 检查点管状态留底;本片管恢复作业本身的台账——拿一份已核验快照把队列
// 登记/分道/目录卡/偏差账/排期逐步恢复回来,恢复完逐数核验对版。
// 计划了≠批准了≠执行了≠恢复了≠核验了≠闭环:
// - 来源只认已核验快照:快照核验证据必填,快照时点不得晚于计划时刻;
//   live 恢复快照新鲜度有上限(可配,默认 24 小时只是口径起点),过期
//   快照不许拿来覆盖现盘;audit-replay/drill 可用旧快照但汇总逐件
//   点名 staleSnapshots,不冒充新鲜。
// - live 先留底再覆盖:live 模式须恢复前快照引用(preRestoreSnapshotRef)
//   才许计划,没留底恒抛——恢复失败还能滚回恢复前;dry-run 只演练
//   不覆盖,回滚对 dry-run 无意义恒抛。目标队列与快照队列不同是跨队列
//   恢复,批准只许指挥官。
// - 批准独立:live 批准只许指挥官,dry-run 批准人不得是申请人;批准须
//   证据且不晚于恢复窗终点。驳回须理由+证据留痕,驳回后不许再启动。
// - 恢复窗有界:窗起<窗终、窗长有上限(可配,默认 4 小时口径起点),
//   启动与逐步记录须在窗内,窗外恒抛;汇总逐件点名 windowExpired 的
//   未终态案与执行过久的 staleExecuting,不静默挂着。
// - 五步逐件对版:queue-registry/lane-assignments/catalog-cards/
//   deviation-ledger/schedule 五步缺一不许进核验;登记/分道步预期数
//   须等于快照声明源数、目录卡步等于声明目录卡数、偏差步等于声明
//   偏差总数,恢复数不得超预期,同一步不许记两遍双计。
// - 恢复后独立核验:核验人不得是申请人/执行人,恢复后源数/目录卡数/
//   偏差总数须与快照声明逐数全等,目录卡读回证据+偏差复查证据双齐;
//   unknown 行数不为零恒挡(看不清不算恢复好),disconnected 行须
//   确认证据才许带断开完成,不悄悄把断开的源算恢复成功。
// - 失败与回滚分开:执行/核验中失败须成因登记+证据进 failed;回滚只许
//   指挥官带证据且须有恢复前留底,回滚完成才 rolled-back;未启动的
//   案可由申请人/指挥官带理由中止。终态不复活,重开新案。
// - 防双恢复:案号/幂等键全账唯一;同一快照+同一目标队列同时只许一笔
//   未终态案,两席同时恢复同一盘恒抛。凭证/令牌/密钥字段出现直接抛。
// - 覆盖不垫数:应覆盖目标队列清单调用方注入,无 completed 案的队列
//   逐项点名 uncovered,分母未注入/为空覆盖率恒 null;空账恒不通过。
// - 指纹链:计划时对表头算指纹并链上一笔(FNV-1a 轻哈希,明标不冒充
//   密码学签名),改声明数不改指纹汇总点名 tampered 恒挡 passed。
// - 默认关 fail-closed:enabled 默认 false,关着计划/批准/启动/记录/
//   核验/失败/回滚/中止直接抛,汇总只读但 passed 恒 false。
//   本片纯内存口径模型,不真恢复、不真跑、不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。
//   220/221/222 为指挥官报数,本席未独立核验,不进恢复判定。

export const AUTO_ACQUIRE_RESTORE_REASONS = [
  'incident-recovery', 'pre-change-rollback', 'pre-upgrade-rollback',
  'audit-replay', 'drill',
] as const;
export type AutoAcquireRestoreReason = (typeof AUTO_ACQUIRE_RESTORE_REASONS)[number];

export const AUTO_ACQUIRE_RESTORE_MODES = ['dry-run', 'live'] as const;
export type AutoAcquireRestoreMode = (typeof AUTO_ACQUIRE_RESTORE_MODES)[number];

export const AUTO_ACQUIRE_RESTORE_STEPS = [
  'queue-registry', 'lane-assignments', 'catalog-cards',
  'deviation-ledger', 'schedule',
] as const;
export type AutoAcquireRestoreStepKind = (typeof AUTO_ACQUIRE_RESTORE_STEPS)[number];

export const AUTO_ACQUIRE_RESTORE_FAILURES = [
  'snapshot-corrupt', 'target-unavailable', 'count-mismatch',
  'window-expired', 'operator-abort', 'other',
] as const;
export type AutoAcquireRestoreFailure = (typeof AUTO_ACQUIRE_RESTORE_FAILURES)[number];

export type AutoAcquireRestoreState =
  | 'planned' | 'approved' | 'executing' | 'verifying'
  | 'completed' | 'failed' | 'rolled-back' | 'rejected' | 'aborted';

const TERMINAL: AutoAcquireRestoreState[] = ['completed', 'rolled-back', 'rejected', 'aborted'];
const SEATS = ['commander', 'liudi', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6'];

export interface AutoAcquireRestoreStep {
  kind: AutoAcquireRestoreStepKind;
  expectedCount: number;
  restoredCount: number;
  recordedBy: string;
  recordedAt: string;
  evidenceRef: string;
}

export interface AutoAcquireRestoreInput {
  restoreId: string;
  idempotencyKey: string;
  snapshotId: string;
  snapshotFingerprint: string;
  snapshotAsOf: string;
  /** 快照已核验证据;未核验快照不许恢复。 */
  snapshotVerifiedEvidenceRef: string;
  snapshotQueueRef: string;
  targetQueueRef: string;
  reason: AutoAcquireRestoreReason;
  mode: AutoAcquireRestoreMode;
  requestedBy: string;
  plannedAt: string;
  windowStart: string;
  windowEnd: string;
  declaredSourceCount: number;
  declaredCatalogCardCount: number;
  declaredDeviationTotal: number;
  /** 应恢复源数调用方注入;未知恒 null。 */
  expectedSourceCount: number | null;
  requireFullCoverage: boolean;
  /** live 必填:覆盖前留底快照引用;dry-run 可 null。 */
  preRestoreSnapshotRef: string | null;
  evidenceRef: string;
}

export interface AutoAcquireRestoreCase extends AutoAcquireRestoreInput {
  sequence: number;
  state: AutoAcquireRestoreState;
  prevFingerprint: string | null;
  fingerprint: string;
  approvedBy: string | null;
  approvedAt: string | null;
  approvalEvidenceRef: string | null;
  rejectedBy: string | null;
  rejectReason: string | null;
  startedBy: string | null;
  startedAt: string | null;
  steps: AutoAcquireRestoreStep[];
  verifyingAt: string | null;
  verifiedBy: string | null;
  verifiedAt: string | null;
  completedAt: string | null;
  failure: AutoAcquireRestoreFailure | null;
  failedAt: string | null;
  failureEvidenceRef: string | null;
  rolledBackBy: string | null;
  rolledBackAt: string | null;
  rollbackEvidenceRef: string | null;
  abortedBy: string | null;
  abortReason: string | null;
}

export interface AutoAcquireRestoreBook {
  enabled: boolean;
  cases: Map<string, AutoAcquireRestoreCase>;
  nextSequence: number;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireRestoreSummary {
  totalCases: number;
  byState: Record<AutoAcquireRestoreState, number>;
  byMode: Record<AutoAcquireRestoreMode, number>;
  pendingApproval: string[];
  executing: string[];
  verifying: string[];
  /** 未终态但恢复窗已过逐件点名。 */
  windowExpired: string[];
  /** 执行中超过上限逐件点名。 */
  staleExecuting: string[];
  /** 失败未回滚逐件点名。 */
  failedNotRolledBack: string[];
  /** 步骤恢复数与预期不等的案逐件点名。 */
  stepCountMismatches: string[];
  /** 快照时点超过新鲜度上限的案逐件点名(audit/drill 亦点名)。 */
  staleSnapshots: string[];
  tampered: string[];
  uncovered: string[];
  coverageRate: number | null;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireRestoreOptions {
  maxSnapshotAgeHours?: number;
  maxWindowHours?: number;
  maxExecutingHours?: number;
}

const DEFAULTS = { maxSnapshotAgeHours: 24, maxWindowHours: 4, maxExecutingHours: 2 };
const FORBIDDEN_KEYS = ['credential', 'apiKey', 'token', 'secret', 'password', 'privateKey'];

function opts(o?: AutoAcquireRestoreOptions) {
  const merged = { ...DEFAULTS, ...(o ?? {}) };
  for (const [k, v] of Object.entries(merged)) {
    if (!Number.isFinite(v) || v <= 0) throw new Error(`bad restore option ${k}`);
  }
  return merged;
}
function parseTime(v: string, field: string): number {
  const t = Date.parse(v);
  if (!v || Number.isNaN(t)) throw new Error(`bad time ${field}: ${v}`);
  return t;
}
function need(v: string, field: string): string {
  if (!v || !v.trim()) throw new Error(`missing ${field}`);
  return v;
}
function needSeat(v: string, field: string): string {
  need(v, field);
  if (!SEATS.includes(v)) throw new Error(`unknown seat ${field}: ${v}`);
  return v;
}
function assertNoForbidden(obj: object, where: string): void {
  for (const k of Object.keys(obj)) {
    if (FORBIDDEN_KEYS.includes(k)) throw new Error(`forbidden field ${k} in ${where}`);
  }
}
function fingerprintOf(input: AutoAcquireRestoreInput, prev: string | null): string {
  const raw = [input.restoreId, input.idempotencyKey, input.snapshotId,
    input.snapshotFingerprint, input.snapshotAsOf, input.snapshotVerifiedEvidenceRef,
    input.snapshotQueueRef, input.targetQueueRef, input.reason, input.mode,
    input.requestedBy, input.plannedAt, input.windowStart, input.windowEnd,
    input.declaredSourceCount, input.declaredCatalogCardCount,
    input.declaredDeviationTotal, input.expectedSourceCount ?? 'null',
    input.requireFullCoverage, input.preRestoreSnapshotRef ?? 'null',
    input.evidenceRef, prev ?? 'genesis'].join('|');
  let h = 0x811c9dc5;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function createAutoAcquireRestoreBook(enabled = false): AutoAcquireRestoreBook {
  return {
    enabled, cases: new Map(), nextSequence: 1,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}
function assertEnabled(book: AutoAcquireRestoreBook): void {
  if (!book.enabled) throw new Error('auto-acquire restore disabled (default off)');
}
function getCase(book: AutoAcquireRestoreBook, restoreId: string): AutoAcquireRestoreCase {
  const c = book.cases.get(restoreId);
  if (!c) throw new Error(`unknown restore case ${restoreId}`);
  return c;
}

export function planRestore(
  book: AutoAcquireRestoreBook, input: AutoAcquireRestoreInput,
  options?: AutoAcquireRestoreOptions,
): AutoAcquireRestoreCase {
  assertEnabled(book);
  const o = opts(options);
  assertNoForbidden(input, 'restore header');
  need(input.restoreId, 'restoreId'); need(input.idempotencyKey, 'idempotencyKey');
  need(input.snapshotId, 'snapshotId'); need(input.snapshotFingerprint, 'snapshotFingerprint');
  need(input.snapshotVerifiedEvidenceRef, 'snapshotVerifiedEvidenceRef');
  need(input.snapshotQueueRef, 'snapshotQueueRef'); need(input.targetQueueRef, 'targetQueueRef');
  needSeat(input.requestedBy, 'requestedBy'); need(input.evidenceRef, 'evidenceRef');
  if (!AUTO_ACQUIRE_RESTORE_REASONS.includes(input.reason)) {
    throw new Error(`unknown restore reason ${input.reason}`);
  }
  if (!AUTO_ACQUIRE_RESTORE_MODES.includes(input.mode)) {
    throw new Error(`unknown restore mode ${input.mode}`);
  }
  if (book.cases.has(input.restoreId)) throw new Error(`duplicate restoreId ${input.restoreId}`);
  for (const c of book.cases.values()) {
    if (c.idempotencyKey === input.idempotencyKey) {
      throw new Error(`duplicate idempotencyKey ${input.idempotencyKey} (${c.restoreId})`);
    }
    if (c.snapshotId === input.snapshotId && c.targetQueueRef === input.targetQueueRef
      && !TERMINAL.includes(c.state)) {
      throw new Error(`active restore already exists for ${input.snapshotId}->${input.targetQueueRef} (${c.restoreId})`);
    }
  }
  const plannedMs = parseTime(input.plannedAt, 'plannedAt');
  const asOfMs = parseTime(input.snapshotAsOf, 'snapshotAsOf');
  if (asOfMs > plannedMs) throw new Error('snapshotAsOf after plannedAt (future snapshot)');
  const liveLike = input.mode === 'live'
    && input.reason !== 'audit-replay' && input.reason !== 'drill';
  if (liveLike && plannedMs - asOfMs > o.maxSnapshotAgeHours * 3600000) {
    throw new Error(`snapshot stale for live restore (>${o.maxSnapshotAgeHours}h)`);
  }
  if (input.mode === 'live') need(input.preRestoreSnapshotRef ?? '', 'preRestoreSnapshotRef');
  const startMs = parseTime(input.windowStart, 'windowStart');
  const endMs = parseTime(input.windowEnd, 'windowEnd');
  if (endMs <= startMs) throw new Error('windowEnd must be after windowStart');
  if (endMs - startMs > o.maxWindowHours * 3600000) {
    throw new Error(`restore window exceeds maxWindowHours ${o.maxWindowHours}`);
  }
  if (plannedMs > endMs) throw new Error('plannedAt after windowEnd');
  for (const [k, v] of Object.entries({
    declaredSourceCount: input.declaredSourceCount,
    declaredCatalogCardCount: input.declaredCatalogCardCount,
    declaredDeviationTotal: input.declaredDeviationTotal,
  })) {
    if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${k}`);
  }
  if (input.declaredSourceCount === 0) throw new Error('declaredSourceCount must be positive (empty snapshot)');
  if (input.declaredCatalogCardCount > input.declaredSourceCount) {
    throw new Error('declaredCatalogCardCount exceeds declaredSourceCount');
  }
  if (input.expectedSourceCount !== null
    && (!Number.isInteger(input.expectedSourceCount) || input.expectedSourceCount <= 0)) {
    throw new Error('bad expectedSourceCount');
  }
  if (input.requireFullCoverage
    && (input.expectedSourceCount === null
      || input.declaredSourceCount !== input.expectedSourceCount)) {
    throw new Error('full coverage required but declared source count does not match expected');
  }
  const prev = book.cases.size
    ? [...book.cases.values()].reduce((a, b) => (b.sequence > a.sequence ? b : a)).fingerprint
    : null;
  const entry: AutoAcquireRestoreCase = {
    ...input, sequence: book.nextSequence++, state: 'planned',
    prevFingerprint: prev, fingerprint: fingerprintOf(input, prev),
    approvedBy: null, approvedAt: null, approvalEvidenceRef: null,
    rejectedBy: null, rejectReason: null,
    startedBy: null, startedAt: null, steps: [], verifyingAt: null,
    verifiedBy: null, verifiedAt: null, completedAt: null,
    failure: null, failedAt: null, failureEvidenceRef: null,
    rolledBackBy: null, rolledBackAt: null, rollbackEvidenceRef: null,
    abortedBy: null, abortReason: null,
  };
  book.cases.set(entry.restoreId, entry);
  return entry;
}

export function approveRestore(
  book: AutoAcquireRestoreBook, restoreId: string,
  approvedBy: string, at: string, evidenceRef: string,
): AutoAcquireRestoreCase {
  assertEnabled(book);
  const c = getCase(book, restoreId);
  needSeat(approvedBy, 'approvedBy'); need(evidenceRef, 'approvalEvidenceRef');
  if (c.state !== 'planned') throw new Error(`restore ${restoreId} not planned (${c.state})`);
  const crossQueue = c.snapshotQueueRef !== c.targetQueueRef;
  if ((c.mode === 'live' || crossQueue) && approvedBy !== 'commander') {
    throw new Error('only commander may approve live or cross-queue restore');
  }
  if (c.mode === 'dry-run' && !crossQueue && approvedBy === c.requestedBy) {
    throw new Error('requester cannot approve own dry-run restore');
  }
  const atMs = parseTime(at, 'approvedAt');
  if (atMs < parseTime(c.plannedAt, 'plannedAt')) throw new Error('approvedAt before plannedAt');
  if (atMs > parseTime(c.windowEnd, 'windowEnd')) throw new Error('approvedAt after windowEnd');
  c.state = 'approved'; c.approvedBy = approvedBy; c.approvedAt = at;
  c.approvalEvidenceRef = evidenceRef;
  return c;
}

export function rejectRestore(
  book: AutoAcquireRestoreBook, restoreId: string,
  rejectedBy: string, reason: string, evidenceRef: string, at: string,
): AutoAcquireRestoreCase {
  assertEnabled(book);
  const c = getCase(book, restoreId);
  needSeat(rejectedBy, 'rejectedBy'); need(reason, 'rejectReason');
  need(evidenceRef, 'rejectEvidenceRef');
  if (c.state !== 'planned') throw new Error(`restore ${restoreId} not planned (${c.state})`);
  if (rejectedBy === c.requestedBy) throw new Error('requester cannot reject own restore (abort instead)');
  if (parseTime(at, 'rejectedAt') < parseTime(c.plannedAt, 'plannedAt')) {
    throw new Error('rejectedAt before plannedAt');
  }
  c.state = 'rejected'; c.rejectedBy = rejectedBy; c.rejectReason = reason;
  return c;
}

export function startRestore(
  book: AutoAcquireRestoreBook, restoreId: string, startedBy: string, at: string,
): AutoAcquireRestoreCase {
  assertEnabled(book);
  const c = getCase(book, restoreId);
  needSeat(startedBy, 'startedBy');
  if (c.state !== 'approved') throw new Error(`restore ${restoreId} not approved (${c.state})`);
  const atMs = parseTime(at, 'startedAt');
  if (atMs < parseTime(c.windowStart, 'windowStart')
    || atMs > parseTime(c.windowEnd, 'windowEnd')) {
    throw new Error('startedAt outside restore window');
  }
  if (c.mode === 'live' && !c.preRestoreSnapshotRef) {
    throw new Error('live restore without pre-restore snapshot');
  }
  c.state = 'executing'; c.startedBy = startedBy; c.startedAt = at;
  return c;
}

function expectedForStep(c: AutoAcquireRestoreCase, kind: AutoAcquireRestoreStepKind): number | null {
  switch (kind) {
    case 'queue-registry':
    case 'lane-assignments': return c.declaredSourceCount;
    case 'catalog-cards': return c.declaredCatalogCardCount;
    case 'deviation-ledger': return c.declaredDeviationTotal;
    case 'schedule': return null; // 排期数可少于源数(退役源无排期),只封顶
  }
}

export function recordRestoreStep(
  book: AutoAcquireRestoreBook, restoreId: string, step: AutoAcquireRestoreStep,
): AutoAcquireRestoreCase {
  assertEnabled(book);
  const c = getCase(book, restoreId);
  assertNoForbidden(step, 'restore step');
  needSeat(step.recordedBy, 'step.recordedBy'); need(step.evidenceRef, 'step.evidenceRef');
  if (c.state !== 'executing') throw new Error(`restore ${restoreId} not executing (${c.state})`);
  if (!AUTO_ACQUIRE_RESTORE_STEPS.includes(step.kind)) {
    throw new Error(`unknown restore step ${step.kind}`);
  }
  if (c.steps.some((s) => s.kind === step.kind)) {
    throw new Error(`duplicate restore step ${step.kind}`);
  }
  for (const [k, v] of Object.entries({
    expectedCount: step.expectedCount, restoredCount: step.restoredCount,
  })) {
    if (!Number.isInteger(v) || v < 0) throw new Error(`bad step ${k}`);
  }
  const pinned = expectedForStep(c, step.kind);
  if (pinned !== null && step.expectedCount !== pinned) {
    throw new Error(`step ${step.kind} expectedCount ${step.expectedCount} != declared ${pinned}`);
  }
  if (step.kind === 'schedule' && step.expectedCount > c.declaredSourceCount) {
    throw new Error('schedule expectedCount exceeds declaredSourceCount');
  }
  if (step.restoredCount > step.expectedCount) {
    throw new Error(`step ${step.kind} restoredCount exceeds expectedCount`);
  }
  const atMs = parseTime(step.recordedAt, 'step.recordedAt');
  if (atMs < parseTime(c.startedAt as string, 'startedAt')) {
    throw new Error('step recordedAt before startedAt');
  }
  if (atMs > parseTime(c.windowEnd, 'windowEnd')) {
    throw new Error('step recordedAt after windowEnd');
  }
  const last = c.steps[c.steps.length - 1];
  if (last && atMs < parseTime(last.recordedAt, 'step.recordedAt')) {
    throw new Error('step recordedAt goes backwards');
  }
  c.steps.push({ ...step });
  return c;
}

/** 五步齐且逐数恢复满才进核验;缺步/未满逐件点名抛。 */
export function finishRestoreExecution(
  book: AutoAcquireRestoreBook, restoreId: string, at: string,
): AutoAcquireRestoreCase {
  assertEnabled(book);
  const c = getCase(book, restoreId);
  if (c.state !== 'executing') throw new Error(`restore ${restoreId} not executing (${c.state})`);
  const missing = AUTO_ACQUIRE_RESTORE_STEPS.filter(
    (k) => !c.steps.some((s) => s.kind === k));
  if (missing.length) throw new Error(`restore steps missing: ${missing.join(',')}`);
  const short = c.steps.filter((s) => s.restoredCount !== s.expectedCount)
    .map((s) => s.kind);
  if (short.length) throw new Error(`restore steps short: ${short.join(',')}`);
  const atMs = parseTime(at, 'verifyingAt');
  const last = c.steps[c.steps.length - 1];
  if (atMs < parseTime(last.recordedAt, 'step.recordedAt')) {
    throw new Error('verifyingAt before last step');
  }
  if (atMs > parseTime(c.windowEnd, 'windowEnd')) throw new Error('verifyingAt after windowEnd');
  c.state = 'verifying'; c.verifyingAt = at;
  return c;
}

export interface AutoAcquireRestoreVerification {
  verifiedBy: string;
  at: string;
  postSourceCount: number;
  postCatalogCardCount: number;
  postDeviationTotal: number;
  unknownRowCount: number;
  disconnectedRowCount: number;
  /** disconnected>0 时必填:带断开完成的确认留痕。 */
  disconnectedAckEvidenceRef: string | null;
  catalogReadbackEvidenceRef: string;
  deviationRecheckEvidenceRef: string;
}

export function verifyRestore(
  book: AutoAcquireRestoreBook, restoreId: string,
  v: AutoAcquireRestoreVerification,
): AutoAcquireRestoreCase {
  assertEnabled(book);
  const c = getCase(book, restoreId);
  assertNoForbidden(v, 'restore verification');
  needSeat(v.verifiedBy, 'verifiedBy');
  need(v.catalogReadbackEvidenceRef, 'catalogReadbackEvidenceRef');
  need(v.deviationRecheckEvidenceRef, 'deviationRecheckEvidenceRef');
  if (c.state !== 'verifying') throw new Error(`restore ${restoreId} not verifying (${c.state})`);
  if (v.verifiedBy === c.requestedBy || v.verifiedBy === c.startedBy) {
    throw new Error('requester/executor cannot verify own restore');
  }
  const atMs = parseTime(v.at, 'verifiedAt');
  if (atMs < parseTime(c.verifyingAt as string, 'verifyingAt')) {
    throw new Error('verifiedAt before verifyingAt');
  }
  for (const [k, val] of Object.entries({
    postSourceCount: v.postSourceCount, postCatalogCardCount: v.postCatalogCardCount,
    postDeviationTotal: v.postDeviationTotal, unknownRowCount: v.unknownRowCount,
    disconnectedRowCount: v.disconnectedRowCount,
  })) {
    if (!Number.isInteger(val) || val < 0) throw new Error(`bad ${k}`);
  }
  if (v.postSourceCount !== c.declaredSourceCount
    || v.postCatalogCardCount !== c.declaredCatalogCardCount
    || v.postDeviationTotal !== c.declaredDeviationTotal) {
    throw new Error('post-restore counts do not match snapshot declared counts');
  }
  if (v.unknownRowCount > 0) throw new Error('unknown rows remain after restore');
  if (v.disconnectedRowCount > 0) {
    need(v.disconnectedAckEvidenceRef ?? '', 'disconnectedAckEvidenceRef');
  }
  if (fingerprintOf(c, c.prevFingerprint) !== c.fingerprint) {
    throw new Error(`restore ${restoreId} fingerprint mismatch (tampered)`);
  }
  c.state = 'completed'; c.verifiedBy = v.verifiedBy; c.verifiedAt = v.at;
  c.completedAt = v.at;
  return c;
}

export function failRestore(
  book: AutoAcquireRestoreBook, restoreId: string,
  failure: AutoAcquireRestoreFailure, at: string, evidenceRef: string,
): AutoAcquireRestoreCase {
  assertEnabled(book);
  const c = getCase(book, restoreId);
  need(evidenceRef, 'failureEvidenceRef');
  if (!AUTO_ACQUIRE_RESTORE_FAILURES.includes(failure)) {
    throw new Error(`unknown restore failure ${failure}`);
  }
  if (c.state !== 'executing' && c.state !== 'verifying') {
    throw new Error(`restore ${restoreId} not executing/verifying (${c.state})`);
  }
  if (parseTime(at, 'failedAt') < parseTime(c.startedAt as string, 'startedAt')) {
    throw new Error('failedAt before startedAt');
  }
  c.state = 'failed'; c.failure = failure; c.failedAt = at;
  c.failureEvidenceRef = evidenceRef;
  return c;
}

/** 回滚:只许指挥官+证据+恢复前留底;dry-run 无覆盖不许回滚。 */
export function rollbackRestore(
  book: AutoAcquireRestoreBook, restoreId: string,
  rolledBackBy: string, at: string, evidenceRef: string,
): AutoAcquireRestoreCase {
  assertEnabled(book);
  const c = getCase(book, restoreId);
  needSeat(rolledBackBy, 'rolledBackBy'); need(evidenceRef, 'rollbackEvidenceRef');
  if (c.mode === 'dry-run') throw new Error('dry-run restore has nothing to roll back');
  if (rolledBackBy !== 'commander') throw new Error('only commander may roll back a restore');
  if (c.state !== 'failed' && c.state !== 'completed') {
    throw new Error(`restore ${restoreId} not failed/completed (${c.state})`);
  }
  if (!c.preRestoreSnapshotRef) throw new Error('no pre-restore snapshot to roll back to');
  const anchor = c.state === 'failed' ? c.failedAt : c.completedAt;
  if (parseTime(at, 'rolledBackAt') < parseTime(anchor as string, 'failedAt/completedAt')) {
    throw new Error('rolledBackAt before failure/completion');
  }
  c.state = 'rolled-back'; c.rolledBackBy = rolledBackBy; c.rolledBackAt = at;
  c.rollbackEvidenceRef = evidenceRef;
  return c;
}

export function abortRestore(
  book: AutoAcquireRestoreBook, restoreId: string,
  abortedBy: string, reason: string, at: string,
): AutoAcquireRestoreCase {
  assertEnabled(book);
  const c = getCase(book, restoreId);
  needSeat(abortedBy, 'abortedBy'); need(reason, 'abortReason');
  if (c.state !== 'planned' && c.state !== 'approved') {
    throw new Error(`restore ${restoreId} already started (${c.state}), fail it instead`);
  }
  if (abortedBy !== c.requestedBy && abortedBy !== 'commander') {
    throw new Error('only requester or commander may abort a restore');
  }
  if (parseTime(at, 'abortedAt') < parseTime(c.plannedAt, 'plannedAt')) {
    throw new Error('abortedAt before plannedAt');
  }
  c.state = 'aborted'; c.abortedBy = abortedBy; c.abortReason = reason;
  return c;
}

export function summarizeAutoAcquireRestore(
  book: AutoAcquireRestoreBook, now: string,
  expectedTargetQueues?: string[] | null,
  options?: AutoAcquireRestoreOptions,
): AutoAcquireRestoreSummary {
  const o = opts(options);
  const nowMs = parseTime(now, 'now');
  const cases = [...book.cases.values()].sort((a, b) => a.sequence - b.sequence);
  const byState = Object.fromEntries(
    (['planned', 'approved', 'executing', 'verifying', 'completed',
      'failed', 'rolled-back', 'rejected', 'aborted'] as AutoAcquireRestoreState[])
      .map((s) => [s, 0])) as Record<AutoAcquireRestoreState, number>;
  const byMode: Record<AutoAcquireRestoreMode, number> = { 'dry-run': 0, live: 0 };
  for (const c of cases) { byState[c.state]++; byMode[c.mode]++; }
  const ids = (pred: (c: AutoAcquireRestoreCase) => boolean) =>
    cases.filter(pred).map((c) => c.restoreId);
  const pendingApproval = ids((c) => c.state === 'planned');
  const executing = ids((c) => c.state === 'executing');
  const verifying = ids((c) => c.state === 'verifying');
  const windowExpired = ids((c) => !TERMINAL.includes(c.state) && c.state !== 'failed'
    && nowMs > parseTime(c.windowEnd, 'windowEnd'));
  const staleExecuting = ids((c) => c.state === 'executing' && c.startedAt !== null
    && nowMs - parseTime(c.startedAt, 'startedAt') > o.maxExecutingHours * 3600000);
  const failedNotRolledBack = ids((c) => c.state === 'failed');
  const stepCountMismatches = ids((c) => c.steps.some(
    (s) => s.restoredCount !== s.expectedCount));
  const staleSnapshots = ids((c) => parseTime(c.plannedAt, 'plannedAt')
    - parseTime(c.snapshotAsOf, 'snapshotAsOf') > o.maxSnapshotAgeHours * 3600000);
  const tampered = ids((c) => fingerprintOf(c, c.prevFingerprint) !== c.fingerprint);
  let uncovered: string[] = [];
  let coverageRate: number | null = null;
  if (expectedTargetQueues && expectedTargetQueues.length) {
    const covered = new Set(cases.filter((c) => c.state === 'completed')
      .map((c) => c.targetQueueRef));
    uncovered = expectedTargetQueues.filter((q) => !covered.has(q));
    coverageRate = (expectedTargetQueues.length - uncovered.length)
      / expectedTargetQueues.length;
  }
  const passed = book.enabled && cases.length > 0
    && byState.completed > 0
    && pendingApproval.length === 0 && executing.length === 0 && verifying.length === 0
    && byState.approved === 0
    && windowExpired.length === 0 && staleExecuting.length === 0
    && failedNotRolledBack.length === 0 && tampered.length === 0
    && uncovered.length === 0;
  return {
    totalCases: cases.length, byState, byMode,
    pendingApproval, executing, verifying, windowExpired, staleExecuting,
    failedNotRolledBack, stepCountMismatches, staleSnapshots, tampered,
    uncovered, coverageRate, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertAutoAcquireRestorePassed(
  book: AutoAcquireRestoreBook, now: string,
  expectedTargetQueues?: string[] | null,
  options?: AutoAcquireRestoreOptions,
): AutoAcquireRestoreSummary {
  const s = summarizeAutoAcquireRestore(book, now, expectedTargetQueues, options);
  if (!s.passed) {
    throw new Error(`auto-acquire restore not passed: pending=${s.pendingApproval.length}`
      + ` executing=${s.executing.length} verifying=${s.verifying.length}`
      + ` windowExpired=${s.windowExpired.length} failed=${s.failedNotRolledBack.length}`
      + ` tampered=${s.tampered.length} uncovered=${s.uncovered.length}`
      + ` total=${s.totalCases}`);
  }
  return s;
}
