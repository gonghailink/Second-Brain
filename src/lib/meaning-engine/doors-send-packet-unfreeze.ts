// 意义引擎释放包解冻口径 · 真接线新功能片 (liudi-new-s3w113-1225, 2026-12-25)
//
// 建在释放包冻结片之上:冻结片管包为什么被冻住、冻多久、
// 到期不自动放行,本片管解冻本身——一笔冻结要解除,凭什么
// 说成因已清、谁核验、谁批准、解多少、还有没有别的冻结压着:
// - 解冻绑死原冻结案:每案须 unfreezeCaseId+freezeCaseId+
//   packetRef+packetDigest(64 位十六进制)+doorCount+
//   frozenDoorCount+unfreezeDoorCount+备包人+申请人+冻结人+
//   冻结时刻;摘要坏逐件点名恒挡,不拿解 A 包的案子解 B 包。
//   声称已发出/已送达直接抛:解冻只决定能不能发,不等于已真发出。
// - 成因逐类清账,缺一恒挡:成因只认冻结片登记六类,成因外抛。
//   license-dispute 须许可裁定引用;digest-mismatch 须摘要复核
//   引用且复核摘要与包摘要全等;security-incident 须事件结案
//   引用;legal-hold 须法律解除引用;commander-order 须命令
//   撤销引用;data-quality 须数据质量复查引用。另须通用清账
//   理由+证据,不拿一句「好了」解冻。
// - 独立核验先于批准:核验人不得是申请人/备包人/冻结人,须
//   核验时刻+证据,核验不得早于申请、不得在未来;无核验明标
//   awaiting-verification。批准只许指挥官带理由+证据,不得
//   早于核验;无批准明标 awaiting-approval。冻结到期不自动
//   解冻:到期未批照样 awaiting-approval,freezeExpired 只
//   如实报不放行。
// - 范围分账:scope 只认 full/partial;full 解冻门数须等于
//   冻结门数,partial 须小于冻结门数,剩余冻结门数如实报
//   remainingFrozenDoorCount,但 partial 整批恒不通过,不拿
//   部分解冻冒充整包可发。同一包还有其它未解冻结
//   (otherActiveFreezeGrounds 非空)整包恒挡逐成因点名,
//   叠加冻结须逐笔解。
// - 条件/异议/再冻结:附条件解冻逐条条件须满足时刻+证据双齐
//   且不早于批准,未满明标 conditional-pending;异议未消解
//   恒挡,消解须时刻+证据;批准后包被再冻结恒挡走新案。
//   生效未到明标 awaiting-effective;批准有效期(可配)过期
//   明标 approval-expired 须重新批准。包已被取代/召回明标
//   moot 恒挡走新案。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读
//   照常出数,unfreezeClear 恒空、passed 恒 false、断言抛。
//   解冻就绪 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本解冻模型内在册解冻案 0 个,真数未翻。
// 本片只判读释放包解冻案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketUnfreezeGround =
  | 'license-dispute'
  | 'digest-mismatch'
  | 'security-incident'
  | 'legal-hold'
  | 'commander-order'
  | 'data-quality';
export type SendPacketUnfreezeScope = 'full' | 'partial';

export interface SendPacketUnfreezeConfig {
  /** 释放包解冻开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 批准有效期天数,可配;过期须重新批准。 */
  approvalValidityDays: number;
}

export const DEFAULT_SEND_PACKET_UNFREEZE_CONFIG: SendPacketUnfreezeConfig = {
  enabled: false,
  approvalValidityDays: 3,
};

/** 释放包解冻快照(2026-12-25 17:48 CST):208 门 ready,在册解冻案 0 个,真数未翻。 */
export const SEND_PACKET_UNFREEZE_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:48:30+08:00',
  readyDoors: 208,
  registeredCases: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export interface SendPacketUnfreezeVerification {
  /** 核验人;不得是申请人/备包人/冻结人。 */
  verifiedBy: string;
  /** 核验时刻 ISO;不得早于申请、不得在未来。 */
  verifiedAt: string;
  /** 核验证据指针;必填。 */
  evidenceRef?: string | null;
}

export interface SendPacketUnfreezeApproval {
  /** 批准人;只许指挥官。 */
  approvedBy: string;
  /** 批准人角色;只许 commander。 */
  role: string;
  /** 批准时刻 ISO;不得早于核验、不得在未来。 */
  approvedAt: string;
  /** 批准理由;必填。 */
  reason?: string | null;
  /** 批准证据指针;必填。 */
  evidenceRef?: string | null;
  /** 生效时刻 ISO;缺省批准即生效,未来明标 awaiting-effective。 */
  effectiveAt?: string | null;
}

export interface SendPacketUnfreezeCondition {
  /** 条件编号;必填,案内不得重复。 */
  conditionId: string;
  /** 条件满足时刻 ISO;未满足为 null。 */
  satisfiedAt?: string | null;
  /** 条件满足证据指针;满足时必填。 */
  evidenceRef?: string | null;
}

export interface SendPacketUnfreezeObjection {
  /** 异议人;必填。 */
  objectedBy: string;
  /** 异议时刻 ISO;不得在未来。 */
  objectedAt: string;
  /** 异议理由;必填。 */
  reason?: string | null;
  /** 消解时刻 ISO;未消解为 null。 */
  resolvedAt?: string | null;
  /** 消解证据指针;消解时必填。 */
  resolutionEvidenceRef?: string | null;
}

export interface SendPacketUnfreezeCase {
  /** 解冻案号;必填,批内不得重复。 */
  unfreezeCaseId: string;
  /** 原冻结案号;必填,同冻结案不得重复申请解冻。 */
  freezeCaseId: string;
  /** 释放包引用;必填。 */
  packetRef: string;
  /** 包摘要 sha256(64 位十六进制);解冻绑死此摘要。 */
  packetDigest?: string | null;
  /** 包内门数;必填正整数。 */
  doorCount: number;
  /** 原冻结门数;必填正整数且不超 doorCount。 */
  frozenDoorCount: number;
  /** 本次解冻门数;full 须等于 frozenDoorCount,partial 须小于。 */
  unfreezeDoorCount: number;
  /** 解冻范围;只认 full/partial。 */
  scope: SendPacketUnfreezeScope;
  /** 备包人;必填。 */
  preparedBy: string;
  /** 解冻申请人;必填。 */
  requestedBy: string;
  /** 原冻结人;必填,核验人不得是他。 */
  frozenBy: string;
  /** 原冻结成因;只认登记六类。 */
  ground: SendPacketUnfreezeGround;
  /** 原冻结时刻 ISO;不得在未来。 */
  frozenAt: string;
  /** 原冻结到期时刻 ISO;到期不自动解冻,只如实报。 */
  freezeExpiresAt?: string | null;
  /** 解冻申请时刻 ISO;不得早于冻结、不得在未来。 */
  requestedAt: string;
  /** 清账理由;必填。 */
  clearanceReason?: string | null;
  /** 清账证据指针;必填。 */
  clearanceEvidenceRef?: string | null;
  /** 许可裁定引用;license-dispute 必填。 */
  licenseRulingRef?: string | null;
  /** 摘要复核引用;digest-mismatch 必填。 */
  digestReverifyRef?: string | null;
  /** 复核摘要;digest-mismatch 须与 packetDigest 全等。 */
  reverifiedDigest?: string | null;
  /** 安全事件结案引用;security-incident 必填。 */
  incidentClosureRef?: string | null;
  /** 法律解除引用;legal-hold 必填。 */
  legalReleaseRef?: string | null;
  /** 命令撤销引用;commander-order 必填。 */
  orderRevocationRef?: string | null;
  /** 数据质量复查引用;data-quality 必填。 */
  dataQualityRecheckRef?: string | null;
  /** 同包其它未解冻结成因;非空整包恒挡。 */
  otherActiveFreezeGrounds?: SendPacketUnfreezeGround[];
  /** 独立核验;未核验为 null。 */
  verification?: SendPacketUnfreezeVerification | null;
  /** 指挥官批准;未批准为 null。 */
  approval?: SendPacketUnfreezeApproval | null;
  /** 附条件解冻条件清单;逐条判读。 */
  conditions?: SendPacketUnfreezeCondition[];
  /** 异议记录;未消解恒挡。 */
  objections?: SendPacketUnfreezeObjection[];
  /** 包被再冻结时刻 ISO;有值恒挡走新案。 */
  refrozenAt?: string | null;
  /** 包已被新包取代;true 明标 moot。 */
  packetSuperseded?: boolean;
  /** 包已被召回;true 明标 moot。 */
  packetRecalled?: boolean;
  /** 声称已发出时刻;有值直接抛,本片永不真发出。 */
  sentAt?: string | null;
  /** 声称已送达时刻;有值直接抛。 */
  deliveredAt?: string | null;
}

export type SendPacketUnfreezeState =
  | 'blocked'
  | 'awaiting-verification'
  | 'awaiting-approval'
  | 'conditional-pending'
  | 'awaiting-effective'
  | 'approval-expired'
  | 'partial-unfreeze-ready'
  | 'unfreeze-ready'
  | 'moot';

export interface SendPacketUnfreezeItem {
  unfreezeCaseId: string;
  freezeCaseId: string;
  packetRef: string;
  state: SendPacketUnfreezeState;
  ground: SendPacketUnfreezeGround;
  scope: SendPacketUnfreezeScope;
  doorCount: number;
  frozenDoorCount: number;
  unfreezeDoorCount: number;
  /** 解冻后仍冻结门数;partial 如实报,full 为 0。 */
  remainingFrozenDoorCount: number;
  /** 原冻结是否已到期;到期不自动解冻。 */
  freezeExpired: boolean;
  /** 批准到期时刻;未批准为 null 不垫。 */
  approvalExpiresAt: string | null;
  /** 本件挡因逐项点名。 */
  blockReasons: string[];
}

export interface SendPacketUnfreezeVerdict {
  kind: 'meaning-engine-doors-send-packet-unfreeze';
  /** 全批 unfreeze-ready 且开关开才 true;空批恒 false。 */
  passed: boolean;
  items: SendPacketUnfreezeItem[];
  counts: {
    total: number;
    blocked: number;
    awaitingVerification: number;
    awaitingApproval: number;
    conditionalPending: number;
    awaitingEffective: number;
    approvalExpired: number;
    partialUnfreezeReady: number;
    unfreezeReady: number;
    moot: number;
  };
  awaitingVerification: string[];
  awaitingApproval: string[];
  conditionalPending: string[];
  approvalExpired: string[];
  moot: string[];
  /** 仍被冻结压着的包(去重)。 */
  stillFrozenPackets: string[];
  /** 解冻就绪的包(开关关恒空);就绪 ≠ 已真发出。 */
  unfreezeClear: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DAY_MS = 86_400_000;
const GROUNDS: SendPacketUnfreezeGround[] = [
  'license-dispute',
  'digest-mismatch',
  'security-incident',
  'legal-hold',
  'commander-order',
  'data-quality',
];
const SCOPES: SendPacketUnfreezeScope[] = ['full', 'partial'];

function parseTime(value: string, field: string): number {
  const t = Date.parse(value);
  if (!Number.isFinite(t)) throw new Error(`invalid time ${field}: ${value}`);
  return t;
}

function requireText(value: string | null | undefined, field: string): string {
  if (!value || !value.trim()) throw new Error(`missing ${field}`);
  return value;
}

export function evaluateSendPacketUnfreeze(
  cases: SendPacketUnfreezeCase[],
  nowIso: string,
  config: SendPacketUnfreezeConfig = DEFAULT_SEND_PACKET_UNFREEZE_CONFIG,
): SendPacketUnfreezeVerdict {
  if (!Number.isFinite(config.approvalValidityDays) || config.approvalValidityDays <= 0) {
    throw new Error(`invalid config approvalValidityDays: ${config.approvalValidityDays}`);
  }
  const now = parseTime(nowIso, 'now');
  const seenCases = new Set<string>();
  const seenFreezeCases = new Set<string>();
  const items: SendPacketUnfreezeItem[] = [];

  for (const c of cases) {
    const unfreezeCaseId = requireText(c.unfreezeCaseId, 'unfreezeCaseId');
    if (seenCases.has(unfreezeCaseId)) {
      throw new Error(`duplicate unfreezeCaseId: ${unfreezeCaseId}`);
    }
    seenCases.add(unfreezeCaseId);
    const freezeCaseId = requireText(c.freezeCaseId, 'freezeCaseId');
    if (seenFreezeCases.has(freezeCaseId)) {
      throw new Error(`duplicate unfreeze for freeze case: ${freezeCaseId}`);
    }
    seenFreezeCases.add(freezeCaseId);
    const packetRef = requireText(c.packetRef, 'packetRef');
    if (!GROUNDS.includes(c.ground)) throw new Error(`unknown freeze ground: ${c.ground}`);
    if (!SCOPES.includes(c.scope)) throw new Error(`unknown unfreeze scope: ${c.scope}`);
    requireText(c.preparedBy, 'preparedBy');
    requireText(c.requestedBy, 'requestedBy');
    requireText(c.frozenBy, 'frozenBy');
    for (const [field, v] of [
      ['doorCount', c.doorCount],
      ['frozenDoorCount', c.frozenDoorCount],
      ['unfreezeDoorCount', c.unfreezeDoorCount],
    ] as const) {
      if (!Number.isInteger(v) || v <= 0) throw new Error(`invalid ${field}: ${unfreezeCaseId}`);
    }
    if (c.frozenDoorCount > c.doorCount) {
      throw new Error(`frozenDoorCount over doorCount: ${unfreezeCaseId}`);
    }
    const frozenAt = parseTime(requireText(c.frozenAt, 'frozenAt'), 'frozenAt');
    if (frozenAt > now) throw new Error(`frozenAt in future: ${unfreezeCaseId}`);
    const requestedAt = parseTime(requireText(c.requestedAt, 'requestedAt'), 'requestedAt');
    if (requestedAt < frozenAt) throw new Error(`unfreeze requested before freeze: ${unfreezeCaseId}`);
    if (requestedAt > now) throw new Error(`requestedAt in future: ${unfreezeCaseId}`);
    if (c.sentAt) throw new Error(`sent claim not accepted, unfreeze never sends here: ${unfreezeCaseId}`);
    if (c.deliveredAt) throw new Error(`delivered claim not accepted here: ${unfreezeCaseId}`);
    for (const g of c.otherActiveFreezeGrounds ?? []) {
      if (!GROUNDS.includes(g)) throw new Error(`unknown freeze ground: ${g}`);
    }

    const blockReasons: string[] = [];
    if (!c.packetDigest || !/^[0-9a-f]{64}$/i.test(c.packetDigest)) {
      blockReasons.push('packet-digest-missing-or-invalid');
    }
    if (!c.clearanceReason?.trim()) blockReasons.push('clearance-reason-missing');
    if (!c.clearanceEvidenceRef?.trim()) blockReasons.push('clearance-evidence-missing');
    // 成因逐类清账证据,缺一恒挡。
    if (c.ground === 'license-dispute' && !c.licenseRulingRef?.trim()) {
      blockReasons.push('license-ruling-ref-missing');
    }
    if (c.ground === 'digest-mismatch') {
      if (!c.digestReverifyRef?.trim()) blockReasons.push('digest-reverify-ref-missing');
      if (!c.reverifiedDigest || c.reverifiedDigest.toLowerCase() !== c.packetDigest?.toLowerCase()) {
        blockReasons.push('reverified-digest-mismatch');
      }
    }
    if (c.ground === 'security-incident' && !c.incidentClosureRef?.trim()) {
      blockReasons.push('incident-closure-ref-missing');
    }
    if (c.ground === 'legal-hold' && !c.legalReleaseRef?.trim()) {
      blockReasons.push('legal-release-ref-missing');
    }
    if (c.ground === 'commander-order' && !c.orderRevocationRef?.trim()) {
      blockReasons.push('order-revocation-ref-missing');
    }
    if (c.ground === 'data-quality' && !c.dataQualityRecheckRef?.trim()) {
      blockReasons.push('data-quality-recheck-ref-missing');
    }
    if (c.scope === 'full' && c.unfreezeDoorCount !== c.frozenDoorCount) {
      blockReasons.push('full-unfreeze-door-count-mismatch');
    }
    if (c.scope === 'partial' && c.unfreezeDoorCount >= c.frozenDoorCount) {
      blockReasons.push('partial-unfreeze-covers-all-frozen-doors');
    }
    if (c.unfreezeDoorCount > c.frozenDoorCount) {
      blockReasons.push('unfreeze-door-count-over-frozen');
    }
    for (const g of c.otherActiveFreezeGrounds ?? []) {
      blockReasons.push(`other-active-freeze:${g}`);
    }

    const moot = Boolean(c.packetSuperseded || c.packetRecalled);
    if (c.packetSuperseded) blockReasons.push('packet-superseded-unfreeze-moot');
    if (c.packetRecalled) blockReasons.push('packet-recalled-unfreeze-moot');

    const freezeExpired =
      c.freezeExpiresAt != null && now >= parseTime(c.freezeExpiresAt, 'freezeExpiresAt');

    // 独立核验:不得自核,须证据,时刻不倒退。
    let verifiedAtMs: number | null = null;
    let verificationOk = false;
    if (!c.verification) {
      blockReasons.push('awaiting-verification');
    } else {
      const v = c.verification;
      requireText(v.verifiedBy, 'verifiedBy');
      verifiedAtMs = parseTime(requireText(v.verifiedAt, 'verifiedAt'), 'verifiedAt');
      if (verifiedAtMs < requestedAt) throw new Error(`verified before request: ${unfreezeCaseId}`);
      if (verifiedAtMs > now) throw new Error(`verifiedAt in future: ${unfreezeCaseId}`);
      if ([c.requestedBy, c.preparedBy, c.frozenBy].includes(v.verifiedBy)) {
        blockReasons.push('verification-not-independent');
      } else if (!v.evidenceRef?.trim()) {
        blockReasons.push('verification-evidence-missing');
      } else verificationOk = true;
    }

    // 批准:只许指挥官,不得早于核验,有效期有界。
    let approvalOk = false;
    let approvalExpiresAtMs: number | null = null;
    let awaitingEffective = false;
    let approvalExpired = false;
    if (!c.approval) {
      blockReasons.push('awaiting-approval');
    } else {
      const a = c.approval;
      requireText(a.approvedBy, 'approvedBy');
      const approvedAt = parseTime(requireText(a.approvedAt, 'approvedAt'), 'approvedAt');
      if (approvedAt > now) throw new Error(`approvedAt in future: ${unfreezeCaseId}`);
      if (verifiedAtMs != null && approvedAt < verifiedAtMs) {
        blockReasons.push('approval-before-verification');
      }
      approvalExpiresAtMs = approvedAt + config.approvalValidityDays * DAY_MS;
      if (a.role !== 'commander') blockReasons.push('approval-not-commander-not-accepted');
      else if (!a.reason?.trim() || !a.evidenceRef?.trim()) {
        blockReasons.push('approval-reason-or-evidence-missing');
      } else if (!verificationOk) {
        blockReasons.push('approval-without-valid-verification');
      } else approvalOk = true;
      if (approvalOk && a.effectiveAt) {
        const effectiveAt = parseTime(a.effectiveAt, 'effectiveAt');
        if (effectiveAt < approvedAt) throw new Error(`effectiveAt before approval: ${unfreezeCaseId}`);
        if (effectiveAt > now) {
          awaitingEffective = true;
          blockReasons.push('awaiting-effective');
        }
      }
      if (approvalOk && !awaitingEffective && now >= approvalExpiresAtMs) {
        approvalExpired = true;
        blockReasons.push('approval-expired-needs-reapproval');
      }
    }

    // 附条件:逐条满足须时刻+证据且不早于批准。
    let conditionalPending = false;
    const seenConditions = new Set<string>();
    for (const cond of c.conditions ?? []) {
      const conditionId = requireText(cond.conditionId, 'conditionId');
      if (seenConditions.has(conditionId)) {
        throw new Error(`duplicate conditionId: ${unfreezeCaseId}:${conditionId}`);
      }
      seenConditions.add(conditionId);
      if (!cond.satisfiedAt || !cond.evidenceRef?.trim()) {
        conditionalPending = true;
        blockReasons.push(`condition-unmet:${conditionId}`);
      } else {
        const satisfiedAt = parseTime(cond.satisfiedAt, 'satisfiedAt');
        if (satisfiedAt > now) throw new Error(`condition satisfiedAt in future: ${unfreezeCaseId}`);
        if (c.approval && satisfiedAt < parseTime(c.approval.approvedAt, 'approvedAt')) {
          conditionalPending = true;
          blockReasons.push(`condition-satisfied-before-approval:${conditionId}`);
        }
      }
    }

    // 异议未消解恒挡;消解须时刻+证据。
    for (const o of c.objections ?? []) {
      requireText(o.objectedBy, 'objectedBy');
      const objectedAt = parseTime(requireText(o.objectedAt, 'objectedAt'), 'objectedAt');
      if (objectedAt > now) throw new Error(`objectedAt in future: ${unfreezeCaseId}`);
      if (!o.reason?.trim()) blockReasons.push(`objection-reason-missing:${o.objectedBy}`);
      if (!o.resolvedAt || !o.resolutionEvidenceRef?.trim()) {
        blockReasons.push(`objection-unresolved:${o.objectedBy}`);
      } else {
        const resolvedAt = parseTime(o.resolvedAt, 'resolvedAt');
        if (resolvedAt < objectedAt) throw new Error(`objection resolved before raised: ${unfreezeCaseId}`);
        if (resolvedAt > now) throw new Error(`objection resolvedAt in future: ${unfreezeCaseId}`);
      }
    }

    if (c.refrozenAt) {
      const refrozenAt = parseTime(c.refrozenAt, 'refrozenAt');
      if (refrozenAt > now) throw new Error(`refrozenAt in future: ${unfreezeCaseId}`);
      blockReasons.push('packet-refrozen-needs-new-case');
    }
    if (c.scope === 'partial' && c.unfreezeDoorCount < c.frozenDoorCount) {
      blockReasons.push('packet-still-partially-frozen');
    }

    let state: SendPacketUnfreezeState;
    if (moot) state = 'moot';
    else if (blockReasons.length === 0) state = 'unfreeze-ready';
    else if (
      c.scope === 'partial' &&
      blockReasons.every((r) => r === 'packet-still-partially-frozen')
    ) state = 'partial-unfreeze-ready';
    else if (approvalExpired) state = 'approval-expired';
    else if (awaitingEffective) state = 'awaiting-effective';
    else if (conditionalPending && approvalOk) state = 'conditional-pending';
    else if (!c.verification) state = 'awaiting-verification';
    else if (!c.approval) state = 'awaiting-approval';
    else state = 'blocked';

    items.push({
      unfreezeCaseId,
      freezeCaseId,
      packetRef,
      state,
      ground: c.ground,
      scope: c.scope,
      doorCount: c.doorCount,
      frozenDoorCount: c.frozenDoorCount,
      unfreezeDoorCount: c.unfreezeDoorCount,
      remainingFrozenDoorCount: Math.max(0, c.frozenDoorCount - c.unfreezeDoorCount),
      freezeExpired,
      approvalExpiresAt:
        approvalExpiresAtMs != null ? new Date(approvalExpiresAtMs).toISOString() : null,
      blockReasons,
    });
  }

  const byState = (s: SendPacketUnfreezeState) => items.filter((i) => i.state === s);
  const counts = {
    total: items.length,
    blocked: byState('blocked').length,
    awaitingVerification: byState('awaiting-verification').length,
    awaitingApproval: byState('awaiting-approval').length,
    conditionalPending: byState('conditional-pending').length,
    awaitingEffective: byState('awaiting-effective').length,
    approvalExpired: byState('approval-expired').length,
    partialUnfreezeReady: byState('partial-unfreeze-ready').length,
    unfreezeReady: byState('unfreeze-ready').length,
    moot: byState('moot').length,
  };
  const passed =
    config.enabled && items.length > 0 && items.every((i) => i.state === 'unfreeze-ready');

  return {
    kind: 'meaning-engine-doors-send-packet-unfreeze',
    passed,
    items,
    counts,
    awaitingVerification: byState('awaiting-verification').map((i) => i.unfreezeCaseId),
    awaitingApproval: byState('awaiting-approval').map((i) => i.unfreezeCaseId),
    conditionalPending: byState('conditional-pending').map((i) => i.unfreezeCaseId),
    approvalExpired: byState('approval-expired').map((i) => i.unfreezeCaseId),
    moot: byState('moot').map((i) => i.unfreezeCaseId),
    stillFrozenPackets: [
      ...new Set(items.filter((i) => i.state !== 'unfreeze-ready').map((i) => i.packetRef)),
    ],
    unfreezeClear: config.enabled
      ? [...new Set(byState('unfreeze-ready').map((i) => i.packetRef))]
      : [],
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketUnfreezeClear(
  cases: SendPacketUnfreezeCase[],
  nowIso: string,
  config: SendPacketUnfreezeConfig = DEFAULT_SEND_PACKET_UNFREEZE_CONFIG,
): SendPacketUnfreezeVerdict {
  const verdict = evaluateSendPacketUnfreeze(cases, nowIso, config);
  if (!verdict.passed) {
    const reasons = verdict.items.flatMap((i) =>
      i.blockReasons.map((r) => `${i.unfreezeCaseId}:${r}`),
    );
    throw new Error(
      `send packet unfreeze not clear: ${reasons.length ? reasons.join(', ') : 'empty-or-disabled'}`,
    );
  }
  return verdict;
}
