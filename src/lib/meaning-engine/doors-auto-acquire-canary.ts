// 数据源自动化获取灰度口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收 · liudi-new-s5w185-1225)
//
// 与升级片(upgrade)/回滚片(rollback)的分工:升级管能力升版作业本身
// (含 canary 模式的范围上限);回滚管出事逆序退回基线;本片管灰度放量
// 本身——新解析器/门形/排期先放一小撮源观察,指标过门才逐级放大,
// 指标破线立即停放量,不许一步全量、不许凭感觉扩围。
// 计划了≠批准了≠放量了≠观察够了≠指标过了≠全量了≠闭环:
// - 分级放量写死递增:阶段占比逐级严格递增,首级有上限(可配,默认
//   0.05 口径起点),末级须为 1(全量)且至少两级;跳级放量恒抛,
//   每级须观察满最短观察时长(可配,默认 2 小时)才许判晋级。
// - 队列子集确定性:每级入选源数须与占比×声明源数对版(向上取整),
//   入选规则证据必填(确定性分桶/名单),不许挑好源凑数;断连源
//   (221/222 类)不得入选灰度,入选数含断连逐件点名恒挡。
// - 指标门先行注入:错误率上限/偏差预算/最少样本数计划时注入,
//   未注入恒 null 不垫判定、晋级恒挡;观察记录须样本数/错误数/
//   偏差总数/目录卡读回证据,样本不足判 insufficient 不晋级。
// - 破线自动停:错误率超上限或偏差超预算或 unknown 行非零,观察
//   记录当场判 breached 并冻结晋级;处置只许指挥官确认回滚
//   (本片不自动回滚、不自动重试),或带证据降级回上一级重观察。
// - 晋级独立批准:晋级批准人不得是申请人/观察记录人;晋到全量
//   (末级)只许指挥官批准。驳回/中止留痕,终态不复活。
// - 灰度窗有界:窗起<窗终、窗长上限可配(默认 72 小时口径起点),
//   放量与观察记录须在窗内;汇总点名 windowExpired 与
//   staleObserving(观察过久未判)案,不静默挂着。
// - 防双灰度:案号/幂等键全账唯一;同一目标队列同时只许一笔
//   未终态灰度案。凭证/令牌/密钥字段出现直接抛。
// - 覆盖不垫数:应覆盖目标队列清单调用方注入,无 completed 案的
//   队列逐项点名 uncovered,分母未注入/为空覆盖率恒 null;
//   空账恒不通过。
// - 指纹链:计划时对表头算指纹并链上一笔(FNV-1a 轻哈希,明标不
//   冒充密码学签名),改声明不改指纹汇总点名 tampered 恒挡 passed。
// - 默认关 fail-closed:enabled 默认 false,关着计划/批准/放量/
//   观察/晋级/降级/确认回滚/中止直接抛,汇总只读但 passed 恒 false。
//   本片纯内存口径模型,不真放量、不真跑、不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。
//   220/221/222 为指挥官报数,本席未独立核验,不进灰度判定。

export const AUTO_ACQUIRE_CANARY_KINDS = [
  'parser', 'gate-shape', 'schedule', 'legal-gate', 'pipeline',
] as const;
export type AutoAcquireCanaryKind = (typeof AUTO_ACQUIRE_CANARY_KINDS)[number];

export const AUTO_ACQUIRE_CANARY_BREACHES = [
  'error-rate', 'deviation-budget', 'unknown-rows', 'sample-insufficient',
] as const;
export type AutoAcquireCanaryBreach = (typeof AUTO_ACQUIRE_CANARY_BREACHES)[number];

export type AutoAcquireCanaryState =
  | 'planned' | 'approved' | 'observing' | 'breached'
  | 'completed' | 'rollback-confirmed' | 'rejected' | 'aborted';

const TERMINAL: AutoAcquireCanaryState[] =
  ['completed', 'rollback-confirmed', 'rejected', 'aborted'];
const SEATS = ['commander', 'liudi', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6'];

export interface AutoAcquireCanaryStage {
  /** 本级放量占比 0..1,逐级严格递增,末级须为 1。 */
  ratio: number;
  /** 本级入选源数,须等于 ceil(ratio × 声明源数)。 */
  cohortSourceCount: number;
}

export interface AutoAcquireCanaryObservation {
  stageIndex: number;
  recordedBy: string;
  recordedAt: string;
  sampleCount: number;
  errorCount: number;
  deviationTotal: number;
  unknownRowCount: number;
  catalogReadbackEvidenceRef: string;
  evidenceRef: string;
}

export interface AutoAcquireCanaryInput {
  canaryId: string;
  idempotencyKey: string;
  kind: AutoAcquireCanaryKind;
  targetQueueRef: string;
  fromVersion: string;
  toVersion: string;
  stages: AutoAcquireCanaryStage[];
  /** 入选规则证据:确定性分桶/名单,不许挑好源凑数。 */
  cohortSelectionEvidenceRef: string;
  /** 声明源数与其中断连源数:断连源不得入选灰度。 */
  declaredSourceCount: number;
  disconnectedSourceCount: number;
  /** 指标门:未注入恒 null,晋级不垫判定恒挡。 */
  maxErrorRate: number | null;
  deviationBudget: number | null;
  minSampleCount: number | null;
  /** 预备好的回滚案引用:没退路不许灰度。 */
  rollbackCaseRef: string;
  requestedBy: string;
  plannedAt: string;
  windowStart: string;
  windowEnd: string;
  evidenceRef: string;
}

export interface AutoAcquireCanaryCase extends AutoAcquireCanaryInput {
  sequence: number;
  state: AutoAcquireCanaryState;
  prevFingerprint: string | null;
  fingerprint: string;
  approvedBy: string | null;
  approvedAt: string | null;
  approvalEvidenceRef: string | null;
  rejectedBy: string | null;
  rejectReason: string | null;
  /** 当前观察级下标;未放量为 -1。 */
  currentStageIndex: number;
  stageStartedAt: string | null;
  observations: AutoAcquireCanaryObservation[];
  breaches: AutoAcquireCanaryBreach[];
  breachedAt: string | null;
  promotions: { fromStage: number; toStage: number; by: string; at: string; evidenceRef: string }[];
  demotions: { fromStage: number; toStage: number; by: string; at: string; evidenceRef: string }[];
  completedAt: string | null;
  rollbackConfirmedBy: string | null;
  rollbackConfirmedAt: string | null;
  rollbackConfirmEvidenceRef: string | null;
  abortedBy: string | null;
  abortReason: string | null;
}

export interface AutoAcquireCanaryBook {
  enabled: boolean;
  cases: Map<string, AutoAcquireCanaryCase>;
  nextSequence: number;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireCanarySummary {
  totalCases: number;
  byState: Record<AutoAcquireCanaryState, number>;
  byKind: Record<AutoAcquireCanaryKind, number>;
  pendingApproval: string[];
  observing: string[];
  breached: string[];
  windowExpired: string[];
  staleObserving: string[];
  /** 指标门未注入逐件点名(不垫判定)。 */
  missingMetricGates: string[];
  tampered: string[];
  uncovered: string[];
  coverageRate: number | null;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireCanaryOptions {
  maxInitialRatio?: number;
  minObservationHours?: number;
  maxWindowHours?: number;
  maxObservingHours?: number;
}

const DEFAULTS = {
  maxInitialRatio: 0.05, minObservationHours: 2,
  maxWindowHours: 72, maxObservingHours: 24,
};
const FORBIDDEN_KEYS = ['credential', 'apiKey', 'token', 'secret', 'password', 'privateKey'];

function opts(o?: AutoAcquireCanaryOptions) {
  const merged = { ...DEFAULTS, ...(o ?? {}) };
  for (const [k, v] of Object.entries(merged)) {
    if (!Number.isFinite(v) || v <= 0) throw new Error(`bad canary option ${k}`);
  }
  if (merged.maxInitialRatio > 1) throw new Error('bad canary option maxInitialRatio');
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
function fingerprintOf(input: AutoAcquireCanaryInput, prev: string | null): string {
  const raw = [input.canaryId, input.idempotencyKey, input.kind,
    input.targetQueueRef, input.fromVersion, input.toVersion,
    input.stages.map((s) => `${s.ratio}:${s.cohortSourceCount}`).join(','),
    input.cohortSelectionEvidenceRef, input.declaredSourceCount,
    input.disconnectedSourceCount, input.maxErrorRate ?? 'null',
    input.deviationBudget ?? 'null', input.minSampleCount ?? 'null',
    input.rollbackCaseRef, input.requestedBy, input.plannedAt,
    input.windowStart, input.windowEnd, input.evidenceRef,
    prev ?? 'genesis'].join('|');
  let h = 0x811c9dc5;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function createAutoAcquireCanaryBook(enabled = false): AutoAcquireCanaryBook {
  return {
    enabled, cases: new Map(), nextSequence: 1,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}
function assertEnabled(book: AutoAcquireCanaryBook): void {
  if (!book.enabled) throw new Error('auto-acquire canary disabled (default off)');
}
function getCase(book: AutoAcquireCanaryBook, canaryId: string): AutoAcquireCanaryCase {
  const c = book.cases.get(canaryId);
  if (!c) throw new Error(`unknown canary case ${canaryId}`);
  return c;
}

export function planCanary(
  book: AutoAcquireCanaryBook, input: AutoAcquireCanaryInput,
  options?: AutoAcquireCanaryOptions,
): AutoAcquireCanaryCase {
  assertEnabled(book);
  const o = opts(options);
  assertNoForbidden(input, 'canary header');
  need(input.canaryId, 'canaryId'); need(input.idempotencyKey, 'idempotencyKey');
  need(input.targetQueueRef, 'targetQueueRef');
  need(input.fromVersion, 'fromVersion'); need(input.toVersion, 'toVersion');
  if (input.fromVersion === input.toVersion) {
    throw new Error('fromVersion equals toVersion (empty canary)');
  }
  need(input.cohortSelectionEvidenceRef, 'cohortSelectionEvidenceRef');
  need(input.rollbackCaseRef, 'rollbackCaseRef');
  needSeat(input.requestedBy, 'requestedBy'); need(input.evidenceRef, 'evidenceRef');
  if (!AUTO_ACQUIRE_CANARY_KINDS.includes(input.kind)) {
    throw new Error(`unknown canary kind ${input.kind}`);
  }
  for (const [k, v] of Object.entries({
    declaredSourceCount: input.declaredSourceCount,
    disconnectedSourceCount: input.disconnectedSourceCount,
  })) {
    if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${k}`);
  }
  if (input.declaredSourceCount === 0) {
    throw new Error('declaredSourceCount must be positive (empty canary)');
  }
  if (input.disconnectedSourceCount > input.declaredSourceCount) {
    throw new Error('disconnectedSourceCount exceeds declaredSourceCount');
  }
  if (!Array.isArray(input.stages) || input.stages.length < 2) {
    throw new Error('canary needs at least two stages (no one-step full rollout)');
  }
  let prevRatio = 0;
  input.stages.forEach((s, i) => {
    assertNoForbidden(s, `canary stage ${i}`);
    if (!Number.isFinite(s.ratio) || s.ratio <= 0 || s.ratio > 1) {
      throw new Error(`bad stage ${i} ratio`);
    }
    if (s.ratio <= prevRatio) {
      throw new Error(`stage ratios must strictly increase (stage ${i})`);
    }
    prevRatio = s.ratio;
    const expected = Math.ceil(s.ratio * input.declaredSourceCount);
    if (s.cohortSourceCount !== expected) {
      throw new Error(`stage ${i} cohortSourceCount ${s.cohortSourceCount}`
        + ` != ceil(ratio*declared) ${expected}`);
    }
    // 断连源不得入选:入选数不得超过可入选源数(末级全量除外须明标)。
    if (i < input.stages.length - 1
      && s.cohortSourceCount > input.declaredSourceCount - input.disconnectedSourceCount) {
      throw new Error(`stage ${i} cohort includes disconnected sources`);
    }
  });
  if (input.stages[0].ratio > o.maxInitialRatio) {
    throw new Error(`initial canary ratio exceeds maxInitialRatio ${o.maxInitialRatio}`);
  }
  if (input.stages[input.stages.length - 1].ratio !== 1) {
    throw new Error('final canary stage ratio must be 1 (full rollout)');
  }
  if (input.maxErrorRate !== null
    && (!Number.isFinite(input.maxErrorRate)
      || input.maxErrorRate < 0 || input.maxErrorRate > 1)) {
    throw new Error('bad maxErrorRate');
  }
  if (input.deviationBudget !== null
    && (!Number.isInteger(input.deviationBudget) || input.deviationBudget < 0)) {
    throw new Error('bad deviationBudget');
  }
  if (input.minSampleCount !== null
    && (!Number.isInteger(input.minSampleCount) || input.minSampleCount <= 0)) {
    throw new Error('bad minSampleCount');
  }
  if (book.cases.has(input.canaryId)) throw new Error(`duplicate canaryId ${input.canaryId}`);
  for (const c of book.cases.values()) {
    if (c.idempotencyKey === input.idempotencyKey) {
      throw new Error(`duplicate idempotencyKey ${input.idempotencyKey} (${c.canaryId})`);
    }
    if (c.targetQueueRef === input.targetQueueRef && !TERMINAL.includes(c.state)) {
      throw new Error(`active canary already exists for ${input.targetQueueRef} (${c.canaryId})`);
    }
  }
  const plannedMs = parseTime(input.plannedAt, 'plannedAt');
  const startMs = parseTime(input.windowStart, 'windowStart');
  const endMs = parseTime(input.windowEnd, 'windowEnd');
  if (endMs <= startMs) throw new Error('windowEnd must be after windowStart');
  if (endMs - startMs > o.maxWindowHours * 3600000) {
    throw new Error(`canary window exceeds maxWindowHours ${o.maxWindowHours}`);
  }
  if (plannedMs > endMs) throw new Error('plannedAt after windowEnd');
  const prev = book.cases.size
    ? [...book.cases.values()].reduce((a, b) => (b.sequence > a.sequence ? b : a)).fingerprint
    : null;
  const entry: AutoAcquireCanaryCase = {
    ...input, stages: input.stages.map((s) => ({ ...s })),
    sequence: book.nextSequence++, state: 'planned',
    prevFingerprint: prev, fingerprint: fingerprintOf(input, prev),
    approvedBy: null, approvedAt: null, approvalEvidenceRef: null,
    rejectedBy: null, rejectReason: null,
    currentStageIndex: -1, stageStartedAt: null, observations: [],
    breaches: [], breachedAt: null, promotions: [], demotions: [],
    completedAt: null, rollbackConfirmedBy: null, rollbackConfirmedAt: null,
    rollbackConfirmEvidenceRef: null, abortedBy: null, abortReason: null,
  };
  book.cases.set(entry.canaryId, entry);
  return entry;
}

export function approveCanary(
  book: AutoAcquireCanaryBook, canaryId: string,
  approvedBy: string, at: string, evidenceRef: string,
): AutoAcquireCanaryCase {
  assertEnabled(book);
  const c = getCase(book, canaryId);
  needSeat(approvedBy, 'approvedBy'); need(evidenceRef, 'approvalEvidenceRef');
  if (c.state !== 'planned') throw new Error(`canary ${canaryId} not planned (${c.state})`);
  if (approvedBy === c.requestedBy) {
    throw new Error('requester cannot approve own canary');
  }
  const atMs = parseTime(at, 'approvedAt');
  if (atMs < parseTime(c.plannedAt, 'plannedAt')) throw new Error('approvedAt before plannedAt');
  if (atMs > parseTime(c.windowEnd, 'windowEnd')) throw new Error('approvedAt after windowEnd');
  c.state = 'approved'; c.approvedBy = approvedBy; c.approvedAt = at;
  c.approvalEvidenceRef = evidenceRef;
  return c;
}

export function rejectCanary(
  book: AutoAcquireCanaryBook, canaryId: string,
  rejectedBy: string, reason: string, evidenceRef: string, at: string,
): AutoAcquireCanaryCase {
  assertEnabled(book);
  const c = getCase(book, canaryId);
  needSeat(rejectedBy, 'rejectedBy'); need(reason, 'rejectReason');
  need(evidenceRef, 'rejectEvidenceRef');
  if (c.state !== 'planned') throw new Error(`canary ${canaryId} not planned (${c.state})`);
  if (rejectedBy === c.requestedBy) throw new Error('requester cannot reject own canary (abort instead)');
  if (parseTime(at, 'rejectedAt') < parseTime(c.plannedAt, 'plannedAt')) {
    throw new Error('rejectedAt before plannedAt');
  }
  c.state = 'rejected'; c.rejectedBy = rejectedBy; c.rejectReason = reason;
  return c;
}

/** 放量到下一级(首放为第 0 级);跳级恒抛,晋级走 promoteCanary 带指标门。 */
export function startCanaryStage(
  book: AutoAcquireCanaryBook, canaryId: string,
  stageIndex: number, startedBy: string, at: string,
): AutoAcquireCanaryCase {
  assertEnabled(book);
  const c = getCase(book, canaryId);
  needSeat(startedBy, 'startedBy');
  if (c.state !== 'approved') throw new Error(`canary ${canaryId} not approved (${c.state})`);
  if (stageIndex !== 0) {
    throw new Error(`canary must start at stage 0, got ${stageIndex} (no skipping)`);
  }
  const atMs = parseTime(at, 'stageStartedAt');
  if (atMs < parseTime(c.windowStart, 'windowStart')
    || atMs > parseTime(c.windowEnd, 'windowEnd')) {
    throw new Error('stageStartedAt outside canary window');
  }
  c.state = 'observing'; c.currentStageIndex = 0; c.stageStartedAt = at;
  return c;
}

/** 观察记录:破线当场判 breached 冻结晋级;样本不足只记不晋级。 */
export function recordCanaryObservation(
  book: AutoAcquireCanaryBook, canaryId: string,
  obs: AutoAcquireCanaryObservation,
): AutoAcquireCanaryCase {
  assertEnabled(book);
  const c = getCase(book, canaryId);
  assertNoForbidden(obs, 'canary observation');
  needSeat(obs.recordedBy, 'obs.recordedBy');
  need(obs.catalogReadbackEvidenceRef, 'obs.catalogReadbackEvidenceRef');
  need(obs.evidenceRef, 'obs.evidenceRef');
  if (c.state !== 'observing') throw new Error(`canary ${canaryId} not observing (${c.state})`);
  if (obs.stageIndex !== c.currentStageIndex) {
    throw new Error(`observation stageIndex ${obs.stageIndex}`
      + ` != current stage ${c.currentStageIndex}`);
  }
  for (const [k, v] of Object.entries({
    sampleCount: obs.sampleCount, errorCount: obs.errorCount,
    deviationTotal: obs.deviationTotal, unknownRowCount: obs.unknownRowCount,
  })) {
    if (!Number.isInteger(v) || v < 0) throw new Error(`bad obs ${k}`);
  }
  if (obs.errorCount > obs.sampleCount) throw new Error('obs errorCount exceeds sampleCount');
  const atMs = parseTime(obs.recordedAt, 'obs.recordedAt');
  if (atMs < parseTime(c.stageStartedAt as string, 'stageStartedAt')) {
    throw new Error('obs recordedAt before stageStartedAt');
  }
  if (atMs > parseTime(c.windowEnd, 'windowEnd')) {
    throw new Error('obs recordedAt after windowEnd');
  }
  const last = c.observations[c.observations.length - 1];
  if (last && atMs < parseTime(last.recordedAt, 'obs.recordedAt')) {
    throw new Error('obs recordedAt goes backwards');
  }
  c.observations.push({ ...obs });
  const breaches: AutoAcquireCanaryBreach[] = [];
  if (c.maxErrorRate !== null && obs.sampleCount > 0
    && obs.errorCount / obs.sampleCount > c.maxErrorRate) breaches.push('error-rate');
  if (c.deviationBudget !== null && obs.deviationTotal > c.deviationBudget) {
    breaches.push('deviation-budget');
  }
  if (obs.unknownRowCount > 0) breaches.push('unknown-rows');
  if (breaches.length) {
    c.state = 'breached'; c.breaches = breaches; c.breachedAt = obs.recordedAt;
  }
  return c;
}

function latestObservation(c: AutoAcquireCanaryCase): AutoAcquireCanaryObservation | null {
  const list = c.observations.filter((x) => x.stageIndex === c.currentStageIndex);
  return list.length ? list[list.length - 1] : null;
}

/**
 * 晋级到下一级:观察满时长+本级有观察+指标门齐且未破线+独立批准。
 * 晋到末级(全量)只许指挥官;末级观察满且指标过门再晋一级即 completed
 * (toStage 等于 stages.length 表示全量完成)。
 */
export function promoteCanary(
  book: AutoAcquireCanaryBook, canaryId: string,
  promotedBy: string, at: string, evidenceRef: string,
  options?: AutoAcquireCanaryOptions,
): AutoAcquireCanaryCase {
  assertEnabled(book);
  const o = opts(options);
  const c = getCase(book, canaryId);
  needSeat(promotedBy, 'promotedBy'); need(evidenceRef, 'promotionEvidenceRef');
  if (c.state !== 'observing') throw new Error(`canary ${canaryId} not observing (${c.state})`);
  if (c.maxErrorRate === null || c.deviationBudget === null || c.minSampleCount === null) {
    throw new Error('metric gates not injected (null), cannot promote canary');
  }
  const obs = latestObservation(c);
  if (!obs) throw new Error(`no observation for stage ${c.currentStageIndex}`);
  if (promotedBy === c.requestedBy || promotedBy === obs.recordedBy) {
    throw new Error('requester/observer cannot promote own canary stage');
  }
  const atMs = parseTime(at, 'promotedAt');
  if (atMs - parseTime(c.stageStartedAt as string, 'stageStartedAt')
    < o.minObservationHours * 3600000) {
    throw new Error(`stage observed less than minObservationHours ${o.minObservationHours}`);
  }
  if (atMs < parseTime(obs.recordedAt, 'obs.recordedAt')) {
    throw new Error('promotedAt before latest observation');
  }
  if (atMs > parseTime(c.windowEnd, 'windowEnd')) throw new Error('promotedAt after windowEnd');
  if (obs.sampleCount < c.minSampleCount) {
    throw new Error(`sampleCount ${obs.sampleCount} below minSampleCount ${c.minSampleCount} (insufficient)`);
  }
  if (obs.sampleCount > 0 && obs.errorCount / obs.sampleCount > c.maxErrorRate) {
    throw new Error('error rate above maxErrorRate, cannot promote');
  }
  if (obs.deviationTotal > c.deviationBudget) {
    throw new Error('deviation above deviationBudget, cannot promote');
  }
  if (obs.unknownRowCount > 0) throw new Error('unknown rows remain, cannot promote');
  if (fingerprintOf(c, c.prevFingerprint) !== c.fingerprint) {
    throw new Error(`canary ${canaryId} fingerprint mismatch (tampered)`);
  }
  const fromStage = c.currentStageIndex;
  const toStage = fromStage + 1;
  const isFullRollout = toStage === c.stages.length - 1 || fromStage === c.stages.length - 1;
  if (isFullRollout && promotedBy !== 'commander') {
    throw new Error('only commander may promote canary to full rollout');
  }
  c.promotions.push({ fromStage, toStage, by: promotedBy, at, evidenceRef });
  if (fromStage === c.stages.length - 1) {
    c.state = 'completed'; c.completedAt = at;
  } else {
    c.currentStageIndex = toStage; c.stageStartedAt = at;
  }
  return c;
}

/** 破线后降级回上一级重观察:只许指挥官带证据;第 0 级破线只能回滚确认。 */
export function demoteCanary(
  book: AutoAcquireCanaryBook, canaryId: string,
  demotedBy: string, at: string, evidenceRef: string,
): AutoAcquireCanaryCase {
  assertEnabled(book);
  const c = getCase(book, canaryId);
  needSeat(demotedBy, 'demotedBy'); need(evidenceRef, 'demotionEvidenceRef');
  if (demotedBy !== 'commander') throw new Error('only commander may demote a breached canary');
  if (c.state !== 'breached') throw new Error(`canary ${canaryId} not breached (${c.state})`);
  if (c.currentStageIndex === 0) {
    throw new Error('stage 0 breached, confirm rollback instead of demoting');
  }
  if (parseTime(at, 'demotedAt') < parseTime(c.breachedAt as string, 'breachedAt')) {
    throw new Error('demotedAt before breachedAt');
  }
  if (parseTime(at, 'demotedAt') > parseTime(c.windowEnd, 'windowEnd')) {
    throw new Error('demotedAt after windowEnd');
  }
  const fromStage = c.currentStageIndex;
  c.currentStageIndex = fromStage - 1;
  c.stageStartedAt = at; c.state = 'observing';
  c.breaches = []; c.breachedAt = null;
  c.demotions.push({ fromStage, toStage: c.currentStageIndex, by: demotedBy, at, evidenceRef });
  return c;
}

/** 破线确认走预备回滚案:只许指挥官带证据;本片不自动回滚。 */
export function confirmCanaryRollback(
  book: AutoAcquireCanaryBook, canaryId: string,
  confirmedBy: string, at: string, evidenceRef: string,
): AutoAcquireCanaryCase {
  assertEnabled(book);
  const c = getCase(book, canaryId);
  needSeat(confirmedBy, 'confirmedBy'); need(evidenceRef, 'rollbackConfirmEvidenceRef');
  if (confirmedBy !== 'commander') {
    throw new Error('only commander may confirm rollback of a breached canary');
  }
  if (c.state !== 'breached') throw new Error(`canary ${canaryId} not breached (${c.state})`);
  if (parseTime(at, 'rollbackConfirmedAt') < parseTime(c.breachedAt as string, 'breachedAt')) {
    throw new Error('rollbackConfirmedAt before breachedAt');
  }
  c.state = 'rollback-confirmed'; c.rollbackConfirmedBy = confirmedBy;
  c.rollbackConfirmedAt = at; c.rollbackConfirmEvidenceRef = evidenceRef;
  return c;
}

export function abortCanary(
  book: AutoAcquireCanaryBook, canaryId: string,
  abortedBy: string, reason: string, at: string,
): AutoAcquireCanaryCase {
  assertEnabled(book);
  const c = getCase(book, canaryId);
  needSeat(abortedBy, 'abortedBy'); need(reason, 'abortReason');
  if (c.state !== 'planned' && c.state !== 'approved') {
    throw new Error(`canary ${canaryId} already started (${c.state}), breach/rollback instead`);
  }
  if (abortedBy !== c.requestedBy && abortedBy !== 'commander') {
    throw new Error('only requester or commander may abort a canary');
  }
  if (parseTime(at, 'abortedAt') < parseTime(c.plannedAt, 'plannedAt')) {
    throw new Error('abortedAt before plannedAt');
  }
  c.state = 'aborted'; c.abortedBy = abortedBy; c.abortReason = reason;
  return c;
}

export function summarizeAutoAcquireCanary(
  book: AutoAcquireCanaryBook, now: string,
  expectedTargetQueues?: string[] | null,
  options?: AutoAcquireCanaryOptions,
): AutoAcquireCanarySummary {
  const o = opts(options);
  const nowMs = parseTime(now, 'now');
  const cases = [...book.cases.values()].sort((a, b) => a.sequence - b.sequence);
  const byState = Object.fromEntries(
    (['planned', 'approved', 'observing', 'breached',
      'completed', 'rollback-confirmed', 'rejected', 'aborted'] as AutoAcquireCanaryState[])
      .map((s) => [s, 0])) as Record<AutoAcquireCanaryState, number>;
  const byKind = Object.fromEntries(
    AUTO_ACQUIRE_CANARY_KINDS.map((k) => [k, 0]),
  ) as Record<AutoAcquireCanaryKind, number>;
  for (const c of cases) { byState[c.state]++; byKind[c.kind]++; }
  const ids = (pred: (c: AutoAcquireCanaryCase) => boolean) =>
    cases.filter(pred).map((c) => c.canaryId);
  const pendingApproval = ids((c) => c.state === 'planned');
  const observing = ids((c) => c.state === 'observing');
  const breached = ids((c) => c.state === 'breached');
  const windowExpired = ids((c) => !TERMINAL.includes(c.state)
    && nowMs > parseTime(c.windowEnd, 'windowEnd'));
  const staleObserving = ids((c) => c.state === 'observing' && c.stageStartedAt !== null
    && nowMs - parseTime(c.stageStartedAt, 'stageStartedAt') > o.maxObservingHours * 3600000);
  const missingMetricGates = ids((c) => c.maxErrorRate === null
    || c.deviationBudget === null || c.minSampleCount === null);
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
    && pendingApproval.length === 0 && observing.length === 0
    && breached.length === 0 && byState.approved === 0
    && windowExpired.length === 0 && staleObserving.length === 0
    && tampered.length === 0 && uncovered.length === 0;
  return {
    totalCases: cases.length, byState, byKind,
    pendingApproval, observing, breached, windowExpired, staleObserving,
    missingMetricGates, tampered, uncovered, coverageRate, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertAutoAcquireCanaryPassed(
  book: AutoAcquireCanaryBook, now: string,
  expectedTargetQueues?: string[] | null,
  options?: AutoAcquireCanaryOptions,
): AutoAcquireCanarySummary {
  const s = summarizeAutoAcquireCanary(book, now, expectedTargetQueues, options);
  if (!s.passed) {
    throw new Error(`auto-acquire canary not passed: pending=${s.pendingApproval.length}`
      + ` observing=${s.observing.length} breached=${s.breached.length}`
      + ` windowExpired=${s.windowExpired.length} tampered=${s.tampered.length}`
      + ` uncovered=${s.uncovered.length} total=${s.totalCases}`);
  }
  return s;
}
