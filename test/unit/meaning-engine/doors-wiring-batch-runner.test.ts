import { describe, expect, it } from 'vitest';
import { DOORS_WIRING_BATCHES } from '../../../src/lib/meaning-engine/doors-wiring-batches';
import {
  advanceBatch,
  applyBatchReceipt,
  createBatchRun,
  validateExclusions,
  DOORS_WIRING_BATCH_RUN,
  EXCLUDED_DOOR_NUMBERS,
} from '../../../src/lib/meaning-engine/doors-wiring-batch-runner';

const fullReceipt = {
  eventId: 'evt-test-1',
  sha256: 'a'.repeat(64),
  aladdinConfirmed: true,
  commanderAccepted: true,
};

describe('doors-wiring-batch-runner 真接线批次消费', () => {
  it('消费6批实盘156门,全pending,delivered/chainClosed恒false', () => {
    const run = createBatchRun();
    expect(run.batches).toHaveLength(6);
    expect(run.totals.batchEntries).toBe(156);
    expect(run.totals.wiredInOverview).toBe(52);
    expect(run.batches.reduce((n, b) => n + b.count, 0)).toBe(156);
    expect(run.batches.every((b) => b.status === 'pending' && !b.delivered && !b.chainClosed)).toBe(true);
    expect(run.delivered).toBe(false);
    expect(run.chainClosed).toBe(false);
    expect(run.accepted).toBe(false);
    expect(run.price).toBeNull();
    expect(DOORS_WIRING_BATCH_RUN.totals.delivered).toBe(0);
  });

  it('状态机顺序推进 pending→wiring→wired→sendReady,门同步', () => {
    let run = createBatchRun();
    run = advanceBatch(run, 1);
    expect(run.batches[0].status).toBe('wiring');
    expect(run.batches[0].doors.every((d) => d.status === 'wiring')).toBe(true);
    run = advanceBatch(run, 1, 'wired');
    run = advanceBatch(run, 1, 'sendReady');
    expect(run.batches[0].status).toBe('sendReady');
    expect(run.batches[0].delivered).toBe(false);
    expect(() => advanceBatch(run, 1)).toThrow(/sendReady/);
    expect(run.batches[1].status).toBe('pending');
  });

  it('跳级/回退/未知批直接抛', () => {
    const run = createBatchRun();
    expect(() => advanceBatch(run, 1, 'wired')).toThrow(/must go/);
    expect(() => advanceBatch(run, 99)).toThrow(/unknown/);
    const wiring = advanceBatch(run, 2);
    expect(() => advanceBatch(wiring, 2, 'pending')).toThrow(/must go/);
  });

  it('重复门与190排除校验:恰7件且不在批次/已接', () => {
    expect(EXCLUDED_DOOR_NUMBERS).toEqual([96, 138, 139, 143, 145, 172, 190]);
    expect(() => validateExclusions()).not.toThrow();
    const excludedIds = new Set(DOORS_WIRING_BATCHES.excludedSlots.map((s) => s.id));
    const inPlay = [
      ...DOORS_WIRING_BATCHES.wiredInOverview.map((d) => d.id),
      ...DOORS_WIRING_BATCHES.batches.flatMap((b) => b.doors.map((d) => d.id)),
    ];
    expect(inPlay.some((id) => excludedIds.has(id))).toBe(false);
    const tampered = structuredClone(DOORS_WIRING_BATCHES);
    tampered.batches[0].doors[0].id = 'tvmaze-search';
    expect(() => validateExclusions(tampered)).toThrow(/excluded door 96/);
  });

  it('回执缺件不翻牌,完整回执才翻delivered/chainClosed', () => {
    let run = createBatchRun();
    expect(() => applyBatchReceipt(run, 1, fullReceipt)).toThrow(/sendReady/);
    run = advanceBatch(advanceBatch(advanceBatch(run, 1), 1), 1);
    expect(() => applyBatchReceipt(run, 1, { ...fullReceipt, eventId: '' })).toThrow(/eventId/);
    expect(() => applyBatchReceipt(run, 1, { ...fullReceipt, sha256: 'xyz' })).toThrow(/sha256/);
    expect(() => applyBatchReceipt(run, 1, { ...fullReceipt, aladdinConfirmed: false })).toThrow(/Aladdin/);
    expect(() => applyBatchReceipt(run, 1, { ...fullReceipt, commanderAccepted: false })).toThrow(/commander/);
    expect(run.batches[0].delivered).toBe(false);
    const done = applyBatchReceipt(run, 1, fullReceipt);
    expect(done.batches[0].delivered).toBe(true);
    expect(done.batches[0].chainClosed).toBe(true);
    expect(done.totals.delivered).toBe(1);
    expect(done.delivered).toBe(false); // 全局恒false,逐批回执不冒充全闭环
  });
});
