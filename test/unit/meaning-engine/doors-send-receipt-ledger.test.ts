import { describe, expect, it } from 'vitest';
import { DOORS_REGISTRY } from '../../../src/lib/meaning-engine/doors-registry';
import {
  applySendReceipt,
  createSendReceiptLedger,
  reconcileSendReceipts,
  DOORS_SEND_RECEIPT_LEDGER,
  RECEIPT_LEDGER_SNAPSHOT,
  type GwSendReceipt,
} from '../../../src/lib/meaning-engine/doors-send-receipt-ledger';

const SHA_A = 'a'.repeat(64);
const SHA_B = 'b'.repeat(64);

function ledgerAB() {
  return createSendReceiptLedger([
    { doorId: 'door-a', expectedSha256: SHA_A },
    { doorId: 'door-b', expectedSha256: SHA_B },
  ]);
}

const receiptA: GwSendReceipt = {
  doorId: 'door-a',
  eventId: 'evt-a-1',
  sha256: SHA_A,
  aladdinConfirmed: false,
  commanderAccepted: false,
};

describe('doors-send-receipt-ledger gw回执对账', () => {
  it('默认账本照注册表登记全门,期望sha未登记,delivered/chainClosed恒0', () => {
    const ledger = DOORS_SEND_RECEIPT_LEDGER;
    expect(ledger.totals.doors).toBe(DOORS_REGISTRY.entries.length);
    expect(ledger.totals.awaitingReceipt).toBe(DOORS_REGISTRY.entries.length);
    expect(ledger.totals.delivered).toBe(0);
    expect(ledger.totals.chainClosed).toBe(0);
    expect(ledger.excludedDoorNumbers).toEqual([96, 138, 139, 143, 145, 172, 190]);
    expect(ledger.delivered).toBe(false);
    expect(ledger.chainClosed).toBe(false);
    expect(ledger.accepted).toBe(false);
    expect(ledger.price).toBeNull();
    // 无期望 sha 的门收到回执无法对账,不翻牌
    const first = ledger.entries[0];
    expect(() =>
      applySendReceipt(ledger, {
        doorId: first.doorId,
        eventId: 'evt-x',
        sha256: SHA_A,
        aladdinConfirmed: true,
        commanderAccepted: true,
      }),
    ).toThrow(/no expected sha256/);
  });

  it('刷新快照对实盘:总览208门=208+0注册表208待追平0,账本208全awaiting,真数未翻', () => {
    const snap = RECEIPT_LEDGER_SNAPSHOT;
    expect(snap.overviewDoors).toBe(208);
    expect(snap.overviewWiredTrueChain).toBe(208);
    expect(snap.overviewUnwiredTrueChain).toBe(0);
    expect(snap.overviewWiredTrueChain + snap.viaSendJudgeOnly).toBe(snap.overviewDoors);
    expect(snap.wiredTrueChain + snap.viaSendJudgeOnly).toBe(snap.registryDoors);
    expect(snap.overviewDoors - snap.registryDoors).toBe(snap.pendingRegistryDoors);
    expect(snap.registryDoors).toBe(DOORS_REGISTRY.totals.overviewDoorList);
    expect(snap.wiredTrueChain).toBe(DOORS_REGISTRY.totals.wiredInOverview);
    expect(snap.viaSendJudgeOnly).toBe(DOORS_REGISTRY.totals.inOverviewViaSendJudgeOnly);
    expect(snap.trueChainFiles).toBe(DOORS_REGISTRY.totals.trueChainFiles);
    expect(snap.unwiredTrueChain).toBe(DOORS_REGISTRY.totals.unwiredTrueChain);
    expect(snap.ledgerDoors).toBe(DOORS_SEND_RECEIPT_LEDGER.totals.doors);
    expect(snap.awaitingReceipt).toBe(DOORS_SEND_RECEIPT_LEDGER.totals.awaitingReceipt);
    expect(snap.excludedSlots).toBe(DOORS_SEND_RECEIPT_LEDGER.totals.excludedSlots);
    expect(snap.delivered).toBe(0);
    expect(snap.chainClosed).toBe(0);
    expect(snap.accepted).toBe(false);
    expect(snap.price).toBeNull();
    // 期望 sha 全未登记,不冒充已发出
    expect(DOORS_SEND_RECEIPT_LEDGER.entries.every((e) => e.expectedSha256 === null)).toBe(true);
    expect(DOORS_SEND_RECEIPT_LEDGER.entries.every((e) => !e.delivered && !e.chainClosed)).toBe(true);
  });

  it('event+sha对上翻delivered,阿拉丁/指挥官缺一不翻chainClosed', () => {
    const matched = applySendReceipt(ledgerAB(), receiptA);
    expect(matched.entries[0].delivered).toBe(true);
    expect(matched.entries[0].chainClosed).toBe(false);
    expect(matched.entries[0].status).toBe('receipt-matched');
    expect(matched.totals.delivered).toBe(1);
    expect(matched.totals.chainClosed).toBe(0);
    expect(matched.delivered).toBe(false); // 全局恒false,逐门翻牌不冒充全闭环

    const onlyAladdin = applySendReceipt(matched, { ...receiptA, aladdinConfirmed: true });
    expect(onlyAladdin.entries[0].chainClosed).toBe(false);
    const onlyCommander = applySendReceipt(matched, { ...receiptA, commanderAccepted: true });
    expect(onlyCommander.entries[0].chainClosed).toBe(false);

    const closed = applySendReceipt(onlyAladdin, {
      ...receiptA,
      aladdinConfirmed: true,
      commanderAccepted: true,
    });
    expect(closed.entries[0].chainClosed).toBe(true);
    expect(closed.entries[0].status).toBe('chain-closed');
    expect(closed.totals.chainClosed).toBe(1);
    expect(closed.chainClosed).toBe(false);
  });

  it('sha不对/未知门/eventId空或格式错直接抛,不翻牌', () => {
    const ledger = ledgerAB();
    expect(() => applySendReceipt(ledger, { ...receiptA, sha256: SHA_B })).toThrow(/mismatch/);
    expect(() => applySendReceipt(ledger, { ...receiptA, doorId: 'door-z' })).toThrow(/unknown door/);
    expect(() => applySendReceipt(ledger, { ...receiptA, eventId: '' })).toThrow(/eventId/);
    expect(() => applySendReceipt(ledger, { ...receiptA, sha256: 'xyz' })).toThrow(/64 hex/);
    expect(ledger.totals.delivered).toBe(0);
  });

  it('幂等:同一回执重复入账原样返回不双计;eventId冲突/确认回退抛', () => {
    const once = applySendReceipt(ledgerAB(), receiptA);
    const twice = applySendReceipt(once, { ...receiptA });
    expect(twice).toBe(once);
    expect(twice.totals.delivered).toBe(1);
    // 同 eventId 绑到别的门
    expect(() =>
      applySendReceipt(once, {
        doorId: 'door-b',
        eventId: 'evt-a-1',
        sha256: SHA_B,
        aladdinConfirmed: false,
        commanderAccepted: false,
      }),
    ).toThrow(/already bound/);
    // 同门换 eventId
    expect(() => applySendReceipt(once, { ...receiptA, eventId: 'evt-a-2' })).toThrow(/conflict/);
    // 确认位回退
    const confirmed = applySendReceipt(once, { ...receiptA, aladdinConfirmed: true });
    expect(() => applySendReceipt(confirmed, receiptA)).toThrow(/regression/);
  });

  it('批量对账:重复计duplicates,对不上计mismatches留原因,其余照常入账', () => {
    const summary = reconcileSendReceipts(ledgerAB(), [
      receiptA,
      { ...receiptA },
      { doorId: 'door-b', eventId: 'evt-b-1', sha256: SHA_A, aladdinConfirmed: true, commanderAccepted: true },
      { doorId: 'door-b', eventId: 'evt-b-1', sha256: SHA_B, aladdinConfirmed: true, commanderAccepted: true },
    ]);
    expect(summary.applied).toBe(2);
    expect(summary.duplicates).toBe(1);
    expect(summary.mismatches).toHaveLength(1);
    expect(summary.mismatches[0].doorId).toBe('door-b');
    expect(summary.mismatches[0].reason).toMatch(/mismatch/);
    expect(summary.ledger.totals.delivered).toBe(2);
    expect(summary.ledger.totals.chainClosed).toBe(1); // 仅 door-b 两确认齐
    expect(summary.ledger.delivered).toBe(false);
    expect(summary.ledger.accepted).toBe(false);
    expect(summary.ledger.price).toBeNull();
  });

  it('建账校验:期望重复/排除门入账/期望sha格式错抛', () => {
    expect(() =>
      createSendReceiptLedger([
        { doorId: 'door-a', expectedSha256: SHA_A },
        { doorId: 'door-a', expectedSha256: SHA_B },
      ]),
    ).toThrow(/duplicate expectation/);
    const excludedId = DOORS_REGISTRY.excludedSlots[0].id;
    expect(() => createSendReceiptLedger([{ doorId: excludedId, expectedSha256: SHA_A }])).toThrow(
      /excluded door/,
    );
    expect(() => createSendReceiptLedger([{ doorId: 'door-a', expectedSha256: 'nope' }])).toThrow(
      /64 hex/,
    );
  });
});
