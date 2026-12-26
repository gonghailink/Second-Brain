// 数据源自动化获取冻结口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收 · liudi-new-s5w188-1225)
//
// 与降级片(demotion)/晋级片(promotion)/灰度片(canary)/回滚片(rollback)
// 的分工:降级管降到更低档,晋级管升一档,灰度管分级放量,回滚管退回
// 基线;本片管冻结本身——出事时先把自动化某一面按住不动,冻结哪些操作、
// 冻多久、谁复核、谁解冻。冻结不是降级(档位不变),不是回滚(版本不变),
// 更不是停摆赖账:冻结须有因、有界、有复核、有解冻条件。
// 申请了≠核验了≠批准了≠冻结了≠解冻了≠恢复了≠闭环:
// - 冻结面逐项登记:fetch/parse/schedule/catalog-readback/ignite 五面
//   至少冻一面,重复/面外恒抛;只冻一面不冒充全停,汇总逐面计数。
//   冻 ignite(点火)或五面全冻等于全停,只许指挥官批准。
// - 成因分两类:指标类(error-rate/deviation-budget/unknown-rows/
//   coverage-loss)须核验逐数破线才成立,没破线自报冻结判 blocked
//   点名 no-breach-evidence;事件类(license-dispute/security-incident/
//   upstream-outage/commander-order)须专属引用齐,指标门可不注入。
// - 指标门先行注入:错误率上限/偏差预算/最低覆盖计划时注入,指标类
//   成因相关门未注入恒 null 不垫判定,核验判 blocked 点名
//   metric-gate-missing,不许拿没设门当破了线。断连源不计覆盖。
// - 冻结有界:执行窗有界(可配,默认 72 小时),冻结时长上限可配
//   (默认 168 小时),无期限冻结恒抛——那是停摆不是冻结。到期不
//   自动解冻:到期未解冻汇总点名 freezeExpiredNotThawed 恒挡 passed,
//   须指挥官解冻或到期前延期,不许悄悄自己化冻继续跑。
// - 延期有界:只许指挥官在到期前延期带理由+证据,单次延期与总冻结
//   时长、延期次数均封顶(可配);到期后不许延期复活,须解冻后新立案。
// - 冻结期复核:复核间隔可配(默认 24 小时),执行后算下次复核时刻,
//   复核须记录人+证据+结论(continue/thaw-recommended),逾期未复核
//   汇总点名 reviewOverdue 恒挡;复核结论建议解冻不等于已解冻。
// - 解冻只许指挥官:带解冻条件满足证据,解冻人不得是申请人;冻结中
//   不许 abort 绕过解冻,须走解冻。解冻后冷却时长先行登记,汇总
//   点名 coolingDown,防刚解冻立刻再冻横跳;同队列新冻结案计划时
//   若上一案解冻冷却未满恒抛(紧急冻结除外且须指挥官批准)。
// - 紧急冻结:emergency=true 须事件引用且指挥官批准,执行窗更短
//   (可配,默认 24 小时);事故时冻得快,但不许借紧急之名长期冻。
// - 三席分开:核验人不得是申请人;批准人不得是申请人/核验人;执行人
//   不得是批准人。批准有效期可配(默认 24 小时),过期恒挡须重核验。
// - 防双冻结:案号/幂等键全账唯一;同一队列+种类+版本同时只许一笔
//   未终态冻结案。凭证/令牌/密钥字段出现直接抛。
// - 覆盖不垫数:应覆盖目标队列清单调用方注入,无 thawed 案的队列
//   逐项点名 uncovered,分母未注入/为空覆盖率恒 null;空账恒不通过。
// - 指纹链:计划时对表头算指纹并链上一笔(FNV-1a 轻哈希,明标不
//   冒充密码学签名),改声明不改指纹汇总点名 tampered 恒挡 passed。
// - 默认关 fail-closed:enabled 默认 false,关着计划/核验/批准/执行/
//   复核/延期/解冻/驳回/中止直接抛,汇总只读但 passed 恒 false。
//   本片纯内存口径模型,不真冻结、不真跑、不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。
//   220/221/222 为指挥官报数,本席未独立核验,不进冻结判定。

export const AUTO_ACQUIRE_FREEZE_KINDS = [
  'parser', 'gate-shape', 'schedule', 'legal-gate', 'pipeline',
] as const;
export type AutoAcquireFreezeKind = (typeof AUTO_ACQUIRE_FREEZE_KINDS)[number];

export const AUTO_ACQUIRE_FREEZE_OPERATIONS = [
  'fetch', 'parse', 'schedule', 'catalog-readback', 'ignite',
] as const;
export type AutoAcquireFreezeOperation =
  (typeof AUTO_ACQUIRE_FREEZE_OPERATIONS)[number];

export const AUTO_ACQUIRE_FREEZE_REASONS = [
  'error-rate', 'deviation-budget', 'unknown-rows', 'coverage-loss',
  'license-dispute', 'security-incident', 'upstream-outage', 'commander-order',
] as const;
export type AutoAcquireFreezeReason = (typeof AUTO_ACQUIRE_FREEZE_REASONS)[number];

const METRIC_REASONS: AutoAcquireFreezeReason[] = [
  'error-rate', 'deviation-budget', 'unknown-rows', 'coverage-loss',
];

export const AUTO_ACQUIRE_FREEZE_BLOCKS = [
  'metric-gate-missing', 'no-breach-evidence', 'reason-evidence-missing',
] as const;
export type AutoAcquireFreezeBlock = (typeof AUTO_ACQUIRE_FREEZE_BLOCKS)[number];

export type AutoAcquireFreezeState =
  | 'planned' | 'verified' | 'approved' | 'frozen' | 'thawed'
  | 'blocked' | 'rejected' | 'aborted';

const TERMINAL: AutoAcquireFreezeState[] = ['thawed', 'rejected', 'aborted'];
const SEATS = ['commander', 'liudi', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6'];

export interface AutoAcquireFreezeInput {
  freezeId: string;
  idempotencyKey: string;
  kind: AutoAcquireFreezeKind;
  targetQueueRef: string;
  version: string;
  /** 冻结面:至少一面,逐项登记不冒充全停。 */
  frozenOperations: AutoAcquireFreezeOperation[];
  emergency: boolean;
  reason: AutoAcquireFreezeReason;
  reasonEvidenceRef: string;
  /** 事件类成因专属引用:指标类可 null。 */
  incidentRef: string | null;
  observationStartedAt: string;
  observationEndedAt: string;
  sampleCount: number;
  errorCount: number;
  deviationTotal: number;
  unknownRowCount: number;
  declaredSourceCount: number;
  coveredSourceCount: number;
  disconnectedSourceCount: number;
  maxErrorRate: number | null;
  deviationBudget: number | null;
  minCoverageRatio: number | null;
  /** 解冻条件引用与解冻后冷却:没想好怎么解冻不许先冻。 */
  thawConditionRef: string;
  cooldownHours: number;
  requestedBy: string;
  plannedAt: string;
  windowStart: string;
  windowEnd: string;
  /** 计划冻结时长(小时):有界,无期限恒抛。 */
  freezeHours: number;
  evidenceRef: string;
}

export interface AutoAcquireFreezeCase extends AutoAcquireFreezeInput {
  sequence: number;
  state: AutoAcquireFreezeState;
  prevFingerprint: string | null;
  fingerprint: string;
  breachReasons: string[];
  verifiedBy: string | null;
  verifiedAt: string | null;
  verifyEvidenceRef: string | null;
  blockReasons: AutoAcquireFreezeBlock[];
  approvedBy: string | null;
  approvedAt: string | null;
  approvalEvidenceRef: string | null;
  executedBy: string | null;
  frozenAt: string | null;
  executeEvidenceRef: string | null;
  /** 执行后算出的冻结到期与下次复核时刻,未执行恒 null。 */
  freezeUntil: string | null;
  nextReviewAt: string | null;
  reviewCount: number;
  lastReviewBy: string | null;
  lastReviewAt: string | null;
  lastReviewConclusion: 'continue' | 'thaw-recommended' | null;
  extensionCount: number;
  thawedBy: string | null;
  thawedAt: string | null;
  thawEvidenceRef: string | null;
  earliestRefreezeAt: string | null;
  rejectedBy: string | null;
  rejectReason: string | null;
  abortedBy: string | null;
  abortReason: string | null;
}

export interface AutoAcquireFreezeBook {
  enabled: boolean;
  cases: Map<string, AutoAcquireFreezeCase>;
  nextSequence: number;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireFreezeSummary {
  totalCases: number;
  byState: Record<AutoAcquireFreezeState, number>;
  byKind: Record<AutoAcquireFreezeKind, number>;
  byReason: Record<AutoAcquireFreezeReason, number>;
  byOperation: Record<AutoAcquireFreezeOperation, number>;
  pendingVerification: string[];
  pendingApproval: string[];
  pendingExecution: string[];
  blocked: string[];
  emergency: string[];
  /** 当前冻结中(未解冻)逐件点名,不冒充已恢复。 */
  frozenActive: string[];
  /** 到期未解冻:到期不自动解冻,须指挥官处置。 */
  freezeExpiredNotThawed: string[];
  reviewOverdue: string[];
  thawRecommended: string[];
  coolingDown: string[];
  windowExpired: string[];
  stalePlanned: string[];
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

export interface AutoAcquireFreezeOptions {
  maxWindowHours?: number;
  emergencyWindowHours?: number;
  approvalValidityHours?: number;
  maxPlannedHours?: number;
  maxFreezeHours?: number;
  maxExtensionHours?: number;
  maxExtensions?: number;
  reviewIntervalHours?: number;
}

const DEFAULTS = {
  maxWindowHours: 72, emergencyWindowHours: 24, approvalValidityHours: 24,
  maxPlannedHours: 48, maxFreezeHours: 168, maxExtensionHours: 72,
  maxExtensions: 2, reviewIntervalHours: 24,
};
const FORBIDDEN_KEYS = ['credential', 'apiKey', 'token', 'secret', 'password', 'privateKey'];

function opts(o?: AutoAcquireFreezeOptions) {
  const merged = { ...DEFAULTS, ...(o ?? {}) };
  for (const [k, v] of Object.entries(merged)) {
    if (!Number.isFinite(v) || v <= 0) throw new Error(`bad freeze option ${k}`);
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
function fingerprintOf(input: AutoAcquireFreezeInput, prev: string | null): string {
  const raw = [input.freezeId, input.idempotencyKey, input.kind,
    input.targetQueueRef, input.version, input.frozenOperations.join(','),
    input.emergency, input.reason, input.reasonEvidenceRef,
    input.incidentRef ?? 'null', input.observationStartedAt,
    input.observationEndedAt, input.sampleCount, input.errorCount,
    input.deviationTotal, input.unknownRowCount, input.declaredSourceCount,
    input.coveredSourceCount, input.disconnectedSourceCount,
    input.maxErrorRate ?? 'null', input.deviationBudget ?? 'null',
    input.minCoverageRatio ?? 'null', input.thawConditionRef,
    input.cooldownHours, input.requestedBy, input.plannedAt,
    input.windowStart, input.windowEnd, input.freezeHours,
    input.evidenceRef, prev ?? 'genesis'].join('|');
  let h = 0x811c9dc5;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function createAutoAcquireFreezeBook(enabled = false): AutoAcquireFreezeBook {
  return {
    enabled, cases: new Map(), nextSequence: 1,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}
function assertEnabled(book: AutoAcquireFreezeBook): void {
  if (!book.enabled) throw new Error('auto-acquire freeze disabled (default off)');
}
function getCase(book: AutoAcquireFreezeBook, freezeId: string): AutoAcquireFreezeCase {
  const c = book.cases.get(freezeId);
  if (!c) throw new Error(`unknown freeze case ${freezeId}`);
  return c;
}

export function planFreeze(
  book: AutoAcquireFreezeBook, input: AutoAcquireFreezeInput,
  options?: AutoAcquireFreezeOptions,
): AutoAcquireFreezeCase {
  assertEnabled(book);
  const o = opts(options);
  assertNoForbidden(input, 'freeze header');
  need(input.freezeId, 'freezeId'); need(input.idempotencyKey, 'idempotencyKey');
  need(input.targetQueueRef, 'targetQueueRef'); need(input.version, 'version');
  need(input.reasonEvidenceRef, 'reasonEvidenceRef');
  need(input.thawConditionRef, 'thawConditionRef');
  needSeat(input.requestedBy, 'requestedBy'); need(input.evidenceRef, 'evidenceRef');
  if (!AUTO_ACQUIRE_FREEZE_KINDS.includes(input.kind)) {
    throw new Error(`unknown freeze kind ${input.kind}`);
  }
  if (!AUTO_ACQUIRE_FREEZE_REASONS.includes(input.reason)) {
    throw new Error(`unknown freeze reason ${input.reason}`);
  }
  if (!Array.isArray(input.frozenOperations) || input.frozenOperations.length === 0) {
    throw new Error('frozenOperations must freeze at least one operation');
  }
  const seenOps = new Set<string>();
  for (const op of input.frozenOperations) {
    if (!AUTO_ACQUIRE_FREEZE_OPERATIONS.includes(op)) {
      throw new Error(`unknown frozen operation ${op}`);
    }
    if (seenOps.has(op)) throw new Error(`duplicate frozen operation ${op}`);
    seenOps.add(op);
  }
  if (input.emergency && !input.incidentRef) {
    throw new Error('emergency freeze requires incidentRef');
  }
  if (!METRIC_REASONS.includes(input.reason) && !input.incidentRef) {
    throw new Error(`reason ${input.reason} requires incidentRef`);
  }
  if (!Number.isFinite(input.cooldownHours) || input.cooldownHours <= 0) {
    throw new Error('bad cooldownHours');
  }
  if (!Number.isFinite(input.freezeHours) || input.freezeHours <= 0) {
    throw new Error('freezeHours must be positive (no unbounded freeze)');
  }
  if (input.freezeHours > o.maxFreezeHours) {
    throw new Error('freezeHours exceeds maxFreezeHours');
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
    throw new Error('declaredSourceCount must be positive (empty freeze)');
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
  const windowCap = input.emergency ? o.emergencyWindowHours : o.maxWindowHours;
  if (windowEnd - windowStart > windowCap * 3600000) {
    throw new Error('freeze window exceeds cap');
  }
  if (book.cases.has(input.freezeId)) {
    throw new Error(`duplicate freezeId ${input.freezeId}`);
  }
  for (const c of book.cases.values()) {
    if (c.idempotencyKey === input.idempotencyKey) {
      throw new Error(`duplicate idempotencyKey ${input.idempotencyKey}`);
    }
    if (!TERMINAL.includes(c.state)
      && c.targetQueueRef === input.targetQueueRef
      && c.kind === input.kind && c.version === input.version) {
      throw new Error('another non-terminal freeze for same queue/kind/version');
    }
    if (!input.emergency && c.state === 'thawed'
      && c.targetQueueRef === input.targetQueueRef
      && c.kind === input.kind && c.version === input.version
      && c.earliestRefreezeAt !== null
      && plannedAt < parseTime(c.earliestRefreezeAt, 'earliestRefreezeAt')) {
      throw new Error('refreeze during thaw cooldown');
    }
  }
  const prev = [...book.cases.values()]
    .sort((a, b) => a.sequence - b.sequence).at(-1)?.fingerprint ?? null;
  const created: AutoAcquireFreezeCase = {
    ...input, frozenOperations: [...input.frozenOperations],
    sequence: book.nextSequence++, state: 'planned',
    prevFingerprint: prev, fingerprint: fingerprintOf(input, prev),
    breachReasons: [], verifiedBy: null, verifiedAt: null,
    verifyEvidenceRef: null, blockReasons: [], approvedBy: null,
    approvedAt: null, approvalEvidenceRef: null, executedBy: null,
    frozenAt: null, executeEvidenceRef: null, freezeUntil: null,
    nextReviewAt: null, reviewCount: 0, lastReviewBy: null,
    lastReviewAt: null, lastReviewConclusion: null, extensionCount: 0,
    thawedBy: null, thawedAt: null, thawEvidenceRef: null,
    earliestRefreezeAt: null, rejectedBy: null, rejectReason: null,
    abortedBy: null, abortReason: null,
  };
  book.cases.set(created.freezeId, created);
  return created;
}

export function verifyFreeze(
  book: AutoAcquireFreezeBook, freezeId: string,
  input: { verifiedBy: string; at: string; evidenceRef: string },
): AutoAcquireFreezeCase {
  assertEnabled(book);
  assertNoForbidden(input, 'freeze verify');
  const c = getCase(book, freezeId);
  if (c.state !== 'planned') throw new Error(`freeze not planned: ${c.state}`);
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
  const reasons: AutoAcquireFreezeBlock[] = [];
  if (METRIC_REASONS.includes(c.reason)) {
    const gateMissing = (c.reason === 'error-rate' && c.maxErrorRate === null)
      || (c.reason === 'deviation-budget' && c.deviationBudget === null)
      || (c.reason === 'coverage-loss' && c.minCoverageRatio === null);
    if (gateMissing) reasons.push('metric-gate-missing');
    else if (!breaches.includes(c.reason)) reasons.push('no-breach-evidence');
  } else if (!c.incidentRef || !c.reasonEvidenceRef) {
    reasons.push('reason-evidence-missing');
  }
  c.breachReasons = breaches;
  c.verifiedBy = input.verifiedBy; c.verifiedAt = input.at;
  c.verifyEvidenceRef = input.evidenceRef; c.blockReasons = reasons;
  c.state = reasons.length ? 'blocked' : 'verified';
  return c;
}

export function approveFreeze(
  book: AutoAcquireFreezeBook, freezeId: string,
  input: { approvedBy: string; at: string; evidenceRef: string },
): AutoAcquireFreezeCase {
  assertEnabled(book);
  assertNoForbidden(input, 'freeze approve');
  const c = getCase(book, freezeId);
  if (c.state !== 'verified') throw new Error(`freeze not verified: ${c.state}`);
  needSeat(input.approvedBy, 'approvedBy'); need(input.evidenceRef, 'evidenceRef');
  if (input.approvedBy === c.requestedBy) {
    throw new Error('approver must not be requester (no self-approve)');
  }
  if (input.approvedBy === c.verifiedBy) {
    throw new Error('approver must not be verifier');
  }
  const fullStop = c.frozenOperations.includes('ignite')
    || c.frozenOperations.length === AUTO_ACQUIRE_FREEZE_OPERATIONS.length;
  if ((c.emergency || fullStop) && input.approvedBy !== 'commander') {
    throw new Error('emergency or full-stop freeze requires commander approval');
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

export function executeFreeze(
  book: AutoAcquireFreezeBook, freezeId: string,
  input: { executedBy: string; at: string; evidenceRef: string },
  options?: AutoAcquireFreezeOptions,
): AutoAcquireFreezeCase {
  assertEnabled(book);
  const o = opts(options);
  assertNoForbidden(input, 'freeze execute');
  const c = getCase(book, freezeId);
  if (c.state !== 'approved') throw new Error(`freeze not approved: ${c.state}`);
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
  c.executedBy = input.executedBy; c.frozenAt = input.at;
  c.executeEvidenceRef = input.evidenceRef;
  c.freezeUntil = new Date(at + c.freezeHours * 3600000).toISOString();
  c.nextReviewAt = new Date(at + o.reviewIntervalHours * 3600000).toISOString();
  c.state = 'frozen';
  return c;
}

export function reviewFreeze(
  book: AutoAcquireFreezeBook, freezeId: string,
  input: {
    reviewedBy: string; at: string; evidenceRef: string;
    conclusion: 'continue' | 'thaw-recommended';
  },
  options?: AutoAcquireFreezeOptions,
): AutoAcquireFreezeCase {
  assertEnabled(book);
  const o = opts(options);
  assertNoForbidden(input, 'freeze review');
  const c = getCase(book, freezeId);
  if (c.state !== 'frozen') throw new Error(`freeze not frozen: ${c.state}`);
  needSeat(input.reviewedBy, 'reviewedBy'); need(input.evidenceRef, 'evidenceRef');
  if (!['continue', 'thaw-recommended'].includes(input.conclusion)) {
    throw new Error(`unknown review conclusion ${input.conclusion}`);
  }
  const at = parseTime(input.at, 'at');
  if (at < parseTime(c.frozenAt as string, 'frozenAt')) {
    throw new Error('review before frozenAt');
  }
  if (c.lastReviewAt && at < parseTime(c.lastReviewAt, 'lastReviewAt')) {
    throw new Error('review before lastReviewAt');
  }
  c.reviewCount++; c.lastReviewBy = input.reviewedBy;
  c.lastReviewAt = input.at; c.lastReviewConclusion = input.conclusion;
  c.nextReviewAt = new Date(at + o.reviewIntervalHours * 3600000).toISOString();
  return c;
}

export function extendFreeze(
  book: AutoAcquireFreezeBook, freezeId: string,
  input: {
    extendedBy: string; at: string; extendHours: number;
    reason: string; evidenceRef: string;
  },
  options?: AutoAcquireFreezeOptions,
): AutoAcquireFreezeCase {
  assertEnabled(book);
  const o = opts(options);
  assertNoForbidden(input, 'freeze extend');
  const c = getCase(book, freezeId);
  if (c.state !== 'frozen') throw new Error(`freeze not frozen: ${c.state}`);
  needSeat(input.extendedBy, 'extendedBy');
  need(input.reason, 'reason'); need(input.evidenceRef, 'evidenceRef');
  if (input.extendedBy !== 'commander') {
    throw new Error('extend only by commander');
  }
  if (!Number.isFinite(input.extendHours) || input.extendHours <= 0) {
    throw new Error('bad extendHours');
  }
  if (input.extendHours > o.maxExtensionHours) {
    throw new Error('extendHours exceeds maxExtensionHours');
  }
  if (c.extensionCount >= o.maxExtensions) {
    throw new Error('extension count cap reached');
  }
  const at = parseTime(input.at, 'at');
  const until = parseTime(c.freezeUntil as string, 'freezeUntil');
  if (at >= until) {
    throw new Error('cannot extend after freezeUntil; thaw and re-plan');
  }
  const frozenAt = parseTime(c.frozenAt as string, 'frozenAt');
  const newUntil = until + input.extendHours * 3600000;
  if (newUntil - frozenAt > o.maxFreezeHours * 3600000) {
    throw new Error('total freeze exceeds maxFreezeHours');
  }
  c.freezeUntil = new Date(newUntil).toISOString();
  c.extensionCount++;
  return c;
}

export function thawFreeze(
  book: AutoAcquireFreezeBook, freezeId: string,
  input: { thawedBy: string; at: string; evidenceRef: string },
): AutoAcquireFreezeCase {
  assertEnabled(book);
  assertNoForbidden(input, 'freeze thaw');
  const c = getCase(book, freezeId);
  if (c.state !== 'frozen') throw new Error(`freeze not frozen: ${c.state}`);
  needSeat(input.thawedBy, 'thawedBy'); need(input.evidenceRef, 'evidenceRef');
  if (input.thawedBy !== 'commander') {
    throw new Error('thaw only by commander');
  }
  if (input.thawedBy === c.requestedBy) {
    throw new Error('thawer must not be requester');
  }
  const at = parseTime(input.at, 'at');
  if (at < parseTime(c.frozenAt as string, 'frozenAt')) {
    throw new Error('thaw before frozenAt');
  }
  c.thawedBy = input.thawedBy; c.thawedAt = input.at;
  c.thawEvidenceRef = input.evidenceRef;
  c.earliestRefreezeAt = new Date(at + c.cooldownHours * 3600000).toISOString();
  c.state = 'thawed';
  return c;
}

export function rejectFreeze(
  book: AutoAcquireFreezeBook, freezeId: string,
  input: { rejectedBy: string; at: string; reason: string; evidenceRef: string },
): AutoAcquireFreezeCase {
  assertEnabled(book);
  assertNoForbidden(input, 'freeze reject');
  const c = getCase(book, freezeId);
  if (!['planned', 'verified', 'blocked'].includes(c.state)) {
    throw new Error(`freeze cannot reject from ${c.state}`);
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

export function abortFreeze(
  book: AutoAcquireFreezeBook, freezeId: string,
  input: { abortedBy: string; at: string; reason: string; evidenceRef: string },
): AutoAcquireFreezeCase {
  assertEnabled(book);
  assertNoForbidden(input, 'freeze abort');
  const c = getCase(book, freezeId);
  if (c.state === 'frozen') {
    throw new Error('frozen case cannot abort; thaw by commander');
  }
  if (TERMINAL.includes(c.state)) {
    throw new Error(`freeze already terminal: ${c.state}`);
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

export function summarizeAutoAcquireFreeze(
  book: AutoAcquireFreezeBook, now: string,
  expectedTargetQueues?: string[] | null,
  options?: AutoAcquireFreezeOptions,
): AutoAcquireFreezeSummary {
  const o = opts(options);
  const nowMs = parseTime(now, 'now');
  const cases = [...book.cases.values()].sort((a, b) => a.sequence - b.sequence);
  const byState = Object.fromEntries(
    (['planned', 'verified', 'approved', 'frozen', 'thawed',
      'blocked', 'rejected', 'aborted'] as AutoAcquireFreezeState[])
      .map((s) => [s, 0])) as Record<AutoAcquireFreezeState, number>;
  const byKind = Object.fromEntries(
    AUTO_ACQUIRE_FREEZE_KINDS.map((k) => [k, 0]),
  ) as Record<AutoAcquireFreezeKind, number>;
  const byReason = Object.fromEntries(
    AUTO_ACQUIRE_FREEZE_REASONS.map((r) => [r, 0]),
  ) as Record<AutoAcquireFreezeReason, number>;
  const byOperation = Object.fromEntries(
    AUTO_ACQUIRE_FREEZE_OPERATIONS.map((op) => [op, 0]),
  ) as Record<AutoAcquireFreezeOperation, number>;
  for (const c of cases) {
    byState[c.state]++; byKind[c.kind]++; byReason[c.reason]++;
    for (const op of c.frozenOperations) byOperation[op]++;
  }
  const ids = (pred: (c: AutoAcquireFreezeCase) => boolean) =>
    cases.filter(pred).map((c) => c.freezeId);
  const pendingVerification = ids((c) => c.state === 'planned');
  const pendingApproval = ids((c) => c.state === 'verified');
  const pendingExecution = ids((c) => c.state === 'approved');
  const blocked = ids((c) => c.state === 'blocked');
  const emergency = ids((c) => c.emergency);
  const frozenActive = ids((c) => c.state === 'frozen');
  const freezeExpiredNotThawed = ids((c) => c.state === 'frozen'
    && c.freezeUntil !== null
    && nowMs >= parseTime(c.freezeUntil, 'freezeUntil'));
  const reviewOverdue = ids((c) => c.state === 'frozen'
    && c.nextReviewAt !== null
    && nowMs > parseTime(c.nextReviewAt, 'nextReviewAt'));
  const thawRecommended = ids((c) => c.state === 'frozen'
    && c.lastReviewConclusion === 'thaw-recommended');
  const coolingDown = ids((c) => c.state === 'thawed'
    && c.earliestRefreezeAt !== null
    && nowMs < parseTime(c.earliestRefreezeAt, 'earliestRefreezeAt'));
  const windowExpired = ids((c) => !TERMINAL.includes(c.state)
    && c.state !== 'frozen'
    && nowMs > parseTime(c.windowEnd, 'windowEnd'));
  const stalePlanned = ids((c) => c.state === 'planned'
    && nowMs - parseTime(c.plannedAt, 'plannedAt') > o.maxPlannedHours * 3600000);
  const missingMetricGates = ids((c) => METRIC_REASONS.includes(c.reason)
    && ((c.reason === 'error-rate' && c.maxErrorRate === null)
      || (c.reason === 'deviation-budget' && c.deviationBudget === null)
      || (c.reason === 'coverage-loss' && c.minCoverageRatio === null)));
  const tampered = ids((c) => fingerprintOf(c, c.prevFingerprint) !== c.fingerprint);
  let uncovered: string[] = [];
  let coverageRate: number | null = null;
  if (expectedTargetQueues && expectedTargetQueues.length) {
    const covered = new Set(cases.filter((c) => c.state === 'thawed')
      .map((c) => c.targetQueueRef));
    uncovered = expectedTargetQueues.filter((q) => !covered.has(q));
    coverageRate = (expectedTargetQueues.length - uncovered.length)
      / expectedTargetQueues.length;
  }
  const passed = book.enabled && cases.length > 0
    && byState.thawed > 0
    && pendingVerification.length === 0 && pendingApproval.length === 0
    && pendingExecution.length === 0 && blocked.length === 0
    && frozenActive.length === 0
    && freezeExpiredNotThawed.length === 0 && reviewOverdue.length === 0
    && windowExpired.length === 0 && stalePlanned.length === 0
    && tampered.length === 0 && uncovered.length === 0;
  return {
    totalCases: cases.length, byState, byKind, byReason, byOperation,
    pendingVerification, pendingApproval, pendingExecution,
    blocked, emergency, frozenActive, freezeExpiredNotThawed,
    reviewOverdue, thawRecommended, coolingDown, windowExpired,
    stalePlanned, missingMetricGates, tampered, uncovered, coverageRate,
    passed, delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertAutoAcquireFreezePassed(
  book: AutoAcquireFreezeBook, now: string,
  expectedTargetQueues?: string[] | null,
  options?: AutoAcquireFreezeOptions,
): AutoAcquireFreezeSummary {
  const s = summarizeAutoAcquireFreeze(book, now, expectedTargetQueues, options);
  if (!s.passed) {
    throw new Error(`auto-acquire freeze not passed: pendingVerify=${s.pendingVerification.length}`
      + ` pendingApprove=${s.pendingApproval.length} pendingExecute=${s.pendingExecution.length}`
      + ` blocked=${s.blocked.length} frozenActive=${s.frozenActive.length}`
      + ` expiredNotThawed=${s.freezeExpiredNotThawed.length}`
      + ` reviewOverdue=${s.reviewOverdue.length} tampered=${s.tampered.length}`
      + ` uncovered=${s.uncovered.length} total=${s.totalCases}`);
  }
  return s;
}
