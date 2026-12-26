// 意义引擎自动化隔离放行口径 · 真接线新功能片 (liudi-new-s5w201-1225, 2026-12-25)
//
// 管"可疑对象从隔离到重新放回下游的放行裁决本身":与隔离片分工——
// 隔离片管对象为什么被拦、案子怎么处置,本片管放行这一道门:
// 申请→独立复核→分级审批→分段放行→放行后观察期→复发撤销,
// 查清才放、放了还要盯,绝不拿"隔离够久了"当查清。
// - 申请先行:首件须 request 登记隔离案引用+隔离人+隔离时刻+理由
//   六类+严重度四档+载荷摘要;申请人不得是隔离人(自隔自放不采信),
//   法律保留(legalHold)对象恒禁放行,申请即点名。放行范围只认
//   下游四段 lake→catalog→send-judge→user 且须为连续前缀——线是
//   总线接会员系统给用户使用的,不许跳过入湖/目录卡/送判直放用户面,
//   跳段范围逐件点名 broken。
// - 复核独立:verify 人不得是申请人/隔离人,须证据+核验清单全过
//   (checklistPassed=checklistTotal 且非空,任一未过逐件点名);
//   复核实查摘要与申请摘要不符、或周期内载荷摘要变更,判
//   compromised 优先一切——放行途中换了载荷等于没查过,须重新隔离。
//   复核证据有有效期(可配),过期复核撑不起今天的放行。
// - 审批分级:approve 人不得是申请人/复核人;low/medium 一人批,
//   high 须指挥官批,critical 须双批且含指挥官,批数不足判
//   incomplete 不垫判定。批准有有效窗(可配),过期批准放行判 expired。
// - 最短隔离期:按严重度可配注入,未注入该档判 incomplete 不垫数;
//   未满期急放逐件点名 early-release。放行 release 须批准引用+
//   会员开关引用(没开关不许放行)+范围与批准范围全等,放行人
//   不得是申请人;未批先放、范围放大逐件点名 broken。
// - 放行后观察期:release 不是闭环,判 probation;须独立 monitor
//   盯满可配次数+观察时长(未注入不下 complete 结论),自盯不计数;
//   观察期出现复发信号(relapseSignal)或 revoke 撤销,判 revoked
//   优先,对象须回隔离,旧放行不算数。撤销后可新开一轮申请,
//   放行轮次封顶可配,超限点名;complete 后再申请点名 after-complete。
// - 没盯满不冒充闭环:未放行判 held、放行未盯满判 probation,
//   passed 恒 false;只有复核/审批/范围/开关全对版且观察期干净
//   盯满才 complete。覆盖分母未注入恒 null 不垫;声明件数/指纹
//   重算对版;凭证字段直接抛,只记引用不记值。批量同资产双案
//   逐件点名,不双计。
// - 判定分开:篡改 compromised > 复发撤销 revoked > 越权
//   unauthorized > 断链 broken-chain > 件数不足 insufficient-data
//   > 批准/复核过期 expired > 太旧 stale > 缺件/批数/急放/轮次
//   超限 incomplete > 未放行 held > 观察期 probation > 干净
//   放行盯满 complete。门槛全可配,坏配置抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常
//   但 releaseAllowed 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读放行账不真跑、不真放、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进放行账。

export type AutoAcquireQuarantineReleaseEventKind =
  | 'request' | 'verify' | 'approve' | 'release' | 'monitor' | 'revoke';

export const AUTO_ACQUIRE_QUARANTINE_RELEASE_KINDS: readonly AutoAcquireQuarantineReleaseEventKind[] = [
  'request', 'verify', 'approve', 'release', 'monitor', 'revoke',
];

export type AutoAcquireQuarantineReleaseReason =
  | 'poison-payload' | 'schema-drift' | 'license-violation'
  | 'checksum-mismatch' | 'injection-suspect' | 'official-mismatch';

export type AutoAcquireQuarantineReleaseSeverity = 'low' | 'medium' | 'high' | 'critical';

/** 下游四段顺序写死:入湖→目录卡→送判→用户面,放行范围须为连续前缀。 */
export type AutoAcquireQuarantineReleaseScope = 'lake' | 'catalog' | 'send-judge' | 'user';

export const AUTO_ACQUIRE_QUARANTINE_RELEASE_SCOPES: readonly AutoAcquireQuarantineReleaseScope[] = [
  'lake', 'catalog', 'send-judge', 'user',
];

const REASONS: AutoAcquireQuarantineReleaseReason[] = [
  'poison-payload', 'schema-drift', 'license-violation',
  'checksum-mismatch', 'injection-suspect', 'official-mismatch',
];
const SEVERITIES: AutoAcquireQuarantineReleaseSeverity[] = ['low', 'medium', 'high', 'critical'];

export interface AutoAcquireQuarantineReleaseEvent {
  seq: number;
  eventId: string;
  assetId: string;
  kind: AutoAcquireQuarantineReleaseEventKind;
  actorId: string;
  /** 审批人角色;high/critical 须含 commander。 */
  actorRole?: 'operator' | 'verifier' | 'commander' | null;
  occurredAt: string;
  /** 载荷摘要 64 位十六进制;同一放行周期内恒不变。 */
  digest: string;
  /** 复核/观察实查摘要;与声明不符判篡改。 */
  observedDigest?: string | null;
  evidenceRef?: string | null;
  /** request 必填:隔离案引用/隔离人/隔离时刻/理由/严重度。 */
  quarantineCaseRef?: string | null;
  quarantinedBy?: string | null;
  quarantinedAt?: string | null;
  reason?: AutoAcquireQuarantineReleaseReason | null;
  severity?: AutoAcquireQuarantineReleaseSeverity | null;
  legalHold?: boolean | null;
  /** request/approve/release 的放行范围;三处须全等且为连续前缀。 */
  scope?: readonly AutoAcquireQuarantineReleaseScope[] | null;
  /** verify 核验清单:须非空且全过。 */
  checklistPassed?: number | null;
  checklistTotal?: number | null;
  /** release 必填:批准引用+会员开关引用,没开关不许放行。 */
  approvalRef?: string | null;
  membershipSwitchRef?: string | null;
  /** monitor 复发信号;true 即判 revoked 须回隔离。 */
  relapseSignal?: boolean | null;
}

export interface AutoAcquireQuarantineReleaseCase {
  caseId: string;
  assetId: string;
  applicantId: string;
  events: readonly AutoAcquireQuarantineReleaseEvent[];
  declaredEventCount?: number | null;
  declaredFingerprint?: string | null;
}

export interface AutoAcquireQuarantineReleaseConfig {
  enabled?: boolean;
  /** 放行前最少独立复核次数。 */
  minVerifications?: number;
  /** 放行后观察期最少独立盯守次数。 */
  minMonitors?: number;
  /** 按严重度最短隔离小时;该档未注入判 incomplete 不垫数。 */
  minHoldHoursBySeverity?: Partial<Record<AutoAcquireQuarantineReleaseSeverity, number>> | null;
  /** 复核证据有效小时;未注入不判定。 */
  verifyValidHours?: number | null;
  /** 批准有效小时;未注入不判定。 */
  approvalValidHours?: number | null;
  /** 放行后观察期小时;未注入不下 complete 结论。 */
  probationHours?: number | null;
  /** 放行轮次封顶;未注入不判定。 */
  maxReleaseCycles?: number | null;
  maxGapHours?: number;
  staleHours?: number;
  /** 覆盖分母;未注入恒 null 不垫。 */
  expectedEventCount?: number | null;
  now?: string;
}

export type AutoAcquireQuarantineReleaseVerdict =
  | 'compromised' | 'revoked' | 'unauthorized' | 'broken-chain'
  | 'insufficient-data' | 'expired' | 'stale' | 'incomplete'
  | 'held' | 'probation' | 'complete';

export interface AutoAcquireQuarantineReleaseResult {
  caseId: string;
  assetId: string;
  verdict: AutoAcquireQuarantineReleaseVerdict;
  eventCount: number;
  cycleCount: number;
  verifyCount: number;
  approvalCount: number;
  requiredApprovals: number;
  monitorCount: number;
  released: boolean;
  releasedScope: AutoAcquireQuarantineReleaseScope[];
  coverage: number | null;
  missingSeqs: number[];
  compromisedEventIds: string[];
  revokedEventIds: string[];
  unauthorizedEventIds: string[];
  brokenEventIds: string[];
  missingRefEventIds: string[];
  checklistFailedEventIds: string[];
  earlyReleaseEventIds: string[];
  expiredEventIds: string[];
  gapEventIds: string[];
  afterCompleteEventIds: string[];
  approvalsShort: boolean;
  holdGateMissing: boolean;
  probationGateMissing: boolean;
  cyclesOverLimit: boolean;
  declaredMismatch: boolean;
  fingerprint: string;
  fingerprintMismatch: boolean;
  releaseAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireQuarantineReleaseSummary {
  caseCount: number;
  verdictCounts: Record<AutoAcquireQuarantineReleaseVerdict, number>;
  duplicateAssetIds: string[];
  passedCaseIds: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/;
const CREDENTIAL_KEY_RE = /(token|secret|password|passwd|api[_-]?key|credential|private[_-]?key)/i;
const HOUR_MS = 3600_000;

function parseTime(value: string, label: string): number {
  const t = Date.parse(value);
  if (!Number.isFinite(t)) throw new Error(`${label} 不是合法时刻: ${value}`);
  return t;
}

function assertNoCredentialFields(event: AutoAcquireQuarantineReleaseEvent): void {
  for (const key of Object.keys(event)) {
    if (CREDENTIAL_KEY_RE.test(key)) {
      throw new Error(`隔离放行事件 ${event.eventId} 含凭证字段 ${key},只记引用不记值`);
    }
  }
}

function fnv1a(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

export function autoAcquireQuarantineReleaseFingerprint(
  events: readonly AutoAcquireQuarantineReleaseEvent[],
): string {
  const body = [...events]
    .sort((a, b) => a.seq - b.seq)
    .map((e) => [e.seq, e.eventId, e.kind, e.actorId, e.digest, (e.scope ?? []).join('+')].join('|'))
    .join('\n');
  return fnv1a(body);
}

function isScopePrefix(scope: readonly AutoAcquireQuarantineReleaseScope[]): boolean {
  if (scope.length === 0 || scope.length > AUTO_ACQUIRE_QUARANTINE_RELEASE_SCOPES.length) return false;
  return scope.every((s, i) => s === AUTO_ACQUIRE_QUARANTINE_RELEASE_SCOPES[i]);
}

function sameScope(
  a: readonly AutoAcquireQuarantineReleaseScope[],
  b: readonly AutoAcquireQuarantineReleaseScope[],
): boolean {
  return a.length === b.length && a.every((s, i) => s === b[i]);
}

export function evaluateAutoAcquireQuarantineRelease(
  input: AutoAcquireQuarantineReleaseCase,
  config: AutoAcquireQuarantineReleaseConfig = {},
): AutoAcquireQuarantineReleaseResult {
  const enabled = config.enabled ?? false;
  const minVerifications = config.minVerifications ?? 1;
  const minMonitors = config.minMonitors ?? 2;
  const maxGapHours = config.maxGapHours ?? 72;
  const staleHours = config.staleHours ?? 168;
  const now = config.now ? parseTime(config.now, 'now') : Date.now();

  if (!Number.isInteger(minVerifications) || minVerifications < 0) throw new Error('minVerifications 须为非负整数');
  if (!Number.isInteger(minMonitors) || minMonitors < 0) throw new Error('minMonitors 须为非负整数');
  if (!(maxGapHours > 0) || !(staleHours > 0)) throw new Error('间隔/陈旧门槛须为正数');
  for (const [label, v] of [
    ['verifyValidHours', config.verifyValidHours],
    ['approvalValidHours', config.approvalValidHours],
    ['probationHours', config.probationHours],
  ] as const) {
    if (v != null && !(v > 0)) throw new Error(`${label} 须为正数`);
  }
  if (config.maxReleaseCycles != null && (!Number.isInteger(config.maxReleaseCycles) || config.maxReleaseCycles < 1)) {
    throw new Error('maxReleaseCycles 须为正整数');
  }
  if (config.expectedEventCount != null && config.expectedEventCount < 1) {
    throw new Error('expectedEventCount 须为正数');
  }
  if (config.minHoldHoursBySeverity != null) {
    for (const sev of SEVERITIES) {
      const v = config.minHoldHoursBySeverity[sev];
      if (v != null && !(v >= 0)) throw new Error(`minHoldHoursBySeverity.${sev} 须为非负数`);
    }
  }

  const events = [...input.events];
  const seenSeq = new Set<number>();
  const seenEventId = new Set<string>();
  for (const event of events) {
    assertNoCredentialFields(event);
    if (event.assetId !== input.assetId) throw new Error(`事件 ${event.eventId} assetId 与案不符`);
    if (!AUTO_ACQUIRE_QUARANTINE_RELEASE_KINDS.includes(event.kind)) {
      throw new Error(`事件 ${event.eventId} 种类不认识: ${event.kind}`);
    }
    if (!DIGEST_RE.test(event.digest)) throw new Error(`事件 ${event.eventId} digest 须 64 位十六进制`);
    if (event.observedDigest != null && !DIGEST_RE.test(event.observedDigest)) {
      throw new Error(`事件 ${event.eventId} observedDigest 须 64 位十六进制`);
    }
    if (event.reason != null && !REASONS.includes(event.reason)) {
      throw new Error(`事件 ${event.eventId} reason 不认识: ${event.reason}`);
    }
    if (event.severity != null && !SEVERITIES.includes(event.severity)) {
      throw new Error(`事件 ${event.eventId} severity 不认识: ${event.severity}`);
    }
    if (seenSeq.has(event.seq)) throw new Error(`重复 seq ${event.seq} 不双计`);
    if (seenEventId.has(event.eventId)) throw new Error(`重复 eventId ${event.eventId} 不双计`);
    seenSeq.add(event.seq);
    seenEventId.add(event.eventId);
  }
  events.sort((a, b) => a.seq - b.seq);

  const missingSeqs: number[] = [];
  if (events.length > 0) {
    const maxSeq = events[events.length - 1].seq;
    for (let s = events[0].seq; s <= maxSeq; s += 1) {
      if (!seenSeq.has(s)) missingSeqs.push(s);
    }
  }

  const compromised: string[] = [];
  const revokedIds: string[] = [];
  const unauthorized: string[] = [];
  const broken: string[] = [];
  const missingRef: string[] = [];
  const checklistFailed: string[] = [];
  const earlyRelease: string[] = [];
  const expired: string[] = [];
  const gaps: string[] = [];
  const afterComplete: string[] = [];

  // 当前放行周期状态;撤销后新 request 开新一轮。
  let cycleCount = 0;
  let cycleOpen = false;
  let cycleDigest: string | null = null;
  let requester: string | null = null;
  let quarantinedBy: string | null = null;
  let quarantinedAt: number | null = null;
  let severity: AutoAcquireQuarantineReleaseSeverity | null = null;
  let legalHold = false;
  let requestedScope: AutoAcquireQuarantineReleaseScope[] = [];
  let verifiers = new Set<string>();
  let verifyCount = 0;
  let lastVerifyAt: number | null = null;
  let approvers = new Set<string>();
  let commanderApproved = false;
  let approvalCount = 0;
  let lastApproveAt: number | null = null;
  let approvedScope: AutoAcquireQuarantineReleaseScope[] | null = null;
  let released = false;
  let releasedAt: number | null = null;
  let releaser: string | null = null;
  let releasedScope: AutoAcquireQuarantineReleaseScope[] = [];
  let monitorCount = 0;
  let lastMonitorAt: number | null = null;
  let cycleRevoked = false;
  let everCompleted = false;
  let holdGateMissing = false;
  let prevAt: number | null = null;

  const requiredApprovalsFor = (sev: AutoAcquireQuarantineReleaseSeverity | null): number =>
    sev === 'critical' ? 2 : 1;

  for (const event of events) {
    const at = parseTime(event.occurredAt, `事件 ${event.eventId} occurredAt`);
    if (at > now) throw new Error(`事件 ${event.eventId} 时刻在未来`);
    if (prevAt != null) {
      if (at < prevAt) throw new Error(`事件 ${event.eventId} 时刻倒退`);
      if (at - prevAt > maxGapHours * HOUR_MS) gaps.push(event.eventId);
    }
    prevAt = at;
    if (!event.evidenceRef) missingRef.push(event.eventId);
    if (event.observedDigest != null && event.observedDigest !== event.digest) {
      compromised.push(event.eventId);
    }
    if (cycleOpen && cycleDigest != null && event.kind !== 'request' && event.digest !== cycleDigest) {
      compromised.push(event.eventId);
    }
    if (everCompleted && event.kind === 'request') afterComplete.push(event.eventId);

    switch (event.kind) {
      case 'request': {
        if (cycleOpen && !cycleRevoked) broken.push(event.eventId);
        cycleCount += 1;
        cycleOpen = true;
        cycleRevoked = false;
        cycleDigest = event.digest;
        requester = event.actorId;
        quarantinedBy = event.quarantinedBy ?? null;
        quarantinedAt = event.quarantinedAt ? parseTime(event.quarantinedAt, `事件 ${event.eventId} quarantinedAt`) : null;
        severity = event.severity ?? null;
        legalHold = event.legalHold === true;
        requestedScope = [...(event.scope ?? [])];
        verifiers = new Set();
        verifyCount = 0;
        lastVerifyAt = null;
        approvers = new Set();
        commanderApproved = false;
        approvalCount = 0;
        lastApproveAt = null;
        approvedScope = null;
        released = false;
        releasedAt = null;
        releaser = null;
        releasedScope = [];
        monitorCount = 0;
        lastMonitorAt = null;
        if (!event.quarantineCaseRef || !event.quarantinedBy || !event.quarantinedAt
          || !event.reason || !event.severity) missingRef.push(event.eventId);
        if (quarantinedBy != null && event.actorId === quarantinedBy) unauthorized.push(event.eventId);
        if (!isScopePrefix(requestedScope)) broken.push(event.eventId);
        if (legalHold) broken.push(event.eventId);
        if (quarantinedAt != null && at < quarantinedAt) broken.push(event.eventId);
        break;
      }
      case 'verify': {
        if (!cycleOpen || cycleRevoked || released) broken.push(event.eventId);
        if (event.actorId === requester || event.actorId === quarantinedBy) {
          unauthorized.push(event.eventId);
        } else if (
          event.checklistTotal != null && event.checklistTotal > 0
          && event.checklistPassed === event.checklistTotal
        ) {
          if (!verifiers.has(event.actorId)) {
            verifiers.add(event.actorId);
            verifyCount += 1;
          }
          lastVerifyAt = at;
        } else {
          checklistFailed.push(event.eventId);
        }
        break;
      }
      case 'approve': {
        if (!cycleOpen || cycleRevoked || released) broken.push(event.eventId);
        if (verifyCount < minVerifications) broken.push(event.eventId);
        if (config.verifyValidHours != null && lastVerifyAt != null
          && at - lastVerifyAt > config.verifyValidHours * HOUR_MS) expired.push(event.eventId);
        if (event.actorId === requester || verifiers.has(event.actorId)) {
          unauthorized.push(event.eventId);
        } else if (!approvers.has(event.actorId)) {
          approvers.add(event.actorId);
          approvalCount += 1;
          if (event.actorRole === 'commander') commanderApproved = true;
          lastApproveAt = at;
          approvedScope = [...(event.scope ?? requestedScope)];
          if (!isScopePrefix(approvedScope) || !sameScope(approvedScope, requestedScope)) {
            broken.push(event.eventId);
          }
        }
        break;
      }
      case 'release': {
        if (!cycleOpen || cycleRevoked || released) broken.push(event.eventId);
        if (legalHold) broken.push(event.eventId);
        const need = requiredApprovalsFor(severity);
        if (approvalCount < need) broken.push(event.eventId);
        if ((severity === 'high' || severity === 'critical') && !commanderApproved) {
          broken.push(event.eventId);
        }
        if (config.approvalValidHours != null && lastApproveAt != null
          && at - lastApproveAt > config.approvalValidHours * HOUR_MS) expired.push(event.eventId);
        if (!event.approvalRef || !event.membershipSwitchRef) missingRef.push(event.eventId);
        const scope = [...(event.scope ?? [])];
        if (!isScopePrefix(scope) || (approvedScope != null && !sameScope(scope, approvedScope))) {
          broken.push(event.eventId);
        }
        if (event.actorId === requester) unauthorized.push(event.eventId);
        const minHold = severity != null ? config.minHoldHoursBySeverity?.[severity] : undefined;
        if (minHold == null) {
          holdGateMissing = true;
        } else if (quarantinedAt != null && at - quarantinedAt < minHold * HOUR_MS) {
          earlyRelease.push(event.eventId);
        }
        released = true;
        releasedAt = at;
        releaser = event.actorId;
        releasedScope = scope;
        break;
      }
      case 'monitor': {
        if (!cycleOpen || !released || cycleRevoked) broken.push(event.eventId);
        if (event.relapseSignal === true) {
          revokedIds.push(event.eventId);
          cycleRevoked = true;
          released = false;
        } else if (event.actorId === releaser || event.actorId === requester) {
          unauthorized.push(event.eventId);
        } else {
          monitorCount += 1;
          lastMonitorAt = at;
          if (monitorCount >= minMonitors && releasedAt != null
            && config.probationHours != null
            && at - releasedAt >= config.probationHours * HOUR_MS) everCompleted = true;
        }
        break;
      }
      case 'revoke': {
        if (!cycleOpen || !released || cycleRevoked) broken.push(event.eventId);
        revokedIds.push(event.eventId);
        cycleRevoked = true;
        released = false;
        break;
      }
      default:
        break;
    }
  }

  const requiredApprovals = requiredApprovalsFor(severity);
  const approvalsShort = cycleOpen && !released && !cycleRevoked && approvalCount < requiredApprovals;
  const probationGateMissing = released && config.probationHours == null;
  const probationElapsed = released && releasedAt != null && config.probationHours != null
    && lastMonitorAt != null && lastMonitorAt - releasedAt >= config.probationHours * HOUR_MS;
  const probationDone = released && monitorCount >= minMonitors && probationElapsed;
  if (probationDone) everCompleted = true;
  const cyclesOverLimit = config.maxReleaseCycles != null && cycleCount > config.maxReleaseCycles;
  const lastAt = events.length > 0 ? parseTime(events[events.length - 1].occurredAt, 'last') : null;
  const stale = lastAt != null && now - lastAt > staleHours * HOUR_MS && !probationDone;
  const fingerprint = autoAcquireQuarantineReleaseFingerprint(events);
  const declaredMismatch = input.declaredEventCount != null && input.declaredEventCount !== events.length;
  const fingerprintMismatch = input.declaredFingerprint != null && input.declaredFingerprint !== fingerprint;
  const coverage = config.expectedEventCount != null
    ? Math.min(1, events.length / config.expectedEventCount)
    : null;

  const uniq = (xs: string[]): string[] => [...new Set(xs)];
  let verdict: AutoAcquireQuarantineReleaseVerdict;
  if (compromised.length > 0) verdict = 'compromised';
  else if (cycleRevoked) verdict = 'revoked';
  else if (unauthorized.length > 0) verdict = 'unauthorized';
  else if (broken.length > 0 || afterComplete.length > 0) verdict = 'broken-chain';
  else if (events.length === 0 || cycleCount === 0) verdict = 'insufficient-data';
  else if (expired.length > 0) verdict = 'expired';
  else if (stale) verdict = 'stale';
  else if (
    missingRef.length > 0 || checklistFailed.length > 0 || earlyRelease.length > 0
    || gaps.length > 0 || missingSeqs.length > 0 || holdGateMissing
    || cyclesOverLimit || declaredMismatch || fingerprintMismatch
    || (released && probationGateMissing)
    || (!released && verifyCount < minVerifications)
  ) verdict = 'incomplete';
  else if (!released) verdict = 'held';
  else if (!probationDone) verdict = 'probation';
  else verdict = 'complete';

  const passed = enabled && verdict === 'complete';
  return {
    caseId: input.caseId,
    assetId: input.assetId,
    verdict,
    eventCount: events.length,
    cycleCount,
    verifyCount,
    approvalCount,
    requiredApprovals,
    monitorCount,
    released,
    releasedScope,
    coverage,
    missingSeqs,
    compromisedEventIds: uniq(compromised),
    revokedEventIds: uniq(revokedIds),
    unauthorizedEventIds: uniq(unauthorized),
    brokenEventIds: uniq(broken),
    missingRefEventIds: uniq(missingRef),
    checklistFailedEventIds: uniq(checklistFailed),
    earlyReleaseEventIds: uniq(earlyRelease),
    expiredEventIds: uniq(expired),
    gapEventIds: uniq(gaps),
    afterCompleteEventIds: uniq(afterComplete),
    approvalsShort,
    holdGateMissing,
    probationGateMissing,
    cyclesOverLimit,
    declaredMismatch,
    fingerprint,
    fingerprintMismatch,
    releaseAllowed: enabled && cycleOpen && !released && !cycleRevoked && !legalHold
      && verifyCount >= minVerifications && approvalCount >= requiredApprovals
      && (severity !== 'high' && severity !== 'critical' || commanderApproved)
      && compromised.length === 0 && unauthorized.length === 0 && broken.length === 0
      && missingRef.length === 0 && checklistFailed.length === 0 && expired.length === 0,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function summarizeAutoAcquireQuarantineRelease(
  cases: readonly AutoAcquireQuarantineReleaseCase[],
  config: AutoAcquireQuarantineReleaseConfig = {},
): AutoAcquireQuarantineReleaseSummary {
  const verdictCounts: Record<AutoAcquireQuarantineReleaseVerdict, number> = {
    compromised: 0, revoked: 0, unauthorized: 0, 'broken-chain': 0,
    'insufficient-data': 0, expired: 0, stale: 0, incomplete: 0,
    held: 0, probation: 0, complete: 0,
  };
  const seenAssets = new Set<string>();
  const duplicateAssetIds: string[] = [];
  const passedCaseIds: string[] = [];
  for (const c of cases) {
    if (seenAssets.has(c.assetId)) duplicateAssetIds.push(c.assetId);
    seenAssets.add(c.assetId);
    const r = evaluateAutoAcquireQuarantineRelease(c, config);
    verdictCounts[r.verdict] += 1;
    if (r.passed) passedCaseIds.push(c.caseId);
  }
  return {
    caseCount: cases.length,
    verdictCounts,
    duplicateAssetIds: [...new Set(duplicateAssetIds)],
    passedCaseIds,
    passed: cases.length > 0 && duplicateAssetIds.length === 0
      && passedCaseIds.length === cases.length,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertAutoAcquireQuarantineRelease(
  input: AutoAcquireQuarantineReleaseCase,
  config: AutoAcquireQuarantineReleaseConfig = {},
): AutoAcquireQuarantineReleaseResult {
  const result = evaluateAutoAcquireQuarantineRelease(input, config);
  if (!result.passed) {
    throw new Error(`隔离放行未过门: ${result.caseId} verdict=${result.verdict}`);
  }
  return result;
}
