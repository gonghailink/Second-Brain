// 数据源自动化获取回滚口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收 · liudi-new-s5w183-1225)
//
// 与恢复片(restore)/快照片(snapshot)的分工:恢复管拿已核验快照把整盘
// 恢复回来;快照管时点定格;本片管回滚作业本身——一次自动化变更(恢复/
// 升级/解析器或门形变更/排期变更)出事后,按逆序把排期/偏差账/目录卡/
// 分道/队列登记逐步退回变更前已核验基线,并逐数核验退干净没有。
// 计划了≠批准了≠执行了≠退回了≠核验了≠闭环:
// - 基线只认已核验留底:基线快照引用+指纹+核验证据必填,基线时点不得
//   晚于计划时刻;live 回滚基线新鲜度有上限(可配,默认 24 小时只是口径
//   起点),太旧的基线不许拿来覆盖现盘;drill 可用旧基线但汇总逐件点名
//   staleBaselines,不冒充新鲜。退回版本与当前版本必须不同,同版回滚
//   是空转恒抛;被回滚的变更引用必填,无名回滚不许。
// - 批准独立:live 回滚批准只许指挥官,dry-run 批准人不得是申请人;
//   批准须证据且不晚于回滚窗终点。驳回须理由+证据留痕且不得自驳,
//   驳回后不许再启动,重开新案。
// - 回滚窗有界:窗起<窗终、窗长有上限(可配,默认 4 小时口径起点),
//   启动与逐步记录须在窗内,窗外恒抛;汇总逐件点名 windowExpired 的
//   未终态案与执行过久的 staleExecuting,不静默挂着。
// - 五步逆序逐件对版:回滚按变更的逆序退——schedule→deviation-ledger→
//   catalog-cards→lane-assignments→queue-registry,乱序记录恒抛,先退
//   排期停闹钟再退登记,防退到一半定时器又把源抓回来。登记/分道步预期
//   数须等于基线声明源数、目录卡步等于基线目录卡数、偏差步等于基线
//   偏差总数,退回数不得超预期,同一步不许记两遍双计;五步齐且逐数
//   退满才进核验,缺步/未满逐件点名抛。
// - 回滚后独立核验:核验人不得是申请人/执行人,退回后源数/目录卡数/
//   偏差总数须与基线声明逐数全等,目录卡读回证据+偏差复查证据双齐;
//   unknown 行数不为零恒挡(看不清不算退干净),disconnected 行须确认
//   证据才许带断开完成,不悄悄把断开的源算回滚成功。
// - 失败不自愈:执行/核验中失败须成因登记+证据进 failed,失败案汇总
//   逐件点名 failedNotEscalated 恒挡 passed;升级处置只许指挥官带证据
//   (前向修复/人工接管另开新案),本片不自动重试、不回滚的回滚。
//   未启动的案可由申请人/指挥官带理由中止。终态不复活。
// - 防双回滚:案号/幂等键全账唯一;同一变更+同一目标队列同时只许一笔
//   未终态案,两席同时退同一盘恒抛。凭证/令牌/密钥字段出现直接抛。
// - 覆盖不垫数:应覆盖目标队列清单调用方注入,无 completed 案的队列
//   逐项点名 uncovered,分母未注入/为空覆盖率恒 null;空账恒不通过。
// - 指纹链:计划时对表头算指纹并链上一笔(FNV-1a 轻哈希,明标不冒充
//   密码学签名),改声明数不改指纹汇总点名 tampered 恒挡 passed。
// - 默认关 fail-closed:enabled 默认 false,关着计划/批准/启动/记录/
//   核验/失败/升级/中止直接抛,汇总只读但 passed 恒 false。
//   本片纯内存口径模型,不真回滚、不真跑、不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。
//   220/221/222 为指挥官报数,本席未独立核验,不进回滚判定。

export const AUTO_ACQUIRE_ROLLBACK_TRIGGERS = [
  'restore-failed', 'verification-failed', 'deviation-spike',
  'incident', 'commander-order', 'drill',
] as const;
export type AutoAcquireRollbackTrigger = (typeof AUTO_ACQUIRE_ROLLBACK_TRIGGERS)[number];

export const AUTO_ACQUIRE_ROLLBACK_MODES = ['dry-run', 'live'] as const;
export type AutoAcquireRollbackMode = (typeof AUTO_ACQUIRE_ROLLBACK_MODES)[number];

/** 回滚逆序:先停排期闹钟,再退偏差账/目录卡/分道,最后退队列登记。 */
export const AUTO_ACQUIRE_ROLLBACK_STEPS = [
  'schedule', 'deviation-ledger', 'catalog-cards',
  'lane-assignments', 'queue-registry',
] as const;
export type AutoAcquireRollbackStepKind = (typeof AUTO_ACQUIRE_ROLLBACK_STEPS)[number];

export const AUTO_ACQUIRE_ROLLBACK_FAILURES = [
  'baseline-corrupt', 'target-unavailable', 'count-mismatch',
  'window-expired', 'operator-abort', 'other',
] as const;
export type AutoAcquireRollbackFailure = (typeof AUTO_ACQUIRE_ROLLBACK_FAILURES)[number];

export type AutoAcquireRollbackState =
  | 'planned' | 'approved' | 'executing' | 'verifying'
  | 'completed' | 'failed' | 'escalated' | 'rejected' | 'aborted';

const TERMINAL: AutoAcquireRollbackState[] = ['completed', 'escalated', 'rejected', 'aborted'];
const SEATS = ['commander', 'liudi', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6'];

export interface AutoAcquireRollbackStep {
  kind: AutoAcquireRollbackStepKind;
  expectedCount: number;
  revertedCount: number;
  recordedBy: string;
  recordedAt: string;
  evidenceRef: string;
}

export interface AutoAcquireRollbackInput {
  rollbackId: string;
  idempotencyKey: string;
  /** 被回滚的变更引用(恢复案/升级/解析器变更等),无名回滚不许。 */
  changeRef: string;
  targetQueueRef: string;
  /** 当前(坏)版本与退回目标版本,必须不同。 */
  fromVersion: string;
  toVersion: string;
  baselineSnapshotRef: string;
  baselineFingerprint: string;
  baselineAsOf: string;
  /** 基线已核验证据;未核验基线不许退。 */
  baselineVerifiedEvidenceRef: string;
  trigger: AutoAcquireRollbackTrigger;
  mode: AutoAcquireRollbackMode;
  requestedBy: string;
  plannedAt: string;
  windowStart: string;
  windowEnd: string;
  /** 基线声明数:退回后须逐数全等。 */
  declaredSourceCount: number;
  declaredCatalogCardCount: number;
  declaredDeviationTotal: number;
  /** 应退回源数调用方注入;未知恒 null。 */
  expectedSourceCount: number | null;
  requireFullCoverage: boolean;
  evidenceRef: string;
}

export interface AutoAcquireRollbackCase extends AutoAcquireRollbackInput {
  sequence: number;
  state: AutoAcquireRollbackState;
  prevFingerprint: string | null;
  fingerprint: string;
  approvedBy: string | null;
  approvedAt: string | null;
  approvalEvidenceRef: string | null;
  rejectedBy: string | null;
  rejectReason: string | null;
  startedBy: string | null;
  startedAt: string | null;
  steps: AutoAcquireRollbackStep[];
  verifyingAt: string | null;
  verifiedBy: string | null;
  verifiedAt: string | null;
  completedAt: string | null;
  failure: AutoAcquireRollbackFailure | null;
  failedAt: string | null;
  failureEvidenceRef: string | null;
  escalatedBy: string | null;
  escalatedAt: string | null;
  escalationEvidenceRef: string | null;
  abortedBy: string | null;
  abortReason: string | null;
}

export interface AutoAcquireRollbackBook {
  enabled: boolean;
  cases: Map<string, AutoAcquireRollbackCase>;
  nextSequence: number;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireRollbackSummary {
  totalCases: number;
  byState: Record<AutoAcquireRollbackState, number>;
  byMode: Record<AutoAcquireRollbackMode, number>;
  byTrigger: Record<AutoAcquireRollbackTrigger, number>;
  pendingApproval: string[];
  executing: string[];
  verifying: string[];
  /** 未终态但回滚窗已过逐件点名。 */
  windowExpired: string[];
  /** 执行中超过上限逐件点名。 */
  staleExecuting: string[];
  /** 失败未升级处置逐件点名。 */
  failedNotEscalated: string[];
  /** 步骤退回数与预期不等的案逐件点名。 */
  stepCountMismatches: string[];
  /** 基线时点超过新鲜度上限的案逐件点名(drill 亦点名)。 */
  staleBaselines: string[];
  tampered: string[];
  uncovered: string[];
  coverageRate: number | null;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireRollbackOptions {
  maxBaselineAgeHours?: number;
  maxWindowHours?: number;
  maxExecutingHours?: number;
}

const DEFAULTS = { maxBaselineAgeHours: 24, maxWindowHours: 4, maxExecutingHours: 2 };
const FORBIDDEN_KEYS = ['credential', 'apiKey', 'token', 'secret', 'password', 'privateKey'];

function opts(o?: AutoAcquireRollbackOptions) {
  const merged = { ...DEFAULTS, ...(o ?? {}) };
  for (const [k, v] of Object.entries(merged)) {
    if (!Number.isFinite(v) || v <= 0) throw new Error(`bad rollback option ${k}`);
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
function fingerprintOf(input: AutoAcquireRollbackInput, prev: string | null): string {
  const raw = [input.rollbackId, input.idempotencyKey, input.changeRef,
    input.targetQueueRef, input.fromVersion, input.toVersion,
    input.baselineSnapshotRef, input.baselineFingerprint, input.baselineAsOf,
    input.baselineVerifiedEvidenceRef, input.trigger, input.mode,
    input.requestedBy, input.plannedAt, input.windowStart, input.windowEnd,
    input.declaredSourceCount, input.declaredCatalogCardCount,
    input.declaredDeviationTotal, input.expectedSourceCount ?? 'null',
    input.requireFullCoverage, input.evidenceRef, prev ?? 'genesis'].join('|');
  let h = 0x811c9dc5;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function createAutoAcquireRollbackBook(enabled = false): AutoAcquireRollbackBook {
  return {
    enabled, cases: new Map(), nextSequence: 1,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}
function assertEnabled(book: AutoAcquireRollbackBook): void {
  if (!book.enabled) throw new Error('auto-acquire rollback disabled (default off)');
}
function getCase(book: AutoAcquireRollbackBook, rollbackId: string): AutoAcquireRollbackCase {
  const c = book.cases.get(rollbackId);
  if (!c) throw new Error(`unknown rollback case ${rollbackId}`);
  return c;
}

export function planRollback(
  book: AutoAcquireRollbackBook, input: AutoAcquireRollbackInput,
  options?: AutoAcquireRollbackOptions,
): AutoAcquireRollbackCase {
  assertEnabled(book);
  const o = opts(options);
  assertNoForbidden(input, 'rollback header');
  need(input.rollbackId, 'rollbackId'); need(input.idempotencyKey, 'idempotencyKey');
  need(input.changeRef, 'changeRef'); need(input.targetQueueRef, 'targetQueueRef');
  need(input.fromVersion, 'fromVersion'); need(input.toVersion, 'toVersion');
  if (input.fromVersion === input.toVersion) {
    throw new Error('fromVersion equals toVersion (empty rollback)');
  }
  need(input.baselineSnapshotRef, 'baselineSnapshotRef');
  need(input.baselineFingerprint, 'baselineFingerprint');
  need(input.baselineVerifiedEvidenceRef, 'baselineVerifiedEvidenceRef');
  needSeat(input.requestedBy, 'requestedBy'); need(input.evidenceRef, 'evidenceRef');
  if (!AUTO_ACQUIRE_ROLLBACK_TRIGGERS.includes(input.trigger)) {
    throw new Error(`unknown rollback trigger ${input.trigger}`);
  }
  if (!AUTO_ACQUIRE_ROLLBACK_MODES.includes(input.mode)) {
    throw new Error(`unknown rollback mode ${input.mode}`);
  }
  if (book.cases.has(input.rollbackId)) throw new Error(`duplicate rollbackId ${input.rollbackId}`);
  for (const c of book.cases.values()) {
    if (c.idempotencyKey === input.idempotencyKey) {
      throw new Error(`duplicate idempotencyKey ${input.idempotencyKey} (${c.rollbackId})`);
    }
    if (c.changeRef === input.changeRef && c.targetQueueRef === input.targetQueueRef
      && !TERMINAL.includes(c.state) && c.state !== 'failed') {
      throw new Error(`active rollback already exists for ${input.changeRef}->${input.targetQueueRef} (${c.rollbackId})`);
    }
  }
  const plannedMs = parseTime(input.plannedAt, 'plannedAt');
  const asOfMs = parseTime(input.baselineAsOf, 'baselineAsOf');
  if (asOfMs > plannedMs) throw new Error('baselineAsOf after plannedAt (future baseline)');
  if (input.mode === 'live' && input.trigger !== 'drill'
    && plannedMs - asOfMs > o.maxBaselineAgeHours * 3600000) {
    throw new Error(`baseline stale for live rollback (>${o.maxBaselineAgeHours}h)`);
  }
  const startMs = parseTime(input.windowStart, 'windowStart');
  const endMs = parseTime(input.windowEnd, 'windowEnd');
  if (endMs <= startMs) throw new Error('windowEnd must be after windowStart');
  if (endMs - startMs > o.maxWindowHours * 3600000) {
    throw new Error(`rollback window exceeds maxWindowHours ${o.maxWindowHours}`);
  }
  if (plannedMs > endMs) throw new Error('plannedAt after windowEnd');
  for (const [k, v] of Object.entries({
    declaredSourceCount: input.declaredSourceCount,
    declaredCatalogCardCount: input.declaredCatalogCardCount,
    declaredDeviationTotal: input.declaredDeviationTotal,
  })) {
    if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${k}`);
  }
  if (input.declaredSourceCount === 0) throw new Error('declaredSourceCount must be positive (empty baseline)');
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
  const entry: AutoAcquireRollbackCase = {
    ...input, sequence: book.nextSequence++, state: 'planned',
    prevFingerprint: prev, fingerprint: fingerprintOf(input, prev),
    approvedBy: null, approvedAt: null, approvalEvidenceRef: null,
    rejectedBy: null, rejectReason: null,
    startedBy: null, startedAt: null, steps: [], verifyingAt: null,
    verifiedBy: null, verifiedAt: null, completedAt: null,
    failure: null, failedAt: null, failureEvidenceRef: null,
    escalatedBy: null, escalatedAt: null, escalationEvidenceRef: null,
    abortedBy: null, abortReason: null,
  };
  book.cases.set(entry.rollbackId, entry);
  return entry;
}

export function approveRollback(
  book: AutoAcquireRollbackBook, rollbackId: string,
  approvedBy: string, at: string, evidenceRef: string,
): AutoAcquireRollbackCase {
  assertEnabled(book);
  const c = getCase(book, rollbackId);
  needSeat(approvedBy, 'approvedBy'); need(evidenceRef, 'approvalEvidenceRef');
  if (c.state !== 'planned') throw new Error(`rollback ${rollbackId} not planned (${c.state})`);
  if (c.mode === 'live' && approvedBy !== 'commander') {
    throw new Error('only commander may approve live rollback');
  }
  if (c.mode === 'dry-run' && approvedBy === c.requestedBy) {
    throw new Error('requester cannot approve own dry-run rollback');
  }
  const atMs = parseTime(at, 'approvedAt');
  if (atMs < parseTime(c.plannedAt, 'plannedAt')) throw new Error('approvedAt before plannedAt');
  if (atMs > parseTime(c.windowEnd, 'windowEnd')) throw new Error('approvedAt after windowEnd');
  c.state = 'approved'; c.approvedBy = approvedBy; c.approvedAt = at;
  c.approvalEvidenceRef = evidenceRef;
  return c;
}

export function rejectRollback(
  book: AutoAcquireRollbackBook, rollbackId: string,
  rejectedBy: string, reason: string, evidenceRef: string, at: string,
): AutoAcquireRollbackCase {
  assertEnabled(book);
  const c = getCase(book, rollbackId);
  needSeat(rejectedBy, 'rejectedBy'); need(reason, 'rejectReason');
  need(evidenceRef, 'rejectEvidenceRef');
  if (c.state !== 'planned') throw new Error(`rollback ${rollbackId} not planned (${c.state})`);
  if (rejectedBy === c.requestedBy) throw new Error('requester cannot reject own rollback (abort instead)');
  if (parseTime(at, 'rejectedAt') < parseTime(c.plannedAt, 'plannedAt')) {
    throw new Error('rejectedAt before plannedAt');
  }
  c.state = 'rejected'; c.rejectedBy = rejectedBy; c.rejectReason = reason;
  return c;
}

export function startRollback(
  book: AutoAcquireRollbackBook, rollbackId: string, startedBy: string, at: string,
): AutoAcquireRollbackCase {
  assertEnabled(book);
  const c = getCase(book, rollbackId);
  needSeat(startedBy, 'startedBy');
  if (c.state !== 'approved') throw new Error(`rollback ${rollbackId} not approved (${c.state})`);
  const atMs = parseTime(at, 'startedAt');
  if (atMs < parseTime(c.windowStart, 'windowStart')
    || atMs > parseTime(c.windowEnd, 'windowEnd')) {
    throw new Error('startedAt outside rollback window');
  }
  c.state = 'executing'; c.startedBy = startedBy; c.startedAt = at;
  return c;
}

function expectedForStep(c: AutoAcquireRollbackCase, kind: AutoAcquireRollbackStepKind): number | null {
  switch (kind) {
    case 'queue-registry':
    case 'lane-assignments': return c.declaredSourceCount;
    case 'catalog-cards': return c.declaredCatalogCardCount;
    case 'deviation-ledger': return c.declaredDeviationTotal;
    case 'schedule': return null; // 排期数可少于源数(退役源无排期),只封顶
  }
}

export function recordRollbackStep(
  book: AutoAcquireRollbackBook, rollbackId: string, step: AutoAcquireRollbackStep,
): AutoAcquireRollbackCase {
  assertEnabled(book);
  const c = getCase(book, rollbackId);
  assertNoForbidden(step, 'rollback step');
  needSeat(step.recordedBy, 'step.recordedBy'); need(step.evidenceRef, 'step.evidenceRef');
  if (c.state !== 'executing') throw new Error(`rollback ${rollbackId} not executing (${c.state})`);
  if (!AUTO_ACQUIRE_ROLLBACK_STEPS.includes(step.kind)) {
    throw new Error(`unknown rollback step ${step.kind}`);
  }
  if (c.steps.some((s) => s.kind === step.kind)) {
    throw new Error(`duplicate rollback step ${step.kind}`);
  }
  const nextKind = AUTO_ACQUIRE_ROLLBACK_STEPS[c.steps.length];
  if (step.kind !== nextKind) {
    throw new Error(`rollback step out of reverse order: expected ${nextKind}, got ${step.kind}`);
  }
  for (const [k, v] of Object.entries({
    expectedCount: step.expectedCount, revertedCount: step.revertedCount,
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
  if (step.revertedCount > step.expectedCount) {
    throw new Error(`step ${step.kind} revertedCount exceeds expectedCount`);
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

/** 五步逆序齐且逐数退满才进核验;缺步/未满逐件点名抛。 */
export function finishRollbackExecution(
  book: AutoAcquireRollbackBook, rollbackId: string, at: string,
): AutoAcquireRollbackCase {
  assertEnabled(book);
  const c = getCase(book, rollbackId);
  if (c.state !== 'executing') throw new Error(`rollback ${rollbackId} not executing (${c.state})`);
  const missing = AUTO_ACQUIRE_ROLLBACK_STEPS.filter(
    (k) => !c.steps.some((s) => s.kind === k));
  if (missing.length) throw new Error(`rollback steps missing: ${missing.join(',')}`);
  const short = c.steps.filter((s) => s.revertedCount !== s.expectedCount)
    .map((s) => s.kind);
  if (short.length) throw new Error(`rollback steps short: ${short.join(',')}`);
  const atMs = parseTime(at, 'verifyingAt');
  const last = c.steps[c.steps.length - 1];
  if (atMs < parseTime(last.recordedAt, 'step.recordedAt')) {
    throw new Error('verifyingAt before last step');
  }
  if (atMs > parseTime(c.windowEnd, 'windowEnd')) throw new Error('verifyingAt after windowEnd');
  c.state = 'verifying'; c.verifyingAt = at;
  return c;
}

export interface AutoAcquireRollbackVerification {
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

export function verifyRollback(
  book: AutoAcquireRollbackBook, rollbackId: string,
  v: AutoAcquireRollbackVerification,
): AutoAcquireRollbackCase {
  assertEnabled(book);
  const c = getCase(book, rollbackId);
  assertNoForbidden(v, 'rollback verification');
  needSeat(v.verifiedBy, 'verifiedBy');
  need(v.catalogReadbackEvidenceRef, 'catalogReadbackEvidenceRef');
  need(v.deviationRecheckEvidenceRef, 'deviationRecheckEvidenceRef');
  if (c.state !== 'verifying') throw new Error(`rollback ${rollbackId} not verifying (${c.state})`);
  if (v.verifiedBy === c.requestedBy || v.verifiedBy === c.startedBy) {
    throw new Error('requester/executor cannot verify own rollback');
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
    throw new Error('post-rollback counts do not match baseline declared counts');
  }
  if (v.unknownRowCount > 0) throw new Error('unknown rows remain after rollback');
  if (v.disconnectedRowCount > 0) {
    need(v.disconnectedAckEvidenceRef ?? '', 'disconnectedAckEvidenceRef');
  }
  if (fingerprintOf(c, c.prevFingerprint) !== c.fingerprint) {
    throw new Error(`rollback ${rollbackId} fingerprint mismatch (tampered)`);
  }
  c.state = 'completed'; c.verifiedBy = v.verifiedBy; c.verifiedAt = v.at;
  c.completedAt = v.at;
  return c;
}

export function failRollback(
  book: AutoAcquireRollbackBook, rollbackId: string,
  failure: AutoAcquireRollbackFailure, at: string, evidenceRef: string,
): AutoAcquireRollbackCase {
  assertEnabled(book);
  const c = getCase(book, rollbackId);
  need(evidenceRef, 'failureEvidenceRef');
  if (!AUTO_ACQUIRE_ROLLBACK_FAILURES.includes(failure)) {
    throw new Error(`unknown rollback failure ${failure}`);
  }
  if (c.state !== 'executing' && c.state !== 'verifying') {
    throw new Error(`rollback ${rollbackId} not executing/verifying (${c.state})`);
  }
  if (parseTime(at, 'failedAt') < parseTime(c.startedAt as string, 'startedAt')) {
    throw new Error('failedAt before startedAt');
  }
  c.state = 'failed'; c.failure = failure; c.failedAt = at;
  c.failureEvidenceRef = evidenceRef;
  return c;
}

/** 失败升级处置:只许指挥官带证据;前向修复/人工接管另开新案,不自动重试。 */
export function escalateRollback(
  book: AutoAcquireRollbackBook, rollbackId: string,
  escalatedBy: string, at: string, evidenceRef: string,
): AutoAcquireRollbackCase {
  assertEnabled(book);
  const c = getCase(book, rollbackId);
  needSeat(escalatedBy, 'escalatedBy'); need(evidenceRef, 'escalationEvidenceRef');
  if (escalatedBy !== 'commander') throw new Error('only commander may escalate a failed rollback');
  if (c.state !== 'failed') throw new Error(`rollback ${rollbackId} not failed (${c.state})`);
  if (parseTime(at, 'escalatedAt') < parseTime(c.failedAt as string, 'failedAt')) {
    throw new Error('escalatedAt before failedAt');
  }
  c.state = 'escalated'; c.escalatedBy = escalatedBy; c.escalatedAt = at;
  c.escalationEvidenceRef = evidenceRef;
  return c;
}

export function abortRollback(
  book: AutoAcquireRollbackBook, rollbackId: string,
  abortedBy: string, reason: string, at: string,
): AutoAcquireRollbackCase {
  assertEnabled(book);
  const c = getCase(book, rollbackId);
  needSeat(abortedBy, 'abortedBy'); need(reason, 'abortReason');
  if (c.state !== 'planned' && c.state !== 'approved') {
    throw new Error(`rollback ${rollbackId} already started (${c.state}), fail it instead`);
  }
  if (abortedBy !== c.requestedBy && abortedBy !== 'commander') {
    throw new Error('only requester or commander may abort a rollback');
  }
  if (parseTime(at, 'abortedAt') < parseTime(c.plannedAt, 'plannedAt')) {
    throw new Error('abortedAt before plannedAt');
  }
  c.state = 'aborted'; c.abortedBy = abortedBy; c.abortReason = reason;
  return c;
}

export function summarizeAutoAcquireRollback(
  book: AutoAcquireRollbackBook, now: string,
  expectedTargetQueues?: string[] | null,
  options?: AutoAcquireRollbackOptions,
): AutoAcquireRollbackSummary {
  const o = opts(options);
  const nowMs = parseTime(now, 'now');
  const cases = [...book.cases.values()].sort((a, b) => a.sequence - b.sequence);
  const byState = Object.fromEntries(
    (['planned', 'approved', 'executing', 'verifying', 'completed',
      'failed', 'escalated', 'rejected', 'aborted'] as AutoAcquireRollbackState[])
      .map((s) => [s, 0])) as Record<AutoAcquireRollbackState, number>;
  const byMode: Record<AutoAcquireRollbackMode, number> = { 'dry-run': 0, live: 0 };
  const byTrigger = Object.fromEntries(
    AUTO_ACQUIRE_ROLLBACK_TRIGGERS.map((t) => [t, 0]),
  ) as Record<AutoAcquireRollbackTrigger, number>;
  for (const c of cases) { byState[c.state]++; byMode[c.mode]++; byTrigger[c.trigger]++; }
  const ids = (pred: (c: AutoAcquireRollbackCase) => boolean) =>
    cases.filter(pred).map((c) => c.rollbackId);
  const pendingApproval = ids((c) => c.state === 'planned');
  const executing = ids((c) => c.state === 'executing');
  const verifying = ids((c) => c.state === 'verifying');
  const windowExpired = ids((c) => !TERMINAL.includes(c.state) && c.state !== 'failed'
    && nowMs > parseTime(c.windowEnd, 'windowEnd'));
  const staleExecuting = ids((c) => c.state === 'executing' && c.startedAt !== null
    && nowMs - parseTime(c.startedAt, 'startedAt') > o.maxExecutingHours * 3600000);
  const failedNotEscalated = ids((c) => c.state === 'failed');
  const stepCountMismatches = ids((c) => c.steps.some(
    (s) => s.revertedCount !== s.expectedCount));
  const staleBaselines = ids((c) => parseTime(c.plannedAt, 'plannedAt')
    - parseTime(c.baselineAsOf, 'baselineAsOf') > o.maxBaselineAgeHours * 3600000);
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
    && failedNotEscalated.length === 0 && tampered.length === 0
    && uncovered.length === 0;
  return {
    totalCases: cases.length, byState, byMode, byTrigger,
    pendingApproval, executing, verifying, windowExpired, staleExecuting,
    failedNotEscalated, stepCountMismatches, staleBaselines, tampered,
    uncovered, coverageRate, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertAutoAcquireRollbackPassed(
  book: AutoAcquireRollbackBook, now: string,
  expectedTargetQueues?: string[] | null,
  options?: AutoAcquireRollbackOptions,
): AutoAcquireRollbackSummary {
  const s = summarizeAutoAcquireRollback(book, now, expectedTargetQueues, options);
  if (!s.passed) {
    throw new Error(`auto-acquire rollback not passed: pending=${s.pendingApproval.length}`
      + ` executing=${s.executing.length} verifying=${s.verifying.length}`
      + ` windowExpired=${s.windowExpired.length} failed=${s.failedNotEscalated.length}`
      + ` tampered=${s.tampered.length} uncovered=${s.uncovered.length}`
      + ` total=${s.totalCases}`);
  }
  return s;
}
