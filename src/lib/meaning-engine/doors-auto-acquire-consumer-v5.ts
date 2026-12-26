// 数据源自动化获取 · 三十二片全链消费口径汇总 v5 · 自动化获取升级第三十三片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官16:14 订正:自动化获取不是
//  新起炉灶,是把现役农场加引擎管线升级成总线触发、会员开关、偏差验收
//  · liudi-auto-s1w50-1225)
//
// 本片只建「三十二片登记入链只读汇总」口径模型,不真跑、不碰 D1、不推仓:
// - 三十二片按自动化升级建造序一处登记:v4 登记的二十九片 + 消费v4(第三十片)/
//   证据v4(第三十一片)/源退役(第三十二片);本片 v5 是第三十三片不自登记不双计。
//   并行新功能片 source-onboard/ignition-guard/farm-run-receipt/
//   pipeline-run-receipt 不在自动化升级建造序内,不入本登记,待下一版,不冒充已登记。
// - 分kind防双计:chain=二十片链路,meta=证据/证据v2/证据v3/证据v4(只露出不入
//   偏差总数),consumer=消费v2/消费v3/消费v4(汇总下层,偏差已在chain/repair逐片
//   计,不重复加),repair=偏差修复/解析器v2/官方门登记/断连重连/偏差看板(入总数)。
// - 逐片偏差点名:每片 openDeviations+blocked 单列,blockedSlices 逐片点名,
//   不拿总数掩盖单片未销;meta/consumer 的 blocked 同样点名但不双计总数。
//   源退役行 open = 待退役数 + 随附未销偏差数(退役不销偏差,如实入总数)。
// - 空不通过:运营片(chain+repair)全空恒 blocked;v4 九账 + 源退役账过,
//   才谈放行;未注入源退役状态恒未过,不垫判定。
// - 默认关 fail-closed:enabled 默认 false;关着只读汇总照常(看账不点火),
//   放行断言直接抛、可放行判定恒 false。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false;
//   汇总过不等于已送达/已闭环/已验收/自动化已真跑通。

import {
  AUTO_ACQUIRE_SLICES_V4, createAutoAcquireConsumerV4,
  summarizeAutoAcquireConsumerV4, type AutoAcquireConsumerV4,
} from './doors-auto-acquire-consumer-v4';
import { AUTO_ACQUIRE_EVIDENCE_V4_SNAPSHOT }
  from './doors-auto-acquire-evidence-v4';
import {
  summarizeSourceRetire, type SourceRetireRegistry,
} from './doors-auto-acquire-source-retire';

export type AutoAcquireSliceKindV5 = 'chain' | 'meta' | 'consumer' | 'repair';

/** 三十二片登记:建造序即登记序;kind 决定偏差是否入总数,防双计。 */
export const AUTO_ACQUIRE_SLICES_V5 = [
  ...AUTO_ACQUIRE_SLICES_V4,
  { order: 30, id: 'consumer-v4', kind: 'consumer', role: '二十九片全链消费口径汇总v4' },
  { order: 31, id: 'evidence-v4', kind: 'meta', role: '三十片证据快照元证据不入链' },
  { order: 32, id: 'source-retire', kind: 'chain', role: '源退役停队列关开关留账不删偏差随附' },
] as const;

export type AutoAcquireSliceIdV5 = (typeof AUTO_ACQUIRE_SLICES_V5)[number]['id'];

export interface AutoAcquireConsumerV5Parts {
  consumerV4: AutoAcquireConsumerV4;
  /** 未注入恒 null:无源退役状态不垫判定,sourceRetirePassed 恒 false。 */
  sourceRetire: SourceRetireRegistry | null;
}

export interface AutoAcquireConsumerV5 {
  enabled: boolean;
  parts: AutoAcquireConsumerV5Parts;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 建 v5 汇总口:各片可注入既有状态只读引用,未注入建空账/null 默认关。 */
export function createAutoAcquireConsumerV5(options: {
  enabled?: boolean;
  parts?: Partial<AutoAcquireConsumerV5Parts>;
} = {}): AutoAcquireConsumerV5 {
  const p = options.parts ?? {};
  return {
    enabled: options.enabled ?? false,
    parts: {
      consumerV4: p.consumerV4 ?? createAutoAcquireConsumerV4(),
      sourceRetire: p.sourceRetire ?? null,
    },
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export interface AutoAcquireSliceSummaryV5 {
  order: number;
  id: AutoAcquireSliceIdV5;
  kind: AutoAcquireSliceKindV5;
  role: string;
  registered: number;
  openDeviations: number;
  blocked: boolean;
  /** 是否入偏差总数:meta/consumer 恒 false 防双计,其余 true。 */
  countsTowardTotal: boolean;
}

export interface AutoAcquireConsumerV5Summary {
  sliceCount: 32;
  slices: AutoAcquireSliceSummaryV5[];
  /** chain+repair 未销偏差合计;meta/consumer 不双计。 */
  totalOpenDeviations: number;
  /** 逐片点名:含 meta/consumer,哪片卡住一眼可见。 */
  blockedSlices: AutoAcquireSliceIdV5[];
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
  def: (typeof AUTO_ACQUIRE_SLICES_V5)[number],
  registered: number, openDeviations: number,
): AutoAcquireSliceSummaryV5 {
  return {
    order: def.order, id: def.id, kind: def.kind, role: def.role,
    registered, openDeviations, blocked: openDeviations > 0,
    countsTowardTotal: def.kind === 'chain' || def.kind === 'repair',
  };
}

/** 三十二片只读汇总:逐片读既有状态,不写任何一片。 */
export function summarizeAutoAcquireConsumerV5(
  v5: AutoAcquireConsumerV5,
): AutoAcquireConsumerV5Summary {
  const p = v5.parts;
  const v4 = summarizeAutoAcquireConsumerV4(p.consumerV4);
  const v4ById = new Map(v4.slices.map((s) => [s.id, s]));
  const retire = p.sourceRetire ? summarizeSourceRetire(p.sourceRetire) : null;

  const slices = AUTO_ACQUIRE_SLICES_V5.map((def) => {
    switch (def.id) {
      case 'consumer-v4':
        return row(def, v4.sliceCount, v4.totalOpenDeviations);
      case 'evidence-v4':
        return row(def, AUTO_ACQUIRE_EVIDENCE_V4_SNAPSHOT.pieces.length,
          AUTO_ACQUIRE_EVIDENCE_V4_SNAPSHOT.deviationsOpen.length);
      case 'source-retire':
        return row(def, retire?.total ?? 0,
          retire ? retire.pending.length + retire.carriedOpenDeviations : 0);
      default: {
        const s = v4ById.get(def.id as never);
        if (!s) throw new Error(`auto-acquire-consumer-v5: slice missing ${def.id}`);
        return row(def, s.registered, s.openDeviations);
      }
    }
  });

  const operational = slices.filter((s) => s.countsTowardTotal);
  const totalOpenDeviations =
    operational.reduce((sum, s) => sum + s.openDeviations, 0);
  const allEmpty = operational.every((s) => s.registered === 0);
  const sourceRetirePassed = retire !== null && retire.allRetired
    && retire.carriedOpenDeviations === 0;

  return {
    sliceCount: 32,
    slices,
    totalOpenDeviations,
    blockedSlices: slices.filter((s) => s.blocked).map((s) => s.id),
    allEmpty,
    deviationLedgerPassed: v4.deviationLedgerPassed,
    deviationAcceptPassed: v4.deviationAcceptPassed,
    deviationRepairPassed: v4.deviationRepairPassed,
    queueParserV2Passed: v4.queueParserV2Passed,
    officialRegistryPassed: v4.officialRegistryPassed,
    disconnectedReconnectPassed: v4.disconnectedReconnectPassed,
    alarmPassed: v4.alarmPassed,
    queueHealthPassed: v4.queueHealthPassed,
    deviationDashboardPassed: v4.deviationDashboardPassed,
    sourceRetirePassed,
    releasable: v5.enabled && !allEmpty && totalOpenDeviations === 0
      && v4.deviationLedgerPassed && v4.deviationAcceptPassed
      && v4.deviationRepairPassed && v4.queueParserV2Passed
      && v4.officialRegistryPassed && v4.disconnectedReconnectPassed
      && v4.alarmPassed && v4.queueHealthPassed && v4.deviationDashboardPassed
      && sourceRetirePassed,
    enabled: v5.enabled,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 放行断言:默认关直接抛;空账/未销/十账未过逐项点名抛。不真放行不点火。 */
export function assertAutoAcquireConsumerV5Releasable(
  v5: AutoAcquireConsumerV5,
): void {
  if (!v5.enabled) {
    throw new Error('auto-acquire-consumer-v5: disabled (fail-closed), no release');
  }
  const s = summarizeAutoAcquireConsumerV5(v5);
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
    throw new Error(`auto-acquire-consumer-v5: not releasable: ${reasons.join('; ')}`);
  }
}

export const AUTO_ACQUIRE_CONSUMER_V5_SNAPSHOT = {
  sliceCount: 32,
  selfSlice: 'consumer-v5-is-33rd-not-self-registered-no-double-count',
  excludedParallelSlices:
    'source-onboard+ignition-guard+farm-run-receipt+pipeline-run-receipt-parallel-not-in-auto-acquire-order-pending-next-version',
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
