// 意义引擎真接线 · 期望 sha 登记片 (掌舵人2026-12-25 14:38令开始真接线 · liudi-real-s3w6-1225)
// 逐门登记目录卡期望 sha256,供 gw 回执对账(doors-send-receipt-ledger)消费:
// - 已接总览门(wiredInOverview / inOverviewViaSendJudgeOnly):由总览 DoorsOverview
//   逐门 sha256 登记,catalogState='registered' 且 sha 为 64 位 hex 才登记;
// - 未接门、总览未供数、sha 缺失/非 registered:expectedSha256=null 如实标
//   unregistered,不垫数、不编造、不拿别门 sha 顶替。
// - 总览 source 名与注册表 id 有 15 处别名差,别名表逐件对版,未知 source 直接抛,
//   防错登记到别门头上;重复 source / 重复登记不同 sha 直接抛。
// - 重复门 96/138/139/143/145/172 与 190 pending 在 excludedSlots 单列,不登记。
// 本片只登记不对账不真发出:不调 gw、不碰 D1。
// delivered=false accepted=false price=null chainClosed=false:登记≠送达≠闭环。

import { DOORS_REGISTRY, type DoorsRegistry } from './doors-registry';
import type { DoorsOverview } from './doors-overview';

/**
 * 实盘快照钉数(2026-12-25 16:59 CST 对实盘刷新 · liudi-real-s3w79-1225):
 * 注册表已追平总览 208 门 = true-chain import 208 + send-judge-only 0,未接 0 件,
 * true-chain 实盘 208 件;别名 15 门、其余 193 门同名直通。
 * 总览实盘已扩接 208 门(208+0),pendingRegistryDoors=0。并行扩接再推进后须再刷新,
 * test 以注册表实盘对账漂移即红。
 */
export const EXPECTED_SHA_SNAPSHOT = {
  snapshotAt: '2026-12-25T16:59:00+08:00',
  wiredDoors: 208,
  wiredTrueChain: 208,
  sendJudgeOnly: 0,
  unwiredTrueChain: 0,
  trueChainFiles: 208,
  overviewDoors: 208,
  overviewWiredTrueChain: 208,
  pendingRegistryDoors: 0,
  aliasDoors: 15,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

/** 总览 DoorSource → 注册表 id 别名(其余 193 门同名直通)。 */
export const OVERVIEW_SOURCE_TO_REGISTRY_ID: Readonly<Record<string, string>> = {
  'usgs-earthquake': 'usgs',
  'us-treasury-fiscaldata': 'treasury',
  'gbif-occurrence': 'gbif',
  'pubchem-compound': 'pubchem',
  'fema-disaster-declarations': 'fema',
  'eurostat-demo-pjan': 'eurostat',
  'clinicaltrials-gov-studies': 'clinicaltrials',
  'openfda-drug-enforcement': 'openfda',
  'federal-register-documents': 'federalregister',
  'loc-search': 'loc',
  'cdc-nchs-mortality': 'cdc-mortality',
  'carbon-intensity-gb': 'carbon-intensity',
  'cleveland-museum-of-art': 'cleveland-art',
  'apple-itunes-search': 'itunes-search',
  'tfl-tube-status': 'tfl-tube',
};

export interface ExpectedShaEntry {
  doorId: string;
  wiredInOverview: boolean;
  inOverviewViaSendJudgeOnly: boolean;
  /** 目录卡期望 sha256;null=未登记,不垫数。 */
  expectedSha256: string | null;
  shaState: 'registered' | 'unregistered';
}

export interface DoorsExpectedShaRegistry {
  kind: 'meaning-engine-doors-expected-sha-registry';
  snapshotAt: string;
  entries: ExpectedShaEntry[];
  excludedDoorNumbers: number[];
  totals: {
    doors: number;
    wiredDoors: number;
    registeredSha: number;
    unregisteredSha: number;
    excludedSlots: number;
    delivered: 0;
    chainClosed: 0;
  };
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const SHA_RE = /^[0-9a-f]{64}$/;

function build(
  registry: DoorsRegistry,
  shaByDoorId: ReadonlyMap<string, string>,
): DoorsExpectedShaRegistry {
  const entries: ExpectedShaEntry[] = registry.entries.map((e) => {
    const wired = e.wiredInOverview || e.inOverviewViaSendJudgeOnly;
    const sha = wired ? (shaByDoorId.get(e.id) ?? null) : null;
    if (sha !== null && !SHA_RE.test(sha)) {
      throw new Error(`doors-expected-sha-registry invalid sha256 for ${e.id}`);
    }
    return {
      doorId: e.id,
      wiredInOverview: e.wiredInOverview,
      inOverviewViaSendJudgeOnly: e.inOverviewViaSendJudgeOnly,
      expectedSha256: sha,
      shaState: sha === null ? 'unregistered' : 'registered',
    };
  });
  const registeredSha = entries.filter((e) => e.expectedSha256 !== null).length;
  return {
    kind: 'meaning-engine-doors-expected-sha-registry',
    snapshotAt: registry.snapshotAt,
    entries,
    excludedDoorNumbers: registry.excludedSlots
      .map((e) => e.doorNumber)
      .filter((n): n is number => n !== null),
    totals: {
      doors: entries.length,
      wiredDoors: entries.filter((e) => e.wiredInOverview || e.inOverviewViaSendJudgeOnly).length,
      registeredSha,
      unregisteredSha: entries.length - registeredSha,
      excludedSlots: registry.excludedSlots.length,
      delivered: 0,
      chainClosed: 0,
    },
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 默认登记表:无总览供数时全部 null,不垫数。 */
export function buildDoorsExpectedShaRegistry(
  registry: DoorsRegistry = DOORS_REGISTRY,
): DoorsExpectedShaRegistry {
  return build(registry, new Map());
}

/** 以总览逐门 sha 登记已接门;未接门恒 null,总览缺门/未知门/重门直接抛。 */
export function registerExpectedShaFromOverview(
  overview: DoorsOverview,
  registry: DoorsRegistry = DOORS_REGISTRY,
): DoorsExpectedShaRegistry {
  const known = new Set(registry.entries.map((e) => e.id));
  const shaByDoorId = new Map<string, string>();
  for (const door of overview.doors) {
    const doorId = OVERVIEW_SOURCE_TO_REGISTRY_ID[door.source] ?? door.source;
    if (!known.has(doorId)) {
      throw new Error(`doors-expected-sha-registry unknown overview source ${door.source}`);
    }
    if (shaByDoorId.has(doorId)) {
      throw new Error(`doors-expected-sha-registry duplicate overview door ${doorId}`);
    }
    if (door.catalogState === 'registered' && door.sha256 !== null) {
      if (!SHA_RE.test(door.sha256)) {
        throw new Error(`doors-expected-sha-registry invalid sha256 for ${doorId}`);
      }
      shaByDoorId.set(doorId, door.sha256);
    }
  }
  return build(registry, shaByDoorId);
}

/** 供回执账本消费的期望清单(doorId + expectedSha256,未登记 null 原样带出)。 */
export function expectedShaExpectations(
  reg: DoorsExpectedShaRegistry,
): { doorId: string; expectedSha256: string | null }[] {
  return reg.entries.map((e) => ({ doorId: e.doorId, expectedSha256: e.expectedSha256 }));
}
