// 意义引擎自动化抖动口径 · 真接线新功能片 (liudi-new-s5w209-1225, 2026-12-25)
//
// 管"自动化获取重试等待的随机化本身怎样算、怎样验、防不防惊群":
// 与退避片分工——退避管失败后隔多久才许再跑,本片管抖动策略
// (full/equal/decorrelated/none)的确定性重算、上下界、种子锚、
// 分布有效性与多任务同刻碰撞(惊群),不拿随机数冒充可审计抖动。
// - 策略四类只认登记:full 落 [0,名义],equal 落 [名义/2,名义],
//   decorrelated 落 [基数,min(封顶,上次抖动后×3)],none 恒名义;
//   unknown 直接抛。名义等待逐次重算 min(封顶,基数×倍率^(n-1)),
//   声称名义不符逐件点名,不许把名义改小再抖。
// - 确定性种子:抖动量由种子摘要+尝试号哈希重算(FNV-1a 明标
//   不冒充签名),同种子同尝试恒同值可复现可审计;声称抖动后
//   等待与重算不符点名 deterministic-mismatch,中途换种子判
//   compromised 优先一切——换种子重抽不算抖动算作弊重排。
// - 参数须注入:策略/基数/封顶任一未注入判 incomplete 不垫判定,
//   不拿默认值冒充已定版排程;坏参数(非正/封顶小于基数/倍率
//   小于 1/门槛越界)直接抛。
// - Retry-After 是下限:抖动后等待恒不低于源方明示下限,低于
//   点名 below-retry-after-floor;下限超封顶时如实标
//   exceedsCapDueToRetryAfter,不把超封顶藏进抖动账。
// - 抖动须真有效:策略非 none 且样本≥3 却全部等于名义判
//   ineffective(挂名抖动);散布比/均值偏离门槛配置注入、未
//   注入恒 null 不判定,超限逐项点名。
// - 防惊群:批量同尝试号抖动后等待撞同值的占比如实报,碰撞
//   上限配置注入、未注入不判定,超限判 thundering-herd——
//   一千个任务同刻醒来打同一源,抖动等于没抖。
// - 用户面须会员开关:stage=user 没 membershipSwitchRef 不许
//   排程,开关只管资格不管抖动量。摘要变更 compromised 优先;
//   太旧 stale(上限注入才判);无条目 unknown-no-evidence。
// - 覆盖分母未注入恒 null;声明指纹重算对版;同资产双案点名;
//   凭证字段/未来时刻/序号断链直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   scheduleAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数,明标未独立核验,不进抖动冒充实测。

export type AutoAcquireJitterStage = 'lake' | 'catalog' | 'send-judge' | 'user';

export const AUTO_ACQUIRE_JITTER_STAGES: readonly AutoAcquireJitterStage[] = [
  'lake',
  'catalog',
  'send-judge',
  'user',
];

export type AutoAcquireJitterStrategy = 'full' | 'equal' | 'decorrelated' | 'none';

export const AUTO_ACQUIRE_JITTER_STRATEGIES: readonly AutoAcquireJitterStrategy[] = [
  'full',
  'equal',
  'decorrelated',
  'none',
];

export interface AutoAcquireJitterEntry {
  attemptNo: number;
  /** 声称的名义等待;与重算不符逐件点名。 */
  nominalDelayMs: number;
  /** 声称的抖动后等待;与种子重算不符逐件点名。 */
  jitteredDelayMs: number;
  /** 源方明示 Retry-After 下限;抖动后恒不低于它。 */
  retryAfterMs?: number;
  /** 本条所用种子摘要;与案级种子不符判 compromised。 */
  seedDigest?: string;
  evidenceRef: string;
  at: string;
}

export interface AutoAcquireJitterCase {
  jobId: string;
  assetRef: string;
  stage: AutoAcquireJitterStage;
  payloadDigest: string;
  currentDigest: string;
  /** 种子摘要锚;全程不变,换种子判 compromised。 */
  seedDigest: string;
  membershipSwitchRef?: string;
  entries: AutoAcquireJitterEntry[];
}

export interface AutoAcquireJitterConfig {
  strategy?: AutoAcquireJitterStrategy;
  baseDelayMs?: number;
  capDelayMs?: number;
  /** 倍率默认 2;小于 1 直接抛。 */
  multiplier?: number;
  /** 散布比 (max-min)/mean 下限;未注入恒 null 不判定。 */
  minSpreadRatio?: number;
  /** 抖动后均值相对名义均值偏离上限;未注入不判定。 */
  maxMeanDeviationRatio?: number;
  /** 批量同尝试号撞值占比上限;未注入不判定。 */
  maxCollisionRatio?: number;
  /** 最后一条太旧上限毫秒;未注入不判 stale。 */
  staleAfterMs?: number;
  expectedJobs?: number;
  declaredFingerprint?: string;
}

export type AutoAcquireJitterVerdict =
  | 'jittered'
  | 'incomplete'
  | 'out-of-bounds'
  | 'claim-mismatch'
  | 'ineffective'
  | 'compromised'
  | 'stale'
  | 'unknown-no-evidence';

export interface AutoAcquireJitterAssessment {
  enabled: boolean;
  jobId: string;
  verdict: AutoAcquireJitterVerdict;
  scheduleAllowed: boolean;
  entries: number;
  nominalDelaysMs: number[];
  expectedJitteredMs: number[];
  meanNominalMs: number | null;
  meanJitteredMs: number | null;
  spreadRatio: number | null;
  meanDeviationRatio: number | null;
  exceedsCapDueToRetryAfter: boolean;
  blockers: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireJitterSummary {
  enabled: boolean;
  total: number;
  jitteredJobIds: string[];
  incompleteJobIds: string[];
  outOfBoundsJobIds: string[];
  claimMismatchJobIds: string[];
  ineffectiveJobIds: string[];
  compromisedJobIds: string[];
  staleJobIds: string[];
  unknownJobIds: string[];
  /** 同尝试号抖动后等待撞值条目占比;无条目恒 null。 */
  collisionRatio: number | null;
  thunderingHerd: boolean;
  duplicateAssetRefs: string[];
  coverage: number | null;
  fingerprint: string;
  fingerprintMatches: boolean | null;
  blockers: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const AUTO_ACQUIRE_JITTER_SNAPSHOT = {
  defaultEnabled: false,
  stages: AUTO_ACQUIRE_JITTER_STAGES,
  strategies: AUTO_ACQUIRE_JITTER_STRATEGIES,
  parametersMustBeInjected: true,
  deterministicSeedHash: true,
  seedChangeIsCompromised: true,
  retryAfterIsFloor: true,
  ineffectiveJitterNamed: true,
  thunderingHerdChecked: true,
  membershipSwitchRequiredForUserStage: true,
  emptyIsPass: false,
  commanderReportedDoors: [220, 221, 222],
  independentlyVerified: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

const CREDENTIAL_KEY = /(credential|secret|password|token|api[-_]?key|raw[-_]?user)/i;

function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function positiveInt(value: number, name: string): number {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`auto-acquire-jitter: invalid ${name} ${value}`);
  }
  return value;
}

function ratioIn(value: number | undefined, name: string, max = 1): number | null {
  if (value === undefined) return null;
  if (!Number.isFinite(value) || value < 0 || value > max) {
    throw new Error(`auto-acquire-jitter: invalid ${name} ${value}`);
  }
  return value;
}

interface Resolved {
  strategy: AutoAcquireJitterStrategy;
  baseDelayMs: number;
  capDelayMs: number;
  multiplier: number;
}

/** 名义等待重算:min(封顶, 基数×倍率^(attemptNo-1))。 */
export function autoAcquireJitterNominal(
  attemptNo: number,
  baseDelayMs: number,
  capDelayMs: number,
  multiplier = 2,
): number {
  positiveInt(attemptNo, 'attemptNo');
  positiveInt(baseDelayMs, 'baseDelayMs');
  positiveInt(capDelayMs, 'capDelayMs');
  if (!Number.isFinite(multiplier) || multiplier < 1) {
    throw new Error(`auto-acquire-jitter: invalid multiplier ${multiplier}`);
  }
  let nominal = baseDelayMs;
  for (let i = 1; i < attemptNo; i += 1) {
    nominal = Math.round(nominal * multiplier);
    if (nominal >= capDelayMs) return capDelayMs;
  }
  return Math.min(capDelayMs, nominal);
}

/**
 * 确定性抖动重算:同种子摘要+尝试号恒同值。
 * decorrelated 须上次抖动后等待 prevJitteredMs(首条取基数)。
 */
export function autoAcquireJitterDelay(
  seedDigest: string,
  attemptNo: number,
  nominalDelayMs: number,
  strategy: AutoAcquireJitterStrategy,
  options: { baseDelayMs?: number; capDelayMs?: number; prevJitteredMs?: number } = {},
): number {
  if (!seedDigest || !seedDigest.trim()) throw new Error('auto-acquire-jitter: seedDigest required');
  positiveInt(attemptNo, 'attemptNo');
  positiveInt(nominalDelayMs, 'nominalDelayMs');
  if (!AUTO_ACQUIRE_JITTER_STRATEGIES.includes(strategy)) {
    throw new Error(`auto-acquire-jitter: unknown strategy ${strategy}`);
  }
  if (strategy === 'none') return nominalDelayMs;
  const fraction = fnv1a(`${seedDigest}#${attemptNo}`) / 0x100000000;
  if (strategy === 'full') return Math.floor(fraction * nominalDelayMs);
  if (strategy === 'equal') {
    const half = nominalDelayMs / 2;
    return Math.floor(half + fraction * half);
  }
  const base = positiveInt(options.baseDelayMs ?? nominalDelayMs, 'baseDelayMs');
  const cap = positiveInt(options.capDelayMs ?? nominalDelayMs, 'capDelayMs');
  const prev = options.prevJitteredMs ?? base;
  const high = Math.min(cap, Math.max(base, prev * 3));
  if (high <= base) return base;
  return base + Math.floor(fraction * (high - base + 1));
}

function boundsFor(
  strategy: AutoAcquireJitterStrategy,
  nominal: number,
  cfg: Resolved,
  prevExpected: number | null,
): { low: number; high: number } {
  if (strategy === 'full') return { low: 0, high: nominal };
  if (strategy === 'equal') return { low: Math.floor(nominal / 2), high: nominal };
  if (strategy === 'none') return { low: nominal, high: nominal };
  const prev = prevExpected ?? cfg.baseDelayMs;
  return {
    low: cfg.baseDelayMs,
    high: Math.min(cfg.capDelayMs, Math.max(cfg.baseDelayMs, prev * 3)),
  };
}

export function assessAutoAcquireJitter(
  input: AutoAcquireJitterCase,
  now: string,
  config: AutoAcquireJitterConfig = {},
  enabled = false,
): AutoAcquireJitterAssessment {
  if (!input.jobId || !input.jobId.trim()) throw new Error('auto-acquire-jitter: jobId required');
  if (!input.assetRef || !input.assetRef.trim()) {
    throw new Error(`auto-acquire-jitter: assetRef required for ${input.jobId}`);
  }
  if (!AUTO_ACQUIRE_JITTER_STAGES.includes(input.stage)) {
    throw new Error(`auto-acquire-jitter: invalid stage ${input.stage} for ${input.jobId}`);
  }
  if (!input.seedDigest || !input.seedDigest.trim()) {
    throw new Error(`auto-acquire-jitter: seedDigest required for ${input.jobId}`);
  }
  for (const key of Object.keys(input)) {
    if (CREDENTIAL_KEY.test(key)) throw new Error(`auto-acquire-jitter: credential field ${key} forbidden`);
  }
  const nowMs = Date.parse(now);
  if (!Number.isFinite(nowMs)) throw new Error(`auto-acquire-jitter: invalid now for ${input.jobId}`);
  const minSpreadRatio = ratioIn(config.minSpreadRatio, 'minSpreadRatio');
  const maxMeanDeviationRatio = ratioIn(config.maxMeanDeviationRatio, 'maxMeanDeviationRatio');
  ratioIn(config.maxCollisionRatio, 'maxCollisionRatio');
  const staleAfterMs =
    config.staleAfterMs === undefined ? null : positiveInt(config.staleAfterMs, 'staleAfterMs');
  if (config.strategy !== undefined && !AUTO_ACQUIRE_JITTER_STRATEGIES.includes(config.strategy)) {
    throw new Error(`auto-acquire-jitter: unknown strategy ${config.strategy}`);
  }
  if (config.baseDelayMs !== undefined) positiveInt(config.baseDelayMs, 'baseDelayMs');
  if (config.capDelayMs !== undefined) positiveInt(config.capDelayMs, 'capDelayMs');
  if (
    config.baseDelayMs !== undefined &&
    config.capDelayMs !== undefined &&
    config.capDelayMs < config.baseDelayMs
  ) {
    throw new Error('auto-acquire-jitter: capDelayMs below baseDelayMs');
  }
  const multiplier = config.multiplier ?? 2;
  if (!Number.isFinite(multiplier) || multiplier < 1) {
    throw new Error(`auto-acquire-jitter: invalid multiplier ${multiplier}`);
  }

  let prevMs = -Infinity;
  input.entries.forEach((entry, index) => {
    for (const key of Object.keys(entry)) {
      if (CREDENTIAL_KEY.test(key)) throw new Error(`auto-acquire-jitter: credential field ${key} forbidden`);
    }
    if (entry.attemptNo !== index + 1) {
      throw new Error(
        `auto-acquire-jitter: broken attempt chain at ${entry.attemptNo} for ${input.jobId}`,
      );
    }
    positiveInt(entry.nominalDelayMs, 'nominalDelayMs');
    if (!Number.isInteger(entry.jitteredDelayMs) || entry.jitteredDelayMs < 0) {
      throw new Error(`auto-acquire-jitter: invalid jitteredDelayMs for ${input.jobId}`);
    }
    if (entry.retryAfterMs !== undefined) positiveInt(entry.retryAfterMs, 'retryAfterMs');
    if (!entry.evidenceRef || !entry.evidenceRef.trim()) {
      throw new Error(`auto-acquire-jitter: evidenceRef required for ${input.jobId}`);
    }
    const atMs = Date.parse(entry.at);
    if (!Number.isFinite(atMs)) throw new Error(`auto-acquire-jitter: invalid entry at for ${input.jobId}`);
    if (atMs > nowMs) throw new Error(`auto-acquire-jitter: future entry for ${input.jobId}`);
    if (atMs < prevMs) throw new Error(`auto-acquire-jitter: entries out of order for ${input.jobId}`);
    prevMs = atMs;
  });

  const base = {
    enabled,
    jobId: input.jobId,
    entries: input.entries.length,
    delivered: false as const,
    accepted: false as const,
    price: null,
    chainClosed: false as const,
  };
  const empty = {
    nominalDelaysMs: [] as number[],
    expectedJitteredMs: [] as number[],
    meanNominalMs: null,
    meanJitteredMs: null,
    spreadRatio: null,
    meanDeviationRatio: null,
    exceedsCapDueToRetryAfter: false,
  };

  const seedChanged = input.entries.some(
    (entry) => entry.seedDigest !== undefined && entry.seedDigest !== input.seedDigest,
  );
  if (input.payloadDigest !== input.currentDigest || seedChanged) {
    return {
      ...base,
      ...empty,
      verdict: 'compromised',
      scheduleAllowed: false,
      blockers: [seedChanged ? 'seed-changed-compromised' : 'digest-mismatch-compromised'],
      passed: false,
    };
  }
  if (input.entries.length === 0) {
    return {
      ...base,
      ...empty,
      verdict: 'unknown-no-evidence',
      scheduleAllowed: false,
      blockers: ['no-evidence'],
      passed: false,
    };
  }
  if (config.strategy === undefined || config.baseDelayMs === undefined || config.capDelayMs === undefined) {
    const missing = [
      config.strategy === undefined ? 'strategy' : null,
      config.baseDelayMs === undefined ? 'baseDelayMs' : null,
      config.capDelayMs === undefined ? 'capDelayMs' : null,
    ].filter((name): name is string => name !== null);
    return {
      ...base,
      ...empty,
      verdict: 'incomplete',
      scheduleAllowed: false,
      blockers: missing.map((name) => `parameter-not-injected:${name}`),
      passed: false,
    };
  }

  const cfg: Resolved = {
    strategy: config.strategy,
    baseDelayMs: config.baseDelayMs,
    capDelayMs: config.capDelayMs,
    multiplier,
  };
  const blockers: string[] = [];
  const nominalDelaysMs: number[] = [];
  const expectedJitteredMs: number[] = [];
  let exceedsCapDueToRetryAfter = false;
  let outOfBounds = false;
  let claimMismatch = false;
  let prevExpected: number | null = null;

  for (const entry of input.entries) {
    const nominal = autoAcquireJitterNominal(entry.attemptNo, cfg.baseDelayMs, cfg.capDelayMs, multiplier);
    nominalDelaysMs.push(nominal);
    if (entry.nominalDelayMs !== nominal) {
      claimMismatch = true;
      blockers.push(`nominal-mismatch#${entry.attemptNo}`);
    }
    const recomputed = autoAcquireJitterDelay(input.seedDigest, entry.attemptNo, nominal, cfg.strategy, {
      baseDelayMs: cfg.baseDelayMs,
      capDelayMs: cfg.capDelayMs,
      prevJitteredMs: prevExpected ?? cfg.baseDelayMs,
    });
    const expected = Math.max(recomputed, entry.retryAfterMs ?? 0);
    expectedJitteredMs.push(expected);
    if (entry.retryAfterMs !== undefined && entry.retryAfterMs > cfg.capDelayMs) {
      exceedsCapDueToRetryAfter = true;
    }
    if (entry.jitteredDelayMs !== expected) {
      claimMismatch = true;
      blockers.push(`deterministic-mismatch#${entry.attemptNo}`);
    }
    const bounds = boundsFor(cfg.strategy, nominal, cfg, prevExpected);
    const high = Math.max(bounds.high, entry.retryAfterMs ?? 0);
    if (entry.jitteredDelayMs < bounds.low || entry.jitteredDelayMs > high) {
      outOfBounds = true;
      blockers.push(`out-of-bounds#${entry.attemptNo}`);
    }
    if (entry.retryAfterMs !== undefined && entry.jitteredDelayMs < entry.retryAfterMs) {
      outOfBounds = true;
      blockers.push(`below-retry-after-floor#${entry.attemptNo}`);
    }
    prevExpected = expected;
  }

  const jittered = input.entries.map((entry) => entry.jitteredDelayMs);
  const meanNominalMs = nominalDelaysMs.reduce((sum, value) => sum + value, 0) / nominalDelaysMs.length;
  const meanJitteredMs = jittered.reduce((sum, value) => sum + value, 0) / jittered.length;
  const spreadRatio =
    meanJitteredMs === 0 ? null : (Math.max(...jittered) - Math.min(...jittered)) / meanJitteredMs;
  const meanDeviationRatio =
    meanNominalMs === 0 ? null : Math.abs(meanJitteredMs - meanNominalMs) / meanNominalMs;

  let ineffective = false;
  if (
    cfg.strategy !== 'none' &&
    input.entries.length >= 3 &&
    input.entries.every((entry, index) => entry.jitteredDelayMs === nominalDelaysMs[index])
  ) {
    ineffective = true;
    blockers.push('ineffective-jitter');
  }
  if (minSpreadRatio !== null && (spreadRatio === null || spreadRatio < minSpreadRatio)) {
    ineffective = true;
    blockers.push('insufficient-spread');
  }
  if (
    maxMeanDeviationRatio !== null &&
    meanDeviationRatio !== null &&
    meanDeviationRatio > maxMeanDeviationRatio
  ) {
    blockers.push('mean-deviation-excess');
  }
  const hasSwitch = Boolean(input.membershipSwitchRef && input.membershipSwitchRef.trim());
  if (input.stage === 'user' && !hasSwitch) blockers.push('missing-membership-switch');

  const lastMs = Date.parse(input.entries[input.entries.length - 1].at);
  const stale = staleAfterMs !== null && nowMs - lastMs > staleAfterMs;
  if (stale) blockers.push('stale');

  const verdict: AutoAcquireJitterVerdict = outOfBounds
    ? 'out-of-bounds'
    : claimMismatch
      ? 'claim-mismatch'
      : ineffective
        ? 'ineffective'
        : stale
          ? 'stale'
          : 'jittered';
  const passed = enabled && verdict === 'jittered' && blockers.length === 0;
  return {
    ...base,
    verdict,
    scheduleAllowed: passed,
    nominalDelaysMs,
    expectedJitteredMs,
    meanNominalMs,
    meanJitteredMs,
    spreadRatio,
    meanDeviationRatio,
    exceedsCapDueToRetryAfter,
    blockers,
    passed,
  };
}

export function assertAutoAcquireJitter(
  input: AutoAcquireJitterCase,
  now: string,
  config: AutoAcquireJitterConfig = {},
  enabled = false,
): AutoAcquireJitterAssessment {
  const assessment = assessAutoAcquireJitter(input, now, config, enabled);
  if (!assessment.passed) {
    throw new Error(
      `auto-acquire-jitter: ${input.jobId} not passed (${assessment.verdict}: ${assessment.blockers.join(',')})`,
    );
  }
  return assessment;
}

export function summarizeAutoAcquireJitter(
  cases: AutoAcquireJitterCase[],
  now: string,
  config: AutoAcquireJitterConfig = {},
  enabled = false,
): AutoAcquireJitterSummary {
  const assessments = cases.map((item) => assessAutoAcquireJitter(item, now, config, enabled));
  const byVerdict = (verdict: AutoAcquireJitterVerdict) =>
    assessments.filter((item) => item.verdict === verdict).map((item) => item.jobId);

  const assetCounts = new Map<string, number>();
  for (const item of cases) assetCounts.set(item.assetRef, (assetCounts.get(item.assetRef) ?? 0) + 1);
  const duplicateAssetRefs = [...assetCounts.entries()]
    .filter(([, count]) => count > 1)
    .map(([assetRef]) => assetRef)
    .sort();

  // 惊群:同尝试号下抖动后等待撞同值的条目占比。
  const valueCounts = new Map<string, number>();
  let totalEntries = 0;
  for (const item of cases) {
    for (const entry of item.entries) {
      totalEntries += 1;
      const key = `${entry.attemptNo}:${entry.jitteredDelayMs}`;
      valueCounts.set(key, (valueCounts.get(key) ?? 0) + 1);
    }
  }
  let colliding = 0;
  for (const item of cases) {
    for (const entry of item.entries) {
      if ((valueCounts.get(`${entry.attemptNo}:${entry.jitteredDelayMs}`) ?? 0) > 1) colliding += 1;
    }
  }
  const collisionRatio = totalEntries === 0 ? null : colliding / totalEntries;
  const maxCollisionRatio = ratioIn(config.maxCollisionRatio, 'maxCollisionRatio');
  const thunderingHerd =
    maxCollisionRatio !== null && collisionRatio !== null && collisionRatio > maxCollisionRatio;

  const fingerprint = fnv1a(
    assessments.map((item) => `${item.jobId}:${item.verdict}:${item.entries}`).sort().join('|'),
  )
    .toString(16)
    .padStart(8, '0');
  const blockers: string[] = [];
  if (cases.length === 0) blockers.push('empty-batch');
  if (duplicateAssetRefs.length > 0) blockers.push('duplicate-asset');
  if (thunderingHerd) blockers.push('thundering-herd');
  const fingerprintMatches =
    config.declaredFingerprint === undefined ? null : config.declaredFingerprint === fingerprint;
  if (fingerprintMatches === false) blockers.push('fingerprint-mismatch');
  const coverage =
    config.expectedJobs === undefined
      ? null
      : cases.length / positiveInt(config.expectedJobs, 'expectedJobs');

  const passed =
    enabled &&
    cases.length > 0 &&
    assessments.every((item) => item.passed) &&
    blockers.length === 0;
  return {
    enabled,
    total: cases.length,
    jitteredJobIds: byVerdict('jittered'),
    incompleteJobIds: byVerdict('incomplete'),
    outOfBoundsJobIds: byVerdict('out-of-bounds'),
    claimMismatchJobIds: byVerdict('claim-mismatch'),
    ineffectiveJobIds: byVerdict('ineffective'),
    compromisedJobIds: byVerdict('compromised'),
    staleJobIds: byVerdict('stale'),
    unknownJobIds: byVerdict('unknown-no-evidence'),
    collisionRatio,
    thunderingHerd,
    duplicateAssetRefs,
    coverage,
    fingerprint,
    fingerprintMatches,
    blockers,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
