// 意义引擎总线会员试用片 · 新功能(liudi-new-s6w82-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   试用口径模型,不真收费、不真开通、不碰 D1、不部署。
// - 试用天数/每人试用次数上限全部配置注入、按档可配、数值不写死:
//   未配置试用天数的档不开试用(0 天),未配置次数上限不开新试用,
//   不垫默认天数/不限次数冒充定版数值;改配置即改判定、不重新发布。
// - 试用期内有效档=试用档;试用恰到截止即到期、有效档降回 free,
//   数据保留不立刻删(deleteImmediately=false),删除走生命周期口径。
// - 到期绝不自动收费、绝不自动转付费(autoCharge/autoConvert 恒
//   false):转付费必须用户主动且带支付确认证据,无证据不转换,
//   防试用到期被静默扣款;本片 charged 恒 false、金额不出现。
// - 防重复薅试用:开试用须报此前已用试用次数,达到配置上限拒开;
//   取消/到期都算已用一次,不因取消退回次数。
// - 用户权限=用户 AI 权限:同一会员记录同一试用同一有效档,
//   AI 不另开试用、不得自开付费权限。
// - price=null:未定价、未开通售卖;试用判定≠已收费≠已开通。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

/** 会员试用记录(支付系统衍生;free 档无试用)。 */
export interface MembershipTrial {
  userId: string;
  /** 试用档;free 表示无试用。 */
  tier: MembershipTier;
  /** 试用开始时刻 ISO。 */
  startedAt: string;
  /** 试用截止时刻 ISO;free 须为 null。 */
  trialEndsAt: string | null;
  /** 主动转付费时刻 ISO;须同时带支付确认证据引用。 */
  convertedAt?: string | null;
  /** 转付费支付确认证据引用;本片不收费、不验金额。 */
  conversionEvidenceRef?: string | null;
  /** 主动取消试用时刻 ISO;取消即降 free、次数不退回。 */
  cancelledAt?: string | null;
}

export interface TrialConfig {
  /**
   * 按档试用天数(配置注入,不写死):只认付费档 entry/mid/high;
   * 未配置的档试用天数为 0=不开试用。须为正整数,坏数值判 invalid。
   */
  trialDaysByTier?: Partial<Record<Exclude<MembershipTier, 'free'>, number>>;
  /**
   * 每人试用次数上限(配置注入,不写死):未配置=不开新试用
   * (fail-closed,不垫不限次数);须为正整数。
   */
  maxTrialsPerUser?: number;
  /** 开关默认关 fail-closed:关着只读判定照常,开/转/取消直接抛。 */
  enabled?: boolean;
}

export type TrialState =
  | 'none' // 无试用记录/free
  | 'trialing' // 试用期内,有效档=试用档
  | 'trial-expired' // 试用到期未转换,已降 free,不自动收费
  | 'converted' // 已主动带支付证据转付费(本片未真收费)
  | 'cancelled' // 已主动取消,已降 free
  | 'invalid'; // 记录坏,fail-closed 按 free 判

export type TrialAction =
  | 'read-own-data'
  | 'export-own-data'
  | 'convert'
  | 'use-paid-doors'
  | 'create-paid-resource';

export const TRIAL_ACTIONS: readonly TrialAction[] = [
  'read-own-data',
  'export-own-data',
  'convert',
  'use-paid-doors',
  'create-paid-resource',
];

export interface TrialPermissions {
  'read-own-data': boolean;
  'export-own-data': boolean;
  convert: boolean;
  'use-paid-doors': boolean;
  'create-paid-resource': boolean;
}

export interface TrialEvaluation {
  state: TrialState;
  /** 当前有效档:试用期内=试用档,到期/取消/坏记录降 free。 */
  effectiveTier: MembershipTier;
  trialTier: MembershipTier;
  /** 本档配置试用天数;未配置为 0,不垫默认天数。 */
  trialDays: number;
  /** 距试用截止毫秒;已到期为负,none/invalid 为 null 不垫数。 */
  msUntilTrialEnd: number | null;
  permissions: TrialPermissions;
  /** 用户与用户 AI 同一会员记录同一试用同一有效档。 */
  sameTrialForUserAndAi: true;
  /** 到期/取消不立刻删数据,先降级保留。 */
  deleteImmediately: false;
  /** 到期绝不自动收费/自动转付费。 */
  autoCharge: false;
  autoConvert: false;
  charged: false;
  problems: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function parseTime(value: string | null | undefined): number | null {
  if (!value) return null;
  const t = Date.parse(value);
  return Number.isFinite(t) ? t : null;
}

function permissionsFor(state: TrialState): TrialPermissions {
  switch (state) {
    case 'trialing':
    case 'converted':
      return {
        'read-own-data': true,
        'export-own-data': true,
        convert: state === 'trialing',
        'use-paid-doors': true,
        'create-paid-resource': true,
      };
    case 'trial-expired':
    case 'cancelled':
      // 已降 free:付费权限关,保留读/导出自己数据与主动转换入口。
      return {
        'read-own-data': true,
        'export-own-data': true,
        convert: true,
        'use-paid-doors': false,
        'create-paid-resource': false,
      };
    case 'none':
      return {
        'read-own-data': true,
        'export-own-data': true,
        convert: false,
        'use-paid-doors': false,
        'create-paid-resource': false,
      };
    case 'invalid':
      return {
        'read-own-data': false,
        'export-own-data': false,
        convert: false,
        'use-paid-doors': false,
        'create-paid-resource': false,
      };
  }
}

/**
 * 解析某档试用天数:配置注入、按档可配;未配置为 0=不开试用。
 * 坏数值(非正整数/非有限)返回 problems 点名,不垫默认值。
 */
export function resolveTrialDays(
  tier: MembershipTier,
  config: TrialConfig = {},
): { trialDays: number; problems: string[] } {
  if (tier === 'free') return { trialDays: 0, problems: [] };
  const raw = config.trialDaysByTier?.[tier];
  if (raw === undefined) return { trialDays: 0, problems: [] };
  if (!Number.isInteger(raw) || raw <= 0) {
    return { trialDays: 0, problems: [`trial-days-bad:${tier}`] };
  }
  return { trialDays: raw, problems: [] };
}

function validate(
  trial: MembershipTrial | null | undefined,
): string[] {
  const problems: string[] = [];
  if (!trial) return problems;
  if (!trial.userId) problems.push('user-id-empty');
  if (!MEMBERSHIP_TIERS.includes(trial.tier)) problems.push(`tier-unknown:${trial.tier}`);
  const start = parseTime(trial.startedAt);
  if (start === null) problems.push('trial-start-bad');
  if (trial.tier === 'free') {
    if (trial.trialEndsAt !== null) problems.push('free-with-trial-end');
  } else {
    const end = parseTime(trial.trialEndsAt);
    if (end === null) problems.push('trial-end-bad');
    else if (start !== null && end <= start) problems.push('trial-end-not-after-start');
  }
  if (trial.convertedAt != null) {
    if (parseTime(trial.convertedAt) === null) problems.push('converted-at-bad');
    // 无支付证据的「已转换」不采信,防口头转换垫付费档。
    if (!trial.conversionEvidenceRef) problems.push('conversion-evidence-missing');
  }
  if (trial.cancelledAt != null && parseTime(trial.cancelledAt) === null) {
    problems.push('cancelled-at-bad');
  }
  if (trial.convertedAt != null && trial.cancelledAt != null) {
    problems.push('converted-and-cancelled');
  }
  return problems;
}

/**
 * 试用状态判定(只读):试用期内 trialing 有效档=试用档;恰到
 * 截止即 trial-expired 降 free 且不自动收费;带证据转换
 * converted;取消 cancelled 降 free;坏记录 invalid 降 free
 * 并逐项点名,不拿试用档垫判定。
 */
export function evaluateMembershipTrial(
  trial: MembershipTrial | null | undefined,
  nowAt: string,
  config: TrialConfig = {},
): TrialEvaluation {
  const tier: MembershipTier = trial?.tier ?? 'free';
  const { trialDays, problems: daysProblems } = resolveTrialDays(tier, config);
  const now = parseTime(nowAt);
  const problems = [...validate(trial), ...daysProblems];
  if (now === null) problems.push('now-bad');

  const base = {
    trialTier: tier,
    trialDays,
    sameTrialForUserAndAi: true as const,
    deleteImmediately: false as const,
    autoCharge: false as const,
    autoConvert: false as const,
    charged: false as const,
    delivered: false as const,
    accepted: false as const,
    price: null as const,
    chainClosed: false as const,
  };

  if (!trial || trial.tier === 'free') {
    const state: TrialState = problems.length > 0 ? 'invalid' : 'none';
    return {
      ...base,
      state,
      effectiveTier: 'free',
      msUntilTrialEnd: null,
      permissions: permissionsFor(state),
      problems,
    };
  }
  if (problems.length > 0 || now === null) {
    return {
      ...base,
      state: 'invalid',
      effectiveTier: 'free',
      msUntilTrialEnd: null,
      permissions: permissionsFor('invalid'),
      problems,
    };
  }

  const start = parseTime(trial.startedAt) as number;
  const end = parseTime(trial.trialEndsAt) as number;
  const converted = parseTime(trial.convertedAt);
  const cancelled = parseTime(trial.cancelledAt);

  let state: TrialState;
  if (converted !== null && converted <= now) state = 'converted';
  else if (cancelled !== null && cancelled <= now) state = 'cancelled';
  else if (now < start) {
    // 试用未开始不提前给付费档。
    state = 'none';
  } else if (now < end) state = 'trialing';
  else state = 'trial-expired';

  return {
    ...base,
    state,
    effectiveTier:
      state === 'trialing' || state === 'converted' ? trial.tier : 'free',
    msUntilTrialEnd: end - now,
    permissions: permissionsFor(state),
    problems,
  };
}

export interface TrialStartResult {
  trial: MembershipTrial;
  evaluation: TrialEvaluation;
  /** 本次是第几次试用(含本次),取消/到期不退回。 */
  trialNumber: number;
  charged: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/**
 * 开试用:开关关/档未配置试用天数/未配置次数上限/已达上限/
 * 已有付费订阅在期,一律抛(fail-closed,不垫不限次数)。
 * 截止=开始+配置天数;返回新记录,不真收费、不绑自动扣款。
 */
export function startMembershipTrial(
  input: {
    userId: string;
    tier: Exclude<MembershipTier, 'free'>;
    nowAt: string;
    /** 此前已用试用次数(取消/到期都算),须如实报。 */
    priorTrialCount: number;
    /** 已有付费订阅有效档;付费在期不开试用叠加。 */
    currentEffectiveTier?: MembershipTier;
  },
  config: TrialConfig = {},
): TrialStartResult {
  if (config.enabled !== true) {
    throw new Error('membership trial disabled (fail-closed)');
  }
  if (!input.userId) throw new Error('trial user id empty');
  const now = parseTime(input.nowAt);
  if (now === null) throw new Error('trial now bad');
  const { trialDays, problems } = resolveTrialDays(input.tier, config);
  if (problems.length > 0) throw new Error(`trial config bad: ${problems.join(',')}`);
  if (trialDays <= 0) {
    throw new Error(`trial not configured for tier: ${input.tier}`);
  }
  const max = config.maxTrialsPerUser;
  if (max === undefined) {
    throw new Error('trial max per user not configured (fail-closed)');
  }
  if (!Number.isInteger(max) || max <= 0) {
    throw new Error('trial max per user bad');
  }
  if (!Number.isInteger(input.priorTrialCount) || input.priorTrialCount < 0) {
    throw new Error('trial prior count bad');
  }
  if (input.priorTrialCount >= max) {
    throw new Error(`trial limit reached: ${input.priorTrialCount}/${max}`);
  }
  if (input.currentEffectiveTier && input.currentEffectiveTier !== 'free') {
    throw new Error(`trial not for paid-active user: ${input.currentEffectiveTier}`);
  }

  const trial: MembershipTrial = {
    userId: input.userId,
    tier: input.tier,
    startedAt: input.nowAt,
    trialEndsAt: new Date(now + trialDays * 24 * 60 * 60 * 1000).toISOString(),
    convertedAt: null,
    conversionEvidenceRef: null,
    cancelledAt: null,
  };
  return {
    trial,
    evaluation: evaluateMembershipTrial(trial, input.nowAt, config),
    trialNumber: input.priorTrialCount + 1,
    charged: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export interface TrialConvertResult {
  trial: MembershipTrial;
  evaluation: TrialEvaluation;
  /** 转换后目标付费档;真开通走支付/续费口径,本片不收费。 */
  convertedTier: MembershipTier;
  charged: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/**
 * 试用转付费:必须用户主动且带支付确认证据引用,无证据不转换
 * (到期绝不自动转换/自动收费);已转换/已取消/坏记录抛。
 * 试用到期后仍可主动转换。返回新记录,原记录不改。
 */
export function convertMembershipTrial(
  trial: MembershipTrial,
  input: { nowAt: string; paymentEvidenceRef: string },
  config: TrialConfig = {},
): TrialConvertResult {
  if (config.enabled !== true) {
    throw new Error('membership trial disabled (fail-closed)');
  }
  if (!input.paymentEvidenceRef) {
    throw new Error('trial conversion needs payment evidence ref');
  }
  if (parseTime(input.nowAt) === null) throw new Error('trial now bad');
  const before = evaluateMembershipTrial(trial, input.nowAt, config);
  if (before.state === 'invalid') {
    throw new Error(`trial invalid: ${before.problems.join(',')}`);
  }
  if (before.state === 'converted') throw new Error('trial already converted');
  if (before.state === 'cancelled') throw new Error('trial already cancelled');
  if (before.state === 'none') throw new Error('no trial to convert');

  const next: MembershipTrial = {
    ...trial,
    convertedAt: input.nowAt,
    conversionEvidenceRef: input.paymentEvidenceRef,
  };
  return {
    trial: next,
    evaluation: evaluateMembershipTrial(next, input.nowAt, config),
    convertedTier: trial.tier,
    charged: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/**
 * 取消试用:取消即降 free、数据保留、次数不退回;已转换/
 * 已取消/坏记录抛。返回新记录,原记录不改,不收费。
 */
export function cancelMembershipTrial(
  trial: MembershipTrial,
  input: { nowAt: string },
  config: TrialConfig = {},
): TrialConvertResult {
  if (config.enabled !== true) {
    throw new Error('membership trial disabled (fail-closed)');
  }
  if (parseTime(input.nowAt) === null) throw new Error('trial now bad');
  const before = evaluateMembershipTrial(trial, input.nowAt, config);
  if (before.state === 'invalid') {
    throw new Error(`trial invalid: ${before.problems.join(',')}`);
  }
  if (before.state === 'converted') throw new Error('trial already converted');
  if (before.state === 'cancelled') throw new Error('trial already cancelled');
  if (before.state === 'none') throw new Error('no trial to cancel');

  const next: MembershipTrial = { ...trial, cancelledAt: input.nowAt };
  return {
    trial: next,
    evaluation: evaluateMembershipTrial(next, input.nowAt, config),
    convertedTier: 'free',
    charged: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/**
 * 试用权限断言:开关关着直接抛(fail-closed);动作不在权限内
 * 抛并点名动作与状态,防到期/取消后误开付费门。
 */
export function assertTrialPermission(
  trial: MembershipTrial | null | undefined,
  nowAt: string,
  action: TrialAction,
  config: TrialConfig = {},
): TrialEvaluation {
  if (config.enabled !== true) {
    throw new Error('membership trial disabled (fail-closed)');
  }
  if (!TRIAL_ACTIONS.includes(action)) {
    throw new Error(`trial action unknown: ${action}`);
  }
  const ev = evaluateMembershipTrial(trial, nowAt, config);
  if (!ev.permissions[action]) {
    throw new Error(`trial permission denied: ${action} in state ${ev.state}`);
  }
  return ev;
}

export interface TrialSummary {
  total: number;
  byState: Record<TrialState, number>;
  /** 试用中用户逐个点名,不拿总数掩盖。 */
  trialingUserIds: string[];
  /** 到期未转换用户逐个点名(不自动收费,等主动转换)。 */
  expiredUserIds: string[];
  /** 空批不算通过。 */
  allEvaluated: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 批量试用汇总:逐状态计数+试用中/到期点名;空批不通过。 */
export function summarizeMembershipTrials(
  trials: readonly (MembershipTrial | null | undefined)[],
  nowAt: string,
  config: TrialConfig = {},
): TrialSummary {
  const byState: Record<TrialState, number> = {
    none: 0,
    trialing: 0,
    'trial-expired': 0,
    converted: 0,
    cancelled: 0,
    invalid: 0,
  };
  const trialingUserIds: string[] = [];
  const expiredUserIds: string[] = [];
  for (const trial of trials) {
    const ev = evaluateMembershipTrial(trial, nowAt, config);
    byState[ev.state] += 1;
    if (ev.state === 'trialing' && trial?.userId) trialingUserIds.push(trial.userId);
    if (ev.state === 'trial-expired' && trial?.userId) expiredUserIds.push(trial.userId);
  }
  return {
    total: trials.length,
    byState,
    trialingUserIds,
    expiredUserIds,
    allEvaluated: trials.length > 0,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
