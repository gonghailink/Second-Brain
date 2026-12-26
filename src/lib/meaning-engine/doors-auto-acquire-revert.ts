// 意义引擎自动化撤销口径 · 真接线新功能片 (liudi-new-s5w204-1225, 2026-12-25)
//
// 管"一次已经生效的自动化变更(登记/配置/开关/目录卡)事后要撤销,
// 怎样才算真撤回原状":与回滚片(整条管线退回基线)、召回片
// (已出去的坏数据逐段撤干净)分工——本片管单次变更的撤销:
// 变更登记(改前/改后摘要)→撤销申请→分级批准→执行撤销→
// 独立核验状态等于改前→观察期无复发,绝不拿"点了撤销"
// 冒充"已经恢复原状"。
// - 变更先行:首件须 change 登记变更人+目标引用+改前摘要+
//   改后摘要+可逆标记。改前=改后是空转变更直接抛;不可逆
//   变更(reversible=false)撤销恒禁,只能走召回/回滚另案;
//   法律保留对象撤销恒禁。重复 change 点名,一物两案。
// - 申请有据:request 须理由六类+严重度四档+证据引用,申请
//   人不得是原变更人(自改自撤不采信);撤销窗口按严重度可配
//   注入,超窗申请判 expired-window,未注入不垫判定。
// - 依赖先行:变更若被下游变更依赖(dependents 登记),须先有
//   依赖撤销证据引用齐全才许执行,缺一逐件点名——先撤地基
//   再撤上层会把账撤乱。
// - 批准分级:high 须指挥官批、critical 须双批含指挥官,
//   批准人不得是申请人/原变更人;low/medium 可免批但批准了
//   就须对版。没批先撤(high/critical)逐件点名 unauthorized。
// - 执行恢复:execute 须证据引用,执行人不得是申请人;涉及
//   用户面(userFacing=true)须会员开关引用——经会员系统接
//   总线接口恢复开关才算真撤,没开关引用执行不成立。执行后
//   状态摘要必须等于改前摘要,不等判 not-restored——撤了但
//   没恢复原状不算撤销成功。重复执行点名不双计。
// - 独立核验:verify 人不得是申请人/执行人/原变更人,须证据+
//   核验清单全过+实查状态摘要等于改前;实查不等于改前或
//   复发信号(reappearanceSignal)判 reappeared 优先,撤销
//   失败须重新走一轮。核验次数下限可配,未注入不下 complete。
// - 摘要有账:change 改后摘要全程作锚,request/approve 事件
//   摘要变更判 compromised 优先一切——撤销途中换了对象等于
//   没撤销。时限按严重度可配注入,未注入判 incomplete 不垫
//   数;申请到执行超时逐件点名 overdue。没执行判 requested、
//   执行没核验判 reverted-unverified,passed 恒 false;只有
//   申请/批准/依赖/执行恢复/核验全对版且未超时才 complete。
//   覆盖分母未注入恒 null 不垫;声明件数/指纹重算对版;凭证
//   字段直接抛,只记引用不记值。批量同资产双案逐件点名。
// - 判定分开:篡改 compromised > 复现 reappeared > 越权
//   unauthorized > 未恢复 not-restored > 断链 broken-chain >
//   件数不足 insufficient-data > 超窗 expired-window > 超时
//   overdue > 太旧 stale > 缺件/门未注入 incomplete > 已申请
//   requested > 已撤未验 reverted-unverified > 干净撤销
//   complete。门槛全可配,坏配置抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常
//   但 revertAllowed 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读撤销账不真跑、不真撤、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进撤销账。

export type AutoAcquireRevertEventKind =
  | 'change' | 'request' | 'approve' | 'execute' | 'verify';

export const AUTO_ACQUIRE_REVERT_KINDS: readonly AutoAcquireRevertEventKind[] = [
  'change', 'request', 'approve', 'execute', 'verify',
];

export type AutoAcquireRevertReason =
  | 'wrong-value' | 'wrong-target' | 'premature' | 'license-risk'
  | 'side-effect' | 'superseded';

export type AutoAcquireRevertSeverity = 'low' | 'medium' | 'high' | 'critical';

const REASONS: AutoAcquireRevertReason[] = [
  'wrong-value', 'wrong-target', 'premature', 'license-risk',
  'side-effect', 'superseded',
];
const SEVERITIES: AutoAcquireRevertSeverity[] = ['low', 'medium', 'high', 'critical'];

export interface AutoAcquireRevertEvent {
  seq: number;
  eventId: string;
  assetId: string;
  kind: AutoAcquireRevertEventKind;
  actorId: string;
  actorRole?: 'operator' | 'verifier' | 'commander' | null;
  occurredAt: string;
  /** 事件锚摘要 64 位十六进制;change 为改后摘要,execute/verify 为实查状态摘要。 */
  digest: string;
  evidenceRef?: string | null;
  /** change 必填:目标引用/改前摘要/可逆标记。 */
  targetRef?: string | null;
  beforeDigest?: string | null;
  reversible?: boolean | null;
  legalHold?: boolean | null;
  userFacing?: boolean | null;
  /** change 可选:依赖本变更的下游变更引用,撤销前须逐件有撤销证据。 */
  dependents?: readonly string[] | null;
  /** request 必填:理由/严重度;依赖撤销证据引用逐件对 dependents。 */
  reason?: AutoAcquireRevertReason | null;
  severity?: AutoAcquireRevertSeverity | null;
  dependentRevertRefs?: readonly string[] | null;
  /** execute userFacing 必填:会员开关引用。 */
  membershipSwitchRef?: string | null;
  /** verify 核验清单:须非空且全过。 */
  checklistPassed?: number | null;
  checklistTotal?: number | null;
  /** 任一事件复发信号;true 即判 reappeared。 */
  reappearanceSignal?: boolean | null;
}

export interface AutoAcquireRevertCase {
  caseId: string;
  assetId: string;
  changerId: string;
  events: readonly AutoAcquireRevertEvent[];
  declaredEventCount?: number | null;
  declaredFingerprint?: string | null;
}

export interface AutoAcquireRevertConfig {
  enabled?: boolean;
  /** 干净撤销最少独立核验次数;未注入不下 complete。 */
  minVerifications?: number;
  /** 按严重度撤销窗口小时(变更→申请);该档未注入不垫判定。 */
  windowHoursBySeverity?: Partial<Record<AutoAcquireRevertSeverity, number>>;
  /** 按严重度撤销时限小时(申请→执行);该档未注入判 incomplete。 */
  deadlineHoursBySeverity?: Partial<Record<AutoAcquireRevertSeverity, number>>;
  /** 末件太旧判 stale 的天数。 */
  maxAgeDays?: number;
  /** 覆盖分母(应在册撤销案数);未注入覆盖率恒 null。 */
  coverageDenominator?: number;
}

export type AutoAcquireRevertVerdict =
  | 'compromised' | 'reappeared' | 'unauthorized' | 'not-restored'
  | 'broken-chain' | 'insufficient-data' | 'expired-window' | 'overdue'
  | 'stale' | 'incomplete' | 'requested' | 'reverted-unverified' | 'complete';

export interface AutoAcquireRevertAssessment {
  caseId: string;
  assetId: string;
  verdict: AutoAcquireRevertVerdict;
  passed: boolean;
  revertAllowed: boolean;
  dependents: string[];
  missingDependentReverts: string[];
  verificationCount: number;
  elapsedHours: number | null;
  problems: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireRevertSummary {
  total: number;
  complete: number;
  inProgress: number;
  failed: number;
  coverage: number | null;
  passed: boolean;
  duplicateAssets: string[];
  assessments: AutoAcquireRevertAssessment[];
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
      throw new Error(`凭证字段禁止入撤销账: ${path}.${k}`);
    }
    if (v && typeof v === 'object') assertNoCredentials(v, `${path}.${k}`);
  }
}

function parseTime(s: string, label: string): number {
  const t = Date.parse(s);
  if (!Number.isFinite(t)) throw new Error(`${label} 时刻坏: ${s}`);
  return t;
}

function fingerprint(c: AutoAcquireRevertCase): string {
  const s = c.events.map((e) => `${e.seq}:${e.eventId}:${e.kind}:${e.actorId}:${e.digest}`).join('|');
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function assessAutoAcquireRevert(
  c: AutoAcquireRevertCase,
  config: AutoAcquireRevertConfig = {},
  now: Date = new Date(),
): AutoAcquireRevertAssessment {
  assertNoCredentials(c, 'case');
  if (config.minVerifications !== undefined && (!Number.isInteger(config.minVerifications) || config.minVerifications < 0)) {
    throw new Error('minVerifications 坏配置');
  }
  if (config.maxAgeDays !== undefined && !(config.maxAgeDays > 0)) throw new Error('maxAgeDays 坏配置');
  if (config.coverageDenominator !== undefined && !(config.coverageDenominator > 0)) {
    throw new Error('coverageDenominator 坏配置');
  }
  for (const [label, map] of [
    ['windowHoursBySeverity', config.windowHoursBySeverity],
    ['deadlineHoursBySeverity', config.deadlineHoursBySeverity],
  ] as const) {
    for (const [k, v] of Object.entries(map ?? {})) {
      if (!SEVERITIES.includes(k as AutoAcquireRevertSeverity) || !(typeof v === 'number' && v > 0)) {
        throw new Error(`${label} 坏配置: ${k}`);
      }
    }
  }

  const problems: string[] = [];
  const compromised: string[] = [];
  const reappeared: string[] = [];
  const unauthorized: string[] = [];
  const notRestored: string[] = [];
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
    if (!AUTO_ACQUIRE_REVERT_KINDS.includes(e.kind)) throw new Error(`未知事件类: ${e.kind}`);
    if (!DIGEST_RE.test(e.digest)) throw new Error(`摘要形坏: ${e.eventId}`);
    if (e.beforeDigest != null && !DIGEST_RE.test(e.beforeDigest)) {
      throw new Error(`改前摘要形坏: ${e.eventId}`);
    }
    if (parseTime(e.occurredAt, e.eventId) > now.getTime()) throw new Error(`未来时刻: ${e.eventId}`);
  }
  if (c.declaredEventCount != null && c.declaredEventCount !== events.length) {
    problems.push(`声明件数不对版: declared=${c.declaredEventCount} actual=${events.length}`);
    incomplete.push('declared-count-mismatch');
  }
  if (c.declaredFingerprint != null && c.declaredFingerprint !== fingerprint(c)) {
    compromised.push('声明指纹不对版,账被改过');
  }

  const changes = events.filter((e) => e.kind === 'change');
  const change = changes[0];
  let beforeDigest: string | null = null;
  let dependents: string[] = [];
  let legalHold = false;
  let userFacing = false;
  if (!change) {
    incomplete.push('无 change 变更登记,撤销无从谈起');
  } else {
    if (events[0] !== change) broken.push('change 不是首件');
    if (changes.length > 1) broken.push(`重复 change ${changes.length} 件,一物两案`);
    if (change.actorId !== c.changerId) unauthorized.push('change 人与案变更人不符');
    if (!change.targetRef) incomplete.push('change 缺目标引用');
    if (!change.beforeDigest) incomplete.push('change 缺改前摘要');
    else {
      beforeDigest = change.beforeDigest;
      if (beforeDigest === change.digest) throw new Error('改前=改后是空转变更,不入撤销账');
    }
    if (change.reversible !== true) unauthorized.push('不可逆变更撤销恒禁,只能走召回/回滚另案');
    legalHold = change.legalHold === true;
    if (legalHold) unauthorized.push('法律保留对象撤销恒禁');
    userFacing = change.userFacing === true;
    dependents = [...(change.dependents ?? [])];
    if (new Set(dependents).size !== dependents.length) broken.push('依赖登记重复');
  }
  const afterDigest = change?.digest;
  for (const e of events) {
    if ((e.kind === 'request' || e.kind === 'approve') && afterDigest && e.digest !== afterDigest) {
      compromised.push(`${e.eventId} 锚摘要变更,撤销途中换对象`);
    }
    if (e.reappearanceSignal === true) reappeared.push(`${e.eventId} 复发信号,被撤变更又生效`);
  }

  const requests = events.filter((e) => e.kind === 'request');
  const request = requests[0];
  let severity: AutoAcquireRevertSeverity | null = null;
  let expiredWindow = false;
  const missingDependentReverts: string[] = [];
  if (!request) {
    incomplete.push('无 request 撤销申请');
  } else {
    if (requests.length > 1) broken.push(`重复 request ${requests.length} 件`);
    if (request.actorId === c.changerId) unauthorized.push('原变更人自改自撤不采信');
    if (!request.reason || !REASONS.includes(request.reason)) incomplete.push('request 理由缺失/未知');
    if (!request.severity || !SEVERITIES.includes(request.severity)) incomplete.push('request 严重度缺失/未知');
    else severity = request.severity;
    if (!request.evidenceRef) incomplete.push('request 缺证据引用');
    const refs = new Set(request.dependentRevertRefs ?? []);
    for (const d of dependents) {
      if (!refs.has(d)) missingDependentReverts.push(d);
    }
    if (missingDependentReverts.length) {
      broken.push(`依赖未先撤: ${missingDependentReverts.join(',')}`);
    }
    if (change && severity) {
      const window = config.windowHoursBySeverity?.[severity];
      const gapH = (parseTime(request.occurredAt, request.eventId)
        - parseTime(change.occurredAt, change.eventId)) / 3_600_000;
      if (window === undefined) incomplete.push(`${severity} 档撤销窗口未注入,不垫判定`);
      else if (gapH > window) expiredWindow = true;
      if (gapH < 0) broken.push('申请早于变更');
    }
  }

  const needApproval = severity === 'high' || severity === 'critical';
  const approves = events.filter((e) => e.kind === 'approve');
  let approvals = 0;
  let commanderApproved = false;
  for (const a of approves) {
    if (request && a.actorId === request.actorId) unauthorized.push(`${a.eventId} 申请人自批`);
    else if (a.actorId === c.changerId) unauthorized.push(`${a.eventId} 原变更人批撤销不采信`);
    else {
      approvals++;
      if (a.actorRole === 'commander') commanderApproved = true;
    }
    if (!a.evidenceRef) incomplete.push(`${a.eventId} 批准缺证据引用`);
  }
  const approved = severity === 'critical'
    ? approvals >= 2 && commanderApproved
    : severity === 'high' ? commanderApproved : true;
  if (needApproval && !approved) {
    incomplete.push(severity === 'critical'
      ? 'critical 撤销缺双批含指挥官' : 'high 撤销缺指挥官批准');
  }

  const executes = events.filter((e) => e.kind === 'execute');
  const execute = executes[0];
  let executed = false;
  if (execute) {
    if (executes.length > 1) broken.push(`重复 execute ${executes.length} 件,不双计`);
    if (!request) broken.push('没申请就执行撤销');
    if (request && execute.actorId === request.actorId) unauthorized.push('申请人自撤执行不采信');
    if (needApproval && !approved) unauthorized.push(`${execute.eventId} 未批先撤`);
    if (missingDependentReverts.length) unauthorized.push(`${execute.eventId} 依赖未先撤就执行`);
    if (!execute.evidenceRef) incomplete.push(`${execute.eventId} 执行缺证据引用`);
    if (userFacing && !execute.membershipSwitchRef) {
      incomplete.push(`${execute.eventId} 用户面撤销缺会员开关引用,没恢复开关不算真撤`);
    }
    if (request && parseTime(execute.occurredAt, execute.eventId)
      < parseTime(request.occurredAt, request.eventId)) {
      broken.push('执行早于申请');
    }
    if (beforeDigest && execute.digest !== beforeDigest) {
      notRestored.push(`${execute.eventId} 执行后状态摘要不等于改前,没恢复原状`);
    } else if (beforeDigest) executed = true;
  }

  let verificationCount = 0;
  for (const v of events.filter((e) => e.kind === 'verify')) {
    if (!execute) { broken.push(`${v.eventId} 没执行就核验`); continue; }
    if (v.actorId === c.changerId || v.actorId === execute.actorId
      || (request && v.actorId === request.actorId)) {
      unauthorized.push(`${v.eventId} 核验人不独立`); continue;
    }
    if (!v.evidenceRef) { incomplete.push(`${v.eventId} 核验缺证据引用`); continue; }
    if (v.checklistTotal == null || v.checklistPassed == null || v.checklistTotal <= 0
      || v.checklistPassed !== v.checklistTotal) {
      incomplete.push(`${v.eventId} 核验清单未全过`); continue;
    }
    if (beforeDigest && v.digest !== beforeDigest) {
      reappeared.push(`${v.eventId} 实查状态不等于改前,撤销失败`); continue;
    }
    verificationCount++;
  }

  let elapsedHours: number | null = null;
  let overdue = false;
  if (request && execute) {
    elapsedHours = (parseTime(execute.occurredAt, execute.eventId)
      - parseTime(request.occurredAt, request.eventId)) / 3_600_000;
    const deadline = severity ? config.deadlineHoursBySeverity?.[severity] : undefined;
    if (deadline === undefined) incomplete.push(`${severity ?? '未知'} 档撤销时限未注入,不垫判定`);
    else if (elapsedHours > deadline) overdue = true;
  } else if (request && severity && config.deadlineHoursBySeverity?.[severity] === undefined) {
    incomplete.push(`${severity} 档撤销时限未注入,不垫判定`);
  }

  const lastAt = events.length ? Math.max(...events.map((e) => parseTime(e.occurredAt, e.eventId))) : null;
  const stale = lastAt !== null && config.maxAgeDays !== undefined
    && now.getTime() - lastAt > config.maxAgeDays * 86_400_000;
  const insufficient = events.length < 2 || !change;
  if (config.minVerifications === undefined && executed) {
    incomplete.push('核验次数下限未注入,不下 complete');
  } else if (config.minVerifications !== undefined && executed
    && verificationCount < config.minVerifications) {
    incomplete.push(`核验 ${verificationCount} 次不足下限 ${config.minVerifications}`);
  }

  problems.push(...compromised, ...reappeared, ...unauthorized, ...notRestored, ...broken, ...incomplete);
  if (expiredWindow) problems.push('撤销申请超窗 expired-window');
  if (overdue) problems.push(`撤销超时: ${elapsedHours?.toFixed(2)}h`);
  if (stale) problems.push('末件太旧 stale');

  let verdict: AutoAcquireRevertVerdict;
  if (compromised.length) verdict = 'compromised';
  else if (reappeared.length) verdict = 'reappeared';
  else if (unauthorized.length) verdict = 'unauthorized';
  else if (notRestored.length) verdict = 'not-restored';
  else if (broken.length) verdict = 'broken-chain';
  else if (insufficient) verdict = 'insufficient-data';
  else if (expiredWindow) verdict = 'expired-window';
  else if (overdue) verdict = 'overdue';
  else if (stale) verdict = 'stale';
  else if (incomplete.length) verdict = 'incomplete';
  else if (!executed) verdict = 'requested';
  else if (verificationCount === 0) verdict = 'reverted-unverified';
  else verdict = 'complete';

  const enabled = config.enabled === true;
  return {
    caseId: c.caseId,
    assetId: c.assetId,
    verdict,
    passed: enabled && verdict === 'complete',
    revertAllowed: enabled && verdict === 'complete',
    dependents,
    missingDependentReverts,
    verificationCount,
    elapsedHours,
    problems,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function summarizeAutoAcquireRevert(
  cases: readonly AutoAcquireRevertCase[],
  config: AutoAcquireRevertConfig = {},
  now: Date = new Date(),
): AutoAcquireRevertSummary {
  const assessments = cases.map((c) => assessAutoAcquireRevert(c, config, now));
  const byAsset = new Map<string, number>();
  for (const c of cases) byAsset.set(c.assetId, (byAsset.get(c.assetId) ?? 0) + 1);
  const duplicateAssets = [...byAsset.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const complete = assessments.filter((a) => a.verdict === 'complete').length;
  const inProgress = assessments.filter(
    (a) => a.verdict === 'requested' || a.verdict === 'reverted-unverified',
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

export function assertAutoAcquireRevertComplete(
  c: AutoAcquireRevertCase,
  config: AutoAcquireRevertConfig = {},
  now: Date = new Date(),
): AutoAcquireRevertAssessment {
  const a = assessAutoAcquireRevert(c, config, now);
  if (!a.passed) throw new Error(`撤销未干净完成: ${a.verdict} ${a.problems.join('; ')}`);
  return a;
}
