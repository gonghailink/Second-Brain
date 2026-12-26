// 意义引擎释放包召回口径 · 真接线新功能片 (liudi-new-s3w100-1225, 2026-12-25)
//
// 建在释放包撤销片之上:撤销片管未发出包的撤下,声称已发出的包
// 在撤销片直接抛并指来本片;本片管已发出包的召回治理——谁因何
// 申请召回、指挥官确认没确认、何时生效、每个下游有没有真停用
// 并隔离(遏制确认),以及有没有下游已经消费了召回不回来的内容:
// - 召回只许已发出包:每案须 recallCaseId+packetRef+packetDigest
//   (64 位十六进制)+approvalCaseId+scopeRef+doorCount+备包人
//   +sentAt+发出证据;未发出(sentAt 缺)恒挡走撤销另账,不拿
//   召回案召回一个没发出的包;摘要坏/门数坏超限/无发出证据
//   逐件点名恒挡,召回绑死包摘要,不拿召 A 包的案子召 B 包。
// - 申请分类与时限:召回申请须申请人+角色+分类+理由+证据+时刻,
//   分类只认登记六类(内容错误/范围错误/许可变更/安全/重复发出/
//   指挥官令),分类外直接抛不自创类;申请不得早于发出,且须在
//   召回窗(可配)内提出,超窗申请逐件点名恒挡——发出太久才想起
//   召回,不许悄悄当还能全召回;无理由无证据不受理。
// - 确认只许指挥官:确认人须 commander 且不得是申请人,须确认
//   证据与生效时刻,生效不得早于确认;确认与拒绝同案并存判矛盾
//   恒挡;拒绝须指挥官+理由+证据,被拒的召回不生效、包照旧在外
//   但本案恒不通过,不拿拒绝冒充已召回。未确认明标待确认。
// - 生效与遏制分开判:生效时刻未到明标 recall-scheduled,确认后
//   包即冻结待召不许再扩散;生效已到但下游遏制确认未齐明标
//   遏制中,逐目标点名缺确认/遏制失败/无证据确认不采信/确认早于
//   确认时刻不采信;遏制确认超窗(可配)逐件点名迟到,迟到确认
//   照计但本案恒不通过。全部下游遏制齐且生效已到才
//   recalled-contained。
// - 已消费不可洗白:下游报 already-consumed(内容已被消费/已据此
//   行动)逐目标点名恒挡,本案永不判 recalled-contained——召回
//   只能止损,不能把已消费当没发生;须另走影响评估另账。
// - 替代包对账:声明替代包引用时不得与被召包相同,自替代恒挡;
//   召回遏制 ≠ 替代包已批准 ≠ 已真发出。声称已召回完成
//   (claimedRecalledAt 有值)直接抛:完成与否由遏制账判,不自报。
// - 批量逐态计数+待确认/被拒/已排期/遏制中/已遏制/已消费逐件
//   点名,空批恒不通过,案号/包引用重复直接抛不双计。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读照常
//   出数,recalledPackets 恒空、passed 恒 false、断言抛。
//   召回遏制 ≠ 已送达撤销 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本召回模型内在册召回案 0 个,真数未翻。
// 本片只判读释放包召回案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketRecallRole = 'commander' | 'liudi' | 'auditor';
export type SendPacketRecallReasonCategory =
  | 'wrong-content'
  | 'scope-error'
  | 'license-change'
  | 'security'
  | 'duplicate-send'
  | 'commander-order';

export interface SendPacketRecallConfig {
  /** 释放包召回开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 召回须遏制确认的下游目标清单,可配。 */
  containmentTargets: string[];
  /** 发出后召回申请窗(小时),可配;超窗申请恒挡。 */
  recallWindowHours: number;
  /** 生效后遏制确认窗(小时),可配;超窗确认逐件点名迟到。 */
  containmentAckWindowHours: number;
  /** 单包门数上限,可配。 */
  maxDoorCount: number;
}

export const DEFAULT_SEND_PACKET_RECALL_CONFIG: SendPacketRecallConfig = {
  enabled: false,
  containmentTargets: ['send-queue', 'bus-gate', 'cockpit-exposure', 'receipt-ledger'],
  recallWindowHours: 72,
  containmentAckWindowHours: 24,
  maxDoorCount: 208,
};

/** 释放包召回快照(2026-12-25 17:24 CST):208 门 ready,在册召回案 0 个,真数未翻。 */
export const SEND_PACKET_RECALL_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:24:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  recalledPackets: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export interface SendPacketRecallRequest {
  /** 召回申请人;必填,不得自确认。 */
  requestedBy: string;
  /** 申请人角色。 */
  role: SendPacketRecallRole;
  /** 召回分类;只认登记六类。 */
  category: SendPacketRecallReasonCategory;
  /** 召回理由;必填。 */
  reason?: string | null;
  /** 申请证据指针;必填,无证据不受理。 */
  evidenceRef?: string | null;
  /** 申请时刻 ISO;不得早于发出、不得在未来,须在召回窗内。 */
  requestedAt: string;
}

export interface SendPacketRecallConfirmation {
  /** 确认人;只许 commander 且不得是申请人。 */
  confirmedBy: string;
  /** 确认人角色;非 commander 不采信。 */
  role: SendPacketRecallRole;
  /** 确认时刻 ISO;不得早于申请、不得在未来。 */
  confirmedAt: string;
  /** 生效时刻 ISO;必填,不得早于确认。 */
  effectiveAt?: string | null;
  /** 确认证据指针;必填。 */
  evidenceRef?: string | null;
}

export interface SendPacketRecallRejection {
  /** 拒绝人;只许 commander。 */
  rejectedBy: string;
  /** 拒绝人角色;非 commander 不采信。 */
  role: SendPacketRecallRole;
  /** 拒绝时刻 ISO;不得早于申请、不得在未来。 */
  rejectedAt: string;
  /** 拒绝理由;必填。 */
  reason?: string | null;
  /** 拒绝证据指针;必填。 */
  evidenceRef?: string | null;
}

export interface SendPacketRecallContainmentAck {
  /** 下游目标;须在配置清单内,重复直接抛。 */
  target: string;
  /** 遏制状态:已停用隔离 / 遏制失败 / 内容已被消费。 */
  status: 'contained' | 'failed' | 'already-consumed';
  /** 确认人/系统;必填。 */
  ackBy: string;
  /** 确认时刻 ISO;不得早于召回确认、不得在未来。 */
  ackAt: string;
  /** 确认证据指针;必填,无证据不采信。 */
  evidenceRef?: string | null;
}

export interface SendPacketRecallCase {
  /** 召回案号;必填,批内不得重复。 */
  recallCaseId: string;
  /** 被召释放包引用;必填,批内不得重复。 */
  packetRef: string;
  /** 包摘要 sha256(64 位十六进制);召回绑死此摘要。 */
  packetDigest?: string | null;
  /** 原批准案号;必填。 */
  approvalCaseId: string;
  /** 批准范围指针;必填。 */
  scopeRef: string;
  /** 本包门数;正整数且不超上限。 */
  doorCount: number;
  /** 备包人;必填。 */
  preparedBy: string;
  /** 包发出时刻 ISO;必填,未发出走撤销另账。 */
  sentAt?: string | null;
  /** 发出证据指针;必填,无证据不采信已发出。 */
  sentEvidenceRef?: string | null;
  /** 召回申请;必填。 */
  request: SendPacketRecallRequest;
  /** 指挥官确认;无确认明标待确认。 */
  confirmation?: SendPacketRecallConfirmation | null;
  /** 指挥官拒绝;与确认并存判矛盾。 */
  rejection?: SendPacketRecallRejection | null;
  /** 下游遏制确认账。 */
  containmentAcks?: SendPacketRecallContainmentAck[];
  /** 替代包引用;声明时不得与被召包相同。 */
  supersededByPacketRef?: string | null;
  /** 声称已召回完成时刻;有值直接抛,完成由遏制账判不自报。 */
  claimedRecalledAt?: string | null;
}

export type SendPacketRecallState =
  | 'blocked'
  | 'awaiting-confirmation'
  | 'recall-rejected'
  | 'recall-scheduled'
  | 'recalling-containment'
  | 'recalled-contained';

export interface SendPacketRecallItem {
  recallCaseId: string;
  packetRef: string;
  state: SendPacketRecallState;
  /** 生效时刻;未确认/确认不采信为 null 不垫。 */
  effectiveAt: string | null;
  /** 遏制确认截止时刻(生效+确认窗);未确认采信为 null。 */
  containmentDeadlineAt: string | null;
  /** 已采信遏制的下游目标。 */
  containedTargets: string[];
  /** 缺遏制确认的下游目标逐件点名。 */
  missingTargets: string[];
  /** 遏制失败的下游目标逐件点名。 */
  failedTargets: string[];
  /** 内容已被消费的下游目标逐件点名;有即永不判遏制完成。 */
  consumedTargets: string[];
  /** 超窗迟到的确认目标逐件点名。 */
  lateAckTargets: string[];
  /** 是否召回已生效且遏制齐(开关开才 true)。 */
  recalledPacket: boolean;
  /** 本件挡因逐项点名。 */
  blockReasons: string[];
}

export interface SendPacketRecallVerdict {
  kind: 'meaning-engine-doors-send-packet-recall';
  /** 全批召回生效遏制齐且开关开才 true;空批恒 false。 */
  passed: boolean;
  items: SendPacketRecallItem[];
  counts: {
    total: number;
    blocked: number;
    awaitingConfirmation: number;
    recallRejected: number;
    recallScheduled: number;
    recallingContainment: number;
    recalledContained: number;
  };
  /** 待确认逐件点名。 */
  awaitingConfirmation: string[];
  /** 召回被拒逐件点名。 */
  recallRejected: string[];
  /** 已确认待生效逐件点名。 */
  recallScheduled: string[];
  /** 生效后遏制未齐逐件点名。 */
  recallingContainment: string[];
  /** 有下游已消费的案逐件点名;须另走影响评估。 */
  consumedCases: string[];
  /** 召回已遏制的包(开关关恒空);召回遏制 ≠ 已送达撤销。 */
  recalledPackets: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const HOUR_MS = 3_600_000;
const ROLES: SendPacketRecallRole[] = ['commander', 'liudi', 'auditor'];
const CATEGORIES: SendPacketRecallReasonCategory[] = [
  'wrong-content',
  'scope-error',
  'license-change',
  'security',
  'duplicate-send',
  'commander-order',
];

function parseTime(value: string, field: string): number {
  const t = Date.parse(value);
  if (!Number.isFinite(t)) throw new Error(`invalid time ${field}: ${value}`);
  return t;
}

function requireText(value: string | null | undefined, field: string): string {
  if (!value || !value.trim()) throw new Error(`missing ${field}`);
  return value;
}

function validateConfig(config: SendPacketRecallConfig): void {
  if (!Array.isArray(config.containmentTargets) || config.containmentTargets.length === 0) {
    throw new Error('invalid config containmentTargets: empty');
  }
  const seen = new Set<string>();
  for (const t of config.containmentTargets) {
    if (!t?.trim()) throw new Error('invalid config containmentTargets: blank target');
    if (seen.has(t)) throw new Error(`invalid config containmentTargets: duplicate ${t}`);
    seen.add(t);
  }
  if (!Number.isFinite(config.recallWindowHours) || config.recallWindowHours <= 0) {
    throw new Error(`invalid config recallWindowHours: ${config.recallWindowHours}`);
  }
  if (!Number.isFinite(config.containmentAckWindowHours) || config.containmentAckWindowHours <= 0) {
    throw new Error(`invalid config containmentAckWindowHours: ${config.containmentAckWindowHours}`);
  }
  if (!Number.isInteger(config.maxDoorCount) || config.maxDoorCount < 1) {
    throw new Error(`invalid config maxDoorCount: ${config.maxDoorCount}`);
  }
}

export function evaluateSendPacketRecall(
  cases: SendPacketRecallCase[],
  nowIso: string,
  config: SendPacketRecallConfig = DEFAULT_SEND_PACKET_RECALL_CONFIG,
): SendPacketRecallVerdict {
  validateConfig(config);
  const now = parseTime(nowIso, 'now');
  const seenCases = new Set<string>();
  const seenPackets = new Set<string>();
  const items: SendPacketRecallItem[] = [];

  for (const c of cases) {
    const recallCaseId = requireText(c.recallCaseId, 'recallCaseId');
    if (seenCases.has(recallCaseId)) throw new Error(`duplicate recallCaseId: ${recallCaseId}`);
    seenCases.add(recallCaseId);
    const packetRef = requireText(c.packetRef, 'packetRef');
    if (seenPackets.has(packetRef)) throw new Error(`duplicate packetRef: ${packetRef}`);
    seenPackets.add(packetRef);
    requireText(c.approvalCaseId, 'approvalCaseId');
    requireText(c.scopeRef, 'scopeRef');
    requireText(c.preparedBy, 'preparedBy');
    if (c.claimedRecalledAt) {
      throw new Error(`recalled claim not accepted, completion judged by containment ledger: ${recallCaseId}`);
    }
    if (!c.request) throw new Error(`missing recall request: ${recallCaseId}`);

    const blockReasons: string[] = [];

    if (!c.packetDigest || !/^[0-9a-f]{64}$/i.test(c.packetDigest)) {
      blockReasons.push('packet-digest-missing-or-invalid');
    }
    if (!Number.isInteger(c.doorCount) || c.doorCount < 1) {
      blockReasons.push('door-count-invalid');
    } else if (c.doorCount > config.maxDoorCount) {
      blockReasons.push('door-count-over-limit');
    }
    if (c.supersededByPacketRef?.trim() && c.supersededByPacketRef.trim() === packetRef) {
      blockReasons.push('superseded-by-self');
    }

    // 已发出是召回前提:未发出走撤销,无发出证据不采信已发出。
    let sentAt: number | null = null;
    if (!c.sentAt) {
      blockReasons.push('packet-not-sent-use-revoke-ledger');
    } else {
      sentAt = parseTime(c.sentAt, 'sentAt');
      if (sentAt > now) throw new Error(`sentAt in future: ${recallCaseId}`);
      if (!c.sentEvidenceRef?.trim()) blockReasons.push('sent-evidence-missing');
    }

    // 召回申请:分类登记内、理由证据齐、时刻在发出后召回窗内。
    const req = c.request;
    const requestedBy = requireText(req.requestedBy, 'requestedBy');
    if (!ROLES.includes(req.role)) throw new Error(`unknown requester role: ${req.role}`);
    if (!CATEGORIES.includes(req.category)) throw new Error(`unknown recall category: ${req.category}`);
    const requestedAt = parseTime(requireText(req.requestedAt, 'requestedAt'), 'requestedAt');
    if (sentAt != null && requestedAt < sentAt) throw new Error(`recall request before sent: ${recallCaseId}`);
    if (requestedAt > now) throw new Error(`requestedAt in future: ${recallCaseId}`);
    if (sentAt != null && requestedAt > sentAt + config.recallWindowHours * HOUR_MS) {
      blockReasons.push('recall-window-expired');
    }
    if (!req.reason?.trim()) blockReasons.push('recall-reason-missing');
    if (!req.evidenceRef?.trim()) blockReasons.push('recall-evidence-missing');

    // 确认与拒绝:只许指挥官、证据齐;并存判矛盾。
    let confirmedAt: number | null = null;
    let effectiveAt: number | null = null;
    let confirmationAccepted = false;
    if (c.confirmation && c.rejection) blockReasons.push('contradictory-confirmation-and-rejection');

    if (c.confirmation) {
      const conf = c.confirmation;
      const confirmedBy = requireText(conf.confirmedBy, 'confirmedBy');
      if (!ROLES.includes(conf.role)) throw new Error(`unknown confirmer role: ${conf.role}`);
      confirmedAt = parseTime(requireText(conf.confirmedAt, 'confirmedAt'), 'confirmedAt');
      if (confirmedAt < requestedAt) throw new Error(`confirmation before request: ${recallCaseId}`);
      if (confirmedAt > now) throw new Error(`confirmedAt in future: ${recallCaseId}`);
      let ok = true;
      if (conf.role !== 'commander') {
        blockReasons.push('confirmation-not-commander-not-accepted');
        ok = false;
      }
      if (confirmedBy === requestedBy) {
        blockReasons.push('self-confirmation-not-accepted');
        ok = false;
      }
      if (!conf.evidenceRef?.trim()) {
        blockReasons.push('confirmation-evidence-missing');
        ok = false;
      }
      if (!conf.effectiveAt) {
        blockReasons.push('effective-at-missing');
        ok = false;
      } else {
        effectiveAt = parseTime(conf.effectiveAt, 'effectiveAt');
        if (effectiveAt < confirmedAt) throw new Error(`effectiveAt before confirmedAt: ${recallCaseId}`);
      }
      confirmationAccepted = ok && !c.rejection;
      if (!confirmationAccepted) {
        confirmedAt = null;
        effectiveAt = null;
      }
    }

    let rejectionAccepted = false;
    if (c.rejection) {
      const rej = c.rejection;
      requireText(rej.rejectedBy, 'rejectedBy');
      if (!ROLES.includes(rej.role)) throw new Error(`unknown rejecter role: ${rej.role}`);
      const rejectedAt = parseTime(requireText(rej.rejectedAt, 'rejectedAt'), 'rejectedAt');
      if (rejectedAt < requestedAt) throw new Error(`rejection before request: ${recallCaseId}`);
      if (rejectedAt > now) throw new Error(`rejectedAt in future: ${recallCaseId}`);
      let ok = true;
      if (rej.role !== 'commander') {
        blockReasons.push('rejection-not-commander-not-accepted');
        ok = false;
      }
      if (!rej.reason?.trim()) {
        blockReasons.push('rejection-reason-missing');
        ok = false;
      }
      if (!rej.evidenceRef?.trim()) {
        blockReasons.push('rejection-evidence-missing');
        ok = false;
      }
      rejectionAccepted = ok && !c.confirmation;
    }

    // 下游遏制确认:目标登记内不重复,证据齐且不早于召回确认才采信;
    // 已消费逐件点名且永不洗白,失败/迟到照计但本案恒不通过。
    const containedTargets: string[] = [];
    const failedTargets: string[] = [];
    const consumedTargets: string[] = [];
    const lateAckTargets: string[] = [];
    const seenTargets = new Set<string>();
    const deadlineMs = effectiveAt != null ? effectiveAt + config.containmentAckWindowHours * HOUR_MS : null;
    for (const ack of c.containmentAcks ?? []) {
      const target = requireText(ack.target, 'target');
      if (!config.containmentTargets.includes(target)) throw new Error(`unknown containment target: ${target}`);
      if (seenTargets.has(target)) throw new Error(`duplicate containment target: ${recallCaseId}:${target}`);
      seenTargets.add(target);
      requireText(ack.ackBy, 'ackBy');
      if (ack.status !== 'contained' && ack.status !== 'failed' && ack.status !== 'already-consumed') {
        throw new Error(`unknown ack status: ${ack.status}`);
      }
      const ackAt = parseTime(requireText(ack.ackAt, 'ackAt'), 'ackAt');
      if (ackAt > now) throw new Error(`ackAt in future: ${recallCaseId}`);
      if (!confirmationAccepted || confirmedAt == null) {
        blockReasons.push('containment-ack-before-confirmation-not-accepted');
        continue;
      }
      if (ackAt < confirmedAt) {
        blockReasons.push('containment-ack-before-confirmation-not-accepted');
        continue;
      }
      if (!ack.evidenceRef?.trim()) {
        blockReasons.push('containment-ack-evidence-missing');
        continue;
      }
      if (ack.status === 'failed') {
        failedTargets.push(target);
        continue;
      }
      if (ack.status === 'already-consumed') {
        consumedTargets.push(target);
        continue;
      }
      containedTargets.push(target);
      if (deadlineMs != null && ackAt > deadlineMs) lateAckTargets.push(target);
    }
    const missingTargets = config.containmentTargets.filter(
      (t) => !containedTargets.includes(t) && !failedTargets.includes(t) && !consumedTargets.includes(t),
    );
    if (failedTargets.length > 0) blockReasons.push('containment-ack-failed');
    if (consumedTargets.length > 0) blockReasons.push('already-consumed-needs-impact-assessment');
    if (lateAckTargets.length > 0) blockReasons.push('containment-ack-late');

    let state: SendPacketRecallState;
    if (rejectionAccepted) {
      state = 'recall-rejected';
      blockReasons.push('recall-rejected');
    } else if (!confirmationAccepted) {
      if (blockReasons.length > 0) {
        state = 'blocked';
      } else {
        state = 'awaiting-confirmation';
        blockReasons.push('awaiting-confirmation');
      }
    } else if (effectiveAt != null && now < effectiveAt) {
      state = 'recall-scheduled';
      blockReasons.push('recall-not-yet-effective');
    } else if (missingTargets.length > 0 || failedTargets.length > 0) {
      state = 'recalling-containment';
      if (missingTargets.length > 0) blockReasons.push('containment-ack-missing');
      if (deadlineMs != null && now > deadlineMs) blockReasons.push('containment-overdue');
    } else if (blockReasons.length > 0) {
      // 生效且遏制账齐但仍有挡因(已消费/迟到/超窗申请等):如实 blocked。
      state = 'blocked';
    } else {
      state = 'recalled-contained';
    }

    const recalledPacket = config.enabled && state === 'recalled-contained' && blockReasons.length === 0;
    items.push({
      recallCaseId,
      packetRef,
      state,
      effectiveAt: effectiveAt != null ? new Date(effectiveAt).toISOString() : null,
      containmentDeadlineAt: deadlineMs != null ? new Date(deadlineMs).toISOString() : null,
      containedTargets,
      missingTargets,
      failedTargets,
      consumedTargets,
      lateAckTargets,
      recalledPacket,
      blockReasons,
    });
  }

  const counts = {
    total: items.length,
    blocked: items.filter((i) => i.state === 'blocked').length,
    awaitingConfirmation: items.filter((i) => i.state === 'awaiting-confirmation').length,
    recallRejected: items.filter((i) => i.state === 'recall-rejected').length,
    recallScheduled: items.filter((i) => i.state === 'recall-scheduled').length,
    recallingContainment: items.filter((i) => i.state === 'recalling-containment').length,
    recalledContained: items.filter((i) => i.state === 'recalled-contained').length,
  };
  const passed = config.enabled && items.length > 0 && items.every((i) => i.blockReasons.length === 0);

  return {
    kind: 'meaning-engine-doors-send-packet-recall',
    passed,
    items,
    counts,
    awaitingConfirmation: items.filter((i) => i.state === 'awaiting-confirmation').map((i) => i.recallCaseId),
    recallRejected: items.filter((i) => i.state === 'recall-rejected').map((i) => i.recallCaseId),
    recallScheduled: items.filter((i) => i.state === 'recall-scheduled').map((i) => i.recallCaseId),
    recallingContainment: items.filter((i) => i.state === 'recalling-containment').map((i) => i.recallCaseId),
    consumedCases: items.filter((i) => i.consumedTargets.length > 0).map((i) => i.recallCaseId),
    recalledPackets: config.enabled ? items.filter((i) => i.recalledPacket).map((i) => i.packetRef) : [],
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketRecallContained(
  cases: SendPacketRecallCase[],
  nowIso: string,
  config: SendPacketRecallConfig = DEFAULT_SEND_PACKET_RECALL_CONFIG,
): SendPacketRecallVerdict {
  const verdict = evaluateSendPacketRecall(cases, nowIso, config);
  if (!verdict.passed) {
    const reasons = verdict.items.flatMap((i) => i.blockReasons.map((r) => `${i.recallCaseId}:${r}`));
    throw new Error(
      `send packet recall not contained: ${reasons.length ? reasons.join(', ') : 'empty-or-disabled'}`,
    );
  }
  return verdict;
}
