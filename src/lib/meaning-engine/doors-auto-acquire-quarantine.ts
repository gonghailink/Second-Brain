// 数据源自动化获取隔离口径 · 新功能片 (liudi-new-s5w175-1225)
//
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收)
//
// 与偏差台账/死信/源退役/熔断片的分工:偏差管必修项销没销,死信管发出失败,
// 退役管源下线,熔断管抓取节流;本片管可疑对象隔离本身——源/轮次/批次/
// 记录/目录卡一旦命中毒数据、许可违规、注入嫌疑等信号,先隔离拦在入仓、
// 目录卡、送判之前,查清才许放行,绝不让可疑数据混进湖里再捞:
// - 理由只认登记六类(poison-payload/schema-drift/license-violation/
//   checksum-mismatch/injection-suspect/official-mismatch),类外抛不自创;
//   严重度四档(low/medium/high/critical),对象五类
//   (source/run/batch/record/catalog-card)。
// - 入隔离须证据:信号证据指针+载荷指纹(64 位 sha256 形)+信号计数必填;
//   声称自动隔离(auto)须信号计数达到可配阈值,未达阈值冒充自动抛,
//   人工隔离(manual)不受阈值限但须隔离人留痕。同对象已有未终结隔离时
//   重复隔离抛(先处置旧案),不叠案刷数。
// - 隔离期间下游恒挡:checkQuarantine 对未终结隔离对象恒判 blocked 并
//   点名案号/理由/严重度;放行/处置终结后才不挡。隔离≠已修复≠已删除。
// - 放行须复核:复核人不得是隔离人(自隔自放不采信),须复核证据+核验
//   清单全过(清单非空、逐项 passed,任一未过逐项点名恒挡);high/
//   critical 放行另须指挥官批准证据;critical 还须满足可配最短隔离
//   时长,未满时长急放恒挡。无复核不放行,不拿时间到当查清。
// - 到期不自动放行:复核期限(可配)过期只点名 reviewOverdue 并判
//   passed=false,对象继续隔离;临期逐项点名 reviewDueSoon。
// - 处置与法律保留:purge(清除)只许指挥官带理由+证据,法律保留
//   (legalHold)对象恒禁 purge;retain(长期保留)须理由+证据+下次复核
//   时刻,保留不是放行、对象继续挡下游。终态(released/purged)不可
//   再放再处置;released 后同对象再命中可新开隔离案,episode 逐次递增
//   留痕,不复用旧案号。
// - 升级留痕:escalate 须理由+证据,严重度只许上调不许下调(下调走
//   复核放行另账),升级后 high/critical 放行门照新档执行。
// - 证据必填、时刻不倒退(复核/放行/处置早于隔离时刻抛);覆盖对账
//   分母未注入/为零恒 null 不垫数,未登记者逐项点名;空账恒不通过。
// - 默认关 fail-closed:enabled 默认 false,关着隔离/复核/放行/处置/
//   升级直接抛,汇总只读出数但 passed 恒 false,check 恒判 blocked
//   (关着不放行任何对象)。
//   本片纯内存口径模型,不真跑、不真抓、不真删、不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。
//   220/221/222 为指挥官报数,本席未独立核验,不进隔离判定。

export type AutoAcquireQuarantineReason =
  | 'poison-payload'
  | 'schema-drift'
  | 'license-violation'
  | 'checksum-mismatch'
  | 'injection-suspect'
  | 'official-mismatch';

export type AutoAcquireQuarantineSeverity = 'low' | 'medium' | 'high' | 'critical';

export type AutoAcquireQuarantineSubjectKind =
  | 'source' | 'run' | 'batch' | 'record' | 'catalog-card';

export type AutoAcquireQuarantineState =
  | 'quarantined' | 'under-review' | 'retained' | 'released' | 'purged';

export type AutoAcquireQuarantineTrigger = 'auto' | 'manual';

const REASONS: AutoAcquireQuarantineReason[] = [
  'poison-payload', 'schema-drift', 'license-violation',
  'checksum-mismatch', 'injection-suspect', 'official-mismatch',
];
const SEVERITIES: AutoAcquireQuarantineSeverity[] = ['low', 'medium', 'high', 'critical'];
const SUBJECT_KINDS: AutoAcquireQuarantineSubjectKind[] = [
  'source', 'run', 'batch', 'record', 'catalog-card',
];
const OPEN_STATES: AutoAcquireQuarantineState[] = ['quarantined', 'under-review', 'retained'];

export interface AutoAcquireQuarantineCase {
  caseId: string;
  subjectKind: AutoAcquireQuarantineSubjectKind;
  subjectId: string;
  reason: AutoAcquireQuarantineReason;
  severity: AutoAcquireQuarantineSeverity;
  trigger: AutoAcquireQuarantineTrigger;
  signalCount: number;
  /** 载荷指纹:64 位小写 sha256 形。 */
  payloadFingerprint: string;
  state: AutoAcquireQuarantineState;
  /** 同对象第几次被隔离(只进不退,留痕)。 */
  episode: number;
  quarantinedBy: string;
  quarantinedAt: string;
  evidenceRef: string;
  reviewDueAt: string;
  legalHold: boolean;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewEvidenceRef: string | null;
  closedAt: string | null;
  closedBy: string | null;
  closeReason: string | null;
  closeEvidenceRef: string | null;
  nextReviewAt: string | null;
  escalations: { from: AutoAcquireQuarantineSeverity; to: AutoAcquireQuarantineSeverity; by: string; at: string; evidenceRef: string }[];
}

export interface AutoAcquireQuarantineBook {
  enabled: boolean;
  cases: Map<string, AutoAcquireQuarantineCase>;
  /** 每对象已开隔离案次数(episode 序号,只进不退)。 */
  episodesBySubject: Map<string, number>;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireQuarantineOptions {
  /** 自动隔离信号阈值(可配,默认 3 只是口径起点)。 */
  autoSignalThreshold?: number;
  /** 复核期限小时(可配,默认 72)。 */
  reviewDueHours?: number;
  /** critical 最短隔离小时(可配,默认 24)。 */
  criticalMinHoldHours?: number;
  /** 复核临期窗小时(可配,默认 12)。 */
  reviewDueSoonHours?: number;
}

export interface AutoAcquireQuarantineSummary {
  totalCases: number;
  byState: Record<AutoAcquireQuarantineState, number>;
  bySeverity: Record<AutoAcquireQuarantineSeverity, number>;
  open: { caseId: string; subjectKind: string; subjectId: string; reason: string; severity: string; reviewDueAt: string }[];
  /** 复核过期逐项点名(过期不自动放行,passed 恒 false)。 */
  reviewOverdue: { caseId: string; subjectId: string; severity: string; reviewDueAt: string }[];
  reviewDueSoon: { caseId: string; subjectId: string; severity: string; reviewDueAt: string }[];
  uncovered: string[];
  coverageRate: number | null;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DEFAULTS = {
  autoSignalThreshold: 3,
  reviewDueHours: 72,
  criticalMinHoldHours: 24,
  reviewDueSoonHours: 12,
};

function opts(o?: AutoAcquireQuarantineOptions) {
  const merged = { ...DEFAULTS, ...(o ?? {}) };
  for (const [k, v] of Object.entries(merged)) {
    if (!Number.isFinite(v) || v <= 0) throw new Error(`bad quarantine option ${k}`);
  }
  return merged;
}

function requireEnabled(book: AutoAcquireQuarantineBook) {
  if (!book.enabled) throw new Error('auto-acquire quarantine book disabled (default off)');
}

function parseTime(iso: string, field: string): number {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) throw new Error(`bad time ${field}: ${iso}`);
  return t;
}

function requireText(v: string, field: string) {
  if (!v || !v.trim()) throw new Error(`missing ${field}`);
}

function subjectKey(kind: string, id: string) {
  return `${kind}:${id}`;
}

export function createAutoAcquireQuarantineBook(enabled = false): AutoAcquireQuarantineBook {
  return {
    enabled,
    cases: new Map(),
    episodesBySubject: new Map(),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function quarantineSubject(
  book: AutoAcquireQuarantineBook,
  input: {
    caseId: string;
    subjectKind: AutoAcquireQuarantineSubjectKind;
    subjectId: string;
    reason: AutoAcquireQuarantineReason;
    severity: AutoAcquireQuarantineSeverity;
    trigger: AutoAcquireQuarantineTrigger;
    signalCount: number;
    payloadFingerprint: string;
    quarantinedBy: string;
    quarantinedAt: string;
    evidenceRef: string;
    legalHold?: boolean;
  },
  options?: AutoAcquireQuarantineOptions,
): AutoAcquireQuarantineCase {
  requireEnabled(book);
  const o = opts(options);
  requireText(input.caseId, 'caseId');
  requireText(input.subjectId, 'subjectId');
  requireText(input.quarantinedBy, 'quarantinedBy');
  requireText(input.evidenceRef, 'evidenceRef');
  if (!SUBJECT_KINDS.includes(input.subjectKind)) {
    throw new Error(`unknown subjectKind ${input.subjectKind}`);
  }
  if (!REASONS.includes(input.reason)) throw new Error(`unknown quarantine reason ${input.reason}`);
  if (!SEVERITIES.includes(input.severity)) throw new Error(`unknown severity ${input.severity}`);
  if (input.trigger !== 'auto' && input.trigger !== 'manual') {
    throw new Error(`unknown trigger ${input.trigger}`);
  }
  if (!/^[0-9a-f]{64}$/.test(input.payloadFingerprint)) {
    throw new Error('payloadFingerprint must be 64-char lowercase sha256 hex');
  }
  if (!Number.isInteger(input.signalCount) || input.signalCount <= 0) {
    throw new Error(`bad signalCount ${input.signalCount}`);
  }
  if (input.trigger === 'auto' && input.signalCount < o.autoSignalThreshold) {
    throw new Error(
      `auto quarantine needs signalCount >= ${o.autoSignalThreshold}, got ${input.signalCount}`,
    );
  }
  if (book.cases.has(input.caseId)) throw new Error(`duplicate caseId ${input.caseId}`);
  const quarantinedMs = parseTime(input.quarantinedAt, 'quarantinedAt');
  for (const c of book.cases.values()) {
    if (c.subjectKind === input.subjectKind && c.subjectId === input.subjectId
      && OPEN_STATES.includes(c.state)) {
      throw new Error(
        `subject ${input.subjectKind}:${input.subjectId} already quarantined in case ${c.caseId}`,
      );
    }
  }
  const key = subjectKey(input.subjectKind, input.subjectId);
  const episode = (book.episodesBySubject.get(key) ?? 0) + 1;
  book.episodesBySubject.set(key, episode);
  const c: AutoAcquireQuarantineCase = {
    caseId: input.caseId,
    subjectKind: input.subjectKind,
    subjectId: input.subjectId,
    reason: input.reason,
    severity: input.severity,
    trigger: input.trigger,
    signalCount: input.signalCount,
    payloadFingerprint: input.payloadFingerprint,
    state: 'quarantined',
    episode,
    quarantinedBy: input.quarantinedBy,
    quarantinedAt: input.quarantinedAt,
    evidenceRef: input.evidenceRef,
    reviewDueAt: new Date(quarantinedMs + o.reviewDueHours * 3_600_000).toISOString(),
    legalHold: input.legalHold ?? false,
    reviewedBy: null,
    reviewedAt: null,
    reviewEvidenceRef: null,
    closedAt: null,
    closedBy: null,
    closeReason: null,
    closeEvidenceRef: null,
    nextReviewAt: null,
    escalations: [],
  };
  book.cases.set(c.caseId, c);
  return c;
}

function getOpenCase(
  book: AutoAcquireQuarantineBook, caseId: string, atIso: string,
): { c: AutoAcquireQuarantineCase; atMs: number } {
  const c = book.cases.get(caseId);
  if (!c) throw new Error(`unknown quarantine case ${caseId}`);
  const atMs = parseTime(atIso, 'at');
  if (atMs < Date.parse(c.quarantinedAt)) throw new Error('operation time before quarantinedAt');
  if (!OPEN_STATES.includes(c.state)) {
    throw new Error(`quarantine case ${caseId} is ${c.state}, already closed`);
  }
  return { c, atMs };
}

export function startQuarantineReview(
  book: AutoAcquireQuarantineBook,
  caseId: string, reviewer: string, startedAt: string, evidenceRef: string,
): AutoAcquireQuarantineCase {
  requireEnabled(book);
  requireText(reviewer, 'reviewer');
  requireText(evidenceRef, 'evidenceRef');
  const { c } = getOpenCase(book, caseId, startedAt);
  if (reviewer === c.quarantinedBy) {
    throw new Error(`reviewer ${reviewer} quarantined this case; self-review not accepted`);
  }
  c.state = 'under-review';
  c.reviewedBy = reviewer;
  c.reviewedAt = startedAt;
  c.reviewEvidenceRef = evidenceRef;
  return c;
}

export function releaseQuarantine(
  book: AutoAcquireQuarantineBook,
  caseId: string,
  input: {
    releasedBy: string;
    releasedAt: string;
    evidenceRef: string;
    checks: { name: string; passed: boolean }[];
    commanderApprovalRef?: string;
  },
  options?: AutoAcquireQuarantineOptions,
): AutoAcquireQuarantineCase {
  requireEnabled(book);
  const o = opts(options);
  requireText(input.releasedBy, 'releasedBy');
  requireText(input.evidenceRef, 'evidenceRef');
  const { c, atMs } = getOpenCase(book, caseId, input.releasedAt);
  if (input.releasedBy === c.quarantinedBy) {
    throw new Error(`releaser ${input.releasedBy} quarantined this case; self-release not accepted`);
  }
  if (!input.checks || input.checks.length === 0) {
    throw new Error('release checks must be non-empty');
  }
  const failed = input.checks.filter((ch) => !ch.passed).map((ch) => ch.name);
  if (failed.length > 0) {
    throw new Error(`release checks not all passed: ${failed.join(',')}`);
  }
  if ((c.severity === 'high' || c.severity === 'critical')
    && !(input.commanderApprovalRef && input.commanderApprovalRef.trim())) {
    throw new Error(`${c.severity} quarantine release needs commander approval evidence`);
  }
  if (c.severity === 'critical'
    && atMs - Date.parse(c.quarantinedAt) < o.criticalMinHoldHours * 3_600_000) {
    throw new Error(
      `critical quarantine min hold ${o.criticalMinHoldHours}h not met for case ${caseId}`,
    );
  }
  c.state = 'released';
  c.closedAt = input.releasedAt;
  c.closedBy = input.releasedBy;
  c.closeEvidenceRef = input.evidenceRef;
  return c;
}

export function retainQuarantine(
  book: AutoAcquireQuarantineBook,
  caseId: string, retainedBy: string, reason: string,
  retainedAt: string, evidenceRef: string, nextReviewAt: string,
): AutoAcquireQuarantineCase {
  requireEnabled(book);
  requireText(reason, 'reason');
  requireText(evidenceRef, 'evidenceRef');
  const { c, atMs } = getOpenCase(book, caseId, retainedAt);
  const nextMs = parseTime(nextReviewAt, 'nextReviewAt');
  if (nextMs <= atMs) throw new Error('nextReviewAt must be after retainedAt');
  c.state = 'retained';
  c.reviewDueAt = nextReviewAt;
  c.nextReviewAt = nextReviewAt;
  c.closeReason = reason;
  c.reviewedBy = retainedBy;
  c.reviewedAt = retainedAt;
  c.reviewEvidenceRef = evidenceRef;
  return c;
}

export function purgeQuarantine(
  book: AutoAcquireQuarantineBook,
  caseId: string, purgedBy: string, reason: string,
  purgedAt: string, evidenceRef: string,
): AutoAcquireQuarantineCase {
  requireEnabled(book);
  requireText(reason, 'reason');
  requireText(evidenceRef, 'evidenceRef');
  if (purgedBy !== 'commander') throw new Error('only commander may purge a quarantined subject');
  const { c } = getOpenCase(book, caseId, purgedAt);
  if (c.legalHold) throw new Error(`quarantine case ${caseId} under legal hold; purge forbidden`);
  c.state = 'purged';
  c.closedAt = purgedAt;
  c.closedBy = purgedBy;
  c.closeReason = reason;
  c.closeEvidenceRef = evidenceRef;
  return c;
}

export function escalateQuarantine(
  book: AutoAcquireQuarantineBook,
  caseId: string, toSeverity: AutoAcquireQuarantineSeverity,
  escalatedBy: string, escalatedAt: string, evidenceRef: string,
): AutoAcquireQuarantineCase {
  requireEnabled(book);
  requireText(evidenceRef, 'evidenceRef');
  if (!SEVERITIES.includes(toSeverity)) throw new Error(`unknown severity ${toSeverity}`);
  const { c } = getOpenCase(book, caseId, escalatedAt);
  if (SEVERITIES.indexOf(toSeverity) <= SEVERITIES.indexOf(c.severity)) {
    throw new Error(`severity only escalates upward: ${c.severity} -> ${toSeverity} not allowed`);
  }
  c.escalations.push({
    from: c.severity, to: toSeverity, by: escalatedBy, at: escalatedAt, evidenceRef,
  });
  c.severity = toSeverity;
  return c;
}

/** 只读判读:此刻该对象是否被隔离挡下游;关着恒挡不放行。 */
export function checkQuarantine(
  book: AutoAcquireQuarantineBook,
  subjectKind: AutoAcquireQuarantineSubjectKind, subjectId: string,
): {
  blocked: boolean;
  caseId: string | null;
  reason: string | null;
  severity: string | null;
  state: string | null;
} {
  for (const c of book.cases.values()) {
    if (c.subjectKind === subjectKind && c.subjectId === subjectId
      && OPEN_STATES.includes(c.state)) {
      return {
        blocked: true, caseId: c.caseId, reason: c.reason,
        severity: c.severity, state: c.state,
      };
    }
  }
  if (!book.enabled) {
    return { blocked: true, caseId: null, reason: 'book-disabled', severity: null, state: null };
  }
  return { blocked: false, caseId: null, reason: null, severity: null, state: null };
}

export function summarizeQuarantine(
  book: AutoAcquireQuarantineBook, nowIso: string,
  expectedSubjects?: string[], options?: AutoAcquireQuarantineOptions,
): AutoAcquireQuarantineSummary {
  const o = opts(options);
  const nowMs = parseTime(nowIso, 'now');
  const byState: Record<AutoAcquireQuarantineState, number> = {
    quarantined: 0, 'under-review': 0, retained: 0, released: 0, purged: 0,
  };
  const bySeverity: Record<AutoAcquireQuarantineSeverity, number> = {
    low: 0, medium: 0, high: 0, critical: 0,
  };
  const open: AutoAcquireQuarantineSummary['open'] = [];
  const reviewOverdue: AutoAcquireQuarantineSummary['reviewOverdue'] = [];
  const reviewDueSoon: AutoAcquireQuarantineSummary['reviewDueSoon'] = [];
  const seenSubjects = new Set<string>();
  for (const c of book.cases.values()) {
    byState[c.state] += 1;
    bySeverity[c.severity] += 1;
    seenSubjects.add(subjectKey(c.subjectKind, c.subjectId));
    if (OPEN_STATES.includes(c.state)) {
      open.push({
        caseId: c.caseId, subjectKind: c.subjectKind, subjectId: c.subjectId,
        reason: c.reason, severity: c.severity, reviewDueAt: c.reviewDueAt,
      });
      const dueMs = Date.parse(c.reviewDueAt);
      const row = {
        caseId: c.caseId, subjectId: c.subjectId,
        severity: c.severity, reviewDueAt: c.reviewDueAt,
      };
      if (dueMs <= nowMs) reviewOverdue.push(row);
      else if (dueMs - nowMs <= o.reviewDueSoonHours * 3_600_000) reviewDueSoon.push(row);
    }
  }
  const expected = expectedSubjects ?? [];
  const uncovered = expected.filter((s) => !seenSubjects.has(s));
  const coverageRate = expected.length === 0
    ? null
    : (expected.length - uncovered.length) / expected.length;
  const passed = book.enabled
    && book.cases.size > 0
    && reviewOverdue.length === 0
    && uncovered.length === 0;
  return {
    totalCases: book.cases.size,
    byState,
    bySeverity,
    open,
    reviewOverdue,
    reviewDueSoon,
    uncovered,
    coverageRate,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertQuarantinePassed(
  book: AutoAcquireQuarantineBook, nowIso: string,
  expectedSubjects?: string[], options?: AutoAcquireQuarantineOptions,
): AutoAcquireQuarantineSummary {
  const s = summarizeQuarantine(book, nowIso, expectedSubjects, options);
  if (!s.passed) {
    throw new Error(
      `quarantine book not passed: total=${s.totalCases} `
      + `reviewOverdue=${s.reviewOverdue.map((r) => r.caseId).join(',')} `
      + `uncovered=${s.uncovered.join(',')}`,
    );
  }
  return s;
}
