// 意义引擎释放包派发口径 · 真接线新功能片 (liudi-new-s3w119-1225, 2026-12-25)
//
// 建在释放包决策/就绪/解除片之上:决策管 go/no-go 谁拍板,
// 就绪管八维上游结论,本片管派发本身——go 之后包分派给
// 谁、走哪条道、什么窗口、派发人认没认领、重试怎么算,
// 派发就绪不等于已真发出:
// - 派发绑死包:每案须 dispatchCaseId+packetRef+packetDigest
//   (64 位十六进制)+doorCount+备包人+申请人+上游 go 决策
//   引用;摘要坏逐件点名恒挡。派发后包摘要变了(currentDigest
//   不全等)恒挡须重新派发,不拿旧派发罩新包。声称已发出/
//   已送达直接抛:派发只把包分派进发送队列,不等于已发出。
// - 通道只认总线接会员:路线四段写死有序 bus→membership→
//   user-channel,会员段不可跳过不可豁免——线是总线接会员
//   系统给用户使用的,绕会员直达用户恒挡。逐段登记状态
//   pending/done/failed 与时刻+证据,乱序完成(后段 done
//   前段未 done)逐段点名,failed 恒挡,声明段数与逐段数
//   全等、缺段逐段点名、重复段不双计。
// - 派发人认领独立:派发须派发人+指派人+指派时刻,派发人
//   不得是备包人(自备自派不采信);认领须派发人本人带时刻
//   +证据、不得早于指派、超认领时限(可配)判 ack-overdue,
//   未认领明标 awaiting-ack 恒挡——分派了没人认领不算派发
//   就绪。优先级三档登记,critical 派发只许指挥官指派。
// - 窗口与决策时效:发送窗必填且开<关,未到 awaiting-window、
//   已过 window-expired 恒挡,窗口不自动顺延;派发不得晚于
//   上游 go 决策到期(decisionExpiresAt),决策已过期派发恒
//   挡须重新决策。派发就绪到期取窗关与决策到期较小值,临近
//   到期列 dueSoon,过期不自动续。
// - 范围与容量分账:full 派发门数须等于 doorCount,partial
//   未派门数如实报 remainingDoorCount 但整批恒不通过;单次
//   派发门数超容量上限(可配)恒挡须拆批,不一口吞。
// - 重试有界:attempt 从 1 起、封顶可配,重试须带上一派发
//   引用+成因登记,退避时刻未到 awaiting-backoff 恒挡,不
//   无间隔连环重试;幂等键批内唯一、同包只许一笔未终态派
//   发,防重复派发双发。生效未到 awaiting-effective,异议
//   未消恒挡,取代/召回 moot,空批恒不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读
//   照常出数,dispatchClear 恒空、passed 恒 false、断言抛。
//   派发 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本派发模型内在册派发案 0 个,真数未翻。
// 本片只判读释放包派发案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketDispatchRouteStage = 'bus' | 'membership' | 'user-channel';
export type SendPacketDispatchStageState = 'pending' | 'done' | 'failed';
export type SendPacketDispatchPriority = 'normal' | 'high' | 'critical';
export type SendPacketDispatchRetryCause =
  | 'dispatcher-unavailable'
  | 'window-missed'
  | 'downstream-busy'
  | 'route-failed';

export interface SendPacketDispatchConfig {
  /** 释放包派发开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 派发人认领时限小时数,可配;超期 ack-overdue。 */
  ackWithinHours: number;
  /** 单次派发门数容量上限,可配;超限须拆批。 */
  maxDoorsPerDispatch: number;
  /** 派发尝试次数封顶,可配。 */
  maxAttempts: number;
  /** 临近派发到期提醒小时数,可配。 */
  dueSoonHours: number;
}

export const DEFAULT_SEND_PACKET_DISPATCH_CONFIG: SendPacketDispatchConfig = {
  enabled: false,
  ackWithinHours: 4,
  maxDoorsPerDispatch: 208,
  maxAttempts: 3,
  dueSoonHours: 2,
};

export const SEND_PACKET_DISPATCH_SNAPSHOT = {
  snapshotAt: '2026-12-25T18:03:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  dispatchClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export interface SendPacketDispatchRouteLeg {
  stage: SendPacketDispatchRouteStage;
  state: SendPacketDispatchStageState;
  at?: string | null;
  evidenceRef?: string | null;
}

export interface SendPacketDispatchCase {
  dispatchCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  doorCount: number;
  /** 本次派发门数;full 须等于 doorCount。 */
  dispatchDoorCount: number;
  scope: 'full' | 'partial';
  preparedBy: string;
  requestedBy: string;
  /** 上游 go 决策引用;必填,无 go 不许派发。 */
  goDecisionRef?: string | null;
  /** 上游 go 决策到期 ISO;派发不得晚于此。 */
  decisionExpiresAt?: string | null;
  declaredStageCount: number;
  route: SendPacketDispatchRouteLeg[];
  priority: SendPacketDispatchPriority;
  dispatcher?: string | null;
  assignedBy?: string | null;
  assignedAt?: string | null;
  ackBy?: string | null;
  ackAt?: string | null;
  ackEvidenceRef?: string | null;
  windowOpensAt?: string | null;
  windowClosesAt?: string | null;
  idempotencyKey: string;
  attempt?: number;
  previousDispatchRef?: string | null;
  retryCause?: SendPacketDispatchRetryCause | null;
  nextAttemptAt?: string | null;
  effectiveAt?: string | null;
  openObjectionRef?: string | null;
  supersededOrRecalled?: boolean;
  claimedSent?: boolean;
  claimedDelivered?: boolean;
}

export type SendPacketDispatchVerdict =
  | 'dispatch-ready'
  | 'awaiting-window'
  | 'awaiting-ack'
  | 'awaiting-backoff'
  | 'awaiting-effective'
  | 'partial'
  | 'expired'
  | 'moot'
  | 'invalid';

export interface SendPacketDispatchCaseResult {
  dispatchCaseId: string;
  packetRef: string;
  verdict: SendPacketDispatchVerdict;
  blockers: string[];
  missingStages: SendPacketDispatchRouteStage[];
  remainingDoorCount: number;
  dispatchExpiresAt: string | null;
  dueSoon: boolean;
}

export interface SendPacketDispatchSummary {
  enabled: boolean;
  totalCases: number;
  readyCases: number;
  dispatchClear: string[];
  results: SendPacketDispatchCaseResult[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const STAGES: SendPacketDispatchRouteStage[] = ['bus', 'membership', 'user-channel'];
const STATES: SendPacketDispatchStageState[] = ['pending', 'done', 'failed'];
const PRIORITIES: SendPacketDispatchPriority[] = ['normal', 'high', 'critical'];
const RETRY_CAUSES: SendPacketDispatchRetryCause[] = [
  'dispatcher-unavailable',
  'window-missed',
  'downstream-busy',
  'route-failed',
];
const DIGEST_RE = /^[0-9a-f]{64}$/i;
const HOUR_MS = 3600_000;

function parseTime(value: string | null | undefined, label: string): number | null {
  if (value == null || value === '') return null;
  const t = Date.parse(value);
  if (Number.isNaN(t)) throw new Error(`send-packet-dispatch: bad time ${label}=${value}`);
  return t;
}

function validateConfig(config: SendPacketDispatchConfig): void {
  for (const [k, v] of Object.entries(config)) {
    if (k === 'enabled') {
      if (typeof v !== 'boolean') throw new Error('send-packet-dispatch: enabled must be boolean');
    } else if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) {
      throw new Error(`send-packet-dispatch: bad config ${k}=${v}`);
    }
  }
  if (!Number.isInteger(config.maxDoorsPerDispatch) || !Number.isInteger(config.maxAttempts)) {
    throw new Error('send-packet-dispatch: bad integer config');
  }
}

export function summarizeSendPacketDispatch(
  cases: SendPacketDispatchCase[],
  nowIso: string,
  config: SendPacketDispatchConfig = DEFAULT_SEND_PACKET_DISPATCH_CONFIG,
): SendPacketDispatchSummary {
  validateConfig(config);
  const now = parseTime(nowIso, 'now');
  if (now == null) throw new Error('send-packet-dispatch: now required');
  if (!Array.isArray(cases)) throw new Error('send-packet-dispatch: cases must be array');

  const seenCaseIds = new Set<string>();
  const seenPackets = new Set<string>();
  const seenKeys = new Set<string>();
  const results: SendPacketDispatchCaseResult[] = [];

  for (const c of cases) {
    if (!c || typeof c !== 'object') throw new Error('send-packet-dispatch: bad case');
    if (!c.dispatchCaseId || !c.packetRef || !c.preparedBy || !c.requestedBy || !c.idempotencyKey) {
      throw new Error('send-packet-dispatch: case identity fields required');
    }
    if (seenCaseIds.has(c.dispatchCaseId)) throw new Error(`send-packet-dispatch: duplicate case ${c.dispatchCaseId}`);
    seenCaseIds.add(c.dispatchCaseId);
    if (seenPackets.has(c.packetRef)) throw new Error(`send-packet-dispatch: duplicate packet ${c.packetRef}`);
    seenPackets.add(c.packetRef);
    if (seenKeys.has(c.idempotencyKey)) throw new Error(`send-packet-dispatch: duplicate idempotency ${c.idempotencyKey}`);
    seenKeys.add(c.idempotencyKey);
    if (c.claimedSent || c.claimedDelivered) throw new Error('send-packet-dispatch: dispatch is not sent/delivered');
    if (!Number.isInteger(c.doorCount) || c.doorCount <= 0) throw new Error(`send-packet-dispatch: bad doorCount ${c.doorCount}`);
    if (!Number.isInteger(c.dispatchDoorCount) || c.dispatchDoorCount <= 0) throw new Error('send-packet-dispatch: bad dispatchDoorCount');
    if (c.scope !== 'full' && c.scope !== 'partial') throw new Error(`send-packet-dispatch: unknown scope ${c.scope}`);
    if (!PRIORITIES.includes(c.priority)) throw new Error(`send-packet-dispatch: unknown priority ${c.priority}`);
    if (c.retryCause != null && !RETRY_CAUSES.includes(c.retryCause)) throw new Error(`send-packet-dispatch: unknown retryCause ${c.retryCause}`);
    if (!Array.isArray(c.route)) throw new Error('send-packet-dispatch: route must be array');
    if (!Number.isInteger(c.declaredStageCount) || c.declaredStageCount < 0) throw new Error('send-packet-dispatch: bad declaredStageCount');

    const blockers: string[] = [];
    if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) blockers.push('bad-packet-digest');
    if (!c.currentDigest || !DIGEST_RE.test(c.currentDigest)) blockers.push('bad-current-digest');
    else if (c.packetDigest && c.currentDigest.toLowerCase() !== c.packetDigest.toLowerCase()) blockers.push('digest-changed-redispatch');
    if (!c.goDecisionRef) blockers.push('missing-go-decision');

    const decisionExpiresAt = parseTime(c.decisionExpiresAt, 'decisionExpiresAt');
    if (decisionExpiresAt == null) blockers.push('missing-decision-expiry');
    else if (now > decisionExpiresAt) blockers.push('decision-expired-redispatch');

    // route stages ordered, membership mandatory
    if (c.declaredStageCount !== c.route.length) blockers.push('declared-stage-mismatch');
    const seenStages = new Set<string>();
    const stateByStage = new Map<string, SendPacketDispatchStageState>();
    for (const leg of c.route) {
      if (!STAGES.includes(leg.stage)) throw new Error(`send-packet-dispatch: unknown stage ${leg.stage}`);
      if (!STATES.includes(leg.state)) throw new Error(`send-packet-dispatch: unknown state ${leg.state}`);
      if (seenStages.has(leg.stage)) blockers.push(`duplicate-stage:${leg.stage}`);
      seenStages.add(leg.stage);
      stateByStage.set(leg.stage, leg.state);
      if (leg.state === 'pending') blockers.push(`pending:${leg.stage}`);
      if (leg.state === 'failed') blockers.push(`failed:${leg.stage}`);
      if (leg.state === 'done') {
        const at = parseTime(leg.at, `${leg.stage}.at`);
        if (at == null) blockers.push(`missing-stage-at:${leg.stage}`);
        else if (at > now) blockers.push(`future-stage:${leg.stage}`);
        if (!leg.evidenceRef) blockers.push(`missing-stage-evidence:${leg.stage}`);
      }
    }
    const missingStages = STAGES.filter((s) => !seenStages.has(s));
    for (const s of missingStages) blockers.push(`missing-stage:${s}`);
    for (let i = 1; i < STAGES.length; i++) {
      if (stateByStage.get(STAGES[i]) === 'done' && stateByStage.get(STAGES[i - 1]) !== 'done') {
        blockers.push(`out-of-order:${STAGES[i]}`);
      }
    }

    // scope / capacity
    let remainingDoorCount = 0;
    if (c.dispatchDoorCount > c.doorCount) blockers.push('dispatch-exceeds-packet');
    if (c.scope === 'full' && c.dispatchDoorCount !== c.doorCount) blockers.push('full-scope-mismatch');
    if (c.scope === 'partial') {
      remainingDoorCount = Math.max(0, c.doorCount - c.dispatchDoorCount);
      if (remainingDoorCount === 0) blockers.push('partial-scope-mismatch');
      else blockers.push('partial-dispatch');
    }
    if (c.dispatchDoorCount > config.maxDoorsPerDispatch) blockers.push('capacity-exceeded-split-batch');

    // assignment / ack
    const assignedAt = parseTime(c.assignedAt, 'assignedAt');
    if (!c.dispatcher || !c.assignedBy || assignedAt == null) blockers.push('missing-assignment');
    else {
      if (c.dispatcher === c.preparedBy) blockers.push('self-dispatch');
      if (assignedAt > now) blockers.push('future-assignment');
      if (c.priority === 'critical' && c.assignedBy !== 'commander') blockers.push('critical-not-commander-assigned');
    }
    const ackAt = parseTime(c.ackAt, 'ackAt');
    let awaitingAck = false;
    if (!c.ackBy || ackAt == null || !c.ackEvidenceRef) {
      awaitingAck = true;
      blockers.push('awaiting-ack');
    } else {
      if (c.dispatcher && c.ackBy !== c.dispatcher) blockers.push('ack-not-dispatcher');
      if (assignedAt != null && ackAt < assignedAt) blockers.push('ack-before-assignment');
      if (ackAt > now) blockers.push('future-ack');
      if (assignedAt != null && ackAt - assignedAt > config.ackWithinHours * HOUR_MS) blockers.push('ack-overdue');
    }

    // window
    const opensAt = parseTime(c.windowOpensAt, 'windowOpensAt');
    const closesAt = parseTime(c.windowClosesAt, 'windowClosesAt');
    let awaitingWindow = false;
    let windowExpired = false;
    if (opensAt == null || closesAt == null) blockers.push('missing-window');
    else if (opensAt >= closesAt) blockers.push('bad-window');
    else {
      if (now < opensAt) { awaitingWindow = true; blockers.push('awaiting-window'); }
      if (now > closesAt) { windowExpired = true; blockers.push('window-expired'); }
    }

    // retry
    const attempt = c.attempt ?? 1;
    if (!Number.isInteger(attempt) || attempt < 1) throw new Error(`send-packet-dispatch: bad attempt ${c.attempt}`);
    if (attempt > config.maxAttempts) blockers.push('attempt-cap-exceeded');
    const nextAttemptAt = parseTime(c.nextAttemptAt, 'nextAttemptAt');
    let awaitingBackoff = false;
    if (attempt > 1) {
      if (!c.previousDispatchRef) blockers.push('missing-previous-dispatch');
      if (!c.retryCause) blockers.push('missing-retry-cause');
      if (nextAttemptAt != null && now < nextAttemptAt) { awaitingBackoff = true; blockers.push('awaiting-backoff'); }
    }

    const effectiveAt = parseTime(c.effectiveAt, 'effectiveAt');
    if (c.openObjectionRef) blockers.push('open-objection');

    const expiryCandidates = [closesAt, decisionExpiresAt].filter((x): x is number => x != null);
    const expiry = expiryCandidates.length ? Math.min(...expiryCandidates) : null;
    const dispatchExpiresAt = expiry == null ? null : new Date(expiry).toISOString();
    const dueSoon = expiry != null && now <= expiry && expiry - now <= config.dueSoonHours * HOUR_MS;

    let verdict: SendPacketDispatchVerdict;
    if (c.supersededOrRecalled) { verdict = 'moot'; blockers.push('superseded-or-recalled'); }
    else if (windowExpired || (decisionExpiresAt != null && now > decisionExpiresAt)) verdict = 'expired';
    else if (effectiveAt != null && now < effectiveAt) { verdict = 'awaiting-effective'; blockers.push('awaiting-effective'); }
    else if (awaitingBackoff) verdict = 'awaiting-backoff';
    else if (awaitingWindow) verdict = 'awaiting-window';
    else if (awaitingAck) verdict = 'awaiting-ack';
    else if (c.scope === 'partial' && remainingDoorCount > 0 && blockers.every((b) => b === 'partial-dispatch')) verdict = 'partial';
    else if (blockers.length > 0) verdict = 'invalid';
    else verdict = 'dispatch-ready';

    results.push({
      dispatchCaseId: c.dispatchCaseId,
      packetRef: c.packetRef,
      verdict,
      blockers,
      missingStages,
      remainingDoorCount,
      dispatchExpiresAt,
      dueSoon,
    });
  }

  const ready = results.filter((r) => r.verdict === 'dispatch-ready');
  const passed = config.enabled && results.length > 0 && ready.length === results.length;
  return {
    enabled: config.enabled,
    totalCases: results.length,
    readyCases: ready.length,
    dispatchClear: config.enabled ? ready.map((r) => r.dispatchCaseId) : [],
    results,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketDispatchClear(
  cases: SendPacketDispatchCase[],
  nowIso: string,
  config: SendPacketDispatchConfig = DEFAULT_SEND_PACKET_DISPATCH_CONFIG,
): SendPacketDispatchSummary {
  const summary = summarizeSendPacketDispatch(cases, nowIso, config);
  if (!summary.passed) throw new Error('send-packet-dispatch: not clear (default-off or blockers present)');
  return summary;
}
