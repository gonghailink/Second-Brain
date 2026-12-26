// 意义引擎释放包屏障口径 · 真接线新功能片 (liudi-new-s3w147-1225, 2026-12-25)
//
// 建在释放包检查点/水位/同步片之上:检查点管屏障在各分区
// 对齐没对齐、状态快照能不能恢复,水位管多分区推进到哪,
// 同步管端点版本落后几版,本片管屏障本身——这一代屏障
// 该到的人到齐没到齐、法定数够不够、超时没超时、屏障
// 破没破,报屏障不等于已真发出:
// - 屏障绑死包:每案须 barrierCaseId+packetRef+
//   packetDigest(64 位)+currentDigest 全等+备包人+申请人
//   +上游 go 引用+检查点引用;摘要变恒挡须重设屏障,无
//   检查点引用恒挡不许凭空设障。声称已发出/已送达直接抛。
// - 代次只进不退:barrierGeneration 须非负整数,上一代
//   注入则本代须大于它,回退/重号 generation-regression
//   ——旧代到场不许冒充本代到齐。参与者到场代次须等于
//   本代,旧代 stale-generation、新代 future-generation
//   逐件点名且不计到场。
// - 参与者逐件重算:未注入(null)恒挡不垫判定;单人屏障
//   恒挡 single-participant(一人的屏障是单点不算屏障);
//   参与者 id 唯一,重复逐件点名。未到逐件点名
//   not-arrived,到场须时刻且不未来、不早于屏障开启时刻,
//   无时刻的到场不计。标签冒充权限/credential 恒挡。
// - 法定数先行:requiredArrivals 必须注入,未注入恒挡
//   quorum-not-injected 不垫判定,不拿全员冒充法定数;
//   须在 1..参与者数内,越界 bad-required-arrivals。
//   releaseMode=all 时法定数须等于参与者数,不等
//   mode-quorum-mismatch;到场数不足法定数判
//   barrier-waiting 并报还差几人,不冒充已放行。
// - 到场偏斜有界:偏斜=最晚-最早到场秒数逐件重算,上限
//   maxArrivalSkewSeconds 未注入恒 null 不判定,超限点名
//   arrival-skew-excess——拖太久到齐的一批不许冒充同批。
// - 超时有账:屏障开启时刻必填不未来;timeoutSeconds
//   未注入截止恒 null 不判定,注入则截止=开启+超时。
//   截止已过且法定数未够判 barrier-timeout;法定数在
//   截止后才凑够判 quorum-after-timeout,唯独立破例引用
//   可放行并露出警告,自批破例恒挡。屏障被打破
//   (brokenRef)判 barrier-broken,打破后到场逐件点名
//   arrived-after-broken,不许破障后继续凑数冒充放行。
// - 声明对版:声明参与者数/到场数/缺席数/法定达成注入
//   逐数对版,未声明恒 null。
// - 来源分账:报障人不得是备包人,须时刻+证据不得未来;
//   high/critical 核障人独立。结果有效期必填,过期
//   barrier-expired 恒挡须重设,临近 dueSoon。重设有界:
//   须上一屏障引用+成因,次数封顶可配。partial 剩余如实
//   报整批恒不通过;幂等唯一、同包一笔未终态;生效未到
//   awaiting-effective,异议恒挡,取代/召回 moot,
//   空批不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着判读
//   照常、barrierClear 恒空、passed 恒 false、断言抛。
//   报屏障 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本模型在册屏障案 0 个,真数未翻。
// 本片只判读释放包屏障案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketBarrierPriority = 'normal' | 'high' | 'critical';
export type SendPacketBarrierReleaseMode = 'all' | 'quorum';
export type SendPacketReBarrierCause =
  | 'generation-advanced'
  | 'participant-added'
  | 'content-change'
  | 'commander-order';

export interface SendPacketBarrierConfig {
  enabled: boolean;
  maxEntries: number;
  maxParticipants: number;
  maxReBarriers: number;
  dueSoonHours: number;
}

export const DEFAULT_SEND_PACKET_BARRIER_CONFIG: SendPacketBarrierConfig = {
  enabled: false,
  maxEntries: 500,
  maxParticipants: 1024,
  maxReBarriers: 3,
  dueSoonHours: 2,
};

export const SEND_PACKET_BARRIER_SNAPSHOT = {
  snapshotAt: '2026-12-25T18:58:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  barrierClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

const FORBIDDEN_LABELS = ['permission', 'route', 'membership', 'sensitivity', 'audience'];
const FORBIDDEN_VALUES = ['credential', 'raw-secret', 'raw-user-data'];
const DIGEST_RE = /^[0-9a-f]{64}$/;

export interface SendPacketBarrierParticipant {
  participantId: string;
  /** 是否已到场;true 须带到场时刻与本代代次才计。 */
  arrived?: boolean;
  arrivedAt?: string | null;
  /** 到场时所报代次;须等于本案代次。 */
  arrivedGeneration?: number | null;
  participantLabel?: string | null;
}

export interface SendPacketBarrierCase {
  barrierCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  preparedBy: string;
  requestedBy: string;
  goDecisionRef?: string | null;
  checkpointRef?: string | null;
  priority: SendPacketBarrierPriority;
  releaseMode: SendPacketBarrierReleaseMode;
  /** 本代屏障代次,只进不退。 */
  barrierGeneration: number;
  /** 上一代次;未注入恒 null 不判回退。 */
  previousBarrierGeneration?: number | null;
  /** 参与者;未注入(null)恒挡不垫。 */
  participants?: SendPacketBarrierParticipant[] | null;
  /** 法定到场数;必须注入,未注入恒挡不垫。 */
  requiredArrivals?: number | null;
  /** 到场偏斜上限秒;未注入恒 null 不判定。 */
  maxArrivalSkewSeconds?: number | null;
  /** 屏障开启时刻。 */
  barrierOpenedAt: string;
  /** 超时秒数;未注入截止恒 null 不判定。 */
  timeoutSeconds?: number | null;
  /** 超时破例引用+破例人;破例人须独立于报障/备包人。 */
  timeoutOverrideRef?: string | null;
  timeoutOverrideBy?: string | null;
  /** 屏障打破引用+时刻;打破后到场逐件点名。 */
  brokenRef?: string | null;
  brokenAt?: string | null;
  declaredParticipantCount?: number | null;
  declaredArrivedCount?: number | null;
  declaredMissingCount?: number | null;
  declaredQuorumMet?: boolean | null;
  reportedBy: string;
  reportedAt: string;
  reportEvidenceRef?: string | null;
  reportExpiresAt: string;
  verifierId?: string | null;
  reBarrierCount?: number;
  previousBarrierRef?: string | null;
  reBarrierCause?: SendPacketReBarrierCause | null;
  partial?: boolean;
  remainingCount?: number;
  effectiveAt?: string | null;
  objectionRef?: string | null;
  supersededByRef?: string | null;
  recalledRef?: string | null;
  idempotencyKey: string;
  claimedSent?: boolean;
  claimedDelivered?: boolean;
}

export interface SendPacketBarrierResult {
  barrierCaseId: string;
  packetRef: string;
  verdict: string;
  blockers: string[];
  warnings: string[];
  participantCount: number | null;
  arrivedCount: number;
  missingParticipantIds: string[];
  requiredArrivals: number | null;
  quorumMet: boolean | null;
  arrivalSkewSeconds: number | null;
  deadlineAt: string | null;
  timedOut: boolean | null;
}

export interface SendPacketBarrierSummary {
  results: SendPacketBarrierResult[];
  barrierClear: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function parseTime(v: string, field: string): number {
  const t = Date.parse(v);
  if (Number.isNaN(t)) throw new Error(`bad time ${field}: ${v}`);
  return t;
}

export function summarizeSendPacketBarrier(
  cases: SendPacketBarrierCase[],
  now: string,
  config: SendPacketBarrierConfig = DEFAULT_SEND_PACKET_BARRIER_CONFIG,
): SendPacketBarrierSummary {
  const nowMs = parseTime(now, 'now');
  if (cases.length > config.maxEntries) throw new Error('too many barrier cases');
  const seenIdem = new Set<string>();
  const seenPacket = new Set<string>();
  const results: SendPacketBarrierResult[] = cases.map((c) => {
    if (c.claimedSent || c.claimedDelivered) {
      throw new Error(`barrier case ${c.barrierCaseId} claims sent/delivered`);
    }
    const blockers: string[] = [];
    const warnings: string[] = [];
    if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) blockers.push('packet-digest-missing');
    if (c.currentDigest !== c.packetDigest) blockers.push('digest-changed');
    if (!c.goDecisionRef) blockers.push('go-ref-missing');
    if (!c.checkpointRef) blockers.push('checkpoint-ref-missing');
    if (seenIdem.has(c.idempotencyKey)) blockers.push('idempotency-duplicate');
    seenIdem.add(c.idempotencyKey);
    if (seenPacket.has(c.packetRef)) blockers.push('packet-duplicate-open');
    seenPacket.add(c.packetRef);

    const generationValid =
      Number.isInteger(c.barrierGeneration) && c.barrierGeneration >= 0;
    if (!generationValid) {
      blockers.push('bad-barrier-generation');
    } else if (c.previousBarrierGeneration != null &&
               c.barrierGeneration <= c.previousBarrierGeneration) {
      blockers.push(
        `generation-regression:` +
        `${c.previousBarrierGeneration}->${c.barrierGeneration}`,
      );
    }

    const openedMs = parseTime(c.barrierOpenedAt, 'barrierOpenedAt');
    if (openedMs > nowMs) blockers.push('barrier-opened-in-future');
    const brokenMs = c.brokenAt != null ? parseTime(c.brokenAt, 'brokenAt') : null;
    if (c.brokenRef) blockers.push('barrier-broken');
    if (brokenMs != null && !c.brokenRef) blockers.push('broken-at-without-ref');

    const participants = c.participants ?? null;
    if (participants == null) blockers.push('participants-not-injected');
    if ((participants?.length ?? 0) > config.maxParticipants) {
      blockers.push('too-many-participants');
    }
    if (participants != null && participants.length === 0) blockers.push('no-participants');
    if (participants != null && participants.length === 1) blockers.push('single-participant');
    const seenParticipants = new Set<string>();
    const missingIds: string[] = [];
    let arrivedCount = 0;
    let earliestArrival = Infinity;
    let latestArrival = -Infinity;
    for (const p of participants ?? []) {
      if (seenParticipants.has(p.participantId)) {
        blockers.push(`duplicate-participant:${p.participantId}`);
        continue;
      }
      seenParticipants.add(p.participantId);
      const label = (p.participantLabel ?? '').toLowerCase();
      if (FORBIDDEN_LABELS.some((f) => label.includes(f)) ||
          FORBIDDEN_VALUES.some((f) => label.includes(f))) {
        blockers.push(`label-forbidden:${p.participantId}`);
      }
      if (!p.arrived) {
        missingIds.push(p.participantId);
        // all 模式缺一恒挡;quorum 模式缺席只记名,够法定数可放行。
        if (c.releaseMode === 'all') {
          blockers.push(`not-arrived:${p.participantId}`);
        }
        continue;
      }
      if (p.arrivedGeneration == null || !Number.isInteger(p.arrivedGeneration)) {
        blockers.push(`arrival-generation-missing:${p.participantId}`);
        missingIds.push(p.participantId);
        continue;
      }
      if (generationValid && p.arrivedGeneration < c.barrierGeneration) {
        blockers.push(`stale-generation:${p.participantId}`);
        missingIds.push(p.participantId);
        continue;
      }
      if (generationValid && p.arrivedGeneration > c.barrierGeneration) {
        blockers.push(`future-generation:${p.participantId}`);
        missingIds.push(p.participantId);
        continue;
      }
      if (!p.arrivedAt) {
        blockers.push(`arrival-time-missing:${p.participantId}`);
        missingIds.push(p.participantId);
        continue;
      }
      const arrivedMs = parseTime(p.arrivedAt, 'arrivedAt');
      if (arrivedMs > nowMs) {
        blockers.push(`arrival-in-future:${p.participantId}`);
        missingIds.push(p.participantId);
        continue;
      }
      if (arrivedMs < openedMs) {
        blockers.push(`arrival-before-open:${p.participantId}`);
        missingIds.push(p.participantId);
        continue;
      }
      if (brokenMs != null && arrivedMs > brokenMs) {
        blockers.push(`arrived-after-broken:${p.participantId}`);
        missingIds.push(p.participantId);
        continue;
      }
      arrivedCount += 1;
      earliestArrival = Math.min(earliestArrival, arrivedMs);
      latestArrival = Math.max(latestArrival, arrivedMs);
    }
    const participantCount = participants == null ? null : seenParticipants.size;
    const arrivalSkewSeconds = arrivedCount >= 2
      ? (latestArrival - earliestArrival) / 1000
      : arrivedCount === 1 ? 0 : null;
    if (arrivalSkewSeconds != null && c.maxArrivalSkewSeconds != null &&
        arrivalSkewSeconds > c.maxArrivalSkewSeconds) {
      blockers.push(`arrival-skew-excess:${arrivalSkewSeconds}`);
    }

    const required = c.requiredArrivals ?? null;
    let quorumMet: boolean | null = null;
    if (required == null) {
      blockers.push('quorum-not-injected');
    } else if (!Number.isInteger(required) || required < 1 ||
               (participantCount != null && required > participantCount)) {
      blockers.push('bad-required-arrivals');
    } else {
      if (c.releaseMode === 'all' && participantCount != null &&
          required !== participantCount) {
        blockers.push('mode-quorum-mismatch');
      }
      quorumMet = arrivedCount >= required;
      if (!quorumMet) {
        blockers.push(`barrier-waiting:${required - arrivedCount}`);
      }
    }

    let deadlineAt: string | null = null;
    let timedOut: boolean | null = null;
    if (c.timeoutSeconds != null) {
      if (!Number.isFinite(c.timeoutSeconds) || c.timeoutSeconds <= 0) {
        blockers.push('bad-timeout-seconds');
      } else {
        const deadlineMs = openedMs + c.timeoutSeconds * 1000;
        deadlineAt = new Date(deadlineMs).toISOString();
        timedOut = nowMs > deadlineMs;
        if (timedOut && quorumMet !== true) {
          blockers.push('barrier-timeout');
        } else if (quorumMet === true && latestArrival > deadlineMs) {
          if (!c.timeoutOverrideRef) {
            blockers.push('quorum-after-timeout');
          } else if (!c.timeoutOverrideBy ||
                     c.timeoutOverrideBy === c.reportedBy ||
                     c.timeoutOverrideBy === c.preparedBy) {
            blockers.push('timeout-override-not-independent');
          } else {
            warnings.push('timeout-overridden');
          }
        }
      }
    }

    if (c.declaredParticipantCount != null &&
        c.declaredParticipantCount !== participantCount) {
      blockers.push('declared-participant-count-mismatch');
    }
    if (c.declaredArrivedCount != null &&
        c.declaredArrivedCount !== arrivedCount) {
      blockers.push('declared-arrived-count-mismatch');
    }
    if (c.declaredMissingCount != null &&
        c.declaredMissingCount !== missingIds.length) {
      blockers.push('declared-missing-count-mismatch');
    }
    if (c.declaredQuorumMet != null && c.declaredQuorumMet !== quorumMet) {
      blockers.push('declared-quorum-mismatch');
    }

    if (c.reportedBy === c.preparedBy) blockers.push('self-report');
    if (!c.reportEvidenceRef) blockers.push('evidence-missing');
    if (parseTime(c.reportedAt, 'reportedAt') > nowMs) blockers.push('reported-in-future');
    if ((c.priority === 'high' || c.priority === 'critical') &&
        (!c.verifierId || c.verifierId === c.reportedBy || c.verifierId === c.preparedBy)) {
      blockers.push('verifier-not-independent');
    }
    const expMs = parseTime(c.reportExpiresAt, 'reportExpiresAt');
    if (expMs <= nowMs) blockers.push('barrier-expired');
    else if (expMs - nowMs <= config.dueSoonHours * 3600_000) warnings.push('due-soon');
    const reCount = c.reBarrierCount ?? 0;
    if (reCount > config.maxReBarriers) blockers.push('re-barrier-cap-exceeded');
    if (reCount > 0 && (!c.previousBarrierRef || !c.reBarrierCause)) {
      blockers.push('re-barrier-ref-or-cause-missing');
    }
    if (c.partial) blockers.push(`partial-remaining:${c.remainingCount ?? 'unknown'}`);
    if (c.effectiveAt && parseTime(c.effectiveAt, 'effectiveAt') > nowMs) {
      blockers.push('awaiting-effective');
    }
    if (c.objectionRef) blockers.push('objection-open');
    let verdict = 'barrier-ready';
    if (c.supersededByRef || c.recalledRef) verdict = 'moot';
    else if (blockers.length > 0) verdict = 'barrier-blocked';
    if (verdict === 'moot') blockers.push('moot');
    return {
      barrierCaseId: c.barrierCaseId,
      packetRef: c.packetRef,
      verdict,
      blockers,
      warnings,
      participantCount,
      arrivedCount,
      missingParticipantIds: missingIds,
      requiredArrivals: required,
      quorumMet,
      arrivalSkewSeconds,
      deadlineAt,
      timedOut,
    };
  });
  if (cases.length === 0) {
    return {
      results, barrierClear: [], passed: false,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }
  const clear = config.enabled
    ? results.filter((r) => r.verdict === 'barrier-ready').map((r) => r.barrierCaseId)
    : [];
  return {
    results,
    barrierClear: clear,
    passed: clear.length === results.length,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketBarrierClear(
  summary: SendPacketBarrierSummary,
): void {
  if (!summary.passed) throw new Error('send packet barrier not clear');
}
