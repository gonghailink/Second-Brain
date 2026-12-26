// 数据源自动化获取 · 十七片全链消费口径汇总 v2 · 自动化获取升级第十九片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官16:14 订正:自动化获取不是
//  新起炉灶,是把现役农场加引擎管线升级成总线触发、会员开关、偏差验收
//  · liudi-auto-s1w36-1225)
//
// 本片只建「队列到偏差验收全链只读汇总」口径模型,不真跑、不碰 D1、不推仓:
// - 十七片链路一处看:队列/总线触发/偏差台账/消费口径v1/门形识别/解析器
//   兼容/闹钟例程/目录卡读回/合法门/增源只改队列/偏差验收/总线会员接线/
//   农场管线接线/现役五路/三写点/统一流程/大脑记账,逐片登记顺序与职责;
//   证据快照片是元证据不算链路片,不双计。
// - 只读汇总:只读各片既有状态计数(登记/可跑/偏差/验收等),不调用任何
//   登记/点火/抓取/入仓/销账写函数,不改各片状态;汇总前后各片账面不变。
// - 偏差一处露出:各片未销偏差逐片计数并汇总,未销大于 0 全链恒 blocked,
//   逐片点名哪片卡住,不藏、不抹账、不拿总数掩盖单片未销。
// - 空账不算过:十七片全空时判定恒 blocked(无登记不冒充全链跑通);
//   偏差验收片与偏差台账片都须有账且未销清零,才谈得上偏差验收过。
// - 默认关 fail-closed:enabled 默认 false;关着时只读汇总照常(看账不点火),
//   但全链放行断言直接抛、可放行判定恒 false。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false;
//   汇总过不等于已送达/已闭环/已验收/已上线给用户。

import {
  createAutoAcquireQueue, runnableAutoAcquireDoors, autoAcquireDeviations,
  type AutoAcquireQueue,
} from './doors-auto-acquire-queue';
import {
  createAutoAcquireBus, openAutoAcquireDeviations, type AutoAcquireBus,
} from './doors-auto-acquire-bus-trigger';
import {
  createAutoAcquireDeviationLedger, type AutoAcquireDeviationLedger,
} from './doors-auto-acquire-deviation-ledger';
import {
  createAutoAcquireConsumer, autoAcquireConsumerStatus,
  type AutoAcquireConsumer,
} from './doors-auto-acquire-consumer';
import {
  createAutoAcquireGateShapeRecognizer,
  type AutoAcquireGateShapeRecognizer,
} from './doors-auto-acquire-gate-shape';
import {
  createAutoAcquireParserCompat, type AutoAcquireParserCompat,
} from './doors-auto-acquire-parser-compat';
import {
  type AutoAcquireSchedule,
} from './doors-auto-acquire-schedule';
import {
  createAutoAcquireCatalogReadbackStore, catalogReadbackSummary,
  type AutoAcquireCatalogReadbackStore,
} from './doors-auto-acquire-catalog-readback';
import {
  createAutoAcquireLegalGateJudge, autoAcquireLegalGateLedgerSummary,
  type AutoAcquireLegalGateJudge,
} from './doors-auto-acquire-legal-gate';
import {
  createQueueOnlyAddRegistry, queueOnlyAddSummary,
  type QueueOnlyAddRegistry,
} from './doors-auto-acquire-queue-only-add';
import {
  createAutoAcquireDeviationAcceptBook,
  type AutoAcquireDeviationAcceptBook,
} from './doors-auto-acquire-deviation-accept';
import {
  createAutoAcquireBusMembershipWire, busMembershipWireSummary,
  type AutoAcquireBusMembershipWire,
} from './doors-auto-acquire-bus-membership-wire';
import {
  createFarmPipelineWire, summarizeFarmPipelineForBus,
  type FarmPipelineWire,
} from './doors-auto-acquire-farm-pipeline-wire';
import {
  createFiveLanes, summarizeFiveLanes, type FiveLanes,
} from './doors-auto-acquire-five-lanes';
import {
  createThreeWritesRegistry, threeWritesSummary,
  type ThreeWritesRegistry,
} from './doors-auto-acquire-three-writes';
import {
  createUnifiedFlowRegistry, unifiedFlowSummary,
  type UnifiedFlowRegistry,
} from './doors-auto-acquire-unified-flow';
import {
  createBrainLedgerRegistry, brainLedgerSummary,
  type BrainLedgerRegistry,
} from './doors-auto-acquire-brain-ledger';

/** 十七片链路登记:顺序即全链顺序,证据快照片为元证据不入链不双计。 */
export const AUTO_ACQUIRE_CHAIN_SLICES = [
  { order: 1, id: 'queue', role: '增源只改队列登记+合法门可跑判' },
  { order: 2, id: 'bus-trigger', role: '总线触发五闸+台账先入账' },
  { order: 3, id: 'deviation-ledger', role: '三类必修偏差台账逐项销' },
  { order: 4, id: 'consumer', role: '登记到入仓读回消费口径v1' },
  { order: 5, id: 'gate-shape', role: '门形识别官方/许可/公开/未知' },
  { order: 6, id: 'parser-compat', role: '队列解析器新旧字段双读' },
  { order: 7, id: 'schedule', role: '闹钟例程农场四跑管线日跑' },
  { order: 8, id: 'catalog-readback', role: '目录卡读回对版批量入仓' },
  { order: 9, id: 'legal-gate', role: '合法门优先许可未核挡下' },
  { order: 10, id: 'queue-only-add', role: '增源只改队列手工派单拒绝' },
  { order: 11, id: 'deviation-accept', role: '偏差验收状态机指挥官逐项' },
  { order: 12, id: 'bus-membership-wire', role: '总线触发会员开关同一开关' },
  { order: 13, id: 'farm-pipeline-wire', role: '农场推湖管线五表偏差汇总' },
  { order: 14, id: 'five-lanes', role: '现役五路分工分道入池' },
  { order: 15, id: 'three-writes', role: '新增源三写齐才算登记' },
  { order: 16, id: 'unified-flow', role: '统一流程四阶段矛盾挡入池' },
  { order: 17, id: 'brain-ledger', role: '大脑记账机器干活配置不进脑' },
] as const;

export type AutoAcquireChainSliceId =
  (typeof AUTO_ACQUIRE_CHAIN_SLICES)[number]['id'];

export interface AutoAcquireConsumerV2Parts {
  queue: AutoAcquireQueue;
  bus: AutoAcquireBus;
  deviationLedger: AutoAcquireDeviationLedger;
  consumer: AutoAcquireConsumer;
  gateShape: AutoAcquireGateShapeRecognizer;
  parserCompat: AutoAcquireParserCompat;
  schedule: AutoAcquireSchedule;
  catalogReadback: AutoAcquireCatalogReadbackStore;
  legalGate: AutoAcquireLegalGateJudge;
  queueOnlyAdd: QueueOnlyAddRegistry;
  deviationAccept: AutoAcquireDeviationAcceptBook;
  busMembershipWire: AutoAcquireBusMembershipWire;
  farmPipelineWire: FarmPipelineWire;
  fiveLanes: FiveLanes;
  threeWrites: ThreeWritesRegistry;
  unifiedFlow: UnifiedFlowRegistry;
  brainLedger: BrainLedgerRegistry;
}

export interface AutoAcquireConsumerV2 {
  enabled: boolean;
  parts: AutoAcquireConsumerV2Parts;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/**
 * 建全链汇总口:各片可注入既有状态(只读引用,不接管不改写),
 * 未注入的片建空账默认关;本口自身 enabled 默认关。
 */
export function createAutoAcquireConsumerV2(options: {
  enabled?: boolean;
  parts?: Partial<AutoAcquireConsumerV2Parts>;
} = {}): AutoAcquireConsumerV2 {
  const p = options.parts ?? {};
  return {
    enabled: options.enabled ?? false,
    parts: {
      queue: p.queue ?? createAutoAcquireQueue(),
      bus: p.bus ?? createAutoAcquireBus(),
      deviationLedger: p.deviationLedger ?? createAutoAcquireDeviationLedger(),
      consumer: p.consumer ?? createAutoAcquireConsumer(),
      gateShape: p.gateShape ?? createAutoAcquireGateShapeRecognizer(),
      parserCompat: p.parserCompat ?? createAutoAcquireParserCompat(),
      schedule: p.schedule ?? { enabled: false, routines: new Map(), delivered: false, accepted: false, price: null, chainClosed: false },
      catalogReadback: p.catalogReadback ?? createAutoAcquireCatalogReadbackStore(),
      legalGate: p.legalGate ?? createAutoAcquireLegalGateJudge(),
      queueOnlyAdd: p.queueOnlyAdd ?? createQueueOnlyAddRegistry(),
      deviationAccept: p.deviationAccept ?? createAutoAcquireDeviationAcceptBook(),
      busMembershipWire: p.busMembershipWire ?? createAutoAcquireBusMembershipWire(),
      farmPipelineWire: p.farmPipelineWire ?? createFarmPipelineWire(),
      fiveLanes: p.fiveLanes ?? createFiveLanes(),
      threeWrites: p.threeWrites ?? createThreeWritesRegistry(),
      unifiedFlow: p.unifiedFlow ?? createUnifiedFlowRegistry(),
      brainLedger: p.brainLedger ?? createBrainLedgerRegistry(),
    },
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export interface AutoAcquireSliceSummary {
  order: number;
  id: AutoAcquireChainSliceId;
  role: string;
  /** 该片账面登记量(各片口径不同,只作露出不跨片相加冒充总量)。 */
  registered: number;
  /** 该片未销偏差数;大于 0 即该片卡住全链。 */
  openDeviations: number;
  blocked: boolean;
}

export interface AutoAcquireConsumerV2Summary {
  sliceCount: 17;
  slices: AutoAcquireSliceSummary[];
  /** 未销偏差逐片相加(偏差是同类账,可加;登记量口径不同不加)。 */
  totalOpenDeviations: number;
  blockedSlices: AutoAcquireChainSliceId[];
  /** 十七片账面全空恒 true,空账不算全链跑通。 */
  allEmpty: boolean;
  deviationLedgerPassed: boolean;
  deviationAcceptPassed: boolean;
  /** 默认关恒 false;开闸且无未销偏差且非空账且偏差两账过才 true。 */
  releasable: boolean;
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function slice(
  order: number, id: AutoAcquireChainSliceId, role: string,
  registered: number, openDeviations: number,
): AutoAcquireSliceSummary {
  return { order, id, role, registered, openDeviations, blocked: openDeviations > 0 };
}

/**
 * 全链只读汇总:逐片读既有状态计数,不写任何一片。
 * 偏差两账(台账/验收)须有账且未销清零才算过,空账不算过。
 */
export function summarizeAutoAcquireConsumerV2(
  v2: AutoAcquireConsumerV2,
): AutoAcquireConsumerV2Summary {
  const p = v2.parts;
  const consumerStatus = autoAcquireConsumerStatus(p.consumer);
  const catalog = catalogReadbackSummary(p.catalogReadback);
  const legal = autoAcquireLegalGateLedgerSummary(p.legalGate);
  const queueOnly = queueOnlyAddSummary(p.queueOnlyAdd);
  const wire = busMembershipWireSummary(p.busMembershipWire);
  const farm = summarizeFarmPipelineForBus(p.farmPipelineWire);
  const lanes = summarizeFiveLanes(p.fiveLanes);
  const three = threeWritesSummary(p.threeWrites);
  const flow = unifiedFlowSummary(p.unifiedFlow);
  const brain = brainLedgerSummary(p.brainLedger);

  const deviationLedgerOpen = [...p.deviationLedger.entries.values()]
    .filter((e) => e.resolvedAt === null).length;
  const deviationAcceptOpen = [...p.deviationAccept.entries.values()]
    .filter((e) => e.state !== 'accepted').length;
  const scheduleRuns = [...p.schedule.routines.values()]
    .reduce((sum, r) => sum + r.runCount, 0);

  const slices: AutoAcquireSliceSummary[] = [
    slice(1, 'queue', AUTO_ACQUIRE_CHAIN_SLICES[0].role,
      p.queue.doors.size, autoAcquireDeviations(p.queue).length),
    slice(2, 'bus-trigger', AUTO_ACQUIRE_CHAIN_SLICES[1].role,
      p.bus.ledger.size, openAutoAcquireDeviations(p.bus).length),
    slice(3, 'deviation-ledger', AUTO_ACQUIRE_CHAIN_SLICES[2].role,
      p.deviationLedger.entries.size, deviationLedgerOpen),
    slice(4, 'consumer', AUTO_ACQUIRE_CHAIN_SLICES[3].role,
      consumerStatus.registeredSources,
      consumerStatus.queueDeviationCount + consumerStatus.openBusDeviationCount),
    slice(5, 'gate-shape', AUTO_ACQUIRE_CHAIN_SLICES[4].role,
      p.gateShape.records.size, p.gateShape.deviations.length),
    slice(6, 'parser-compat', AUTO_ACQUIRE_CHAIN_SLICES[5].role,
      p.parserCompat.parsedNew + p.parserCompat.parsedOld + p.parserCompat.parsedMixed,
      p.parserCompat.deviations.length),
    slice(7, 'schedule', AUTO_ACQUIRE_CHAIN_SLICES[6].role,
      p.schedule.routines.size, 0),
    slice(8, 'catalog-readback', AUTO_ACQUIRE_CHAIN_SLICES[7].role,
      catalog.expectations, catalog.deviationCount),
    slice(9, 'legal-gate', AUTO_ACQUIRE_CHAIN_SLICES[8].role,
      legal.judged, p.legalGate.deviations.length),
    slice(10, 'queue-only-add', AUTO_ACQUIRE_CHAIN_SLICES[9].role,
      queueOnly.registered, queueOnly.rejectionCount),
    slice(11, 'deviation-accept', AUTO_ACQUIRE_CHAIN_SLICES[10].role,
      p.deviationAccept.entries.size, deviationAcceptOpen),
    slice(12, 'bus-membership-wire', AUTO_ACQUIRE_CHAIN_SLICES[11].role,
      wire.switches, wire.denied),
    slice(13, 'farm-pipeline-wire', AUTO_ACQUIRE_CHAIN_SLICES[12].role,
      farm.farm.totalRuns + farm.enginePipeline.totalRuns,
      farm.farm.openDeviations + farm.enginePipeline.openDeviations),
    slice(14, 'five-lanes', AUTO_ACQUIRE_CHAIN_SLICES[13].role,
      lanes.totalJobs, lanes.openDeviations),
    slice(15, 'three-writes', AUTO_ACQUIRE_CHAIN_SLICES[14].role,
      three.opened, three.pending),
    slice(16, 'unified-flow', AUTO_ACQUIRE_CHAIN_SLICES[15].role,
      flow.opened, flow.blockedContradiction + flow.unresolvedContradictions),
    slice(17, 'brain-ledger', AUTO_ACQUIRE_CHAIN_SLICES[16].role,
      brain.ledgerLines, brain.violations + brain.awaitingMachine),
  ];

  const totalOpenDeviations = slices.reduce((s, x) => s + x.openDeviations, 0);
  const blockedSlices = slices.filter((x) => x.blocked).map((x) => x.id);
  const allEmpty = slices.every((x) => x.registered === 0) && scheduleRuns === 0
    && runnableAutoAcquireDoors(p.queue).length === 0;
  const deviationLedgerPassed =
    p.deviationLedger.entries.size > 0 && deviationLedgerOpen === 0;
  const deviationAcceptPassed =
    p.deviationAccept.entries.size > 0 && deviationAcceptOpen === 0;

  return {
    sliceCount: 17,
    slices,
    totalOpenDeviations,
    blockedSlices,
    allEmpty,
    deviationLedgerPassed,
    deviationAcceptPassed,
    releasable: v2.enabled && !allEmpty && totalOpenDeviations === 0
      && deviationLedgerPassed && deviationAcceptPassed,
    enabled: v2.enabled,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/**
 * 全链放行断言:默认关直接抛;空账/未销偏差/偏差两账未过逐项点名抛。
 * 本片不提供真放行/真点火函数,断言过不等于已送达/已闭环。
 */
export function assertAutoAcquireConsumerV2Releasable(
  v2: AutoAcquireConsumerV2,
): void {
  if (!v2.enabled) {
    throw new Error('auto-acquire-consumer-v2: disabled (fail-closed), no release');
  }
  const summary = summarizeAutoAcquireConsumerV2(v2);
  const reasons: string[] = [];
  if (summary.allEmpty) reasons.push('十七片全空账,空账不算全链跑通');
  if (summary.totalOpenDeviations > 0) {
    reasons.push(
      `未销偏差 ${summary.totalOpenDeviations} 项卡在 ${summary.blockedSlices.join(',')}`,
    );
  }
  if (!summary.deviationLedgerPassed) reasons.push('偏差台账未过(无账或未销清零)');
  if (!summary.deviationAcceptPassed) reasons.push('偏差验收未过(无账或未逐项验收)');
  if (reasons.length > 0) {
    throw new Error(`auto-acquire-consumer-v2: not releasable: ${reasons.join('; ')}`);
  }
}

export const AUTO_ACQUIRE_CONSUMER_V2_SNAPSHOT = {
  chain: 'queue->bus-trigger->deviation-ledger->consumer->gate-shape->parser-compat->schedule->catalog-readback->legal-gate->queue-only-add->deviation-accept->bus-membership-wire->farm-pipeline-wire->five-lanes->three-writes->unified-flow->brain-ledger',
  sliceCount: 17,
  evidenceSliceRule: 'evidence-snapshot-is-meta-not-chain-slice-no-double-count',
  readOnlyRule: 'summary-reads-existing-state-only-never-writes-any-slice',
  deviationRule: 'open-deviations-exposed-per-slice-any-open-blocks-chain',
  emptyRule: 'all-empty-never-passes-deviation-books-need-entries-and-zero-open',
  defaultEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;
