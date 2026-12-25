import { describe, expect, it } from 'vitest';
import { buildUserUsableDoors } from '../../../src/lib/meaning-engine/doors-bus-membership-consumer';
import {
  assertCardCallable,
  buildCockpitExposure,
  COCKPIT_EXPOSURE_SNAPSHOT,
} from '../../../src/lib/meaning-engine/doors-bus-membership-cockpit-exposure';
import type {
  MembershipTicket,
  UserDoorSwitch,
} from '../../../src/lib/meaning-engine/doors-bus-membership-gate';
import {
  overviewSourceForDoor,
  supplyUsableDoorsFromOverview,
} from '../../../src/lib/meaning-engine/doors-bus-membership-overview-supply';
import type { DoorOverview, DoorsOverview } from '../../../src/lib/meaning-engine/doors-overview';
import { DOORS_REGISTRY, type DoorRegistryEntry } from '../../../src/lib/meaning-engine/doors-registry';

const NOW = '2026-12-25T15:06:00+08:00';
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
function overview(doors: DoorOverview[]): DoorsOverview {
  return {
    kind: 'meaning-engine-doors-overview', cmd: 'CMD20261225254', doors,
    totals: {
      doors: doors.length as DoorsOverview['totals']['doors'], reconInProgress: 0,
      baweiPass: doors.length, catalogRegistered: doors.length, draft: 0,
      sendJudgeReady: doors.length, trueReadbackDone: doors.length,
      delivered: 0, chainClosed: 0, sampleEntries: 0, totalResultsSum: 0,
    },
    accepted: false, price: null,
  };
}
const OV = overview([
  door('arxiv'),
  door('pubchem-compound', { totalResults: null, queryScopedCount: 42, sampleCount: 2 }),
]);
function exposure(actor: 'user' | 'user-ai', sw: UserDoorSwitch, t: MembershipTicket | null) {
  const list = buildUserUsableDoors(actor, sw, t, NOW, { entries });
  return buildCockpitExposure(list, supplyUsableDoorsFromOverview(list, OV));
}

describe('doors-bus-membership-cockpit-exposure', () => {
  it('默认关:开关关露出区关闭、卡片为空、提示开开关', () => {
    const e = exposure('user', off, ticket('high'));
    expect(e.sectionEnabled).toBe(false);
    expect(e.cards).toEqual([]);
    expect(e.hint).toBe('enable-switch');
    expect(e.blockedReasons).toContain('switch-default-off');
    expect(e.delivered).toBe(false);
    expect(e.accepted).toBe(false);
    expect(e.price).toBeNull();
    expect(() => assertCardCallable(e, 'arxiv')).toThrow(/not callable/);
  });

  it('免费档不露门卡提示升级;无票提示会员', () => {
    const free = exposure('user', on, ticket('free'));
    expect(free.sectionEnabled).toBe(false);
    expect(free.cards).toEqual([]);
    expect(free.tierBadge).toBe('free');
    expect(free.hint).toBe('upgrade-tier');
    expect(free.counts.lockedCount).toBe(free.counts.wiredDoorCount);
    const noTicket = exposure('user', on, null);
    expect(noTicket.tierBadge).toBe('none');
    expect(noTicket.hint).toBe('membership-required');
  });

  it('selected 档只露自选门卡,查询口径数不冒充真总数', () => {
    const e = exposure('user', on, ticket('entry', ['pubchem']));
    expect(e.sectionEnabled).toBe(true);
    expect(e.cards.map((c) => c.doorId)).toEqual(['pubchem']);
    expect(e.cards[0].state).toBe('available');
    expect(e.cards[0].action).toBe('call-via-bus');
    expect(e.cards[0].totalResults).toBeNull();
    expect(e.cards[0].queryScopedCount).toBe(42);
    expect(e.counts.lockedCount).toBe(e.counts.wiredDoorCount - 1);
    expect(assertCardCallable(e, 'pubchem').overviewSource).toBe('pubchem-compound');
  });

  it('高级档露全部已接门,缺供数门明标不可调用,重复门永不露卡', () => {
    const e = exposure('user-ai', on, ticket('high'));
    expect(e.cards.map((c) => c.doorId)).toEqual(['arxiv', 'ghost-door', 'pubchem']);
    const ghost = e.cards.find((c) => c.doorId === 'ghost-door');
    expect(ghost?.state).toBe('missing-supply');
    expect(ghost?.action).toBe('none');
    expect(ghost?.totalResults).toBeNull();
    expect(e.counts.availableCount).toBe(2);
    expect(e.counts.missingSupplyCount).toBe(1);
    expect(() => assertCardCallable(e, 'ghost-door')).toThrow(/not callable/);
    expect(() => assertCardCallable(e, 'dup-door')).toThrow(/not callable/);
  });

  it('用户与用户 AI 同一开关露出一致;清单供数对不上抛', () => {
    const a = exposure('user', on, ticket('mid', ['arxiv']));
    const b = exposure('user-ai', on, ticket('mid', ['arxiv']));
    expect(b.cards).toEqual(a.cards);
    expect(b.sameSwitchForUserAndAi).toBe(true);
    expect(b.route).toBe('gw_bus');
    expect(b.controlPlane).toBe('membership-system');
    const list = buildUserUsableDoors('user', on, ticket('high'), NOW, { entries });
    const other = buildUserUsableDoors('user', on, ticket('entry', ['arxiv']), NOW, { entries });
    expect(() => buildCockpitExposure(list, supplyUsableDoorsFromOverview(other, OV)))
      .toThrow(/mismatch/);
  });

  it('实盘对账:高级档全露已接门卡,快照钉数对实盘 204 门', () => {
    const wired = DOORS_REGISTRY.entries.filter(
      (e) => !e.duplicate && !e.pending && (e.wiredInOverview || e.inOverviewViaSendJudgeOnly),
    );
    expect(wired).toHaveLength(DOORS_REGISTRY.totals.overviewDoorList);
    // 快照钉数对实盘 204 门(199 真链 + 5 送判,未接 9,第十六批追平),真数未翻
    expect(COCKPIT_EXPOSURE_SNAPSHOT.wiredDoors).toBe(204);
    expect(COCKPIT_EXPOSURE_SNAPSHOT.wiredTrueChain).toBe(199);
    expect(COCKPIT_EXPOSURE_SNAPSHOT.overviewDoors).toBe(204);
    expect(COCKPIT_EXPOSURE_SNAPSHOT.overviewWiredTrueChain).toBe(199);
    expect(COCKPIT_EXPOSURE_SNAPSHOT.pendingRegistryDoors).toBe(0);
    expect(COCKPIT_EXPOSURE_SNAPSHOT.sendJudgeOnly).toBe(5);
    expect(COCKPIT_EXPOSURE_SNAPSHOT.unwiredTrueChain).toBe(9);
    expect(COCKPIT_EXPOSURE_SNAPSHOT.overviewUnwiredTrueChain).toBe(9);
    expect(
      COCKPIT_EXPOSURE_SNAPSHOT.overviewDoors - COCKPIT_EXPOSURE_SNAPSHOT.wiredDoors,
    ).toBe(COCKPIT_EXPOSURE_SNAPSHOT.pendingRegistryDoors);
    expect(COCKPIT_EXPOSURE_SNAPSHOT.delivered).toBe(false);
    expect(COCKPIT_EXPOSURE_SNAPSHOT.accepted).toBe(false);
    expect(COCKPIT_EXPOSURE_SNAPSHOT.price).toBeNull();
    expect(COCKPIT_EXPOSURE_SNAPSHOT.chainClosed).toBe(false);
    expect(wired).toHaveLength(COCKPIT_EXPOSURE_SNAPSHOT.wiredDoors);
    // 以实盘已接门 source 建总览替身,高级档露出应全卡 available
    const list = buildUserUsableDoors('user', on, ticket('high'), NOW);
    const sources = wired.map((e) => overviewSourceForDoor(e.id));
    const e = buildCockpitExposure(
      list,
      supplyUsableDoorsFromOverview(list, overview(sources.map((s) => door(s)))),
    );
    expect(e.sectionEnabled).toBe(true);
    expect(e.cards).toHaveLength(204);
    expect(e.counts.wiredDoorCount).toBe(204);
    expect(e.counts.availableCount).toBe(204);
    expect(e.counts.missingSupplyCount).toBe(0);
    expect(e.counts.lockedCount).toBe(0);
    // 第十二、十三批 20 门注册表已追平,高级档逐门露卡可调用
    const batch12 = [
      'nyfed-ref-rates', 'obis-occurrence', 'ons-datasets', 'openaire-publications',
      'openalex-works', 'opendota-heroes', 'openligadb-leagues', 'openmeteo-geocoding',
      'opensensemap-boxes', 'opensky-states',
      'opentdb-counts', 'opentopodata-srtm90m-elevation', 'optimade-structures',
      'osrm-route-driving', 'packagist-search', 'paleobiodb-occurrences',
      'peeringdb-networks', 'picsum', 'plos-search', 'poetrydb-authors',
    ];
    for (const id of batch12) {
      expect(e.cards.some((c) => c.doorId === id)).toBe(true);
      expect(assertCardCallable(e, id).action).toBe('call-via-bus');
    }
    // 第十四批 10 门注册表已追平,高级档逐门露卡可调用
    const batch14 = [
      'pokeapi-pokemon', 'postcodes-uk', 'pubmed-esearch', 'pypi-package',
      'rcsb-pdb-entries', 'reactome-search', 'rickandmorty-characters',
      'rubygems-search', 'sampleapis-coffee', 'scryfall-cards-search',
    ];
    for (const id of batch14) {
      expect(e.cards.some((c) => c.doorId === id)).toBe(true);
      expect(assertCardCallable(e, id).action).toBe('call-via-bus');
    }
    // 第十五批 6 门注册表已追平,高级档逐门露卡可调用
    const batch15 = [
      'socrata-catalog', 'spaceflight-articles', 'ssb-subjects',
      'sunrisesunset-solar', 'swapi-starships', 'swpc-alerts',
    ];
    for (const id of batch15) {
      expect(e.cards.some((c) => c.doorId === id)).toBe(true);
      expect(assertCardCallable(e, id).action).toBe('call-via-bus');
    }
    // 第十六批 11 门注册表已追平,高级档逐门露卡可调用
    const batch16 = [
      'un-comtrade-preview', 'un-sdg-goals', 'unhcr-population',
      'usgs-water-streamflow', 'vam-objects', 'wikipedia-search',
      'wordpress-plugins', 'worms-aphia-records', 'ygoprodeck-cards',
      'zenodo-records', 'zippopotam-postal',
    ];
    for (const id of batch16) {
      expect(e.cards.some((c) => c.doorId === id)).toBe(true);
      expect(assertCardCallable(e, id).action).toBe('call-via-bus');
    }
    expect(e.cards.every((c) => c.action === 'call-via-bus' && !c.delivered && !c.chainClosed)).toBe(true);
    expect(e.delivered).toBe(false);
    expect(e.accepted).toBe(false);
    expect(e.price).toBeNull();
  });
});
