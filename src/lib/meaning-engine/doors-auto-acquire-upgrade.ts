// 数据源自动化获取升级口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收 · liudi-new-s5w184-1225)
//
// 与回滚片(rollback)/恢复片(restore)/快照片(snapshot)的分工:回滚管变更
// 出事后逆序退回基线;恢复管拿快照整盘恢复;快照管时点定格;本片管升级
// 作业本身——解析器/门形识别/排期/合法门等自动化能力从旧版升到新版时,
// 先留基线、备好回滚案、限范围试跑、逐步对版、升后逐数核验偏差没变坏。
// 计划了≠批准了≠试跑了≠升完了≠核验了≠闭环:
// - 升级前三件齐:变更前已核验基线快照引用+指纹+核验证据、回滚案引用
//   (没退路不许升)、兼容性证据(旧队列登记/目录卡格式读得懂)。
//   基线时点不得晚于计划;live 升级基线新鲜度有上限(可配,默认 24 小时
//   口径起点),太旧不许拿来当退路;drill 可用旧基线但汇总点名 staleBaselines。
// - 版本只进不退:新旧版本必须不同,同版升级是空转恒抛;降级走回滚片
//   不走本片。升级种类登记五类(解析器/门形/排期/合法门/管线),
//   种类外恒抛,不自创升级类型绕闸。
// - 范围分级:canary 试跑范围占比有上限(可配,默认 0.1 口径起点),
//   超限恒抛,先小范围验再全量;live 全量批准只许指挥官,canary/dry-run
//   批准人不得是申请人。驳回须理由+证据且不得自驳,驳回后重开新案。
// - 升级窗有界:窗起<窗终、窗长有上限(可配,默认 4 小时口径起点),
//   启动与逐步记录须在窗内;汇总点名 windowExpired 未终态案与
//   staleExecuting 执行过久案,不静默挂着。
// - 五步正序逐件对版:baseline-snapshot→parser→gate-shape→schedule→
//   catalog-recheck,乱序恒抛;目录卡复查步预期数须等于声明目录卡数,
//   其余步预期数封顶声明源数,完成数不得超预期,同一步不记两遍双计;
//   五步齐且逐数做满才进核验,缺步/未满逐件点名抛。
// - 升后独立核验:核验人不得是申请人/执行人;升后源数/目录卡数须与
//   声明逐数全等(升级不许悄悄丢源丢卡),偏差总数不得超过偏差预算
//   (可配,未注入预算恒 null 不垫判定、核验恒挡),目录卡读回+偏差
//   复查双证据;unknown 行不为零恒挡,disconnected 行须确认证据。
// - 失败不自愈:失败须成因登记+证据进 failed,汇总点名
//   failedAwaitingRollback 恒挡 passed;处置只许指挥官带证据确认走
//   回滚案(本片不自动回滚、不自动重试),确认后进 rollback-confirmed。
//   未启动可由申请人/指挥官中止。终态不复活。
// - 防双升级:案号/幂等键全账唯一;同一目标队列同时只许一笔未终态
//   升级案,两席同时升同一盘恒抛。凭证/令牌/密钥字段出现直接抛。
// - 覆盖不垫数:应覆盖目标队列清单调用方注入,无 completed 案的队列
//   逐项点名 uncovered,分母未注入/为空覆盖率恒 null;空账恒不通过。
// - 指纹链:计划时对表头算指纹并链上一笔(FNV-1a 轻哈希,明标不冒充
//   密码学签名),改声明不改指纹汇总点名 tampered 恒挡 passed。
// - 默认关 fail-closed:enabled 默认 false,关着计划/批准/启动/记录/
//   核验/失败/确认回滚/中止直接抛,汇总只读但 passed 恒 false。
//   本片纯内存口径模型,不真升级、不真跑、不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。
//   220/221/222 为指挥官报数,本席未独立核验,不进升级判定。

export const AUTO_ACQUIRE_UPGRADE_KINDS = [
  'parser', 'gate-shape', 'schedule', 'legal-gate', 'pipeline',
] as const;
export type AutoAcquireUpgradeKind = (typeof AUTO_ACQUIRE_UPGRADE_KINDS)[number];

export const AUTO_ACQUIRE_UPGRADE_MODES = ['dry-run', 'canary', 'live'] as const;
export type AutoAcquireUpgradeMode = (typeof AUTO_ACQUIRE_UPGRADE_MODES)[number];

/** 升级正序:先留基线,再升解析器/门形/排期,最后目录卡复查。 */
export const AUTO_ACQUIRE_UPGRADE_STEPS = [
  'baseline-snapshot', 'parser', 'gate-shape', 'schedule', 'catalog-recheck',
] as const;
export type AutoAcquireUpgradeStepKind = (typeof AUTO_ACQUIRE_UPGRADE_STEPS)[number];

export const AUTO_ACQUIRE_UPGRADE_FAILURES = [
  'compatibility-broken', 'deviation-spike', 'count-mismatch',
  'window-expired', 'operator-abort', 'other',
] as const;
export type AutoAcquireUpgradeFailure = (typeof AUTO_ACQUIRE_UPGRADE_FAILURES)[number];

export type AutoAcquireUpgradeState =
  | 'planned' | 'approved' | 'executing' | 'verifying'
  | 'completed' | 'failed' | 'rollback-confirmed' | 'rejected' | 'aborted';

const TERMINAL: AutoAcquireUpgradeState[] =
  ['completed', 'rollback-confirmed', 'rejected', 'aborted'];
const SEATS = ['commander', 'liudi', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6'];

export interface AutoAcquireUpgradeStep {
  kind: AutoAcquireUpgradeStepKind;
  expectedCount: number;
  doneCount: number;
  recordedBy: string;
  recordedAt: string;
  evidenceRef: string;
}

export interface AutoAcquireUpgradeInput {
  upgradeId: string;
  idempotencyKey: string;
  kind: AutoAcquireUpgradeKind;
  targetQueueRef: string;
  fromVersion: string;
  toVersion: string;
  /** 升级前已核验基线:没留底不许升。 */
  baselineSnapshotRef: string;
  baselineFingerprint: string;
  baselineAsOf: string;
  baselineVerifiedEvidenceRef: string;
  /** 预备好的回滚案引用:没退路不许升。 */
  rollbackCaseRef: string;
  /** 兼容性证据:新版读得懂旧登记/目录卡格式。 */
  compatibilityEvidenceRef: string;
  mode: AutoAcquireUpgradeMode;
  /** canary 试跑范围占比 0..1;live 须为 1,dry-run 须为 0。 */
  scopeRatio: number;
  requestedBy: string;
  plannedAt: string;
  windowStart: string;
  windowEnd: string;
  declaredSourceCount: number;
  declaredCatalogCardCount: number;
  /** 升后偏差总数上限;未注入恒 null,核验不垫判定恒挡。 */
  deviationBudget: number | null;
  evidenceRef: string;
}

export interface AutoAcquireUpgradeCase extends AutoAcquireUpgradeInput {
  sequence: number;
  state: AutoAcquireUpgradeState;
  prevFingerprint: string | null;
  fingerprint: string;
  approvedBy: string | null;
  approvedAt: string | null;
  approvalEvidenceRef: string | null;
  rejectedBy: string | null;
  rejectReason: string | null;
  startedBy: string | null;
  startedAt: string | null;
  steps: AutoAcquireUpgradeStep[];
  verifyingAt: string | null;
  verifiedBy: string | null;
  verifiedAt: string | null;
  completedAt: string | null;
  failure: AutoAcquireUpgradeFailure | null;
  failedAt: string | null;
  failureEvidenceRef: string | null;
  rollbackConfirmedBy: string | null;
  rollbackConfirmedAt: string | null;
  rollbackConfirmEvidenceRef: string | null;
  abortedBy: string | null;
  abortReason: string | null;
}

export interface AutoAcquireUpgradeBook {
  enabled: boolean;
  cases: Map<string, AutoAcquireUpgradeCase>;
  nextSequence: number;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireUpgradeSummary {
  totalCases: number;
  byState: Record<AutoAcquireUpgradeState, number>;
  byMode: Record<AutoAcquireUpgradeMode, number>;
  byKind: Record<AutoAcquireUpgradeKind, number>;
  pendingApproval: string[];
  executing: string[];
  verifying: string[];
  windowExpired: string[];
  staleExecuting: string[];
  /** 失败未确认走回滚案逐件点名。 */
  failedAwaitingRollback: string[];
  stepCountMismatches: string[];
  staleBaselines: string[];
  /** 偏差预算未注入逐件点名(不垫判定)。 */
  missingDeviationBudget: string[];
  tampered: string[];
  uncovered: string[];
  coverageRate: number | null;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireUpgradeOptions {
  maxBaselineAgeHours?: number;
  maxWindowHours?: number;
  maxExecutingHours?: number;
  maxCanaryScopeRatio?: number;
}

const DEFAULTS = {
  maxBaselineAgeHours: 24, maxWindowHours: 4,
  maxExecutingHours: 2, maxCanaryScopeRatio: 0.1,
};
const FORBIDDEN_KEYS = ['credential', 'apiKey', 'token', 'secret', 'password', 'privateKey'];

function opts(o?: AutoAcquireUpgradeOptions) {
  const merged = { ...DEFAULTS, ...(o ?? {}) };
  for (const [k, v] of Object.entries(merged)) {
    if (!Number.isFinite(v) || v <= 0) throw new Error(`bad upgrade option ${k}`);
  }
  if (merged.maxCanaryScopeRatio > 1) throw new Error('bad upgrade option maxCanaryScopeRatio');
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
function fingerprintOf(input: AutoAcquireUpgradeInput, prev: string | null): string {
  const raw = [input.upgradeId, input.idempotencyKey, input.kind,
    input.targetQueueRef, input.fromVersion, input.toVersion,
    input.baselineSnapshotRef, input.baselineFingerprint, input.baselineAsOf,
    input.baselineVerifiedEvidenceRef, input.rollbackCaseRef,
    input.compatibilityEvidenceRef, input.mode, input.scopeRatio,
    input.requestedBy, input.plannedAt, input.windowStart, input.windowEnd,
    input.declaredSourceCount, input.declaredCatalogCardCount,
    input.deviationBudget ?? 'null', input.evidenceRef,
    prev ?? 'genesis'].join('|');
  let h = 0x811c9dc5;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function createAutoAcquireUpgradeBook(enabled = false): AutoAcquireUpgradeBook {
  return {
    enabled, cases: new Map(), nextSequence: 1,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}
function assertEnabled(book: AutoAcquireUpgradeBook): void {
  if (!book.enabled) throw new Error('auto-acquire upgrade disabled (default off)');
}
function getCase(book: AutoAcquireUpgradeBook, upgradeId: string): AutoAcquireUpgradeCase {
  const c = book.cases.get(upgradeId);
  if (!c) throw new Error(`unknown upgrade case ${upgradeId}`);
  return c;
}

export function planUpgrade(
  book: AutoAcquireUpgradeBook, input: AutoAcquireUpgradeInput,
  options?: AutoAcquireUpgradeOptions,
): AutoAcquireUpgradeCase {
  assertEnabled(book);
  const o = opts(options);
  assertNoForbidden(input, 'upgrade header');
  need(input.upgradeId, 'upgradeId'); need(input.idempotencyKey, 'idempotencyKey');
  need(input.targetQueueRef, 'targetQueueRef');
  need(input.fromVersion, 'fromVersion'); need(input.toVersion, 'toVersion');
  if (input.fromVersion === input.toVersion) {
    throw new Error('fromVersion equals toVersion (empty upgrade)');
  }
  need(input.baselineSnapshotRef, 'baselineSnapshotRef');
  need(input.baselineFingerprint, 'baselineFingerprint');
  need(input.baselineVerifiedEvidenceRef, 'baselineVerifiedEvidenceRef');
  need(input.rollbackCaseRef, 'rollbackCaseRef');
  need(input.compatibilityEvidenceRef, 'compatibilityEvidenceRef');
  needSeat(input.requestedBy, 'requestedBy'); need(input.evidenceRef, 'evidenceRef');
  if (!AUTO_ACQUIRE_UPGRADE_KINDS.includes(input.kind)) {
    throw new Error(`unknown upgrade kind ${input.kind}`);
  }
  if (!AUTO_ACQUIRE_UPGRADE_MODES.includes(input.mode)) {
    throw new Error(`unknown upgrade mode ${input.mode}`);
  }
  if (!Number.isFinite(input.scopeRatio) || input.scopeRatio < 0 || input.scopeRatio > 1) {
    throw new Error('bad scopeRatio');
  }
  if (input.mode === 'live' && input.scopeRatio !== 1) {
    throw new Error('live upgrade scopeRatio must be 1');
  }
  if (input.mode === 'dry-run' && input.scopeRatio !== 0) {
    throw new Error('dry-run upgrade scopeRatio must be 0');
  }
  if (input.mode === 'canary'
    && (input.scopeRatio <= 0 || input.scopeRatio > o.maxCanaryScopeRatio)) {
    throw new Error(`canary scopeRatio exceeds maxCanaryScopeRatio ${o.maxCanaryScopeRatio}`);
  }
  if (book.cases.has(input.upgradeId)) throw new Error(`duplicate upgradeId ${input.upgradeId}`);
  for (const c of book.cases.values()) {
    if (c.idempotencyKey === input.idempotencyKey) {
      throw new Error(`duplicate idempotencyKey ${input.idempotencyKey} (${c.upgradeId})`);
    }
    if (c.targetQueueRef === input.targetQueueRef
      && !TERMINAL.includes(c.state) && c.state !== 'failed') {
      throw new Error(`active upgrade already exists for ${input.targetQueueRef} (${c.upgradeId})`);
    }
  }
  const plannedMs = parseTime(input.plannedAt, 'plannedAt');
  const asOfMs = parseTime(input.baselineAsOf, 'baselineAsOf');
  if (asOfMs > plannedMs) throw new Error('baselineAsOf after plannedAt (future baseline)');
  if (input.mode === 'live'
    && plannedMs - asOfMs > o.maxBaselineAgeHours * 3600000) {
    throw new Error(`baseline stale for live upgrade (>${o.maxBaselineAgeHours}h)`);
  }
  const startMs = parseTime(input.windowStart, 'windowStart');
  const endMs = parseTime(input.windowEnd, 'windowEnd');
  if (endMs <= startMs) throw new Error('windowEnd must be after windowStart');
  if (endMs - startMs > o.maxWindowHours * 3600000) {
    throw new Error(`upgrade window exceeds maxWindowHours ${o.maxWindowHours}`);
  }
  if (plannedMs > endMs) throw new Error('plannedAt after windowEnd');
  for (const [k, v] of Object.entries({
    declaredSourceCount: input.declaredSourceCount,
    declaredCatalogCardCount: input.declaredCatalogCardCount,
  })) {
    if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${k}`);
  }
  if (input.declaredSourceCount === 0) {
    throw new Error('declaredSourceCount must be positive (empty upgrade)');
  }
  if (input.declaredCatalogCardCount > input.declaredSourceCount) {
    throw new Error('declaredCatalogCardCount exceeds declaredSourceCount');
  }
  if (input.deviationBudget !== null
    && (!Number.isInteger(input.deviationBudget) || input.deviationBudget < 0)) {
    throw new Error('bad deviationBudget');
  }
  const prev = book.cases.size
    ? [...book.cases.values()].reduce((a, b) => (b.sequence > a.sequence ? b : a)).fingerprint
    : null;
  const entry: AutoAcquireUpgradeCase = {
    ...input, sequence: book.nextSequence++, state: 'planned',
    prevFingerprint: prev, fingerprint: fingerprintOf(input, prev),
    approvedBy: null, approvedAt: null, approvalEvidenceRef: null,
    rejectedBy: null, rejectReason: null,
    startedBy: null, startedAt: null, steps: [], verifyingAt: null,
    verifiedBy: null, verifiedAt: null, completedAt: null,
    failure: null, failedAt: null, failureEvidenceRef: null,
    rollbackConfirmedBy: null, rollbackConfirmedAt: null,
    rollbackConfirmEvidenceRef: null, abortedBy: null, abortReason: null,
  };
  book.cases.set(entry.upgradeId, entry);
  return entry;
}

export function approveUpgrade(
  book: AutoAcquireUpgradeBook, upgradeId: string,
  approvedBy: string, at: string, evidenceRef: string,
): AutoAcquireUpgradeCase {
  assertEnabled(book);
  const c = getCase(book, upgradeId);
  needSeat(approvedBy, 'approvedBy'); need(evidenceRef, 'approvalEvidenceRef');
  if (c.state !== 'planned') throw new Error(`upgrade ${upgradeId} not planned (${c.state})`);
  if (c.mode === 'live' && approvedBy !== 'commander') {
    throw new Error('only commander may approve live upgrade');
  }
  if (c.mode !== 'live' && approvedBy === c.requestedBy) {
    throw new Error('requester cannot approve own canary/dry-run upgrade');
  }
  const atMs = parseTime(at, 'approvedAt');
  if (atMs < parseTime(c.plannedAt, 'plannedAt')) throw new Error('approvedAt before plannedAt');
  if (atMs > parseTime(c.windowEnd, 'windowEnd')) throw new Error('approvedAt after windowEnd');
  c.state = 'approved'; c.approvedBy = approvedBy; c.approvedAt = at;
  c.approvalEvidenceRef = evidenceRef;
  return c;
}

export function rejectUpgrade(
  book: AutoAcquireUpgradeBook, upgradeId: string,
  rejectedBy: string, reason: string, evidenceRef: string, at: string,
): AutoAcquireUpgradeCase {
  assertEnabled(book);
  const c = getCase(book, upgradeId);
  needSeat(rejectedBy, 'rejectedBy'); need(reason, 'rejectReason');
  need(evidenceRef, 'rejectEvidenceRef');
  if (c.state !== 'planned') throw new Error(`upgrade ${upgradeId} not planned (${c.state})`);
  if (rejectedBy === c.requestedBy) throw new Error('requester cannot reject own upgrade (abort instead)');
  if (parseTime(at, 'rejectedAt') < parseTime(c.plannedAt, 'plannedAt')) {
    throw new Error('rejectedAt before plannedAt');
  }
  c.state = 'rejected'; c.rejectedBy = rejectedBy; c.rejectReason = reason;
  return c;
}

export function startUpgrade(
  book: AutoAcquireUpgradeBook, upgradeId: string, startedBy: string, at: string,
): AutoAcquireUpgradeCase {
  assertEnabled(book);
  const c = getCase(book, upgradeId);
  needSeat(startedBy, 'startedBy');
  if (c.state !== 'approved') throw new Error(`upgrade ${upgradeId} not approved (${c.state})`);
  const atMs = parseTime(at, 'startedAt');
  if (atMs < parseTime(c.windowStart, 'windowStart')
    || atMs > parseTime(c.windowEnd, 'windowEnd')) {
    throw new Error('startedAt outside upgrade window');
  }
  c.state = 'executing'; c.startedBy = startedBy; c.startedAt = at;
  return c;
}

export function recordUpgradeStep(
  book: AutoAcquireUpgradeBook, upgradeId: string, step: AutoAcquireUpgradeStep,
): AutoAcquireUpgradeCase {
  assertEnabled(book);
  const c = getCase(book, upgradeId);
  assertNoForbidden(step, 'upgrade step');
  needSeat(step.recordedBy, 'step.recordedBy'); need(step.evidenceRef, 'step.evidenceRef');
  if (c.state !== 'executing') throw new Error(`upgrade ${upgradeId} not executing (${c.state})`);
  if (!AUTO_ACQUIRE_UPGRADE_STEPS.includes(step.kind)) {
    throw new Error(`unknown upgrade step ${step.kind}`);
  }
  if (c.steps.some((s) => s.kind === step.kind)) {
    throw new Error(`duplicate upgrade step ${step.kind}`);
  }
  const nextKind = AUTO_ACQUIRE_UPGRADE_STEPS[c.steps.length];
  if (step.kind !== nextKind) {
    throw new Error(`upgrade step out of order: expected ${nextKind}, got ${step.kind}`);
  }
  for (const [k, v] of Object.entries({
    expectedCount: step.expectedCount, doneCount: step.doneCount,
  })) {
    if (!Number.isInteger(v) || v < 0) throw new Error(`bad step ${k}`);
  }
  if (step.kind === 'catalog-recheck'
    && step.expectedCount !== c.declaredCatalogCardCount) {
    throw new Error(`step catalog-recheck expectedCount ${step.expectedCount}`
      + ` != declared ${c.declaredCatalogCardCount}`);
  }
  if (step.expectedCount > c.declaredSourceCount) {
    throw new Error(`step ${step.kind} expectedCount exceeds declaredSourceCount`);
  }
  if (step.doneCount > step.expectedCount) {
    throw new Error(`step ${step.kind} doneCount exceeds expectedCount`);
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

/** 五步正序齐且逐数做满才进核验;缺步/未满逐件点名抛。 */
export function finishUpgradeExecution(
  book: AutoAcquireUpgradeBook, upgradeId: string, at: string,
): AutoAcquireUpgradeCase {
  assertEnabled(book);
  const c = getCase(book, upgradeId);
  if (c.state !== 'executing') throw new Error(`upgrade ${upgradeId} not executing (${c.state})`);
  const missing = AUTO_ACQUIRE_UPGRADE_STEPS.filter(
    (k) => !c.steps.some((s) => s.kind === k));
  if (missing.length) throw new Error(`upgrade steps missing: ${missing.join(',')}`);
  const short = c.steps.filter((s) => s.doneCount !== s.expectedCount).map((s) => s.kind);
  if (short.length) throw new Error(`upgrade steps short: ${short.join(',')}`);
  const atMs = parseTime(at, 'verifyingAt');
  const last = c.steps[c.steps.length - 1];
  if (atMs < parseTime(last.recordedAt, 'step.recordedAt')) {
    throw new Error('verifyingAt before last step');
  }
  if (atMs > parseTime(c.windowEnd, 'windowEnd')) throw new Error('verifyingAt after windowEnd');
  c.state = 'verifying'; c.verifyingAt = at;
  return c;
}

export interface AutoAcquireUpgradeVerification {
  verifiedBy: string;
  at: string;
  postSourceCount: number;
  postCatalogCardCount: number;
  postDeviationTotal: number;
  unknownRowCount: number;
  disconnectedRowCount: number;
  disconnectedAckEvidenceRef: string | null;
  catalogReadbackEvidenceRef: string;
  deviationRecheckEvidenceRef: string;
}

export function verifyUpgrade(
  book: AutoAcquireUpgradeBook, upgradeId: string,
  v: AutoAcquireUpgradeVerification,
): AutoAcquireUpgradeCase {
  assertEnabled(book);
  const c = getCase(book, upgradeId);
  assertNoForbidden(v, 'upgrade verification');
  needSeat(v.verifiedBy, 'verifiedBy');
  need(v.catalogReadbackEvidenceRef, 'catalogReadbackEvidenceRef');
  need(v.deviationRecheckEvidenceRef, 'deviationRecheckEvidenceRef');
  if (c.state !== 'verifying') throw new Error(`upgrade ${upgradeId} not verifying (${c.state})`);
  if (v.verifiedBy === c.requestedBy || v.verifiedBy === c.startedBy) {
    throw new Error('requester/executor cannot verify own upgrade');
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
  if (c.deviationBudget === null) {
    throw new Error('deviationBudget not injected (null), cannot verify upgrade');
  }
  if (v.postSourceCount !== c.declaredSourceCount
    || v.postCatalogCardCount !== c.declaredCatalogCardCount) {
    throw new Error('post-upgrade counts do not match declared counts (source/card lost)');
  }
  if (v.postDeviationTotal > c.deviationBudget) {
    throw new Error(`post-upgrade deviation ${v.postDeviationTotal}`
      + ` exceeds deviationBudget ${c.deviationBudget}`);
  }
  if (v.unknownRowCount > 0) throw new Error('unknown rows remain after upgrade');
  if (v.disconnectedRowCount > 0) {
    need(v.disconnectedAckEvidenceRef ?? '', 'disconnectedAckEvidenceRef');
  }
  if (fingerprintOf(c, c.prevFingerprint) !== c.fingerprint) {
    throw new Error(`upgrade ${upgradeId} fingerprint mismatch (tampered)`);
  }
  c.state = 'completed'; c.verifiedBy = v.verifiedBy; c.verifiedAt = v.at;
  c.completedAt = v.at;
  return c;
}

export function failUpgrade(
  book: AutoAcquireUpgradeBook, upgradeId: string,
  failure: AutoAcquireUpgradeFailure, at: string, evidenceRef: string,
): AutoAcquireUpgradeCase {
  assertEnabled(book);
  const c = getCase(book, upgradeId);
  need(evidenceRef, 'failureEvidenceRef');
  if (!AUTO_ACQUIRE_UPGRADE_FAILURES.includes(failure)) {
    throw new Error(`unknown upgrade failure ${failure}`);
  }
  if (c.state !== 'executing' && c.state !== 'verifying') {
    throw new Error(`upgrade ${upgradeId} not executing/verifying (${c.state})`);
  }
  if (parseTime(at, 'failedAt') < parseTime(c.startedAt as string, 'startedAt')) {
    throw new Error('failedAt before startedAt');
  }
  c.state = 'failed'; c.failure = failure; c.failedAt = at;
  c.failureEvidenceRef = evidenceRef;
  return c;
}

/** 失败确认走预备回滚案:只许指挥官带证据;本片不自动回滚、不自动重试。 */
export function confirmUpgradeRollback(
  book: AutoAcquireUpgradeBook, upgradeId: string,
  confirmedBy: string, at: string, evidenceRef: string,
): AutoAcquireUpgradeCase {
  assertEnabled(book);
  const c = getCase(book, upgradeId);
  needSeat(confirmedBy, 'confirmedBy'); need(evidenceRef, 'rollbackConfirmEvidenceRef');
  if (confirmedBy !== 'commander') {
    throw new Error('only commander may confirm rollback of a failed upgrade');
  }
  if (c.state !== 'failed') throw new Error(`upgrade ${upgradeId} not failed (${c.state})`);
  if (parseTime(at, 'rollbackConfirmedAt') < parseTime(c.failedAt as string, 'failedAt')) {
    throw new Error('rollbackConfirmedAt before failedAt');
  }
  c.state = 'rollback-confirmed'; c.rollbackConfirmedBy = confirmedBy;
  c.rollbackConfirmedAt = at; c.rollbackConfirmEvidenceRef = evidenceRef;
  return c;
}

export function abortUpgrade(
  book: AutoAcquireUpgradeBook, upgradeId: string,
  abortedBy: string, reason: string, at: string,
): AutoAcquireUpgradeCase {
  assertEnabled(book);
  const c = getCase(book, upgradeId);
  needSeat(abortedBy, 'abortedBy'); need(reason, 'abortReason');
  if (c.state !== 'planned' && c.state !== 'approved') {
    throw new Error(`upgrade ${upgradeId} already started (${c.state}), fail it instead`);
  }
  if (abortedBy !== c.requestedBy && abortedBy !== 'commander') {
    throw new Error('only requester or commander may abort an upgrade');
  }
  if (parseTime(at, 'abortedAt') < parseTime(c.plannedAt, 'plannedAt')) {
    throw new Error('abortedAt before plannedAt');
  }
  c.state = 'aborted'; c.abortedBy = abortedBy; c.abortReason = reason;
  return c;
}

export function summarizeAutoAcquireUpgrade(
  book: AutoAcquireUpgradeBook, now: string,
  expectedTargetQueues?: string[] | null,
  options?: AutoAcquireUpgradeOptions,
): AutoAcquireUpgradeSummary {
  const o = opts(options);
  const nowMs = parseTime(now, 'now');
  const cases = [...book.cases.values()].sort((a, b) => a.sequence - b.sequence);
  const byState = Object.fromEntries(
    (['planned', 'approved', 'executing', 'verifying', 'completed',
      'failed', 'rollback-confirmed', 'rejected', 'aborted'] as AutoAcquireUpgradeState[])
      .map((s) => [s, 0])) as Record<AutoAcquireUpgradeState, number>;
  const byMode: Record<AutoAcquireUpgradeMode, number> =
    { 'dry-run': 0, canary: 0, live: 0 };
  const byKind = Object.fromEntries(
    AUTO_ACQUIRE_UPGRADE_KINDS.map((k) => [k, 0]),
  ) as Record<AutoAcquireUpgradeKind, number>;
  for (const c of cases) { byState[c.state]++; byMode[c.mode]++; byKind[c.kind]++; }
  const ids = (pred: (c: AutoAcquireUpgradeCase) => boolean) =>
    cases.filter(pred).map((c) => c.upgradeId);
  const pendingApproval = ids((c) => c.state === 'planned');
  const executing = ids((c) => c.state === 'executing');
  const verifying = ids((c) => c.state === 'verifying');
  const windowExpired = ids((c) => !TERMINAL.includes(c.state) && c.state !== 'failed'
    && nowMs > parseTime(c.windowEnd, 'windowEnd'));
  const staleExecuting = ids((c) => c.state === 'executing' && c.startedAt !== null
    && nowMs - parseTime(c.startedAt, 'startedAt') > o.maxExecutingHours * 3600000);
  const failedAwaitingRollback = ids((c) => c.state === 'failed');
  const stepCountMismatches = ids((c) => c.steps.some(
    (s) => s.doneCount !== s.expectedCount));
  const staleBaselines = ids((c) => parseTime(c.plannedAt, 'plannedAt')
    - parseTime(c.baselineAsOf, 'baselineAsOf') > o.maxBaselineAgeHours * 3600000);
  const missingDeviationBudget = ids((c) => c.deviationBudget === null);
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
    && failedAwaitingRollback.length === 0 && tampered.length === 0
    && uncovered.length === 0;
  return {
    totalCases: cases.length, byState, byMode, byKind,
    pendingApproval, executing, verifying, windowExpired, staleExecuting,
    failedAwaitingRollback, stepCountMismatches, staleBaselines,
    missingDeviationBudget, tampered, uncovered, coverageRate, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertAutoAcquireUpgradePassed(
  book: AutoAcquireUpgradeBook, now: string,
  expectedTargetQueues?: string[] | null,
  options?: AutoAcquireUpgradeOptions,
): AutoAcquireUpgradeSummary {
  const s = summarizeAutoAcquireUpgrade(book, now, expectedTargetQueues, options);
  if (!s.passed) {
    throw new Error(`auto-acquire upgrade not passed: pending=${s.pendingApproval.length}`
      + ` executing=${s.executing.length} verifying=${s.verifying.length}`
      + ` windowExpired=${s.windowExpired.length} failed=${s.failedAwaitingRollback.length}`
      + ` tampered=${s.tampered.length} uncovered=${s.uncovered.length}`
      + ` total=${s.totalCases}`);
  }
  return s;
}
