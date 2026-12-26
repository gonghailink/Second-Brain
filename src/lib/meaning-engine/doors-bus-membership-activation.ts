// 意义引擎总线会员激活片 · 新功能(liudi-new-s6w117-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   新会员激活口径模型,不真收费、不真开通、不真触达用户、不碰 D1、
//   不部署。激活判定备齐≠已真激活≠已收费≠已送达,金额不出现不计算,
//   price=null。注册≠激活,登录≠激活,付费≠激活(免费档同样可激活)。
// - 与再激活/召回/流失/旅程片分工:再激活管沉睡会员回来,召回管
//   流失者触达,流失管谁走了,旅程管单个用户序列;本片管新会员首次
//   激活本身——谁有资格进分母、必备步骤齐没齐、激活窗内完成没有、
//   用了多久、没激活卡在哪一步。老会员回来不进本片分母。
// - 资格先行:样本须注册时刻+注册证据+档位+渠道;注册须落在报告窗
//   内。排除四类(测试号/机器人/窗内删号/重复账号)须证据,无证据
//   仍进分母;被排除者单列不进分母,排除后又声称激活恒挡。
// - 激活五步登记:account-verified/workspace-ready/first-door-used/
//   first-data-viewed/user-ai-linked;必备步集配置注入,未注入激活数
//   恒 null 不垫判定。每步须时刻+证据,时刻不得早于注册,必备步按
//   登记序时刻只进不退;缺步/无证据逐件点名,部分完成进漏斗不算激活。
// - 激活窗(配置注入天数):必备步全齐且完成时刻在窗内才算激活;
//   窗外完成单列 late-activation 不算本轮激活;激活窗未走完单列
//   censored 不进分母;报告窗未结束判 immature 率恒 null。激活窗
//   未配置激活数与率恒 null。声称结果与重算不符逐件点名恒挡。
// - 同意证据须齐且不晚于首个必备步;用户 AI 与用户同一权限同一
//   开关,actorUserId 须等于样本用户,不另开 AI 激活账。样本/用户/
//   幂等重复逐件点名。原文码/IP/设备号不进账,出现恒挡;声称收费
//   证据出现恒挡(price=null,本片不记钱)。
// - 分母只算有资格且激活窗走完者;最小样本与激活率下限配置注入,
//   未注入恒 null 不垫判定,不四舍五入凑过线。激活耗时中位数如实
//   报(无激活恒 null)。分渠道/分档位报激活率,和与总对平;卡点步
//   (首个未完成必备步)逐件计数。
// - 声明分母/激活数/指纹重算全等,空批恒不通过。指纹 FNV-1a
//   轻哈希,不冒充签名。批量比较须同渠道集同必备步集,不一致逐件
//   点名 incomparable;同用户跨报告重复逐件点名。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

/** 激活渠道五类登记:渠道外逐件点名。 */
export const ACTIVATION_CHANNELS = [
  'organic', 'invite', 'partner', 'campaign', 'support',
] as const;
export type ActivationChannel = (typeof ACTIVATION_CHANNELS)[number];

/** 激活五步登记:必备步集由配置注入,步外逐件点名。 */
export const ACTIVATION_STEPS = [
  'account-verified', 'workspace-ready', 'first-door-used',
  'first-data-viewed', 'user-ai-linked',
] as const;
export type ActivationStep = (typeof ACTIVATION_STEPS)[number];

/** 排除四类登记:须证据才可不进分母。 */
export const ACTIVATION_EXCLUSIONS = [
  'test-account', 'bot', 'deleted-in-window', 'duplicate-account',
] as const;
export type ActivationExclusion = (typeof ACTIVATION_EXCLUSIONS)[number];

/** 一步完成记录:时刻与证据双齐才算完成。 */
export interface ActivationStepRecord {
  step: ActivationStep;
  at?: string | null;
  evidenceRef?: string | null;
}

/** 一名激活样本:注册事实定资格,步骤定激活,声称须与重算对版。 */
export interface MembershipActivationSubject {
  subjectId: string;
  userId: string;
  actorUserId?: string | null;
  registeredAt?: string | null;
  registrationEvidenceRef?: string | null;
  tier: MembershipTier;
  channel: ActivationChannel;
  consentEvidenceRef?: string | null;
  consentAt?: string | null;
  steps: ActivationStepRecord[];
  /** 声称是否已激活;与重算不符恒挡。 */
  claimedActivated: boolean;
  exclusion?: ActivationExclusion | null;
  exclusionEvidenceRef?: string | null;
  /** 声称收费证据:本片 price=null,出现恒挡。 */
  claimedChargeEvidenceRef?: string | null;
  rawCode?: string | null;
  rawIp?: string | null;
  rawDeviceId?: string | null;
  idempotencyKey?: string | null;
}

/** 一份激活报告:报告窗与渠道集须与配置对版才可比。 */
export interface MembershipActivationReport {
  reportId: string;
  windowStartAt: string;
  windowEndAt: string;
  channels: ActivationChannel[];
  subjects: MembershipActivationSubject[];
  declaredDenominator?: number | null;
  declaredActivated?: number | null;
  declaredFingerprint?: string | null;
}

export interface ActivationConfig {
  enabled: boolean;
  channels: ActivationChannel[];
  /** 必备步集;未注入/空集激活数恒 null。 */
  requiredSteps?: ActivationStep[] | null;
  /** 激活窗天数(注册后期限);未配置激活数恒 null。 */
  activationWindowDays?: number | null;
  minDenominator?: number | null;
  /** 激活率下限(0..1);未注入恒 null 不垫判定。 */
  minActivationRate?: number | null;
}

export type ActivationState = 'judged' | 'immature' | 'insufficient-sample' | 'invalid';

export interface ActivationBreakdown {
  key: string;
  denominator: number;
  activated: number;
  rate: number | null;
}

export interface MembershipActivationVerdict {
  reportId: string;
  state: ActivationState;
  denominator: number;
  activated: number | null;
  activationRate: number | null;
  lateActivations: number;
  censored: number;
  excluded: number;
  /** 激活耗时中位数(小时);无激活恒 null。 */
  medianHoursToActivate: number | null;
  /** 每步完成人数(漏斗,分母内)。 */
  stepFunnel: Record<string, number>;
  /** 首个未完成必备步计数(卡点)。 */
  stuckAtStep: Record<string, number>;
  byChannel: ActivationBreakdown[];
  byTier: ActivationBreakdown[];
  issues: string[];
  fingerprint: string;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DAY_MS = 86_400_000;

function parseTime(v: string | null | undefined): number | null {
  if (!v) return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : null;
}

function fnv1a(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

function median(xs: number[]): number | null {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function validateConfig(cfg: ActivationConfig): void {
  if (!Array.isArray(cfg.channels) || cfg.channels.length === 0) throw new Error('channels 须非空');
  for (const c of cfg.channels) {
    if (!ACTIVATION_CHANNELS.includes(c)) throw new Error(`未知渠道 ${c}`);
  }
  if (new Set(cfg.channels).size !== cfg.channels.length) throw new Error('channels 重复');
  if (cfg.requiredSteps != null) {
    for (const s of cfg.requiredSteps) {
      if (!ACTIVATION_STEPS.includes(s)) throw new Error(`未知激活步 ${s}`);
    }
    if (new Set(cfg.requiredSteps).size !== cfg.requiredSteps.length) throw new Error('requiredSteps 重复');
  }
  if (cfg.activationWindowDays != null && !(cfg.activationWindowDays > 0)) {
    throw new Error('activationWindowDays 须为正');
  }
  if (cfg.minDenominator != null && !(cfg.minDenominator >= 1)) throw new Error('minDenominator 须 >=1');
  if (cfg.minActivationRate != null && !(cfg.minActivationRate >= 0 && cfg.minActivationRate <= 1)) {
    throw new Error('minActivationRate 须在 0..1');
  }
}

export function judgeMembershipActivation(
  report: MembershipActivationReport,
  nowIso: string,
  cfg: ActivationConfig,
): MembershipActivationVerdict {
  validateConfig(cfg);
  const now = parseTime(nowIso);
  const wStart = parseTime(report.windowStartAt);
  const wEnd = parseTime(report.windowEndAt);
  if (now == null || wStart == null || wEnd == null || wEnd <= wStart) {
    throw new Error('报告窗/now 时刻不合法');
  }
  if (!report.reportId) throw new Error('reportId 必填');
  if (!Array.isArray(report.subjects)) throw new Error('subjects 须为数组');

  const issues: string[] = [];
  const required = cfg.requiredSteps ?? null;
  const windowDays = cfg.activationWindowDays ?? null;
  const configured = required != null && required.length > 0 && windowDays != null;

  const reportChannels = [...report.channels].sort().join(',');
  const cfgChannels = [...cfg.channels].sort().join(',');
  if (reportChannels !== cfgChannels) issues.push(`report:${report.reportId}:channels-mismatch`);

  const seenSubject = new Set<string>();
  const seenUser = new Set<string>();
  const seenIdem = new Set<string>();

  let denominator = 0;
  let activatedCount = 0;
  let lateActivations = 0;
  let censored = 0;
  let excluded = 0;
  const hours: number[] = [];
  const stepFunnel: Record<string, number> = {};
  const stuckAtStep: Record<string, number> = {};
  for (const s of ACTIVATION_STEPS) stepFunnel[s] = 0;
  const chanMap = new Map<string, { d: number; a: number }>();
  const tierMap = new Map<string, { d: number; a: number }>();
  const bump = (m: Map<string, { d: number; a: number }>, k: string, act: boolean) => {
    const e = m.get(k) ?? { d: 0, a: 0 };
    e.d += 1;
    if (act) e.a += 1;
    m.set(k, e);
  };

  for (const sub of report.subjects) {
    const tag = `subject:${sub.subjectId || '?'}`;
    if (!sub.subjectId || !sub.userId) { issues.push(`${tag}:missing-id`); continue; }
    if (seenSubject.has(sub.subjectId)) issues.push(`${tag}:duplicate-subject`);
    seenSubject.add(sub.subjectId);
    if (seenUser.has(sub.userId)) issues.push(`${tag}:duplicate-user`);
    seenUser.add(sub.userId);
    if (sub.idempotencyKey) {
      if (seenIdem.has(sub.idempotencyKey)) issues.push(`${tag}:duplicate-idempotency`);
      seenIdem.add(sub.idempotencyKey);
    }
    if (sub.actorUserId != null && sub.actorUserId !== sub.userId) issues.push(`${tag}:actor-mismatch`);
    if (sub.rawCode || sub.rawIp || sub.rawDeviceId) issues.push(`${tag}:raw-identifier`);
    if (sub.claimedChargeEvidenceRef) issues.push(`${tag}:charge-claimed-price-null`);
    if (!MEMBERSHIP_TIERS.includes(sub.tier)) issues.push(`${tag}:unknown-tier`);
    if (!ACTIVATION_CHANNELS.includes(sub.channel)) issues.push(`${tag}:unknown-channel`);
    else if (!cfg.channels.includes(sub.channel)) issues.push(`${tag}:channel-not-registered`);

    const regAt = parseTime(sub.registeredAt);
    if (regAt == null || !sub.registrationEvidenceRef) {
      issues.push(`${tag}:registration-incomplete`);
      continue;
    }
    if (regAt < wStart || regAt >= wEnd) {
      issues.push(`${tag}:registered-outside-window`);
      continue;
    }

    if (sub.exclusion) {
      if (!ACTIVATION_EXCLUSIONS.includes(sub.exclusion)) issues.push(`${tag}:unknown-exclusion`);
      else if (!sub.exclusionEvidenceRef) issues.push(`${tag}:exclusion-without-evidence`);
      else {
        excluded += 1;
        if (sub.claimedActivated) issues.push(`${tag}:excluded-but-claimed-activated`);
        continue;
      }
    }

    // 步骤逐件核:登记外/重复/无证据/早于注册/序倒退
    const stepAt = new Map<ActivationStep, number>();
    let lastOrderAt = -Infinity;
    const ordered = [...(sub.steps ?? [])].sort(
      (a, b) => ACTIVATION_STEPS.indexOf(a.step) - ACTIVATION_STEPS.indexOf(b.step),
    );
    for (const rec of ordered) {
      if (!ACTIVATION_STEPS.includes(rec.step)) { issues.push(`${tag}:unknown-step:${String(rec.step)}`); continue; }
      if (stepAt.has(rec.step)) { issues.push(`${tag}:duplicate-step:${rec.step}`); continue; }
      const at = parseTime(rec.at);
      if (at == null || !rec.evidenceRef) { issues.push(`${tag}:step-incomplete:${rec.step}`); continue; }
      if (at < regAt) issues.push(`${tag}:step-before-registration:${rec.step}`);
      if (at < lastOrderAt) issues.push(`${tag}:step-out-of-order:${rec.step}`);
      lastOrderAt = Math.max(lastOrderAt, at);
      stepAt.set(rec.step, at);
    }

    const consentAt = parseTime(sub.consentAt);
    if (!sub.consentEvidenceRef || consentAt == null) issues.push(`${tag}:consent-incomplete`);
    else {
      const firstStepAt = stepAt.size ? Math.min(...stepAt.values()) : null;
      if (firstStepAt != null && consentAt > firstStepAt) issues.push(`${tag}:consent-after-first-step`);
    }

    if (!configured) {
      denominator += 1;
      bump(chanMap, sub.channel, false);
      bump(tierMap, sub.tier, false);
      continue;
    }

    const deadline = regAt + (windowDays as number) * DAY_MS;
    if (deadline > Math.min(wEnd, now)) {
      censored += 1;
      if (sub.claimedActivated) issues.push(`${tag}:censored-but-claimed-activated`);
      continue;
    }

    denominator += 1;
    for (const s of ACTIVATION_STEPS) if (stepAt.has(s)) stepFunnel[s] += 1;

    const missing = (required as ActivationStep[]).filter((s) => !stepAt.has(s));
    let isActivated = false;
    if (missing.length === 0) {
      const doneAt = Math.max(...(required as ActivationStep[]).map((s) => stepAt.get(s) as number));
      if (doneAt <= deadline) {
        isActivated = true;
        activatedCount += 1;
        hours.push((doneAt - regAt) / 3_600_000);
      } else {
        lateActivations += 1;
      }
    } else {
      const stuck = (required as ActivationStep[]).find((s) => !stepAt.has(s)) as string;
      stuckAtStep[stuck] = (stuckAtStep[stuck] ?? 0) + 1;
    }
    if (sub.claimedActivated !== isActivated) issues.push(`${tag}:claimed-mismatch`);
    bump(chanMap, sub.channel, isActivated);
    bump(tierMap, sub.tier, isActivated);
  }

  const immature = wEnd > now;
  const activated = configured ? activatedCount : null;
  const activationRate = configured && !immature && denominator > 0
    ? activatedCount / denominator
    : null;

  const fingerprint = fnv1a(
    [report.reportId, denominator, activated ?? 'null', lateActivations, censored, excluded].join('|'),
  );
  if (report.declaredDenominator != null && report.declaredDenominator !== denominator) {
    issues.push(`report:${report.reportId}:declared-denominator-mismatch`);
  }
  if (report.declaredActivated != null && report.declaredActivated !== activated) {
    issues.push(`report:${report.reportId}:declared-activated-mismatch`);
  }
  if (report.declaredFingerprint != null && report.declaredFingerprint !== fingerprint) {
    issues.push(`report:${report.reportId}:declared-fingerprint-mismatch`);
  }
  if (report.subjects.length === 0) issues.push(`report:${report.reportId}:empty-batch`);

  let state: ActivationState;
  if (issues.length > 0) state = 'invalid';
  else if (immature) state = 'immature';
  else if (cfg.minDenominator != null && denominator < cfg.minDenominator) state = 'insufficient-sample';
  else if (denominator === 0) state = 'insufficient-sample';
  else state = 'judged';

  const breakdown = (m: Map<string, { d: number; a: number }>): ActivationBreakdown[] =>
    [...m.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, v]) => ({
      key,
      denominator: v.d,
      activated: v.a,
      rate: configured && !immature && v.d > 0 ? v.a / v.d : null,
    }));

  const passed = cfg.enabled
    && state === 'judged'
    && activationRate != null
    && cfg.minActivationRate != null
    && activationRate >= cfg.minActivationRate;

  return {
    reportId: report.reportId,
    state,
    denominator,
    activated,
    activationRate,
    lateActivations,
    censored,
    excluded,
    medianHoursToActivate: configured ? median(hours) : null,
    stepFunnel,
    stuckAtStep,
    byChannel: breakdown(chanMap),
    byTier: breakdown(tierMap),
    issues,
    fingerprint,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertActivationUsable(v: MembershipActivationVerdict): void {
  if (!v.passed) throw new Error(`激活判定未通过:${v.reportId}:${v.state}:${v.issues.join(';')}`);
}

export interface ActivationSummary {
  reports: number;
  denominator: number;
  activated: number | null;
  activationRate: number | null;
  incomparable: string[];
  duplicateUsers: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export function summarizeMembershipActivation(
  reports: MembershipActivationReport[],
  nowIso: string,
  cfg: ActivationConfig,
): ActivationSummary {
  validateConfig(cfg);
  const incomparable: string[] = [];
  const duplicateUsers: string[] = [];
  const seenUsers = new Map<string, string>();
  let denominator = 0;
  let activatedSum = 0;
  let anyNull = false;
  let allPassed = reports.length > 0;

  for (const r of reports) {
    const chanKey = [...r.channels].sort().join(',');
    if (chanKey !== [...cfg.channels].sort().join(',')) incomparable.push(r.reportId);
    for (const s of r.subjects) {
      const prev = seenUsers.get(s.userId);
      if (prev && prev !== r.reportId) duplicateUsers.push(`${s.userId}:${prev}->${r.reportId}`);
      seenUsers.set(s.userId, r.reportId);
    }
    const v = judgeMembershipActivation(r, nowIso, cfg);
    denominator += v.denominator;
    if (v.activated == null) anyNull = true;
    else activatedSum += v.activated;
    if (!v.passed) allPassed = false;
  }

  const activated = anyNull ? null : activatedSum;
  return {
    reports: reports.length,
    denominator,
    activated,
    activationRate: activated != null && denominator > 0 ? activated / denominator : null,
    incomparable,
    duplicateUsers,
    passed: cfg.enabled && allPassed && incomparable.length === 0 && duplicateUsers.length === 0,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
