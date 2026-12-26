// 意义引擎释放包耗尽口径 · 真接线新功能片 (liudi-new-s3w109-1225, 2026-12-25)
//
// 建在释放包剩余片与送判重试/死信片之上:剩余片管逐项有着落、
// 重试管单门能不能再发、死信管单门放弃后去哪,本片管整包
// 重试预算真耗尽后的治理——耗尽不是一句"发不动了",是预算
// 逐目标试满、成因留痕、独立核验、指挥官处置分流的账:
// - 真耗尽才认:逐目标 attempts 须达 maxAttempts,没试满自报
//   耗尽逐件点名 premature-exhaustion 不采信;attempts 超上限
//   点名 over-attempt(超预算硬发),maxAttempts 超配置封顶
//   点名,无限预算恒挡。预算账逐件报:总尝试/总预算/利用率,
//   未满 100% 不判耗尽,不垫数。
// - 成因分流:只有瞬时类成因(transient-network/timeout、
//   rate-limited、server-error)试满才算预算耗尽;冲突类
//   (sha-mismatch 等)与永久类(auth-rejected)本就不该重试,
//   混进耗尽账逐件点名 wrong-route,路由回对账/死信另账,
//   不拿耗尽洗白冲突。成因登记外直接抛不自创。
// - 门数对版:exhaustedDoorCount 须等于声明-已达-豁免且为正,
//   逐目标段门数之和须等于耗尽门数,对不上逐件点名恒挡;
//   耗尽为零不立本账(全到/豁免走部分片闭合);摘要 64 位
//   绑死原包;目标重复抛不双计。
// - 时序留痕:逐目标最近尝试不早于原包发出、不晚于耗尽
//   声明;声明不早于最后尝试、不在未来;失败成因+证据逐
//   目标必填,无证据不认耗尽。
// - 独立核验:耗尽声明须他人核验(核验人不得是声明人、
//   不得是备包人),核验须证据且不早于声明;未核验判
//   awaiting-verification,核验超窗点名恒不通过。
// - 处置分流只许指挥官:repackage(新包引用必填且不得等于
//   原包,自重发恒挡)/abandon(残余风险签字必填,签字人
//   不得是备包人,明标 abandoned-not-delivered)/dead-letter
//   (死信引用必填)/extend-budget(新上限须大于原上限+
//   理由,判 budget-extended 回剩余账,不算耗尽闭合)。
//   处置须裁定引用+证据,裁定不早于声明;无处置判
//   awaiting-ruling,处置期限过期判 ruling-overdue 恒不
//   通过,临近期限列 dueSoon;责任席必填,耗尽不许无主。
// - 永不自动重发:autoResend 恒 false;自报已送达/已闭合
//   (claimedDelivered/claimedClosed)直接抛,耗尽≠送达,
//   闭合只认指挥官处置不认自报。
// - 治理口径:核验齐+处置为 repackage/abandon/dead-letter
//   且无挡因判 exhausted-ruled(处置有着落≠已送达);只有
//   ruled 且开关开才 passed,ruledPackets 只列 ruled 案。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读
//   照常出数,ruledPackets 恒空、passed 恒 false、断言抛。
//   耗尽判读 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本耗尽模型内在册案 0 个,真数未翻。
// 本片只判读耗尽台账,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export interface SendPacketExhaustedConfig {
  /** 释放包耗尽开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 单目标重试次数封顶,可配;maxAttempts 超此恒挡。 */
  maxAttemptsCap: number;
  /** 耗尽声明后独立核验窗小时,可配。 */
  verificationWindowHours: number;
  /** 临近处置期限提醒小时,可配。 */
  dueSoonHours: number;
  /** 单包声明门数上限,可配。 */
  maxDoorCount: number;
  /** 单批耗尽案上限,可配;超限整批恒挡分批。 */
  maxBatchCases: number;
}

export const DEFAULT_SEND_PACKET_EXHAUSTED_CONFIG: SendPacketExhaustedConfig = {
  enabled: false,
  maxAttemptsCap: 5,
  verificationWindowHours: 24,
  dueSoonHours: 4,
  maxDoorCount: 208,
  maxBatchCases: 500,
};

/** 释放包耗尽快照(2026-12-25 17:41 CST):208 门 ready,在册案 0 个,真数未翻。 */
export const SEND_PACKET_EXHAUSTED_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:41:00+08:00',
  readyDoors: 208,
  registeredExhaustedCases: 0,
  ruledPackets: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

/** 试满才算预算耗尽的瞬时成因;登记外抛。 */
export const SEND_PACKET_EXHAUSTION_CAUSES = [
  'transient-network',
  'transient-timeout',
  'rate-limited',
  'server-error',
] as const;
export type SendPacketExhaustionCause =
  (typeof SEND_PACKET_EXHAUSTION_CAUSES)[number];

/** 本就不该重试、混进耗尽账判 wrong-route 的成因。 */
export const SEND_PACKET_EXHAUSTION_WRONG_ROUTE_CAUSES = [
  'sha-mismatch',
  'event-conflict',
  'unknown-door',
  'no-expectation',
  'confirmation-regression',
  'invalid-receipt',
  'duplicate',
  'auth-rejected',
] as const;
export type SendPacketExhaustionWrongRouteCause =
  (typeof SEND_PACKET_EXHAUSTION_WRONG_ROUTE_CAUSES)[number];

export const SEND_PACKET_EXHAUSTED_DISPOSITIONS = [
  'repackage',
  'abandon',
  'dead-letter',
  'extend-budget',
] as const;
export type SendPacketExhaustedDispositionKind =
  (typeof SEND_PACKET_EXHAUSTED_DISPOSITIONS)[number];

export interface SendPacketExhaustedTarget {
  /** 耗尽目标引用;案内唯一,重复直接抛。 */
  targetRef: string;
  /** 本段门数;正整数,各段之和须等于耗尽门数。 */
  doorCount: number;
  /** 已尝试次数;须达 maxAttempts 才认耗尽,超上限点名。 */
  attempts: number;
  /** 本目标重试上限;正整数,不得超配置封顶。 */
  maxAttempts: number;
  /** 最近失败成因;只认登记成因,冲突/永久类判 wrong-route。 */
  failureCause: string;
  /** 最近失败证据;必填,无证据不认耗尽。 */
  failureEvidenceRef?: string | null;
  /** 最近尝试时刻 ISO;不早于发出、不晚于耗尽声明。 */
  lastAttemptAt?: string | null;
}

export interface SendPacketExhaustedDisposition {
  /** 处置种类;只认登记四类,种类外抛。 */
  kind: SendPacketExhaustedDispositionKind;
  /** 裁定人;须 commander,非指挥官不采信。 */
  ruledBy: string;
  /** 裁定引用;必填。 */
  rulingRef?: string | null;
  /** 裁定证据;必填。 */
  rulingEvidenceRef?: string | null;
  /** 裁定时刻 ISO;不早于耗尽声明、不在未来。 */
  ruledAt?: string | null;
  /** repackage 新包引用;必填且不得等于原包。 */
  newPacketRef?: string | null;
  /** abandon 残余风险签字人;必填,不得是备包人。 */
  residualRiskSignedBy?: string | null;
  /** abandon 理由;必填。 */
  abandonReason?: string | null;
  /** dead-letter 死信引用;必填。 */
  deadLetterRef?: string | null;
  /** extend-budget 新上限;须大于各目标原上限最大值。 */
  newMaxAttempts?: number | null;
  /** extend-budget 理由;必填。 */
  extendReason?: string | null;
}

export interface SendPacketExhaustedEntry {
  /** 耗尽案引用;批内唯一,重复直接抛。 */
  exhaustedCaseRef: string;
  /** 原释放包引用;批内唯一,重复直接抛不双计。 */
  packetRef: string;
  /** 原包摘要;64 位十六进制。 */
  packetDigest: string;
  /** 原包声明门数;正整数且不超上限。 */
  declaredDoorCount: number;
  /** 原包已达门数;非负整数。 */
  deliveredDoorCount: number;
  /** 原包豁免门数;非负整数,豁免不等于送达。 */
  waivedDoorCount: number;
  /** 耗尽门数;须等于声明-已达-豁免且为正。 */
  exhaustedDoorCount: number;
  /** 备包人;必填,核验/风险签字不得是备包人自签。 */
  preparedBy: string;
  /** 原包发出时刻 ISO;必填,不得在未来。 */
  sentAt: string;
  /** 原包发出证据;必填。 */
  sentEvidenceRef: string;
  /** 逐目标耗尽账;非空,段门数之和须等于耗尽门数。 */
  targets: SendPacketExhaustedTarget[];
  /** 耗尽声明人;必填。 */
  declaredBy: string;
  /** 耗尽声明时刻 ISO;不早于最后尝试、不在未来。 */
  declaredExhaustedAt: string;
  /** 耗尽声明证据;必填。 */
  exhaustionEvidenceRef: string;
  /** 独立核验人;不得是声明人/备包人,缺则待核验。 */
  verifiedBy?: string | null;
  /** 核验时刻 ISO;不早于声明,超核验窗点名。 */
  verifiedAt?: string | null;
  /** 核验证据;必填才认核验。 */
  verificationEvidenceRef?: string | null;
  /** 指挥官处置;缺则待裁定。 */
  disposition?: SendPacketExhaustedDisposition | null;
  /** 耗尽责任席;必填,耗尽不许无主挂着。 */
  ownerSeat: string;
  /** 处置期限 ISO;必填,不早于声明。 */
  dispositionDeadlineAt: string;
  /** 自报已送达;耗尽≠送达,直接抛不采信。 */
  claimedDelivered?: boolean;
  /** 自报已闭合;闭合只认处置,直接抛不采信。 */
  claimedClosed?: boolean;
}

export type SendPacketExhaustedState =
  | 'exhausted-ruled'
  | 'awaiting-verification'
  | 'awaiting-ruling'
  | 'ruling-overdue'
  | 'budget-extended'
  | 'invalid';

export interface SendPacketExhaustedItemVerdict {
  exhaustedCaseRef: string;
  packetRef: string;
  state: SendPacketExhaustedState;
  exhaustedDoorCount: number;
  /** 预算账:逐目标尝试之和。 */
  totalAttempts: number;
  /** 预算账:逐目标上限之和。 */
  totalBudget: number;
  /** 预算利用率;预算为零恒 null 不垫数。 */
  budgetUtilization: number | null;
  prematureTargets: string[];
  overAttemptTargets: string[];
  wrongRouteTargets: string[];
  /** 永不自动重发,恒 false。 */
  autoResend: false;
  blockers: string[];
}

export interface SendPacketExhaustedVerdict {
  items: SendPacketExhaustedItemVerdict[];
  /** 临近处置期限且未处置的案,逐件点名如实报。 */
  dueSoon: string[];
  /** 开关开且 exhausted-ruled 的案才列;关着恒空。 */
  ruledPackets: string[];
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

function isNonNegInt(v: number): boolean {
  return Number.isInteger(v) && v >= 0;
}

export function evaluateSendPacketExhausted(
  entries: SendPacketExhaustedEntry[],
  nowIso: string,
  config: SendPacketExhaustedConfig = DEFAULT_SEND_PACKET_EXHAUSTED_CONFIG,
): SendPacketExhaustedVerdict {
  const now = parseTime(nowIso, 'now');
  if (!Array.isArray(entries)) throw new Error('entries must be an array');
  const seenCases = new Set<string>();
  const seenPackets = new Set<string>();
  for (const e of entries) {
    if (!e.exhaustedCaseRef) throw new Error('exhaustedCaseRef required');
    if (seenCases.has(e.exhaustedCaseRef)) {
      throw new Error(`duplicate exhaustedCaseRef: ${e.exhaustedCaseRef}`);
    }
    seenCases.add(e.exhaustedCaseRef);
    if (!e.packetRef) throw new Error('packetRef required');
    if (seenPackets.has(e.packetRef)) {
      throw new Error(`duplicate packetRef: ${e.packetRef}`);
    }
    seenPackets.add(e.packetRef);
    if (e.claimedDelivered) {
      throw new Error(`exhausted packet claimed delivered: ${e.exhaustedCaseRef}`);
    }
    if (e.claimedClosed) {
      throw new Error(`exhausted packet claimed closed: ${e.exhaustedCaseRef}`);
    }
    if (!Array.isArray(e.targets)) {
      throw new Error(`targets must be an array: ${e.exhaustedCaseRef}`);
    }
    const seenTargets = new Set<string>();
    for (const t of e.targets) {
      if (!t.targetRef) throw new Error(`targetRef required: ${e.exhaustedCaseRef}`);
      if (seenTargets.has(t.targetRef)) {
        throw new Error(`duplicate targetRef ${t.targetRef} in ${e.exhaustedCaseRef}`);
      }
      seenTargets.add(t.targetRef);
      const known =
        (SEND_PACKET_EXHAUSTION_CAUSES as readonly string[]).includes(t.failureCause) ||
        (SEND_PACKET_EXHAUSTION_WRONG_ROUTE_CAUSES as readonly string[]).includes(
          t.failureCause,
        );
      if (!known) throw new Error(`unknown exhaustion failureCause: ${t.failureCause}`);
    }
    if (
      e.disposition &&
      !(SEND_PACKET_EXHAUSTED_DISPOSITIONS as readonly string[]).includes(e.disposition.kind)
    ) {
      throw new Error(`unknown exhausted disposition: ${e.disposition.kind}`);
    }
  }

  const batchBlocker =
    entries.length > config.maxBatchCases
      ? `batch-over-limit:${entries.length}>${config.maxBatchCases}`
      : null;

  const items: SendPacketExhaustedItemVerdict[] = [];
  const dueSoon: string[] = [];

  for (const e of entries) {
    const blockers: string[] = [];
    if (batchBlocker) blockers.push(batchBlocker);

    if (!DIGEST_RE.test(e.packetDigest ?? '')) blockers.push('packet-digest-invalid');
    if (!e.preparedBy?.trim()) blockers.push('prepared-by-missing');
    if (!e.sentEvidenceRef?.trim()) blockers.push('sent-evidence-missing');
    if (!e.declaredBy?.trim()) blockers.push('declared-by-missing');
    if (!e.exhaustionEvidenceRef?.trim()) blockers.push('exhaustion-evidence-missing');
    if (!e.ownerSeat?.trim()) blockers.push('owner-seat-missing');

    const countsOk =
      Number.isInteger(e.declaredDoorCount) &&
      e.declaredDoorCount > 0 &&
      isNonNegInt(e.deliveredDoorCount) &&
      isNonNegInt(e.waivedDoorCount) &&
      isNonNegInt(e.exhaustedDoorCount);
    if (!countsOk) {
      blockers.push('door-count-invalid');
    } else {
      if (e.declaredDoorCount > config.maxDoorCount) {
        blockers.push(`declared-over-limit:${e.declaredDoorCount}>${config.maxDoorCount}`);
      }
      const expected = e.declaredDoorCount - e.deliveredDoorCount - e.waivedDoorCount;
      if (e.exhaustedDoorCount !== expected) {
        blockers.push(
          `exhausted-count-mismatch:${e.exhaustedDoorCount}!=${expected}`,
        );
      }
      if (e.exhaustedDoorCount <= 0) blockers.push('exhausted-count-not-positive');
    }

    const sentAt = parseTime(e.sentAt, 'sentAt');
    if (sentAt > now) blockers.push('sent-at-in-future');
    const declaredAt = parseTime(e.declaredExhaustedAt, 'declaredExhaustedAt');
    if (declaredAt > now) blockers.push('declared-at-in-future');
    if (declaredAt < sentAt) blockers.push('declared-before-sent');
    const deadlineAt = parseTime(e.dispositionDeadlineAt, 'dispositionDeadlineAt');
    if (deadlineAt < declaredAt) blockers.push('deadline-before-declared');

    if (e.targets.length === 0) blockers.push('targets-empty');
    let segmentSum = 0;
    let totalAttempts = 0;
    let totalBudget = 0;
    let maxTargetBudget = 0;
    const prematureTargets: string[] = [];
    const overAttemptTargets: string[] = [];
    const wrongRouteTargets: string[] = [];
    for (const t of e.targets) {
      if (!Number.isInteger(t.doorCount) || t.doorCount <= 0) {
        blockers.push(`target-door-count-invalid:${t.targetRef}`);
      } else {
        segmentSum += t.doorCount;
      }
      if (!Number.isInteger(t.maxAttempts) || t.maxAttempts <= 0) {
        blockers.push(`target-max-attempts-invalid:${t.targetRef}`);
        continue;
      }
      if (t.maxAttempts > config.maxAttemptsCap) {
        blockers.push(
          `target-budget-over-cap:${t.targetRef}:${t.maxAttempts}>${config.maxAttemptsCap}`,
        );
      }
      if (!isNonNegInt(t.attempts)) {
        blockers.push(`target-attempts-invalid:${t.targetRef}`);
        continue;
      }
      totalAttempts += t.attempts;
      totalBudget += t.maxAttempts;
      maxTargetBudget = Math.max(maxTargetBudget, t.maxAttempts);
      if (t.attempts < t.maxAttempts) {
        prematureTargets.push(t.targetRef);
        blockers.push(
          `premature-exhaustion:${t.targetRef}:${t.attempts}<${t.maxAttempts}`,
        );
      }
      if (t.attempts > t.maxAttempts) {
        overAttemptTargets.push(t.targetRef);
        blockers.push(`over-attempt:${t.targetRef}:${t.attempts}>${t.maxAttempts}`);
      }
      if (
        (SEND_PACKET_EXHAUSTION_WRONG_ROUTE_CAUSES as readonly string[]).includes(
          t.failureCause,
        )
      ) {
        wrongRouteTargets.push(t.targetRef);
        blockers.push(`wrong-route:${t.targetRef}:${t.failureCause}`);
      }
      if (!t.failureEvidenceRef?.trim()) {
        blockers.push(`failure-evidence-missing:${t.targetRef}`);
      }
      if (!t.lastAttemptAt) {
        blockers.push(`last-attempt-at-missing:${t.targetRef}`);
      } else {
        const lastAt = parseTime(t.lastAttemptAt, 'lastAttemptAt');
        if (lastAt < sentAt) blockers.push(`last-attempt-before-sent:${t.targetRef}`);
        if (lastAt > declaredAt) {
          blockers.push(`last-attempt-after-declared:${t.targetRef}`);
        }
        if (lastAt > now) blockers.push(`last-attempt-in-future:${t.targetRef}`);
      }
    }
    if (e.targets.length > 0 && countsOk && segmentSum !== e.exhaustedDoorCount) {
      blockers.push(`segment-sum-mismatch:${segmentSum}!=${e.exhaustedDoorCount}`);
    }

    // 独立核验:缺核验不算挡因之外的通过,判 awaiting-verification。
    let verified = false;
    if (e.verifiedBy || e.verifiedAt || e.verificationEvidenceRef) {
      if (!e.verifiedBy?.trim()) blockers.push('verified-by-missing');
      if (e.verifiedBy && e.verifiedBy === e.declaredBy) {
        blockers.push('self-verification');
      }
      if (e.verifiedBy && e.verifiedBy === e.preparedBy) {
        blockers.push('preparer-verification');
      }
      if (!e.verificationEvidenceRef?.trim()) {
        blockers.push('verification-evidence-missing');
      }
      if (!e.verifiedAt) {
        blockers.push('verified-at-missing');
      } else {
        const verifiedAt = parseTime(e.verifiedAt, 'verifiedAt');
        if (verifiedAt < declaredAt) blockers.push('verified-before-declared');
        if (verifiedAt > now) blockers.push('verified-at-in-future');
        if (verifiedAt - declaredAt > config.verificationWindowHours * HOUR_MS) {
          blockers.push('verification-late');
        }
      }
      verified =
        !!e.verifiedBy?.trim() &&
        e.verifiedBy !== e.declaredBy &&
        e.verifiedBy !== e.preparedBy &&
        !!e.verificationEvidenceRef?.trim() &&
        !!e.verifiedAt;
    }

    // 处置分流:只许指挥官,逐类要件齐才认。
    let ruled = false;
    let budgetExtended = false;
    const d = e.disposition;
    if (d) {
      if (d.ruledBy !== 'commander') blockers.push('ruling-not-commander');
      if (!d.rulingRef?.trim()) blockers.push('ruling-ref-missing');
      if (!d.rulingEvidenceRef?.trim()) blockers.push('ruling-evidence-missing');
      if (!d.ruledAt) {
        blockers.push('ruled-at-missing');
      } else {
        const ruledAt = parseTime(d.ruledAt, 'ruledAt');
        if (ruledAt < declaredAt) blockers.push('ruled-before-declared');
        if (ruledAt > now) blockers.push('ruled-at-in-future');
      }
      if (d.kind === 'repackage') {
        if (!d.newPacketRef?.trim()) blockers.push('new-packet-ref-missing');
        if (d.newPacketRef && d.newPacketRef === e.packetRef) {
          blockers.push('repackage-self');
        }
      }
      if (d.kind === 'abandon') {
        if (!d.abandonReason?.trim()) blockers.push('abandon-reason-missing');
        if (!d.residualRiskSignedBy?.trim()) {
          blockers.push('residual-risk-signoff-missing');
        }
        if (d.residualRiskSignedBy && d.residualRiskSignedBy === e.preparedBy) {
          blockers.push('residual-risk-self-signoff');
        }
      }
      if (d.kind === 'dead-letter' && !d.deadLetterRef?.trim()) {
        blockers.push('dead-letter-ref-missing');
      }
      if (d.kind === 'extend-budget') {
        if (!d.extendReason?.trim()) blockers.push('extend-reason-missing');
        if (
          d.newMaxAttempts == null ||
          !Number.isInteger(d.newMaxAttempts) ||
          d.newMaxAttempts <= maxTargetBudget
        ) {
          blockers.push('extend-budget-not-raised');
        }
        if (
          d.newMaxAttempts != null &&
          Number.isInteger(d.newMaxAttempts) &&
          d.newMaxAttempts > config.maxAttemptsCap
        ) {
          blockers.push(
            `extend-budget-over-cap:${d.newMaxAttempts}>${config.maxAttemptsCap}`,
          );
        }
      }
      const dispositionComplete =
        d.ruledBy === 'commander' &&
        !!d.rulingRef?.trim() &&
        !!d.rulingEvidenceRef?.trim() &&
        !!d.ruledAt;
      if (dispositionComplete && d.kind === 'extend-budget') budgetExtended = true;
      if (dispositionComplete && d.kind !== 'extend-budget') ruled = true;
    }

    const overdue = !d && now > deadlineAt;
    if (overdue) blockers.push('ruling-overdue');
    if (!d && !overdue && deadlineAt - now <= config.dueSoonHours * HOUR_MS) {
      dueSoon.push(e.exhaustedCaseRef);
    }

    let state: SendPacketExhaustedState;
    if (blockers.length > 0) {
      state = overdue && blockers.every((b) => b === 'ruling-overdue')
        ? 'ruling-overdue'
        : 'invalid';
    } else if (!verified) {
      state = 'awaiting-verification';
    } else if (!d) {
      state = 'awaiting-ruling';
    } else if (budgetExtended) {
      state = 'budget-extended';
    } else if (ruled) {
      state = 'exhausted-ruled';
    } else {
      state = 'invalid';
    }

    items.push({
      exhaustedCaseRef: e.exhaustedCaseRef,
      packetRef: e.packetRef,
      state,
      exhaustedDoorCount: e.exhaustedDoorCount,
      totalAttempts,
      totalBudget,
      budgetUtilization: totalBudget > 0 ? totalAttempts / totalBudget : null,
      prematureTargets,
      overAttemptTargets,
      wrongRouteTargets,
      autoResend: false,
      blockers,
    });
  }

  const ruledPackets = config.enabled
    ? items.filter((i) => i.state === 'exhausted-ruled').map((i) => i.packetRef)
    : [];
  const passed =
    config.enabled &&
    entries.length > 0 &&
    items.every((i) => i.state === 'exhausted-ruled');

  return {
    items,
    dueSoon,
    ruledPackets,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 耗尽处置断言:未全 ruled 直接抛并逐案点名状态,不发出。 */
export function assertSendPacketExhaustedRuled(
  entries: SendPacketExhaustedEntry[],
  nowIso: string,
  config: SendPacketExhaustedConfig = DEFAULT_SEND_PACKET_EXHAUSTED_CONFIG,
): SendPacketExhaustedVerdict {
  const verdict = evaluateSendPacketExhausted(entries, nowIso, config);
  if (!verdict.passed) {
    const detail =
      verdict.items.length === 0
        ? 'empty batch'
        : verdict.items
            .map((i) => `${i.exhaustedCaseRef}:${i.state}[${i.blockers.join(',')}]`)
            .join('; ');
    throw new Error(`send packet exhausted not ruled: ${detail}`);
  }
  return verdict;
}
