// 意义引擎源亲缘口径 · 真接线新功能片 (liudi-new-s2w123-1225, 2026-12-25)
//
// 管"一组源彼此是不是亲戚、亲到什么程度、还能不能冒充互相
// 独立佐证":与祖先/血缘片分工——祖先管两目标共同祖先,血缘
// 管单目标祖先图,本片管一组目标的亲缘网本身:逐对亲缘、
// 亲缘簇、有效独立源数、宣称独立却沾亲的冒充。
// - 节点登记:nodeId/sourceId/parentNodeIds/createdAt/digest,
//   可带 observedDigest/originRef/schemaRef/licenseRef。
//   自父/重复 nodeId/重复父/目标不在图/未来时刻直接抛;
//   目标至少两个,重复目标抛。
// - 逐对亲缘:自两目标向上 BFS 最短代距,共同祖先逐件列,
//   最近共同祖先同距并列全列;亲缘系数按 Wright 路径
//   sum (1/2)^(代距A+代距B) 对全部共同祖先求和封顶 1,
//   同一节点系数 1。沾亲不算同源,系数不冒充同源判定。
// - 关系分类写死:identical/ancestor-of/siblings(同父>=1)/
//   kin(有共同祖先)/unrelated;逐对分账不抵消图缺陷。
// - 亲缘簇:沾亲目标并查集合并成簇,最大簇占比与有效独立
//   源数(=簇数)如实报;宣称独立对沾亲逐对点名
//   independence-violation,宣称独立对不在目标集抛。
// - 覆盖分账:schemaRef/licenseRef 覆盖低于门槛挡 clear;
//   摘要 64 位,实查不符 compromised 优先一切;无父须
//   originRef;父晚于子、环、孤儿父逐件点名不冒充根。
// - 时序:任一目标太旧 stale;节点太少 insufficient-data;
//   亲缘系数超上限(默认 0,沾亲即挡)判 kin-linked。
//   门槛全可配,坏配置抛。
// - 判定分开:compromised > cyclic > orphaned >
//   insufficient-data > stale > kin-linked > incomplete >
//   clear。clear 只表示这组源亲缘上可算独立,不等于内容
//   已核验。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读
//   照常但 fetchAllowed/passed 恒 false、断言恒抛。
// - 本片只判读亲缘不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进亲缘账。

export type SourceKinshipRelation =
  | 'identical'
  | 'ancestor-of'
  | 'siblings'
  | 'kin'
  | 'unrelated';

export interface SourceKinshipNode {
  nodeId: string;
  sourceId: string;
  parentNodeIds: string[];
  createdAt: string;
  digest: string;
  observedDigest?: string | null;
  originRef?: string | null;
  schemaRef?: string | null;
  licenseRef?: string | null;
}

export interface SourceKinshipInput {
  targetIds: string[];
  nodes: SourceKinshipNode[];
  declaredIndependentPairs?: Array<[string, string]>;
  remediationPlanRef?: string | null;
  now: string;
}

export interface SourceKinshipConfig {
  minNodes?: number;
  maxKinshipCoefficient?: number;
  minSchemaCoverage?: number;
  minLicenseCoverage?: number;
  maxTargetAgeMs?: number;
}

export type SourceKinshipVerdict =
  | 'clear'
  | 'kin-linked'
  | 'incomplete'
  | 'cyclic'
  | 'orphaned'
  | 'stale'
  | 'compromised'
  | 'insufficient-data';

export interface SourceKinshipPair {
  aId: string;
  bId: string;
  relation: SourceKinshipRelation;
  commonAncestorIds: string[];
  nearestCommonAncestorIds: string[];
  generationsFromA: number | null;
  generationsFromB: number | null;
  kinshipCoefficient: number;
  sharedParentCount: number;
  declaredIndependent: boolean;
  independenceViolation: boolean;
}

export interface SourceKinshipSummary {
  enabled: boolean;
  targetIds: string[];
  verdict: SourceKinshipVerdict;
  fetchAllowed: boolean;
  nodeCount: number;
  targetCount: number;
  pairCount: number;
  kinPairCount: number;
  unrelatedPairCount: number;
  pairs: SourceKinshipPair[];
  maxKinshipCoefficient: number;
  clusterCount: number;
  largestClusterSize: number;
  largestClusterShare: number;
  effectiveIndependentCount: number;
  independenceViolationCount: number;
  orphanParentCount: number;
  cycleNodeIds: string[];
  parentAfterChildCount: number;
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

export interface SourceKinshipBatchSummary {
  enabled: boolean;
  total: number;
  clearKeys: string[];
  kinLinkedKeys: string[];
  incompleteKeys: string[];
  cyclicKeys: string[];
  orphanedKeys: string[];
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

export const SOURCE_KINSHIP_SNAPSHOT = {
  defaultEnabled: false,
  verdicts: [
    'clear',
    'kin-linked',
    'incomplete',
    'cyclic',
    'orphaned',
    'stale',
    'compromised',
    'insufficient-data',
  ],
  relations: ['identical', 'ancestor-of', 'siblings', 'kin', 'unrelated'],
  coefficientByWrightPaths: true,
  tiesAllListed: true,
  orphanNotCountedAsRoot: true,
  tamperedOverridesAll: true,
  defaultMinNodes: 3,
  defaultMaxKinshipCoefficient: 0,
  defaultMinSchemaCoverage: 1,
  defaultMinLicenseCoverage: 1,
  defaultMaxTargetAgeMs: 30 * DAY_MS,
  commanderReportedDoors: [220, 221, 222],
  independentlyVerified: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

function positiveInt(value: number, name: string): number {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`source-kinship: invalid ${name} ${value}`);
  }
  return value;
}
function unitInterval(value: number, name: string): number {
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new Error(`source-kinship: invalid ${name} ${value}`);
  }
  return value;
}
function nonEmpty(value: unknown, name: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`source-kinship: ${name} is required`);
  }
  return value;
}
function parseTime(value: string, name: string): number {
  const ms = Date.parse(nonEmpty(value, name));
  if (!Number.isFinite(ms)) {
    throw new Error(`source-kinship: invalid ${name} ${value}`);
  }
  return ms;
}
const normDigest = (v: unknown): string =>
  typeof v === 'string' ? v.trim().toLowerCase() : '';
const pairKey = (a: string, b: string) => [a, b].sort().join('\u0000');

export function evaluateSourceKinship(
  input: SourceKinshipInput,
  config: SourceKinshipConfig = {},
  enabled = false,
): SourceKinshipSummary {
  const minNodes = positiveInt(
    config.minNodes ?? SOURCE_KINSHIP_SNAPSHOT.defaultMinNodes,
    'minNodes',
  );
  const maxCoefficient = unitInterval(
    config.maxKinshipCoefficient ??
      SOURCE_KINSHIP_SNAPSHOT.defaultMaxKinshipCoefficient,
    'maxKinshipCoefficient',
  );
  const minSchema = unitInterval(
    config.minSchemaCoverage ??
      SOURCE_KINSHIP_SNAPSHOT.defaultMinSchemaCoverage,
    'minSchemaCoverage',
  );
  const minLicense = unitInterval(
    config.minLicenseCoverage ??
      SOURCE_KINSHIP_SNAPSHOT.defaultMinLicenseCoverage,
    'minLicenseCoverage',
  );
  const maxTargetAgeMs = positiveInt(
    config.maxTargetAgeMs ?? SOURCE_KINSHIP_SNAPSHOT.defaultMaxTargetAgeMs,
    'maxTargetAgeMs',
  );

  if (!Array.isArray(input.targetIds) || input.targetIds.length < 2) {
    throw new Error('source-kinship: at least two targetIds required');
  }
  const targetIds = input.targetIds.map((id) => nonEmpty(id, 'targetId'));
  if (new Set(targetIds).size !== targetIds.length) {
    throw new Error('source-kinship: duplicate targetId');
  }
  const nowMs = parseTime(input.now, 'now');
  if (!Array.isArray(input.nodes)) {
    throw new Error('source-kinship: nodes must be an array');
  }
  const declaredIndependent = new Set<string>();
  for (const pair of input.declaredIndependentPairs ?? []) {
    if (!Array.isArray(pair) || pair.length !== 2) {
      throw new Error('source-kinship: declaredIndependentPairs must be pairs');
    }
    const [a, b] = pair;
    if (a === b || !targetIds.includes(a) || !targetIds.includes(b)) {
      throw new Error(
        `source-kinship: declared independent pair ${a}/${b} not in targets`,
      );
    }
    declaredIndependent.add(pairKey(a, b));
  }

  const blockers: string[] = [];
  if (!enabled) blockers.push('disabled-fail-closed');
  const addBlocker = (b: string) => {
    if (!blockers.includes(b)) blockers.push(b);
  };

  const byId = new Map<string, SourceKinshipNode>();
  const createdMs = new Map<string, number>();
  for (const node of input.nodes) {
    const nodeId = nonEmpty(node.nodeId, 'nodeId');
    if (byId.has(nodeId)) {
      throw new Error(`source-kinship: duplicate nodeId ${nodeId}`);
    }
    nonEmpty(node.sourceId, 'sourceId');
    if (!Array.isArray(node.parentNodeIds)) {
      throw new Error(
        `source-kinship: node ${nodeId} parentNodeIds must be array`,
      );
    }
    if (node.parentNodeIds.includes(nodeId)) {
      throw new Error(`source-kinship: node ${nodeId} parent is itself`);
    }
    if (new Set(node.parentNodeIds).size !== node.parentNodeIds.length) {
      throw new Error(`source-kinship: node ${nodeId} duplicate parent`);
    }
    const ms = parseTime(node.createdAt, 'createdAt');
    if (ms > nowMs) {
      throw new Error(`source-kinship: node ${nodeId} created in the future`);
    }
    byId.set(nodeId, node);
    createdMs.set(nodeId, ms);
  }
  for (const target of targetIds) {
    if (!byId.has(target)) {
      throw new Error(`source-kinship: target node ${target} not in graph`);
    }
  }

  let orphanParentCount = 0;
  let parentAfterChildCount = 0;
  let missingOriginCount = 0;
  let badDigestCount = 0;
  let tamperedCount = 0;
  let schemaCount = 0;
  let licenseCount = 0;
  for (const node of input.nodes) {
    if (node.parentNodeIds.length === 0 && !node.originRef) {
      missingOriginCount += 1;
      addBlocker('root-without-origin-reference');
    }
    if (node.schemaRef) schemaCount += 1;
    if (node.licenseRef) licenseCount += 1;
    const digest = normDigest(node.digest);
    if (!DIGEST_RE.test(digest)) {
      badDigestCount += 1;
      addBlocker('bad-digest-format');
    }
    if (
      typeof node.observedDigest === 'string' &&
      node.observedDigest.trim() !== '' &&
      normDigest(node.observedDigest) !== digest
    ) {
      tamperedCount += 1;
      addBlocker('tampered-digest-mismatch');
    }
    for (const parentId of node.parentNodeIds) {
      if (!byId.has(parentId)) {
        orphanParentCount += 1;
        addBlocker('orphan-parent-reference');
      } else if (createdMs.get(parentId)! > createdMs.get(node.nodeId)!) {
        parentAfterChildCount += 1;
        addBlocker('parent-created-after-child');
      }
    }
  }

  const cycleNodeIds: string[] = [];
  const visiting = new Set<string>();
  const done = new Set<string>();
  const dfs = (nodeId: string): void => {
    if (done.has(nodeId)) return;
    if (visiting.has(nodeId)) {
      if (!cycleNodeIds.includes(nodeId)) cycleNodeIds.push(nodeId);
      addBlocker('kinship-cycle');
      return;
    }
    const node = byId.get(nodeId);
    if (!node) return;
    visiting.add(nodeId);
    for (const parentId of node.parentNodeIds) dfs(parentId);
    visiting.delete(nodeId);
    done.add(nodeId);
  };
  for (const target of targetIds) dfs(target);

  const distancesFrom = (targetId: string): Map<string, number> => {
    const dist = new Map<string, number>();
    const queue: Array<[string, number]> = [[targetId, 0]];
    const seen = new Set<string>([targetId]);
    while (queue.length > 0) {
      const [nodeId, d] = queue.shift()!;
      const node = byId.get(nodeId);
      if (!node) continue;
      for (const parentId of node.parentNodeIds) {
        if (!byId.has(parentId) || seen.has(parentId)) continue;
        seen.add(parentId);
        dist.set(parentId, d + 1);
        queue.push([parentId, d + 1]);
      }
    }
    return dist;
  };
  const distByTarget = new Map(targetIds.map((id) => [id, distancesFrom(id)]));

  // Union-find over targets joined by any kin relation.
  const clusterParent = new Map(targetIds.map((id) => [id, id]));
  const find = (id: string): string => {
    let root = id;
    while (clusterParent.get(root)! !== root) root = clusterParent.get(root)!;
    return root;
  };
  const union = (a: string, b: string) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) clusterParent.set(ra, rb);
  };

  const pairs: SourceKinshipPair[] = [];
  let maxKinshipCoefficient = 0;
  let independenceViolationCount = 0;
  for (let i = 0; i < targetIds.length; i += 1) {
    for (let j = i + 1; j < targetIds.length; j += 1) {
      const aId = targetIds[i];
      const bId = targetIds[j];
      const distA = distByTarget.get(aId)!;
      const distB = distByTarget.get(bId)!;
      const common = new Set<string>(
        [...distA.keys()].filter((id) => distB.has(id)),
      );
      if (distB.has(aId)) common.add(aId);
      if (distA.has(bId)) common.add(bId);
      const distOf = (dist: Map<string, number>, self: string, id: string) =>
        id === self ? 0 : dist.get(id)!;

      let nearest: string[] = [];
      let generationsFromA: number | null = null;
      let generationsFromB: number | null = null;
      let coefficient = 0;
      if (common.size > 0) {
        let best = Number.POSITIVE_INFINITY;
        for (const id of common) {
          const da = distOf(distA, aId, id);
          const db = distOf(distB, bId, id);
          coefficient += 0.5 ** (da + db);
          if (da + db < best) best = da + db;
        }
        coefficient = Math.min(1, coefficient);
        nearest = [...common]
          .filter(
            (id) => distOf(distA, aId, id) + distOf(distB, bId, id) === best,
          )
          .sort();
        generationsFromA = distOf(distA, aId, nearest[0]);
        generationsFromB = distOf(distB, bId, nearest[0]);
      }
      const parentsA = new Set(byId.get(aId)!.parentNodeIds);
      const sharedParentCount = byId
        .get(bId)!
        .parentNodeIds.filter((id) => parentsA.has(id)).length;
      let relation: SourceKinshipRelation;
      if (distB.has(aId) || distA.has(bId)) relation = 'ancestor-of';
      else if (sharedParentCount > 0) relation = 'siblings';
      else if (common.size > 0) relation = 'kin';
      else relation = 'unrelated';

      const isDeclaredIndependent = declaredIndependent.has(pairKey(aId, bId));
      const violation = isDeclaredIndependent && common.size > 0;
      if (violation) {
        independenceViolationCount += 1;
        addBlocker('independence-violation');
      }
      if (common.size > 0) union(aId, bId);
      if (coefficient > maxCoefficient) {
        addBlocker('kinship-coefficient-exceeds-limit');
      }
      maxKinshipCoefficient = Math.max(maxKinshipCoefficient, coefficient);
      pairs.push({
        aId,
        bId,
        relation,
        commonAncestorIds: [...common].sort(),
        nearestCommonAncestorIds: nearest,
        generationsFromA,
        generationsFromB,
        kinshipCoefficient: coefficient,
        sharedParentCount,
        declaredIndependent: isDeclaredIndependent,
        independenceViolation: violation,
      });
    }
  }

  const clusters = new Map<string, number>();
  for (const id of targetIds) {
    const root = find(id);
    clusters.set(root, (clusters.get(root) ?? 0) + 1);
  }
  const clusterCount = clusters.size;
  const largestClusterSize = Math.max(...clusters.values());

  const nodeCount = input.nodes.length;
  const schemaCoverage = nodeCount > 0 ? schemaCount / nodeCount : 0;
  const licenseCoverage = nodeCount > 0 ? licenseCount / nodeCount : 0;
  if (schemaCoverage < minSchema) addBlocker('schema-coverage-below-threshold');
  if (licenseCoverage < minLicense) {
    addBlocker('license-coverage-below-threshold');
  }
  if (nodeCount < minNodes) addBlocker('too-few-nodes');

  const stale = targetIds.some(
    (id) => nowMs - createdMs.get(id)! > maxTargetAgeMs,
  );
  if (stale) addBlocker('stale-kinship-target');

  const kinPairCount = pairs.filter(
    (p) => p.commonAncestorIds.length > 0,
  ).length;
  let verdict: SourceKinshipVerdict;
  if (tamperedCount > 0) verdict = 'compromised';
  else if (cycleNodeIds.length > 0) verdict = 'cyclic';
  else if (orphanParentCount > 0) verdict = 'orphaned';
  else if (nodeCount < minNodes) verdict = 'insufficient-data';
  else if (stale) verdict = 'stale';
  else if (
    maxKinshipCoefficient > maxCoefficient ||
    independenceViolationCount > 0
  ) {
    verdict = 'kin-linked';
  }
  else if (
    missingOriginCount > 0 ||
    badDigestCount > 0 ||
    parentAfterChildCount > 0 ||
    schemaCoverage < minSchema ||
    licenseCoverage < minLicense
  ) {
    verdict = 'incomplete';
  } else {
    verdict = 'clear';
  }

  const requiresCommanderReview =
    verdict === 'compromised' || verdict === 'cyclic' || verdict === 'orphaned';
  if (requiresCommanderReview && !input.remediationPlanRef) {
    addBlocker('missing-remediation-plan');
  }

  const passed =
    enabled &&
    verdict === 'clear' &&
    blockers.filter((b) => b !== 'disabled-fail-closed').length === 0;
  return {
    enabled,
    targetIds,
    verdict,
    fetchAllowed: passed,
    nodeCount,
    targetCount: targetIds.length,
    pairCount: pairs.length,
    kinPairCount,
    unrelatedPairCount: pairs.length - kinPairCount,
    pairs,
    maxKinshipCoefficient,
    clusterCount,
    largestClusterSize,
    largestClusterShare: largestClusterSize / targetIds.length,
    effectiveIndependentCount: clusterCount,
    independenceViolationCount,
    orphanParentCount,
    cycleNodeIds,
    parentAfterChildCount,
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

export function assertSourceKinshipClear(
  summary: SourceKinshipSummary,
  enabled = false,
): void {
  if (!enabled || !summary.enabled) {
    throw new Error('source-kinship: disabled fail-closed, kinship not asserted');
  }
  if (!summary.passed) {
    throw new Error(
      `source-kinship: ${summary.targetIds.join('/')} not clear (${summary.verdict}): ${summary.blockers.join(', ')}`,
    );
  }
}

export function summarizeSourceKinships(
  summaries: SourceKinshipSummary[],
  enabled = false,
): SourceKinshipBatchSummary {
  const pick = (v: SourceKinshipVerdict) =>
    summaries
      .filter((s) => s.verdict === v)
      .map((s) => s.targetIds.join('/'));
  return {
    enabled,
    total: summaries.length,
    clearKeys: pick('clear'),
    kinLinkedKeys: pick('kin-linked'),
    incompleteKeys: pick('incomplete'),
    cyclicKeys: pick('cyclic'),
    orphanedKeys: pick('orphaned'),
    staleKeys: pick('stale'),
    compromisedKeys: pick('compromised'),
    insufficientDataKeys: pick('insufficient-data'),
    passed:
      enabled && summaries.length > 0 && summaries.every((s) => s.passed),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
