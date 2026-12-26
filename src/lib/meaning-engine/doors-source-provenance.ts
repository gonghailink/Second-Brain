// 意义引擎源溯源口径 · 真接线新功能片 (liudi-new-s2w120-1225, 2026-12-25)
//
// 管"一扇源的数据从哪来、经谁的手、变成现在这样,链路成不成立":
// 与证据/置信片分工——证据管支撑件本身,置信管成功率下界,
// 本片管溯源链本身:阶段序、摘要衔接、断链/分叉/篡改、独立见证。
// 链上写了几步不算数:上一步输出摘要须等于下一步输入摘要,
// 非变换阶段改了摘要就是无解释变更,同父两子是分叉不双计,
// 自证不算独立见证,缺阶段不冒充全程可溯。
// - 阶段七类登记且有序:origin→collection→transport→transform→
//   storage→publication→verification;阶段外抛,倒退逐件点名。
//   首步须 origin,末步须 verification;必备阶段可配注入,
//   缺哪段逐段点名 missingStages,覆盖率如实报不垫。
// - 每步须 stepId+actorId+occurredAt+64 位 outputDigest;
//   除 origin 外须 inputDigest 且与上一步 outputDigest 全等,
//   不等判断链 broken-chain;origin 带 input 逐件点名。
//   parentStepId 须指向紧邻上一步,孤儿/跳步/同父分叉逐件点名。
// - 摘要防篡改:observedOutputDigest 与声明不符判 compromised
//   优先一切;transport/storage/publication/verification 等
//   非变换阶段 output≠input 为无解释变更,同样 compromised。
//   transform 须 methodRef 说明怎么变的,origin 须 originRef。
// - 独立见证:attestorId 与 actorId 相同为自证不计数并点名,
//   见证时刻早于发生/在未来不采信;见证覆盖按全部步算。
//   verification 步执行人须不同于 collection/transform 执行人,
//   自己验自己采自己变的不算独立核验。
// - 时序:步时刻只进不退(倒序抛)、不在未来;相邻间隔超上限
//   逐段点名 gap,末步太旧判 stale——旧链不撑今天的结论。
// - 判定分开:篡改 compromised > 断链 broken-chain > 步数不足
//   insufficient-data > 末步太旧 stale > 缺阶段/缺件/见证或
//   执行人不足 incomplete > 全过 complete。门槛全可配,坏配置抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常但
//   fetchAllowed 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读溯源链不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进溯源账。

export type SourceProvenanceStage =
  | 'origin'
  | 'collection'
  | 'transport'
  | 'transform'
  | 'storage'
  | 'publication'
  | 'verification';

export interface SourceProvenanceStep {
  stepId: string;
  sourceId: string;
  stage: SourceProvenanceStage;
  actorId: string;
  occurredAt: string;
  /** 输入摘要;origin 须为空,其余须等于上一步输出。 */
  inputDigest?: string | null;
  /** 输出摘要 64 位十六进制。 */
  outputDigest: string;
  /** 实查输出摘要;与声明不符判篡改。 */
  observedOutputDigest?: string | null;
  /** 父步,须指向紧邻上一步。 */
  parentStepId?: string | null;
  /** transform 阶段必填:变换方法引用。 */
  methodRef?: string | null;
  /** origin 阶段必填:源头出处引用。 */
  originRef?: string | null;
  attestorId?: string | null;
  attestedAt?: string | null;
}

export interface SourceProvenanceInput {
  sourceId: string;
  steps: SourceProvenanceStep[];
  remediationPlanRef?: string | null;
  now: string;
}

export interface SourceProvenanceConfig {
  minSteps?: number;
  requiredStages?: SourceProvenanceStage[];
  minDistinctActors?: number;
  minAttestationCoverage?: number;
  maxStepGapMs?: number;
  maxLastStepAgeMs?: number;
}

export type SourceProvenanceVerdict =
  | 'complete'
  | 'incomplete'
  | 'broken-chain'
  | 'stale'
  | 'compromised'
  | 'insufficient-data';

export interface SourceProvenanceSummary {
  enabled: boolean;
  sourceId: string;
  verdict: SourceProvenanceVerdict;
  fetchAllowed: boolean;
  stepCount: number;
  distinctStageCount: number;
  /** 必备阶段覆盖率;必备清单恒有分母不垫。 */
  stageCoverage: number;
  missingStages: SourceProvenanceStage[];
  distinctActorCount: number;
  attestedCount: number;
  attestationCoverage: number;
  selfAttestationCount: number;
  linkMismatchCount: number;
  orphanParentCount: number;
  forkCount: number;
  stageRegressionCount: number;
  badDigestCount: number;
  tamperedCount: number;
  unexplainedMutationCount: number;
  missingMethodCount: number;
  missingOriginCount: number;
  gapCount: number;
  maxGapMs: number | null;
  lastStepAgeMs: number | null;
  stale: boolean;
  requiresCommanderReview: boolean;
  blockers: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface SourceProvenanceBatchSummary {
  enabled: boolean;
  total: number;
  completeKeys: string[];
  incompleteKeys: string[];
  brokenChainKeys: string[];
  staleKeys: string[];
  compromisedKeys: string[];
  insufficientDataKeys: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const DIGEST_RE = /^[0-9a-f]{64}$/i;

export const SOURCE_PROVENANCE_STAGES: readonly SourceProvenanceStage[] = [
  'origin',
  'collection',
  'transport',
  'transform',
  'storage',
  'publication',
  'verification',
];
/** 非变换阶段:输出摘要须等于输入,改了就是无解释变更。 */
export const SOURCE_PROVENANCE_NON_MUTATING_STAGES: readonly SourceProvenanceStage[] =
  ['transport', 'storage', 'publication', 'verification'];

export const SOURCE_PROVENANCE_SNAPSHOT = {
  defaultEnabled: false,
  verdicts: [
    'complete',
    'incomplete',
    'broken-chain',
    'stale',
    'compromised',
    'insufficient-data',
  ],
  stages: SOURCE_PROVENANCE_STAGES,
  nonMutatingStages: SOURCE_PROVENANCE_NON_MUTATING_STAGES,
  defaultRequiredStages: [
    'origin',
    'collection',
    'transform',
    'storage',
    'verification',
  ],
  digestLinkMustMatch: true,
  forkNotDoubleCounted: true,
  selfAttestationNotIndependent: true,
  tamperedOverridesAll: true,
  defaultMinSteps: 5,
  defaultMinDistinctActors: 2,
  defaultMinAttestationCoverage: 0.8,
  defaultMaxStepGapMs: 7 * DAY_MS,
  defaultMaxLastStepAgeMs: 7 * DAY_MS,
  commanderReportedDoors: [220, 221, 222],
  independentlyVerified: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

function positiveInt(value: number, name: string): number {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`source-provenance: invalid ${name} ${value}`);
  }
  return value;
}
function unitInterval(value: number, name: string): number {
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new Error(`source-provenance: invalid ${name} ${value}`);
  }
  return value;
}
function nonEmpty(value: unknown, name: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`source-provenance: ${name} is required`);
  }
  return value;
}
function parseTime(value: string, name: string): number {
  const ms = Date.parse(nonEmpty(value, name));
  if (!Number.isFinite(ms)) {
    throw new Error(`source-provenance: invalid ${name} ${value}`);
  }
  return ms;
}
const normDigest = (v: unknown): string =>
  typeof v === 'string' ? v.trim().toLowerCase() : '';

export function evaluateSourceProvenance(
  input: SourceProvenanceInput,
  config: SourceProvenanceConfig = {},
  enabled = false,
): SourceProvenanceSummary {
  const minSteps = positiveInt(
    config.minSteps ?? SOURCE_PROVENANCE_SNAPSHOT.defaultMinSteps,
    'minSteps',
  );
  const minActors = positiveInt(
    config.minDistinctActors ??
      SOURCE_PROVENANCE_SNAPSHOT.defaultMinDistinctActors,
    'minDistinctActors',
  );
  const minAttestation = unitInterval(
    config.minAttestationCoverage ??
      SOURCE_PROVENANCE_SNAPSHOT.defaultMinAttestationCoverage,
    'minAttestationCoverage',
  );
  const maxGapMs = positiveInt(
    config.maxStepGapMs ?? SOURCE_PROVENANCE_SNAPSHOT.defaultMaxStepGapMs,
    'maxStepGapMs',
  );
  const maxLastAgeMs = positiveInt(
    config.maxLastStepAgeMs ??
      SOURCE_PROVENANCE_SNAPSHOT.defaultMaxLastStepAgeMs,
    'maxLastStepAgeMs',
  );
  const stageOrder = new Map(SOURCE_PROVENANCE_STAGES.map((s, i) => [s, i]));
  const requiredStages = [
    ...new Set(
      config.requiredStages ??
        (SOURCE_PROVENANCE_SNAPSHOT.defaultRequiredStages as readonly SourceProvenanceStage[]),
    ),
  ];
  if (requiredStages.length === 0) {
    throw new Error('source-provenance: requiredStages must not be empty');
  }
  for (const s of requiredStages) {
    if (!stageOrder.has(s)) {
      throw new Error(`source-provenance: required stage not registered: ${s}`);
    }
  }

  const sourceId = nonEmpty(input.sourceId, 'sourceId');
  const nowMs = parseTime(input.now, 'now');
  if (!Array.isArray(input.steps)) {
    throw new Error('source-provenance: steps must be an array');
  }

  const blockers: string[] = [];
  if (!enabled) blockers.push('disabled-fail-closed');
  const addBlocker = (b: string) => {
    if (!blockers.includes(b)) blockers.push(b);
  };

  const seenIds = new Set<string>();
  const parentUseCount = new Map<string, number>();
  const stagesSeen = new Set<SourceProvenanceStage>();
  const actors = new Set<string>();
  const producerActors = new Set<string>();
  let previousMs = -Infinity;
  let previousStageIdx = -1;
  let previousStepId: string | null = null;
  let previousOutput = '';
  let attestedCount = 0;
  let selfAttestationCount = 0;
  let linkMismatchCount = 0;
  let orphanParentCount = 0;
  let forkCount = 0;
  let stageRegressionCount = 0;
  let badDigestCount = 0;
  let tamperedCount = 0;
  let unexplainedMutationCount = 0;
  let missingMethodCount = 0;
  let missingOriginCount = 0;
  let gapCount = 0;
  let maxGapObservedMs: number | null = null;
  let lastStepMs: number | null = null;

  input.steps.forEach((step, idx) => {
    const stepId = nonEmpty(step.stepId, 'stepId');
    if (seenIds.has(stepId)) {
      throw new Error(`source-provenance: duplicate stepId ${stepId}`);
    }
    if (step.sourceId !== sourceId) {
      throw new Error(
        `source-provenance: step ${stepId} sourceId ${step.sourceId} is not ${sourceId}`,
      );
    }
    if (!stageOrder.has(step.stage)) {
      throw new Error(
        `source-provenance: step ${stepId} stage not registered: ${step.stage}`,
      );
    }
    const occurredMs = parseTime(step.occurredAt, 'occurredAt');
    if (occurredMs > nowMs) {
      throw new Error(`source-provenance: step ${stepId} occurred in the future`);
    }
    if (occurredMs < previousMs) {
      throw new Error(`source-provenance: step ${stepId} out of order`);
    }
    const actorId = nonEmpty(step.actorId, 'actorId');
    if (step.parentStepId === stepId) {
      throw new Error(`source-provenance: step ${stepId} parent is itself`);
    }

    const stageIdx = stageOrder.get(step.stage)!;
    if (stageIdx < previousStageIdx) {
      stageRegressionCount += 1;
      addBlocker('stage-regression');
    }
    if (idx === 0 && step.stage !== 'origin') {
      addBlocker('chain-does-not-start-at-origin');
    }

    const inputDigest = normDigest(step.inputDigest);
    const outputDigest = normDigest(step.outputDigest);
    const outputBad = !DIGEST_RE.test(outputDigest);
    const inputBad = inputDigest !== '' && !DIGEST_RE.test(inputDigest);
    if (outputBad || inputBad) {
      badDigestCount += 1;
      addBlocker('bad-digest-format');
    }
    if (idx === 0) {
      if (inputDigest !== '') addBlocker('origin-has-input-digest');
      if (step.parentStepId) {
        orphanParentCount += 1;
        addBlocker('orphan-parent-reference');
      }
    } else {
      if (inputDigest === '') {
        linkMismatchCount += 1;
        addBlocker('missing-input-digest');
      } else if (!inputBad && previousOutput !== '' && inputDigest !== previousOutput) {
        linkMismatchCount += 1;
        addBlocker('digest-link-mismatch');
      }
      const parent = step.parentStepId ?? null;
      if (parent === null || parent === '') {
        orphanParentCount += 1;
        addBlocker('missing-parent-reference');
      } else if (!seenIds.has(parent)) {
        orphanParentCount += 1;
        addBlocker('orphan-parent-reference');
      } else if (parent !== previousStepId) {
        orphanParentCount += 1;
        addBlocker('parent-not-previous-step');
      }
      if (parent) {
        const used = (parentUseCount.get(parent) ?? 0) + 1;
        parentUseCount.set(parent, used);
        if (used > 1) {
          forkCount += 1;
          addBlocker('chain-fork-not-double-counted');
        }
      }
      const gap = occurredMs - previousMs;
      maxGapObservedMs =
        maxGapObservedMs === null ? gap : Math.max(maxGapObservedMs, gap);
      if (gap > maxGapMs) {
        gapCount += 1;
        addBlocker('step-gap-too-large');
      }
    }

    if (
      typeof step.observedOutputDigest === 'string' &&
      step.observedOutputDigest.trim() !== '' &&
      normDigest(step.observedOutputDigest) !== outputDigest
    ) {
      tamperedCount += 1;
      addBlocker('tampered-digest-mismatch');
    }
    if (
      SOURCE_PROVENANCE_NON_MUTATING_STAGES.includes(step.stage) &&
      inputDigest !== '' &&
      !inputBad &&
      !outputBad &&
      outputDigest !== inputDigest
    ) {
      unexplainedMutationCount += 1;
      addBlocker('unexplained-mutation');
    }
    if (step.stage === 'transform' && !step.methodRef) {
      missingMethodCount += 1;
      addBlocker('transform-without-method');
    }
    if (step.stage === 'origin' && !step.originRef) {
      missingOriginCount += 1;
      addBlocker('origin-without-origin-reference');
    }
    if (step.stage === 'collection' || step.stage === 'transform') {
      producerActors.add(actorId);
    }
    if (step.stage === 'verification' && producerActors.has(actorId)) {
      addBlocker('verification-by-producer-not-independent');
    }

    if (typeof step.attestorId === 'string' && step.attestorId.trim() !== '') {
      if (step.attestorId === actorId) {
        selfAttestationCount += 1;
        addBlocker('self-attestation-not-independent');
      } else if (!step.attestedAt) {
        addBlocker('attestation-without-time');
      } else {
        const attestedMs = parseTime(step.attestedAt, 'attestedAt');
        if (attestedMs < occurredMs || attestedMs > nowMs) {
          addBlocker('attestation-time-inconsistent');
        } else {
          attestedCount += 1;
        }
      }
    }

    seenIds.add(stepId);
    stagesSeen.add(step.stage);
    actors.add(actorId);
    previousMs = occurredMs;
    previousStageIdx = Math.max(previousStageIdx, stageIdx);
    previousStepId = stepId;
    previousOutput = outputBad ? '' : outputDigest;
    lastStepMs = occurredMs;
  });

  const stepCount = input.steps.length;
  const lastStage = stepCount > 0 ? input.steps[stepCount - 1].stage : null;
  if (stepCount > 0 && lastStage !== 'verification') {
    addBlocker('chain-does-not-end-at-verification');
  }
  const missingStages = requiredStages.filter((s) => !stagesSeen.has(s));
  if (missingStages.length > 0) addBlocker('missing-required-stages');
  const stageCoverage =
    (requiredStages.length - missingStages.length) / requiredStages.length;
  const attestationCoverage = stepCount > 0 ? attestedCount / stepCount : 0;
  if (stepCount < minSteps) addBlocker('too-few-steps');
  if (actors.size < minActors) addBlocker('insufficient-distinct-actors');
  if (attestationCoverage < minAttestation) {
    addBlocker('attestation-coverage-below-threshold');
  }

  const lastStepAgeMs = lastStepMs === null ? null : nowMs - lastStepMs;
  const stale = lastStepAgeMs !== null && lastStepAgeMs > maxLastAgeMs;
  if (stale) addBlocker('stale-provenance-chain');

  const broken =
    linkMismatchCount > 0 ||
    orphanParentCount > 0 ||
    forkCount > 0 ||
    stageRegressionCount > 0 ||
    blockers.includes('chain-does-not-start-at-origin');
  let verdict: SourceProvenanceVerdict;
  if (tamperedCount > 0 || unexplainedMutationCount > 0) verdict = 'compromised';
  else if (broken) verdict = 'broken-chain';
  else if (stepCount < minSteps) verdict = 'insufficient-data';
  else if (stale) verdict = 'stale';
  else if (
    missingStages.length > 0 ||
    lastStage !== 'verification' ||
    actors.size < minActors ||
    attestationCoverage < minAttestation ||
    missingMethodCount > 0 ||
    missingOriginCount > 0 ||
    badDigestCount > 0 ||
    gapCount > 0 ||
    blockers.includes('verification-by-producer-not-independent') ||
    blockers.includes('origin-has-input-digest')
  ) {
    verdict = 'incomplete';
  } else {
    verdict = 'complete';
  }

  const requiresCommanderReview =
    verdict === 'compromised' || verdict === 'broken-chain' || verdict === 'stale';
  if (requiresCommanderReview && !input.remediationPlanRef) {
    addBlocker('missing-remediation-plan');
  }

  const passed =
    enabled &&
    verdict === 'complete' &&
    blockers.filter((b) => b !== 'disabled-fail-closed').length === 0;
  return {
    enabled,
    sourceId,
    verdict,
    fetchAllowed: passed,
    stepCount,
    distinctStageCount: stagesSeen.size,
    stageCoverage,
    missingStages,
    distinctActorCount: actors.size,
    attestedCount,
    attestationCoverage,
    selfAttestationCount,
    linkMismatchCount,
    orphanParentCount,
    forkCount,
    stageRegressionCount,
    badDigestCount,
    tamperedCount,
    unexplainedMutationCount,
    missingMethodCount,
    missingOriginCount,
    gapCount,
    maxGapMs: maxGapObservedMs,
    lastStepAgeMs,
    stale,
    requiresCommanderReview,
    blockers,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceProvenanceComplete(
  summary: SourceProvenanceSummary,
  enabled = false,
): void {
  if (!enabled || !summary.enabled) {
    throw new Error('source-provenance: disabled fail-closed, completeness not asserted');
  }
  if (!summary.passed) {
    throw new Error(
      `source-provenance: ${summary.sourceId} provenance not complete (${summary.verdict}): ${summary.blockers.join(', ')}`,
    );
  }
}

export function summarizeSourceProvenances(
  summaries: SourceProvenanceSummary[],
  enabled = false,
): SourceProvenanceBatchSummary {
  const pick = (v: SourceProvenanceVerdict) =>
    summaries.filter((s) => s.verdict === v).map((s) => s.sourceId);
  return {
    enabled,
    total: summaries.length,
    completeKeys: pick('complete'),
    incompleteKeys: pick('incomplete'),
    brokenChainKeys: pick('broken-chain'),
    staleKeys: pick('stale'),
    compromisedKeys: pick('compromised'),
    insufficientDataKeys: pick('insufficient-data'),
    passed:
      enabled && summaries.length > 0 && summaries.every((s) => s.passed),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
