import { describe, expect, it } from 'vitest';
import {
  assertDoorUsable,
  buildUserUsableDoors,
} from '../../../src/lib/meaning-engine/doors-bus-membership-consumer';
import type {
  MembershipTicket,
  UserDoorSwitch,
} from '../../../src/lib/meaning-engine/doors-bus-membership-gate';
import type { DoorRegistryEntry } from '../../../src/lib/meaning-engine/doors-registry';

const NOW = '2026-12-25T15:00:00+08:00';
const entries: DoorRegistryEntry[] = [
  { id: 'arxiv', trueChainFile: 'arxiv-true-chain.ts', wiredInOverview: true, inOverviewViaSendJudgeOnly: false, duplicate: false, pending: false, doorNumber: 1 },
  { id: 'pubchem', trueChainFile: null, wiredInOverview: false, inOverviewViaSendJudgeOnly: true, duplicate: false, pending: false, doorNumber: null },
  { id: 'unwired-door', trueChainFile: 'unwired-door-true-chain.ts', wiredInOverview: false, inOverviewViaSendJudgeOnly: false, duplicate: false, pending: false, doorNumber: 99 },
  { id: 'dup-door', trueChainFile: null, wiredInOverview: true, inOverviewViaSendJudgeOnly: false, duplicate: true, pending: false, doorNumber: 96 },
  { id: 'pending-door', trueChainFile: null, wiredInOverview: false, inOverviewViaSendJudgeOnly: false, duplicate: false, pending: true, doorNumber: 190 },
];
const on: UserDoorSwitch = { switchId: 'sw-1', userId: 'u-1', enabled: true };
const off: UserDoorSwitch = { switchId: 'sw-1', userId: 'u-1', enabled: false };
function ticket(tier: MembershipTicket['tier'], selected: string[] = []): MembershipTicket {
  return {
    ticketId: 't-1',
    userId: 'u-1',
    tier,
    switchId: 'sw-1',
    selectedDoorIds: selected,
    expiresAt: '2027-01-25T15:00:00+08:00',
  };
}

describe('doors-bus-membership-consumer', () => {
  it('默认关:开关关清单为空并列明原因', () => {
    const list = buildUserUsableDoors('user', off, ticket('high'), NOW, { entries });
    expect(list.usableCount).toBe(0);
    expect(list.blockedReasons).toContain('switch-default-off');
    expect(list.wiredDoorCount).toBe(2);
    expect(list.delivered).toBe(false);
    expect(list.accepted).toBe(false);
    expect(list.price).toBeNull();
  });

  it('票缺失/过期清单为空', () => {
    expect(buildUserUsableDoors('user', on, null, NOW, { entries }).blockedReasons).toContain('ticket-missing');
    const expired = { ...ticket('high'), expiresAt: '2026-12-25T14:00:00+08:00' };
    const list = buildUserUsableDoors('user', on, expired, NOW, { entries });
    expect(list.usableCount).toBe(0);
    expect(list.blockedReasons).toContain('ticket-expired');
  });

  it('免费档 none 清单为空;selected 只收自选已接门', () => {
    const free = buildUserUsableDoors('user', on, ticket('free'), NOW, { entries });
    expect(free.usableCount).toBe(0);
    expect(free.tierAccess).toBe('none');
    const entry = buildUserUsableDoors('user', on, ticket('entry', ['arxiv', 'unwired-door', 'dup-door']), NOW, { entries });
    expect(entry.usableDoors.map((d) => d.doorId)).toEqual(['arxiv']);
  });

  it('高级档收全部已接门,重复/pending/未接永不进清单', () => {
    const list = buildUserUsableDoors('user-ai', on, ticket('high'), NOW, { entries });
    expect(list.usableDoors.map((d) => d.doorId)).toEqual(['arxiv', 'pubchem']);
    expect(list.usableDoors[1].viaSendJudgeOnly).toBe(true);
    expect(list.blockedReasons).toEqual([]);
    expect(assertDoorUsable(list, 'arxiv').doorNumber).toBe(1);
    expect(() => assertDoorUsable(list, 'dup-door')).toThrow(/not usable/);
  });

  it('用户与用户 AI 同一开关清单一致', () => {
    const a = buildUserUsableDoors('user', on, ticket('mid', ['pubchem']), NOW, { entries });
    const b = buildUserUsableDoors('user-ai', on, ticket('mid', ['pubchem']), NOW, { entries });
    expect(b.usableDoors).toEqual(a.usableDoors);
    expect(b.sameSwitchForUserAndAi).toBe(true);
    expect(b.route).toBe('gw_bus');
    expect(b.controlPlane).toBe('membership-system');
  });
});
