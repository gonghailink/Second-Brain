// 意义引擎释放包批准口径 · 真接线新功能片 (liudi-new-s3w98-1225, 2026-12-25)
//
// 建在释放包片与释放包核验片之上:包片管包备没备齐,核验片管副本
// 对不对版,批准台账管有没有可用批准,指挥官签核管指挥官亲自签核;
// 本片管一个释放包的批准案本身——谁申请批哪一个包、批准绑不绑死
// 包摘要、几人批才算过、拒/要求修改/撤销怎样留痕、批准何时过期:
// - 批准绑死包:每案须 approvalCaseId+packetRef+packetDigest(64 位
//   十六进制)+scopeRef+doorCount+备包人+申请人+申请时刻+包有效期
//   +核验材料指针;摘要坏/门数坏/超上限/包已过期/无核验材料逐件
//   点名恒挡,不拿批 A 包的批准送 B 包的门,包一改摘要变旧批准失效。
// - 双人批准硬门:须达到法定人数(可配,默认 2)名互不相同批准人且
//   含 commander;备包人/申请人自批不采信,无证据批准不采信,人数
//   够但无 commander 明标 commander-approval-missing 不凑数,人数
//   不够明标 awaiting-approvals 并报还差几人,不拿待批冒充已批。
// - 裁定四类留痕:approve/reject/request-changes/revoke;每人以最新
//   一笔裁定为准,旧裁定计 supersededDecisions 不双计;reject 与
//   request-changes 须理由+证据,最新裁定里有拒即 rejected、有要求
//   修改即 changes-requested 恒挡,不拿多数批准盖过一笔未消解的拒;
//   revoke 只许 commander 且须理由+证据,撤销后恒挡须重新申请另案。
// - 批准有效期:法定人数齐的时刻起算有效天数(可配),且不晚于包
//   有效期,恰到/过了即 approval-expired 须重新批准,不开永久批准
//   口子;批准过期时刻与包过期时刻取早者如实报。
// - 声称已发出(sentAt 有值)直接抛不受理:批准齐只表示可提交释放
//   裁定,不等于已真发出。批量逐态计数+待批/被拒/要求修改/已撤销/
//   批准过期逐件点名,空批恒不通过,案号/包引用重复直接抛不双计。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读照常
//   出数,approvedPackets 恒空、passed 恒 false、断言抛。
//   批准齐 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本批准模型内在册批准案 0 个,真数未翻。
// 本片只判读释放包批准案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketApprovalRole = 'commander' | 'liudi' | 'auditor';
export type SendPacketApprovalDecisionKind = 'approve' | 'reject' | 'request-changes' | 'revoke';

export interface SendPacketApprovalConfig {
  /** 释放包批准开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 法定批准人数(互不相同且含 commander),可配。 */
  requiredApprovals: number;
  /** 批准有效天数(自法定人数齐时刻起),可配。 */
  approvalValidityDays: number;
  /** 单包门数上限,可配。 */
  maxDoorCount: number;
}

export const DEFAULT_SEND_PACKET_APPROVAL_CONFIG: SendPacketApprovalConfig = {
  enabled: false,
  requiredApprovals: 2,
  approvalValidityDays: 7,
  maxDoorCount: 208,
};

/** 释放包批准快照(2026-12-25 17:22 CST):208 门 ready,在册批准案 0 个,真数未翻。 */
export const SEND_PACKET_APPROVAL_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:22:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  approvedPackets: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export interface SendPacketApprovalDecision {
  /** 裁定人;不得是备包人/申请人(自批不采信)。 */
  decidedBy: string;
  /** 裁定人角色;批准须含 commander,撤销只许 commander。 */
  role: SendPacketApprovalRole;
  /** 裁定种类。 */
  decision: SendPacketApprovalDecisionKind;
  /** 裁定时刻 ISO;不得早于申请、不得在未来。 */
  decidedAt: string;
  /** 裁定证据指针;必填,无证据不采信。 */
  evidenceRef?: string | null;
  /** 理由;reject/request-changes/revoke 必填。 */
  reason?: string | null;
}

export interface SendPacketApprovalCase {
  /** 批准案号;必填,批内不得重复。 */
  approvalCaseId: string;
  /** 释放包引用;必填,批内不得重复。 */
  packetRef: string;
  /** 包摘要 sha256(64 位十六进制);批准绑死此摘要。 */
  packetDigest?: string | null;
  /** 批准范围指针(批次/清单 id);必填。 */
  scopeRef: string;
  /** 本包门数;正整数且不超上限。 */
  doorCount: number;
  /** 备包人;必填,不得自批。 */
  preparedBy: string;
  /** 申请人;必填,不得自批。 */
  requestedBy: string;
  /** 申请时刻 ISO;不得在未来。 */
  requestedAt: string;
  /** 包有效期截止 ISO;必填,恰到/过了即包过期恒挡。 */
  packetExpiresAt?: string | null;
  /** 包核验材料指针;必填,无核验材料不批。 */
  verifyEvidenceRef?: string | null;
  /** 裁定账;每人以最新一笔为准。 */
  decisions?: SendPacketApprovalDecision[];
  /** 声称已发出时刻;有值直接抛,本片永不真发出。 */
  sentAt?: string | null;
}

export type SendPacketApprovalState =
  | 'blocked'
  | 'awaiting-approvals'
  | 'changes-requested'
  | 'rejected'
  | 'revoked'
  | 'approval-expired'
  | 'approved-for-release-decision';

export interface SendPacketApprovalItem {
  approvalCaseId: string;
  packetRef: string;
  state: SendPacketApprovalState;
  /** 采信的最新批准人数;不采信不计。 */
  acceptedApprovals: number;
  /** 还差几人达法定人数;已齐为 0。 */
  approvalsShort: number;
  /** 法定人数齐时刻;未齐为 null 不垫。 */
  quorumAt: string | null;
  /** 批准过期时刻(批准有效期与包有效期取早);未齐为 null。 */
  approvalExpiresAt: string | null;
  /** 被同人更新裁定取代的旧裁定数。 */
  supersededDecisions: number;
  /** 是否可提交释放裁定(法定人数齐含 commander+无拒/改/撤+未过期+开关开)。 */
  approvedPacket: boolean;
  /** 本件挡因逐项点名。 */
  blockReasons: string[];
}

export interface SendPacketApprovalVerdict {
  kind: 'meaning-engine-doors-send-packet-approval';
  /** 全批无挡因且开关开才 true;空批恒 false。 */
  passed: boolean;
  items: SendPacketApprovalItem[];
  counts: {
    total: number;
    blocked: number;
    awaitingApprovals: number;
    changesRequested: number;
    rejected: number;
    revoked: number;
    approvalExpired: number;
    approved: number;
  };
  /** 待批逐件点名。 */
  awaitingApprovals: string[];
  /** 被拒逐件点名。 */
  rejected: string[];
  /** 要求修改逐件点名。 */
  changesRequested: string[];
  /** 已撤销逐件点名。 */
  revoked: string[];
  /** 批准过期逐件点名。 */
  approvalExpired: string[];
  /** 可提交释放裁定的包(开关关恒空);批准齐 ≠ 已真发出。 */
  approvedPackets: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DAY_MS = 86_400_000;
const ROLES: SendPacketApprovalRole[] = ['commander', 'liudi', 'auditor'];
const DECISIONS: SendPacketApprovalDecisionKind[] = ['approve', 'reject', 'request-changes', 'revoke'];

function parseTime(value: string, field: string): number {
  const t = Date.parse(value);
  if (!Number.isFinite(t)) throw new Error(`invalid time ${field}: ${value}`);
  return t;
}

function requireText(value: string | null | undefined, field: string): string {
  if (!value || !value.trim()) throw new Error(`missing ${field}`);
  return value;
}

function validateConfig(config: SendPacketApprovalConfig): void {
  if (!Number.isInteger(config.requiredApprovals) || config.requiredApprovals < 1) {
    throw new Error(`invalid config requiredApprovals: ${config.requiredApprovals}`);
  }
  if (!Number.isFinite(config.approvalValidityDays) || config.approvalValidityDays <= 0) {
    throw new Error(`invalid config approvalValidityDays: ${config.approvalValidityDays}`);
  }
  if (!Number.isInteger(config.maxDoorCount) || config.maxDoorCount < 1) {
    throw new Error(`invalid config maxDoorCount: ${config.maxDoorCount}`);
  }
}

export function evaluateSendPacketApproval(
  cases: SendPacketApprovalCase[],
  nowIso: string,
  config: SendPacketApprovalConfig = DEFAULT_SEND_PACKET_APPROVAL_CONFIG,
): SendPacketApprovalVerdict {
  validateConfig(config);
  const now = parseTime(nowIso, 'now');
  const seenCases = new Set<string>();
  const seenPackets = new Set<string>();
  const items: SendPacketApprovalItem[] = [];

  for (const c of cases) {
    const approvalCaseId = requireText(c.approvalCaseId, 'approvalCaseId');
    if (seenCases.has(approvalCaseId)) throw new Error(`duplicate approvalCaseId: ${approvalCaseId}`);
    seenCases.add(approvalCaseId);
    const packetRef = requireText(c.packetRef, 'packetRef');
    if (seenPackets.has(packetRef)) throw new Error(`duplicate packetRef: ${packetRef}`);
    seenPackets.add(packetRef);
    requireText(c.scopeRef, 'scopeRef');
    const preparedBy = requireText(c.preparedBy, 'preparedBy');
    const requestedBy = requireText(c.requestedBy, 'requestedBy');
    const requestedAt = parseTime(requireText(c.requestedAt, 'requestedAt'), 'requestedAt');
    if (requestedAt > now) throw new Error(`requestedAt in future: ${approvalCaseId}`);
    if (c.sentAt) throw new Error(`sent claim not accepted, approval never sends here: ${approvalCaseId}`);

    const blockReasons: string[] = [];

    if (!c.packetDigest || !/^[0-9a-f]{64}$/i.test(c.packetDigest)) {
      blockReasons.push('packet-digest-missing-or-invalid');
    }
    if (!c.verifyEvidenceRef?.trim()) blockReasons.push('verify-evidence-missing');
    if (!Number.isInteger(c.doorCount) || c.doorCount < 1) {
      blockReasons.push('door-count-invalid');
    } else if (c.doorCount > config.maxDoorCount) {
      blockReasons.push('door-count-over-limit');
    }

    let packetExpiresAt: number | null = null;
    if (!c.packetExpiresAt) {
      blockReasons.push('packet-expiry-missing');
    } else {
      packetExpiresAt = parseTime(c.packetExpiresAt, 'packetExpiresAt');
      if (packetExpiresAt <= requestedAt) throw new Error(`packetExpiresAt not after requestedAt: ${approvalCaseId}`);
      if (now >= packetExpiresAt) blockReasons.push('packet-expired');
    }

    // 裁定账:证据齐/非自批/拒改撤须理由才采信;每人以最新一笔为准。
    type Accepted = { by: string; role: SendPacketApprovalRole; decision: SendPacketApprovalDecisionKind; at: number };
    const latestByDecider = new Map<string, Accepted>();
    let supersededDecisions = 0;
    for (const d of c.decisions ?? []) {
      const by = requireText(d.decidedBy, 'decidedBy');
      if (!ROLES.includes(d.role)) throw new Error(`unknown approver role: ${d.role}`);
      if (!DECISIONS.includes(d.decision)) throw new Error(`unknown decision: ${d.decision}`);
      const at = parseTime(requireText(d.decidedAt, 'decidedAt'), 'decidedAt');
      if (at < requestedAt) throw new Error(`decision before request: ${approvalCaseId}`);
      if (at > now) throw new Error(`decidedAt in future: ${approvalCaseId}`);
      if (by === preparedBy || by === requestedBy) {
        blockReasons.push('self-decision-not-accepted');
        continue;
      }
      if (!d.evidenceRef?.trim()) {
        blockReasons.push('decision-evidence-missing');
        continue;
      }
      if (d.decision !== 'approve' && !d.reason?.trim()) {
        blockReasons.push('decision-reason-missing');
        continue;
      }
      if (d.decision === 'revoke' && d.role !== 'commander') {
        blockReasons.push('revoke-not-commander-not-accepted');
        continue;
      }
      const prev = latestByDecider.get(by);
      if (prev) {
        if (prev.at === at) throw new Error(`same decider same time: ${approvalCaseId}:${by}`);
        supersededDecisions += 1;
        if (prev.at > at) continue;
      }
      latestByDecider.set(by, { by, role: d.role, decision: d.decision, at });
    }

    const latest = [...latestByDecider.values()];
    const approvals = latest.filter((x) => x.decision === 'approve');
    const hasReject = latest.some((x) => x.decision === 'reject');
    const hasChanges = latest.some((x) => x.decision === 'request-changes');
    const hasRevoke = latest.some((x) => x.decision === 'revoke');
    const hasCommander = approvals.some((x) => x.role === 'commander');
    const quorumMet = approvals.length >= config.requiredApprovals && hasCommander;
    if (approvals.length >= config.requiredApprovals && !hasCommander) {
      blockReasons.push('commander-approval-missing');
    }

    let quorumAt: string | null = null;
    let approvalExpiresAt: string | null = null;
    let approvalExpiryMs: number | null = null;
    if (quorumMet) {
      const sorted = [...approvals].sort((x, y) => x.at - y.at);
      let seenCommander = false;
      for (let i = 0; i < sorted.length; i += 1) {
        if (sorted[i].role === 'commander') seenCommander = true;
        if (i + 1 >= config.requiredApprovals && seenCommander) {
          quorumAt = new Date(sorted[i].at).toISOString();
          approvalExpiryMs = sorted[i].at + config.approvalValidityDays * DAY_MS;
          if (packetExpiresAt != null) approvalExpiryMs = Math.min(approvalExpiryMs, packetExpiresAt);
          approvalExpiresAt = new Date(approvalExpiryMs).toISOString();
          break;
        }
      }
    }

    let state: SendPacketApprovalState;
    if (hasRevoke) {
      state = 'revoked';
      blockReasons.push('approval-revoked');
    } else if (hasReject) {
      state = 'rejected';
      blockReasons.push('approval-rejected');
    } else if (hasChanges) {
      state = 'changes-requested';
      blockReasons.push('changes-requested');
    } else if (blockReasons.length > 0) {
      state = 'blocked';
    } else if (!quorumMet) {
      state = 'awaiting-approvals';
      blockReasons.push('awaiting-approvals');
    } else if (approvalExpiryMs != null && now >= approvalExpiryMs) {
      state = 'approval-expired';
      blockReasons.push('approval-expired');
    } else {
      state = 'approved-for-release-decision';
    }

    const approvedPacket = config.enabled && state === 'approved-for-release-decision' && blockReasons.length === 0;
    items.push({
      approvalCaseId,
      packetRef,
      state,
      acceptedApprovals: approvals.length,
      approvalsShort: Math.max(0, config.requiredApprovals - approvals.length),
      quorumAt,
      approvalExpiresAt,
      supersededDecisions,
      approvedPacket,
      blockReasons,
    });
  }

  const counts = {
    total: items.length,
    blocked: items.filter((i) => i.state === 'blocked').length,
    awaitingApprovals: items.filter((i) => i.state === 'awaiting-approvals').length,
    changesRequested: items.filter((i) => i.state === 'changes-requested').length,
    rejected: items.filter((i) => i.state === 'rejected').length,
    revoked: items.filter((i) => i.state === 'revoked').length,
    approvalExpired: items.filter((i) => i.state === 'approval-expired').length,
    approved: items.filter((i) => i.state === 'approved-for-release-decision').length,
  };
  const passed = config.enabled && items.length > 0 && items.every((i) => i.blockReasons.length === 0);

  return {
    kind: 'meaning-engine-doors-send-packet-approval',
    passed,
    items,
    counts,
    awaitingApprovals: items.filter((i) => i.state === 'awaiting-approvals').map((i) => i.approvalCaseId),
    rejected: items.filter((i) => i.state === 'rejected').map((i) => i.approvalCaseId),
    changesRequested: items.filter((i) => i.state === 'changes-requested').map((i) => i.approvalCaseId),
    revoked: items.filter((i) => i.state === 'revoked').map((i) => i.approvalCaseId),
    approvalExpired: items.filter((i) => i.state === 'approval-expired').map((i) => i.approvalCaseId),
    approvedPackets: config.enabled ? items.filter((i) => i.approvedPacket).map((i) => i.packetRef) : [],
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketApprovalReady(
  cases: SendPacketApprovalCase[],
  nowIso: string,
  config: SendPacketApprovalConfig = DEFAULT_SEND_PACKET_APPROVAL_CONFIG,
): SendPacketApprovalVerdict {
  const verdict = evaluateSendPacketApproval(cases, nowIso, config);
  if (!verdict.passed) {
    const reasons = verdict.items.flatMap((i) => i.blockReasons.map((r) => `${i.approvalCaseId}:${r}`));
    throw new Error(
      `send packet approval not ready: ${reasons.length ? reasons.join(', ') : 'empty-or-disabled'}`,
    );
  }
  return verdict;
}
