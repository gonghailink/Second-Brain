// 数据源自动化获取升级提醒口径 · 新功能片(liudi-new-s5w162-1225)
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官 16:14 原文订正:不是新起
//  炉灶,是现役农场加引擎管线升级成总线触发、会员开关、偏差验收,增源只改队列)
//
// 本片只建升级提醒口径模型(纯函数判定),不真跑、不真发提醒、不碰 D1、不推仓:
// - 分工:偏差提醒片管「攒到什么程度报 warn/critical」;本片管「报了没人确认、
//   偏差还没销,随时间升级到谁手里」——一档维护席(两兄弟日常维护队列与解析器)、
//   二档指挥官(裁定偏差修法)、三档掌舵人停报包(只进汇总停报,不逐件敲掌舵人,
//   掌舵人只管方向与钱)。warn 最高升二档,永不直达掌舵人;只有 critical
//   久拖未销才进三档停报包。
// - 升级线全可配不写死:criticalFastTrackMinutes(严重偏差快速升二档)/
//   escalateToCommanderMinutes/escalateToHelmsmanMinutes/ackValidMinutes/
//   reminderIntervalMinutes 由调用方注入,默认值只是口径起点不冒充现役定版;
//   坏线序(快轨不小于二档线、二档线不小于三档线、非正)直接抛。
// - 确认冻结但会过期:带证据确认(ack)后升级冻结、不再催;确认超过
//   ackValidMinutes 偏差仍未销,确认失效、升级恢复,不拿一次确认永久压住。
//   无证据确认不采信直接抛;确认不销偏差,销账归偏差验收片。
// - 只升不降:已升到的档位不因级别回落或一时安静自动降档(previousTier 托底,
//   托底如实报 heldByMonotonic);只有带证据销账才归零 passed。
// - 防刷屏:同档重复催须隔 reminderIntervalMinutes,间隔内抑制如实报
//   suppressedByInterval;升档穿透间隔照常提醒,不因刚催过压住升级。
// - 空/无提醒不通过:level=none 且未销恒不算「没事」,passed 恒 false;
//   带证据销账且开关开才 passed。
// - 默认关 fail-closed(enabled 默认 false):关着只读判定照常出档位与收件人,
//   shouldEscalate 恒 false、升级断言直接抛,不自动发提醒或真跑。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false;
//   偏差三处(parser-compat/official-gate-registry/disconnected-pending)
//   未闭合,220/221/222 为指挥官报数未独立核验,不进升级冒充实测。

export type AutoAcquireEscalationLevel = 'none' | 'warn' | 'critical';

export type AutoAcquireEscalationTier = 0 | 1 | 2 | 3;

export type AutoAcquireEscalationRecipient =
  | 'maintainers'
  | 'commander'
  | 'helmsman-stop-report';

const TIER_RECIPIENTS: Record<AutoAcquireEscalationTier, AutoAcquireEscalationRecipient[]> = {
  0: [],
  1: ['maintainers'],
  2: ['maintainers', 'commander'],
  3: ['maintainers', 'commander', 'helmsman-stop-report'],
};

export interface AutoAcquireEscalationThresholds {
  /** critical 未确认达到此分钟数快速升二档(可配,默认 120,口径起点非定版)。 */
  criticalFastTrackMinutes?: number;
  /** 未确认达到此分钟数升二档指挥官(可配,默认 720=十二小时)。 */
  escalateToCommanderMinutes?: number;
  /** critical 未确认达到此分钟数进三档停报包(可配,默认 4320=三天)。 */
  escalateToHelmsmanMinutes?: number;
  /** 带证据确认的有效分钟数,过期未销恢复升级(可配,默认 1440=一天)。 */
  ackValidMinutes?: number;
  /** 同档重复催的最小间隔分钟数(可配,默认 360=六小时)。 */
  reminderIntervalMinutes?: number;
}

export interface AutoAcquireEscalationInput {
  observedAt: string;
  /** 观测证据指针必填,无证据不判定。 */
  evidenceRef: string;
  /** 提醒片产出的指纹原样回传,升级全程认同一指纹。 */
  fingerprint: string;
  level: AutoAcquireEscalationLevel;
  /** 首次提醒时刻;level=none 时可为 null。 */
  firstAlertedAt: string | null;
  /** 最近一次提醒/催促时刻;从未催过为 null。 */
  lastAlertedAt?: string | null;
  /** 已提醒次数;open 且 level 非 none 时须 >=1。 */
  alertCount?: number;
  /** 已升到的档位,只升不降托底;默认 0。 */
  previousTier?: AutoAcquireEscalationTier;
  /** 确认须带证据与时刻;无证据确认不采信直接抛。 */
  ack?: { ackedAt: string; ackEvidenceRef: string } | null;
  /** 带证据销账才归零;销账证据必填。 */
  resolution?: { resolvedAt: string; resolutionEvidenceRef: string } | null;
  thresholds?: AutoAcquireEscalationThresholds;
  /** 默认关 fail-closed;关着时 shouldEscalate 恒 false。 */
  enabled?: boolean;
}

export interface AutoAcquireEscalation {
  observedAt: string;
  enabled: boolean;
  fingerprint: string;
  level: AutoAcquireEscalationLevel;
  /** 当前档位 0-3;销账归零,warn 封顶二档。 */
  tier: AutoAcquireEscalationTier;
  recipients: AutoAcquireEscalationRecipient[];
  /** 自首次提醒起未确认分钟数;无首次提醒为 null 不垫数。 */
  unackedAgeMinutes: number | null;
  /** 本轮是否新升档(档位高于 previousTier)。 */
  escalatedThisRound: boolean;
  /** 档位由只升不降托底维持(本轮计算档低于已升档)。 */
  heldByMonotonic: boolean;
  /** 带证据确认在有效期内,升级冻结。 */
  ackActive: boolean;
  /** 确认已过期且偏差未销,升级恢复。 */
  ackExpired: boolean;
  /** 同档重复催在间隔内被抑制(升档不抑制)。 */
  suppressedByInterval: boolean;
  /** 触发/挡因逐项点名,不合并掩盖。 */
  reasons: string[];
  /** 开关开、未销、未冻结、未被间隔抑制才 true;本片只判定不真发。 */
  shouldEscalate: boolean;
  /** 带证据销账且开关开才 true;无提醒未销恒 false。 */
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const AUTO_ACQUIRE_ESCALATION_SNAPSHOT = {
  tiers: {
    1: 'maintainers',
    2: 'commander',
    3: 'helmsman-stop-report-only-critical',
  },
  warnCapTier: 2,
  ackRule: 'evidence-required-ack-freezes-escalation-until-validity-expires',
  monotonicRule: 'tier-never-downgrades-only-evidence-resolution-resets',
  defaultThresholdsAreStartingPointNotFinal: true,
  defaultEnabled: false,
  openDeviations: [
    'parser-compat',
    'official-gate-registry',
    'disconnected-pending',
  ],
  commanderReported220to222IndependentlyVerified: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

function parseTime(value: string, label: string): number {
  const ms = Date.parse(value);
  if (!value || Number.isNaN(ms)) {
    throw new Error(`auto-acquire-escalation-bad-time:${label}`);
  }
  return ms;
}

function resolveThresholds(t: AutoAcquireEscalationThresholds = {}) {
  const resolved = {
    criticalFastTrackMinutes: t.criticalFastTrackMinutes ?? 120,
    escalateToCommanderMinutes: t.escalateToCommanderMinutes ?? 720,
    escalateToHelmsmanMinutes: t.escalateToHelmsmanMinutes ?? 4320,
    ackValidMinutes: t.ackValidMinutes ?? 1440,
    reminderIntervalMinutes: t.reminderIntervalMinutes ?? 360,
  };
  for (const [name, value] of Object.entries(resolved)) {
    if (!Number.isFinite(value) || value <= 0) {
      throw new Error(`auto-acquire-escalation-bad-threshold:${name}`);
    }
  }
  if (resolved.criticalFastTrackMinutes >= resolved.escalateToCommanderMinutes) {
    throw new Error('auto-acquire-escalation-bad-threshold:fast-track-must-be-below-commander-line');
  }
  if (resolved.escalateToCommanderMinutes >= resolved.escalateToHelmsmanMinutes) {
    throw new Error('auto-acquire-escalation-bad-threshold:commander-line-must-be-below-helmsman-line');
  }
  return resolved;
}

export function evaluateAutoAcquireEscalation(
  input: AutoAcquireEscalationInput,
): AutoAcquireEscalation {
  if (!input.evidenceRef) {
    throw new Error('auto-acquire-escalation-evidence-required');
  }
  if (!input.fingerprint) {
    throw new Error('auto-acquire-escalation-fingerprint-required');
  }
  if (!['none', 'warn', 'critical'].includes(input.level)) {
    throw new Error(`auto-acquire-escalation-unknown-level:${input.level}`);
  }
  const observedMs = parseTime(input.observedAt, 'observedAt');
  const thresholds = resolveThresholds(input.thresholds);
  const previousTier = input.previousTier ?? 0;
  if (![0, 1, 2, 3].includes(previousTier)) {
    throw new Error(`auto-acquire-escalation-bad-previous-tier:${previousTier}`);
  }
  const enabled = input.enabled ?? false;
  const reasons: string[] = [];

  // 销账:带证据才归零,无证据销账不采信。
  if (input.resolution) {
    if (!input.resolution.resolutionEvidenceRef) {
      throw new Error('auto-acquire-escalation-resolution-evidence-required');
    }
    const resolvedMs = parseTime(input.resolution.resolvedAt, 'resolution.resolvedAt');
    if (resolvedMs > observedMs) {
      throw new Error('auto-acquire-escalation-resolved-after-observed');
    }
    return {
      observedAt: input.observedAt,
      enabled,
      fingerprint: input.fingerprint,
      level: input.level,
      tier: 0,
      recipients: [],
      unackedAgeMinutes: null,
      escalatedThisRound: false,
      heldByMonotonic: false,
      ackActive: false,
      ackExpired: false,
      suppressedByInterval: false,
      reasons: ['resolved-with-evidence'],
      shouldEscalate: false,
      passed: enabled,
      delivered: false,
      accepted: false,
      price: null,
      chainClosed: false,
    };
  }

  if (input.level === 'none') {
    // 无提醒且未销:不算没事,不通过,也不凭空升级。
    return {
      observedAt: input.observedAt,
      enabled,
      fingerprint: input.fingerprint,
      level: input.level,
      tier: 0,
      recipients: [],
      unackedAgeMinutes: null,
      escalatedThisRound: false,
      heldByMonotonic: false,
      ackActive: false,
      ackExpired: false,
      suppressedByInterval: false,
      reasons: ['level-none-unresolved'],
      shouldEscalate: false,
      passed: false,
      delivered: false,
      accepted: false,
      price: null,
      chainClosed: false,
    };
  }

  if (!input.firstAlertedAt) {
    throw new Error('auto-acquire-escalation-first-alert-required');
  }
  const firstMs = parseTime(input.firstAlertedAt, 'firstAlertedAt');
  if (firstMs > observedMs) {
    throw new Error('auto-acquire-escalation-first-alert-after-observed');
  }
  const alertCount = input.alertCount ?? 1;
  if (!Number.isInteger(alertCount) || alertCount < 1) {
    throw new Error('auto-acquire-escalation-bad-alert-count');
  }
  let lastMs: number | null = null;
  if (input.lastAlertedAt) {
    lastMs = parseTime(input.lastAlertedAt, 'lastAlertedAt');
    if (lastMs < firstMs || lastMs > observedMs) {
      throw new Error('auto-acquire-escalation-bad-last-alert-time');
    }
  }

  const unackedAgeMinutes = Math.floor((observedMs - firstMs) / 60000);

  // 确认:无证据不采信;有效期内冻结,过期未销恢复升级。
  let ackActive = false;
  let ackExpired = false;
  if (input.ack) {
    if (!input.ack.ackEvidenceRef) {
      throw new Error('auto-acquire-escalation-ack-evidence-required');
    }
    const ackMs = parseTime(input.ack.ackedAt, 'ack.ackedAt');
    if (ackMs < firstMs || ackMs > observedMs) {
      throw new Error('auto-acquire-escalation-bad-ack-time');
    }
    if (observedMs - ackMs < thresholds.ackValidMinutes * 60000) {
      ackActive = true;
      reasons.push('ack-active-escalation-frozen');
    } else {
      ackExpired = true;
      reasons.push('ack-expired-escalation-resumes');
    }
  }

  // 计算档:warn 封顶二档,critical 久拖才进三档停报包。
  let computedTier: AutoAcquireEscalationTier = 1;
  reasons.push(`tier1-maintainers:${input.level}`);
  if (
    unackedAgeMinutes >= thresholds.escalateToCommanderMinutes ||
    (input.level === 'critical' && unackedAgeMinutes >= thresholds.criticalFastTrackMinutes)
  ) {
    computedTier = 2;
    reasons.push(
      input.level === 'critical' && unackedAgeMinutes < thresholds.escalateToCommanderMinutes
        ? `tier2-commander-fast-track:${unackedAgeMinutes}m`
        : `tier2-commander:${unackedAgeMinutes}m`,
    );
  }
  if (input.level === 'critical' && unackedAgeMinutes >= thresholds.escalateToHelmsmanMinutes) {
    computedTier = 3;
    reasons.push(`tier3-helmsman-stop-report:${unackedAgeMinutes}m`);
  }
  if (input.level === 'warn' && unackedAgeMinutes >= thresholds.escalateToHelmsmanMinutes) {
    reasons.push('warn-capped-at-tier2-never-helmsman');
  }

  // 只升不降:已升档托底,托底如实点名。
  const tier = (Math.max(computedTier, previousTier) as AutoAcquireEscalationTier);
  const heldByMonotonic = tier > computedTier;
  if (heldByMonotonic) {
    reasons.push(`held-by-monotonic:previous-tier-${previousTier}`);
  }
  const escalatedThisRound = tier > previousTier;

  // 防刷屏:同档重复催须隔间隔,升档穿透。
  let suppressedByInterval = false;
  if (
    !escalatedThisRound &&
    !ackActive &&
    lastMs !== null &&
    observedMs - lastMs < thresholds.reminderIntervalMinutes * 60000
  ) {
    suppressedByInterval = true;
    reasons.push('suppressed-by-reminder-interval');
  }

  return {
    observedAt: input.observedAt,
    enabled,
    fingerprint: input.fingerprint,
    level: input.level,
    tier,
    recipients: TIER_RECIPIENTS[tier],
    unackedAgeMinutes,
    escalatedThisRound,
    heldByMonotonic,
    ackActive,
    ackExpired,
    suppressedByInterval,
    reasons,
    shouldEscalate: enabled && !ackActive && !suppressedByInterval,
    passed: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 升级断言:开关关、确认冻结或间隔抑制,一律抛并点名;只判定不真发。 */
export function assertAutoAcquireEscalationShouldFire(
  escalation: AutoAcquireEscalation,
): void {
  if (!escalation.enabled) {
    throw new Error('auto-acquire-escalation-disabled');
  }
  if (escalation.tier === 0) {
    throw new Error('auto-acquire-escalation-tier-zero');
  }
  if (escalation.ackActive) {
    throw new Error(`auto-acquire-escalation-ack-active:${escalation.fingerprint}`);
  }
  if (escalation.suppressedByInterval) {
    throw new Error(`auto-acquire-escalation-suppressed-by-interval:${escalation.fingerprint}`);
  }
}
