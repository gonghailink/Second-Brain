// 意义引擎自动化溯源链口径 · 真接线新功能片 (liudi-new-s5w198-1225, 2026-12-25)
//
// 管"一轮自动化获取的产物从哪来、经谁的手、凭什么一路走到点火,
// 链路成不成立":与源溯源片分工——源溯源管一扇源的数据来历,
// 本片管自动化获取作业本身的保管链:队列登记→总线触发→抓取→
// 解析→目录卡回读→台账入账→点火,每步输入摘要须等于上一步输出,
// 非变换步改了摘要就是无解释变更,同父两子是分叉不双计,
// 自证不算独立见证,缺步不冒充全程可溯,补录明标不冒充原链。
// - 阶段七类登记且有序:queue→trigger→fetch→parse→catalog→
//   ledger→ignite,点火恒最后;阶段外抛,倒退逐件点名。首步须
//   queue,末步须 ignite;必备阶段可配注入,缺哪段逐段点名
//   missingStages,覆盖率如实报不垫。
// - 每步须 seq+stepId+actorId+occurredAt+64 位 outputDigest;
//   除 queue 外须 inputDigest 且与上一步 outputDigest 全等,
//   不等判 broken-chain;queue 带 input 逐件点名。parentStepId
//   须指向紧邻上一步,孤儿/跳步/同父分叉逐件点名;seq 跳号
//   逐号点名缺失段,重复 seq 恒抛不双计。
// - 摘要防篡改:observedOutputDigest 与声明不符判 compromised
//   优先一切;trigger/ledger/ignite 等非变换阶段 output≠input
//   为无解释变更,同样 compromised。fetch 须 sourceRef 说明抓的
//   是哪扇门,parse 须 methodRef 说明怎么变的,queue 须
//   queueEntryRef 说明哪一行队列登记先行,ignite 须
//   membershipSwitchRef 说明会员开关凭什么开——没开关引用
//   点火步不成立,线是总线接会员系统给用户使用的。
// - 独立见证:attestorId 与 actorId 相同为自证不计数并点名,
//   见证时刻早于发生/在未来不采信;见证覆盖按全部步算。
//   ignite 执行人须不同于 fetch/parse 执行人,自己抓自己变
//   自己点火不算独立放行。
// - 补录明标:backfilled 步须 backfillApprovalRef 且只许指挥官
//   批准引用,补录步汇总照样点名 hadBackfill,不计原链覆盖,
//   不冒充从未断链。偏差引用 deviationRefs 只登记不抵消断链。
// - 时序:步时刻只进不退(倒序抛)、不在未来;相邻间隔超上限
//   逐段点名 gap,末步太旧判 stale——旧链不撑今天的点火。
// - 覆盖分母未注入恒 null 不垫;凭证字段直接抛,只记引用不记值。
// - 判定分开:篡改 compromised > 断链 broken-chain > 分叉
//   forked > 步数不足 insufficient-data > 末步太旧 stale >
//   缺阶段/缺件/见证或执行人不足 incomplete > 全过 complete。
//   门槛全可配,坏配置抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常但
//   runAllowed 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读溯源链不真跑、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进溯源账。

export type AutoAcquireProvenanceStage =
  | 'queue'
  | 'trigger'
  | 'fetch'
  | 'parse'
  | 'catalog'
  | 'ledger'
  | 'ignite';

export const AUTO_ACQUIRE_PROVENANCE_STAGES: readonly AutoAcquireProvenanceStage[] = [
  'queue',
  'trigger',
  'fetch',
  'parse',
  'catalog',
  'ledger',
  'ignite',
];

const STAGE_ORDER: Record<AutoAcquireProvenanceStage, number> = {
  queue: 0,
  trigger: 1,
  fetch: 2,
  parse: 3,
  catalog: 4,
  ledger: 5,
  ignite: 6,
};

/** 非变换阶段:输出摘要必须等于输入摘要,改了就是无解释变更。 */
const NON_TRANSFORM_STAGES: ReadonlySet<AutoAcquireProvenanceStage> = new Set([
  'trigger',
  'ledger',
  'ignite',
]);

export interface AutoAcquireProvenanceStep {
  seq: number;
  stepId: string;
  runId: string;
  stage: AutoAcquireProvenanceStage;
  actorId: string;
  occurredAt: string;
  /** 输入摘要;queue 须为空,其余须等于上一步输出。 */
  inputDigest?: string | null;
  /** 输出摘要 64 位十六进制。 */
  outputDigest: string;
  /** 实查输出摘要;与声明不符判篡改。 */
  observedOutputDigest?: string | null;
  /** 父步,须指向紧邻上一步。 */
  parentStepId?: string | null;
  /** queue 阶段必填:队列登记引用,先入账再点火。 */
  queueEntryRef?: string | null;
  /** fetch 阶段必填:抓的是哪扇门/哪个源的引用。 */
  sourceRef?: string | null;
  /** parse 阶段必填:解析方法引用。 */
  methodRef?: string | null;
  /** ignite 阶段必填:会员开关引用,没开关不许点火。 */
  membershipSwitchRef?: string | null;
  /** 偏差引用只登记,不抵消断链。 */
  deviationRefs?: readonly string[];
  /** 补录步明标,须指挥官批准引用,不计原链覆盖。 */
  backfilled?: boolean;
  backfillApprovalRef?: string | null;
  backfillApprovedBy?: string | null;
  /** 独立见证人;与执行人相同为自证不计数。 */
  attestorId?: string | null;
  attestedAt?: string | null;
}

export interface AutoAcquireProvenanceChainCase {
  caseId: string;
  runId: string;
  applicantId: string;
  steps: readonly AutoAcquireProvenanceStep[];
  /** 声明步数;与实际不符逐件点名。 */
  declaredStepCount?: number | null;
  /** 声明指纹;重算不符点名。 */
  declaredFingerprint?: string | null;
}

export interface AutoAcquireProvenanceChainConfig {
  enabled?: boolean;
  requiredStages?: readonly AutoAcquireProvenanceStage[];
  minSteps?: number;
  maxGapHours?: number;
  staleHours?: number;
  /** 见证覆盖下限 0..1;未注入不判定。 */
  minAttestationCoverage?: number | null;
  /** 覆盖分母;未注入恒 null 不垫。 */
  expectedStepCount?: number | null;
  commanderId?: string;
  now?: string;
}

export type AutoAcquireProvenanceVerdict =
  | 'compromised'
  | 'broken-chain'
  | 'forked'
  | 'insufficient-data'
  | 'stale'
  | 'incomplete'
  | 'complete';

export interface AutoAcquireProvenanceChainResult {
  caseId: string;
  runId: string;
  verdict: AutoAcquireProvenanceVerdict;
  stepCount: number;
  originalStepCount: number;
  backfilledStepIds: string[];
  hadBackfill: boolean;
  missingStages: AutoAcquireProvenanceStage[];
  stageCoverage: number | null;
  coverage: number | null;
  missingSeqs: number[];
  forkedParentStepIds: string[];
  brokenStepIds: string[];
  compromisedStepIds: string[];
  unexplainedChangeStepIds: string[];
  orphanStepIds: string[];
  skippedParentStepIds: string[];
  stageRegressionStepIds: string[];
  missingRefStepIds: string[];
  selfAttestedStepIds: string[];
  attestedStepCount: number;
  attestationCoverage: number | null;
  gapStepIds: string[];
  deviationRefCount: number;
  declaredMismatch: boolean;
  fingerprint: string;
  fingerprintMismatch: boolean;
  igniteActorIndependent: boolean | null;
  runAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/;
const CREDENTIAL_KEY_RE = /(token|secret|password|passwd|api[_-]?key|credential|private[_-]?key)/i;

function parseTime(value: string, label: string): number {
  const t = Date.parse(value);
  if (!Number.isFinite(t)) throw new Error(`${label} 不是合法时刻: ${value}`);
  return t;
}

function assertNoCredentialFields(step: AutoAcquireProvenanceStep): void {
  for (const key of Object.keys(step)) {
    if (CREDENTIAL_KEY_RE.test(key)) {
      throw new Error(`溯源步 ${step.stepId} 含凭证字段 ${key},只记引用不记值`);
    }
  }
}

function fnv1a(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

export function autoAcquireProvenanceFingerprint(
  steps: readonly AutoAcquireProvenanceStep[],
): string {
  const body = steps
    .map((s) => [s.seq, s.stepId, s.stage, s.actorId, s.outputDigest].join('|'))
    .join('\n');
  return fnv1a(body);
}

export function evaluateAutoAcquireProvenanceChain(
  input: AutoAcquireProvenanceChainCase,
  config: AutoAcquireProvenanceChainConfig = {},
): AutoAcquireProvenanceChainResult {
  const enabled = config.enabled ?? false;
  const requiredStages = config.requiredStages ?? AUTO_ACQUIRE_PROVENANCE_STAGES;
  const minSteps = config.minSteps ?? 7;
  const maxGapHours = config.maxGapHours ?? 24;
  const staleHours = config.staleHours ?? 72;
  const commanderId = config.commanderId ?? 'commander';
  const now = config.now ? parseTime(config.now, 'now') : Date.now();

  if (!Number.isInteger(minSteps) || minSteps < 1) throw new Error('minSteps 须为正整数');
  if (!(maxGapHours > 0) || !(staleHours > 0)) throw new Error('间隔/陈旧门槛须为正数');
  if (
    config.minAttestationCoverage != null &&
    (config.minAttestationCoverage < 0 || config.minAttestationCoverage > 1)
  ) {
    throw new Error('minAttestationCoverage 须在 0..1');
  }
  if (config.expectedStepCount != null && config.expectedStepCount < 1) {
    throw new Error('expectedStepCount 须为正数');
  }
  for (const stage of requiredStages) {
    if (!(stage in STAGE_ORDER)) throw new Error(`必备阶段不认识: ${stage}`);
  }

  const steps = [...input.steps];
  const seenSeq = new Set<number>();
  const seenStepId = new Set<string>();
  for (const step of steps) {
    assertNoCredentialFields(step);
    if (step.runId !== input.runId) throw new Error(`步 ${step.stepId} runId 与案不符`);
    if (!(step.stage in STAGE_ORDER)) throw new Error(`步 ${step.stepId} 阶段不认识: ${step.stage}`);
    if (!DIGEST_RE.test(step.outputDigest)) throw new Error(`步 ${step.stepId} outputDigest 须 64 位十六进制`);
    if (step.inputDigest != null && !DIGEST_RE.test(step.inputDigest)) {
      throw new Error(`步 ${step.stepId} inputDigest 须 64 位十六进制`);
    }
    if (seenSeq.has(step.seq)) throw new Error(`重复 seq ${step.seq} 不双计`);
    if (seenStepId.has(step.stepId)) throw new Error(`重复 stepId ${step.stepId} 不双计`);
    seenSeq.add(step.seq);
    seenStepId.add(step.stepId);
  }
  steps.sort((a, b) => a.seq - b.seq);

  const missingSeqs: number[] = [];
  if (steps.length > 0) {
    for (let seq = steps[0].seq; seq <= steps[steps.length - 1].seq; seq += 1) {
      if (!seenSeq.has(seq)) missingSeqs.push(seq);
    }
  }

  const compromisedStepIds: string[] = [];
  const unexplainedChangeStepIds: string[] = [];
  const brokenStepIds: string[] = [];
  const orphanStepIds: string[] = [];
  const skippedParentStepIds: string[] = [];
  const stageRegressionStepIds: string[] = [];
  const missingRefStepIds: string[] = [];
  const selfAttestedStepIds: string[] = [];
  const gapStepIds: string[] = [];
  const backfilledStepIds: string[] = [];
  const childrenByParent = new Map<string, number>();
  let attestedStepCount = 0;
  let deviationRefCount = 0;
  let prevTime: number | null = null;

  steps.forEach((step, index) => {
    const occurred = parseTime(step.occurredAt, `步 ${step.stepId} occurredAt`);
    if (occurred > now) throw new Error(`步 ${step.stepId} 时刻在未来不采信`);
    if (prevTime != null && occurred < prevTime) {
      throw new Error(`步 ${step.stepId} 时刻倒序,链只进不退`);
    }
    if (prevTime != null && (occurred - prevTime) / 3_600_000 > maxGapHours) {
      gapStepIds.push(step.stepId);
    }
    prevTime = occurred;

    if (step.observedOutputDigest != null && step.observedOutputDigest !== step.outputDigest) {
      compromisedStepIds.push(step.stepId);
    }
    if (
      NON_TRANSFORM_STAGES.has(step.stage) &&
      step.inputDigest != null &&
      step.outputDigest !== step.inputDigest
    ) {
      unexplainedChangeStepIds.push(step.stepId);
      if (!compromisedStepIds.includes(step.stepId)) compromisedStepIds.push(step.stepId);
    }

    if (index === 0) {
      if (step.stage !== 'queue') missingRefStepIds.push(step.stepId);
      if (step.inputDigest != null) brokenStepIds.push(step.stepId);
      if (step.parentStepId != null) orphanStepIds.push(step.stepId);
    } else {
      const prev = steps[index - 1];
      if (step.inputDigest == null || step.inputDigest !== prev.outputDigest) {
        brokenStepIds.push(step.stepId);
      }
      if (step.parentStepId == null || !seenStepId.has(step.parentStepId)) {
        orphanStepIds.push(step.stepId);
      } else if (step.parentStepId !== prev.stepId) {
        skippedParentStepIds.push(step.stepId);
      }
      if (STAGE_ORDER[step.stage] < STAGE_ORDER[prev.stage]) {
        stageRegressionStepIds.push(step.stepId);
      }
    }
    if (step.parentStepId != null) {
      childrenByParent.set(step.parentStepId, (childrenByParent.get(step.parentStepId) ?? 0) + 1);
    }

    if (step.stage === 'queue' && !step.queueEntryRef) missingRefStepIds.push(step.stepId);
    if (step.stage === 'fetch' && !step.sourceRef) missingRefStepIds.push(step.stepId);
    if (step.stage === 'parse' && !step.methodRef) missingRefStepIds.push(step.stepId);
    if (step.stage === 'ignite' && !step.membershipSwitchRef) missingRefStepIds.push(step.stepId);

    if (step.backfilled) {
      backfilledStepIds.push(step.stepId);
      if (!step.backfillApprovalRef || step.backfillApprovedBy !== commanderId) {
        missingRefStepIds.push(step.stepId);
      }
    }
    deviationRefCount += step.deviationRefs?.length ?? 0;

    if (step.attestorId) {
      if (step.attestorId === step.actorId) {
        selfAttestedStepIds.push(step.stepId);
      } else if (step.attestedAt) {
        const attested = parseTime(step.attestedAt, `步 ${step.stepId} attestedAt`);
        if (attested >= occurred && attested <= now) attestedStepCount += 1;
      }
    }
  });

  const forkedParentStepIds = [...childrenByParent.entries()]
    .filter(([, count]) => count > 1)
    .map(([parent]) => parent);

  const originalSteps = steps.filter((s) => !s.backfilled);
  const presentStages = new Set(originalSteps.map((s) => s.stage));
  const missingStages = requiredStages.filter((stage) => !presentStages.has(stage));
  const stageCoverage =
    requiredStages.length === 0 ? null : (requiredStages.length - missingStages.length) / requiredStages.length;
  const coverage =
    config.expectedStepCount == null ? null : originalSteps.length / config.expectedStepCount;
  const attestationCoverage = steps.length === 0 ? null : attestedStepCount / steps.length;

  const igniteStep = [...steps].reverse().find((s) => s.stage === 'ignite');
  const fetchParseActors = new Set(
    steps.filter((s) => s.stage === 'fetch' || s.stage === 'parse').map((s) => s.actorId),
  );
  const igniteActorIndependent = igniteStep ? !fetchParseActors.has(igniteStep.actorId) : null;

  const lastStep = steps[steps.length - 1];
  const isStale =
    lastStep != null && (now - parseTime(lastStep.occurredAt, '末步时刻')) / 3_600_000 > staleHours;
  const endsWithIgnite = lastStep?.stage === 'ignite';
  const attestationShort =
    config.minAttestationCoverage != null &&
    (attestationCoverage == null || attestationCoverage < config.minAttestationCoverage);

  const fingerprint = autoAcquireProvenanceFingerprint(steps);
  const fingerprintMismatch =
    input.declaredFingerprint != null && input.declaredFingerprint !== fingerprint;
  const declaredMismatch =
    input.declaredStepCount != null && input.declaredStepCount !== steps.length;

  let verdict: AutoAcquireProvenanceVerdict;
  if (compromisedStepIds.length > 0) verdict = 'compromised';
  else if (brokenStepIds.length > 0 || orphanStepIds.length > 0 || skippedParentStepIds.length > 0) {
    verdict = 'broken-chain';
  } else if (forkedParentStepIds.length > 0) verdict = 'forked';
  else if (steps.length < minSteps) verdict = 'insufficient-data';
  else if (isStale) verdict = 'stale';
  else if (
    missingStages.length > 0 ||
    missingSeqs.length > 0 ||
    missingRefStepIds.length > 0 ||
    stageRegressionStepIds.length > 0 ||
    gapStepIds.length > 0 ||
    !endsWithIgnite ||
    igniteActorIndependent !== true ||
    attestationShort ||
    declaredMismatch ||
    fingerprintMismatch
  ) {
    verdict = 'incomplete';
  } else verdict = 'complete';

  const passed = enabled && verdict === 'complete';
  return {
    caseId: input.caseId,
    runId: input.runId,
    verdict,
    stepCount: steps.length,
    originalStepCount: originalSteps.length,
    backfilledStepIds,
    hadBackfill: backfilledStepIds.length > 0,
    missingStages,
    stageCoverage,
    coverage,
    missingSeqs,
    forkedParentStepIds,
    brokenStepIds,
    compromisedStepIds,
    unexplainedChangeStepIds,
    orphanStepIds,
    skippedParentStepIds,
    stageRegressionStepIds,
    missingRefStepIds,
    selfAttestedStepIds,
    attestedStepCount,
    attestationCoverage,
    gapStepIds,
    deviationRefCount,
    declaredMismatch,
    fingerprint,
    fingerprintMismatch,
    igniteActorIndependent,
    runAllowed: passed,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertAutoAcquireProvenanceChain(
  input: AutoAcquireProvenanceChainCase,
  config: AutoAcquireProvenanceChainConfig = {},
): AutoAcquireProvenanceChainResult {
  const result = evaluateAutoAcquireProvenanceChain(input, config);
  if (!result.passed) {
    throw new Error(
      `自动化溯源链未过: verdict=${result.verdict} enabled=${config.enabled ?? false} delivered=false`,
    );
  }
  return result;
}

export interface AutoAcquireProvenanceChainSummary {
  total: number;
  byVerdict: Record<AutoAcquireProvenanceVerdict, number>;
  completeCaseIds: string[];
  hadBackfillCaseIds: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export function summarizeAutoAcquireProvenanceChains(
  cases: readonly AutoAcquireProvenanceChainCase[],
  config: AutoAcquireProvenanceChainConfig = {},
): AutoAcquireProvenanceChainSummary {
  const byVerdict: Record<AutoAcquireProvenanceVerdict, number> = {
    compromised: 0,
    'broken-chain': 0,
    forked: 0,
    'insufficient-data': 0,
    stale: 0,
    incomplete: 0,
    complete: 0,
  };
  const completeCaseIds: string[] = [];
  const hadBackfillCaseIds: string[] = [];
  const seenCase = new Set<string>();
  for (const item of cases) {
    if (seenCase.has(item.caseId)) throw new Error(`重复 caseId ${item.caseId} 不双计`);
    seenCase.add(item.caseId);
    const result = evaluateAutoAcquireProvenanceChain(item, config);
    byVerdict[result.verdict] += 1;
    if (result.verdict === 'complete') completeCaseIds.push(item.caseId);
    if (result.hadBackfill) hadBackfillCaseIds.push(item.caseId);
  }
  return {
    total: cases.length,
    byVerdict,
    completeCaseIds,
    hadBackfillCaseIds,
    passed: (config.enabled ?? false) && cases.length > 0 && completeCaseIds.length === cases.length,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
