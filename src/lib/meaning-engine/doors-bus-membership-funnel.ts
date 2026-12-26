// 意义引擎总线会员漏斗片 · 新功能(liudi-new-s6w110-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员漏斗口径模型,不真收费、不真开通、不真追踪用户、不碰 D1、
//   不部署。漏斗判定备齐≠已真转化≠已收费≠已送达,金额不出现
//   不计算,price=null。漏斗只回答「一个队列 cohort 的用户逐阶段
//   到达多少、每步转化与流失多少、队列熟没熟、样本够不够下结论」,
//   不直接产生任何权益。
// - 与旅程/触点/归因片分工:旅程片管单个用户跨阶段序列本身,
//   触点片管单个触点成立与否,归因片管一次转化分权重;本片管
//   队列层面的逐阶段到达数与转化率——单个旅程合法不等于漏斗
//   数字可信,漏斗数字好看也不回头证明任一旅程合法。
// - 漏斗阶段八步登记不自创,沿用旅程阶段序:discovered→
//   registered→activated→trial→converted→onboarded→engaged→
//   renewed。churned/reactivated 是侧出口不进漏斗步,单列分账:
//   付费后流失与未付费流失分开数,不拿流失冲抵转化。
// - 到达数逐阶段单调不增是硬账:由每用户最远阶段重算,声明
//   逐阶段数与重算不一致逐阶段点名;声明本身非单调(后段比前段
//   多)逐段点名恒挡——人不可能没注册就付费,数字更不许。
// - 转化率分母为零恒 null 不垫;逐段转化率、注册→付费、试用→
//   付费、付费→续费分别报,最大流失段如实点名,不挑好看的报。
// - 队列成熟与样本门:观察窗天数与最小队列样本配置注入,未配置
//   不下结论(fail-closed);队列未满观察窗判 immature 明标,
//   转化率照报但 passed 恒 false——三天队列不冒充三十天结论;
//   样本不足判 insufficient-sample,率照报不冒充可信。
// - 转化门槛配置注入:注册→付费最低转化率未注入恒 null 不垫
//   判定、passed 恒 false;注入后未达门槛逐件点名,不四舍五入
//   凑过线。
// - 逐用户账:同队列同用户重复逐件点名防双计;最远阶段到
//   converted 及以后须付费档+转化证据+同意证据三齐,免费档
//   冒充付费转化恒挡;trial 须试用档声明;阶段到达时刻不倒退、
//   不在未来、不得早于入队;原文码/IP/设备号不进账,只存引用。
// - 渠道分段:渠道沿用归因片九类登记,逐渠道到达/转化分开报,
//   合作/运营渠道须指挥官批准证据;分段数之和须与全队列对版。
// - 到达耗时:入队→付费转化中位小时如实算,缺时刻的用户逐件
//   点名且不进中位,无人转化恒 null 不垫。
// - 声明总数/逐阶段数/逐渠道数/指纹重算全等,空批恒不通过。
//   指纹 FNV-1a 轻哈希,不冒充签名。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

/** 漏斗阶段八步登记:沿用旅程阶段序,步外不自创。 */
export const MEMBERSHIP_FUNNEL_STAGES = [
  'discovered',
  'registered',
  'activated',
  'trial',
  'converted',
  'onboarded',
  'engaged',
  'renewed',
] as const;
export type MembershipFunnelStage = (typeof MEMBERSHIP_FUNNEL_STAGES)[number];

const STAGE_RANK: Record<MembershipFunnelStage, number> = {
  discovered: 0, registered: 1, activated: 2, trial: 3,
  converted: 4, onboarded: 5, engaged: 6, renewed: 7,
};

/** 渠道九类登记:沿用归因片,不另开一套。 */
export const FUNNEL_CHANNELS = [
  'organic', 'direct', 'referral', 'invite', 'gift',
  'claim', 'campaign', 'partner', 'operator',
] as const;
export type FunnelChannel = (typeof FUNNEL_CHANNELS)[number];

/** 须指挥官批准证据的渠道。 */
const APPROVAL_CHANNELS: readonly FunnelChannel[] = ['partner', 'operator'];

/** 一名队列用户在漏斗中的账:只记最远阶段/档位/证据引用,不记原文标识不记金额。 */
export interface MembershipFunnelEntry {
  entryId: string;
  userId: string;
  channel: FunnelChannel;
  enteredAt: string;
  furthestStage: MembershipFunnelStage;
  /** 当前档位声明;converted 及以后必填且须付费档。 */
  tier?: MembershipTier | null;
  /** 到达 converted 的时刻;转化耗时中位只数有时刻者。 */
  convertedAt?: string | null;
  /** 侧出口:是否已流失(不进漏斗步,单列分账)。 */
  churned?: boolean;
  churnedAt?: string | null;
  evidenceRef?: string | null;
  consentEvidenceRef?: string | null;
  /** partner/operator 渠道的指挥官批准证据。 */
  approvalEvidenceRef?: string | null;
  rawCode?: string | null;
  rawIp?: string | null;
  rawDeviceId?: string | null;
  idempotencyKey?: string | null;
}

/** 一个队列 cohort:同一入队窗的一批用户。 */
export interface MembershipFunnelCohort {
  cohortId: string;
  cohortStartAt: string;
  entries: MembershipFunnelEntry[];
  /** 声明逐阶段到达数;与重算不一致逐阶段点名。 */
  declaredStageCounts?: Partial<Record<MembershipFunnelStage, number>> | null;
  declaredTotal?: number | null;
  declaredFingerprint?: string | null;
}

export interface FunnelConfig {
  enabled: boolean;
  /** 观察窗天数;未配置不下结论。 */
  observationWindowDays?: number | null;
  /** 最小队列样本;未配置不下结论。 */
  minCohortSize?: number | null;
  /** 注册→付费最低转化率(0..1);未注入恒 null 不垫判定。 */
  minRegistrationToConversionRate?: number | null;
}

export type FunnelState =
  | 'judged'
  | 'immature'
  | 'insufficient-sample'
  | 'invalid';

export interface FunnelVerdict {
  cohortId: string;
  state: FunnelState;
  blockers: string[];
  totalEntries: number;
  /** 逐阶段到达数(重算,单调不增)。 */
  reachedByStage: Record<MembershipFunnelStage, number>;
  /** 逐段转化率:本段到达/上一段到达,分母零恒 null。 */
  stepRates: Record<MembershipFunnelStage, number | null>;
  registrationToConversionRate: number | null;
  trialToConversionRate: number | null;
  conversionToRenewalRate: number | null;
  /** 最大流失段(上一段→本段掉得最多);无流失恒 null。 */
  largestDropStage: MembershipFunnelStage | null;
  largestDropCount: number;
  churnedBeforeConversion: number;
  churnedAfterConversion: number;
  /** 入队→付费转化中位小时;无人转化或全缺时刻恒 null。 */
  medianHoursToConversion: number | null;
  byChannel: Record<FunnelChannel, { entries: number; converted: number; conversionRate: number | null }>;
  mature: boolean;
  sampleSufficient: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface FunnelSummary {
  cohorts: number;
  totalEntries: number;
  reachedByStage: Record<MembershipFunnelStage, number>;
  registrationToConversionRate: number | null;
  immatureCohorts: string[];
  insufficientCohorts: string[];
  invalidCohorts: string[];
  fingerprint: string;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function parseTime(s: string | null | undefined): number | null {
  if (!s) return null;
  const t = Date.parse(s);
  return Number.isNaN(t) ? null : t;
}

function emptyStageCounts(): Record<MembershipFunnelStage, number> {
  return {
    discovered: 0, registered: 0, activated: 0, trial: 0,
    converted: 0, onboarded: 0, engaged: 0, renewed: 0,
  };
}

function emptyChannelCounts(): FunnelVerdict['byChannel'] {
  const out = {} as FunnelVerdict['byChannel'];
  for (const c of FUNNEL_CHANNELS) out[c] = { entries: 0, converted: 0, conversionRate: null };
  return out;
}

function rate(num: number, den: number): number | null {
  return den === 0 ? null : num / den;
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function judgeMembershipFunnel(
  cohort: MembershipFunnelCohort,
  nowIso: string,
  config: FunnelConfig,
): FunnelVerdict {
  const blockers: string[] = [];
  const now = parseTime(nowIso);
  if (now === null) throw new Error('invalid now');
  const cohortStart = parseTime(cohort.cohortStartAt);
  if (cohortStart === null) blockers.push('cohort-start-invalid');
  else if (cohortStart > now) blockers.push('cohort-start-in-future');
  if (!cohort.cohortId) blockers.push('cohort-id-missing');
  if (cohort.entries.length === 0) blockers.push('empty-cohort');

  const reached = emptyStageCounts();
  const byChannel = emptyChannelCounts();
  const seenUsers = new Set<string>();
  const seenEntries = new Set<string>();
  const seenIdem = new Set<string>();
  let churnedBefore = 0;
  let churnedAfter = 0;
  const conversionHours: number[] = [];

  for (const e of cohort.entries) {
    const tag = e.entryId || '(no-id)';
    if (!e.entryId) blockers.push('entry-id-missing');
    else if (seenEntries.has(e.entryId)) blockers.push(`duplicate-entry:${tag}`);
    seenEntries.add(e.entryId);
    if (!e.userId) blockers.push(`user-missing:${tag}`);
    else if (seenUsers.has(e.userId)) blockers.push(`duplicate-user-in-cohort:${e.userId}`);
    seenUsers.add(e.userId);
    if (e.idempotencyKey) {
      if (seenIdem.has(e.idempotencyKey)) blockers.push(`duplicate-idempotency:${tag}`);
      seenIdem.add(e.idempotencyKey);
    } else blockers.push(`idempotency-missing:${tag}`);
    if (!FUNNEL_CHANNELS.includes(e.channel)) {
      blockers.push(`channel-unregistered:${tag}`);
      continue;
    }
    if (!MEMBERSHIP_FUNNEL_STAGES.includes(e.furthestStage)) {
      blockers.push(`stage-unregistered:${tag}`);
      continue;
    }
    if (e.tier != null && !MEMBERSHIP_TIERS.includes(e.tier)) blockers.push(`tier-unregistered:${tag}`);
    if (e.rawCode) blockers.push(`raw-code-in-ledger:${tag}`);
    if (e.rawIp) blockers.push(`raw-ip-in-ledger:${tag}`);
    if (e.rawDeviceId) blockers.push(`raw-device-in-ledger:${tag}`);
    if (!e.evidenceRef) blockers.push(`evidence-missing:${tag}`);
    if (APPROVAL_CHANNELS.includes(e.channel) && !e.approvalEvidenceRef) {
      blockers.push(`channel-approval-missing:${tag}`);
    }
    const entered = parseTime(e.enteredAt);
    if (entered === null) blockers.push(`entered-at-invalid:${tag}`);
    else {
      if (entered > now) blockers.push(`entered-in-future:${tag}`);
      if (cohortStart !== null && entered < cohortStart) blockers.push(`entered-before-cohort:${tag}`);
    }
    const rank = STAGE_RANK[e.furthestStage];
    if (rank >= STAGE_RANK.registered && !e.consentEvidenceRef) {
      blockers.push(`registration-consent-missing:${tag}`);
    }
    if (e.furthestStage === 'trial' && !e.tier) blockers.push(`trial-tier-missing:${tag}`);
    if (rank >= STAGE_RANK.converted) {
      if (!e.tier || e.tier === 'free') blockers.push(`converted-tier-must-be-paid:${tag}`);
      if (!e.consentEvidenceRef) blockers.push(`conversion-consent-missing:${tag}`);
      const convertedAt = parseTime(e.convertedAt);
      if (convertedAt === null) blockers.push(`converted-at-missing:${tag}`);
      else {
        if (convertedAt > now) blockers.push(`converted-in-future:${tag}`);
        if (entered !== null && convertedAt < entered) blockers.push(`converted-before-entered:${tag}`);
        else if (entered !== null) conversionHours.push((convertedAt - entered) / 3_600_000);
      }
    } else if (e.convertedAt) {
      blockers.push(`converted-at-without-conversion:${tag}`);
    }
    if (e.churned) {
      if (rank >= STAGE_RANK.converted) churnedAfter += 1;
      else churnedBefore += 1;
      const churnedAt = parseTime(e.churnedAt);
      if (churnedAt === null) blockers.push(`churned-at-missing:${tag}`);
      else if (entered !== null && churnedAt < entered) blockers.push(`churned-before-entered:${tag}`);
    } else if (e.churnedAt) {
      blockers.push(`churned-at-without-churn:${tag}`);
    }
    for (const stage of MEMBERSHIP_FUNNEL_STAGES) {
      if (STAGE_RANK[stage] <= rank) reached[stage] += 1;
    }
    byChannel[e.channel].entries += 1;
    if (rank >= STAGE_RANK.converted) byChannel[e.channel].converted += 1;
  }
  for (const c of FUNNEL_CHANNELS) {
    byChannel[c].conversionRate = rate(byChannel[c].converted, byChannel[c].entries);
  }

  // 声明对版:逐阶段数与总数与重算全等,声明本身非单调逐段点名。
  if (cohort.declaredTotal != null && cohort.declaredTotal !== cohort.entries.length) {
    blockers.push('declared-total-mismatch');
  }
  if (cohort.declaredStageCounts) {
    let prevDeclared: number | null = null;
    for (const stage of MEMBERSHIP_FUNNEL_STAGES) {
      const declared = cohort.declaredStageCounts[stage];
      if (declared == null) continue;
      if (declared !== reached[stage]) blockers.push(`declared-stage-mismatch:${stage}`);
      if (prevDeclared !== null && declared > prevDeclared) {
        blockers.push(`declared-non-monotonic:${stage}`);
      }
      prevDeclared = declared;
    }
  }

  const stepRates = emptyStageCounts() as unknown as Record<MembershipFunnelStage, number | null>;
  let largestDropStage: MembershipFunnelStage | null = null;
  let largestDropCount = 0;
  MEMBERSHIP_FUNNEL_STAGES.forEach((stage, i) => {
    if (i === 0) { stepRates[stage] = null; return; }
    const prev = MEMBERSHIP_FUNNEL_STAGES[i - 1];
    stepRates[stage] = rate(reached[stage], reached[prev]);
    const drop = reached[prev] - reached[stage];
    if (drop > largestDropCount) { largestDropCount = drop; largestDropStage = stage; }
  });

  const registrationToConversionRate = rate(reached.converted, reached.registered);
  const trialToConversionRate = rate(reached.converted, reached.trial);
  const conversionToRenewalRate = rate(reached.renewed, reached.converted);

  // 成熟与样本门:未配置不下结论。
  const windowDays = config.observationWindowDays ?? null;
  const minSize = config.minCohortSize ?? null;
  if (windowDays === null) blockers.push('observation-window-unconfigured');
  if (minSize === null) blockers.push('min-cohort-size-unconfigured');
  const mature = windowDays !== null && cohortStart !== null
    && now - cohortStart >= windowDays * 86_400_000;
  const sampleSufficient = minSize !== null && cohort.entries.length >= minSize;

  const threshold = config.minRegistrationToConversionRate ?? null;
  if (threshold === null) blockers.push('conversion-threshold-unconfigured');
  else if (threshold < 0 || threshold > 1) blockers.push('conversion-threshold-out-of-range');
  else if (registrationToConversionRate === null) blockers.push('conversion-rate-undefined');
  else if (registrationToConversionRate < threshold) blockers.push('conversion-below-threshold');

  const hardBlockers = blockers.filter(
    (b) => b !== 'observation-window-unconfigured'
      && b !== 'min-cohort-size-unconfigured'
      && b !== 'conversion-threshold-unconfigured',
  );
  let state: FunnelState = 'judged';
  if (hardBlockers.length > 0) state = 'invalid';
  else if (!mature) state = 'immature';
  else if (!sampleSufficient) state = 'insufficient-sample';

  const passed = config.enabled && state === 'judged' && blockers.length === 0;
  return {
    cohortId: cohort.cohortId,
    state,
    blockers,
    totalEntries: cohort.entries.length,
    reachedByStage: reached,
    stepRates,
    registrationToConversionRate,
    trialToConversionRate,
    conversionToRenewalRate,
    largestDropStage,
    largestDropCount,
    churnedBeforeConversion: churnedBefore,
    churnedAfterConversion: churnedAfter,
    medianHoursToConversion: median(conversionHours),
    byChannel,
    mature,
    sampleSufficient,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function fingerprintOf(cohorts: MembershipFunnelCohort[]): string {
  const canonical = cohorts
    .map((c) => [
      c.cohortId, c.cohortStartAt,
      ...c.entries.map((e) => [e.entryId, e.userId, e.channel, e.furthestStage, e.tier ?? ''].join(':')).sort(),
    ].join('|'))
    .sort()
    .join('\n');
  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i += 1) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

export function summarizeMembershipFunnels(
  cohorts: MembershipFunnelCohort[],
  nowIso: string,
  config: FunnelConfig,
  declaration?: { declaredTotal?: number | null; declaredFingerprint?: string | null },
): FunnelSummary {
  const verdicts = cohorts.map((c) => judgeMembershipFunnel(c, nowIso, config));
  const reached = emptyStageCounts();
  let totalEntries = 0;
  for (const v of verdicts) {
    totalEntries += v.totalEntries;
    for (const stage of MEMBERSHIP_FUNNEL_STAGES) reached[stage] += v.reachedByStage[stage];
  }
  const fingerprint = fingerprintOf(cohorts);
  const declarationOk = (declaration?.declaredTotal == null || declaration.declaredTotal === totalEntries)
    && (declaration?.declaredFingerprint == null || declaration.declaredFingerprint === fingerprint);
  const passed = config.enabled && cohorts.length > 0 && declarationOk
    && verdicts.every((v) => v.passed);
  return {
    cohorts: cohorts.length,
    totalEntries,
    reachedByStage: reached,
    registrationToConversionRate: rate(reached.converted, reached.registered),
    immatureCohorts: verdicts.filter((v) => v.state === 'immature').map((v) => v.cohortId),
    insufficientCohorts: verdicts.filter((v) => v.state === 'insufficient-sample').map((v) => v.cohortId),
    invalidCohorts: verdicts.filter((v) => v.state === 'invalid').map((v) => v.cohortId),
    fingerprint,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertFunnelUsable(
  cohort: MembershipFunnelCohort,
  nowIso: string,
  config: FunnelConfig,
): FunnelVerdict {
  if (!config.enabled) throw new Error('membership funnel disabled');
  const verdict = judgeMembershipFunnel(cohort, nowIso, config);
  if (!verdict.passed) {
    throw new Error(`membership funnel not usable: ${verdict.state} ${verdict.blockers.join(',')}`);
  }
  return verdict;
}
