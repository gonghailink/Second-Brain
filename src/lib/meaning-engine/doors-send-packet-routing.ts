// 意义引擎释放包路由口径 · 真接线新功能片 (liudi-new-s3w120-1225, 2026-12-25)
//
// 建在释放包派发/决策/就绪片之上:派发管 go 之后分派给谁、
// 认没认领,本片管路由本身——候选路线有哪几条、凭什么选
// 这一条、备选路线成不成立,选好路线不等于已真发出:
// - 路由绑死包:每案须 routingCaseId+packetRef+packetDigest
//   (64 位十六进制)+doorCount+备包人+申请人+上游 go 决策
//   引用;摘要坏逐件点名恒挡。路由后包摘要变了(currentDigest
//   不全等)恒挡须重新路由,不拿旧路线罩新包。声称已发出/
//   已送达直接抛:路由只选路,不等于已发出。
// - 线是总线接会员系统给用户使用的:每条候选路线节点序列
//   须以 bus 起、membership 在 user-channel 之前、user-channel
//   收尾;缺 bus/缺会员/绕会员直达用户/会员后又回 bus 恒挡
//   不可豁免。节点重复成环逐件点名,跳数超上限(可配)恒挡,
//   声明跳数与逐节点数全等、重复路线 id 不双计。
// - 候选资格逐条判:健康状态只认 healthy/degraded/down,
//   down 不可选、degraded 须指挥官批准引用才可选;探活证据
//   +时刻必填,探活超龄(可配)判 stale-probe 不可选,未来
//   探活恒挡。预估 D1 读量须如实登记,预算未注入恒 null
//   不垫判定并挡就绪(D1 86.2% 时不许无预算选路),超预算
//   路线不可选。许可引用缺失路线不可选。
// - 选路对版不挑好看的报:合格候选按预估延迟→预估读量→
//   routeId 确定性排序,选中路线须为最优;偏离最优只许指挥
//   官带理由+证据推翻并留痕,非指挥官偏离恒挡。恰选一条,
//   多选/不选/选不存在路线恒挡;选路人不得是备包人(自备
//   自选不采信),选路须时刻+证据、不得在未来。
// - 备选与改道:high/critical 须备选路线且备选须合格、与
//   选中不同;改道(rerouteCount>0)须上一路线引用+成因登记,
//   改道次数封顶可配,防无理由横跳换路。路线有效期必填,
//   过期 route-expired 恒挡须重新探活选路,临近到期 dueSoon。
// - 范围分账:full 路由门数须等于 doorCount,partial 未路由
//   门数如实报 remainingDoorCount 但整批恒不通过;幂等键
//   批内唯一、同包只许一笔未终态路由,防双路由。生效未到
//   awaiting-effective,异议未消恒挡,取代/召回 moot,空批
//   恒不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读
//   照常出数,routingClear 恒空、passed 恒 false、断言抛。
//   路由 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本路由模型内在册路由案 0 个,真数未翻。
// 本片只判读释放包路由案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketRouteNode = 'bus' | 'membership' | 'user-channel' | 'downstream';
export type SendPacketRouteHealth = 'healthy' | 'degraded' | 'down';
export type SendPacketRoutingPriority = 'normal' | 'high' | 'critical';
export type SendPacketRerouteCause =
  | 'route-down'
  | 'probe-stale'
  | 'budget-exceeded'
  | 'commander-order';

export interface SendPacketRoutingConfig {
  /** 释放包路由开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 单条路线节点跳数上限,可配。 */
  maxHops: number;
  /** 探活证据最大年龄小时数,可配;超龄 stale-probe。 */
  probeMaxAgeHours: number;
  /** 预估 D1 读量预算;未注入恒 null 不垫判定并挡就绪。 */
  estimatedReadBudget: number | null;
  /** 改道次数封顶,可配。 */
  maxReroutes: number;
  /** 临近路线到期提醒小时数,可配。 */
  dueSoonHours: number;
}

export const DEFAULT_SEND_PACKET_ROUTING_CONFIG: SendPacketRoutingConfig = {
  enabled: false,
  maxHops: 6,
  probeMaxAgeHours: 12,
  estimatedReadBudget: null,
  maxReroutes: 3,
  dueSoonHours: 2,
};

export const SEND_PACKET_ROUTING_SNAPSHOT = {
  snapshotAt: '2026-12-25T18:06:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  routingClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export interface SendPacketRouteCandidate {
  routeId: string;
  nodes: SendPacketRouteNode[];
  declaredHopCount: number;
  health: SendPacketRouteHealth;
  /** degraded 候选须指挥官批准引用才可选。 */
  degradedApprovalRef?: string | null;
  probeAt?: string | null;
  probeEvidenceRef?: string | null;
  /** 预估延迟毫秒;选路排序第一键。 */
  estimatedLatencyMs: number;
  /** 预估 D1 读量;选路排序第二键,超预算不可选。 */
  estimatedReads: number;
  licenseRef?: string | null;
}

export interface SendPacketRoutingCase {
  routingCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  doorCount: number;
  /** 本次路由门数;full 须等于 doorCount。 */
  routingDoorCount: number;
  scope: 'full' | 'partial';
  preparedBy: string;
  requestedBy: string;
  /** 上游 go 决策引用;必填,无 go 不许路由。 */
  goDecisionRef?: string | null;
  priority: SendPacketRoutingPriority;
  candidates: SendPacketRouteCandidate[];
  declaredCandidateCount: number;
  /** 选中路线 id;恰一条。 */
  selectedRouteId?: string | null;
  /** 备选路线 id;high/critical 必填且须合格。 */
  fallbackRouteId?: string | null;
  selectedBy?: string | null;
  selectedAt?: string | null;
  selectionEvidenceRef?: string | null;
  /** 偏离最优路线推翻:只许指挥官带理由+证据。 */
  overrideBy?: string | null;
  overrideReason?: string | null;
  overrideEvidenceRef?: string | null;
  rerouteCount?: number;
  previousRouteRef?: string | null;
  rerouteCause?: SendPacketRerouteCause | null;
  routeExpiresAt?: string | null;
  idempotencyKey: string;
  effectiveAt?: string | null;
  openObjectionRef?: string | null;
  supersededOrRecalled?: boolean;
  claimedSent?: boolean;
  claimedDelivered?: boolean;
}

export type SendPacketRoutingVerdict =
  | 'routing-ready'
  | 'awaiting-effective'
  | 'partial'
  | 'expired'
  | 'moot'
  | 'invalid';

export interface SendPacketRoutingCaseResult {
  routingCaseId: string;
  packetRef: string;
  verdict: SendPacketRoutingVerdict;
  blockers: string[];
  eligibleRouteIds: string[];
  ineligibleRouteIds: string[];
  bestRouteId: string | null;
  remainingDoorCount: number;
  routeExpiresAt: string | null;
  dueSoon: boolean;
}

export interface SendPacketRoutingSummary {
  enabled: boolean;
  totalCases: number;
  readyCases: number;
  routingClear: string[];
  results: SendPacketRoutingCaseResult[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const NODES: SendPacketRouteNode[] = ['bus', 'membership', 'user-channel', 'downstream'];
const HEALTHS: SendPacketRouteHealth[] = ['healthy', 'degraded', 'down'];
const PRIORITIES: SendPacketRoutingPriority[] = ['normal', 'high', 'critical'];
const REROUTE_CAUSES: SendPacketRerouteCause[] = [
  'route-down',
  'probe-stale',
  'budget-exceeded',
  'commander-order',
];
const DIGEST_RE = /^[0-9a-f]{64}$/i;
const HOUR_MS = 3600_000;

function parseTime(value: string | null | undefined, label: string): number | null {
  if (value == null || value === '') return null;
  const t = Date.parse(value);
  if (Number.isNaN(t)) throw new Error(`send-packet-routing: bad time ${label}=${value}`);
  return t;
}

function validateConfig(config: SendPacketRoutingConfig): void {
  if (typeof config.enabled !== 'boolean') throw new Error('send-packet-routing: enabled must be boolean');
  for (const k of ['maxHops', 'probeMaxAgeHours', 'maxReroutes', 'dueSoonHours'] as const) {
    const v = config[k];
    if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) {
      throw new Error(`send-packet-routing: bad config ${k}=${v}`);
    }
  }
  if (!Number.isInteger(config.maxHops) || !Number.isInteger(config.maxReroutes)) {
    throw new Error('send-packet-routing: bad integer config');
  }
  if (
    config.estimatedReadBudget != null &&
    (typeof config.estimatedReadBudget !== 'number' ||
      !Number.isFinite(config.estimatedReadBudget) ||
      config.estimatedReadBudget < 0)
  ) {
    throw new Error(`send-packet-routing: bad estimatedReadBudget=${config.estimatedReadBudget}`);
  }
}

export function summarizeSendPacketRouting(
  cases: SendPacketRoutingCase[],
  nowIso: string,
  config: SendPacketRoutingConfig = DEFAULT_SEND_PACKET_ROUTING_CONFIG,
): SendPacketRoutingSummary {
  validateConfig(config);
  const now = parseTime(nowIso, 'now');
  if (now == null) throw new Error('send-packet-routing: now required');
  if (!Array.isArray(cases)) throw new Error('send-packet-routing: cases must be array');

  const seenCaseIds = new Set<string>();
  const seenPackets = new Set<string>();
  const seenKeys = new Set<string>();
  const results: SendPacketRoutingCaseResult[] = [];

  for (const c of cases) {
    if (!c || typeof c !== 'object') throw new Error('send-packet-routing: bad case');
    if (!c.routingCaseId || !c.packetRef || !c.preparedBy || !c.requestedBy || !c.idempotencyKey) {
      throw new Error('send-packet-routing: case identity fields required');
    }
    if (seenCaseIds.has(c.routingCaseId)) throw new Error(`send-packet-routing: duplicate case ${c.routingCaseId}`);
    seenCaseIds.add(c.routingCaseId);
    if (seenPackets.has(c.packetRef)) throw new Error(`send-packet-routing: duplicate packet ${c.packetRef}`);
    seenPackets.add(c.packetRef);
    if (seenKeys.has(c.idempotencyKey)) throw new Error(`send-packet-routing: duplicate idempotency ${c.idempotencyKey}`);
    seenKeys.add(c.idempotencyKey);
    if (c.claimedSent || c.claimedDelivered) throw new Error('send-packet-routing: routing is not sent/delivered');
    if (!Number.isInteger(c.doorCount) || c.doorCount <= 0) throw new Error(`send-packet-routing: bad doorCount ${c.doorCount}`);
    if (!Number.isInteger(c.routingDoorCount) || c.routingDoorCount <= 0) throw new Error('send-packet-routing: bad routingDoorCount');
    if (c.scope !== 'full' && c.scope !== 'partial') throw new Error(`send-packet-routing: unknown scope ${c.scope}`);
    if (!PRIORITIES.includes(c.priority)) throw new Error(`send-packet-routing: unknown priority ${c.priority}`);
    if (c.rerouteCause != null && !REROUTE_CAUSES.includes(c.rerouteCause)) {
      throw new Error(`send-packet-routing: unknown rerouteCause ${c.rerouteCause}`);
    }
    if (!Array.isArray(c.candidates)) throw new Error('send-packet-routing: candidates must be array');
    if (!Number.isInteger(c.declaredCandidateCount) || c.declaredCandidateCount < 0) {
      throw new Error('send-packet-routing: bad declaredCandidateCount');
    }

    const blockers: string[] = [];
    if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) blockers.push('bad-packet-digest');
    if (!c.currentDigest || !DIGEST_RE.test(c.currentDigest)) blockers.push('bad-current-digest');
    else if (c.packetDigest && c.currentDigest.toLowerCase() !== c.packetDigest.toLowerCase()) {
      blockers.push('digest-changed-reroute');
    }
    if (!c.goDecisionRef) blockers.push('missing-go-decision');
    if (c.declaredCandidateCount !== c.candidates.length) blockers.push('declared-candidate-mismatch');
    if (c.candidates.length === 0) blockers.push('no-candidates');
    if (config.estimatedReadBudget == null) blockers.push('read-budget-not-injected');

    // candidate eligibility, per route named
    const eligible: SendPacketRouteCandidate[] = [];
    const ineligibleRouteIds: string[] = [];
    const seenRouteIds = new Set<string>();
    for (const r of c.candidates) {
      if (!r || typeof r !== 'object' || !r.routeId) throw new Error('send-packet-routing: bad candidate');
      if (seenRouteIds.has(r.routeId)) blockers.push(`duplicate-route:${r.routeId}`);
      seenRouteIds.add(r.routeId);
      if (!HEALTHS.includes(r.health)) throw new Error(`send-packet-routing: unknown health ${r.health}`);
      if (!Array.isArray(r.nodes)) throw new Error(`send-packet-routing: nodes must be array ${r.routeId}`);
      if (!Number.isInteger(r.declaredHopCount) || r.declaredHopCount < 0) {
        throw new Error(`send-packet-routing: bad declaredHopCount ${r.routeId}`);
      }
      if (typeof r.estimatedLatencyMs !== 'number' || !Number.isFinite(r.estimatedLatencyMs) || r.estimatedLatencyMs < 0) {
        throw new Error(`send-packet-routing: bad estimatedLatencyMs ${r.routeId}`);
      }
      if (!Number.isInteger(r.estimatedReads) || r.estimatedReads < 0) {
        throw new Error(`send-packet-routing: bad estimatedReads ${r.routeId}`);
      }

      const reasons: string[] = [];
      if (r.declaredHopCount !== r.nodes.length) reasons.push('declared-hop-mismatch');
      if (r.nodes.length > config.maxHops) reasons.push('hop-cap-exceeded');
      const seenNodes = new Set<string>();
      for (const n of r.nodes) {
        if (!NODES.includes(n)) throw new Error(`send-packet-routing: unknown node ${n}`);
        if (seenNodes.has(n)) reasons.push(`route-loop:${n}`);
        seenNodes.add(n);
      }
      if (r.nodes[0] !== 'bus') reasons.push('route-not-from-bus');
      const membershipAt = r.nodes.indexOf('membership');
      const userAt = r.nodes.indexOf('user-channel');
      if (membershipAt < 0) reasons.push('missing-membership');
      if (userAt < 0) reasons.push('missing-user-channel');
      if (membershipAt >= 0 && userAt >= 0 && userAt < membershipAt) reasons.push('membership-bypass');
      if (r.nodes[r.nodes.length - 1] !== 'user-channel') reasons.push('route-not-to-user');
      if (membershipAt > 0 && r.nodes.slice(membershipAt + 1).includes('bus')) reasons.push('bus-after-membership');

      if (r.health === 'down') reasons.push('route-down');
      if (r.health === 'degraded' && !r.degradedApprovalRef) reasons.push('degraded-without-approval');
      const probeAt = parseTime(r.probeAt, `${r.routeId}.probeAt`);
      if (probeAt == null || !r.probeEvidenceRef) reasons.push('missing-probe');
      else {
        if (probeAt > now) reasons.push('future-probe');
        if (now - probeAt > config.probeMaxAgeHours * HOUR_MS) reasons.push('stale-probe');
      }
      if (!r.licenseRef) reasons.push('missing-license');
      if (config.estimatedReadBudget != null && r.estimatedReads > config.estimatedReadBudget) {
        reasons.push('read-budget-exceeded');
      }

      if (reasons.length > 0) {
        // 不合格候选只点名不入选,不因陪跑路线坏就挡选中路线;
        // 选中/备选不合格时由下方 selected/fallback 门恒挡。
        ineligibleRouteIds.push(r.routeId);
        for (const reason of reasons) {
          if (r.routeId === c.selectedRouteId || r.routeId === c.fallbackRouteId) {
            blockers.push(`${reason}:${r.routeId}`);
          }
        }
      } else {
        eligible.push(r);
      }
    }

    const sortedEligible = [...eligible].sort(
      (a, b) =>
        a.estimatedLatencyMs - b.estimatedLatencyMs ||
        a.estimatedReads - b.estimatedReads ||
        a.routeId.localeCompare(b.routeId),
    );
    const eligibleRouteIds = sortedEligible.map((r) => r.routeId);
    const bestRouteId = eligibleRouteIds[0] ?? null;
    if (eligible.length === 0 && c.candidates.length > 0) blockers.push('no-eligible-route');

    // selection exactly one, best unless commander override
    if (!c.selectedRouteId) blockers.push('no-route-selected');
    else if (!seenRouteIds.has(c.selectedRouteId)) blockers.push('selected-route-unknown');
    else if (!eligibleRouteIds.includes(c.selectedRouteId)) blockers.push('selected-route-ineligible');
    else if (bestRouteId != null && c.selectedRouteId !== bestRouteId) {
      if (c.overrideBy !== 'commander' || !c.overrideReason || !c.overrideEvidenceRef) {
        blockers.push('not-best-route-without-commander-override');
      }
    }
    const selectedAt = parseTime(c.selectedAt, 'selectedAt');
    if (!c.selectedBy || selectedAt == null || !c.selectionEvidenceRef) blockers.push('missing-selection-record');
    else {
      if (c.selectedBy === c.preparedBy) blockers.push('self-routing');
      if (selectedAt > now) blockers.push('future-selection');
    }

    // fallback for high/critical
    if (c.priority === 'high' || c.priority === 'critical') {
      if (!c.fallbackRouteId) blockers.push('missing-fallback-route');
      else if (c.fallbackRouteId === c.selectedRouteId) blockers.push('fallback-same-as-selected');
      else if (!eligibleRouteIds.includes(c.fallbackRouteId)) blockers.push('fallback-route-ineligible');
    } else if (c.fallbackRouteId != null && !eligibleRouteIds.includes(c.fallbackRouteId)) {
      blockers.push('fallback-route-ineligible');
    }

    // scope
    let remainingDoorCount = 0;
    if (c.routingDoorCount > c.doorCount) blockers.push('routing-exceeds-packet');
    if (c.scope === 'full' && c.routingDoorCount !== c.doorCount) blockers.push('full-scope-mismatch');
    if (c.scope === 'partial') {
      remainingDoorCount = Math.max(0, c.doorCount - c.routingDoorCount);
      if (remainingDoorCount === 0) blockers.push('partial-scope-mismatch');
      else blockers.push('partial-routing');
    }

    // reroute bounded
    const rerouteCount = c.rerouteCount ?? 0;
    if (!Number.isInteger(rerouteCount) || rerouteCount < 0) {
      throw new Error(`send-packet-routing: bad rerouteCount ${c.rerouteCount}`);
    }
    if (rerouteCount > config.maxReroutes) blockers.push('reroute-cap-exceeded');
    if (rerouteCount > 0) {
      if (!c.previousRouteRef) blockers.push('missing-previous-route');
      if (!c.rerouteCause) blockers.push('missing-reroute-cause');
    }

    // route expiry
    const routeExpiresAtMs = parseTime(c.routeExpiresAt, 'routeExpiresAt');
    let routeExpired = false;
    if (routeExpiresAtMs == null) blockers.push('missing-route-expiry');
    else if (now > routeExpiresAtMs) {
      routeExpired = true;
      blockers.push('route-expired');
    }
    const dueSoon =
      routeExpiresAtMs != null && now <= routeExpiresAtMs && routeExpiresAtMs - now <= config.dueSoonHours * HOUR_MS;

    const effectiveAt = parseTime(c.effectiveAt, 'effectiveAt');
    if (c.openObjectionRef) blockers.push('open-objection');

    let verdict: SendPacketRoutingVerdict;
    if (c.supersededOrRecalled) {
      verdict = 'moot';
      blockers.push('superseded-or-recalled');
    } else if (routeExpired) verdict = 'expired';
    else if (effectiveAt != null && now < effectiveAt) {
      verdict = 'awaiting-effective';
      blockers.push('awaiting-effective');
    } else if (c.scope === 'partial' && remainingDoorCount > 0 && blockers.every((b) => b === 'partial-routing')) {
      verdict = 'partial';
    } else if (blockers.length > 0) verdict = 'invalid';
    else verdict = 'routing-ready';

    results.push({
      routingCaseId: c.routingCaseId,
      packetRef: c.packetRef,
      verdict,
      blockers,
      eligibleRouteIds,
      ineligibleRouteIds,
      bestRouteId,
      remainingDoorCount,
      routeExpiresAt: routeExpiresAtMs == null ? null : new Date(routeExpiresAtMs).toISOString(),
      dueSoon,
    });
  }

  const ready = results.filter((r) => r.verdict === 'routing-ready');
  const passed = config.enabled && results.length > 0 && ready.length === results.length;
  return {
    enabled: config.enabled,
    totalCases: results.length,
    readyCases: ready.length,
    routingClear: config.enabled ? ready.map((r) => r.routingCaseId) : [],
    results,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketRoutingClear(
  cases: SendPacketRoutingCase[],
  nowIso: string,
  config: SendPacketRoutingConfig = DEFAULT_SEND_PACKET_ROUTING_CONFIG,
): SendPacketRoutingSummary {
  const summary = summarizeSendPacketRouting(cases, nowIso, config);
  if (!summary.passed) throw new Error('send-packet-routing: not clear (default-off or blockers present)');
  return summary;
}
