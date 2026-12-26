// 数据源自动化获取幂等口径 · 新功能片 (liudi-new-s5w173-1225)
//
// 本片只建幂等判定口径模型(纯函数判定),不真跑、不碰 D1、不推仓:
// 与续跑/检查点片分工:检查点管续跑点可不可信,续跑管中断后治理,
// 本片管同一操作被重复提交(重试/重放/双发)时只生效一次的判定。
// - 同键同载荷指纹且已完成:判 replay,返回已存结果引用,不再执行,
//   重放次数如实报,不拿重放冒充新执行。
// - 同键异指纹:判 conflict 恒拒——同一幂等键换了载荷是调用方错误,
//   不覆盖旧记录、不悄悄按新载荷执行。
// - 同键进行中:判 in-progress 恒挡,不并发双跑;结果未知(超时不知
//   成没成)判 unknown-outcome,须先对账,不许盲重试可能双生效。
// - 失败可重试有上限:同键同指纹失败且可重试才许再试,次数达上限
//   判 exhausted 须指挥官裁定;不可重试失败恒挡。
// - 键保留期:完成记录保留期内重放恒 replay;过期后同键再用明标
//   key-reused-after-expiry,不假装是同一笔;保留期可配不写死。
// - 证据必填、指纹须 64 位 sha256 形、键全账唯一;空账恒不通过,
//   覆盖分母未注入恒 null 不垫数。
// - 默认关 fail-closed(enabled 默认 false):关着只读判定照常,
//   executeAllowed 恒 false、断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false;
//   220/221/222 为指挥官报数,明标未独立核验。

export type AutoAcquireIdempotencyOperation =
  | 'fetch'
  | 'register'
  | 'warehouse'
  | 'send-judge'
  | 'catalog-card';

export type AutoAcquireIdempotencyRecordStatus =
  | 'in-progress'
  | 'completed'
  | 'failed'
  | 'unknown-outcome';

export interface AutoAcquireIdempotencyRecord {
  idempotencyKey: string;
  operation: AutoAcquireIdempotencyOperation;
  /** 载荷指纹:64 位小写 sha256 形。 */
  payloadFingerprint: string;
  sourceId: string;
  status: AutoAcquireIdempotencyRecordStatus;
  firstSeenAt: string;
  updatedAt: string;
  /** 已尝试次数,正整数。 */
  attemptCount: number;
  /** 完成时已存结果引用;未完成恒 null,不垫假结果。 */
  resultRef: string | null;
  /** 失败是否可重试;非 failed 恒 null。 */
  retryable: boolean | null;
  /** 已被重放命中次数,非负整数。 */
  replayCount: number;
  evidenceRef: string;
}

export interface AutoAcquireIdempotencyRequest {
  idempotencyKey: string;
  operation: AutoAcquireIdempotencyOperation;
  payloadFingerprint: string;
  sourceId: string;
  requestedAt: string;
  evidenceRef: string;
}

export interface AutoAcquireIdempotencyOptions {
  enabled?: boolean;
  /** 完成记录保留期(小时),可配,默认 24 只是口径起点。 */
  retentionHours?: number;
  /** 同键最大尝试次数,可配,默认 3 只是口径起点。 */
  maxAttempts?: number;
}

export type AutoAcquireIdempotencyDecisionKind =
  | 'execute-new'
  | 'replay'
  | 'retry-allowed'
  | 'blocked-in-progress'
  | 'blocked-conflict'
  | 'blocked-unknown-outcome'
  | 'blocked-exhausted'
  | 'blocked-not-retryable'
  | 'key-reused-after-expiry';

export interface AutoAcquireIdempotencyDecision {
  enabled: boolean;
  kind: AutoAcquireIdempotencyDecisionKind;
  /** 是否许真执行;默认关恒 false,replay/各类 blocked 恒 false。 */
  executeAllowed: boolean;
  /** replay 时已存结果引用;其余恒 null。 */
  storedResultRef: string | null;
  reasons: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const OPERATIONS: ReadonlySet<string> = new Set([
  'fetch',
  'register',
  'warehouse',
  'send-judge',
  'catalog-card',
]);
const STATUSES: ReadonlySet<string> = new Set([
  'in-progress',
  'completed',
  'failed',
  'unknown-outcome',
]);
const FINGERPRINT_RE = /^[0-9a-f]{64}$/;

function parseTime(value: string, field: string): number {
  const t = Date.parse(value);
  if (!value || Number.isNaN(t)) throw new Error(`bad time ${field}: ${value}`);
  return t;
}

function requireText(value: string, field: string): void {
  if (!value || !value.trim()) throw new Error(`missing ${field}`);
}

function checkFingerprint(value: string, field: string): void {
  if (!FINGERPRINT_RE.test(value ?? '')) {
    throw new Error(`bad payloadFingerprint ${field}: must be 64-char lowercase sha256`);
  }
}

function resolveOptions(options?: AutoAcquireIdempotencyOptions) {
  const retentionHours = options?.retentionHours ?? 24;
  const maxAttempts = options?.maxAttempts ?? 3;
  if (!Number.isFinite(retentionHours) || retentionHours <= 0) {
    throw new Error('bad retentionHours');
  }
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1) {
    throw new Error('bad maxAttempts');
  }
  return { enabled: options?.enabled ?? false, retentionHours, maxAttempts };
}

function validateRecord(r: AutoAcquireIdempotencyRecord): void {
  requireText(r.idempotencyKey, 'idempotencyKey');
  requireText(r.sourceId, 'sourceId');
  requireText(r.evidenceRef, 'evidenceRef');
  if (!OPERATIONS.has(r.operation)) throw new Error(`unknown operation: ${r.operation}`);
  if (!STATUSES.has(r.status)) throw new Error(`unknown status: ${r.status}`);
  checkFingerprint(r.payloadFingerprint, r.idempotencyKey);
  const first = parseTime(r.firstSeenAt, 'firstSeenAt');
  const updated = parseTime(r.updatedAt, 'updatedAt');
  if (updated < first) throw new Error(`updatedAt before firstSeenAt: ${r.idempotencyKey}`);
  if (!Number.isInteger(r.attemptCount) || r.attemptCount < 1) {
    throw new Error(`bad attemptCount: ${r.idempotencyKey}`);
  }
  if (!Number.isInteger(r.replayCount) || r.replayCount < 0) {
    throw new Error(`bad replayCount: ${r.idempotencyKey}`);
  }
  if (r.status === 'completed' && !r.resultRef) {
    throw new Error(`completed without resultRef: ${r.idempotencyKey}`);
  }
  if (r.status !== 'completed' && r.resultRef !== null) {
    throw new Error(`uncompleted with resultRef: ${r.idempotencyKey}`);
  }
  if (r.status === 'failed' && r.retryable === null) {
    throw new Error(`failed without retryable: ${r.idempotencyKey}`);
  }
  if (r.status !== 'failed' && r.retryable !== null) {
    throw new Error(`non-failed with retryable: ${r.idempotencyKey}`);
  }
}

function validateLedger(records: AutoAcquireIdempotencyRecord[]): void {
  const seen = new Set<string>();
  for (const r of records) {
    validateRecord(r);
    if (seen.has(r.idempotencyKey)) {
      throw new Error(`duplicate idempotencyKey in ledger: ${r.idempotencyKey}`);
    }
    seen.add(r.idempotencyKey);
  }
}

function decision(
  enabled: boolean,
  kind: AutoAcquireIdempotencyDecisionKind,
  storedResultRef: string | null,
  reasons: string[],
): AutoAcquireIdempotencyDecision {
  const executable =
    kind === 'execute-new' || kind === 'retry-allowed' || kind === 'key-reused-after-expiry';
  return {
    enabled,
    kind,
    executeAllowed: enabled && executable,
    storedResultRef,
    reasons,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function decideAutoAcquireIdempotency(
  request: AutoAcquireIdempotencyRequest,
  records: AutoAcquireIdempotencyRecord[],
  options?: AutoAcquireIdempotencyOptions,
): AutoAcquireIdempotencyDecision {
  const { enabled, retentionHours, maxAttempts } = resolveOptions(options);
  requireText(request.idempotencyKey, 'idempotencyKey');
  requireText(request.sourceId, 'sourceId');
  requireText(request.evidenceRef, 'evidenceRef');
  if (!OPERATIONS.has(request.operation)) {
    throw new Error(`unknown operation: ${request.operation}`);
  }
  checkFingerprint(request.payloadFingerprint, request.idempotencyKey);
  const requestedAt = parseTime(request.requestedAt, 'requestedAt');
  validateLedger(records);

  const existing = records.find((r) => r.idempotencyKey === request.idempotencyKey);
  if (!existing) {
    return decision(enabled, 'execute-new', null, ['no existing record for key']);
  }
  if (requestedAt < parseTime(existing.firstSeenAt, 'firstSeenAt')) {
    throw new Error(`request before firstSeenAt: ${request.idempotencyKey}`);
  }
  const samePayload =
    existing.payloadFingerprint === request.payloadFingerprint &&
    existing.operation === request.operation &&
    existing.sourceId === request.sourceId;

  if (!samePayload) {
    // 保留期已过且旧记录已完成:同键再用明标,不冒充同一笔。
    const expired =
      existing.status === 'completed' &&
      requestedAt - parseTime(existing.updatedAt, 'updatedAt') >
        retentionHours * 3600_000;
    if (expired) {
      return decision(enabled, 'key-reused-after-expiry', null, [
        'retention expired; key reuse is a new operation, not a replay',
      ]);
    }
    return decision(enabled, 'blocked-conflict', null, [
      'same idempotencyKey with different operation/source/payloadFingerprint',
    ]);
  }

  switch (existing.status) {
    case 'completed': {
      const expired =
        requestedAt - parseTime(existing.updatedAt, 'updatedAt') >
        retentionHours * 3600_000;
      if (expired) {
        return decision(enabled, 'key-reused-after-expiry', null, [
          'retention expired; stored result no longer replayed',
        ]);
      }
      return decision(enabled, 'replay', existing.resultRef, [
        `already completed; replay #${existing.replayCount + 1}, do not re-execute`,
      ]);
    }
    case 'in-progress':
      return decision(enabled, 'blocked-in-progress', null, [
        'same key already in progress; do not run concurrently',
      ]);
    case 'unknown-outcome':
      return decision(enabled, 'blocked-unknown-outcome', null, [
        'previous outcome unknown; reconcile before any retry',
      ]);
    case 'failed':
      if (existing.retryable !== true) {
        return decision(enabled, 'blocked-not-retryable', null, [
          'previous failure marked not retryable',
        ]);
      }
      if (existing.attemptCount >= maxAttempts) {
        return decision(enabled, 'blocked-exhausted', null, [
          `attemptCount ${existing.attemptCount} reached maxAttempts ${maxAttempts}; needs commander ruling`,
        ]);
      }
      return decision(enabled, 'retry-allowed', null, [
        `retryable failure, attempt ${existing.attemptCount + 1} of ${maxAttempts}`,
      ]);
  }
}

export interface AutoAcquireIdempotencySummary {
  enabled: boolean;
  passed: boolean;
  totalRecords: number;
  byStatus: Record<AutoAcquireIdempotencyRecordStatus, number>;
  totalReplays: number;
  /** 结果未知逐键点名,未对账恒不通过。 */
  unknownOutcomeKeys: string[];
  /** 尝试达上限的失败逐键点名。 */
  exhaustedKeys: string[];
  /** 应覆盖操作清单未登记者;分母未注入为 null。 */
  uncoveredOperations: string[] | null;
  coverageRate: number | null;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export function summarizeAutoAcquireIdempotency(
  records: AutoAcquireIdempotencyRecord[],
  expectedOperations?: AutoAcquireIdempotencyOperation[],
  options?: AutoAcquireIdempotencyOptions,
): AutoAcquireIdempotencySummary {
  const { enabled, maxAttempts } = resolveOptions(options);
  validateLedger(records);
  const byStatus: Record<AutoAcquireIdempotencyRecordStatus, number> = {
    'in-progress': 0,
    completed: 0,
    failed: 0,
    'unknown-outcome': 0,
  };
  let totalReplays = 0;
  const unknownOutcomeKeys: string[] = [];
  const exhaustedKeys: string[] = [];
  for (const r of records) {
    byStatus[r.status] += 1;
    totalReplays += r.replayCount;
    if (r.status === 'unknown-outcome') unknownOutcomeKeys.push(r.idempotencyKey);
    if (r.status === 'failed' && r.attemptCount >= maxAttempts) {
      exhaustedKeys.push(r.idempotencyKey);
    }
  }
  let uncoveredOperations: string[] | null = null;
  let coverageRate: number | null = null;
  if (expectedOperations !== undefined) {
    const present = new Set(records.map((r) => r.operation));
    uncoveredOperations = [...new Set(expectedOperations)].filter((op) => !present.has(op));
    coverageRate =
      expectedOperations.length === 0
        ? null
        : (new Set(expectedOperations).size - uncoveredOperations.length) /
          new Set(expectedOperations).size;
  }
  const passed =
    enabled &&
    records.length > 0 &&
    unknownOutcomeKeys.length === 0 &&
    exhaustedKeys.length === 0 &&
    (uncoveredOperations === null || uncoveredOperations.length === 0);
  return {
    enabled,
    passed,
    totalRecords: records.length,
    byStatus,
    totalReplays,
    unknownOutcomeKeys,
    exhaustedKeys,
    uncoveredOperations,
    coverageRate,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertAutoAcquireIdempotencyExecutable(
  d: AutoAcquireIdempotencyDecision,
): void {
  if (!d.executeAllowed) {
    throw new Error(
      `idempotency decision not executable: ${d.kind} (${d.reasons.join('; ')})`,
    );
  }
}
