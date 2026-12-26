// 数据源自动化获取 · 一百一十六片全链消费口径汇总 v47 · 自动化获取升级第一百一十七片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官16:14 订正:自动化获取不是
//  新起炉灶,是把现役农场加引擎管线升级成总线触发、会员开关、偏差验收
//  · liudi-auto-s1w134-1225)
//
// 本片只建「一百一十六片登记入链只读汇总」口径模型,不真跑、不碰 D1、不推仓:
// - 一百一十六片按自动化升级建造序一处登记:v46 登记的一百一十四片 + 消费v46(第一百一十五片)/
//   证据v46(第一百一十六片);本片 v47 是第一百一十七片不自登记不双计。
//   并行新功能片 source-onboard/ignition-guard/farm-run-receipt/
//   pipeline-run-receipt/daily-summary/weekly-summary/monthly-summary/
//   quarterly-summary/yearly-summary/summary-board/alert/escalation/ack-ledger/
//   deviation-close/reopen/root-cause/prevention/observation/checkpoint/resume
//   不在自动化升级建造序内,不入本登记,待下一版,不冒充已登记。
// - 分kind防双计:chain=二十片链路,meta=证据至证据v46共四十六片
//   (只露出不入偏差总数),consumer=消费v2至消费v46共四十五片(汇总下层,
//   偏差已在chain/repair逐片计,不重复加),repair=偏差修复/解析器v2/
//   官方门登记/断连重连/偏差看板(入总数)。
// - 逐片偏差点名:每片 openDeviations+blocked 单列,blockedSlices 逐片点名,
//   不拿总数掩盖单片未销;meta/consumer 的 blocked 同样点名但不双计总数。
// - 空不通过:运营片(chain+repair)全空恒 blocked;v47 十账全过才谈放行,
//   未注入状态恒未过,不垫判定。
// - 默认关 fail-closed:enabled 默认 false;关着只读汇总照常(看账不点火),
//   放行断言直接抛、可放行判定恒 false。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false;
//   汇总过不等于已送达/已闭环/已验收/自动化已真跑通。

import {
  AUTO_ACQUIRE_SLICES_V46, createAutoAcquireConsumerV46,
  summarizeAutoAcquireConsumerV46, type AutoAcquireConsumerV46,
} from './doors-auto-acquire-consumer-v46';
import { AUTO_ACQUIRE_EVIDENCE_V46_SNAPSHOT }
  from './doors-auto-acquire-evidence-v46';

export type AutoAcquireSliceKindV47 = 'chain' | 'meta' | 'consumer' | 'repair';

/** 一百一十六片登记:建造序即登记序;kind 决定偏差是否入总数,防双计。 */
export const AUTO_ACQUIRE_SLICES_V47 = [
  ...AUTO_ACQUIRE_SLICES_V46,
  { order: 115, id: 'consumer-v46', kind: 'consumer', role: '一百一十四片全链消费口径汇总v46' },
  { order: 116, id: 'evidence-v46', kind: 'meta', role: '一百一十四片证据快照元证据不入链' },
] as const;

export type AutoAcquireSliceIdV47 = (typeof AUTO_ACQUIRE_SLICES_V47)[number]['id'];

export interface AutoAcquireConsumerV47Parts {
  consumerV46: AutoAcquireConsumerV46;
}

export interface AutoAcquireConsumerV47 {
  enabled: boolean;
  parts: AutoAcquireConsumerV47Parts;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 建 v47 汇总口:可注入既有 v46 状态只读引用,未注入建空账默认关。 */
export function createAutoAcquireConsumerV47(options: {
  enabled?: boolean;
  parts?: Partial<AutoAcquireConsumerV47Parts>;
} = {}): AutoAcquireConsumerV47 {
  const p = options.parts ?? {};
  return {
    enabled: options.enabled ?? false,
    parts: {
      consumerV46: p.consumerV46 ?? createAutoAcquireConsumerV46(),
    },
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export interface AutoAcquireSliceSummaryV47 {
  order: number;
  id: AutoAcquireSliceIdV47;
  kind: AutoAcquireSliceKindV47;
  role: string;
  registered: number;
  openDeviations: number;
  blocked: boolean;
  /** 是否入偏差总数:meta/consumer 恒 false 防双计,其余 true。 */
  countsTowardTotal: boolean;
}

export interface AutoAcquireConsumerV47Summary {
  sliceCount: 116;
  slices: AutoAcquireSliceSummaryV47[];
  /** chain+repair 未销偏差合计;meta/consumer 不双计。 */
  totalOpenDeviations: number;
  /** 逐片点名:含 meta/consumer,哪片卡住一眼可见。 */
  blockedSlices: AutoAcquireSliceIdV47[];
  /** 运营片(chain+repair)全空恒 true,空不通过。 */
  allEmpty: boolean;
  deviationLedgerPassed: boolean;
  deviationAcceptPassed: boolean;
  deviationRepairPassed: boolean;
  queueParserV2Passed: boolean;
  officialRegistryPassed: boolean;
  disconnectedReconnectPassed: boolean;
  alarmPassed: boolean;
  queueHealthPassed: boolean;
  deviationDashboardPassed: boolean;
  sourceRetirePassed: boolean;
  releasable: boolean;
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function row(
  def: (typeof AUTO_ACQUIRE_SLICES_V47)[number],
  registered: number, openDeviations: number,
): AutoAcquireSliceSummaryV47 {
  return {
    order: def.order, id: def.id, kind: def.kind, role: def.role,
    registered, openDeviations, blocked: openDeviations > 0,
    countsTowardTotal: def.kind === 'chain' || def.kind === 'repair',
  };
}

/** 一百一十六片只读汇总:逐片读既有状态,不写任何一片。 */
export function summarizeAutoAcquireConsumerV47(
  v47: AutoAcquireConsumerV47,
): AutoAcquireConsumerV47Summary {
  const v46 = summarizeAutoAcquireConsumerV46(v47.parts.consumerV46);
  const v46ById = new Map(v46.slices.map((s) => [s.id, s]));

  const slices = AUTO_ACQUIRE_SLICES_V47.map((def) => {
    switch (def.id) {
      case 'consumer-v46':
        return row(def, v46.sliceCount, v46.totalOpenDeviations);
      case 'evidence-v46':
        return row(def, AUTO_ACQUIRE_EVIDENCE_V46_SNAPSHOT.pieces.length,
          AUTO_ACQUIRE_EVIDENCE_V46_SNAPSHOT.deviationsOpen.length);
      default: {
        const s = v46ById.get(def.id as never);
        if (!s) throw new Error(`auto-acquire-consumer-v47: slice missing ${def.id}`);
        return row(def, s.registered, s.openDeviations);
      }
    }
  });

  const operational = slices.filter((s) => s.countsTowardTotal);
  const totalOpenDeviations =
    operational.reduce((sum, s) => sum + s.openDeviations, 0);
  const allEmpty = operational.every((s) => s.registered === 0);
  const tenBooksPassed = v46.deviationLedgerPassed && v46.deviationAcceptPassed
    && v46.deviationRepairPassed && v46.queueParserV2Passed
    && v46.officialRegistryPassed && v46.disconnectedReconnectPassed
    && v46.alarmPassed && v46.queueHealthPassed && v46.deviationDashboardPassed
    && v46.sourceRetirePassed;

  return {
    sliceCount: 116,
    slices,
    totalOpenDeviations,
    blockedSlices: slices.filter((s) => s.blocked).map((s) => s.id),
    allEmpty,
    deviationLedgerPassed: v46.deviationLedgerPassed,
    deviationAcceptPassed: v46.deviationAcceptPassed,
    deviationRepairPassed: v46.deviationRepairPassed,
    queueParserV2Passed: v46.queueParserV2Passed,
    officialRegistryPassed: v46.officialRegistryPassed,
    disconnectedReconnectPassed: v46.disconnectedReconnectPassed,
    alarmPassed: v46.alarmPassed,
    queueHealthPassed: v46.queueHealthPassed,
    deviationDashboardPassed: v46.deviationDashboardPassed,
    sourceRetirePassed: v46.sourceRetirePassed,
    releasable: v47.enabled && !allEmpty && totalOpenDeviations === 0
      && tenBooksPassed,
    enabled: v47.enabled,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 放行断言:默认关直接抛;空账/未销/十账未过逐项点名抛。不真放行不点火。 */
export function assertAutoAcquireConsumerV47Releasable(
  v47: AutoAcquireConsumerV47,
): void {
  if (!v47.enabled) {
    throw new Error('auto-acquire-consumer-v47: disabled (fail-closed), no release');
  }
  const s = summarizeAutoAcquireConsumerV47(v47);
  const reasons: string[] = [];
  if (s.allEmpty) reasons.push('运营片全空账,空不通过');
  if (s.totalOpenDeviations > 0) {
    reasons.push(`未销偏差 ${s.totalOpenDeviations} 项卡在 ${s.blockedSlices.join(',')}`);
  }
  if (!s.deviationLedgerPassed) reasons.push('偏差台账未过(无账或未销清零)');
  if (!s.deviationAcceptPassed) reasons.push('偏差验收未过(无账或未逐项验收)');
  if (!s.deviationRepairPassed) reasons.push('偏差修复未过(无账或未逐项交齐)');
  if (!s.queueParserV2Passed) reasons.push('队列解析器v2未过(无解析或偏差未清)');
  if (!s.officialRegistryPassed) reasons.push('官方门登记未过(无账或四件未齐)');
  if (!s.disconnectedReconnectPassed) reasons.push('断连重连未过(无账或三件未齐)');
  if (!s.alarmPassed) reasons.push('闹钟例程未过(无状态/未响铃或未全确认)');
  if (!s.queueHealthPassed) reasons.push('队列健康未过(无观测或不健康)');
  if (!s.deviationDashboardPassed) reasons.push('偏差看板未过(无观测/空看板或未销未清)');
  if (!s.sourceRetirePassed) reasons.push('源退役未过(无状态/空登记/待退役或随附偏差未清)');
  if (reasons.length > 0) {
    throw new Error(`auto-acquire-consumer-v47: not releasable: ${reasons.join('; ')}`);
  }
}

export const AUTO_ACQUIRE_CONSUMER_V47_SNAPSHOT = {
  sliceCount: 116,
  selfSlice: 'consumer-v47-is-117th-not-self-registered-no-double-count',
  excludedParallelSlices:
    'source-onboard+ignition-guard+farm-run-receipt+pipeline-run-receipt+daily-summary+weekly-summary+monthly-summary+quarterly-summary+yearly-summary+summary-board+alert+escalation+ack-ledger+deviation-close+reopen+root-cause+prevention+observation+checkpoint+resume-parallel-not-in-auto-acquire-order-pending-next-version',
  kindRule: 'chain+repair-count-toward-total-meta+consumer-named-not-double-counted',
  deviationRule: 'open-deviations-named-per-slice-any-operational-open-blocks',
  emptyRule: 'operational-all-empty-never-passes-ten-books-need-entries-and-zero-open',
  commanderReported: {
    rwanda220: { gateStatus: 200, sampleEntries: 5, total: 282 },
    burundi221: 'disconnected-pending',
    southSudan222: 'disconnected-pending',
    independentlyVerified: false,
  },
  deviationsOpen: ['parser-compat', 'official-gate-registry', 'disconnected-pending'],
  defaultEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;
