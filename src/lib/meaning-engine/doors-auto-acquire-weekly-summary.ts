// 数据源自动化获取周汇总口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官 16:14 原文订正:不是新起
//  炉灶,是现役农场加引擎管线升级成总线触发、会员开关、偏差验收——农场定时器
//  一天四跑推 GitHub 湖,引擎管线 CF Worker 每日一跑 D1 五表 · liudi-new-s5w156-1225)
//
// 本片只建自动化周汇总口径模型(纯内存汇总),不真跑、不碰 D1、不推仓:
// - 与日汇总片分工:日汇总管同一 dayKey 的农场四跑+管线日跑+偏差数,
//   本片只把 weekStartDayKey 起连续七日的判定汇总成一张周汇总——
//   干净日计数(逐日点名干净/不干净/空日)+偏差趋势(逐日未销偏差序列
//   分类 rising/falling/flat/zero-flat/mixed,不拿周合计掩盖逐日走势)。
// - 周汇总不重造判定:逐日直接调日汇总片取判定(逐日以开关开取真判定,
//   周开关只管周放行),汇总层不改判、不垫数;任一日不干净,周恒不干净,
//   挡因逐日带 dayKey 前缀点名。
// - 空周不通过:七日全空恒不干净,不拿"没跑所以没偏差"冒充干净周;
//   缺日(空日)逐日点名,不从分母里剔除凑干净率。
// - 默认关 fail-closed(enabled 默认 false):关着汇总照常出数但 weekClean
//   恒 false、放行断言直接抛,不因汇总模型建成自动真跑。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

import {
  summarizeAutoAcquireDay,
  type AutoAcquireDailySummary,
} from './doors-auto-acquire-daily-summary';
import type { FarmRunReceiptLedger } from './doors-auto-acquire-farm-run-receipt';
import type { PipelineRunReceiptLedger } from './doors-auto-acquire-pipeline-run-receipt';

export type AutoAcquireDeviationTrend =
  | 'zero-flat'
  | 'flat'
  | 'rising'
  | 'falling'
  | 'mixed';

export interface AutoAcquireWeeklySummaryInput {
  /** 周汇总开关,默认关 fail-closed;关着只出数不放行。 */
  enabled?: boolean;
  farmLedger: FarmRunReceiptLedger;
  pipelineLedger: PipelineRunReceiptLedger;
  /** 周起始日 YYYY-MM-DD,连续七日含起始日。 */
  weekStartDayKey: string;
}

export interface AutoAcquireWeeklyDayEntry {
  dayKey: string;
  dayClean: boolean;
  emptyDay: boolean;
  openDeviations: number;
  resolvedDeviations: number;
  blockedReasons: string[];
}

export interface AutoAcquireWeeklySummary {
  weekStartDayKey: string;
  weekEndDayKey: string;
  enabled: boolean;
  days: AutoAcquireWeeklyDayEntry[];
  /** 七日中干净日计数,分母恒 7,空日不剔除。 */
  cleanDays: number;
  dirtyDays: number;
  emptyDays: number;
  cleanDayKeys: string[];
  dirtyDayKeys: string[];
  emptyDayKeys: string[];
  deviations: {
    /** 七日未销偏差逐日序列(与 days 同序),趋势判读的原始数。 */
    dailyOpenTotals: number[];
    openTotal: number;
    openFarm: number;
    openPipeline: number;
    resolvedTotal: number;
    trend: AutoAcquireDeviationTrend;
    /** 末日未销减首日未销,只报差不代替趋势分类。 */
    deltaLastMinusFirst: number;
    peakOpenTotal: number;
    peakDayKeys: string[];
  };
  /** 七日全空=空周,恒不干净。 */
  emptyWeek: boolean;
  /** 开关开+七日全干净,才 true。 */
  weekClean: boolean;
  blockedReasons: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function parseDayKey(dayKey: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dayKey)) {
    throw new Error(`auto-acquire-weekly-summary: invalid weekStartDayKey ${dayKey}`);
  }
  const date = new Date(`${dayKey}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== dayKey) {
    throw new Error(`auto-acquire-weekly-summary: invalid weekStartDayKey ${dayKey}`);
  }
  return date;
}

function addDays(start: Date, offset: number): string {
  const date = new Date(start.getTime() + offset * 24 * 60 * 60 * 1000);
  return date.toISOString().slice(0, 10);
}

function classifyTrend(dailyOpenTotals: number[]): AutoAcquireDeviationTrend {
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
 * 自动化周汇总:weekStartDayKey 起连续七日的干净日计数+偏差趋势一张表。
 * 逐日判定取自日汇总片不改判,空日逐日点名不剔除分母,空周不通过,
 * 默认关恒不放行。weekClean 也只是回执口径对平,不等于已真跑/送达/闭环。
 */
export function summarizeAutoAcquireWeek(
  input: AutoAcquireWeeklySummaryInput,
): AutoAcquireWeeklySummary {
  const enabled = input.enabled ?? false;
  const start = parseDayKey(input.weekStartDayKey);
  const dayKeys = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const daily: AutoAcquireDailySummary[] = dayKeys.map((dayKey) =>
    summarizeAutoAcquireDay({
      enabled: true,
      farmLedger: input.farmLedger,
      pipelineLedger: input.pipelineLedger,
      dayKey,
    }),
  );
  const days: AutoAcquireWeeklyDayEntry[] = daily.map((d) => ({
    dayKey: d.dayKey,
    dayClean: d.dayClean,
    emptyDay: d.emptyDay,
    openDeviations: d.deviations.openTotal,
    resolvedDeviations: d.deviations.resolvedTotal,
    blockedReasons: d.blockedReasons,
  }));
  const cleanDayKeys = days.filter((d) => d.dayClean).map((d) => d.dayKey);
  const dirtyDayKeys = days.filter((d) => !d.dayClean).map((d) => d.dayKey);
  const emptyDayKeys = days.filter((d) => d.emptyDay).map((d) => d.dayKey);
  const dailyOpenTotals = days.map((d) => d.openDeviations);
  const peakOpenTotal = Math.max(...dailyOpenTotals);
  const emptyWeek = emptyDayKeys.length === 7;
  const blockedReasons: string[] = [];
  if (!enabled) blockedReasons.push('周汇总开关关(fail-closed)');
  if (emptyWeek) blockedReasons.push('空周:七日农场与管线均无回执,不算通过');
  for (const day of days) {
    if (!day.dayClean) {
      blockedReasons.push(
        `${day.dayKey}:不干净(未销偏差${day.openDeviations})${day.emptyDay ? ':空日' : ''}`,
      );
    }
  }
  return {
    weekStartDayKey: dayKeys[0],
    weekEndDayKey: dayKeys[6],
    enabled,
    days,
    cleanDays: cleanDayKeys.length,
    dirtyDays: dirtyDayKeys.length,
    emptyDays: emptyDayKeys.length,
    cleanDayKeys,
    dirtyDayKeys,
    emptyDayKeys,
    deviations: {
      dailyOpenTotals,
      openTotal: dailyOpenTotals.reduce((sum, n) => sum + n, 0),
      openFarm: daily.reduce((sum, d) => sum + d.deviations.openFarm, 0),
      openPipeline: daily.reduce((sum, d) => sum + d.deviations.openPipeline, 0),
      resolvedTotal: daily.reduce((sum, d) => sum + d.deviations.resolvedTotal, 0),
      trend: classifyTrend(dailyOpenTotals),
      deltaLastMinusFirst: dailyOpenTotals[6] - dailyOpenTotals[0],
      peakOpenTotal,
      peakDayKeys: days.filter((d) => d.openDeviations === peakOpenTotal).map((d) => d.dayKey),
    },
    emptyWeek,
    weekClean: blockedReasons.length === 0 && cleanDayKeys.length === 7,
    blockedReasons,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 周汇总放行断言:不干净直接抛并逐项点名挡因,不垫放行。 */
export function assertAutoAcquireWeekClean(summary: AutoAcquireWeeklySummary): void {
  if (!summary.weekClean) {
    throw new Error(
      `auto-acquire-weekly-summary: week ${summary.weekStartDayKey}..${summary.weekEndDayKey} not clean: ${summary.blockedReasons.join('; ')}`,
    );
  }
}

export const AUTO_ACQUIRE_WEEKLY_SUMMARY_SNAPSHOT = {
  daysPerWeek: 7,
  summaryRule: 'seven-consecutive-days-clean-day-count-plus-deviation-trend',
  cleanDayRule: 'denominator-always-seven-empty-days-named-never-excluded',
  trendRule: 'daily-open-deviation-sequence-zero-flat-flat-rising-falling-mixed',
  weekCleanRule: 'switch-on-all-seven-days-clean-empty-week-never-passes',
  defaultEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;
