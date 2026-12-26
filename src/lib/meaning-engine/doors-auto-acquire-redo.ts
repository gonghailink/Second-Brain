// 意义引擎自动化重做口径 · 真接线新功能片 (liudi-new-s5w206-1225, 2026-12-25)
//
// 管"一次自动化动作失败/被判无效之后重新做一遍,怎样才算真
// 重做":与重试片(同一动作自动再试的退避预算)、回滚片(整条
// 管线退回基线)、撤销片(单次变更撤回原状)、召回片(已出去
// 的坏数据逐段撤干净)分工——本片管失败之后的人工裁决重做:
// 失败登记→重做申请(根因+修正证据)→分级批准→执行重做
// (换输入或明标瞬时故障、换幂等键)→独立核验产出对版,
// 绝不拿"原样再跑一遍"冒充"已经修好重做"。
// - 失败先行:首件须 failure 登记原尝试引用+目标引用+原输入
//   摘要+失败产出摘要+可重做标记。不可重做(redoable=false)
//   重做恒禁,只能另案新建;法律保留对象重做恒禁。重复
//   failure 点名,一物两案。原尝试次数 priorAttempts 登记,
//   重做次数上限可配注入,已达上限判 attempts-exhausted,
//   未注入不垫判定、不下 complete。
// - 申请有据:request 须根因六类+严重度四档+根因证据引用+
//   修正证据引用,缺一判 incomplete——没查清根因、没修就
//   重做等于把失败再演一遍。申请人不得是原尝试执行人
//   (自失败自申请不采信)。重做窗口按严重度可配注入(失败
//   →申请),超窗判 expired-window,未注入不垫判定。
// - 批准分级:high 须指挥官批、critical 须双批含指挥官,
//   批准人不得是申请人/原执行人;low/medium 可免批但批准
//   了就须对版。没批先做(high/critical)逐件点名
//   unauthorized。
// - 执行真重做:execute 须证据引用+新幂等键,执行人不得是
//   申请人。幂等键与原尝试相同是重放不是重做,点名
//   unchanged-rerun;新输入摘要与原输入相同、且根因不是
//   transient(瞬时故障)同样判 unchanged-rerun——输入没换、
//   故障不瞬时,跑多少遍结果都一样。涉及用户面
//   (userFacing=true)须会员开关引用,经会员系统接总线接口
//   重做才算真重做。重做产出摘要与失败产出相同判
//   same-output——产出没变不许冒充重做成功。重复 execute
//   点名不双计。
// - 独立核验:verify 人不得是申请人/执行人/原执行人,须证据
//   +核验清单全过+实查产出摘要等于重做产出;实查不等判
//   output-mismatch,复发信号(recurrenceSignal)判 recurred
//   优先,重做失败须重新走一轮。核验次数下限可配,未注入
//   不下 complete。
// - 摘要有账:failure 失败产出摘要全程作锚,request/approve
//   事件摘要变更判 compromised 优先一切——重做途中换了
//   对象等于没重做。时限按严重度可配注入(申请→执行),未
//   注入判 incomplete 不垫数;超时逐件点名 overdue。没执行
//   判 requested、执行没核验判 redone-unverified,passed
//   恒 false;只有申请/批准/真重做/核验全对版且未超时才
//   complete。覆盖分母未注入恒 null 不垫;声明件数/指纹
//   重算对版;凭证字段直接抛,只记引用不记值。批量同资产
//   双案逐件点名。
// - 判定分开:篡改 compromised > 复发 recurred > 越权
//   unauthorized > 原样重跑 unchanged-rerun > 产出未变
//   same-output > 产出不符 output-mismatch > 次数用尽
//   attempts-exhausted > 断链 broken-chain > 件数不足
//   insufficient-data > 超窗 expired-window > 超时 overdue
//   > 太旧 stale > 缺件/门未注入 incomplete > 已申请
//   requested > 已做未验 redone-unverified > 干净重做
//   complete。门槛全可配,坏配置抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常
//   但 redoAllowed 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读重做账不真跑、不真重做、不碰 D1;delivered=
//   false accepted=false price=null chainClosed=false,真数
//   未翻。220/221/222 为指挥官报数,明标未独立核验,不进
//   重做账。

export type AutoAcquireRedoEventKind =
  | 'failure' | 'request' | 'approve' | 'execute' | 'verify';

export const AUTO_ACQUIRE_REDO_KINDS: readonly AutoAcquireRedoEventKind[] = [
  'failure', 'request', 'approve', 'execute', 'verify',
];

export type AutoAcquireRedoRootCause =
  | 'bad-input' | 'parser-gap' | 'gate-shape' | 'transient'
  | 'config-error' | 'upstream-change';

export type AutoAcquireRedoSeverity = 'low' | 'medium' | 'high' | 'critical';

const ROOT_CAUSES: AutoAcquireRedoRootCause[] = [
  'bad-input', 'parser-gap', 'gate-shape', 'transient',
  'config-error', 'upstream-change',
];
const SEVERITIES: AutoAcquireRedoSeverity[] = ['low', 'medium', 'high', 'critical'];

export interface AutoAcquireRedoEvent {
  seq: number;
  eventId: string;
  assetId: string;
  kind: AutoAcquireRedoEventKind;
  actorId: string;
  actorRole?: 'operator' | 'verifier' | 'commander' | null;
  occurredAt: string;
  /** 事件锚摘要 64 位十六进制;failure 为失败产出摘要,execute/verify 为重做/实查产出摘要。 */
  digest: string;
  evidenceRef?: string | null;
  /** failure 必填:原尝试引用/目标引用/原输入摘要/可重做标记/原幂等键。 */
  attemptRef?: string | null;
  targetRef?: string | null;
  inputDigest?: string | null;
  redoable?: boolean | null;
  legalHold?: boolean | null;
  userFacing?: boolean | null;
  idempotencyKey?: string | null;
  /** failure 可选:此前已尝试次数(不含本次重做)。 */
  priorAttempts?: number | null;
  /** request 必填:根因/严重度/根因证据/修正证据。 */
  rootCause?: AutoAcquireRedoRootCause | null;
  severity?: AutoAcquireRedoSeverity | null;
  rootCauseRef?: string | null;
  fixRef?: string | null;
  /** execute 必填:新输入摘要/新幂等键;userFacing 另须会员开关引用。 */
  newInputDigest?: string | null;
  membershipSwitchRef?: string | null;
  /** verify 核验清单:须非空且全过。 */
  checklistPassed?: number | null;
  checklistTotal?: number | null;
  /** 任一事件复发信号;true 即判 recurred。 */
  recurrenceSignal?: boolean | null;
}

export interface AutoAcquireRedoCase {
  caseId: string;
  assetId: string;
  originalActorId: string;
  events: readonly AutoAcquireRedoEvent[];
  declaredEventCount?: number | null;
  declaredFingerprint?: string | null;
}

export interface AutoAcquireRedoConfig {
  enabled?: boolean;
  /** 干净重做最少独立核验次数;未注入不下 complete。 */
  minVerifications?: number;
  /** 重做次数上限(含此前尝试);未注入不垫判定。 */
  maxAttempts?: number;
  /** 按严重度重做窗口小时(失败→申请);该档未注入不垫判定。 */
  windowHoursBySeverity?: Partial<Record<AutoAcquireRedoSeverity, number>>;
  /** 按严重度重做时限小时(申请→执行);该档未注入判 incomplete。 */
  deadlineHoursBySeverity?: Partial<Record<AutoAcquireRedoSeverity, number>>;
  /** 末件太旧判 stale 的天数。 */
  maxAgeDays?: number;
  /** 覆盖分母(应在册重做案数);未注入覆盖率恒 null。 */
  coverageDenominator?: number;
}

export type AutoAcquireRedoVerdict =
  | 'compromised' | 'recurred' | 'unauthorized' | 'unchanged-rerun'
  | 'same-output' | 'output-mismatch' | 'attempts-exhausted'
  | 'broken-chain' | 'insufficient-data' | 'expired-window' | 'overdue'
  | 'stale' | 'incomplete' | 'requested' | 'redone-unverified' | 'complete';

export interface AutoAcquireRedoAssessment {
  caseId: string;
  assetId: string;
  verdict: AutoAcquireRedoVerdict;
  passed: boolean;
  redoAllowed: boolean;
  priorAttempts: number | null;
  verificationCount: number;
  elapsedHours: number | null;
  problems: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireRedoSummary {
  total: number;
  complete: number;
  inProgress: number;
  failed: number;
  coverage: number | null;
  passed: boolean;
  duplicateAssets: string[];
  assessments: AutoAcquireRedoAssessment[];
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
      throw new Error(`凭证字段禁止入重做账: ${path}.${k}`);
    }
    if (v && typeof v === 'object') assertNoCredentials(v, `${path}.${k}`);
  }
}

function parseTime(s: string, label: string): number {
  const t = Date.parse(s);
  if (!Number.isFinite(t)) throw new Error(`${label} 时刻坏: ${s}`);
  return t;
}

function fingerprint(c: AutoAcquireRedoCase): string {
  const s = c.events.map((e) => `${e.seq}:${e.eventId}:${e.kind}:${e.actorId}:${e.digest}`).join('|');
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function assessAutoAcquireRedo(
  c: AutoAcquireRedoCase,
  config: AutoAcquireRedoConfig = {},
  now: Date = new Date(),
): AutoAcquireRedoAssessment {
  assertNoCredentials(c, 'case');
  if (config.minVerifications !== undefined && (!Number.isInteger(config.minVerifications) || config.minVerifications < 0)) {
    throw new Error('minVerifications 坏配置');
  }
  if (config.maxAttempts !== undefined && (!Number.isInteger(config.maxAttempts) || config.maxAttempts <= 0)) {
    throw new Error('maxAttempts 坏配置');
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
      if (!SEVERITIES.includes(k as AutoAcquireRedoSeverity) || !(typeof v === 'number' && v > 0)) {
        throw new Error(`${label} 坏配置: ${k}`);
      }
    }
  }

  const problems: string[] = [];
  const compromised: string[] = [];
  const recurred: string[] = [];
  const unauthorized: string[] = [];
  const unchanged: string[] = [];
  const sameOutput: string[] = [];
  const outputMismatch: string[] = [];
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
    if (!AUTO_ACQUIRE_REDO_KINDS.includes(e.kind)) throw new Error(`未知事件类: ${e.kind}`);
    if (!DIGEST_RE.test(e.digest)) throw new Error(`摘要形坏: ${e.eventId}`);
    if (e.inputDigest != null && !DIGEST_RE.test(e.inputDigest)) {
      throw new Error(`原输入摘要形坏: ${e.eventId}`);
    }
    if (e.newInputDigest != null && !DIGEST_RE.test(e.newInputDigest)) {
      throw new Error(`新输入摘要形坏: ${e.eventId}`);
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

  const failures = events.filter((e) => e.kind === 'failure');
  const failure = failures[0];
  let priorAttempts: number | null = null;
  let userFacing = false;
  if (!failure) {
    incomplete.push('无 failure 失败登记,重做无从谈起');
  } else {
    if (events[0] !== failure) broken.push('failure 不是首件');
    if (failures.length > 1) broken.push(`重复 failure ${failures.length} 件,一物两案`);
    if (failure.actorId !== c.originalActorId) unauthorized.push('failure 人与案原执行人不符');
    if (!failure.attemptRef) incomplete.push('failure 缺原尝试引用');
    if (!failure.targetRef) incomplete.push('failure 缺目标引用');
    if (!failure.inputDigest) incomplete.push('failure 缺原输入摘要');
    if (!failure.idempotencyKey) incomplete.push('failure 缺原幂等键');
    if (failure.redoable !== true) unauthorized.push('不可重做动作重做恒禁,只能另案新建');
    if (failure.legalHold === true) unauthorized.push('法律保留对象重做恒禁');
    userFacing = failure.userFacing === true;
    if (failure.priorAttempts != null) {
      if (!Number.isInteger(failure.priorAttempts) || failure.priorAttempts < 0) {
        throw new Error(`priorAttempts 坏: ${failure.eventId}`);
      }
      priorAttempts = failure.priorAttempts;
    }
  }
  const failedDigest = failure?.digest;
  for (const e of events) {
    if ((e.kind === 'request' || e.kind === 'approve') && failedDigest && e.digest !== failedDigest) {
      compromised.push(`${e.eventId} 锚摘要变更,重做途中换对象`);
    }
    if (e.recurrenceSignal === true) recurred.push(`${e.eventId} 复发信号,原失败又出现`);
  }

  const attemptsExhausted = priorAttempts !== null && config.maxAttempts !== undefined
    && priorAttempts >= config.maxAttempts;
  if (failure && config.maxAttempts === undefined) {
    incomplete.push('重做次数上限未注入,不垫判定');
  } else if (failure && priorAttempts === null) {
    incomplete.push('此前尝试次数未登记,次数上限无从对版');
  }

  const requests = events.filter((e) => e.kind === 'request');
  const request = requests[0];
  let severity: AutoAcquireRedoSeverity | null = null;
  let rootCause: AutoAcquireRedoRootCause | null = null;
  let expiredWindow = false;
  if (!request) {
    incomplete.push('无 request 重做申请');
  } else {
    if (requests.length > 1) broken.push(`重复 request ${requests.length} 件`);
    if (request.actorId === c.originalActorId) unauthorized.push('原执行人自失败自申请不采信');
    if (!request.rootCause || !ROOT_CAUSES.includes(request.rootCause)) {
      incomplete.push('request 根因缺失/未知');
    } else rootCause = request.rootCause;
    if (!request.severity || !SEVERITIES.includes(request.severity)) {
      incomplete.push('request 严重度缺失/未知');
    } else severity = request.severity;
    if (!request.rootCauseRef) incomplete.push('request 缺根因证据引用,没查清不许重做');
    if (!request.fixRef) incomplete.push('request 缺修正证据引用,没修不许重做');
    if (failure && severity) {
      const window = config.windowHoursBySeverity?.[severity];
      const gapH = (parseTime(request.occurredAt, request.eventId)
        - parseTime(failure.occurredAt, failure.eventId)) / 3_600_000;
      if (window === undefined) incomplete.push(`${severity} 档重做窗口未注入,不垫判定`);
      else if (gapH > window) expiredWindow = true;
      if (gapH < 0) broken.push('申请早于失败');
    }
  }

  const needApproval = severity === 'high' || severity === 'critical';
  const approves = events.filter((e) => e.kind === 'approve');
  let approvals = 0;
  let commanderApproved = false;
  for (const a of approves) {
    if (request && a.actorId === request.actorId) unauthorized.push(`${a.eventId} 申请人自批`);
    else if (a.actorId === c.originalActorId) unauthorized.push(`${a.eventId} 原执行人批重做不采信`);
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
      ? 'critical 重做缺双批含指挥官' : 'high 重做缺指挥官批准');
  }

  const executes = events.filter((e) => e.kind === 'execute');
  const execute = executes[0];
  let executed = false;
  if (execute) {
    if (executes.length > 1) broken.push(`重复 execute ${executes.length} 件,不双计`);
    if (!request) broken.push('没申请就执行重做');
    if (request && execute.actorId === request.actorId) unauthorized.push('申请人自做执行不采信');
    if (needApproval && !approved) unauthorized.push(`${execute.eventId} 未批先做`);
    if (attemptsExhausted) unauthorized.push(`${execute.eventId} 尝试次数已达上限还重做`);
    if (!execute.evidenceRef) incomplete.push(`${execute.eventId} 执行缺证据引用`);
    if (!execute.idempotencyKey) incomplete.push(`${execute.eventId} 执行缺新幂等键`);
    else if (failure?.idempotencyKey && execute.idempotencyKey === failure.idempotencyKey) {
      unchanged.push(`${execute.eventId} 幂等键与原尝试相同,是重放不是重做`);
    }
    if (!execute.newInputDigest) incomplete.push(`${execute.eventId} 执行缺新输入摘要`);
    else if (failure?.inputDigest && execute.newInputDigest === failure.inputDigest
      && rootCause !== 'transient') {
      unchanged.push(`${execute.eventId} 输入没换且根因非瞬时故障,原样重跑`);
    }
    if (userFacing && !execute.membershipSwitchRef) {
      incomplete.push(`${execute.eventId} 用户面重做缺会员开关引用,没经会员系统不算真重做`);
    }
    if (request && parseTime(execute.occurredAt, execute.eventId)
      < parseTime(request.occurredAt, request.eventId)) {
      broken.push('执行早于申请');
    }
    if (failedDigest && execute.digest === failedDigest) {
      sameOutput.push(`${execute.eventId} 重做产出与失败产出相同,产出没变不许冒充成功`);
    } else if (failedDigest) executed = true;
  }

  let verificationCount = 0;
  for (const v of events.filter((e) => e.kind === 'verify')) {
    if (!execute) { broken.push(`${v.eventId} 没执行就核验`); continue; }
    if (v.actorId === c.originalActorId || v.actorId === execute.actorId
      || (request && v.actorId === request.actorId)) {
      unauthorized.push(`${v.eventId} 核验人不独立`); continue;
    }
    if (!v.evidenceRef) { incomplete.push(`${v.eventId} 核验缺证据引用`); continue; }
    if (v.checklistTotal == null || v.checklistPassed == null || v.checklistTotal <= 0
      || v.checklistPassed !== v.checklistTotal) {
      incomplete.push(`${v.eventId} 核验清单未全过`); continue;
    }
    if (v.digest !== execute.digest) {
      outputMismatch.push(`${v.eventId} 实查产出不等于重做产出,重做没对版`); continue;
    }
    verificationCount++;
  }

  let elapsedHours: number | null = null;
  let overdue = false;
  if (request && execute) {
    elapsedHours = (parseTime(execute.occurredAt, execute.eventId)
      - parseTime(request.occurredAt, request.eventId)) / 3_600_000;
    const deadline = severity ? config.deadlineHoursBySeverity?.[severity] : undefined;
    if (deadline === undefined) incomplete.push(`${severity ?? '未知'} 档重做时限未注入,不垫判定`);
    else if (elapsedHours > deadline) overdue = true;
  } else if (request && severity && config.deadlineHoursBySeverity?.[severity] === undefined) {
    incomplete.push(`${severity} 档重做时限未注入,不垫判定`);
  }

  const lastAt = events.length ? Math.max(...events.map((e) => parseTime(e.occurredAt, e.eventId))) : null;
  const stale = lastAt !== null && config.maxAgeDays !== undefined
    && now.getTime() - lastAt > config.maxAgeDays * 86_400_000;
  const insufficient = events.length < 2 || !failure;
  if (config.minVerifications === undefined && executed) {
    incomplete.push('核验次数下限未注入,不下 complete');
  } else if (config.minVerifications !== undefined && executed
    && verificationCount < config.minVerifications) {
    incomplete.push(`核验 ${verificationCount} 次不足下限 ${config.minVerifications}`);
  }

  problems.push(
    ...compromised, ...recurred, ...unauthorized, ...unchanged,
    ...sameOutput, ...outputMismatch, ...broken, ...incomplete,
  );
  if (attemptsExhausted) problems.push(`尝试 ${priorAttempts} 次已达上限 ${config.maxAttempts} attempts-exhausted`);
  if (expiredWindow) problems.push('重做申请超窗 expired-window');
  if (overdue) problems.push(`重做超时: ${elapsedHours?.toFixed(2)}h`);
  if (stale) problems.push('末件太旧 stale');

  let verdict: AutoAcquireRedoVerdict;
  if (compromised.length) verdict = 'compromised';
  else if (recurred.length) verdict = 'recurred';
  else if (unauthorized.length) verdict = 'unauthorized';
  else if (unchanged.length) verdict = 'unchanged-rerun';
  else if (sameOutput.length) verdict = 'same-output';
  else if (outputMismatch.length) verdict = 'output-mismatch';
  else if (attemptsExhausted) verdict = 'attempts-exhausted';
  else if (broken.length) verdict = 'broken-chain';
  else if (insufficient) verdict = 'insufficient-data';
  else if (expiredWindow) verdict = 'expired-window';
  else if (overdue) verdict = 'overdue';
  else if (stale) verdict = 'stale';
  else if (incomplete.length) verdict = 'incomplete';
  else if (!executed) verdict = 'requested';
  else if (verificationCount === 0) verdict = 'redone-unverified';
  else verdict = 'complete';

  const enabled = config.enabled === true;
  return {
    caseId: c.caseId,
    assetId: c.assetId,
    verdict,
    passed: enabled && verdict === 'complete',
    redoAllowed: enabled && verdict === 'complete',
    priorAttempts,
    verificationCount,
    elapsedHours,
    problems,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function summarizeAutoAcquireRedo(
  cases: readonly AutoAcquireRedoCase[],
  config: AutoAcquireRedoConfig = {},
  now: Date = new Date(),
): AutoAcquireRedoSummary {
  const assessments = cases.map((c) => assessAutoAcquireRedo(c, config, now));
  const byAsset = new Map<string, number>();
  for (const c of cases) byAsset.set(c.assetId, (byAsset.get(c.assetId) ?? 0) + 1);
  const duplicateAssets = [...byAsset.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const complete = assessments.filter((a) => a.verdict === 'complete').length;
  const inProgress = assessments.filter(
    (a) => a.verdict === 'requested' || a.verdict === 'redone-unverified',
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

export function assertAutoAcquireRedoComplete(
  c: AutoAcquireRedoCase,
  config: AutoAcquireRedoConfig = {},
  now: Date = new Date(),
): AutoAcquireRedoAssessment {
  const a = assessAutoAcquireRedo(c, config, now);
  if (!a.passed) throw new Error(`重做未干净完成: ${a.verdict} ${a.problems.join('; ')}`);
  return a;
}
