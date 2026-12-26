// 意义引擎源聚类口径 · 真接线新功能片 (liudi-new-s2w127-1225, 2026-12-25)
//
// 管"一组源按特征相似度会聚成几簇、是否挤成一团冒充多源":
// 与亲缘/分支片分工——亲缘管祖先沾亲,分支管派生结构,本片
// 管特征相似聚类本身:逐对 Jaccard、并查集簇、单例噪声、
// 最大簇占比、簇内凝聚、宣称分离/同簇与实测对版。
// - 源登记:sourceId/features/createdAt/digest,可带
//   observedDigest/originRef/schemaRef/licenseRef。重复源/
//   重复特征/未来时刻直接抛;至少两个源。
// - 逐对相似:Jaccard=交集/并集,双空特征分母零恒 null
//   不垫 0/1;达到阈值(默认 0.5,可配)连边并查集合并。
//   相似不等于同源,聚类不冒充同源/独立判定。
// - 簇账:逐簇成员/大小/占比/共同特征/并集特征/凝聚度
//   (簇内逐对相似均值,单例恒 null);单例数与占比、最大
//   簇占比、有效簇数如实报,最大簇超上限判 over-concentrated。
// - 宣称对版:declaredSeparatePairs 实测同簇逐对点名
//   separation-violation;declaredTogetherPairs 实测异簇
//   逐对点名 together-violation;宣称对不在源集抛。
// - 覆盖分账:schemaRef/licenseRef 覆盖低于门槛、空特征
//   挡 balanced;摘要 64 位,实查不符 compromised 优先
//   一切;无 originRef 点名。任一源太旧 stale;源太少
//   insufficient-data。门槛全可配,坏配置抛。
// - 判定分开:compromised > insufficient-data > stale >
//   separation-violation > over-concentrated > incomplete >
//   balanced。balanced 只表示聚类未过集中,不等于内容已核验。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读
//   照常但 fetchAllowed/passed 恒 false、断言恒抛。
// - 本片只判读聚类不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进聚类账。

export interface SourceClusteringSource {
  sourceId: string;
  features: string[];
  createdAt: string;
  digest: string;
  observedDigest?: string | null;
  originRef?: string | null;
  schemaRef?: string | null;
  licenseRef?: string | null;
}

export interface SourceClusteringInput {
  sources: SourceClusteringSource[];
  declaredSeparatePairs?: Array<[string, string]>;
  declaredTogetherPairs?: Array<[string, string]>;
  remediationPlanRef?: string | null;
  now: string;
}

export interface SourceClusteringConfig {
  minSources?: number;
  similarityThreshold?: number;
  maxLargestClusterShare?: number;
  minSchemaCoverage?: number;
  minLicenseCoverage?: number;
  maxSourceAgeMs?: number;
}

export type SourceClusteringVerdict =
  | 'balanced'
  | 'over-concentrated'
  | 'separation-violation'
  | 'incomplete'
  | 'stale'
  | 'compromised'
  | 'insufficient-data';

export interface SourceClusteringPair {
  aId: string;
  bId: string;
  similarity: number | null;
  sharedFeatures: string[];
  linked: boolean;
  sameCluster: boolean;
  declaredSeparate: boolean;
  declaredTogether: boolean;
  separationViolation: boolean;
  togetherViolation: boolean;
}

export interface SourceClusteringCluster {
  clusterId: string;
  memberIds: string[];
  size: number;
  share: number;
  commonFeatures: string[];
  unionFeatures: string[];
  cohesion: number | null;
  singleton: boolean;
}

export interface SourceClusteringSummary {
  enabled: boolean;
  verdict: SourceClusteringVerdict;
  fetchAllowed: boolean;
  sourceCount: number;
  pairCount: number;
  linkedPairCount: number;
  unmeasurablePairCount: number;
  pairs: SourceClusteringPair[];
  clusters: SourceClusteringCluster[];
  clusterCount: number;
  singletonCount: number;
  singletonShare: number;
  largestClusterSize: number;
  largestClusterShare: number;
  separationViolationCount: number;
  togetherViolationCount: number;
  emptyFeatureCount: number;
  missingOriginCount: number;
  badDigestCount: number;
  tamperedCount: number;
  schemaCoverage: number;
  licenseCoverage: number;
  stale: boolean;
  requiresCommanderReview: boolean;
  blockers: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface SourceClusteringBatchSummary {
  enabled: boolean;
  total: number;
  balancedKeys: string[];
  overConcentratedKeys: string[];
  separationViolationKeys: string[];
  incompleteKeys: string[];
  staleKeys: string[];
  compromisedKeys: string[];
  insufficientDataKeys: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const DIGEST_RE = /^[0-9a-f]{64}$/i;

export const SOURCE_CLUSTERING_SNAPSHOT = {
  defaultEnabled: false,
  verdicts: [
    'balanced',
    'over-concentrated',
    'separation-violation',
    'incomplete',
    'stale',
    'compromised',
    'insufficient-data',
  ],
  similarityByJaccard: true,
  emptyFeaturesSimilarityNull: true,
  similarityNotSameOrigin: true,
  tamperedOverridesAll: true,
  defaultMinSources: 3,
  defaultSimilarityThreshold: 0.5,
  defaultMaxLargestClusterShare: 0.5,
  defaultMinSchemaCoverage: 1,
  defaultMinLicenseCoverage: 1,
  defaultMaxSourceAgeMs: 30 * DAY_MS,
  commanderReportedDoors: [220, 221, 222],
  independentlyVerified: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

function positiveInt(value: number, name: string): number {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`source-clustering: invalid ${name} ${value}`);
  }
  return value;
}
function unitInterval(value: number, name: string): number {
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new Error(`source-clustering: invalid ${name} ${value}`);
  }
  return value;
}
function nonEmpty(value: unknown, name: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`source-clustering: ${name} is required`);
  }
  return value;
}
function parseTime(value: string, name: string): number {
  const ms = Date.parse(nonEmpty(value, name));
  if (!Number.isFinite(ms)) {
    throw new Error(`source-clustering: invalid ${name} ${value}`);
  }
  return ms;
}
const normDigest = (v: unknown): string =>
  typeof v === 'string' ? v.trim().toLowerCase() : '';
const pairKey = (a: string, b: string) => [a, b].sort().join('\u0000');

export function evaluateSourceClustering(
  input: SourceClusteringInput,
  config: SourceClusteringConfig = {},
  enabled = false,
): SourceClusteringSummary {
  const minSources = positiveInt(
    config.minSources ?? SOURCE_CLUSTERING_SNAPSHOT.defaultMinSources,
    'minSources',
  );
  const threshold = unitInterval(
    config.similarityThreshold ??
      SOURCE_CLUSTERING_SNAPSHOT.defaultSimilarityThreshold,
    'similarityThreshold',
  );
  if (threshold === 0) {
    throw new Error('source-clustering: similarityThreshold must be > 0');
  }
  const maxLargestShare = unitInterval(
    config.maxLargestClusterShare ??
      SOURCE_CLUSTERING_SNAPSHOT.defaultMaxLargestClusterShare,
    'maxLargestClusterShare',
  );
  const minSchema = unitInterval(
    config.minSchemaCoverage ??
      SOURCE_CLUSTERING_SNAPSHOT.defaultMinSchemaCoverage,
    'minSchemaCoverage',
  );
  const minLicense = unitInterval(
    config.minLicenseCoverage ??
      SOURCE_CLUSTERING_SNAPSHOT.defaultMinLicenseCoverage,
    'minLicenseCoverage',
  );
  const maxSourceAgeMs = positiveInt(
    config.maxSourceAgeMs ?? SOURCE_CLUSTERING_SNAPSHOT.defaultMaxSourceAgeMs,
    'maxSourceAgeMs',
  );

  const nowMs = parseTime(input.now, 'now');
  if (!Array.isArray(input.sources) || input.sources.length < 2) {
    throw new Error('source-clustering: at least two sources required');
  }

  const blockers: string[] = [];
  if (!enabled) blockers.push('disabled-fail-closed');
  const addBlocker = (b: string) => {
    if (!blockers.includes(b)) blockers.push(b);
  };

  const byId = new Map<string, SourceClusteringSource>();
  const featureSets = new Map<string, Set<string>>();
  let emptyFeatureCount = 0;
  let missingOriginCount = 0;
  let badDigestCount = 0;
  let tamperedCount = 0;
  let schemaCount = 0;
  let licenseCount = 0;
  let stale = false;

  for (const source of input.sources) {
    const sourceId = nonEmpty(source.sourceId, 'sourceId');
    if (byId.has(sourceId)) {
      throw new Error(`source-clustering: duplicate sourceId ${sourceId}`);
    }
    if (!Array.isArray(source.features)) {
      throw new Error(`source-clustering: source ${sourceId} features must be array`);
    }
    const features = source.features.map((f) => nonEmpty(f, 'feature'));
    if (new Set(features).size !== features.length) {
      throw new Error(`source-clustering: source ${sourceId} duplicate feature`);
    }
    const createdMs = parseTime(source.createdAt, 'createdAt');
    if (createdMs > nowMs) {
      throw new Error(`source-clustering: source ${sourceId} created in the future`);
    }
    if (nowMs - createdMs > maxSourceAgeMs) stale = true;
    if (features.length === 0) {
      emptyFeatureCount += 1;
      addBlocker('empty-features');
    }
    if (!source.originRef) {
      missingOriginCount += 1;
      addBlocker('missing-origin-reference');
    }
    if (source.schemaRef) schemaCount += 1;
    if (source.licenseRef) licenseCount += 1;
    const digest = normDigest(source.digest);
    if (!DIGEST_RE.test(digest)) {
      badDigestCount += 1;
      addBlocker('bad-digest-format');
    }
    if (
      typeof source.observedDigest === 'string' &&
      source.observedDigest.trim() !== '' &&
      normDigest(source.observedDigest) !== digest
    ) {
      tamperedCount += 1;
      addBlocker('tampered-digest-mismatch');
    }
    byId.set(sourceId, source);
    featureSets.set(sourceId, new Set(features));
  }
  const sourceIds = [...byId.keys()];
  const sourceCount = sourceIds.length;
  const schemaCoverage = schemaCount / sourceCount;
  const licenseCoverage = licenseCount / sourceCount;
  if (schemaCoverage < minSchema) addBlocker('schema-coverage-below-threshold');
  if (licenseCoverage < minLicense) addBlocker('license-coverage-below-threshold');
  if (stale) addBlocker('source-too-old');
  if (sourceCount < minSources) addBlocker('insufficient-sources');

  const declared = (
    pairs: Array<[string, string]> | undefined,
    name: string,
  ): Set<string> => {
    const set = new Set<string>();
    for (const pair of pairs ?? []) {
      if (!Array.isArray(pair) || pair.length !== 2) {
        throw new Error(`source-clustering: ${name} must be pairs`);
      }
      const [a, b] = pair;
      if (a === b || !byId.has(a) || !byId.has(b)) {
        throw new Error(`source-clustering: ${name} pair ${a}/${b} not in sources`);
      }
      set.add(pairKey(a, b));
    }
    return set;
  };
  const declaredSeparate = declared(input.declaredSeparatePairs, 'declaredSeparatePairs');
  const declaredTogether = declared(input.declaredTogetherPairs, 'declaredTogetherPairs');
  for (const key of declaredSeparate) {
    if (declaredTogether.has(key)) {
      throw new Error('source-clustering: pair declared both separate and together');
    }
  }

  // Union-find over sources linked at/above the similarity threshold.
  const parent = new Map(sourceIds.map((id) => [id, id]));
  const find = (id: string): string => {
    let root = id;
    while (parent.get(root)! !== root) root = parent.get(root)!;
    return root;
  };
  const union = (a: string, b: string) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };

  interface RawPair {
    aId: string;
    bId: string;
    similarity: number | null;
    sharedFeatures: string[];
    linked: boolean;
  }
  const rawPairs: RawPair[] = [];
  for (let i = 0; i < sourceIds.length; i += 1) {
    for (let j = i + 1; j < sourceIds.length; j += 1) {
      const aId = sourceIds[i];
      const bId = sourceIds[j];
      const fa = featureSets.get(aId)!;
      const fb = featureSets.get(bId)!;
      const shared = [...fa].filter((f) => fb.has(f)).sort();
      const unionSize = new Set([...fa, ...fb]).size;
      const similarity = unionSize === 0 ? null : shared.length / unionSize;
      const linked = similarity !== null && similarity >= threshold;
      if (linked) union(aId, bId);
      rawPairs.push({ aId, bId, similarity, sharedFeatures: shared, linked });
    }
  }

  let separationViolationCount = 0;
  let togetherViolationCount = 0;
  const pairs: SourceClusteringPair[] = rawPairs.map((p) => {
    const sameCluster = find(p.aId) === find(p.bId);
    const key = pairKey(p.aId, p.bId);
    const sep = declaredSeparate.has(key);
    const tog = declaredTogether.has(key);
    const separationViolation = sep && sameCluster;
    const togetherViolation = tog && !sameCluster;
    if (separationViolation) {
      separationViolationCount += 1;
      addBlocker('declared-separate-but-same-cluster');
    }
    if (togetherViolation) {
      togetherViolationCount += 1;
      addBlocker('declared-together-but-different-cluster');
    }
    return {
      ...p,
      sameCluster,
      declaredSeparate: sep,
      declaredTogether: tog,
      separationViolation,
      togetherViolation,
    };
  });

  const membersByRoot = new Map<string, string[]>();
  for (const id of sourceIds) {
    const root = find(id);
    const list = membersByRoot.get(root) ?? [];
    list.push(id);
    membersByRoot.set(root, list);
  }
  const similarityOf = new Map(
    rawPairs.map((p) => [pairKey(p.aId, p.bId), p.similarity]),
  );
  const clusters: SourceClusteringCluster[] = [...membersByRoot.values()]
    .map((members) => {
      const memberIds = [...members].sort();
      let common: string[] | null = null;
      const unionFeatures = new Set<string>();
      for (const id of memberIds) {
        const feats = featureSets.get(id)!;
        for (const f of feats) unionFeatures.add(f);
        common =
          common === null
            ? [...feats]
            : common.filter((f) => feats.has(f));
      }
      let cohesion: number | null = null;
      if (memberIds.length > 1) {
        const sims: number[] = [];
        for (let i = 0; i < memberIds.length; i += 1) {
          for (let j = i + 1; j < memberIds.length; j += 1) {
            const sim = similarityOf.get(pairKey(memberIds[i], memberIds[j]));
            if (sim !== null && sim !== undefined) sims.push(sim);
          }
        }
        cohesion =
          sims.length === 0
            ? null
            : sims.reduce((a, b) => a + b, 0) / sims.length;
      }
      return {
        clusterId: memberIds[0],
        memberIds,
        size: memberIds.length,
        share: memberIds.length / sourceCount,
        commonFeatures: (common ?? []).sort(),
        unionFeatures: [...unionFeatures].sort(),
        cohesion,
        singleton: memberIds.length === 1,
      };
    })
    .sort((a, b) => b.size - a.size || a.clusterId.localeCompare(b.clusterId));

  const singletonCount = clusters.filter((c) => c.singleton).length;
  const largestClusterSize = clusters[0]?.size ?? 0;
  const largestClusterShare = largestClusterSize / sourceCount;
  const overConcentrated = largestClusterShare > maxLargestShare;
  if (overConcentrated) addBlocker('largest-cluster-share-over-limit');

  const incomplete =
    emptyFeatureCount > 0 ||
    missingOriginCount > 0 ||
    badDigestCount > 0 ||
    schemaCoverage < minSchema ||
    licenseCoverage < minLicense ||
    togetherViolationCount > 0;

  let verdict: SourceClusteringVerdict;
  if (tamperedCount > 0) verdict = 'compromised';
  else if (sourceCount < minSources) verdict = 'insufficient-data';
  else if (stale) verdict = 'stale';
  else if (separationViolationCount > 0) verdict = 'separation-violation';
  else if (overConcentrated) verdict = 'over-concentrated';
  else if (incomplete) verdict = 'incomplete';
  else verdict = 'balanced';

  const requiresCommanderReview =
    tamperedCount > 0 && !input.remediationPlanRef;
  if (requiresCommanderReview) addBlocker('tampered-without-remediation-plan');

  const passed = enabled && verdict === 'balanced';
  return {
    enabled,
    verdict,
    fetchAllowed: passed,
    sourceCount,
    pairCount: pairs.length,
    linkedPairCount: pairs.filter((p) => p.linked).length,
    unmeasurablePairCount: pairs.filter((p) => p.similarity === null).length,
    pairs,
    clusters,
    clusterCount: clusters.length,
    singletonCount,
    singletonShare: singletonCount / sourceCount,
    largestClusterSize,
    largestClusterShare,
    separationViolationCount,
    togetherViolationCount,
    emptyFeatureCount,
    missingOriginCount,
    badDigestCount,
    tamperedCount,
    schemaCoverage,
    licenseCoverage,
    stale,
    requiresCommanderReview,
    blockers,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceClusteringUsable(
  summary: SourceClusteringSummary,
): void {
  if (!summary.enabled) {
    throw new Error('source-clustering: disabled fail-closed');
  }
  if (summary.verdict !== 'balanced') {
    throw new Error(`source-clustering: verdict ${summary.verdict} not usable`);
  }
}

export function summarizeSourceClusteringBatch(
  entries: Array<{ key: string; summary: SourceClusteringSummary }>,
  enabled = false,
): SourceClusteringBatchSummary {
  const keys = (v: SourceClusteringVerdict) =>
    entries.filter((e) => e.summary.verdict === v).map((e) => e.key);
  return {
    enabled,
    total: entries.length,
    balancedKeys: keys('balanced'),
    overConcentratedKeys: keys('over-concentrated'),
    separationViolationKeys: keys('separation-violation'),
    incompleteKeys: keys('incomplete'),
    staleKeys: keys('stale'),
    compromisedKeys: keys('compromised'),
    insufficientDataKeys: keys('insufficient-data'),
    passed:
      enabled &&
      entries.length > 0 &&
      entries.every((e) => e.summary.passed),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
