// 意义引擎释放包缺口口径 · 真接线新功能片 (liudi-new-s3w105-1225, 2026-12-25)
//
// 建在释放包序号片之上:序号片判哪号缺、缺口后包恒挡;本片管
// 缺口案本身的治理——缺了怎么办、谁负责补、多久补齐、补没补上
// 怎么核,不许缺口静默挂着、也不许口头说补了就放行下游:
// - 缺口登记绑死:streamRef + 缺号区间 [gapFrom..gapTo](正整数、
//   不倒置)+ 发现时刻/发现证据/责任席;区间外/倒置/无证据逐件
//   点名恒挡,同流缺口区间重叠逐对点名不双计。
// - 成因六类登记:备包未发/发出丢失/下游拒收/撤销召回/编号跳号/
//   未知待查;分类外抛。未知待查超查因窗(可配)未定因逐件点名
//   恒不通过——不知道为什么缺,不许直接补发掩盖。
// - 处置三路分开判:补发(retransmit,须补包引用+摘要 64 位+补发
//   时刻证据,补包门数须与原缺口声明门数对版)、作废(void,须
//   指挥官批准+理由证据,作废后下游基线推进须另有确认)、豁免
//   (waive,须指挥官批准+理由+残余风险签字,豁免不等于补齐明标)。
//   未选处置明标 awaiting-remediation;处置人不得是发现人自处置
//   自核(补发须独立核验人,作废/豁免批准只许指挥官)。
// - 时限与升级:发现后处置期限(可配默认 24 小时)内未闭合逐件
//   点名 overdue;超升级窗(可配默认 72 小时)未闭合判 escalated
//   恒不通过须指挥官接管;临近期限列 dueSoon 如实报不垫。
// - 闭合核验:声称已闭合(claimedClosed)而处置/核验/证据任一缺
//   直接抛;补发闭合须核验人非处置人+核验时刻不早于补发+下游
//   确认收到补包证据三齐才 gap-closed;作废/豁免闭合须批准证据
//   与下游基线/风险确认齐。未核验明标 awaiting-verification。
// - 下游放行口径:只有全部缺口案 gap-closed 且开关开,才列
//   releasableStreams;任一缺口未闭合该流恒不放行,不许下游
//   跳过缺口先消费后面的包(与序号片 sequence-gap 同口径)。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读照常
//   出数,releasableStreams 恒空、passed 恒 false、断言抛。
//   缺口判读 ≠ 已真补发 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本缺口模型内在册缺口案 0 个,真数未翻。
// 本片只判读释放包缺口,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export interface SendPacketGapConfig {
  /** 释放包缺口开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 未知待查定因窗小时,可配。 */
  causeWindowHours: number;
  /** 发现后处置期限小时,可配。 */
  remediationDeadlineHours: number;
  /** 超窗升级指挥官接管小时,可配。 */
  escalationHours: number;
  /** 临近期限提醒窗小时,可配。 */
  dueSoonHours: number;
  /** 单批缺口案上限,可配;超限整批恒挡分批。 */
  maxBatchCases: number;
}

export const DEFAULT_SEND_PACKET_GAP_CONFIG: SendPacketGapConfig = {
  enabled: false,
  causeWindowHours: 12,
  remediationDeadlineHours: 24,
  escalationHours: 72,
  dueSoonHours: 4,
  maxBatchCases: 500,
};

/** 释放包缺口快照(2026-12-25 17:34 CST):208 门 ready,在册缺口案 0 个,真数未翻。 */
export const SEND_PACKET_GAP_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:34:00+08:00',
  readyDoors: 208,
  registeredGapCases: 0,
  closedGapCases: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export const SEND_PACKET_GAP_CAUSES = [
  'prepared-not-sent',
  'sent-lost',
  'downstream-rejected',
  'revoked-or-recalled',
  'numbering-skip',
  'unknown-pending',
] as const;
export type SendPacketGapCause = (typeof SEND_PACKET_GAP_CAUSES)[number];

export const SEND_PACKET_GAP_REMEDIATIONS = ['retransmit', 'void', 'waive'] as const;
export type SendPacketGapRemediation = (typeof SEND_PACKET_GAP_REMEDIATIONS)[number];

export interface SendPacketGapEntry {
  /** 缺口案引用;批内唯一,重复直接抛。 */
  gapCaseRef: string;
  /** 释放流引用;缺口只在同流内判读。 */
  streamRef: string;
  /** 缺号区间起;正整数。 */
  gapFrom: number;
  /** 缺号区间止;须 >= gapFrom。 */
  gapTo: number;
  /** 原缺口声明门数;补发门数须与之对版。 */
  declaredDoorCount: number;
  /** 成因;只认登记六类,分类外抛。 */
  cause: SendPacketGapCause;
  /** 定因时刻 ISO;未知待查转定因时必填。 */
  causeDeterminedAt?: string | null;
  /** 发现人;必填。 */
  detectedBy: string;
  /** 发现时刻 ISO;不得在未来。 */
  detectedAt: string;
  /** 发现证据;必填。 */
  detectionEvidenceRef: string;
  /** 责任席;必填。 */
  ownerSeat: string;
  /** 处置路;未选明标 awaiting-remediation。 */
  remediation?: SendPacketGapRemediation | null;
  /** 处置人;不得是发现人。 */
  remediatedBy?: string | null;
  /** 补发包引用;补发路必填。 */
  retransmitPacketRef?: string | null;
  /** 补发包摘要;64 位十六进制。 */
  retransmitDigest?: string | null;
  /** 补发门数;须与 declaredDoorCount 全等。 */
  retransmitDoorCount?: number | null;
  /** 补发时刻 ISO。 */
  retransmittedAt?: string | null;
  /** 补发证据。 */
  retransmitEvidenceRef?: string | null;
  /** 指挥官批准人;作废/豁免路必填且须 commander。 */
  approvalBy?: string | null;
  /** 批准证据;作废/豁免路必填。 */
  approvalEvidenceRef?: string | null;
  /** 作废/豁免理由;必填。 */
  remediationReason?: string | null;
  /** 豁免残余风险签字人;豁免路必填,不得是处置人。 */
  residualRiskSignedBy?: string | null;
  /** 下游确认证据;补发收包/作废基线推进/豁免风险确认。 */
  downstreamConfirmationRef?: string | null;
  /** 独立核验人;补发路必填,不得是处置人。 */
  verifiedBy?: string | null;
  /** 核验时刻 ISO;不得早于补发/批准。 */
  verifiedAt?: string | null;
  /** 核验证据。 */
  verificationEvidenceRef?: string | null;
  /** 自报已闭合;实判非 gap-closed 时直接抛,不采信自报。 */
  claimedClosed?: boolean;
}

export type SendPacketGapState =
  | 'gap-closed'
  | 'awaiting-remediation'
  | 'awaiting-verification'
  | 'overdue'
  | 'escalated'
  | 'invalid';

export interface SendPacketGapItem {
  gapCaseRef: string;
  streamRef: string;
  gapFrom: number;
  gapTo: number;
  state: SendPacketGapState;
  blockers: string[];
}

export interface SendPacketGapVerdict {
  items: SendPacketGapItem[];
  /** 临近处置期限的案,逐件点名如实报。 */
  dueSoon: string[];
  /** 开关开且该流全部缺口案闭合时才列;关着恒空。 */
  releasableStreams: string[];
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

export function evaluateSendPacketGap(
  entries: SendPacketGapEntry[],
  nowIso: string,
  config: SendPacketGapConfig = DEFAULT_SEND_PACKET_GAP_CONFIG,
): SendPacketGapVerdict {
  const now = parseTime(nowIso, 'now');
  if (!Array.isArray(entries)) throw new Error('entries must be an array');
  const seenRefs = new Set<string>();
  for (const e of entries) {
    if (!e.gapCaseRef) throw new Error('gapCaseRef required');
    if (seenRefs.has(e.gapCaseRef)) throw new Error(`duplicate gapCaseRef: ${e.gapCaseRef}`);
    seenRefs.add(e.gapCaseRef);
    if (!SEND_PACKET_GAP_CAUSES.includes(e.cause)) {
      throw new Error(`unknown gap cause: ${e.cause}`);
    }
    if (e.remediation != null && !SEND_PACKET_GAP_REMEDIATIONS.includes(e.remediation)) {
      throw new Error(`unknown gap remediation: ${e.remediation}`);
    }
  }

  const items: SendPacketGapItem[] = [];
  const dueSoon: string[] = [];

  // 同流区间重叠逐对点名
  const overlapRefs = new Set<string>();
  const byStream = new Map<string, SendPacketGapEntry[]>();
  for (const e of entries) {
    if (!e.streamRef) continue;
    const list = byStream.get(e.streamRef) ?? [];
    list.push(e);
    byStream.set(e.streamRef, list);
  }
  for (const list of byStream.values()) {
    const sorted = [...list]
      .filter((e) => Number.isInteger(e.gapFrom) && Number.isInteger(e.gapTo) && e.gapTo >= e.gapFrom)
      .sort((a, b) => a.gapFrom - b.gapFrom);
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].gapFrom <= sorted[i - 1].gapTo) {
        overlapRefs.add(sorted[i].gapCaseRef);
        overlapRefs.add(sorted[i - 1].gapCaseRef);
      }
    }
  }

  for (const e of entries) {
    const blockers: string[] = [];
    const add = (b: string) => {
      if (!blockers.includes(b)) blockers.push(b);
    };
    if (entries.length > config.maxBatchCases) add('batch-over-limit');
    if (overlapRefs.has(e.gapCaseRef)) add('gap-range-overlap');

    const detected = parseTime(e.detectedAt, 'detectedAt');
    if (!e.streamRef) add('missing-stream');
    if (!Number.isInteger(e.gapFrom) || e.gapFrom < 1) add('bad-gap-from');
    if (!Number.isInteger(e.gapTo) || e.gapTo < e.gapFrom) add('gap-range-inverted');
    if (!Number.isInteger(e.declaredDoorCount) || e.declaredDoorCount < 1) {
      add('bad-declared-door-count');
    }
    if (!e.detectedBy) add('missing-detector');
    if (!e.detectionEvidenceRef) add('missing-detection-evidence');
    if (!e.ownerSeat) add('missing-owner');
    if (detected > now) add('detected-in-future');

    // 成因:未知待查超查因窗未定因恒挡;已定因须有定因时刻
    if (e.cause === 'unknown-pending') {
      add('cause-undetermined');
      if (now - detected > config.causeWindowHours * HOUR_MS) add('cause-window-expired');
    } else if (!e.causeDeterminedAt) {
      add('missing-cause-determined-at');
    } else if (parseTime(e.causeDeterminedAt, 'causeDeterminedAt') < detected) {
      add('cause-determined-before-detection');
    }

    // 处置三路
    let remediationComplete = false;
    let remediationAt: number | null = null;
    if (e.remediation == null) {
      add('awaiting-remediation');
    } else {
      if (!e.remediatedBy) add('missing-remediator');
      else if (e.remediatedBy === e.detectedBy) add('self-remediation-not-accepted');
      if (e.remediation === 'retransmit') {
        if (e.cause === 'unknown-pending') add('retransmit-before-cause-determined');
        if (!e.retransmitPacketRef) add('missing-retransmit-packet');
        if (!DIGEST_RE.test(e.retransmitDigest ?? '')) add('bad-retransmit-digest');
        if (e.retransmitDoorCount !== e.declaredDoorCount) add('retransmit-door-count-mismatch');
        if (!e.retransmitEvidenceRef) add('missing-retransmit-evidence');
        if (!e.retransmittedAt) add('missing-retransmitted-at');
        else {
          remediationAt = parseTime(e.retransmittedAt, 'retransmittedAt');
          if (remediationAt < detected) add('retransmitted-before-detection');
          if (remediationAt > now) add('retransmitted-in-future');
        }
        remediationComplete =
          !!e.retransmitPacketRef &&
          DIGEST_RE.test(e.retransmitDigest ?? '') &&
          e.retransmitDoorCount === e.declaredDoorCount &&
          !!e.retransmitEvidenceRef &&
          remediationAt != null &&
          remediationAt >= detected &&
          remediationAt <= now &&
          e.cause !== 'unknown-pending';
      } else {
        // void / waive:指挥官批准 + 理由证据
        if (e.approvalBy !== 'commander') add('approval-not-commander');
        if (!e.approvalEvidenceRef) add('missing-approval-evidence');
        if (!e.remediationReason) add('missing-remediation-reason');
        if (e.remediation === 'waive') {
          add('waived-not-repaired');
          if (!e.residualRiskSignedBy) add('missing-residual-risk-signoff');
          else if (e.residualRiskSignedBy === e.remediatedBy) add('self-signed-residual-risk');
        }
        remediationComplete =
          e.approvalBy === 'commander' &&
          !!e.approvalEvidenceRef &&
          !!e.remediationReason &&
          (e.remediation === 'void' ||
            (!!e.residualRiskSignedBy && e.residualRiskSignedBy !== e.remediatedBy));
      }
    }

    // 闭合核验:下游确认 + 独立核验三齐
    let verificationComplete = false;
    if (remediationComplete) {
      if (!e.downstreamConfirmationRef) add('missing-downstream-confirmation');
      if (e.remediation === 'retransmit') {
        if (!e.verifiedBy) add('missing-verifier');
        else if (e.verifiedBy === e.remediatedBy) add('self-verification-not-accepted');
        if (!e.verificationEvidenceRef) add('missing-verification-evidence');
        let verifiedOk = false;
        if (!e.verifiedAt) add('missing-verified-at');
        else {
          const verified = parseTime(e.verifiedAt, 'verifiedAt');
          if (remediationAt != null && verified < remediationAt) {
            add('verified-before-retransmit');
          } else if (verified > now) add('verified-in-future');
          else verifiedOk = true;
        }
        verificationComplete =
          !!e.downstreamConfirmationRef &&
          !!e.verifiedBy &&
          e.verifiedBy !== e.remediatedBy &&
          !!e.verificationEvidenceRef &&
          verifiedOk;
      } else {
        verificationComplete = !!e.downstreamConfirmationRef;
      }
    }

    const shapeBlockers = blockers.filter(
      (b) =>
        ![
          'awaiting-remediation',
          'cause-undetermined',
          'waived-not-repaired',
          'missing-downstream-confirmation',
          'missing-verifier',
          'self-verification-not-accepted',
          'missing-verification-evidence',
          'missing-verified-at',
          'verified-before-retransmit',
          'verified-in-future',
        ].includes(b),
    );
    const closed =
      remediationComplete && verificationComplete && shapeBlockers.length === 0;

    // 时限与升级(未闭合才判)
    const ageMs = now - detected;
    let state: SendPacketGapState;
    if (closed) {
      state = 'gap-closed';
    } else if (ageMs > config.escalationHours * HOUR_MS) {
      state = 'escalated';
      add('escalation-window-expired');
    } else if (ageMs > config.remediationDeadlineHours * HOUR_MS) {
      state = 'overdue';
      add('remediation-deadline-expired');
    } else if (e.remediation == null) {
      state = 'awaiting-remediation';
    } else if (remediationComplete && !verificationComplete) {
      state = 'awaiting-verification';
    } else {
      state = 'invalid';
    }
    if (
      !closed &&
      ageMs <= config.remediationDeadlineHours * HOUR_MS &&
      config.remediationDeadlineHours * HOUR_MS - ageMs <= config.dueSoonHours * HOUR_MS &&
      ageMs >= 0
    ) {
      dueSoon.push(e.gapCaseRef);
    }

    if (e.claimedClosed && state !== 'gap-closed') {
      throw new Error(`claimedClosed but judged ${state}: ${e.gapCaseRef}`);
    }
    items.push({
      gapCaseRef: e.gapCaseRef,
      streamRef: e.streamRef,
      gapFrom: e.gapFrom,
      gapTo: e.gapTo,
      state,
      blockers,
    });
  }

  const releasableStreams: string[] = [];
  if (config.enabled && items.length > 0) {
    const streams = new Set(items.map((i) => i.streamRef).filter(Boolean));
    for (const stream of streams) {
      const streamItems = items.filter((i) => i.streamRef === stream);
      if (streamItems.every((i) => i.state === 'gap-closed')) {
        releasableStreams.push(stream);
      }
    }
    releasableStreams.sort();
  }
  const passed =
    config.enabled &&
    items.length > 0 &&
    items.every((i) => i.state === 'gap-closed');
  return {
    items,
    dueSoon,
    releasableStreams,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketGapsClosed(
  entries: SendPacketGapEntry[],
  nowIso: string,
  config: SendPacketGapConfig = DEFAULT_SEND_PACKET_GAP_CONFIG,
): SendPacketGapVerdict {
  const verdict = evaluateSendPacketGap(entries, nowIso, config);
  if (!verdict.passed) {
    const blocked = verdict.items
      .filter((i) => i.state !== 'gap-closed')
      .map((i) => `${i.gapCaseRef}:${i.state}[${i.blockers.join(',')}]`)
      .join(' ');
    throw new Error(`send packet gaps not closed: ${blocked || 'empty batch or disabled'}`);
  }
  return verdict;
}
