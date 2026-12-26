// 数据源自动化获取偏差提醒口径 · 新功能片(liudi-new-s5w161-1225)
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官 16:14 原文订正:不是新起
//  炉灶,是现役农场加引擎管线升级成总线触发、会员开关、偏差验收,增源只改队列)
//
// 本片只建偏差提醒口径模型(纯函数判定),不真跑、不真发提醒、不碰 D1、不推仓:
// - 分工:偏差看板片管分类计数/最老未销/闭合率,闹钟例程片管到期响铃与超时
//   升偏差;本片管「未销偏差攒到什么程度该提醒谁」——按未销年龄与未销总数
//   两条线分 warn/critical 两级,逐件点名触发原因,不拿总数掩盖老偏差,
//   也不拿一件老偏差掩盖总数堆积。
// - 阈值全可配不写死:warnAgeMinutes/criticalAgeMinutes/openCountWarn/
//   openCountCritical/cooldownMinutes 由调用方注入,默认值只是口径起点
//   不冒充现役定版数值;坏阈值(warn>=critical、非正、非整数计数)直接抛。
// - 防刷屏:同一提醒指纹(级别+触发件集合)在冷却窗内不重复提醒,抑制如实
//   报 suppressedByCooldown;级别升级(warn->critical)穿透冷却照常提醒,
//   不因刚提醒过就压住更严重的;指纹变了(新件加入)不算同指纹。
// - 确认不销偏差:ack 须带证据引用,确认只压住同一指纹的重复提醒,
//   偏差本身仍未销、仍进计数,销账归偏差验收片;无证据确认直接抛。
// - 空不通过:零登记恒不算「无偏差可放心」,level=none 但 passed 恒 false,
//   空只说明没登记;有登记且未销清零才 passed。
// - 默认关 fail-closed(enabled 默认 false):关着只读判定照常出级别与原因,
//   shouldAlert 恒 false、提醒断言直接抛,不因偏差超阈自动发提醒或真跑。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false;
//   偏差三处(parser-compat/official-gate-registry/disconnected-pending)
//   未闭合,220/221/222 为指挥官报数未独立核验,不进提醒冒充实测。

export type AutoAcquireAlertKind =
  | 'parser-compat'
  | 'official-gate-registry'
  | 'disconnected-pending';

export const AUTO_ACQUIRE_ALERT_KINDS: readonly AutoAcquireAlertKind[] = [
  'parser-compat',
  'official-gate-registry',
  'disconnected-pending',
] as const;

export type AutoAcquireAlertLevel = 'none' | 'warn' | 'critical';

const LEVEL_RANK: Record<AutoAcquireAlertLevel, number> = {
  none: 0,
  warn: 1,
  critical: 2,
};

export interface AutoAcquireAlertEntry {
  deviationId: string;
  kind: AutoAcquireAlertKind;
  sourceId: string;
  registeredAt: string;
  /** null 表示未销;已销件不进提醒计数。 */
  resolvedAt: string | null;
}

export interface AutoAcquireAlertThresholds {
  /** 未销年龄达到此分钟数触发 warn(可配,默认 1440=一天,口径起点非定版)。 */
  warnAgeMinutes?: number;
  /** 未销年龄达到此分钟数触发 critical(可配,默认 4320=三天)。 */
  criticalAgeMinutes?: number;
  /** 未销总数达到此数触发 warn(可配,默认 3)。 */
  openCountWarn?: number;
  /** 未销总数达到此数触发 critical(可配,默认 10)。 */
  openCountCritical?: number;
  /** 同指纹重复提醒冷却分钟数(可配,默认 360=六小时)。 */
  cooldownMinutes?: number;
}

export interface AutoAcquireAlertPrevious {
  /** 上一次提醒的指纹(本片产出原样回传)。 */
  fingerprint: string;
  level: AutoAcquireAlertLevel;
  alertedAt: string;
  /** 确认须带证据;无证据的确认不采信、不压提醒。 */
  ackEvidenceRef?: string | null;
}

export interface AutoAcquireAlertInput {
  observedAt: string;
  /** 观测证据指针必填,无证据不判定。 */
  evidenceRef: string;
  entries: AutoAcquireAlertEntry[];
  thresholds?: AutoAcquireAlertThresholds;
  previous?: AutoAcquireAlertPrevious | null;
  /** 默认关 fail-closed;关着时 shouldAlert 恒 false。 */
  enabled?: boolean;
}

export interface AutoAcquireAlertTrigger {
  deviationId: string;
  kind: AutoAcquireAlertKind;
  sourceId: string;
  ageMinutes: number;
  level: 'warn' | 'critical';
}

export interface AutoAcquireAlert {
  observedAt: string;
  enabled: boolean;
  level: AutoAcquireAlertLevel;
  total: number;
  open: number;
  /** 逐件点名年龄触发件(按年龄降序,同龄按 id 定序)。 */
  ageTriggers: AutoAcquireAlertTrigger[];
  /** 未销总数触发级别;未触发为 none。 */
  countLevel: AutoAcquireAlertLevel;
  /** 触发原因逐项点名,不合并掩盖。 */
  reasons: string[];
  /** 级别+触发件集合指纹;level=none 时为 'none'。 */
  fingerprint: string;
  /** 同指纹在冷却窗内被抑制(级别升级不抑制)。 */
  suppressedByCooldown: boolean;
  /** 同指纹已被带证据确认压住。 */
  suppressedByAck: boolean;
  /** 开关开、级别非 none、未被抑制才 true;本片只判定不真发。 */
  shouldAlert: boolean;
  /** 有登记、未销清零、开关开才 true;空登记恒 false。 */
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const AUTO_ACQUIRE_ALERT_SNAPSHOT = {
  kinds: AUTO_ACQUIRE_ALERT_KINDS,
  defaultThresholdsAreStartingPointNotFinal: true,
  cooldownRule: 'same-fingerprint-suppressed-level-escalation-breaks-through',
  ackRule: 'evidence-required-ack-suppresses-repeat-never-resolves-deviation',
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
    throw new Error(`auto-acquire-alert-bad-time:${label}`);
  }
  return ms;
}

function resolveThresholds(t: AutoAcquireAlertThresholds = {}) {
  const resolved = {
    warnAgeMinutes: t.warnAgeMinutes ?? 1440,
    criticalAgeMinutes: t.criticalAgeMinutes ?? 4320,
    openCountWarn: t.openCountWarn ?? 3,
    openCountCritical: t.openCountCritical ?? 10,
    cooldownMinutes: t.cooldownMinutes ?? 360,
  };
  for (const [name, value] of Object.entries(resolved)) {
    if (!Number.isFinite(value) || value <= 0) {
      throw new Error(`auto-acquire-alert-bad-threshold:${name}`);
    }
  }
  if (!Number.isInteger(resolved.openCountWarn) || !Number.isInteger(resolved.openCountCritical)) {
    throw new Error('auto-acquire-alert-bad-threshold:open-count-must-be-integer');
  }
  if (resolved.warnAgeMinutes >= resolved.criticalAgeMinutes) {
    throw new Error('auto-acquire-alert-bad-threshold:warn-age-must-be-below-critical-age');
  }
  if (resolved.openCountWarn >= resolved.openCountCritical) {
    throw new Error('auto-acquire-alert-bad-threshold:count-warn-must-be-below-count-critical');
  }
  return resolved;
}

export function evaluateAutoAcquireAlert(input: AutoAcquireAlertInput): AutoAcquireAlert {
  if (!input.evidenceRef) {
    throw new Error('auto-acquire-alert-evidence-required');
  }
  const observedMs = parseTime(input.observedAt, 'observedAt');
  const thresholds = resolveThresholds(input.thresholds);
  const seen = new Set<string>();
  for (const entry of input.entries) {
    if (!entry.deviationId || !entry.sourceId) {
      throw new Error('auto-acquire-alert-incomplete');
    }
    if (!AUTO_ACQUIRE_ALERT_KINDS.includes(entry.kind)) {
      throw new Error(`auto-acquire-alert-unknown-kind:${entry.kind}`);
    }
    if (seen.has(entry.deviationId)) {
      throw new Error(`auto-acquire-alert-duplicate:${entry.deviationId}`);
    }
    seen.add(entry.deviationId);
    const registeredMs = parseTime(entry.registeredAt, entry.deviationId);
    if (registeredMs > observedMs) {
      throw new Error(`auto-acquire-alert-registered-after-observed:${entry.deviationId}`);
    }
    if (entry.resolvedAt !== null) {
      const resolvedMs = parseTime(entry.resolvedAt, entry.deviationId);
      if (resolvedMs < registeredMs) {
        throw new Error(`auto-acquire-alert-resolved-before-registered:${entry.deviationId}`);
      }
      if (resolvedMs > observedMs) {
        throw new Error(`auto-acquire-alert-resolved-after-observed:${entry.deviationId}`);
      }
    }
  }

  const openEntries = input.entries.filter((e) => e.resolvedAt === null);
  const ageTriggers: AutoAcquireAlertTrigger[] = [];
  for (const entry of openEntries) {
    const ageMinutes = Math.floor((observedMs - Date.parse(entry.registeredAt)) / 60000);
    if (ageMinutes >= thresholds.criticalAgeMinutes) {
      ageTriggers.push({ deviationId: entry.deviationId, kind: entry.kind, sourceId: entry.sourceId, ageMinutes, level: 'critical' });
    } else if (ageMinutes >= thresholds.warnAgeMinutes) {
      ageTriggers.push({ deviationId: entry.deviationId, kind: entry.kind, sourceId: entry.sourceId, ageMinutes, level: 'warn' });
    }
  }
  ageTriggers.sort((a, b) => b.ageMinutes - a.ageMinutes || a.deviationId.localeCompare(b.deviationId));

  const open = openEntries.length;
  const countLevel: AutoAcquireAlertLevel =
    open >= thresholds.openCountCritical ? 'critical' : open >= thresholds.openCountWarn ? 'warn' : 'none';
  const ageLevel: AutoAcquireAlertLevel = ageTriggers.some((t) => t.level === 'critical')
    ? 'critical'
    : ageTriggers.length > 0
      ? 'warn'
      : 'none';
  const level: AutoAcquireAlertLevel =
    LEVEL_RANK[ageLevel] >= LEVEL_RANK[countLevel] ? ageLevel : countLevel;

  const reasons: string[] = ageTriggers.map(
    (t) => `age-${t.level}:${t.deviationId}:${t.kind}:${t.ageMinutes}m`,
  );
  if (countLevel !== 'none') {
    reasons.push(`open-count-${countLevel}:${open}`);
  }

  const fingerprint =
    level === 'none'
      ? 'none'
      : `${level}|${ageTriggers.map((t) => t.deviationId).sort().join(',')}|count:${countLevel === 'none' ? 0 : open}`;

  let suppressedByCooldown = false;
  let suppressedByAck = false;
  const previous = input.previous ?? null;
  if (previous && level !== 'none' && previous.fingerprint === fingerprint) {
    const alertedMs = parseTime(previous.alertedAt, 'previous.alertedAt');
    if (alertedMs > observedMs) {
      throw new Error('auto-acquire-alert-previous-after-observed');
    }
    if (previous.ackEvidenceRef) {
      suppressedByAck = true;
    } else if (
      LEVEL_RANK[level] <= LEVEL_RANK[previous.level] &&
      observedMs - alertedMs < thresholds.cooldownMinutes * 60000
    ) {
      suppressedByCooldown = true;
    }
  } else if (previous) {
    parseTime(previous.alertedAt, 'previous.alertedAt');
  }

  const enabled = input.enabled ?? false;
  return {
    observedAt: input.observedAt,
    enabled,
    level,
    total: input.entries.length,
    open,
    ageTriggers,
    countLevel,
    reasons,
    fingerprint,
    suppressedByCooldown,
    suppressedByAck,
    shouldAlert: enabled && level !== 'none' && !suppressedByCooldown && !suppressedByAck,
    passed: enabled && input.entries.length > 0 && open === 0,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 提醒断言:开关关、级别 none 或被抑制,一律抛并点名;只判定不真发。 */
export function assertAutoAcquireAlertShouldFire(alert: AutoAcquireAlert): void {
  if (!alert.enabled) {
    throw new Error('auto-acquire-alert-disabled');
  }
  if (alert.level === 'none') {
    throw new Error('auto-acquire-alert-level-none');
  }
  if (alert.suppressedByAck) {
    throw new Error(`auto-acquire-alert-suppressed-by-ack:${alert.fingerprint}`);
  }
  if (alert.suppressedByCooldown) {
    throw new Error(`auto-acquire-alert-suppressed-by-cooldown:${alert.fingerprint}`);
  }
}
