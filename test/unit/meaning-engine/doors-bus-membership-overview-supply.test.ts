import { describe, expect, it } from 'vitest';
import { buildUserUsableDoors } from '../../../src/lib/meaning-engine/doors-bus-membership-consumer';
import {
  assertDoorSupplied,
  overviewSourceForDoor,
  OVERVIEW_SUPPLY_SNAPSHOT,
  REGISTRY_ID_TO_OVERVIEW_SOURCE,
  supplyUsableDoorsFromOverview,
} from '../../../src/lib/meaning-engine/doors-bus-membership-overview-supply';
import type {
  MembershipTicket,
  UserDoorSwitch,
} from '../../../src/lib/meaning-engine/doors-bus-membership-gate';
import type { DoorOverview, DoorsOverview } from '../../../src/lib/meaning-engine/doors-overview';
import { DOORS_REGISTRY, type DoorRegistryEntry } from '../../../src/lib/meaning-engine/doors-registry';
import { isWiredDoor } from '../../../src/lib/meaning-engine/doors-send-queue';

const NOW = '2026-12-25T15:14:00+08:00';
const on: UserDoorSwitch = { switchId: 'sw-1', userId: 'u-1', enabled: true };
const off: UserDoorSwitch = { switchId: 'sw-1', userId: 'u-1', enabled: false };
function ticket(tier: MembershipTicket['tier'], selected: string[] = []): MembershipTicket {
  return {
    ticketId: 't-1', userId: 'u-1', tier, switchId: 'sw-1',
    selectedDoorIds: selected, expiresAt: '2027-01-25T15:00:00+08:00',
  };
}
const entries: DoorRegistryEntry[] = [
  { id: 'arxiv', trueChainFile: 'arxiv-true-chain.ts', wiredInOverview: true, inOverviewViaSendJudgeOnly: false, duplicate: false, pending: false, doorNumber: 1 },
  { id: 'pubchem', trueChainFile: null, wiredInOverview: false, inOverviewViaSendJudgeOnly: true, duplicate: false, pending: false, doorNumber: null },
  { id: 'ghost-door', trueChainFile: 'ghost-door-true-chain.ts', wiredInOverview: true, inOverviewViaSendJudgeOnly: false, duplicate: false, pending: false, doorNumber: 98 },
  { id: 'dup-door', trueChainFile: null, wiredInOverview: true, inOverviewViaSendJudgeOnly: false, duplicate: true, pending: false, doorNumber: 96 },
];
function door(source: string, over: Partial<DoorOverview> = {}): DoorOverview {
  return {
    source: source as DoorOverview['source'], door: 'official-open-api',
    endpoint: `https://example.test/${source}`, catalogState: 'registered',
    sha256: 'a'.repeat(64), bytes: 100, totalResults: 1000, sampleCount: 3,
    entryKeys: ['k1'], sendJudge: 'ready', baweiVerdict: 'pass',
    trueReadback: 'done', delivered: false, chainClosed: false, pendingItems: [],
    ...over,
  };
}
function overview(doors: DoorOverview[], totalsDoors = doors.length): DoorsOverview {
  return {
    kind: 'meaning-engine-doors-overview', cmd: 'CMD20261225254', doors,
    totals: {
      doors: totalsDoors as DoorsOverview['totals']['doors'], reconInProgress: 0,
      baweiPass: doors.length, catalogRegistered: doors.length, draft: 0,
      sendJudgeReady: doors.length, trueReadbackDone: doors.length,
      delivered: 0, chainClosed: 0, sampleEntries: 0, totalResultsSum: 0,
    },
    accepted: false, price: null,
  };
}

describe('doors-bus-membership-overview-supply', () => {
  it('清单接总览真供数:同名门与别名门(pubchem)逐门对账', () => {
    const list = buildUserUsableDoors('user', on, ticket('high'), NOW, { entries });
    const supplied = supplyUsableDoorsFromOverview(list, overview([
      door('arxiv'),
      door('pubchem-compound', { totalResults: null, queryScopedCount: 42, sampleCount: 2 }),
      door('wikidata'),
    ]));
    expect(supplied.reconciliation.usableCount).toBe(3);
    expect(supplied.reconciliation.suppliedCount).toBe(2);
    expect(supplied.reconciliation.missingFromOverview).toEqual(['ghost-door']);
    expect(supplied.reconciliation.overviewOnly).toEqual(['wikidata']);
    expect(supplied.reconciliation.totalsMismatch).toBe(false);
    // 真总数只计 arxiv 1000;pubchem 查询口径 42 不计入总数和
    expect(supplied.reconciliation.totalResultsSum).toBe(1000);
    expect(supplied.reconciliation.totalResultsNullCount).toBe(1);
    expect(supplied.reconciliation.sampleEntriesSum).toBe(5);
    const pub = assertDoorSupplied(supplied, 'pubchem');
    expect(pub.overviewSource).toBe('pubchem-compound');
    expect(pub.supply?.totalResults).toBeNull();
    expect(pub.supply?.queryScopedCount).toBe(42);
    expect(() => assertDoorSupplied(supplied, 'ghost-door')).toThrow(/missing overview supply/);
    expect(() => assertDoorSupplied(supplied, 'dup-door')).toThrow(/not in usable list/);
    expect(supplied.delivered).toBe(false);
    expect(supplied.accepted).toBe(false);
    expect(supplied.price).toBeNull();
  });

  it('开关关清单空,供数必空,总览门全列 overviewOnly 不供', () => {
    const list = buildUserUsableDoors('user-ai', off, ticket('high'), NOW, { entries });
    const supplied = supplyUsableDoorsFromOverview(list, overview([door('arxiv')]));
    expect(supplied.doors).toEqual([]);
    expect(supplied.reconciliation.suppliedCount).toBe(0);
    expect(supplied.reconciliation.overviewOnly).toEqual(['arxiv']);
    expect(supplied.sameSwitchForUserAndAi).toBe(true);
    expect(supplied.route).toBe('gw_bus');
    expect(supplied.controlPlane).toBe('membership-system');
  });

  it('总览 totals 与实门数不一致明标 totalsMismatch 不凑平;总览重门抛', () => {
    const list = buildUserUsableDoors('user', on, ticket('entry', ['arxiv']), NOW, { entries });
    const supplied = supplyUsableDoorsFromOverview(list, overview([door('arxiv')], 147));
    expect(supplied.reconciliation.totalsMismatch).toBe(true);
    expect(supplied.reconciliation.overviewDoorCount).toBe(1);
    expect(supplied.reconciliation.overviewTotalsDoors).toBe(147);
    expect(() =>
      supplyUsableDoorsFromOverview(list, overview([door('arxiv'), door('arxiv')])),
    ).toThrow(/duplicate source/);
  });

  it('实盘对账:高级档可用门=注册表已接门,别名表覆盖全部异名门', () => {
    const wired = DOORS_REGISTRY.entries.filter((e) => isWiredDoor(e));
    const list = buildUserUsableDoors('user', on, ticket('high'), NOW);
    expect(list.usableCount).toBe(wired.length);
    expect(list.usableCount).toBe(DOORS_REGISTRY.totals.overviewDoorList);
    // 快照钉数对实盘:总览 208 门(208 真链 + 0 送判,未接 0),注册表
    // 208 门已追平,供数按已接集 208 门,真数未翻
    expect(OVERVIEW_SUPPLY_SNAPSHOT.overviewDoors).toBe(208);
    expect(OVERVIEW_SUPPLY_SNAPSHOT.overviewWiredTrueChain).toBe(208);
    expect(OVERVIEW_SUPPLY_SNAPSHOT.unwiredTrueChain).toBe(0);
    expect(OVERVIEW_SUPPLY_SNAPSHOT.pendingRegistryDoors).toBe(0);
    expect(OVERVIEW_SUPPLY_SNAPSHOT.overviewDoors)
      .toBe(OVERVIEW_SUPPLY_SNAPSHOT.wiredDoors + OVERVIEW_SUPPLY_SNAPSHOT.pendingRegistryDoors);
    expect(OVERVIEW_SUPPLY_SNAPSHOT.wiredDoors).toBe(208);
    expect(OVERVIEW_SUPPLY_SNAPSHOT.wiredTrueChain).toBe(208);
    expect(OVERVIEW_SUPPLY_SNAPSHOT.sendJudgeOnly).toBe(0);
    expect(OVERVIEW_SUPPLY_SNAPSHOT.aliasDoors).toBe(15);
    expect(OVERVIEW_SUPPLY_SNAPSHOT.delivered).toBe(false);
    expect(OVERVIEW_SUPPLY_SNAPSHOT.accepted).toBe(false);
    expect(OVERVIEW_SUPPLY_SNAPSHOT.price).toBeNull();
    expect(list.usableCount).toBe(OVERVIEW_SUPPLY_SNAPSHOT.wiredDoors);
    // 别名表 15 门全在已接集内,且映射后无两门撞同一总览 source
    expect(Object.keys(REGISTRY_ID_TO_OVERVIEW_SOURCE)).toHaveLength(15);
    const sources = wired.map((e) => overviewSourceForDoor(e.id));
    expect(new Set(sources).size).toBe(sources.length);
    for (const id of Object.keys(REGISTRY_ID_TO_OVERVIEW_SOURCE)) {
      expect(wired.some((e) => e.id === id)).toBe(true);
    }
    // 以实盘已接门 source 建总览替身,供数应全对上、零缺供数
    const supplied = supplyUsableDoorsFromOverview(
      list,
      overview(sources.map((s) => door(s))),
    );
    expect(supplied.reconciliation.missingFromOverview).toEqual([]);
    expect(supplied.reconciliation.missingFromOverview).toHaveLength(
      OVERVIEW_SUPPLY_SNAPSHOT.missingFromOverview,
    );
    expect(supplied.reconciliation.suppliedCount).toBe(wired.length);
    expect(supplied.reconciliation.suppliedCount).toBe(208);
    expect(supplied.reconciliation.overviewOnly).toEqual([]);
  });
});
