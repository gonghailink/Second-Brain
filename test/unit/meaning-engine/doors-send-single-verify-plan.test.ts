// gw 单件验证计划对账 (真接线单件验证计划片 · liudi-real-s3w4-1225)
// 照 arXiv 单件先例,候选=已接总览门首件 arXiv;单件上限1禁批量,
// 开关默认关 + D1 86.2% 双挡,回执字段未到全 pending,计划≠发出。
import { describe, it, expect } from 'vitest';
import {
  DOORS_SEND_SINGLE_VERIFY_PLAN,
  SINGLE_VERIFY_LIMIT,
  assertSingleVerifyAllowed,
  buildDoorsSendSingleVerifyPlan,
  evaluateSingleVerifyGate,
  reconcileSingleVerifyReceipt,
} from '../../../src/lib/meaning-engine/doors-send-single-verify-plan';
import { DOORS_REGISTRY } from '../../../src/lib/meaning-engine/doors-registry';
import { ARXIV_SEND_PRECEDENT } from '../../../src/lib/meaning-engine/doors-send-queue';

const SHA = 'a'.repeat(64);

describe('doors-send-single-verify-plan 真接线 gw 单件验证计划', () => {
  it('候选为已接总览门首件 arXiv,注册表接线对账,单件上限1禁批量', () => {
    const plan = buildDoorsSendSingleVerifyPlan();
    const entry = DOORS_REGISTRY.entries.find(
      (e) => e.trueChainFile === 'arxiv-true-chain.ts',
    );
    expect(entry?.wiredInOverview).toBe(true);
    expect(entry?.duplicate).toBe(false);
    expect(entry?.pending).toBe(false);
    expect(plan.candidate).toEqual({
      doorId: 'arxiv',
      trueChainFile: 'arxiv-true-chain.ts',
      via: 'overview-true-chain',
      wiredInOverview: true,
      state: 'ready',
      delivered: false,
    });
    expect(plan.candidateCount).toBe(1);
    expect(plan.singleLimit).toBe(SINGLE_VERIFY_LIMIT);
    expect(plan.batchAllowed).toBe(false);
    expect(plan.precedent).toEqual(ARXIV_SEND_PRECEDENT);
    expect(plan.precedent.topic).toBe('meaning-engine-send-judge');
    expect(plan.precedent.eventId).toBe('01MANHVKP5Q2ZTPJ7NDSP9QXNX');
    expect(plan.route).toBe('gw_bus');
    expect(plan.keyIssuer).toBe('gw_assigned');
    expect(plan.directConnection).toBe(false);
    expect(plan.delivered).toBe(false);
    expect(plan.accepted).toBe(false);
    expect(plan.price).toBeNull();
    expect(plan.chainClosed).toBe(false);
    expect(DOORS_SEND_SINGLE_VERIFY_PLAN.candidate.doorId).toBe('arxiv');
  });

  it('开关默认关 + D1 86.2% 双挡:默认双因、开开关仍挡D1、降到70%下单件才放行判定', () => {
    const plan = buildDoorsSendSingleVerifyPlan();
    expect(plan.guard.enabled).toBe(false);
    expect(plan.guard.d1DailyReadRatio).toBe(0.862);
    expect(plan.guard.d1ReleaseThreshold).toBe(0.7);
    expect(plan.guard.tableScanAllowed).toBe(false);
    expect(plan.dispatchAllowed).toBe(false);
    expect(plan.blockedReasons).toEqual(['switch-default-off', 'd1-guard-blocked']);
    expect(() => assertSingleVerifyAllowed(plan, 1)).toThrow(/disabled/);

    const enabledD1High = buildDoorsSendSingleVerifyPlan({ guard: { enabled: true } });
    expect(enabledD1High.dispatchAllowed).toBe(false);
    expect(enabledD1High.blockedReasons).toEqual(['d1-guard-blocked']);
    expect(() => assertSingleVerifyAllowed(enabledD1High, 1)).toThrow(/D1 guard/);
    expect(enabledD1High.delivered).toBe(false);

    const released = buildDoorsSendSingleVerifyPlan({
      guard: { enabled: true, d1DailyReadRatio: 0.65 },
    });
    expect(released.dispatchAllowed).toBe(true);
    expect(released.blockedReasons).toEqual([]);
    expect(() => assertSingleVerifyAllowed(released, 1)).not.toThrow();
    expect(released.delivered).toBe(false); // 放行判定≠已发出,本片不真发出
    expect(released.chainClosed).toBe(false);
    expect(evaluateSingleVerifyGate(plan.guard).allowed).toBe(false);
  });

  it('D1 护栏下禁批量:请求≠1 一律抛,含放行判定下放大批量', () => {
    const released = buildDoorsSendSingleVerifyPlan({
      guard: { enabled: true, d1DailyReadRatio: 0.65 },
    });
    expect(() => assertSingleVerifyAllowed(released, 2)).toThrow(/batch forbidden/);
    expect(() => assertSingleVerifyAllowed(released, 10)).toThrow(/batch forbidden/);
    expect(() => assertSingleVerifyAllowed(released, 0)).toThrow(/batch forbidden/);
  });

  it('回执对账字段:未到全 pending,齐且与先例对版才 matched,错项 mismatch,不翻状态', () => {
    const plan = buildDoorsSendSingleVerifyPlan({ catalogSha256: SHA });
    expect(plan.receipt.status).toBe('pending');
    expect(plan.receipt.eventId).toBeNull();
    expect(plan.receipt.topic).toBeNull();
    expect(plan.receipt.catalogSha256).toBe(SHA);

    const empty = reconcileSingleVerifyReceipt(plan, {});
    expect(empty.receipt.status).toBe('pending');
    expect(empty.missing).toContain('eventId');
    expect(empty.missing).toContain('aladdinConfirmationRef');
    expect(empty.missing).toContain('commanderAcceptanceRef');
    expect(empty.delivered).toBe(false);
    expect(empty.chainClosed).toBe(false);

    const matched = reconcileSingleVerifyReceipt(plan, {
      topic: 'meaning-engine-send-judge',
      eventId: '01MANHVKP5Q2ZTPJ7NDSP9QXNX',
      receiptSha256: SHA,
      sentAt: '2026-12-25T10:53:00+08:00',
      deliveredAt: '2026-12-25T10:53:00+08:00',
      readbackAt: '2026-12-25T10:53:00+08:00',
      aladdinConfirmationRef: 'aladdin-ref-placeholder',
      commanderAcceptanceRef: 'commander-ref-placeholder',
    });
    expect(matched.receipt.status).toBe('matched-precedent');
    expect(matched.missing).toEqual([]);
    expect(matched.mismatched).toEqual([]);
    expect(matched.delivered).toBe(false); // 对账判定不翻送达/闭环,不自销账
    expect(matched.chainClosed).toBe(false);

    const wrong = reconcileSingleVerifyReceipt(plan, {
      topic: 'meaning-engine-send-judge',
      eventId: 'WRONG-EVENT',
      receiptSha256: 'b'.repeat(64),
    });
    expect(wrong.receipt.status).toBe('mismatch');
    expect(wrong.mismatched).toContain('eventId');
    expect(wrong.mismatched).toContain('catalogSha256');

    expect(() => buildDoorsSendSingleVerifyPlan({ catalogSha256: 'not-a-sha' }))
      .toThrow(/catalogSha256 invalid/);
  });
});
