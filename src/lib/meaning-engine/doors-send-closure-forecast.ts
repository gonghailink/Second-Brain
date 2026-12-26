// 意义引擎送判闭环预测口径 · 真接线新功能片 (liudi-new-s3w87-1225, 2026-12-25)
//
// 建在 doors-send-batch-window.ts(窗口判定)与 doors-send-progress-board.ts
// (208 门进度看板)之上:窗口片管"这一批现在能不能开窗",看板管"走到哪一步",
// 本片管"照这个窗口与批大小,还要几轮、预计何时全门闭环"的预测口径:
// - 剩余门数 = 总门数 - 已闭环 - 死信;死信单列点名,死信未裁定前
//   全门闭环预测恒 blocked,不拿剩余轮次冒充全门可闭环。
// - 预计轮次 = ceil(剩余门数 / 有效批大小);有效批大小受 maxBatchSize
//   (可配不写死,默认 20,承窗口片)钳制并记 clamped,不静默放大。
// - 预计时长 = (轮次-1) × 窗口间隔(可配,默认 60 分钟,承窗口片冷却口径);
//   预计闭环时刻 = 首窗时刻 + 预计时长。首窗取 nextWindowAt(窗口未开时)
//   或判定时刻 now(窗口已开时);窗口未开预测照算但恒 blocked 并点名,
//   不拿预测冒充已开窗。剩余为零轮次恒 0、预计时刻恒 null,不垫日期。
// - 预测须带证据:evidenceRef 必填(进度/窗口实查引用),无证据直接抛,
//   不拿旧数垫预测;坏计数(负数/已闭环+死信超总门数)直接抛不凑平。
// - 情景对照:给定批大小清单逐个算轮次/时长,清单重复/坏值直接抛,
//   帮选批大小但不替指挥官定版。
// - 默认快照照实盘:208 门、已闭环 0、死信 0、批大小 20、间隔 60 分钟
//   → 预计 11 轮;窗口因 D1 86.2% 预警档未开,预测 blocked,真数未翻。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读预测照常出数,
//   passed 恒 false、放行断言抛。空总门数不通过。
// 本片只判读预测,不真发出、不碰 D1、不改队列/看板状态;
// delivered=false accepted=false price=null chainClosed=false,真数未翻。

export interface SendClosureForecastConfig {
  /** 预测放行开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 单批上限,可配不写死(承窗口片口径)。 */
  maxBatchSize: number;
  /** 两窗最小间隔(分钟,可配,承窗口片冷却口径)。 */
  windowIntervalMinutes: number;
}

export const DEFAULT_SEND_CLOSURE_FORECAST_CONFIG: SendClosureForecastConfig = {
  enabled: false,
  maxBatchSize: 20,
  windowIntervalMinutes: 60,
};

/** 闭环预测快照(2026-12-25 17:08 CST):208 门全待闭环,批 20 间隔 60 分钟预计 11 轮,窗口未开 blocked,真数未翻。 */
export const SEND_CLOSURE_FORECAST_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:08:00+08:00',
  totalDoors: 208,
  chainClosedDoors: 0,
  deadLetterDoors: 0,
  remainingDoors: 208,
  batchSize: 20,
  windowIntervalMinutes: 60,
  forecastRounds: 11,
  windowOpen: false,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export interface SendClosureForecastInput {
  /** 总门数(看板实盘,默认锚点 208 由调用方传,不写死判定)。 */
  totalDoors: number;
  /** 已闭环门数(阿拉丁确认+指挥官验收齐)。 */
  chainClosedDoors: number;
  /** 死信门数(放弃入死信,未裁定前挡全门闭环预测)。 */
  deadLetterDoors: number;
  /** 本轮想用的批大小,正整数;超上限钳制并记 clamped。 */
  batchSize: number;
  /** 当前窗口是否已开(承窗口片判定,不自判 D1)。 */
  windowOpen: boolean;
  /** 窗口未开时下一窗时刻 ISO;窗口已开可为 null。 */
  nextWindowAt?: string | null;
  /** 进度/窗口实查证据引用,必填不垫预测。 */
  evidenceRef: string;
  /** 判定时刻 ISO。 */
  now: string;
}

export type ClosureForecastBlockReason =
  | 'disabled'
  | 'empty-total'
  | 'dead-letter-unresolved'
  | 'window-closed';

export interface SendClosureForecast {
  kind: 'meaning-engine-doors-send-closure-forecast';
  totalDoors: number;
  chainClosedDoors: number;
  deadLetterDoors: number;
  /** 剩余待闭环 = 总门数 - 已闭环 - 死信。 */
  remainingDoors: number;
  requestedBatchSize: number;
  /** 有效批大小 = min(请求批大小, 上限);剩余为零时恒 0。 */
  effectiveBatchSize: number;
  clamped: boolean;
  /** 预计轮次 = ceil(剩余/有效批大小);剩余为零恒 0。 */
  forecastRounds: number;
  /** 预计时长(分钟) = (轮次-1) × 窗口间隔;轮次≤1 恒 0。 */
  forecastDurationMinutes: number;
  /** 首窗时刻:窗口已开取 now,未开取 nextWindowAt;剩余为零恒 null。 */
  firstWindowAt: string | null;
  /** 预计闭环时刻 = 首窗 + 预计时长;剩余为零恒 null,不垫日期。 */
  forecastClosureAt: string | null;
  blockReasons: ClosureForecastBlockReason[];
  /** 开关开+非空+无死信+窗口开+剩余为零才 passed(已全闭环);预测本身不算闭环。 */
  passed: boolean;
  emptyNotPass: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function parseTime(v: unknown, what: string): number {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`closure-forecast ${what} required`);
  const t = Date.parse(v);
  if (Number.isNaN(t)) throw new Error(`closure-forecast ${what} invalid time`);
  return t;
}

function assertCount(v: number, what: string): void {
  if (!Number.isInteger(v) || v < 0) throw new Error(`closure-forecast ${what} invalid`);
}

function assertConfig(cfg: SendClosureForecastConfig): void {
  if (!Number.isInteger(cfg.maxBatchSize) || cfg.maxBatchSize <= 0) {
    throw new Error('closure-forecast maxBatchSize invalid');
  }
  if (!(cfg.windowIntervalMinutes >= 0)) {
    throw new Error('closure-forecast windowIntervalMinutes invalid');
  }
}

/**
 * 闭环预测:剩余门数、有效批大小、预计轮次/时长/闭环时刻逐项算清;
 * 死信未裁定、窗口未开、开关关逐项点名 blocked,不拿预测冒充闭环。
 */
export function forecastSendClosure(
  input: SendClosureForecastInput,
  config: Partial<SendClosureForecastConfig> = {},
): SendClosureForecast {
  const cfg: SendClosureForecastConfig = { ...DEFAULT_SEND_CLOSURE_FORECAST_CONFIG, ...config };
  assertConfig(cfg);
  assertCount(input?.totalDoors, 'totalDoors');
  assertCount(input.chainClosedDoors, 'chainClosedDoors');
  assertCount(input.deadLetterDoors, 'deadLetterDoors');
  if (input.chainClosedDoors + input.deadLetterDoors > input.totalDoors) {
    throw new Error('closure-forecast chainClosed+deadLetter exceeds totalDoors');
  }
  if (!Number.isInteger(input.batchSize) || input.batchSize <= 0) {
    throw new Error('closure-forecast batchSize invalid');
  }
  if (typeof input.evidenceRef !== 'string' || input.evidenceRef.trim() === '') {
    throw new Error('closure-forecast evidenceRef required');
  }
  const now = parseTime(input.now, 'now');

  const remainingDoors = input.totalDoors - input.chainClosedDoors - input.deadLetterDoors;
  const clamped = input.batchSize > cfg.maxBatchSize;
  const effectiveBatchSize = remainingDoors === 0
    ? 0
    : Math.min(input.batchSize, cfg.maxBatchSize, remainingDoors);
  const forecastRounds = remainingDoors === 0
    ? 0
    : Math.ceil(remainingDoors / effectiveBatchSize);
  const forecastDurationMinutes = forecastRounds <= 1
    ? 0
    : (forecastRounds - 1) * cfg.windowIntervalMinutes;

  let firstWindowAt: string | null = null;
  let forecastClosureAt: string | null = null;
  if (remainingDoors > 0) {
    let first: number;
    if (input.windowOpen) {
      first = now;
    } else {
      if (input.nextWindowAt == null) {
        throw new Error('closure-forecast nextWindowAt required when window closed');
      }
      first = parseTime(input.nextWindowAt, 'nextWindowAt');
      if (first < now) throw new Error('closure-forecast nextWindowAt in past');
    }
    firstWindowAt = new Date(first).toISOString();
    forecastClosureAt = new Date(first + forecastDurationMinutes * 60_000).toISOString();
  }

  const blockReasons: ClosureForecastBlockReason[] = [];
  if (!cfg.enabled) blockReasons.push('disabled');
  if (input.totalDoors === 0) blockReasons.push('empty-total');
  if (input.deadLetterDoors > 0) blockReasons.push('dead-letter-unresolved');
  if (!input.windowOpen && remainingDoors > 0) blockReasons.push('window-closed');

  return {
    kind: 'meaning-engine-doors-send-closure-forecast',
    totalDoors: input.totalDoors,
    chainClosedDoors: input.chainClosedDoors,
    deadLetterDoors: input.deadLetterDoors,
    remainingDoors,
    requestedBatchSize: input.batchSize,
    effectiveBatchSize,
    clamped,
    forecastRounds,
    forecastDurationMinutes,
    firstWindowAt,
    forecastClosureAt,
    blockReasons,
    passed:
      cfg.enabled &&
      input.totalDoors > 0 &&
      remainingDoors === 0 &&
      input.deadLetterDoors === 0,
    emptyNotPass: input.totalDoors === 0,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 全门已闭环放行断言:未过抛并逐项点名挡因,关着恒抛;预测轮次不算闭环。 */
export function assertSendClosureForecastPassed(forecast: SendClosureForecast): void {
  if (!forecast.passed) {
    const reasons = forecast.blockReasons.length > 0
      ? forecast.blockReasons.join(', ')
      : `remaining:${forecast.remainingDoors} forecastRounds:${forecast.forecastRounds}`;
    throw new Error(`send closure forecast not passed: ${reasons}`);
  }
}

export interface ClosureForecastScenario {
  batchSize: number;
  effectiveBatchSize: number;
  clamped: boolean;
  forecastRounds: number;
  forecastDurationMinutes: number;
}

/**
 * 批大小情景对照:同一剩余门数下逐个批大小算轮次/时长,帮选批大小;
 * 清单空/重复/坏值直接抛,不替指挥官定版、不真发出。
 */
export function forecastClosureScenarios(
  remainingDoors: number,
  batchSizes: readonly number[],
  config: Partial<SendClosureForecastConfig> = {},
): ClosureForecastScenario[] {
  const cfg: SendClosureForecastConfig = { ...DEFAULT_SEND_CLOSURE_FORECAST_CONFIG, ...config };
  assertConfig(cfg);
  assertCount(remainingDoors, 'remainingDoors');
  if (batchSizes.length === 0) throw new Error('closure-forecast batchSizes empty');
  const seen = new Set<number>();
  return batchSizes.map((batchSize) => {
    if (!Number.isInteger(batchSize) || batchSize <= 0) {
      throw new Error('closure-forecast scenario batchSize invalid');
    }
    if (seen.has(batchSize)) throw new Error(`closure-forecast duplicate scenario batchSize: ${batchSize}`);
    seen.add(batchSize);
    const effectiveBatchSize = remainingDoors === 0
      ? 0
      : Math.min(batchSize, cfg.maxBatchSize, remainingDoors);
    const forecastRounds = remainingDoors === 0
      ? 0
      : Math.ceil(remainingDoors / effectiveBatchSize);
    return {
      batchSize,
      effectiveBatchSize,
      clamped: batchSize > cfg.maxBatchSize,
      forecastRounds,
      forecastDurationMinutes: forecastRounds <= 1
        ? 0
        : (forecastRounds - 1) * cfg.windowIntervalMinutes,
    };
  });
}
