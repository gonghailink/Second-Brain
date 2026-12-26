// 数据源自动化获取防重演口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收 · liudi-new-s5w167-1225)
//
// 与根因片(root-cause)/重开片(reopen)的分工:根因片管偏差为什么发生,
// 重开片管修好的又坏时怎样翻案;本片管防重演——根因确认后立什么防线、
// 防线装没装上、装上后观察期内有没有同类再犯。修好一次≠不会再犯:
// - 防线四类分账:guard(硬闸/校验挡住)/ test(回归测试钉住)/
//   monitor(哨兵/告警盯住)/ process(流程/清单防漏);每条防线须绑
//   deviationId+rootCauseRef+责任席+期限,无根因指针不立防线(防拍脑袋加闸)。
// - 装上须证据:implemented 须证据指针+装上时刻,装上人不得是核验人;
//   verified 须独立核验证据,自装自验不采信;未装/逾期未装逐项点名。
// - 观察期如实报:核验后进入观察窗(可配,默认 14 天口径起点非定版),
//   窗内同 rootCauseRef 再犯逐项点名 recurrence,防线判失效须重立新防线,
//   不许把再犯悄悄记成新偏差了事;观察窗未满恒 observing 不冒充已防住。
// - 防线过期复核:防线有 reviewDueAt,过期未复核逐项点名 stale,
//   复核须证据且复核人不得是装上人;过期防线不算有效防线。
// - 覆盖对账:调用方注入已确认根因清单,无防线覆盖的根因逐项点名
//   uncoveredRootCauses;分母未注入恒 null 不垫覆盖率;空账恒不通过。
// - 默认关 fail-closed:enabled 默认 false,关着登记/装上/核验/复核直接抛,
//   汇总只读出数但 passed 恒 false。本片纯内存口径模型,不真装闸、
//   不真跑、不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。
//   220/221/222 为指挥官报数,本席未独立核验,不进防重演判定。

export type AutoAcquirePreventionKind = 'guard' | 'test' | 'monitor' | 'process';
export type AutoAcquirePreventionState = 'planned' | 'implemented' | 'verified' | 'failed';

export interface AutoAcquirePreventionInput {
  preventionId: string;
  deviationId: string;
  /** 已确认根因指针;空串不立防线。 */
  rootCauseRef: string;
  kind: AutoAcquirePreventionKind;
  owner: string;
  plannedAt: string;
  dueAt: string;
  reviewDueAt: string;
}

export interface AutoAcquirePreventionEntry extends AutoAcquirePreventionInput {
  state: AutoAcquirePreventionState;
  implementedBy: string | null;
  implementedAt: string | null;
  implementEvidenceRef: string | null;
  verifiedBy: string | null;
  verifiedAt: string | null;
  verifyEvidenceRef: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewEvidenceRef: string | null;
  recurrenceRefs: string[];
}

export interface AutoAcquirePreventionBook {
  enabled: boolean;
  entries: Map<string, AutoAcquirePreventionEntry>;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquirePreventionOptions {
  /** 核验后观察窗天数;默认 14 口径起点非定版。 */
  observationDays?: number;
}

export interface AutoAcquirePreventionSummary {
  total: number;
  byKind: Record<AutoAcquirePreventionKind, number>;
  byState: Record<AutoAcquirePreventionState, number>;
  /** 未装上逐项点名(含逾期标记)。 */
  notImplemented: { preventionId: string; overdue: boolean }[];
  /** 已装未核验逐项点名。 */
  notVerified: string[];
  /** 观察窗未满逐项点名,不冒充已防住。 */
  observing: string[];
  /** 观察窗内同根因再犯、防线失效逐项点名。 */
  failed: { preventionId: string; recurrenceRefs: string[] }[];
  /** 过期未复核逐项点名。 */
  stale: string[];
  /** 已确认根因无防线覆盖逐项点名;未注入清单为空数组且覆盖率 null。 */
  uncoveredRootCauses: string[];
  coverageRate: number | null;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const KINDS: readonly AutoAcquirePreventionKind[] = ['guard', 'test', 'monitor', 'process'];

function parseTime(v: string, field: string): number {
  const t = Date.parse(v);
  if (!v || Number.isNaN(t)) throw new Error(`bad time ${field}: ${v}`);
  return t;
}
function need(v: string, field: string): string {
  if (!v || !v.trim()) throw new Error(`missing ${field}`);
  return v;
}

export function createAutoAcquirePreventionBook(enabled = false): AutoAcquirePreventionBook {
  return { enabled, entries: new Map(), delivered: false, accepted: false, price: null, chainClosed: false };
}

function assertEnabled(book: AutoAcquirePreventionBook): void {
  if (!book.enabled) throw new Error('auto-acquire prevention disabled (default off)');
}
function get(book: AutoAcquirePreventionBook, id: string): AutoAcquirePreventionEntry {
  const e = book.entries.get(id);
  if (!e) throw new Error(`unknown prevention ${id}`);
  return e;
}

export function planPrevention(book: AutoAcquirePreventionBook, input: AutoAcquirePreventionInput): AutoAcquirePreventionEntry {
  assertEnabled(book);
  need(input.preventionId, 'preventionId'); need(input.deviationId, 'deviationId');
  need(input.rootCauseRef, 'rootCauseRef'); need(input.owner, 'owner');
  if (!KINDS.includes(input.kind)) throw new Error(`bad kind ${input.kind}`);
  const planned = parseTime(input.plannedAt, 'plannedAt');
  if (parseTime(input.dueAt, 'dueAt') < planned) throw new Error('dueAt before plannedAt');
  if (parseTime(input.reviewDueAt, 'reviewDueAt') < planned) throw new Error('reviewDueAt before plannedAt');
  if (book.entries.has(input.preventionId)) throw new Error(`duplicate prevention ${input.preventionId}`);
  const entry: AutoAcquirePreventionEntry = {
    ...input, state: 'planned', implementedBy: null, implementedAt: null, implementEvidenceRef: null,
    verifiedBy: null, verifiedAt: null, verifyEvidenceRef: null,
    reviewedBy: null, reviewedAt: null, reviewEvidenceRef: null, recurrenceRefs: [],
  };
  book.entries.set(input.preventionId, entry);
  return entry;
}

export function implementPrevention(book: AutoAcquirePreventionBook, preventionId: string, by: string, at: string, evidenceRef: string): AutoAcquirePreventionEntry {
  assertEnabled(book);
  const e = get(book, preventionId);
  need(by, 'implementedBy'); need(evidenceRef, 'implementEvidenceRef');
  if (e.state !== 'planned') throw new Error(`prevention ${preventionId} not planned (${e.state})`);
  if (parseTime(at, 'implementedAt') < parseTime(e.plannedAt, 'plannedAt')) throw new Error('implementedAt before plannedAt');
  e.state = 'implemented'; e.implementedBy = by; e.implementedAt = at; e.implementEvidenceRef = evidenceRef;
  return e;
}

export function verifyPrevention(book: AutoAcquirePreventionBook, preventionId: string, by: string, at: string, evidenceRef: string): AutoAcquirePreventionEntry {
  assertEnabled(book);
  const e = get(book, preventionId);
  need(by, 'verifiedBy'); need(evidenceRef, 'verifyEvidenceRef');
  if (e.state !== 'implemented') throw new Error(`prevention ${preventionId} not implemented (${e.state})`);
  if (by === e.implementedBy) throw new Error('self-verification not accepted');
  if (parseTime(at, 'verifiedAt') < parseTime(e.implementedAt!, 'implementedAt')) throw new Error('verifiedAt before implementedAt');
  e.state = 'verified'; e.verifiedBy = by; e.verifiedAt = at; e.verifyEvidenceRef = evidenceRef;
  return e;
}

/** 观察期内同根因再犯:防线判失效,须重立新防线;再犯证据必填。 */
export function recordRecurrence(book: AutoAcquirePreventionBook, preventionId: string, recurrenceRef: string, at: string): AutoAcquirePreventionEntry {
  assertEnabled(book);
  const e = get(book, preventionId);
  need(recurrenceRef, 'recurrenceRef');
  if (e.state !== 'verified') throw new Error(`prevention ${preventionId} not verified (${e.state})`);
  if (parseTime(at, 'recurrenceAt') < parseTime(e.verifiedAt!, 'verifiedAt')) throw new Error('recurrence before verifiedAt');
  e.state = 'failed'; e.recurrenceRefs.push(recurrenceRef);
  return e;
}

export function reviewPrevention(book: AutoAcquirePreventionBook, preventionId: string, by: string, at: string, evidenceRef: string): AutoAcquirePreventionEntry {
  assertEnabled(book);
  const e = get(book, preventionId);
  need(by, 'reviewedBy'); need(evidenceRef, 'reviewEvidenceRef');
  if (e.state !== 'verified') throw new Error(`prevention ${preventionId} not verified (${e.state})`);
  if (by === e.implementedBy) throw new Error('implementer cannot review own prevention');
  if (parseTime(at, 'reviewedAt') < parseTime(e.verifiedAt!, 'verifiedAt')) throw new Error('reviewedAt before verifiedAt');
  e.reviewedBy = by; e.reviewedAt = at; e.reviewEvidenceRef = evidenceRef;
  return e;
}

export function summarizePrevention(
  book: AutoAcquirePreventionBook,
  now: string,
  confirmedRootCauses?: string[],
  options: AutoAcquirePreventionOptions = {},
): AutoAcquirePreventionSummary {
  const nowMs = parseTime(now, 'now');
  const obsDays = options.observationDays ?? 14;
  if (!(obsDays > 0)) throw new Error('bad observationDays');
  const byKind: Record<AutoAcquirePreventionKind, number> = { guard: 0, test: 0, monitor: 0, process: 0 };
  const byState: Record<AutoAcquirePreventionState, number> = { planned: 0, implemented: 0, verified: 0, failed: 0 };
  const notImplemented: { preventionId: string; overdue: boolean }[] = [];
  const notVerified: string[] = []; const observing: string[] = [];
  const failed: { preventionId: string; recurrenceRefs: string[] }[] = [];
  const stale: string[] = [];
  for (const e of book.entries.values()) {
    byKind[e.kind]++; byState[e.state]++;
    if (e.state === 'planned') notImplemented.push({ preventionId: e.preventionId, overdue: nowMs > parseTime(e.dueAt, 'dueAt') });
    if (e.state === 'implemented') notVerified.push(e.preventionId);
    if (e.state === 'verified') {
      const obsEnd = parseTime(e.verifiedAt!, 'verifiedAt') + obsDays * 86400000;
      if (nowMs < obsEnd) observing.push(e.preventionId);
      const reviewBase = e.reviewedAt ? parseTime(e.reviewedAt, 'reviewedAt') : null;
      if (nowMs > parseTime(e.reviewDueAt, 'reviewDueAt') && (reviewBase === null || reviewBase < parseTime(e.reviewDueAt, 'reviewDueAt'))) stale.push(e.preventionId);
    }
    if (e.state === 'failed') failed.push({ preventionId: e.preventionId, recurrenceRefs: [...e.recurrenceRefs] });
  }
  let uncoveredRootCauses: string[] = [];
  let coverageRate: number | null = null;
  if (confirmedRootCauses !== undefined) {
    const covered = new Set([...book.entries.values()].filter((e) => e.state === 'verified').map((e) => e.rootCauseRef));
    uncoveredRootCauses = confirmedRootCauses.filter((r) => !covered.has(r));
    coverageRate = confirmedRootCauses.length === 0 ? null : (confirmedRootCauses.length - uncoveredRootCauses.length) / confirmedRootCauses.length;
  }
  const total = book.entries.size;
  const passed = book.enabled && total > 0 && notImplemented.length === 0 && notVerified.length === 0
    && observing.length === 0 && failed.length === 0 && stale.length === 0 && uncoveredRootCauses.length === 0;
  return {
    total, byKind, byState, notImplemented, notVerified, observing, failed, stale,
    uncoveredRootCauses, coverageRate, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertPreventionPassed(book: AutoAcquirePreventionBook, now: string, confirmedRootCauses?: string[], options?: AutoAcquirePreventionOptions): AutoAcquirePreventionSummary {
  const s = summarizePrevention(book, now, confirmedRootCauses, options);
  if (!s.passed) throw new Error(`prevention not passed: total=${s.total} notImplemented=${s.notImplemented.length} notVerified=${s.notVerified.length} observing=${s.observing.length} failed=${s.failed.length} stale=${s.stale.length} uncovered=${s.uncoveredRootCauses.length}`);
  return s;
}
