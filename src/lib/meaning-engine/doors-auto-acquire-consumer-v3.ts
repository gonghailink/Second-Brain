// 数据源自动化获取 · 二十四片全链消费口径汇总 v3 · 自动化获取升级第二十五片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官16:14 订正:自动化获取不是
//  新起炉灶,是把现役农场加引擎管线升级成总线触发、会员开关、偏差验收
//  · liudi-auto-s1w42-1225)
//
// 本片只建「二十四片登记入链只读汇总」口径模型,不真跑、不碰 D1、不推仓:
// - 二十四片按建造序一处登记:队列/总线触发/偏差台账/消费v1/证据/门形/
//   解析器兼容/闹钟/目录卡读回/合法门/增源只改队列/偏差验收/总线会员/
//   农场管线/现役五路/三写点/统一流程/大脑记账/消费v2/证据v2/偏差修复/
//   队列解析器v2/官方门登记/断连重连;本片 v3 是第二十五片不自登记不双计。
// - 分kind防双计:chain=十七片链路,meta=证据/证据v2(只露出不入偏差总数),
//   consumer=消费v2(汇总十七片,偏差已在chain逐片计,不重复加),
//   repair=偏差修复/解析器v2/官方门登记/断连重连(偏差三处修复口径,入总数)。
// - 逐片偏差点名:每片 openDeviations+blocked 单列,blockedSlices 逐片点名,
//   不拿总数掩盖单片未销;meta/consumer 的 blocked 同样点名但不双计总数。
// - 空不通过:运营片(chain+repair)全空恒 blocked;偏差台账/验收/修复/
//   官方门/断连五账须有账且未销清零,解析器v2须有解析且偏差清零,才谈放行。
// - 默认关 fail-closed:enabled 默认 false;关着只读汇总照常(看账不点火),
//   放行断言直接抛、可放行判定恒 false。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false;
//   汇总过不等于已送达/已闭环/已验收/自动化已真跑通。

import {
  createAutoAcquireConsumerV2, summarizeAutoAcquireConsumerV2,
  type AutoAcquireConsumerV2,
} from './doors-auto-acquire-consumer-v2';
import { AUTO_ACQUIRE_EVIDENCE_SNAPSHOT } from './doors-auto-acquire-evidence';
import { AUTO_ACQUIRE_EVIDENCE_V2_SNAPSHOT } from './doors-auto-acquire-evidence-v2';
import {
  createAutoAcquireDeviationRepairBook,
  type AutoAcquireDeviationRepairBook,
} from './doors-auto-acquire-deviation-repair';
import {
  createAutoAcquireQueueParserV2, type AutoAcquireQueueParserV2,
} from './doors-auto-acquire-queue-parser-v2';
import {
  createOfficialRegistry, officialRegistrySummary, type OfficialRegistry,
} from './doors-auto-acquire-official-registry';
import {
  createDisconnectedReconnectLedger, summarizeDisconnectedReconnect,
  type DisconnectedReconnectLedger,
} from './doors-auto-acquire-disconnected-reconnect';

export type AutoAcquireSliceKindV3 = 'chain' | 'meta' | 'consumer' | 'repair';

/** 二十四片登记:建造序即登记序;kind 决定偏差是否入总数,防双计。 */
export const AUTO_ACQUIRE_SLICES_V3 = [
  { order: 1, id: 'queue', kind: 'chain', role: '增源只改队列登记+合法门可跑判' },
  { order: 2, id: 'bus-trigger', kind: 'chain', role: '总线触发五闸+台账先入账' },
  { order: 3, id: 'deviation-ledger', kind: 'chain', role: '三类必修偏差台账逐项销' },
  { order: 4, id: 'consumer', kind: 'chain', role: '登记到入仓读回消费口径v1' },
  { order: 5, id: 'evidence', kind: 'meta', role: '四片证据快照元证据不入链' },
  { order: 6, id: 'gate-shape', kind: 'chain', role: '门形识别官方/许可/公开/未知' },
  { order: 7, id: 'parser-compat', kind: 'chain', role: '队列解析器新旧字段双读' },
  { order: 8, id: 'schedule', kind: 'chain', role: '闹钟例程农场四跑管线日跑' },
  { order: 9, id: 'catalog-readback', kind: 'chain', role: '目录卡读回对版批量入仓' },
  { order: 10, id: 'legal-gate', kind: 'chain', role: '合法门优先许可未核挡下' },
  { order: 11, id: 'queue-only-add', kind: 'chain', role: '增源只改队列手工派单拒绝' },
  { order: 12, id: 'deviation-accept', kind: 'chain', role: '偏差验收状态机指挥官逐项' },
  { order: 13, id: 'bus-membership-wire', kind: 'chain', role: '总线触发会员开关同一开关' },
  { order: 14, id: 'farm-pipeline-wire', kind: 'chain', role: '农场推湖管线五表偏差汇总' },
  { order: 15, id: 'five-lanes', kind: 'chain', role: '现役五路分工分道入池' },
  { order: 16, id: 'three-writes', kind: 'chain', role: '新增源三写齐才算登记' },
  { order: 17, id: 'unified-flow', kind: 'chain', role: '统一流程四阶段矛盾挡入池' },
  { order: 18, id: 'brain-ledger', kind: 'chain', role: '大脑记账机器干活配置不进脑' },
  { order: 19, id: 'consumer-v2', kind: 'consumer', role: '十七片全链消费口径汇总v2' },
  { order: 20, id: 'evidence-v2', kind: 'meta', role: '十九片证据快照元证据不入链' },
  { order: 21, id: 'deviation-repair', kind: 'repair', role: '偏差三处修复证据槽逐项' },
  { order: 22, id: 'queue-parser-v2', kind: 'repair', role: '队列解析器兼容二版版本钉迁移' },
  { order: 23, id: 'official-registry', kind: 'repair', role: '官方门登记四件齐' },
  { order: 24, id: 'disconnected-reconnect', kind: 'repair', role: '断连待补重连三件齐' },
] as const;

export type AutoAcquireSliceIdV3 = (typeof AUTO_ACQUIRE_SLICES_V3)[number]['id'];

export interface AutoAcquireConsumerV3Parts {
  consumerV2: AutoAcquireConsumerV2;
  deviationRepair: AutoAcquireDeviationRepairBook;
  queueParserV2: AutoAcquireQueueParserV2;
  officialRegistry: OfficialRegistry;
  disconnectedReconnect: DisconnectedReconnectLedger;
}

export interface AutoAcquireConsumerV3 {
  enabled: boolean;
  parts: AutoAcquireConsumerV3Parts;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 建 v3 汇总口:各片可注入既有状态只读引用,未注入建空账默认关。 */
export function createAutoAcquireConsumerV3(options: {
  enabled?: boolean;
  parts?: Partial<AutoAcquireConsumerV3Parts>;
} = {}): AutoAcquireConsumerV3 {
  const p = options.parts ?? {};
  return {
    enabled: options.enabled ?? false,
    parts: {
      consumerV2: p.consumerV2 ?? createAutoAcquireConsumerV2(),
      deviationRepair: p.deviationRepair ?? createAutoAcquireDeviationRepairBook(),
      queueParserV2: p.queueParserV2 ?? createAutoAcquireQueueParserV2(),
      officialRegistry: p.officialRegistry ?? createOfficialRegistry(),
      disconnectedReconnect:
        p.disconnectedReconnect ?? createDisconnectedReconnectLedger(),
    },
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export interface AutoAcquireSliceSummaryV3 {
  order: number;
  id: AutoAcquireSliceIdV3;
  kind: AutoAcquireSliceKindV3;
  role: string;
  registered: number;
  openDeviations: number;
  blocked: boolean;
  /** 是否入偏差总数:meta/consumer 恒 false 防双计,其余 true。 */
  countsTowardTotal: boolean;
}

export interface AutoAcquireConsumerV3Summary {
  sliceCount: 24;
  slices: AutoAcquireSliceSummaryV3[];
  /** chain+repair 未销偏差合计;meta/consumer 不双计。 */
  totalOpenDeviations: number;
  /** 逐片点名:含 meta/consumer,哪片卡住一眼可见。 */
  blockedSlices: AutoAcquireSliceIdV3[];
  /** 运营片(chain+repair)全空恒 true,空不通过。 */
  allEmpty: boolean;
  deviationLedgerPassed: boolean;
  deviationAcceptPassed: boolean;
  deviationRepairPassed: boolean;
  queueParserV2Passed: boolean;
  officialRegistryPassed: boolean;
  disconnectedReconnectPassed: boolean;
  releasable: boolean;
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function row(
  def: (typeof AUTO_ACQUIRE_SLICES_V3)[number],
  registered: number, openDeviations: number,
): AutoAcquireSliceSummaryV3 {
  return {
    order: def.order, id: def.id, kind: def.kind, role: def.role,
    registered, openDeviations, blocked: openDeviations > 0,
    countsTowardTotal: def.kind === 'chain' || def.kind === 'repair',
  };
}

/** 二十四片只读汇总:逐片读既有状态,不写任何一片。 */
export function summarizeAutoAcquireConsumerV3(
  v3: AutoAcquireConsumerV3,
): AutoAcquireConsumerV3Summary {
  const p = v3.parts;
  const v2 = summarizeAutoAcquireConsumerV2(p.consumerV2);
  const chainById = new Map(v2.slices.map((s) => [s.id, s]));
  const official = officialRegistrySummary(p.officialRegistry);
  const reconnect = summarizeDisconnectedReconnect(p.disconnectedReconnect);
  const repairOpen = [...p.deviationRepair.entries.values()]
    .filter((e) => e.state !== 'repair-ready').length;
  const parserParsed = p.queueParserV2.parsedV1 + p.queueParserV2.parsedV2;

  const slices = AUTO_ACQUIRE_SLICES_V3.map((def) => {
    switch (def.id) {
      case 'evidence':
        return row(def, AUTO_ACQUIRE_EVIDENCE_SNAPSHOT.pieces.length, 0);
      case 'evidence-v2':
        return row(def, AUTO_ACQUIRE_EVIDENCE_V2_SNAPSHOT.pieces.length,
          AUTO_ACQUIRE_EVIDENCE_V2_SNAPSHOT.deviationsOpen.length);
      case 'consumer-v2':
        return row(def, v2.sliceCount, v2.totalOpenDeviations);
      case 'deviation-repair':
        return row(def, p.deviationRepair.entries.size, repairOpen);
      case 'queue-parser-v2':
        return row(def, parserParsed, p.queueParserV2.deviations.length);
      case 'official-registry':
        return row(def, official.opened, official.pending);
      case 'disconnected-reconnect':
        return row(def, reconnect.total, reconnect.pendingReconnect);
      default: {
        const s = chainById.get(def.id as never);
        if (!s) throw new Error(`auto-acquire-consumer-v3: chain slice missing ${def.id}`);
        return row(def, s.registered, s.openDeviations);
      }
    }
  });

  const operational = slices.filter((s) => s.countsTowardTotal);
  const totalOpenDeviations =
    operational.reduce((sum, s) => sum + s.openDeviations, 0);
  const allEmpty = operational.every((s) => s.registered === 0);
  const deviationRepairPassed =
    p.deviationRepair.entries.size > 0 && repairOpen === 0;
  const queueParserV2Passed =
    parserParsed > 0 && p.queueParserV2.deviations.length === 0;
  const officialRegistryPassed = official.opened > 0 && official.pending === 0;
  const disconnectedReconnectPassed = reconnect.allReconnectReady;

  return {
    sliceCount: 24,
    slices,
    totalOpenDeviations,
    blockedSlices: slices.filter((s) => s.blocked).map((s) => s.id),
    allEmpty,
    deviationLedgerPassed: v2.deviationLedgerPassed,
    deviationAcceptPassed: v2.deviationAcceptPassed,
    deviationRepairPassed,
    queueParserV2Passed,
    officialRegistryPassed,
    disconnectedReconnectPassed,
    releasable: v3.enabled && !allEmpty && totalOpenDeviations === 0
      && v2.deviationLedgerPassed && v2.deviationAcceptPassed
      && deviationRepairPassed && queueParserV2Passed
      && officialRegistryPassed && disconnectedReconnectPassed,
    enabled: v3.enabled,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 放行断言:默认关直接抛;空账/未销/五账未过逐项点名抛。不真放行不点火。 */
export function assertAutoAcquireConsumerV3Releasable(
  v3: AutoAcquireConsumerV3,
): void {
  if (!v3.enabled) {
    throw new Error('auto-acquire-consumer-v3: disabled (fail-closed), no release');
  }
  const s = summarizeAutoAcquireConsumerV3(v3);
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
  if (reasons.length > 0) {
    throw new Error(`auto-acquire-consumer-v3: not releasable: ${reasons.join('; ')}`);
  }
}

export const AUTO_ACQUIRE_CONSUMER_V3_SNAPSHOT = {
  sliceCount: 24,
  selfSlice: 'consumer-v3-is-25th-not-self-registered-no-double-count',
  kindRule: 'chain+repair-count-toward-total-meta+consumer-named-not-double-counted',
  deviationRule: 'open-deviations-named-per-slice-any-operational-open-blocks',
  emptyRule: 'operational-all-empty-never-passes-five-books-need-entries-and-zero-open',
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
