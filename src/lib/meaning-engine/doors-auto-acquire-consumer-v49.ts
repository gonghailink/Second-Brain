// 数据源自动化获取 · 一百二十片全链消费口径汇总 v49 · 自动化获取升级第一百二十一片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官16:14 订正:自动化获取不是
//  新起炉灶,是把现役农场加引擎管线升级成总线触发、会员开关、偏差验收
//  · liudi-auto-s1w138-1225)
//
// 本片只建「一百二十片登记入链只读汇总」口径模型,不真跑、不碰 D1、不推仓:
// - 一百二十片按自动化升级建造序一处登记:v48 登记的一百一十八片 + 消费v48(第一百一十九片)/
//   证据v48(第一百二十片);本片 v49 是第一百二十一片不自登记不双计。
//   并行新功能片 source-onboard/ignition-guard/farm-run-receipt/
//   pipeline-run-receipt/daily-summary/weekly-summary/monthly-summary/
//   quarterly-summary/yearly-summary/summary-board/alert/escalation/ack-ledger/
//   deviation-close/reopen/root-cause/prevention/observation/checkpoint/resume
//   不在自动化升级建造序内,不入本登记,待下一版,不冒充已登记。
// - 分kind防双计:chain=二十片链路,meta=证据至证据v48共四十八片
//   (只露出不入偏差总数),consumer=消费v2至消费v48共四十七片(汇总下层,
//   偏差已在chain/repair逐片计,不重复加),repair=偏差修复/解析器v2/
//   官方门登记/断连重连/偏差看板(入总数)。
// - 逐片偏差点名:每片 openDeviations+blocked 单列,blockedSlices 逐片点名,
//   不拿总数掩盖单片未销;meta/consumer 的 blocked 同样点名但不双计总数。
// - 空不通过:运营片(chain+repair)全空恒 blocked;v49 十账全过才谈放行,
//   未注入状态恒未过,不垫判定。
// - 默认关 fail-closed:enabled 默认 false;关着只读汇总照常(看账不点火),
//   放行断言直接抛、可放行判定恒 false。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false;
//   汇总过不等于已送达/已闭环/已验收/自动化已真跑通。

import {
  AUTO_ACQUIRE_SLICES_V48, createAutoAcquireConsumerV48,
  summarizeAutoAcquireConsumerV48, type AutoAcquireConsumerV48,
} from './doors-auto-acquire-consumer-v48';
import { AUTO_ACQUIRE_EVIDENCE_V48_SNAPSHOT }
  from './doors-auto-acquire-evidence-v48';

export type AutoAcquireSliceKindV49 = 'chain' | 'meta' | 'consumer' | 'repair';

/** 一百二十片登记:建造序即登记序;kind 决定偏差是否入总数,防双计。 */
export const AUTO_ACQUIRE_SLICES_V49 = [
  ...AUTO_ACQUIRE_SLICES_V48,
  { order: 119, id: 'consumer-v48', kind: 'consumer', role: '一百一十八片全链消费口径汇总v48' },
  { order: 120, id: 'evidence-v48', kind: 'meta', role: '一百一十八片证据快照元证据不入链' },
] as const;

export type AutoAcquireSliceIdV49 = (typeof AUTO_ACQUIRE_SLICES_V49)[number]['id'];

export interface AutoAcquireConsumerV49Parts {
  consumerV48: AutoAcquireConsumerV48;
}

export interface AutoAcquireConsumerV49 {
  enabled: boolean;
  parts: AutoAcquireConsumerV49Parts;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 建 v49 汇总口:可注入既有 v48 状态只读引用,未注入建空账默认关。 */
export function createAutoAcquireConsumerV49(options: {
  enabled?: boolean;
  parts?: Partial<AutoAcquireConsumerV49Parts>;
} = {}): AutoAcquireConsumerV49 {
  const p = options.parts ?? {};
  return {
    enabled: options.enabled ?? false,
    parts: {
      consumerV48: p.consumerV48 ?? createAutoAcquireConsumerV48(),
    },
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export interface AutoAcquireSliceSummaryV49 {
  order: number;
  id: AutoAcquireSliceIdV49;
  kind: AutoAcquireSliceKindV49;
  role: string;
  registered: number;
  openDeviations: number;
  blocked: boolean;
  /** 是否入偏差总数:meta/consumer 恒 false 防双计,其余 true。 */
  countsTowardTotal: boolean;
}

export interface AutoAcquireConsumerV49Summary {
  sliceCount: 120;
  slices: AutoAcquireSliceSummaryV49[];
  /** chain+repair 未销偏差合计;meta/consumer 不双计。 */
  totalOpenDeviations: number;
  /** 逐片点名:含 meta/consumer,哪片卡住一眼可见。 */
  blockedSlices: AutoAcquireSliceIdV49[];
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
  def: (typeof AUTO_ACQUIRE_SLICES_V49)[number],
  registered: number, openDeviations: number,
): AutoAcquireSliceSummaryV49 {
  return {
    order: def.order, id: def.id, kind: def.kind, role: def.role,
    registered, openDeviations, blocked: openDeviations > 0,
    countsTowardTotal: def.kind === 'chain' || def.kind === 'repair',
  };
}

/** 一百二十片只读汇总:逐片读既有状态,不写任何一片。 */
export function summarizeAutoAcquireConsumerV49(
  v49: AutoAcquireConsumerV49,
): AutoAcquireConsumerV49Summary {
  const v48 = summarizeAutoAcquireConsumerV48(v49.parts.consumerV48);
  const v48ById = new Map(v48.slices.map((s) => [s.id, s]));

  const slices = AUTO_ACQUIRE_SLICES_V49.map((def) => {
    switch (def.id) {
      case 'consumer-v48':
        return row(def, v48.sliceCount, v48.totalOpenDeviations);
      case 'evidence-v48':
        return row(def, AUTO_ACQUIRE_EVIDENCE_V48_SNAPSHOT.pieces.length,
          AUTO_ACQUIRE_EVIDENCE_V48_SNAPSHOT.deviationsOpen.length);
      default: {
        const s = v48ById.get(def.id as never);
        if (!s) throw new Error(`auto-acquire-consumer-v49: slice missing ${def.id}`);
        return row(def, s.registered, s.openDeviations);
      }
    }
  });

  const operational = slices.filter((s) => s.countsTowardTotal);
  const totalOpenDeviations =
    operational.reduce((sum, s) => sum + s.openDeviations, 0);
  const allEmpty = operational.every((s) => s.registered === 0);
  const tenBooksPassed = v48.deviationLedgerPassed && v48.deviationAcceptPassed
    && v48.deviationRepairPassed && v48.queueParserV2Passed
    && v48.officialRegistryPassed && v48.disconnectedReconnectPassed
    && v48.alarmPassed && v48.queueHealthPassed && v48.deviationDashboardPassed
    && v48.sourceRetirePassed;

  return {
    sliceCount: 120,
    slices,
    totalOpenDeviations,
    blockedSlices: slices.filter((s) => s.blocked).map((s) => s.id),
    allEmpty,
    deviationLedgerPassed: v48.deviationLedgerPassed,
    deviationAcceptPassed: v48.deviationAcceptPassed,
    deviationRepairPassed: v48.deviationRepairPassed,
    queueParserV2Passed: v48.queueParserV2Passed,
    officialRegistryPassed: v48.officialRegistryPassed,
    disconnectedReconnectPassed: v48.disconnectedReconnectPassed,
    alarmPassed: v48.alarmPassed,
    queueHealthPassed: v48.queueHealthPassed,
    deviationDashboardPassed: v48.deviationDashboardPassed,
    sourceRetirePassed: v48.sourceRetirePassed,
    releasable: v49.enabled && !allEmpty && totalOpenDeviations === 0
      && tenBooksPassed,
    enabled: v49.enabled,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 放行断言:默认关直接抛;空账/未销/十账未过逐项点名抛。不真放行不点火。 */
export function assertAutoAcquireConsumerV49Releasable(
  v49: AutoAcquireConsumerV49,
): void {
  if (!v49.enabled) {
    throw new Error('auto-acquire-consumer-v49: disabled (fail-closed), no release');
  }
  const s = summarizeAutoAcquireConsumerV49(v49);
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
    throw new Error(`auto-acquire-consumer-v49: not releasable: ${reasons.join('; ')}`);
  }
}

export const AUTO_ACQUIRE_CONSUMER_V49_SNAPSHOT = {
  sliceCount: 120,
  selfSlice: 'consumer-v49-is-121st-not-self-registered-no-double-count',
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
