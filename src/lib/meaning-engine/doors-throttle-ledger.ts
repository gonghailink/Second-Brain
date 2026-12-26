// 意义引擎限流台账口径 · 真接线新功能片 (liudi-new-s2w89-1225, 2026-12-25)
//
// 管"源把我们限流了之后,账怎么记、窗口到什么时候、谁都不许绕":
// - 源限流记录:每条限流事件逐条入账(sourceId/类别/观测时刻/证据),
//   类别分 http-429 / retry-after / quota-exceeded / access-blocked /
//   manual-pause;无证据不入账,不拿猜测垫窗口。重复事件幂等不双计,
//   同 eventId 换内容直接抛,不覆盖旧账。
// - 窗口:窗口终点由 retryAfterMinutes 或 windowEndsAt 明示;两者都缺
//   时用可配默认冷却(defaultCooldownMinutes)并明标 derived-default,
//   不冒充源方明示。窗口内恒 throttled 并给出 nextAllowedAt 与剩余
//   分钟;多条窗口取最晚终点,不因新一条短窗口把旧长窗口冲掉。
//   窗口过了只翻 clear,历史记录保留不删。
// - 绕限流禁:窗口内抓取、换身份/换 IP/换 key 规避、忽略
//   retry-after 抢跑,一律判 bypass-forbidden 并留痕;绕行尝试不
//   缩短窗口、不清账。assertFetchAllowed 在窗口内恒抛并点名终点。
// - 未知不等于不限:台账里没记录的源判 unknown-no-record,不冒充
//   已核验不限流;空台账不算通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着记账/判读照常,
//   但放行断言恒抛、summary.passed 恒 false。本片只判读不真抓、
//   不碰 D1;delivered=false accepted=false price=null
//   chainClosed=false,真数未翻。

export type ThrottleKind =
  | 'http-429'
  | 'retry-after'
  | 'quota-exceeded'
  | 'access-blocked'
  | 'manual-pause';

export type ThrottleWindowBasis = 'retry-after' | 'window-ends-at' | 'derived-default';

export type ThrottleBypassKind =
  | 'fetch-in-window'
  | 'rotate-identity'
  | 'rotate-ip'
  | 'rotate-key'
  | 'ignore-retry-after';

export interface ThrottleLedgerConfig {
  /** 放行开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 源方未明示窗口时的默认冷却(分钟),可配不写死。 */
  defaultCooldownMinutes: number;
  /** 窗口终点后安全余量(分钟),可配,防贴边抢跑。 */
  safetyMarginMinutes: number;
}

export const DEFAULT_THROTTLE_LEDGER_CONFIG: ThrottleLedgerConfig = {
  enabled: false,
  defaultCooldownMinutes: 60,
  safetyMarginMinutes: 0,
};

export const THROTTLE_LEDGER_TRUE_NUMBERS = {
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export interface ThrottleEventInput {
  eventId: string;
  sourceId: string;
  kind: ThrottleKind;
  /** 观测到限流的时刻 ISO。 */
  observedAt: string;
  /** 证据指针必填:响应头/日志/回执引用,无证据不入账。 */
  evidenceRef: string;
  /** 源方明示的 Retry-After(分钟),与 windowEndsAt 至少给一个为佳。 */
  retryAfterMinutes?: number;
  /** 源方明示的窗口终点 ISO。 */
  windowEndsAt?: string;
  note?: string;
}

export interface ThrottleRecord extends ThrottleEventInput {
  windowBasis: ThrottleWindowBasis;
  /** 含安全余量的最早可抓时刻 ISO。 */
  nextAllowedAt: string;
}

export interface ThrottleBypassAttempt {
  sourceId: string;
  kind: ThrottleBypassKind;
  attemptedAt: string;
  evidenceRef: string;
  verdict: 'bypass-forbidden';
  /** 尝试时窗口终点;无窗口记录时为 null,仍禁规避类动作。 */
  windowEndsAt: string | null;
}

export interface ThrottleStatus {
  sourceId: string;
  state: 'throttled' | 'clear' | 'unknown-no-record';
  recordCount: number;
  /** throttled 时的最早可抓时刻,否则 null。 */
  nextAllowedAt: string | null;
  remainingMinutes: number | null;
  bypassAttempts: number;
}

export interface ThrottleLedgerSummary {
  enabled: boolean;
  sources: number;
  records: number;
  throttledSources: string[];
  clearSources: string[];
  bypassAttempts: number;
  /** 空台账恒 false;关着恒 false。 */
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const THROTTLE_KINDS: ReadonlySet<string> = new Set([
  'http-429',
  'retry-after',
  'quota-exceeded',
  'access-blocked',
  'manual-pause',
]);

const BYPASS_KINDS: ReadonlySet<string> = new Set([
  'fetch-in-window',
  'rotate-identity',
  'rotate-ip',
  'rotate-key',
  'ignore-retry-after',
]);

function parseTime(value: string, field: string): number {
  const ms = Date.parse(value);
  if (!value || Number.isNaN(ms)) throw new Error(`throttle-ledger: bad ${field}: ${value}`);
  return ms;
}

function requireText(value: string, field: string): string {
  if (!value || !value.trim()) throw new Error(`throttle-ledger: ${field} required`);
  return value;
}

export class ThrottleLedger {
  private readonly config: ThrottleLedgerConfig;
  private readonly recordsByEvent = new Map<string, ThrottleRecord>();
  private readonly bypassLog: ThrottleBypassAttempt[] = [];

  constructor(config: Partial<ThrottleLedgerConfig> = {}) {
    this.config = { ...DEFAULT_THROTTLE_LEDGER_CONFIG, ...config };
    if (!(this.config.defaultCooldownMinutes > 0)) {
      throw new Error('throttle-ledger: defaultCooldownMinutes must be > 0');
    }
    if (!(this.config.safetyMarginMinutes >= 0)) {
      throw new Error('throttle-ledger: safetyMarginMinutes must be >= 0');
    }
  }

  get enabled(): boolean {
    return this.config.enabled;
  }

  /** 记一条限流事件;同 eventId 同内容幂等返回原记录,换内容抛。 */
  record(input: ThrottleEventInput): ThrottleRecord {
    requireText(input.eventId, 'eventId');
    requireText(input.sourceId, 'sourceId');
    requireText(input.evidenceRef, 'evidenceRef');
    if (!THROTTLE_KINDS.has(input.kind)) {
      throw new Error(`throttle-ledger: unknown kind: ${input.kind}`);
    }
    const observedMs = parseTime(input.observedAt, 'observedAt');

    let basis: ThrottleWindowBasis;
    let endMs: number;
    if (input.windowEndsAt !== undefined) {
      basis = 'window-ends-at';
      endMs = parseTime(input.windowEndsAt, 'windowEndsAt');
      if (endMs < observedMs) throw new Error('throttle-ledger: windowEndsAt before observedAt');
    } else if (input.retryAfterMinutes !== undefined) {
      if (!(input.retryAfterMinutes > 0)) {
        throw new Error('throttle-ledger: retryAfterMinutes must be > 0');
      }
      basis = 'retry-after';
      endMs = observedMs + input.retryAfterMinutes * 60_000;
    } else {
      basis = 'derived-default';
      endMs = observedMs + this.config.defaultCooldownMinutes * 60_000;
    }
    if (
      input.retryAfterMinutes !== undefined &&
      input.windowEndsAt !== undefined &&
      Math.abs(observedMs + input.retryAfterMinutes * 60_000 - endMs) > 60_000
    ) {
      throw new Error('throttle-ledger: retryAfterMinutes conflicts with windowEndsAt');
    }

    const record: ThrottleRecord = {
      ...input,
      windowBasis: basis,
      nextAllowedAt: new Date(endMs + this.config.safetyMarginMinutes * 60_000).toISOString(),
    };
    const existing = this.recordsByEvent.get(input.eventId);
    if (existing) {
      const same =
        existing.sourceId === record.sourceId &&
        existing.kind === record.kind &&
        existing.observedAt === record.observedAt &&
        existing.evidenceRef === record.evidenceRef &&
        existing.nextAllowedAt === record.nextAllowedAt;
      if (!same) throw new Error(`throttle-ledger: event conflict: ${input.eventId}`);
      return existing;
    }
    this.recordsByEvent.set(input.eventId, record);
    return record;
  }

  private recordsFor(sourceId: string): ThrottleRecord[] {
    return [...this.recordsByEvent.values()].filter((r) => r.sourceId === sourceId);
  }

  /** 判读某源在 at 时刻的限流状态;多窗口取最晚终点。 */
  status(sourceId: string, at: string): ThrottleStatus {
    requireText(sourceId, 'sourceId');
    const atMs = parseTime(at, 'at');
    const records = this.recordsFor(sourceId);
    const bypassAttempts = this.bypassLog.filter((b) => b.sourceId === sourceId).length;
    if (records.length === 0) {
      return {
        sourceId,
        state: 'unknown-no-record',
        recordCount: 0,
        nextAllowedAt: null,
        remainingMinutes: null,
        bypassAttempts,
      };
    }
    const latestEnd = Math.max(...records.map((r) => Date.parse(r.nextAllowedAt)));
    if (atMs < latestEnd) {
      return {
        sourceId,
        state: 'throttled',
        recordCount: records.length,
        nextAllowedAt: new Date(latestEnd).toISOString(),
        remainingMinutes: Math.ceil((latestEnd - atMs) / 60_000),
        bypassAttempts,
      };
    }
    return {
      sourceId,
      state: 'clear',
      recordCount: records.length,
      nextAllowedAt: null,
      remainingMinutes: null,
      bypassAttempts,
    };
  }

  /**
   * 登记一次绕限流尝试:恒判 bypass-forbidden 并留痕,
   * 不缩短窗口、不清账。规避类动作(换身份/IP/key)即使无窗口
   * 记录也禁——没记录不等于可以规避。
   */
  recordBypassAttempt(input: {
    sourceId: string;
    kind: ThrottleBypassKind;
    attemptedAt: string;
    evidenceRef: string;
  }): ThrottleBypassAttempt {
    requireText(input.sourceId, 'sourceId');
    requireText(input.evidenceRef, 'evidenceRef');
    if (!BYPASS_KINDS.has(input.kind)) {
      throw new Error(`throttle-ledger: unknown bypass kind: ${input.kind}`);
    }
    parseTime(input.attemptedAt, 'attemptedAt');
    const status = this.status(input.sourceId, input.attemptedAt);
    const attempt: ThrottleBypassAttempt = {
      ...input,
      verdict: 'bypass-forbidden',
      windowEndsAt: status.nextAllowedAt,
    };
    this.bypassLog.push(attempt);
    return attempt;
  }

  bypassAttempts(): readonly ThrottleBypassAttempt[] {
    return [...this.bypassLog];
  }

  /**
   * 放行断言:开关关着恒抛;窗口内恒抛并点名终点;
   * 无记录源恒抛(未知不等于不限,须先有核查证据另账放行)。
   */
  assertFetchAllowed(sourceId: string, at: string): ThrottleStatus {
    if (!this.config.enabled) throw new Error('throttle-ledger: disabled (fail-closed)');
    const status = this.status(sourceId, at);
    if (status.state === 'throttled') {
      throw new Error(
        `throttle-ledger: ${sourceId} throttled until ${status.nextAllowedAt} ` +
          `(${status.remainingMinutes}min left), bypass forbidden`,
      );
    }
    if (status.state === 'unknown-no-record') {
      throw new Error(`throttle-ledger: ${sourceId} unknown-no-record, not verified unlimited`);
    }
    return status;
  }

  summary(at: string): ThrottleLedgerSummary {
    parseTime(at, 'at');
    const sourceIds = [...new Set([...this.recordsByEvent.values()].map((r) => r.sourceId))];
    const throttledSources: string[] = [];
    const clearSources: string[] = [];
    for (const sourceId of sourceIds) {
      const s = this.status(sourceId, at);
      if (s.state === 'throttled') throttledSources.push(sourceId);
      else if (s.state === 'clear') clearSources.push(sourceId);
    }
    return {
      enabled: this.config.enabled,
      sources: sourceIds.length,
      records: this.recordsByEvent.size,
      throttledSources,
      clearSources,
      bypassAttempts: this.bypassLog.length,
      passed: this.config.enabled && this.recordsByEvent.size > 0 && throttledSources.length === 0,
      ...THROTTLE_LEDGER_TRUE_NUMBERS,
    };
  }
}
