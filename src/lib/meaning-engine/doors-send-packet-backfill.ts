// 意义引擎释放包补发口径 · 真接线新功能片 (liudi-new-s3w106-1225, 2026-12-25)
//
// 建在释放包批准/缺口/去重片之上:缺口片管序号缺口案的处置路,
// 去重片管同一包重复发出;本片管原包只送达一部分目标后,向缺失
// 目标子集补发的全程治理——补谁、补什么、谁批准、补没补上:
// - 只补缺失子集:原目标/已送达目标/缺失目标三账须对版(已送达
//   与缺失不重叠、并集等于原目标),补发目标须与缺失目标全等;
//   补给已送达目标逐件点名恒挡(重复补发),漏补/多补逐件点名,
//   无缺失目标不许建补发案——补发不是重发整包。
// - 内容不许偷换:补发包摘要须与原包摘要全等,摘要不同恒挡须走
//   新包批准另账;补发门数须与缺失门数对版且不超原包门数,原包
//   摘要坏/门数坏超限逐件点名,补发绑死原包不串包。
// - 成因登记:只认登记六类(目标不可达/部分送达/下游拒收/途中
//   丢失/确认前过期/操作遗漏),分类外抛;未知成因须先定因,未定
//   因恒挡不许拿补发掩盖;缺口发现须证据,无证据不受理。
// - 批准与时效:补发须指挥官批准且不得自批准/备包人批准,批准
//   前已有投递不采信;原包有效期/许可有效期已过恒挡,延期补发
//   须指挥官延期批准+新有效期证据,过期包不许悄悄补发。
// - 逐目标投递与确认分开判:每缺失目标尝试序号从 1 连续、渠道
//   只认登记渠道、投递须证据且在发现后补发窗(可配)内,迟补
//   逐目标点名照计恒不通过;失败可重试不超上限,打满仍失败须
//   指挥官升级留痕,升级不冒充已补上;每目标须确认收到,确认
//   不得早于最后成功投递,拒收/迟确认逐目标点名恒挡。全部
//   缺失目标确认齐且无挡因才 backfilled-acknowledged。
// - 声称已补发直接抛:claimedBackfilledAt 有值直接抛,补没补上
//   由逐目标投递+确认账判;同案号/去重键/同原包同缺失集重复
//   建案直接抛不双补。空批恒不通过,超批上限整批恒挡分批。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读
//   照常出数,backfilledCases 恒空、passed 恒 false、断言抛。
//   补发确认齐 ≠ 整包已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本补发模型内在册补发案 0 个,真数未翻。
// 本片只判读释放包补发案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketBackfillRole = 'commander' | 'liudi' | 'auditor';
export type SendPacketBackfillCause =
  | 'target-unreachable'
  | 'partial-delivery'
  | 'downstream-rejected'
  | 'lost-in-transit'
  | 'expired-before-ack'
  | 'operator-omission'
  | 'unknown-pending';

export interface SendPacketBackfillConfig {
  /** 释放包补发开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 登记投递渠道,可配;渠道外直接抛。 */
  allowedChannels: string[];
  /** 发现缺失后补发窗(小时),可配;迟补逐目标点名。 */
  backfillWindowHours: number;
  /** 成功投递后确认窗(小时),可配;迟确认逐目标点名。 */
  ackWindowHours: number;
  /** 每目标投递尝试上限,可配;打满仍失败须升级。 */
  maxAttemptsPerTarget: number;
  /** 单包门数上限,可配。 */
  maxDoorCount: number;
  /** 单批补发案上限,可配;超限整批恒挡分批。 */
  maxBatchCases: number;
}

export const DEFAULT_SEND_PACKET_BACKFILL_CONFIG: SendPacketBackfillConfig = {
  enabled: false,
  allowedChannels: ['bus-gate', 'letter'],
  backfillWindowHours: 72,
  ackWindowHours: 24,
  maxAttemptsPerTarget: 3,
  maxDoorCount: 208,
  maxBatchCases: 500,
};

/** 释放包补发快照(2026-12-25 17:36 CST):208 门 ready,在册补发案 0 个,真数未翻。 */
export const SEND_PACKET_BACKFILL_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:36:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  backfilledCases: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export const SEND_PACKET_BACKFILL_CAUSES = [
  'target-unreachable',
  'partial-delivery',
  'downstream-rejected',
  'lost-in-transit',
  'expired-before-ack',
  'operator-omission',
  'unknown-pending',
] as const;

export interface SendPacketBackfillApproval {
  /** 批准人;只许 commander 且不得是申请人/备包人。 */
  approvedBy: string;
  role: SendPacketBackfillRole;
  /** 批准时刻 ISO;不得早于申请、不得在未来。 */
  approvedAt: string;
  evidenceRef?: string | null;
}

export interface SendPacketBackfillExtension {
  /** 延期批准人;只许 commander。 */
  approvedBy: string;
  role: SendPacketBackfillRole;
  approvedAt: string;
  /** 延期后新有效期 ISO;须晚于原有效期。 */
  newValidUntil: string;
  evidenceRef?: string | null;
}

export interface SendPacketBackfillDispatch {
  /** 缺失目标;须在缺失清单内,补给已送达者逐件点名。 */
  target: string;
  channel: string;
  /** 尝试序号;每目标从 1 连续,不超上限。 */
  attempt: number;
  status: 'dispatched' | 'failed' | 'bounced';
  dispatchedAt: string;
  evidenceRef?: string | null;
  failureReason?: string | null;
}

export interface SendPacketBackfillAck {
  target: string;
  status: 'acknowledged' | 'rejected';
  ackBy: string;
  ackAt: string;
  evidenceRef?: string | null;
}

export interface SendPacketBackfillEscalation {
  escalatedBy: string;
  role: SendPacketBackfillRole;
  escalatedAt: string;
  evidenceRef?: string | null;
}

export interface SendPacketBackfillCase {
  backfillCaseId: string;
  originalPacketRef: string;
  /** 原包摘要 sha256(64 位十六进制)。 */
  originalPacketDigest?: string | null;
  /** 补发包摘要;须与原包全等,不同走新包批准。 */
  backfillPacketDigest?: string | null;
  approvalCaseId: string;
  scopeRef: string;
  /** 原包门数;正整数不超上限。 */
  originalDoorCount: number;
  /** 缺失门数;正整数不超原包门数。 */
  missingDoorCount: number;
  /** 补发门数;须与缺失门数全等。 */
  backfillDoorCount: number;
  preparedBy: string;
  /** 原包发出时刻 ISO;不得在未来。 */
  originalSentAt: string;
  originalSendEvidenceRef?: string | null;
  /** 原包有效期 ISO;过期补发须延期批准。 */
  packetValidUntil: string;
  /** 许可有效期 ISO;过期补发须延期批准。 */
  licenseValidUntil: string;
  /** 原目标全集;非空无重复。 */
  originalTargets: string[];
  /** 已送达目标;与缺失不重叠。 */
  deliveredTargets: string[];
  /** 缺失目标;非空,与已送达并集等于原目标。 */
  missingTargets: string[];
  /** 拟补发目标;须与缺失全等。 */
  backfillTargets: string[];
  cause: SendPacketBackfillCause;
  /** 定因时刻;unknown-pending 转定因后必填。 */
  causeDeterminedAt?: string | null;
  detectedBy: string;
  detectedAt: string;
  detectionEvidenceRef?: string | null;
  requestedBy: string;
  requestedByRole: SendPacketBackfillRole;
  requestedAt: string;
  dedupKey: string;
  approval?: SendPacketBackfillApproval | null;
  extension?: SendPacketBackfillExtension | null;
  dispatches?: SendPacketBackfillDispatch[];
  acks?: SendPacketBackfillAck[];
  escalation?: SendPacketBackfillEscalation | null;
  /** 声称已补发时刻;有值直接抛,由投递+确认账判。 */
  claimedBackfilledAt?: string | null;
}

export type SendPacketBackfillState =
  | 'backfilled-acknowledged'
  | 'awaiting-approval'
  | 'awaiting-dispatch'
  | 'dispatch-failed'
  | 'awaiting-ack'
  | 'blocked';

export interface SendPacketBackfillItem {
  backfillCaseId: string;
  originalPacketRef: string;
  state: SendPacketBackfillState;
  blockReasons: string[];
  /** 补给已送达目标(重复补发),逐件点名。 */
  duplicateTargets: string[];
  /** 缺失但未列入补发目标,逐件点名。 */
  omittedTargets: string[];
  /** 补发清单里不在原目标内的目标,逐件点名。 */
  unexpectedTargets: string[];
  dispatchedTargets: string[];
  acknowledgedTargets: string[];
  missingDispatchTargets: string[];
  missingAckTargets: string[];
  failedTargets: string[];
  exhaustedTargets: string[];
  lateDispatchTargets: string[];
  lateAckTargets: string[];
}

export interface SendPacketBackfillVerdict {
  items: SendPacketBackfillItem[];
  /** 开关开且确认齐才列;关着恒空。 */
  backfilledCases: string[];
  awaitingApproval: string[];
  awaitingDispatch: string[];
  dispatchFailed: string[];
  awaitingAck: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/i;
const HOUR_MS = 3_600_000;

function parseTime(value: string, field: string): number {
  const t = Date.parse(value);
  if (Number.isNaN(t)) throw new Error(`invalid ${field}: ${value}`);
  return t;
}

function requireText(value: string, field: string): void {
  if (!value || !value.trim()) throw new Error(`missing ${field}`);
}

function uniqueList(values: string[], field: string): string[] {
  const seen = new Set<string>();
  for (const v of values) {
    requireText(v, field);
    if (seen.has(v)) throw new Error(`duplicate ${field}: ${v}`);
    seen.add(v);
  }
  return [...values];
}

function validateConfig(config: SendPacketBackfillConfig): void {
  if (config.allowedChannels.length === 0) throw new Error('allowedChannels must not be empty');
  uniqueList(config.allowedChannels, 'allowedChannels');
  for (const [field, value] of [
    ['backfillWindowHours', config.backfillWindowHours],
    ['ackWindowHours', config.ackWindowHours],
    ['maxAttemptsPerTarget', config.maxAttemptsPerTarget],
    ['maxDoorCount', config.maxDoorCount],
    ['maxBatchCases', config.maxBatchCases],
  ] as const) {
    if (!Number.isFinite(value) || value <= 0) throw new Error(`invalid ${field}: ${value}`);
  }
  if (!Number.isInteger(config.maxAttemptsPerTarget)) throw new Error('maxAttemptsPerTarget must be integer');
}

export function evaluateSendPacketBackfill(
  cases: SendPacketBackfillCase[],
  nowIso: string,
  config: SendPacketBackfillConfig = DEFAULT_SEND_PACKET_BACKFILL_CONFIG,
): SendPacketBackfillVerdict {
  validateConfig(config);
  const now = parseTime(nowIso, 'now');
  if (cases.length > config.maxBatchCases) {
    throw new Error(`batch over limit: ${cases.length} > ${config.maxBatchCases}`);
  }
  const caseIds = new Set<string>();
  const dedupKeys = new Set<string>();
  const packetMissingKeys = new Set<string>();

  const items: SendPacketBackfillItem[] = cases.map((c) => {
    requireText(c.backfillCaseId, 'backfillCaseId');
    requireText(c.originalPacketRef, 'originalPacketRef');
    requireText(c.approvalCaseId, 'approvalCaseId');
    requireText(c.scopeRef, 'scopeRef');
    requireText(c.preparedBy, 'preparedBy');
    requireText(c.detectedBy, 'detectedBy');
    requireText(c.requestedBy, 'requestedBy');
    requireText(c.dedupKey, 'dedupKey');
    if (caseIds.has(c.backfillCaseId)) throw new Error(`duplicate backfillCaseId: ${c.backfillCaseId}`);
    caseIds.add(c.backfillCaseId);
    if (dedupKeys.has(c.dedupKey)) throw new Error(`duplicate dedupKey: ${c.dedupKey}`);
    dedupKeys.add(c.dedupKey);
    if (!(SEND_PACKET_BACKFILL_CAUSES as readonly string[]).includes(c.cause)) {
      throw new Error(`unknown backfill cause: ${c.cause}`);
    }
    if (c.claimedBackfilledAt) {
      throw new Error(`claimedBackfilledAt not accepted for ${c.backfillCaseId}: judged by dispatch+ack ledger`);
    }

    const originalTargets = uniqueList(c.originalTargets, 'originalTargets');
    const deliveredTargets = uniqueList(c.deliveredTargets, 'deliveredTargets');
    const missingTargets = uniqueList(c.missingTargets, 'missingTargets');
    const backfillTargets = uniqueList(c.backfillTargets, 'backfillTargets');
    const missingKey = `${c.originalPacketRef}::${[...missingTargets].sort().join(',')}`;
    if (packetMissingKeys.has(missingKey)) {
      throw new Error(`duplicate backfill for same packet and missing set: ${c.originalPacketRef}`);
    }
    packetMissingKeys.add(missingKey);

    const originalSentAt = parseTime(c.originalSentAt, 'originalSentAt');
    const packetValidUntil = parseTime(c.packetValidUntil, 'packetValidUntil');
    const licenseValidUntil = parseTime(c.licenseValidUntil, 'licenseValidUntil');
    const detectedAt = parseTime(c.detectedAt, 'detectedAt');
    const requestedAt = parseTime(c.requestedAt, 'requestedAt');

    const blockReasons: string[] = [];
    const block = (reason: string) => { if (!blockReasons.includes(reason)) blockReasons.push(reason); };

    // 三账对版与只补缺失子集
    const originalSet = new Set(originalTargets);
    const deliveredSet = new Set(deliveredTargets);
    const missingSet = new Set(missingTargets);
    const backfillSet = new Set(backfillTargets);
    if (originalTargets.length === 0) block('original-targets-empty');
    if (missingTargets.length === 0) block('no-missing-targets-backfill-not-needed');
    const overlap = deliveredTargets.filter((t) => missingSet.has(t));
    if (overlap.length > 0) block('delivered-missing-overlap');
    const union = new Set([...deliveredTargets, ...missingTargets]);
    if (union.size !== originalSet.size || [...union].some((t) => !originalSet.has(t))) {
      block('delivered-plus-missing-not-equal-original-targets');
    }
    const duplicateTargets = backfillTargets.filter((t) => deliveredSet.has(t));
    if (duplicateTargets.length > 0) block('backfill-to-already-delivered-target-forbidden');
    const omittedTargets = missingTargets.filter((t) => !backfillSet.has(t));
    if (omittedTargets.length > 0) block('missing-target-omitted-from-backfill');
    const unexpectedTargets = backfillTargets.filter((t) => !originalSet.has(t));
    if (unexpectedTargets.length > 0) block('backfill-target-not-in-original-targets');

    // 内容与门数
    if (!c.originalPacketDigest || !DIGEST_RE.test(c.originalPacketDigest)) block('original-packet-digest-missing-or-invalid');
    if (!c.backfillPacketDigest || !DIGEST_RE.test(c.backfillPacketDigest)) block('backfill-packet-digest-missing-or-invalid');
    if (c.originalPacketDigest && c.backfillPacketDigest
      && c.originalPacketDigest.toLowerCase() !== c.backfillPacketDigest.toLowerCase()) {
      block('content-changed-requires-new-packet-approval');
    }
    if (!Number.isInteger(c.originalDoorCount) || c.originalDoorCount <= 0) block('original-door-count-invalid');
    if (c.originalDoorCount > config.maxDoorCount) block('original-door-count-over-limit');
    if (!Number.isInteger(c.missingDoorCount) || c.missingDoorCount <= 0) block('missing-door-count-invalid');
    if (c.missingDoorCount > c.originalDoorCount) block('missing-door-count-over-original');
    if (c.backfillDoorCount !== c.missingDoorCount) block('backfill-door-count-not-equal-missing');

    // 原包/发现/成因
    if (originalSentAt > now) block('original-sent-in-future');
    if (!c.originalSendEvidenceRef?.trim()) block('original-send-evidence-missing');
    if (detectedAt < originalSentAt) block('detected-before-original-send');
    if (detectedAt > now) block('detected-in-future');
    if (!c.detectionEvidenceRef?.trim()) block('detection-evidence-missing');
    if (c.cause === 'unknown-pending') block('cause-unknown-pending-not-accepted');
    if (c.causeDeterminedAt) {
      const determinedAt = parseTime(c.causeDeterminedAt, 'causeDeterminedAt');
      if (determinedAt < detectedAt) block('cause-determined-before-detection');
      if (determinedAt > now) block('cause-determined-in-future');
    }
    if (requestedAt < detectedAt) block('requested-before-detection');
    if (requestedAt > now) block('requested-in-future');

    // 批准
    let approvalAt: number | null = null;
    let approvalValid = false;
    if (c.approval) {
      approvalAt = parseTime(c.approval.approvedAt, 'approval.approvedAt');
      if (c.approval.role !== 'commander') block('approval-not-commander-not-accepted');
      if (c.approval.approvedBy === c.requestedBy) block('self-approval-not-accepted');
      if (c.approval.approvedBy === c.preparedBy) block('preparer-approval-not-accepted');
      if (!c.approval.evidenceRef?.trim()) block('approval-evidence-missing');
      if (approvalAt < requestedAt) block('approval-before-request');
      if (approvalAt > now) block('approval-in-future');
      approvalValid = c.approval.role === 'commander'
        && c.approval.approvedBy !== c.requestedBy
        && c.approval.approvedBy !== c.preparedBy
        && !!c.approval.evidenceRef?.trim()
        && approvalAt >= requestedAt && approvalAt <= now;
    }

    // 时效:有效期取包与许可较早者,延期须指挥官批准+新有效期
    const originalValidUntil = Math.min(packetValidUntil, licenseValidUntil);
    let effectiveValidUntil = originalValidUntil;
    let extensionApprovedAt: number | null = null;
    if (c.extension) {
      const extAt = parseTime(c.extension.approvedAt, 'extension.approvedAt');
      const newValidUntil = parseTime(c.extension.newValidUntil, 'extension.newValidUntil');
      if (c.extension.role !== 'commander') block('extension-not-commander-not-accepted');
      if (!c.extension.evidenceRef?.trim()) block('extension-evidence-missing');
      if (extAt > now) block('extension-in-future');
      if (newValidUntil <= effectiveValidUntil) block('extension-new-valid-until-not-later');
      if (c.extension.role === 'commander' && c.extension.evidenceRef?.trim()
        && extAt <= now && newValidUntil > effectiveValidUntil) {
        effectiveValidUntil = newValidUntil;
        extensionApprovedAt = extAt;
      }
    }

    // 逐目标投递账
    const dispatches = c.dispatches ?? [];
    const byTarget = new Map<string, SendPacketBackfillDispatch[]>();
    for (const d of dispatches) {
      requireText(d.target, 'dispatch.target');
      if (!config.allowedChannels.includes(d.channel)) throw new Error(`unknown backfill channel: ${d.channel}`);
      if (!byTarget.has(d.target)) byTarget.set(d.target, []);
      byTarget.get(d.target)!.push(d);
    }
    const dispatchedTargets: string[] = [];
    const failedTargets: string[] = [];
    const exhaustedTargets: string[] = [];
    const lateDispatchTargets: string[] = [];
    const lastSuccessAt = new Map<string, number>();
    for (const target of missingTargets) {
      const list = [...(byTarget.get(target) ?? [])].sort((a, b) => a.attempt - b.attempt);
      list.forEach((d, idx) => {
        if (d.attempt !== idx + 1) throw new Error(`dispatch attempt not continuous for ${target}: ${d.attempt}`);
        if (d.attempt > config.maxAttemptsPerTarget) throw new Error(`dispatch attempt over limit for ${target}`);
      });
      let prevAt = -Infinity;
      let successAt: number | null = null;
      for (const d of list) {
        const at = parseTime(d.dispatchedAt, 'dispatch.dispatchedAt');
        if (at < prevAt) block('dispatch-time-regression');
        prevAt = at;
        if (!approvalValid || approvalAt === null || at < approvalAt) block('dispatch-before-approval-not-accepted');
        if (at > now) block('dispatch-in-future');
        if (at > effectiveValidUntil) block('dispatch-after-validity-expired');
        if (at > originalValidUntil && (extensionApprovedAt === null || extensionApprovedAt > at)) block('dispatch-after-original-validity-without-prior-extension');
        if (!d.evidenceRef?.trim()) block('dispatch-evidence-missing');
        if (d.status !== 'dispatched' && !d.failureReason?.trim()) block('dispatch-failure-reason-missing');
        if (d.status === 'dispatched' && d.evidenceRef?.trim()
          && approvalValid && approvalAt !== null && at >= approvalAt && at <= now) {
          successAt = at;
          if (at - detectedAt > config.backfillWindowHours * HOUR_MS) lateDispatchTargets.push(target);
        }
      }
      if (successAt !== null) {
        dispatchedTargets.push(target);
        lastSuccessAt.set(target, successAt);
      } else if (list.length > 0) {
        failedTargets.push(target);
        if (list.length >= config.maxAttemptsPerTarget) exhaustedTargets.push(target);
      }
    }
    for (const target of byTarget.keys()) {
      if (!missingSet.has(target)) block('dispatch-to-non-missing-target-not-accepted');
    }
    if (lateDispatchTargets.length > 0) block('late-backfill-dispatch');
    if (exhaustedTargets.length > 0) {
      const esc = c.escalation;
      const escValid = !!esc && esc.role === 'commander' && !!esc.evidenceRef?.trim()
        && parseTime(esc.escalatedAt, 'escalation.escalatedAt') <= now;
      block(escValid ? 'dispatch-exhausted-escalated-not-backfilled' : 'dispatch-exhausted-escalation-missing');
    }

    // 逐目标确认账
    const acks = c.acks ?? [];
    const ackByTarget = new Map<string, SendPacketBackfillAck>();
    for (const a of acks) {
      requireText(a.target, 'ack.target');
      requireText(a.ackBy, 'ack.ackBy');
      if (ackByTarget.has(a.target)) throw new Error(`duplicate ack target: ${a.target}`);
      ackByTarget.set(a.target, a);
      if (!missingSet.has(a.target)) block('ack-from-non-missing-target-not-accepted');
    }
    const acknowledgedTargets: string[] = [];
    const lateAckTargets: string[] = [];
    for (const target of missingTargets) {
      const a = ackByTarget.get(target);
      if (!a) continue;
      const ackAt = parseTime(a.ackAt, 'ack.ackAt');
      if (a.status === 'rejected') { block('ack-rejected'); continue; }
      if (!a.evidenceRef?.trim()) { block('ack-evidence-missing'); continue; }
      const successAt = lastSuccessAt.get(target);
      if (successAt === undefined) { block('ack-without-successful-dispatch-not-accepted'); continue; }
      if (ackAt < successAt) { block('ack-before-dispatch-not-accepted'); continue; }
      if (ackAt > now) { block('ack-in-future'); continue; }
      acknowledgedTargets.push(target);
      if (ackAt - successAt > config.ackWindowHours * HOUR_MS) lateAckTargets.push(target);
    }
    if (lateAckTargets.length > 0) block('late-ack');

    if (effectiveValidUntil <= now && missingTargets.some((t) => !acknowledgedTargets.includes(t))) block('packet-or-license-expired-backfill-forbidden');
    const missingDispatchTargets = missingTargets.filter((t) => !dispatchedTargets.includes(t));
    const missingAckTargets = missingTargets.filter((t) => !acknowledgedTargets.includes(t));

    let state: SendPacketBackfillState;
    if (blockReasons.length > 0) state = 'blocked';
    else if (!c.approval) state = 'awaiting-approval';
    else if (failedTargets.length > 0 && missingDispatchTargets.length > 0
      && missingDispatchTargets.every((t) => failedTargets.includes(t))) state = 'dispatch-failed';
    else if (missingDispatchTargets.length > 0) state = 'awaiting-dispatch';
    else if (missingAckTargets.length > 0) state = 'awaiting-ack';
    else state = 'backfilled-acknowledged';

    return {
      backfillCaseId: c.backfillCaseId,
      originalPacketRef: c.originalPacketRef,
      state,
      blockReasons,
      duplicateTargets,
      omittedTargets,
      unexpectedTargets,
      dispatchedTargets,
      acknowledgedTargets,
      missingDispatchTargets,
      missingAckTargets,
      failedTargets,
      exhaustedTargets,
      lateDispatchTargets,
      lateAckTargets,
    };
  });

  const passed = config.enabled && items.length > 0
    && items.every((i) => i.state === 'backfilled-acknowledged');
  return {
    items,
    backfilledCases: config.enabled
      ? items.filter((i) => i.state === 'backfilled-acknowledged').map((i) => i.backfillCaseId)
      : [],
    awaitingApproval: items.filter((i) => i.state === 'awaiting-approval').map((i) => i.backfillCaseId),
    awaitingDispatch: items.filter((i) => i.state === 'awaiting-dispatch').map((i) => i.backfillCaseId),
    dispatchFailed: items.filter((i) => i.state === 'dispatch-failed').map((i) => i.backfillCaseId),
    awaitingAck: items.filter((i) => i.state === 'awaiting-ack').map((i) => i.backfillCaseId),
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketBackfilled(
  cases: SendPacketBackfillCase[],
  nowIso: string,
  config: SendPacketBackfillConfig = DEFAULT_SEND_PACKET_BACKFILL_CONFIG,
): SendPacketBackfillVerdict {
  const verdict = evaluateSendPacketBackfill(cases, nowIso, config);
  if (!verdict.passed) {
    const detail = verdict.items
      .map((i) => `${i.backfillCaseId}:${i.state}[${i.blockReasons.join(',')}]`)
      .join('; ');
    throw new Error(`send packet backfill not acknowledged: ${detail || 'empty batch'}`);
  }
  return verdict;
}
