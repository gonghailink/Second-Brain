// 意义引擎总线会员参与片 · 新功能(liudi-new-s6w116-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   会员参与口径模型,不真收费、不真开通、不真追踪用户、不碰 D1、
//   不部署。参与判定备齐≠用户真参与≠已收费≠已送达,金额不出现
//   不计算,price=null。参与只记行为类与证据引用,不记原文内容、
//   原文码/IP/设备号。
// - 与留存/流失/召回/旅程/触点/漏斗片分工:留存管检查点还剩
//   多少,流失管谁走了,召回管走的人回来没有,旅程管单个用户
//   序列,触点管单个触点成立,漏斗管阶段转化;本片管参与本身——
//   在册会员在观察窗内有没有真用、用多深、多常、粘性多少。
//   登录不等于参与,被动曝光不等于主动参与,机器人不算人。
// - 行为分三层登记:passive(曝光/打开通知)只露出不计参与,
//   active(查询/阅读/使用数据)计参与,deep(创作/分享/配置/
//   协作)计深参与。层外行为逐件点名,被动冒充主动恒挡。
// - 参与人定义:观察窗内至少一次 active 或 deep 且有证据引用;
//   深参与人至少一次 deep。活跃天数按自然日(配置时区偏移注入,
//   未注入按 UTC 明标)去重,同一天多次只算一天。会话数与行为
//   数分开报,不拿行为数冒充人数。
// - 粘性三数分开报:日活/周活/月活人数与参与率,分母只算窗内
//   在册且暴露达下限(配置注入)者,暴露不足单列 censored 不进
//   分母,窗未走完判 immature 率恒 null,分母零率恒 null。
//   粘性比 DAU/MAU 分母零恒 null,不四舍五入凑过线。
// - 排除须证据:机器人/内部测试/已删号/同意撤回四类,无证据
//   仍进分母;被排除者行为不计参与,排除后仍计逐件点名。
//   同意撤回后行为逐件点名恒挡。
// - 频次深度分段:按活跃天数分段(1天/2-3天/4-7天/8天以上
//   可配边界),分段人数和与参与人数对平;按周期始档位分段报
//   参与率,分段分母和与总分母对平。深参与占比分母零恒 null。
// - 用户 AI 与用户同一权限同一开关,AI 代行行为计入同一用户
//   不另开 AI 参与账,actorUserId 须等于样本用户;AI 行为占比
//   单列露出,不冒充真人亲手参与。
// - 参与率下限/深参与占比下限/最小在册样本配置注入,未注入
//   恒 null 不垫判定。声明分母/参与人数/指纹重算全等,空批恒
//   不通过。指纹 FNV-1a 轻哈希,不冒充签名。批量比较须同窗长、
//   同行为层集,不一致逐件点名 incomparable;同用户跨报告重复
//   逐件点名。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

/** 行为三层登记:被动只露出,主动计参与,深层计深参与。 */
export const ENGAGEMENT_LAYERS = ['passive', 'active', 'deep'] as const;
export type EngagementLayer = (typeof ENGAGEMENT_LAYERS)[number];

/** 排除四类登记:须证据,无证据仍进分母。 */
export const ENGAGEMENT_EXCLUSIONS = [
  'bot', 'internal-test', 'deleted-account', 'consent-withdrawn',
] as const;
export type EngagementExclusion = (typeof ENGAGEMENT_EXCLUSIONS)[number];

/** 一次参与行为:只记类/层/时刻/证据,不记原文标识。 */
export interface EngagementAction {
  actionKind: string;
  layer: EngagementLayer;
  actedAt: string;
  evidenceRef?: string | null;
  sessionRef?: string | null;
  /** 是否用户 AI 代行(计同一用户,占比单列)。 */
  byUserAi?: boolean;
}

/** 一名参与样本:在册区间定暴露,行为定参与。 */
export interface MembershipEngagementSubject {
  subjectId: string;
  userId: string;
  actorUserId?: string | null;
  tierAtWindowStart: MembershipTier;
  /** 在册起止;止为空表示窗末仍在册。 */
  memberFrom: string;
  memberUntil?: string | null;
  exclusion?: EngagementExclusion | null;
  exclusionEvidenceRef?: string | null;
  actions: EngagementAction[];
}

export interface MembershipEngagementReport {
  reportId: string;
  windowStart: string;
  windowEnd: string;
  /** 观察时刻;早于窗末判 immature。 */
  observedAt: string;
  subjects: MembershipEngagementSubject[];
  declaredDenominator?: number | null;
  declaredEngaged?: number | null;
  declaredFingerprint?: string | null;
}

export interface EngagementConfig {
  enabled: boolean;
  /** 暴露下限天数;未注入不判定暴露充足。 */
  minExposureDays?: number | null;
  /** 参与率下限 0..1;未注入恒 null 不垫判定。 */
  minEngagementRate?: number | null;
  /** 深参与占比下限 0..1;未注入恒 null。 */
  minDeepShare?: number | null;
  /** 最小在册样本;未注入不判定样本充足。 */
  minDenominator?: number | null;
  /** 自然日时区偏移分钟;未注入按 UTC 明标。 */
  dayOffsetMinutes?: number | null;
  /** 活跃天数分段边界(升序);默认 [1,3,7]。 */
  frequencyBandEdges?: number[] | null;
}

export type EngagementState = 'judged' | 'immature' | 'insufficient-sample' | 'blocked';

export interface EngagementVerdict {
  reportId: string;
  state: EngagementState;
  passed: boolean;
  denominator: number;
  censored: number;
  excluded: number;
  engaged: number;
  deepEngaged: number;
  passiveOnly: number;
  engagementRate: number | null;
  deepShare: number | null;
  /** 日活/周活/月活人数(窗末往前 1/7/30 天内参与者)。 */
  dau: number;
  wau: number;
  mau: number;
  stickiness: number | null;
  totalActions: number;
  activeActions: number;
  deepActions: number;
  passiveActions: number;
  userAiActionShare: number | null;
  sessions: number;
  frequencyBands: { label: string; subjects: number }[];
  tierSegments: { tier: MembershipTier; denominator: number; engaged: number; rate: number | null }[];
  dayBasis: 'configured-offset' | 'utc-default';
  fingerprint: string;
  problems: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DAY_MS = 86_400_000;

function parseTime(value: string, label: string): number {
  const t = Date.parse(value);
  if (!Number.isFinite(t)) throw new Error(`engagement: bad time ${label}=${value}`);
  return t;
}

function fnv1a(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

function checkRate(value: number | null | undefined, label: string): void {
  if (value != null && (!Number.isFinite(value) || value < 0 || value > 1)) {
    throw new Error(`engagement: bad config ${label}=${value}`);
  }
}

export function judgeMembershipEngagement(
  report: MembershipEngagementReport,
  config: EngagementConfig,
): EngagementVerdict {
  checkRate(config.minEngagementRate, 'minEngagementRate');
  checkRate(config.minDeepShare, 'minDeepShare');
  if (config.minExposureDays != null && config.minExposureDays < 0) {
    throw new Error('engagement: bad config minExposureDays');
  }
  if (config.minDenominator != null && config.minDenominator < 0) {
    throw new Error('engagement: bad config minDenominator');
  }
  const edges = config.frequencyBandEdges ?? [1, 3, 7];
  for (let i = 0; i < edges.length; i++) {
    if (!Number.isInteger(edges[i]) || edges[i] < 1 || (i > 0 && edges[i] <= edges[i - 1])) {
      throw new Error('engagement: bad config frequencyBandEdges');
    }
  }
  const start = parseTime(report.windowStart, 'windowStart');
  const end = parseTime(report.windowEnd, 'windowEnd');
  const observed = parseTime(report.observedAt, 'observedAt');
  if (end <= start) throw new Error('engagement: windowEnd must be after windowStart');

  const problems: string[] = [];
  const offsetMs = (config.dayOffsetMinutes ?? 0) * 60_000;
  const dayKey = (t: number) => Math.floor((t + offsetMs) / DAY_MS);

  let denominator = 0;
  let censored = 0;
  let excluded = 0;
  let engaged = 0;
  let deepEngaged = 0;
  let passiveOnly = 0;
  let dau = 0;
  let wau = 0;
  let mau = 0;
  let totalActions = 0;
  let activeActions = 0;
  let deepActions = 0;
  let passiveActions = 0;
  let userAiActions = 0;
  let countedActions = 0;
  const sessionRefs = new Set<string>();
  const bandCounts = new Array(edges.length + 1).fill(0) as number[];
  const tierMap = new Map<MembershipTier, { denominator: number; engaged: number }>();
  for (const tier of MEMBERSHIP_TIERS) tierMap.set(tier, { denominator: 0, engaged: 0 });

  const seenSubjects = new Set<string>();
  const seenUsers = new Set<string>();
  const fingerprintParts: string[] = [];

  for (const subject of report.subjects) {
    if (seenSubjects.has(subject.subjectId)) problems.push(`duplicate-subject:${subject.subjectId}`);
    seenSubjects.add(subject.subjectId);
    if (seenUsers.has(subject.userId)) problems.push(`duplicate-user:${subject.userId}`);
    seenUsers.add(subject.userId);
    if (subject.actorUserId != null && subject.actorUserId !== subject.userId) {
      problems.push(`actor-mismatch:${subject.subjectId}`);
    }
    if (!MEMBERSHIP_TIERS.includes(subject.tierAtWindowStart)) {
      problems.push(`bad-tier:${subject.subjectId}`);
      continue;
    }
    const from = parseTime(subject.memberFrom, `memberFrom:${subject.subjectId}`);
    const until = subject.memberUntil != null
      ? parseTime(subject.memberUntil, `memberUntil:${subject.subjectId}`)
      : end;
    if (until < from) problems.push(`member-range-inverted:${subject.subjectId}`);

    const isExcluded = subject.exclusion != null && !!subject.exclusionEvidenceRef;
    if (subject.exclusion != null && !subject.exclusionEvidenceRef) {
      problems.push(`exclusion-without-evidence:${subject.subjectId}`);
    }
    if (subject.exclusion != null && !ENGAGEMENT_EXCLUSIONS.includes(subject.exclusion)) {
      problems.push(`bad-exclusion:${subject.subjectId}`);
    }

    const exposureStart = Math.max(from, start);
    const exposureEnd = Math.min(until, end);
    const exposureDays = Math.max(0, (exposureEnd - exposureStart) / DAY_MS);
    const inWindow = exposureEnd > exposureStart || (from <= end && until >= start);

    let subjectEngaged = false;
    let subjectDeep = false;
    let subjectPassive = false;
    const activeDays = new Set<number>();
    let lastEngagedAt = -Infinity;

    for (const action of subject.actions) {
      if (!ENGAGEMENT_LAYERS.includes(action.layer)) {
        problems.push(`bad-layer:${subject.subjectId}:${action.actionKind}`);
        continue;
      }
      const at = parseTime(action.actedAt, `actedAt:${subject.subjectId}`);
      if (at < start || at > end) {
        problems.push(`action-outside-window:${subject.subjectId}:${action.actionKind}`);
        continue;
      }
      if (at < from || at > until) {
        problems.push(`action-outside-membership:${subject.subjectId}:${action.actionKind}`);
        continue;
      }
      if (isExcluded) {
        problems.push(`excluded-action-counted:${subject.subjectId}:${action.actionKind}`);
        continue;
      }
      if (!action.evidenceRef) {
        problems.push(`action-without-evidence:${subject.subjectId}:${action.actionKind}`);
        continue;
      }
      totalActions++;
      countedActions++;
      if (action.byUserAi) userAiActions++;
      if (action.sessionRef) sessionRefs.add(`${subject.userId}:${action.sessionRef}`);
      if (action.layer === 'passive') {
        passiveActions++;
        subjectPassive = true;
      } else if (action.layer === 'active') {
        activeActions++;
        subjectEngaged = true;
        activeDays.add(dayKey(at));
        lastEngagedAt = Math.max(lastEngagedAt, at);
      } else {
        deepActions++;
        subjectEngaged = true;
        subjectDeep = true;
        activeDays.add(dayKey(at));
        lastEngagedAt = Math.max(lastEngagedAt, at);
      }
    }

    if (isExcluded) {
      excluded++;
      continue;
    }
    if (!inWindow) {
      problems.push(`subject-outside-window:${subject.subjectId}`);
      continue;
    }
    if (config.minExposureDays != null && exposureDays < config.minExposureDays) {
      censored++;
      continue;
    }
    denominator++;
    const tierRow = tierMap.get(subject.tierAtWindowStart)!;
    tierRow.denominator++;
    if (subjectEngaged) {
      engaged++;
      tierRow.engaged++;
      if (subjectDeep) deepEngaged++;
      const days = activeDays.size;
      let band = edges.length;
      for (let i = 0; i < edges.length; i++) {
        if (days <= edges[i]) { band = i; break; }
      }
      bandCounts[band]++;
      if (lastEngagedAt > end - DAY_MS) dau++;
      if (lastEngagedAt > end - 7 * DAY_MS) wau++;
      if (lastEngagedAt > end - 30 * DAY_MS) mau++;
    } else if (subjectPassive) {
      passiveOnly++;
    }
    fingerprintParts.push(
      `${subject.subjectId}|${subject.tierAtWindowStart}|${subjectEngaged ? 1 : 0}|${subjectDeep ? 1 : 0}|${activeDays.size}`,
    );
  }

  const immature = observed < end;
  const engagementRate = immature || denominator === 0 ? null : engaged / denominator;
  const deepShare = engaged === 0 ? null : deepEngaged / engaged;
  const stickiness = mau === 0 ? null : dau / mau;
  const userAiActionShare = countedActions === 0 ? null : userAiActions / countedActions;

  if (config.minEngagementRate != null && engagementRate != null
    && engagementRate < config.minEngagementRate) {
    problems.push('engagement-rate-below-min');
  }
  if (config.minDeepShare != null && deepShare != null && deepShare < config.minDeepShare) {
    problems.push('deep-share-below-min');
  }
  if (report.declaredDenominator != null && report.declaredDenominator !== denominator) {
    problems.push('declared-denominator-mismatch');
  }
  if (report.declaredEngaged != null && report.declaredEngaged !== engaged) {
    problems.push('declared-engaged-mismatch');
  }
  const fingerprint = fnv1a(fingerprintParts.sort().join(';'));
  if (report.declaredFingerprint != null && report.declaredFingerprint !== fingerprint) {
    problems.push('declared-fingerprint-mismatch');
  }
  if (report.subjects.length === 0) problems.push('empty-batch');

  const bandLabels: string[] = [];
  for (let i = 0; i <= edges.length; i++) {
    if (i === 0) bandLabels.push(`<=${edges[0]}d`);
    else if (i === edges.length) bandLabels.push(`>${edges[edges.length - 1]}d`);
    else bandLabels.push(`${edges[i - 1] + 1}-${edges[i]}d`);
  }

  let state: EngagementState = 'judged';
  if (problems.length > 0) state = 'blocked';
  else if (immature) state = 'immature';
  else if (config.minDenominator != null && denominator < config.minDenominator) {
    state = 'insufficient-sample';
  }

  const passed = config.enabled && state === 'judged'
    && config.minEngagementRate != null && engagementRate != null
    && engagementRate >= config.minEngagementRate;

  return {
    reportId: report.reportId,
    state,
    passed,
    denominator,
    censored,
    excluded,
    engaged,
    deepEngaged,
    passiveOnly,
    engagementRate,
    deepShare,
    dau,
    wau,
    mau,
    stickiness,
    totalActions,
    activeActions,
    deepActions,
    passiveActions,
    userAiActionShare,
    sessions: sessionRefs.size,
    frequencyBands: bandLabels.map((label, i) => ({ label, subjects: bandCounts[i] })),
    tierSegments: MEMBERSHIP_TIERS.map((tier) => {
      const row = tierMap.get(tier)!;
      return {
        tier,
        denominator: row.denominator,
        engaged: row.engaged,
        rate: row.denominator === 0 ? null : row.engaged / row.denominator,
      };
    }),
    dayBasis: config.dayOffsetMinutes != null ? 'configured-offset' : 'utc-default',
    fingerprint,
    problems,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export interface EngagementSummary {
  reports: number;
  denominator: number;
  engaged: number;
  engagementRate: number | null;
  passed: boolean;
  problems: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export function summarizeMembershipEngagement(
  reports: MembershipEngagementReport[],
  config: EngagementConfig,
): EngagementSummary {
  const problems: string[] = [];
  let denominator = 0;
  let engaged = 0;
  const seenUsers = new Map<string, string>();
  let windowLength: number | null = null;
  for (const report of reports) {
    const verdict = judgeMembershipEngagement(report, config);
    denominator += verdict.denominator;
    engaged += verdict.engaged;
    for (const p of verdict.problems) problems.push(`${report.reportId}:${p}`);
    const length = parseTime(report.windowEnd, 'windowEnd') - parseTime(report.windowStart, 'windowStart');
    if (windowLength == null) windowLength = length;
    else if (length !== windowLength) problems.push(`incomparable-window:${report.reportId}`);
    for (const subject of report.subjects) {
      const prior = seenUsers.get(subject.userId);
      if (prior != null && prior !== report.reportId) {
        problems.push(`cross-report-duplicate-user:${subject.userId}`);
      }
      seenUsers.set(subject.userId, report.reportId);
    }
  }
  if (reports.length === 0) problems.push('empty-batch');
  return {
    reports: reports.length,
    denominator,
    engaged,
    engagementRate: denominator === 0 ? null : engaged / denominator,
    passed: config.enabled && reports.length > 0 && problems.length === 0,
    problems,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertEngagementUsable(verdict: EngagementVerdict): void {
  if (!verdict.passed) {
    throw new Error(`engagement not usable: state=${verdict.state} problems=${verdict.problems.join(',')}`);
  }
}
