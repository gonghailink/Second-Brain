// 数据源自动化获取日汇总口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官 16:14 原文订正:不是新起
//  炉灶,是现役农场加引擎管线升级成总线触发、会员开关、偏差验收——农场定时器
//  一天四跑推 GitHub 湖,引擎管线 CF Worker 每日一跑 D1 五表 · liudi-new-s5w155-1225)
//
// 本片只建自动化日汇总口径模型(纯内存汇总),不真跑、不碰 D1、不推仓:
// - 与农场跑次回执片、管线日跑回执片分工:那两片各管逐日回执账与当日
//   判定,本片只把同一 dayKey 的两边判定汇总成一张日汇总——农场四跑
//   (到槽/缺槽/成败槽/批次/条目)+管线日跑(回执到否/五槽成败/行数)
//   +偏差数(农场未销+管线未销分列,合计只加总不掩盖来源)。
// - 汇总不重造判定:直接调两片 judge 函数取判定,汇总层不改判、不垫数;
//   任一边不干净,日汇总恒不干净,挡因逐项带来源前缀点名。
// - 空日不通过:两边都无回执恒不干净,不拿"没跑所以没偏差"冒充干净日。
// - 默认关 fail-closed(enabled 默认 false):关着汇总照常出数但 dayClean
//   恒 false、放行断言直接抛,不因汇总模型建成自动真跑。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

import {
  judgeFarmRunDay,
  type FarmRunDayVerdict,
  type FarmRunReceiptLedger,
} from './doors-auto-acquire-farm-run-receipt';
import {
  judgePipelineRunDay,
  type PipelineRunDayVerdict,
  type PipelineRunReceiptLedger,
} from './doors-auto-acquire-pipeline-run-receipt';

export interface AutoAcquireDailySummaryInput {
  /** 汇总开关,默认关 fail-closed;关着只出数不放行。 */
  enabled?: boolean;
  farmLedger: FarmRunReceiptLedger;
  pipelineLedger: PipelineRunReceiptLedger;
  dayKey: string;
}

export interface AutoAcquireDailySummary {
  dayKey: string;
  enabled: boolean;
  farm: {
    runsPerDay: 4;
    receivedRuns: number;
    missingSlots: number[];
    successRuns: number;
    partialRuns: number;
    failedRuns: number;
    totalBatches: number;
    totalEntries: number;
    openDeviations: number;
    resolvedDeviations: number;
    dayClean: boolean;
  };
  pipeline: {
    runsPerDay: 1;
    tableCount: 5;
    received: boolean;
    receivedSlots: number;
    missingSlots: number[];
    successSlots: number;
    partialSlots: number;
    failedSlots: number;
    totalRowsProcessed: number;
    openDeviations: number;
    resolvedDeviations: number;
    dayClean: boolean;
  };
  deviations: {
    /** 未销偏差合计=农场未销+管线未销,分列不掩盖来源。 */
    openTotal: number;
    openFarm: number;
    openPipeline: number;
    resolvedTotal: number;
  };
  /** 两边回执全无=空日,恒不干净。 */
  emptyDay: boolean;
  /** 开关开+农场干净+管线干净+未销偏差为零,才 true。 */
  dayClean: boolean;
  blockedReasons: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function countResolved(
  deviations: readonly { dayKey: string; resolvedAt: string | null }[],
  dayKey: string,
): number {
  return deviations.filter((d) => d.dayKey === dayKey && d.resolvedAt !== null).length;
}

/**
 * 自动化日汇总:同一 dayKey 的农场四跑判定+管线日跑判定+偏差数一张表。
 * 汇总层只加总与点名,不改判;任一边挡因带来源前缀逐项列,空日不通过,
 * 默认关恒不放行。dayClean 也只是回执口径对平,不等于已真跑/送达/闭环。
 */
export function summarizeAutoAcquireDay(
  input: AutoAcquireDailySummaryInput,
): AutoAcquireDailySummary {
  const enabled = input.enabled ?? false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.dayKey)
    || !Number.isFinite(Date.parse(`${input.dayKey}T00:00:00Z`))) {
    throw new Error(`auto-acquire-daily-summary: invalid dayKey ${input.dayKey}`);
  }
  const farmVerdict: FarmRunDayVerdict = judgeFarmRunDay(input.farmLedger, input.dayKey);
  const pipelineVerdict: PipelineRunDayVerdict = judgePipelineRunDay(
    input.pipelineLedger,
    input.dayKey,
  );
  const farmResolved = countResolved(input.farmLedger.deviations, input.dayKey);
  const pipelineResolved = countResolved(input.pipelineLedger.deviations, input.dayKey);
  const openTotal = farmVerdict.openDeviations + pipelineVerdict.openDeviations;
  const emptyDay = farmVerdict.receivedSlots.length === 0 && !pipelineVerdict.received;
  const blockedReasons: string[] = [];
  if (!enabled) blockedReasons.push('日汇总开关关(fail-closed)');
  if (emptyDay) blockedReasons.push('空日:农场与管线当日均无回执,不算通过');
  for (const reason of farmVerdict.blockedReasons) {
    blockedReasons.push(`农场:${reason}`);
  }
  for (const reason of pipelineVerdict.blockedReasons) {
    blockedReasons.push(`管线:${reason}`);
  }
  return {
    dayKey: input.dayKey,
    enabled,
    farm: {
      runsPerDay: farmVerdict.runsPerDay,
      receivedRuns: farmVerdict.receivedSlots.length,
      missingSlots: farmVerdict.missingSlots,
      successRuns: farmVerdict.successSlots.length,
      partialRuns: farmVerdict.partialSlots.length,
      failedRuns: farmVerdict.failedSlots.length,
      totalBatches: farmVerdict.totalBatches,
      totalEntries: farmVerdict.totalEntries,
      openDeviations: farmVerdict.openDeviations,
      resolvedDeviations: farmResolved,
      dayClean: farmVerdict.dayClean,
    },
    pipeline: {
      runsPerDay: pipelineVerdict.runsPerDay,
      tableCount: pipelineVerdict.tableCount,
      received: pipelineVerdict.received,
      receivedSlots: pipelineVerdict.receivedSlots.length,
      missingSlots: pipelineVerdict.missingSlots,
      successSlots: pipelineVerdict.successSlots.length,
      partialSlots: pipelineVerdict.partialSlots.length,
      failedSlots: pipelineVerdict.failedSlots.length,
      totalRowsProcessed: pipelineVerdict.totalRowsProcessed,
      openDeviations: pipelineVerdict.openDeviations,
      resolvedDeviations: pipelineResolved,
      dayClean: pipelineVerdict.dayClean,
    },
    deviations: {
      openTotal,
      openFarm: farmVerdict.openDeviations,
      openPipeline: pipelineVerdict.openDeviations,
      resolvedTotal: farmResolved + pipelineResolved,
    },
    emptyDay,
    dayClean: blockedReasons.length === 0 && openTotal === 0,
    blockedReasons,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 日汇总放行断言:不干净直接抛并逐项点名挡因,不垫放行。 */
export function assertAutoAcquireDayClean(summary: AutoAcquireDailySummary): void {
  if (!summary.dayClean) {
    throw new Error(
      `auto-acquire-daily-summary: day ${summary.dayKey} not clean: ${summary.blockedReasons.join('; ') || '未销偏差未清零'}`,
    );
  }
}

export const AUTO_ACQUIRE_DAILY_SUMMARY_SNAPSHOT = {
  farm: { runsPerDay: 4, target: 'github-lake' },
  pipeline: { runsPerDay: 1, target: 'd1-five-tables', tableCount: 5 },
  summaryRule: 'same-dayKey-farm-four-runs-plus-pipeline-daily-run-plus-deviation-counts',
  deviationRule: 'open-total-is-farm-plus-pipeline-listed-separately-open-deviations-block-clean-day',
  dayCleanRule: 'switch-on-farm-clean-pipeline-clean-zero-open-deviations-empty-day-never-passes',
  defaultEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;
