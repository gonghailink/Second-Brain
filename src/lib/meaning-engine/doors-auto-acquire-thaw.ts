// 数据源自动化获取解冻口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收 · liudi-new-s5w189-1225)
//
// 与冻结片(freeze)/降级片(demotion)/灰度片(canary)的分工:冻结管按住
// 哪些面、冻多久、谁复核;本片管解冻本身——凭什么证据恢复、按什么顺序
// 分面恢复、恢复后观察多久才算真恢复。解冻不是到期自动发生,不是复核
// 建议了就算,更不是一键全开:申请了≠核验恢复了≠批准了≠恢复了≠
// 观察通过了≠闭环。
// - 绑死冻结案:thaw 须带 freezeRef+冻结面清单+解冻条件引用,恢复面
//   必须是冻结面的子集,冻了什么没登记不许解;部分解冻明标 partial,
//   未恢复面逐项留账,不冒充全恢复;全解冻恢复面须与冻结面全等。
// - 恢复证据逐数核验:指标类(metric-recovered)须观察样本达下限且
//   错误率/偏差/unknown/覆盖四门全过才成立,任一门未注入恒 null
//   不垫判定判 blocked 点名 metric-gate-missing,样本不足判
//   insufficient-samples,指标没真恢复判 not-recovered——感觉好了
//   不算恢复。事件类(incident-resolved/license-cleared/
//   commander-order/freeze-expired-review)须专属引用齐;到期复核
//   类另须冻结到期时刻已过,没到期不许借到期之名提前解。
// - 分面分阶段恢复:恢复顺序写死 parse→catalog-readback→schedule→
//   fetch→ignite,ignite(点火)恒最后恢复——先恢复解析与目录卡读回
//   看得见,再恢复抓取,最后才点火;跳序恢复恒抛。分阶段执行可多批,
//   每批至少一面,已恢复面不重复恢复。
// - 解冻批准只许指挥官:与冻结片 thawFreeze 同门,批准人不得是
//   申请人/核验人,执行人不得是批准人;批准有效期可配(默认 24
//   小时),过期恒挡须重新核验批准;执行窗有界(可配,默认 72 小时)。
// - 解冻后观察期:全部计划面恢复后进入 monitoring,观察时长先行
//   登记(可配上限),观察期满且带观察证据+四门复查全过才 completed;
//   观察未满自报完成恒抛。观察期破线须如实登记 recordThawBreach
//   转 refrozen 终态并点名,不许捂着破线报恢复成功;refrozen 后
//   须新立案冻结,不在本片自动再冻。
// - 冷却先行:解冻后冷却时长登记,completed 算 earliestRefreezeAt,
//   汇总点名 coolingDown,防刚恢复立刻再冻横跳(与冻结片同口径)。
// - 防双解冻:案号/幂等键全账唯一;同一冻结案同时只许一笔未终态
//   解冻案。凭证/令牌/密钥字段出现直接抛。断连源不计覆盖。
// - 覆盖不垫数:应恢复目标队列清单调用方注入,无 completed 案的
//   队列逐项点名 uncovered,分母未注入/为空覆盖率恒 null;空账
//   恒不通过。partial 完成不计全覆盖。
// - 指纹链:计划时对表头算指纹并链上一笔(FNV-1a 轻哈希,明标不
//   冒充密码学签名),改声明不改指纹汇总点名 tampered 恒挡 passed。
// - 默认关 fail-closed:enabled 默认 false,关着计划/核验/批准/执行/
//   完成/破线登记/驳回/中止直接抛,汇总只读但 passed 恒 false。
//   本片纯内存口径模型,不真解冻、不真跑、不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。
//   220/221/222 为指挥官报数,本席未独立核验,不进解冻判定。

export const AUTO_ACQUIRE_THAW_KINDS = [
  'parser', 'gate-shape', 'schedule', 'legal-gate', 'pipeline',
] as const;
export type AutoAcquireThawKind = (typeof AUTO_ACQUIRE_THAW_KINDS)[number];

export const AUTO_ACQUIRE_THAW_OPERATIONS = [
  'fetch', 'parse', 'schedule', 'catalog-readback', 'ignite',
] as const;
export type AutoAcquireThawOperation =
  (typeof AUTO_ACQUIRE_THAW_OPERATIONS)[number];

/** 恢复顺序:先看得见(parse/catalog),再抓取(fetch),点火恒最后。 */
export const AUTO_ACQUIRE_THAW_RESUME_ORDER: AutoAcquireThawOperation[] = [
  'parse', 'catalog-readback', 'schedule', 'fetch', 'ignite',
];

export const AUTO_ACQUIRE_THAW_REASONS = [
  'metric-recovered', 'incident-resolved', 'license-cleared',
  'commander-order', 'freeze-expired-review',
] as const;
export type AutoAcquireThawReason = (typeof AUTO_ACQUIRE_THAW_REASONS)[number];

export const AUTO_ACQUIRE_THAW_BLOCKS = [
  'metric-gate-missing', 'insufficient-samples', 'not-recovered',
  'reason-evidence-missing', 'freeze-not-expired',
] as const;
export type AutoAcquireThawBlock = (typeof AUTO_ACQUIRE_THAW_BLOCKS)[number];

export type AutoAcquireThawState =
  | 'planned' | 'verified' | 'approved' | 'thawing' | 'monitoring'
  | 'completed' | 'blocked' | 'refrozen' | 'rejected' | 'aborted';

const TERMINAL: AutoAcquireThawState[] = [
  'completed', 'refrozen', 'rejected', 'aborted',
];
const SEATS = ['commander', 'liudi', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6'];

export interface AutoAcquireThawInput {
  thawId: string;
  idempotencyKey: string;
  /** 绑死的冻结案引用与冻结面清单:冻了什么没登记不许解。 */
  freezeRef: string;
  kind: AutoAcquireThawKind;
  targetQueueRef: string;
  version: string;
  frozenOperations: AutoAcquireThawOperation[];
  /** 本案计划恢复面:冻结面子集;partial=false 须与冻结面全等。 */
  operationsToResume: AutoAcquireThawOperation[];
  partial: boolean;
  reason: AutoAcquireThawReason;
  reasonEvidenceRef: string;
  /** 事件类专属引用:指标类可 null。 */
  incidentRef: string | null;
  /** 冻结到期时刻:freeze-expired-review 类必填且须已过。 */
  freezeUntil: string | null;
  thawConditionRef: string;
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
  minSampleCount: number | null;
  /** 解冻后观察时长与冷却:没想好观察与冷却不许先解。 */
  monitorHours: number;
  cooldownHours: number;
  requestedBy: string;
  plannedAt: string;
  windowStart: string;
  windowEnd: string;
  evidenceRef: string;
}

export interface AutoAcquireThawCase extends AutoAcquireThawInput {
  sequence: number;
  state: AutoAcquireThawState;
  prevFingerprint: string | null;
  fingerprint: string;
  resumedOperations: AutoAcquireThawOperation[];
  verifiedBy: string | null;
  verifiedAt: string | null;
  verifyEvidenceRef: string | null;
  blockReasons: AutoAcquireThawBlock[];
  unrecoveredReasons: string[];
  approvedBy: string | null;
  approvedAt: string | null;
  approvalEvidenceRef: string | null;
  executedBy: string | null;
  thawStartedAt: string | null;
  monitorUntil: string | null;
  completedBy: string | null;
  completedAt: string | null;
  completeEvidenceRef: string | null;
  earliestRefreezeAt: string | null;
  breachBy: string | null;
  breachAt: string | null;
  breachReason: string | null;
  rejectedBy: string | null;
  rejectReason: string | null;
  abortedBy: string | null;
  abortReason: string | null;
}

export interface AutoAcquireThawBook {
  enabled: boolean;
  cases: Map<string, AutoAcquireThawCase>;
  nextSequence: number;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireThawSummary {
  totalCases: number;
  byState: Record<AutoAcquireThawState, number>;
  byKind: Record<AutoAcquireThawKind, number>;
  byReason: Record<AutoAcquireThawReason, number>;
  pendingVerification: string[];
  pendingApproval: string[];
  pendingExecution: string[];
  thawing: string[];
  monitoring: string[];
  /** 观察期已满未完成:不自动完成,须带证据完成。 */
  monitorElapsedNotCompleted: string[];
  blocked: string[];
  refrozen: string[];
  partialCompleted: string[];
  stillFrozenOperations: Record<AutoAcquireThawOperation, number>;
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

export interface AutoAcquireThawOptions {
  maxWindowHours?: number;
  approvalValidityHours?: number;
  maxPlannedHours?: number;
  maxMonitorHours?: number;
}

const DEFAULTS = {
  maxWindowHours: 72, approvalValidityHours: 24,
  maxPlannedHours: 48, maxMonitorHours: 336,
};
const FORBIDDEN_KEYS = ['credential', 'apiKey', 'token', 'secret', 'password', 'privateKey'];

function opts(o?: AutoAcquireThawOptions) {
  const merged = { ...DEFAULTS, ...(o ?? {}) };
  for (const [k, v] of Object.entries(merged)) {
    if (!Number.isFinite(v) || v <= 0) throw new Error(`bad thaw option ${k}`);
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
function checkOps(ops: AutoAcquireThawOperation[], field: string): void {
  if (!Array.isArray(ops) || ops.length === 0) {
    throw new Error(`${field} must list at least one operation`);
  }
  const seen = new Set<string>();
  for (const op of ops) {
    if (!AUTO_ACQUIRE_THAW_OPERATIONS.includes(op)) {
      throw new Error(`unknown operation ${op} in ${field}`);
    }
    if (seen.has(op)) throw new Error(`duplicate operation ${op} in ${field}`);
    seen.add(op);
  }
}
function fingerprintOf(input: AutoAcquireThawInput, prev: string | null): string {
  const raw = [input.thawId, input.idempotencyKey, input.freezeRef,
    input.kind, input.targetQueueRef, input.version,
    input.frozenOperations.join(','), input.operationsToResume.join(','),
    input.partial, input.reason, input.reasonEvidenceRef,
    input.incidentRef ?? 'null', input.freezeUntil ?? 'null',
    input.thawConditionRef, input.observationStartedAt,
    input.observationEndedAt, input.sampleCount, input.errorCount,
    input.deviationTotal, input.unknownRowCount, input.declaredSourceCount,
    input.coveredSourceCount, input.disconnectedSourceCount,
    input.maxErrorRate ?? 'null', input.deviationBudget ?? 'null',
    input.minCoverageRatio ?? 'null', input.minSampleCount ?? 'null',
    input.monitorHours, input.cooldownHours, input.requestedBy,
    input.plannedAt, input.windowStart, input.windowEnd,
    input.evidenceRef, prev ?? 'genesis'].join('|');
  let h = 0x811c9dc5;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}
/** 四门复查:返回未恢复项;门未注入由调用方先判。 */
function unrecovered(c: {
  sampleCount: number; errorCount: number; deviationTotal: number;
  unknownRowCount: number; declaredSourceCount: number;
  coveredSourceCount: number; maxErrorRate: number | null;
  deviationBudget: number | null; minCoverageRatio: number | null;
}): string[] {
  const bad: string[] = [];
  if (c.maxErrorRate !== null && c.sampleCount > 0
    && c.errorCount / c.sampleCount > c.maxErrorRate) bad.push('error-rate');
  if (c.deviationBudget !== null && c.deviationTotal > c.deviationBudget) {
    bad.push('deviation-budget');
  }
  if (c.unknownRowCount > 0) bad.push('unknown-rows');
  if (c.minCoverageRatio !== null
    && c.coveredSourceCount / c.declaredSourceCount < c.minCoverageRatio) {
    bad.push('coverage-loss');
  }
  return bad;
}

export function createAutoAcquireThawBook(enabled = false): AutoAcquireThawBook {
  return {
    enabled, cases: new Map(), nextSequence: 1,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}
function assertEnabled(book: AutoAcquireThawBook): void {
  if (!book.enabled) throw new Error('auto-acquire thaw disabled (default off)');
}
function getCase(book: AutoAcquireThawBook, thawId: string): AutoAcquireThawCase {
  const c = book.cases.get(thawId);
  if (!c) throw new Error(`unknown thaw case ${thawId}`);
  return c;
}

export function planThaw(
  book: AutoAcquireThawBook, input: AutoAcquireThawInput,
  options?: AutoAcquireThawOptions,
): AutoAcquireThawCase {
  assertEnabled(book);
  const o = opts(options);
  assertNoForbidden(input, 'thaw header');
  need(input.thawId, 'thawId'); need(input.idempotencyKey, 'idempotencyKey');
  need(input.freezeRef, 'freezeRef');
  need(input.targetQueueRef, 'targetQueueRef'); need(input.version, 'version');
  need(input.reasonEvidenceRef, 'reasonEvidenceRef');
  need(input.thawConditionRef, 'thawConditionRef');
  needSeat(input.requestedBy, 'requestedBy'); need(input.evidenceRef, 'evidenceRef');
  if (!AUTO_ACQUIRE_THAW_KINDS.includes(input.kind)) {
    throw new Error(`unknown thaw kind ${input.kind}`);
  }
  if (!AUTO_ACQUIRE_THAW_REASONS.includes(input.reason)) {
    throw new Error(`unknown thaw reason ${input.reason}`);
  }
  checkOps(input.frozenOperations, 'frozenOperations');
  checkOps(input.operationsToResume, 'operationsToResume');
  for (const op of input.operationsToResume) {
    if (!input.frozenOperations.includes(op)) {
      throw new Error(`resume operation ${op} was not frozen`);
    }
  }
  if (!input.partial
    && input.operationsToResume.length !== input.frozenOperations.length) {
    throw new Error('full thaw must resume every frozen operation');
  }
  if (input.partial
    && input.operationsToResume.length >= input.frozenOperations.length) {
    throw new Error('partial thaw must leave at least one operation frozen');
  }
  if (input.reason !== 'metric-recovered' && !input.incidentRef) {
    throw new Error(`reason ${input.reason} requires incidentRef`);
  }
  if (input.reason === 'freeze-expired-review' && !input.freezeUntil) {
    throw new Error('freeze-expired-review requires freezeUntil');
  }
  if (!Number.isFinite(input.monitorHours) || input.monitorHours <= 0) {
    throw new Error('bad monitorHours');
  }
  if (input.monitorHours > o.maxMonitorHours) {
    throw new Error('monitorHours exceeds maxMonitorHours');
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
    throw new Error('declaredSourceCount must be positive (empty thaw)');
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
  if (input.minSampleCount !== null
    && (!Number.isInteger(input.minSampleCount) || input.minSampleCount <= 0)) {
    throw new Error('bad minSampleCount');
  }
  const obsStart = parseTime(input.observationStartedAt, 'observationStartedAt');
  const obsEnd = parseTime(input.observationEndedAt, 'observationEndedAt');
  if (obsEnd <= obsStart) throw new Error('observationEndedAt must be after observationStartedAt');
  const plannedAt = parseTime(input.plannedAt, 'plannedAt');
  if (obsEnd > plannedAt) throw new Error('observation must end before plannedAt');
  if (input.freezeUntil) parseTime(input.freezeUntil, 'freezeUntil');
  const windowStart = parseTime(input.windowStart, 'windowStart');
  const windowEnd = parseTime(input.windowEnd, 'windowEnd');
  if (windowEnd <= windowStart) throw new Error('windowEnd must be after windowStart');
  if (windowStart < plannedAt) throw new Error('windowStart before plannedAt');
  if (windowEnd - windowStart > o.maxWindowHours * 3600000) {
    throw new Error('thaw window exceeds cap');
  }
  if (book.cases.has(input.thawId)) {
    throw new Error(`duplicate thawId ${input.thawId}`);
  }
  for (const c of book.cases.values()) {
    if (c.idempotencyKey === input.idempotencyKey) {
      throw new Error(`duplicate idempotencyKey ${input.idempotencyKey}`);
    }
    if (!TERMINAL.includes(c.state) && c.freezeRef === input.freezeRef) {
      throw new Error('another non-terminal thaw for same freeze case');
    }
  }
  const prev = [...book.cases.values()]
    .sort((a, b) => a.sequence - b.sequence).at(-1)?.fingerprint ?? null;
  const created: AutoAcquireThawCase = {
    ...input,
    frozenOperations: [...input.frozenOperations],
    operationsToResume: [...input.operationsToResume],
    sequence: book.nextSequence++, state: 'planned',
    prevFingerprint: prev, fingerprint: fingerprintOf(input, prev),
    resumedOperations: [], verifiedBy: null, verifiedAt: null,
    verifyEvidenceRef: null, blockReasons: [], unrecoveredReasons: [],
    approvedBy: null, approvedAt: null, approvalEvidenceRef: null,
    executedBy: null, thawStartedAt: null, monitorUntil: null,
    completedBy: null, completedAt: null, completeEvidenceRef: null,
    earliestRefreezeAt: null, breachBy: null, breachAt: null,
    breachReason: null, rejectedBy: null, rejectReason: null,
    abortedBy: null, abortReason: null,
  };
  book.cases.set(created.thawId, created);
  return created;
}

export function verifyThaw(
  book: AutoAcquireThawBook, thawId: string,
  input: { verifiedBy: string; at: string; evidenceRef: string },
): AutoAcquireThawCase {
  assertEnabled(book);
  assertNoForbidden(input, 'thaw verify');
  const c = getCase(book, thawId);
  if (c.state !== 'planned') throw new Error(`thaw not planned: ${c.state}`);
  needSeat(input.verifiedBy, 'verifiedBy'); need(input.evidenceRef, 'evidenceRef');
  if (input.verifiedBy === c.requestedBy) {
    throw new Error('verifier must not be requester (no self-verify)');
  }
  const at = parseTime(input.at, 'at');
  if (at < parseTime(c.plannedAt, 'plannedAt')) throw new Error('verify before plannedAt');
  if (at > parseTime(c.windowEnd, 'windowEnd')) throw new Error('verify after windowEnd');
  const reasons: AutoAcquireThawBlock[] = [];
  const bad = unrecovered(c);
  if (c.reason === 'metric-recovered') {
    if (c.maxErrorRate === null || c.deviationBudget === null
      || c.minCoverageRatio === null || c.minSampleCount === null) {
      reasons.push('metric-gate-missing');
    } else if (c.sampleCount < (c.minSampleCount as number)) {
      reasons.push('insufficient-samples');
    } else if (bad.length) {
      reasons.push('not-recovered');
    }
  } else {
    if (!c.incidentRef || !c.reasonEvidenceRef) {
      reasons.push('reason-evidence-missing');
    }
    if (c.reason === 'freeze-expired-review'
      && c.freezeUntil !== null
      && at < parseTime(c.freezeUntil, 'freezeUntil')) {
      reasons.push('freeze-not-expired');
    }
  }
  c.unrecoveredReasons = bad;
  c.verifiedBy = input.verifiedBy; c.verifiedAt = input.at;
  c.verifyEvidenceRef = input.evidenceRef; c.blockReasons = reasons;
  c.state = reasons.length ? 'blocked' : 'verified';
  return c;
}

export function approveThaw(
  book: AutoAcquireThawBook, thawId: string,
  input: { approvedBy: string; at: string; evidenceRef: string },
): AutoAcquireThawCase {
  assertEnabled(book);
  assertNoForbidden(input, 'thaw approve');
  const c = getCase(book, thawId);
  if (c.state !== 'verified') throw new Error(`thaw not verified: ${c.state}`);
  needSeat(input.approvedBy, 'approvedBy'); need(input.evidenceRef, 'evidenceRef');
  if (input.approvedBy !== 'commander') {
    throw new Error('thaw approval only by commander');
  }
  if (input.approvedBy === c.requestedBy) {
    throw new Error('approver must not be requester (no self-approve)');
  }
  if (input.approvedBy === c.verifiedBy) {
    throw new Error('approver must not be verifier');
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

/** 分阶段恢复一批面:顺序写死,ignite 恒最后;全部恢复后进观察期。 */
export function executeThawBatch(
  book: AutoAcquireThawBook, thawId: string,
  input: {
    executedBy: string; at: string; evidenceRef: string;
    operations: AutoAcquireThawOperation[];
  },
  options?: AutoAcquireThawOptions,
): AutoAcquireThawCase {
  assertEnabled(book);
  const o = opts(options);
  assertNoForbidden(input, 'thaw execute');
  const c = getCase(book, thawId);
  if (!['approved', 'thawing'].includes(c.state)) {
    throw new Error(`thaw not approved/thawing: ${c.state}`);
  }
  needSeat(input.executedBy, 'executedBy'); need(input.evidenceRef, 'evidenceRef');
  if (input.executedBy === c.approvedBy) {
    throw new Error('executor must not be approver');
  }
  checkOps(input.operations, 'operations');
  const at = parseTime(input.at, 'at');
  const approvedAt = parseTime(c.approvedAt as string, 'approvedAt');
  if (at < approvedAt) throw new Error('execute before approvedAt');
  if (c.state === 'approved'
    && at - approvedAt > o.approvalValidityHours * 3600000) {
    throw new Error('approval expired; re-verify and re-approve');
  }
  if (at < parseTime(c.windowStart, 'windowStart')) {
    throw new Error('execute before windowStart');
  }
  if (at > parseTime(c.windowEnd, 'windowEnd')) throw new Error('execute after windowEnd');
  if (c.thawStartedAt && at < parseTime(c.thawStartedAt, 'thawStartedAt')) {
    throw new Error('execute before thawStartedAt');
  }
  for (const op of input.operations) {
    if (!c.operationsToResume.includes(op)) {
      throw new Error(`operation ${op} not in resume plan`);
    }
    if (c.resumedOperations.includes(op)) {
      throw new Error(`operation ${op} already resumed`);
    }
  }
  const after = new Set([...c.resumedOperations, ...input.operations]);
  for (const op of input.operations) {
    for (const earlier of AUTO_ACQUIRE_THAW_RESUME_ORDER) {
      if (earlier === op) break;
      if (c.operationsToResume.includes(earlier) && !after.has(earlier)) {
        throw new Error(`resume order violated: ${earlier} must resume before ${op}`);
      }
    }
  }
  if (c.state === 'approved') {
    c.executedBy = input.executedBy; c.thawStartedAt = input.at;
  }
  c.resumedOperations = AUTO_ACQUIRE_THAW_RESUME_ORDER
    .filter((op) => after.has(op));
  if (c.resumedOperations.length === c.operationsToResume.length) {
    c.monitorUntil = new Date(at + c.monitorHours * 3600000).toISOString();
    c.state = 'monitoring';
  } else {
    c.state = 'thawing';
  }
  return c;
}

export function completeThaw(
  book: AutoAcquireThawBook, thawId: string,
  input: {
    completedBy: string; at: string; evidenceRef: string;
    sampleCount: number; errorCount: number; deviationTotal: number;
    unknownRowCount: number; coveredSourceCount: number;
  },
): AutoAcquireThawCase {
  assertEnabled(book);
  assertNoForbidden(input, 'thaw complete');
  const c = getCase(book, thawId);
  if (c.state !== 'monitoring') throw new Error(`thaw not monitoring: ${c.state}`);
  needSeat(input.completedBy, 'completedBy'); need(input.evidenceRef, 'evidenceRef');
  if (input.completedBy === c.requestedBy) {
    throw new Error('completer must not be requester');
  }
  const at = parseTime(input.at, 'at');
  if (at < parseTime(c.monitorUntil as string, 'monitorUntil')) {
    throw new Error('monitor period not elapsed; cannot complete early');
  }
  for (const [k, v] of Object.entries({
    sampleCount: input.sampleCount, errorCount: input.errorCount,
    deviationTotal: input.deviationTotal,
    unknownRowCount: input.unknownRowCount,
    coveredSourceCount: input.coveredSourceCount,
  })) {
    if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${k}`);
  }
  if (c.minSampleCount !== null && input.sampleCount < c.minSampleCount) {
    throw new Error('monitor samples insufficient; cannot complete');
  }
  const bad = unrecovered({
    ...input, declaredSourceCount: c.declaredSourceCount,
    maxErrorRate: c.maxErrorRate, deviationBudget: c.deviationBudget,
    minCoverageRatio: c.minCoverageRatio,
  });
  if (bad.length) {
    throw new Error(`monitor gates still breached: ${bad.join(',')}; record breach instead`);
  }
  c.completedBy = input.completedBy; c.completedAt = input.at;
  c.completeEvidenceRef = input.evidenceRef;
  c.earliestRefreezeAt = new Date(at + c.cooldownHours * 3600000).toISOString();
  c.state = 'completed';
  return c;
}

/** 观察期破线如实登记转 refrozen,不许捂着破线报恢复成功。 */
export function recordThawBreach(
  book: AutoAcquireThawBook, thawId: string,
  input: { recordedBy: string; at: string; reason: string; evidenceRef: string },
): AutoAcquireThawCase {
  assertEnabled(book);
  assertNoForbidden(input, 'thaw breach');
  const c = getCase(book, thawId);
  if (!['thawing', 'monitoring'].includes(c.state)) {
    throw new Error(`thaw breach only during thawing/monitoring: ${c.state}`);
  }
  needSeat(input.recordedBy, 'recordedBy');
  need(input.reason, 'reason'); need(input.evidenceRef, 'evidenceRef');
  const at = parseTime(input.at, 'at');
  if (c.thawStartedAt && at < parseTime(c.thawStartedAt, 'thawStartedAt')) {
    throw new Error('breach before thawStartedAt');
  }
  c.breachBy = input.recordedBy; c.breachAt = input.at;
  c.breachReason = input.reason; c.state = 'refrozen';
  return c;
}

export function rejectThaw(
  book: AutoAcquireThawBook, thawId: string,
  input: { rejectedBy: string; at: string; reason: string; evidenceRef: string },
): AutoAcquireThawCase {
  assertEnabled(book);
  assertNoForbidden(input, 'thaw reject');
  const c = getCase(book, thawId);
  if (!['planned', 'verified', 'blocked'].includes(c.state)) {
    throw new Error(`thaw cannot reject from ${c.state}`);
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

export function abortThaw(
  book: AutoAcquireThawBook, thawId: string,
  input: { abortedBy: string; at: string; reason: string; evidenceRef: string },
): AutoAcquireThawCase {
  assertEnabled(book);
  assertNoForbidden(input, 'thaw abort');
  const c = getCase(book, thawId);
  if (['thawing', 'monitoring'].includes(c.state)) {
    throw new Error('thaw in progress cannot abort; record breach or complete');
  }
  if (TERMINAL.includes(c.state)) {
    throw new Error(`thaw already terminal: ${c.state}`);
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

export function summarizeAutoAcquireThaw(
  book: AutoAcquireThawBook, now: string,
  expectedTargetQueues?: string[] | null,
  options?: AutoAcquireThawOptions,
): AutoAcquireThawSummary {
  const o = opts(options);
  const nowMs = parseTime(now, 'now');
  const cases = [...book.cases.values()].sort((a, b) => a.sequence - b.sequence);
  const states: AutoAcquireThawState[] = [
    'planned', 'verified', 'approved', 'thawing', 'monitoring',
    'completed', 'blocked', 'refrozen', 'rejected', 'aborted',
  ];
  const byState = Object.fromEntries(states.map((s) => [s, 0])) as
    Record<AutoAcquireThawState, number>;
  const byKind = Object.fromEntries(
    AUTO_ACQUIRE_THAW_KINDS.map((k) => [k, 0]),
  ) as Record<AutoAcquireThawKind, number>;
  const byReason = Object.fromEntries(
    AUTO_ACQUIRE_THAW_REASONS.map((r) => [r, 0]),
  ) as Record<AutoAcquireThawReason, number>;
  const stillFrozenOperations = Object.fromEntries(
    AUTO_ACQUIRE_THAW_OPERATIONS.map((op) => [op, 0]),
  ) as Record<AutoAcquireThawOperation, number>;
  for (const c of cases) {
    byState[c.state]++; byKind[c.kind]++; byReason[c.reason]++;
    for (const op of c.frozenOperations) {
      if (!c.resumedOperations.includes(op)) stillFrozenOperations[op]++;
    }
  }
  const ids = (pred: (c: AutoAcquireThawCase) => boolean) =>
    cases.filter(pred).map((c) => c.thawId);
  const pendingVerification = ids((c) => c.state === 'planned');
  const pendingApproval = ids((c) => c.state === 'verified');
  const pendingExecution = ids((c) => c.state === 'approved');
  const thawing = ids((c) => c.state === 'thawing');
  const monitoring = ids((c) => c.state === 'monitoring');
  const monitorElapsedNotCompleted = ids((c) => c.state === 'monitoring'
    && c.monitorUntil !== null
    && nowMs >= parseTime(c.monitorUntil, 'monitorUntil'));
  const blocked = ids((c) => c.state === 'blocked');
  const refrozen = ids((c) => c.state === 'refrozen');
  const partialCompleted = ids((c) => c.state === 'completed' && c.partial);
  const coolingDown = ids((c) => c.state === 'completed'
    && c.earliestRefreezeAt !== null
    && nowMs < parseTime(c.earliestRefreezeAt, 'earliestRefreezeAt'));
  const windowExpired = ids((c) => !TERMINAL.includes(c.state)
    && !['thawing', 'monitoring'].includes(c.state)
    && nowMs > parseTime(c.windowEnd, 'windowEnd'));
  const stalePlanned = ids((c) => c.state === 'planned'
    && nowMs - parseTime(c.plannedAt, 'plannedAt') > o.maxPlannedHours * 3600000);
  const missingMetricGates = ids((c) => c.reason === 'metric-recovered'
    && (c.maxErrorRate === null || c.deviationBudget === null
      || c.minCoverageRatio === null || c.minSampleCount === null));
  const tampered = ids((c) => fingerprintOf(c, c.prevFingerprint) !== c.fingerprint);
  let uncovered: string[] = [];
  let coverageRate: number | null = null;
  if (expectedTargetQueues && expectedTargetQueues.length) {
    const covered = new Set(cases
      .filter((c) => c.state === 'completed' && !c.partial)
      .map((c) => c.targetQueueRef));
    uncovered = expectedTargetQueues.filter((q) => !covered.has(q));
    coverageRate = (expectedTargetQueues.length - uncovered.length)
      / expectedTargetQueues.length;
  }
  const passed = book.enabled && cases.length > 0
    && byState.completed > 0
    && pendingVerification.length === 0 && pendingApproval.length === 0
    && pendingExecution.length === 0 && thawing.length === 0
    && monitoring.length === 0 && blocked.length === 0
    && refrozen.length === 0 && windowExpired.length === 0
    && stalePlanned.length === 0 && tampered.length === 0
    && uncovered.length === 0;
  return {
    totalCases: cases.length, byState, byKind, byReason,
    pendingVerification, pendingApproval, pendingExecution,
    thawing, monitoring, monitorElapsedNotCompleted, blocked, refrozen,
    partialCompleted, stillFrozenOperations, coolingDown, windowExpired,
    stalePlanned, missingMetricGates, tampered, uncovered, coverageRate,
    passed, delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertAutoAcquireThawPassed(
  book: AutoAcquireThawBook, now: string,
  expectedTargetQueues?: string[] | null,
  options?: AutoAcquireThawOptions,
): AutoAcquireThawSummary {
  const s = summarizeAutoAcquireThaw(book, now, expectedTargetQueues, options);
  if (!s.passed) {
    throw new Error(`auto-acquire thaw not passed: pendingVerify=${s.pendingVerification.length}`
      + ` pendingApprove=${s.pendingApproval.length} pendingExecute=${s.pendingExecution.length}`
      + ` thawing=${s.thawing.length} monitoring=${s.monitoring.length}`
      + ` blocked=${s.blocked.length} refrozen=${s.refrozen.length}`
      + ` tampered=${s.tampered.length} uncovered=${s.uncovered.length}`
      + ` total=${s.totalCases}`);
  }
  return s;
}
