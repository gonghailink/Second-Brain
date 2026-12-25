// 意义引擎真接线批次覆盖对账 · 第二至十八批名单全集 × 未接集
// (掌舵人2026-12-25 14:38令开始真接线、14:40全权授权 · liudi-real-s6w9-1225)
// 快照 2026-12-25T16:05+08:00 刷新(liudi-real-s2w40-1225) 实查:实盘 *true-chain.ts 208 件,
// doors-overview.ts 已 import 真接线 208 件,未接 0 件(第十七批落盘,总览名单208)。
// 第二至十八批 plan 名单全集 160 门(第二至十四批各10+第十五批6+第十六批11
// +第十七批9+第十八批4),唯一 156、重门 4(第十八批4门与第十七批重复登记,
// 施工以一批为准不双计);其中已真接进总览 156 门(第二至十七批全接),仍未接 0 门。
// 第十七批补登原漏门4门(thecocktaildb-search/themealdb-search/
// tvmaze-shows-search/ucsc-genomes)与 send-judge 单列5门(bls-labor/
// cdc-mortality/federalregister/loc/pubchem),漏门清零、未接未入批 0。
// 对账等式:已接 208 = 批外已接 52(第一批及更早)+ 批内已接 156;
// 未接 0 = 批内未接 0 + 未入批 0。
// 重复门 96/138/139/143/145/172 与 190 pending 无 true-chain 文件,不入批不双计。
// delivered=false accepted=false price=null chainClosed=false:
// 对账报告≠已送达 gw/阿拉丁≠验收≠闭环,真数未翻(delivered=0,chainClosed=0)。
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

export interface WiringCoverageAuditInput {
  trueChainIds: string[];
  wiredInOverviewIds: string[];
  sendJudgeOnlyIds: string[];
}

export interface WiringCoverageAuditResult {
  plannedDoors: number;
  uniquePlannedDoors: number;
  duplicateDoorIds: string[];
  plannedWiredIds: string[];
  plannedUnwiredIds: string[];
  unwiredNotPlannedIds: string[];
  missingDoorIds: string[];
  wiredNotPlannedIds: string[];
  plannedNotInTrueChainIds: string[];
}

const ALL_PLANS = [DOORS_WIRING_BATCH2_PLAN, DOORS_WIRING_BATCH3_PLAN, DOORS_WIRING_BATCH4_PLAN, DOORS_WIRING_BATCH5_PLAN, DOORS_WIRING_BATCH6_PLAN, DOORS_WIRING_BATCH7_PLAN, DOORS_WIRING_BATCH8_PLAN, DOORS_WIRING_BATCH9_PLAN, DOORS_WIRING_BATCH10_PLAN, DOORS_WIRING_BATCH11_PLAN, DOORS_WIRING_BATCH12_PLAN, DOORS_WIRING_BATCH13_PLAN, DOORS_WIRING_BATCH14_PLAN, DOORS_WIRING_BATCH15_PLAN, DOORS_WIRING_BATCH16_PLAN, DOORS_WIRING_BATCH17_PLAN, DOORS_WIRING_BATCH18_PLAN];

export const WIRING_BATCH_2_TO_18_DOOR_IDS: string[] = ALL_PLANS.flatMap((p) =>
  p.doors.map((d) => d.id),
);

export function auditWiringCoverage(
  input: WiringCoverageAuditInput,
): WiringCoverageAuditResult {
  const planned = WIRING_BATCH_2_TO_18_DOOR_IDS;
  const plannedSet = new Set(planned);
  const trueChainSet = new Set(input.trueChainIds);
  const wiredSet = new Set(input.wiredInOverviewIds);
  const sendJudgeSet = new Set(input.sendJudgeOnlyIds);
  const seen = new Set<string>();
  const duplicateDoorIds: string[] = [];
  for (const id of planned) {
    if (seen.has(id) && !duplicateDoorIds.includes(id)) duplicateDoorIds.push(id);
    seen.add(id);
  }
  const unwiredNotPlannedIds = input.trueChainIds.filter(
    (id) => !wiredSet.has(id) && !plannedSet.has(id),
  );
  return {
    plannedDoors: planned.length,
    uniquePlannedDoors: plannedSet.size,
    duplicateDoorIds,
    plannedWiredIds: [...plannedSet].filter((id) => wiredSet.has(id)).sort(),
    plannedUnwiredIds: [...plannedSet].filter((id) => !wiredSet.has(id)).sort(),
    unwiredNotPlannedIds,
    missingDoorIds: unwiredNotPlannedIds.filter((id) => !sendJudgeSet.has(id)),
    wiredNotPlannedIds: input.wiredInOverviewIds
      .filter((id) => !plannedSet.has(id))
      .sort(),
    plannedNotInTrueChainIds: [...plannedSet]
      .filter((id) => !trueChainSet.has(id))
      .sort(),
  };
}

export interface DoorsWiringCoverageAudit {
  kind: 'meaning-engine-doors-wiring-coverage-audit';
  snapshotAt: string;
  batchRange: '2-18';
  batchDoorCounts: { batch: number; doorCount: number }[];
  sendJudgeOnlyIds: string[];
  missingDoorIds: string[];
  duplicateDoorIds: string[];
  excludedSlots: { doorNumber: number; kind: 'duplicate' | 'pending' }[];
  totals: {
    trueChainFiles: number;
    wiredInOverview: number;
    unwiredTrueChain: number;
    plannedDoors: number;
    uniquePlannedDoors: number;
    duplicateDoors: number;
    plannedWired: number;
    plannedUnwired: number;
    unwiredNotPlanned: number;
    sendJudgeOnly: number;
    missingDoors: number;
    wiredNotPlanned: number;
    delivered: 0;
    chainClosed: 0;
  };
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const DOORS_WIRING_COVERAGE_AUDIT: DoorsWiringCoverageAudit = {
  kind: 'meaning-engine-doors-wiring-coverage-audit',
  snapshotAt: '2026-12-25T16:05:00+08:00',
  batchRange: '2-18',
  batchDoorCounts: ALL_PLANS.map((p) => ({ batch: p.batch, doorCount: p.doors.length })),
  sendJudgeOnlyIds: ['bls-labor', 'cdc-mortality', 'federalregister', 'loc', 'pubchem'],
  missingDoorIds: [],
  duplicateDoorIds: ['thecocktaildb-search', 'themealdb-search', 'tvmaze-shows-search', 'ucsc-genomes'],
  excludedSlots: DOORS_WIRING_BATCH2_PLAN.excludedSlots,
  totals: {
    trueChainFiles: 208,
    wiredInOverview: 208,
    unwiredTrueChain: 0,
    plannedDoors: 160,
    uniquePlannedDoors: 156,
    duplicateDoors: 4,
    plannedWired: 156,
    plannedUnwired: 0,
    unwiredNotPlanned: 0,
    sendJudgeOnly: 5,
    missingDoors: 0,
    wiredNotPlanned: 52,
    delivered: 0,
    chainClosed: 0,
  },
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
};

// 兼容旧名(第二至十六批口径已刷新至十八批,旧名指向新全集防引用断裂)。
export const WIRING_BATCH_2_TO_16_DOOR_IDS = WIRING_BATCH_2_TO_18_DOOR_IDS;
