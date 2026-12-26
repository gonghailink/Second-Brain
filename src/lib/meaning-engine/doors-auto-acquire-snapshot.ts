// 数据源自动化获取快照口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收 · liudi-new-s5w181-1225)
//
// 与状态片(state)/检查点片(checkpoint)/会员快照片(bus-membership-snapshot)
// 的分工:状态管每个源当前状态可不可信,检查点管长跑断了从哪续,会员快照
// 管逐用户档位定格;本片管自动化管线整盘的时点定格本身——某一时刻队列里
// 有哪些源、各在哪条道、目录卡读回多少、偏差还剩多少,定格下来供审计/
// 变更前留底/恢复判读。拍了快照≠管线健康≠已恢复≠已送达:
// - 用途登记不自创:pre-change/pre-upgrade/audit/periodic/incident 五类,
//   用途外直接抛;触发方式 scheduled/operator/commander-order 三类,
//   operator 人工触发须批准证据,不悄悄人工定格全盘;scheduled 须
//   排期引用、commander-order 须令引用,无触发依据不受理。
// - 时点纯净:asOf 不得晚于拍摄时刻,逐行观测时刻/最近跑时刻不得晚于
//   asOf——拿之后的状态冒充当时直接抛;拍摄时刻在未来汇总逐件点名
//   futureCaptures 不采信。同队列同 asOf 重复定格抛,不双计同一时点。
// - 完整性不垫数:应拍源数调用方注入(expectedSourceCount),未注入/为零
//   覆盖率恒 null;要求全覆盖时行数不满逐件点名 incomplete,空快照逐件
//   点名 emptySnapshots 恒不通过,不拿局部定格冒充全盘留底。单快照
//   行数上限可配(默认 1000 只是口径起点),超限抛下分批。
// - 声明数重算对版:声明源数/逐道数/目录卡数/偏差总数须与明细重算全等,
//   对不上逐件点名 declaredMismatches;指纹含表头+声明+逐行全字段并链
//   上一笔快照指纹(FNV-1a 轻哈希,明标不冒充密码学签名),改行不改
//   声明汇总即点名 tampered,核验/恢复判读恒挡。
// - 逐行如实分账:道只认 castle(自用待审)/matrix(矩阵待审)/dual(双用
//   双落),行状态词表外抛;completed 须目录卡引用,缺卡逐行点名
//   missingCatalogCards;running/completed 无最近跑时刻逐行点名
//   inconsistentRows;disconnected 如实点名 disconnectedRows 但不挡
//   快照可信(定格诚实记录断开≠快照造假),unknown 是看不清恒挡 passed。
//   凭证/令牌/密钥类字段出现在表头或行里直接抛,不脱敏后放行。
// - 核验独立:拍摄只是记下,须非拍摄人带证据核验才 verified,核验时刻
//   不得早于拍摄;未核验逐件点名 pendingVerification,恢复只认 verified。
// - 留存与处置分开:留存期必填且晚于拍摄,过期逐件点名 expiredRetention
//   恒挡 passed/恢复;法律保留须证据,保留中处置恒抛;处置只许指挥官带
//   理由+证据且须已过留存期,处置留痕不删账,已处置不进恢复判读。
// - 恢复只判不做:restoreDecision 只读判读就绪与否(asOf 新鲜度上限可配,
//   默认 24 小时只是口径起点),不真恢复、不真跑;不可恢复 resume 点恒
//   null 不垫假点,挡因逐项列明。
// - 覆盖对账:调用方注入应有快照的队列清单,无 verified 快照的队列逐项
//   点名 uncovered,分母未注入/为零覆盖率恒 null;空账恒不通过。
// - 默认关 fail-closed:enabled 默认 false,关着拍摄/核验/处置直接抛,
//   恢复判读与汇总只读出数但 restoreReady/passed 恒 false。
//   本片纯内存口径模型,不真跑、不真恢复、不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。
//   220/221/222 为指挥官报数,本席未独立核验,不进快照判定。

export const AUTO_ACQUIRE_SNAPSHOT_PURPOSES = [
  'pre-change', 'pre-upgrade', 'audit', 'periodic', 'incident',
] as const;
export type AutoAcquireSnapshotPurpose = (typeof AUTO_ACQUIRE_SNAPSHOT_PURPOSES)[number];

export const AUTO_ACQUIRE_SNAPSHOT_TRIGGERS = [
  'scheduled', 'operator', 'commander-order',
] as const;
export type AutoAcquireSnapshotTrigger = (typeof AUTO_ACQUIRE_SNAPSHOT_TRIGGERS)[number];

/** 分道:自用城堡待审 / 矩阵私仓待审 / 双用双落。 */
export const AUTO_ACQUIRE_SNAPSHOT_LANES = ['castle', 'matrix', 'dual'] as const;
export type AutoAcquireSnapshotLane = (typeof AUTO_ACQUIRE_SNAPSHOT_LANES)[number];

export const AUTO_ACQUIRE_SNAPSHOT_ROW_STATES = [
  'queued', 'running', 'waiting', 'completed', 'disconnected', 'failed', 'retired', 'unknown',
] as const;
export type AutoAcquireSnapshotRowState = (typeof AUTO_ACQUIRE_SNAPSHOT_ROW_STATES)[number];

export type AutoAcquireSnapshotState = 'captured' | 'verified' | 'disposed';

export interface AutoAcquireSnapshotRow {
  sourceId: string;
  lane: AutoAcquireSnapshotLane;
  state: AutoAcquireSnapshotRowState;
  /** 目录卡读回引用;未读回恒 null,不垫。 */
  catalogCardRef: string | null;
  deviationCount: number;
  /** 最近一次跑时刻;从未跑过恒 null。 */
  lastRunAt: string | null;
  observedAt: string;
  evidenceRef: string;
}

export interface AutoAcquireSnapshotDeclared {
  sourceCount: number;
  byLane: Record<AutoAcquireSnapshotLane, number>;
  catalogCardCount: number;
  deviationTotal: number;
}

export interface AutoAcquireSnapshotInput {
  snapshotId: string;
  purpose: AutoAcquireSnapshotPurpose;
  trigger: AutoAcquireSnapshotTrigger;
  /** 排期引用 / 指挥官令引用 / 操作单引用,按 trigger 对应。 */
  triggerRef: string;
  /** operator 人工触发须批准证据;其余触发恒 null。 */
  approvalEvidenceRef: string | null;
  queueRef: string;
  asOf: string;
  capturedAt: string;
  capturedBy: string;
  rows: AutoAcquireSnapshotRow[];
  declared: AutoAcquireSnapshotDeclared;
  /** 应拍源数调用方注入;未知恒 null,覆盖率随之恒 null。 */
  expectedSourceCount: number | null;
  requireFullCoverage: boolean;
  retentionUntil: string;
  /** 法律保留证据;无保留恒 null。 */
  legalHoldEvidenceRef: string | null;
  evidenceRef: string;
}

export interface AutoAcquireSnapshot extends AutoAcquireSnapshotInput {
  sequence: number;
  state: AutoAcquireSnapshotState;
  prevFingerprint: string | null;
  fingerprint: string;
  verifiedBy: string | null;
  verifiedAt: string | null;
  verifyEvidenceRef: string | null;
  disposedBy: string | null;
  disposedAt: string | null;
  disposeReason: string | null;
  disposeEvidenceRef: string | null;
}

export interface AutoAcquireSnapshotBook {
  enabled: boolean;
  snapshots: Map<string, AutoAcquireSnapshot>;
  nextSequence: number;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireRestoreDecision {
  snapshotId: string;
  restoreReady: boolean;
  /** 可恢复时的定格点;不可恢复恒 null,不垫假点。 */
  restoreFrom: { asOf: string; queueRef: string; sourceCount: number } | null;
  reasons: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireSnapshotSummary {
  totalSnapshots: number;
  byState: Record<AutoAcquireSnapshotState, number>;
  pendingVerification: string[];
  emptySnapshots: string[];
  /** 要求全覆盖但行数不满/分母缺失逐件点名。 */
  incomplete: string[];
  declaredMismatches: string[];
  tampered: string[];
  missingCatalogCards: { snapshotId: string; sourceId: string }[];
  inconsistentRows: { snapshotId: string; sourceId: string }[];
  /** 如实记录断开逐行点名;不挡快照可信。 */
  disconnectedRows: { snapshotId: string; sourceId: string }[];
  unknownRows: { snapshotId: string; sourceId: string }[];
  expiredRetention: string[];
  legalHold: string[];
  futureCaptures: string[];
  disposed: string[];
  /** 每队列最新 verified 快照(asOf 最大者)。 */
  latestVerifiedByQueue: Record<string, string>;
  uncovered: string[];
  coverageRate: number | null;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireSnapshotOptions {
  maxRows?: number;
  maxRestoreAgeHours?: number;
}

const DEFAULTS = { maxRows: 1000, maxRestoreAgeHours: 24 };
const FORBIDDEN_KEYS = ['credential', 'apiKey', 'token', 'secret', 'password', 'privateKey'];

function opts(o?: AutoAcquireSnapshotOptions) {
  const merged = { ...DEFAULTS, ...(o ?? {}) };
  for (const [k, v] of Object.entries(merged)) {
    if (!Number.isFinite(v) || v <= 0) throw new Error(`bad snapshot option ${k}`);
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
function assertNoForbidden(obj: object, where: string): void {
  for (const k of Object.keys(obj)) {
    if (FORBIDDEN_KEYS.includes(k)) throw new Error(`forbidden field ${k} in ${where}`);
  }
}
function fingerprintOf(input: AutoAcquireSnapshotInput, prev: string | null): string {
  const rows = [...input.rows]
    .sort((a, b) => a.sourceId.localeCompare(b.sourceId))
    .map((r) => [r.sourceId, r.lane, r.state, r.catalogCardRef ?? 'null',
      r.deviationCount, r.lastRunAt ?? 'null', r.observedAt, r.evidenceRef].join(':'))
    .join(';');
  const d = input.declared;
  const raw = [input.snapshotId, input.purpose, input.trigger, input.triggerRef,
    input.approvalEvidenceRef ?? 'null', input.queueRef, input.asOf, input.capturedAt,
    input.capturedBy, d.sourceCount, d.byLane.castle, d.byLane.matrix, d.byLane.dual,
    d.catalogCardCount, d.deviationTotal, input.expectedSourceCount ?? 'null',
    input.requireFullCoverage, input.retentionUntil,
    input.legalHoldEvidenceRef ?? 'null', input.evidenceRef, rows,
    prev ?? 'genesis'].join('|');
  let h = 0x811c9dc5;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}
function recompute(rows: AutoAcquireSnapshotRow[]): AutoAcquireSnapshotDeclared {
  const byLane: Record<AutoAcquireSnapshotLane, number> = { castle: 0, matrix: 0, dual: 0 };
  let catalogCardCount = 0; let deviationTotal = 0;
  for (const r of rows) {
    byLane[r.lane]++;
    if (r.catalogCardRef) catalogCardCount++;
    deviationTotal += r.deviationCount;
  }
  return { sourceCount: rows.length, byLane, catalogCardCount, deviationTotal };
}
function declaredMatches(s: AutoAcquireSnapshot): boolean {
  const r = recompute(s.rows); const d = s.declared;
  return d.sourceCount === r.sourceCount
    && d.byLane.castle === r.byLane.castle
    && d.byLane.matrix === r.byLane.matrix
    && d.byLane.dual === r.byLane.dual
    && d.catalogCardCount === r.catalogCardCount
    && d.deviationTotal === r.deviationTotal;
}
function isIncomplete(s: AutoAcquireSnapshot): boolean {
  if (!s.requireFullCoverage) return false;
  return s.expectedSourceCount === null || s.expectedSourceCount === 0
    || s.rows.length < s.expectedSourceCount;
}

export function createAutoAcquireSnapshotBook(enabled = false): AutoAcquireSnapshotBook {
  return {
    enabled, snapshots: new Map(), nextSequence: 1,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}
function assertEnabled(book: AutoAcquireSnapshotBook): void {
  if (!book.enabled) throw new Error('auto-acquire snapshot disabled (default off)');
}
function getSnapshot(book: AutoAcquireSnapshotBook, snapshotId: string): AutoAcquireSnapshot {
  const s = book.snapshots.get(snapshotId);
  if (!s) throw new Error(`unknown snapshot ${snapshotId}`);
  return s;
}

export function captureSnapshot(
  book: AutoAcquireSnapshotBook, input: AutoAcquireSnapshotInput,
  options?: AutoAcquireSnapshotOptions,
): AutoAcquireSnapshot {
  assertEnabled(book);
  const o = opts(options);
  assertNoForbidden(input, 'snapshot header');
  need(input.snapshotId, 'snapshotId'); need(input.triggerRef, 'triggerRef');
  need(input.queueRef, 'queueRef'); need(input.capturedBy, 'capturedBy');
  need(input.evidenceRef, 'evidenceRef');
  if (!AUTO_ACQUIRE_SNAPSHOT_PURPOSES.includes(input.purpose)) {
    throw new Error(`unknown snapshot purpose ${input.purpose}`);
  }
  if (!AUTO_ACQUIRE_SNAPSHOT_TRIGGERS.includes(input.trigger)) {
    throw new Error(`unknown snapshot trigger ${input.trigger}`);
  }
  if (input.trigger === 'operator') need(input.approvalEvidenceRef ?? '', 'approvalEvidenceRef');
  if (book.snapshots.has(input.snapshotId)) throw new Error(`duplicate snapshotId ${input.snapshotId}`);
  for (const s of book.snapshots.values()) {
    if (s.queueRef === input.queueRef && s.asOf === input.asOf && s.state !== 'disposed') {
      throw new Error(`duplicate snapshot point ${input.queueRef}@${input.asOf} (${s.snapshotId})`);
    }
  }
  const asOfMs = parseTime(input.asOf, 'asOf');
  const capturedMs = parseTime(input.capturedAt, 'capturedAt');
  if (asOfMs > capturedMs) throw new Error('asOf after capturedAt (impure snapshot point)');
  if (parseTime(input.retentionUntil, 'retentionUntil') <= capturedMs) {
    throw new Error('retentionUntil must be after capturedAt');
  }
  if (input.expectedSourceCount !== null
    && (!Number.isInteger(input.expectedSourceCount) || input.expectedSourceCount < 0)) {
    throw new Error('bad expectedSourceCount');
  }
  if (!Array.isArray(input.rows)) throw new Error('rows must be an array');
  if (input.rows.length > o.maxRows) {
    throw new Error(`snapshot rows ${input.rows.length} exceeds maxRows ${o.maxRows} (split the capture)`);
  }
  const seen = new Set<string>();
  for (const r of input.rows) {
    assertNoForbidden(r, `snapshot row ${r.sourceId}`);
    need(r.sourceId, 'row.sourceId'); need(r.evidenceRef, 'row.evidenceRef');
    if (seen.has(r.sourceId)) throw new Error(`duplicate source row ${r.sourceId}`);
    seen.add(r.sourceId);
    if (!AUTO_ACQUIRE_SNAPSHOT_LANES.includes(r.lane)) throw new Error(`unknown lane ${r.lane}`);
    if (!AUTO_ACQUIRE_SNAPSHOT_ROW_STATES.includes(r.state)) {
      throw new Error(`unknown row state ${r.state}`);
    }
    if (!Number.isInteger(r.deviationCount) || r.deviationCount < 0) {
      throw new Error(`bad deviationCount for ${r.sourceId}`);
    }
    if (parseTime(r.observedAt, 'row.observedAt') > asOfMs) {
      throw new Error(`row ${r.sourceId} observed after asOf (impure snapshot point)`);
    }
    if (r.lastRunAt !== null && parseTime(r.lastRunAt, 'row.lastRunAt') > asOfMs) {
      throw new Error(`row ${r.sourceId} lastRunAt after asOf (impure snapshot point)`);
    }
  }
  const d = input.declared;
  for (const [k, v] of Object.entries({
    sourceCount: d.sourceCount, catalogCardCount: d.catalogCardCount,
    deviationTotal: d.deviationTotal, ...d.byLane,
  })) {
    if (!Number.isInteger(v) || v < 0) throw new Error(`bad declared ${k}`);
  }
  const prev = book.snapshots.size
    ? [...book.snapshots.values()].reduce((a, b) => (b.sequence > a.sequence ? b : a)).fingerprint
    : null;
  const entry: AutoAcquireSnapshot = {
    ...input, rows: input.rows.map((r) => ({ ...r })),
    declared: { ...d, byLane: { ...d.byLane } },
    sequence: book.nextSequence++, state: 'captured',
    prevFingerprint: prev, fingerprint: fingerprintOf(input, prev),
    verifiedBy: null, verifiedAt: null, verifyEvidenceRef: null,
    disposedBy: null, disposedAt: null, disposeReason: null, disposeEvidenceRef: null,
  };
  book.snapshots.set(entry.snapshotId, entry);
  return entry;
}

export function verifySnapshot(
  book: AutoAcquireSnapshotBook, snapshotId: string,
  verifiedBy: string, at: string, evidenceRef: string,
): AutoAcquireSnapshot {
  assertEnabled(book);
  const s = getSnapshot(book, snapshotId);
  need(verifiedBy, 'verifiedBy'); need(evidenceRef, 'verifyEvidenceRef');
  if (s.state !== 'captured') throw new Error(`snapshot ${snapshotId} not captured (${s.state})`);
  if (verifiedBy === s.capturedBy) throw new Error('capturer cannot verify own snapshot');
  if (parseTime(at, 'verifiedAt') < parseTime(s.capturedAt, 'capturedAt')) {
    throw new Error('verifiedAt before capturedAt');
  }
  if (fingerprintOf(s, s.prevFingerprint) !== s.fingerprint) {
    throw new Error(`snapshot ${snapshotId} fingerprint mismatch (tampered)`);
  }
  if (!declaredMatches(s)) throw new Error(`snapshot ${snapshotId} declared counts mismatch rows`);
  s.state = 'verified'; s.verifiedBy = verifiedBy; s.verifiedAt = at; s.verifyEvidenceRef = evidenceRef;
  return s;
}

/** 处置:只许指挥官+理由+证据,须过留存期,法律保留中恒抛;留痕不删账。 */
export function disposeSnapshot(
  book: AutoAcquireSnapshotBook, snapshotId: string,
  disposedBy: string, reason: string, evidenceRef: string, at: string,
): AutoAcquireSnapshot {
  assertEnabled(book);
  const s = getSnapshot(book, snapshotId);
  need(reason, 'reason'); need(evidenceRef, 'disposeEvidenceRef');
  if (disposedBy !== 'commander') throw new Error('only commander may dispose a snapshot');
  if (s.state === 'disposed') throw new Error(`snapshot ${snapshotId} already disposed`);
  if (s.legalHoldEvidenceRef) throw new Error(`snapshot ${snapshotId} under legal hold, disposal blocked`);
  if (parseTime(at, 'disposedAt') <= parseTime(s.retentionUntil, 'retentionUntil')) {
    throw new Error(`snapshot ${snapshotId} still within retention`);
  }
  s.state = 'disposed'; s.disposedBy = disposedBy; s.disposedAt = at;
  s.disposeReason = reason; s.disposeEvidenceRef = evidenceRef;
  return s;
}

/** 恢复只判不做:就绪与挡因逐项列明,不真恢复。 */
export function restoreDecision(
  book: AutoAcquireSnapshotBook, snapshotId: string, now: string,
  options?: AutoAcquireSnapshotOptions,
): AutoAcquireRestoreDecision {
  const o = opts(options);
  const nowMs = parseTime(now, 'now');
  const base = {
    snapshotId, delivered: false as const, accepted: false as const,
    price: null, chainClosed: false as const,
  };
  const s = book.snapshots.get(snapshotId);
  if (!s) return { ...base, restoreReady: false, restoreFrom: null, reasons: ['unknown-snapshot'] };
  const reasons: string[] = [];
  if (!book.enabled) reasons.push('disabled');
  if (s.state === 'disposed') reasons.push('disposed');
  else if (s.state !== 'verified') reasons.push('not-verified');
  if (s.rows.length === 0) reasons.push('empty-snapshot');
  if (isIncomplete(s)) reasons.push('incomplete-coverage');
  if (!declaredMatches(s)) reasons.push('declared-mismatch');
  if (fingerprintOf(s, s.prevFingerprint) !== s.fingerprint) reasons.push('tampered');
  if (s.rows.some((r) => r.state === 'unknown')) reasons.push('unknown-rows');
  if (s.rows.some((r) => r.state === 'completed' && !r.catalogCardRef)) {
    reasons.push('missing-catalog-cards');
  }
  if (parseTime(s.capturedAt, 'capturedAt') > nowMs) reasons.push('future-capture');
  if (nowMs > parseTime(s.retentionUntil, 'retentionUntil') && !s.legalHoldEvidenceRef) {
    reasons.push('retention-expired');
  }
  if (nowMs - parseTime(s.asOf, 'asOf') > o.maxRestoreAgeHours * 3600000) {
    reasons.push('snapshot-stale');
  }
  const restoreReady = reasons.length === 0;
  return {
    ...base, restoreReady,
    restoreFrom: restoreReady
      ? { asOf: s.asOf, queueRef: s.queueRef, sourceCount: s.rows.length }
      : null,
    reasons,
  };
}

export function summarizeSnapshots(
  book: AutoAcquireSnapshotBook, now: string, expectedQueueRefs?: string[],
): AutoAcquireSnapshotSummary {
  const nowMs = parseTime(now, 'now');
  const byState: Record<AutoAcquireSnapshotState, number> = {
    captured: 0, verified: 0, disposed: 0,
  };
  const pendingVerification: string[] = [];
  const emptySnapshots: string[] = [];
  const incomplete: string[] = [];
  const declaredMismatches: string[] = [];
  const tampered: string[] = [];
  const missingCatalogCards: AutoAcquireSnapshotSummary['missingCatalogCards'] = [];
  const inconsistentRows: AutoAcquireSnapshotSummary['inconsistentRows'] = [];
  const disconnectedRows: AutoAcquireSnapshotSummary['disconnectedRows'] = [];
  const unknownRows: AutoAcquireSnapshotSummary['unknownRows'] = [];
  const expiredRetention: string[] = [];
  const legalHold: string[] = [];
  const futureCaptures: string[] = [];
  const disposed: string[] = [];
  const latestVerifiedByQueue: Record<string, string> = {};
  const latestAsOfByQueue = new Map<string, number>();
  for (const s of book.snapshots.values()) {
    byState[s.state]++;
    if (s.state === 'disposed') { disposed.push(s.snapshotId); continue; }
    if (s.state === 'captured') pendingVerification.push(s.snapshotId);
    if (s.rows.length === 0) emptySnapshots.push(s.snapshotId);
    if (isIncomplete(s)) incomplete.push(s.snapshotId);
    if (!declaredMatches(s)) declaredMismatches.push(s.snapshotId);
    if (fingerprintOf(s, s.prevFingerprint) !== s.fingerprint) tampered.push(s.snapshotId);
    if (parseTime(s.capturedAt, 'capturedAt') > nowMs) futureCaptures.push(s.snapshotId);
    if (s.legalHoldEvidenceRef) legalHold.push(s.snapshotId);
    else if (nowMs > parseTime(s.retentionUntil, 'retentionUntil')) {
      expiredRetention.push(s.snapshotId);
    }
    for (const r of s.rows) {
      const row = { snapshotId: s.snapshotId, sourceId: r.sourceId };
      if (r.state === 'completed' && !r.catalogCardRef) missingCatalogCards.push(row);
      if ((r.state === 'running' || r.state === 'completed') && r.lastRunAt === null) {
        inconsistentRows.push(row);
      }
      if (r.state === 'disconnected') disconnectedRows.push(row);
      if (r.state === 'unknown') unknownRows.push(row);
    }
    if (s.state === 'verified') {
      const asOfMs = parseTime(s.asOf, 'asOf');
      if (asOfMs > (latestAsOfByQueue.get(s.queueRef) ?? -Infinity)) {
        latestAsOfByQueue.set(s.queueRef, asOfMs);
        latestVerifiedByQueue[s.queueRef] = s.snapshotId;
      }
    }
  }
  let uncovered: string[] = [];
  let coverageRate: number | null = null;
  if (expectedQueueRefs !== undefined) {
    uncovered = expectedQueueRefs.filter((q) => !(q in latestVerifiedByQueue));
    coverageRate = expectedQueueRefs.length === 0
      ? null : (expectedQueueRefs.length - uncovered.length) / expectedQueueRefs.length;
  }
  const totalSnapshots = book.snapshots.size;
  const passed = book.enabled && totalSnapshots > 0
    && pendingVerification.length === 0 && emptySnapshots.length === 0
    && incomplete.length === 0 && declaredMismatches.length === 0
    && tampered.length === 0 && missingCatalogCards.length === 0
    && inconsistentRows.length === 0 && unknownRows.length === 0
    && expiredRetention.length === 0 && futureCaptures.length === 0
    && uncovered.length === 0;
  return {
    totalSnapshots, byState, pendingVerification, emptySnapshots, incomplete,
    declaredMismatches, tampered, missingCatalogCards, inconsistentRows,
    disconnectedRows, unknownRows, expiredRetention, legalHold, futureCaptures,
    disposed, latestVerifiedByQueue, uncovered, coverageRate, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSnapshotsPassed(
  book: AutoAcquireSnapshotBook, now: string, expectedQueueRefs?: string[],
): AutoAcquireSnapshotSummary {
  const s = summarizeSnapshots(book, now, expectedQueueRefs);
  if (!s.passed) {
    throw new Error(
      `snapshots not passed: total=${s.totalSnapshots} pending=${s.pendingVerification.length} `
      + `empty=${s.emptySnapshots.length} incomplete=${s.incomplete.length} `
      + `mismatch=${s.declaredMismatches.length} tampered=${s.tampered.length} `
      + `missingCards=${s.missingCatalogCards.length} inconsistent=${s.inconsistentRows.length} `
      + `unknown=${s.unknownRows.length} expired=${s.expiredRetention.length} `
      + `future=${s.futureCaptures.length} uncovered=${s.uncovered.length}`,
    );
  }
  return s;
}
