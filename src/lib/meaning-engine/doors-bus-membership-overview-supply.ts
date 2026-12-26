// 意义引擎总线会员总览供数片 · 真接线(liudi-real-s3w10-1225,
// 刷新 liudi-real-s3w77-1225 对实盘:总览 208 门/注册表追平 208 门)
//
// 承消费片 doors-bus-membership-consumer(掌舵人2026-12-25 14:54
// 「线是总线接会员系统给用户使用的」):可用门清单此前只接注册表索引,
// 本片把清单接上总览真供数(doors-overview 的 DoorOverview:目录卡
// sha/字节/总数口径/样本数/送判与八维状态),逐门对账后才供用户使用。
// - 注册表 id 与总览 source 有 15 门命名不一致,别名表写死对账,不猜不垫:
//   对不上的门列入 missingFromOverview,供数为空并明标,不冒充有数。
// - 总览里有、清单外(未接/重复/pending/档位未含)的门列入
//   overviewOnly,不进用户供数;重复门与 190 pending 永不供数。
// - 对账三数:清单门数=供数门数+缺供数门数;总览门数与
//   overview.totals.doors 不一致即标 totalsMismatch,不改数凑平。
// - 查询口径数(queryScopedCount)与真总数(totalResults)分列不混加,
//   totalResults=null 如实保留,不以查询数冒充总数。
// - 本片只对账供数,不真发出、不碰 D1、不部署;
//   delivered=false accepted=false price=null chainClosed=false 真数未翻。
import type { UserUsableDoors } from './doors-bus-membership-consumer';
import type { DoorOverview, DoorsOverview } from './doors-overview';

/**
 * 注册表 id → 总览 DoorSource 别名(实盘对账 2026-12-25 16:04:已接
 * 208 门中 193 门同名、15 门异名;异名逐门登记,新增异名须先入表再供数)。
 */
export const REGISTRY_ID_TO_OVERVIEW_SOURCE: Readonly<Record<string, string>> = {
  'carbon-intensity': 'carbon-intensity-gb',
  'cdc-mortality': 'cdc-nchs-mortality',
  'cleveland-art': 'cleveland-museum-of-art',
  clinicaltrials: 'clinicaltrials-gov-studies',
  eurostat: 'eurostat-demo-pjan',
  federalregister: 'federal-register-documents',
  fema: 'fema-disaster-declarations',
  gbif: 'gbif-occurrence',
  'itunes-search': 'apple-itunes-search',
  loc: 'loc-search',
  openfda: 'openfda-drug-enforcement',
  pubchem: 'pubchem-compound',
  'tfl-tube': 'tfl-tube-status',
  treasury: 'us-treasury-fiscaldata',
  usgs: 'usgs-earthquake',
};

/**
 * 供数快照钉数(2026-12-25 16:57 CST 实盘对账):总览已扩接 208 门
 * (true-chain import 208 + send-judge-only 0,未接 0),注册表已追平
 * 208 门,供数按注册表已接集 208 门。别名 15 门,
 * 已接集供数零缺。
 * 快照≠已送达≠闭环。
 */
export const OVERVIEW_SUPPLY_SNAPSHOT = {
  snapshotAt: '2026-12-25T16:57:00+08:00',
  overviewDoors: 208,
  overviewWiredTrueChain: 208,
  unwiredTrueChain: 0,
  pendingRegistryDoors: 0,
  wiredDoors: 208,
  wiredTrueChain: 208,
  sendJudgeOnly: 0,
  aliasDoors: 15,
  missingFromOverview: 0,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function overviewSourceForDoor(doorId: string): string {
  return REGISTRY_ID_TO_OVERVIEW_SOURCE[doorId] ?? doorId;
}

export interface UsableDoorSupply {
  doorId: string;
  overviewSource: string;
  doorNumber: number | null;
  viaSendJudgeOnly: boolean;
  /** 总览真供数;缺供数时为 null,不垫数。 */
  supply: {
    endpoint: string | null;
    catalogState: DoorOverview['catalogState'];
    sha256: string | null;
    bytes: number | null;
    /** 真总数;查询口径门为 null,不以 queryScopedCount 冒充。 */
    totalResults: number | null;
    queryScopedCount: number | null;
    sampleCount: number;
    entryKeys: (string | number)[];
    sendJudge: DoorOverview['sendJudge'];
    baweiVerdict: DoorOverview['baweiVerdict'];
    trueReadback: DoorOverview['trueReadback'];
    pendingItems: string[];
  } | null;
  delivered: false;
  chainClosed: false;
}

export interface UsableDoorsOverviewSupply {
  userId: string;
  actor: UserUsableDoors['actor'];
  tier: UserUsableDoors['tier'];
  /** 逐门供数(照可用清单序);缺供数门 supply=null 明标。 */
  doors: UsableDoorSupply[];
  reconciliation: {
    usableCount: number;
    suppliedCount: number;
    /** 清单内但总览无此门(别名表外异名/总览未扩接),不供数。 */
    missingFromOverview: string[];
    /** 总览内但不在可用清单(未接/档位未含等),不进用户供数。 */
    overviewOnly: string[];
    overviewDoorCount: number;
    overviewTotalsDoors: number;
    /** overview.doors.length 与 totals.doors 不一致即 true,不凑平。 */
    totalsMismatch: boolean;
    /** 供数门真总数和(仅 totalResults 非 null 者计入,查询口径不计)。 */
    totalResultsSum: number;
    /** 供数门中 totalResults=null 的门数(查询口径/无总数,如实)。 */
    totalResultsNullCount: number;
    sampleEntriesSum: number;
  };
  route: 'gw_bus';
  controlPlane: 'membership-system';
  sameSwitchForUserAndAi: true;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/**
 * 可用门清单接总览真供数对账:逐门按别名表找总览条目,
 * 找到才供数,找不到明标缺供数;总览多余门单列不供。
 * 清单为空(开关关/票无效/免费档)时供数必空,对账照实。
 */
export function supplyUsableDoorsFromOverview(
  list: UserUsableDoors,
  overview: DoorsOverview,
): UsableDoorsOverviewSupply {
  const bySource = new Map<string, DoorOverview>();
  for (const d of overview.doors) {
    if (bySource.has(d.source)) {
      throw new Error(`overview duplicate source: ${d.source}`);
    }
    bySource.set(d.source, d);
  }

  const doors: UsableDoorSupply[] = [];
  const missingFromOverview: string[] = [];
  const suppliedSources = new Set<string>();
  let totalResultsSum = 0;
  let totalResultsNullCount = 0;
  let sampleEntriesSum = 0;

  for (const u of list.usableDoors) {
    const source = overviewSourceForDoor(u.doorId);
    const hit = bySource.get(source);
    if (!hit) {
      missingFromOverview.push(u.doorId);
      doors.push({
        doorId: u.doorId,
        overviewSource: source,
        doorNumber: u.doorNumber,
        viaSendJudgeOnly: u.viaSendJudgeOnly,
        supply: null,
        delivered: false,
        chainClosed: false,
      });
      continue;
    }
    suppliedSources.add(source);
    if (hit.totalResults === null) totalResultsNullCount += 1;
    else totalResultsSum += hit.totalResults;
    sampleEntriesSum += hit.sampleCount;
    doors.push({
      doorId: u.doorId,
      overviewSource: source,
      doorNumber: u.doorNumber,
      viaSendJudgeOnly: u.viaSendJudgeOnly,
      supply: {
        endpoint: hit.endpoint,
        catalogState: hit.catalogState,
        sha256: hit.sha256,
        bytes: hit.bytes,
        totalResults: hit.totalResults,
        queryScopedCount: hit.queryScopedCount ?? null,
        sampleCount: hit.sampleCount,
        entryKeys: [...hit.entryKeys],
        sendJudge: hit.sendJudge,
        baweiVerdict: hit.baweiVerdict,
        trueReadback: hit.trueReadback,
        pendingItems: [...hit.pendingItems],
      },
      delivered: false,
      chainClosed: false,
    });
  }

  const overviewOnly = overview.doors
    .map((d) => d.source)
    .filter((s) => !suppliedSources.has(s))
    .sort();

  return {
    userId: list.userId,
    actor: list.actor,
    tier: list.tier,
    doors,
    reconciliation: {
      usableCount: list.usableCount,
      suppliedCount: doors.length - missingFromOverview.length,
      missingFromOverview,
      overviewOnly,
      overviewDoorCount: overview.doors.length,
      overviewTotalsDoors: overview.totals.doors,
      totalsMismatch: overview.doors.length !== overview.totals.doors,
      totalResultsSum,
      totalResultsNullCount,
      sampleEntriesSum,
    },
    route: 'gw_bus',
    controlPlane: 'membership-system',
    sameSwitchForUserAndAi: true,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 供数断言:门不在清单或缺总览供数直接抛,不发出不垫数。 */
export function assertDoorSupplied(
  supplied: UsableDoorsOverviewSupply,
  doorId: string,
): UsableDoorSupply {
  const hit = supplied.doors.find((d) => d.doorId === doorId);
  if (!hit) throw new Error(`door not in usable list: ${doorId}`);
  if (!hit.supply) {
    throw new Error(`door missing overview supply: ${doorId} (source ${hit.overviewSource})`);
  }
  return hit;
}
