// 意义引擎释放包裁定口径 · 真接线新功能片 (liudi-new-s3w110-1225, 2026-12-25)
//
// 建在释放包批准片之上:批准片管双人批准案与法定人数,本片管批准
// 齐之后的那一笔最终释放裁定——谁裁、裁成什么、条件满没满、异议
// 消没消、申诉结没结、裁定何时生效何时过期:
// - 裁定绑死批准与包:每案须 rulingCaseId+packetRef+packetDigest
//   (64 位十六进制)+approvalCaseId+批准齐时刻+批准过期时刻+
//   scopeRef+doorCount+备包人+申请人+申请时刻+包有效期+核验材料
//   指针;摘要坏/门数坏超限/无核验材料/批准齐时刻缺失或不早于
//   批准过期逐件点名恒挡,不拿批 A 包的批准裁 B 包的门。
// - 最终裁定只许指挥官:ruledBy 角色须 commander 且不得是备包人/
//   申请人(自裁不采信),须裁定理由+证据;裁定种类只认登记四类
//   release/hold/reject/conditional-release,种类外抛不自创;
//   裁定不得早于申请与批准齐、不得在未来、不得在批准过期或包
//   过期之后落笔——批准已过期先重新批准,不许拿过期批准补裁定。
// - 四类裁定分账:hold/reject 恒挡且须理由证据,明标 held/rejected
//   不冒充待裁;release 附带条件时按条件账判,条件未满不放行;
//   conditional-release 须登记条件清单,无条件清单恒挡,逐条条件
//   须满足时刻+证据才算满,满足早于裁定/在未来/无证据逐条点名,
//   条件全满才 ruled-for-release,未满明标 conditional-pending
//   并逐条点名未满条件,不拿附条件裁定冒充无条件放行。
// - 异议与申诉分开判:异议须异议人+角色+理由+证据,未消解异议
//   恒挡(明标 dissent-pending),消解须消解时刻+证据且不早于
//   异议;申诉须在申诉窗(可配)内提出且理由证据齐,未决申诉
//   恒挡(明标 appeal-pending),申诉裁决 uphold 才恢复原裁定
//   效力,overturn 恒挡须重新走批准与裁定,不悄悄翻案不留痕。
// - 生效与过期:生效时刻不得早于裁定,未到生效明标
//   awaiting-effective;裁定过期取裁定有效期(可配)/批准过期/
//   包过期三者最早,恰到/过了即 ruling-expired 须重新裁定,
//   不开永久裁定口子;被新裁定取代(supersededBy)恒挡走新案。
// - 声称已发出(sentAt 有值)直接抛不受理:裁定放行只表示可提交
//   释放执行,不等于已真发出。批量逐态计数+待裁/暂缓/被拒/
//   条件未满/异议未消/申诉未决/待生效/裁定过期逐件点名,空批
//   恒不通过,案号/包引用/批准案号重复直接抛不双计。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读照常
//   出数,ruledPackets 恒空、passed 恒 false、断言抛。
//   裁定放行 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本裁定模型内在册裁定案 0 个,真数未翻。
// 本片只判读释放包裁定案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketRulingRole = 'commander' | 'liudi' | 'auditor';
export type SendPacketRulingKind = 'release' | 'hold' | 'reject' | 'conditional-release';
export type SendPacketAppealOutcome = 'uphold' | 'overturn';

export interface SendPacketRulingConfig {
  /** 释放包裁定开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 裁定有效天数(自裁定时刻起,且不晚于批准/包过期),可配。 */
  rulingValidityDays: number;
  /** 申诉窗天数(自裁定时刻起),可配。 */
  appealWindowDays: number;
  /** 单包门数上限,可配。 */
  maxDoorCount: number;
}

export const DEFAULT_SEND_PACKET_RULING_CONFIG: SendPacketRulingConfig = {
  enabled: false,
  rulingValidityDays: 3,
  appealWindowDays: 7,
  maxDoorCount: 208,
};

/** 释放包裁定快照(2026-12-25 17:43 CST):208 门 ready,在册裁定案 0 个,真数未翻。 */
export const SEND_PACKET_RULING_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:43:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  ruledPackets: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export interface SendPacketRulingCondition {
  /** 条件号;案内不得重复。 */
  conditionId: string;
  /** 条件说明;必填。 */
  description: string;
  /** 满足时刻 ISO;未满足为 null,不垫已满足。 */
  satisfiedAt?: string | null;
  /** 满足证据指针;声称满足须双齐。 */
  evidenceRef?: string | null;
}

export interface SendPacketRulingDecision {
  /** 裁定人;须 commander 且不得是备包人/申请人。 */
  ruledBy: string;
  /** 裁定人角色;最终裁定只许 commander。 */
  role: SendPacketRulingRole;
  /** 裁定种类;只认登记四类。 */
  kind: SendPacketRulingKind;
  /** 裁定时刻 ISO;不得早于申请与批准齐、不得在未来。 */
  ruledAt: string;
  /** 裁定理由;四类皆必填。 */
  reason?: string | null;
  /** 裁定证据指针;必填。 */
  evidenceRef?: string | null;
  /** 生效时刻 ISO;缺省即裁定时刻,不得早于裁定。 */
  effectiveAt?: string | null;
  /** 条件清单;conditional-release 必填非空,release 附带时按条件账判。 */
  conditions?: SendPacketRulingCondition[];
}

export interface SendPacketRulingDissent {
  /** 异议人;必填。 */
  dissentedBy: string;
  /** 异议人角色。 */
  role: SendPacketRulingRole;
  /** 异议时刻 ISO;不得在未来。 */
  dissentedAt: string;
  /** 异议理由;必填。 */
  reason?: string | null;
  /** 异议证据指针;必填。 */
  evidenceRef?: string | null;
  /** 消解时刻 ISO;未消解为 null。 */
  resolvedAt?: string | null;
  /** 消解证据指针;声称消解须双齐。 */
  resolutionEvidenceRef?: string | null;
}

export interface SendPacketRulingAppeal {
  /** 申诉人;必填。 */
  appealedBy: string;
  /** 申诉时刻 ISO;须在裁定后申诉窗内。 */
  appealedAt: string;
  /** 申诉理由;必填。 */
  reason?: string | null;
  /** 申诉证据指针;必填。 */
  evidenceRef?: string | null;
  /** 申诉裁决;未决为 null。 */
  outcome?: SendPacketAppealOutcome | null;
  /** 申诉裁决时刻 ISO;有裁决须双齐。 */
  outcomeAt?: string | null;
  /** 申诉裁决证据指针;有裁决须双齐。 */
  outcomeEvidenceRef?: string | null;
}

export interface SendPacketRulingCase {
  /** 裁定案号;必填,批内不得重复。 */
  rulingCaseId: string;
  /** 释放包引用;必填,批内不得重复。 */
  packetRef: string;
  /** 包摘要 sha256(64 位十六进制);裁定绑死此摘要。 */
  packetDigest?: string | null;
  /** 批准案号;必填,批内不得重复,一批准案只裁一案。 */
  approvalCaseId: string;
  /** 批准法定人数齐时刻 ISO;必填,裁定不得早于此。 */
  approvalQuorumAt?: string | null;
  /** 批准过期时刻 ISO;必填,裁定不得在此之后落笔。 */
  approvalExpiresAt?: string | null;
  /** 裁定范围指针(批次/清单 id);必填。 */
  scopeRef: string;
  /** 本包门数;正整数且不超上限。 */
  doorCount: number;
  /** 备包人;必填,不得自裁。 */
  preparedBy: string;
  /** 申请人;必填,不得自裁。 */
  requestedBy: string;
  /** 申请时刻 ISO;不得在未来。 */
  requestedAt: string;
  /** 包有效期截止 ISO;必填。 */
  packetExpiresAt?: string | null;
  /** 包核验材料指针;必填,无核验材料不裁。 */
  verifyEvidenceRef?: string | null;
  /** 最终裁定;未裁为 null 明标待裁。 */
  ruling?: SendPacketRulingDecision | null;
  /** 异议账;未消解恒挡。 */
  dissents?: SendPacketRulingDissent[];
  /** 申诉账;未决恒挡,overturn 恒挡。 */
  appeals?: SendPacketRulingAppeal[];
  /** 取代本案的新裁定案号;有值恒挡走新案。 */
  supersededByRulingCaseId?: string | null;
  /** 声称已发出时刻;有值直接抛,本片永不真发出。 */
  sentAt?: string | null;
}

export type SendPacketRulingState =
  | 'blocked'
  | 'awaiting-ruling'
  | 'held'
  | 'rejected'
  | 'conditional-pending'
  | 'dissent-pending'
  | 'appeal-pending'
  | 'appeal-overturned'
  | 'awaiting-effective'
  | 'ruling-expired'
  | 'superseded'
  | 'ruled-for-release';

export interface SendPacketRulingItem {
  rulingCaseId: string;
  packetRef: string;
  state: SendPacketRulingState;
  /** 裁定种类;未裁为 null 不垫。 */
  rulingKind: SendPacketRulingKind | null;
  /** 条件总数。 */
  conditionTotal: number;
  /** 已满足条件数;无证据满足不计。 */
  conditionSatisfied: number;
  /** 未满条件逐条点名。 */
  unmetConditions: string[];
  /** 未消解异议数。 */
  unresolvedDissents: number;
  /** 未决申诉数。 */
  pendingAppeals: number;
  /** 生效时刻;未裁为 null。 */
  effectiveAt: string | null;
  /** 裁定过期时刻(三者取早);未裁为 null。 */
  rulingExpiresAt: string | null;
  /** 是否可提交释放执行(放行裁定+条件全满+无异议申诉+已生效未过期+开关开)。 */
  ruledPacket: boolean;
  /** 本件挡因逐项点名。 */
  blockReasons: string[];
}

export interface SendPacketRulingVerdict {
  kind: 'meaning-engine-doors-send-packet-ruling';
  /** 全批无挡因且开关开才 true;空批恒 false。 */
  passed: boolean;
  items: SendPacketRulingItem[];
  counts: {
    total: number;
    blocked: number;
    awaitingRuling: number;
    held: number;
    rejected: number;
    conditionalPending: number;
    dissentPending: number;
    appealPending: number;
    appealOverturned: number;
    awaitingEffective: number;
    rulingExpired: number;
    superseded: number;
    ruled: number;
  };
  awaitingRuling: string[];
  held: string[];
  rejected: string[];
  conditionalPending: string[];
  dissentPending: string[];
  appealPending: string[];
  appealOverturned: string[];
  awaitingEffective: string[];
  rulingExpired: string[];
  superseded: string[];
  /** 可提交释放执行的包(开关关恒空);裁定放行 ≠ 已真发出。 */
  ruledPackets: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DAY_MS = 86_400_000;
const ROLES: SendPacketRulingRole[] = ['commander', 'liudi', 'auditor'];
const KINDS: SendPacketRulingKind[] = ['release', 'hold', 'reject', 'conditional-release'];
const OUTCOMES: SendPacketAppealOutcome[] = ['uphold', 'overturn'];

function parseTime(value: string, field: string): number {
  const t = Date.parse(value);
  if (!Number.isFinite(t)) throw new Error(`invalid time ${field}: ${value}`);
  return t;
}

function requireText(value: string | null | undefined, field: string): string {
  if (!value || !value.trim()) throw new Error(`missing ${field}`);
  return value;
}

function validateConfig(config: SendPacketRulingConfig): void {
  if (!Number.isFinite(config.rulingValidityDays) || config.rulingValidityDays <= 0) {
    throw new Error(`invalid config rulingValidityDays: ${config.rulingValidityDays}`);
  }
  if (!Number.isFinite(config.appealWindowDays) || config.appealWindowDays <= 0) {
    throw new Error(`invalid config appealWindowDays: ${config.appealWindowDays}`);
  }
  if (!Number.isInteger(config.maxDoorCount) || config.maxDoorCount < 1) {
    throw new Error(`invalid config maxDoorCount: ${config.maxDoorCount}`);
  }
}

export function evaluateSendPacketRuling(
  cases: SendPacketRulingCase[],
  nowIso: string,
  config: SendPacketRulingConfig = DEFAULT_SEND_PACKET_RULING_CONFIG,
): SendPacketRulingVerdict {
  validateConfig(config);
  const now = parseTime(nowIso, 'now');
  const seenCases = new Set<string>();
  const seenPackets = new Set<string>();
  const seenApprovals = new Set<string>();
  const items: SendPacketRulingItem[] = [];

  for (const c of cases) {
    const rulingCaseId = requireText(c.rulingCaseId, 'rulingCaseId');
    if (seenCases.has(rulingCaseId)) throw new Error(`duplicate rulingCaseId: ${rulingCaseId}`);
    seenCases.add(rulingCaseId);
    const packetRef = requireText(c.packetRef, 'packetRef');
    if (seenPackets.has(packetRef)) throw new Error(`duplicate packetRef: ${packetRef}`);
    seenPackets.add(packetRef);
    const approvalCaseId = requireText(c.approvalCaseId, 'approvalCaseId');
    if (seenApprovals.has(approvalCaseId)) throw new Error(`duplicate approvalCaseId: ${approvalCaseId}`);
    seenApprovals.add(approvalCaseId);
    requireText(c.scopeRef, 'scopeRef');
    const preparedBy = requireText(c.preparedBy, 'preparedBy');
    const requestedBy = requireText(c.requestedBy, 'requestedBy');
    const requestedAt = parseTime(requireText(c.requestedAt, 'requestedAt'), 'requestedAt');
    if (requestedAt > now) throw new Error(`requestedAt in future: ${rulingCaseId}`);
    if (c.sentAt) throw new Error(`sent claim not accepted, ruling never sends here: ${rulingCaseId}`);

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
      if (packetExpiresAt <= requestedAt) throw new Error(`packetExpiresAt not after requestedAt: ${rulingCaseId}`);
      if (now >= packetExpiresAt) blockReasons.push('packet-expired');
    }

    let approvalQuorumAt: number | null = null;
    let approvalExpiresAt: number | null = null;
    if (!c.approvalQuorumAt) {
      blockReasons.push('approval-quorum-missing');
    } else {
      approvalQuorumAt = parseTime(c.approvalQuorumAt, 'approvalQuorumAt');
      if (approvalQuorumAt < requestedAt) throw new Error(`approvalQuorumAt before requestedAt: ${rulingCaseId}`);
      if (approvalQuorumAt > now) throw new Error(`approvalQuorumAt in future: ${rulingCaseId}`);
    }
    if (!c.approvalExpiresAt) {
      blockReasons.push('approval-expiry-missing');
    } else {
      approvalExpiresAt = parseTime(c.approvalExpiresAt, 'approvalExpiresAt');
      if (approvalQuorumAt != null && approvalExpiresAt <= approvalQuorumAt) {
        blockReasons.push('approval-expiry-not-after-quorum');
      }
    }

    // 异议账:理由证据齐才受理,未消解恒挡,消解须时刻+证据双齐。
    let unresolvedDissents = 0;
    for (const d of c.dissents ?? []) {
      requireText(d.dissentedBy, 'dissentedBy');
      if (!ROLES.includes(d.role)) throw new Error(`unknown dissent role: ${d.role}`);
      const at = parseTime(requireText(d.dissentedAt, 'dissentedAt'), 'dissentedAt');
      if (at > now) throw new Error(`dissentedAt in future: ${rulingCaseId}`);
      if (!d.reason?.trim() || !d.evidenceRef?.trim()) {
        blockReasons.push('dissent-reason-or-evidence-missing');
        unresolvedDissents += 1;
        continue;
      }
      if (!d.resolvedAt && !d.resolutionEvidenceRef) {
        unresolvedDissents += 1;
        continue;
      }
      if (!d.resolvedAt || !d.resolutionEvidenceRef?.trim()) {
        blockReasons.push('dissent-resolution-incomplete');
        unresolvedDissents += 1;
        continue;
      }
      const resolvedAt = parseTime(d.resolvedAt, 'resolvedAt');
      if (resolvedAt < at) throw new Error(`dissent resolved before dissent: ${rulingCaseId}`);
      if (resolvedAt > now) throw new Error(`resolvedAt in future: ${rulingCaseId}`);
    }
    if (unresolvedDissents > 0) blockReasons.push('dissent-unresolved');

    const ruling = c.ruling ?? null;
    let rulingKind: SendPacketRulingKind | null = null;
    let ruledAt: number | null = null;
    let effectiveAtMs: number | null = null;
    let rulingExpiresAtMs: number | null = null;
    const conditions = ruling?.conditions ?? [];
    const unmetConditions: string[] = [];
    let conditionSatisfied = 0;

    if (ruling) {
      const ruledBy = requireText(ruling.ruledBy, 'ruledBy');
      if (!ROLES.includes(ruling.role)) throw new Error(`unknown ruler role: ${ruling.role}`);
      if (!KINDS.includes(ruling.kind)) throw new Error(`unknown ruling kind: ${ruling.kind}`);
      rulingKind = ruling.kind;
      ruledAt = parseTime(requireText(ruling.ruledAt, 'ruledAt'), 'ruledAt');
      if (ruledAt < requestedAt) throw new Error(`ruledAt before requestedAt: ${rulingCaseId}`);
      if (approvalQuorumAt != null && ruledAt < approvalQuorumAt) {
        throw new Error(`ruledAt before approval quorum: ${rulingCaseId}`);
      }
      if (ruledAt > now) throw new Error(`ruledAt in future: ${rulingCaseId}`);
      if (ruling.role !== 'commander') blockReasons.push('ruling-not-commander-not-accepted');
      if (ruledBy === preparedBy || ruledBy === requestedBy) blockReasons.push('self-ruling-not-accepted');
      if (!ruling.reason?.trim()) blockReasons.push('ruling-reason-missing');
      if (!ruling.evidenceRef?.trim()) blockReasons.push('ruling-evidence-missing');
      if (approvalExpiresAt != null && ruledAt >= approvalExpiresAt) {
        blockReasons.push('ruling-after-approval-expired');
      }
      if (packetExpiresAt != null && ruledAt >= packetExpiresAt) {
        blockReasons.push('ruling-after-packet-expired');
      }

      effectiveAtMs = ruling.effectiveAt ? parseTime(ruling.effectiveAt, 'effectiveAt') : ruledAt;
      if (effectiveAtMs < ruledAt) throw new Error(`effectiveAt before ruledAt: ${rulingCaseId}`);

      rulingExpiresAtMs = ruledAt + config.rulingValidityDays * DAY_MS;
      if (approvalExpiresAt != null) rulingExpiresAtMs = Math.min(rulingExpiresAtMs, approvalExpiresAt);
      if (packetExpiresAt != null) rulingExpiresAtMs = Math.min(rulingExpiresAtMs, packetExpiresAt);

      // 条件账:conditional 必有清单;逐条满足须时刻+证据双齐且不早于裁定。
      if (ruling.kind === 'conditional-release' && conditions.length === 0) {
        blockReasons.push('conditional-ruling-without-conditions');
      }
      const seenConditions = new Set<string>();
      for (const cond of conditions) {
        const conditionId = requireText(cond.conditionId, 'conditionId');
        if (seenConditions.has(conditionId)) throw new Error(`duplicate conditionId: ${rulingCaseId}:${conditionId}`);
        seenConditions.add(conditionId);
        requireText(cond.description, 'condition description');
        if (!cond.satisfiedAt && !cond.evidenceRef) {
          unmetConditions.push(conditionId);
          continue;
        }
        if (!cond.satisfiedAt || !cond.evidenceRef?.trim()) {
          blockReasons.push('condition-satisfaction-incomplete');
          unmetConditions.push(conditionId);
          continue;
        }
        const satisfiedAt = parseTime(cond.satisfiedAt, 'satisfiedAt');
        if (satisfiedAt < ruledAt) {
          blockReasons.push('condition-satisfied-before-ruling');
          unmetConditions.push(conditionId);
          continue;
        }
        if (satisfiedAt > now) throw new Error(`satisfiedAt in future: ${rulingCaseId}:${conditionId}`);
        conditionSatisfied += 1;
      }
      if (unmetConditions.length > 0 && (ruling.kind === 'conditional-release' || ruling.kind === 'release')) {
        blockReasons.push('conditions-unmet');
      }
    }

    // 申诉账:须裁定后申诉窗内、理由证据齐;未决恒挡,overturn 恒挡。
    let pendingAppeals = 0;
    let appealOverturned = false;
    for (const a of c.appeals ?? []) {
      requireText(a.appealedBy, 'appealedBy');
      const at = parseTime(requireText(a.appealedAt, 'appealedAt'), 'appealedAt');
      if (at > now) throw new Error(`appealedAt in future: ${rulingCaseId}`);
      if (ruledAt == null) {
        blockReasons.push('appeal-without-ruling');
        pendingAppeals += 1;
        continue;
      }
      if (at < ruledAt) throw new Error(`appealedAt before ruledAt: ${rulingCaseId}`);
      if (at > ruledAt + config.appealWindowDays * DAY_MS) {
        blockReasons.push('appeal-out-of-window');
        continue;
      }
      if (!a.reason?.trim() || !a.evidenceRef?.trim()) {
        blockReasons.push('appeal-reason-or-evidence-missing');
        pendingAppeals += 1;
        continue;
      }
      if (!a.outcome && !a.outcomeAt && !a.outcomeEvidenceRef) {
        pendingAppeals += 1;
        continue;
      }
      if (!a.outcome || !a.outcomeAt || !a.outcomeEvidenceRef?.trim()) {
        blockReasons.push('appeal-outcome-incomplete');
        pendingAppeals += 1;
        continue;
      }
      if (!OUTCOMES.includes(a.outcome)) throw new Error(`unknown appeal outcome: ${a.outcome}`);
      const outcomeAt = parseTime(a.outcomeAt, 'outcomeAt');
      if (outcomeAt < at) throw new Error(`appeal outcome before appeal: ${rulingCaseId}`);
      if (outcomeAt > now) throw new Error(`outcomeAt in future: ${rulingCaseId}`);
      if (a.outcome === 'overturn') appealOverturned = true;
    }
    if (pendingAppeals > 0) blockReasons.push('appeal-pending');
    if (appealOverturned) blockReasons.push('appeal-overturned');

    const superseded = Boolean(c.supersededByRulingCaseId?.trim());
    if (superseded) blockReasons.push('ruling-superseded');

    let state: SendPacketRulingState;
    if (superseded) {
      state = 'superseded';
    } else if (!ruling) {
      state = blockReasons.length > 0 ? 'blocked' : 'awaiting-ruling';
      if (state === 'awaiting-ruling') blockReasons.push('awaiting-ruling');
    } else if (rulingKind === 'hold') {
      state = 'held';
      blockReasons.push('ruling-held');
    } else if (rulingKind === 'reject') {
      state = 'rejected';
      blockReasons.push('ruling-rejected');
    } else if (appealOverturned) {
      state = 'appeal-overturned';
    } else if (pendingAppeals > 0) {
      state = 'appeal-pending';
    } else if (unresolvedDissents > 0) {
      state = 'dissent-pending';
    } else if (unmetConditions.length > 0) {
      state = 'conditional-pending';
    } else if (blockReasons.length > 0) {
      state = 'blocked';
    } else if (effectiveAtMs != null && now < effectiveAtMs) {
      state = 'awaiting-effective';
      blockReasons.push('awaiting-effective');
    } else if (rulingExpiresAtMs != null && now >= rulingExpiresAtMs) {
      state = 'ruling-expired';
      blockReasons.push('ruling-expired');
    } else {
      state = 'ruled-for-release';
    }

    const ruledPacket = config.enabled && state === 'ruled-for-release' && blockReasons.length === 0;
    items.push({
      rulingCaseId,
      packetRef,
      state,
      rulingKind,
      conditionTotal: conditions.length,
      conditionSatisfied,
      unmetConditions,
      unresolvedDissents,
      pendingAppeals,
      effectiveAt: effectiveAtMs != null ? new Date(effectiveAtMs).toISOString() : null,
      rulingExpiresAt: rulingExpiresAtMs != null ? new Date(rulingExpiresAtMs).toISOString() : null,
      ruledPacket,
      blockReasons,
    });
  }

  const byState = (s: SendPacketRulingState) => items.filter((i) => i.state === s);
  const counts = {
    total: items.length,
    blocked: byState('blocked').length,
    awaitingRuling: byState('awaiting-ruling').length,
    held: byState('held').length,
    rejected: byState('rejected').length,
    conditionalPending: byState('conditional-pending').length,
    dissentPending: byState('dissent-pending').length,
    appealPending: byState('appeal-pending').length,
    appealOverturned: byState('appeal-overturned').length,
    awaitingEffective: byState('awaiting-effective').length,
    rulingExpired: byState('ruling-expired').length,
    superseded: byState('superseded').length,
    ruled: byState('ruled-for-release').length,
  };
  const passed = config.enabled && items.length > 0 && items.every((i) => i.blockReasons.length === 0);

  return {
    kind: 'meaning-engine-doors-send-packet-ruling',
    passed,
    items,
    counts,
    awaitingRuling: byState('awaiting-ruling').map((i) => i.rulingCaseId),
    held: byState('held').map((i) => i.rulingCaseId),
    rejected: byState('rejected').map((i) => i.rulingCaseId),
    conditionalPending: byState('conditional-pending').map((i) => i.rulingCaseId),
    dissentPending: byState('dissent-pending').map((i) => i.rulingCaseId),
    appealPending: byState('appeal-pending').map((i) => i.rulingCaseId),
    appealOverturned: byState('appeal-overturned').map((i) => i.rulingCaseId),
    awaitingEffective: byState('awaiting-effective').map((i) => i.rulingCaseId),
    rulingExpired: byState('ruling-expired').map((i) => i.rulingCaseId),
    superseded: byState('superseded').map((i) => i.rulingCaseId),
    ruledPackets: config.enabled ? items.filter((i) => i.ruledPacket).map((i) => i.packetRef) : [],
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketRulingReady(
  cases: SendPacketRulingCase[],
  nowIso: string,
  config: SendPacketRulingConfig = DEFAULT_SEND_PACKET_RULING_CONFIG,
): SendPacketRulingVerdict {
  const verdict = evaluateSendPacketRuling(cases, nowIso, config);
  if (!verdict.passed) {
    const reasons = verdict.items.flatMap((i) => i.blockReasons.map((r) => `${i.rulingCaseId}:${r}`));
    throw new Error(
      `send packet ruling not ready: ${reasons.length ? reasons.join(', ') : 'empty-or-disabled'}`,
    );
  }
  return verdict;
}
