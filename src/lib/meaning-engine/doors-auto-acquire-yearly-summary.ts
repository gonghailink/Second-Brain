// 数据源自动化获取年汇总口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官 16:14 原文订正:不是新起
//  炉灶,是现役农场加引擎管线升级成总线触发、会员开关、偏差验收——农场定时器
//  一天四跑推 GitHub 湖,引擎管线 CF Worker 每日一跑 D1 五表 · liudi-new-s5w159-1225)
//
// 本片只建自动化年汇总口径模型(纯内存汇总),不真跑、不碰 D1、不推仓:
// - 与日/周/月/季汇总片分工:日管同一 dayKey,周管连续七日,月管整月,
//   季管整季三月,本片只把 yearKey(YYYY)整年四季逐日判定汇总成一张年汇总——
//   干净日计数(分母恒当年实际天数 365/366,闰年二月 29 日如实计,空日逐日
//   点名不剔除)+偏差趋势(逐日未销序列分类 rising/falling/flat/zero-flat/
//   mixed,不拿年合计掩盖逐日走势)+按季分段计数(四段逐季报干净/不干净/
//   空日与未销,不跨季凑平)+逐月未销十二数分列。
// - 年汇总不重造判定:逐季直接调季汇总片取判定(逐季以开关开取真判定,
//   年开关只管年放行),汇总层不改判、不垫数;任一日不干净,年恒不干净,
//   挡因逐季带 quarterKey 前缀点名,逐月逐日明细保留在季段内。
// - 空年不通过:整年全空恒不干净,不拿"没跑所以没偏差"冒充干净年;
//   缺日(空日)逐日点名,不从分母里剔除凑干净率。
// - 默认关 fail-closed(enabled 默认 false):关着汇总照常出数但 yearClean
//   恒 false、放行断言直接抛,不因汇总模型建成自动真跑。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

import {
  summarizeAutoAcquireQuarter,
  type AutoAcquireQuarterlySummary,
} from './doors-auto-acquire-quarterly-summary';
import type { FarmRunReceiptLedger } from './doors-auto-acquire-farm-run-receipt';
import type { PipelineRunReceiptLedger } from './doors-auto-acquire-pipeline-run-receipt';

export type AutoAcquireYearlyDeviationTrend =
  | 'zero-flat'
  | 'flat'
  | 'rising'
  | 'falling'
  | 'mixed';

export interface AutoAcquireYearlySummaryInput {
  /** 年汇总开关,默认关 fail-closed;关着只出数不放行。 */
  enabled?: boolean;
  farmLedger: FarmRunReceiptLedger;
  pipelineLedger: PipelineRunReceiptLedger;
  /** 年份 YYYY,整年四季逐日汇总。 */
  yearKey: string;
}

export interface AutoAcquireYearlyQuarterSegment {
  /** 段序从 1 起,年内四季逐季一段。 */
  segmentIndex: number;
  quarterKey: string;
  quarterStartDayKey: string;
  quarterEndDayKey: string;
  daysInQuarter: number;
  quarterClean: boolean;
  emptyQuarter: boolean;
  cleanDays: number;
  dirtyDays: number;
  emptyDays: number;
  cleanMonths: number;
  openDeviations: number;
  resolvedDeviations: number;
  dirtyMonthKeys: string[];
  emptyMonthKeys: string[];
}

export interface AutoAcquireYearlySummary {
  yearKey: string;
  yearStartDayKey: string;
  yearEndDayKey: string;
  quarterKeys: string[];
  monthKeys: string[];
  /** 当年实际天数(365/366,闰年二月29日),干净日分母恒此数。 */
  daysInYear: number;
  leapYear: boolean;
  enabled: boolean;
  quarterSegments: AutoAcquireYearlyQuarterSegment[];
  cleanDays: number;
  dirtyDays: number;
  emptyDays: number;
  cleanQuarters: number;
  dirtyQuarterKeys: string[];
  emptyQuarterKeys: string[];
  cleanMonths: number;
  dirtyMonthKeys: string[];
  emptyMonthKeys: string[];
  deviations: {
    dailyOpenTotals: number[];
    monthlyOpenTotals: number[];
    quarterlyOpenTotals: number[];
    openTotal: number;
    openFarm: number;
    openPipeline: number;
    resolvedTotal: number;
    trend: AutoAcquireYearlyDeviationTrend;
    deltaLastMinusFirst: number;
    peakOpenTotal: number;
    peakDayKeys: string[];
  };
  emptyYear: boolean;
  yearClean: boolean;
  blockedReasons: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function parseYearKey(yearKey: string): { year: number; quarterKeys: string[]; monthKeys: string[] } {
  if (!/^\d{4}$/.test(yearKey)) {
    throw new Error(`auto-acquire-yearly-summary: invalid yearKey ${yearKey}`);
  }
  const year = Number(yearKey);
  const quarterKeys = [1, 2, 3, 4].map((q) => `${year}-Q${q}`);
  const monthKeys = Array.from({ length: 12 }, (_, i) =>
    `${year}-${String(i + 1).padStart(2, '0')}`,
  );
  return { year, quarterKeys, monthKeys };
}

function classifyTrend(dailyOpenTotals: number[]): AutoAcquireYearlyDeviationTrend {
  const first = dailyOpenTotals[0];
  const last = dailyOpenTotals[dailyOpenTotals.length - 1];
  if (dailyOpenTotals.every((n) => n === 0)) return 'zero-flat';
  if (dailyOpenTotals.every((n) => n === first)) return 'flat';
  const nonDecreasing = dailyOpenTotals.every(
    (n, i) => i === 0 || n >= dailyOpenTotals[i - 1],
  );
  if (nonDecreasing && last > first) return 'rising';
  const nonIncreasing = dailyOpenTotals.every(
    (n, i) => i === 0 || n <= dailyOpenTotals[i - 1],
  );
  if (nonIncreasing && last < first) return 'falling';
  return 'mixed';
}

/**
 * 自动化年汇总:yearKey 整年四季的干净日计数+偏差趋势+季分段一张表。
 * 逐季判定取自季汇总片不改判,空日逐日点名不剔除分母,空年不通过,
 * 默认关恒不放行。yearClean 也只是回执口径对平,不等于已真跑/送达/闭环。
 */
export function summarizeAutoAcquireYear(
  input: AutoAcquireYearlySummaryInput,
): AutoAcquireYearlySummary {
  const enabled = input.enabled ?? false;
  const { year, quarterKeys, monthKeys } = parseYearKey(input.yearKey);
  const quarterly: AutoAcquireQuarterlySummary[] = quarterKeys.map((quarterKey) =>
    summarizeAutoAcquireQuarter({
      enabled: true,
      farmLedger: input.farmLedger,
      pipelineLedger: input.pipelineLedger,
      quarterKey,
    }),
  );
  const quarterSegments: AutoAcquireYearlyQuarterSegment[] = quarterly.map((q, i) => ({
    segmentIndex: i + 1,
    quarterKey: q.quarterKey,
    quarterStartDayKey: q.quarterStartDayKey,
    quarterEndDayKey: q.quarterEndDayKey,
    daysInQuarter: q.daysInQuarter,
    quarterClean: q.quarterClean,
    emptyQuarter: q.emptyQuarter,
    cleanDays: q.cleanDays,
    dirtyDays: q.dirtyDays,
    emptyDays: q.emptyDays,
    cleanMonths: q.cleanMonths,
    openDeviations: q.deviations.openTotal,
    resolvedDeviations: q.deviations.resolvedTotal,
    dirtyMonthKeys: q.dirtyMonthKeys,
    emptyMonthKeys: q.emptyMonthKeys,
  }));
  const daysInYear = quarterly.reduce((sum, q) => sum + q.daysInQuarter, 0);
  const cleanDays = quarterly.reduce((sum, q) => sum + q.cleanDays, 0);
  const dirtyDays = quarterly.reduce((sum, q) => sum + q.dirtyDays, 0);
  const emptyDays = quarterly.reduce((sum, q) => sum + q.emptyDays, 0);
  const dailyOpenTotals = quarterly.flatMap((q) => q.deviations.dailyOpenTotals);
  const peakOpenTotal = Math.max(...dailyOpenTotals);
  const dayKeys = monthKeys.flatMap((monthKey) => {
    const month = Number(monthKey.slice(5, 7));
    const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
    return Array.from({ length: days }, (_, i) =>
      `${monthKey}-${String(i + 1).padStart(2, '0')}`,
    );
  });
  const emptyYear = emptyDays === daysInYear;
  const blockedReasons: string[] = [];
  if (!enabled) blockedReasons.push('年汇总开关关(fail-closed)');
  if (emptyYear) blockedReasons.push('空年:整年农场与管线均无回执,不算通过');
  for (const q of quarterly) {
    if (!q.quarterClean) {
      blockedReasons.push(
        `${q.quarterKey}:不干净(干净日${q.cleanDays}/${q.daysInQuarter},空日${q.emptyDays},未销偏差${q.deviations.openTotal})`,
      );
    }
  }
  return {
    yearKey: input.yearKey,
    yearStartDayKey: quarterly[0].quarterStartDayKey,
    yearEndDayKey: quarterly[3].quarterEndDayKey,
    quarterKeys,
    monthKeys,
    daysInYear,
    leapYear: daysInYear === 366,
    enabled,
    quarterSegments,
    cleanDays,
    dirtyDays,
    emptyDays,
    cleanQuarters: quarterly.filter((q) => q.quarterClean).length,
    dirtyQuarterKeys: quarterly.filter((q) => !q.quarterClean).map((q) => q.quarterKey),
    emptyQuarterKeys: quarterly.filter((q) => q.emptyQuarter).map((q) => q.quarterKey),
    cleanMonths: quarterly.reduce((sum, q) => sum + q.cleanMonths, 0),
    dirtyMonthKeys: quarterly.flatMap((q) => q.dirtyMonthKeys),
    emptyMonthKeys: quarterly.flatMap((q) => q.emptyMonthKeys),
    deviations: {
      dailyOpenTotals,
      monthlyOpenTotals: quarterly.flatMap((q) => q.deviations.monthlyOpenTotals),
      quarterlyOpenTotals: quarterly.map((q) => q.deviations.openTotal),
      openTotal: dailyOpenTotals.reduce((sum, n) => sum + n, 0),
      openFarm: quarterly.reduce((sum, q) => sum + q.deviations.openFarm, 0),
      openPipeline: quarterly.reduce((sum, q) => sum + q.deviations.openPipeline, 0),
      resolvedTotal: quarterly.reduce((sum, q) => sum + q.deviations.resolvedTotal, 0),
      trend: classifyTrend(dailyOpenTotals),
      deltaLastMinusFirst: dailyOpenTotals[daysInYear - 1] - dailyOpenTotals[0],
      peakOpenTotal,
      peakDayKeys: dayKeys.filter((_, i) => dailyOpenTotals[i] === peakOpenTotal),
    },
    emptyYear,
    yearClean: blockedReasons.length === 0 && cleanDays === daysInYear,
    blockedReasons,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 年汇总放行断言:不干净直接抛并逐项点名挡因,不垫放行。 */
export function assertAutoAcquireYearClean(summary: AutoAcquireYearlySummary): void {
  if (!summary.yearClean) {
    throw new Error(
      `auto-acquire-yearly-summary: year ${summary.yearKey} not clean: ${summary.blockedReasons.join('; ')}`,
    );
  }
}

export const AUTO_ACQUIRE_YEARLY_SUMMARY_SNAPSHOT = {
  yearRule: 'calendar-year-four-quarters-daily-clean-count-deviation-trend-quarter-segments',
  cleanDayRule: 'denominator-always-days-in-year-empty-days-named-never-excluded',
  segmentRule: 'four-quarter-segments-never-merged-across-quarters',
  trendRule: 'daily-open-deviation-sequence-zero-flat-flat-rising-falling-mixed',
  yearCleanRule: 'switch-on-all-days-clean-empty-year-never-passes',
  defaultEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;
