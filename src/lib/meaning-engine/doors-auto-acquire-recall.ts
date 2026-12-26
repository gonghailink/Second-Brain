// 意义引擎自动化召回口径 · 真接线新功能片 (liudi-new-s5w202-1225, 2026-12-25)
//
// 管"已经放行到下游的数据事后发现有毒/错/侵权,怎样召回干净":
// 与隔离片(拦在门外)、隔离放行片(查清才放回)分工——本片管
// 已经出去的东西:声明召回→分级批准→逐段通知→逐段撤回→
// 独立验无→复现即失败,绝不拿"发了通知"冒充"已经撤干净"。
// - 声明先行:首件须 declare 登记来源引用+发现人+理由六类+
//   严重度四档+坏载荷摘要+已到达的下游段。下游四段写死
//   lake→catalog→send-judge→user(线是总线接会员系统给用户
//   使用的),到达段须为连续前缀——数据不可能跳过入湖直达
//   用户面,跳段声明逐件点名 broken。重复 declare 点名,
//   不许一物两案;法律保留对象召回照办但撤回须批准引用。
// - 批准分级:high/critical 须批准且含指挥官,批准人不得是
//   声明人;low/medium 可免批但批准了就须对版。没批先撤
//   (high/critical)逐件点名 unauthorized。
// - 逐段通知+撤回:到达的每一段都须 notify(证据引用)再
//   retract(证据引用),顺序不许倒——没通知就撤、撤了没
//   通知都点名;段外通知/撤回(没到达的段)点名不双计;
//   同段重复通知/撤回点名。撤回人不得是声明人(自报自撤
//   不采信)。用户段撤回须会员开关引用——经会员系统接总线
//   接口关开关才算真撤,没开关引用用户段撤回不成立。
// - 独立验无:verify 人不得是声明人/任一撤回人,须证据+
//   核验清单全过+明标 observedAbsent=true;实查仍在场
//   (observedAbsent=false)判 reappeared 优先,召回失败
//   须重新走一轮;验无次数下限可配,未注入不下 complete。
// - 摘要不变:全程坏载荷摘要恒等声明摘要,任一事件摘要
//   变更判 compromised 优先一切——召回途中换了对象等于
//   没召回。复现信号(reappearanceSignal)同样判
//   reappeared,旧撤回不算数。
// - 时限有账:按严重度召回时限可配注入,未注入判
//   incomplete 不垫数;声明到全段撤回超时逐件点名
//   overdue。没撤完判 in-progress、撤完没验无判
//   retracted-unverified,passed 恒 false;只有批准/通知/
//   撤回/验无全对版且未超时才 complete。覆盖分母未注入
//   恒 null 不垫;声明件数/指纹重算对版;凭证字段直接抛,
//   只记引用不记值。批量同资产双案逐件点名,不双计。
// - 判定分开:篡改 compromised > 复现 reappeared > 越权
//   unauthorized > 断链 broken-chain > 件数不足
//   insufficient-data > 超时 overdue > 太旧 stale >
//   缺件/时限未注入 incomplete > 召回中 in-progress >
//   已撤未验 retracted-unverified > 干净召回 complete。
//   门槛全可配,坏配置抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常
//   但 recallAllowed 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读召回账不真跑、不真撤、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进召回账。

export type AutoAcquireRecallEventKind =
  | 'declare' | 'approve' | 'notify' | 'retract' | 'verify';

export const AUTO_ACQUIRE_RECALL_KINDS: readonly AutoAcquireRecallEventKind[] = [
  'declare', 'approve', 'notify', 'retract', 'verify',
];

export type AutoAcquireRecallReason =
  | 'poison-payload' | 'schema-drift' | 'license-violation'
  | 'checksum-mismatch' | 'injection-suspect' | 'official-mismatch';

export type AutoAcquireRecallSeverity = 'low' | 'medium' | 'high' | 'critical';

/** 下游四段顺序写死:入湖→目录卡→送判→用户面,到达段须为连续前缀。 */
export type AutoAcquireRecallScope = 'lake' | 'catalog' | 'send-judge' | 'user';

export const AUTO_ACQUIRE_RECALL_SCOPES: readonly AutoAcquireRecallScope[] = [
  'lake', 'catalog', 'send-judge', 'user',
];

const REASONS: AutoAcquireRecallReason[] = [
  'poison-payload', 'schema-drift', 'license-violation',
  'checksum-mismatch', 'injection-suspect', 'official-mismatch',
];
const SEVERITIES: AutoAcquireRecallSeverity[] = ['low', 'medium', 'high', 'critical'];

export interface AutoAcquireRecallEvent {
  seq: number;
  eventId: string;
  assetId: string;
  kind: AutoAcquireRecallEventKind;
  actorId: string;
  actorRole?: 'operator' | 'verifier' | 'commander' | null;
  occurredAt: string;
  /** 坏载荷摘要 64 位十六进制;全程恒不变。 */
  digest: string;
  evidenceRef?: string | null;
  /** declare 必填:来源引用/理由/严重度/已到达段。 */
  sourceRef?: string | null;
  reason?: AutoAcquireRecallReason | null;
  severity?: AutoAcquireRecallSeverity | null;
  legalHold?: boolean | null;
  reachedScopes?: readonly AutoAcquireRecallScope[] | null;
  /** notify/retract 必填:所在段。 */
  scope?: AutoAcquireRecallScope | null;
  /** retract user 段必填:会员开关引用;legalHold 撤回必填批准引用。 */
  membershipSwitchRef?: string | null;
  approvalRef?: string | null;
  /** verify 核验清单:须非空且全过;observedAbsent 须明标。 */
  checklistPassed?: number | null;
  checklistTotal?: number | null;
  observedAbsent?: boolean | null;
  /** 任一事件复现信号;true 即判 reappeared。 */
  reappearanceSignal?: boolean | null;
}

export interface AutoAcquireRecallCase {
  caseId: string;
  assetId: string;
  declarerId: string;
  events: readonly AutoAcquireRecallEvent[];
  declaredEventCount?: number | null;
  declaredFingerprint?: string | null;
}

export interface AutoAcquireRecallConfig {
  enabled?: boolean;
  /** 干净召回最少独立验无次数;未注入不下 complete。 */
  minVerifications?: number;
  /** 按严重度召回时限小时(声明→全段撤回);该档未注入判 incomplete。 */
  deadlineHoursBySeverity?: Partial<Record<AutoAcquireRecallSeverity, number>>;
  /** 末件太旧判 stale 的天数。 */
  maxAgeDays?: number;
  /** 覆盖分母(应在册召回案数);未注入覆盖率恒 null。 */
  coverageDenominator?: number;
}

export type AutoAcquireRecallVerdict =
  | 'compromised' | 'reappeared' | 'unauthorized' | 'broken-chain'
  | 'insufficient-data' | 'overdue' | 'stale' | 'incomplete'
  | 'in-progress' | 'retracted-unverified' | 'complete';

export interface AutoAcquireRecallAssessment {
  caseId: string;
  assetId: string;
  verdict: AutoAcquireRecallVerdict;
  passed: boolean;
  recallAllowed: boolean;
  reachedScopes: AutoAcquireRecallScope[];
  notifiedScopes: AutoAcquireRecallScope[];
  retractedScopes: AutoAcquireRecallScope[];
  missingNotifyScopes: AutoAcquireRecallScope[];
  missingRetractScopes: AutoAcquireRecallScope[];
  verificationCount: number;
  elapsedHours: number | null;
  problems: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireRecallSummary {
  total: number;
  complete: number;
  inProgress: number;
  failed: number;
  coverage: number | null;
  passed: boolean;
  duplicateAssets: string[];
  assessments: AutoAcquireRecallAssessment[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/;
const CREDENTIAL_KEYS = ['credential', 'password', 'secret', 'token', 'apiKey', 'privateKey'];

function assertNoCredentials(obj: unknown, path: string): void {
  if (!obj || typeof obj !== 'object') return;
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (CREDENTIAL_KEYS.some((c) => k.toLowerCase().includes(c.toLowerCase()))) {
      throw new Error(`凭证字段禁止入召回账: ${path}.${k}`);
    }
    if (v && typeof v === 'object') assertNoCredentials(v, `${path}.${k}`);
  }
}

function parseTime(s: string, label: string): number {
  const t = Date.parse(s);
  if (!Number.isFinite(t)) throw new Error(`${label} 时刻坏: ${s}`);
  return t;
}

function fingerprint(c: AutoAcquireRecallCase): string {
  const s = c.events.map((e) => `${e.seq}:${e.eventId}:${e.kind}:${e.actorId}:${e.digest}`).join('|');
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

function isPrefix(scopes: readonly AutoAcquireRecallScope[]): boolean {
  if (scopes.length === 0) return false;
  return scopes.every((s, i) => AUTO_ACQUIRE_RECALL_SCOPES[i] === s);
}

export function assessAutoAcquireRecall(
  c: AutoAcquireRecallCase,
  config: AutoAcquireRecallConfig = {},
  now: Date = new Date(),
): AutoAcquireRecallAssessment {
  assertNoCredentials(c, 'case');
  if (config.minVerifications !== undefined && (!Number.isInteger(config.minVerifications) || config.minVerifications < 0)) {
    throw new Error('minVerifications 坏配置');
  }
  if (config.maxAgeDays !== undefined && !(config.maxAgeDays > 0)) throw new Error('maxAgeDays 坏配置');
  if (config.coverageDenominator !== undefined && !(config.coverageDenominator > 0)) {
    throw new Error('coverageDenominator 坏配置');
  }
  for (const [k, v] of Object.entries(config.deadlineHoursBySeverity ?? {})) {
    if (!SEVERITIES.includes(k as AutoAcquireRecallSeverity) || !(typeof v === 'number' && v > 0)) {
      throw new Error(`deadlineHoursBySeverity 坏配置: ${k}`);
    }
  }

  const problems: string[] = [];
  const compromised: string[] = [];
  const reappeared: string[] = [];
  const unauthorized: string[] = [];
  const broken: string[] = [];
  const incomplete: string[] = [];

  const events = [...c.events].sort((a, b) => a.seq - b.seq);
  const seenSeq = new Set<number>();
  const seenId = new Set<string>();
  for (const e of events) {
    if (seenSeq.has(e.seq)) throw new Error(`重复 seq: ${e.seq}`);
    if (seenId.has(e.eventId)) throw new Error(`重复 eventId: ${e.eventId}`);
    seenSeq.add(e.seq); seenId.add(e.eventId);
    if (e.assetId !== c.assetId) throw new Error(`异资产事件混入: ${e.eventId}`);
    if (!AUTO_ACQUIRE_RECALL_KINDS.includes(e.kind)) throw new Error(`未知事件类: ${e.kind}`);
    if (!DIGEST_RE.test(e.digest)) throw new Error(`摘要形坏: ${e.eventId}`);
    if (parseTime(e.occurredAt, e.eventId) > now.getTime()) throw new Error(`未来时刻: ${e.eventId}`);
  }
  if (c.declaredEventCount != null && c.declaredEventCount !== events.length) {
    problems.push(`声明件数不对版: declared=${c.declaredEventCount} actual=${events.length}`);
    incomplete.push('declared-count-mismatch');
  }
  if (c.declaredFingerprint != null && c.declaredFingerprint !== fingerprint(c)) {
    compromised.push('声明指纹不对版,账被改过');
  }

  const declares = events.filter((e) => e.kind === 'declare');
  const declare = declares[0];
  let reached: AutoAcquireRecallScope[] = [];
  let severity: AutoAcquireRecallSeverity | null = null;
  let legalHold = false;
  if (!declare) {
    incomplete.push('无 declare 声明,召回无从谈起');
  } else {
    if (events[0] !== declare) broken.push('declare 不是首件');
    if (declares.length > 1) broken.push(`重复 declare ${declares.length} 件,一物两案`);
    if (declare.actorId !== c.declarerId) unauthorized.push('declare 人与案声明人不符');
    if (!declare.sourceRef) incomplete.push('declare 缺来源引用');
    if (!declare.reason || !REASONS.includes(declare.reason)) incomplete.push('declare 理由缺失/未知');
    if (!declare.severity || !SEVERITIES.includes(declare.severity)) incomplete.push('declare 严重度缺失/未知');
    else severity = declare.severity;
    legalHold = declare.legalHold === true;
    const rs = declare.reachedScopes ?? [];
    if (!isPrefix(rs)) broken.push(`到达段不是连续前缀: ${rs.join(',') || '(空)'}`);
    else reached = [...rs];
  }
  const baseDigest = declare?.digest;
  for (const e of events) {
    if (baseDigest && e.digest !== baseDigest) compromised.push(`${e.eventId} 摘要变更,召回途中换对象`);
    if (e.reappearanceSignal === true) reappeared.push(`${e.eventId} 复现信号,坏数据又出现`);
  }

  const needApproval = severity === 'high' || severity === 'critical';
  const approves = events.filter((e) => e.kind === 'approve');
  let approved = false;
  for (const a of approves) {
    if (a.actorId === c.declarerId) unauthorized.push(`${a.eventId} 声明人自批`);
    else if (severity === 'critical' && a.actorRole !== 'commander') {
      unauthorized.push(`${a.eventId} critical 批准须指挥官`);
    } else if (severity === 'high' && a.actorRole !== 'commander') {
      unauthorized.push(`${a.eventId} high 批准须指挥官`);
    } else approved = true;
    if (!a.evidenceRef) incomplete.push(`${a.eventId} 批准缺证据引用`);
  }
  if (needApproval && !approved) incomplete.push(`${severity} 召回缺指挥官批准`);

  const notified = new Map<AutoAcquireRecallScope, AutoAcquireRecallEvent>();
  const retracted = new Map<AutoAcquireRecallScope, AutoAcquireRecallEvent>();
  for (const e of events) {
    if (e.kind !== 'notify' && e.kind !== 'retract') continue;
    if (!e.scope || !AUTO_ACQUIRE_RECALL_SCOPES.includes(e.scope)) {
      broken.push(`${e.eventId} ${e.kind} 缺段/段未知`); continue;
    }
    if (!reached.includes(e.scope)) {
      broken.push(`${e.eventId} ${e.kind} 段外操作 ${e.scope},数据没到过那段`); continue;
    }
    if (!e.evidenceRef) incomplete.push(`${e.eventId} ${e.kind} 缺证据引用`);
    if (e.kind === 'notify') {
      if (notified.has(e.scope)) broken.push(`${e.scope} 重复通知`);
      else notified.set(e.scope, e);
    } else {
      if (retracted.has(e.scope)) broken.push(`${e.scope} 重复撤回`);
      else retracted.set(e.scope, e);
      if (e.actorId === c.declarerId) unauthorized.push(`${e.eventId} 声明人自撤不采信`);
      if (needApproval && !approved) unauthorized.push(`${e.eventId} 未批先撤`);
      if (e.scope === 'user' && !e.membershipSwitchRef) {
        incomplete.push(`${e.eventId} 用户段撤回缺会员开关引用,没关开关不算真撤`);
      }
      if (legalHold && !e.approvalRef) incomplete.push(`${e.eventId} 法律保留撤回缺批准引用`);
      const n = notified.get(e.scope);
      if (!n) broken.push(`${e.scope} 没通知就撤回`);
      else if (parseTime(e.occurredAt, e.eventId) < parseTime(n.occurredAt, n.eventId)) {
        broken.push(`${e.scope} 撤回早于通知`);
      }
    }
  }

  const retractors = new Set([...retracted.values()].map((e) => e.actorId));
  let verificationCount = 0;
  for (const v of events.filter((e) => e.kind === 'verify')) {
    if (v.actorId === c.declarerId || retractors.has(v.actorId)) {
      unauthorized.push(`${v.eventId} 验无人不独立`); continue;
    }
    if (!v.evidenceRef) { incomplete.push(`${v.eventId} 验无缺证据引用`); continue; }
    if (v.checklistTotal == null || v.checklistPassed == null || v.checklistTotal <= 0
      || v.checklistPassed !== v.checklistTotal) {
      incomplete.push(`${v.eventId} 核验清单未全过`); continue;
    }
    if (v.observedAbsent === false) { reappeared.push(`${v.eventId} 实查仍在场,召回失败`); continue; }
    if (v.observedAbsent !== true) { incomplete.push(`${v.eventId} 未明标 observedAbsent`); continue; }
    verificationCount++;
  }

  const missingNotify = reached.filter((s) => !notified.has(s));
  const missingRetract = reached.filter((s) => !retracted.has(s));
  const allRetracted = reached.length > 0 && missingRetract.length === 0;

  let elapsedHours: number | null = null;
  let overdue = false;
  if (declare && allRetracted) {
    const lastRetract = Math.max(...[...retracted.values()].map((e) => parseTime(e.occurredAt, e.eventId)));
    elapsedHours = (lastRetract - parseTime(declare.occurredAt, declare.eventId)) / 3_600_000;
    const deadline = severity ? config.deadlineHoursBySeverity?.[severity] : undefined;
    if (deadline === undefined) incomplete.push(`${severity ?? '未知'} 档召回时限未注入,不垫判定`);
    else if (elapsedHours > deadline) overdue = true;
  } else if (declare && severity && config.deadlineHoursBySeverity?.[severity] === undefined) {
    incomplete.push(`${severity} 档召回时限未注入,不垫判定`);
  }

  const lastAt = events.length ? Math.max(...events.map((e) => parseTime(e.occurredAt, e.eventId))) : null;
  const stale = lastAt !== null && config.maxAgeDays !== undefined
    && now.getTime() - lastAt > config.maxAgeDays * 86_400_000;
  const insufficient = events.length < 2 || !declare;
  if (config.minVerifications === undefined && allRetracted) {
    incomplete.push('验无次数下限未注入,不下 complete');
  } else if (config.minVerifications !== undefined && allRetracted
    && verificationCount < config.minVerifications) {
    incomplete.push(`验无 ${verificationCount} 次不足下限 ${config.minVerifications}`);
  }

  problems.push(...compromised, ...reappeared, ...unauthorized, ...broken, ...incomplete);
  if (overdue) problems.push(`召回超时: ${elapsedHours?.toFixed(2)}h`);
  if (stale) problems.push('末件太旧 stale');

  let verdict: AutoAcquireRecallVerdict;
  if (compromised.length) verdict = 'compromised';
  else if (reappeared.length) verdict = 'reappeared';
  else if (unauthorized.length) verdict = 'unauthorized';
  else if (broken.length) verdict = 'broken-chain';
  else if (insufficient) verdict = 'insufficient-data';
  else if (overdue) verdict = 'overdue';
  else if (stale) verdict = 'stale';
  else if (incomplete.length) verdict = 'incomplete';
  else if (!allRetracted) verdict = 'in-progress';
  else if (verificationCount === 0) verdict = 'retracted-unverified';
  else verdict = 'complete';

  const enabled = config.enabled === true;
  return {
    caseId: c.caseId,
    assetId: c.assetId,
    verdict,
    passed: enabled && verdict === 'complete',
    recallAllowed: enabled && verdict === 'complete',
    reachedScopes: reached,
    notifiedScopes: [...notified.keys()],
    retractedScopes: [...retracted.keys()],
    missingNotifyScopes: missingNotify,
    missingRetractScopes: missingRetract,
    verificationCount,
    elapsedHours,
    problems,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function summarizeAutoAcquireRecall(
  cases: readonly AutoAcquireRecallCase[],
  config: AutoAcquireRecallConfig = {},
  now: Date = new Date(),
): AutoAcquireRecallSummary {
  const assessments = cases.map((c) => assessAutoAcquireRecall(c, config, now));
  const byAsset = new Map<string, number>();
  for (const c of cases) byAsset.set(c.assetId, (byAsset.get(c.assetId) ?? 0) + 1);
  const duplicateAssets = [...byAsset.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const complete = assessments.filter((a) => a.verdict === 'complete').length;
  const inProgress = assessments.filter(
    (a) => a.verdict === 'in-progress' || a.verdict === 'retracted-unverified',
  ).length;
  return {
    total: cases.length,
    complete,
    inProgress,
    failed: cases.length - complete - inProgress,
    coverage: config.coverageDenominator ? cases.length / config.coverageDenominator : null,
    passed: config.enabled === true && cases.length > 0
      && complete === cases.length && duplicateAssets.length === 0,
    duplicateAssets,
    assessments,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertAutoAcquireRecallComplete(
  c: AutoAcquireRecallCase,
  config: AutoAcquireRecallConfig = {},
  now: Date = new Date(),
): AutoAcquireRecallAssessment {
  const a = assessAutoAcquireRecall(c, config, now);
  if (!a.passed) throw new Error(`召回未干净完成: ${a.verdict} ${a.problems.join('; ')}`);
  return a;
}
