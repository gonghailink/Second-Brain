import { describe, expect, it } from 'vitest';
import { DOORS_REGISTRY } from '../../../src/lib/meaning-engine/doors-registry';
import type { DoorsOverview } from '../../../src/lib/meaning-engine/doors-overview';
import {
  buildDoorsExpectedShaRegistry,
  EXPECTED_SHA_SNAPSHOT,
  expectedShaExpectations,
  registerExpectedShaFromOverview,
} from '../../../src/lib/meaning-engine/doors-expected-sha-registry';

const SHA_A = 'a'.repeat(64);
const SHA_B = 'b'.repeat(64);

function fakeOverview(doors: Partial<DoorsOverview['doors'][number]>[]): DoorsOverview {
  return {
    kind: 'meaning-engine-doors-overview',
    cmd: 'CMD20261225254',
    doors: doors.map((d) => ({
      source: 'arxiv',
      door: 'official-open-api',
      endpoint: null,
      catalogState: 'registered',
      sha256: SHA_A,
      bytes: 1,
      totalResults: null,
      sampleCount: 0,
      entryKeys: [],
      sendJudge: 'ready',
      baweiVerdict: 'pass',
      trueReadback: 'done',
      delivered: false,
      chainClosed: false,
      pendingItems: [],
      ...d,
    })) as DoorsOverview['doors'],
    totals: {
      doors: 208, reconInProgress: 0, baweiPass: 0, catalogRegistered: 0, draft: 0,
      sendJudgeReady: 0, trueReadbackDone: 0, delivered: 0, chainClosed: 0,
      sampleEntries: 0, totalResultsSum: 0,
    },
    accepted: false,
    price: null,
  };
}

describe('doors-expected-sha-registry', () => {
  it('默认登记表与注册表对账:全部 null 不垫数,真数未翻', () => {
    const reg = buildDoorsExpectedShaRegistry();
    expect(reg.entries).toHaveLength(DOORS_REGISTRY.entries.length);
    expect(reg.totals.doors).toBe(DOORS_REGISTRY.totals.trueChainFiles);
    expect(reg.totals.wiredDoors).toBe(DOORS_REGISTRY.totals.overviewDoorList);
    // 实盘快照钉数 注册表已追平总览208=208+0,未接 0,别名 15,pending0(2026-12-25 16:02 对实盘)
    expect(EXPECTED_SHA_SNAPSHOT.wiredDoors).toBe(208);
    expect(EXPECTED_SHA_SNAPSHOT.overviewDoors).toBe(208);
    expect(EXPECTED_SHA_SNAPSHOT.pendingRegistryDoors).toBe(0);
    expect(EXPECTED_SHA_SNAPSHOT.wiredDoors + EXPECTED_SHA_SNAPSHOT.pendingRegistryDoors).toBe(EXPECTED_SHA_SNAPSHOT.overviewDoors);
    expect(EXPECTED_SHA_SNAPSHOT.wiredTrueChain).toBe(DOORS_REGISTRY.totals.wiredInOverview);
    expect(EXPECTED_SHA_SNAPSHOT.sendJudgeOnly).toBe(DOORS_REGISTRY.totals.inOverviewViaSendJudgeOnly);
    expect(EXPECTED_SHA_SNAPSHOT.unwiredTrueChain).toBe(DOORS_REGISTRY.totals.unwiredTrueChain);
    expect(EXPECTED_SHA_SNAPSHOT.trueChainFiles).toBe(DOORS_REGISTRY.totals.trueChainFiles);
    expect(reg.totals.wiredDoors).toBe(EXPECTED_SHA_SNAPSHOT.wiredDoors);
    expect(reg.totals.registeredSha).toBe(0);
    expect(reg.totals.unregisteredSha).toBe(reg.totals.doors);
    expect(reg.entries.every((e) => e.expectedSha256 === null && e.shaState === 'unregistered')).toBe(true);
    expect(reg.excludedDoorNumbers).toEqual([96, 138, 139, 143, 145, 172, 190]);
    expect(reg.delivered).toBe(false);
    expect(reg.accepted).toBe(false);
    expect(reg.price).toBeNull();
    expect(reg.chainClosed).toBe(false);
    expect(reg.totals.delivered).toBe(0);
    expect(reg.totals.chainClosed).toBe(0);
  });

  it('总览供数只登记已接门(含别名门),未接门恒 null', () => {
    const reg = registerExpectedShaFromOverview(fakeOverview([
      { source: 'arxiv', sha256: SHA_A },
      { source: 'usgs-earthquake', sha256: SHA_B },
      { source: 'pubchem-compound', sha256: SHA_B },
    ]));
    const byId = new Map(reg.entries.map((e) => [e.doorId, e]));
    expect(byId.get('arxiv')?.expectedSha256).toBe(SHA_A);
    expect(byId.get('usgs')?.expectedSha256).toBe(SHA_B);
    expect(byId.get('pubchem')?.expectedSha256).toBe(SHA_B);
    expect(reg.totals.registeredSha).toBe(3);
    const unwired = reg.entries.filter((e) => !e.wiredInOverview && !e.inOverviewViaSendJudgeOnly);
    // 208 门已全接总览(2026-12-25 快照 unwiredTrueChain=0),未接集为空集;
    // 未供数的已接门同样恒 null,只登记供数的 3 门,不垫数。
    expect(unwired.length).toBe(EXPECTED_SHA_SNAPSHOT.unwiredTrueChain);
    expect(unwired.every((e) => e.expectedSha256 === null)).toBe(true);
    expect(reg.entries.filter((e) => e.expectedSha256 !== null)).toHaveLength(3);
    expect(reg.entries.filter((e) => !['arxiv', 'usgs', 'pubchem'].includes(e.doorId)).every((e) => e.expectedSha256 === null)).toBe(true);
    const exp = expectedShaExpectations(reg);
    expect(exp).toHaveLength(reg.entries.length);
    expect(exp.find((e) => e.doorId === 'arxiv')?.expectedSha256).toBe(SHA_A);
  });

  it('非 registered / sha 缺失不登记,未知门与坏 sha 直接抛', () => {
    const reg = registerExpectedShaFromOverview(fakeOverview([
      { source: 'arxiv', catalogState: 'draft-not-sent', sha256: SHA_A },
      { source: 'crossref', sha256: null },
    ]));
    expect(reg.totals.registeredSha).toBe(0);
    expect(() => registerExpectedShaFromOverview(fakeOverview([
      { source: 'no-such-door' as never, sha256: SHA_A },
    ]))).toThrow(/unknown overview source/);
    expect(() => registerExpectedShaFromOverview(fakeOverview([
      { source: 'arxiv', sha256: 'not-a-sha' },
    ]))).toThrow(/invalid sha256/);
    expect(() => registerExpectedShaFromOverview(fakeOverview([
      { source: 'arxiv', sha256: SHA_A },
      { source: 'arxiv', sha256: SHA_B },
    ]))).toThrow(/duplicate overview door/);
  });
});
