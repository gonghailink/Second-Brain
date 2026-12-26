// 数据源自动化获取 · 二十九片全链消费口径汇总 v4 · 自动化获取升级第三十片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官16:14 订正:自动化获取不是
//  新起炉灶,是把现役农场加引擎管线升级成总线触发、会员开关、偏差验收
//  · liudi-auto-s1w47-1225)
//
// 本片只建「二十九片登记入链只读汇总」口径模型,不真跑、不碰 D1、不推仓:
// - 二十九片按自动化升级建造序一处登记:v3 登记的二十四片 + 消费v3(第二十五片)/
//   证据v3(第二十六片)/闹钟响铃(第二十七片)/队列健康(第二十八片)/
//   偏差看板(第二十九片);本片 v4 是第三十片不自登记不双计。并行新功能片
//   source-onboard 不在自动化升级建造序内,不入本登记,待下一版登记,不冒充已登记。
// - 分kind防双计:chain=十九片链路,meta=证据/证据v2/证据v3(只露出不入偏差总数),
//   consumer=消费v2/消费v3(汇总下层,偏差已在chain/repair逐片计,不重复加),
//   repair=偏差修复/解析器v2/官方门登记/断连重连/偏差看板(入总数)。
// - 逐片偏差点名:每片 openDeviations+blocked 单列,blockedSlices 逐片点名,
//   不拿总数掩盖单片未销;meta/consumer 的 blocked 同样点名但不双计总数。
// - 空不通过:运营片(chain+repair)全空恒 blocked;v3 六账 + 闹钟全确认 +
//   队列健康 + 偏差看板过,才谈放行;未注入闹钟/健康/看板状态恒未过,不垫判定。
// - 默认关 fail-closed:enabled 默认 false;关着只读汇总照常(看账不点火),
//   放行断言直接抛、可放行判定恒 false。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false;
//   汇总过不等于已送达/已闭环/已验收/自动化已真跑通。

import {
  AUTO_ACQUIRE_SLICES_V3, createAutoAcquireConsumerV3,
  summarizeAutoAcquireConsumerV3, type AutoAcquireConsumerV3,
} from './doors-auto-acquire-consumer-v3';
import { AUTO_ACQUIRE_EVIDENCE_V3_SNAPSHOT }
  from './doors-auto-acquire-evidence-v3';
import {
  summarizeAutoAcquireAlarms, type AutoAcquireAlarmRoutine,
} from './doors-auto-acquire-alarm-routine';
import type { AutoAcquireQueueHealth }
  from './doors-auto-acquire-queue-health';
import type { AutoAcquireDeviationDashboard }
  from './doors-auto-acquire-deviation-dashboard';

export type AutoAcquireSliceKindV4 = 'chain' | 'meta' | 'consumer' | 'repair';

/** 二十九片登记:建造序即登记序;kind 决定偏差是否入总数,防双计。 */
export const AUTO_ACQUIRE_SLICES_V4 = [
  ...AUTO_ACQUIRE_SLICES_V3,
  { order: 25, id: 'consumer-v3', kind: 'consumer', role: '二十四片全链消费口径汇总v3' },
  { order: 26, id: 'evidence-v3', kind: 'meta', role: '二十五片证据快照元证据不入链' },
  { order: 27, id: 'alarm-routine', kind: 'chain', role: '闹钟响铃确认须证据超时升偏差' },
  { order: 28, id: 'queue-health', kind: 'chain', role: '队列健康积压偏差率停摆判定' },
  { order: 29, id: 'deviation-dashboard', kind: 'repair', role: '偏差看板三类计数最老未销闭合率' },
] as const;

export type AutoAcquireSliceIdV4 = (typeof AUTO_ACQUIRE_SLICES_V4)[number]['id'];

export interface AutoAcquireConsumerV4Parts {
  consumerV3: AutoAcquireConsumerV3;
  /** 未注入恒 null:无闹钟状态不垫判定,alarmPassed 恒 false。 */
  alarmRoutine: AutoAcquireAlarmRoutine | null;
  /** 未注入恒 null:无健康观测不垫判定,queueHealthPassed 恒 false。 */
  queueHealth: AutoAcquireQueueHealth | null;
  /** 未注入恒 null:无看板观测不垫判定,deviationDashboardPassed 恒 false。 */
  deviationDashboard: AutoAcquireDeviationDashboard | null;
}

export interface AutoAcquireConsumerV4 {
  enabled: boolean;
  parts: AutoAcquireConsumerV4Parts;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 建 v4 汇总口:各片可注入既有状态只读引用,未注入建空账/null 默认关。 */
export function createAutoAcquireConsumerV4(options: {
  enabled?: boolean;
  parts?: Partial<AutoAcquireConsumerV4Parts>;
} = {}): AutoAcquireConsumerV4 {
  const p = options.parts ?? {};
  return {
    enabled: options.enabled ?? false,
    parts: {
      consumerV3: p.consumerV3 ?? createAutoAcquireConsumerV3(),
      alarmRoutine: p.alarmRoutine ?? null,
      queueHealth: p.queueHealth ?? null,
      deviationDashboard: p.deviationDashboard ?? null,
    },
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export interface AutoAcquireSliceSummaryV4 {
  order: number;
  id: AutoAcquireSliceIdV4;
  kind: AutoAcquireSliceKindV4;
  role: string;
  registered: number;
  openDeviations: number;
  blocked: boolean;
  /** 是否入偏差总数:meta/consumer 恒 false 防双计,其余 true。 */
  countsTowardTotal: boolean;
}

export interface AutoAcquireConsumerV4Summary {
  sliceCount: 29;
  slices: AutoAcquireSliceSummaryV4[];
  /** chain+repair 未销偏差合计;meta/consumer 不双计。 */
  totalOpenDeviations: number;
  /** 逐片点名:含 meta/consumer,哪片卡住一眼可见。 */
  blockedSlices: AutoAcquireSliceIdV4[];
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
  releasable: boolean;
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function row(
  def: (typeof AUTO_ACQUIRE_SLICES_V4)[number],
  registered: number, openDeviations: number,
): AutoAcquireSliceSummaryV4 {
  return {
    order: def.order, id: def.id, kind: def.kind, role: def.role,
    registered, openDeviations, blocked: openDeviations > 0,
    countsTowardTotal: def.kind === 'chain' || def.kind === 'repair',
  };
}

/** 二十九片只读汇总:逐片读既有状态,不写任何一片。 */
export function summarizeAutoAcquireConsumerV4(
  v4: AutoAcquireConsumerV4,
): AutoAcquireConsumerV4Summary {
  const p = v4.parts;
  const v3 = summarizeAutoAcquireConsumerV3(p.consumerV3);
  const v3ById = new Map(v3.slices.map((s) => [s.id, s]));
  const alarm = p.alarmRoutine ? summarizeAutoAcquireAlarms(p.alarmRoutine) : null;

  const slices = AUTO_ACQUIRE_SLICES_V4.map((def) => {
    switch (def.id) {
      case 'consumer-v3':
        return row(def, v3.sliceCount, v3.totalOpenDeviations);
      case 'evidence-v3':
        return row(def, AUTO_ACQUIRE_EVIDENCE_V3_SNAPSHOT.pieces.length,
          AUTO_ACQUIRE_EVIDENCE_V3_SNAPSHOT.deviationsOpen.length);
      case 'alarm-routine':
        return row(def, alarm?.fired ?? 0,
          alarm ? alarm.ringing + alarm.escalated : 0);
      case 'queue-health':
        return row(def, p.queueHealth?.totalItems ?? 0,
          p.queueHealth?.totalOpenDeviations ?? 0);
      case 'deviation-dashboard':
        return row(def, p.deviationDashboard?.total ?? 0,
          p.deviationDashboard?.open ?? 0);
      default: {
        const s = v3ById.get(def.id as never);
        if (!s) throw new Error(`auto-acquire-consumer-v4: slice missing ${def.id}`);
        return row(def, s.registered, s.openDeviations);
      }
    }
  });

  const operational = slices.filter((s) => s.countsTowardTotal);
  const totalOpenDeviations =
    operational.reduce((sum, s) => sum + s.openDeviations, 0);
  const allEmpty = operational.every((s) => s.registered === 0);
  const alarmPassed = alarm?.allAcked ?? false;
  const queueHealthPassed = p.queueHealth?.healthy ?? false;
  const deviationDashboardPassed = p.deviationDashboard?.passed ?? false;

  return {
    sliceCount: 29,
    slices,
    totalOpenDeviations,
    blockedSlices: slices.filter((s) => s.blocked).map((s) => s.id),
    allEmpty,
    deviationLedgerPassed: v3.deviationLedgerPassed,
    deviationAcceptPassed: v3.deviationAcceptPassed,
    deviationRepairPassed: v3.deviationRepairPassed,
    queueParserV2Passed: v3.queueParserV2Passed,
    officialRegistryPassed: v3.officialRegistryPassed,
    disconnectedReconnectPassed: v3.disconnectedReconnectPassed,
    alarmPassed,
    queueHealthPassed,
    deviationDashboardPassed,
    releasable: v4.enabled && !allEmpty && totalOpenDeviations === 0
      && v3.deviationLedgerPassed && v3.deviationAcceptPassed
      && v3.deviationRepairPassed && v3.queueParserV2Passed
      && v3.officialRegistryPassed && v3.disconnectedReconnectPassed
      && alarmPassed && queueHealthPassed && deviationDashboardPassed,
    enabled: v4.enabled,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 放行断言:默认关直接抛;空账/未销/九账未过逐项点名抛。不真放行不点火。 */
export function assertAutoAcquireConsumerV4Releasable(
  v4: AutoAcquireConsumerV4,
): void {
  if (!v4.enabled) {
    throw new Error('auto-acquire-consumer-v4: disabled (fail-closed), no release');
  }
  const s = summarizeAutoAcquireConsumerV4(v4);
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
  if (reasons.length > 0) {
    throw new Error(`auto-acquire-consumer-v4: not releasable: ${reasons.join('; ')}`);
  }
}

export const AUTO_ACQUIRE_CONSUMER_V4_SNAPSHOT = {
  sliceCount: 29,
  selfSlice: 'consumer-v4-is-30th-not-self-registered-no-double-count',
  excludedParallelSlice:
    'source-onboard-parallel-new-function-not-in-auto-acquire-order-pending-next-version',
  kindRule: 'chain+repair-count-toward-total-meta+consumer-named-not-double-counted',
  deviationRule: 'open-deviations-named-per-slice-any-operational-open-blocks',
  emptyRule: 'operational-all-empty-never-passes-nine-books-need-entries-and-zero-open',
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
