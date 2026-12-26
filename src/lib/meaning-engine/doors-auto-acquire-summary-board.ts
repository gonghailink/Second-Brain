// 数据源自动化获取汇总看板口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官 16:14 原文订正:不是新起
//  炉灶,是现役农场加引擎管线升级成总线触发、会员开关、偏差验收——农场定时器
//  一天四跑推 GitHub 湖,引擎管线 CF Worker 每日一跑 D1 五表 · liudi-new-s5w160-1225)
//
// 本片只建自动化汇总看板口径模型(纯内存汇总),不真跑、不碰 D1、不推仓:
// - 与日/周/月/季/年汇总片分工:五片各管一档判定,本片只把五档判定并排成
//   一张看板——一行一档(档名/周期键/干净否/空否/干净日/不干净日/空日/
//   未销偏差/趋势),一眼看全,不重造判定:逐档直接调对应汇总片取判定
//   (逐档以开关开取真判定,看板开关只管看板放行),不改判、不垫数。
// - 五档周期必须同锚:锚日须落在周内、锚日所在月须等于月键、月须在季内、
//   季须在年内;对不上逐项点名 inconsistency,看板恒不干净,不拿错位周期
//   拼一张假看板。周可跨月界(周与月不要求互含),只核锚点关系。
// - 重叠档不跨档加总:日⊂周/月⊂季⊂年,同一偏差会在多档重复出现,
//   看板绝不把五档未销偏差加总成一个总数(那是五倍双计),只逐档分列,
//   crossHorizonOpenTotal 恒 null 明标不加总。
// - 任一档不干净或空,看板恒不干净,挡因逐档带档名前缀点名;
//   五档全空恒不干净,不拿"没跑所以没偏差"冒充干净看板。
// - 默认关 fail-closed(enabled 默认 false):关着看板照常出数但 boardClean
//   恒 false、放行断言直接抛,不因看板模型建成自动真跑。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

import {
  summarizeAutoAcquireDay,
} from './doors-auto-acquire-daily-summary';
import {
  summarizeAutoAcquireWeek,
  type AutoAcquireDeviationTrend,
} from './doors-auto-acquire-weekly-summary';
import {
  summarizeAutoAcquireMonth,
} from './doors-auto-acquire-monthly-summary';
import {
  summarizeAutoAcquireQuarter,
} from './doors-auto-acquire-quarterly-summary';
import {
  summarizeAutoAcquireYear,
} from './doors-auto-acquire-yearly-summary';
import type { FarmRunReceiptLedger } from './doors-auto-acquire-farm-run-receipt';
import type { PipelineRunReceiptLedger } from './doors-auto-acquire-pipeline-run-receipt';

export type AutoAcquireSummaryHorizon = 'day' | 'week' | 'month' | 'quarter' | 'year';

export interface AutoAcquireSummaryBoardInput {
  /** 看板开关,默认关 fail-closed;关着只出数不放行。 */
  enabled?: boolean;
  farmLedger: FarmRunReceiptLedger;
  pipelineLedger: PipelineRunReceiptLedger;
  /** 锚日 YYYY-MM-DD,日档周期,也是五档同锚核查的锚点。 */
  dayKey: string;
  /** 周起始日 YYYY-MM-DD,锚日须落在该周七日内。 */
  weekStartDayKey: string;
  /** 月份 YYYY-MM,须等于锚日所在月。 */
  monthKey: string;
  /** 季度 YYYY-Q1..YYYY-Q4,月键须在该季三月内。 */
  quarterKey: string;
  /** 年份 YYYY,季键须在该年四季内。 */
  yearKey: string;
}

export interface AutoAcquireSummaryBoardRow {
  horizon: AutoAcquireSummaryHorizon;
  periodKey: string;
  periodStartDayKey: string;
  periodEndDayKey: string;
  /** 该档实际天数,干净日分母恒此数。 */
  daysInPeriod: number;
  clean: boolean;
  empty: boolean;
  cleanDays: number;
  dirtyDays: number;
  emptyDays: number;
  openDeviations: number;
  resolvedDeviations: number;
  /** 日档无序列趋势恒 null,不垫趋势;其余档取对应汇总片趋势。 */
  trend: AutoAcquireDeviationTrend | null;
  blockedReasons: string[];
}

export interface AutoAcquireSummaryBoard {
  dayKey: string;
  enabled: boolean;
  /** 五档固定序 day/week/month/quarter/year,一行一档。 */
  rows: AutoAcquireSummaryBoardRow[];
  cleanHorizons: AutoAcquireSummaryHorizon[];
  dirtyHorizons: AutoAcquireSummaryHorizon[];
  emptyHorizons: AutoAcquireSummaryHorizon[];
  /** 五档周期同锚核查不一致逐项点名,空数组才算同锚。 */
  inconsistencies: string[];
  /**
   * 跨档未销偏差总数恒 null:五档互相重叠,加总即多倍双计,
   * 只逐档分列 openDeviations,不出跨档总数。
   */
  crossHorizonOpenTotal: null;
  /** 五档全空=空看板,恒不干净。 */
  emptyBoard: boolean;
  /** 开关开+五档全干净+五档同锚,才 true。 */
  boardClean: boolean;
  blockedReasons: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/**
 * 自动化汇总看板:日/周/月/季/年五档判定并排一张表。
 * 逐档判定取自对应汇总片不改判,五档周期同锚核查逐项点名,
 * 重叠档偏差不跨档加总,任一档不干净看板恒不干净,默认关恒不放行。
 * boardClean 也只是回执口径对平,不等于已真跑/送达/闭环。
 */
export function summarizeAutoAcquireBoard(
  input: AutoAcquireSummaryBoardInput,
): AutoAcquireSummaryBoard {
  const enabled = input.enabled ?? false;
  const base = { enabled: true, farmLedger: input.farmLedger, pipelineLedger: input.pipelineLedger };
  const day = summarizeAutoAcquireDay({ ...base, dayKey: input.dayKey });
  const week = summarizeAutoAcquireWeek({ ...base, weekStartDayKey: input.weekStartDayKey });
  const month = summarizeAutoAcquireMonth({ ...base, monthKey: input.monthKey });
  const quarter = summarizeAutoAcquireQuarter({ ...base, quarterKey: input.quarterKey });
  const year = summarizeAutoAcquireYear({ ...base, yearKey: input.yearKey });

  const rows: AutoAcquireSummaryBoardRow[] = [
    {
      horizon: 'day',
      periodKey: day.dayKey,
      periodStartDayKey: day.dayKey,
      periodEndDayKey: day.dayKey,
      daysInPeriod: 1,
      clean: day.dayClean,
      empty: day.emptyDay,
      cleanDays: day.dayClean ? 1 : 0,
      dirtyDays: day.dayClean ? 0 : 1,
      emptyDays: day.emptyDay ? 1 : 0,
      openDeviations: day.deviations.openTotal,
      resolvedDeviations: day.deviations.resolvedTotal,
      trend: null,
      blockedReasons: day.blockedReasons,
    },
    {
      horizon: 'week',
      periodKey: `${week.weekStartDayKey}..${week.weekEndDayKey}`,
      periodStartDayKey: week.weekStartDayKey,
      periodEndDayKey: week.weekEndDayKey,
      daysInPeriod: 7,
      clean: week.weekClean,
      empty: week.emptyWeek,
      cleanDays: week.cleanDays,
      dirtyDays: week.dirtyDays,
      emptyDays: week.emptyDays,
      openDeviations: week.deviations.openTotal,
      resolvedDeviations: week.deviations.resolvedTotal,
      trend: week.deviations.trend,
      blockedReasons: week.blockedReasons,
    },
    {
      horizon: 'month',
      periodKey: month.monthKey,
      periodStartDayKey: month.monthStartDayKey,
      periodEndDayKey: month.monthEndDayKey,
      daysInPeriod: month.daysInMonth,
      clean: month.monthClean,
      empty: month.emptyMonth,
      cleanDays: month.cleanDays,
      dirtyDays: month.dirtyDays,
      emptyDays: month.emptyDays,
      openDeviations: month.deviations.openTotal,
      resolvedDeviations: month.deviations.resolvedTotal,
      trend: month.deviations.trend,
      blockedReasons: month.blockedReasons,
    },
    {
      horizon: 'quarter',
      periodKey: quarter.quarterKey,
      periodStartDayKey: quarter.quarterStartDayKey,
      periodEndDayKey: quarter.quarterEndDayKey,
      daysInPeriod: quarter.daysInQuarter,
      clean: quarter.quarterClean,
      empty: quarter.emptyQuarter,
      cleanDays: quarter.cleanDays,
      dirtyDays: quarter.dirtyDays,
      emptyDays: quarter.emptyDays,
      openDeviations: quarter.deviations.openTotal,
      resolvedDeviations: quarter.deviations.resolvedTotal,
      trend: quarter.deviations.trend,
      blockedReasons: quarter.blockedReasons,
    },
    {
      horizon: 'year',
      periodKey: year.yearKey,
      periodStartDayKey: year.yearStartDayKey,
      periodEndDayKey: year.yearEndDayKey,
      daysInPeriod: year.daysInYear,
      clean: year.yearClean,
      empty: year.emptyYear,
      cleanDays: year.cleanDays,
      dirtyDays: year.dirtyDays,
      emptyDays: year.emptyDays,
      openDeviations: year.deviations.openTotal,
      resolvedDeviations: year.deviations.resolvedTotal,
      trend: year.deviations.trend,
      blockedReasons: year.blockedReasons,
    },
  ];

  const inconsistencies: string[] = [];
  if (input.dayKey < week.weekStartDayKey || input.dayKey > week.weekEndDayKey) {
    inconsistencies.push(
      `锚日${input.dayKey}不在周${week.weekStartDayKey}..${week.weekEndDayKey}内`,
    );
  }
  if (input.dayKey.slice(0, 7) !== input.monthKey) {
    inconsistencies.push(`锚日${input.dayKey}所在月不等于月键${input.monthKey}`);
  }
  if (!quarter.monthKeys.includes(input.monthKey)) {
    inconsistencies.push(`月键${input.monthKey}不在季${input.quarterKey}三月内`);
  }
  if (!year.quarterKeys.includes(input.quarterKey)) {
    inconsistencies.push(`季键${input.quarterKey}不在年${input.yearKey}四季内`);
  }

  const cleanHorizons = rows.filter((r) => r.clean).map((r) => r.horizon);
  const dirtyHorizons = rows.filter((r) => !r.clean).map((r) => r.horizon);
  const emptyHorizons = rows.filter((r) => r.empty).map((r) => r.horizon);
  const emptyBoard = emptyHorizons.length === rows.length;
  const blockedReasons: string[] = [];
  if (!enabled) blockedReasons.push('汇总看板开关关(fail-closed)');
  if (emptyBoard) blockedReasons.push('空看板:五档农场与管线均无回执,不算通过');
  for (const item of inconsistencies) {
    blockedReasons.push(`周期不同锚:${item}`);
  }
  for (const row of rows) {
    if (!row.clean) {
      blockedReasons.push(
        `${row.horizon}:${row.periodKey}不干净(未销偏差${row.openDeviations})${row.empty ? ':空档' : ''}`,
      );
    }
  }
  return {
    dayKey: input.dayKey,
    enabled,
    rows,
    cleanHorizons,
    dirtyHorizons,
    emptyHorizons,
    inconsistencies,
    crossHorizonOpenTotal: null,
    emptyBoard,
    boardClean: blockedReasons.length === 0 && cleanHorizons.length === rows.length,
    blockedReasons,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 看板放行断言:不干净直接抛并逐项点名挡因,不垫放行。 */
export function assertAutoAcquireBoardClean(board: AutoAcquireSummaryBoard): void {
  if (!board.boardClean) {
    throw new Error(
      `auto-acquire-summary-board: board ${board.dayKey} not clean: ${board.blockedReasons.join('; ')}`,
    );
  }
}

export const AUTO_ACQUIRE_SUMMARY_BOARD_SNAPSHOT = {
  horizons: ['day', 'week', 'month', 'quarter', 'year'],
  boardRule: 'five-horizons-one-row-each-verdicts-taken-from-summary-slices-unchanged',
  anchorRule: 'anchor-day-in-week-anchor-month-equals-month-key-month-in-quarter-quarter-in-year',
  deviationRule: 'overlapping-horizons-listed-separately-cross-horizon-total-always-null-no-double-count',
  boardCleanRule: 'switch-on-all-five-horizons-clean-same-anchor-empty-board-never-passes',
  defaultEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;
