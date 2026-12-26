// 意义引擎总线会员再激活片 · 新功能(liudi-new-s6w115-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员再激活口径模型,不真收费、不真开通、不真触达用户、不碰 D1、
//   不部署。再激活判定备齐≠已真再激活≠已收费≠已送达,金额不出现
//   不计算,price=null。打开一次不算再激活,须首次有意义动作证据;
//   回来一下又走单列 brief-active,不冒充持续活跃。
// - 与流失/召回/留存/旅程片分工:流失管谁走了为什么走,召回管
//   流失者触达活动,留存管检查点还剩多少,旅程管单个用户序列;
//   本片管沉睡会员再激活本身——谁够沉睡有资格、什么触发、首次
//   有意义动作算不算、持续活跃检查点过没过、复沉睡算不算失败。
//   还在活跃的人不进再激活分母,自然回来与活动触发分开报。
// - 资格先行:样本须有沉睡起始时刻+沉睡证据+档位;沉睡时长下限
//   (配置注入)未满不算沉睡样本逐件点名;同意撤回/退订/投诉抑制/
//   已删号四类抑制须证据,被抑制者活动触发逐件点名恒挡(自发回来
//   不挡,但单列 self-return 不算活动功劳)。
// - 触发五类登记:self-return/campaign/product-event/support/partner;
//   活动类触发须触发时刻+证据+同意证据(同意须早于触发),自发
//   回来不须同意但不计活动再激活。触发时刻须在沉睡起始之后。
// - 首次有意义动作:须动作时刻+证据,须在触发之后、激活窗(配置
//   注入)之内才算激活;窗外动作单列 late 不算本轮激活。激活窗
//   未配置激活数恒 null,不垫判定。只登录无动作证据不算激活。
// - 持续活跃:激活后持续窗(配置注入)走完且检查点证据齐才算
//   sustained-active;持续窗内复沉睡(证据齐)判 brief-active;
//   持续窗未走完单列 censored 不进分母,报告窗未结束判 immature
//   率恒 null。持续窗未配置持续数恒 null。
// - 分母只算有资格、已触发且持续窗走完者;自发回来分开报不进
//   活动分母。最小样本与持续再激活率下限配置注入,未注入恒 null
//   不垫判定,不四舍五入凑过线。分触发源报持续率,和与总对平。
// - 用户 AI 与用户同一权限同一开关,不另开 AI 再激活账,
//   actorUserId 须等于样本用户。样本/用户/幂等重复逐件点名。
//   原文码/IP/设备号不进账,出现恒挡。
// - 声明分母/持续数/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希,不冒充签名。批量比较须同触发集,不一致逐件点名
//   incomparable;同用户跨报告重复逐件点名。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

/** 再激活触发五类登记:触发外逐件点名。 */
export const REACTIVATION_TRIGGERS = [
  'self-return', 'campaign', 'product-event', 'support', 'partner',
] as const;
export type ReactivationTrigger = (typeof REACTIVATION_TRIGGERS)[number];

/** 抑制四类登记:被抑制者不许活动触发。 */
export const REACTIVATION_SUPPRESSIONS = [
  'consent-withdrawn', 'unsubscribed', 'complaint', 'deleted-account',
] as const;
export type ReactivationSuppression = (typeof REACTIVATION_SUPPRESSIONS)[number];

/** 再激活结果三类:持续/短暂/没动分开,短暂不冒充持续。 */
export const REACTIVATION_OUTCOMES = [
  'sustained-active', 'brief-active', 'no-activity',
] as const;
export type ReactivationOutcome = (typeof REACTIVATION_OUTCOMES)[number];

/** 一名再激活样本:沉睡事实定资格,触发定归因,动作与检查点定结果。 */
export interface MembershipReactivationSubject {
  subjectId: string;
  userId: string;
  actorUserId?: string | null;
  /** 沉睡起始时刻与证据;缺一无资格。 */
  dormantSince?: string | null;
  dormancyEvidenceRef?: string | null;
  tier: MembershipTier;
  trigger: ReactivationTrigger;
  triggeredAt?: string | null;
  triggerEvidenceRef?: string | null;
  suppression?: ReactivationSuppression | null;
  suppressionEvidenceRef?: string | null;
  /** 活动触发同意证据与时刻;须早于触发(self-return 不须)。 */
  consentEvidenceRef?: string | null;
  consentAt?: string | null;
  outcome: ReactivationOutcome;
  /** 首次有意义动作时刻与证据;只登录无证据不算激活。 */
  firstActionAt?: string | null;
  firstActionEvidenceRef?: string | null;
  /** 持续活跃检查点证据;持续窗走完后须齐。 */
  sustainedEvidenceRef?: string | null;
  /** 复沉睡时刻与证据;持续窗内出现判 brief-active。 */
  relapsedAt?: string | null;
  relapseEvidenceRef?: string | null;
  rawCode?: string | null;
  rawIp?: string | null;
  rawDeviceId?: string | null;
  idempotencyKey?: string | null;
}

/** 一份再激活报告:报告窗与触发集须与配置对版才可比。 */
export interface MembershipReactivationReport {
  reportId: string;
  windowStartAt: string;
  windowEndAt: string;
  triggers: ReactivationTrigger[];
  subjects: MembershipReactivationSubject[];
  declaredDenominator?: number | null;
  declaredSustained?: number | null;
  declaredFingerprint?: string | null;
}

export interface ReactivationConfig {
  enabled: boolean;
  triggers: ReactivationTrigger[];
  /** 沉睡时长下限天数;未配置不判定资格时点。 */
  dormantDays?: number | null;
  /** 激活窗天数(触发后首次动作期限);未配置激活数恒 null。 */
  activationWindowDays?: number | null;
  /** 持续窗天数(激活后观察期);未配置持续数恒 null。 */
  sustainedDays?: number | null;
  /** 最小分母样本;未配置不下结论。 */
  minDenominator?: number | null;
  /** 持续再激活率下限(0..1);未注入恒 null 不垫判定。 */
  minSustainedRate?: number | null;
}

export type ReactivationState = 'judged' | 'immature' | 'insufficient-sample' | 'invalid';

export interface ReactivationVerdict {
  reportId: string;
  state: ReactivationState;
  blockers: string[];
  subjects: number;
  ineligible: number;
  suppressed: number;
  /** 活动分母(有资格、活动触发且持续窗走完)。 */
  denominator: number;
  censored: number;
  /** 激活数;激活窗未配置恒 null。 */
  activated: number | null;
  /** 持续活跃数;持续窗未配置恒 null。 */
  sustained: number | null;
  briefActive: number;
  noActivity: number;
  /** 窗外迟到动作,不算本轮激活。 */
  lateActions: number;
  /** 自发回来,不算活动功劳。 */
  selfReturns: number;
  sustainedRate: number | null;
  sustainedByTrigger: Record<ReactivationTrigger, number>;
  denominatorByTrigger: Record<ReactivationTrigger, number>;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface ReactivationSummary {
  reports: number;
  totalDenominator: number;
  totalSustained: number;
  sustainedRate: number | null;
  immatureReports: string[];
  insufficientReports: string[];
  invalidReports: string[];
  incomparableReports: string[];
  fingerprint: string;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DAY_MS = 86_400_000;

function parseTime(s: string | null | undefined): number | null {
  if (!s) return null;
  const t = Date.parse(s);
  return Number.isNaN(t) ? null : t;
}

function rate(num: number, den: number): number | null {
  return den === 0 ? null : num / den;
}

function validTriggers(t: ReactivationTrigger[] | null | undefined): t is ReactivationTrigger[] {
  return Array.isArray(t) && t.length > 0
    && t.every((x) => REACTIVATION_TRIGGERS.includes(x))
    && new Set(t).size === t.length;
}

function fingerprintOf(parts: string[]): string {
  let h = 0x811c9dc5;
  const s = parts.join('|');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function judgeMembershipReactivation(
  report: MembershipReactivationReport,
  nowIso: string,
  config: ReactivationConfig,
): ReactivationVerdict {
  const blockers: string[] = [];
  const now = parseTime(nowIso);
  if (now === null) throw new Error('invalid now');
  if (!report.reportId) blockers.push('report-id-missing');
  if (report.subjects.length === 0) blockers.push('empty-report');
  if (!validTriggers(config.triggers)) blockers.push('config-triggers-invalid');
  if (!validTriggers(report.triggers)) blockers.push('report-triggers-invalid');
  else if (validTriggers(config.triggers)
    && [...report.triggers].sort().join() !== [...config.triggers].sort().join()) {
    blockers.push('triggers-mismatch-config');
  }
  for (const [name, v] of [
    ['dormantDays', config.dormantDays],
    ['activationWindowDays', config.activationWindowDays],
    ['sustainedDays', config.sustainedDays],
    ['minDenominator', config.minDenominator],
  ] as const) {
    if (v != null && (!Number.isFinite(v) || v < 0)) blockers.push(`config-${name}-invalid`);
  }
  if (config.minSustainedRate != null
    && (config.minSustainedRate < 0 || config.minSustainedRate > 1)) {
    blockers.push('config-minSustainedRate-invalid');
  }

  const start = parseTime(report.windowStartAt);
  const end = parseTime(report.windowEndAt);
  if (start === null || end === null) blockers.push('window-invalid');
  else if (end <= start) blockers.push('window-end-not-after-start');
  const windowComplete = start !== null && end !== null && end > start && end <= now;

  const seenSubjects = new Set<string>();
  const seenUsers = new Set<string>();
  const seenIdem = new Set<string>();
  let ineligible = 0;
  let suppressed = 0;
  let denominator = 0;
  let censored = 0;
  let activated = 0;
  let sustained = 0;
  let briefActive = 0;
  let noActivity = 0;
  let lateActions = 0;
  let selfReturns = 0;
  const sustainedByTrigger = Object.fromEntries(
    REACTIVATION_TRIGGERS.map((t) => [t, 0]),
  ) as Record<ReactivationTrigger, number>;
  const denominatorByTrigger = Object.fromEntries(
    REACTIVATION_TRIGGERS.map((t) => [t, 0]),
  ) as Record<ReactivationTrigger, number>;

  for (const s of report.subjects) {
    const tag = s.subjectId || '(no-id)';
    if (!s.subjectId) blockers.push('subject-id-missing');
    else if (seenSubjects.has(s.subjectId)) blockers.push(`duplicate-subject:${tag}`);
    seenSubjects.add(s.subjectId);
    if (!s.userId) blockers.push(`user-id-missing:${tag}`);
    else if (seenUsers.has(s.userId)) blockers.push(`duplicate-user:${tag}`);
    seenUsers.add(s.userId);
    if (s.idempotencyKey) {
      if (seenIdem.has(s.idempotencyKey)) blockers.push(`duplicate-idempotency:${tag}`);
      seenIdem.add(s.idempotencyKey);
    }
    if (s.actorUserId != null && s.actorUserId !== s.userId) {
      blockers.push(`actor-not-user:${tag}`);
    }
    if (s.rawCode || s.rawIp || s.rawDeviceId) blockers.push(`raw-identifier:${tag}`);
    if (!MEMBERSHIP_TIERS.includes(s.tier)) blockers.push(`tier-invalid:${tag}`);
    if (!REACTIVATION_TRIGGERS.includes(s.trigger)) blockers.push(`trigger-invalid:${tag}`);
    else if (validTriggers(config.triggers) && !config.triggers.includes(s.trigger)) {
      blockers.push(`trigger-not-configured:${tag}`);
    }
    if (!REACTIVATION_OUTCOMES.includes(s.outcome)) blockers.push(`outcome-invalid:${tag}`);

    const dormantSince = parseTime(s.dormantSince);
    const triggeredAt = parseTime(s.triggeredAt);
    const firstActionAt = parseTime(s.firstActionAt);
    const relapsedAt = parseTime(s.relapsedAt);
    const isSelf = s.trigger === 'self-return';

    // 资格:沉睡事实齐才进账;不齐单列 ineligible 不进分母。
    let eligible = true;
    if (dormantSince === null || !s.dormancyEvidenceRef) {
      blockers.push(`dormancy-evidence-missing:${tag}`);
      eligible = false;
    }
    if (triggeredAt === null || !s.triggerEvidenceRef) {
      blockers.push(`trigger-evidence-missing:${tag}`);
      eligible = false;
    }
    if (dormantSince !== null && triggeredAt !== null) {
      if (triggeredAt <= dormantSince) {
        blockers.push(`trigger-not-after-dormant:${tag}`);
        eligible = false;
      } else if (config.dormantDays != null
        && triggeredAt - dormantSince < config.dormantDays * DAY_MS) {
        blockers.push(`not-dormant-enough:${tag}`);
        eligible = false;
      }
    }
    if (!eligible) { ineligible += 1; continue; }

    // 抑制:被抑制者活动触发恒挡;自发回来不挡但单列。
    if (s.suppression != null) {
      if (!REACTIVATION_SUPPRESSIONS.includes(s.suppression)) {
        blockers.push(`suppression-invalid:${tag}`);
      } else if (!s.suppressionEvidenceRef) {
        blockers.push(`suppression-evidence-missing:${tag}`);
      } else {
        suppressed += 1;
        if (!isSelf) { blockers.push(`suppressed-triggered:${tag}`); continue; }
      }
    }

    // 活动触发同意:须证据齐且同意早于触发。
    if (!isSelf) {
      const consentAt = parseTime(s.consentAt);
      if (!s.consentEvidenceRef || consentAt === null) {
        blockers.push(`consent-evidence-missing:${tag}`);
        continue;
      }
      if (triggeredAt !== null && consentAt >= triggeredAt) {
        blockers.push(`consent-not-before-trigger:${tag}`);
        continue;
      }
    }

    // 首次有意义动作与激活窗。
    const hasAction = firstActionAt !== null && !!s.firstActionEvidenceRef;
    if (s.outcome !== 'no-activity' && !hasAction) {
      blockers.push(`first-action-evidence-missing:${tag}`);
      continue;
    }
    if (hasAction && triggeredAt !== null && firstActionAt! < triggeredAt) {
      blockers.push(`action-before-trigger:${tag}`);
      continue;
    }
    let isActivated = false;
    if (hasAction && config.activationWindowDays != null && triggeredAt !== null) {
      if (firstActionAt! - triggeredAt <= config.activationWindowDays * DAY_MS) {
        isActivated = true;
      } else {
        lateActions += 1;
        if (s.outcome !== 'no-activity') blockers.push(`late-action-claimed-active:${tag}`);
      }
    } else if (hasAction && config.activationWindowDays == null) {
      isActivated = true; // 窗未配置:动作事实记账,激活数对外恒 null
    }

    if (isSelf) {
      if (isActivated) selfReturns += 1;
      continue; // 自发回来不进活动分母
    }

    // 持续窗:未走完 censored 不进分母。
    if (config.sustainedDays != null && firstActionAt !== null && isActivated) {
      const sustainedEnd = firstActionAt + config.sustainedDays * DAY_MS;
      const relapsedInWindow = relapsedAt !== null && !!s.relapseEvidenceRef
        && relapsedAt > firstActionAt && relapsedAt <= sustainedEnd;
      if (sustainedEnd > now && !relapsedInWindow) { censored += 1; continue; }
      denominator += 1;
      denominatorByTrigger[s.trigger] += 1;
      if (isActivated) activated += 1;
      if (relapsedInWindow) {
        briefActive += 1;
        if (s.outcome === 'sustained-active') blockers.push(`relapsed-claimed-sustained:${tag}`);
      } else if (s.outcome === 'sustained-active') {
        if (!s.sustainedEvidenceRef) blockers.push(`sustained-evidence-missing:${tag}`);
        else { sustained += 1; sustainedByTrigger[s.trigger] += 1; }
      } else if (s.outcome === 'brief-active') {
        briefActive += 1;
        if (relapsedAt === null || !s.relapseEvidenceRef) {
          blockers.push(`brief-without-relapse-evidence:${tag}`);
        }
      } else {
        noActivity += 1;
        blockers.push(`activated-claimed-no-activity:${tag}`);
      }
    } else {
      // 未激活或持续窗未配置:进分母判 no-activity/待判,持续数恒 null。
      denominator += 1;
      denominatorByTrigger[s.trigger] += 1;
      if (isActivated) activated += 1;
      if (s.outcome === 'no-activity') noActivity += 1;
      else if (s.outcome === 'brief-active') briefActive += 1;
      else if (config.sustainedDays == null) {
        blockers.push(`sustained-claimed-without-window:${tag}`);
      }
    }
  }

  const activatedOut = config.activationWindowDays == null ? null : activated;
  const sustainedOut = config.sustainedDays == null ? null : sustained;
  const sustainedRate = sustainedOut === null ? null : rate(sustained, denominator);

  if (report.declaredDenominator != null && report.declaredDenominator !== denominator) {
    blockers.push('declared-denominator-mismatch');
  }
  if (report.declaredSustained != null && sustainedOut !== null
    && report.declaredSustained !== sustained) {
    blockers.push('declared-sustained-mismatch');
  }
  const fp = fingerprintOf([
    report.reportId, String(denominator), String(sustainedOut ?? 'null'),
    String(activatedOut ?? 'null'), String(briefActive), String(noActivity),
  ]);
  if (report.declaredFingerprint != null && report.declaredFingerprint !== fp) {
    blockers.push('declared-fingerprint-mismatch');
  }

  let state: ReactivationState = 'judged';
  if (blockers.length > 0) state = 'invalid';
  else if (!windowComplete) state = 'immature';
  else if (config.minDenominator != null && denominator < config.minDenominator) {
    state = 'insufficient-sample';
  }

  const passed = config.enabled && state === 'judged'
    && sustainedRate !== null
    && config.minSustainedRate != null
    && sustainedRate >= config.minSustainedRate;

  return {
    reportId: report.reportId,
    state,
    blockers,
    subjects: report.subjects.length,
    ineligible,
    suppressed,
    denominator,
    censored,
    activated: activatedOut,
    sustained: sustainedOut,
    briefActive,
    noActivity,
    lateActions,
    selfReturns,
    sustainedRate: state === 'immature' ? null : sustainedRate,
    sustainedByTrigger,
    denominatorByTrigger,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertReactivationUsable(verdict: ReactivationVerdict): void {
  if (!verdict.passed) {
    throw new Error(`reactivation-not-usable:${verdict.state}:${verdict.blockers.join(',')}`);
  }
}

export function summarizeMembershipReactivation(
  reports: MembershipReactivationReport[],
  nowIso: string,
  config: ReactivationConfig,
): ReactivationSummary {
  const verdicts = reports.map((r) => judgeMembershipReactivation(r, nowIso, config));
  const immatureReports: string[] = [];
  const insufficientReports: string[] = [];
  const invalidReports: string[] = [];
  const incomparableReports: string[] = [];
  const seenUsers = new Map<string, string>();
  let totalDenominator = 0;
  let totalSustained = 0;

  reports.forEach((r, i) => {
    const v = verdicts[i];
    if (v.state === 'immature') immatureReports.push(r.reportId);
    if (v.state === 'insufficient-sample') insufficientReports.push(r.reportId);
    if (v.state === 'invalid') invalidReports.push(r.reportId);
    if (validTriggers(config.triggers)
      && [...r.triggers].sort().join() !== [...config.triggers].sort().join()) {
      incomparableReports.push(r.reportId);
    }
    for (const s of r.subjects) {
      const prev = seenUsers.get(s.userId);
      if (prev && prev !== r.reportId) incomparableReports.push(`duplicate-user-across:${s.userId}`);
      seenUsers.set(s.userId, r.reportId);
    }
    if (v.state === 'judged') {
      totalDenominator += v.denominator;
      totalSustained += v.sustained ?? 0;
    }
  });

  const fp = fingerprintOf(verdicts.map((v) => `${v.reportId}:${v.denominator}:${v.sustained ?? 'null'}`));
  const passed = config.enabled && reports.length > 0
    && verdicts.every((v) => v.passed)
    && incomparableReports.length === 0;

  return {
    reports: reports.length,
    totalDenominator,
    totalSustained,
    sustainedRate: rate(totalSustained, totalDenominator),
    immatureReports,
    insufficientReports,
    invalidReports,
    incomparableReports,
    fingerprint: fp,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
