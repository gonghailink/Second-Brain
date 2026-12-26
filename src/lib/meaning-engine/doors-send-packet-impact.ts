// 意义引擎释放包影响评估口径 · 真接线新功能片 (liudi-new-s3w101-1225, 2026-12-25)
//
// 建在释放包召回片之上:召回片管已发出包的遏制,下游报
// already-consumed 的案永不判遏制完成、须另走影响评估;本片
// 就是那本另账——已消费内容到底影响了谁、影响多深、止损与
// 通知做到哪、残余风险谁签字认下:
// - 评估只许已消费案:每案须 impactCaseId+recallCaseId+packetRef
//   +packetDigest(64 位)+scopeRef+doorCount+sentAt+发出证据
//   +consumedTargets(非空,逐目标点名);无已消费目标恒挡走
//   召回账,不拿影响评估给没被消费的包凑账;摘要坏/门数坏
//   超限/无发出证据逐件点名,评估绑死包摘要与召回案。
// - 逐目标影响账:每个已消费目标须一条影响记录——暴露窗
//   (exposedFrom/exposedUntil)、受影响门数、受影响记录数、
//   严重度(none/low/medium/high/critical)、证据指针;缺记录
//   /多记录/重复记录逐目标点名;暴露窗不得早于发出、不得
//   倒置、不得在未来;受影响门数不得超包门数、记录数须
//   非负整数,未知数恒 null 明标 unknown 不垫 0 冒充无影响。
// - 严重度不许自降:声明严重度低于按受影响门占比推导的下限
//   (可配阈值)逐目标点名恒挡;critical/high 须指挥官复核
//   证据,无复核不采信评估结论。
// - 止损与通知分开判:每目标须止损动作(mitigation)+证据、
//   通知状态(notified/not-required/pending)+证据;pending
//   逐目标点名恒挡,not-required 须理由+指挥官批准证据,
//   不拿「不用通知」悄悄免通知;止损未做/无证据恒挡。
// - 残余风险签字:评估结论须评估人+证据+时刻,评估人不得是
//   备包人(自评不采信);残余风险等级须明示,medium 及以上
//   须指挥官签字认下(签字人 commander 且非评估人+证据),
//   无签字恒挡——影响评估不是把风险评估没了。
// - 时限:评估须在召回确认后评估窗(可配)内完成,超窗逐件
//   点名恒挡;评估时刻不得早于发出、不得在未来。
// - 声称无影响直接抛:claimedNoImpact=true 而有已消费目标
//   直接抛,影响大小由逐目标账判,不自报清白。
// - 批量逐态计数+待评估/评估中/待签字/已评估逐件点名,
//   空批恒不通过,案号/包引用重复直接抛不双计。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读
//   照常出数,assessedPackets 恒空、passed 恒 false、断言抛。
//   影响评估完成 ≠ 已送达撤销 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本评估模型内在册影响案 0 个,真数未翻。
// 本片只判读释放包影响评估案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketImpactRole = 'commander' | 'liudi' | 'auditor';
export type SendPacketImpactSeverity = 'none' | 'low' | 'medium' | 'high' | 'critical';

export interface SendPacketImpactConfig {
  /** 释放包影响评估开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 召回确认后评估完成窗(小时),可配;超窗恒挡。 */
  assessmentWindowHours: number;
  /** 单包门数上限,可配。 */
  maxDoorCount: number;
  /** 受影响门占比达此值严重度下限 medium,可配(0..1)。 */
  mediumDoorRatio: number;
  /** 受影响门占比达此值严重度下限 high,可配(0..1)。 */
  highDoorRatio: number;
  /** 受影响门占比达此值严重度下限 critical,可配(0..1)。 */
  criticalDoorRatio: number;
}

export const DEFAULT_SEND_PACKET_IMPACT_CONFIG: SendPacketImpactConfig = {
  enabled: false,
  assessmentWindowHours: 72,
  maxDoorCount: 208,
  mediumDoorRatio: 0.1,
  highDoorRatio: 0.5,
  criticalDoorRatio: 0.9,
};

/** 释放包影响评估快照(2026-12-25 17:26 CST):208 门 ready,在册影响案 0 个,真数未翻。 */
export const SEND_PACKET_IMPACT_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:26:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  assessedPackets: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export interface SendPacketImpactTargetRecord {
  /** 已消费下游目标;须在案 consumedTargets 内,重复直接抛。 */
  target: string;
  /** 暴露开始 ISO;不得早于发出、不得在未来。 */
  exposedFrom: string;
  /** 暴露结束 ISO;不得早于开始、不得在未来;未结束为 null 明标仍暴露。 */
  exposedUntil?: string | null;
  /** 受影响门数;非负整数且不超包门数,未知为 null 不垫 0。 */
  affectedDoorCount?: number | null;
  /** 受影响记录数;非负整数,未知为 null 不垫 0。 */
  affectedRecordCount?: number | null;
  /** 声明严重度;低于门占比推导下限恒挡。 */
  severity: SendPacketImpactSeverity;
  /** 影响证据指针;必填。 */
  evidenceRef?: string | null;
  /** 止损动作说明;必填。 */
  mitigation?: string | null;
  /** 止损证据指针;必填。 */
  mitigationEvidenceRef?: string | null;
  /** 通知状态:已通知 / 无需通知 / 待通知。 */
  notificationStatus: 'notified' | 'not-required' | 'pending';
  /** 通知证据指针;notified 必填。 */
  notificationEvidenceRef?: string | null;
  /** 无需通知理由;not-required 必填。 */
  notificationWaiverReason?: string | null;
  /** 无需通知指挥官批准证据;not-required 必填。 */
  notificationWaiverApprovalRef?: string | null;
}

export interface SendPacketImpactAssessment {
  /** 评估人;不得是备包人。 */
  assessedBy: string;
  /** 评估人角色。 */
  role: SendPacketImpactRole;
  /** 评估完成时刻 ISO;不得早于发出、不得在未来,须在评估窗内。 */
  assessedAt: string;
  /** 评估证据指针;必填。 */
  evidenceRef?: string | null;
  /** 残余风险等级;medium 及以上须指挥官签字。 */
  residualRisk: SendPacketImpactSeverity;
  /** high/critical 目标指挥官复核证据;有高严重度目标时必填。 */
  commanderReviewEvidenceRef?: string | null;
}

export interface SendPacketImpactSignoff {
  /** 签字人;只许 commander 且不得是评估人。 */
  signedBy: string;
  /** 签字人角色;非 commander 不采信。 */
  role: SendPacketImpactRole;
  /** 签字时刻 ISO;不得早于评估、不得在未来。 */
  signedAt: string;
  /** 签字证据指针;必填。 */
  evidenceRef?: string | null;
}

export interface SendPacketImpactCase {
  /** 影响评估案号;必填,批内不得重复。 */
  impactCaseId: string;
  /** 对应召回案号;必填。 */
  recallCaseId: string;
  /** 被评估释放包引用;必填,批内不得重复。 */
  packetRef: string;
  /** 包摘要 sha256(64 位十六进制);评估绑死此摘要。 */
  packetDigest?: string | null;
  /** 批准范围指针;必填。 */
  scopeRef: string;
  /** 本包门数;正整数且不超上限。 */
  doorCount: number;
  /** 备包人;必填,不得自评。 */
  preparedBy: string;
  /** 包发出时刻 ISO;必填。 */
  sentAt?: string | null;
  /** 发出证据指针;必填。 */
  sentEvidenceRef?: string | null;
  /** 召回确认时刻 ISO;评估窗自此起算,必填。 */
  recallConfirmedAt?: string | null;
  /** 已消费下游目标清单;非空,无已消费走召回账。 */
  consumedTargets: string[];
  /** 逐目标影响记录;须与 consumedTargets 一一对齐。 */
  targetRecords?: SendPacketImpactTargetRecord[];
  /** 评估结论;无评估明标待评估。 */
  assessment?: SendPacketImpactAssessment | null;
  /** 残余风险指挥官签字;medium 及以上必填。 */
  signoff?: SendPacketImpactSignoff | null;
  /** 声称无影响;有已消费目标时为 true 直接抛。 */
  claimedNoImpact?: boolean;
}

export type SendPacketImpactState =
  | 'blocked'
  | 'awaiting-assessment'
  | 'assessing'
  | 'awaiting-signoff'
  | 'impact-assessed';

export interface SendPacketImpactItem {
  impactCaseId: string;
  packetRef: string;
  state: SendPacketImpactState;
  /** 最高声明严重度;无记录为 null 不垫。 */
  maxSeverity: SendPacketImpactSeverity | null;
  /** 残余风险等级;未评估为 null。 */
  residualRisk: SendPacketImpactSeverity | null;
  /** 缺影响记录的目标逐件点名。 */
  missingRecordTargets: string[];
  /** 仍在暴露(暴露未结束)的目标逐件点名。 */
  stillExposedTargets: string[];
  /** 待通知目标逐件点名。 */
  pendingNotificationTargets: string[];
  /** 受影响门数未知目标逐件点名。 */
  unknownDoorCountTargets: string[];
  /** 是否评估完成且签字齐(开关开才 true)。 */
  assessedPacket: boolean;
  /** 本件挡因逐项点名。 */
  blockReasons: string[];
}

export interface SendPacketImpactVerdict {
  kind: 'meaning-engine-doors-send-packet-impact';
  /** 全批评估完成签字齐且开关开才 true;空批恒 false。 */
  passed: boolean;
  items: SendPacketImpactItem[];
  counts: {
    total: number;
    blocked: number;
    awaitingAssessment: number;
    assessing: number;
    awaitingSignoff: number;
    impactAssessed: number;
  };
  /** 待评估逐件点名。 */
  awaitingAssessment: string[];
  /** 评估账未齐逐件点名。 */
  assessing: string[];
  /** 待指挥官签字逐件点名。 */
  awaitingSignoff: string[];
  /** 含 high/critical 目标的案逐件点名。 */
  highSeverityCases: string[];
  /** 评估已完成的包(开关关恒空);评估完成 ≠ 已送达撤销。 */
  assessedPackets: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const HOUR_MS = 3_600_000;
const ROLES: SendPacketImpactRole[] = ['commander', 'liudi', 'auditor'];
const SEVERITIES: SendPacketImpactSeverity[] = ['none', 'low', 'medium', 'high', 'critical'];
const SEVERITY_RANK: Record<SendPacketImpactSeverity, number> = {
  none: 0,
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
};

function parseTime(value: string, field: string): number {
  const t = Date.parse(value);
  if (!Number.isFinite(t)) throw new Error(`invalid time ${field}: ${value}`);
  return t;
}

function requireText(value: string | null | undefined, field: string): string {
  if (!value || !value.trim()) throw new Error(`missing ${field}`);
  return value;
}

function validateConfig(config: SendPacketImpactConfig): void {
  if (!Number.isFinite(config.assessmentWindowHours) || config.assessmentWindowHours <= 0) {
    throw new Error(`invalid config assessmentWindowHours: ${config.assessmentWindowHours}`);
  }
  if (!Number.isInteger(config.maxDoorCount) || config.maxDoorCount < 1) {
    throw new Error(`invalid config maxDoorCount: ${config.maxDoorCount}`);
  }
  for (const [name, v] of [
    ['mediumDoorRatio', config.mediumDoorRatio],
    ['highDoorRatio', config.highDoorRatio],
    ['criticalDoorRatio', config.criticalDoorRatio],
  ] as const) {
    if (!Number.isFinite(v) || v <= 0 || v > 1) throw new Error(`invalid config ${name}: ${v}`);
  }
  if (!(config.mediumDoorRatio < config.highDoorRatio && config.highDoorRatio < config.criticalDoorRatio)) {
    throw new Error('invalid config severity ratios: must increase medium<high<critical');
  }
}

function severityFloor(
  affectedDoorCount: number,
  doorCount: number,
  config: SendPacketImpactConfig,
): SendPacketImpactSeverity {
  if (affectedDoorCount === 0) return 'none';
  const ratio = affectedDoorCount / doorCount;
  if (ratio >= config.criticalDoorRatio) return 'critical';
  if (ratio >= config.highDoorRatio) return 'high';
  if (ratio >= config.mediumDoorRatio) return 'medium';
  return 'low';
}

export function evaluateSendPacketImpact(
  cases: SendPacketImpactCase[],
  nowIso: string,
  config: SendPacketImpactConfig = DEFAULT_SEND_PACKET_IMPACT_CONFIG,
): SendPacketImpactVerdict {
  validateConfig(config);
  const now = parseTime(nowIso, 'now');
  const seenCases = new Set<string>();
  const seenPackets = new Set<string>();
  const items: SendPacketImpactItem[] = [];

  for (const c of cases) {
    const impactCaseId = requireText(c.impactCaseId, 'impactCaseId');
    if (seenCases.has(impactCaseId)) throw new Error(`duplicate impactCaseId: ${impactCaseId}`);
    seenCases.add(impactCaseId);
    const packetRef = requireText(c.packetRef, 'packetRef');
    if (seenPackets.has(packetRef)) throw new Error(`duplicate packetRef: ${packetRef}`);
    seenPackets.add(packetRef);
    requireText(c.recallCaseId, 'recallCaseId');
    requireText(c.scopeRef, 'scopeRef');
    const preparedBy = requireText(c.preparedBy, 'preparedBy');
    if (!Array.isArray(c.consumedTargets)) throw new Error(`missing consumedTargets: ${impactCaseId}`);
    const consumedTargets = c.consumedTargets.map((t) => requireText(t, 'consumedTarget'));
    if (new Set(consumedTargets).size !== consumedTargets.length) {
      throw new Error(`duplicate consumedTarget: ${impactCaseId}`);
    }
    if (c.claimedNoImpact && consumedTargets.length > 0) {
      throw new Error(`no-impact claim not accepted with consumed targets: ${impactCaseId}`);
    }

    const blockReasons: string[] = [];

    if (consumedTargets.length === 0) blockReasons.push('no-consumed-target-use-recall-ledger');
    if (!c.packetDigest || !/^[0-9a-f]{64}$/i.test(c.packetDigest)) {
      blockReasons.push('packet-digest-missing-or-invalid');
    }
    const doorCountValid = Number.isInteger(c.doorCount) && c.doorCount >= 1;
    if (!doorCountValid) {
      blockReasons.push('door-count-invalid');
    } else if (c.doorCount > config.maxDoorCount) {
      blockReasons.push('door-count-over-limit');
    }

    let sentAt: number | null = null;
    if (!c.sentAt) {
      blockReasons.push('sent-at-missing');
    } else {
      sentAt = parseTime(c.sentAt, 'sentAt');
      if (sentAt > now) throw new Error(`sentAt in future: ${impactCaseId}`);
      if (!c.sentEvidenceRef?.trim()) blockReasons.push('sent-evidence-missing');
    }
    let recallConfirmedAt: number | null = null;
    if (!c.recallConfirmedAt) {
      blockReasons.push('recall-confirmed-at-missing');
    } else {
      recallConfirmedAt = parseTime(c.recallConfirmedAt, 'recallConfirmedAt');
      if (recallConfirmedAt > now) throw new Error(`recallConfirmedAt in future: ${impactCaseId}`);
      if (sentAt != null && recallConfirmedAt < sentAt) {
        throw new Error(`recall confirmation before sent: ${impactCaseId}`);
      }
    }

    // 逐目标影响账:与已消费清单一一对齐,暴露窗/计数/严重度/止损/通知逐件判。
    const missingRecordTargets: string[] = [];
    const stillExposedTargets: string[] = [];
    const pendingNotificationTargets: string[] = [];
    const unknownDoorCountTargets: string[] = [];
    let maxSeverity: SendPacketImpactSeverity | null = null;
    const seenRecordTargets = new Set<string>();
    for (const r of c.targetRecords ?? []) {
      const target = requireText(r.target, 'target');
      if (!consumedTargets.includes(target)) {
        throw new Error(`impact record for non-consumed target: ${impactCaseId}:${target}`);
      }
      if (seenRecordTargets.has(target)) throw new Error(`duplicate impact record: ${impactCaseId}:${target}`);
      seenRecordTargets.add(target);
      if (!SEVERITIES.includes(r.severity)) throw new Error(`unknown severity: ${r.severity}`);
      if (maxSeverity == null || SEVERITY_RANK[r.severity] > SEVERITY_RANK[maxSeverity]) {
        maxSeverity = r.severity;
      }

      const exposedFrom = parseTime(requireText(r.exposedFrom, 'exposedFrom'), 'exposedFrom');
      if (exposedFrom > now) throw new Error(`exposedFrom in future: ${impactCaseId}:${target}`);
      if (sentAt != null && exposedFrom < sentAt) {
        throw new Error(`exposure before sent: ${impactCaseId}:${target}`);
      }
      if (!r.exposedUntil) {
        stillExposedTargets.push(target);
        blockReasons.push('exposure-not-ended');
      } else {
        const exposedUntil = parseTime(r.exposedUntil, 'exposedUntil');
        if (exposedUntil < exposedFrom) throw new Error(`exposure window inverted: ${impactCaseId}:${target}`);
        if (exposedUntil > now) throw new Error(`exposedUntil in future: ${impactCaseId}:${target}`);
      }

      if (r.affectedDoorCount == null) {
        unknownDoorCountTargets.push(target);
        blockReasons.push('affected-door-count-unknown');
      } else {
        if (!Number.isInteger(r.affectedDoorCount) || r.affectedDoorCount < 0) {
          throw new Error(`invalid affectedDoorCount: ${impactCaseId}:${target}`);
        }
        if (doorCountValid && r.affectedDoorCount > c.doorCount) {
          blockReasons.push('affected-door-count-over-packet');
        } else if (doorCountValid) {
          const floor = severityFloor(r.affectedDoorCount, c.doorCount, config);
          if (SEVERITY_RANK[r.severity] < SEVERITY_RANK[floor]) {
            blockReasons.push('severity-understated-below-door-ratio-floor');
          }
        }
      }
      if (r.affectedRecordCount == null) {
        blockReasons.push('affected-record-count-unknown');
      } else if (!Number.isInteger(r.affectedRecordCount) || r.affectedRecordCount < 0) {
        throw new Error(`invalid affectedRecordCount: ${impactCaseId}:${target}`);
      }
      if (!r.evidenceRef?.trim()) blockReasons.push('impact-evidence-missing');
      if (!r.mitigation?.trim()) blockReasons.push('mitigation-missing');
      if (!r.mitigationEvidenceRef?.trim()) blockReasons.push('mitigation-evidence-missing');

      if (r.notificationStatus === 'pending') {
        pendingNotificationTargets.push(target);
        blockReasons.push('notification-pending');
      } else if (r.notificationStatus === 'notified') {
        if (!r.notificationEvidenceRef?.trim()) blockReasons.push('notification-evidence-missing');
      } else if (r.notificationStatus === 'not-required') {
        if (!r.notificationWaiverReason?.trim()) blockReasons.push('notification-waiver-reason-missing');
        if (!r.notificationWaiverApprovalRef?.trim()) {
          blockReasons.push('notification-waiver-approval-missing');
        }
      } else {
        throw new Error(`unknown notificationStatus: ${r.notificationStatus}`);
      }
    }
    for (const t of consumedTargets) {
      if (!seenRecordTargets.has(t)) missingRecordTargets.push(t);
    }
    if (missingRecordTargets.length > 0) blockReasons.push('impact-record-missing');

    // 评估结论:非备包人、证据齐、评估窗内;高严重度须指挥官复核证据。
    let assessedBy: string | null = null;
    let assessedAt: number | null = null;
    let residualRisk: SendPacketImpactSeverity | null = null;
    let assessmentAccepted = false;
    if (c.assessment) {
      const a = c.assessment;
      assessedBy = requireText(a.assessedBy, 'assessedBy');
      if (!ROLES.includes(a.role)) throw new Error(`unknown assessor role: ${a.role}`);
      if (!SEVERITIES.includes(a.residualRisk)) throw new Error(`unknown residualRisk: ${a.residualRisk}`);
      assessedAt = parseTime(requireText(a.assessedAt, 'assessedAt'), 'assessedAt');
      if (assessedAt > now) throw new Error(`assessedAt in future: ${impactCaseId}`);
      if (sentAt != null && assessedAt < sentAt) throw new Error(`assessment before sent: ${impactCaseId}`);
      let ok = true;
      if (assessedBy === preparedBy) {
        blockReasons.push('self-assessment-not-accepted');
        ok = false;
      }
      if (!a.evidenceRef?.trim()) {
        blockReasons.push('assessment-evidence-missing');
        ok = false;
      }
      if (
        recallConfirmedAt != null &&
        assessedAt > recallConfirmedAt + config.assessmentWindowHours * HOUR_MS
      ) {
        blockReasons.push('assessment-window-expired');
        ok = false;
      }
      if (
        maxSeverity != null &&
        SEVERITY_RANK[maxSeverity] >= SEVERITY_RANK.high &&
        !a.commanderReviewEvidenceRef?.trim()
      ) {
        blockReasons.push('commander-review-evidence-missing');
        ok = false;
      }
      assessmentAccepted = ok;
      residualRisk = a.residualRisk;
      if (!assessmentAccepted) assessedAt = null;
    }

    // 残余风险签字:medium 及以上须指挥官非评估人签字认下。
    const signoffRequired =
      residualRisk != null && SEVERITY_RANK[residualRisk] >= SEVERITY_RANK.medium;
    let signoffAccepted = false;
    if (c.signoff) {
      const s = c.signoff;
      const signedBy = requireText(s.signedBy, 'signedBy');
      if (!ROLES.includes(s.role)) throw new Error(`unknown signer role: ${s.role}`);
      const signedAt = parseTime(requireText(s.signedAt, 'signedAt'), 'signedAt');
      if (signedAt > now) throw new Error(`signedAt in future: ${impactCaseId}`);
      if (assessedAt != null && signedAt < assessedAt) {
        throw new Error(`signoff before assessment: ${impactCaseId}`);
      }
      let ok = true;
      if (s.role !== 'commander') {
        blockReasons.push('signoff-not-commander-not-accepted');
        ok = false;
      }
      if (assessedBy != null && signedBy === assessedBy) {
        blockReasons.push('self-signoff-not-accepted');
        ok = false;
      }
      if (!s.evidenceRef?.trim()) {
        blockReasons.push('signoff-evidence-missing');
        ok = false;
      }
      signoffAccepted = ok;
    }

    let state: SendPacketImpactState;
    if (!assessmentAccepted) {
      if (!c.assessment && blockReasons.length === 0) {
        state = 'awaiting-assessment';
        blockReasons.push('awaiting-assessment');
      } else if (!c.assessment) {
        state = 'assessing';
      } else {
        state = 'blocked';
      }
    } else if (signoffRequired && !signoffAccepted) {
      if (c.signoff) {
        state = 'blocked';
      } else {
        state = 'awaiting-signoff';
        blockReasons.push('awaiting-commander-signoff');
      }
    } else if (blockReasons.length > 0) {
      state = 'blocked';
    } else {
      state = 'impact-assessed';
    }

    const assessedPacket = config.enabled && state === 'impact-assessed' && blockReasons.length === 0;
    items.push({
      impactCaseId,
      packetRef,
      state,
      maxSeverity,
      residualRisk,
      missingRecordTargets,
      stillExposedTargets,
      pendingNotificationTargets,
      unknownDoorCountTargets,
      assessedPacket,
      blockReasons,
    });
  }

  const counts = {
    total: items.length,
    blocked: items.filter((i) => i.state === 'blocked').length,
    awaitingAssessment: items.filter((i) => i.state === 'awaiting-assessment').length,
    assessing: items.filter((i) => i.state === 'assessing').length,
    awaitingSignoff: items.filter((i) => i.state === 'awaiting-signoff').length,
    impactAssessed: items.filter((i) => i.state === 'impact-assessed').length,
  };
  const passed = config.enabled && items.length > 0 && items.every((i) => i.blockReasons.length === 0);

  return {
    kind: 'meaning-engine-doors-send-packet-impact',
    passed,
    items,
    counts,
    awaitingAssessment: items.filter((i) => i.state === 'awaiting-assessment').map((i) => i.impactCaseId),
    assessing: items.filter((i) => i.state === 'assessing').map((i) => i.impactCaseId),
    awaitingSignoff: items.filter((i) => i.state === 'awaiting-signoff').map((i) => i.impactCaseId),
    highSeverityCases: items
      .filter((i) => i.maxSeverity != null && SEVERITY_RANK[i.maxSeverity] >= SEVERITY_RANK.high)
      .map((i) => i.impactCaseId),
    assessedPackets: config.enabled ? items.filter((i) => i.assessedPacket).map((i) => i.packetRef) : [],
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketImpactAssessed(
  cases: SendPacketImpactCase[],
  nowIso: string,
  config: SendPacketImpactConfig = DEFAULT_SEND_PACKET_IMPACT_CONFIG,
): SendPacketImpactVerdict {
  const verdict = evaluateSendPacketImpact(cases, nowIso, config);
  if (!verdict.passed) {
    const reasons = verdict.items.flatMap((i) => i.blockReasons.map((r) => `${i.impactCaseId}:${r}`));
    throw new Error(
      `send packet impact not assessed: ${reasons.length ? reasons.join(', ') : 'empty-or-disabled'}`,
    );
  }
  return verdict;
}
