// 数据源自动化获取 · 一百零四片全链消费口径汇总 v41 · 自动化获取升级第一百零五片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官16:14 订正:自动化获取不是
//  新起炉灶,是把现役农场加引擎管线升级成总线触发、会员开关、偏差验收
//  · liudi-auto-s1w122-1225)
//
// 本片只建「一百零四片登记入链只读汇总」口径模型,不真跑、不碰 D1、不推仓:
// - 一百零四片按自动化升级建造序一处登记:v41 登记的一百零二片 + 消费v41(第一百零三片)/
//   证据v41(第一百零四片);本片 v41 是第一百零五片不自登记不双计。
//   并行新功能片 source-onboard/ignition-guard/farm-run-receipt/
//   pipeline-run-receipt/daily-summary/weekly-summary/monthly-summary/
//   quarterly-summary/yearly-summary/summary-board/alert/escalation/ack-ledger/
//   deviation-close/reopen/root-cause/prevention/observation/checkpoint/resume
//   不在自动化升级建造序内,不入本登记,待下一版,不冒充已登记。
// - 分kind防双计:chain=二十片链路,meta=证据至证据v41共四十片
//   (只露出不入偏差总数),consumer=消费v2至消费v41共三十九片(汇总下层,
//   偏差已在chain/repair逐片计,不重复加),repair=偏差修复/解析器v2/
//   官方门登记/断连重连/偏差看板(入总数)。
// - 逐片偏差点名:每片 openDeviations+blocked 单列,blockedSlices 逐片点名,
//   不拿总数掩盖单片未销;meta/consumer 的 blocked 同样点名但不双计总数。
// - 空不通过:运营片(chain+repair)全空恒 blocked;v41 十账全过才谈放行,
//   未注入状态恒未过,不垫判定。
// - 默认关 fail-closed:enabled 默认 false;关着只读汇总照常(看账不点火),
//   放行断言直接抛、可放行判定恒 false。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false;
//   汇总过不等于已送达/已闭环/已验收/自动化已真跑通。

import {
  AUTO_ACQUIRE_SLICES_V40, createAutoAcquireConsumerV40,
  summarizeAutoAcquireConsumerV40, type AutoAcquireConsumerV40,
} from './doors-auto-acquire-consumer-v40';
import { AUTO_ACQUIRE_EVIDENCE_V40_SNAPSHOT }
  from './doors-auto-acquire-evidence-v40';

export type AutoAcquireSliceKindV41 = 'chain' | 'meta' | 'consumer' | 'repair';

/** 一百零四片登记:建造序即登记序;kind 决定偏差是否入总数,防双计。 */
export const AUTO_ACQUIRE_SLICES_V41 = [
  ...AUTO_ACQUIRE_SLICES_V40,
  { order: 103, id: 'consumer-v40', kind: 'consumer', role: '一百零二片全链消费口径汇总v40' },
  { order: 104, id: 'evidence-v40', kind: 'meta', role: '一百零二片证据快照元证据不入链' },
] as const;

export type AutoAcquireSliceIdV41 = (typeof AUTO_ACQUIRE_SLICES_V41)[number]['id'];

export interface AutoAcquireConsumerV41Parts {
  consumerV40: AutoAcquireConsumerV40;
}

export interface AutoAcquireConsumerV41 {
  enabled: boolean;
  parts: AutoAcquireConsumerV41Parts;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 建 v41 汇总口:可注入既有 v40 状态只读引用,未注入建空账默认关。 */
export function createAutoAcquireConsumerV41(options: {
  enabled?: boolean;
  parts?: Partial<AutoAcquireConsumerV41Parts>;
} = {}): AutoAcquireConsumerV41 {
  const p = options.parts ?? {};
  return {
    enabled: options.enabled ?? false,
    parts: {
      consumerV40: p.consumerV40 ?? createAutoAcquireConsumerV40(),
    },
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export interface AutoAcquireSliceSummaryV41 {
  order: number;
  id: AutoAcquireSliceIdV41;
  kind: AutoAcquireSliceKindV41;
  role: string;
  registered: number;
  openDeviations: number;
  blocked: boolean;
  /** 是否入偏差总数:meta/consumer 恒 false 防双计,其余 true。 */
  countsTowardTotal: boolean;
}

export interface AutoAcquireConsumerV41Summary {
  sliceCount: 104;
  slices: AutoAcquireSliceSummaryV41[];
  /** chain+repair 未销偏差合计;meta/consumer 不双计。 */
  totalOpenDeviations: number;
  /** 逐片点名:含 meta/consumer,哪片卡住一眼可见。 */
  blockedSlices: AutoAcquireSliceIdV41[];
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
  def: (typeof AUTO_ACQUIRE_SLICES_V41)[number],
  registered: number, openDeviations: number,
): AutoAcquireSliceSummaryV41 {
  return {
    order: def.order, id: def.id, kind: def.kind, role: def.role,
    registered, openDeviations, blocked: openDeviations > 0,
    countsTowardTotal: def.kind === 'chain' || def.kind === 'repair',
  };
}

/** 一百零四片只读汇总:逐片读既有状态,不写任何一片。 */
export function summarizeAutoAcquireConsumerV41(
  v41: AutoAcquireConsumerV41,
): AutoAcquireConsumerV41Summary {
  const v40 = summarizeAutoAcquireConsumerV40(v41.parts.consumerV40);
  const v40ById = new Map(v40.slices.map((s) => [s.id, s]));

  const slices = AUTO_ACQUIRE_SLICES_V41.map((def) => {
    switch (def.id) {
      case 'consumer-v40':
        return row(def, v40.sliceCount, v40.totalOpenDeviations);
      case 'evidence-v40':
        return row(def, AUTO_ACQUIRE_EVIDENCE_V40_SNAPSHOT.pieces.length,
          AUTO_ACQUIRE_EVIDENCE_V40_SNAPSHOT.deviationsOpen.length);
      default: {
        const s = v40ById.get(def.id as never);
        if (!s) throw new Error(`auto-acquire-consumer-v41: slice missing ${def.id}`);
        return row(def, s.registered, s.openDeviations);
      }
    }
  });

  const operational = slices.filter((s) => s.countsTowardTotal);
  const totalOpenDeviations =
    operational.reduce((sum, s) => sum + s.openDeviations, 0);
  const allEmpty = operational.every((s) => s.registered === 0);
  const tenBooksPassed = v40.deviationLedgerPassed && v40.deviationAcceptPassed
    && v40.deviationRepairPassed && v40.queueParserV2Passed
    && v40.officialRegistryPassed && v40.disconnectedReconnectPassed
    && v40.alarmPassed && v40.queueHealthPassed && v40.deviationDashboardPassed
    && v40.sourceRetirePassed;

  return {
    sliceCount: 104,
    slices,
    totalOpenDeviations,
    blockedSlices: slices.filter((s) => s.blocked).map((s) => s.id),
    allEmpty,
    deviationLedgerPassed: v40.deviationLedgerPassed,
    deviationAcceptPassed: v40.deviationAcceptPassed,
    deviationRepairPassed: v40.deviationRepairPassed,
    queueParserV2Passed: v40.queueParserV2Passed,
    officialRegistryPassed: v40.officialRegistryPassed,
    disconnectedReconnectPassed: v40.disconnectedReconnectPassed,
    alarmPassed: v40.alarmPassed,
    queueHealthPassed: v40.queueHealthPassed,
    deviationDashboardPassed: v40.deviationDashboardPassed,
    sourceRetirePassed: v40.sourceRetirePassed,
    releasable: v41.enabled && !allEmpty && totalOpenDeviations === 0
      && tenBooksPassed,
    enabled: v41.enabled,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 放行断言:默认关直接抛;空账/未销/十账未过逐项点名抛。不真放行不点火。 */
export function assertAutoAcquireConsumerV41Releasable(
  v41: AutoAcquireConsumerV41,
): void {
  if (!v41.enabled) {
    throw new Error('auto-acquire-consumer-v41: disabled (fail-closed), no release');
  }
  const s = summarizeAutoAcquireConsumerV41(v41);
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
    throw new Error(`auto-acquire-consumer-v41: not releasable: ${reasons.join('; ')}`);
  }
}

export const AUTO_ACQUIRE_CONSUMER_V41_SNAPSHOT = {
  sliceCount: 104,
  selfSlice: 'consumer-v41-is-105th-not-self-registered-no-double-count',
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
