// 意义引擎源窗口口径 · 真接线新功能片 (liudi-new-s2w101-1225, 2026-12-25)
//
// 管"源方现在开没开窗、这一窗还剩多久、拟抓时长装不装得下":
// 与调度分工——调度管下一轮何时到期与错过欠账,本片管源方
// 官方开放时段本身;与速率分工——速率管滚动窗内打了多少次,
// 本片管钟面时段许不许打;与队列/并发分工——那两片管等待与
// 在飞名额,本片管窗外恒不许开抓。
// - 开放窗按 UTC 星期+分钟登记:[startMinute,endMinute) 左闭
//   右开,恰到开窗时刻算开、恰到关窗时刻算关。endMinute 小于
//   startMinute 为跨夜窗(次日关),与调度片禁跨夜不同——源方
//   夜间开放是真事,本片如实支持;起止相等含义含糊直接抛,
//   全天开放须拆窗登记不猜。重叠/相接的窗合并算剩余时长,
//   不拿一扇窗的关时刻冒充整段开放的终点。
// - 黑窗覆盖开放窗:维护/禁抓黑窗 [startsAt,endsAt) 在场时
//   即使开放窗内也恒挡,状态明标 blackout 不混称 closed;
//   下一可开时刻取黑窗结束与下一开放窗两者对齐后的首个
//   真可开时刻,不拿黑窗结束冒充能开(那时窗可能已关)。
// - 剩余时长与拟抓时长对账:窗内剩余不足 plannedDurationMs
//   恒挡并点名 insufficient-window-remaining,下一可开时刻
//   报下一窗,不许贴着关窗开抓到一半被源方掐断;剩余进入
//   warnClosingMs 预警带明标 closing-soon,还能抓但不算
//   passed,不掩盖快关窗了。
// - 窗外报下一开窗:closed 时 nextAllowedAt 为地平线内首个
//   真可开时刻(跳过被黑窗盖住的开窗点);地平线内无可开
//   时刻恒 null 并点名,不编造时刻。
// - 证据必填防双计:每扇窗/黑窗须 id+sourceId+evidenceRef,
//   id 重复/异源混入/坏星期/坏分钟/黑窗起止倒置直接抛,
//   不拿别源的开放时段垫本源的账。无开放窗登记恒
//   unknown-no-evidence 不通过——没登记≠全天开放。
// - 参数全可配不写死:默认值只是口径起点不冒充定版数值;
//   坏预警带/坏地平线/坏拟抓时长直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常
//   (开/关/黑窗/剩余/下一时刻照常点名)但 fetchAllowed 恒
//   false、passed 恒 false、断言恒抛,不垫放行。
// - 本片只判读窗口不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进窗口账
//   冒充实测。

export interface SourceOpenWindow {
  windowId: string;
  sourceId: string;
  /** UTC 星期 0(周日)..6(周六),至少一天,不许重复。 */
  daysOfWeek: number[];
  /** UTC 分钟 0..1439,左闭。 */
  startMinute: number;
  /** UTC 分钟 1..1440,右开;小于 startMinute 为跨夜窗。 */
  endMinute: number;
  evidenceRef: string;
}

export interface SourceBlackout {
  blackoutId: string;
  sourceId: string;
  startsAt: string;
  endsAt: string;
  evidenceRef: string;
}

export interface SourceWindowInput {
  sourceId: string;
  windows: SourceOpenWindow[];
  blackouts?: SourceBlackout[];
  /** 拟抓时长,可注入须非负整数;默认 0。 */
  plannedDurationMs?: number;
  now: string;
}

export interface SourceWindowConfig {
  /** 窗内剩余 <= 此值标 closing-soon,可配须非负整数;默认 15 分钟只是口径起点。 */
  warnClosingMs?: number;
  /** 向后找下一可开时刻的地平线天数,可配正整数;默认 14 只是口径起点。 */
  horizonDays?: number;
}

export type SourceWindowState =
  | 'open'
  | 'closing-soon'
  | 'closed'
  | 'blackout'
  | 'unknown-no-evidence';

export interface SourceWindowSummary {
  enabled: boolean;
  sourceId: string;
  state: SourceWindowState;
  plannedDurationMs: number;
  /** 当前开放段关窗时刻;不在窗内恒 null。 */
  currentWindowEndsAt: string | null;
  /** 当前开放段剩余毫秒;不在窗内恒 null,不垫 0 冒充。 */
  remainingMs: number | null;
  /** 拟抓时长装得下当前剩余;不在窗内恒 false。 */
  plannedFits: boolean;
  activeBlackoutIds: string[];
  /** 关着/窗外/黑窗/装不下恒 false,不垫放行。 */
  fetchAllowed: boolean;
  /** 下一可开时刻;可开恒为 now,地平线内无恒 null 不编造。 */
  nextAllowedAt: string | null;
  blockers: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface SourceWindowBatchSummary {
  enabled: boolean;
  total: number;
  openSourceIds: string[];
  closingSoonSourceIds: string[];
  closedSourceIds: string[];
  blackoutSourceIds: string[];
  unknownSourceIds: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const SOURCE_WINDOW_SNAPSHOT = {
  defaultEnabled: false,
  states: ['open', 'closing-soon', 'closed', 'blackout', 'unknown-no-evidence'],
  evidenceRequired: true,
  emptyIsPass: false,
  overnightWindowSupported: true,
  blackoutOverridesOpenWindow: true,
  defaultWarnClosingMs: 15 * 60 * 1000,
  defaultHorizonDays: 14,
  commanderReportedDoors: [220, 221, 222],
  independentlyVerified: false,
  repaired: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

interface Interval {
  startMs: number;
  endMs: number;
}

function nonNegativeInt(value: number, name: string): number {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`source-window: invalid ${name} ${value}`);
  }
  return value;
}

function validateWindows(input: SourceWindowInput): void {
  const seen = new Set<string>();
  for (const w of input.windows) {
    if (!w.windowId || !w.windowId.trim()) {
      throw new Error('source-window: windowId required');
    }
    if (seen.has(w.windowId)) {
      throw new Error(`source-window: duplicate windowId ${w.windowId}, no double counting`);
    }
    seen.add(w.windowId);
    if (w.sourceId !== input.sourceId) {
      throw new Error(
        `source-window: foreign source window ${w.windowId} (${w.sourceId}) in ${input.sourceId} ledger`,
      );
    }
    if (!w.evidenceRef || !w.evidenceRef.trim()) {
      throw new Error(`source-window: evidenceRef required for ${w.windowId}, no evidence no counting`);
    }
    if (!Array.isArray(w.daysOfWeek) || w.daysOfWeek.length === 0) {
      throw new Error(`source-window: daysOfWeek required for ${w.windowId}`);
    }
    const days = new Set<number>();
    for (const day of w.daysOfWeek) {
      if (!Number.isInteger(day) || day < 0 || day > 6) {
        throw new Error(`source-window: invalid dayOfWeek ${day} for ${w.windowId}`);
      }
      if (days.has(day)) {
        throw new Error(`source-window: duplicate dayOfWeek ${day} for ${w.windowId}`);
      }
      days.add(day);
    }
    if (!Number.isInteger(w.startMinute) || w.startMinute < 0 || w.startMinute > 1439) {
      throw new Error(`source-window: invalid startMinute ${w.startMinute} for ${w.windowId}`);
    }
    if (!Number.isInteger(w.endMinute) || w.endMinute < 1 || w.endMinute > 1440) {
      throw new Error(`source-window: invalid endMinute ${w.endMinute} for ${w.windowId}`);
    }
    if (w.endMinute === w.startMinute) {
      throw new Error(
        `source-window: ambiguous window ${w.windowId} startMinute=endMinute=${w.startMinute}, split full-day into explicit windows`,
      );
    }
  }
}

function validateBlackouts(input: SourceWindowInput): Interval[] & { ids: string[] } {
  const seen = new Set<string>();
  const intervals: Interval[] = [];
  const ids: string[] = [];
  for (const b of input.blackouts ?? []) {
    if (!b.blackoutId || !b.blackoutId.trim()) {
      throw new Error('source-window: blackoutId required');
    }
    if (seen.has(b.blackoutId)) {
      throw new Error(`source-window: duplicate blackoutId ${b.blackoutId}, no double counting`);
    }
    seen.add(b.blackoutId);
    if (b.sourceId !== input.sourceId) {
      throw new Error(
        `source-window: foreign source blackout ${b.blackoutId} (${b.sourceId}) in ${input.sourceId} ledger`,
      );
    }
    if (!b.evidenceRef || !b.evidenceRef.trim()) {
      throw new Error(`source-window: evidenceRef required for ${b.blackoutId}, no evidence no counting`);
    }
    const startMs = Date.parse(b.startsAt);
    const endMs = Date.parse(b.endsAt);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
      throw new Error(`source-window: invalid blackout range for ${b.blackoutId}`);
    }
    if (endMs <= startMs) {
      throw new Error(`source-window: blackout ${b.blackoutId} endsAt must be after startsAt`);
    }
    intervals.push({ startMs, endMs });
    ids.push(b.blackoutId);
  }
  return Object.assign(intervals, { ids });
}

/** 生成 [now-2天, now+horizon] 内开放段并合并重叠/相接段。 */
function mergedOpenIntervals(
  windows: SourceOpenWindow[],
  nowMs: number,
  horizonDays: number,
): Interval[] {
  const dayStart = new Date(nowMs);
  dayStart.setUTCHours(0, 0, 0, 0);
  const baseMs = dayStart.getTime();
  const raw: Interval[] = [];
  for (let offset = -2; offset <= horizonDays; offset += 1) {
    const dateMs = baseMs + offset * DAY_MS;
    const weekday = new Date(dateMs).getUTCDay();
    for (const w of windows) {
      if (!w.daysOfWeek.includes(weekday)) continue;
      const startMs = dateMs + w.startMinute * MINUTE_MS;
      const endMs =
        dateMs + w.endMinute * MINUTE_MS + (w.endMinute < w.startMinute ? DAY_MS : 0);
      raw.push({ startMs, endMs });
    }
  }
  raw.sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs);
  const merged: Interval[] = [];
  for (const interval of raw) {
    const last = merged[merged.length - 1];
    if (last && interval.startMs <= last.endMs) {
      last.endMs = Math.max(last.endMs, interval.endMs);
    } else {
      merged.push({ ...interval });
    }
  }
  return merged;
}

function inAny(intervals: Interval[], tMs: number): boolean {
  return intervals.some((i) => tMs >= i.startMs && tMs < i.endMs);
}

/** floorMs 起地平线内首个真可开时刻:在开放段内且不在黑窗内。 */
function nextOpenMs(
  openIntervals: Interval[],
  blackouts: Interval[],
  floorMs: number,
  horizonEndMs: number,
): number | null {
  const candidates = new Set<number>();
  for (const i of openIntervals) if (i.startMs >= floorMs) candidates.add(i.startMs);
  for (const b of blackouts) if (b.endMs >= floorMs) candidates.add(b.endMs);
  if (inAny(openIntervals, floorMs) && !inAny(blackouts, floorMs)) candidates.add(floorMs);
  for (const tMs of [...candidates].sort((a, b) => a - b)) {
    if (tMs > horizonEndMs) break;
    if (inAny(openIntervals, tMs) && !inAny(blackouts, tMs)) return tMs;
  }
  return null;
}

export function evaluateSourceWindow(
  input: SourceWindowInput,
  config: SourceWindowConfig = {},
  enabled = false,
): SourceWindowSummary {
  if (!input.sourceId || !input.sourceId.trim()) {
    throw new Error('source-window: sourceId required');
  }
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) {
    throw new Error(`source-window: invalid now for ${input.sourceId}`);
  }
  const plannedDurationMs = nonNegativeInt(input.plannedDurationMs ?? 0, 'plannedDurationMs');
  const warnClosingMs = nonNegativeInt(
    config.warnClosingMs ?? SOURCE_WINDOW_SNAPSHOT.defaultWarnClosingMs,
    'warnClosingMs',
  );
  const horizonDays = config.horizonDays ?? SOURCE_WINDOW_SNAPSHOT.defaultHorizonDays;
  if (!Number.isInteger(horizonDays) || horizonDays <= 0) {
    throw new Error(`source-window: invalid horizonDays ${horizonDays}`);
  }
  validateWindows(input);
  const blackoutIntervals = validateBlackouts(input);
  const activeBlackoutIds = blackoutIntervals.ids.filter((_, idx) => {
    const b = blackoutIntervals[idx];
    return nowMs >= b.startMs && nowMs < b.endMs;
  });

  const base = {
    enabled,
    sourceId: input.sourceId,
    plannedDurationMs,
    activeBlackoutIds,
    delivered: false as const,
    accepted: false as const,
    price: null,
    chainClosed: false as const,
  };

  if (input.windows.length === 0) {
    return {
      ...base,
      state: 'unknown-no-evidence',
      currentWindowEndsAt: null,
      remainingMs: null,
      plannedFits: false,
      fetchAllowed: false,
      nextAllowedAt: null,
      blockers: ['no-evidence', ...(enabled ? [] : ['disabled-fail-closed'])],
      passed: false,
    };
  }

  const openIntervals = mergedOpenIntervals(input.windows, nowMs, horizonDays);
  const horizonEndMs = nowMs + horizonDays * DAY_MS;
  const current = openIntervals.find((i) => nowMs >= i.startMs && nowMs < i.endMs) ?? null;
  const blockers: string[] = [];
  if (!enabled) blockers.push('disabled-fail-closed');

  if (activeBlackoutIds.length > 0) {
    const next = nextOpenMs(openIntervals, blackoutIntervals, nowMs, horizonEndMs);
    return {
      ...base,
      state: 'blackout',
      currentWindowEndsAt: current ? new Date(current.endMs).toISOString() : null,
      remainingMs: current ? current.endMs - nowMs : null,
      plannedFits: false,
      fetchAllowed: false,
      nextAllowedAt: next === null ? null : new Date(next).toISOString(),
      blockers: [
        'blackout-active',
        ...(next === null ? ['no-open-within-horizon'] : []),
        ...blockers,
      ],
      passed: false,
    };
  }

  if (!current) {
    const next = nextOpenMs(openIntervals, blackoutIntervals, nowMs, horizonEndMs);
    return {
      ...base,
      state: 'closed',
      currentWindowEndsAt: null,
      remainingMs: null,
      plannedFits: false,
      fetchAllowed: false,
      nextAllowedAt: next === null ? null : new Date(next).toISOString(),
      blockers: [
        'window-closed',
        ...(next === null ? ['no-open-within-horizon'] : []),
        ...blockers,
      ],
      passed: false,
    };
  }

  const remainingMs = current.endMs - nowMs;
  const plannedFits = plannedDurationMs <= remainingMs;
  const closingSoon = remainingMs <= warnClosingMs;
  if (!plannedFits) {
    const next = nextOpenMs(openIntervals, blackoutIntervals, current.endMs, horizonEndMs);
    return {
      ...base,
      state: 'closing-soon',
      currentWindowEndsAt: new Date(current.endMs).toISOString(),
      remainingMs,
      plannedFits: false,
      fetchAllowed: false,
      nextAllowedAt: next === null ? null : new Date(next).toISOString(),
      blockers: [
        'insufficient-window-remaining',
        ...(next === null ? ['no-open-within-horizon'] : []),
        ...blockers,
      ],
      passed: false,
    };
  }

  return {
    ...base,
    state: closingSoon ? 'closing-soon' : 'open',
    currentWindowEndsAt: new Date(current.endMs).toISOString(),
    remainingMs,
    plannedFits: true,
    fetchAllowed: enabled,
    nextAllowedAt: new Date(nowMs).toISOString(),
    blockers,
    passed: enabled && !closingSoon,
  };
}

export function assertSourceWindowFetchAllowed(
  summary: SourceWindowSummary,
  enabled = false,
): void {
  if (!enabled || !summary.enabled) {
    throw new Error('source-window: fail-closed, source window gate disabled');
  }
  if (!summary.fetchAllowed) {
    throw new Error(
      `source-window: ${summary.sourceId} fetch not allowed (state=${summary.state}, remainingMs=${summary.remainingMs}, plannedDurationMs=${summary.plannedDurationMs}, nextAllowedAt=${summary.nextAllowedAt}, blockers=${summary.blockers.join(',')})`,
    );
  }
}

export function summarizeSourceWindows(
  summaries: SourceWindowSummary[],
  enabled = false,
): SourceWindowBatchSummary {
  const ids = summaries.map((s) => s.sourceId);
  if (new Set(ids).size !== ids.length) {
    throw new Error('source-window: duplicate sourceId in batch');
  }
  const by = (state: SourceWindowState) =>
    summaries.filter((s) => s.state === state).map((s) => s.sourceId);
  const openSourceIds = by('open');
  return {
    enabled,
    total: summaries.length,
    openSourceIds,
    closingSoonSourceIds: by('closing-soon'),
    closedSourceIds: by('closed'),
    blackoutSourceIds: by('blackout'),
    unknownSourceIds: by('unknown-no-evidence'),
    passed: enabled && summaries.length > 0 && openSourceIds.length === summaries.length,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
