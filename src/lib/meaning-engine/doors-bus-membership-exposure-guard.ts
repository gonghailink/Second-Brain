// 意义引擎总线会员驾驶舱露出守卫片 · 新功能(liudi-new-s6w75-1225)
//
// 承露出片 doors-bus-membership-cockpit-exposure 与验票片
// doors-bus-membership-gate(掌舵人2026-12-25 14:54
// 「线是总线接会员系统给用户使用的」):露出模型进驾驶舱 UI 渲染前,
// 再过一道独立守卫复核,不信上游自报,不在 UI 层另判权限。
// - 默认关 fail-closed:守卫 enabled 默认 false,关着判定照常出违规清单
//   但 passed 恒 false、放行断言直接抛,不真上线、不渲染假象。
// - 档位露出:free/none 档不得露任何门卡;entry/mid(selected)只许露
//   自选清单内门卡,清单外露卡即违规;high(all-wired)只许露已接门卡。
//   档位数值/价格不写死,price 恒 null,露出模型带价即违规。
// - 重复/pending 永不露:重复门 96/138/139/143/145/172 与 190 pending
//   (注册表 excludedSlots)以 id 或 doorNumber 任一命中露出即违规,
//   未接门、重复卡、计数对不上、缺供数却可调用同样拦下点名。
// - 露出区关(sectionEnabled=false)时卡片必须为空、动作全禁;
//   用户与用户 AI 同一开关同一露出,sameSwitchForUserAndAi 非 true 即违规。
// - 本片只守卫判定,不真上线、不真发出、不碰 D1、不改驾驶舱本体;
//   delivered=false accepted=false price=null chainClosed=false 真数未翻。
import type { CockpitExposure } from './doors-bus-membership-cockpit-exposure';
import {
  DEFAULT_TIER_DOOR_POLICY,
  type TierDoorPolicy,
} from './doors-bus-membership-gate';
import { DOORS_REGISTRY, type DoorRegistryEntry } from './doors-registry';
import { isWiredDoor } from './doors-send-queue';

export type ExposureGuardViolationKind =
  | 'guard-disabled'
  | 'empty-user'
  | 'section-off-with-cards'
  | 'tier-none-with-cards'
  | 'selected-outside-selection'
  | 'excluded-door-exposed'
  | 'unwired-door-exposed'
  | 'duplicate-card'
  | 'missing-supply-callable'
  | 'available-not-callable'
  | 'counts-mismatch'
  | 'same-switch-broken'
  | 'truth-flipped';

export interface ExposureGuardViolation {
  kind: ExposureGuardViolationKind;
  doorId: string | null;
  detail: string;
}

export interface ExposureGuardOptions {
  /** 默认 false fail-closed;关着 passed 恒 false。 */
  enabled?: boolean;
  policy?: TierDoorPolicy;
  entries?: DoorRegistryEntry[];
  excludedSlots?: DoorRegistryEntry[];
  /** selected 档自选清单(会员系统下发);selected 档未给清单恒拦露卡。 */
  selectedDoorIds?: string[];
}

export interface ExposureGuardVerdict {
  passed: boolean;
  enabled: boolean;
  userId: string;
  tier: CockpitExposure['tier'];
  sectionEnabled: boolean;
  exposedCount: number;
  callableCount: number;
  violations: ExposureGuardViolation[];
  route: 'gw_bus';
  controlPlane: 'membership-system';
  sameSwitchForUserAndAi: true;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/**
 * 露出模型渲染前守卫判定:逐卡复核档位/排除位/接线/动作/计数,
 * 违规逐件点名不合并垫数;任一违规或守卫关着 passed=false。
 * 空卡+露出区关是安全态(不露假象),守卫开着时可通过;
 * 空用户恒违规,防无主露出模型混进 UI。
 */
export function evaluateExposureGuard(
  exposure: CockpitExposure,
  opts: ExposureGuardOptions = {},
): ExposureGuardVerdict {
  const enabled = opts.enabled === true;
  const policy = opts.policy ?? DEFAULT_TIER_DOOR_POLICY;
  const entries = opts.entries ?? DOORS_REGISTRY.entries;
  const excluded = opts.excludedSlots ?? DOORS_REGISTRY.excludedSlots;
  const violations: ExposureGuardViolation[] = [];
  const add = (kind: ExposureGuardViolationKind, doorId: string | null, detail: string) =>
    violations.push({ kind, doorId, detail });

  if (!enabled) add('guard-disabled', null, 'exposure guard default off, render not released');
  if (!exposure.userId) add('empty-user', null, 'exposure has no userId');
  if (exposure.sameSwitchForUserAndAi !== true) {
    add('same-switch-broken', null, 'user and user-ai must share one switch');
  }
  if (
    exposure.delivered !== false ||
    exposure.accepted !== false ||
    exposure.price !== null ||
    exposure.chainClosed !== false
  ) {
    add('truth-flipped', null, 'delivered/accepted/price/chainClosed must stay false/false/null/false');
  }
  if (!exposure.sectionEnabled && exposure.cards.length > 0) {
    add('section-off-with-cards', null, `section off but ${exposure.cards.length} cards exposed`);
  }

  const access = exposure.tier ? policy[exposure.tier] : 'none';
  if (access === 'none' && exposure.cards.length > 0) {
    add('tier-none-with-cards', null, `tier ${exposure.tier ?? 'none'} must not expose door cards`);
  }
  const selected = new Set(opts.selectedDoorIds ?? []);

  const seen = new Set<string>();
  for (const card of exposure.cards) {
    if (seen.has(card.doorId)) add('duplicate-card', card.doorId, 'same door exposed twice');
    seen.add(card.doorId);

    const excludedHit = excluded.find(
      (s) => s.id === card.doorId || (card.doorNumber !== null && s.doorNumber === card.doorNumber),
    );
    if (excludedHit) {
      add(
        'excluded-door-exposed',
        card.doorId,
        `${excludedHit.duplicate ? 'duplicate' : 'pending'} slot ${excludedHit.doorNumber} must never expose`,
      );
      continue;
    }
    const entry = entries.find((e) => e.id === card.doorId);
    if (!entry || !isWiredDoor(entry)) {
      add('unwired-door-exposed', card.doorId, 'only wired overview doors may expose');
    }
    if (access === 'selected' && !selected.has(card.doorId)) {
      add('selected-outside-selection', card.doorId, 'selected tier exposes only selected doors');
    }
    if (card.state === 'missing-supply' && card.action === 'call-via-bus') {
      add('missing-supply-callable', card.doorId, 'missing supply must not be callable');
    }
    if (exposure.sectionEnabled && card.state === 'available' && card.action !== 'call-via-bus') {
      add('available-not-callable', card.doorId, 'available card in enabled section must be callable');
    }
    if (card.delivered !== false || card.chainClosed !== false) {
      add('truth-flipped', card.doorId, 'card delivered/chainClosed must stay false');
    }
  }

  const available = exposure.cards.filter((c) => c.state === 'available').length;
  const c = exposure.counts;
  if (
    c.availableCount !== available ||
    c.missingSupplyCount !== exposure.cards.length - available ||
    c.usableCount < exposure.cards.length ||
    c.lockedCount !== Math.max(0, c.wiredDoorCount - c.usableCount)
  ) {
    add('counts-mismatch', null, 'exposure counts do not reconcile with cards');
  }

  return {
    passed: enabled && violations.length === 0,
    enabled,
    userId: exposure.userId,
    tier: exposure.tier,
    sectionEnabled: exposure.sectionEnabled,
    exposedCount: exposure.cards.length,
    callableCount: exposure.cards.filter((x) => x.action === 'call-via-bus').length,
    violations,
    route: 'gw_bus',
    controlPlane: 'membership-system',
    sameSwitchForUserAndAi: true,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 放行断言:守卫不过直接抛并带违规种类,不渲染、不上线。 */
export function assertExposureGuardPassed(
  exposure: CockpitExposure,
  opts: ExposureGuardOptions = {},
): ExposureGuardVerdict {
  const v = evaluateExposureGuard(exposure, opts);
  if (!v.passed) {
    throw new Error(
      `cockpit exposure guard blocked ${exposure.userId || 'unknown'}: ` +
        v.violations.map((x) => (x.doorId ? `${x.kind}:${x.doorId}` : x.kind)).join(','),
    );
  }
  return v;
}
