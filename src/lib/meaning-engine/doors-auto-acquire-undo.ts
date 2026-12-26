// 意义引擎自动化撤回口径 · 真接线新功能片 (liudi-new-s5w205-1225, 2026-12-25)
//
// 管"自动化刚做的一串动作怎样一步步撤回去":与撤销片(单次已生效
// 变更事后申请撤销)、回滚片(整条管线退回基线)、召回片(已出去
// 的坏数据逐段撤干净)分工——本片管操作栈本身的撤回:动作入栈→
// 后进先出逐个 undo→可 redo→新动作使 redo 失效→独立核验栈顶
// 状态对版,绝不拿"点了撤回"冒充"状态真退回去了"。
// - 入栈先行:apply 登记动作号+目标引用+改前/改后摘要+可逆标记,
//   改前=改后空转直接抛;不可逆动作入栈即明标,undo 它恒禁只能
//   另案;法律保留对象 undo 恒禁。动作号重复抛不双计。
// - 后进先出:undo 只许撤栈顶(最近一个未撤动作),跳过栈顶撤下面
//   的判 out-of-order 逐件点名——先撤地基再撤上层会把状态撤乱;
//   栈空还 undo、撤不存在/已撤动作逐件点名 broken-stack。
// - 撤回真恢复:undo 事件实查摘要必须等于被撤动作的改前摘要,不等
//   判 not-restored;涉及用户面(userFacing)须会员开关引用——经会员
//   系统接总线接口退开关才算真撤,没开关引用 undo 不成立。
// - 窗口与深度:undo 窗口(动作→撤回)按严重度可配注入,超窗判
//   expired-window,未注入不垫判定;连续 undo 深度上限可配,超限
//   判 depth-exceeded 须另案批准,不许一口气撤穿整条历史。
// - redo 纪律:redo 只许重做最近一个已撤且未失效动作,实查摘要须
//   等于原改后摘要;undo 后有新 apply 即分支,旧 redo 栈失效,再
//   redo 判 redo-invalidated;没撤过就 redo 逐件点名。
// - 批准分级:high 动作 undo 须指挥官批准引用、critical 须双批含
//   指挥官,批准人不得是原动作人;自做自撤 high 以上不采信。
// - 独立核验:verify 人不得是动作人/撤回人,须证据+清单全过+实查
//   栈顶摘要与账面栈顶对版;实查不符或复发信号判 reappeared 优先。
//   核验次数下限可配,未注入不下 complete。
// - 摘要有账:apply 改后摘要作锚,undo/redo 锚摘要变更判 compromised
//   优先一切。没撤判 applied、撤了没核验判 undone-unverified,
//   passed 恒 false;只有栈序/恢复/窗口/深度/核验全对版才 complete。
//   覆盖分母未注入恒 null;声明件数/指纹重算对版;凭证字段抛,
//   只记引用不记值。批量同资产双案逐件点名。
// - 判定分开:篡改 compromised > 复现 reappeared > 越权 unauthorized
//   > 未恢复 not-restored > 乱序 out-of-order > 断栈 broken-stack >
//   redo失效 redo-invalidated > 件数不足 insufficient-data > 超窗
//   expired-window > 深度超限 depth-exceeded > 太旧 stale > 缺件/
//   门未注入 incomplete > 已入栈 applied > 已撤未验 undone-unverified
//   > 干净撤回 complete。门槛全可配,坏配置抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常但
//   undoAllowed 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读撤回账不真跑、不真撤、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进撤回账。

export type AutoAcquireUndoEventKind = 'apply' | 'undo' | 'redo' | 'verify';
export const AUTO_ACQUIRE_UNDO_KINDS: readonly AutoAcquireUndoEventKind[] = [
  'apply', 'undo', 'redo', 'verify',
];
export type AutoAcquireUndoSeverity = 'low' | 'medium' | 'high' | 'critical';
const SEVERITIES: AutoAcquireUndoSeverity[] = ['low', 'medium', 'high', 'critical'];

export interface AutoAcquireUndoEvent {
  seq: number;
  eventId: string;
  assetId: string;
  kind: AutoAcquireUndoEventKind;
  actorId: string;
  actorRole?: 'operator' | 'verifier' | 'commander' | null;
  occurredAt: string;
  /** apply 为改后摘要;undo/redo/verify 为实查状态摘要。 */
  digest: string;
  evidenceRef?: string | null;
  /** apply 必填:动作号/目标引用/改前摘要/可逆标记/严重度。 */
  actionId?: string | null;
  targetRef?: string | null;
  beforeDigest?: string | null;
  reversible?: boolean | null;
  legalHold?: boolean | null;
  userFacing?: boolean | null;
  severity?: AutoAcquireUndoSeverity | null;
  /** undo/redo 必填:指向被撤/被重做的动作号。 */
  targetActionId?: string | null;
  /** undo userFacing 必填:会员开关引用。 */
  membershipSwitchRef?: string | null;
  /** high/critical undo 批准引用;critical 须两件且含指挥官批准人。 */
  approvalRefs?: readonly string[] | null;
  approverIds?: readonly string[] | null;
  commanderApproved?: boolean | null;
  checklistPassed?: number | null;
  checklistTotal?: number | null;
  reappearanceSignal?: boolean | null;
}

export interface AutoAcquireUndoCase {
  caseId: string;
  assetId: string;
  events: readonly AutoAcquireUndoEvent[];
  declaredEventCount?: number | null;
  declaredFingerprint?: string | null;
}

export interface AutoAcquireUndoConfig {
  enabled?: boolean;
  minVerifications?: number;
  /** 按严重度 undo 窗口小时(apply→undo);该档未注入不垫判定。 */
  windowHoursBySeverity?: Partial<Record<AutoAcquireUndoSeverity, number>>;
  /** 连续 undo 深度上限;未注入不判定。 */
  maxUndoDepth?: number;
  maxAgeDays?: number;
  coverageDenominator?: number;
}

export type AutoAcquireUndoVerdict =
  | 'compromised' | 'reappeared' | 'unauthorized' | 'not-restored'
  | 'out-of-order' | 'broken-stack' | 'redo-invalidated'
  | 'insufficient-data' | 'expired-window' | 'depth-exceeded' | 'stale'
  | 'incomplete' | 'applied' | 'undone-unverified' | 'complete';

export interface AutoAcquireUndoAssessment {
  caseId: string;
  assetId: string;
  verdict: AutoAcquireUndoVerdict;
  passed: boolean;
  undoAllowed: boolean;
  stackDepth: number;
  undoneCount: number;
  redoableCount: number;
  verificationCount: number;
  problems: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireUndoSummary {
  total: number;
  complete: number;
  inProgress: number;
  failed: number;
  coverage: number | null;
  passed: boolean;
  duplicateAssets: string[];
  assessments: AutoAcquireUndoAssessment[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/;
const CREDENTIAL_KEYS = ['credential', 'password', 'secret', 'token', 'apikey', 'privatekey'];

function assertNoCredentials(obj: unknown, path: string): void {
  if (!obj || typeof obj !== 'object') return;
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (CREDENTIAL_KEYS.some((c) => k.toLowerCase().includes(c))) {
      throw new Error(`凭证字段禁止入撤回账: ${path}.${k}`);
    }
    if (v && typeof v === 'object') assertNoCredentials(v, `${path}.${k}`);
  }
}

function parseTime(s: string, label: string): number {
  const t = Date.parse(s);
  if (!Number.isFinite(t)) throw new Error(`${label} 时刻坏: ${s}`);
  return t;
}

function fingerprint(c: AutoAcquireUndoCase): string {
  const s = c.events.map((e) => `${e.seq}:${e.eventId}:${e.kind}:${e.actorId}:${e.digest}`).join('|');
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

interface ActionRec {
  actionId: string;
  actorId: string;
  beforeDigest: string;
  afterDigest: string;
  reversible: boolean;
  legalHold: boolean;
  userFacing: boolean;
  severity: AutoAcquireUndoSeverity;
  appliedAt: number;
  undone: boolean;
}

export function assessAutoAcquireUndo(
  c: AutoAcquireUndoCase,
  config: AutoAcquireUndoConfig = {},
  now: Date = new Date(),
): AutoAcquireUndoAssessment {
  assertNoCredentials(c, 'case');
  if (config.minVerifications !== undefined && (!Number.isInteger(config.minVerifications) || config.minVerifications < 0)) {
    throw new Error('minVerifications 坏配置');
  }
  if (config.maxUndoDepth !== undefined && (!Number.isInteger(config.maxUndoDepth) || config.maxUndoDepth < 1)) {
    throw new Error('maxUndoDepth 坏配置');
  }
  if (config.maxAgeDays !== undefined && !(config.maxAgeDays > 0)) throw new Error('maxAgeDays 坏配置');
  if (config.coverageDenominator !== undefined && !(config.coverageDenominator > 0)) {
    throw new Error('coverageDenominator 坏配置');
  }
  for (const [k, v] of Object.entries(config.windowHoursBySeverity ?? {})) {
    if (!SEVERITIES.includes(k as AutoAcquireUndoSeverity) || !(typeof v === 'number' && v > 0)) {
      throw new Error(`windowHoursBySeverity 坏配置: ${k}`);
    }
  }

  const problems: string[] = [];
  const compromised: string[] = [];
  const reappeared: string[] = [];
  const unauthorized: string[] = [];
  const notRestored: string[] = [];
  const outOfOrder: string[] = [];
  const broken: string[] = [];
  const redoInvalid: string[] = [];
  const expired: string[] = [];
  const depthExceeded: string[] = [];
  const incomplete: string[] = [];

  const events = [...c.events].sort((a, b) => a.seq - b.seq);
  const seenSeq = new Set<number>();
  const seenEvent = new Set<string>();
  let lastTime = -Infinity;
  for (const e of events) {
    if (!Number.isInteger(e.seq) || e.seq < 1) throw new Error(`seq 坏: ${e.eventId}`);
    if (seenSeq.has(e.seq)) throw new Error(`seq 重复不双计: ${e.seq}`);
    seenSeq.add(e.seq);
    if (seenEvent.has(e.eventId)) throw new Error(`eventId 重复不双计: ${e.eventId}`);
    seenEvent.add(e.eventId);
    if (e.assetId !== c.assetId) throw new Error(`异资产混入撤回账: ${e.eventId}`);
    if (!AUTO_ACQUIRE_UNDO_KINDS.includes(e.kind)) throw new Error(`kind 未知: ${e.kind}`);
    if (!DIGEST_RE.test(e.digest)) throw new Error(`digest 形坏: ${e.eventId}`);
    const t = parseTime(e.occurredAt, e.eventId);
    if (t > now.getTime()) throw new Error(`事件时刻在未来: ${e.eventId}`);
    if (t < lastTime) broken.push(`时刻倒退:${e.eventId}`);
    lastTime = Math.max(lastTime, t);
    if (e.reappearanceSignal) reappeared.push(`复发信号:${e.eventId}`);
  }
  if (c.declaredEventCount != null && c.declaredEventCount !== events.length) {
    problems.push(`声明件数不对版:${c.declaredEventCount}!=${events.length}`);
  }
  if (c.declaredFingerprint != null && c.declaredFingerprint !== fingerprint(c)) {
    compromised.push('声明指纹不对版');
  }

  const stack: ActionRec[] = [];
  const byId = new Map<string, ActionRec>();
  const redoStack: ActionRec[] = [];
  let redoInvalidated = false;
  let undoneCount = 0;
  let consecutiveUndos = 0;
  let maxConsecutiveUndos = 0;
  let verificationCount = 0;
  let sawUndo = false;
  const undoActors = new Set<string>();
  const actionActors = new Set<string>();

  const stackTopDigest = (): string | null => {
    const top = stack[stack.length - 1];
    return top ? top.afterDigest : null;
  };

  for (const e of events) {
    const t = parseTime(e.occurredAt, e.eventId);
    if (e.kind === 'apply') {
      consecutiveUndos = 0;
      if (!e.actionId || !e.targetRef || !e.beforeDigest || e.reversible == null || !e.severity) {
        incomplete.push(`apply 缺件:${e.eventId}`);
        continue;
      }
      if (!DIGEST_RE.test(e.beforeDigest)) throw new Error(`beforeDigest 形坏: ${e.eventId}`);
      if (!SEVERITIES.includes(e.severity)) throw new Error(`severity 未知: ${e.eventId}`);
      if (e.beforeDigest === e.digest) throw new Error(`空转动作改前=改后: ${e.eventId}`);
      if (byId.has(e.actionId)) throw new Error(`动作号重复不双计: ${e.actionId}`);
      if (!e.evidenceRef) incomplete.push(`apply 缺证据引用:${e.eventId}`);
      const rec: ActionRec = {
        actionId: e.actionId, actorId: e.actorId,
        beforeDigest: e.beforeDigest, afterDigest: e.digest,
        reversible: e.reversible, legalHold: !!e.legalHold,
        userFacing: !!e.userFacing, severity: e.severity,
        appliedAt: t, undone: false,
      };
      byId.set(rec.actionId, rec);
      stack.push(rec);
      actionActors.add(e.actorId);
      if (redoStack.length > 0) {
        redoInvalidated = true;
        redoStack.length = 0;
      }
    } else if (e.kind === 'undo') {
      sawUndo = true;
      undoActors.add(e.actorId);
      const target = e.targetActionId ? byId.get(e.targetActionId) : undefined;
      if (!e.targetActionId || !target) {
        broken.push(`undo 指不存在动作:${e.eventId}`);
        continue;
      }
      if (target.undone) {
        broken.push(`undo 已撤动作:${target.actionId}`);
        continue;
      }
      const top = stack[stack.length - 1];
      if (!top) {
        broken.push(`栈空还 undo:${e.eventId}`);
        continue;
      }
      if (top.actionId !== target.actionId) {
        outOfOrder.push(`乱序 undo 非栈顶:${target.actionId} 栈顶=${top.actionId}`);
        continue;
      }
      if (!target.reversible) unauthorized.push(`不可逆动作 undo 恒禁:${target.actionId}`);
      if (target.legalHold) unauthorized.push(`法律保留 undo 恒禁:${target.actionId}`);
      if (target.userFacing && !e.membershipSwitchRef) {
        unauthorized.push(`用户面 undo 缺会员开关引用:${target.actionId}`);
      }
      if (target.severity === 'high' || target.severity === 'critical') {
        const refs = e.approvalRefs ?? [];
        const approvers = e.approverIds ?? [];
        if (refs.length === 0 || !e.commanderApproved) {
          unauthorized.push(`${target.severity} undo 缺指挥官批准:${target.actionId}`);
        }
        if (target.severity === 'critical' && (refs.length < 2 || new Set(approvers).size < 2)) {
          unauthorized.push(`critical undo 须双批:${target.actionId}`);
        }
        if (approvers.includes(target.actorId)) {
          unauthorized.push(`批准人是原动作人:${target.actionId}`);
        }
        if (e.actorId === target.actorId) {
          unauthorized.push(`high 以上自做自撤不采信:${target.actionId}`);
        }
      }
      const windowH = config.windowHoursBySeverity?.[target.severity];
      if (windowH === undefined) {
        incomplete.push(`undo 窗口未注入不垫判定:${target.severity}`);
      } else if ((t - target.appliedAt) / 3_600_000 > windowH) {
        expired.push(`undo 超窗:${target.actionId}`);
      }
      if (!e.evidenceRef) incomplete.push(`undo 缺证据引用:${e.eventId}`);
      if (e.digest !== target.beforeDigest) {
        notRestored.push(`undo 实查不等于改前:${target.actionId}`);
      }
      stack.pop();
      target.undone = true;
      undoneCount++;
      consecutiveUndos++;
      maxConsecutiveUndos = Math.max(maxConsecutiveUndos, consecutiveUndos);
      if (config.maxUndoDepth !== undefined && consecutiveUndos > config.maxUndoDepth) {
        depthExceeded.push(`连续 undo 深度超限:${consecutiveUndos}>${config.maxUndoDepth}`);
      }
      redoStack.push(target);
    } else if (e.kind === 'redo') {
      consecutiveUndos = 0;
      const target = e.targetActionId ? byId.get(e.targetActionId) : undefined;
      if (!e.targetActionId || !target) {
        broken.push(`redo 指不存在动作:${e.eventId}`);
        continue;
      }
      if (redoInvalidated) {
        redoInvalid.push(`新动作后 redo 已失效:${target.actionId}`);
        continue;
      }
      const top = redoStack[redoStack.length - 1];
      if (!top || top.actionId !== target.actionId || !target.undone) {
        redoInvalid.push(`redo 非最近已撤动作:${target.actionId}`);
        continue;
      }
      if (e.digest !== target.afterDigest) {
        notRestored.push(`redo 实查不等于改后:${target.actionId}`);
      }
      if (!e.evidenceRef) incomplete.push(`redo 缺证据引用:${e.eventId}`);
      redoStack.pop();
      target.undone = false;
      undoneCount--;
      stack.push(target);
    } else {
      // verify
      if (actionActors.has(e.actorId) || undoActors.has(e.actorId)) {
        unauthorized.push(`核验人不独立:${e.eventId}`);
      }
      if (!e.evidenceRef) incomplete.push(`verify 缺证据引用:${e.eventId}`);
      if (e.checklistTotal == null || e.checklistPassed == null
        || e.checklistTotal < 1 || e.checklistPassed !== e.checklistTotal) {
        incomplete.push(`verify 清单未全过:${e.eventId}`);
      }
      const topDigest = stackTopDigest();
      const expected = topDigest ?? (redoStack[redoStack.length - 1]?.beforeDigest ?? null);
      if (expected !== null && e.digest !== expected) {
        reappeared.push(`verify 实查栈顶不符:${e.eventId}`);
      }
      verificationCount++;
    }
  }

  const last = events[events.length - 1];
  const stale = !!last && config.maxAgeDays !== undefined
    && (now.getTime() - parseTime(last.occurredAt, last.eventId)) / 86_400_000 > config.maxAgeDays;
  if (config.minVerifications === undefined) incomplete.push('核验次数下限未注入不下 complete');
  else if (sawUndo && verificationCount < config.minVerifications) {
    incomplete.push(`核验次数不足:${verificationCount}<${config.minVerifications}`);
  }

  let verdict: AutoAcquireUndoVerdict;
  if (compromised.length) verdict = 'compromised';
  else if (reappeared.length) verdict = 'reappeared';
  else if (unauthorized.length) verdict = 'unauthorized';
  else if (notRestored.length) verdict = 'not-restored';
  else if (outOfOrder.length) verdict = 'out-of-order';
  else if (broken.length) verdict = 'broken-stack';
  else if (redoInvalid.length) verdict = 'redo-invalidated';
  else if (events.length === 0 || byId.size === 0) verdict = 'insufficient-data';
  else if (expired.length) verdict = 'expired-window';
  else if (depthExceeded.length) verdict = 'depth-exceeded';
  else if (stale) verdict = 'stale';
  else if (incomplete.length || problems.length) verdict = 'incomplete';
  else if (!sawUndo) verdict = 'applied';
  else if (verificationCount === 0) verdict = 'undone-unverified';
  else verdict = 'complete';

  const allProblems = [
    ...compromised, ...reappeared, ...unauthorized, ...notRestored,
    ...outOfOrder, ...broken, ...redoInvalid, ...expired,
    ...depthExceeded, ...incomplete, ...problems,
  ];
  const enabled = config.enabled === true;
  return {
    caseId: c.caseId, assetId: c.assetId, verdict,
    passed: enabled && verdict === 'complete',
    undoAllowed: enabled && verdict === 'complete',
    stackDepth: stack.length, undoneCount,
    redoableCount: redoStack.length, verificationCount,
    problems: allProblems,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function summarizeAutoAcquireUndo(
  cases: readonly AutoAcquireUndoCase[],
  config: AutoAcquireUndoConfig = {},
  now: Date = new Date(),
): AutoAcquireUndoSummary {
  const assessments = cases.map((c) => assessAutoAcquireUndo(c, config, now));
  const seen = new Map<string, number>();
  for (const c of cases) seen.set(c.assetId, (seen.get(c.assetId) ?? 0) + 1);
  const duplicateAssets = [...seen.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const complete = assessments.filter((a) => a.verdict === 'complete').length;
  const failed = assessments.filter((a) => [
    'compromised', 'reappeared', 'unauthorized', 'not-restored',
    'out-of-order', 'broken-stack', 'redo-invalidated',
  ].includes(a.verdict)).length;
  const enabled = config.enabled === true;
  return {
    total: cases.length, complete,
    inProgress: cases.length - complete - failed, failed,
    coverage: config.coverageDenominator ? complete / config.coverageDenominator : null,
    passed: enabled && cases.length > 0 && complete === cases.length && duplicateAssets.length === 0,
    duplicateAssets, assessments,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertAutoAcquireUndoClear(
  cases: readonly AutoAcquireUndoCase[],
  config: AutoAcquireUndoConfig = {},
  now: Date = new Date(),
): void {
  const s = summarizeAutoAcquireUndo(cases, config, now);
  if (!s.passed) {
    throw new Error(`撤回账未干净通过: complete=${s.complete}/${s.total} duplicate=${s.duplicateAssets.join(',')}`);
  }
}
