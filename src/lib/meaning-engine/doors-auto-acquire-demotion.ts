// 数据源自动化获取降级口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收 · liudi-new-s5w187-1225)
//
// 与晋级片(promotion)/灰度片(canary)/回滚片(rollback)的分工:晋级管
// 凭什么升一档,灰度管分级放量观察,回滚管逆序退回变更前基线;本片管
// 降级裁定本身——一个已在某档运行的版本,凭什么证据降到更低档、谁核验、
// 谁批准、谁执行,降完多久不许再往上爬。不许无证据乱降,也不许破线了
// 还赖在高档不降。
// 破线了≠核验了≠批准了≠降级了≠恢复了≠闭环:
// - 逐级降为主:普通降级只许降一档;紧急多级直降只许 emergency=true
//   且带事件引用、且指挥官批准——事故时降得快,但不许借紧急之名乱降。
//   同档/升档在本片恒抛(升档走晋级片);降到 shadow 等于关曝光,
//   无论几级都只许指挥官批准;从 general/stable 降下同样只许指挥官。
// - 触发分两类:指标类(error-rate/deviation-budget/unknown-rows/
//   coverage-loss)须核验逐数破线才成立,没破线自报降级判 blocked
//   点名 no-breach-evidence;事件类(license-dispute/security-incident/
//   commander-order)须专属引用齐,指标门可不注入不垫判定。
// - 指标门先行注入:错误率上限/偏差预算/最低覆盖三门计划时注入,
//   指标类触发任一相关门未注入恒 null 不垫判定,核验判 blocked 点名
//   metric-gate-missing,不许拿没设门当破了线。
// - 断连不计覆盖:断连源(221/222 类)不得计入已覆盖数,覆盖超可
//   覆盖上限计划时恒抛;覆盖率跌破最低覆盖才算 coverage-loss 破线。
// - 恢复计划先行:降级不是终点,计划时须带恢复计划引用与冷却时长,
//   没想好怎么回来不许先降;执行后算出最早可再晋级时刻,冷却期内
//   汇总逐件点名 coolingDown,防刚降完又立刻晋级来回横跳。
// - 三席分开:核验人不得是申请人;批准人不得是申请人/核验人;执行人
//   不得是批准人。批准有有效期(可配,默认 24 小时口径起点),过期
//   恒挡须重新核验批准,不许拿旧批准执行新降级。
// - 降级窗有界:窗起<窗终、窗长上限可配(默认 72 小时),核验/批准/
//   执行须在窗内;汇总点名 windowExpired 与 stalePlanned 案——破线案
//   拖着不降同样点名,不许静默赖账。
// - 防双降级:案号/幂等键全账唯一;同一队列+种类+版本同时只许一笔
//   未终态降级案。凭证/令牌/密钥字段出现直接抛。
// - 覆盖不垫数:应覆盖目标队列清单调用方注入,无 demoted 案的队列
//   逐项点名 uncovered,分母未注入/为空覆盖率恒 null;空账恒不通过。
// - 指纹链:计划时对表头算指纹并链上一笔(FNV-1a 轻哈希,明标不
//   冒充密码学签名),改声明不改指纹汇总点名 tampered 恒挡 passed。
// - 默认关 fail-closed:enabled 默认 false,关着计划/核验/批准/执行/
//   驳回/中止直接抛,汇总只读但 passed 恒 false。
//   本片纯内存口径模型,不真降级、不真跑、不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。
//   220/221/222 为指挥官报数,本席未独立核验,不进降级判定。

export const AUTO_ACQUIRE_DEMOTION_KINDS = [
  'parser', 'gate-shape', 'schedule', 'legal-gate', 'pipeline',
] as const;
export type AutoAcquireDemotionKind = (typeof AUTO_ACQUIRE_DEMOTION_KINDS)[number];

export const AUTO_ACQUIRE_DEMOTION_TIERS = [
  'shadow', 'canary', 'limited', 'general', 'stable',
] as const;
export type AutoAcquireDemotionTier = (typeof AUTO_ACQUIRE_DEMOTION_TIERS)[number];

export const AUTO_ACQUIRE_DEMOTION_TRIGGERS = [
  'error-rate', 'deviation-budget', 'unknown-rows', 'coverage-loss',
  'license-dispute', 'security-incident', 'commander-order',
] as const;
export type AutoAcquireDemotionTrigger =
  (typeof AUTO_ACQUIRE_DEMOTION_TRIGGERS)[number];

const METRIC_TRIGGERS: AutoAcquireDemotionTrigger[] = [
  'error-rate', 'deviation-budget', 'unknown-rows', 'coverage-loss',
];

export const AUTO_ACQUIRE_DEMOTION_BLOCKS = [
  'metric-gate-missing', 'no-breach-evidence', 'trigger-evidence-missing',
] as const;
export type AutoAcquireDemotionBlock = (typeof AUTO_ACQUIRE_DEMOTION_BLOCKS)[number];

export type AutoAcquireDemotionState =
  | 'planned' | 'verified' | 'approved' | 'demoted'
  | 'blocked' | 'rejected' | 'aborted';

const TERMINAL: AutoAcquireDemotionState[] = ['demoted', 'rejected', 'aborted'];
const SEATS = ['commander', 'liudi', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6'];

export interface AutoAcquireDemotionInput {
  demotionId: string;
  idempotencyKey: string;
  kind: AutoAcquireDemotionKind;
  targetQueueRef: string;
  /** 被降级的版本;降档不换版,换版退回走回滚片。 */
  version: string;
  fromTier: AutoAcquireDemotionTier;
  toTier: AutoAcquireDemotionTier;
  /** 紧急多级直降开关:普通降级恒 false 且只降一档。 */
  emergency: boolean;
  trigger: AutoAcquireDemotionTrigger;
  triggerEvidenceRef: string;
  /** 事件类触发专属引用:security/license/commander 须齐,指标类可 null。 */
  incidentRef: string | null;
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
  /** 三道指标门:未注入恒 null,指标类触发核验不垫判定判 blocked。 */
  maxErrorRate: number | null;
  deviationBudget: number | null;
  minCoverageRatio: number | null;
  /** 恢复计划引用与降后冷却时长:没想好怎么回来不许先降。 */
  recoveryPlanRef: string;
  cooldownHours: number;
  requestedBy: string;
  plannedAt: string;
  windowStart: string;
  windowEnd: string;
  evidenceRef: string;
}

export interface AutoAcquireDemotionCase extends AutoAcquireDemotionInput {
  sequence: number;
  state: AutoAcquireDemotionState;
  prevFingerprint: string | null;
  fingerprint: string;
  /** 核验时逐数算出的破线项,无破线恒空不垫。 */
  breachReasons: string[];
  verifiedBy: string | null;
  verifiedAt: string | null;
  verifyEvidenceRef: string | null;
  blockReasons: AutoAcquireDemotionBlock[];
  approvedBy: string | null;
  approvedAt: string | null;
  approvalEvidenceRef: string | null;
  executedBy: string | null;
  demotedAt: string | null;
  executeEvidenceRef: string | null;
  /** 执行后算出的最早可再晋级时刻,未执行恒 null。 */
  earliestRepromotionAt: string | null;
  rejectedBy: string | null;
  rejectReason: string | null;
  abortedBy: string | null;
  abortReason: string | null;
}

export interface AutoAcquireDemotionBook {
  enabled: boolean;
  cases: Map<string, AutoAcquireDemotionCase>;
  nextSequence: number;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireDemotionSummary {
  totalCases: number;
  byState: Record<AutoAcquireDemotionState, number>;
  byKind: Record<AutoAcquireDemotionKind, number>;
  byToTier: Record<AutoAcquireDemotionTier, number>;
  byTrigger: Record<AutoAcquireDemotionTrigger, number>;
  pendingVerification: string[];
  pendingApproval: string[];
  pendingExecution: string[];
  blocked: string[];
  emergency: string[];
  /** 已降级但仍在冷却期内,防立刻再晋级横跳。 */
  coolingDown: string[];
  windowExpired: string[];
  stalePlanned: string[];
  /** 指标类触发但指标门未注入逐件点名(不垫判定)。 */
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

export interface AutoAcquireDemotionOptions {
  maxWindowHours?: number;
  approvalValidityHours?: number;
  maxPlannedHours?: number;
}

const DEFAULTS = {
  maxWindowHours: 72, approvalValidityHours: 24, maxPlannedHours: 48,
};
const FORBIDDEN_KEYS = ['credential', 'apiKey', 'token', 'secret', 'password', 'privateKey'];

function opts(o?: AutoAcquireDemotionOptions) {
  const merged = { ...DEFAULTS, ...(o ?? {}) };
  for (const [k, v] of Object.entries(merged)) {
    if (!Number.isFinite(v) || v <= 0) throw new Error(`bad demotion option ${k}`);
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
function fingerprintOf(input: AutoAcquireDemotionInput, prev: string | null): string {
  const raw = [input.demotionId, input.idempotencyKey, input.kind,
    input.targetQueueRef, input.version, input.fromTier, input.toTier,
    input.emergency, input.trigger, input.triggerEvidenceRef,
    input.incidentRef ?? 'null', input.observationStartedAt,
    input.observationEndedAt, input.sampleCount, input.errorCount,
    input.deviationTotal, input.unknownRowCount, input.declaredSourceCount,
    input.coveredSourceCount, input.disconnectedSourceCount,
    input.maxErrorRate ?? 'null', input.deviationBudget ?? 'null',
    input.minCoverageRatio ?? 'null', input.recoveryPlanRef,
    input.cooldownHours, input.requestedBy, input.plannedAt,
    input.windowStart, input.windowEnd, input.evidenceRef,
    prev ?? 'genesis'].join('|');
  let h = 0x811c9dc5;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function createAutoAcquireDemotionBook(enabled = false): AutoAcquireDemotionBook {
  return {
    enabled, cases: new Map(), nextSequence: 1,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}
function assertEnabled(book: AutoAcquireDemotionBook): void {
  if (!book.enabled) throw new Error('auto-acquire demotion disabled (default off)');
}
function getCase(book: AutoAcquireDemotionBook, demotionId: string): AutoAcquireDemotionCase {
  const c = book.cases.get(demotionId);
  if (!c) throw new Error(`unknown demotion case ${demotionId}`);
  return c;
}

export function planDemotion(
  book: AutoAcquireDemotionBook, input: AutoAcquireDemotionInput,
  options?: AutoAcquireDemotionOptions,
): AutoAcquireDemotionCase {
  assertEnabled(book);
  const o = opts(options);
  assertNoForbidden(input, 'demotion header');
  need(input.demotionId, 'demotionId'); need(input.idempotencyKey, 'idempotencyKey');
  need(input.targetQueueRef, 'targetQueueRef'); need(input.version, 'version');
  need(input.triggerEvidenceRef, 'triggerEvidenceRef');
  need(input.recoveryPlanRef, 'recoveryPlanRef');
  needSeat(input.requestedBy, 'requestedBy'); need(input.evidenceRef, 'evidenceRef');
  if (!AUTO_ACQUIRE_DEMOTION_KINDS.includes(input.kind)) {
    throw new Error(`unknown demotion kind ${input.kind}`);
  }
  if (!AUTO_ACQUIRE_DEMOTION_TRIGGERS.includes(input.trigger)) {
    throw new Error(`unknown demotion trigger ${input.trigger}`);
  }
  const fromIdx = AUTO_ACQUIRE_DEMOTION_TIERS.indexOf(input.fromTier);
  const toIdx = AUTO_ACQUIRE_DEMOTION_TIERS.indexOf(input.toTier);
  if (fromIdx < 0) throw new Error(`unknown fromTier ${input.fromTier}`);
  if (toIdx < 0) throw new Error(`unknown toTier ${input.toTier}`);
  if (toIdx >= fromIdx) {
    throw new Error(`demotion must go down a tier ${input.fromTier}->${input.toTier}`);
  }
  if (fromIdx - toIdx > 1 && !input.emergency) {
    throw new Error('multi-tier demotion requires emergency');
  }
  if (input.emergency && !input.incidentRef) {
    throw new Error('emergency demotion requires incidentRef');
  }
  if (!METRIC_TRIGGERS.includes(input.trigger) && !input.incidentRef) {
    throw new Error(`trigger ${input.trigger} requires incidentRef`);
  }
  if (!Number.isFinite(input.cooldownHours) || input.cooldownHours <= 0) {
    throw new Error('bad cooldownHours');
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
    throw new Error('declaredSourceCount must be positive (empty demotion)');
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
  if (input.deviationBudget !== null
    && (!Number.isFinite(input.deviationBudget) || input.deviationBudget < 0)) {
    throw new Error('bad deviationBudget');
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
    throw new Error('demotion window exceeds maxWindowHours');
  }
  if (book.cases.has(input.demotionId)) {
    throw new Error(`duplicate demotionId ${input.demotionId}`);
  }
  for (const c of book.cases.values()) {
    if (c.idempotencyKey === input.idempotencyKey) {
      throw new Error(`duplicate idempotencyKey ${input.idempotencyKey}`);
    }
    if (!TERMINAL.includes(c.state)
      && c.targetQueueRef === input.targetQueueRef
      && c.kind === input.kind && c.version === input.version) {
      throw new Error('another non-terminal demotion for same queue/kind/version');
    }
  }
  const prev = [...book.cases.values()]
    .sort((a, b) => a.sequence - b.sequence).at(-1)?.fingerprint ?? null;
  const created: AutoAcquireDemotionCase = {
    ...input, sequence: book.nextSequence++, state: 'planned',
    prevFingerprint: prev, fingerprint: fingerprintOf(input, prev),
    breachReasons: [], verifiedBy: null, verifiedAt: null,
    verifyEvidenceRef: null, blockReasons: [], approvedBy: null,
    approvedAt: null, approvalEvidenceRef: null, executedBy: null,
    demotedAt: null, executeEvidenceRef: null, earliestRepromotionAt: null,
    rejectedBy: null, rejectReason: null, abortedBy: null, abortReason: null,
  };
  book.cases.set(created.demotionId, created);
  return created;
}

export function verifyDemotion(
  book: AutoAcquireDemotionBook, demotionId: string,
  input: { verifiedBy: string; at: string; evidenceRef: string },
): AutoAcquireDemotionCase {
  assertEnabled(book);
  assertNoForbidden(input, 'demotion verify');
  const c = getCase(book, demotionId);
  if (c.state !== 'planned') throw new Error(`demotion not planned: ${c.state}`);
  needSeat(input.verifiedBy, 'verifiedBy'); need(input.evidenceRef, 'evidenceRef');
  if (input.verifiedBy === c.requestedBy) {
    throw new Error('verifier must not be requester (no self-verify)');
  }
  const at = parseTime(input.at, 'at');
  if (at < parseTime(c.plannedAt, 'plannedAt')) throw new Error('verify before plannedAt');
  if (at > parseTime(c.windowEnd, 'windowEnd')) throw new Error('verify after windowEnd');
  const breaches: string[] = [];
  if (c.maxErrorRate !== null && c.sampleCount > 0
    && c.errorCount / c.sampleCount > c.maxErrorRate) breaches.push('error-rate');
  if (c.deviationBudget !== null && c.deviationTotal > c.deviationBudget) {
    breaches.push('deviation-budget');
  }
  if (c.unknownRowCount > 0) breaches.push('unknown-rows');
  if (c.minCoverageRatio !== null
    && c.coveredSourceCount / c.declaredSourceCount < c.minCoverageRatio) {
    breaches.push('coverage-loss');
  }
  const reasons: AutoAcquireDemotionBlock[] = [];
  if (METRIC_TRIGGERS.includes(c.trigger)) {
    const gateMissing = (c.trigger === 'error-rate' && c.maxErrorRate === null)
      || (c.trigger === 'deviation-budget' && c.deviationBudget === null)
      || (c.trigger === 'coverage-loss' && c.minCoverageRatio === null);
    if (gateMissing) reasons.push('metric-gate-missing');
    else if (!breaches.includes(c.trigger)) reasons.push('no-breach-evidence');
  } else if (!c.incidentRef || !c.triggerEvidenceRef) {
    reasons.push('trigger-evidence-missing');
  }
  c.breachReasons = breaches;
  c.verifiedBy = input.verifiedBy; c.verifiedAt = input.at;
  c.verifyEvidenceRef = input.evidenceRef; c.blockReasons = reasons;
  c.state = reasons.length ? 'blocked' : 'verified';
  return c;
}

export function approveDemotion(
  book: AutoAcquireDemotionBook, demotionId: string,
  input: { approvedBy: string; at: string; evidenceRef: string },
): AutoAcquireDemotionCase {
  assertEnabled(book);
  assertNoForbidden(input, 'demotion approve');
  const c = getCase(book, demotionId);
  if (c.state !== 'verified') throw new Error(`demotion not verified: ${c.state}`);
  needSeat(input.approvedBy, 'approvedBy'); need(input.evidenceRef, 'evidenceRef');
  if (input.approvedBy === c.requestedBy) {
    throw new Error('approver must not be requester (no self-approve)');
  }
  if (input.approvedBy === c.verifiedBy) {
    throw new Error('approver must not be verifier');
  }
  const commanderOnly = c.emergency || c.toTier === 'shadow'
    || c.fromTier === 'general' || c.fromTier === 'stable';
  if (commanderOnly && input.approvedBy !== 'commander') {
    throw new Error('this demotion requires commander approval');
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

export function executeDemotion(
  book: AutoAcquireDemotionBook, demotionId: string,
  input: { executedBy: string; at: string; evidenceRef: string },
  options?: AutoAcquireDemotionOptions,
): AutoAcquireDemotionCase {
  assertEnabled(book);
  const o = opts(options);
  assertNoForbidden(input, 'demotion execute');
  const c = getCase(book, demotionId);
  if (c.state !== 'approved') throw new Error(`demotion not approved: ${c.state}`);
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
  c.executedBy = input.executedBy; c.demotedAt = input.at;
  c.executeEvidenceRef = input.evidenceRef;
  c.earliestRepromotionAt = new Date(at + c.cooldownHours * 3600000).toISOString();
  c.state = 'demoted';
  return c;
}

export function rejectDemotion(
  book: AutoAcquireDemotionBook, demotionId: string,
  input: { rejectedBy: string; at: string; reason: string; evidenceRef: string },
): AutoAcquireDemotionCase {
  assertEnabled(book);
  assertNoForbidden(input, 'demotion reject');
  const c = getCase(book, demotionId);
  if (!['planned', 'verified', 'blocked'].includes(c.state)) {
    throw new Error(`demotion cannot reject from ${c.state}`);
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

export function abortDemotion(
  book: AutoAcquireDemotionBook, demotionId: string,
  input: { abortedBy: string; at: string; reason: string; evidenceRef: string },
): AutoAcquireDemotionCase {
  assertEnabled(book);
  assertNoForbidden(input, 'demotion abort');
  const c = getCase(book, demotionId);
  if (TERMINAL.includes(c.state)) {
    throw new Error(`demotion already terminal: ${c.state}`);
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

export function summarizeAutoAcquireDemotion(
  book: AutoAcquireDemotionBook, now: string,
  expectedTargetQueues?: string[] | null,
  options?: AutoAcquireDemotionOptions,
): AutoAcquireDemotionSummary {
  const o = opts(options);
  const nowMs = parseTime(now, 'now');
  const cases = [...book.cases.values()].sort((a, b) => a.sequence - b.sequence);
  const byState = Object.fromEntries(
    (['planned', 'verified', 'approved', 'demoted',
      'blocked', 'rejected', 'aborted'] as AutoAcquireDemotionState[])
      .map((s) => [s, 0])) as Record<AutoAcquireDemotionState, number>;
  const byKind = Object.fromEntries(
    AUTO_ACQUIRE_DEMOTION_KINDS.map((k) => [k, 0]),
  ) as Record<AutoAcquireDemotionKind, number>;
  const byToTier = Object.fromEntries(
    AUTO_ACQUIRE_DEMOTION_TIERS.map((t) => [t, 0]),
  ) as Record<AutoAcquireDemotionTier, number>;
  const byTrigger = Object.fromEntries(
    AUTO_ACQUIRE_DEMOTION_TRIGGERS.map((t) => [t, 0]),
  ) as Record<AutoAcquireDemotionTrigger, number>;
  for (const c of cases) {
    byState[c.state]++; byKind[c.kind]++; byToTier[c.toTier]++; byTrigger[c.trigger]++;
  }
  const ids = (pred: (c: AutoAcquireDemotionCase) => boolean) =>
    cases.filter(pred).map((c) => c.demotionId);
  const pendingVerification = ids((c) => c.state === 'planned');
  const pendingApproval = ids((c) => c.state === 'verified');
  const pendingExecution = ids((c) => c.state === 'approved');
  const blocked = ids((c) => c.state === 'blocked');
  const emergency = ids((c) => c.emergency);
  const coolingDown = ids((c) => c.state === 'demoted'
    && c.earliestRepromotionAt !== null
    && nowMs < parseTime(c.earliestRepromotionAt, 'earliestRepromotionAt'));
  const windowExpired = ids((c) => !TERMINAL.includes(c.state)
    && nowMs > parseTime(c.windowEnd, 'windowEnd'));
  const stalePlanned = ids((c) => c.state === 'planned'
    && nowMs - parseTime(c.plannedAt, 'plannedAt') > o.maxPlannedHours * 3600000);
  const missingMetricGates = ids((c) => METRIC_TRIGGERS.includes(c.trigger)
    && ((c.trigger === 'error-rate' && c.maxErrorRate === null)
      || (c.trigger === 'deviation-budget' && c.deviationBudget === null)
      || (c.trigger === 'coverage-loss' && c.minCoverageRatio === null)));
  const tampered = ids((c) => fingerprintOf(c, c.prevFingerprint) !== c.fingerprint);
  let uncovered: string[] = [];
  let coverageRate: number | null = null;
  if (expectedTargetQueues && expectedTargetQueues.length) {
    const covered = new Set(cases.filter((c) => c.state === 'demoted')
      .map((c) => c.targetQueueRef));
    uncovered = expectedTargetQueues.filter((q) => !covered.has(q));
    coverageRate = (expectedTargetQueues.length - uncovered.length)
      / expectedTargetQueues.length;
  }
  const passed = book.enabled && cases.length > 0
    && byState.demoted > 0
    && pendingVerification.length === 0 && pendingApproval.length === 0
    && pendingExecution.length === 0 && blocked.length === 0
    && windowExpired.length === 0 && stalePlanned.length === 0
    && tampered.length === 0 && uncovered.length === 0;
  return {
    totalCases: cases.length, byState, byKind, byToTier, byTrigger,
    pendingVerification, pendingApproval, pendingExecution,
    blocked, emergency, coolingDown, windowExpired, stalePlanned,
    missingMetricGates, tampered, uncovered, coverageRate, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertAutoAcquireDemotionPassed(
  book: AutoAcquireDemotionBook, now: string,
  expectedTargetQueues?: string[] | null,
  options?: AutoAcquireDemotionOptions,
): AutoAcquireDemotionSummary {
  const s = summarizeAutoAcquireDemotion(book, now, expectedTargetQueues, options);
  if (!s.passed) {
    throw new Error(`auto-acquire demotion not passed: pendingVerify=${s.pendingVerification.length}`
      + ` pendingApprove=${s.pendingApproval.length} pendingExecute=${s.pendingExecution.length}`
      + ` blocked=${s.blocked.length} windowExpired=${s.windowExpired.length}`
      + ` tampered=${s.tampered.length} uncovered=${s.uncovered.length}`
      + ` total=${s.totalCases}`);
  }
  return s;
}
