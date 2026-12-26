// 数据源自动化获取月汇总口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官 16:14 原文订正:不是新起
//  炉灶,是现役农场加引擎管线升级成总线触发、会员开关、偏差验收——农场定时器
//  一天四跑推 GitHub 湖,引擎管线 CF Worker 每日一跑 D1 五表 · liudi-new-s5w157-1225)
//
// 本片只建自动化月汇总口径模型(纯内存汇总),不真跑、不碰 D1、不推仓:
// - 与日/周汇总片分工:日汇总管同一 dayKey,周汇总管连续七日,本片只把
//   monthKey(YYYY-MM)整月逐日判定汇总成一张月汇总——干净日计数(分母恒
//   当月实际天数,空日逐日点名不剔除)+偏差趋势(逐日未销序列分类
//   rising/falling/flat/zero-flat/mixed,不拿月合计掩盖逐日走势)+
//   按周分段计数(月内每七日一段,末段不足七日如实标天数,不凑满周)。
// - 月汇总不重造判定:逐日直接调日汇总片取判定(逐日以开关开取真判定,
//   月开关只管月放行),汇总层不改判、不垫数;任一日不干净,月恒不干净,
//   挡因逐日带 dayKey 前缀点名。
// - 空月不通过:整月全空恒不干净,不拿"没跑所以没偏差"冒充干净月;
//   缺日(空日)逐日点名,不从分母里剔除凑干净率。
// - 默认关 fail-closed(enabled 默认 false):关着汇总照常出数但 monthClean
//   恒 false、放行断言直接抛,不因汇总模型建成自动真跑。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

import {
  summarizeAutoAcquireDay,
  type AutoAcquireDailySummary,
} from './doors-auto-acquire-daily-summary';
import type { FarmRunReceiptLedger } from './doors-auto-acquire-farm-run-receipt';
import type { PipelineRunReceiptLedger } from './doors-auto-acquire-pipeline-run-receipt';

export type AutoAcquireMonthlyDeviationTrend =
  | 'zero-flat'
  | 'flat'
  | 'rising'
  | 'falling'
  | 'mixed';

export interface AutoAcquireMonthlySummaryInput {
  /** 月汇总开关,默认关 fail-closed;关着只出数不放行。 */
  enabled?: boolean;
  farmLedger: FarmRunReceiptLedger;
  pipelineLedger: PipelineRunReceiptLedger;
  /** 月份 YYYY-MM,整月逐日汇总。 */
  monthKey: string;
}

export interface AutoAcquireMonthlyDayEntry {
  dayKey: string;
  dayClean: boolean;
  emptyDay: boolean;
  openDeviations: number;
  resolvedDeviations: number;
  blockedReasons: string[];
}

export interface AutoAcquireMonthlyWeekSegment {
  /** 段序从 1 起,月内每七日一段。 */
  segmentIndex: number;
  startDayKey: string;
  endDayKey: string;
  /** 段内实际天数,末段不足七日如实报,不凑满周。 */
  days: number;
  cleanDays: number;
  dirtyDays: number;
  emptyDays: number;
  openDeviations: number;
}

export interface AutoAcquireMonthlySummary {
  monthKey: string;
  monthStartDayKey: string;
  monthEndDayKey: string;
  /** 当月实际天数(28-31),干净日分母恒此数。 */
  daysInMonth: number;
  enabled: boolean;
  days: AutoAcquireMonthlyDayEntry[];
  weekSegments: AutoAcquireMonthlyWeekSegment[];
  cleanDays: number;
  dirtyDays: number;
  emptyDays: number;
  cleanDayKeys: string[];
  dirtyDayKeys: string[];
  emptyDayKeys: string[];
  deviations: {
    dailyOpenTotals: number[];
    openTotal: number;
    openFarm: number;
    openPipeline: number;
    resolvedTotal: number;
    trend: AutoAcquireMonthlyDeviationTrend;
    deltaLastMinusFirst: number;
    peakOpenTotal: number;
    peakDayKeys: string[];
  };
  emptyMonth: boolean;
  monthClean: boolean;
  blockedReasons: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function parseMonthKey(monthKey: string): { year: number; month: number; daysInMonth: number } {
  if (!/^\d{4}-\d{2}$/.test(monthKey)) {
    throw new Error(`auto-acquire-monthly-summary: invalid monthKey ${monthKey}`);
  }
  const year = Number(monthKey.slice(0, 4));
  const month = Number(monthKey.slice(5, 7));
  if (month < 1 || month > 12) {
    throw new Error(`auto-acquire-monthly-summary: invalid monthKey ${monthKey}`);
  }
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { year, month, daysInMonth };
}

function classifyTrend(dailyOpenTotals: number[]): AutoAcquireMonthlyDeviationTrend {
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
 * 自动化月汇总:monthKey 整月逐日的干净日计数+偏差趋势+周分段一张表。
 * 逐日判定取自日汇总片不改判,空日逐日点名不剔除分母,空月不通过,
 * 默认关恒不放行。monthClean 也只是回执口径对平,不等于已真跑/送达/闭环。
 */
export function summarizeAutoAcquireMonth(
  input: AutoAcquireMonthlySummaryInput,
): AutoAcquireMonthlySummary {
  const enabled = input.enabled ?? false;
  const { daysInMonth } = parseMonthKey(input.monthKey);
  const dayKeys = Array.from({ length: daysInMonth }, (_, i) =>
    `${input.monthKey}-${String(i + 1).padStart(2, '0')}`,
  );
  const daily: AutoAcquireDailySummary[] = dayKeys.map((dayKey) =>
    summarizeAutoAcquireDay({
      enabled: true,
      farmLedger: input.farmLedger,
      pipelineLedger: input.pipelineLedger,
      dayKey,
    }),
  );
  const days: AutoAcquireMonthlyDayEntry[] = daily.map((d) => ({
    dayKey: d.dayKey,
    dayClean: d.dayClean,
    emptyDay: d.emptyDay,
    openDeviations: d.deviations.openTotal,
    resolvedDeviations: d.deviations.resolvedTotal,
    blockedReasons: d.blockedReasons,
  }));
  const weekSegments: AutoAcquireMonthlyWeekSegment[] = [];
  for (let start = 0; start < days.length; start += 7) {
    const segment = days.slice(start, start + 7);
    weekSegments.push({
      segmentIndex: weekSegments.length + 1,
      startDayKey: segment[0].dayKey,
      endDayKey: segment[segment.length - 1].dayKey,
      days: segment.length,
      cleanDays: segment.filter((d) => d.dayClean).length,
      dirtyDays: segment.filter((d) => !d.dayClean).length,
      emptyDays: segment.filter((d) => d.emptyDay).length,
      openDeviations: segment.reduce((sum, d) => sum + d.openDeviations, 0),
    });
  }
  const cleanDayKeys = days.filter((d) => d.dayClean).map((d) => d.dayKey);
  const dirtyDayKeys = days.filter((d) => !d.dayClean).map((d) => d.dayKey);
  const emptyDayKeys = days.filter((d) => d.emptyDay).map((d) => d.dayKey);
  const dailyOpenTotals = days.map((d) => d.openDeviations);
  const peakOpenTotal = Math.max(...dailyOpenTotals);
  const emptyMonth = emptyDayKeys.length === daysInMonth;
  const blockedReasons: string[] = [];
  if (!enabled) blockedReasons.push('月汇总开关关(fail-closed)');
  if (emptyMonth) blockedReasons.push('空月:整月农场与管线均无回执,不算通过');
  for (const day of days) {
    if (!day.dayClean) {
      blockedReasons.push(
        `${day.dayKey}:不干净(未销偏差${day.openDeviations})${day.emptyDay ? ':空日' : ''}`,
      );
    }
  }
  return {
    monthKey: input.monthKey,
    monthStartDayKey: dayKeys[0],
    monthEndDayKey: dayKeys[daysInMonth - 1],
    daysInMonth,
    enabled,
    days,
    weekSegments,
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
      deltaLastMinusFirst: dailyOpenTotals[daysInMonth - 1] - dailyOpenTotals[0],
      peakOpenTotal,
      peakDayKeys: days.filter((d) => d.openDeviations === peakOpenTotal).map((d) => d.dayKey),
    },
    emptyMonth,
    monthClean: blockedReasons.length === 0 && cleanDayKeys.length === daysInMonth,
    blockedReasons,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 月汇总放行断言:不干净直接抛并逐项点名挡因,不垫放行。 */
export function assertAutoAcquireMonthClean(summary: AutoAcquireMonthlySummary): void {
  if (!summary.monthClean) {
    throw new Error(
      `auto-acquire-monthly-summary: month ${summary.monthKey} not clean: ${summary.blockedReasons.join('; ')}`,
    );
  }
}

export const AUTO_ACQUIRE_MONTHLY_SUMMARY_SNAPSHOT = {
  monthRule: 'calendar-month-daily-clean-count-deviation-trend-week-segments',
  cleanDayRule: 'denominator-always-days-in-month-empty-days-named-never-excluded',
  segmentRule: 'seven-day-segments-last-segment-actual-days-never-padded',
  trendRule: 'daily-open-deviation-sequence-zero-flat-flat-rising-falling-mixed',
  monthCleanRule: 'switch-on-all-days-clean-empty-month-never-passes',
  defaultEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;
