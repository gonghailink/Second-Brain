// 总线会员验票对账 (真接线总线会员验票片 · liudi-real-s3w7-1225)
// 总线接会员系统给用户使用;用户=用户AI同一开关;默认关 fail-closed;档位决定可用门。
import { describe, it, expect } from 'vitest';
import {
  assertBusMembershipAllowed,
  BUS_MEMBERSHIP_GATE_SNAPSHOT,
  evaluateBusMembershipGate,
  listUsableDoors,
  type MembershipTicket,
  type UserDoorSwitch,
} from '../../../src/lib/meaning-engine/doors-bus-membership-gate';
import { DOORS_REGISTRY } from '../../../src/lib/meaning-engine/doors-registry';
import { isWiredDoor } from '../../../src/lib/meaning-engine/doors-send-queue';

const NOW = '2026-12-25T15:00:00+08:00';
const wired = DOORS_REGISTRY.entries.filter(isWiredDoor);
const wiredId = wired[0].id;
// 208 门已全接总览,注册表内无未接门;未接拒放行用合成条目验判定逻辑,不冒充实盘门。
const unwiredEntries = DOORS_REGISTRY.entries.filter((e) => !isWiredDoor(e));
const syntheticUnwired = {
  ...wired[0],
  id: 'synthetic-unwired-door',
  wiredInOverview: false,
  inOverviewViaSendJudgeOnly: false,
};
const entriesWithSyntheticUnwired = [...DOORS_REGISTRY.entries, syntheticUnwired];

const onSwitch: UserDoorSwitch = { switchId: 'sw-user-1', userId: 'user-1', enabled: true };
const offSwitch: UserDoorSwitch = { ...onSwitch, enabled: false };
function ticket(over: Partial<MembershipTicket> = {}): MembershipTicket {
  return {
    ticketId: 'tkt-1',
    userId: 'user-1',
    tier: 'entry',
    switchId: 'sw-user-1',
    selectedDoorIds: [wiredId],
    expiresAt: '2026-12-26T15:00:00+08:00',
    ...over,
  };
}

describe('doors-bus-membership-gate 真接线总线会员验票', () => {
  it('默认关 fail-closed:开关关/无票一律拒,不放行', () => {
    const d1 = evaluateBusMembershipGate({
      actor: 'user', doorId: wiredId, userSwitch: offSwitch, ticket: ticket(), now: NOW,
    });
    expect(d1.allowed).toBe(false);
    expect(d1.reasons).toContain('switch-default-off');
    const d2 = evaluateBusMembershipGate({
      actor: 'user', doorId: wiredId, userSwitch: onSwitch, ticket: null, now: NOW,
    });
    expect(d2.allowed).toBe(false);
    expect(d2.reasons).toContain('ticket-missing');
    expect(() =>
      assertBusMembershipAllowed({
        actor: 'user', doorId: wiredId, userSwitch: offSwitch, ticket: ticket(), now: NOW,
      }),
    ).toThrow(/switch-default-off/);
  });

  it('用户与用户AI同一开关:AI 带同一开关同票放行,另开开关拒', () => {
    const user = evaluateBusMembershipGate({
      actor: 'user', doorId: wiredId, userSwitch: onSwitch, ticket: ticket(), now: NOW,
    });
    const ai = evaluateBusMembershipGate({
      actor: 'user-ai', doorId: wiredId, userSwitch: onSwitch, ticket: ticket(), now: NOW,
    });
    expect(user.allowed).toBe(true);
    expect(ai.allowed).toBe(true);
    expect(ai.sameSwitchForUserAndAi).toBe(true);
    expect(ai.route).toBe('gw_bus');
    expect(ai.controlPlane).toBe('membership-system');
    const aiOwnSwitch = evaluateBusMembershipGate({
      actor: 'user-ai', doorId: wiredId, userSwitch: onSwitch,
      ticket: ticket({ switchId: 'sw-ai-own' }), now: NOW,
    });
    expect(aiOwnSwitch.allowed).toBe(false);
    expect(aiOwnSwitch.reasons).toContain('ticket-switch-mismatch');
  });

  it('档位决定可用门:免费不直达/自选清单外拒/高级全已接门', () => {
    const free = evaluateBusMembershipGate({
      actor: 'user', doorId: wiredId, userSwitch: onSwitch,
      ticket: ticket({ tier: 'free' }), now: NOW,
    });
    expect(free.allowed).toBe(false);
    expect(free.reasons).toContain('tier-door-not-included');
    const notSelected = evaluateBusMembershipGate({
      actor: 'user', doorId: wired[1].id, userSwitch: onSwitch, ticket: ticket(), now: NOW,
    });
    expect(notSelected.allowed).toBe(false);
    expect(notSelected.reasons).toContain('tier-door-not-included');
    const high = listUsableDoors(onSwitch, ticket({ tier: 'high', selectedDoorIds: [] }), NOW);
    expect(high.sort()).toEqual(wired.map((e) => e.id).sort());
    const entry = listUsableDoors(onSwitch, ticket(), NOW);
    expect(entry).toEqual([wiredId]);
    expect(listUsableDoors(offSwitch, ticket({ tier: 'high' }), NOW)).toEqual([]);
  });

  it('未接/重复/pending 门永不放行,过期票与用户对不上拒', () => {
    expect(unwiredEntries).toEqual([]);
    const unwired = evaluateBusMembershipGate({
      actor: 'user', doorId: syntheticUnwired.id, userSwitch: onSwitch,
      ticket: ticket({ tier: 'high', selectedDoorIds: [syntheticUnwired.id] }), now: NOW,
    }, { entries: entriesWithSyntheticUnwired });
    expect(unwired.allowed).toBe(false);
    expect(unwired.reasons).toContain('door-not-wired');
    for (const ex of DOORS_REGISTRY.excludedSlots) {
      const d = evaluateBusMembershipGate({
        actor: 'user', doorId: ex.id, userSwitch: onSwitch,
        ticket: ticket({ tier: 'high', selectedDoorIds: [ex.id] }), now: NOW,
      });
      expect(d.allowed).toBe(false);
    }
    const expired = evaluateBusMembershipGate({
      actor: 'user', doorId: wiredId, userSwitch: onSwitch,
      ticket: ticket({ expiresAt: '2026-12-25T14:00:00+08:00' }), now: NOW,
    });
    expect(expired.reasons).toContain('ticket-expired');
    const mismatch = evaluateBusMembershipGate({
      actor: 'user', doorId: wiredId, userSwitch: onSwitch,
      ticket: ticket({ userId: 'user-2' }), now: NOW,
    });
    expect(mismatch.reasons).toContain('ticket-user-mismatch');
  });

  it('放行判定不冒充送达/闭环/售卖:delivered/accepted/price/chainClosed 如实', () => {
    const d = assertBusMembershipAllowed({
      actor: 'user-ai', doorId: wiredId, userSwitch: onSwitch, ticket: ticket(), now: NOW,
    });
    expect(d.allowed).toBe(true);
    expect(d.delivered).toBe(false);
    expect(d.accepted).toBe(false);
    expect(d.price).toBeNull();
    expect(d.chainClosed).toBe(false);
  });

  it('快照对实盘208门:注册表208=208+0/总览208待追平0/未接0总览未接0/高级208免费0开关关0,真数未翻', () => {
    const s = BUS_MEMBERSHIP_GATE_SNAPSHOT;
    const t = DOORS_REGISTRY.totals;
    expect(s.wiredDoors).toBe(208);
    expect(s.overviewDoors).toBe(208);
    expect(s.overviewWiredTrueChain).toBe(208);
    expect(s.pendingRegistryDoors).toBe(0);
    expect(s.overviewUnwiredTrueChain).toBe(0);
    expect(s.unwiredTrueChain).toBe(0);
    expect(s.highTierUsableDoors).toBe(208);
    expect(unwiredEntries).toEqual([]);
    expect(s.overviewDoors).toBe(s.wiredDoors + s.pendingRegistryDoors);
    expect(s.overviewDoors).toBe(s.overviewWiredTrueChain + s.sendJudgeOnly);
    expect(s.trueChainFiles - s.overviewWiredTrueChain).toBe(s.overviewUnwiredTrueChain);
    expect(s.wiredDoors).toBe(s.wiredTrueChain + s.sendJudgeOnly);
    expect(s.wiredDoors).toBe(t.overviewDoorList);
    expect(s.wiredTrueChain).toBe(t.wiredInOverview);
    expect(s.sendJudgeOnly).toBe(t.inOverviewViaSendJudgeOnly);
    expect(s.unwiredTrueChain).toBe(t.unwiredTrueChain);
    expect(s.trueChainFiles).toBe(t.trueChainFiles);
    expect(s.duplicateExcluded).toBe(t.duplicateExcluded);
    expect(s.pendingExcluded).toBe(t.pendingExcluded);
    expect(wired.length).toBe(s.wiredDoors);
    const high = listUsableDoors(onSwitch, ticket({ tier: 'high', selectedDoorIds: [] }), NOW);
    expect(high.length).toBe(s.highTierUsableDoors);
    expect(high).not.toContain(syntheticUnwired.id);
    expect(listUsableDoors(
      onSwitch, ticket({ tier: 'high', selectedDoorIds: [] }), NOW,
      { entries: entriesWithSyntheticUnwired },
    )).not.toContain(syntheticUnwired.id);
    // 第十二至十六批已入总览且注册表已追平:47 门均进验票可用清单。
    for (const caughtUpId of [
      'nyfed-ref-rates', 'obis-occurrence', 'ons-datasets', 'openaire-publications',
      'openalex-works', 'opendota-heroes', 'openligadb-leagues', 'openmeteo-geocoding',
      'opensensemap-boxes', 'opensky-states',
      'opentdb-counts', 'opentopodata-srtm90m-elevation', 'optimade-structures',
      'osrm-route-driving', 'packagist-search', 'paleobiodb-occurrences',
      'peeringdb-networks', 'picsum', 'plos-search', 'poetrydb-authors',
      'pokeapi-pokemon', 'postcodes-uk', 'pubmed-esearch', 'pypi-package',
      'rcsb-pdb-entries', 'reactome-search', 'rickandmorty-characters',
      'rubygems-search', 'sampleapis-coffee', 'scryfall-cards-search',
      'socrata-catalog', 'spaceflight-articles', 'ssb-subjects',
      'sunrisesunset-solar', 'swapi-starships', 'swpc-alerts',
      'un-comtrade-preview', 'un-sdg-goals', 'unhcr-population',
      'usgs-water-streamflow', 'vam-objects', 'wikipedia-search',
      'wordpress-plugins', 'worms-aphia-records', 'ygoprodeck-cards',
      'zenodo-records', 'zippopotam-postal',
    ]) expect(high).toContain(caughtUpId);
    for (const ex of DOORS_REGISTRY.excludedSlots) expect(high).not.toContain(ex.id);
    expect(listUsableDoors(onSwitch, ticket({ tier: 'free' }), NOW).length)
      .toBe(s.freeTierUsableDoors);
    expect(listUsableDoors(offSwitch, ticket({ tier: 'high' }), NOW).length)
      .toBe(s.switchOffUsableDoors);
    expect(s.delivered).toBe(false);
    expect(s.accepted).toBe(false);
    expect(s.price).toBeNull();
    expect(s.chainClosed).toBe(false);
  });
});
