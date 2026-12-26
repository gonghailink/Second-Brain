// 数据源自动化获取 · 一百二十八片全链消费口径汇总 v53 · 自动化获取升级第一百二十九片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官16:14 订正:自动化获取不是
//  新起炉灶,是把现役农场加引擎管线升级成总线触发、会员开关、偏差验收
//  · liudi-auto-s1w146-1225)
//
// 本片只建「一百二十八片登记入链只读汇总」口径模型,不真跑、不碰 D1、不推仓:
// - 一百二十八片按自动化升级建造序一处登记:v52 登记的一百二十六片 + 消费v52(第一百二十七片)/
//   证据v52(第一百二十八片);本片 v53 是第一百二十九片不自登记不双计。
//   并行新功能片 source-onboard/ignition-guard/farm-run-receipt/
//   pipeline-run-receipt/daily-summary/weekly-summary/monthly-summary/
//   quarterly-summary/yearly-summary/summary-board/alert/escalation/ack-ledger/
//   deviation-close/reopen/root-cause/prevention/observation/checkpoint/resume
//   不在自动化升级建造序内,不入本登记,待下一版,不冒充已登记。
// - 分kind防双计:chain=二十片链路,meta=证据至证据v52共五十二片
//   (只露出不入偏差总数),consumer=消费v2至消费v52共五十一片(汇总下层,
//   偏差已在chain/repair逐片计,不重复加),repair=偏差修复/解析器v2/
//   官方门登记/断连重连/偏差看板(入总数)。
// - 逐片偏差点名:每片 openDeviations+blocked 单列,blockedSlices 逐片点名,
//   不拿总数掩盖单片未销;meta/consumer 的 blocked 同样点名但不双计总数。
// - 空不通过:运营片(chain+repair)全空恒 blocked;v53 十账全过才谈放行,
//   未注入状态恒未过,不垫判定。
// - 默认关 fail-closed:enabled 默认 false;关着只读汇总照常(看账不点火),
//   放行断言直接抛、可放行判定恒 false。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false;
//   汇总过不等于已送达/已闭环/已验收/自动化已真跑通。

import {
  AUTO_ACQUIRE_SLICES_V52, createAutoAcquireConsumerV52,
  summarizeAutoAcquireConsumerV52, type AutoAcquireConsumerV52,
} from './doors-auto-acquire-consumer-v52';
import { AUTO_ACQUIRE_EVIDENCE_V52_SNAPSHOT }
  from './doors-auto-acquire-evidence-v52';

export type AutoAcquireSliceKindV53 = 'chain' | 'meta' | 'consumer' | 'repair';

/** 一百二十八片登记:建造序即登记序;kind 决定偏差是否入总数,防双计。 */
export const AUTO_ACQUIRE_SLICES_V53 = [
  ...AUTO_ACQUIRE_SLICES_V52,
  { order: 127, id: 'consumer-v52', kind: 'consumer', role: '一百二十六片全链消费口径汇总v52' },
  { order: 128, id: 'evidence-v52', kind: 'meta', role: '一百二十六片证据快照元证据不入链' },
] as const;

export type AutoAcquireSliceIdV53 = (typeof AUTO_ACQUIRE_SLICES_V53)[number]['id'];

export interface AutoAcquireConsumerV53Parts {
  consumerV52: AutoAcquireConsumerV52;
}

export interface AutoAcquireConsumerV53 {
  enabled: boolean;
  parts: AutoAcquireConsumerV53Parts;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 建 v53 汇总口:可注入既有 v52 状态只读引用,未注入建空账默认关。 */
export function createAutoAcquireConsumerV53(options: {
  enabled?: boolean;
  parts?: Partial<AutoAcquireConsumerV53Parts>;
} = {}): AutoAcquireConsumerV53 {
  const p = options.parts ?? {};
  return {
    enabled: options.enabled ?? false,
    parts: {
      consumerV52: p.consumerV52 ?? createAutoAcquireConsumerV52(),
    },
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export interface AutoAcquireSliceSummaryV53 {
  order: number;
  id: AutoAcquireSliceIdV53;
  kind: AutoAcquireSliceKindV53;
  role: string;
  registered: number;
  openDeviations: number;
  blocked: boolean;
  /** 是否入偏差总数:meta/consumer 恒 false 防双计,其余 true。 */
  countsTowardTotal: boolean;
}

export interface AutoAcquireConsumerV53Summary {
  sliceCount: 128;
  slices: AutoAcquireSliceSummaryV53[];
  /** chain+repair 未销偏差合计;meta/consumer 不双计。 */
  totalOpenDeviations: number;
  /** 逐片点名:含 meta/consumer,哪片卡住一眼可见。 */
  blockedSlices: AutoAcquireSliceIdV53[];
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
  def: (typeof AUTO_ACQUIRE_SLICES_V53)[number],
  registered: number, openDeviations: number,
): AutoAcquireSliceSummaryV53 {
  return {
    order: def.order, id: def.id, kind: def.kind, role: def.role,
    registered, openDeviations, blocked: openDeviations > 0,
    countsTowardTotal: def.kind === 'chain' || def.kind === 'repair',
  };
}

/** 一百二十八片只读汇总:逐片读既有状态,不写任何一片。 */
export function summarizeAutoAcquireConsumerV53(
  v53: AutoAcquireConsumerV53,
): AutoAcquireConsumerV53Summary {
  const v52 = summarizeAutoAcquireConsumerV52(v53.parts.consumerV52);
  const v52ById = new Map(v52.slices.map((s) => [s.id, s]));

  const slices = AUTO_ACQUIRE_SLICES_V53.map((def) => {
    switch (def.id) {
      case 'consumer-v52':
        return row(def, v52.sliceCount, v52.totalOpenDeviations);
      case 'evidence-v52':
        return row(def, AUTO_ACQUIRE_EVIDENCE_V52_SNAPSHOT.pieces.length,
          AUTO_ACQUIRE_EVIDENCE_V52_SNAPSHOT.deviationsOpen.length);
      default: {
        const s = v52ById.get(def.id as never);
        if (!s) throw new Error(`auto-acquire-consumer-v53: slice missing ${def.id}`);
        return row(def, s.registered, s.openDeviations);
      }
    }
  });

  const operational = slices.filter((s) => s.countsTowardTotal);
  const totalOpenDeviations =
    operational.reduce((sum, s) => sum + s.openDeviations, 0);
  const allEmpty = operational.every((s) => s.registered === 0);
  const tenBooksPassed = v52.deviationLedgerPassed && v52.deviationAcceptPassed
    && v52.deviationRepairPassed && v52.queueParserV2Passed
    && v52.officialRegistryPassed && v52.disconnectedReconnectPassed
    && v52.alarmPassed && v52.queueHealthPassed && v52.deviationDashboardPassed
    && v52.sourceRetirePassed;

  return {
    sliceCount: 128,
    slices,
    totalOpenDeviations,
    blockedSlices: slices.filter((s) => s.blocked).map((s) => s.id),
    allEmpty,
    deviationLedgerPassed: v52.deviationLedgerPassed,
    deviationAcceptPassed: v52.deviationAcceptPassed,
    deviationRepairPassed: v52.deviationRepairPassed,
    queueParserV2Passed: v52.queueParserV2Passed,
    officialRegistryPassed: v52.officialRegistryPassed,
    disconnectedReconnectPassed: v52.disconnectedReconnectPassed,
    alarmPassed: v52.alarmPassed,
    queueHealthPassed: v52.queueHealthPassed,
    deviationDashboardPassed: v52.deviationDashboardPassed,
    sourceRetirePassed: v52.sourceRetirePassed,
    releasable: v53.enabled && !allEmpty && totalOpenDeviations === 0
      && tenBooksPassed,
    enabled: v53.enabled,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 放行断言:默认关直接抛;空账/未销/十账未过逐项点名抛。不真放行不点火。 */
export function assertAutoAcquireConsumerV53Releasable(
  v53: AutoAcquireConsumerV53,
): void {
  if (!v53.enabled) {
    throw new Error('auto-acquire-consumer-v53: disabled (fail-closed), no release');
  }
  const s = summarizeAutoAcquireConsumerV53(v53);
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
    throw new Error(`auto-acquire-consumer-v53: not releasable: ${reasons.join('; ')}`);
  }
}

export const AUTO_ACQUIRE_CONSUMER_V53_SNAPSHOT = {
  sliceCount: 128,
  selfSlice: 'consumer-v53-is-129th-not-self-registered-no-double-count',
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
