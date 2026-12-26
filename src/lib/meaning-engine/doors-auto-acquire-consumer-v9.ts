// 数据源自动化获取 · 四十片全链消费口径汇总 v9 · 自动化获取升级第四十一片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官16:14 订正:自动化获取不是
//  新起炉灶,是把现役农场加引擎管线升级成总线触发、会员开关、偏差验收
//  · liudi-auto-s1w58-1225)
//
// 本片只建「四十片登记入链只读汇总」口径模型,不真跑、不碰 D1、不推仓:
// - 四十片按自动化升级建造序一处登记:v8 登记的三十八片 + 消费v8(第三十九片)/
//   证据v8(第四十片);本片 v9 是第四十一片不自登记不双计。
//   并行新功能片 source-onboard/ignition-guard/farm-run-receipt/
//   pipeline-run-receipt/daily-summary/weekly-summary/monthly-summary/
//   quarterly-summary/yearly-summary/summary-board/alert/escalation
//   不在自动化升级建造序内,不入本登记,待下一版,不冒充已登记。
// - 分kind防双计:chain=二十片链路,meta=证据至证据v9共八片
//   (只露出不入偏差总数),consumer=消费v2至消费v9共七片(汇总下层,
//   偏差已在chain/repair逐片计,不重复加),repair=偏差修复/解析器v2/
//   官方门登记/断连重连/偏差看板(入总数)。
// - 逐片偏差点名:每片 openDeviations+blocked 单列,blockedSlices 逐片点名,
//   不拿总数掩盖单片未销;meta/consumer 的 blocked 同样点名但不双计总数。
// - 空不通过:运营片(chain+repair)全空恒 blocked;v9 十账全过才谈放行,
//   未注入状态恒未过,不垫判定。
// - 默认关 fail-closed:enabled 默认 false;关着只读汇总照常(看账不点火),
//   放行断言直接抛、可放行判定恒 false。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false;
//   汇总过不等于已送达/已闭环/已验收/自动化已真跑通。

import {
  AUTO_ACQUIRE_SLICES_V8, createAutoAcquireConsumerV8,
  summarizeAutoAcquireConsumerV8, type AutoAcquireConsumerV8,
} from './doors-auto-acquire-consumer-v8';
import { AUTO_ACQUIRE_EVIDENCE_V8_SNAPSHOT }
  from './doors-auto-acquire-evidence-v8';

export type AutoAcquireSliceKindV9 = 'chain' | 'meta' | 'consumer' | 'repair';

/** 四十片登记:建造序即登记序;kind 决定偏差是否入总数,防双计。 */
export const AUTO_ACQUIRE_SLICES_V9 = [
  ...AUTO_ACQUIRE_SLICES_V8,
  { order: 39, id: 'consumer-v8', kind: 'consumer', role: '三十八片全链消费口径汇总v8' },
  { order: 40, id: 'evidence-v8', kind: 'meta', role: '三十八片证据快照元证据不入链' },
] as const;

export type AutoAcquireSliceIdV9 = (typeof AUTO_ACQUIRE_SLICES_V9)[number]['id'];

export interface AutoAcquireConsumerV9Parts {
  consumerV8: AutoAcquireConsumerV8;
}

export interface AutoAcquireConsumerV9 {
  enabled: boolean;
  parts: AutoAcquireConsumerV9Parts;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 建 v9 汇总口:可注入既有 v8 状态只读引用,未注入建空账默认关。 */
export function createAutoAcquireConsumerV9(options: {
  enabled?: boolean;
  parts?: Partial<AutoAcquireConsumerV9Parts>;
} = {}): AutoAcquireConsumerV9 {
  const p = options.parts ?? {};
  return {
    enabled: options.enabled ?? false,
    parts: {
      consumerV8: p.consumerV8 ?? createAutoAcquireConsumerV8(),
    },
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export interface AutoAcquireSliceSummaryV9 {
  order: number;
  id: AutoAcquireSliceIdV9;
  kind: AutoAcquireSliceKindV9;
  role: string;
  registered: number;
  openDeviations: number;
  blocked: boolean;
  /** 是否入偏差总数:meta/consumer 恒 false 防双计,其余 true。 */
  countsTowardTotal: boolean;
}

export interface AutoAcquireConsumerV9Summary {
  sliceCount: 40;
  slices: AutoAcquireSliceSummaryV9[];
  /** chain+repair 未销偏差合计;meta/consumer 不双计。 */
  totalOpenDeviations: number;
  /** 逐片点名:含 meta/consumer,哪片卡住一眼可见。 */
  blockedSlices: AutoAcquireSliceIdV9[];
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
  def: (typeof AUTO_ACQUIRE_SLICES_V9)[number],
  registered: number, openDeviations: number,
): AutoAcquireSliceSummaryV9 {
  return {
    order: def.order, id: def.id, kind: def.kind, role: def.role,
    registered, openDeviations, blocked: openDeviations > 0,
    countsTowardTotal: def.kind === 'chain' || def.kind === 'repair',
  };
}

/** 四十片只读汇总:逐片读既有状态,不写任何一片。 */
export function summarizeAutoAcquireConsumerV9(
  v9: AutoAcquireConsumerV9,
): AutoAcquireConsumerV9Summary {
  const v8 = summarizeAutoAcquireConsumerV8(v9.parts.consumerV8);
  const v8ById = new Map(v8.slices.map((s) => [s.id, s]));

  const slices = AUTO_ACQUIRE_SLICES_V9.map((def) => {
    switch (def.id) {
      case 'consumer-v8':
        return row(def, v8.sliceCount, v8.totalOpenDeviations);
      case 'evidence-v8':
        return row(def, AUTO_ACQUIRE_EVIDENCE_V8_SNAPSHOT.pieces.length,
          AUTO_ACQUIRE_EVIDENCE_V8_SNAPSHOT.deviationsOpen.length);
      default: {
        const s = v8ById.get(def.id as never);
        if (!s) throw new Error(`auto-acquire-consumer-v9: slice missing ${def.id}`);
        return row(def, s.registered, s.openDeviations);
      }
    }
  });

  const operational = slices.filter((s) => s.countsTowardTotal);
  const totalOpenDeviations =
    operational.reduce((sum, s) => sum + s.openDeviations, 0);
  const allEmpty = operational.every((s) => s.registered === 0);
  const tenBooksPassed = v8.deviationLedgerPassed && v8.deviationAcceptPassed
    && v8.deviationRepairPassed && v8.queueParserV2Passed
    && v8.officialRegistryPassed && v8.disconnectedReconnectPassed
    && v8.alarmPassed && v8.queueHealthPassed && v8.deviationDashboardPassed
    && v8.sourceRetirePassed;

  return {
    sliceCount: 40,
    slices,
    totalOpenDeviations,
    blockedSlices: slices.filter((s) => s.blocked).map((s) => s.id),
    allEmpty,
    deviationLedgerPassed: v8.deviationLedgerPassed,
    deviationAcceptPassed: v8.deviationAcceptPassed,
    deviationRepairPassed: v8.deviationRepairPassed,
    queueParserV2Passed: v8.queueParserV2Passed,
    officialRegistryPassed: v8.officialRegistryPassed,
    disconnectedReconnectPassed: v8.disconnectedReconnectPassed,
    alarmPassed: v8.alarmPassed,
    queueHealthPassed: v8.queueHealthPassed,
    deviationDashboardPassed: v8.deviationDashboardPassed,
    sourceRetirePassed: v8.sourceRetirePassed,
    releasable: v9.enabled && !allEmpty && totalOpenDeviations === 0
      && tenBooksPassed,
    enabled: v9.enabled,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 放行断言:默认关直接抛;空账/未销/十账未过逐项点名抛。不真放行不点火。 */
export function assertAutoAcquireConsumerV9Releasable(
  v9: AutoAcquireConsumerV9,
): void {
  if (!v9.enabled) {
    throw new Error('auto-acquire-consumer-v9: disabled (fail-closed), no release');
  }
  const s = summarizeAutoAcquireConsumerV9(v9);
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
    throw new Error(`auto-acquire-consumer-v9: not releasable: ${reasons.join('; ')}`);
  }
}

export const AUTO_ACQUIRE_CONSUMER_V9_SNAPSHOT = {
  sliceCount: 40,
  selfSlice: 'consumer-v9-is-39th-not-self-registered-no-double-count',
  excludedParallelSlices:
    'source-onboard+ignition-guard+farm-run-receipt+pipeline-run-receipt+daily-summary+weekly-summary+monthly-summary+quarterly-summary+yearly-summary+summary-board+alert+escalation-parallel-not-in-auto-acquire-order-pending-next-version',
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
