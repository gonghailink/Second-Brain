// 首批送判计划对账 (真接线送判队列消费片 · liudi-real-s3w3-1225)
// 消费送判队列:总览已接208门全ready(2026-12-26钉数刷新208=208+0),首批限10;开关默认关+D1 86.2%双挡批量,
// ready清单≠已送达,计划≠发出。
import { describe, it, expect } from 'vitest';
import {
  DOORS_SEND_DISPATCH_PLAN,
  FIRST_SEND_BATCH_LIMIT,
  buildDoorsSendDispatchPlan,
  evaluateDispatchGate,
} from '../../../src/lib/meaning-engine/doors-send-dispatch-plan';
import { buildDoorsSendQueue, planSendBatch } from '../../../src/lib/meaning-engine/doors-send-queue';
import { DOORS_REGISTRY } from '../../../src/lib/meaning-engine/doors-registry';

describe('doors-send-dispatch-plan 真接线首批送判计划', () => {
  it('已接208门与注册表对账,ready全量,首批限10且为队列ready序前10', () => {
    const plan = buildDoorsSendDispatchPlan();
    expect(DOORS_REGISTRY.totals.overviewDoorList).toBe(208);
    expect(plan.overviewWiredDoors).toBe(208);
    expect(plan.overviewWiredDoors).toBe(
      DOORS_REGISTRY.totals.wiredInOverview + DOORS_REGISTRY.totals.inOverviewViaSendJudgeOnly,
    );
    expect(plan.readyCount).toBe(208);
    expect(plan.batchLimit).toBe(FIRST_SEND_BATCH_LIMIT);
    expect(plan.firstBatch).toHaveLength(10);
    expect(plan.remainingReady).toBe(198);
    const queue = buildDoorsSendQueue();
    expect(plan.firstBatch.map((i) => i.doorId)).toEqual(
      planSendBatch(queue, 10).map((i) => i.doorId),
    );
    expect(new Set(plan.firstBatch.map((i) => i.doorId)).size).toBe(10);
    for (const ex of DOORS_REGISTRY.excludedSlots) {
      expect(plan.firstBatch.some((i) => i.doorId === ex.id)).toBe(false);
    }
    for (const i of plan.firstBatch) {
      expect(i.state).toBe('ready');
      expect(i.delivered).toBe(false);
    }
    expect(plan.route).toBe('gw_bus');
    expect(plan.keyIssuer).toBe('gw_assigned');
    expect(plan.directConnection).toBe(false);
    expect(plan.delivered).toBe(false);
    expect(plan.accepted).toBe(false);
    expect(plan.price).toBeNull();
    expect(plan.chainClosed).toBe(false);
    expect(DOORS_SEND_DISPATCH_PLAN.firstBatch.map((i) => i.doorId)).toEqual(
      plan.firstBatch.map((i) => i.doorId),
    );
  });

  it('开关默认关 + D1 86.2% 双挡:默认双因、开开关仍挡D1、降到70%下才放行判定', () => {
    const plan = buildDoorsSendDispatchPlan();
    expect(plan.guard.enabled).toBe(false);
    expect(plan.guard.d1DailyReadRatio).toBe(0.862);
    expect(plan.guard.d1ReleaseThreshold).toBe(0.7);
    expect(plan.guard.tableScanAllowed).toBe(false);
    expect(plan.dispatchAllowed).toBe(false);
    expect(plan.blockedReasons).toEqual(['switch-default-off', 'd1-guard-blocked']);

    const enabledD1High = buildDoorsSendDispatchPlan({ guard: { enabled: true } });
    expect(enabledD1High.dispatchAllowed).toBe(false);
    expect(enabledD1High.blockedReasons).toEqual(['d1-guard-blocked']);
    expect(enabledD1High.delivered).toBe(false); // 判定挡下,不发出

    const released = buildDoorsSendDispatchPlan({
      guard: { enabled: true, d1DailyReadRatio: 0.65 },
    });
    expect(released.dispatchAllowed).toBe(true);
    expect(released.blockedReasons).toEqual([]);
    expect(released.delivered).toBe(false); // 放行判定≠已发出,本片不真发出
    expect(released.chainClosed).toBe(false);

    expect(evaluateDispatchGate(plan.guard).allowed).toBe(false);
  });

  it('限批不可放大:超10/零/非整数抛,小限批照取且余量对账', () => {
    expect(() => buildDoorsSendDispatchPlan({ batchLimit: 11 })).toThrow(/batchLimit/);
    expect(() => buildDoorsSendDispatchPlan({ batchLimit: 0 })).toThrow(/batchLimit/);
    expect(() => buildDoorsSendDispatchPlan({ batchLimit: 2.5 })).toThrow(/batchLimit/);
    const small = buildDoorsSendDispatchPlan({ batchLimit: 3 });
    expect(small.firstBatch).toHaveLength(3);
    expect(small.remainingReady).toBe(205);
  });
});
