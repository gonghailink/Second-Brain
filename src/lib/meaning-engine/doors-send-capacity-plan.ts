// 意义引擎送判容量计划口径 · 真接线新功能片 (liudi-new-s3w88-1225, 2026-12-25)
//
// 建在 doors-send-batch-window.ts(窗口判定)与 doors-send-closure-forecast.ts
// (闭环预测)之上:窗口片管"这一批现在能不能开窗",预测片管"还要几轮",
// 本片管"D1 读预算还剩多少、今天最多能送多少门、要分几天送完"的容量计划:
// - D1 预算只花到释放天花板为止:天花板 = floor(日读上限 × 释放阈值),
//   释放阈值默认 0.7 承窗口片口径、可配不写死;已用量达到或超过天花板,
//   今日送判预算恒 0 并点名 d1-budget-exhausted,不拿"只发一小批"绕护栏。
//   2026-12-25 02:29 实数日读 4,311,126/5,000,000=86.2%,天花板 3,500,000,
//   已用量早已越过,今日预算 0、计划 blocked,真数未翻。
// - 每门读成本由调用方注入(perDoorReadCost,正整数),本片不编造现役成本;
//   今日可负担门数 = floor(预算读数 / 每门成本),余数如实报 leftoverReads
//   不凑整门。批大小受 maxBatchSize(可配,默认 20,承窗口片)钳制记 clamped。
// - 今日计划门数 = min(可负担门数, 有效批大小 × 每日最大轮次, 剩余门数);
//   每日最大轮次可配不写死。预计天数按"每日预算同今日"假设算并明标
//   assumesSameDailyBudget,预算为零时恒 null 不垫天数;剩余为零天数恒 0。
// - 总轮次 = ceil(剩余门数 / 有效批大小),与预测片同口径;剩余为零恒 0。
// - 计划须带证据:d1EvidenceRef + observedAt 必填,证据过期(默认 >360 分钟,
//   可配,承窗口片)点名 d1-stale-evidence 挡计划,未来时刻直接抛;
//   坏计数(已用量超上限/剩余超总门数/成本非正)直接抛不凑平。
// - 情景对照:给定每门成本清单逐个算可负担门数/预计天数,清单空/重复/
//   坏值直接抛,帮核成本但不替指挥官定版。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读计划照常出数,
//   passed 恒 false、放行断言抛。空总门数不通过。
// 本片只判读计划,不真发出、不碰 D1、不改队列/窗口/看板状态;
// delivered=false accepted=false price=null chainClosed=false,真数未翻。

import { d1GuardBand, type D1GuardBand } from './doors-send-batch-window';

export interface SendCapacityPlanConfig {
  /** 计划放行开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 单批上限,可配不写死(承窗口片口径)。 */
  maxBatchSize: number;
  /** D1 释放阈值:预算只花到日读上限的此占比为止(承窗口片口径)。 */
  d1ReleaseThreshold: number;
  /** D1 预警线(分档用,承窗口片口径)。 */
  d1WarnRatio: number;
  /** D1 降级线。 */
  d1DegradeRatio: number;
  /** D1 停非必要线。 */
  d1StopRatio: number;
  /** 每日最大送判轮次,可配不写死。 */
  maxRoundsPerDay: number;
  /** D1 证据最大年龄(分钟),超龄挡计划(承窗口片口径)。 */
  maxEvidenceAgeMinutes: number;
}

export const DEFAULT_SEND_CAPACITY_PLAN_CONFIG: SendCapacityPlanConfig = {
  enabled: false,
  maxBatchSize: 20,
  d1ReleaseThreshold: 0.7,
  d1WarnRatio: 0.8,
  d1DegradeRatio: 0.9,
  d1StopRatio: 0.95,
  maxRoundsPerDay: 4,
  maxEvidenceAgeMinutes: 360,
};

/** 容量计划快照(2026-12-25 17:09 CST):D1 已用 86.2% 越过释放天花板,今日预算 0,208 门待送,计划 blocked,真数未翻。 */
export const SEND_CAPACITY_PLAN_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:09:00+08:00',
  totalDoors: 208,
  remainingDoors: 208,
  d1DailyReadLimit: 5_000_000,
  d1ReadsUsed: 4_311_126,
  d1DailyReadRatio: 0.862,
  d1Band: 'warn',
  releaseCeilingReads: 3_500_000,
  dailySendBudgetReads: 0,
  affordableDoorsToday: 0,
  plannedDoorsToday: 0,
  forecastDays: null,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export interface SendCapacityPlanInput {
  /** 总门数(看板实盘,由调用方传,不写死判定)。 */
  totalDoors: number;
  /** 剩余待送门数,不得超过总门数。 */
  remainingDoors: number;
  /** D1 日读上限(读数),正整数。 */
  d1DailyReadLimit: number;
  /** D1 今日已用读数,不得超过上限。 */
  d1ReadsUsed: number;
  /** 每门送判读成本(读数/门),调用方注入正整数,本片不编造。 */
  perDoorReadCost: number;
  /** 本轮想用的批大小,正整数;超上限钳制并记 clamped。 */
  batchSize: number;
  /** D1 数证据指针(实查记录引用),必填不垫数。 */
  d1EvidenceRef: string;
  /** D1 数观测时刻 ISO。 */
  observedAt: string;
  /** 判定时刻 ISO。 */
  now: string;
}

export type CapacityPlanBlockReason =
  | 'disabled'
  | 'empty-total'
  | 'd1-budget-exhausted'
  | 'd1-stale-evidence'
  | 'cost-exceeds-budget';

export interface SendCapacityPlan {
  kind: 'meaning-engine-doors-send-capacity-plan';
  totalDoors: number;
  remainingDoors: number;
  d1DailyReadLimit: number;
  d1ReadsUsed: number;
  d1DailyReadRatio: number;
  d1Band: D1GuardBand;
  /** 释放天花板读数 = floor(上限 × 释放阈值),预算只花到这里。 */
  releaseCeilingReads: number;
  /** 今日送判预算读数 = max(0, 天花板 - 已用量)。 */
  dailySendBudgetReads: number;
  perDoorReadCost: number;
  /** 今日可负担门数 = floor(预算 / 每门成本)。 */
  affordableDoorsToday: number;
  /** 预算除成本的余数读数,如实报不凑整门。 */
  leftoverReads: number;
  requestedBatchSize: number;
  /** 有效批大小 = min(请求批大小, 上限);剩余为零时恒 0。 */
  effectiveBatchSize: number;
  clamped: boolean;
  /** 今日计划门数 = min(可负担, 有效批大小 × 每日最大轮次, 剩余)。 */
  plannedDoorsToday: number;
  /** 今日计划轮次 = ceil(今日计划门数 / 有效批大小);计划为零恒 0。 */
  plannedRoundsToday: number;
  /** 总轮次 = ceil(剩余 / 有效批大小);剩余为零恒 0。 */
  totalRounds: number;
  /** 预计天数(假设每日预算同今日);预算装不下一门恒 null,剩余为零恒 0。 */
  forecastDays: number | null;
  assumesSameDailyBudget: true;
  blockReasons: CapacityPlanBlockReason[];
  /** 开关开+非空+剩余为零才 passed(已无待送);计划本身不算送达。 */
  passed: boolean;
  emptyNotPass: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function parseTime(v: unknown, what: string): number {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`capacity-plan ${what} required`);
  const t = Date.parse(v);
  if (Number.isNaN(t)) throw new Error(`capacity-plan ${what} invalid time`);
  return t;
}

function assertCount(v: number, what: string): void {
  if (!Number.isInteger(v) || v < 0) throw new Error(`capacity-plan ${what} invalid`);
}

function assertPositive(v: number, what: string): void {
  if (!Number.isInteger(v) || v <= 0) throw new Error(`capacity-plan ${what} invalid`);
}

function assertConfig(cfg: SendCapacityPlanConfig): void {
  if (!Number.isInteger(cfg.maxBatchSize) || cfg.maxBatchSize <= 0) {
    throw new Error('capacity-plan maxBatchSize invalid');
  }
  const ratios = [cfg.d1ReleaseThreshold, cfg.d1WarnRatio, cfg.d1DegradeRatio, cfg.d1StopRatio];
  if (ratios.some((r) => typeof r !== 'number' || !(r > 0) || r > 1)) {
    throw new Error('capacity-plan d1 ratio config invalid');
  }
  if (!(cfg.d1ReleaseThreshold < cfg.d1WarnRatio
    && cfg.d1WarnRatio < cfg.d1DegradeRatio
    && cfg.d1DegradeRatio < cfg.d1StopRatio)) {
    throw new Error('capacity-plan d1 thresholds must be strictly increasing');
  }
  if (!Number.isInteger(cfg.maxRoundsPerDay) || cfg.maxRoundsPerDay <= 0) {
    throw new Error('capacity-plan maxRoundsPerDay invalid');
  }
  if (!(cfg.maxEvidenceAgeMinutes > 0)) {
    throw new Error('capacity-plan maxEvidenceAgeMinutes invalid');
  }
}

/**
 * 容量计划:D1 预算、可负担门数、今日计划门数/轮次、预计天数逐项算清;
 * 预算耗尽、成本超预算、证据过期、开关关逐项点名 blocked,不拿计划冒充送达。
 */
export function planSendCapacity(
  input: SendCapacityPlanInput,
  config: Partial<SendCapacityPlanConfig> = {},
): SendCapacityPlan {
  const cfg: SendCapacityPlanConfig = { ...DEFAULT_SEND_CAPACITY_PLAN_CONFIG, ...config };
  assertConfig(cfg);
  assertCount(input?.totalDoors, 'totalDoors');
  assertCount(input.remainingDoors, 'remainingDoors');
  if (input.remainingDoors > input.totalDoors) {
    throw new Error('capacity-plan remainingDoors exceeds totalDoors');
  }
  assertPositive(input.d1DailyReadLimit, 'd1DailyReadLimit');
  assertCount(input.d1ReadsUsed, 'd1ReadsUsed');
  if (input.d1ReadsUsed > input.d1DailyReadLimit) {
    throw new Error('capacity-plan d1ReadsUsed exceeds d1DailyReadLimit');
  }
  assertPositive(input.perDoorReadCost, 'perDoorReadCost');
  assertPositive(input.batchSize, 'batchSize');
  if (typeof input.d1EvidenceRef !== 'string' || input.d1EvidenceRef.trim() === '') {
    throw new Error('capacity-plan d1EvidenceRef required');
  }
  const now = parseTime(input.now, 'now');
  const observedAt = parseTime(input.observedAt, 'observedAt');
  if (observedAt > now) throw new Error('capacity-plan observedAt in future');

  const ratio = input.d1ReadsUsed / input.d1DailyReadLimit;
  const band = d1GuardBand(ratio, {
    enabled: cfg.enabled,
    maxBatchSize: cfg.maxBatchSize,
    d1ReleaseThreshold: cfg.d1ReleaseThreshold,
    d1WarnRatio: cfg.d1WarnRatio,
    d1DegradeRatio: cfg.d1DegradeRatio,
    d1StopRatio: cfg.d1StopRatio,
    maxEvidenceAgeMinutes: cfg.maxEvidenceAgeMinutes,
    minIntervalMinutes: 0,
  });
  const releaseCeilingReads = Math.floor(input.d1DailyReadLimit * cfg.d1ReleaseThreshold);
  const dailySendBudgetReads = Math.max(0, releaseCeilingReads - input.d1ReadsUsed);
  const affordableDoorsToday = Math.floor(dailySendBudgetReads / input.perDoorReadCost);
  const leftoverReads = dailySendBudgetReads - affordableDoorsToday * input.perDoorReadCost;

  const clamped = input.batchSize > cfg.maxBatchSize;
  const effectiveBatchSize = input.remainingDoors === 0
    ? 0
    : Math.min(input.batchSize, cfg.maxBatchSize, input.remainingDoors);
  const plannedDoorsToday = Math.min(
    affordableDoorsToday,
    effectiveBatchSize * cfg.maxRoundsPerDay,
    input.remainingDoors,
  );
  const plannedRoundsToday = plannedDoorsToday === 0
    ? 0
    : Math.ceil(plannedDoorsToday / effectiveBatchSize);
  const totalRounds = input.remainingDoors === 0
    ? 0
    : Math.ceil(input.remainingDoors / effectiveBatchSize);
  const forecastDays = input.remainingDoors === 0
    ? 0
    : plannedDoorsToday === 0
      ? null
      : Math.ceil(input.remainingDoors / plannedDoorsToday);

  const blockReasons: CapacityPlanBlockReason[] = [];
  if (!cfg.enabled) blockReasons.push('disabled');
  if (input.totalDoors === 0) blockReasons.push('empty-total');
  if (input.remainingDoors > 0 && dailySendBudgetReads === 0) {
    blockReasons.push('d1-budget-exhausted');
  } else if (input.remainingDoors > 0 && affordableDoorsToday === 0) {
    blockReasons.push('cost-exceeds-budget');
  }
  if (now - observedAt > cfg.maxEvidenceAgeMinutes * 60_000) {
    blockReasons.push('d1-stale-evidence');
  }

  return {
    kind: 'meaning-engine-doors-send-capacity-plan',
    totalDoors: input.totalDoors,
    remainingDoors: input.remainingDoors,
    d1DailyReadLimit: input.d1DailyReadLimit,
    d1ReadsUsed: input.d1ReadsUsed,
    d1DailyReadRatio: ratio,
    d1Band: band,
    releaseCeilingReads,
    dailySendBudgetReads,
    perDoorReadCost: input.perDoorReadCost,
    affordableDoorsToday,
    leftoverReads,
    requestedBatchSize: input.batchSize,
    effectiveBatchSize,
    clamped,
    plannedDoorsToday,
    plannedRoundsToday,
    totalRounds,
    forecastDays,
    assumesSameDailyBudget: true,
    blockReasons,
    passed: cfg.enabled && input.totalDoors > 0 && input.remainingDoors === 0,
    emptyNotPass: input.totalDoors === 0,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 无待送放行断言:未过抛并逐项点名挡因,关着恒抛;计划门数不算送达。 */
export function assertSendCapacityPlanPassed(plan: SendCapacityPlan): void {
  if (!plan.passed) {
    const reasons = plan.blockReasons.length > 0
      ? plan.blockReasons.join(', ')
      : `remaining:${plan.remainingDoors} plannedToday:${plan.plannedDoorsToday}`;
    throw new Error(`send capacity plan not passed: ${reasons}`);
  }
}

export interface CapacityCostScenario {
  perDoorReadCost: number;
  affordableDoorsToday: number;
  leftoverReads: number;
  plannedDoorsToday: number;
  forecastDays: number | null;
}

/**
 * 每门成本情景对照:同一预算下逐个成本算可负担/今日计划/预计天数,帮核成本;
 * 清单空/重复/坏值直接抛,不替指挥官定版、不真发出。
 */
export function planCapacityCostScenarios(
  input: Omit<SendCapacityPlanInput, 'perDoorReadCost'>,
  perDoorReadCosts: readonly number[],
  config: Partial<SendCapacityPlanConfig> = {},
): CapacityCostScenario[] {
  if (perDoorReadCosts.length === 0) throw new Error('capacity-plan perDoorReadCosts empty');
  const seen = new Set<number>();
  return perDoorReadCosts.map((perDoorReadCost) => {
    assertPositive(perDoorReadCost, 'scenario perDoorReadCost');
    if (seen.has(perDoorReadCost)) {
      throw new Error(`capacity-plan duplicate scenario perDoorReadCost: ${perDoorReadCost}`);
    }
    seen.add(perDoorReadCost);
    const plan = planSendCapacity({ ...input, perDoorReadCost }, config);
    return {
      perDoorReadCost,
      affordableDoorsToday: plan.affordableDoorsToday,
      leftoverReads: plan.leftoverReads,
      plannedDoorsToday: plan.plannedDoorsToday,
      forecastDays: plan.forecastDays,
    };
  });
}
