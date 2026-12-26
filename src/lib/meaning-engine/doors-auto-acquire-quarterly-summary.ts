// 数据源自动化获取季汇总口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官 16:14 原文订正:不是新起
//  炉灶,是现役农场加引擎管线升级成总线触发、会员开关、偏差验收——农场定时器
//  一天四跑推 GitHub 湖,引擎管线 CF Worker 每日一跑 D1 五表 · liudi-new-s5w158-1225)
//
// 本片只建自动化季汇总口径模型(纯内存汇总),不真跑、不碰 D1、不推仓:
// - 与日/周/月汇总片分工:日管同一 dayKey,周管连续七日,月管整月,本片只把
//   quarterKey(YYYY-Q1..Q4)整季三月逐日判定汇总成一张季汇总——干净日计数
//   (分母恒当季实际天数,空日逐日点名不剔除)+偏差趋势(逐日未销序列分类
//   rising/falling/flat/zero-flat/mixed,不拿季合计掩盖逐日走势)+
//   按月分段计数(三段逐月报干净/不干净/空日与未销,不跨月凑平)。
// - 季汇总不重造判定:逐月直接调月汇总片取判定(逐月以开关开取真判定,
//   季开关只管季放行),汇总层不改判、不垫数;任一日不干净,季恒不干净,
//   挡因逐月带 monthKey 前缀点名,逐日明细保留在月段内。
// - 空季不通过:整季全空恒不干净,不拿"没跑所以没偏差"冒充干净季;
//   缺日(空日)逐日点名,不从分母里剔除凑干净率。
// - 默认关 fail-closed(enabled 默认 false):关着汇总照常出数但 quarterClean
//   恒 false、放行断言直接抛,不因汇总模型建成自动真跑。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

import {
  summarizeAutoAcquireMonth,
  type AutoAcquireMonthlySummary,
} from './doors-auto-acquire-monthly-summary';
import type { FarmRunReceiptLedger } from './doors-auto-acquire-farm-run-receipt';
import type { PipelineRunReceiptLedger } from './doors-auto-acquire-pipeline-run-receipt';

export type AutoAcquireQuarterlyDeviationTrend =
  | 'zero-flat'
  | 'flat'
  | 'rising'
  | 'falling'
  | 'mixed';

export interface AutoAcquireQuarterlySummaryInput {
  /** 季汇总开关,默认关 fail-closed;关着只出数不放行。 */
  enabled?: boolean;
  farmLedger: FarmRunReceiptLedger;
  pipelineLedger: PipelineRunReceiptLedger;
  /** 季度 YYYY-Q1..YYYY-Q4,整季三月逐日汇总。 */
  quarterKey: string;
}

export interface AutoAcquireQuarterlyMonthSegment {
  /** 段序从 1 起,季内三月逐月一段。 */
  segmentIndex: number;
  monthKey: string;
  monthStartDayKey: string;
  monthEndDayKey: string;
  daysInMonth: number;
  monthClean: boolean;
  emptyMonth: boolean;
  cleanDays: number;
  dirtyDays: number;
  emptyDays: number;
  openDeviations: number;
  resolvedDeviations: number;
  dirtyDayKeys: string[];
  emptyDayKeys: string[];
}

export interface AutoAcquireQuarterlySummary {
  quarterKey: string;
  quarterStartDayKey: string;
  quarterEndDayKey: string;
  monthKeys: string[];
  /** 当季实际天数(90-92),干净日分母恒此数。 */
  daysInQuarter: number;
  enabled: boolean;
  monthSegments: AutoAcquireQuarterlyMonthSegment[];
  cleanDays: number;
  dirtyDays: number;
  emptyDays: number;
  cleanMonths: number;
  dirtyMonthKeys: string[];
  emptyMonthKeys: string[];
  deviations: {
    dailyOpenTotals: number[];
    monthlyOpenTotals: number[];
    openTotal: number;
    openFarm: number;
    openPipeline: number;
    resolvedTotal: number;
    trend: AutoAcquireQuarterlyDeviationTrend;
    deltaLastMinusFirst: number;
    peakOpenTotal: number;
    peakDayKeys: string[];
  };
  emptyQuarter: boolean;
  quarterClean: boolean;
  blockedReasons: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function parseQuarterKey(quarterKey: string): { year: number; quarter: number; monthKeys: string[] } {
  const match = /^(\d{4})-Q([1-4])$/.exec(quarterKey);
  if (!match) {
    throw new Error(`auto-acquire-quarterly-summary: invalid quarterKey ${quarterKey}`);
  }
  const year = Number(match[1]);
  const quarter = Number(match[2]);
  const firstMonth = (quarter - 1) * 3 + 1;
  const monthKeys = [0, 1, 2].map(
    (i) => `${year}-${String(firstMonth + i).padStart(2, '0')}`,
  );
  return { year, quarter, monthKeys };
}

function classifyTrend(dailyOpenTotals: number[]): AutoAcquireQuarterlyDeviationTrend {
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
 * 自动化季汇总:quarterKey 整季三月的干净日计数+偏差趋势+月分段一张表。
 * 逐月判定取自月汇总片不改判,空日逐日点名不剔除分母,空季不通过,
 * 默认关恒不放行。quarterClean 也只是回执口径对平,不等于已真跑/送达/闭环。
 */
export function summarizeAutoAcquireQuarter(
  input: AutoAcquireQuarterlySummaryInput,
): AutoAcquireQuarterlySummary {
  const enabled = input.enabled ?? false;
  const { monthKeys } = parseQuarterKey(input.quarterKey);
  const monthly: AutoAcquireMonthlySummary[] = monthKeys.map((monthKey) =>
    summarizeAutoAcquireMonth({
      enabled: true,
      farmLedger: input.farmLedger,
      pipelineLedger: input.pipelineLedger,
      monthKey,
    }),
  );
  const monthSegments: AutoAcquireQuarterlyMonthSegment[] = monthly.map((m, i) => ({
    segmentIndex: i + 1,
    monthKey: m.monthKey,
    monthStartDayKey: m.monthStartDayKey,
    monthEndDayKey: m.monthEndDayKey,
    daysInMonth: m.daysInMonth,
    monthClean: m.monthClean,
    emptyMonth: m.emptyMonth,
    cleanDays: m.cleanDays,
    dirtyDays: m.dirtyDays,
    emptyDays: m.emptyDays,
    openDeviations: m.deviations.openTotal,
    resolvedDeviations: m.deviations.resolvedTotal,
    dirtyDayKeys: m.dirtyDayKeys,
    emptyDayKeys: m.emptyDayKeys,
  }));
  const daysInQuarter = monthly.reduce((sum, m) => sum + m.daysInMonth, 0);
  const cleanDays = monthly.reduce((sum, m) => sum + m.cleanDays, 0);
  const dirtyDays = monthly.reduce((sum, m) => sum + m.dirtyDays, 0);
  const emptyDays = monthly.reduce((sum, m) => sum + m.emptyDays, 0);
  const dailyOpenTotals = monthly.flatMap((m) => m.deviations.dailyOpenTotals);
  const peakOpenTotal = Math.max(...dailyOpenTotals);
  const emptyQuarter = emptyDays === daysInQuarter;
  const blockedReasons: string[] = [];
  if (!enabled) blockedReasons.push('季汇总开关关(fail-closed)');
  if (emptyQuarter) blockedReasons.push('空季:整季农场与管线均无回执,不算通过');
  for (const m of monthly) {
    if (!m.monthClean) {
      blockedReasons.push(
        `${m.monthKey}:不干净(干净日${m.cleanDays}/${m.daysInMonth},空日${m.emptyDays},未销偏差${m.deviations.openTotal})`,
      );
    }
  }
  return {
    quarterKey: input.quarterKey,
    quarterStartDayKey: monthly[0].monthStartDayKey,
    quarterEndDayKey: monthly[2].monthEndDayKey,
    monthKeys,
    daysInQuarter,
    enabled,
    monthSegments,
    cleanDays,
    dirtyDays,
    emptyDays,
    cleanMonths: monthly.filter((m) => m.monthClean).length,
    dirtyMonthKeys: monthly.filter((m) => !m.monthClean).map((m) => m.monthKey),
    emptyMonthKeys: monthly.filter((m) => m.emptyMonth).map((m) => m.monthKey),
    deviations: {
      dailyOpenTotals,
      monthlyOpenTotals: monthly.map((m) => m.deviations.openTotal),
      openTotal: dailyOpenTotals.reduce((sum, n) => sum + n, 0),
      openFarm: monthly.reduce((sum, m) => sum + m.deviations.openFarm, 0),
      openPipeline: monthly.reduce((sum, m) => sum + m.deviations.openPipeline, 0),
      resolvedTotal: monthly.reduce((sum, m) => sum + m.deviations.resolvedTotal, 0),
      trend: classifyTrend(dailyOpenTotals),
      deltaLastMinusFirst: dailyOpenTotals[daysInQuarter - 1] - dailyOpenTotals[0],
      peakOpenTotal,
      peakDayKeys: monthly.flatMap((m) =>
        m.days.filter((d) => d.openDeviations === peakOpenTotal).map((d) => d.dayKey),
      ),
    },
    emptyQuarter,
    quarterClean: blockedReasons.length === 0 && cleanDays === daysInQuarter,
    blockedReasons,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 季汇总放行断言:不干净直接抛并逐项点名挡因,不垫放行。 */
export function assertAutoAcquireQuarterClean(summary: AutoAcquireQuarterlySummary): void {
  if (!summary.quarterClean) {
    throw new Error(
      `auto-acquire-quarterly-summary: quarter ${summary.quarterKey} not clean: ${summary.blockedReasons.join('; ')}`,
    );
  }
}

export const AUTO_ACQUIRE_QUARTERLY_SUMMARY_SNAPSHOT = {
  quarterRule: 'calendar-quarter-three-months-daily-clean-count-deviation-trend-month-segments',
  cleanDayRule: 'denominator-always-days-in-quarter-empty-days-named-never-excluded',
  segmentRule: 'three-month-segments-never-merged-across-months',
  trendRule: 'daily-open-deviation-sequence-zero-flat-flat-rising-falling-mixed',
  quarterCleanRule: 'switch-on-all-days-clean-empty-quarter-never-passes',
  defaultEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;
