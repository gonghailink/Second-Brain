// 意义引擎源备选切换口径 · 真接线新功能片 (liudi-new-s2w93-1225, 2026-12-25)
//
// 管"首选源这一趟失败了,能不能切备选、切到谁、切几次到顶":
// - 切换须有失败证据:当前源的失败事件须带 evidenceRef+failedAt+
//   失败类(disconnected/throttled/error/empty),无证据不切换——
//   不拿"感觉它不行"换源,也不拿切换掩盖失败本身,失败原样留痕。
// - 只切选择片备选名单:按选择片 fallbacks 名次序取第一个未在
//   本趟失败名单里的源;挡榜源永远不切(哪怕备选全失败也不回头
//   捞挡榜),已失败过的源不回切防来回横跳,备选耗尽如实报
//   exhausted 不垫一个假新源。
// - 切换次数封顶可配:maxSwitches 注入配置(默认 3 只是口径起点
//   不冒充定版数值),本趟已切次数达顶恒不再切并点名,不无限
//   换源烧轮次;坏配置(负数/非整数)直接抛。
// - 当前源须是选择片首选或已切到的源:失败事件的 sourceId 与
//   currentSourceId 对不上直接抛,不替别的源的失败做切换决定;
//   选择片关着/无首选恒不切换,双关任一关着 fail-closed。
// - 默认关 fail-closed:enabled 默认 false,关着只读判定照常但
//   nextSourceId 恒 null、passed 恒 false、断言恒抛。
// - 本片只判读切换不真抓、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数,明标未独立核验,不进切换冒充实测。

import type { SourceSelectionSummary } from './doors-source-selection';

export type SourceFailureKind = 'disconnected' | 'throttled' | 'error' | 'empty';

export interface SourceFailureEvent {
  sourceId: string;
  kind: SourceFailureKind;
  /** 失败证据指针必填,无证据不切换。 */
  evidenceRef: string;
  failedAt: string;
}

export interface SourceFallbackConfig {
  /** 本趟最多切换次数,可配不写死;默认 3 只是口径起点。 */
  maxSwitches?: number;
}

export type SourceFallbackOutcome =
  | 'switch-to-fallback'
  | 'fallbacks-exhausted'
  | 'switch-cap-reached'
  | 'no-current-source'
  | 'disabled-fail-closed';

export interface SourceFallbackSummary {
  enabled: boolean;
  outcome: SourceFallbackOutcome;
  /** 失败的当前源,原样留痕不掩盖。 */
  failedSourceId: string;
  failureKind: SourceFailureKind;
  /** 关着/耗尽/达顶恒 null,不垫假新源。 */
  nextSourceId: string | null;
  /** 切换后剩余备选(未失败、未被选为下一个),按名次序。 */
  remainingFallbacks: string[];
  /** 本趟已失败源名单(含本次),不回切。 */
  failedSourceIds: string[];
  /** 挡榜名单原样点名,永远不切。 */
  blockedSourceIds: string[];
  switchesUsed: number;
  maxSwitches: number;
  /** 切到备选且无挡榜才 true;切到但有挡榜如实 false 不掩盖。 */
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const SOURCE_FALLBACK_SNAPSHOT = {
  defaultEnabled: false,
  switchRule: 'next-unfailed-fallback-in-selection-order',
  blockedNeverSwitchedTo: true,
  failedNeverSwitchedBack: true,
  evidenceRequired: true,
  defaultMaxSwitches: 3,
  emptyIsPass: false,
  commanderReportedDoors: [220, 221, 222],
  independentlyVerified: false,
  repaired: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

const FAILURE_KINDS: SourceFailureKind[] = ['disconnected', 'throttled', 'error', 'empty'];

export function decideSourceFallback(
  selection: SourceSelectionSummary,
  currentSourceId: string | null,
  failure: SourceFailureEvent,
  priorFailedSourceIds: string[] = [],
  switchesUsed = 0,
  config: SourceFallbackConfig = {},
  enabled = false,
): SourceFallbackSummary {
  const maxSwitches = config.maxSwitches ?? SOURCE_FALLBACK_SNAPSHOT.defaultMaxSwitches;
  if (!Number.isInteger(maxSwitches) || maxSwitches < 0) {
    throw new Error(`source-fallback: invalid maxSwitches ${maxSwitches}`);
  }
  if (!Number.isInteger(switchesUsed) || switchesUsed < 0) {
    throw new Error(`source-fallback: invalid switchesUsed ${switchesUsed}`);
  }
  if (!FAILURE_KINDS.includes(failure.kind)) {
    throw new Error(`source-fallback: invalid failure kind for ${failure.sourceId}`);
  }
  if (!failure.evidenceRef || !failure.evidenceRef.trim()) {
    throw new Error(
      `source-fallback: evidenceRef required for ${failure.sourceId}, no evidence no switch`,
    );
  }
  if (!Number.isFinite(Date.parse(failure.failedAt))) {
    throw new Error(`source-fallback: invalid failedAt for ${failure.sourceId}`);
  }
  if (new Set(priorFailedSourceIds).size !== priorFailedSourceIds.length) {
    throw new Error('source-fallback: duplicate priorFailedSourceIds');
  }
  if (priorFailedSourceIds.includes(failure.sourceId)) {
    throw new Error(
      `source-fallback: ${failure.sourceId} already in prior failures, no re-switch accounting`,
    );
  }

  const blockedSourceIds = selection.blocked.map((b) => b.sourceId);
  const failedSourceIds = [...priorFailedSourceIds, failure.sourceId];
  const base = {
    failedSourceId: failure.sourceId,
    failureKind: failure.kind,
    failedSourceIds,
    blockedSourceIds,
    switchesUsed,
    maxSwitches,
    delivered: false as const,
    accepted: false as const,
    price: null,
    chainClosed: false as const,
  };

  if (!enabled || !selection.enabled) {
    return {
      ...base,
      enabled: false,
      outcome: 'disabled-fail-closed',
      nextSourceId: null,
      remainingFallbacks: [],
      passed: false,
    };
  }

  if (!currentSourceId || !selection.selectedSourceId) {
    return {
      ...base,
      enabled: true,
      outcome: 'no-current-source',
      nextSourceId: null,
      remainingFallbacks: [],
      passed: false,
    };
  }

  if (failure.sourceId !== currentSourceId) {
    throw new Error(
      `source-fallback: failure source ${failure.sourceId} is not current source ${currentSourceId}`,
    );
  }

  // 备选池:首选之后的 fallbacks;若当前源已是切到的备选,
  // 池中排在它之前的视为已越过,不回切。
  const pool = selection.fallbacks.filter(
    (id) => !failedSourceIds.includes(id) && !blockedSourceIds.includes(id),
  );
  const currentIdx = selection.fallbacks.indexOf(currentSourceId);
  const candidates = currentIdx >= 0 ? pool.filter((id) => selection.fallbacks.indexOf(id) > currentIdx) : pool;

  if (switchesUsed >= maxSwitches) {
    return {
      ...base,
      enabled: true,
      outcome: 'switch-cap-reached',
      nextSourceId: null,
      remainingFallbacks: candidates,
      passed: false,
    };
  }

  if (candidates.length === 0) {
    return {
      ...base,
      enabled: true,
      outcome: 'fallbacks-exhausted',
      nextSourceId: null,
      remainingFallbacks: [],
      passed: false,
    };
  }

  const [nextSourceId, ...remainingFallbacks] = candidates;
  return {
    ...base,
    enabled: true,
    outcome: 'switch-to-fallback',
    nextSourceId,
    remainingFallbacks,
    switchesUsed: switchesUsed + 1,
    passed: blockedSourceIds.length === 0,
  };
}

export function assertSourceFallback(
  summary: SourceFallbackSummary,
  nextSourceId: string,
  enabled = false,
): void {
  if (!enabled || !summary.enabled) {
    throw new Error('source-fallback: fail-closed, source fallback gate disabled');
  }
  if (summary.blockedSourceIds.includes(nextSourceId)) {
    throw new Error(`source-fallback: ${nextSourceId} blocked from ranking, never switched to`);
  }
  if (summary.failedSourceIds.includes(nextSourceId)) {
    throw new Error(`source-fallback: ${nextSourceId} already failed this run, never switched back`);
  }
  if (summary.nextSourceId !== nextSourceId) {
    throw new Error(
      `source-fallback: ${nextSourceId} is not the next source (next=${summary.nextSourceId ?? 'none'}, outcome=${summary.outcome})`,
    );
  }
}
