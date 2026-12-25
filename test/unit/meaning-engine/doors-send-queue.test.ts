// 批量送判队列骨架对账 (真接线 gw 送判通道施工片 · liudi-real-s3w1-1225)
// 入队只许已接总览门;五级状态顺序推进;delivered 须回执 event+sha 对版;
// 默认关 fail-closed + D1 86.2% 护栏双挡真发出;arXiv 先例不计入批量数。
import { describe, it, expect } from 'vitest';
import {
  ARXIV_SEND_PRECEDENT,
  assertDispatchAllowed,
  buildDoorsSendQueue,
  isWiredDoor,
  markChainClosed,
  markConfirmed,
  markDelivered,
  planSendBatch,
  SEND_QUEUE_SNAPSHOT,
  summarizeSendQueue,
} from '../../../src/lib/meaning-engine/doors-send-queue';
import { DOORS_REGISTRY } from '../../../src/lib/meaning-engine/doors-registry';

const SHA_A = 'a'.repeat(64);
const SHA_B = 'b'.repeat(64);
const receipt = { eventId: 'evt-test-1', sha256: SHA_A, deliveredAt: '2026-12-25T15:00:00+08:00' };

describe('doors-send-queue 真接线 gw 送判通道', () => {
  it('入队已接总览门与注册表对账,重复/190pending 不入队,初始 ready 不冒充送达', () => {
    const q = buildDoorsSendQueue();
    const wired = DOORS_REGISTRY.entries.filter(isWiredDoor);
    expect(q.items.map((i) => i.doorId).sort()).toEqual(wired.map((e) => e.id).sort());
    expect(q.items.length).toBe(
      DOORS_REGISTRY.totals.wiredInOverview + DOORS_REGISTRY.totals.inOverviewViaSendJudgeOnly,
    );
    // 2026-12-25 16:03 刷新钉数:总览 204 = 真链 199 + 送判 5;
    // 注册表/入队 204 = 真链 199 + 送判 5,第十六批已追平,入队全 ready
    expect(SEND_QUEUE_SNAPSHOT.overviewDoors).toBe(204);
    expect(SEND_QUEUE_SNAPSHOT.overviewWiredTrueChain).toBe(199);
    expect(SEND_QUEUE_SNAPSHOT.enqueuedDoors).toBe(204);
    expect(SEND_QUEUE_SNAPSHOT.wiredTrueChain).toBe(199);
    expect(SEND_QUEUE_SNAPSHOT.viaSendJudgeOnly).toBe(5);
    expect(SEND_QUEUE_SNAPSHOT.pendingRegistryDoors).toBe(0);
    expect(SEND_QUEUE_SNAPSHOT.trueChainFiles).toBe(208);
    expect(SEND_QUEUE_SNAPSHOT.unwiredTrueChain).toBe(9);
    expect(SEND_QUEUE_SNAPSHOT.overviewUnwiredTrueChain).toBe(9);
    expect(SEND_QUEUE_SNAPSHOT.overviewDoors).toBe(
      SEND_QUEUE_SNAPSHOT.enqueuedDoors + SEND_QUEUE_SNAPSHOT.pendingRegistryDoors,
    );
    expect(SEND_QUEUE_SNAPSHOT.trueChainFiles).toBe(
      SEND_QUEUE_SNAPSHOT.overviewWiredTrueChain + SEND_QUEUE_SNAPSHOT.overviewUnwiredTrueChain,
    );
    expect(SEND_QUEUE_SNAPSHOT.trueChainFiles).toBe(
      SEND_QUEUE_SNAPSHOT.wiredTrueChain + SEND_QUEUE_SNAPSHOT.unwiredTrueChain,
    );
    expect(SEND_QUEUE_SNAPSHOT.delivered).toBe(0);
    expect(SEND_QUEUE_SNAPSHOT.chainClosed).toBe(0);
    expect(SEND_QUEUE_SNAPSHOT.accepted).toBe(false);
    expect(SEND_QUEUE_SNAPSHOT.price).toBeNull();
    expect(DOORS_REGISTRY.totals.overviewDoorList).toBe(204);
    expect(q.items).toHaveLength(204);
    expect(q.items.filter((i) => i.via === 'overview-true-chain')).toHaveLength(199);
    expect(q.items.filter((i) => i.via === 'overview-send-judge-only')).toHaveLength(5);
    expect(q.items.some((i) => i.doorId === 'arxiv')).toBe(true);
    for (const ex of DOORS_REGISTRY.excludedSlots) {
      expect(q.items.some((i) => i.doorId === ex.id)).toBe(false);
    }
    for (const i of q.items) {
      expect(i.state).toBe('ready');
      expect(i.receipt).toBeNull();
    }
    expect(q.route).toBe('gw_bus');
    expect(q.keyIssuer).toBe('gw_assigned');
    expect(q.directConnection).toBe(false);
    expect(q.accepted).toBe(false);
    expect(q.price).toBeNull();
    const s = summarizeSendQueue(q);
    expect(s.delivered).toBe(0);
    expect(s.chainClosed).toBe(0);
    expect(s.byState.ready).toBe(q.items.length);
  });

  it('默认关 fail-closed + D1 86.2% 护栏:未部署挡、开了开关仍挡、扫表恒挡', () => {
    const q = buildDoorsSendQueue();
    expect(q.guard.enabled).toBe(false);
    expect(q.guard.d1DailyReadRatio).toBe(0.862);
    expect(q.guard.tableScanAllowed).toBe(false);
    expect(() => assertDispatchAllowed(q)).toThrow(/fail-closed/);
    const enabledButD1High = buildDoorsSendQueue({ guard: { enabled: true } });
    expect(() => assertDispatchAllowed(enabledButD1High)).toThrow(/D1 guard/);
    const released = buildDoorsSendQueue({ guard: { enabled: true, d1DailyReadRatio: 0.65 } });
    expect(() => assertDispatchAllowed(released)).not.toThrow();
    expect(() => assertDispatchAllowed(released, { requiresTableScan: true })).toThrow(/table scan forbidden/);
  });

  it('delivered 须回执 event+sha:缺件抛、sha 对不上 catalog 抛、同回执幂等、异回执抛', () => {
    const q = buildDoorsSendQueue({ catalogSha256ByDoor: { arxiv: SHA_A } });
    expect(() => markDelivered(q, 'arxiv', { ...receipt, eventId: '' })).toThrow(/eventId/);
    expect(() => markDelivered(q, 'arxiv', { ...receipt, sha256: 'xyz' })).toThrow(/sha256 invalid/);
    expect(() => markDelivered(q, 'arxiv', { ...receipt, sha256: SHA_B })).toThrow(/sha mismatch/);
    expect(() => markDelivered(q, 'no-such-door', receipt)).toThrow(/not enqueued/);
    const q1 = markDelivered(q, 'arxiv', receipt);
    expect(q1.items.find((i) => i.doorId === 'arxiv')?.state).toBe('delivered');
    expect(q.items.find((i) => i.doorId === 'arxiv')?.state).toBe('ready'); // 原队列不被改
    const q2 = markDelivered(q1, 'arxiv', receipt);
    expect(summarizeSendQueue(q2).delivered).toBe(1);
    expect(() => markDelivered(q1, 'arxiv', { ...receipt, eventId: 'evt-other' })).toThrow(/different receipt/);
  });

  it('五级顺序推进:跳级抛,confirmed 须确认引用,chainClosed 须指挥官验收', () => {
    const q = buildDoorsSendQueue();
    const confirm = { by: 'aladdin' as const, ref: 'aladdin-confirm-1', confirmedAt: '2026-12-25T15:05:00+08:00' };
    const accept = { by: 'commander' as const, ref: 'CMD-accept-1', acceptedAt: '2026-12-25T15:10:00+08:00' };
    expect(() => markConfirmed(q, 'arxiv', confirm)).toThrow(/ready->confirmed/);
    expect(() => markChainClosed(q, 'arxiv', accept)).toThrow(/ready->chainClosed/);
    const q1 = markDelivered(q, 'arxiv', receipt);
    expect(() => markChainClosed(q1, 'arxiv', accept)).toThrow(/delivered->chainClosed/);
    expect(() => markConfirmed(q1, 'arxiv', { ...confirm, ref: '' })).toThrow(/confirmation ref/);
    const q2 = markConfirmed(q1, 'arxiv', confirm);
    expect(() => markChainClosed(q2, 'arxiv', { ...accept, by: 'gw' as never })).toThrow(/commander/);
    const q3 = markChainClosed(q2, 'arxiv', accept);
    const s = summarizeSendQueue(q3);
    expect(s.byState.chainClosed).toBe(1);
    expect(s.delivered).toBe(1);
    expect(s.chainClosed).toBe(1);
  });

  it('planSendBatch 只取 ready 且限批;arXiv 先例单列不计入队列数', () => {
    const q = buildDoorsSendQueue();
    expect(planSendBatch(q, 5)).toHaveLength(5);
    expect(planSendBatch(q, 10000)).toHaveLength(q.items.length);
    expect(() => planSendBatch(q, 0)).toThrow(/maxBatch/);
    const q1 = markDelivered(q, planSendBatch(q, 1)[0].doorId, receipt);
    expect(planSendBatch(q1, 10000)).toHaveLength(q.items.length - 1);
    expect(ARXIV_SEND_PRECEDENT.eventId).toBe('01MANHVKP5Q2ZTPJ7NDSP9QXNX');
    expect(ARXIV_SEND_PRECEDENT.topic).toBe('meaning-engine-send-judge');
    expect(summarizeSendQueue(buildDoorsSendQueue()).delivered).toBe(0);
  });
});
