// 意义引擎真接线批次总表 · 第二至十八批 plan 名单与状态对账
// (掌舵人2026-12-25 14:38令开始真接线、14:40全权授权 · liudi-real-s4w41-1225)
// 快照 2026-12-25T16:03+08:00 实查:实盘 *true-chain.ts 208 件,
// doors-overview.ts 已 import 真接线 199 件,未接 9 件(总览名单204=199+5 send-judge)。
// 第二至十八批 plan 已落盘(第二至十四批各10门+第十五批6门+第十六批11门+第十七批9门共156门;
// 第十八批4门为第十七批尾部4门复核重登,不双计,毛登记160门/唯一156门);
// 其中第二至十六批已真接进总览,plan 文件内 status 仍为 pending(登记时状态),
// 本总表以实盘总览 import 对账标 wired-into-overview;第十七批9门仍 pending 未接,
// 与未接9件对平,余门0。第十七批含5门 send-judge 路径已在总览但真链未 import。
// 重复门 96/138/139/143/145/172 与 190 pending 各批一致单列,不入批。
// delivered=false accepted=false price=null chainClosed=false:
// 接进总览≠已送达 gw/阿拉丁≠验收≠闭环,真数未翻(delivered=0,chainClosed=0)。
import { DOORS_WIRING_BATCH2_PLAN } from './doors-wiring-batch2-plan';
import { DOORS_WIRING_BATCH3_PLAN } from './doors-wiring-batch3-plan';
import { DOORS_WIRING_BATCH4_PLAN } from './doors-wiring-batch4-plan';
import { DOORS_WIRING_BATCH5_PLAN } from './doors-wiring-batch5-plan';
import { DOORS_WIRING_BATCH6_PLAN } from './doors-wiring-batch6-plan';
import { DOORS_WIRING_BATCH7_PLAN } from './doors-wiring-batch7-plan';
import { DOORS_WIRING_BATCH8_PLAN } from './doors-wiring-batch8-plan';
import { DOORS_WIRING_BATCH9_PLAN } from './doors-wiring-batch9-plan';
import { DOORS_WIRING_BATCH10_PLAN } from './doors-wiring-batch10-plan';
import { DOORS_WIRING_BATCH11_PLAN } from './doors-wiring-batch11-plan';
import { DOORS_WIRING_BATCH12_PLAN } from './doors-wiring-batch12-plan';
import { DOORS_WIRING_BATCH13_PLAN } from './doors-wiring-batch13-plan';
import { DOORS_WIRING_BATCH14_PLAN } from './doors-wiring-batch14-plan';
import { DOORS_WIRING_BATCH15_PLAN } from './doors-wiring-batch15-plan';
import { DOORS_WIRING_BATCH16_PLAN } from './doors-wiring-batch16-plan';
import { DOORS_WIRING_BATCH17_PLAN } from './doors-wiring-batch17-plan';
import { DOORS_WIRING_BATCH18_PLAN } from './doors-wiring-batch18-plan';

export type WiringBatchSummaryStatus =
  | 'wired-into-overview'
  | 'pending-unwired'
  | 'plan-not-landed';

export interface WiringBatchSummaryEntry {
  batch: number;
  planFile: string;
  planLanded: boolean;
  status: WiringBatchSummaryStatus;
  doorIds: string[];
  doorCount: number;
  expectedDoors: number;
  wiredInOverview: number;
  snapshotAt: string | null;
  duplicateOfBatch?: number;
}

export interface DoorsWiringBatchesSummary {
  kind: 'meaning-engine-doors-wiring-batches-summary';
  snapshotAt: string;
  batches: WiringBatchSummaryEntry[];
  excludedSlots: { doorNumber: number; kind: 'duplicate' | 'pending' }[];
  totals: {
    batchRange: '2-18';
    planLandedBatches: number;
    planNotLandedBatches: number;
    plannedDoors: number;
    expectedDoors: number;
    uniquePlannedDoors: number;
    grossPlannedDoors: number;
    duplicateRegisteredDoors: number;
    wiredFromPlans: number;
    pendingUnwiredDoors: number;
    trueChainFiles: number;
    overviewTrueChainWired: number;
    unwiredTrueChain: number;
    remainingAfterExpected: number;
    delivered: 0;
    chainClosed: 0;
  };
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

type LandedPlan = {
  batch: number;
  snapshotAt: string;
  doors: { id: string }[];
  excludedSlots: { doorNumber: number; kind: 'duplicate' | 'pending' }[];
};

function landed(
  plan: LandedPlan,
  status: 'wired-into-overview' | 'pending-unwired',
  expectedDoors = 10,
  duplicateOfBatch?: number,
): WiringBatchSummaryEntry {
  const doorIds = plan.doors.map((d) => d.id);
  return {
    batch: plan.batch,
    planFile: `doors-wiring-batch${plan.batch}-plan.ts`,
    planLanded: true,
    status,
    doorIds,
    doorCount: doorIds.length,
    expectedDoors,
    wiredInOverview: status === 'wired-into-overview' ? doorIds.length : 0,
    snapshotAt: plan.snapshotAt,
    ...(duplicateOfBatch ? { duplicateOfBatch } : {}),
  };
}


const batches: WiringBatchSummaryEntry[] = [
  landed(DOORS_WIRING_BATCH2_PLAN, 'wired-into-overview'),
  landed(DOORS_WIRING_BATCH3_PLAN, 'wired-into-overview'),
  landed(DOORS_WIRING_BATCH4_PLAN, 'wired-into-overview'),
  landed(DOORS_WIRING_BATCH5_PLAN, 'wired-into-overview'),
  landed(DOORS_WIRING_BATCH6_PLAN, 'wired-into-overview'),
  landed(DOORS_WIRING_BATCH7_PLAN, 'wired-into-overview'),
  landed(DOORS_WIRING_BATCH8_PLAN, 'wired-into-overview'),
  landed(DOORS_WIRING_BATCH9_PLAN, 'wired-into-overview'),
  landed(DOORS_WIRING_BATCH10_PLAN, 'wired-into-overview'),
  landed(DOORS_WIRING_BATCH11_PLAN, 'wired-into-overview'),
  landed(DOORS_WIRING_BATCH12_PLAN, 'wired-into-overview'),
  landed(DOORS_WIRING_BATCH13_PLAN, 'wired-into-overview'),
  landed(DOORS_WIRING_BATCH14_PLAN, 'wired-into-overview'),
  landed(DOORS_WIRING_BATCH15_PLAN, 'wired-into-overview', 6),
  landed(DOORS_WIRING_BATCH16_PLAN, 'wired-into-overview', 11),
  landed(DOORS_WIRING_BATCH17_PLAN, 'pending-unwired', 9),
  // 第十八批4门与第十七批尾部重登:expectedDoors=0 不双计,pending 计数亦不重复计
  landed(DOORS_WIRING_BATCH18_PLAN, 'pending-unwired', 0, 17),
];

const plannedIds = batches.flatMap((b) => b.doorIds);

export const DOORS_WIRING_BATCHES_SUMMARY: DoorsWiringBatchesSummary = {
  kind: 'meaning-engine-doors-wiring-batches-summary',
  snapshotAt: '2026-12-25T16:03:00+08:00',
  batches,
  excludedSlots: DOORS_WIRING_BATCH2_PLAN.excludedSlots,
  totals: {
    batchRange: '2-18',
    planLandedBatches: batches.filter((b) => b.planLanded).length,
    planNotLandedBatches: batches.filter((b) => !b.planLanded).length,
    plannedDoors: new Set(plannedIds).size,
    expectedDoors: batches.reduce((n, b) => n + b.expectedDoors, 0),
    uniquePlannedDoors: new Set(plannedIds).size,
    grossPlannedDoors: plannedIds.length,
    duplicateRegisteredDoors: plannedIds.length - new Set(plannedIds).size,
    wiredFromPlans: batches.reduce((n, b) => n + b.wiredInOverview, 0),
    pendingUnwiredDoors: new Set(
      batches.filter((b) => b.status === 'pending-unwired').flatMap((b) => b.doorIds),
    ).size,
    trueChainFiles: 208,
    overviewTrueChainWired: 199,
    unwiredTrueChain: 9,
    remainingAfterExpected: 0,
    delivered: 0,
    chainClosed: 0,
  },
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
};
