// 意义引擎送判批次窗口口径 · 真接线新功能片 (liudi-new-s3w82-1225, 2026-12-25)
//
// 建在 doors-send-queue.ts 之上:队列管逐门状态与真发出过闸
// (assertDispatchAllowed:开关关/D1 未降到释放阈值下/扫表一律抛),
// 本片管"这一批现在能不能开窗、能开多大"的一次性窗口判定:
// - 开关默认关 fail-closed:enabled 默认 false,关着窗口恒 closed、allowedBatchSize=0。
// - D1 护栏分档(与全队用量护栏同口径):释放阈值 <70% 才许真发出(承队列片);
//   ≥70% 窗口不开,并按 80% 预警 / 90% 降级 / 95% 停非必要逐档标明严重度,
//   不拿"只发一小批"绕过释放阈值。2026-12-25 02:29 实数日读 86.2%
//   (4,311,126/5,000,000)落在预警档,窗口 closed。
// - D1 数必须带证据:d1EvidenceRef + observedAt 必填,证据过期(默认 >360 分钟,
//   可配)判 stale-evidence 不开窗,不拿旧数垫判定;未来时刻直接抛。
// - 批大小:requestedBatchSize 须正整数,超 maxBatchSize(可配不写死,默认 20)
//   钳到上限并记 clamped,不静默放大;readyCount=0 空批不开窗(empty-not-open)。
// - 窗口间隔:minIntervalMinutes(可配,默认 60)内已开过批则冷却不开,
//   给出 nextWindowAt;无 lastBatchAt 不受冷却限制。
// - 本片只判读不发出:不真发出、不碰 D1、不改队列状态;
//   delivered=false accepted=false price=null chainClosed=false,真数未翻。

export type D1GuardBand = 'released' | 'above-release' | 'warn' | 'degrade' | 'stop';

export type BatchWindowBlockReason =
  | 'disabled'
  | 'd1-above-release-threshold'
  | 'd1-stale-evidence'
  | 'empty-ready'
  | 'cooldown';

export interface SendBatchWindowConfig {
  /** 真发出开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 单批上限,可配不写死。 */
  maxBatchSize: number;
  /** D1 释放阈值:日读占比须低于此值才开窗(承队列片口径)。 */
  d1ReleaseThreshold: number;
  /** D1 预警线。 */
  d1WarnRatio: number;
  /** D1 降级线。 */
  d1DegradeRatio: number;
  /** D1 停非必要线。 */
  d1StopRatio: number;
  /** D1 证据最大年龄(分钟),超龄不开窗。 */
  maxEvidenceAgeMinutes: number;
  /** 两批最小间隔(分钟)。 */
  minIntervalMinutes: number;
}

export const DEFAULT_SEND_BATCH_WINDOW_CONFIG: SendBatchWindowConfig = {
  enabled: false,
  maxBatchSize: 20,
  d1ReleaseThreshold: 0.7,
  d1WarnRatio: 0.8,
  d1DegradeRatio: 0.9,
  d1StopRatio: 0.95,
  maxEvidenceAgeMinutes: 360,
  minIntervalMinutes: 60,
};

/** 窗口快照(2026-12-25 17:03 CST):208 门 ready 待送,D1 86.2% 预警档,窗口不开,真数未翻。 */
export const SEND_BATCH_WINDOW_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:03:00+08:00',
  readyDoors: 208,
  d1DailyReadRatio: 0.862,
  d1Band: 'warn',
  windowOpen: false,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export interface SendBatchWindowInput {
  /** D1 日读占比快照(0~1),须带证据。 */
  d1DailyReadRatio: number;
  /** D1 数证据指针(实查记录引用),必填不垫数。 */
  d1EvidenceRef: string;
  /** D1 数观测时刻 ISO。 */
  observedAt: string;
  /** 本批想发多少门,正整数。 */
  requestedBatchSize: number;
  /** 队列里 ready 门数。 */
  readyCount: number;
  /** 上一批开窗时刻 ISO;无则 null。 */
  lastBatchAt?: string | null;
  /** 判定时刻 ISO。 */
  now: string;
}

export interface SendBatchWindowVerdict {
  kind: 'meaning-engine-doors-send-batch-window';
  open: boolean;
  /** 不开窗原因逐项点名;open 时为空。 */
  blockReasons: BatchWindowBlockReason[];
  d1Band: D1GuardBand;
  /** 本窗许发门数;closed 恒 0。 */
  allowedBatchSize: number;
  /** requested 超上限被钳。 */
  clamped: boolean;
  /** 冷却中下一窗时刻;非冷却为 null。 */
  nextWindowAt: string | null;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function parseTime(v: unknown, what: string): number {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`batch-window ${what} required`);
  const t = Date.parse(v);
  if (Number.isNaN(t)) throw new Error(`batch-window ${what} invalid time`);
  return t;
}

function assertConfig(cfg: SendBatchWindowConfig): void {
  if (!Number.isInteger(cfg.maxBatchSize) || cfg.maxBatchSize <= 0) {
    throw new Error('batch-window maxBatchSize invalid');
  }
  const ratios = [cfg.d1ReleaseThreshold, cfg.d1WarnRatio, cfg.d1DegradeRatio, cfg.d1StopRatio];
  if (ratios.some((r) => typeof r !== 'number' || !(r > 0) || r > 1)) {
    throw new Error('batch-window d1 ratio config invalid');
  }
  if (!(cfg.d1ReleaseThreshold < cfg.d1WarnRatio
    && cfg.d1WarnRatio < cfg.d1DegradeRatio
    && cfg.d1DegradeRatio < cfg.d1StopRatio)) {
    throw new Error('batch-window d1 thresholds must be strictly increasing');
  }
  if (!(cfg.maxEvidenceAgeMinutes > 0) || !(cfg.minIntervalMinutes >= 0)) {
    throw new Error('batch-window interval config invalid');
  }
}

/** D1 占比分档:released(<释放阈值) / above-release / warn / degrade / stop。 */
export function d1GuardBand(ratio: number, cfg: SendBatchWindowConfig): D1GuardBand {
  if (ratio >= cfg.d1StopRatio) return 'stop';
  if (ratio >= cfg.d1DegradeRatio) return 'degrade';
  if (ratio >= cfg.d1WarnRatio) return 'warn';
  if (ratio >= cfg.d1ReleaseThreshold) return 'above-release';
  return 'released';
}

/**
 * 一次性窗口判定:开关、D1 护栏与证据新鲜度、批大小、ready 数、批间隔逐项过,
 * 任一挡下即 closed 并逐项点名,不拿单项通过掩盖其余挡项。
 */
export function evaluateSendBatchWindow(
  input: SendBatchWindowInput,
  config: Partial<SendBatchWindowConfig> = {},
): SendBatchWindowVerdict {
  const cfg: SendBatchWindowConfig = { ...DEFAULT_SEND_BATCH_WINDOW_CONFIG, ...config };
  assertConfig(cfg);
  if (typeof input?.d1DailyReadRatio !== 'number'
    || !(input.d1DailyReadRatio >= 0) || input.d1DailyReadRatio > 1) {
    throw new Error('batch-window d1DailyReadRatio invalid');
  }
  if (typeof input.d1EvidenceRef !== 'string' || input.d1EvidenceRef.trim() === '') {
    throw new Error('batch-window d1EvidenceRef required');
  }
  if (!Number.isInteger(input.requestedBatchSize) || input.requestedBatchSize <= 0) {
    throw new Error('batch-window requestedBatchSize invalid');
  }
  if (!Number.isInteger(input.readyCount) || input.readyCount < 0) {
    throw new Error('batch-window readyCount invalid');
  }
  const now = parseTime(input.now, 'now');
  const observedAt = parseTime(input.observedAt, 'observedAt');
  if (observedAt > now) throw new Error('batch-window observedAt in future');

  const blockReasons: BatchWindowBlockReason[] = [];
  if (!cfg.enabled) blockReasons.push('disabled');

  const band = d1GuardBand(input.d1DailyReadRatio, cfg);
  if (band !== 'released') blockReasons.push('d1-above-release-threshold');
  if (now - observedAt > cfg.maxEvidenceAgeMinutes * 60_000) {
    blockReasons.push('d1-stale-evidence');
  }
  if (input.readyCount === 0) blockReasons.push('empty-ready');

  let nextWindowAt: string | null = null;
  if (input.lastBatchAt != null) {
    const last = parseTime(input.lastBatchAt, 'lastBatchAt');
    if (last > now) throw new Error('batch-window lastBatchAt in future');
    const next = last + cfg.minIntervalMinutes * 60_000;
    if (now < next) {
      blockReasons.push('cooldown');
      nextWindowAt = new Date(next).toISOString();
    }
  }

  const clamped = input.requestedBatchSize > cfg.maxBatchSize;
  const open = blockReasons.length === 0;
  return {
    kind: 'meaning-engine-doors-send-batch-window',
    open,
    blockReasons,
    d1Band: band,
    allowedBatchSize: open
      ? Math.min(input.requestedBatchSize, cfg.maxBatchSize, input.readyCount)
      : 0,
    clamped,
    nextWindowAt,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 开窗断言:closed 直接抛并逐项列原因,不发出。 */
export function assertSendBatchWindowOpen(verdict: SendBatchWindowVerdict): void {
  if (!verdict.open) {
    throw new Error(
      `send batch window closed: ${verdict.blockReasons.join(', ')} (d1 band ${verdict.d1Band})`,
    );
  }
}

/**
 * 按窗口判定从 ready 门名单取本批:closed 取空,open 取 allowedBatchSize 件;
 * 名单重复直接抛不双计。本函数不改队列状态、不真发出。
 */
export function takeWindowBatch(readyDoorIds: readonly string[], verdict: SendBatchWindowVerdict): string[] {
  const seen = new Set<string>();
  for (const id of readyDoorIds) {
    if (typeof id !== 'string' || id.trim() === '') throw new Error('batch-window door id required');
    if (seen.has(id)) throw new Error(`batch-window duplicate door: ${id}`);
    seen.add(id);
  }
  if (!verdict.open) return [];
  return readyDoorIds.slice(0, verdict.allowedBatchSize);
}
