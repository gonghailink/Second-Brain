// 数据源自动化获取复原口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收 · liudi-new-s5w191-1225)
//
// 与恢复片(restore)/续跑片(resume)/解冻片(thaw)/回滚片(rollback)的分工:
// 恢复管拿已核验快照把队列逐步恢复回来;续跑管长跑断了从哪续;解冻管冻结面
// 分面恢复;回滚管退回基线。本片管灾难复原本身——事故宣告后凭什么判定能
// 复原、数据损失多少、按什么顺序把服务复原、复原后观察多久才算真复原。
// 宣告了≠评估了≠批准了≠复原了≠观察通过了≠闭环:
// - 事故先宣告后复原:detectedAt≤declaredAt≤plannedAt 时序只进不退,
//   lastGoodAt(最后完好时点)不得晚于 detectedAt;没宣告的事故不许
//   悄悄复原,宣告太迟(超可配上限)汇总逐件点名 lateDeclaration。
// - RTO/RPO 目标先行注入:恢复时间目标与数据损失目标未注入恒 null
//   不垫判定,评估判 blocked 点名 targets-missing;实际 RPO
//   (detectedAt-lastGoodAt)超目标判 rpo-exceeded 恒挡,除非指挥官
//   带证据豁免——数据丢了多少不许事后改口径。实际 RTO 在完成时逐数
//   对版,超目标完成如实点名 rtoExceeded 不冒充达标。
// - 备份先核验后复原:data-loss/corruption 类须备份引用+备份核验
//   证据双齐才许评估通过,没核验的备份不许拿来复原;security 类
//   另须凭证轮换证据引用(只记引用,凭证值永不进账)。
// - 评估独立、批准指挥官:评估人不得是申请人,批准只许指挥官且不得
//   是申请人/评估人,执行人不得是批准人;批准有效期可配(默认 24
//   小时),过期恒挡须重新评估批准;复原窗有界(默认 72 小时)。
// - 分阶段复原顺序写死:assess→isolate→restore-data→rebuild-index→
//   verify→resume-fetch→ignite,先隔离止血、再恢复数据、重建索引、
//   核验看得见、恢复抓取,点火恒最后;跳序/重复/计划外阶段恒抛。
//   部分复原明标 partial,未复原阶段逐项留账,不计全覆盖。
// - 数据损失逐数对账:完成须报 recoveredSourceCount/lostSourceCount,
//   两数和须等于声明源数,丢了多少逐件留账不许含糊;目录卡恢复数
//   不得超声明数,unknown 行不为零恒挡,断连源不计覆盖、须确认
//   证据才许带断开完成。
// - 复原后观察期:全部计划阶段完成后进入 monitoring,观察时长先行
//   登记,期满+观察证据+四门复查(错误率/偏差/unknown/覆盖,门
//   未注入恒 null 不垫)全过才 completed;观察期破线如实登记转
//   failed 终态点名,不捂报复原成功。
// - 防双复原:案号/幂等键全账唯一;同一事故+同一队列同时只许一笔
//   未终态案。凭证/令牌/密钥字段出现直接抛。
// - 覆盖不垫数:应复原目标队列清单调用方注入,无 completed 案的
//   队列逐项点名 uncovered,分母未注入/为空覆盖率恒 null;空账
//   恒不通过。partial 完成不计全覆盖。
// - 指纹链:计划时对表头算指纹并链上一笔(FNV-1a 轻哈希,明标不
//   冒充密码学签名),改声明不改指纹汇总点名 tampered 恒挡 passed。
// - 默认关 fail-closed:enabled 默认 false,关着计划/评估/批准/执行/
//   完成/破线登记/驳回/中止直接抛,汇总只读但 passed 恒 false。
//   本片纯内存口径模型,不真复原、不真跑、不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。
//   220/221/222 为指挥官报数,本席未独立核验,不进复原判定。

export const AUTO_ACQUIRE_RECOVERY_KINDS = [
  'parser', 'gate-shape', 'schedule', 'legal-gate', 'pipeline',
] as const;
export type AutoAcquireRecoveryKind =
  (typeof AUTO_ACQUIRE_RECOVERY_KINDS)[number];

export const AUTO_ACQUIRE_RECOVERY_DISASTERS = [
  'data-loss', 'corruption', 'outage', 'security',
  'upstream-failure', 'operator-error',
] as const;
export type AutoAcquireRecoveryDisaster =
  (typeof AUTO_ACQUIRE_RECOVERY_DISASTERS)[number];

export const AUTO_ACQUIRE_RECOVERY_SEVERITIES = [
  'critical', 'high', 'medium', 'low',
] as const;
export type AutoAcquireRecoverySeverity =
  (typeof AUTO_ACQUIRE_RECOVERY_SEVERITIES)[number];

export const AUTO_ACQUIRE_RECOVERY_PHASES = [
  'assess', 'isolate', 'restore-data', 'rebuild-index',
  'verify', 'resume-fetch', 'ignite',
] as const;
export type AutoAcquireRecoveryPhase =
  (typeof AUTO_ACQUIRE_RECOVERY_PHASES)[number];

/** 复原顺序:先隔离止血,再恢复数据核验,点火恒最后。 */
export const AUTO_ACQUIRE_RECOVERY_ORDER: AutoAcquireRecoveryPhase[] = [
  'assess', 'isolate', 'restore-data', 'rebuild-index',
  'verify', 'resume-fetch', 'ignite',
];

export const AUTO_ACQUIRE_RECOVERY_BLOCKS = [
  'targets-missing', 'rpo-exceeded', 'backup-unverified',
  'rotation-evidence-missing', 'impact-unassessed',
] as const;
export type AutoAcquireRecoveryBlock =
  (typeof AUTO_ACQUIRE_RECOVERY_BLOCKS)[number];

export type AutoAcquireRecoveryState =
  | 'planned' | 'assessed' | 'approved' | 'recovering' | 'monitoring'
  | 'completed' | 'blocked' | 'failed' | 'rejected' | 'aborted';

const TERMINAL: AutoAcquireRecoveryState[] = [
  'completed', 'failed', 'rejected', 'aborted',
];
const SEATS = ['commander', 'liudi', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6'];

export interface AutoAcquireRecoveryInput {
  recoveryId: string;
  idempotencyKey: string;
  incidentRef: string;
  kind: AutoAcquireRecoveryKind;
  targetQueueRef: string;
  version: string;
  disaster: AutoAcquireRecoveryDisaster;
  severity: AutoAcquireRecoverySeverity;
  detectedAt: string;
  declaredAt: string;
  lastGoodAt: string;
  /** RTO/RPO 目标调用方注入;未注入恒 null 不垫判定。 */
  rtoTargetMinutes: number | null;
  rpoTargetMinutes: number | null;
  backupRef: string | null;
  backupVerifiedEvidenceRef: string | null;
  /** security 类必填:凭证轮换证据引用(只记引用不记值)。 */
  rotationEvidenceRef: string | null;
  impactEvidenceRef: string;
  phasesToRecover: AutoAcquireRecoveryPhase[];
  partial: boolean;
  declaredSourceCount: number;
  declaredCatalogCardCount: number;
  disconnectedSourceCount: number;
  monitorHours: number;
  cooldownHours: number;
  requestedBy: string;
  plannedAt: string;
  windowStart: string;
  windowEnd: string;
  evidenceRef: string;
}

export interface AutoAcquireRecoveryCase extends AutoAcquireRecoveryInput {
  sequence: number;
  state: AutoAcquireRecoveryState;
  prevFingerprint: string | null;
  fingerprint: string;
  actualRpoMinutes: number;
  blockReasons: AutoAcquireRecoveryBlock[];
  assessedBy: string | null;
  assessedAt: string | null;
  assessmentEvidenceRef: string | null;
  rpoWaivedBy: string | null;
  rpoWaiverEvidenceRef: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  approvalEvidenceRef: string | null;
  recoveredPhases: AutoAcquireRecoveryPhase[];
  executedBy: string[];
  monitoringStartedAt: string | null;
  completedAt: string | null;
  actualRtoMinutes: number | null;
  recoveredSourceCount: number | null;
  lostSourceCount: number | null;
  earliestReincidentAt: string | null;
  breachReason: string | null;
  rejectedBy: string | null;
  rejectReason: string | null;
  abortedBy: string | null;
  abortReason: string | null;
}

export interface AutoAcquireRecoveryBook {
  enabled: boolean;
  cases: Map<string, AutoAcquireRecoveryCase>;
  nextSequence: number;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireRecoverySummary {
  total: number;
  byState: Record<string, number>;
  blocked: string[];
  blockReasons: Record<string, AutoAcquireRecoveryBlock[]>;
  lateDeclaration: string[];
  rtoExceeded: string[];
  dataLoss: Record<string, number>;
  stillUnrecoveredPhases: Record<string, AutoAcquireRecoveryPhase[]>;
  monitoring: string[];
  coolingDown: string[];
  stalePlanned: string[];
  windowExpired: string[];
  tampered: string[];
  uncovered: string[];
  coverageRatio: number | null;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireRecoveryOptions {
  maxWindowHours?: number;
  approvalValidityHours?: number;
  maxPlannedHours?: number;
  maxMonitorHours?: number;
  maxDeclarationDelayMinutes?: number;
}

const DEFAULTS = {
  maxWindowHours: 72, approvalValidityHours: 24,
  maxPlannedHours: 48, maxMonitorHours: 336,
  maxDeclarationDelayMinutes: 120,
};
const FORBIDDEN_KEYS = [
  'credential', 'apiKey', 'token', 'secret', 'password', 'privateKey',
];

function opts(o?: AutoAcquireRecoveryOptions) {
  const merged = { ...DEFAULTS, ...(o ?? {}) };
  for (const [k, v] of Object.entries(merged)) {
    if (!Number.isFinite(v) || v <= 0) {
      throw new Error(`bad recovery option ${k}`);
    }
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
    if (FORBIDDEN_KEYS.includes(k)) {
      throw new Error(`forbidden field ${k} in ${where}`);
    }
  }
}
function checkPhases(
  phases: AutoAcquireRecoveryPhase[], field: string,
): void {
  if (!Array.isArray(phases) || phases.length === 0) {
    throw new Error(`${field} must list at least one phase`);
  }
  const seen = new Set<string>();
  for (const p of phases) {
    if (!AUTO_ACQUIRE_RECOVERY_PHASES.includes(p)) {
      throw new Error(`unknown phase ${p} in ${field}`);
    }
    if (seen.has(p)) throw new Error(`duplicate phase ${p} in ${field}`);
    seen.add(p);
  }
}
function fingerprintOf(
  input: AutoAcquireRecoveryInput, prev: string | null,
): string {
  const raw = [input.recoveryId, input.idempotencyKey, input.incidentRef,
    input.kind, input.targetQueueRef, input.version, input.disaster,
    input.severity, input.detectedAt, input.declaredAt, input.lastGoodAt,
    input.rtoTargetMinutes ?? 'null', input.rpoTargetMinutes ?? 'null',
    input.backupRef ?? 'null', input.backupVerifiedEvidenceRef ?? 'null',
    input.rotationEvidenceRef ?? 'null', input.impactEvidenceRef,
    input.phasesToRecover.join(','), input.partial,
    input.declaredSourceCount, input.declaredCatalogCardCount,
    input.disconnectedSourceCount, input.monitorHours, input.cooldownHours,
    input.requestedBy, input.plannedAt, input.windowStart, input.windowEnd,
    input.evidenceRef, prev ?? 'genesis'].join('|');
  let h = 0x811c9dc5;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function createAutoAcquireRecoveryBook(
  enabled = false,
): AutoAcquireRecoveryBook {
  return {
    enabled, cases: new Map(), nextSequence: 1,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}
function assertEnabled(book: AutoAcquireRecoveryBook): void {
  if (!book.enabled) throw new Error('auto-acquire recovery disabled (default off)');
}
function getCase(
  book: AutoAcquireRecoveryBook, recoveryId: string,
): AutoAcquireRecoveryCase {
  const c = book.cases.get(recoveryId);
  if (!c) throw new Error(`unknown recovery case ${recoveryId}`);
  return c;
}

export function planRecovery(
  book: AutoAcquireRecoveryBook, input: AutoAcquireRecoveryInput,
  options?: AutoAcquireRecoveryOptions,
): AutoAcquireRecoveryCase {
  assertEnabled(book);
  assertNoForbidden(input, 'recovery plan');
  const o = opts(options);
  need(input.recoveryId, 'recoveryId');
  need(input.idempotencyKey, 'idempotencyKey');
  need(input.incidentRef, 'incidentRef');
  need(input.targetQueueRef, 'targetQueueRef');
  need(input.version, 'version');
  need(input.impactEvidenceRef, 'impactEvidenceRef');
  need(input.evidenceRef, 'evidenceRef');
  needSeat(input.requestedBy, 'requestedBy');
  if (!AUTO_ACQUIRE_RECOVERY_KINDS.includes(input.kind)) {
    throw new Error(`unknown recovery kind ${input.kind}`);
  }
  if (!AUTO_ACQUIRE_RECOVERY_DISASTERS.includes(input.disaster)) {
    throw new Error(`unknown disaster ${input.disaster}`);
  }
  if (!AUTO_ACQUIRE_RECOVERY_SEVERITIES.includes(input.severity)) {
    throw new Error(`unknown severity ${input.severity}`);
  }
  checkPhases(input.phasesToRecover, 'phasesToRecover');
  if (!input.partial
    && input.phasesToRecover.length !== AUTO_ACQUIRE_RECOVERY_PHASES.length) {
    throw new Error('full recovery must list all phases');
  }
  if (input.partial
    && input.phasesToRecover.length >= AUTO_ACQUIRE_RECOVERY_PHASES.length) {
    throw new Error('partial recovery must leave at least one phase out');
  }
  const detected = parseTime(input.detectedAt, 'detectedAt');
  const declared = parseTime(input.declaredAt, 'declaredAt');
  const lastGood = parseTime(input.lastGoodAt, 'lastGoodAt');
  const planned = parseTime(input.plannedAt, 'plannedAt');
  const winStart = parseTime(input.windowStart, 'windowStart');
  const winEnd = parseTime(input.windowEnd, 'windowEnd');
  if (declared < detected) throw new Error('declaredAt before detectedAt');
  if (lastGood > detected) throw new Error('lastGoodAt after detectedAt');
  if (planned < declared) throw new Error('plannedAt before declaredAt');
  if (winEnd <= winStart) throw new Error('recovery window empty');
  if ((winEnd - winStart) / 3600000 > o.maxWindowHours) {
    throw new Error('recovery window too long');
  }
  if (winStart < planned) throw new Error('window starts before plannedAt');
  for (const [k, v] of Object.entries({
    rtoTargetMinutes: input.rtoTargetMinutes,
    rpoTargetMinutes: input.rpoTargetMinutes,
  })) {
    if (v !== null && (!Number.isFinite(v) || v <= 0)) {
      throw new Error(`bad ${k}`);
    }
  }
  for (const [k, v] of Object.entries({
    declaredSourceCount: input.declaredSourceCount,
    declaredCatalogCardCount: input.declaredCatalogCardCount,
    disconnectedSourceCount: input.disconnectedSourceCount,
  })) {
    if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${k}`);
  }
  if (input.declaredSourceCount === 0) {
    throw new Error('declaredSourceCount must be positive');
  }
  if (input.disconnectedSourceCount > input.declaredSourceCount) {
    throw new Error('disconnected exceeds declared sources');
  }
  if (!Number.isFinite(input.monitorHours) || input.monitorHours <= 0
    || input.monitorHours > o.maxMonitorHours) {
    throw new Error('bad monitorHours');
  }
  if (!Number.isFinite(input.cooldownHours) || input.cooldownHours < 0) {
    throw new Error('bad cooldownHours');
  }
  if (book.cases.has(input.recoveryId)) {
    throw new Error(`duplicate recoveryId ${input.recoveryId}`);
  }
  for (const c of book.cases.values()) {
    if (c.idempotencyKey === input.idempotencyKey) {
      throw new Error(`duplicate idempotencyKey ${input.idempotencyKey}`);
    }
    if (!TERMINAL.includes(c.state)
      && c.incidentRef === input.incidentRef
      && c.targetQueueRef === input.targetQueueRef) {
      throw new Error('another open recovery for same incident+queue');
    }
  }
  const prev = [...book.cases.values()]
    .sort((a, b) => a.sequence - b.sequence).at(-1);
  const created: AutoAcquireRecoveryCase = {
    ...input,
    phasesToRecover: [...input.phasesToRecover],
    sequence: book.nextSequence++,
    state: 'planned',
    prevFingerprint: prev ? prev.fingerprint : null,
    fingerprint: fingerprintOf(input, prev ? prev.fingerprint : null),
    actualRpoMinutes: (detected - lastGood) / 60000,
    blockReasons: [],
    assessedBy: null, assessedAt: null, assessmentEvidenceRef: null,
    rpoWaivedBy: null, rpoWaiverEvidenceRef: null,
    approvedBy: null, approvedAt: null, approvalEvidenceRef: null,
    recoveredPhases: [], executedBy: [],
    monitoringStartedAt: null, completedAt: null, actualRtoMinutes: null,
    recoveredSourceCount: null, lostSourceCount: null,
    earliestReincidentAt: null, breachReason: null,
    rejectedBy: null, rejectReason: null,
    abortedBy: null, abortReason: null,
  };
  book.cases.set(input.recoveryId, created);
  return created;
}

export function assessRecovery(
  book: AutoAcquireRecoveryBook, recoveryId: string,
  input: {
    assessedBy: string; at: string; evidenceRef: string;
    rpoWaiver?: { waivedBy: string; evidenceRef: string } | null;
  },
): AutoAcquireRecoveryCase {
  assertEnabled(book);
  assertNoForbidden(input, 'recovery assessment');
  const c = getCase(book, recoveryId);
  if (c.state !== 'planned' && c.state !== 'blocked') {
    throw new Error(`cannot assess recovery in state ${c.state}`);
  }
  needSeat(input.assessedBy, 'assessedBy');
  need(input.evidenceRef, 'evidenceRef');
  if (input.assessedBy === c.requestedBy) {
    throw new Error('assessor must differ from requester');
  }
  const at = parseTime(input.at, 'at');
  if (at < parseTime(c.plannedAt, 'plannedAt')) {
    throw new Error('assessment before plannedAt');
  }
  const blocks: AutoAcquireRecoveryBlock[] = [];
  if (c.rtoTargetMinutes === null || c.rpoTargetMinutes === null) {
    blocks.push('targets-missing');
  } else if (c.actualRpoMinutes > c.rpoTargetMinutes) {
    const w = input.rpoWaiver ?? null;
    if (!w) {
      blocks.push('rpo-exceeded');
    } else {
      needSeat(w.waivedBy, 'rpoWaiver.waivedBy');
      need(w.evidenceRef, 'rpoWaiver.evidenceRef');
      if (w.waivedBy !== 'commander') {
        throw new Error('RPO waiver only by commander');
      }
      c.rpoWaivedBy = w.waivedBy;
      c.rpoWaiverEvidenceRef = w.evidenceRef;
    }
  }
  if ((c.disaster === 'data-loss' || c.disaster === 'corruption')
    && (!c.backupRef || !c.backupVerifiedEvidenceRef)) {
    blocks.push('backup-unverified');
  }
  if (c.disaster === 'security' && !c.rotationEvidenceRef) {
    blocks.push('rotation-evidence-missing');
  }
  if (!c.impactEvidenceRef) blocks.push('impact-unassessed');
  c.blockReasons = blocks;
  c.assessedBy = input.assessedBy;
  c.assessedAt = input.at;
  c.assessmentEvidenceRef = input.evidenceRef;
  c.state = blocks.length > 0 ? 'blocked' : 'assessed';
  return c;
}

export function approveRecovery(
  book: AutoAcquireRecoveryBook, recoveryId: string,
  input: { approvedBy: string; at: string; evidenceRef: string },
): AutoAcquireRecoveryCase {
  assertEnabled(book);
  assertNoForbidden(input, 'recovery approval');
  const c = getCase(book, recoveryId);
  if (c.state !== 'assessed') {
    throw new Error(`cannot approve recovery in state ${c.state}`);
  }
  needSeat(input.approvedBy, 'approvedBy');
  need(input.evidenceRef, 'evidenceRef');
  if (input.approvedBy !== 'commander') {
    throw new Error('recovery approval only by commander');
  }
  if (input.approvedBy === c.requestedBy
    || input.approvedBy === c.assessedBy) {
    throw new Error('approver must differ from requester/assessor');
  }
  const at = parseTime(input.at, 'at');
  if (at < parseTime(c.assessedAt!, 'assessedAt')) {
    throw new Error('approval before assessment');
  }
  if (at > parseTime(c.windowEnd, 'windowEnd')) {
    throw new Error('approval after recovery window');
  }
  c.approvedBy = input.approvedBy;
  c.approvedAt = input.at;
  c.approvalEvidenceRef = input.evidenceRef;
  c.state = 'approved';
  return c;
}

export function executeRecoveryBatch(
  book: AutoAcquireRecoveryBook, recoveryId: string,
  input: {
    executedBy: string; at: string; evidenceRef: string;
    phases: AutoAcquireRecoveryPhase[];
  },
  options?: AutoAcquireRecoveryOptions,
): AutoAcquireRecoveryCase {
  assertEnabled(book);
  assertNoForbidden(input, 'recovery execution');
  const o = opts(options);
  const c = getCase(book, recoveryId);
  if (c.state !== 'approved' && c.state !== 'recovering') {
    throw new Error(`cannot execute recovery in state ${c.state}`);
  }
  needSeat(input.executedBy, 'executedBy');
  need(input.evidenceRef, 'evidenceRef');
  if (input.executedBy === c.approvedBy) {
    throw new Error('executor must differ from approver');
  }
  checkPhases(input.phases, 'phases');
  const at = parseTime(input.at, 'at');
  if (at < parseTime(c.windowStart, 'windowStart')
    || at > parseTime(c.windowEnd, 'windowEnd')) {
    throw new Error('execution outside recovery window');
  }
  if (at - parseTime(c.approvedAt!, 'approvedAt')
    > o.approvalValidityHours * 3600000) {
    throw new Error('approval expired');
  }
  const expected = AUTO_ACQUIRE_RECOVERY_ORDER
    .filter((p) => c.phasesToRecover.includes(p)
      && !c.recoveredPhases.includes(p));
  const sorted = [...input.phases].sort(
    (a, b) => AUTO_ACQUIRE_RECOVERY_ORDER.indexOf(a)
      - AUTO_ACQUIRE_RECOVERY_ORDER.indexOf(b));
  for (let i = 0; i < sorted.length; i++) {
    if (sorted[i] !== expected[i]) {
      throw new Error(
        `phase out of order: expected ${expected[i]}, got ${sorted[i]}`);
    }
  }
  c.recoveredPhases.push(...sorted);
  if (!c.executedBy.includes(input.executedBy)) {
    c.executedBy.push(input.executedBy);
  }
  if (c.recoveredPhases.length === c.phasesToRecover.length) {
    c.state = 'monitoring';
    c.monitoringStartedAt = input.at;
  } else {
    c.state = 'recovering';
  }
  return c;
}

export interface AutoAcquireRecoveryCompletion {
  completedBy: string;
  at: string;
  evidenceRef: string;
  sampleCount: number;
  errorCount: number;
  deviationTotal: number;
  unknownRowCount: number;
  coveredSourceCount: number;
  recoveredSourceCount: number;
  lostSourceCount: number;
  recoveredCatalogCardCount: number;
  disconnectedConfirmedEvidenceRef: string | null;
  maxErrorRate: number | null;
  deviationBudget: number | null;
  minCoverageRatio: number | null;
  minSampleCount: number | null;
}

export function completeRecovery(
  book: AutoAcquireRecoveryBook, recoveryId: string,
  input: AutoAcquireRecoveryCompletion,
): AutoAcquireRecoveryCase {
  assertEnabled(book);
  assertNoForbidden(input, 'recovery completion');
  const c = getCase(book, recoveryId);
  if (c.state !== 'monitoring') {
    throw new Error(`cannot complete recovery in state ${c.state}`);
  }
  needSeat(input.completedBy, 'completedBy');
  need(input.evidenceRef, 'evidenceRef');
  const at = parseTime(input.at, 'at');
  const monitorStart = parseTime(c.monitoringStartedAt!, 'monitoringStartedAt');
  if (at - monitorStart < c.monitorHours * 3600000) {
    throw new Error('monitoring period not elapsed');
  }
  if (input.maxErrorRate === null || input.deviationBudget === null
    || input.minCoverageRatio === null || input.minSampleCount === null) {
    throw new Error('metric gate missing: null gate does not pass');
  }
  if (input.sampleCount < input.minSampleCount) {
    throw new Error('insufficient monitoring samples');
  }
  if (input.sampleCount > 0
    && input.errorCount / input.sampleCount > input.maxErrorRate) {
    throw new Error('error rate breached during monitoring');
  }
  if (input.deviationTotal > input.deviationBudget) {
    throw new Error('deviation budget breached during monitoring');
  }
  if (input.unknownRowCount > 0) {
    throw new Error('unknown rows present: not recovered');
  }
  if (input.coveredSourceCount / c.declaredSourceCount
    < input.minCoverageRatio) {
    throw new Error('coverage below gate during monitoring');
  }
  if (input.coveredSourceCount > c.declaredSourceCount
    - c.disconnectedSourceCount) {
    throw new Error('covered exceeds declared minus disconnected');
  }
  if (c.disconnectedSourceCount > 0
    && !input.disconnectedConfirmedEvidenceRef) {
    throw new Error('disconnected sources need confirmation evidence');
  }
  for (const [k, v] of Object.entries({
    recoveredSourceCount: input.recoveredSourceCount,
    lostSourceCount: input.lostSourceCount,
    recoveredCatalogCardCount: input.recoveredCatalogCardCount,
  })) {
    if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${k}`);
  }
  if (input.recoveredSourceCount + input.lostSourceCount
    !== c.declaredSourceCount) {
    throw new Error('recovered+lost must equal declared sources');
  }
  if (input.recoveredCatalogCardCount > c.declaredCatalogCardCount) {
    throw new Error('recovered catalog cards exceed declared');
  }
  c.completedAt = input.at;
  c.actualRtoMinutes = (at - parseTime(c.detectedAt, 'detectedAt')) / 60000;
  c.recoveredSourceCount = input.recoveredSourceCount;
  c.lostSourceCount = input.lostSourceCount;
  c.earliestReincidentAt = new Date(
    at + c.cooldownHours * 3600000).toISOString();
  c.state = 'completed';
  return c;
}

export function recordRecoveryBreach(
  book: AutoAcquireRecoveryBook, recoveryId: string,
  input: { recordedBy: string; at: string; evidenceRef: string; reason: string },
): AutoAcquireRecoveryCase {
  assertEnabled(book);
  assertNoForbidden(input, 'recovery breach');
  const c = getCase(book, recoveryId);
  if (c.state !== 'monitoring' && c.state !== 'recovering') {
    throw new Error(`cannot record breach in state ${c.state}`);
  }
  needSeat(input.recordedBy, 'recordedBy');
  need(input.evidenceRef, 'evidenceRef');
  need(input.reason, 'reason');
  parseTime(input.at, 'at');
  c.breachReason = input.reason;
  c.state = 'failed';
  return c;
}

export function rejectRecovery(
  book: AutoAcquireRecoveryBook, recoveryId: string,
  input: { rejectedBy: string; at: string; reason: string; evidenceRef: string },
): AutoAcquireRecoveryCase {
  assertEnabled(book);
  assertNoForbidden(input, 'recovery rejection');
  const c = getCase(book, recoveryId);
  if (TERMINAL.includes(c.state)) {
    throw new Error(`cannot reject recovery in state ${c.state}`);
  }
  needSeat(input.rejectedBy, 'rejectedBy');
  need(input.reason, 'reason');
  need(input.evidenceRef, 'evidenceRef');
  parseTime(input.at, 'at');
  c.rejectedBy = input.rejectedBy;
  c.rejectReason = input.reason;
  c.state = 'rejected';
  return c;
}

export function abortRecovery(
  book: AutoAcquireRecoveryBook, recoveryId: string,
  input: { abortedBy: string; at: string; reason: string; evidenceRef: string },
): AutoAcquireRecoveryCase {
  assertEnabled(book);
  assertNoForbidden(input, 'recovery abort');
  const c = getCase(book, recoveryId);
  if (TERMINAL.includes(c.state) || c.state === 'monitoring') {
    throw new Error(`cannot abort recovery in state ${c.state}`);
  }
  needSeat(input.abortedBy, 'abortedBy');
  need(input.reason, 'reason');
  need(input.evidenceRef, 'evidenceRef');
  parseTime(input.at, 'at');
  if (input.abortedBy !== c.requestedBy
    && input.abortedBy !== 'commander') {
    throw new Error('abort only by requester or commander');
  }
  c.abortedBy = input.abortedBy;
  c.abortReason = input.reason;
  c.state = 'aborted';
  return c;
}

export function summarizeAutoAcquireRecovery(
  book: AutoAcquireRecoveryBook,
  input: {
    now: string;
    expectedQueues?: string[] | null;
    options?: AutoAcquireRecoveryOptions;
  },
): AutoAcquireRecoverySummary {
  const o = opts(input.options);
  const now = parseTime(input.now, 'now');
  const cases = [...book.cases.values()]
    .sort((a, b) => a.sequence - b.sequence);
  const byState: Record<string, number> = {};
  const blocked: string[] = [];
  const blockReasons: Record<string, AutoAcquireRecoveryBlock[]> = {};
  const lateDeclaration: string[] = [];
  const rtoExceeded: string[] = [];
  const dataLoss: Record<string, number> = {};
  const stillUnrecoveredPhases:
    Record<string, AutoAcquireRecoveryPhase[]> = {};
  const monitoring: string[] = [];
  const coolingDown: string[] = [];
  const stalePlanned: string[] = [];
  const windowExpired: string[] = [];
  const tampered: string[] = [];
  let prev: string | null = null;
  for (const c of cases) {
    byState[c.state] = (byState[c.state] ?? 0) + 1;
    if (c.state === 'blocked') {
      blocked.push(c.recoveryId);
      blockReasons[c.recoveryId] = [...c.blockReasons];
    }
    if ((parseTime(c.declaredAt, 'declaredAt')
      - parseTime(c.detectedAt, 'detectedAt')) / 60000
      > o.maxDeclarationDelayMinutes) {
      lateDeclaration.push(c.recoveryId);
    }
    if (c.state === 'completed' && c.rtoTargetMinutes !== null
      && c.actualRtoMinutes !== null
      && c.actualRtoMinutes > c.rtoTargetMinutes) {
      rtoExceeded.push(c.recoveryId);
    }
    if (c.lostSourceCount !== null && c.lostSourceCount > 0) {
      dataLoss[c.recoveryId] = c.lostSourceCount;
    }
    const left = AUTO_ACQUIRE_RECOVERY_ORDER.filter(
      (p) => !c.recoveredPhases.includes(p));
    if (c.partial && c.state === 'completed' && left.length > 0) {
      stillUnrecoveredPhases[c.recoveryId] = left;
    }
    if (c.state === 'monitoring') monitoring.push(c.recoveryId);
    if (c.state === 'completed' && c.earliestReincidentAt
      && now < parseTime(c.earliestReincidentAt, 'earliestReincidentAt')) {
      coolingDown.push(c.recoveryId);
    }
    if (!TERMINAL.includes(c.state)
      && now - parseTime(c.plannedAt, 'plannedAt')
        > o.maxPlannedHours * 3600000) {
      stalePlanned.push(c.recoveryId);
    }
    if (!TERMINAL.includes(c.state)
      && now > parseTime(c.windowEnd, 'windowEnd')) {
      windowExpired.push(c.recoveryId);
    }
    if (c.prevFingerprint !== prev
      || c.fingerprint !== fingerprintOf(c, prev)) {
      tampered.push(c.recoveryId);
    }
    prev = c.fingerprint;
  }
  const expected = input.expectedQueues ?? null;
  let uncovered: string[] = [];
  let coverageRatio: number | null = null;
  if (expected !== null && expected.length > 0) {
    const done = new Set(cases
      .filter((c) => c.state === 'completed' && !c.partial)
      .map((c) => c.targetQueueRef));
    uncovered = expected.filter((q) => !done.has(q));
    coverageRatio = (expected.length - uncovered.length) / expected.length;
  }
  const passed = book.enabled && cases.length > 0
    && tampered.length === 0 && blocked.length === 0
    && cases.every((c) => c.state === 'completed')
    && (expected === null || uncovered.length === 0);
  return {
    total: cases.length, byState, blocked, blockReasons, lateDeclaration,
    rtoExceeded, dataLoss, stillUnrecoveredPhases, monitoring, coolingDown,
    stalePlanned, windowExpired, tampered, uncovered, coverageRatio,
    passed, delivered: false, accepted: false, price: null,
    chainClosed: false,
  };
}

export function assertAutoAcquireRecoveryPassed(
  book: AutoAcquireRecoveryBook,
  input: { now: string; expectedQueues?: string[] | null },
): AutoAcquireRecoverySummary {
  assertEnabled(book);
  const s = summarizeAutoAcquireRecovery(book, input);
  if (!s.passed) throw new Error('auto-acquire recovery not passed');
  return s;
}
