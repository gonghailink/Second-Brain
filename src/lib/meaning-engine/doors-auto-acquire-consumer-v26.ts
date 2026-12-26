// 数据源自动化获取 · 七十四片全链消费口径汇总 v26 · 自动化获取升级第七十五片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官16:14 订正:自动化获取不是
//  新起炉灶,是把现役农场加引擎管线升级成总线触发、会员开关、偏差验收
//  · liudi-auto-s1w92-1225)
//
// 本片只建「七十四片登记入链只读汇总」口径模型,不真跑、不碰 D1、不推仓:
// - 七十四片按自动化升级建造序一处登记:v25 登记的七十二片 + 消费v25(第七十三片)/
//   证据v25(第七十四片);本片 v26 是第七十五片不自登记不双计。
//   并行新功能片 source-onboard/ignition-guard/farm-run-receipt/
//   pipeline-run-receipt/daily-summary/weekly-summary/monthly-summary/
//   quarterly-summary/yearly-summary/summary-board/alert/escalation/ack-ledger/
//   deviation-close/reopen/root-cause/prevention/observation/checkpoint/resume
//   不在自动化升级建造序内,不入本登记,待下一版,不冒充已登记。
// - 分kind防双计:chain=二十片链路,meta=证据至证据v25共二十五片
//   (只露出不入偏差总数),consumer=消费v2至消费v25共二十四片(汇总下层,
//   偏差已在chain/repair逐片计,不重复加),repair=偏差修复/解析器v2/
//   官方门登记/断连重连/偏差看板(入总数)。
// - 逐片偏差点名:每片 openDeviations+blocked 单列,blockedSlices 逐片点名,
//   不拿总数掩盖单片未销;meta/consumer 的 blocked 同样点名但不双计总数。
// - 空不通过:运营片(chain+repair)全空恒 blocked;v26 十账全过才谈放行,
//   未注入状态恒未过,不垫判定。
// - 默认关 fail-closed:enabled 默认 false;关着只读汇总照常(看账不点火),
//   放行断言直接抛、可放行判定恒 false。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false;
//   汇总过不等于已送达/已闭环/已验收/自动化已真跑通。

import {
  AUTO_ACQUIRE_SLICES_V25, createAutoAcquireConsumerV25,
  summarizeAutoAcquireConsumerV25, type AutoAcquireConsumerV25,
} from './doors-auto-acquire-consumer-v25';
import { AUTO_ACQUIRE_EVIDENCE_V25_SNAPSHOT }
  from './doors-auto-acquire-evidence-v25';

export type AutoAcquireSliceKindV26 = 'chain' | 'meta' | 'consumer' | 'repair';

/** 七十四片登记:建造序即登记序;kind 决定偏差是否入总数,防双计。 */
export const AUTO_ACQUIRE_SLICES_V26 = [
  ...AUTO_ACQUIRE_SLICES_V25,
  { order: 73, id: 'consumer-v25', kind: 'consumer', role: '七十二片全链消费口径汇总v25' },
  { order: 74, id: 'evidence-v25', kind: 'meta', role: '七十二片证据快照元证据不入链' },
] as const;

export type AutoAcquireSliceIdV26 = (typeof AUTO_ACQUIRE_SLICES_V26)[number]['id'];

export interface AutoAcquireConsumerV26Parts {
  consumerV25: AutoAcquireConsumerV25;
}

export interface AutoAcquireConsumerV26 {
  enabled: boolean;
  parts: AutoAcquireConsumerV26Parts;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 建 v26 汇总口:可注入既有 v25 状态只读引用,未注入建空账默认关。 */
export function createAutoAcquireConsumerV26(options: {
  enabled?: boolean;
  parts?: Partial<AutoAcquireConsumerV26Parts>;
} = {}): AutoAcquireConsumerV26 {
  const p = options.parts ?? {};
  return {
    enabled: options.enabled ?? false,
    parts: {
      consumerV25: p.consumerV25 ?? createAutoAcquireConsumerV25(),
    },
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export interface AutoAcquireSliceSummaryV26 {
  order: number;
  id: AutoAcquireSliceIdV26;
  kind: AutoAcquireSliceKindV26;
  role: string;
  registered: number;
  openDeviations: number;
  blocked: boolean;
  /** 是否入偏差总数:meta/consumer 恒 false 防双计,其余 true。 */
  countsTowardTotal: boolean;
}

export interface AutoAcquireConsumerV26Summary {
  sliceCount: 74;
  slices: AutoAcquireSliceSummaryV26[];
  /** chain+repair 未销偏差合计;meta/consumer 不双计。 */
  totalOpenDeviations: number;
  /** 逐片点名:含 meta/consumer,哪片卡住一眼可见。 */
  blockedSlices: AutoAcquireSliceIdV26[];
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
  def: (typeof AUTO_ACQUIRE_SLICES_V26)[number],
  registered: number, openDeviations: number,
): AutoAcquireSliceSummaryV26 {
  return {
    order: def.order, id: def.id, kind: def.kind, role: def.role,
    registered, openDeviations, blocked: openDeviations > 0,
    countsTowardTotal: def.kind === 'chain' || def.kind === 'repair',
  };
}

/** 七十四片只读汇总:逐片读既有状态,不写任何一片。 */
export function summarizeAutoAcquireConsumerV26(
  v26: AutoAcquireConsumerV26,
): AutoAcquireConsumerV26Summary {
  const v25 = summarizeAutoAcquireConsumerV25(v26.parts.consumerV25);
  const v25ById = new Map(v25.slices.map((s) => [s.id, s]));

  const slices = AUTO_ACQUIRE_SLICES_V26.map((def) => {
    switch (def.id) {
      case 'consumer-v25':
        return row(def, v25.sliceCount, v25.totalOpenDeviations);
      case 'evidence-v25':
        return row(def, AUTO_ACQUIRE_EVIDENCE_V25_SNAPSHOT.pieces.length,
          AUTO_ACQUIRE_EVIDENCE_V25_SNAPSHOT.deviationsOpen.length);
      default: {
        const s = v25ById.get(def.id as never);
        if (!s) throw new Error(`auto-acquire-consumer-v26: slice missing ${def.id}`);
        return row(def, s.registered, s.openDeviations);
      }
    }
  });

  const operational = slices.filter((s) => s.countsTowardTotal);
  const totalOpenDeviations =
    operational.reduce((sum, s) => sum + s.openDeviations, 0);
  const allEmpty = operational.every((s) => s.registered === 0);
  const tenBooksPassed = v25.deviationLedgerPassed && v25.deviationAcceptPassed
    && v25.deviationRepairPassed && v25.queueParserV2Passed
    && v25.officialRegistryPassed && v25.disconnectedReconnectPassed
    && v25.alarmPassed && v25.queueHealthPassed && v25.deviationDashboardPassed
    && v25.sourceRetirePassed;

  return {
    sliceCount: 74,
    slices,
    totalOpenDeviations,
    blockedSlices: slices.filter((s) => s.blocked).map((s) => s.id),
    allEmpty,
    deviationLedgerPassed: v25.deviationLedgerPassed,
    deviationAcceptPassed: v25.deviationAcceptPassed,
    deviationRepairPassed: v25.deviationRepairPassed,
    queueParserV2Passed: v25.queueParserV2Passed,
    officialRegistryPassed: v25.officialRegistryPassed,
    disconnectedReconnectPassed: v25.disconnectedReconnectPassed,
    alarmPassed: v25.alarmPassed,
    queueHealthPassed: v25.queueHealthPassed,
    deviationDashboardPassed: v25.deviationDashboardPassed,
    sourceRetirePassed: v25.sourceRetirePassed,
    releasable: v26.enabled && !allEmpty && totalOpenDeviations === 0
      && tenBooksPassed,
    enabled: v26.enabled,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 放行断言:默认关直接抛;空账/未销/十账未过逐项点名抛。不真放行不点火。 */
export function assertAutoAcquireConsumerV26Releasable(
  v26: AutoAcquireConsumerV26,
): void {
  if (!v26.enabled) {
    throw new Error('auto-acquire-consumer-v26: disabled (fail-closed), no release');
  }
  const s = summarizeAutoAcquireConsumerV26(v26);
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
    throw new Error(`auto-acquire-consumer-v26: not releasable: ${reasons.join('; ')}`);
  }
}

export const AUTO_ACQUIRE_CONSUMER_V26_SNAPSHOT = {
  sliceCount: 74,
  selfSlice: 'consumer-v26-is-75th-not-self-registered-no-double-count',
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
