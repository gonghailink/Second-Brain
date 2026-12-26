// 意义引擎释放包镜像口径 · 真接线新功能片 (liudi-new-s3w139-1225, 2026-12-25)
//
// 建在释放包分片/条带/打包片之上:分片管整包拆成可独立
// 核验的片,条带管定序序列轮转落道,打包管整包怎么装,
// 本片管镜像本身——整包全量复制到哪几面镜、每面是不是
// 与正本逐门逐摘要全等、哪面是主、滞后多少、分歧了谁修,
// 镜像完不等于已真发出:
// - 镜像绑死包:每案须 mirroringCaseId+packetRef+packetDigest
//   (64 位)+currentDigest 全等+doorCount+备包人+申请人+上游
//   go 引用+打包引用;摘要变恒挡须重镜像,无打包引用恒挡
//   不许凭空镜像。声称已发出/已送达直接抛。
// - 面数先行:mirrorCount 必须注入且 >=2——一面镜不是镜像
//   是单点,未注入/不足两面恒挡不垫判定;声明面数与实面
//   不符点名。主备唯一:恰一面 role=primary,其余 secondary,
//   无主/双主逐件点名,不许两面都自称正本。
// - 全量全等逐面重算:每面 doorRefs 须与全集逐门全等(漏
//   门/多门/面内重复逐件点名),contentDigest 须等于包摘要
//   ——镜像摘要相同是应当,不同即分歧 diverged-mirror 点名;
//   全集未注入恒挡。声明数/完整度(面员数/门数)重算对版
//   (容忍可配)。镜标签冒充权限恒挡——镜像不放行,权限走
//   会员系统接总线接口;credential/raw-secret/raw-user-data
//   标签恒挡。
// - 健康与法定数有账:健康面=全集全等+摘要全等+滞后在限内
//   (滞后上限未注入时滞后不参与健康判定,明标)。滞后:
//   每面 lagSeconds 与 syncedAt 二选一登记,两者都给须对版
//   (容忍可配),syncedAt 未来恒挡;maxLagSeconds 未注入恒
//   null 不垫判定,超限逐面点名 stale-mirror。法定数
//   quorumCount 注入才判:健康面数<法定数判 quorum-lost,
//   法定数>面数是坏配置点名,未注入 quorumMet 恒 null。
//   分歧面占比上限配置注入、未注入恒 null,超限点名。
// - 分歧修复有账:分歧面无 repairRef 判 unhandled-divergence
//   恒挡;有修复引用仍报 divergence-open 不冒充已修好,修复
//   次数封顶可配。重镜像移动有账:声明 repairedCount 与上
//   一镜像分歧面对照重算对版,未给对照恒 null 不垫。
// - 来源分账:镜像人不得是备包人,须时刻+证据不得未来;
//   high/critical 核镜人独立。结果有效期必填,过期
//   mirroring-expired 恒挡须重镜像,临近 dueSoon。重镜像有
//   界:须上一镜像引用+成因,次数封顶可配。partial 剩余如
//   实报整批恒不通过;幂等唯一、同包一笔未终态;生效未到
//   awaiting-effective,异议恒挡,取代/召回 moot,空批不
//   通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着判读照
//   常、mirroringClear 恒空、passed 恒 false、断言抛。
//   镜像 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本模型在册镜像案 0 个,真数未翻。
// 本片只判读释放包镜像案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketMirroringPriority = 'normal' | 'high' | 'critical';
export type SendPacketRemirrorCause =
  | 'mirror-count-change'
  | 'content-change'
  | 'divergence-repair'
  | 'commander-order';
export type SendPacketMirrorRole = 'primary' | 'secondary';

export interface SendPacketMirroringConfig {
  enabled: boolean;
  maxEntries: number;
  maxMirrors: number;
  maxRemirrors: number;
  maxRepairs: number;
  dueSoonHours: number;
  shareTolerance: number;
  lagToleranceSeconds: number;
}

export const DEFAULT_SEND_PACKET_MIRRORING_CONFIG: SendPacketMirroringConfig = {
  enabled: false,
  maxEntries: 500,
  maxMirrors: 32,
  maxRemirrors: 3,
  maxRepairs: 3,
  dueSoonHours: 2,
  shareTolerance: 1e-9,
  lagToleranceSeconds: 1,
};

export const SEND_PACKET_MIRRORING_SNAPSHOT = {
  snapshotAt: '2026-12-25T18:37:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  mirroringClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

const FORBIDDEN_LABELS = ['permission', 'route', 'membership', 'sensitivity', 'audience'];
const FORBIDDEN_VALUES = ['credential', 'raw-secret', 'raw-user-data'];
const DIGEST_RE = /^[0-9a-f]{64}$/;

export interface SendPacketMirror {
  mirrorId: string;
  /** 面号,从 0 起连续。 */
  index: number;
  role: SendPacketMirrorRole;
  doorRefs: string[];
  declaredCount: number;
  /** 声明完整度=面员数/门数;未声明不判。 */
  declaredCompleteness?: number | null;
  /** 内容摘要;须等于包摘要,不同即分歧。 */
  contentDigest?: string | null;
  /** 镜标签;冒充权限/凭证恒挡。 */
  mirrorLabel?: string | null;
  /** 滞后秒数;与 syncedAt 二选一,都给须对版。 */
  lagSeconds?: number | null;
  syncedAt?: string | null;
  /** 分歧修复引用;分歧面无此引用恒挡。 */
  repairRef?: string | null;
}

export interface SendPacketMirroringCase {
  mirroringCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  doorCount: number;
  mirroringDoorCount: number;
  scope: 'full' | 'partial';
  preparedBy: string;
  requestedBy: string;
  goDecisionRef?: string | null;
  packingRef?: string | null;
  priority: SendPacketMirroringPriority;
  /** 面数;未注入/<2 恒挡不垫判定。 */
  mirrorCount?: number | null;
  mirrors: SendPacketMirror[];
  expectedDoorRefs?: string[] | null;
  declaredMirroredCount: number;
  /** 滞后上限秒;未注入恒 null 不垫判定,滞后不参与健康。 */
  maxLagSeconds?: number | null;
  /** 法定健康面数;未注入 quorumMet 恒 null。 */
  quorumCount?: number | null;
  /** 分歧面占比上限;未注入恒 null 不垫判定。 */
  maxDivergedShare?: number | null;
  /** 重镜像对照:上一镜像分歧面 id 集;未给 repaired 恒 null。 */
  previousDivergedMirrorIds?: string[] | null;
  declaredRepairedCount?: number | null;
  repairCount?: number;
  mirroredBy?: string | null;
  mirroredAt?: string | null;
  mirroringEvidenceRef?: string | null;
  verifiedBy?: string | null;
  verifyEvidenceRef?: string | null;
  remirrorCount?: number;
  previousMirroringRef?: string | null;
  remirrorCause?: SendPacketRemirrorCause | null;
  mirroringExpiresAt?: string | null;
  effectiveAt?: string | null;
  objectionOpen?: boolean;
  superseded?: boolean;
  recalled?: boolean;
  claimedSent?: boolean;
  claimedDelivered?: boolean;
  idempotencyKey: string;
}

export type SendPacketMirroringVerdict =
  | 'mirroring-ready'
  | 'blocked'
  | 'awaiting-effective'
  | 'mirroring-expired'
  | 'moot';

export interface SendPacketMirroringResult {
  mirroringCaseId: string;
  packetRef: string;
  verdict: SendPacketMirroringVerdict;
  blockers: string[];
  remainingDoorCount: number;
  dueSoon: boolean;
  mirrorCount: number;
  primaryMirrorId: string | null;
  healthyMirrorCount: number;
  divergedMirrorCount: number;
  /** 分歧面占比(分母面数);无面恒 null。 */
  divergedShare: number | null;
  /** 法定数是否达成;未注入恒 null。 */
  quorumMet: boolean | null;
  /** 最大滞后秒;无滞后登记恒 null。 */
  maxLagSeconds: number | null;
  /** 已修复面数;未给对照恒 null。 */
  repairedCount: number | null;
}

export interface SendPacketMirroringSummary {
  enabled: boolean;
  results: SendPacketMirroringResult[];
  mirroringClear: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function parseTime(v: string | null | undefined): number | null {
  if (!v) return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}

function validateConfig(c: SendPacketMirroringConfig): void {
  if (!Number.isInteger(c.maxEntries) || c.maxEntries < 1) throw new Error('maxEntries must be a positive integer');
  if (!Number.isInteger(c.maxMirrors) || c.maxMirrors < 2) throw new Error('maxMirrors must be an integer >= 2');
  if (!Number.isInteger(c.maxRemirrors) || c.maxRemirrors < 0) throw new Error('maxRemirrors must be a non-negative integer');
  if (!Number.isInteger(c.maxRepairs) || c.maxRepairs < 0) throw new Error('maxRepairs must be a non-negative integer');
  if (!(c.dueSoonHours >= 0)) throw new Error('dueSoonHours must be >= 0');
  if (!(c.shareTolerance >= 0)) throw new Error('shareTolerance must be >= 0');
  if (!(c.lagToleranceSeconds >= 0)) throw new Error('lagToleranceSeconds must be >= 0');
}

function judgeCase(c: SendPacketMirroringCase, nowMs: number, config: SendPacketMirroringConfig): SendPacketMirroringResult {
  if (c.claimedSent || c.claimedDelivered) throw new Error(`mirroring case ${c.mirroringCaseId} claims sent/delivered`);
  const blockers: string[] = [];
  const remainingDoorCount = Math.max(0, c.doorCount - c.mirroringDoorCount);

  if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) blockers.push('bad-packet-digest');
  if (!c.currentDigest || c.currentDigest !== c.packetDigest) blockers.push('digest-changed-remirror');
  if (!c.goDecisionRef) blockers.push('missing-go-decision');
  if (!c.packingRef) blockers.push('missing-packing-ref');
  if (c.scope === 'full' && c.mirroringDoorCount !== c.doorCount) blockers.push('full-scope-door-mismatch');
  if (c.scope === 'partial') blockers.push('partial-scope');
  if (c.mirroringDoorCount > config.maxEntries) blockers.push('too-many-entries');
  if (c.declaredMirroredCount !== c.mirroringDoorCount) blockers.push('declared-mirrored-mismatch');

  const mirrorCountOk = Number.isInteger(c.mirrorCount) && (c.mirrorCount as number) >= 2;
  if (c.mirrorCount === undefined || c.mirrorCount === null) blockers.push('mirror-count-not-injected');
  else if (!mirrorCountOk) blockers.push('mirror-count-too-low');
  const mirrorCount = mirrorCountOk ? (c.mirrorCount as number) : 0;
  if (mirrorCount > config.maxMirrors) blockers.push('too-many-mirrors');
  if (mirrorCountOk && c.mirrors.length !== mirrorCount) blockers.push('mirror-count-mismatch');

  const expected = c.expectedDoorRefs ? new Set(c.expectedDoorRefs) : null;
  if (!expected) blockers.push('missing-expected-doors');
  else if (expected.size !== c.mirroringDoorCount) blockers.push('expected-door-count-mismatch');

  const lagLimit = c.maxLagSeconds !== undefined && c.maxLagSeconds !== null ? c.maxLagSeconds : null;
  if (lagLimit !== null && !(lagLimit >= 0)) blockers.push('bad-max-lag');

  // 面结构 + 全量全等 + 滞后 + 健康逐面重算
  const sorted = [...c.mirrors].sort((a, b) => a.index - b.index);
  const seenIds = new Set<string>();
  const primaries: string[] = [];
  const divergedIds: string[] = [];
  let healthyMirrorCount = 0;
  let maxLag: number | null = null;
  sorted.forEach((m, i) => {
    if (m.index !== i) blockers.push(`mirror-index-gap:${m.mirrorId}`);
    if (seenIds.has(m.mirrorId)) blockers.push(`duplicate-mirror:${m.mirrorId}`);
    seenIds.add(m.mirrorId);
    if (m.role === 'primary') primaries.push(m.mirrorId);
    else if (m.role !== 'secondary') blockers.push(`bad-mirror-role:${m.mirrorId}`);
    if (m.mirrorLabel && FORBIDDEN_LABELS.includes(m.mirrorLabel)) blockers.push(`forbidden-mirror-label:${m.mirrorId}`);
    if (m.mirrorLabel && FORBIDDEN_VALUES.includes(m.mirrorLabel)) blockers.push(`forbidden-mirror-value:${m.mirrorId}`);
    if (m.declaredCount !== m.doorRefs.length) blockers.push(`declared-count-mismatch:${m.mirrorId}`);
    if (m.declaredCompleteness !== undefined && m.declaredCompleteness !== null && c.mirroringDoorCount > 0) {
      const actual = m.doorRefs.length / c.mirroringDoorCount;
      if (Math.abs(m.declaredCompleteness - actual) > config.shareTolerance) {
        blockers.push(`declared-completeness-mismatch:${m.mirrorId}`);
      }
    }
    const refs = new Set(m.doorRefs);
    if (refs.size !== m.doorRefs.length) blockers.push(`duplicate-door-in-mirror:${m.mirrorId}`);
    let diverged = false;
    if (expected) {
      for (const ref of expected) if (!refs.has(ref)) { blockers.push(`mirror-missing-door:${m.mirrorId}:${ref}`); diverged = true; }
      for (const ref of refs) if (!expected.has(ref)) { blockers.push(`mirror-extra-door:${m.mirrorId}:${ref}`); diverged = true; }
    }
    if (!m.contentDigest || !DIGEST_RE.test(m.contentDigest)) { blockers.push(`bad-content-digest:${m.mirrorId}`); diverged = true; }
    else if (m.contentDigest !== c.packetDigest) { blockers.push(`diverged-mirror:${m.mirrorId}`); diverged = true; }

    // 滞后登记:lagSeconds/syncedAt 二选一,都给须对版
    let lag: number | null = null;
    const syncedAt = parseTime(m.syncedAt);
    if (m.syncedAt && syncedAt === null) blockers.push(`bad-synced-at:${m.mirrorId}`);
    if (syncedAt !== null && syncedAt > nowMs) blockers.push(`synced-at-future:${m.mirrorId}`);
    if (m.lagSeconds !== undefined && m.lagSeconds !== null) {
      if (!(m.lagSeconds >= 0)) blockers.push(`bad-lag:${m.mirrorId}`);
      else lag = m.lagSeconds;
    }
    if (syncedAt !== null && syncedAt <= nowMs) {
      const derivedLag = (nowMs - syncedAt) / 1000;
      if (lag !== null && Math.abs(lag - derivedLag) > config.lagToleranceSeconds) {
        blockers.push(`lag-mismatch:${m.mirrorId}`);
      }
      if (lag === null) lag = derivedLag;
    }
    if (lag !== null) maxLag = maxLag === null ? lag : Math.max(maxLag, lag);
    let stale = false;
    if (lagLimit !== null && lagLimit >= 0) {
      if (lag === null) { blockers.push(`lag-not-registered:${m.mirrorId}`); stale = true; }
      else if (lag > lagLimit) { blockers.push(`stale-mirror:${m.mirrorId}`); stale = true; }
    }

    if (diverged) {
      divergedIds.push(m.mirrorId);
      if (!m.repairRef) blockers.push(`unhandled-divergence:${m.mirrorId}`);
      else blockers.push(`divergence-open:${m.mirrorId}`);
    }
    if (!diverged && !stale) healthyMirrorCount++;
  });

  if (primaries.length === 0) blockers.push('missing-primary-mirror');
  if (primaries.length > 1) blockers.push(`multiple-primary-mirrors:${primaries.join(',')}`);

  const divergedShare = c.mirrors.length > 0 ? divergedIds.length / c.mirrors.length : null;
  if (c.maxDivergedShare !== undefined && c.maxDivergedShare !== null
    && divergedShare !== null && divergedShare > c.maxDivergedShare) {
    blockers.push('diverged-share-excess');
  }

  // 法定数
  let quorumMet: boolean | null = null;
  if (c.quorumCount !== undefined && c.quorumCount !== null) {
    if (!Number.isInteger(c.quorumCount) || c.quorumCount < 1) blockers.push('bad-quorum-count');
    else if (mirrorCountOk && c.quorumCount > mirrorCount) blockers.push('quorum-exceeds-mirrors');
    else {
      quorumMet = healthyMirrorCount >= c.quorumCount;
      if (!quorumMet) blockers.push('quorum-lost');
    }
  }

  // 修复次数与重镜像对照
  const repairs = c.repairCount ?? 0;
  if (!Number.isInteger(repairs) || repairs < 0) blockers.push('bad-repair-count');
  if (repairs > config.maxRepairs) blockers.push('repair-cap-exceeded');
  let repairedCount: number | null = null;
  if (c.previousDivergedMirrorIds) {
    const nowDiverged = new Set(divergedIds);
    repairedCount = c.previousDivergedMirrorIds.filter((id) => !nowDiverged.has(id)).length;
    if (c.declaredRepairedCount !== undefined && c.declaredRepairedCount !== null
      && c.declaredRepairedCount !== repairedCount) {
      blockers.push('declared-repaired-mismatch');
    }
  } else if (c.declaredRepairedCount !== undefined && c.declaredRepairedCount !== null) {
    blockers.push('declared-repaired-without-previous');
  }

  // 来源分账
  if (!c.mirroredBy) blockers.push('missing-mirrored-by');
  else if (c.mirroredBy === c.preparedBy) blockers.push('self-mirroring');
  const mirroredAt = parseTime(c.mirroredAt);
  if (mirroredAt === null) blockers.push('missing-mirrored-at');
  else if (mirroredAt > nowMs) blockers.push('mirrored-at-future');
  if (!c.mirroringEvidenceRef) blockers.push('missing-mirroring-evidence');
  if (c.priority === 'high' || c.priority === 'critical') {
    if (!c.verifiedBy || !c.verifyEvidenceRef) blockers.push('missing-independent-verify');
    else if (c.verifiedBy === c.mirroredBy || c.verifiedBy === c.preparedBy) blockers.push('verify-not-independent');
  }

  // 重镜像有界
  const remirrors = c.remirrorCount ?? 0;
  if (!Number.isInteger(remirrors) || remirrors < 0) blockers.push('bad-remirror-count');
  if (remirrors > config.maxRemirrors) blockers.push('remirror-cap-exceeded');
  if (remirrors > 0 && (!c.previousMirroringRef || !c.remirrorCause)) blockers.push('remirror-without-previous-or-cause');

  const expiresAt = parseTime(c.mirroringExpiresAt);
  let dueSoon = false; let expired = false;
  if (expiresAt === null) blockers.push('missing-mirroring-expiry');
  else if (expiresAt <= nowMs) expired = true;
  else if (expiresAt - nowMs <= config.dueSoonHours * 3600_000) dueSoon = true;

  if (c.objectionOpen) blockers.push('objection-open');

  let verdict: SendPacketMirroringVerdict;
  if (c.superseded || c.recalled) verdict = 'moot';
  else if (expired) verdict = 'mirroring-expired';
  else if (blockers.length > 0) verdict = 'blocked';
  else {
    const eff = parseTime(c.effectiveAt);
    verdict = eff !== null && eff > nowMs ? 'awaiting-effective' : 'mirroring-ready';
  }
  if (expired && verdict === 'mirroring-expired') blockers.push('mirroring-expired');

  return {
    mirroringCaseId: c.mirroringCaseId,
    packetRef: c.packetRef,
    verdict,
    blockers,
    remainingDoorCount,
    dueSoon,
    mirrorCount: c.mirrors.length,
    primaryMirrorId: primaries.length === 1 ? primaries[0] : null,
    healthyMirrorCount,
    divergedMirrorCount: divergedIds.length,
    divergedShare,
    quorumMet,
    maxLagSeconds: maxLag,
    repairedCount,
  };
}

export function summarizeSendPacketMirroring(
  cases: SendPacketMirroringCase[],
  now: string,
  config: SendPacketMirroringConfig = DEFAULT_SEND_PACKET_MIRRORING_CONFIG,
): SendPacketMirroringSummary {
  validateConfig(config);
  const nowMs = parseTime(now);
  if (nowMs === null) throw new Error('now must be a valid timestamp');
  const seenKeys = new Set<string>();
  const activePackets = new Set<string>();
  const results = cases.map((c) => {
    const r = judgeCase(c, nowMs, config);
    if (seenKeys.has(c.idempotencyKey)) r.blockers.push('duplicate-idempotency-key');
    seenKeys.add(c.idempotencyKey);
    if (r.verdict !== 'moot') {
      if (activePackets.has(c.packetRef)) r.blockers.push('duplicate-active-mirroring');
      activePackets.add(c.packetRef);
    }
    if (r.blockers.length > 0 && r.verdict === 'mirroring-ready') r.verdict = 'blocked';
    return r;
  });
  const mirroringClear = config.enabled && cases.length > 0
    ? results.filter((r) => r.verdict === 'mirroring-ready').map((r) => r.mirroringCaseId)
    : [];
  return {
    enabled: config.enabled,
    results,
    mirroringClear,
    passed: config.enabled && cases.length > 0 && results.every((r) => r.verdict === 'mirroring-ready'),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketMirroringClear(
  cases: SendPacketMirroringCase[],
  now: string,
  config: SendPacketMirroringConfig = DEFAULT_SEND_PACKET_MIRRORING_CONFIG,
): void {
  const s = summarizeSendPacketMirroring(cases, now, config);
  if (!s.passed) throw new Error('send packet mirroring not clear');
}
