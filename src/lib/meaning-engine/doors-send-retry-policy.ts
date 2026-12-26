// 意义引擎送判重试口径 · 真接线新功能片 (liudi-new-s3w83-1225, 2026-12-25)
//
// 建在 doors-send-queue.ts(逐门状态/真发出过闸)与
// doors-send-receipt-reconcile.ts(回执对账结局九类)之上:
// 队列管发不发、对账管回执翻不翻牌,本片管"发出失败后能不能重试、
// 隔多久重试、重试到几次停":
// - 退避:指数退避 baseDelayMinutes × multiplier^(已失败次数-1),
//   封顶 maxDelayMinutes 不无限涨;rate-limited 带 retryAfterMinutes
//   时取两者较大,不抢跑对方限速窗口。数值全可配不写死,坏配置抛。
// - 上限:maxAttempts 含首发,已失败次数达到上限恒 give-up,
//   不因失败类别可重试就无限重试;超上限的次数上报直接抛不垫账。
// - 幂等:同一门重试必须带同一 idempotencyKey(建议 doorId+期望 sha
//   派生),换键=可能重复送达,判 conflict 不重试;账本同门同次数
//   同键同失败类别重复登记幂等返回原判定不双计,同次数换键/换类别抛。
// - 冲突不重试:sha-mismatch / event-conflict / unknown-door /
//   no-expectation / confirmation-regression / invalid-receipt
//   是对账冲突或坏回执,重试只会放大冲突,恒 no-retry-conflict,
//   路由回对账/裁定;duplicate 已幂等送达不重试;auth-rejected
//   永久失败不重试。只有 transient-network / transient-timeout /
//   rate-limited / server-error 四类瞬时失败可重试。
// - 成功封存:记成功后该门不再接受失败登记,防成功后误重试双送。
// - 开关默认关 fail-closed:enabled 默认 false,关着判定恒不排重试、
//   断言抛;记账照常留痕。本片只判读不发出、不碰 D1;
//   delivered=false accepted=false price=null chainClosed=false,真数未翻。

export type SendFailureKind =
  | 'transient-network'
  | 'transient-timeout'
  | 'rate-limited'
  | 'server-error'
  | 'sha-mismatch'
  | 'event-conflict'
  | 'unknown-door'
  | 'no-expectation'
  | 'confirmation-regression'
  | 'invalid-receipt'
  | 'duplicate'
  | 'auth-rejected';

export type SendFailureClass = 'retryable' | 'conflict' | 'duplicate' | 'permanent';

export const SEND_FAILURE_CLASS: Readonly<Record<SendFailureKind, SendFailureClass>> = {
  'transient-network': 'retryable',
  'transient-timeout': 'retryable',
  'rate-limited': 'retryable',
  'server-error': 'retryable',
  'sha-mismatch': 'conflict',
  'event-conflict': 'conflict',
  'unknown-door': 'conflict',
  'no-expectation': 'conflict',
  'confirmation-regression': 'conflict',
  'invalid-receipt': 'conflict',
  duplicate: 'duplicate',
  'auth-rejected': 'permanent',
};

export type SendRetryDecisionKind =
  | 'retry-scheduled'
  | 'give-up-max-attempts'
  | 'no-retry-conflict'
  | 'no-retry-duplicate'
  | 'no-retry-permanent'
  | 'disabled';

export interface SendRetryPolicyConfig {
  /** 重试排程开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 最大尝试次数(含首发),可配不写死。 */
  maxAttempts: number;
  /** 首次重试退避基数(分钟),可配。 */
  baseDelayMinutes: number;
  /** 指数退避倍数,须 >=1,可配。 */
  backoffMultiplier: number;
  /** 单次退避封顶(分钟),可配。 */
  maxDelayMinutes: number;
}

export const DEFAULT_SEND_RETRY_POLICY_CONFIG: SendRetryPolicyConfig = {
  enabled: false,
  maxAttempts: 4,
  baseDelayMinutes: 5,
  backoffMultiplier: 2,
  maxDelayMinutes: 240,
};

/** 重试快照(2026-12-25 17:04 CST):208 门 ready 未真发出,无失败无重试,真数未翻。 */
export const SEND_RETRY_POLICY_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:04:00+08:00',
  readyDoors: 208,
  failuresRecorded: 0,
  retriesScheduled: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export interface SendFailureInput {
  doorId: string;
  /** 幂等键:同一门各次尝试必须一致,换键判冲突不重试。 */
  idempotencyKey: string;
  /** 已失败的尝试序号(1=首发失败),正整数且不超 maxAttempts。 */
  attempt: number;
  failureKind: SendFailureKind;
  /** 失败时刻 ISO。 */
  failedAt: string;
  /** 失败证据指针,必填不垫判定。 */
  evidenceRef: string;
  /** rate-limited 时对方给的等待分钟数;无则 null。 */
  retryAfterMinutes?: number | null;
}

export interface SendRetryVerdict {
  kind: 'meaning-engine-doors-send-retry-policy';
  doorId: string;
  decision: SendRetryDecisionKind;
  failureClass: SendFailureClass;
  /** 是否排了下一次重试;disabled/冲突/重复/永久/达上限恒 false。 */
  retryScheduled: boolean;
  /** 下一次尝试序号;不重试为 null。 */
  nextAttempt: number | null;
  /** 本次退避分钟数;不重试为 null。 */
  delayMinutes: number | null;
  /** 下一次重试时刻 ISO;不重试为 null。 */
  nextRetryAt: string | null;
  /** 判定原因逐项点名。 */
  reasons: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function parseTime(v: unknown, what: string): number {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`retry-policy ${what} required`);
  const t = Date.parse(v);
  if (Number.isNaN(t)) throw new Error(`retry-policy ${what} invalid time`);
  return t;
}

function assertConfig(cfg: SendRetryPolicyConfig): void {
  if (!Number.isInteger(cfg.maxAttempts) || cfg.maxAttempts <= 0) {
    throw new Error('retry-policy maxAttempts invalid');
  }
  if (!(cfg.baseDelayMinutes > 0) || !(cfg.maxDelayMinutes > 0)) {
    throw new Error('retry-policy delay config invalid');
  }
  if (!(cfg.backoffMultiplier >= 1)) {
    throw new Error('retry-policy backoffMultiplier invalid');
  }
  if (cfg.maxDelayMinutes < cfg.baseDelayMinutes) {
    throw new Error('retry-policy maxDelayMinutes below baseDelayMinutes');
  }
}

function assertFailureInput(input: SendFailureInput, cfg: SendRetryPolicyConfig): number {
  if (typeof input?.doorId !== 'string' || input.doorId.trim() === '') {
    throw new Error('retry-policy doorId required');
  }
  if (typeof input.idempotencyKey !== 'string' || input.idempotencyKey.trim() === '') {
    throw new Error('retry-policy idempotencyKey required');
  }
  if (!Number.isInteger(input.attempt) || input.attempt <= 0) {
    throw new Error('retry-policy attempt invalid');
  }
  if (input.attempt > cfg.maxAttempts) {
    throw new Error('retry-policy attempt exceeds maxAttempts');
  }
  if (!(input.failureKind in SEND_FAILURE_CLASS)) {
    throw new Error(`retry-policy unknown failureKind: ${String(input.failureKind)}`);
  }
  if (typeof input.evidenceRef !== 'string' || input.evidenceRef.trim() === '') {
    throw new Error('retry-policy evidenceRef required');
  }
  if (input.retryAfterMinutes != null && !(input.retryAfterMinutes >= 0)) {
    throw new Error('retry-policy retryAfterMinutes invalid');
  }
  return parseTime(input.failedAt, 'failedAt');
}

/** 第 attempt 次失败后的退避分钟数:指数退避封顶,rate-limited 取 retryAfter 较大者。 */
export function retryDelayMinutes(
  attempt: number,
  failureKind: SendFailureKind,
  retryAfterMinutes: number | null | undefined,
  cfg: SendRetryPolicyConfig,
): number {
  const backoff = Math.min(
    cfg.maxDelayMinutes,
    cfg.baseDelayMinutes * cfg.backoffMultiplier ** (attempt - 1),
  );
  if (failureKind === 'rate-limited' && retryAfterMinutes != null) {
    return Math.max(backoff, retryAfterMinutes);
  }
  return backoff;
}

/**
 * 一次性重试判定:失败类别、幂等键一致性、次数上限、开关逐项过。
 * expectedIdempotencyKey 为该门首发登记的键;传入且与本次不一致判冲突不重试。
 */
export function evaluateSendRetry(
  input: SendFailureInput,
  config: Partial<SendRetryPolicyConfig> = {},
  expectedIdempotencyKey?: string | null,
): SendRetryVerdict {
  const cfg: SendRetryPolicyConfig = { ...DEFAULT_SEND_RETRY_POLICY_CONFIG, ...config };
  assertConfig(cfg);
  const failedAt = assertFailureInput(input, cfg);
  const failureClass = SEND_FAILURE_CLASS[input.failureKind];
  const base = {
    kind: 'meaning-engine-doors-send-retry-policy' as const,
    doorId: input.doorId,
    failureClass,
    retryScheduled: false,
    nextAttempt: null,
    delayMinutes: null,
    nextRetryAt: null,
    delivered: false as const,
    accepted: false as const,
    price: null,
    chainClosed: false as const,
  };

  if (expectedIdempotencyKey != null && expectedIdempotencyKey !== input.idempotencyKey) {
    return {
      ...base,
      decision: 'no-retry-conflict',
      reasons: ['idempotency-key-changed'],
    };
  }
  if (failureClass === 'conflict') {
    return { ...base, decision: 'no-retry-conflict', reasons: [`conflict:${input.failureKind}`] };
  }
  if (failureClass === 'duplicate') {
    return { ...base, decision: 'no-retry-duplicate', reasons: ['already-delivered-duplicate'] };
  }
  if (failureClass === 'permanent') {
    return { ...base, decision: 'no-retry-permanent', reasons: [`permanent:${input.failureKind}`] };
  }
  if (input.attempt >= cfg.maxAttempts) {
    return {
      ...base,
      decision: 'give-up-max-attempts',
      reasons: [`attempt ${input.attempt} reached maxAttempts ${cfg.maxAttempts}`],
    };
  }
  if (!cfg.enabled) {
    return { ...base, decision: 'disabled', reasons: ['disabled'] };
  }
  const delay = retryDelayMinutes(input.attempt, input.failureKind, input.retryAfterMinutes, cfg);
  return {
    ...base,
    decision: 'retry-scheduled',
    retryScheduled: true,
    nextAttempt: input.attempt + 1,
    delayMinutes: delay,
    nextRetryAt: new Date(failedAt + delay * 60_000).toISOString(),
    reasons: [`retryable:${input.failureKind}`],
  };
}

/** 排重试断言:未排重试直接抛并点名判定,不发出。 */
export function assertRetryScheduled(verdict: SendRetryVerdict): void {
  if (!verdict.retryScheduled) {
    throw new Error(
      `send retry not scheduled for ${verdict.doorId}: ${verdict.decision} (${verdict.reasons.join(', ')})`,
    );
  }
}

export interface SendRetryLedgerEntry {
  doorId: string;
  idempotencyKey: string;
  attempt: number;
  failureKind: SendFailureKind;
  failedAt: string;
  evidenceRef: string;
  verdict: SendRetryVerdict;
}

export interface SendRetryLedgerState {
  entries: SendRetryLedgerEntry[];
  /** 已记成功的门:封存,不再接受失败登记。 */
  succeededDoorIds: string[];
}

export function createSendRetryLedger(): SendRetryLedgerState {
  return { entries: [], succeededDoorIds: [] };
}

/**
 * 记一笔失败并判重试:同门同次数同键同类别重复登记幂等返回原判定不双计;
 * 同门换键判冲突不重试(仍留痕);同门同次数换类别抛;已成功门抛。
 * 返回新状态(原状态不变)与判定。开关关着记账照常、恒不排重试。
 */
export function recordSendFailure(
  state: SendRetryLedgerState,
  input: SendFailureInput,
  config: Partial<SendRetryPolicyConfig> = {},
): { state: SendRetryLedgerState; verdict: SendRetryVerdict; idempotentReplay: boolean } {
  const cfg: SendRetryPolicyConfig = { ...DEFAULT_SEND_RETRY_POLICY_CONFIG, ...config };
  assertConfig(cfg);
  assertFailureInput(input, cfg);
  if (state.succeededDoorIds.includes(input.doorId)) {
    throw new Error(`retry-policy door already succeeded: ${input.doorId}`);
  }
  const sameAttempt = state.entries.find(
    (e) => e.doorId === input.doorId && e.attempt === input.attempt,
  );
  if (sameAttempt) {
    if (
      sameAttempt.idempotencyKey === input.idempotencyKey
      && sameAttempt.failureKind === input.failureKind
    ) {
      return { state, verdict: sameAttempt.verdict, idempotentReplay: true };
    }
    throw new Error(
      `retry-policy attempt conflict for ${input.doorId} attempt ${input.attempt}`,
    );
  }
  const firstEntry = state.entries.find((e) => e.doorId === input.doorId);
  const verdict = evaluateSendRetry(input, cfg, firstEntry?.idempotencyKey ?? null);
  const entry: SendRetryLedgerEntry = Object.freeze({
    doorId: input.doorId,
    idempotencyKey: input.idempotencyKey,
    attempt: input.attempt,
    failureKind: input.failureKind,
    failedAt: input.failedAt,
    evidenceRef: input.evidenceRef,
    verdict,
  });
  return {
    state: { entries: [...state.entries, entry], succeededDoorIds: [...state.succeededDoorIds] },
    verdict,
    idempotentReplay: false,
  };
}

/** 记成功封存:重复记成功幂等;成功后失败登记抛,防误重试双送。 */
export function recordSendSuccess(
  state: SendRetryLedgerState,
  doorId: string,
  evidenceRef: string,
): SendRetryLedgerState {
  if (typeof doorId !== 'string' || doorId.trim() === '') {
    throw new Error('retry-policy doorId required');
  }
  if (typeof evidenceRef !== 'string' || evidenceRef.trim() === '') {
    throw new Error('retry-policy evidenceRef required');
  }
  if (state.succeededDoorIds.includes(doorId)) return state;
  return { entries: [...state.entries], succeededDoorIds: [...state.succeededDoorIds, doorId] };
}

export interface SendRetryLedgerSummary {
  failuresRecorded: number;
  retriesScheduled: number;
  giveUp: number;
  noRetryConflict: number;
  succeededDoors: number;
  /** 空账不算通过:没失败记录只说明还没真发出,不说明重试口径已验。 */
  emptyNotPass: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export function summarizeSendRetryLedger(state: SendRetryLedgerState): SendRetryLedgerSummary {
  return {
    failuresRecorded: state.entries.length,
    retriesScheduled: state.entries.filter((e) => e.verdict.retryScheduled).length,
    giveUp: state.entries.filter((e) => e.verdict.decision === 'give-up-max-attempts').length,
    noRetryConflict: state.entries.filter((e) => e.verdict.decision === 'no-retry-conflict').length,
    succeededDoors: state.succeededDoorIds.length,
    emptyNotPass: state.entries.length === 0 && state.succeededDoorIds.length === 0,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
