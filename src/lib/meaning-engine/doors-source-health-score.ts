// 意义引擎源健康分口径 · 真接线新功能片 (liudi-new-s2w90-1225, 2026-12-25)
//
// 管"一个数据源现在健不健康,分怎么扣、扣在哪、谁说了算":
// - 扣分三类逐项点名:限流(窗口内限流事件数 + 当前仍在限流窗口)、
//   断连(当前断连 + 断连时长)、偏差(未销偏差数)。每类扣分单独
//   列账并设类内封顶,不拿总分掩盖单项烂账;总分下限 0 不为负。
// - 权重可配不写死:每类单价/封顶/等级线由登记方给,默认值只是
//   口径起点,不冒充现役真实权重(真实值本席无证据,不垫数)。
// - 无证据不打分:每源观测须带 evidenceRef+observedAt,缺件/坏数/
//   重复源直接抛;空批恒不通过——没登记不等于全健康。
// - 当前断连恒不健康:哪怕扣分后分数够线,disconnected=true 的源
//   healthy 恒 false,分数不能把断连洗白;当前限流同理单列点名。
// - 默认关 fail-closed:enabled 默认 false,关着只读打分照常,
//   healthy/passed 恒 false、断言恒抛,不因分数高自动开闸真抓。
// - 本片只判读不真抓、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数,明标未独立核验,不进打分冒充实测。

export interface SourceHealthWeights {
  /** 满分起点。 */
  baseScore: number;
  /** 每个限流事件扣分。 */
  throttlePerEvent: number;
  /** 当前仍在限流窗口额外扣分。 */
  throttleActivePenalty: number;
  /** 限流类扣分封顶。 */
  throttleCap: number;
  /** 当前断连固定扣分。 */
  disconnectedPenalty: number;
  /** 断连每小时扣分。 */
  disconnectedPerHour: number;
  /** 断连类扣分封顶。 */
  disconnectedCap: number;
  /** 每个未销偏差扣分。 */
  deviationPerOpen: number;
  /** 偏差类扣分封顶。 */
  deviationCap: number;
  /** 健康线:分数 >= 此值且未断连才算健康。 */
  healthyThreshold: number;
}

export const SOURCE_HEALTH_DEFAULT_WEIGHTS: SourceHealthWeights = {
  baseScore: 100,
  throttlePerEvent: 5,
  throttleActivePenalty: 15,
  throttleCap: 40,
  disconnectedPenalty: 30,
  disconnectedPerHour: 2,
  disconnectedCap: 50,
  deviationPerOpen: 8,
  deviationCap: 40,
  healthyThreshold: 70,
};

export interface SourceHealthInput {
  sourceId: string;
  /** 观测证据指针必填,无证据不打分。 */
  evidenceRef: string;
  observedAt: string;
  /** 观测窗口内限流事件数,非负整数。 */
  throttleEvents: number;
  /** 当前是否仍在限流窗口内。 */
  currentlyThrottled: boolean;
  /** 当前是否断连。 */
  disconnected: boolean;
  /** 本次断连已持续分钟;未断连须为 0。 */
  disconnectedMinutes: number;
  /** 未销偏差数,非负整数。 */
  openDeviations: number;
}

export type SourceHealthGrade = 'A' | 'B' | 'C' | 'D' | 'F';

export interface SourceHealthDeductions {
  throttle: number;
  disconnected: number;
  deviation: number;
  total: number;
}

export interface SourceHealthScore {
  sourceId: string;
  score: number;
  grade: SourceHealthGrade;
  deductions: SourceHealthDeductions;
  currentlyThrottled: boolean;
  disconnected: boolean;
  openDeviations: number;
  /** 关着恒 false;断连恒 false;分数够线且未断连才 true。 */
  healthy: boolean;
  /** 扣分原因逐项点名;满分时为空。 */
  reasons: string[];
}

export interface SourceHealthSummary {
  enabled: boolean;
  sources: number;
  /** 空批为 null,不垫 0/100 冒充已核。 */
  averageScore: number | null;
  worstSourceId: string | null;
  worstScore: number | null;
  healthySources: string[];
  unhealthySources: string[];
  disconnectedSources: string[];
  throttledSources: string[];
  gradeCounts: Record<SourceHealthGrade, number>;
  scores: SourceHealthScore[];
  /** 空批恒 false;关着恒 false;全源健康才 true。 */
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const SOURCE_HEALTH_SNAPSHOT = {
  defaultEnabled: false,
  emptyIsHealthy: false,
  disconnectedIsHealthy: false,
  commanderReportedDoors: [220, 221, 222],
  independentlyVerified: false,
  repaired: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

function resolveWeights(partial?: Partial<SourceHealthWeights>): SourceHealthWeights {
  const w = { ...SOURCE_HEALTH_DEFAULT_WEIGHTS, ...partial };
  const fields: (keyof SourceHealthWeights)[] = [
    'baseScore',
    'throttlePerEvent',
    'throttleActivePenalty',
    'throttleCap',
    'disconnectedPenalty',
    'disconnectedPerHour',
    'disconnectedCap',
    'deviationPerOpen',
    'deviationCap',
    'healthyThreshold',
  ];
  for (const f of fields) {
    if (!Number.isFinite(w[f]) || w[f] < 0) {
      throw new Error(`source-health-score: weight ${f} must be finite >= 0`);
    }
  }
  if (w.baseScore <= 0) throw new Error('source-health-score: baseScore must be > 0');
  if (w.healthyThreshold > w.baseScore) {
    throw new Error('source-health-score: healthyThreshold must be <= baseScore');
  }
  return w;
}

function gradeOf(score: number, baseScore: number): SourceHealthGrade {
  const ratio = score / baseScore;
  if (ratio >= 0.9) return 'A';
  if (ratio >= 0.75) return 'B';
  if (ratio >= 0.6) return 'C';
  if (ratio >= 0.4) return 'D';
  return 'F';
}

function validateInput(input: SourceHealthInput): void {
  if (!input.sourceId || !input.sourceId.trim()) {
    throw new Error('source-health-score: sourceId required');
  }
  if (!input.evidenceRef || !input.evidenceRef.trim()) {
    throw new Error(
      `source-health-score: evidenceRef required for ${input.sourceId}, no evidence no score`,
    );
  }
  if (!Number.isFinite(Date.parse(input.observedAt))) {
    throw new Error(`source-health-score: invalid observedAt for ${input.sourceId}`);
  }
  if (!Number.isInteger(input.throttleEvents) || input.throttleEvents < 0) {
    throw new Error(
      `source-health-score: throttleEvents must be non-negative integer for ${input.sourceId}`,
    );
  }
  if (!Number.isInteger(input.openDeviations) || input.openDeviations < 0) {
    throw new Error(
      `source-health-score: openDeviations must be non-negative integer for ${input.sourceId}`,
    );
  }
  if (!Number.isFinite(input.disconnectedMinutes) || input.disconnectedMinutes < 0) {
    throw new Error(
      `source-health-score: disconnectedMinutes must be finite >= 0 for ${input.sourceId}`,
    );
  }
  if (!input.disconnected && input.disconnectedMinutes > 0) {
    throw new Error(
      `source-health-score: disconnectedMinutes > 0 but disconnected=false for ${input.sourceId}`,
    );
  }
  if (typeof input.currentlyThrottled !== 'boolean' || typeof input.disconnected !== 'boolean') {
    throw new Error(
      `source-health-score: currentlyThrottled/disconnected must be boolean for ${input.sourceId}`,
    );
  }
}

export function scoreSourceHealth(
  input: SourceHealthInput,
  weights?: Partial<SourceHealthWeights>,
  enabled = false,
): SourceHealthScore {
  validateInput(input);
  const w = resolveWeights(weights);

  const throttleRaw =
    input.throttleEvents * w.throttlePerEvent +
    (input.currentlyThrottled ? w.throttleActivePenalty : 0);
  const throttle = Math.min(throttleRaw, w.throttleCap);

  const disconnectedRaw = input.disconnected
    ? w.disconnectedPenalty + (input.disconnectedMinutes / 60) * w.disconnectedPerHour
    : 0;
  const disconnected = Math.min(disconnectedRaw, w.disconnectedCap);

  const deviation = Math.min(input.openDeviations * w.deviationPerOpen, w.deviationCap);

  const total = throttle + disconnected + deviation;
  const score = Math.max(0, Math.round((w.baseScore - total) * 100) / 100);

  const reasons: string[] = [];
  if (!enabled) reasons.push('disabled-fail-closed');
  if (input.throttleEvents > 0) reasons.push(`throttle-events-${input.throttleEvents}`);
  if (input.currentlyThrottled) reasons.push('currently-throttled');
  if (input.disconnected) reasons.push('disconnected');
  if (input.openDeviations > 0) reasons.push(`open-deviations-${input.openDeviations}`);
  if (score < w.healthyThreshold) reasons.push('below-healthy-threshold');

  return {
    sourceId: input.sourceId,
    score,
    grade: gradeOf(score, w.baseScore),
    deductions: {
      throttle: Math.round(throttle * 100) / 100,
      disconnected: Math.round(disconnected * 100) / 100,
      deviation: Math.round(deviation * 100) / 100,
      total: Math.round(total * 100) / 100,
    },
    currentlyThrottled: input.currentlyThrottled,
    disconnected: input.disconnected,
    openDeviations: input.openDeviations,
    healthy: enabled && !input.disconnected && score >= w.healthyThreshold,
    reasons,
  };
}

export function summarizeSourceHealth(
  inputs: SourceHealthInput[],
  weights?: Partial<SourceHealthWeights>,
  enabled = false,
): SourceHealthSummary {
  const w = resolveWeights(weights);
  const seen = new Set<string>();
  for (const input of inputs) {
    if (input.sourceId && seen.has(input.sourceId)) {
      throw new Error(`source-health-score: duplicate sourceId ${input.sourceId}`);
    }
    seen.add(input.sourceId);
  }
  const scores = inputs.map((i) => scoreSourceHealth(i, w, enabled));
  const gradeCounts: Record<SourceHealthGrade, number> = { A: 0, B: 0, C: 0, D: 0, F: 0 };
  for (const s of scores) gradeCounts[s.grade] += 1;

  const worst =
    scores.length === 0
      ? null
      : scores.reduce((a, b) => (b.score < a.score ? b : a), scores[0]);

  return {
    enabled,
    sources: scores.length,
    averageScore:
      scores.length === 0
        ? null
        : Math.round((scores.reduce((sum, s) => sum + s.score, 0) / scores.length) * 100) / 100,
    worstSourceId: worst?.sourceId ?? null,
    worstScore: worst?.score ?? null,
    healthySources: scores.filter((s) => s.healthy).map((s) => s.sourceId),
    unhealthySources: scores.filter((s) => !s.healthy).map((s) => s.sourceId),
    disconnectedSources: scores.filter((s) => s.disconnected).map((s) => s.sourceId),
    throttledSources: scores.filter((s) => s.currentlyThrottled).map((s) => s.sourceId),
    gradeCounts,
    scores,
    passed: enabled && scores.length > 0 && scores.every((s) => s.healthy),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceHealthy(score: SourceHealthScore, enabled = false): void {
  if (!enabled) {
    throw new Error('source-health-score: fail-closed, source health gate disabled');
  }
  if (!score.healthy) {
    throw new Error(
      `source-health-score: ${score.sourceId} not healthy (score ${score.score}/${score.grade}): ${score.reasons.join(', ')}`,
    );
  }
}
