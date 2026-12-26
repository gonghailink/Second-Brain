// 意义引擎释放包撤销口径 · 真接线新功能片 (liudi-new-s3w99-1225, 2026-12-25)
//
// 建在释放包批准片之上:批准片管批准案本身与裁定账里的一笔 revoke
// 裁定;本片管批准之后把一个释放包真正撤下来的全程治理——谁因何
// 申请撤销、指挥官确认没确认、何时生效、撤销有没有传到每个下游
// 并拿到确认:
// - 撤销绑死包与批准:每案须 revokeCaseId+packetRef+packetDigest
//   (64 位十六进制)+approvalCaseId+scopeRef+doorCount+备包人
//   +批准齐时刻+包有效期;摘要坏/门数坏超限/批准齐晚于撤销申请/
//   包已过期逐件点名恒挡,不拿撤 A 包的案子撤 B 包。
// - 申请分类留痕:撤销申请须申请人+角色+分类+理由+证据+时刻,
//   分类只认登记六类(包已变更/范围错误/许可变更/安全/重复包/
//   指挥官令),分类外直接抛不自创类;无理由无证据不受理。
// - 确认只许指挥官:确认人须 commander 且不得是申请人,须确认
//   证据与生效时刻,生效不得早于确认;确认与拒绝同案并存判矛盾
//   恒挡;拒绝须指挥官+理由+证据,被拒的撤销不生效、包状态照旧
//   但本案恒不通过,不拿拒绝冒充已撤销。未确认明标待确认。
// - 生效与传播分开判:生效时刻未到明标 revoke-scheduled,确认后
//   包即冻结待撤不许再用;生效已到但下游确认未齐明标传播中,
//   逐目标点名缺确认/确认失败/无证据确认不采信/确认早于确认
//   时刻不采信;传播确认超窗(可配)逐件点名迟到,迟到确认照计
//   但本案恒不通过。全部下游确认齐且生效已到才 revoked-effective。
// - 替代包对账:声明替代包引用时不得与被撤包相同,自替代恒挡;
//   撤销生效 ≠ 替代包已批准 ≠ 已真发出。声称已发出(sentAt 有值)
//   直接抛:已发出的包不能靠撤销案假装没发,走召回另账。
// - 批量逐态计数+待确认/被拒/已排期/传播中/已生效逐件点名,
//   空批恒不通过,案号/包引用重复直接抛不双计。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读照常
//   出数,revokedPackets 恒空、passed 恒 false、断言抛。
//   撤销生效 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本撤销模型内在册撤销案 0 个,真数未翻。
// 本片只判读释放包撤销案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketRevokeRole = 'commander' | 'liudi' | 'auditor';
export type SendPacketRevokeReasonCategory =
  | 'packet-changed'
  | 'scope-error'
  | 'license-change'
  | 'security'
  | 'duplicate-packet'
  | 'commander-order';

export interface SendPacketRevokeConfig {
  /** 释放包撤销开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 撤销须传播确认的下游目标清单,可配。 */
  propagationTargets: string[];
  /** 生效后传播确认窗(小时),可配;超窗确认逐件点名迟到。 */
  propagationAckWindowHours: number;
  /** 单包门数上限,可配。 */
  maxDoorCount: number;
}

export const DEFAULT_SEND_PACKET_REVOKE_CONFIG: SendPacketRevokeConfig = {
  enabled: false,
  propagationTargets: ['send-queue', 'bus-gate', 'cockpit-exposure', 'receipt-ledger'],
  propagationAckWindowHours: 24,
  maxDoorCount: 208,
};

/** 释放包撤销快照(2026-12-25 17:23 CST):208 门 ready,在册撤销案 0 个,真数未翻。 */
export const SEND_PACKET_REVOKE_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:23:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  revokedPackets: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export interface SendPacketRevokeRequest {
  /** 撤销申请人;必填,不得自确认。 */
  requestedBy: string;
  /** 申请人角色。 */
  role: SendPacketRevokeRole;
  /** 撤销分类;只认登记六类。 */
  category: SendPacketRevokeReasonCategory;
  /** 撤销理由;必填。 */
  reason?: string | null;
  /** 申请证据指针;必填,无证据不受理。 */
  evidenceRef?: string | null;
  /** 申请时刻 ISO;不得早于批准齐、不得在未来。 */
  requestedAt: string;
}

export interface SendPacketRevokeConfirmation {
  /** 确认人;只许 commander 且不得是申请人。 */
  confirmedBy: string;
  /** 确认人角色;非 commander 不采信。 */
  role: SendPacketRevokeRole;
  /** 确认时刻 ISO;不得早于申请、不得在未来。 */
  confirmedAt: string;
  /** 生效时刻 ISO;必填,不得早于确认。 */
  effectiveAt?: string | null;
  /** 确认证据指针;必填。 */
  evidenceRef?: string | null;
}

export interface SendPacketRevokeRejection {
  /** 拒绝人;只许 commander。 */
  rejectedBy: string;
  /** 拒绝人角色;非 commander 不采信。 */
  role: SendPacketRevokeRole;
  /** 拒绝时刻 ISO;不得早于申请、不得在未来。 */
  rejectedAt: string;
  /** 拒绝理由;必填。 */
  reason?: string | null;
  /** 拒绝证据指针;必填。 */
  evidenceRef?: string | null;
}

export interface SendPacketRevokePropagationAck {
  /** 下游目标;须在配置清单内,重复直接抛。 */
  target: string;
  /** 确认状态。 */
  status: 'acked' | 'failed';
  /** 确认人/系统;必填。 */
  ackBy: string;
  /** 确认时刻 ISO;不得早于撤销确认、不得在未来。 */
  ackAt: string;
  /** 确认证据指针;必填,无证据不采信。 */
  evidenceRef?: string | null;
}

export interface SendPacketRevokeCase {
  /** 撤销案号;必填,批内不得重复。 */
  revokeCaseId: string;
  /** 被撤释放包引用;必填,批内不得重复。 */
  packetRef: string;
  /** 包摘要 sha256(64 位十六进制);撤销绑死此摘要。 */
  packetDigest?: string | null;
  /** 原批准案号;必填。 */
  approvalCaseId: string;
  /** 批准范围指针;必填。 */
  scopeRef: string;
  /** 本包门数;正整数且不超上限。 */
  doorCount: number;
  /** 备包人;必填。 */
  preparedBy: string;
  /** 原批准法定人数齐时刻 ISO;必填,撤销申请不得早于它。 */
  approvalQuorumAt: string;
  /** 包有效期截止 ISO;必填,恰到/过了即包过期恒挡。 */
  packetExpiresAt?: string | null;
  /** 撤销申请;必填。 */
  request: SendPacketRevokeRequest;
  /** 指挥官确认;无确认明标待确认。 */
  confirmation?: SendPacketRevokeConfirmation | null;
  /** 指挥官拒绝;与确认并存判矛盾。 */
  rejection?: SendPacketRevokeRejection | null;
  /** 下游传播确认账。 */
  propagationAcks?: SendPacketRevokePropagationAck[];
  /** 替代包引用;声明时不得与被撤包相同。 */
  supersededByPacketRef?: string | null;
  /** 声称已发出时刻;有值直接抛,已发出的包走召回另账。 */
  sentAt?: string | null;
}

export type SendPacketRevokeState =
  | 'blocked'
  | 'awaiting-confirmation'
  | 'revoke-rejected'
  | 'revoke-scheduled'
  | 'revoking-propagation'
  | 'revoked-effective';

export interface SendPacketRevokeItem {
  revokeCaseId: string;
  packetRef: string;
  state: SendPacketRevokeState;
  /** 生效时刻;未确认/确认不采信为 null 不垫。 */
  effectiveAt: string | null;
  /** 传播确认截止时刻(生效+确认窗);未确认采信为 null。 */
  propagationDeadlineAt: string | null;
  /** 已采信的下游确认目标。 */
  ackedTargets: string[];
  /** 缺确认的下游目标逐件点名。 */
  missingTargets: string[];
  /** 确认失败的下游目标逐件点名。 */
  failedTargets: string[];
  /** 超窗迟到的确认目标逐件点名。 */
  lateAckTargets: string[];
  /** 是否撤销已生效且传播齐(开关开才 true)。 */
  revokedPacket: boolean;
  /** 本件挡因逐项点名。 */
  blockReasons: string[];
}

export interface SendPacketRevokeVerdict {
  kind: 'meaning-engine-doors-send-packet-revoke';
  /** 全批撤销生效传播齐且开关开才 true;空批恒 false。 */
  passed: boolean;
  items: SendPacketRevokeItem[];
  counts: {
    total: number;
    blocked: number;
    awaitingConfirmation: number;
    revokeRejected: number;
    revokeScheduled: number;
    revokingPropagation: number;
    revokedEffective: number;
  };
  /** 待确认逐件点名。 */
  awaitingConfirmation: string[];
  /** 撤销被拒逐件点名。 */
  revokeRejected: string[];
  /** 已确认待生效逐件点名。 */
  revokeScheduled: string[];
  /** 生效后传播未齐逐件点名。 */
  revokingPropagation: string[];
  /** 撤销已生效的包(开关关恒空);撤销生效 ≠ 已真发出。 */
  revokedPackets: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const HOUR_MS = 3_600_000;
const ROLES: SendPacketRevokeRole[] = ['commander', 'liudi', 'auditor'];
const CATEGORIES: SendPacketRevokeReasonCategory[] = [
  'packet-changed',
  'scope-error',
  'license-change',
  'security',
  'duplicate-packet',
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

function validateConfig(config: SendPacketRevokeConfig): void {
  if (!Array.isArray(config.propagationTargets) || config.propagationTargets.length === 0) {
    throw new Error('invalid config propagationTargets: empty');
  }
  const seen = new Set<string>();
  for (const t of config.propagationTargets) {
    if (!t?.trim()) throw new Error('invalid config propagationTargets: blank target');
    if (seen.has(t)) throw new Error(`invalid config propagationTargets: duplicate ${t}`);
    seen.add(t);
  }
  if (!Number.isFinite(config.propagationAckWindowHours) || config.propagationAckWindowHours <= 0) {
    throw new Error(`invalid config propagationAckWindowHours: ${config.propagationAckWindowHours}`);
  }
  if (!Number.isInteger(config.maxDoorCount) || config.maxDoorCount < 1) {
    throw new Error(`invalid config maxDoorCount: ${config.maxDoorCount}`);
  }
}

export function evaluateSendPacketRevoke(
  cases: SendPacketRevokeCase[],
  nowIso: string,
  config: SendPacketRevokeConfig = DEFAULT_SEND_PACKET_REVOKE_CONFIG,
): SendPacketRevokeVerdict {
  validateConfig(config);
  const now = parseTime(nowIso, 'now');
  const seenCases = new Set<string>();
  const seenPackets = new Set<string>();
  const items: SendPacketRevokeItem[] = [];

  for (const c of cases) {
    const revokeCaseId = requireText(c.revokeCaseId, 'revokeCaseId');
    if (seenCases.has(revokeCaseId)) throw new Error(`duplicate revokeCaseId: ${revokeCaseId}`);
    seenCases.add(revokeCaseId);
    const packetRef = requireText(c.packetRef, 'packetRef');
    if (seenPackets.has(packetRef)) throw new Error(`duplicate packetRef: ${packetRef}`);
    seenPackets.add(packetRef);
    requireText(c.approvalCaseId, 'approvalCaseId');
    requireText(c.scopeRef, 'scopeRef');
    requireText(c.preparedBy, 'preparedBy');
    const quorumAt = parseTime(requireText(c.approvalQuorumAt, 'approvalQuorumAt'), 'approvalQuorumAt');
    if (quorumAt > now) throw new Error(`approvalQuorumAt in future: ${revokeCaseId}`);
    if (c.sentAt) throw new Error(`sent claim not accepted, sent packet needs recall ledger: ${revokeCaseId}`);
    if (!c.request) throw new Error(`missing revoke request: ${revokeCaseId}`);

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

    let packetExpiresAt: number | null = null;
    if (!c.packetExpiresAt) {
      blockReasons.push('packet-expiry-missing');
    } else {
      packetExpiresAt = parseTime(c.packetExpiresAt, 'packetExpiresAt');
      if (packetExpiresAt <= quorumAt) throw new Error(`packetExpiresAt not after approvalQuorumAt: ${revokeCaseId}`);
      // 包在撤销申请前已过期则撤销无对象;生效后才过期不回头挡已生效撤销。
      if (packetExpiresAt <= parseTime(requireText(c.request?.requestedAt, 'requestedAt'), 'requestedAt')) {
        blockReasons.push('packet-expired');
      }
    }

    // 撤销申请:分类登记内、理由证据齐、时刻不早于批准齐。
    const req = c.request;
    const requestedBy = requireText(req.requestedBy, 'requestedBy');
    if (!ROLES.includes(req.role)) throw new Error(`unknown requester role: ${req.role}`);
    if (!CATEGORIES.includes(req.category)) throw new Error(`unknown revoke category: ${req.category}`);
    const requestedAt = parseTime(requireText(req.requestedAt, 'requestedAt'), 'requestedAt');
    if (requestedAt < quorumAt) throw new Error(`revoke request before approval quorum: ${revokeCaseId}`);
    if (requestedAt > now) throw new Error(`requestedAt in future: ${revokeCaseId}`);
    if (!req.reason?.trim()) blockReasons.push('revoke-reason-missing');
    if (!req.evidenceRef?.trim()) blockReasons.push('revoke-evidence-missing');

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
      if (confirmedAt < requestedAt) throw new Error(`confirmation before request: ${revokeCaseId}`);
      if (confirmedAt > now) throw new Error(`confirmedAt in future: ${revokeCaseId}`);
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
        if (effectiveAt < confirmedAt) throw new Error(`effectiveAt before confirmedAt: ${revokeCaseId}`);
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
      if (rejectedAt < requestedAt) throw new Error(`rejection before request: ${revokeCaseId}`);
      if (rejectedAt > now) throw new Error(`rejectedAt in future: ${revokeCaseId}`);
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

    // 下游传播确认:目标登记内不重复,证据齐且不早于撤销确认才采信。
    const ackedTargets: string[] = [];
    const failedTargets: string[] = [];
    const lateAckTargets: string[] = [];
    const seenTargets = new Set<string>();
    const deadlineMs = effectiveAt != null ? effectiveAt + config.propagationAckWindowHours * HOUR_MS : null;
    for (const ack of c.propagationAcks ?? []) {
      const target = requireText(ack.target, 'target');
      if (!config.propagationTargets.includes(target)) throw new Error(`unknown propagation target: ${target}`);
      if (seenTargets.has(target)) throw new Error(`duplicate propagation target: ${revokeCaseId}:${target}`);
      seenTargets.add(target);
      requireText(ack.ackBy, 'ackBy');
      if (ack.status !== 'acked' && ack.status !== 'failed') throw new Error(`unknown ack status: ${ack.status}`);
      const ackAt = parseTime(requireText(ack.ackAt, 'ackAt'), 'ackAt');
      if (ackAt > now) throw new Error(`ackAt in future: ${revokeCaseId}`);
      if (!confirmationAccepted || confirmedAt == null) {
        blockReasons.push('propagation-ack-before-confirmation-not-accepted');
        continue;
      }
      if (ackAt < confirmedAt) {
        blockReasons.push('propagation-ack-before-confirmation-not-accepted');
        continue;
      }
      if (!ack.evidenceRef?.trim()) {
        blockReasons.push('propagation-ack-evidence-missing');
        continue;
      }
      if (ack.status === 'failed') {
        failedTargets.push(target);
        continue;
      }
      ackedTargets.push(target);
      if (deadlineMs != null && ackAt > deadlineMs) lateAckTargets.push(target);
    }
    const missingTargets = config.propagationTargets.filter(
      (t) => !ackedTargets.includes(t) && !failedTargets.includes(t),
    );
    if (failedTargets.length > 0) blockReasons.push('propagation-ack-failed');
    if (lateAckTargets.length > 0) blockReasons.push('propagation-ack-late');

    let state: SendPacketRevokeState;
    if (rejectionAccepted) {
      state = 'revoke-rejected';
      blockReasons.push('revoke-rejected');
    } else if (!confirmationAccepted) {
      if (blockReasons.length > 0) {
        state = 'blocked';
      } else {
        state = 'awaiting-confirmation';
        blockReasons.push('awaiting-confirmation');
      }
    } else if (blockReasons.length > 0 && effectiveAt != null && now >= effectiveAt && missingTargets.length === 0 && failedTargets.length === 0) {
      // 生效且传播齐但仍有挡因(如迟到确认/包过期):如实 blocked,不冒充生效通过。
      state = 'blocked';
    } else if (effectiveAt != null && now < effectiveAt) {
      state = 'revoke-scheduled';
      blockReasons.push('revoke-not-yet-effective');
    } else if (missingTargets.length > 0 || failedTargets.length > 0) {
      state = 'revoking-propagation';
      if (missingTargets.length > 0) blockReasons.push('propagation-ack-missing');
      if (deadlineMs != null && now > deadlineMs) blockReasons.push('propagation-overdue');
    } else if (blockReasons.length > 0) {
      state = 'blocked';
    } else {
      state = 'revoked-effective';
    }

    const revokedPacket = config.enabled && state === 'revoked-effective' && blockReasons.length === 0;
    items.push({
      revokeCaseId,
      packetRef,
      state,
      effectiveAt: effectiveAt != null ? new Date(effectiveAt).toISOString() : null,
      propagationDeadlineAt: deadlineMs != null ? new Date(deadlineMs).toISOString() : null,
      ackedTargets,
      missingTargets,
      failedTargets,
      lateAckTargets,
      revokedPacket,
      blockReasons,
    });
  }

  const counts = {
    total: items.length,
    blocked: items.filter((i) => i.state === 'blocked').length,
    awaitingConfirmation: items.filter((i) => i.state === 'awaiting-confirmation').length,
    revokeRejected: items.filter((i) => i.state === 'revoke-rejected').length,
    revokeScheduled: items.filter((i) => i.state === 'revoke-scheduled').length,
    revokingPropagation: items.filter((i) => i.state === 'revoking-propagation').length,
    revokedEffective: items.filter((i) => i.state === 'revoked-effective').length,
  };
  const passed = config.enabled && items.length > 0 && items.every((i) => i.blockReasons.length === 0);

  return {
    kind: 'meaning-engine-doors-send-packet-revoke',
    passed,
    items,
    counts,
    awaitingConfirmation: items.filter((i) => i.state === 'awaiting-confirmation').map((i) => i.revokeCaseId),
    revokeRejected: items.filter((i) => i.state === 'revoke-rejected').map((i) => i.revokeCaseId),
    revokeScheduled: items.filter((i) => i.state === 'revoke-scheduled').map((i) => i.revokeCaseId),
    revokingPropagation: items.filter((i) => i.state === 'revoking-propagation').map((i) => i.revokeCaseId),
    revokedPackets: config.enabled ? items.filter((i) => i.revokedPacket).map((i) => i.packetRef) : [],
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketRevokeEffective(
  cases: SendPacketRevokeCase[],
  nowIso: string,
  config: SendPacketRevokeConfig = DEFAULT_SEND_PACKET_REVOKE_CONFIG,
): SendPacketRevokeVerdict {
  const verdict = evaluateSendPacketRevoke(cases, nowIso, config);
  if (!verdict.passed) {
    const reasons = verdict.items.flatMap((i) => i.blockReasons.map((r) => `${i.revokeCaseId}:${r}`));
    throw new Error(
      `send packet revoke not effective: ${reasons.length ? reasons.join(', ') : 'empty-or-disabled'}`,
    );
  }
  return verdict;
}
