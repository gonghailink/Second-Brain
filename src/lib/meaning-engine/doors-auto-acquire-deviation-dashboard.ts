// 数据源自动化获取偏差看板口径 · 自动化获取升级第二十九片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官 16:14 原文订正:不是新起
//  炉灶,是现役农场加引擎管线升级成总线触发、会员开关、偏差验收,增源只改队列
//  · liudi-auto-s1w46-1225)
//
// 本片只建偏差看板口径模型(纯函数判定),不真跑、不碰 D1、不推仓:
// - 三处偏差分类计数:parser-compat(解析器兼容)/ official-gate-registry
//   (官方门登记)/ disconnected-pending(断连待补),逐类报 total/open/resolved,
//   未知类别直接抛,不并入其它类垫数。
// - 最老偏差:未销偏差里登记最早的一件点名(id/类/源/登记时刻/年龄分钟),
//   并逐类给出该类最老未销;无未销时为 null,不拿已销件冒充最老未销。
// - 闭合率:resolved/total,总闭合率与逐类闭合率同报;分母为零时恒 null,
//   不报 100% 冒充全闭合。看板判定:有登记且未销清零才过,空看板不通过
//   ——空只说明没登记,不说明偏差已清零。
// - 数据校验:重复 id、坏时刻、登记晚于观测、销账早于登记/晚于观测
//   一律直接抛,不垫判定;观测证据指针必填,无证据不判定。
// - 默认关 fail-closed(enabled 默认 false):关着时只读看板照常出数,
//   passed 恒 false、通过断言直接抛,不因看板全绿自动开闸真跑。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false;
//   220/221/222 为指挥官报数,明标未独立核验,不进看板冒充实测。

export type AutoAcquireDeviationDashboardKind =
  | 'parser-compat'
  | 'official-gate-registry'
  | 'disconnected-pending';

export const AUTO_ACQUIRE_DEVIATION_DASHBOARD_KINDS: readonly AutoAcquireDeviationDashboardKind[] =
  ['parser-compat', 'official-gate-registry', 'disconnected-pending'] as const;

export interface AutoAcquireDeviationDashboardEntry {
  deviationId: string;
  kind: AutoAcquireDeviationDashboardKind;
  sourceId: string;
  registeredAt: string;
  /** null 表示未销;非 null 表示已销时刻(销账证据归台账片管,本片只看时刻)。 */
  resolvedAt: string | null;
}

export interface AutoAcquireDeviationDashboardInput {
  observedAt: string;
  /** 观测证据指针必填,无证据不判定。 */
  evidenceRef: string;
  entries: AutoAcquireDeviationDashboardEntry[];
  /** 默认关 fail-closed;关着时 passed 恒 false。 */
  enabled?: boolean;
}

export interface AutoAcquireDeviationOldestOpen {
  deviationId: string;
  kind: AutoAcquireDeviationDashboardKind;
  sourceId: string;
  registeredAt: string;
  /** 观测时刻减登记时刻,分钟,向下取整。 */
  ageMinutes: number;
}

export interface AutoAcquireDeviationKindStats {
  total: number;
  open: number;
  resolved: number;
  /** resolved/total;该类无登记时 null,不报 100%。 */
  closureRate: number | null;
  oldestOpen: AutoAcquireDeviationOldestOpen | null;
}

export interface AutoAcquireDeviationDashboard {
  observedAt: string;
  enabled: boolean;
  total: number;
  open: number;
  resolved: number;
  /** resolved/total;空看板时 null,不报 100%。 */
  closureRate: number | null;
  byKind: Record<AutoAcquireDeviationDashboardKind, AutoAcquireDeviationKindStats>;
  /** 全看板最老未销偏差;无未销时 null。 */
  oldestOpen: AutoAcquireDeviationOldestOpen | null;
  /** 有登记且未销清零且开关开才 true;空看板恒 false。 */
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 指挥官 2026-12-25 16:09 报数快照(本席未独立核验,不冒充实测)。 */
export const AUTO_ACQUIRE_DEVIATION_DASHBOARD_SNAPSHOT = {
  at: '2026-12-25T16:09:00+08:00',
  kinds: AUTO_ACQUIRE_DEVIATION_DASHBOARD_KINDS,
  commanderReported: {
    rwanda220: { gateStatus: 200, sampleEntries: 5, total: 282 },
    burundi221: 'disconnected-pending',
    southSudan222: 'disconnected-pending',
  },
  independentlyVerified: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

function parseTime(value: string, label: string): number {
  const ms = Date.parse(value);
  if (!value || Number.isNaN(ms)) {
    throw new Error(`auto-acquire-deviation-dashboard-bad-time:${label}`);
  }
  return ms;
}

function oldestOf(
  entries: AutoAcquireDeviationDashboardEntry[],
  observedMs: number,
): AutoAcquireDeviationOldestOpen | null {
  let oldest: AutoAcquireDeviationDashboardEntry | null = null;
  let oldestMs = Number.POSITIVE_INFINITY;
  for (const entry of entries) {
    if (entry.resolvedAt !== null) continue;
    const ms = Date.parse(entry.registeredAt);
    if (ms < oldestMs) {
      oldestMs = ms;
      oldest = entry;
    }
  }
  if (!oldest) return null;
  return {
    deviationId: oldest.deviationId,
    kind: oldest.kind,
    sourceId: oldest.sourceId,
    registeredAt: oldest.registeredAt,
    ageMinutes: Math.floor((observedMs - oldestMs) / 60000),
  };
}

export function buildAutoAcquireDeviationDashboard(
  input: AutoAcquireDeviationDashboardInput,
): AutoAcquireDeviationDashboard {
  if (!input.evidenceRef) {
    throw new Error('auto-acquire-deviation-dashboard-evidence-required');
  }
  const observedMs = parseTime(input.observedAt, 'observedAt');
  const seen = new Set<string>();
  for (const entry of input.entries) {
    if (!entry.deviationId || !entry.sourceId) {
      throw new Error('auto-acquire-deviation-dashboard-incomplete');
    }
    if (!AUTO_ACQUIRE_DEVIATION_DASHBOARD_KINDS.includes(entry.kind)) {
      throw new Error(`auto-acquire-deviation-dashboard-unknown-kind:${entry.kind}`);
    }
    if (seen.has(entry.deviationId)) {
      throw new Error(`auto-acquire-deviation-dashboard-duplicate:${entry.deviationId}`);
    }
    seen.add(entry.deviationId);
    const registeredMs = parseTime(entry.registeredAt, entry.deviationId);
    if (registeredMs > observedMs) {
      throw new Error(`auto-acquire-deviation-dashboard-registered-after-observed:${entry.deviationId}`);
    }
    if (entry.resolvedAt !== null) {
      const resolvedMs = parseTime(entry.resolvedAt, entry.deviationId);
      if (resolvedMs < registeredMs) {
        throw new Error(`auto-acquire-deviation-dashboard-resolved-before-registered:${entry.deviationId}`);
      }
      if (resolvedMs > observedMs) {
        throw new Error(`auto-acquire-deviation-dashboard-resolved-after-observed:${entry.deviationId}`);
      }
    }
  }

  const byKind = {} as Record<AutoAcquireDeviationDashboardKind, AutoAcquireDeviationKindStats>;
  for (const kind of AUTO_ACQUIRE_DEVIATION_DASHBOARD_KINDS) {
    const ofKind = input.entries.filter((e) => e.kind === kind);
    const open = ofKind.filter((e) => e.resolvedAt === null).length;
    byKind[kind] = {
      total: ofKind.length,
      open,
      resolved: ofKind.length - open,
      closureRate: ofKind.length === 0 ? null : (ofKind.length - open) / ofKind.length,
      oldestOpen: oldestOf(ofKind, observedMs),
    };
  }

  const total = input.entries.length;
  const open = input.entries.filter((e) => e.resolvedAt === null).length;
  const enabled = input.enabled ?? false;
  return {
    observedAt: input.observedAt,
    enabled,
    total,
    open,
    resolved: total - open,
    closureRate: total === 0 ? null : (total - open) / total,
    byKind,
    oldestOpen: oldestOf(input.entries, observedMs),
    passed: enabled && total > 0 && open === 0,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 通过断言:开关关、空看板或仍有未销偏差,一律抛并点名未销数。 */
export function assertAutoAcquireDeviationDashboardPassed(
  dashboard: AutoAcquireDeviationDashboard,
): void {
  if (!dashboard.enabled) {
    throw new Error('auto-acquire-deviation-dashboard-disabled');
  }
  if (dashboard.total === 0) {
    throw new Error('auto-acquire-deviation-dashboard-empty-not-passed');
  }
  if (dashboard.open > 0) {
    throw new Error(`auto-acquire-deviation-dashboard-open:${dashboard.open}`);
  }
}
