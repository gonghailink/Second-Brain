// 意义引擎释放包销毁候选口径 · 真接线新功能片 (liudi-new-s3w97-1225, 2026-12-25)
//
// 建在释放包留存片之上:留存片管到期/复核/法律保留并出候选池,
// 本片管候选进池之后到「可提交销毁裁定」之前的治理账——提名、
// 双人批准、法律保留复查新鲜度、冷却期、批准过期,层层留痕:
// - 提名须证据:候选须 archiveId+packetRef+包摘要 sha256+留存到期
//   时刻+提名证据;留存未到期(到期晚于现在)提名恒挡,不提前销毁
//   抹痕;摘要非 64 位十六进制逐件点名,不拿坏摘要进候选账。
// - 双人批准硬门:须两名批准人且互不相同,其中至少一名角色为
//   commander;提名人不得自批;批准须各自证据+时刻,批准早于提名
//   直接抛;只有一名批准明标 awaiting-second-approval,不凑数。
// - 法律保留复查须新鲜:每件须 legalHoldCheckedAt+复查证据,距今
//   超复查窗(可配)列 stale-legal-check 恒挡;复查结果为有保留
//   (legalHold=true)恒挡且须保留证据,无证据保留两头挡;从未
//   复查明标 never-checked 不垫时刻。
// - 冷却期:双批齐后须过冷却天数(可配)才列 ready,冷却中明标
//   cooling-off 并报最早可裁定时刻,不催销毁;批准有效期(可配)
//   过了列 approval-expired 须重新批准,不开永久批准口子。
// - 销毁方式只登记不执行:disposalMethod 三类登记
//   (crypto-shred/secure-delete/physical)须声明,未知方式抛;
//   本片永不真销毁:声称已销毁(disposedAt 有值)直接抛不受理,
//   ready 只表示可提交销毁裁定,不等于已销毁/已批准销毁执行。
// - 批量汇总逐态计数+待第二批/冷却中/批准过期/法律保留逐件
//   点名,空批恒不通过,archiveId 重复直接抛不双计。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读照常
//   出数,readyCandidates 恒空、passed 恒 false、断言抛。
//   销毁候选治理 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收 ≠ 已销毁。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本候选模型内在册候选 0 个,真数未翻。
// 本片只判读销毁候选登记,不真发出、不真销毁、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketDisposalMethod = 'crypto-shred' | 'secure-delete' | 'physical';
export type SendPacketDisposalApproverRole = 'commander' | 'liudi' | 'auditor';

export interface SendPacketDisposalConfig {
  /** 释放包销毁候选开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 法律保留复查新鲜窗天数,可配。 */
  legalCheckWindowDays: number;
  /** 双批齐后冷却天数,可配。 */
  coolingOffDays: number;
  /** 批准有效天数(自第二批时刻起),可配。 */
  approvalValidityDays: number;
}

export const DEFAULT_SEND_PACKET_DISPOSAL_CONFIG: SendPacketDisposalConfig = {
  enabled: false,
  legalCheckWindowDays: 30,
  coolingOffDays: 14,
  approvalValidityDays: 90,
};

/** 释放包销毁候选快照(2026-12-25 17:20 CST):208 门 ready,在册候选 0 个,真数未翻。 */
export const SEND_PACKET_DISPOSAL_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:20:00+08:00',
  readyDoors: 208,
  registeredCandidates: 0,
  readyCandidates: 0,
  disposed: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export interface SendPacketDisposalApproval {
  /** 批准人;不得是提名人,两名批准人互不相同。 */
  approvedBy: string;
  /** 批准人角色;至少一名须为 commander。 */
  role: SendPacketDisposalApproverRole;
  /** 批准时刻 ISO;不得早于提名、不得在未来。 */
  approvedAt: string;
  /** 批准证据指针;必填,无证据不采信。 */
  evidenceRef?: string | null;
}

export interface SendPacketDisposalCandidate {
  /** 归档登记 id;必填,批内不得重复。 */
  archiveId: string;
  /** 释放包引用;必填。 */
  packetRef: string;
  /** 包摘要 sha256(64 位十六进制);必填。 */
  packetDigest?: string | null;
  /** 留存到期 ISO;须已到期(不晚于现在)才可提名。 */
  retentionUntil?: string | null;
  /** 提名人;必填。 */
  nominatedBy: string;
  /** 提名时刻 ISO;不得在未来。 */
  nominatedAt: string;
  /** 提名证据指针;必填。 */
  nominationEvidenceRef?: string | null;
  /** 销毁方式登记;只登记不执行。 */
  disposalMethod?: SendPacketDisposalMethod | null;
  /** 法律保留复查结果;true 恒挡。 */
  legalHold?: boolean;
  /** 法律保留证据;legalHold 时必填。 */
  legalHoldEvidenceRef?: string | null;
  /** 法律保留复查时刻 ISO;缺失明标 never-checked。 */
  legalHoldCheckedAt?: string | null;
  /** 法律保留复查证据;有复查时刻时必填。 */
  legalCheckEvidenceRef?: string | null;
  /** 批准账;须两名互不相同、含 commander、非提名人。 */
  approvals?: SendPacketDisposalApproval[];
  /** 声称已销毁时刻;有值直接抛,本片永不真销毁。 */
  disposedAt?: string | null;
}

export type SendPacketDisposalState =
  | 'blocked'
  | 'awaiting-second-approval'
  | 'cooling-off'
  | 'approval-expired'
  | 'ready-for-disposal-decision';

export interface SendPacketDisposalItem {
  archiveId: string;
  packetRef: string;
  state: SendPacketDisposalState;
  /** 采信的批准人数(证据齐/非自批/互不相同);不采信不计。 */
  acceptedApprovals: number;
  /** 双批齐时刻(第二批);未齐为 null 不垫。 */
  dualApprovedAt: string | null;
  /** 冷却结束/最早可裁定时刻;未双批为 null。 */
  readyAt: string | null;
  /** 批准过期时刻;未双批为 null。 */
  approvalExpiresAt: string | null;
  /** 是否可提交销毁裁定(双批+复查新鲜无保留+冷却过+批准未过期+开关开)。 */
  readyCandidate: boolean;
  /** 本件挡因逐项点名。 */
  blockReasons: string[];
}

export interface SendPacketDisposalVerdict {
  kind: 'meaning-engine-doors-send-packet-disposal';
  /** 全批无挡因且开关开才 true;空批恒 false。 */
  passed: boolean;
  items: SendPacketDisposalItem[];
  counts: {
    total: number;
    blocked: number;
    awaitingSecondApproval: number;
    coolingOff: number;
    approvalExpired: number;
    ready: number;
  };
  /** 待第二批逐件点名。 */
  awaitingSecondApproval: string[];
  /** 冷却中逐件点名。 */
  coolingOff: string[];
  /** 批准过期逐件点名。 */
  approvalExpired: string[];
  /** 法律保留逐件点名。 */
  legalHold: string[];
  /** 可提交销毁裁定候选(开关关恒空);ready ≠ 已销毁。 */
  readyCandidates: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DAY_MS = 86_400_000;
const METHODS: SendPacketDisposalMethod[] = ['crypto-shred', 'secure-delete', 'physical'];
const ROLES: SendPacketDisposalApproverRole[] = ['commander', 'liudi', 'auditor'];

function parseTime(value: string, field: string): number {
  const t = Date.parse(value);
  if (!Number.isFinite(t)) throw new Error(`invalid time ${field}: ${value}`);
  return t;
}

function requireText(value: string | null | undefined, field: string): string {
  if (!value || !value.trim()) throw new Error(`missing ${field}`);
  return value;
}

function validateConfig(config: SendPacketDisposalConfig): void {
  for (const [field, v] of [
    ['legalCheckWindowDays', config.legalCheckWindowDays],
    ['coolingOffDays', config.coolingOffDays],
    ['approvalValidityDays', config.approvalValidityDays],
  ] as const) {
    if (!Number.isFinite(v) || v < 0) throw new Error(`invalid config ${field}: ${v}`);
  }
  if (config.approvalValidityDays <= config.coolingOffDays) {
    throw new Error('approvalValidityDays must exceed coolingOffDays');
  }
}

export function evaluateSendPacketDisposal(
  candidates: SendPacketDisposalCandidate[],
  nowIso: string,
  config: SendPacketDisposalConfig = DEFAULT_SEND_PACKET_DISPOSAL_CONFIG,
): SendPacketDisposalVerdict {
  validateConfig(config);
  const now = parseTime(nowIso, 'now');
  const seen = new Set<string>();
  const items: SendPacketDisposalItem[] = [];

  for (const c of candidates) {
    const archiveId = requireText(c.archiveId, 'archiveId');
    if (seen.has(archiveId)) throw new Error(`duplicate archiveId: ${archiveId}`);
    seen.add(archiveId);
    const packetRef = requireText(c.packetRef, 'packetRef');
    const nominatedBy = requireText(c.nominatedBy, 'nominatedBy');
    const nominatedAt = parseTime(requireText(c.nominatedAt, 'nominatedAt'), 'nominatedAt');
    if (nominatedAt > now) throw new Error(`nominatedAt in future: ${archiveId}`);
    if (c.disposedAt) throw new Error(`disposed claim not accepted, disposal never executed here: ${archiveId}`);
    if (c.disposalMethod != null && !METHODS.includes(c.disposalMethod)) {
      throw new Error(`unknown disposalMethod: ${c.disposalMethod}`);
    }

    const blockReasons: string[] = [];

    if (!c.packetDigest || !/^[0-9a-f]{64}$/i.test(c.packetDigest)) {
      blockReasons.push('packet-digest-missing-or-invalid');
    }
    if (!c.nominationEvidenceRef?.trim()) blockReasons.push('nomination-evidence-missing');
    if (!c.disposalMethod) blockReasons.push('disposal-method-undeclared');

    if (!c.retentionUntil) {
      blockReasons.push('retention-until-missing');
    } else if (parseTime(c.retentionUntil, 'retentionUntil') > now) {
      blockReasons.push('retention-not-expired');
    }

    // 法律保留复查:须新鲜+证据,保留恒挡。
    if (!c.legalHoldCheckedAt) {
      blockReasons.push('legal-check-never-checked');
    } else {
      const checkedAt = parseTime(c.legalHoldCheckedAt, 'legalHoldCheckedAt');
      if (checkedAt > now) throw new Error(`legalHoldCheckedAt in future: ${archiveId}`);
      if (!c.legalCheckEvidenceRef?.trim()) blockReasons.push('legal-check-evidence-missing');
      if (now - checkedAt > config.legalCheckWindowDays * DAY_MS) {
        blockReasons.push('legal-check-stale');
      }
    }
    if (c.legalHold) {
      blockReasons.push('legal-hold-active');
      if (!c.legalHoldEvidenceRef?.trim()) blockReasons.push('legal-hold-evidence-missing');
    }

    // 双人批准:证据齐/非提名人/互不相同/含 commander 才采信计数。
    const approvals = c.approvals ?? [];
    const accepted: { by: string; role: SendPacketDisposalApproverRole; at: number }[] = [];
    for (const a of approvals) {
      const by = requireText(a.approvedBy, 'approvedBy');
      if (!ROLES.includes(a.role)) throw new Error(`unknown approver role: ${a.role}`);
      const at = parseTime(requireText(a.approvedAt, 'approvedAt'), 'approvedAt');
      if (at < nominatedAt) throw new Error(`approval before nomination: ${archiveId}`);
      if (at > now) throw new Error(`approvedAt in future: ${archiveId}`);
      if (by === nominatedBy) {
        blockReasons.push('self-approval-not-accepted');
        continue;
      }
      if (!a.evidenceRef?.trim()) {
        blockReasons.push('approval-evidence-missing');
        continue;
      }
      if (accepted.some((x) => x.by === by)) {
        blockReasons.push('duplicate-approver-not-counted');
        continue;
      }
      accepted.push({ by, role: a.role, at });
    }
    if (accepted.length >= 2 && !accepted.some((x) => x.role === 'commander')) {
      blockReasons.push('commander-approval-missing');
    }

    let dualApprovedAt: string | null = null;
    let readyAt: string | null = null;
    let approvalExpiresAt: string | null = null;
    let state: SendPacketDisposalState;

    const hardBlocked = blockReasons.some(
      (r) => r !== 'commander-approval-missing',
    ) || blockReasons.includes('commander-approval-missing');

    if (accepted.length >= 2 && accepted.some((x) => x.role === 'commander')) {
      const sorted = [...accepted].sort((x, y) => x.at - y.at);
      const dualAt = sorted[1].at;
      dualApprovedAt = new Date(dualAt).toISOString();
      readyAt = new Date(dualAt + config.coolingOffDays * DAY_MS).toISOString();
      approvalExpiresAt = new Date(dualAt + config.approvalValidityDays * DAY_MS).toISOString();
      if (hardBlocked) {
        state = 'blocked';
      } else if (now >= dualAt + config.approvalValidityDays * DAY_MS) {
        state = 'approval-expired';
        blockReasons.push('approval-expired');
      } else if (now < dualAt + config.coolingOffDays * DAY_MS) {
        state = 'cooling-off';
        blockReasons.push('cooling-off');
      } else {
        state = 'ready-for-disposal-decision';
      }
    } else if (hardBlocked && accepted.length === 0 && blockReasons.some((r) =>
      ['retention-not-expired', 'legal-hold-active', 'packet-digest-missing-or-invalid'].includes(r))) {
      state = 'blocked';
    } else if (accepted.length === 1 || (accepted.length >= 2 && !accepted.some((x) => x.role === 'commander'))) {
      state = hardBlocked && blockReasons.some((r) =>
        ['retention-not-expired', 'legal-hold-active'].includes(r)) ? 'blocked' : 'awaiting-second-approval';
      if (state === 'awaiting-second-approval') blockReasons.push('awaiting-second-approval');
    } else {
      state = 'blocked';
      if (accepted.length === 0) blockReasons.push('no-approval');
    }

    const readyCandidate = config.enabled && state === 'ready-for-disposal-decision' && blockReasons.length === 0;
    items.push({
      archiveId,
      packetRef,
      state,
      acceptedApprovals: accepted.length,
      dualApprovedAt,
      readyAt,
      approvalExpiresAt,
      readyCandidate,
      blockReasons,
    });
  }

  const counts = {
    total: items.length,
    blocked: items.filter((i) => i.state === 'blocked').length,
    awaitingSecondApproval: items.filter((i) => i.state === 'awaiting-second-approval').length,
    coolingOff: items.filter((i) => i.state === 'cooling-off').length,
    approvalExpired: items.filter((i) => i.state === 'approval-expired').length,
    ready: items.filter((i) => i.state === 'ready-for-disposal-decision').length,
  };
  const passed = config.enabled && items.length > 0 && items.every((i) => i.blockReasons.length === 0);

  return {
    kind: 'meaning-engine-doors-send-packet-disposal',
    passed,
    items,
    counts,
    awaitingSecondApproval: items.filter((i) => i.state === 'awaiting-second-approval').map((i) => i.archiveId),
    coolingOff: items.filter((i) => i.state === 'cooling-off').map((i) => i.archiveId),
    approvalExpired: items.filter((i) => i.state === 'approval-expired').map((i) => i.archiveId),
    legalHold: candidates.filter((c) => c.legalHold).map((c) => c.archiveId),
    readyCandidates: config.enabled ? items.filter((i) => i.readyCandidate).map((i) => i.archiveId) : [],
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketDisposalReady(
  candidates: SendPacketDisposalCandidate[],
  nowIso: string,
  config: SendPacketDisposalConfig = DEFAULT_SEND_PACKET_DISPOSAL_CONFIG,
): SendPacketDisposalVerdict {
  const verdict = evaluateSendPacketDisposal(candidates, nowIso, config);
  if (!verdict.passed) {
    const reasons = verdict.items.flatMap((i) => i.blockReasons.map((r) => `${i.archiveId}:${r}`));
    throw new Error(
      `send packet disposal not ready: ${reasons.length ? reasons.join(', ') : 'empty-or-disabled'}`,
    );
  }
  return verdict;
}
