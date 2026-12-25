import { describe, expect, it } from 'vitest';
import { DOORS_REGISTRY } from '../../../src/lib/meaning-engine/doors-registry';
import type { DoorsOverview } from '../../../src/lib/meaning-engine/doors-overview';
import {
  consumeSendReceipts,
  createDefaultExpectedShaConsumer,
  createExpectedShaConsumerFromOverview,
  EXPECTED_SHA_CONSUMER_SNAPSHOT,
} from '../../../src/lib/meaning-engine/doors-send-expected-sha-consumer';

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
      doors: 177, reconInProgress: 0, baweiPass: 0, catalogRegistered: 0, draft: 0,
      sendJudgeReady: 0, trueReadbackDone: 0, delivered: 0, chainClosed: 0,
      sampleEntries: 0, totalResultsSum: 0,
    },
    accepted: false,
    price: null,
  };
}

describe('doors-send-expected-sha-consumer', () => {
  it('默认账本期望 sha 全 null,回执无法对账不翻牌,真数未翻', () => {
    const consumer = createDefaultExpectedShaConsumer();
    expect(consumer.totals.doors).toBe(DOORS_REGISTRY.totals.trueChainFiles);
    expect(EXPECTED_SHA_CONSUMER_SNAPSHOT.wiredDoors).toBe(204);
    expect(EXPECTED_SHA_CONSUMER_SNAPSHOT.wiredTrueChain + EXPECTED_SHA_CONSUMER_SNAPSHOT.sendJudgeOnly).toBe(204);
    expect(EXPECTED_SHA_CONSUMER_SNAPSHOT.overviewDoors).toBe(204);
    expect(EXPECTED_SHA_CONSUMER_SNAPSHOT.pendingRegistryDoors).toBe(0);
    expect(EXPECTED_SHA_CONSUMER_SNAPSHOT.unwiredTrueChain).toBe(DOORS_REGISTRY.totals.unwiredTrueChain);
    expect(consumer.totals.registeredSha).toBe(0);
    expect(consumer.totals.unregisteredSha).toBe(consumer.totals.doors);
    expect(consumer.totals.deliveredDoors).toBe(0);
    expect(consumer.totals.chainClosedDoors).toBe(0);
    const out = consumeSendReceipts(consumer, [
      { doorId: 'arxiv', eventId: 'evt-1', sha256: SHA_A, aladdinConfirmed: true, commanderAccepted: true },
    ]);
    expect(out.applied).toBe(0);
    expect(out.mismatches).toHaveLength(1);
    expect(out.consumer.totals.deliveredDoors).toBe(0);
    expect(out.consumer.delivered).toBe(false);
    expect(out.consumer.accepted).toBe(false);
    expect(out.consumer.price).toBeNull();
    expect(out.consumer.chainClosed).toBe(false);
  });

  it('总览登记 sha 后回执全等翻逐门 delivered,两确认齐才 chainClosed', () => {
    const consumer = createExpectedShaConsumerFromOverview(fakeOverview([
      { source: 'arxiv', sha256: SHA_A },
      { source: 'usgs-earthquake', sha256: SHA_B },
    ]));
    expect(consumer.totals.registeredSha).toBe(2);
    const out = consumeSendReceipts(consumer, [
      { doorId: 'arxiv', eventId: 'evt-arxiv', sha256: SHA_A, aladdinConfirmed: false, commanderAccepted: false },
      { doorId: 'usgs', eventId: 'evt-usgs', sha256: SHA_B, aladdinConfirmed: true, commanderAccepted: true },
    ]);
    expect(out.applied).toBe(2);
    expect(out.mismatches).toHaveLength(0);
    expect(out.consumer.totals.deliveredDoors).toBe(2);
    expect(out.consumer.totals.receiptMatched).toBe(1);
    expect(out.consumer.totals.chainClosedDoors).toBe(1);
    // 全局恒定不翻:逐门翻牌≠全门闭环
    expect(out.consumer.delivered).toBe(false);
    expect(out.consumer.chainClosed).toBe(false);
    expect(out.consumer.accepted).toBe(false);
    expect(out.consumer.price).toBeNull();
  });

  it('重复回执幂等不双计,sha 不等与未知门计 mismatch 不中断整批', () => {
    const consumer = createExpectedShaConsumerFromOverview(fakeOverview([
      { source: 'arxiv', sha256: SHA_A },
    ]));
    const receipt = {
      doorId: 'arxiv', eventId: 'evt-1', sha256: SHA_A,
      aladdinConfirmed: true, commanderAccepted: false,
    };
    const out = consumeSendReceipts(consumer, [
      receipt,
      receipt,
      { doorId: 'arxiv', eventId: 'evt-2', sha256: SHA_B, aladdinConfirmed: true, commanderAccepted: true },
      { doorId: 'no-such-door', eventId: 'evt-3', sha256: SHA_A, aladdinConfirmed: true, commanderAccepted: true },
    ]);
    expect(out.applied).toBe(1);
    expect(out.duplicates).toBe(1);
    expect(out.mismatches).toHaveLength(2);
    expect(out.consumer.totals.deliveredDoors).toBe(1);
    expect(out.consumer.totals.chainClosedDoors).toBe(0);
  });

  it('分段确认升级翻 chainClosed,确认回退计 mismatch', () => {
    const consumer = createExpectedShaConsumerFromOverview(fakeOverview([
      { source: 'arxiv', sha256: SHA_A },
    ]));
    const first = consumeSendReceipts(consumer, [
      { doorId: 'arxiv', eventId: 'evt-1', sha256: SHA_A, aladdinConfirmed: true, commanderAccepted: false },
    ]);
    expect(first.consumer.totals.chainClosedDoors).toBe(0);
    const upgraded = consumeSendReceipts(first.consumer, [
      { doorId: 'arxiv', eventId: 'evt-1', sha256: SHA_A, aladdinConfirmed: true, commanderAccepted: true },
    ]);
    expect(upgraded.applied).toBe(1);
    expect(upgraded.consumer.totals.chainClosedDoors).toBe(1);
    const regressed = consumeSendReceipts(upgraded.consumer, [
      { doorId: 'arxiv', eventId: 'evt-1', sha256: SHA_A, aladdinConfirmed: false, commanderAccepted: true },
    ]);
    expect(regressed.applied).toBe(0);
    expect(regressed.mismatches).toHaveLength(1);
    expect(regressed.consumer.totals.chainClosedDoors).toBe(1);
  });
});
