// 数据源自动化获取 · 八十六片全链消费口径汇总 v32 · 自动化获取升级第八十七片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官16:14 订正:自动化获取不是
//  新起炉灶,是把现役农场加引擎管线升级成总线触发、会员开关、偏差验收
//  · liudi-auto-s1w104-1225)
//
// 本片只建「八十六片登记入链只读汇总」口径模型,不真跑、不碰 D1、不推仓:
// - 八十六片按自动化升级建造序一处登记:v31 登记的八十四片 + 消费v31(第八十五片)/
//   证据v31(第八十六片);本片 v32 是第八十七片不自登记不双计。
//   并行新功能片 source-onboard/ignition-guard/farm-run-receipt/
//   pipeline-run-receipt/daily-summary/weekly-summary/monthly-summary/
//   quarterly-summary/yearly-summary/summary-board/alert/escalation/ack-ledger/
//   deviation-close/reopen/root-cause/prevention/observation/checkpoint/resume
//   不在自动化升级建造序内,不入本登记,待下一版,不冒充已登记。
// - 分kind防双计:chain=二十片链路,meta=证据至证据v31共三十一片
//   (只露出不入偏差总数),consumer=消费v2至消费v31共三十片(汇总下层,
//   偏差已在chain/repair逐片计,不重复加),repair=偏差修复/解析器v2/
//   官方门登记/断连重连/偏差看板(入总数)。
// - 逐片偏差点名:每片 openDeviations+blocked 单列,blockedSlices 逐片点名,
//   不拿总数掩盖单片未销;meta/consumer 的 blocked 同样点名但不双计总数。
// - 空不通过:运营片(chain+repair)全空恒 blocked;v32 十账全过才谈放行,
//   未注入状态恒未过,不垫判定。
// - 默认关 fail-closed:enabled 默认 false;关着只读汇总照常(看账不点火),
//   放行断言直接抛、可放行判定恒 false。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false;
//   汇总过不等于已送达/已闭环/已验收/自动化已真跑通。

import {
  AUTO_ACQUIRE_SLICES_V31, createAutoAcquireConsumerV31,
  summarizeAutoAcquireConsumerV31, type AutoAcquireConsumerV31,
} from './doors-auto-acquire-consumer-v31';
import { AUTO_ACQUIRE_EVIDENCE_V31_SNAPSHOT }
  from './doors-auto-acquire-evidence-v31';

export type AutoAcquireSliceKindV32 = 'chain' | 'meta' | 'consumer' | 'repair';

/** 八十六片登记:建造序即登记序;kind 决定偏差是否入总数,防双计。 */
export const AUTO_ACQUIRE_SLICES_V32 = [
  ...AUTO_ACQUIRE_SLICES_V31,
  { order: 85, id: 'consumer-v31', kind: 'consumer', role: '八十四片全链消费口径汇总v31' },
  { order: 86, id: 'evidence-v31', kind: 'meta', role: '八十四片证据快照元证据不入链' },
] as const;

export type AutoAcquireSliceIdV32 = (typeof AUTO_ACQUIRE_SLICES_V32)[number]['id'];

export interface AutoAcquireConsumerV32Parts {
  consumerV31: AutoAcquireConsumerV31;
}

export interface AutoAcquireConsumerV32 {
  enabled: boolean;
  parts: AutoAcquireConsumerV32Parts;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 建 v32 汇总口:可注入既有 v31 状态只读引用,未注入建空账默认关。 */
export function createAutoAcquireConsumerV32(options: {
  enabled?: boolean;
  parts?: Partial<AutoAcquireConsumerV32Parts>;
} = {}): AutoAcquireConsumerV32 {
  const p = options.parts ?? {};
  return {
    enabled: options.enabled ?? false,
    parts: {
      consumerV31: p.consumerV31 ?? createAutoAcquireConsumerV31(),
    },
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export interface AutoAcquireSliceSummaryV32 {
  order: number;
  id: AutoAcquireSliceIdV32;
  kind: AutoAcquireSliceKindV32;
  role: string;
  registered: number;
  openDeviations: number;
  blocked: boolean;
  /** 是否入偏差总数:meta/consumer 恒 false 防双计,其余 true。 */
  countsTowardTotal: boolean;
}

export interface AutoAcquireConsumerV32Summary {
  sliceCount: 86;
  slices: AutoAcquireSliceSummaryV32[];
  /** chain+repair 未销偏差合计;meta/consumer 不双计。 */
  totalOpenDeviations: number;
  /** 逐片点名:含 meta/consumer,哪片卡住一眼可见。 */
  blockedSlices: AutoAcquireSliceIdV32[];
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
  def: (typeof AUTO_ACQUIRE_SLICES_V32)[number],
  registered: number, openDeviations: number,
): AutoAcquireSliceSummaryV32 {
  return {
    order: def.order, id: def.id, kind: def.kind, role: def.role,
    registered, openDeviations, blocked: openDeviations > 0,
    countsTowardTotal: def.kind === 'chain' || def.kind === 'repair',
  };
}

/** 八十六片只读汇总:逐片读既有状态,不写任何一片。 */
export function summarizeAutoAcquireConsumerV32(
  v32: AutoAcquireConsumerV32,
): AutoAcquireConsumerV32Summary {
  const v31 = summarizeAutoAcquireConsumerV31(v32.parts.consumerV31);
  const v31ById = new Map(v31.slices.map((s) => [s.id, s]));

  const slices = AUTO_ACQUIRE_SLICES_V32.map((def) => {
    switch (def.id) {
      case 'consumer-v31':
        return row(def, v31.sliceCount, v31.totalOpenDeviations);
      case 'evidence-v31':
        return row(def, AUTO_ACQUIRE_EVIDENCE_V31_SNAPSHOT.pieces.length,
          AUTO_ACQUIRE_EVIDENCE_V31_SNAPSHOT.deviationsOpen.length);
      default: {
        const s = v31ById.get(def.id as never);
        if (!s) throw new Error(`auto-acquire-consumer-v32: slice missing ${def.id}`);
        return row(def, s.registered, s.openDeviations);
      }
    }
  });

  const operational = slices.filter((s) => s.countsTowardTotal);
  const totalOpenDeviations =
    operational.reduce((sum, s) => sum + s.openDeviations, 0);
  const allEmpty = operational.every((s) => s.registered === 0);
  const tenBooksPassed = v31.deviationLedgerPassed && v31.deviationAcceptPassed
    && v31.deviationRepairPassed && v31.queueParserV2Passed
    && v31.officialRegistryPassed && v31.disconnectedReconnectPassed
    && v31.alarmPassed && v31.queueHealthPassed && v31.deviationDashboardPassed
    && v31.sourceRetirePassed;

  return {
    sliceCount: 86,
    slices,
    totalOpenDeviations,
    blockedSlices: slices.filter((s) => s.blocked).map((s) => s.id),
    allEmpty,
    deviationLedgerPassed: v31.deviationLedgerPassed,
    deviationAcceptPassed: v31.deviationAcceptPassed,
    deviationRepairPassed: v31.deviationRepairPassed,
    queueParserV2Passed: v31.queueParserV2Passed,
    officialRegistryPassed: v31.officialRegistryPassed,
    disconnectedReconnectPassed: v31.disconnectedReconnectPassed,
    alarmPassed: v31.alarmPassed,
    queueHealthPassed: v31.queueHealthPassed,
    deviationDashboardPassed: v31.deviationDashboardPassed,
    sourceRetirePassed: v31.sourceRetirePassed,
    releasable: v32.enabled && !allEmpty && totalOpenDeviations === 0
      && tenBooksPassed,
    enabled: v32.enabled,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 放行断言:默认关直接抛;空账/未销/十账未过逐项点名抛。不真放行不点火。 */
export function assertAutoAcquireConsumerV32Releasable(
  v32: AutoAcquireConsumerV32,
): void {
  if (!v32.enabled) {
    throw new Error('auto-acquire-consumer-v32: disabled (fail-closed), no release');
  }
  const s = summarizeAutoAcquireConsumerV32(v32);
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
    throw new Error(`auto-acquire-consumer-v32: not releasable: ${reasons.join('; ')}`);
  }
}

export const AUTO_ACQUIRE_CONSUMER_V32_SNAPSHOT = {
  sliceCount: 86,
  selfSlice: 'consumer-v32-is-87th-not-self-registered-no-double-count',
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
