// 数据源自动化获取观察期口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收 · liudi-new-s5w168-1225)
//
// 与防重演片(prevention)/销账片(deviation-close)的分工:防重演片管防线
// 装没装上,销账片管偏差关没关单;本片管观察期本身——修好/防线核验后
// 观察多久、期间查几次、查出什么,才许下「观察通过」结论。时间到了≠观察过:
// - 观察窗写死起止:startedAt+plannedEndAt 登记时定,未到 plannedEndAt
//   恒 observing,提前结案直接抛,不许「看着没事」提前放行;窗长可配注入,
//   本片不写死天数冒充定版。
// - 检查点须够数够密:每笔检查点须证据+观察人+样本数(>0 整数),笔数
//   达 minCheckpoints 且相邻间隔(含起点→首检、末检→窗末)不超
//   maxGapDays 才许结案;稀疏观察(头尾各看一眼)逐项点名不采信。
// - 三态分账:clean(无再犯)/ recurrence(同类再犯,观察立即判失败,
//   不许继续观察洗白)/ inconclusive(看不清,须其后 clean 检查点消解,
//   未消解恒挡结案,不拿看不清当没事)。
// - 延期须批:延长观察窗须在原窗结束前申请、批准人不得是责任席、
//   须理由+证据;过期后补延期不采信(防事后改窗),延期次数如实报。
// - 结案独立:结案人不得是责任席、不得是最后一笔检查点观察人,
//   须结案证据;自查自结不采信。
// - 覆盖对账:调用方注入应观察清单,未登记观察的逐项点名 uncovered,
//   分母未注入恒 null 不垫覆盖率;空账恒不通过。
// - 默认关 fail-closed:enabled 默认 false,关着登记/检查/延期/结案直接抛,
//   汇总只读出数但 passed 恒 false。本片纯内存口径模型,不真观察、
//   不真跑、不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。
//   220/221/222 为指挥官报数,本席未独立核验,不进观察判定。

export type AutoAcquireObservationState = 'observing' | 'concluded-clean' | 'failed-recurrence';
export type AutoAcquireCheckpointResult = 'clean' | 'recurrence' | 'inconclusive';

export interface AutoAcquireObservationInput {
  observationId: string;
  deviationId: string;
  /** 防线/根因指针;无指针不进观察(防无的放矢观察)。 */
  preventionRef: string;
  owner: string;
  startedAt: string;
  plannedEndAt: string;
  /** 最少检查点笔数;默认 3 口径起点非定版。 */
  minCheckpoints?: number;
  /** 相邻检查点最大间隔天数;默认 7 口径起点非定版。 */
  maxGapDays?: number;
}

export interface AutoAcquireCheckpoint {
  checkpointId: string;
  at: string;
  observer: string;
  result: AutoAcquireCheckpointResult;
  sampleCount: number;
  evidenceRef: string;
}

export interface AutoAcquireObservationEntry extends Required<Omit<AutoAcquireObservationInput, 'minCheckpoints' | 'maxGapDays'>> {
  minCheckpoints: number;
  maxGapDays: number;
  state: AutoAcquireObservationState;
  checkpoints: AutoAcquireCheckpoint[];
  extensions: { at: string; newEndAt: string; approvedBy: string; reason: string; evidenceRef: string }[];
  concludedBy: string | null;
  concludedAt: string | null;
  concludeEvidenceRef: string | null;
}

export interface AutoAcquireObservationBook {
  enabled: boolean;
  entries: Map<string, AutoAcquireObservationEntry>;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireObservationSummary {
  total: number;
  byState: Record<AutoAcquireObservationState, number>;
  /** 窗未满仍在观察逐项点名(含剩余天数,向上取整)。 */
  observing: { observationId: string; remainingDays: number; checkpoints: number }[];
  /** 窗已满但未结案逐项点名。 */
  awaitingConclusion: string[];
  /** 检查点不足/间隔超限/未消解 inconclusive 逐项点名挡因。 */
  blocked: { observationId: string; reasons: string[] }[];
  /** 再犯判失败逐项点名。 */
  failed: { observationId: string; recurrenceCheckpointIds: string[] }[];
  /** 距上次检查(或起点)超 maxGapDays、该查未查逐项点名。 */
  checkpointOverdue: string[];
  extensionCount: number;
  uncovered: string[];
  coverageRate: number | null;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const RESULTS: readonly AutoAcquireCheckpointResult[] = ['clean', 'recurrence', 'inconclusive'];
const DAY = 86400000;

function parseTime(v: string, field: string): number {
  const t = Date.parse(v);
  if (!v || Number.isNaN(t)) throw new Error(`bad time ${field}: ${v}`);
  return t;
}
function need(v: string, field: string): string {
  if (!v || !v.trim()) throw new Error(`missing ${field}`);
  return v;
}

export function createAutoAcquireObservationBook(enabled = false): AutoAcquireObservationBook {
  return { enabled, entries: new Map(), delivered: false, accepted: false, price: null, chainClosed: false };
}
function assertEnabled(book: AutoAcquireObservationBook): void {
  if (!book.enabled) throw new Error('auto-acquire observation disabled (default off)');
}
function get(book: AutoAcquireObservationBook, id: string): AutoAcquireObservationEntry {
  const e = book.entries.get(id);
  if (!e) throw new Error(`unknown observation ${id}`);
  return e;
}

export function startObservation(book: AutoAcquireObservationBook, input: AutoAcquireObservationInput): AutoAcquireObservationEntry {
  assertEnabled(book);
  need(input.observationId, 'observationId'); need(input.deviationId, 'deviationId');
  need(input.preventionRef, 'preventionRef'); need(input.owner, 'owner');
  const start = parseTime(input.startedAt, 'startedAt');
  if (parseTime(input.plannedEndAt, 'plannedEndAt') <= start) throw new Error('plannedEndAt must be after startedAt');
  const minCheckpoints = input.minCheckpoints ?? 3;
  const maxGapDays = input.maxGapDays ?? 7;
  if (!Number.isInteger(minCheckpoints) || minCheckpoints < 1) throw new Error('bad minCheckpoints');
  if (!(maxGapDays > 0)) throw new Error('bad maxGapDays');
  if (book.entries.has(input.observationId)) throw new Error(`duplicate observation ${input.observationId}`);
  const entry: AutoAcquireObservationEntry = {
    observationId: input.observationId, deviationId: input.deviationId,
    preventionRef: input.preventionRef, owner: input.owner,
    startedAt: input.startedAt, plannedEndAt: input.plannedEndAt,
    minCheckpoints, maxGapDays, state: 'observing', checkpoints: [], extensions: [],
    concludedBy: null, concludedAt: null, concludeEvidenceRef: null,
  };
  book.entries.set(input.observationId, entry);
  return entry;
}

export function recordCheckpoint(
  book: AutoAcquireObservationBook, observationId: string, checkpoint: AutoAcquireCheckpoint,
): AutoAcquireObservationEntry {
  assertEnabled(book);
  const e = get(book, observationId);
  if (e.state !== 'observing') throw new Error(`observation ${observationId} not observing (${e.state})`);
  need(checkpoint.checkpointId, 'checkpointId'); need(checkpoint.observer, 'observer');
  need(checkpoint.evidenceRef, 'evidenceRef');
  if (!RESULTS.includes(checkpoint.result)) throw new Error(`bad result ${checkpoint.result}`);
  if (!Number.isInteger(checkpoint.sampleCount) || checkpoint.sampleCount < 1) throw new Error('bad sampleCount');
  if (e.checkpoints.some((c) => c.checkpointId === checkpoint.checkpointId)) throw new Error(`duplicate checkpoint ${checkpoint.checkpointId}`);
  const at = parseTime(checkpoint.at, 'checkpointAt');
  if (at < parseTime(e.startedAt, 'startedAt')) throw new Error('checkpoint before startedAt');
  if (at > parseTime(e.plannedEndAt, 'plannedEndAt')) throw new Error('checkpoint after plannedEndAt (extend first)');
  const last = e.checkpoints[e.checkpoints.length - 1];
  if (last && at < parseTime(last.at, 'lastCheckpointAt')) throw new Error('checkpoint time goes backwards');
  e.checkpoints.push({ ...checkpoint });
  if (checkpoint.result === 'recurrence') e.state = 'failed-recurrence';
  return e;
}

/** 延期:须在原窗结束前、批准人非责任席、理由+证据双齐;过期补延期不采信。 */
export function extendObservation(
  book: AutoAcquireObservationBook, observationId: string,
  at: string, newEndAt: string, approvedBy: string, reason: string, evidenceRef: string,
): AutoAcquireObservationEntry {
  assertEnabled(book);
  const e = get(book, observationId);
  if (e.state !== 'observing') throw new Error(`observation ${observationId} not observing (${e.state})`);
  need(approvedBy, 'approvedBy'); need(reason, 'reason'); need(evidenceRef, 'evidenceRef');
  if (approvedBy === e.owner) throw new Error('owner cannot approve own extension');
  const atMs = parseTime(at, 'extendAt');
  if (atMs >= parseTime(e.plannedEndAt, 'plannedEndAt')) throw new Error('extension after window end not accepted');
  if (parseTime(newEndAt, 'newEndAt') <= parseTime(e.plannedEndAt, 'plannedEndAt')) throw new Error('newEndAt must extend plannedEndAt');
  e.extensions.push({ at, newEndAt, approvedBy, reason, evidenceRef });
  e.plannedEndAt = newEndAt;
  return e;
}

function blockReasons(e: AutoAcquireObservationEntry, nowMs: number): string[] {
  const reasons: string[] = [];
  if (nowMs < parseTime(e.plannedEndAt, 'plannedEndAt')) reasons.push('window-not-finished');
  if (e.checkpoints.length < e.minCheckpoints) reasons.push(`checkpoints-${e.checkpoints.length}-of-${e.minCheckpoints}`);
  const points = [parseTime(e.startedAt, 'startedAt'),
    ...e.checkpoints.map((c) => parseTime(c.at, 'checkpointAt')),
    parseTime(e.plannedEndAt, 'plannedEndAt')];
  for (let i = 1; i < points.length; i++) {
    if (points[i] - points[i - 1] > e.maxGapDays * DAY) { reasons.push('checkpoint-gap-too-large'); break; }
  }
  const last = e.checkpoints[e.checkpoints.length - 1];
  if (last && last.result === 'inconclusive') reasons.push('inconclusive-unresolved');
  if (e.checkpoints.some((c) => c.result === 'recurrence')) reasons.push('recurrence-recorded');
  return reasons;
}

export function concludeObservation(
  book: AutoAcquireObservationBook, observationId: string,
  by: string, at: string, evidenceRef: string,
): AutoAcquireObservationEntry {
  assertEnabled(book);
  const e = get(book, observationId);
  if (e.state !== 'observing') throw new Error(`observation ${observationId} not observing (${e.state})`);
  need(by, 'concludedBy'); need(evidenceRef, 'concludeEvidenceRef');
  if (by === e.owner) throw new Error('owner cannot conclude own observation');
  const last = e.checkpoints[e.checkpoints.length - 1];
  if (last && by === last.observer) throw new Error('last observer cannot conclude');
  const reasons = blockReasons(e, parseTime(at, 'concludedAt'));
  if (reasons.length > 0) throw new Error(`observation not concludable: ${reasons.join(',')}`);
  e.state = 'concluded-clean'; e.concludedBy = by; e.concludedAt = at; e.concludeEvidenceRef = evidenceRef;
  return e;
}

export function summarizeObservation(
  book: AutoAcquireObservationBook, now: string, expectedObservationIds?: string[],
): AutoAcquireObservationSummary {
  const nowMs = parseTime(now, 'now');
  const byState: Record<AutoAcquireObservationState, number> = {
    observing: 0, 'concluded-clean': 0, 'failed-recurrence': 0,
  };
  const observing: AutoAcquireObservationSummary['observing'] = [];
  const awaitingConclusion: string[] = [];
  const blocked: AutoAcquireObservationSummary['blocked'] = [];
  const failed: AutoAcquireObservationSummary['failed'] = [];
  const checkpointOverdue: string[] = [];
  let extensionCount = 0;
  for (const e of book.entries.values()) {
    byState[e.state]++; extensionCount += e.extensions.length;
    if (e.state === 'failed-recurrence') {
      failed.push({
        observationId: e.observationId,
        recurrenceCheckpointIds: e.checkpoints.filter((c) => c.result === 'recurrence').map((c) => c.checkpointId),
      });
      continue;
    }
    if (e.state !== 'observing') continue;
    const endMs = parseTime(e.plannedEndAt, 'plannedEndAt');
    if (nowMs < endMs) {
      observing.push({
        observationId: e.observationId,
        remainingDays: Math.ceil((endMs - nowMs) / DAY),
        checkpoints: e.checkpoints.length,
      });
      const lastAt = e.checkpoints.length
        ? parseTime(e.checkpoints[e.checkpoints.length - 1].at, 'checkpointAt')
        : parseTime(e.startedAt, 'startedAt');
      if (nowMs - lastAt > e.maxGapDays * DAY) checkpointOverdue.push(e.observationId);
    } else {
      awaitingConclusion.push(e.observationId);
    }
    const reasons = blockReasons(e, nowMs).filter((r) => r !== 'window-not-finished');
    if (reasons.length > 0) blocked.push({ observationId: e.observationId, reasons });
  }
  let uncovered: string[] = [];
  let coverageRate: number | null = null;
  if (expectedObservationIds !== undefined) {
    uncovered = expectedObservationIds.filter((id) => !book.entries.has(id));
    coverageRate = expectedObservationIds.length === 0
      ? null : (expectedObservationIds.length - uncovered.length) / expectedObservationIds.length;
  }
  const total = book.entries.size;
  const passed = book.enabled && total > 0 && observing.length === 0 && awaitingConclusion.length === 0
    && blocked.length === 0 && failed.length === 0 && uncovered.length === 0;
  return {
    total, byState, observing, awaitingConclusion, blocked, failed, checkpointOverdue,
    extensionCount, uncovered, coverageRate, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertObservationPassed(
  book: AutoAcquireObservationBook, now: string, expectedObservationIds?: string[],
): AutoAcquireObservationSummary {
  const s = summarizeObservation(book, now, expectedObservationIds);
  if (!s.passed) throw new Error(`observation not passed: total=${s.total} observing=${s.observing.length} awaiting=${s.awaitingConclusion.length} blocked=${s.blocked.length} failed=${s.failed.length} uncovered=${s.uncovered.length}`);
  return s;
}
