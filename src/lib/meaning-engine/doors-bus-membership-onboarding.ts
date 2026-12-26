// 意义引擎总线会员入口片 · 新功能(liudi-new-s6w118-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员入门口径模型,不真收费、不真开通、不真建仓、不碰 D1、
//   不部署。入口判定备齐≠已真开通≠已收费≠已送达,金额不出现
//   不计算,price=null。注册自动建免费仓、付费自动升级付费仓是
//   定版方向,本片只记仓引用与证据,不真建仓,真建仓等掌舵人点头。
// - 与试用/升级/召回/再激活/旅程/漏斗片分工:试用管试用期,
//   升级管档位上调,召回管流失后回来,旅程管单个用户序列,漏斗
//   管阶段转化率;本片管入口本身——新用户从注册到可用要走哪几
//   步、每步凭什么算过、卡在哪一步、多久走完。老用户不进新用户
//   分母,没走完不冒充已开通可用。
// - 入口六步写死有序:registered→consent→tier-selected→
//   warehouse-provisioned→first-source→activated。跳步/倒序逐件
//   点名恒挡;每步须时刻+证据引用,时刻只进不退。activated 须
//   前五步全齐,缺一步声称已激活恒挡。
// - 同意先行:consent 步须同意证据+条款版本引用,同意时刻不得晚
//   于 tier-selected;无同意选档/建仓逐件点名。同意撤回者入口
//   恒挡,不许继续走步。
// - 档位入口:新用户默认 free;入口直选付费档须支付系统衍生引用
//   (只记引用不记金额),无引用直选付费档恒挡不冒充已付费。
//   档位外逐件点名。
// - 仓入口:warehouse-provisioned 须仓引用+建仓证据;free 仓与
//   付费仓分开记,付费档配免费仓/免费档配付费仓逐件点名错配。
//   仓引用只记引用不记凭证,原文码/IP/设备号不进账恒挡。
// - 首源与激活:first-source 须数据源引用+目录卡指针引用;
//   activated 须激活证据。入口完成窗(配置注入)内走完才算及时
//   完成,超窗完成单列 late 不冲抵及时率;完成窗未配置及时率
//   恒 null 不垫判定。
// - 分母只算新用户样本;未走完且入口窗未结束单列 in-progress
//   不进完成分母,入口窗已结束未走完记 dropped 并点名卡步。
//   最小样本与完成率下限配置注入,未注入恒 null 不垫判定,不
//   四舍五入凑过线。完成时长中位数如实报,样本零恒 null。
// - 用户 AI 与用户同一权限同一开关,不另开 AI 入口账,
//   actorUserId 须等于样本用户。样本/用户/幂等重复逐件点名。
// - 声明分母/完成数/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希,不冒充签名。批量比较须同入口窗、同档位集,不一致
//   逐件点名 incomparable;同用户跨报告重复逐件点名。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

/** 入口六步写死有序:跳步倒序恒挡。 */
export const ONBOARDING_STEPS = [
  'registered', 'consent', 'tier-selected',
  'warehouse-provisioned', 'first-source', 'activated',
] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

/** 仓两类:免费仓/付费仓与档位须对版。 */
export const ONBOARDING_WAREHOUSES = ['free-warehouse', 'paid-warehouse'] as const;
export type OnboardingWarehouse = (typeof ONBOARDING_WAREHOUSES)[number];

/** 入口结果三类:及时完成/超窗完成/未完成分开不混报。 */
export const ONBOARDING_OUTCOMES = ['completed', 'late-completed', 'incomplete'] as const;
export type OnboardingOutcome = (typeof ONBOARDING_OUTCOMES)[number];

/** 一步入口记录:只记时刻与证据引用,不记原文标识不记金额。 */
export interface OnboardingStepRecord {
  step: OnboardingStep;
  at: string;
  evidenceRef?: string | null;
}

/** 一名入口样本:新用户才有资格进分母。 */
export interface MembershipOnboardingSubject {
  subjectId: string;
  userId: string;
  actorUserId?: string | null;
  /** 是否新用户;老用户不进新用户分母逐件点名。 */
  isNewUser: boolean;
  steps: OnboardingStepRecord[];
  /** 同意证据与条款版本;consent 步须双齐。 */
  consentEvidenceRef?: string | null;
  termsVersionRef?: string | null;
  consentWithdrawn?: boolean;
  consentWithdrawnEvidenceRef?: string | null;
  tier: MembershipTier;
  /** 付费档须支付系统衍生引用(只记引用不记金额)。 */
  paymentDerivedRef?: string | null;
  warehouse?: OnboardingWarehouse | null;
  warehouseRef?: string | null;
  warehouseEvidenceRef?: string | null;
  firstSourceRef?: string | null;
  catalogCardRef?: string | null;
  activationEvidenceRef?: string | null;
  outcome: OnboardingOutcome;
  rawCode?: string | null;
  rawIp?: string | null;
  rawDeviceId?: string | null;
  idempotencyKey?: string | null;
}

/** 一份入口报告:入口窗与档位集须与配置对版才可比。 */
export interface MembershipOnboardingReport {
  reportId: string;
  windowStartAt: string;
  windowEndAt: string;
  tiers: MembershipTier[];
  subjects: MembershipOnboardingSubject[];
  declaredDenominator?: number | null;
  declaredCompleted?: number | null;
  declaredFingerprint?: string | null;
}

export interface OnboardingConfig {
  enabled: boolean;
  tiers: MembershipTier[];
  /** 入口完成窗天数;未配置及时率恒 null。 */
  completionWindowDays?: number | null;
  /** 最小分母样本;未配置不下结论。 */
  minDenominator?: number | null;
  /** 完成率下限(0..1);未注入恒 null 不垫判定。 */
  minCompletionRate?: number | null;
}

export type OnboardingVerdict =
  | 'passed' | 'blocked' | 'immature' | 'insufficient-sample' | 'incomplete';

export interface OnboardingAssessment {
  reportId: string;
  verdict: OnboardingVerdict;
  denominator: number;
  completed: number;
  lateCompleted: number;
  incomplete: number;
  inProgress: number;
  dropped: number;
  /** 卡步分布:未完成样本卡在第几步逐件计数。 */
  stuckAtStep: Record<string, number>;
  completionRate: number | null;
  timelyRate: number | null;
  medianCompletionDays: number | null;
  problems: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DAY_MS = 86_400_000;

function parseTime(v: string, label: string): number {
  const t = Date.parse(v);
  if (!Number.isFinite(t)) throw new Error(`onboarding: bad time ${label}=${v}`);
  return t;
}

function fnv1a(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function onboardingFingerprint(report: MembershipOnboardingReport): string {
  const parts = report.subjects
    .map((s) => `${s.subjectId}|${s.userId}|${s.tier}|${s.outcome}|${s.steps.map((x) => x.step).join(',')}`)
    .sort();
  return fnv1a(`${report.reportId}|${report.windowStartAt}|${report.windowEndAt}|${parts.join(';')}`);
}

function validateConfig(config: OnboardingConfig): void {
  if (!config.tiers?.length) throw new Error('onboarding: tiers required');
  for (const t of config.tiers) {
    if (!MEMBERSHIP_TIERS.includes(t)) throw new Error(`onboarding: bad tier ${t}`);
  }
  if (config.completionWindowDays != null && !(config.completionWindowDays > 0)) {
    throw new Error('onboarding: completionWindowDays must be > 0');
  }
  if (config.minDenominator != null && !(config.minDenominator >= 0)) {
    throw new Error('onboarding: minDenominator must be >= 0');
  }
  if (config.minCompletionRate != null
    && !(config.minCompletionRate >= 0 && config.minCompletionRate <= 1)) {
    throw new Error('onboarding: minCompletionRate must be 0..1');
  }
}

/**
 * 判定一份入口报告。默认关 fail-closed:关着只读判定照常,
 * passed 恒不给(verdict 降为 blocked 并点名 disabled)。
 */
export function assessOnboarding(
  report: MembershipOnboardingReport,
  config: OnboardingConfig,
  nowIso: string,
): OnboardingAssessment {
  validateConfig(config);
  const now = parseTime(nowIso, 'now');
  const winStart = parseTime(report.windowStartAt, 'windowStartAt');
  const winEnd = parseTime(report.windowEndAt, 'windowEndAt');
  if (winEnd <= winStart) throw new Error('onboarding: window end must be after start');
  const problems: string[] = [];
  if (!config.enabled) problems.push('disabled:default-off');
  for (const t of report.tiers) {
    if (!config.tiers.includes(t)) problems.push(`tier-not-configured:${t}`);
  }

  const seenSubjects = new Set<string>();
  const seenUsers = new Set<string>();
  const seenKeys = new Set<string>();
  let denominator = 0;
  let completed = 0;
  let lateCompleted = 0;
  let incomplete = 0;
  let inProgress = 0;
  let dropped = 0;
  const stuckAtStep: Record<string, number> = {};
  const durations: number[] = [];
  const windowClosed = now >= winEnd;

  for (const s of report.subjects) {
    const tag = s.subjectId;
    if (seenSubjects.has(s.subjectId)) problems.push(`duplicate-subject:${tag}`);
    seenSubjects.add(s.subjectId);
    if (seenUsers.has(s.userId)) problems.push(`duplicate-user:${tag}`);
    seenUsers.add(s.userId);
    if (s.idempotencyKey) {
      if (seenKeys.has(s.idempotencyKey)) problems.push(`duplicate-idempotency:${tag}`);
      seenKeys.add(s.idempotencyKey);
    }
    if (s.actorUserId != null && s.actorUserId !== s.userId) {
      problems.push(`actor-mismatch:${tag}`);
    }
    if (s.rawCode || s.rawIp || s.rawDeviceId) problems.push(`raw-identifier:${tag}`);
    if (!MEMBERSHIP_TIERS.includes(s.tier)) problems.push(`bad-tier:${tag}:${s.tier}`);
    if (!config.tiers.includes(s.tier)) problems.push(`tier-not-in-report:${tag}:${s.tier}`);
    if (!s.isNewUser) {
      problems.push(`not-new-user:${tag}`);
      continue;
    }

    // 六步有序:须为 ONBOARDING_STEPS 的前缀,时刻只进不退,每步有证据。
    let prefixOk = true;
    let prevAt = -Infinity;
    const stepAt = new Map<OnboardingStep, number>();
    s.steps.forEach((rec, i) => {
      if (rec.step !== ONBOARDING_STEPS[i]) {
        problems.push(`step-out-of-order:${tag}:${rec.step}@${i}`);
        prefixOk = false;
      }
      const at = parseTime(rec.at, `${tag}.${rec.step}`);
      if (at < prevAt) problems.push(`step-time-backwards:${tag}:${rec.step}`);
      prevAt = at;
      stepAt.set(rec.step, at);
      if (!rec.evidenceRef) problems.push(`step-evidence-missing:${tag}:${rec.step}`);
    });
    const doneSteps = prefixOk ? s.steps.length : 0;
    const has = (step: OnboardingStep) => stepAt.has(step);

    if (s.consentWithdrawn) {
      if (!s.consentWithdrawnEvidenceRef) problems.push(`withdraw-evidence-missing:${tag}`);
      if (s.steps.length > 1) problems.push(`withdrawn-kept-walking:${tag}`);
    }
    if (has('consent') && (!s.consentEvidenceRef || !s.termsVersionRef)) {
      problems.push(`consent-evidence-missing:${tag}`);
    }
    if (has('tier-selected') && !has('consent')) problems.push(`tier-before-consent:${tag}`);
    if (s.tier !== 'free' && has('tier-selected') && !s.paymentDerivedRef) {
      problems.push(`paid-tier-no-payment-ref:${tag}`);
    }
    if (has('warehouse-provisioned')) {
      if (!s.warehouse || !s.warehouseRef || !s.warehouseEvidenceRef) {
        problems.push(`warehouse-evidence-missing:${tag}`);
      } else if (s.tier === 'free' && s.warehouse !== 'free-warehouse') {
        problems.push(`warehouse-tier-mismatch:${tag}`);
      } else if (s.tier !== 'free' && s.warehouse !== 'paid-warehouse') {
        problems.push(`warehouse-tier-mismatch:${tag}`);
      }
    }
    if (has('first-source') && (!s.firstSourceRef || !s.catalogCardRef)) {
      problems.push(`first-source-evidence-missing:${tag}`);
    }
    const fullyWalked = doneSteps === ONBOARDING_STEPS.length;
    if (has('activated') && !s.activationEvidenceRef) {
      problems.push(`activation-evidence-missing:${tag}`);
    }
    if (s.outcome !== 'incomplete' && !fullyWalked) {
      problems.push(`claimed-complete-not-walked:${tag}`);
    }
    if (s.outcome === 'incomplete' && fullyWalked) {
      problems.push(`walked-but-claimed-incomplete:${tag}`);
    }

    denominator += 1;
    if (fullyWalked && s.outcome !== 'incomplete') {
      const days = (stepAt.get('activated')! - stepAt.get('registered')!) / DAY_MS;
      durations.push(days);
      if (config.completionWindowDays != null && days > config.completionWindowDays) {
        if (s.outcome !== 'late-completed') problems.push(`late-claimed-timely:${tag}`);
        lateCompleted += 1;
      } else {
        if (s.outcome === 'late-completed' && config.completionWindowDays != null) {
          problems.push(`timely-claimed-late:${tag}`);
        }
        completed += 1;
      }
    } else {
      incomplete += 1;
      const stuck = ONBOARDING_STEPS[Math.min(doneSteps, ONBOARDING_STEPS.length - 1)];
      stuckAtStep[stuck] = (stuckAtStep[stuck] ?? 0) + 1;
      if (windowClosed) dropped += 1;
      else inProgress += 1;
    }
  }

  if (report.subjects.length === 0) problems.push('empty-batch');
  if (report.declaredDenominator != null && report.declaredDenominator !== denominator) {
    problems.push(`declared-denominator-mismatch:${report.declaredDenominator}!=${denominator}`);
  }
  if (report.declaredCompleted != null && report.declaredCompleted !== completed) {
    problems.push(`declared-completed-mismatch:${report.declaredCompleted}!=${completed}`);
  }
  if (report.declaredFingerprint != null
    && report.declaredFingerprint !== onboardingFingerprint(report)) {
    problems.push('declared-fingerprint-mismatch');
  }

  const settled = completed + lateCompleted + dropped;
  const completionRate = settled > 0 ? (completed + lateCompleted) / settled : null;
  const timelyRate = config.completionWindowDays == null || settled === 0
    ? null : completed / settled;
  durations.sort((a, b) => a - b);
  const medianCompletionDays = durations.length === 0 ? null
    : durations.length % 2 === 1
      ? durations[(durations.length - 1) / 2]
      : (durations[durations.length / 2 - 1] + durations[durations.length / 2]) / 2;

  let verdict: OnboardingVerdict;
  if (problems.length > 0) verdict = 'blocked';
  else if (!windowClosed && inProgress > 0) verdict = 'immature';
  else if (config.minDenominator == null || config.minCompletionRate == null
    || config.completionWindowDays == null) verdict = 'incomplete';
  else if (settled < config.minDenominator) verdict = 'insufficient-sample';
  else if (completionRate == null || completionRate < config.minCompletionRate) verdict = 'blocked';
  else verdict = 'passed';

  return {
    reportId: report.reportId,
    verdict,
    denominator,
    completed,
    lateCompleted,
    incomplete,
    inProgress,
    dropped,
    stuckAtStep,
    completionRate,
    timelyRate,
    medianCompletionDays,
    problems,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 使用断言:默认关或未过恒抛,不冒充已开通可用。 */
export function assertOnboardingUsable(a: OnboardingAssessment): void {
  if (a.verdict !== 'passed') {
    throw new Error(`onboarding: not usable verdict=${a.verdict} problems=${a.problems.join(',')}`);
  }
}

/** 批量比较:同入口窗长、同档位集才可比,同用户跨报告重复点名。 */
export function compareOnboardingReports(
  reports: MembershipOnboardingReport[],
  config: OnboardingConfig,
  nowIso: string,
): { assessments: OnboardingAssessment[]; problems: string[] } {
  const problems: string[] = [];
  const seenUsers = new Map<string, string>();
  let baseWindow: number | null = null;
  let baseTiers: string | null = null;
  for (const r of reports) {
    const w = parseTime(r.windowEndAt, 'windowEndAt') - parseTime(r.windowStartAt, 'windowStartAt');
    const tiers = [...r.tiers].sort().join(',');
    if (baseWindow == null) { baseWindow = w; baseTiers = tiers; }
    else if (w !== baseWindow || tiers !== baseTiers) problems.push(`incomparable:${r.reportId}`);
    for (const s of r.subjects) {
      const prev = seenUsers.get(s.userId);
      if (prev && prev !== r.reportId) problems.push(`cross-report-duplicate-user:${s.userId}`);
      seenUsers.set(s.userId, r.reportId);
    }
  }
  return { assessments: reports.map((r) => assessOnboarding(r, config, nowIso)), problems };
}
