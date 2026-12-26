// 数据源自动化获取晋级口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收 · liudi-new-s5w186-1225)
//
// 与灰度片(canary)/升级片(upgrade)的分工:灰度管分级放量观察本身;
// 升级管能力升版作业;本片管晋级裁定本身——一个版本凭什么从一档
// 升到下一档(shadow→canary→limited→general→stable),证据够不够、
// 谁核验、谁批准、谁执行,三席分开,不许自报自晋。
// 观察了≠指标过了≠核验了≠批准了≠晋级了≠稳定了≠闭环:
// - 逐级晋级不跳级:toTier 必须是 fromTier 的下一档,跳档/同档/降档
//   在本片恒抛(降档走回滚片);晋到 general/stable 只许指挥官批准。
// - 指标门先行注入:错误率上限/偏差预算/最少样本/最短观察/最低覆盖
//   五门计划时注入,任一未注入恒 null 不垫判定,核验判 blocked 点名
//   metric-gate-missing,不许拿没设门当过了门。
// - 核验逐数对版:样本数/错误率/偏差总数/unknown 行/观察时长/覆盖率
//   逐项与门对版,任一破线判 blocked 并逐项点名原因;断连源
//   (221/222 类)不得计入已覆盖数,覆盖超可覆盖上限计划时恒抛。
// - 三席分开:核验人不得是申请人;批准人不得是申请人/核验人;执行人
//   不得是批准人。批准有有效期(可配,默认 24 小时口径起点),过期
//   恒挡须重新走核验批准,不许拿旧批准执行新晋级。
// - 冻结优先:planned/verified/approved 任一态发现破线可冻结,冻结后
//   批准/执行恒挡;解冻只许指挥官带证据,且解冻回 planned 须重新
//   核验——冻结前核验结论不复活。宁可误冻不可误晋。
// - 晋级窗有界:窗起<窗终、窗长上限可配(默认 72 小时),核验/批准/
//   执行须在窗内;汇总点名 windowExpired 与 stalePlanned 案。
// - 防双晋级:案号/幂等键全账唯一;同一队列+种类+版本同时只许一笔
//   未终态晋级案。凭证/令牌/密钥字段出现直接抛。
// - 覆盖不垫数:应覆盖目标队列清单调用方注入,无 promoted 案的队列
//   逐项点名 uncovered,分母未注入/为空覆盖率恒 null;空账恒不通过。
// - 指纹链:计划时对表头算指纹并链上一笔(FNV-1a 轻哈希,明标不
//   冒充密码学签名),改声明不改指纹汇总点名 tampered 恒挡 passed。
// - 默认关 fail-closed:enabled 默认 false,关着计划/核验/批准/执行/
//   冻结/解冻/驳回/中止直接抛,汇总只读但 passed 恒 false。
//   本片纯内存口径模型,不真晋级、不真跑、不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。
//   220/221/222 为指挥官报数,本席未独立核验,不进晋级判定。

export const AUTO_ACQUIRE_PROMOTION_KINDS = [
  'parser', 'gate-shape', 'schedule', 'legal-gate', 'pipeline',
] as const;
export type AutoAcquirePromotionKind = (typeof AUTO_ACQUIRE_PROMOTION_KINDS)[number];

export const AUTO_ACQUIRE_PROMOTION_TIERS = [
  'shadow', 'canary', 'limited', 'general', 'stable',
] as const;
export type AutoAcquirePromotionTier = (typeof AUTO_ACQUIRE_PROMOTION_TIERS)[number];

export const AUTO_ACQUIRE_PROMOTION_BLOCKS = [
  'metric-gate-missing', 'sample-insufficient', 'error-rate',
  'deviation-budget', 'unknown-rows', 'observation-too-short',
  'coverage-insufficient',
] as const;
export type AutoAcquirePromotionBlock = (typeof AUTO_ACQUIRE_PROMOTION_BLOCKS)[number];

export const AUTO_ACQUIRE_PROMOTION_FREEZE_REASONS = [
  'error-rate', 'deviation-budget', 'unknown-rows',
  'license-dispute', 'security-incident', 'commander-order',
] as const;
export type AutoAcquirePromotionFreezeReason =
  (typeof AUTO_ACQUIRE_PROMOTION_FREEZE_REASONS)[number];

export type AutoAcquirePromotionState =
  | 'planned' | 'verified' | 'approved' | 'promoted'
  | 'blocked' | 'frozen' | 'rejected' | 'aborted';

const TERMINAL: AutoAcquirePromotionState[] = ['promoted', 'rejected', 'aborted'];
const SEATS = ['commander', 'liudi', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6'];

export interface AutoAcquirePromotionInput {
  promotionId: string;
  idempotencyKey: string;
  kind: AutoAcquirePromotionKind;
  targetQueueRef: string;
  /** 晋级版本与被替代版本,同版晋级是空转恒抛。 */
  version: string;
  previousVersion: string;
  fromTier: AutoAcquirePromotionTier;
  toTier: AutoAcquirePromotionTier;
  /** 观察证据:灰度/影子案引用 + 目录卡读回 + 偏差复查,三件齐才许计划。 */
  observationCaseRef: string;
  catalogReadbackEvidenceRef: string;
  deviationReviewEvidenceRef: string;
  /** 预备好的回滚案引用:没退路不许晋级。 */
  rollbackCaseRef: string;
  observationStartedAt: string;
  observationEndedAt: string;
  sampleCount: number;
  errorCount: number;
  deviationTotal: number;
  unknownRowCount: number;
  /** 声明源数/已覆盖源数/断连源数:断连源不得计入已覆盖。 */
  declaredSourceCount: number;
  coveredSourceCount: number;
  disconnectedSourceCount: number;
  /** 五道指标门:未注入恒 null,核验不垫判定判 blocked。 */
  maxErrorRate: number | null;
  deviationBudget: number | null;
  minSampleCount: number | null;
  minObservationHours: number | null;
  minCoverageRatio: number | null;
  requestedBy: string;
  plannedAt: string;
  windowStart: string;
  windowEnd: string;
  evidenceRef: string;
}

export interface AutoAcquirePromotionCase extends AutoAcquirePromotionInput {
  sequence: number;
  state: AutoAcquirePromotionState;
  prevFingerprint: string | null;
  fingerprint: string;
  verifiedBy: string | null;
  verifiedAt: string | null;
  verifyEvidenceRef: string | null;
  blockReasons: AutoAcquirePromotionBlock[];
  approvedBy: string | null;
  approvedAt: string | null;
  approvalEvidenceRef: string | null;
  executedBy: string | null;
  promotedAt: string | null;
  executeEvidenceRef: string | null;
  frozenBy: string | null;
  frozenAt: string | null;
  freezeReason: AutoAcquirePromotionFreezeReason | null;
  freezeEvidenceRef: string | null;
  rejectedBy: string | null;
  rejectReason: string | null;
  abortedBy: string | null;
  abortReason: string | null;
}

export interface AutoAcquirePromotionBook {
  enabled: boolean;
  cases: Map<string, AutoAcquirePromotionCase>;
  nextSequence: number;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquirePromotionSummary {
  totalCases: number;
  byState: Record<AutoAcquirePromotionState, number>;
  byKind: Record<AutoAcquirePromotionKind, number>;
  byToTier: Record<AutoAcquirePromotionTier, number>;
  pendingVerification: string[];
  pendingApproval: string[];
  pendingExecution: string[];
  blocked: string[];
  frozen: string[];
  windowExpired: string[];
  stalePlanned: string[];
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

export interface AutoAcquirePromotionOptions {
  maxWindowHours?: number;
  approvalValidityHours?: number;
  maxPlannedHours?: number;
}

const DEFAULTS = {
  maxWindowHours: 72, approvalValidityHours: 24, maxPlannedHours: 48,
};
const FORBIDDEN_KEYS = ['credential', 'apiKey', 'token', 'secret', 'password', 'privateKey'];

function opts(o?: AutoAcquirePromotionOptions) {
  const merged = { ...DEFAULTS, ...(o ?? {}) };
  for (const [k, v] of Object.entries(merged)) {
    if (!Number.isFinite(v) || v <= 0) throw new Error(`bad promotion option ${k}`);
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
function fingerprintOf(input: AutoAcquirePromotionInput, prev: string | null): string {
  const raw = [input.promotionId, input.idempotencyKey, input.kind,
    input.targetQueueRef, input.version, input.previousVersion,
    input.fromTier, input.toTier, input.observationCaseRef,
    input.catalogReadbackEvidenceRef, input.deviationReviewEvidenceRef,
    input.rollbackCaseRef, input.observationStartedAt, input.observationEndedAt,
    input.sampleCount, input.errorCount, input.deviationTotal,
    input.unknownRowCount, input.declaredSourceCount, input.coveredSourceCount,
    input.disconnectedSourceCount, input.maxErrorRate ?? 'null',
    input.deviationBudget ?? 'null', input.minSampleCount ?? 'null',
    input.minObservationHours ?? 'null', input.minCoverageRatio ?? 'null',
    input.requestedBy, input.plannedAt, input.windowStart, input.windowEnd,
    input.evidenceRef, prev ?? 'genesis'].join('|');
  let h = 0x811c9dc5;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function createAutoAcquirePromotionBook(enabled = false): AutoAcquirePromotionBook {
  return {
    enabled, cases: new Map(), nextSequence: 1,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}
function assertEnabled(book: AutoAcquirePromotionBook): void {
  if (!book.enabled) throw new Error('auto-acquire promotion disabled (default off)');
}
function getCase(book: AutoAcquirePromotionBook, promotionId: string): AutoAcquirePromotionCase {
  const c = book.cases.get(promotionId);
  if (!c) throw new Error(`unknown promotion case ${promotionId}`);
  return c;
}

export function planPromotion(
  book: AutoAcquirePromotionBook, input: AutoAcquirePromotionInput,
  options?: AutoAcquirePromotionOptions,
): AutoAcquirePromotionCase {
  assertEnabled(book);
  const o = opts(options);
  assertNoForbidden(input, 'promotion header');
  need(input.promotionId, 'promotionId'); need(input.idempotencyKey, 'idempotencyKey');
  need(input.targetQueueRef, 'targetQueueRef');
  need(input.version, 'version'); need(input.previousVersion, 'previousVersion');
  if (input.version === input.previousVersion) {
    throw new Error('version equals previousVersion (empty promotion)');
  }
  need(input.observationCaseRef, 'observationCaseRef');
  need(input.catalogReadbackEvidenceRef, 'catalogReadbackEvidenceRef');
  need(input.deviationReviewEvidenceRef, 'deviationReviewEvidenceRef');
  need(input.rollbackCaseRef, 'rollbackCaseRef');
  needSeat(input.requestedBy, 'requestedBy'); need(input.evidenceRef, 'evidenceRef');
  if (!AUTO_ACQUIRE_PROMOTION_KINDS.includes(input.kind)) {
    throw new Error(`unknown promotion kind ${input.kind}`);
  }
  const fromIdx = AUTO_ACQUIRE_PROMOTION_TIERS.indexOf(input.fromTier);
  const toIdx = AUTO_ACQUIRE_PROMOTION_TIERS.indexOf(input.toTier);
  if (fromIdx < 0) throw new Error(`unknown fromTier ${input.fromTier}`);
  if (toIdx < 0) throw new Error(`unknown toTier ${input.toTier}`);
  if (toIdx !== fromIdx + 1) {
    throw new Error(`promotion must advance exactly one tier ${input.fromTier}->${input.toTier}`);
  }
  for (const [k, v] of Object.entries({
    sampleCount: input.sampleCount, errorCount: input.errorCount,
    deviationTotal: input.deviationTotal, unknownRowCount: input.unknownRowCount,
    declaredSourceCount: input.declaredSourceCount,
    coveredSourceCount: input.coveredSourceCount,
    disconnectedSourceCount: input.disconnectedSourceCount,
  })) {
    if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${k}`);
  }
  if (input.declaredSourceCount === 0) {
    throw new Error('declaredSourceCount must be positive (empty promotion)');
  }
  if (input.errorCount > input.sampleCount) {
    throw new Error('errorCount exceeds sampleCount');
  }
  if (input.disconnectedSourceCount > input.declaredSourceCount) {
    throw new Error('disconnectedSourceCount exceeds declaredSourceCount');
  }
  if (input.coveredSourceCount
    > input.declaredSourceCount - input.disconnectedSourceCount) {
    throw new Error('coveredSourceCount includes disconnected sources');
  }
  for (const [k, v] of Object.entries({
    maxErrorRate: input.maxErrorRate, minCoverageRatio: input.minCoverageRatio,
  })) {
    if (v !== null && (!Number.isFinite(v) || v < 0 || v > 1)) {
      throw new Error(`bad ${k}`);
    }
  }
  for (const [k, v] of Object.entries({
    deviationBudget: input.deviationBudget, minSampleCount: input.minSampleCount,
    minObservationHours: input.minObservationHours,
  })) {
    if (v !== null && (!Number.isFinite(v) || v < 0)) throw new Error(`bad ${k}`);
  }
  const obsStart = parseTime(input.observationStartedAt, 'observationStartedAt');
  const obsEnd = parseTime(input.observationEndedAt, 'observationEndedAt');
  if (obsEnd <= obsStart) throw new Error('observationEndedAt must be after observationStartedAt');
  const plannedAt = parseTime(input.plannedAt, 'plannedAt');
  if (obsEnd > plannedAt) throw new Error('observation must end before plannedAt');
  const windowStart = parseTime(input.windowStart, 'windowStart');
  const windowEnd = parseTime(input.windowEnd, 'windowEnd');
  if (windowEnd <= windowStart) throw new Error('windowEnd must be after windowStart');
  if (windowStart < plannedAt) throw new Error('windowStart before plannedAt');
  if (windowEnd - windowStart > o.maxWindowHours * 3600000) {
    throw new Error('promotion window exceeds maxWindowHours');
  }
  if (book.cases.has(input.promotionId)) {
    throw new Error(`duplicate promotionId ${input.promotionId}`);
  }
  for (const c of book.cases.values()) {
    if (c.idempotencyKey === input.idempotencyKey) {
      throw new Error(`duplicate idempotencyKey ${input.idempotencyKey}`);
    }
    if (!TERMINAL.includes(c.state)
      && c.targetQueueRef === input.targetQueueRef
      && c.kind === input.kind && c.version === input.version) {
      throw new Error('another non-terminal promotion for same queue/kind/version');
    }
  }
  const prev = [...book.cases.values()]
    .sort((a, b) => a.sequence - b.sequence).at(-1)?.fingerprint ?? null;
  const created: AutoAcquirePromotionCase = {
    ...input, sequence: book.nextSequence++, state: 'planned',
    prevFingerprint: prev, fingerprint: fingerprintOf(input, prev),
    verifiedBy: null, verifiedAt: null, verifyEvidenceRef: null,
    blockReasons: [], approvedBy: null, approvedAt: null,
    approvalEvidenceRef: null, executedBy: null, promotedAt: null,
    executeEvidenceRef: null, frozenBy: null, frozenAt: null,
    freezeReason: null, freezeEvidenceRef: null,
    rejectedBy: null, rejectReason: null, abortedBy: null, abortReason: null,
  };
  book.cases.set(created.promotionId, created);
  return created;
}

export function verifyPromotion(
  book: AutoAcquirePromotionBook, promotionId: string,
  input: { verifiedBy: string; at: string; evidenceRef: string },
): AutoAcquirePromotionCase {
  assertEnabled(book);
  assertNoForbidden(input, 'promotion verify');
  const c = getCase(book, promotionId);
  if (c.state !== 'planned') throw new Error(`promotion not planned: ${c.state}`);
  needSeat(input.verifiedBy, 'verifiedBy'); need(input.evidenceRef, 'evidenceRef');
  if (input.verifiedBy === c.requestedBy) {
    throw new Error('verifier must not be requester (no self-verify)');
  }
  const at = parseTime(input.at, 'at');
  if (at < parseTime(c.plannedAt, 'plannedAt')) throw new Error('verify before plannedAt');
  if (at > parseTime(c.windowEnd, 'windowEnd')) throw new Error('verify after windowEnd');
  const reasons: AutoAcquirePromotionBlock[] = [];
  if (c.maxErrorRate === null || c.deviationBudget === null
    || c.minSampleCount === null || c.minObservationHours === null
    || c.minCoverageRatio === null) {
    reasons.push('metric-gate-missing');
  } else {
    if (c.sampleCount < c.minSampleCount) reasons.push('sample-insufficient');
    const errorRate = c.sampleCount === 0 ? null : c.errorCount / c.sampleCount;
    if (errorRate === null || errorRate > c.maxErrorRate) reasons.push('error-rate');
    if (c.deviationTotal > c.deviationBudget) reasons.push('deviation-budget');
    const obsHours = (parseTime(c.observationEndedAt, 'observationEndedAt')
      - parseTime(c.observationStartedAt, 'observationStartedAt')) / 3600000;
    if (obsHours < c.minObservationHours) reasons.push('observation-too-short');
    if (c.coveredSourceCount / c.declaredSourceCount < c.minCoverageRatio) {
      reasons.push('coverage-insufficient');
    }
  }
  if (c.unknownRowCount > 0) reasons.push('unknown-rows');
  c.verifiedBy = input.verifiedBy; c.verifiedAt = input.at;
  c.verifyEvidenceRef = input.evidenceRef; c.blockReasons = reasons;
  c.state = reasons.length ? 'blocked' : 'verified';
  return c;
}

export function approvePromotion(
  book: AutoAcquirePromotionBook, promotionId: string,
  input: { approvedBy: string; at: string; evidenceRef: string },
): AutoAcquirePromotionCase {
  assertEnabled(book);
  assertNoForbidden(input, 'promotion approve');
  const c = getCase(book, promotionId);
  if (c.state !== 'verified') throw new Error(`promotion not verified: ${c.state}`);
  needSeat(input.approvedBy, 'approvedBy'); need(input.evidenceRef, 'evidenceRef');
  if (input.approvedBy === c.requestedBy) {
    throw new Error('approver must not be requester (no self-approve)');
  }
  if (input.approvedBy === c.verifiedBy) {
    throw new Error('approver must not be verifier');
  }
  if ((c.toTier === 'general' || c.toTier === 'stable')
    && input.approvedBy !== 'commander') {
    throw new Error(`promotion to ${c.toTier} requires commander approval`);
  }
  const at = parseTime(input.at, 'at');
  if (c.verifiedAt && at < parseTime(c.verifiedAt, 'verifiedAt')) {
    throw new Error('approve before verifiedAt');
  }
  if (at > parseTime(c.windowEnd, 'windowEnd')) throw new Error('approve after windowEnd');
  c.approvedBy = input.approvedBy; c.approvedAt = input.at;
  c.approvalEvidenceRef = input.evidenceRef; c.state = 'approved';
  return c;
}

export function executePromotion(
  book: AutoAcquirePromotionBook, promotionId: string,
  input: { executedBy: string; at: string; evidenceRef: string },
  options?: AutoAcquirePromotionOptions,
): AutoAcquirePromotionCase {
  assertEnabled(book);
  const o = opts(options);
  assertNoForbidden(input, 'promotion execute');
  const c = getCase(book, promotionId);
  if (c.state !== 'approved') throw new Error(`promotion not approved: ${c.state}`);
  needSeat(input.executedBy, 'executedBy'); need(input.evidenceRef, 'evidenceRef');
  if (input.executedBy === c.approvedBy) {
    throw new Error('executor must not be approver');
  }
  const at = parseTime(input.at, 'at');
  const approvedAt = parseTime(c.approvedAt as string, 'approvedAt');
  if (at < approvedAt) throw new Error('execute before approvedAt');
  if (at - approvedAt > o.approvalValidityHours * 3600000) {
    throw new Error('approval expired; re-verify and re-approve');
  }
  if (at < parseTime(c.windowStart, 'windowStart')) {
    throw new Error('execute before windowStart');
  }
  if (at > parseTime(c.windowEnd, 'windowEnd')) throw new Error('execute after windowEnd');
  c.executedBy = input.executedBy; c.promotedAt = input.at;
  c.executeEvidenceRef = input.evidenceRef; c.state = 'promoted';
  return c;
}

export function freezePromotion(
  book: AutoAcquirePromotionBook, promotionId: string,
  input: {
    frozenBy: string; at: string;
    reason: AutoAcquirePromotionFreezeReason; evidenceRef: string;
  },
): AutoAcquirePromotionCase {
  assertEnabled(book);
  assertNoForbidden(input, 'promotion freeze');
  const c = getCase(book, promotionId);
  if (!['planned', 'verified', 'approved'].includes(c.state)) {
    throw new Error(`promotion cannot freeze from ${c.state}`);
  }
  needSeat(input.frozenBy, 'frozenBy'); need(input.evidenceRef, 'evidenceRef');
  if (!AUTO_ACQUIRE_PROMOTION_FREEZE_REASONS.includes(input.reason)) {
    throw new Error(`unknown freeze reason ${input.reason}`);
  }
  parseTime(input.at, 'at');
  c.frozenBy = input.frozenBy; c.frozenAt = input.at;
  c.freezeReason = input.reason; c.freezeEvidenceRef = input.evidenceRef;
  c.state = 'frozen';
  return c;
}

export function unfreezePromotion(
  book: AutoAcquirePromotionBook, promotionId: string,
  input: { unfrozenBy: string; at: string; evidenceRef: string },
): AutoAcquirePromotionCase {
  assertEnabled(book);
  assertNoForbidden(input, 'promotion unfreeze');
  const c = getCase(book, promotionId);
  if (c.state !== 'frozen') throw new Error(`promotion not frozen: ${c.state}`);
  needSeat(input.unfrozenBy, 'unfrozenBy'); need(input.evidenceRef, 'evidenceRef');
  if (input.unfrozenBy !== 'commander') {
    throw new Error('unfreeze requires commander');
  }
  const at = parseTime(input.at, 'at');
  if (c.frozenAt && at < parseTime(c.frozenAt, 'frozenAt')) {
    throw new Error('unfreeze before frozenAt');
  }
  // 解冻回 planned:冻结前核验/批准结论不复活,须重新走全程。
  c.state = 'planned';
  c.verifiedBy = null; c.verifiedAt = null; c.verifyEvidenceRef = null;
  c.blockReasons = []; c.approvedBy = null; c.approvedAt = null;
  c.approvalEvidenceRef = null;
  c.frozenBy = null; c.frozenAt = null; c.freezeReason = null;
  c.freezeEvidenceRef = null;
  return c;
}

export function rejectPromotion(
  book: AutoAcquirePromotionBook, promotionId: string,
  input: { rejectedBy: string; at: string; reason: string; evidenceRef: string },
): AutoAcquirePromotionCase {
  assertEnabled(book);
  assertNoForbidden(input, 'promotion reject');
  const c = getCase(book, promotionId);
  if (!['planned', 'verified', 'blocked', 'frozen'].includes(c.state)) {
    throw new Error(`promotion cannot reject from ${c.state}`);
  }
  needSeat(input.rejectedBy, 'rejectedBy');
  need(input.reason, 'reason'); need(input.evidenceRef, 'evidenceRef');
  if (input.rejectedBy === c.requestedBy) {
    throw new Error('rejecter must not be requester');
  }
  parseTime(input.at, 'at');
  c.rejectedBy = input.rejectedBy; c.rejectReason = input.reason;
  c.state = 'rejected';
  return c;
}

export function abortPromotion(
  book: AutoAcquirePromotionBook, promotionId: string,
  input: { abortedBy: string; at: string; reason: string; evidenceRef: string },
): AutoAcquirePromotionCase {
  assertEnabled(book);
  assertNoForbidden(input, 'promotion abort');
  const c = getCase(book, promotionId);
  if (TERMINAL.includes(c.state)) {
    throw new Error(`promotion already terminal: ${c.state}`);
  }
  needSeat(input.abortedBy, 'abortedBy');
  need(input.reason, 'reason'); need(input.evidenceRef, 'evidenceRef');
  if (input.abortedBy !== c.requestedBy && input.abortedBy !== 'commander') {
    throw new Error('abort only by requester or commander');
  }
  parseTime(input.at, 'at');
  c.abortedBy = input.abortedBy; c.abortReason = input.reason;
  c.state = 'aborted';
  return c;
}

export function summarizeAutoAcquirePromotion(
  book: AutoAcquirePromotionBook, now: string,
  expectedTargetQueues?: string[] | null,
  options?: AutoAcquirePromotionOptions,
): AutoAcquirePromotionSummary {
  const o = opts(options);
  const nowMs = parseTime(now, 'now');
  const cases = [...book.cases.values()].sort((a, b) => a.sequence - b.sequence);
  const byState = Object.fromEntries(
    (['planned', 'verified', 'approved', 'promoted',
      'blocked', 'frozen', 'rejected', 'aborted'] as AutoAcquirePromotionState[])
      .map((s) => [s, 0])) as Record<AutoAcquirePromotionState, number>;
  const byKind = Object.fromEntries(
    AUTO_ACQUIRE_PROMOTION_KINDS.map((k) => [k, 0]),
  ) as Record<AutoAcquirePromotionKind, number>;
  const byToTier = Object.fromEntries(
    AUTO_ACQUIRE_PROMOTION_TIERS.map((t) => [t, 0]),
  ) as Record<AutoAcquirePromotionTier, number>;
  for (const c of cases) { byState[c.state]++; byKind[c.kind]++; byToTier[c.toTier]++; }
  const ids = (pred: (c: AutoAcquirePromotionCase) => boolean) =>
    cases.filter(pred).map((c) => c.promotionId);
  const pendingVerification = ids((c) => c.state === 'planned');
  const pendingApproval = ids((c) => c.state === 'verified');
  const pendingExecution = ids((c) => c.state === 'approved');
  const blocked = ids((c) => c.state === 'blocked');
  const frozen = ids((c) => c.state === 'frozen');
  const windowExpired = ids((c) => !TERMINAL.includes(c.state)
    && nowMs > parseTime(c.windowEnd, 'windowEnd'));
  const stalePlanned = ids((c) => c.state === 'planned'
    && nowMs - parseTime(c.plannedAt, 'plannedAt') > o.maxPlannedHours * 3600000);
  const missingMetricGates = ids((c) => c.maxErrorRate === null
    || c.deviationBudget === null || c.minSampleCount === null
    || c.minObservationHours === null || c.minCoverageRatio === null);
  const tampered = ids((c) => fingerprintOf(c, c.prevFingerprint) !== c.fingerprint);
  let uncovered: string[] = [];
  let coverageRate: number | null = null;
  if (expectedTargetQueues && expectedTargetQueues.length) {
    const covered = new Set(cases.filter((c) => c.state === 'promoted')
      .map((c) => c.targetQueueRef));
    uncovered = expectedTargetQueues.filter((q) => !covered.has(q));
    coverageRate = (expectedTargetQueues.length - uncovered.length)
      / expectedTargetQueues.length;
  }
  const passed = book.enabled && cases.length > 0
    && byState.promoted > 0
    && pendingVerification.length === 0 && pendingApproval.length === 0
    && pendingExecution.length === 0 && blocked.length === 0
    && frozen.length === 0 && windowExpired.length === 0
    && stalePlanned.length === 0 && tampered.length === 0
    && uncovered.length === 0;
  return {
    totalCases: cases.length, byState, byKind, byToTier,
    pendingVerification, pendingApproval, pendingExecution,
    blocked, frozen, windowExpired, stalePlanned,
    missingMetricGates, tampered, uncovered, coverageRate, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertAutoAcquirePromotionPassed(
  book: AutoAcquirePromotionBook, now: string,
  expectedTargetQueues?: string[] | null,
  options?: AutoAcquirePromotionOptions,
): AutoAcquirePromotionSummary {
  const s = summarizeAutoAcquirePromotion(book, now, expectedTargetQueues, options);
  if (!s.passed) {
    throw new Error(`auto-acquire promotion not passed: pendingVerify=${s.pendingVerification.length}`
      + ` pendingApprove=${s.pendingApproval.length} pendingExecute=${s.pendingExecution.length}`
      + ` blocked=${s.blocked.length} frozen=${s.frozen.length}`
      + ` windowExpired=${s.windowExpired.length} tampered=${s.tampered.length}`
      + ` uncovered=${s.uncovered.length} total=${s.totalCases}`);
  }
  return s;
}
