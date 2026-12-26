// 意义引擎源抽样口径 · 真接线新功能片 (liudi-new-s2w130-1225, 2026-12-25)
//
// 管"一个源这一趟样本是怎么抽出来的、抽得成不成立":与分层
// 分工——分层管总体分几层/各层样本占比对不对版,本片管抽样
// 方法本身(概率抽样还是方便样本)、抽样框、入选概率、应答与
// 替补账;与选择分工——选择管源与源选谁,本片管单源内部
// 样本单位怎么入选;与证据/校准分工——那两片管样本证据与
// 偏差校准,本片管样本生成过程可不可复现、代表性成不成立。
// - 方法先分概率/非概率:simple-random/systematic/
//   stratified-random/cluster 为概率抽样,须 frameRef(抽样框
//   指针)+seedRef(随机种子指针)双齐才可复现,缺一判
//   unverifiable 不冒充随机;convenience/quota 为非概率样本,
//   恒判 nonprobability 不许 passed——方便样本再大也不冒充
//   全域代表;unknown 方法恒挡,不猜。
// - 入选概率逐件登记:概率抽样每件 inclusionProbability 须
//   在 (0,1],缺失逐件点名;权重=1/p 如实报,最大/最小权重比
//   超 maxWeightRatio(可配)判 skewed——概率悬殊说明结论被
//   高权重单位绑架。simple-random 另查等概率:权重比超
//   equalProbabilityTolerance(可配,默认 1 即严格等概率)
//   点名 unequal-probability,不拿不等概率冒充简单随机。
// - 抽样框与计划对账:frameSize/plannedSampleSize 须正整数,
//   无放回(withReplacement=false,默认)计划不得超过框、
//   同一 unitId 重复入选逐件点名 duplicate 不双计;有放回
//   须明标 withReplacement=true,重复如实报不判缺陷。
// - 应答账分开数:outcome 五类 responded/refused/
//   unreachable/ineligible/pending 逐类计数;应答率分母只算
//   合格已决单位(入选-不合格-待决),分母零恒 null 不垫;
//   pending>0 判 incomplete 未决不冒充终局;应答率低于
//   minResponseRate(可配)判 low-response——拒答/失联太多,
//   样本再随机也被无应答偏差吃掉。实际应答数低于
//   minAchievedSample(可配)或计划完成率低于
//   minCompletionRatio(可配)判 underachieved。
// - 替补有账:replacementFor 须指向本批一件 refused/
//   unreachable 单位,替补已应答/不合格/不存在/一对多替补
//   直接抛;替补率(替补数/入选数)超 maxReplacementRatio
//   (可配)判 over-replaced——替补太多,原抽样设计已名存实亡。
// - 摘要实查:每件 digest 须 64 位十六进制,坏形直接抛;
//   observedDigest 注入且不符判 compromised 优先一切,
//   篡改单位逐件点名,无整治计划不许 passed。
// - 新鲜度:selectedAt 未来时刻直接抛;最新入选距 now 超
//   staleMs(可配)判 stale——抽样账再齐,太旧不冒充现况。
// - 证据必填防混账:每件须 unitId+sourceId+evidenceRef,
//   异源混入直接抛,不拿别源样本垫本源的账。声明入选/
//   应答总数注入时逐数对版,不等点名 total-mismatch,
//   未注入恒 null 不垫判定。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常
//   (方法/应答率/权重照常点名)但 fetchAllowed 恒 false、
//   passed 恒 false、断言恒抛,不垫放行。
// - 本片只判读抽样不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进抽样账
//   冒充实测。

export type SourceSamplingMethod =
  | 'simple-random'
  | 'systematic'
  | 'stratified-random'
  | 'cluster'
  | 'convenience'
  | 'quota'
  | 'unknown';

export type SourceSampleOutcome =
  | 'responded'
  | 'refused'
  | 'unreachable'
  | 'ineligible'
  | 'pending';

export interface SourceSampleDraw {
  unitId: string;
  sourceId: string;
  outcome: SourceSampleOutcome;
  /** 入选概率 (0,1];概率抽样必填,缺失逐件点名。 */
  inclusionProbability?: number;
  /** 替补指向:本批一件 refused/unreachable 单位的 unitId。 */
  replacementFor?: string;
  digest: string;
  observedDigest?: string;
  selectedAt: string;
  evidenceRef: string;
}

export interface SourceSamplingInput {
  sourceId: string;
  method: SourceSamplingMethod;
  /** 抽样框大小,正整数。 */
  frameSize: number;
  /** 计划样本量,正整数;无放回不得超过 frameSize。 */
  plannedSampleSize: number;
  /** 有放回抽样须明标;默认 false(无放回,重复入选是缺陷)。 */
  withReplacement?: boolean;
  /** 抽样框指针;概率抽样必填。 */
  frameRef?: string;
  /** 随机种子指针;概率抽样必填,缺失不可复现。 */
  seedRef?: string;
  draws: SourceSampleDraw[];
  declaredSelectedTotal?: number;
  declaredRespondedTotal?: number;
  now: string;
}

export interface SourceSamplingConfig {
  /** 应答率下限 0..1,可配;未注入不判定 low-response。 */
  minResponseRate?: number;
  /** 实际应答数下限,可配非负整数;未注入不判定。 */
  minAchievedSample?: number;
  /** 计划完成率(应答/计划)下限 0..1,可配;未注入不判定。 */
  minCompletionRatio?: number;
  /** 最大/最小权重比上限,可配 >=1;未注入不判定 skewed。 */
  maxWeightRatio?: number;
  /** simple-random 等概率容忍权重比,可配 >=1;默认 1 严格等概率。 */
  equalProbabilityTolerance?: number;
  /** 替补率上限 0..1,可配;未注入不判定 over-replaced。 */
  maxReplacementRatio?: number;
  /** 最新入选陈旧线毫秒,可配正整数;未注入不判定 stale。 */
  staleMs?: number;
}

export type SourceSamplingState =
  | 'sound'
  | 'nonprobability'
  | 'unverifiable'
  | 'duplicate-selection'
  | 'incomplete'
  | 'low-response'
  | 'underachieved'
  | 'over-replaced'
  | 'skewed'
  | 'stale'
  | 'compromised'
  | 'insufficient-data';

export interface SourceSamplingSummary {
  enabled: boolean;
  sourceId: string;
  method: SourceSamplingMethod;
  isProbabilityMethod: boolean;
  state: SourceSamplingState;
  frameSize: number;
  plannedSampleSize: number;
  withReplacement: boolean;
  selectedCount: number;
  uniqueUnitCount: number;
  duplicateUnitIds: string[];
  respondedCount: number;
  refusedCount: number;
  unreachableCount: number;
  ineligibleCount: number;
  pendingCount: number;
  /** 应答/(入选-不合格-待决);分母零恒 null。 */
  responseRate: number | null;
  /** 应答/计划;计划为零不可能(正整数校验),恒可算。 */
  completionRatio: number;
  /** 入选/抽样框;框为零不可能(正整数校验),恒可算。 */
  samplingFraction: number;
  replacementCount: number;
  /** 替补/入选;入选为零恒 null。 */
  replacementRatio: number | null;
  missingProbabilityUnitIds: string[];
  /** 最大/最小权重(1/p)比;可算权重少于 2 个恒 null。 */
  weightRatio: number | null;
  declaredSelectedTotal: number | null;
  declaredRespondedTotal: number | null;
  selectedTotalMatches: boolean | null;
  respondedTotalMatches: boolean | null;
  compromisedUnitIds: string[];
  newestSelectedAt: string | null;
  blockers: string[];
  fetchAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface SourceSamplingBatchSummary {
  enabled: boolean;
  total: number;
  soundSourceIds: string[];
  nonprobabilitySourceIds: string[];
  unverifiableSourceIds: string[];
  duplicateSourceIds: string[];
  incompleteSourceIds: string[];
  lowResponseSourceIds: string[];
  underachievedSourceIds: string[];
  overReplacedSourceIds: string[];
  skewedSourceIds: string[];
  staleSourceIds: string[];
  compromisedSourceIds: string[];
  insufficientSourceIds: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const SOURCE_SAMPLING_SNAPSHOT = {
  defaultEnabled: false,
  probabilityMethods: [
    'simple-random',
    'systematic',
    'stratified-random',
    'cluster',
  ],
  nonprobabilityMethods: ['convenience', 'quota'],
  nonprobabilityCanPass: false,
  seedAndFrameRequiredForProbability: true,
  defaultWithReplacement: false,
  duplicateWithoutReplacementAllowed: false,
  pendingCountsAsFinal: false,
  evidenceRequired: true,
  emptyIsPass: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
  commanderReportedDoorsUnverified: [220, 221, 222],
} as const;

const DIGEST_RE = /^[0-9a-f]{64}$/i;
const PROBABILITY_METHODS: ReadonlySet<string> = new Set([
  'simple-random',
  'systematic',
  'stratified-random',
  'cluster',
]);
const METHODS: ReadonlySet<string> = new Set([
  ...PROBABILITY_METHODS,
  'convenience',
  'quota',
  'unknown',
]);
const OUTCOMES: ReadonlySet<string> = new Set([
  'responded',
  'refused',
  'unreachable',
  'ineligible',
  'pending',
]);

function requireNonEmpty(value: unknown, name: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`${name} must be a non-empty string`);
  }
  return value;
}

function requirePositiveInt(value: unknown, name: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    throw new Error(`${name} must be a positive integer`);
  }
  return value;
}

function requireCount(value: unknown, name: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new Error(`${name} must be a non-negative integer`);
  }
  return value;
}

function parseTime(value: unknown, name: string): number {
  const text = requireNonEmpty(value, name);
  const ms = Date.parse(text);
  if (!Number.isFinite(ms)) throw new Error(`${name} must be a valid timestamp`);
  return ms;
}

function ratioConfig(value: number | undefined, name: string): void {
  if (value === undefined) return;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1) {
    throw new Error(`${name} must be within 0..1`);
  }
}

function validateConfig(
  config: SourceSamplingConfig,
): SourceSamplingConfig & { equalProbabilityTolerance: number } {
  ratioConfig(config.minResponseRate, 'minResponseRate');
  ratioConfig(config.minCompletionRatio, 'minCompletionRatio');
  ratioConfig(config.maxReplacementRatio, 'maxReplacementRatio');
  if (config.minAchievedSample !== undefined) {
    requireCount(config.minAchievedSample, 'minAchievedSample');
  }
  if (config.maxWeightRatio !== undefined) {
    const v = config.maxWeightRatio;
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 1) {
      throw new Error('maxWeightRatio must be >= 1');
    }
  }
  const equalProbabilityTolerance = config.equalProbabilityTolerance ?? 1;
  if (
    typeof equalProbabilityTolerance !== 'number' ||
    !Number.isFinite(equalProbabilityTolerance) ||
    equalProbabilityTolerance < 1
  ) {
    throw new Error('equalProbabilityTolerance must be >= 1');
  }
  if (config.staleMs !== undefined) {
    if (!Number.isInteger(config.staleMs) || config.staleMs < 1) {
      throw new Error('staleMs must be a positive integer');
    }
  }
  return { ...config, equalProbabilityTolerance };
}

export function summarizeSourceSampling(
  input: SourceSamplingInput,
  config: SourceSamplingConfig = {},
  enabled = false,
): SourceSamplingSummary {
  const cfg = validateConfig(config);
  const sourceId = requireNonEmpty(input?.sourceId, 'sourceId');
  const nowMs = parseTime(input?.now, 'now');
  if (!METHODS.has(input?.method)) {
    throw new Error(`method must be a known sampling method: ${String(input?.method)}`);
  }
  const method = input.method;
  const isProbabilityMethod = PROBABILITY_METHODS.has(method);
  const frameSize = requirePositiveInt(input?.frameSize, 'frameSize');
  const plannedSampleSize = requirePositiveInt(
    input?.plannedSampleSize,
    'plannedSampleSize',
  );
  const withReplacement = input.withReplacement === true;
  if (!withReplacement && plannedSampleSize > frameSize) {
    throw new Error('plannedSampleSize exceeds frameSize without replacement');
  }
  if (!Array.isArray(input?.draws)) throw new Error('draws must be an array');
  const declaredSelectedTotal =
    input.declaredSelectedTotal === undefined
      ? null
      : requireCount(input.declaredSelectedTotal, 'declaredSelectedTotal');
  const declaredRespondedTotal =
    input.declaredRespondedTotal === undefined
      ? null
      : requireCount(input.declaredRespondedTotal, 'declaredRespondedTotal');

  const byUnit = new Map<string, SourceSampleDraw>();
  const duplicateUnitIds: string[] = [];
  const compromisedUnitIds: string[] = [];
  const missingProbabilityUnitIds: string[] = [];
  const weights: number[] = [];
  let newestMs: number | null = null;
  let newestSelectedAt: string | null = null;

  for (const draw of input.draws) {
    const unitId = requireNonEmpty(draw?.unitId, 'unitId');
    if (requireNonEmpty(draw?.sourceId, 'draw.sourceId') !== sourceId) {
      throw new Error(`draw ${unitId} belongs to another source`);
    }
    requireNonEmpty(draw?.evidenceRef, 'evidenceRef');
    if (!OUTCOMES.has(draw?.outcome)) {
      throw new Error(`draw ${unitId} outcome must be a known outcome`);
    }
    if (byUnit.has(unitId)) {
      if (!duplicateUnitIds.includes(unitId)) duplicateUnitIds.push(unitId);
    } else {
      byUnit.set(unitId, draw);
    }
    if (draw.inclusionProbability === undefined) {
      if (isProbabilityMethod) missingProbabilityUnitIds.push(unitId);
    } else {
      const p = draw.inclusionProbability;
      if (typeof p !== 'number' || !Number.isFinite(p) || p <= 0 || p > 1) {
        throw new Error(`draw ${unitId} inclusionProbability must be within (0,1]`);
      }
      weights.push(1 / p);
    }
    const digest = requireNonEmpty(draw?.digest, 'digest');
    if (!DIGEST_RE.test(digest)) {
      throw new Error(`draw ${unitId} digest must be 64 hex chars`);
    }
    if (draw.observedDigest !== undefined) {
      const observed = requireNonEmpty(draw.observedDigest, 'observedDigest');
      if (!DIGEST_RE.test(observed)) {
        throw new Error(`draw ${unitId} observedDigest must be 64 hex chars`);
      }
      if (observed.toLowerCase() !== digest.toLowerCase()) {
        compromisedUnitIds.push(unitId);
      }
    }
    const selectedMs = parseTime(draw?.selectedAt, 'selectedAt');
    if (selectedMs > nowMs) {
      throw new Error(`draw ${unitId} selectedAt is in the future`);
    }
    if (newestMs === null || selectedMs > newestMs) {
      newestMs = selectedMs;
      newestSelectedAt = draw.selectedAt;
    }
  }

  // 替补账:指向须存在、须为 refused/unreachable、一对一。
  const replacedTargets = new Set<string>();
  let replacementCount = 0;
  for (const draw of input.draws) {
    if (draw.replacementFor === undefined) continue;
    replacementCount += 1;
    const targetId = requireNonEmpty(draw.replacementFor, 'replacementFor');
    if (targetId === draw.unitId) {
      throw new Error(`draw ${draw.unitId} cannot replace itself`);
    }
    const target = byUnit.get(targetId);
    if (!target) {
      throw new Error(`draw ${draw.unitId} replaces unknown unit ${targetId}`);
    }
    if (target.outcome !== 'refused' && target.outcome !== 'unreachable') {
      throw new Error(
        `draw ${draw.unitId} replaces ${targetId} whose outcome is ${target.outcome}`,
      );
    }
    if (replacedTargets.has(targetId)) {
      throw new Error(`unit ${targetId} is replaced more than once`);
    }
    replacedTargets.add(targetId);
  }

  const selectedCount = input.draws.length;
  const count = (outcome: SourceSampleOutcome) =>
    input.draws.filter((d) => d.outcome === outcome).length;
  const respondedCount = count('responded');
  const refusedCount = count('refused');
  const unreachableCount = count('unreachable');
  const ineligibleCount = count('ineligible');
  const pendingCount = count('pending');

  const responseDenominator = selectedCount - ineligibleCount - pendingCount;
  const responseRate =
    responseDenominator <= 0 ? null : respondedCount / responseDenominator;
  const completionRatio = respondedCount / plannedSampleSize;
  const samplingFraction = selectedCount / frameSize;
  const replacementRatio =
    selectedCount === 0 ? null : replacementCount / selectedCount;
  const weightRatio =
    weights.length < 2 ? null : Math.max(...weights) / Math.min(...weights);

  const selectedTotalMatches =
    declaredSelectedTotal === null ? null : selectedCount === declaredSelectedTotal;
  const respondedTotalMatches =
    declaredRespondedTotal === null
      ? null
      : respondedCount === declaredRespondedTotal;

  const blockers: string[] = [];
  if (compromisedUnitIds.length > 0) {
    blockers.push(`compromised:${compromisedUnitIds.join(',')}`);
  }
  if (method === 'unknown') blockers.push('unknown-method');
  if (!isProbabilityMethod && method !== 'unknown') {
    blockers.push(`nonprobability:${method}`);
  }
  if (isProbabilityMethod) {
    if (!input.frameRef || input.frameRef.trim() === '') {
      blockers.push('missing-frame-ref');
    }
    if (!input.seedRef || input.seedRef.trim() === '') {
      blockers.push('missing-seed-ref');
    }
    if (missingProbabilityUnitIds.length > 0) {
      blockers.push(
        `missing-inclusion-probability:${missingProbabilityUnitIds.join(',')}`,
      );
    }
  }
  if (!withReplacement && duplicateUnitIds.length > 0) {
    blockers.push(`duplicate-selection:${duplicateUnitIds.join(',')}`);
  }
  if (selectedCount === 0) blockers.push('no-draws');
  if (pendingCount > 0) blockers.push(`pending:${pendingCount}`);
  if (
    cfg.minResponseRate !== undefined &&
    responseRate !== null &&
    responseRate < cfg.minResponseRate
  ) {
    blockers.push(`low-response:${responseRate}<${cfg.minResponseRate}`);
  }
  if (
    cfg.minAchievedSample !== undefined &&
    respondedCount < cfg.minAchievedSample
  ) {
    blockers.push(
      `underachieved-sample:${respondedCount}<${cfg.minAchievedSample}`,
    );
  }
  if (
    cfg.minCompletionRatio !== undefined &&
    completionRatio < cfg.minCompletionRatio
  ) {
    blockers.push(
      `underachieved-completion:${completionRatio}<${cfg.minCompletionRatio}`,
    );
  }
  if (
    cfg.maxReplacementRatio !== undefined &&
    replacementRatio !== null &&
    replacementRatio > cfg.maxReplacementRatio
  ) {
    blockers.push(
      `over-replaced:${replacementRatio}>${cfg.maxReplacementRatio}`,
    );
  }
  if (
    cfg.maxWeightRatio !== undefined &&
    weightRatio !== null &&
    weightRatio > cfg.maxWeightRatio
  ) {
    blockers.push(`weight-ratio:${weightRatio}>${cfg.maxWeightRatio}`);
  }
  if (
    method === 'simple-random' &&
    weightRatio !== null &&
    weightRatio > cfg.equalProbabilityTolerance
  ) {
    blockers.push(
      `unequal-probability:${weightRatio}>${cfg.equalProbabilityTolerance}`,
    );
  }
  if (selectedTotalMatches === false) blockers.push('selected-total-mismatch');
  if (respondedTotalMatches === false) blockers.push('responded-total-mismatch');
  const isStale =
    cfg.staleMs !== undefined &&
    newestMs !== null &&
    nowMs - newestMs > cfg.staleMs;
  if (isStale) blockers.push('stale');

  let state: SourceSamplingState;
  if (compromisedUnitIds.length > 0) state = 'compromised';
  else if (selectedCount === 0) state = 'insufficient-data';
  else if (!withReplacement && duplicateUnitIds.length > 0) {
    state = 'duplicate-selection';
  } else if (!isProbabilityMethod) state = 'nonprobability';
  else if (
    blockers.some(
      (b) =>
        b === 'missing-frame-ref' ||
        b === 'missing-seed-ref' ||
        b.startsWith('missing-inclusion-probability:'),
    )
  ) {
    state = 'unverifiable';
  } else if (pendingCount > 0) state = 'incomplete';
  else if (blockers.some((b) => b.startsWith('low-response:'))) {
    state = 'low-response';
  } else if (blockers.some((b) => b.startsWith('underachieved-'))) {
    state = 'underachieved';
  } else if (blockers.some((b) => b.startsWith('over-replaced:'))) {
    state = 'over-replaced';
  } else if (
    blockers.some(
      (b) => b.startsWith('weight-ratio:') || b.startsWith('unequal-probability:'),
    )
  ) {
    state = 'skewed';
  } else if (isStale) state = 'stale';
  else if (blockers.length > 0) state = 'insufficient-data';
  else state = 'sound';

  const passed = enabled && state === 'sound' && blockers.length === 0;
  return {
    enabled,
    sourceId,
    method,
    isProbabilityMethod,
    state,
    frameSize,
    plannedSampleSize,
    withReplacement,
    selectedCount,
    uniqueUnitCount: byUnit.size,
    duplicateUnitIds,
    respondedCount,
    refusedCount,
    unreachableCount,
    ineligibleCount,
    pendingCount,
    responseRate,
    completionRatio,
    samplingFraction,
    replacementCount,
    replacementRatio,
    missingProbabilityUnitIds,
    weightRatio,
    declaredSelectedTotal,
    declaredRespondedTotal,
    selectedTotalMatches,
    respondedTotalMatches,
    compromisedUnitIds,
    newestSelectedAt,
    blockers,
    fetchAllowed: passed,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceSamplingPassed(
  summary: SourceSamplingSummary,
): void {
  if (!summary.enabled) {
    throw new Error('source-sampling is disabled (fail-closed)');
  }
  if (!summary.passed) {
    throw new Error(
      `source-sampling not passed: state=${summary.state} blockers=${summary.blockers.join(';')}`,
    );
  }
}

export function summarizeSourceSamplingBatch(
  inputs: SourceSamplingInput[],
  config: SourceSamplingConfig = {},
  enabled = false,
): SourceSamplingBatchSummary {
  if (!Array.isArray(inputs)) throw new Error('inputs must be an array');
  const summaries = inputs.map((input) =>
    summarizeSourceSampling(input, config, enabled),
  );
  const ids = (state: SourceSamplingState) =>
    summaries.filter((s) => s.state === state).map((s) => s.sourceId);
  return {
    enabled,
    total: summaries.length,
    soundSourceIds: ids('sound'),
    nonprobabilitySourceIds: ids('nonprobability'),
    unverifiableSourceIds: ids('unverifiable'),
    duplicateSourceIds: ids('duplicate-selection'),
    incompleteSourceIds: ids('incomplete'),
    lowResponseSourceIds: ids('low-response'),
    underachievedSourceIds: ids('underachieved'),
    overReplacedSourceIds: ids('over-replaced'),
    skewedSourceIds: ids('skewed'),
    staleSourceIds: ids('stale'),
    compromisedSourceIds: ids('compromised'),
    insufficientSourceIds: ids('insufficient-data'),
    passed:
      enabled && summaries.length > 0 && summaries.every((s) => s.passed),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
