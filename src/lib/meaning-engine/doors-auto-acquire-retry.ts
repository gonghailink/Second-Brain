// 意义引擎自动化重试口径 · 真接线新功能片 (liudi-new-s5w207-1225, 2026-12-25)
//
// 管"自动化获取一次失败后,怎样重试才算合规":与回滚片(整条
// 管线退回基线)、撤销片(单次变更撤回原状)、召回片(已出去
// 的坏数据逐段撤干净)分工——本片管失败重试本身:计划登记
// (幂等键+目标)→逐次尝试(成/败+错误类)→退避间隔对版→
// 成功独立核验,或次数耗尽进死信,绝不拿"多试几次"冒充
// "已经拿到",也不许无退避狂敲上游。
// - 计划先行:首件须 plan 登记目标引用+幂等键摘要+执行人。
//   幂等键全程作锚,任一 attempt 幂等键摘要变更判
//   compromised 优先一切——重试途中换了任务等于没重试。
//   重复 plan 点名,一物两案。法律保留对象重试恒禁。
// - 错误分类:失败须登记错误类。可重试类 network/timeout/
//   server-error/rate-limited;永久类 auth/license/not-found/
//   validation——永久错误后还重试逐件点名 permanent-retried,
//   敲一万次也不会变对。rate-limited 失败须登记
//   retryAfterSeconds,缺了判 incomplete 不垫判定。
// - 退避对版:相邻两次尝试间隔须 >= min(cap, base*2^(n-1))
//   (n 为前一次尝试序号),且 rate-limited 时须 >=
//   retryAfterSeconds;太早逐件点名 backoff-violation。
//   base/cap 配置注入,未注入判 incomplete 不垫判定——没定
//   退避规矩不许声称重试合规。坏配置(<=0、cap<base)抛。
// - 次数封顶:maxAttempts 配置注入,尝试数超封顶判
//   attempts-exceeded;未注入判 incomplete。attemptNo 须从
//   1 起逐件递增不重不跳,重复/跳号点名 broken-chain。
//   成功后还有 attempt 点名 after-success——已拿到还敲是
//   浪费配额。涉及用户面(userFacing=true)的成功尝试须会员
//   开关引用,没开关引用成功不成立(经会员系统接总线接口
//   才算给用户拿到)。
// - 耗尽有账:尝试数达封顶且末次失败,须 exhaust 事件登记
//   死信引用才判 exhausted;没登记判 incomplete——失败了
//   不留死信账等于悄悄丢数据。未达封顶且末次失败判
//   in-progress,不冒充闭环。声称成功但末次是失败逐件点名。
// - 独立核验:成功后须 verify,核验人不得是执行人,须证据+
//   核验清单全过+实查摘要等于成功摘要;实查不等判
//   compromised(拿到的东西被换了)。核验次数下限可配,
//   未注入不下 complete。成功没核验判 succeeded-unverified。
// - 时限有账:总时长上限 maxTotalHours 配置注入,计划到末件
//   超时判 overdue,未注入不垫判定;末件太旧判 stale。
//   覆盖分母未注入恒 null 不垫;声明件数/指纹重算对版;
//   凭证字段直接抛,只记引用不记值。批量同资产双案点名。
// - 判定分开:篡改 compromised > 永久重试 permanent-retried
//   > 超次 attempts-exceeded > 退避违规 backoff-violation >
//   成功后敲 after-success > 断链 broken-chain > 件数不足
//   insufficient-data > 超时 overdue > 太旧 stale > 缺件/门
//   未注入 incomplete > 重试中 in-progress > 耗尽进死信
//   exhausted > 成功未验 succeeded-unverified > 干净成功
//   complete。门槛全可配,坏配置抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常
//   但 retryAllowed 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读重试账不真跑、不真重试、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进重试账。

export type AutoAcquireRetryEventKind = 'plan' | 'attempt' | 'exhaust' | 'verify';

export const AUTO_ACQUIRE_RETRY_KINDS: readonly AutoAcquireRetryEventKind[] = [
  'plan', 'attempt', 'exhaust', 'verify',
];

export type AutoAcquireRetryErrorClass =
  | 'network' | 'timeout' | 'server-error' | 'rate-limited'
  | 'auth' | 'license' | 'not-found' | 'validation';

export const AUTO_ACQUIRE_RETRY_RETRYABLE: readonly AutoAcquireRetryErrorClass[] = [
  'network', 'timeout', 'server-error', 'rate-limited',
];

export const AUTO_ACQUIRE_RETRY_PERMANENT: readonly AutoAcquireRetryErrorClass[] = [
  'auth', 'license', 'not-found', 'validation',
];

const ERROR_CLASSES: AutoAcquireRetryErrorClass[] = [
  ...AUTO_ACQUIRE_RETRY_RETRYABLE, ...AUTO_ACQUIRE_RETRY_PERMANENT,
];

export interface AutoAcquireRetryEvent {
  seq: number;
  eventId: string;
  assetId: string;
  kind: AutoAcquireRetryEventKind;
  actorId: string;
  actorRole?: 'operator' | 'verifier' | 'commander' | null;
  occurredAt: string;
  /** 事件锚摘要 64 位十六进制;plan/attempt 为幂等键摘要,verify 为实查摘要。 */
  digest: string;
  evidenceRef?: string | null;
  /** plan 必填:目标引用。 */
  targetRef?: string | null;
  legalHold?: boolean | null;
  userFacing?: boolean | null;
  /** attempt 必填:尝试序号(从 1 起逐件递增)+结果。 */
  attemptNo?: number | null;
  outcome?: 'success' | 'failure' | null;
  /** attempt failure 必填:错误类;rate-limited 另须 retryAfterSeconds。 */
  errorClass?: AutoAcquireRetryErrorClass | null;
  retryAfterSeconds?: number | null;
  /** attempt success 摘要(拿到的东西);userFacing 成功另须会员开关引用。 */
  resultDigest?: string | null;
  membershipSwitchRef?: string | null;
  /** exhaust 必填:死信引用。 */
  deadLetterRef?: string | null;
  /** verify 核验清单:须非空且全过。 */
  checklistPassed?: number | null;
  checklistTotal?: number | null;
}

export interface AutoAcquireRetryCase {
  caseId: string;
  assetId: string;
  executorId: string;
  events: readonly AutoAcquireRetryEvent[];
  declaredEventCount?: number | null;
  declaredFingerprint?: string | null;
}

export interface AutoAcquireRetryConfig {
  enabled?: boolean;
  /** 尝试次数封顶;未注入判 incomplete 不垫判定。 */
  maxAttempts?: number;
  /** 退避基数秒;未注入判 incomplete。 */
  backoffBaseSeconds?: number;
  /** 退避封顶秒;未注入判 incomplete,须 >= base。 */
  backoffCapSeconds?: number;
  /** 干净成功最少独立核验次数;未注入不下 complete。 */
  minVerifications?: number;
  /** 计划到末件总时长上限小时;未注入不垫判定。 */
  maxTotalHours?: number;
  /** 末件太旧判 stale 的天数。 */
  maxAgeDays?: number;
  /** 覆盖分母(应在册重试案数);未注入覆盖率恒 null。 */
  coverageDenominator?: number;
}

export type AutoAcquireRetryVerdict =
  | 'compromised' | 'permanent-retried' | 'attempts-exceeded'
  | 'backoff-violation' | 'after-success' | 'broken-chain'
  | 'insufficient-data' | 'overdue' | 'stale' | 'incomplete'
  | 'in-progress' | 'exhausted' | 'succeeded-unverified' | 'complete';

export interface AutoAcquireRetryAssessment {
  caseId: string;
  assetId: string;
  verdict: AutoAcquireRetryVerdict;
  passed: boolean;
  retryAllowed: boolean;
  attemptCount: number;
  failureCount: number;
  verificationCount: number;
  elapsedHours: number | null;
  problems: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireRetrySummary {
  total: number;
  complete: number;
  inProgress: number;
  failed: number;
  coverage: number | null;
  passed: boolean;
  duplicateAssets: string[];
  assessments: AutoAcquireRetryAssessment[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/;
const CREDENTIAL_KEYS = ['credential', 'password', 'secret', 'token', 'apiKey', 'privateKey'];

function assertNoCredentials(obj: unknown, path: string): void {
  if (!obj || typeof obj !== 'object') return;
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (CREDENTIAL_KEYS.some((c) => k.toLowerCase().includes(c.toLowerCase()))) {
      throw new Error(`凭证字段禁止入重试账: ${path}.${k}`);
    }
    if (v && typeof v === 'object') assertNoCredentials(v, `${path}.${k}`);
  }
}

function parseTime(s: string, label: string): number {
  const t = Date.parse(s);
  if (!Number.isFinite(t)) throw new Error(`${label} 时刻坏: ${s}`);
  return t;
}

function fingerprint(c: AutoAcquireRetryCase): string {
  const s = c.events.map((e) => `${e.seq}:${e.eventId}:${e.kind}:${e.actorId}:${e.digest}`).join('|');
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function assessAutoAcquireRetry(
  c: AutoAcquireRetryCase,
  config: AutoAcquireRetryConfig = {},
  now: Date = new Date(),
): AutoAcquireRetryAssessment {
  assertNoCredentials(c, 'case');
  if (config.maxAttempts !== undefined && (!Number.isInteger(config.maxAttempts) || config.maxAttempts < 1)) {
    throw new Error('maxAttempts 坏配置');
  }
  if (config.backoffBaseSeconds !== undefined && !(config.backoffBaseSeconds > 0)) {
    throw new Error('backoffBaseSeconds 坏配置');
  }
  if (config.backoffCapSeconds !== undefined && !(config.backoffCapSeconds > 0)) {
    throw new Error('backoffCapSeconds 坏配置');
  }
  if (
    config.backoffBaseSeconds !== undefined && config.backoffCapSeconds !== undefined
    && config.backoffCapSeconds < config.backoffBaseSeconds
  ) {
    throw new Error('backoffCapSeconds 小于 backoffBaseSeconds 坏配置');
  }
  if (config.minVerifications !== undefined && (!Number.isInteger(config.minVerifications) || config.minVerifications < 0)) {
    throw new Error('minVerifications 坏配置');
  }
  if (config.maxTotalHours !== undefined && !(config.maxTotalHours > 0)) throw new Error('maxTotalHours 坏配置');
  if (config.maxAgeDays !== undefined && !(config.maxAgeDays > 0)) throw new Error('maxAgeDays 坏配置');
  if (config.coverageDenominator !== undefined && !(config.coverageDenominator > 0)) {
    throw new Error('coverageDenominator 坏配置');
  }

  const problems: string[] = [];
  const compromised: string[] = [];
  const permanentRetried: string[] = [];
  const attemptsExceeded: string[] = [];
  const backoffViolation: string[] = [];
  const afterSuccess: string[] = [];
  const broken: string[] = [];
  const incomplete: string[] = [];

  const events = [...c.events].sort((a, b) => a.seq - b.seq);
  const seenSeq = new Set<number>();
  const seenId = new Set<string>();
  for (const e of events) {
    if (seenSeq.has(e.seq)) throw new Error(`重复 seq: ${e.seq}`);
    if (seenId.has(e.eventId)) throw new Error(`重复 eventId: ${e.eventId}`);
    seenSeq.add(e.seq); seenId.add(e.eventId);
    if (e.assetId !== c.assetId) throw new Error(`异资产事件混入: ${e.eventId}`);
    if (!AUTO_ACQUIRE_RETRY_KINDS.includes(e.kind)) throw new Error(`未知事件类: ${e.kind}`);
    if (!DIGEST_RE.test(e.digest)) throw new Error(`摘要形坏: ${e.eventId}`);
    if (e.resultDigest != null && !DIGEST_RE.test(e.resultDigest)) {
      throw new Error(`结果摘要形坏: ${e.eventId}`);
    }
    if (e.errorClass != null && !ERROR_CLASSES.includes(e.errorClass)) {
      throw new Error(`未知错误类: ${e.eventId} ${e.errorClass}`);
    }
    if (parseTime(e.occurredAt, e.eventId) > now.getTime()) throw new Error(`未来时刻: ${e.eventId}`);
  }
  if (c.declaredEventCount != null && c.declaredEventCount !== events.length) {
    problems.push(`声明件数不对版: declared=${c.declaredEventCount} actual=${events.length}`);
    incomplete.push('declared-count-mismatch');
  }
  if (c.declaredFingerprint != null && c.declaredFingerprint !== fingerprint(c)) {
    compromised.push('声明指纹不对版,账被改过');
  }

  const plans = events.filter((e) => e.kind === 'plan');
  const plan = plans[0];
  let userFacing = false;
  if (!plan) {
    incomplete.push('无 plan 计划登记,重试无从谈起');
  } else {
    if (events[0] !== plan) broken.push('plan 不是首件');
    if (plans.length > 1) broken.push(`重复 plan ${plans.length} 件,一物两案`);
    if (plan.actorId !== c.executorId) broken.push('plan 人与案执行人不符');
    if (!plan.targetRef) incomplete.push('plan 缺目标引用');
    if (plan.legalHold) permanentRetried.push('法律保留对象重试恒禁');
    userFacing = plan.userFacing === true;
  }
  const anchorDigest = plan?.digest ?? null;

  const attempts = events.filter((e) => e.kind === 'attempt');
  let failureCount = 0;
  let successAttempt: AutoAcquireRetryEvent | null = null;
  let prevAttempt: AutoAcquireRetryEvent | null = null;
  attempts.forEach((a, i) => {
    if (anchorDigest && a.digest !== anchorDigest) {
      compromised.push(`attempt ${a.eventId} 幂等键摘要变更,重试途中换了任务`);
    }
    if (a.attemptNo == null || !Number.isInteger(a.attemptNo)) {
      incomplete.push(`attempt ${a.eventId} 缺尝试序号`);
    } else if (a.attemptNo !== i + 1) {
      broken.push(`attempt ${a.eventId} 序号 ${a.attemptNo} 应为 ${i + 1},跳号/重复`);
    }
    if (successAttempt) {
      afterSuccess.push(`attempt ${a.eventId} 在成功后还敲,浪费配额`);
    }
    if (!a.outcome) {
      incomplete.push(`attempt ${a.eventId} 缺结果`);
    } else if (a.outcome === 'failure') {
      failureCount += 1;
      if (!a.errorClass) incomplete.push(`attempt ${a.eventId} 失败缺错误类`);
      if (a.errorClass === 'rate-limited' && !(typeof a.retryAfterSeconds === 'number' && a.retryAfterSeconds > 0)) {
        incomplete.push(`attempt ${a.eventId} rate-limited 缺 retryAfterSeconds`);
      }
    } else {
      if (!successAttempt) successAttempt = a;
      if (!a.resultDigest) incomplete.push(`attempt ${a.eventId} 成功缺结果摘要`);
      if (userFacing && !a.membershipSwitchRef) {
        incomplete.push(`attempt ${a.eventId} 用户面成功缺会员开关引用,成功不成立`);
      }
    }
    if (prevAttempt) {
      if (prevAttempt.outcome === 'failure' && prevAttempt.errorClass
        && AUTO_ACQUIRE_RETRY_PERMANENT.includes(prevAttempt.errorClass)) {
        permanentRetried.push(
          `attempt ${a.eventId} 在永久错误 ${prevAttempt.errorClass} 后还重试`,
        );
      }
      const gapSeconds = (parseTime(a.occurredAt, a.eventId)
        - parseTime(prevAttempt.occurredAt, prevAttempt.eventId)) / 1000;
      if (gapSeconds < 0) broken.push(`attempt ${a.eventId} 时刻早于上一次尝试`);
      if (config.backoffBaseSeconds === undefined || config.backoffCapSeconds === undefined) {
        incomplete.push('退避 base/cap 未注入,不垫判定');
      } else {
        const n = prevAttempt.attemptNo ?? i;
        const required = Math.min(
          config.backoffCapSeconds,
          config.backoffBaseSeconds * 2 ** Math.max(0, n - 1),
        );
        const floor = prevAttempt.errorClass === 'rate-limited'
          && typeof prevAttempt.retryAfterSeconds === 'number'
          ? Math.max(required, prevAttempt.retryAfterSeconds)
          : required;
        if (gapSeconds < floor) {
          backoffViolation.push(
            `attempt ${a.eventId} 间隔 ${gapSeconds}s 小于退避下限 ${floor}s`,
          );
        }
      }
    }
    prevAttempt = a;
  });

  if (config.maxAttempts === undefined) {
    if (attempts.length > 0) incomplete.push('maxAttempts 未注入,不垫判定');
  } else if (attempts.length > config.maxAttempts) {
    attemptsExceeded.push(`尝试 ${attempts.length} 次超封顶 ${config.maxAttempts}`);
  }

  const exhausts = events.filter((e) => e.kind === 'exhaust');
  const lastAttempt = attempts[attempts.length - 1] ?? null;
  const reachedCap = config.maxAttempts !== undefined && attempts.length >= config.maxAttempts;
  let exhaustedOk = false;
  if (reachedCap && lastAttempt?.outcome === 'failure' && !successAttempt) {
    if (exhausts.length === 0) {
      incomplete.push('次数耗尽未登记 exhaust 死信,悄悄丢数据');
    } else if (!exhausts[0].deadLetterRef) {
      incomplete.push('exhaust 缺死信引用');
    } else {
      exhaustedOk = true;
    }
  }
  if (exhausts.length > 0 && successAttempt) {
    broken.push('已成功还登记 exhaust,账对不上');
  }
  if (exhausts.length > 1) broken.push(`重复 exhaust ${exhausts.length} 件`);

  const verifies = events.filter((e) => e.kind === 'verify');
  let verificationCount = 0;
  for (const v of verifies) {
    if (!successAttempt) {
      broken.push(`verify ${v.eventId} 无成功尝试可核验`);
      continue;
    }
    if (v.actorId === c.executorId) {
      broken.push(`verify ${v.eventId} 核验人是执行人,自验不采信`);
      continue;
    }
    if (!v.evidenceRef) {
      incomplete.push(`verify ${v.eventId} 缺证据引用`);
      continue;
    }
    if (!(typeof v.checklistTotal === 'number' && v.checklistTotal > 0
      && v.checklistPassed === v.checklistTotal)) {
      incomplete.push(`verify ${v.eventId} 核验清单未全过`);
      continue;
    }
    if ((successAttempt as AutoAcquireRetryEvent).resultDigest && v.digest !== (successAttempt as AutoAcquireRetryEvent).resultDigest) {
      compromised.push(`verify ${v.eventId} 实查摘要不等于成功摘要,拿到的东西被换了`);
      continue;
    }
    verificationCount += 1;
  }
  if (successAttempt && config.minVerifications === undefined) {
    incomplete.push('minVerifications 未注入,不下 complete');
  }

  let elapsedHours: number | null = null;
  if (plan && events.length > 0) {
    elapsedHours = (parseTime(events[events.length - 1].occurredAt, 'last')
      - parseTime(plan.occurredAt, plan.eventId)) / 3_600_000;
  }
  const overdue = config.maxTotalHours !== undefined && elapsedHours !== null
    && elapsedHours > config.maxTotalHours;
  if (overdue) problems.push(`总时长 ${elapsedHours}h 超上限 ${config.maxTotalHours}h`);
  const stale = config.maxAgeDays !== undefined && events.length > 0
    && now.getTime() - parseTime(events[events.length - 1].occurredAt, 'last')
      > config.maxAgeDays * 86_400_000;
  if (stale) problems.push('末件太旧 stale');

  problems.push(...compromised, ...permanentRetried, ...attemptsExceeded,
    ...backoffViolation, ...afterSuccess, ...broken, ...incomplete);

  let verdict: AutoAcquireRetryVerdict;
  if (compromised.length > 0) verdict = 'compromised';
  else if (permanentRetried.length > 0) verdict = 'permanent-retried';
  else if (attemptsExceeded.length > 0) verdict = 'attempts-exceeded';
  else if (backoffViolation.length > 0) verdict = 'backoff-violation';
  else if (afterSuccess.length > 0) verdict = 'after-success';
  else if (broken.length > 0) verdict = 'broken-chain';
  else if (attempts.length === 0) verdict = 'insufficient-data';
  else if (overdue) verdict = 'overdue';
  else if (stale) verdict = 'stale';
  else if (incomplete.length > 0) verdict = 'incomplete';
  else if (exhaustedOk) verdict = 'exhausted';
  else if (!successAttempt) verdict = 'in-progress';
  else if (config.minVerifications === undefined || verificationCount < config.minVerifications) {
    verdict = 'succeeded-unverified';
  } else verdict = 'complete';

  const enabled = config.enabled === true;
  return {
    caseId: c.caseId,
    assetId: c.assetId,
    verdict,
    passed: enabled && verdict === 'complete',
    retryAllowed: enabled && verdict === 'in-progress',
    attemptCount: attempts.length,
    failureCount,
    verificationCount,
    elapsedHours,
    problems,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function summarizeAutoAcquireRetry(
  cases: readonly AutoAcquireRetryCase[],
  config: AutoAcquireRetryConfig = {},
  now: Date = new Date(),
): AutoAcquireRetrySummary {
  const assessments = cases.map((c) => assessAutoAcquireRetry(c, config, now));
  const seen = new Map<string, number>();
  for (const c of cases) seen.set(c.assetId, (seen.get(c.assetId) ?? 0) + 1);
  const duplicateAssets = [...seen.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const complete = assessments.filter((a) => a.verdict === 'complete').length;
  const inProgress = assessments.filter(
    (a) => a.verdict === 'in-progress' || a.verdict === 'succeeded-unverified',
  ).length;
  return {
    total: cases.length,
    complete,
    inProgress,
    failed: cases.length - complete - inProgress,
    coverage: config.coverageDenominator !== undefined
      ? cases.length / config.coverageDenominator
      : null,
    passed: config.enabled === true && cases.length > 0
      && duplicateAssets.length === 0 && complete === cases.length,
    duplicateAssets,
    assessments,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertAutoAcquireRetryComplete(
  c: AutoAcquireRetryCase,
  config: AutoAcquireRetryConfig = {},
  now: Date = new Date(),
): AutoAcquireRetryAssessment {
  const a = assessAutoAcquireRetry(c, config, now);
  if (!a.passed) throw new Error(`重试未干净成功: ${a.verdict} ${a.problems.join('; ')}`);
  return a;
}
