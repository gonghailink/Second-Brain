// 意义引擎源横跳口径 · 真接线新功能片 (liudi-new-s2w107-1225, 2026-12-25)
//
// 管"一个源在 up/down 之间反复横跳时怎样判、怎样抑制":
// 与熔断片分工:熔断管连续失败到阈值停打、冷却探活;本片管
// 状态翻转本身——源一会儿好一会儿坏,单看每次都"恢复了",合起来
// 却在抖动,拿它当稳定源抓取只会反复撞墙、污染目录卡新鲜度。
// - 翻转计数:相邻同态合并,只数真翻转(up→down / down→up);
//   窗口内翻转达阈值判 flapping,不拿"最后一次是 up"洗白抖动。
// - 阻尼罚分(借 BGP flap damping 章法):每次翻转加罚分,罚分
//   按半衰期指数衰减;罚分冲过抑制阈值进 suppressed(恒不放行),
//   衰减到复用阈值以下才解除——抑制/复用双阈迟滞,防阈值边沿
//   反复进出抑制又成新横跳。罚分全程按事件时刻模拟,不垫数。
// - 快速翻转点名:两次翻转间隔短于最小驻留逐件点名 rapid,
//   源刚 up 就 down 的"假恢复"不算稳定恢复。
// - 驻留如实报:up/down 累计驻留与 up 占比按事件段算,无段
//   占比恒 null 不垫;末态 down 判 stable-down 不放行。
// - 事件须有证据:每件状态事件须带 evidenceRef+at,证据重复、
//   异源、乱序、未来时刻直接抛;空事件恒 unknown-no-evidence,
//   不拿"没记录到横跳"冒充源稳定。
// - 窗口/阈值/罚分/半衰期/双阈/最小驻留全可配不写死:默认值
//   只是口径起点不冒充定版数值;复用阈须低于抑制阈,坏配置抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常但
//   fetchAllowed 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读横跳不真抓、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数,明标未独立核验,不进横跳冒充实测。

export type SourceFlapState = 'up' | 'down';

export interface SourceFlapEvent {
  sourceId: string;
  state: SourceFlapState;
  /** 事件证据指针必填,无证据不计数。 */
  evidenceRef: string;
  at: string;
}

export interface SourceFlapInput {
  sourceId: string;
  events: SourceFlapEvent[];
  /** 判读时刻,必填,不拿系统时钟冒充证据时刻。 */
  now: string;
}

export interface SourceFlapConfig {
  /** 翻转计数窗口毫秒,可配;默认 30 分钟只是口径起点。 */
  windowMs?: number;
  /** 窗口内翻转达此数判 flapping,可配;默认 4 只是口径起点。 */
  flapThreshold?: number;
  /** 每次翻转加的罚分,可配;默认 1000 只是口径起点。 */
  penaltyIncrement?: number;
  /** 罚分衰减半衰期毫秒,可配;默认 15 分钟只是口径起点。 */
  halfLifeMs?: number;
  /** 罚分达此值进抑制,可配;默认 3000 只是口径起点。 */
  suppressThreshold?: number;
  /** 罚分衰减到此值以下解除抑制,须低于抑制阈,可配;默认 750。 */
  reuseThreshold?: number;
  /** 两次翻转最小驻留毫秒,短于此点名 rapid,可配;默认 1 分钟。 */
  minDwellMs?: number;
}

export type SourceFlapVerdict =
  | 'stable-up'
  | 'stable-down'
  | 'flapping'
  | 'suppressed'
  | 'unknown-no-evidence';

export interface SourceFlapSummary {
  enabled: boolean;
  sourceId: string;
  verdict: SourceFlapVerdict;
  /** 关着/非 stable-up 恒 false,不垫放行。 */
  fetchAllowed: boolean;
  lastState: SourceFlapState | null;
  /** 合并同态后的真翻转总数。 */
  transitionCount: number;
  /** 判读时刻窗口内翻转数。 */
  transitionsInWindow: number;
  flapThreshold: number;
  /** 间隔短于最小驻留的翻转逐件点名(翻转时刻 ISO)。 */
  rapidTransitionAts: string[];
  /** 判读时刻衰减后罚分,四舍五入到整数如实报。 */
  penalty: number;
  suppressed: boolean;
  /** suppressed 时罚分衰减到复用阈的预计时刻;其余恒 null。 */
  reuseAt: string | null;
  upDwellMs: number;
  downDwellMs: number;
  /** up 驻留占比 0..1;无驻留段恒 null 不垫。 */
  upRatio: number | null;
  lastTransitionAt: string | null;
  lastEventAt: string | null;
  evidenceCount: number;
  blockers: string[];
  /** 开着且 stable-up 才 true;flapping/suppressed 不算稳定。 */
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface SourceFlapBatchSummary {
  enabled: boolean;
  total: number;
  stableUpSourceIds: string[];
  stableDownSourceIds: string[];
  flappingSourceIds: string[];
  suppressedSourceIds: string[];
  unknownSourceIds: string[];
  /** 空批恒 false;全 stable-up 且开着才 true。 */
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const SOURCE_FLAP_SNAPSHOT = {
  defaultEnabled: false,
  verdicts: ['stable-up', 'stable-down', 'flapping', 'suppressed', 'unknown-no-evidence'],
  evidenceRequired: true,
  emptyIsPass: false,
  sameStateCollapsed: true,
  dampingHysteresis: true,
  defaultWindowMs: 30 * 60 * 1000,
  defaultFlapThreshold: 4,
  defaultPenaltyIncrement: 1000,
  defaultHalfLifeMs: 15 * 60 * 1000,
  defaultSuppressThreshold: 3000,
  defaultReuseThreshold: 750,
  defaultMinDwellMs: 60 * 1000,
  commanderReportedDoors: [220, 221, 222],
  independentlyVerified: false,
  repaired: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

function positiveInt(value: number, name: string): number {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`source-flap: invalid ${name} ${value}`);
  }
  return value;
}

export function evaluateSourceFlap(
  input: SourceFlapInput,
  config: SourceFlapConfig = {},
  enabled = false,
): SourceFlapSummary {
  const windowMs = positiveInt(config.windowMs ?? SOURCE_FLAP_SNAPSHOT.defaultWindowMs, 'windowMs');
  const flapThreshold = positiveInt(
    config.flapThreshold ?? SOURCE_FLAP_SNAPSHOT.defaultFlapThreshold,
    'flapThreshold',
  );
  const penaltyIncrement = positiveInt(
    config.penaltyIncrement ?? SOURCE_FLAP_SNAPSHOT.defaultPenaltyIncrement,
    'penaltyIncrement',
  );
  const halfLifeMs = positiveInt(
    config.halfLifeMs ?? SOURCE_FLAP_SNAPSHOT.defaultHalfLifeMs,
    'halfLifeMs',
  );
  const suppressThreshold = positiveInt(
    config.suppressThreshold ?? SOURCE_FLAP_SNAPSHOT.defaultSuppressThreshold,
    'suppressThreshold',
  );
  const reuseThreshold = positiveInt(
    config.reuseThreshold ?? SOURCE_FLAP_SNAPSHOT.defaultReuseThreshold,
    'reuseThreshold',
  );
  const minDwellMs = positiveInt(
    config.minDwellMs ?? SOURCE_FLAP_SNAPSHOT.defaultMinDwellMs,
    'minDwellMs',
  );
  if (reuseThreshold >= suppressThreshold) {
    throw new Error(
      `source-flap: reuseThreshold ${reuseThreshold} must be below suppressThreshold ${suppressThreshold}, hysteresis required`,
    );
  }
  if (!input.sourceId || !input.sourceId.trim()) {
    throw new Error('source-flap: sourceId required');
  }
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) {
    throw new Error(`source-flap: invalid now for ${input.sourceId}`);
  }

  let prevMs = -Infinity;
  const seenEvidence = new Set<string>();
  for (const event of input.events) {
    if (event.sourceId !== input.sourceId) {
      throw new Error(`source-flap: event source ${event.sourceId} is not ${input.sourceId}`);
    }
    if (event.state !== 'up' && event.state !== 'down') {
      throw new Error(`source-flap: invalid state for ${input.sourceId}`);
    }
    if (!event.evidenceRef || !event.evidenceRef.trim()) {
      throw new Error(
        `source-flap: evidenceRef required for ${input.sourceId}, no evidence no counting`,
      );
    }
    if (seenEvidence.has(event.evidenceRef)) {
      throw new Error(`source-flap: duplicate evidenceRef ${event.evidenceRef} for ${input.sourceId}`);
    }
    seenEvidence.add(event.evidenceRef);
    const atMs = Date.parse(event.at);
    if (!Number.isFinite(atMs)) {
      throw new Error(`source-flap: invalid event at for ${input.sourceId}`);
    }
    if (atMs > nowMs) {
      throw new Error(`source-flap: future event for ${input.sourceId}`);
    }
    if (atMs < prevMs) {
      throw new Error(`source-flap: events out of order for ${input.sourceId}`);
    }
    prevMs = atMs;
  }

  const base = {
    sourceId: input.sourceId,
    flapThreshold,
    evidenceCount: input.events.length,
    lastEventAt: input.events.length ? input.events[input.events.length - 1].at : null,
    delivered: false as const,
    accepted: false as const,
    price: null,
    chainClosed: false as const,
  };

  if (input.events.length === 0) {
    return {
      ...base,
      enabled,
      verdict: 'unknown-no-evidence',
      fetchAllowed: false,
      lastState: null,
      transitionCount: 0,
      transitionsInWindow: 0,
      rapidTransitionAts: [],
      penalty: 0,
      suppressed: false,
      reuseAt: null,
      upDwellMs: 0,
      downDwellMs: 0,
      upRatio: null,
      lastTransitionAt: null,
      blockers: ['no-evidence'],
      passed: false,
    };
  }

  // 合并同态段:段首事件定态,段长到下一段首/判读时刻。
  const segments: { state: SourceFlapState; fromMs: number }[] = [];
  for (const event of input.events) {
    const atMs = Date.parse(event.at);
    if (segments.length === 0 || segments[segments.length - 1].state !== event.state) {
      segments.push({ state: event.state, fromMs: atMs });
    }
  }
  let upDwellMs = 0;
  let downDwellMs = 0;
  for (let i = 0; i < segments.length; i += 1) {
    const endMs = i + 1 < segments.length ? segments[i + 1].fromMs : nowMs;
    const dwell = Math.max(0, endMs - segments[i].fromMs);
    if (segments[i].state === 'up') upDwellMs += dwell;
    else downDwellMs += dwell;
  }
  const totalDwell = upDwellMs + downDwellMs;

  // 翻转时刻 = 第 2 段起每段段首;罚分按半衰期衰减模拟双阈迟滞。
  const transitionMs = segments.slice(1).map((s) => s.fromMs);
  const rapidTransitionAts: string[] = [];
  for (let i = 1; i < transitionMs.length; i += 1) {
    if (transitionMs[i] - transitionMs[i - 1] < minDwellMs) {
      rapidTransitionAts.push(new Date(transitionMs[i]).toISOString());
    }
  }
  let penalty = 0;
  let penaltyAtMs = transitionMs.length ? transitionMs[0] : nowMs;
  let suppressed = false;
  const decayTo = (tMs: number) => {
    penalty *= Math.pow(0.5, Math.max(0, tMs - penaltyAtMs) / halfLifeMs);
    penaltyAtMs = tMs;
    if (suppressed && penalty < reuseThreshold) suppressed = false;
  };
  for (const tMs of transitionMs) {
    decayTo(tMs);
    penalty += penaltyIncrement;
    if (penalty >= suppressThreshold) suppressed = true;
  }
  decayTo(nowMs);

  const transitionsInWindow = transitionMs.filter((t) => nowMs - t < windowMs).length;
  const lastState = segments[segments.length - 1].state;
  const reuseAt =
    suppressed && penalty > reuseThreshold
      ? new Date(nowMs + halfLifeMs * Math.log2(penalty / reuseThreshold)).toISOString()
      : null;

  let verdict: SourceFlapVerdict;
  const blockers: string[] = [];
  if (suppressed) {
    verdict = 'suppressed';
    blockers.push('flap-suppressed');
  } else if (transitionsInWindow >= flapThreshold) {
    verdict = 'flapping';
    blockers.push('flapping-in-window');
  } else if (lastState === 'down') {
    verdict = 'stable-down';
    blockers.push('source-down');
  } else {
    verdict = 'stable-up';
    if (!enabled) blockers.push('disabled-fail-closed');
  }
  if (rapidTransitionAts.length > 0) blockers.push('rapid-transitions');

  return {
    ...base,
    enabled,
    verdict,
    fetchAllowed: enabled && verdict === 'stable-up',
    lastState,
    transitionCount: transitionMs.length,
    transitionsInWindow,
    rapidTransitionAts,
    penalty: Math.round(penalty),
    suppressed,
    reuseAt,
    upDwellMs,
    downDwellMs,
    upRatio: totalDwell > 0 ? upDwellMs / totalDwell : null,
    lastTransitionAt: transitionMs.length
      ? new Date(transitionMs[transitionMs.length - 1]).toISOString()
      : null,
    blockers,
    passed: enabled && verdict === 'stable-up',
  };
}

export function assertSourceNotFlapping(summary: SourceFlapSummary, enabled = false): void {
  if (!enabled || !summary.enabled) {
    throw new Error('source-flap: fail-closed, flap gate disabled');
  }
  if (summary.verdict === 'unknown-no-evidence') {
    throw new Error(`source-flap: ${summary.sourceId} no evidence, not assumed stable`);
  }
  if (!summary.fetchAllowed) {
    throw new Error(
      `source-flap: ${summary.sourceId} not allowed (verdict=${summary.verdict}, blockers=${summary.blockers.join(',')})`,
    );
  }
}

export function summarizeSourceFlaps(
  summaries: SourceFlapSummary[],
  enabled = false,
): SourceFlapBatchSummary {
  const ids = summaries.map((s) => s.sourceId);
  if (new Set(ids).size !== ids.length) {
    throw new Error('source-flap: duplicate sourceId in batch');
  }
  const by = (verdict: SourceFlapVerdict) =>
    summaries.filter((s) => s.verdict === verdict).map((s) => s.sourceId);
  const stableUpSourceIds = by('stable-up');
  return {
    enabled,
    total: summaries.length,
    stableUpSourceIds,
    stableDownSourceIds: by('stable-down'),
    flappingSourceIds: by('flapping'),
    suppressedSourceIds: by('suppressed'),
    unknownSourceIds: by('unknown-no-evidence'),
    passed: enabled && summaries.length > 0 && stableUpSourceIds.length === summaries.length,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
