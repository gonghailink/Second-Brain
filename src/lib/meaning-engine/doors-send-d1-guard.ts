// 意义引擎送判 D1 护栏口径 · 真接线新功能片 (liudi-new-s3w89-1225, 2026-12-25)
//
// 建在 doors-send-batch-window.ts(窗口判定)与 doors-send-capacity-plan.ts
// (容量计划)之上:窗口片管"这一批能不能开窗",容量片管"预算够送多少",
// 本片管送判动作前最后一道 D1 护栏复核——读、写两条用量线一起过:
// - 读/写双线分档:日读、日写占比各自按释放 <70% / 预警 80% / 降级 90% /
//   停非必要 95% 分档(承窗口片 d1GuardBand,阈值可配不写死);任一线
//   达到或超过释放阈值即挡送判,逐线点名,不拿读线宽裕掩盖写线吃紧,
//   也不拿"只发一小批"绕护栏。2026-12-25 02:29 实数日读
//   4,311,126/5,000,000=86.2% 落预警档,护栏挡,真数未翻。
// - 未知恒挡:读或写用量未知(null)逐线点名 read-usage-unknown /
//   write-usage-unknown,不垫 0 冒充宽裕;已知线照常分档报数。
// - 送后投影:本批预计读/写成本由调用方注入(非负整数,本片不编造现役
//   成本),投影占比 = (已用+预计)/上限;当前在释放线下、投影越过释放
//   阈值同样挡并逐线点名 projected-*,防"发之前合规、发完爆线"。
//   余量 headroom*Reads/Writes = floor(上限×释放阈值)-已用,如实报
//   可为负,不凑平;未知线余量与投影恒 null 不垫数。
// - 证据必填:d1EvidenceRef + observedAt 必填,证据过期(默认 >360 分钟,
//   可配,承窗口片)点名 stale-evidence 挡护栏,未来时刻直接抛;
//   坏计数(已用超上限/上限非正/预计成本负数)直接抛不凑平。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判定照常出数,
//   allowed 恒 false、放行断言抛并逐项点名挡因。
// 本片只判读护栏,不真发出、不碰 D1、不改队列/窗口/容量状态;
// delivered=false accepted=false price=null chainClosed=false,真数未翻。

import {
  d1GuardBand,
  type D1GuardBand,
} from './doors-send-batch-window';

export type SendD1GuardBlockReason =
  | 'disabled'
  | 'read-usage-unknown'
  | 'write-usage-unknown'
  | 'read-above-release-threshold'
  | 'write-above-release-threshold'
  | 'projected-read-above-release-threshold'
  | 'projected-write-above-release-threshold'
  | 'stale-evidence';

export interface SendD1GuardConfig {
  /** 护栏放行开关,默认关 fail-closed。 */
  enabled: boolean;
  /** D1 释放阈值:读/写占比及投影均须低于此值(承窗口片口径)。 */
  d1ReleaseThreshold: number;
  /** D1 预警线(分档用,承窗口片口径)。 */
  d1WarnRatio: number;
  /** D1 降级线。 */
  d1DegradeRatio: number;
  /** D1 停非必要线。 */
  d1StopRatio: number;
  /** D1 证据最大年龄(分钟),超龄挡护栏(承窗口片口径)。 */
  maxEvidenceAgeMinutes: number;
}

export const DEFAULT_SEND_D1_GUARD_CONFIG: SendD1GuardConfig = {
  enabled: false,
  d1ReleaseThreshold: 0.7,
  d1WarnRatio: 0.8,
  d1DegradeRatio: 0.9,
  d1StopRatio: 0.95,
  maxEvidenceAgeMinutes: 360,
};

/** D1 护栏快照(2026-12-25 17:10 CST):日读 86.2% 预警档,日写实数待补不垫数,护栏挡,真数未翻。 */
export const SEND_D1_GUARD_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:10:00+08:00',
  d1DailyReadLimit: 5_000_000,
  d1ReadsUsed: 4_311_126,
  d1DailyReadRatio: 0.862,
  d1ReadBand: 'warn',
  d1DailyWriteRatio: null,
  guardAllowed: false,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export interface SendD1GuardInput {
  /** D1 日读已用量;未知传 null,恒挡不垫数。 */
  readsUsed: number | null;
  /** D1 日读上限,正整数。 */
  dailyReadLimit: number;
  /** D1 日写已用量;未知传 null,恒挡不垫数。 */
  writesUsed: number | null;
  /** D1 日写上限,正整数。 */
  dailyWriteLimit: number;
  /** 本批预计读成本,调用方注入,非负整数。 */
  estimatedReads: number;
  /** 本批预计写成本,调用方注入,非负整数。 */
  estimatedWrites: number;
  /** D1 数证据指针(实查记录引用),必填不垫数。 */
  d1EvidenceRef: string;
  /** D1 数观测时刻 ISO。 */
  observedAt: string;
  /** 判定时刻 ISO。 */
  now: string;
}

export interface SendD1GuardVerdict {
  kind: 'meaning-engine-doors-send-d1-guard';
  allowed: boolean;
  /** 挡因逐项点名;allowed 时为空。 */
  blockReasons: SendD1GuardBlockReason[];
  /** 日读占比;未知恒 null。 */
  readRatio: number | null;
  /** 日写占比;未知恒 null。 */
  writeRatio: number | null;
  readBand: D1GuardBand | null;
  writeBand: D1GuardBand | null;
  /** 送后投影日读占比;未知恒 null。 */
  projectedReadRatio: number | null;
  /** 送后投影日写占比;未知恒 null。 */
  projectedWriteRatio: number | null;
  /** 距释放天花板读余量,可为负;未知恒 null。 */
  headroomReads: number | null;
  /** 距释放天花板写余量,可为负;未知恒 null。 */
  headroomWrites: number | null;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function parseTime(v: unknown, what: string): number {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`d1-guard ${what} required`);
  const t = Date.parse(v);
  if (Number.isNaN(t)) throw new Error(`d1-guard ${what} invalid time`);
  return t;
}

function assertConfig(cfg: SendD1GuardConfig): void {
  const ratios = [cfg.d1ReleaseThreshold, cfg.d1WarnRatio, cfg.d1DegradeRatio, cfg.d1StopRatio];
  if (ratios.some((r) => typeof r !== 'number' || !(r > 0) || r > 1)) {
    throw new Error('d1-guard d1 ratio config invalid');
  }
  if (!(cfg.d1ReleaseThreshold < cfg.d1WarnRatio
    && cfg.d1WarnRatio < cfg.d1DegradeRatio
    && cfg.d1DegradeRatio < cfg.d1StopRatio)) {
    throw new Error('d1-guard d1 thresholds must be strictly increasing');
  }
  if (!(cfg.maxEvidenceAgeMinutes > 0)) {
    throw new Error('d1-guard evidence age config invalid');
  }
}

function assertUsage(used: number | null, limit: number, what: string): void {
  if (!Number.isInteger(limit) || limit <= 0) {
    throw new Error(`d1-guard ${what} limit invalid`);
  }
  if (used !== null && (!Number.isInteger(used) || used < 0 || used > limit)) {
    throw new Error(`d1-guard ${what} used invalid`);
  }
}

/**
 * 送判前 D1 护栏复核:开关、读/写双线分档、送后投影、证据新鲜度逐项过,
 * 任一挡下即 allowed=false 并逐项点名,不拿单线通过掩盖另一线挡项。
 */
export function evaluateSendD1Guard(
  input: SendD1GuardInput,
  config: Partial<SendD1GuardConfig> = {},
): SendD1GuardVerdict {
  const cfg: SendD1GuardConfig = { ...DEFAULT_SEND_D1_GUARD_CONFIG, ...config };
  assertConfig(cfg);
  assertUsage(input?.readsUsed, input?.dailyReadLimit, 'read');
  assertUsage(input?.writesUsed, input?.dailyWriteLimit, 'write');
  if (!Number.isInteger(input.estimatedReads) || input.estimatedReads < 0) {
    throw new Error('d1-guard estimatedReads invalid');
  }
  if (!Number.isInteger(input.estimatedWrites) || input.estimatedWrites < 0) {
    throw new Error('d1-guard estimatedWrites invalid');
  }
  if (typeof input.d1EvidenceRef !== 'string' || input.d1EvidenceRef.trim() === '') {
    throw new Error('d1-guard d1EvidenceRef required');
  }
  const now = parseTime(input.now, 'now');
  const observedAt = parseTime(input.observedAt, 'observedAt');
  if (observedAt > now) throw new Error('d1-guard observedAt in future');

  const blockReasons: SendD1GuardBlockReason[] = [];
  if (!cfg.enabled) blockReasons.push('disabled');

  const bandCfg = {
    enabled: cfg.enabled,
    maxBatchSize: 1,
    d1ReleaseThreshold: cfg.d1ReleaseThreshold,
    d1WarnRatio: cfg.d1WarnRatio,
    d1DegradeRatio: cfg.d1DegradeRatio,
    d1StopRatio: cfg.d1StopRatio,
    maxEvidenceAgeMinutes: cfg.maxEvidenceAgeMinutes,
    minIntervalMinutes: 0,
  };

  let readRatio: number | null = null;
  let readBand: D1GuardBand | null = null;
  let projectedReadRatio: number | null = null;
  let headroomReads: number | null = null;
  if (input.readsUsed === null) {
    blockReasons.push('read-usage-unknown');
  } else {
    readRatio = input.readsUsed / input.dailyReadLimit;
    readBand = d1GuardBand(readRatio, bandCfg);
    projectedReadRatio = (input.readsUsed + input.estimatedReads) / input.dailyReadLimit;
    headroomReads = Math.floor(input.dailyReadLimit * cfg.d1ReleaseThreshold) - input.readsUsed;
    if (readBand !== 'released') blockReasons.push('read-above-release-threshold');
    else if (projectedReadRatio >= cfg.d1ReleaseThreshold) {
      blockReasons.push('projected-read-above-release-threshold');
    }
  }

  let writeRatio: number | null = null;
  let writeBand: D1GuardBand | null = null;
  let projectedWriteRatio: number | null = null;
  let headroomWrites: number | null = null;
  if (input.writesUsed === null) {
    blockReasons.push('write-usage-unknown');
  } else {
    writeRatio = input.writesUsed / input.dailyWriteLimit;
    writeBand = d1GuardBand(writeRatio, bandCfg);
    projectedWriteRatio = (input.writesUsed + input.estimatedWrites) / input.dailyWriteLimit;
    headroomWrites = Math.floor(input.dailyWriteLimit * cfg.d1ReleaseThreshold) - input.writesUsed;
    if (writeBand !== 'released') blockReasons.push('write-above-release-threshold');
    else if (projectedWriteRatio >= cfg.d1ReleaseThreshold) {
      blockReasons.push('projected-write-above-release-threshold');
    }
  }

  if (now - observedAt > cfg.maxEvidenceAgeMinutes * 60_000) {
    blockReasons.push('stale-evidence');
  }

  return {
    kind: 'meaning-engine-doors-send-d1-guard',
    allowed: blockReasons.length === 0,
    blockReasons,
    readRatio,
    writeRatio,
    readBand,
    writeBand,
    projectedReadRatio,
    projectedWriteRatio,
    headroomReads,
    headroomWrites,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 护栏放行断言:挡下直接抛并逐项列原因,不发出。 */
export function assertSendD1GuardAllowed(verdict: SendD1GuardVerdict): void {
  if (!verdict.allowed) {
    throw new Error(
      `send d1 guard blocked: ${verdict.blockReasons.join(', ')}`
      + ` (read band ${verdict.readBand ?? 'unknown'}, write band ${verdict.writeBand ?? 'unknown'})`,
    );
  }
}
