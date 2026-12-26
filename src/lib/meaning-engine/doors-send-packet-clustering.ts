// 意义引擎释放包聚类口径 · 真接线新功能片 (liudi-new-s3w134-1225, 2026-12-25)
//
// 建在释放包分组/分面/过滤片之上:分组按已知键值元组切
// 组,本片管聚类本身——门按相似度成哪几簇、每门进哪簇
// 还是噪声、簇内够不够紧、簇间分不分得开,聚完不等于已
// 真发出:
// - 聚类绑死包:每案须 clusteringCaseId+packetRef+packetDigest
//   (64 位)+currentDigest 全等+doorCount+备包人+申请人+上游
//   go 引用+分组引用;摘要变恒挡须重聚,无分组引用恒挡不许
//   凭空聚类。声称已发出/已送达直接抛。
// - 方法与阈值有账:方法只认 centroid/medoid/density 三类,
//   距离只认 cosine/euclidean/jaccard 三类,unknown 逐件点名;
//   相似度阈值未注入恒挡不垫判定,阈值须 (0,1];density 法
//   minPoints 未注入恒挡。特征名冒充权限(permission/route/
//   membership/sensitivity/audience)恒挡——聚类不放行,权限
//   走会员系统接总线接口;credential/raw-secret/raw-user-data
//   特征恒挡。特征词表未注入恒挡,未注册特征逐件点名。
// - 归属逐门对账:门全集未注入恒挡;每门恰一归属——入一簇
//   或明标噪声,漏门/全集外/重复门/归属不存在的簇逐件点名;
//   簇号唯一、空簇恒挡,簇数/已聚门数/噪声门数声明逐数对
//   版,期望簇数 k 注入时与实簇数对版。medoid 法中心门须
//   是本簇成员,centroid/density 须中心引用,中心缺失恒挡。
// - 相似度重算判定:入簇门相似度须在 [0,1] 且不低于阈值,
//   低于阈值硬塞判 weak-assignment;噪声门最近簇相似度达到
//   阈值判 noise-should-cluster,不许把够格的门藏进噪声;噪
//   声占比上限配置注入、未注入恒 null 不垫判定,超限恒挡。
// - 凝聚与分离有账:每簇凝聚=成员相似度均值,声明凝聚重算
//   对版容忍可配;凝聚下限/分离间隔(本簇相似度-最近异簇
//   相似度)下限配置注入、未注入恒 null 不垫判定,跌破逐簇
//   逐门点名。簇大小上下限、单门簇占比上限同理未注入不判
//   定。簇序写死成员数降序、同数簇号升序,乱序点名。空聚
//   类恒挡。
// - 来源分账:聚类人不得是备包人,须时刻+证据不得未来;
//   high/critical 核聚人独立。结果有效期必填,过期
//   clustering-expired 恒挡须重聚,临近 dueSoon。重聚有界:
//   须上一聚类引用+成因,次数封顶可配。partial 剩余如实报
//   整批恒不通过;幂等唯一、同包一笔未终态;生效未到
//   awaiting-effective,异议恒挡,取代/召回 moot,空批不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着判读照常、
//   clusteringClear 恒空、passed 恒 false、断言抛。聚类 ≠
//   已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本模型在册聚类案 0 个,真数未翻。
// 本片只判读释放包聚类案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketClusteringPriority = 'normal' | 'high' | 'critical';
export type SendPacketClusterMethod = 'centroid' | 'medoid' | 'density';
export type SendPacketClusterMetric = 'cosine' | 'euclidean' | 'jaccard';
export type SendPacketReclusterCause =
  | 'method-change'
  | 'threshold-change'
  | 'content-change'
  | 'commander-order';

export interface SendPacketClusteringConfig {
  enabled: boolean;
  maxEntries: number;
  maxClusters: number;
  maxFeatures: number;
  maxReclusters: number;
  dueSoonHours: number;
  cohesionTolerance: number;
}

export const DEFAULT_SEND_PACKET_CLUSTERING_CONFIG: SendPacketClusteringConfig = {
  enabled: false,
  maxEntries: 500,
  maxClusters: 64,
  maxFeatures: 16,
  maxReclusters: 3,
  dueSoonHours: 2,
  cohesionTolerance: 1e-9,
};

export const SEND_PACKET_CLUSTERING_SNAPSHOT = {
  snapshotAt: '2026-12-25T18:26:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  clusteringClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export const CLUSTER_METHODS: SendPacketClusterMethod[] = ['centroid', 'medoid', 'density'];
export const CLUSTER_METRICS: SendPacketClusterMetric[] = ['cosine', 'euclidean', 'jaccard'];

const FORBIDDEN_FEATURES = ['permission', 'route', 'membership', 'sensitivity', 'audience'];
const FORBIDDEN_VALUES = ['credential', 'raw-secret', 'raw-user-data'];
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DIGEST_RE = /^[0-9a-f]{64}$/;

export interface SendPacketCluster {
  clusterId: string;
  /** centroid/density 中心引用;medoid 法为中心门 doorRef。 */
  centerRef?: string | null;
  doorRefs: string[];
  declaredCount: number;
  /** 声明凝聚=成员相似度均值;未声明不判。 */
  declaredCohesion?: number | null;
}

export interface SendPacketClusteringEntry {
  doorRef: string;
  /** 入簇簇号;null 明标噪声。 */
  clusterId: string | null;
  /** 与所入簇中心相似度;噪声门为最近簇相似度。 */
  similarity: number;
  /** 与最近异簇中心相似度;未报分离间隔恒 null 不垫。 */
  nearestOtherSimilarity?: number | null;
}

export interface SendPacketClusteringCase {
  clusteringCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  doorCount: number;
  clusteringDoorCount: number;
  scope: 'full' | 'partial';
  preparedBy: string;
  requestedBy: string;
  goDecisionRef?: string | null;
  groupingRef?: string | null;
  priority: SendPacketClusteringPriority;
  method: string;
  metric: string;
  features: string[];
  /** 特征词表;未注入恒挡不垫判定。 */
  featureVocabulary?: string[] | null;
  /** 相似度阈值 (0,1];未注入恒挡不垫判定。 */
  similarityThreshold?: number | null;
  /** density 法最小簇成员数;未注入恒挡。 */
  minPoints?: number | null;
  clusters: SendPacketCluster[];
  entries: SendPacketClusteringEntry[];
  expectedDoorRefs?: string[] | null;
  /** 期望簇数 k;未注入恒 null 不垫判定。 */
  expectedClusterCount?: number | null;
  declaredClusterCount: number;
  declaredClusteredCount: number;
  declaredNoiseCount: number;
  /** 噪声占比/凝聚/分离/簇大小/单门簇门槛;未注入恒 null。 */
  maxNoiseShare?: number | null;
  minCohesion?: number | null;
  minSeparationMargin?: number | null;
  minClusterSize?: number | null;
  maxClusterSize?: number | null;
  maxSingletonShare?: number | null;
  clusteredBy?: string | null;
  clusteredAt?: string | null;
  clusteringEvidenceRef?: string | null;
  verifiedBy?: string | null;
  verifyEvidenceRef?: string | null;
  reclusterCount?: number;
  previousClusteringRef?: string | null;
  reclusterCause?: SendPacketReclusterCause | null;
  clusteringExpiresAt?: string | null;
  effectiveAt?: string | null;
  objectionOpen?: boolean;
  superseded?: boolean;
  recalled?: boolean;
  claimedSent?: boolean;
  claimedDelivered?: boolean;
  idempotencyKey: string;
}

export type SendPacketClusteringVerdict =
  | 'clustering-ready'
  | 'blocked'
  | 'awaiting-effective'
  | 'clustering-expired'
  | 'moot';

export interface SendPacketClusteringResult {
  clusteringCaseId: string;
  packetRef: string;
  verdict: SendPacketClusteringVerdict;
  blockers: string[];
  remainingDoorCount: number;
  dueSoon: boolean;
  clusterCount: number;
  clusteredCount: number;
  noiseCount: number;
  /** 噪声占比;空案恒 null。 */
  noiseShare: number | null;
  singletonClusterCount: number;
  singletonShare: number | null;
  /** 全簇凝聚均值;无入簇门恒 null。 */
  meanCohesion: number | null;
  /** 最小分离间隔;无异簇相似度恒 null 不垫。 */
  minSeparationMargin: number | null;
}

export interface SendPacketClusteringSummary {
  enabled: boolean;
  results: SendPacketClusteringResult[];
  clusteringClear: string[];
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

function validateConfig(c: SendPacketClusteringConfig): void {
  if (!Number.isInteger(c.maxEntries) || c.maxEntries < 1) throw new Error('maxEntries must be a positive integer');
  if (!Number.isInteger(c.maxClusters) || c.maxClusters < 1) throw new Error('maxClusters must be a positive integer');
  if (!Number.isInteger(c.maxFeatures) || c.maxFeatures < 1) throw new Error('maxFeatures must be a positive integer');
  if (!Number.isInteger(c.maxReclusters) || c.maxReclusters < 0) throw new Error('maxReclusters must be a non-negative integer');
  if (!(c.dueSoonHours >= 0)) throw new Error('dueSoonHours must be >= 0');
  if (!(c.cohesionTolerance >= 0)) throw new Error('cohesionTolerance must be >= 0');
}

function judgeCase(c: SendPacketClusteringCase, nowMs: number, config: SendPacketClusteringConfig): SendPacketClusteringResult {
  if (c.claimedSent || c.claimedDelivered) throw new Error(`clustering case ${c.clusteringCaseId} claims sent/delivered`);
  const blockers: string[] = [];
  const remainingDoorCount = Math.max(0, c.doorCount - c.clusteringDoorCount);

  if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) blockers.push('bad-packet-digest');
  if (!c.currentDigest || c.currentDigest !== c.packetDigest) blockers.push('digest-changed-recluster');
  if (!c.goDecisionRef) blockers.push('missing-go-decision');
  if (!c.groupingRef) blockers.push('missing-grouping-ref');
  if (c.scope === 'full' && c.clusteringDoorCount !== c.doorCount) blockers.push('full-scope-door-mismatch');
  if (c.scope === 'partial') blockers.push('partial-scope');
  if (c.entries.length === 0) blockers.push('empty-clustering');
  if (c.entries.length > config.maxEntries) blockers.push('too-many-entries');
  if (c.clusters.length === 0) blockers.push('empty-clusters');
  if (c.clusters.length > config.maxClusters) blockers.push('too-many-clusters');

  if (!CLUSTER_METHODS.includes(c.method as SendPacketClusterMethod)) blockers.push(`unknown-method:${c.method}`);
  if (!CLUSTER_METRICS.includes(c.metric as SendPacketClusterMetric)) blockers.push(`unknown-metric:${c.metric}`);
  const threshold = c.similarityThreshold ?? null;
  if (threshold === null) blockers.push('similarity-threshold-missing');
  else if (!(threshold > 0 && threshold <= 1)) blockers.push('bad-similarity-threshold');
  if (c.method === 'density') {
    if (c.minPoints == null) blockers.push('min-points-missing');
    else if (!Number.isInteger(c.minPoints) || c.minPoints < 1) blockers.push('bad-min-points');
  }

  if (c.features.length === 0) blockers.push('empty-features');
  if (c.features.length > config.maxFeatures) blockers.push('too-many-features');
  const vocab = c.featureVocabulary ?? null;
  if (vocab === null) blockers.push('feature-vocabulary-missing');
  const seenFeatures = new Set<string>();
  for (const f of c.features) {
    if (seenFeatures.has(f)) blockers.push(`duplicate-feature:${f}`);
    seenFeatures.add(f);
    if (FORBIDDEN_FEATURES.includes(f)) blockers.push(`feature-impersonates-permission:${f}`);
    else if (FORBIDDEN_VALUES.includes(f)) blockers.push(`forbidden-feature:${f}`);
    else if (!SLUG_RE.test(f)) blockers.push(`bad-feature:${f}`);
    else if (vocab !== null && !vocab.includes(f)) blockers.push(`unregistered-feature:${f}`);
  }

  const universe = c.expectedDoorRefs ? new Set(c.expectedDoorRefs) : null;
  if (universe === null) blockers.push('door-universe-missing');
  else if (universe.size !== c.doorCount) blockers.push('door-universe-count-mismatch');

  const clusterIds = new Set(c.clusters.map((cl) => cl.clusterId));
  const entryByDoor = new Map<string, SendPacketClusteringEntry>();
  let clusteredCount = 0;
  let noiseCount = 0;
  let minMargin: number | null = null;
  for (const e of c.entries) {
    if (entryByDoor.has(e.doorRef)) blockers.push(`duplicate-entry-door:${e.doorRef}`);
    entryByDoor.set(e.doorRef, e);
    if (universe !== null && !universe.has(e.doorRef)) blockers.push(`entry-outside-universe:${e.doorRef}`);
    if (!(e.similarity >= 0 && e.similarity <= 1)) blockers.push(`bad-similarity:${e.doorRef}`);
    if (e.nearestOtherSimilarity != null && !(e.nearestOtherSimilarity >= 0 && e.nearestOtherSimilarity <= 1)) {
      blockers.push(`bad-nearest-other-similarity:${e.doorRef}`);
    }
    if (e.clusterId === null) {
      noiseCount += 1;
      if (threshold !== null && e.similarity >= threshold) blockers.push(`noise-should-cluster:${e.doorRef}`);
    } else {
      clusteredCount += 1;
      if (!clusterIds.has(e.clusterId)) blockers.push(`unknown-cluster:${e.doorRef}:${e.clusterId}`);
      if (threshold !== null && e.similarity < threshold) blockers.push(`weak-assignment:${e.doorRef}:${e.clusterId}`);
      if (e.nearestOtherSimilarity != null) {
        const margin = e.similarity - e.nearestOtherSimilarity;
        minMargin = minMargin === null ? margin : Math.min(minMargin, margin);
        if (c.minSeparationMargin != null && margin < c.minSeparationMargin) {
          blockers.push(`separation-margin-too-small:${e.doorRef}`);
        }
      } else if (c.minSeparationMargin != null) {
        blockers.push(`separation-margin-missing:${e.doorRef}`);
      }
    }
  }
  if (universe !== null) {
    for (const ref of universe) if (!entryByDoor.has(ref)) blockers.push(`unclustered-entry-door:${ref}`);
  }

  const seenClusterIds = new Set<string>();
  const assignedDoorCluster = new Map<string, string>();
  let cohesionSum = 0;
  let cohesionDoors = 0;
  for (const cl of c.clusters) {
    if (seenClusterIds.has(cl.clusterId)) blockers.push(`duplicate-cluster-id:${cl.clusterId}`);
    seenClusterIds.add(cl.clusterId);
    if (!SLUG_RE.test(cl.clusterId)) blockers.push(`bad-cluster-id:${cl.clusterId}`);
    if (cl.doorRefs.length === 0) blockers.push(`empty-cluster:${cl.clusterId}`);
    if (cl.declaredCount !== cl.doorRefs.length) blockers.push(`declared-cluster-count-mismatch:${cl.clusterId}`);
    if (!cl.centerRef) blockers.push(`missing-cluster-center:${cl.clusterId}`);
    else if (c.method === 'medoid' && !cl.doorRefs.includes(cl.centerRef)) {
      blockers.push(`medoid-not-member:${cl.clusterId}:${cl.centerRef}`);
    }
    if (c.method === 'density' && c.minPoints != null && cl.doorRefs.length > 0 && cl.doorRefs.length < c.minPoints) {
      blockers.push(`cluster-below-min-points:${cl.clusterId}`);
    }
    if (c.minClusterSize != null && cl.doorRefs.length > 0 && cl.doorRefs.length < c.minClusterSize) {
      blockers.push(`cluster-too-small:${cl.clusterId}`);
    }
    if (c.maxClusterSize != null && cl.doorRefs.length > c.maxClusterSize) {
      blockers.push(`cluster-too-large:${cl.clusterId}`);
    }
    let simSum = 0;
    let simCount = 0;
    for (const door of cl.doorRefs) {
      const prev = assignedDoorCluster.get(door);
      if (prev !== undefined) blockers.push(`door-in-multiple-clusters:${door}:${prev}:${cl.clusterId}`);
      assignedDoorCluster.set(door, cl.clusterId);
      const e = entryByDoor.get(door);
      if (!e) blockers.push(`cluster-door-without-entry:${cl.clusterId}:${door}`);
      else if (e.clusterId !== cl.clusterId) blockers.push(`door-cluster-mismatch:${door}:${cl.clusterId}`);
      else { simSum += e.similarity; simCount += 1; }
    }
    const cohesion = simCount > 0 ? simSum / simCount : null;
    if (cohesion !== null) { cohesionSum += simSum; cohesionDoors += simCount; }
    if (cl.declaredCohesion != null && cohesion !== null
      && Math.abs(cohesion - cl.declaredCohesion) > config.cohesionTolerance) {
      blockers.push(`cohesion-mismatch:${cl.clusterId}`);
    }
    if (cohesion !== null && c.minCohesion != null && cohesion < c.minCohesion) {
      blockers.push(`cohesion-too-low:${cl.clusterId}`);
    }
  }
  for (const e of c.entries) {
    if (e.clusterId !== null && clusterIds.has(e.clusterId)
      && assignedDoorCluster.get(e.doorRef) !== e.clusterId) {
      blockers.push(`door-missing-from-cluster:${e.doorRef}:${e.clusterId}`);
    }
  }

  const expectedOrder = [...c.clusters]
    .sort((a, b) => b.doorRefs.length - a.doorRefs.length
      || (a.clusterId < b.clusterId ? -1 : 1))
    .map((cl) => cl.clusterId);
  if (c.clusters.some((cl, i) => cl.clusterId !== expectedOrder[i])) blockers.push('cluster-order-mismatch');

  if (c.declaredClusterCount !== c.clusters.length) blockers.push('declared-cluster-count-mismatch');
  if (c.expectedClusterCount != null && c.expectedClusterCount !== c.clusters.length) {
    blockers.push('expected-cluster-count-mismatch');
  }
  if (c.declaredClusteredCount !== clusteredCount) blockers.push('declared-clustered-count-mismatch');
  if (c.declaredNoiseCount !== noiseCount) blockers.push('declared-noise-count-mismatch');
  if (clusteredCount + noiseCount !== c.entries.length) blockers.push('clustered-noise-sum-mismatch');

  const noiseShare = c.entries.length > 0 ? noiseCount / c.entries.length : null;
  if (noiseShare !== null && c.maxNoiseShare != null && noiseShare > c.maxNoiseShare) {
    blockers.push('noise-share-excess');
  }
  const sizes = c.clusters.map((cl) => cl.doorRefs.length).filter((n) => n > 0);
  const singletonClusterCount = sizes.filter((n) => n === 1).length;
  const singletonShare = c.clusters.length > 0 ? singletonClusterCount / c.clusters.length : null;
  if (singletonShare !== null && c.maxSingletonShare != null && singletonShare > c.maxSingletonShare) {
    blockers.push('singleton-share-excess');
  }

  if (!c.clusteredBy) blockers.push('missing-clusterer');
  else if (c.clusteredBy === c.preparedBy) blockers.push('self-clustering');
  const clusteredAt = parseTime(c.clusteredAt);
  if (clusteredAt === null) blockers.push('missing-clustered-at');
  else if (clusteredAt > nowMs) blockers.push('clustered-in-future');
  if (!c.clusteringEvidenceRef) blockers.push('missing-clustering-evidence');
  if (c.priority === 'high' || c.priority === 'critical') {
    if (!c.verifiedBy || !c.verifyEvidenceRef) blockers.push('missing-clustering-verifier');
    else if (c.verifiedBy === c.preparedBy || c.verifiedBy === c.clusteredBy) blockers.push('verifier-not-independent');
  }

  const reclusters = c.reclusterCount ?? 0;
  if (!Number.isInteger(reclusters) || reclusters < 0) blockers.push('bad-recluster-count');
  else {
    if (reclusters > config.maxReclusters) blockers.push('recluster-cap-exceeded');
    if (reclusters > 0 && (!c.previousClusteringRef || !c.reclusterCause)) blockers.push('recluster-missing-previous-or-cause');
  }

  const expiresAt = parseTime(c.clusteringExpiresAt);
  let dueSoon = false; let expired = false;
  if (expiresAt === null) blockers.push('missing-clustering-expiry');
  else if (expiresAt <= nowMs) expired = true;
  else if (expiresAt - nowMs <= config.dueSoonHours * 3600_000) dueSoon = true;

  if (c.objectionOpen) blockers.push('objection-open');

  let verdict: SendPacketClusteringVerdict;
  if (c.superseded || c.recalled) verdict = 'moot';
  else if (expired) verdict = 'clustering-expired';
  else if (blockers.length > 0) verdict = 'blocked';
  else {
    const eff = parseTime(c.effectiveAt);
    verdict = eff !== null && eff > nowMs ? 'awaiting-effective' : 'clustering-ready';
  }
  if (expired && verdict === 'clustering-expired') blockers.push('clustering-expired');

  return {
    clusteringCaseId: c.clusteringCaseId,
    packetRef: c.packetRef,
    verdict,
    blockers,
    remainingDoorCount,
    dueSoon,
    clusterCount: c.clusters.length,
    clusteredCount,
    noiseCount,
    noiseShare,
    singletonClusterCount,
    singletonShare,
    meanCohesion: cohesionDoors > 0 ? cohesionSum / cohesionDoors : null,
    minSeparationMargin: minMargin,
  };
}

export function summarizeSendPacketClustering(
  cases: SendPacketClusteringCase[],
  now: string,
  config: SendPacketClusteringConfig = DEFAULT_SEND_PACKET_CLUSTERING_CONFIG,
): SendPacketClusteringSummary {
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
      if (activePackets.has(c.packetRef)) r.blockers.push('duplicate-active-clustering');
      activePackets.add(c.packetRef);
    }
    if (r.blockers.length > 0 && r.verdict === 'clustering-ready') r.verdict = 'blocked';
    return r;
  });
  const clusteringClear = config.enabled && cases.length > 0
    ? results.filter((r) => r.verdict === 'clustering-ready').map((r) => r.clusteringCaseId)
    : [];
  return {
    enabled: config.enabled,
    results,
    clusteringClear,
    passed: config.enabled && cases.length > 0 && results.every((r) => r.verdict === 'clustering-ready'),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketClusteringClear(
  cases: SendPacketClusteringCase[],
  now: string,
  config: SendPacketClusteringConfig = DEFAULT_SEND_PACKET_CLUSTERING_CONFIG,
): void {
  const s = summarizeSendPacketClustering(cases, now, config);
  if (!s.passed) throw new Error('send packet clustering not clear');
}
