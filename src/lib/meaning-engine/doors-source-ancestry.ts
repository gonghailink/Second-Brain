// 意义引擎源祖先口径 · 真接线新功能片 (liudi-new-s2w122-1225, 2026-12-25)
//
// 管"两个数据集/两扇门是不是同源亲戚、共同祖先是谁、隔几代":
// 与血缘/溯源片分工——血缘管单目标祖先图成不成立,溯源管单链
// 七阶段摘要衔接,本片管两目标的祖先关系本身:共同祖先、最近
// 共同祖先、代距、亲疏分类、祖先集重叠。沾亲不算同源:
// - 节点登记:nodeId/sourceId/parentNodeIds/createdAt/digest,
//   可带 observedDigest/originRef/schemaRef/licenseRef。
//   自父/重复 nodeId/重复父/目标不在图内/未来时刻直接抛。
// - 祖先距离:自两目标向上 BFS 取最短代距,祖先集不双计;
//   共同祖先逐件列,最近共同祖先按两边代距和最小取,同距并列
//   全列不挑一个好看的报。环上节点逐件点名,孤儿父引用不冒充根。
// - 亲疏分类写死:identical 同一节点/ancestor-of 一方是另一方
//   祖先/siblings 同父(分全同父>=2 与半同父=1)/kin 有共同
//   祖先的远亲/unrelated 无共同祖先。分类不抵消图缺陷。
// - 重叠如实报:共同祖先数/并集祖先数/重叠率(分母零恒 null
//   不垫)/共享根数/两边根数;最近共同祖先代距超上限逐件点名。
// - 覆盖分账:schemaRef/licenseRef 覆盖率如实报,低于门槛挡
//   related;摘要 64 位,实查不符判 compromised 优先一切;
//   无父节点须 originRef,缺失逐件点名;父晚于子逐件点名。
// - 时序:目标太旧判 stale——旧祖先关系不撑今天的结论;
//   节点太少判 insufficient-data。门槛全可配,坏配置抛。
// - 判定分开:篡改 compromised > 环 cyclic > 孤儿 orphaned >
//   节点不足 insufficient-data > 太旧 stale > 无共同祖先
//   unrelated > 缺件/覆盖/代距 incomplete > 全过 related。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常但
//   fetchAllowed 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读祖先关系不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进祖先账。

export type SourceAncestryRelation =
  | 'identical'
  | 'ancestor-of'
  | 'siblings'
  | 'kin'
  | 'unrelated';

export interface SourceAncestryNode {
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

export interface SourceAncestryInput {
  targetAId: string;
  targetBId: string;
  nodes: SourceAncestryNode[];
  remediationPlanRef?: string | null;
  now: string;
}

export interface SourceAncestryConfig {
  minNodes?: number;
  maxGenerationsToCommon?: number;
  minSchemaCoverage?: number;
  minLicenseCoverage?: number;
  maxTargetAgeMs?: number;
}

export type SourceAncestryVerdict =
  | 'related'
  | 'unrelated'
  | 'incomplete'
  | 'cyclic'
  | 'orphaned'
  | 'stale'
  | 'compromised'
  | 'insufficient-data';

export interface SourceAncestrySummary {
  enabled: boolean;
  targetAId: string;
  targetBId: string;
  verdict: SourceAncestryVerdict;
  relation: SourceAncestryRelation;
  fetchAllowed: boolean;
  nodeCount: number;
  ancestorCountA: number;
  ancestorCountB: number;
  commonAncestorIds: string[];
  commonAncestorCount: number;
  unionAncestorCount: number;
  ancestorOverlap: number | null;
  nearestCommonAncestorIds: string[];
  generationsFromA: number | null;
  generationsFromB: number | null;
  totalGenerations: number | null;
  sharedParentCount: number;
  rootCountA: number;
  rootCountB: number;
  sharedRootIds: string[];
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

export interface SourceAncestryBatchSummary {
  enabled: boolean;
  total: number;
  relatedKeys: string[];
  unrelatedKeys: string[];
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

export const SOURCE_ANCESTRY_SNAPSHOT = {
  defaultEnabled: false,
  verdicts: [
    'related',
    'unrelated',
    'incomplete',
    'cyclic',
    'orphaned',
    'stale',
    'compromised',
    'insufficient-data',
  ],
  relations: ['identical', 'ancestor-of', 'siblings', 'kin', 'unrelated'],
  nearestCommonByGenerationSum: true,
  tiesAllListed: true,
  orphanNotCountedAsRoot: true,
  tamperedOverridesAll: true,
  defaultMinNodes: 3,
  defaultMaxGenerationsToCommon: 16,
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
    throw new Error(`source-ancestry: invalid ${name} ${value}`);
  }
  return value;
}
function unitInterval(value: number, name: string): number {
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new Error(`source-ancestry: invalid ${name} ${value}`);
  }
  return value;
}
function nonEmpty(value: unknown, name: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`source-ancestry: ${name} is required`);
  }
  return value;
}
function parseTime(value: string, name: string): number {
  const ms = Date.parse(nonEmpty(value, name));
  if (!Number.isFinite(ms)) {
    throw new Error(`source-ancestry: invalid ${name} ${value}`);
  }
  return ms;
}
const normDigest = (v: unknown): string =>
  typeof v === 'string' ? v.trim().toLowerCase() : '';

export function evaluateSourceAncestry(
  input: SourceAncestryInput,
  config: SourceAncestryConfig = {},
  enabled = false,
): SourceAncestrySummary {
  const minNodes = positiveInt(
    config.minNodes ?? SOURCE_ANCESTRY_SNAPSHOT.defaultMinNodes,
    'minNodes',
  );
  const maxGenerations = positiveInt(
    config.maxGenerationsToCommon ??
      SOURCE_ANCESTRY_SNAPSHOT.defaultMaxGenerationsToCommon,
    'maxGenerationsToCommon',
  );
  const minSchema = unitInterval(
    config.minSchemaCoverage ??
      SOURCE_ANCESTRY_SNAPSHOT.defaultMinSchemaCoverage,
    'minSchemaCoverage',
  );
  const minLicense = unitInterval(
    config.minLicenseCoverage ??
      SOURCE_ANCESTRY_SNAPSHOT.defaultMinLicenseCoverage,
    'minLicenseCoverage',
  );
  const maxTargetAgeMs = positiveInt(
    config.maxTargetAgeMs ?? SOURCE_ANCESTRY_SNAPSHOT.defaultMaxTargetAgeMs,
    'maxTargetAgeMs',
  );

  const targetAId = nonEmpty(input.targetAId, 'targetAId');
  const targetBId = nonEmpty(input.targetBId, 'targetBId');
  const nowMs = parseTime(input.now, 'now');
  if (!Array.isArray(input.nodes)) {
    throw new Error('source-ancestry: nodes must be an array');
  }

  const blockers: string[] = [];
  if (!enabled) blockers.push('disabled-fail-closed');
  const addBlocker = (b: string) => {
    if (!blockers.includes(b)) blockers.push(b);
  };

  const byId = new Map<string, SourceAncestryNode>();
  const createdMs = new Map<string, number>();
  for (const node of input.nodes) {
    const nodeId = nonEmpty(node.nodeId, 'nodeId');
    if (byId.has(nodeId)) {
      throw new Error(`source-ancestry: duplicate nodeId ${nodeId}`);
    }
    nonEmpty(node.sourceId, 'sourceId');
    if (!Array.isArray(node.parentNodeIds)) {
      throw new Error(
        `source-ancestry: node ${nodeId} parentNodeIds must be array`,
      );
    }
    if (node.parentNodeIds.includes(nodeId)) {
      throw new Error(`source-ancestry: node ${nodeId} parent is itself`);
    }
    if (new Set(node.parentNodeIds).size !== node.parentNodeIds.length) {
      throw new Error(`source-ancestry: node ${nodeId} duplicate parent`);
    }
    const ms = parseTime(node.createdAt, 'createdAt');
    if (ms > nowMs) {
      throw new Error(`source-ancestry: node ${nodeId} created in the future`);
    }
    byId.set(nodeId, node);
    createdMs.set(nodeId, ms);
  }
  for (const target of [targetAId, targetBId]) {
    if (!byId.has(target)) {
      throw new Error(`source-ancestry: target node ${target} not in graph`);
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

  // Cycle detection over the reachable subgraph of both targets.
  const cycleNodeIds: string[] = [];
  const visiting = new Set<string>();
  const done = new Set<string>();
  const dfs = (nodeId: string): void => {
    if (done.has(nodeId)) return;
    if (visiting.has(nodeId)) {
      if (!cycleNodeIds.includes(nodeId)) cycleNodeIds.push(nodeId);
      addBlocker('ancestry-cycle');
      return;
    }
    const node = byId.get(nodeId);
    if (!node) return;
    visiting.add(nodeId);
    for (const parentId of node.parentNodeIds) dfs(parentId);
    visiting.delete(nodeId);
    done.add(nodeId);
  };
  dfs(targetAId);
  dfs(targetBId);

  // Shortest generation distance from a target up to each ancestor.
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
  const distA = distancesFrom(targetAId);
  const distB = distancesFrom(targetBId);
  const ancestorsA = new Set(distA.keys());
  const ancestorsB = new Set(distB.keys());

  // A target counts as common ground when it is the other's ancestor
  // (or itself), so ancestor-of pairs report the elder as nearest common.
  const common = new Set<string>(
    [...ancestorsA].filter((id) => ancestorsB.has(id)),
  );
  if (targetAId === targetBId) common.add(targetAId);
  if (ancestorsB.has(targetAId)) common.add(targetAId);
  if (ancestorsA.has(targetBId)) common.add(targetBId);

  const distOf = (dist: Map<string, number>, selfId: string, id: string) =>
    id === selfId ? 0 : dist.get(id)!;

  let nearestCommonAncestorIds: string[] = [];
  let generationsFromA: number | null = null;
  let generationsFromB: number | null = null;
  let totalGenerations: number | null = null;
  if (common.size > 0) {
    let best = Number.POSITIVE_INFINITY;
    for (const id of common) {
      const total =
        distOf(distA, targetAId, id) + distOf(distB, targetBId, id);
      if (total < best) best = total;
    }
    nearestCommonAncestorIds = [...common]
      .filter(
        (id) =>
          distOf(distA, targetAId, id) + distOf(distB, targetBId, id) ===
          best,
      )
      .sort();
    const first = nearestCommonAncestorIds[0];
    generationsFromA = distOf(distA, targetAId, first);
    generationsFromB = distOf(distB, targetBId, first);
    totalGenerations = best;
    if (best > maxGenerations) {
      addBlocker('generations-to-common-exceeds-limit');
    }
  } else {
    addBlocker('no-common-ancestor');
  }

  const parentsA = new Set(byId.get(targetAId)!.parentNodeIds);
  const parentsB = new Set(byId.get(targetBId)!.parentNodeIds);
  const sharedParentCount = [...parentsA].filter((id) =>
    parentsB.has(id),
  ).length;

  let relation: SourceAncestryRelation;
  if (targetAId === targetBId) relation = 'identical';
  else if (ancestorsB.has(targetAId) || ancestorsA.has(targetBId)) {
    relation = 'ancestor-of';
  } else if (sharedParentCount > 0) relation = 'siblings';
  else if (common.size > 0) relation = 'kin';
  else relation = 'unrelated';

  const rootsOf = (targetId: string, ancestors: Set<string>) =>
    [targetId, ...ancestors].filter(
      (id) => byId.get(id)!.parentNodeIds.length === 0,
    );
  const rootsA = rootsOf(targetAId, ancestorsA);
  const rootsB = rootsOf(targetBId, ancestorsB);
  const sharedRootIds = rootsA.filter((id) => rootsB.includes(id)).sort();

  const union = new Set([...ancestorsA, ...ancestorsB]);
  const ancestorOverlap =
    union.size > 0
      ? [...ancestorsA].filter((id) => ancestorsB.has(id)).length / union.size
      : null;

  const nodeCount = input.nodes.length;
  const schemaCoverage = nodeCount > 0 ? schemaCount / nodeCount : 0;
  const licenseCoverage = nodeCount > 0 ? licenseCount / nodeCount : 0;
  if (schemaCoverage < minSchema) addBlocker('schema-coverage-below-threshold');
  if (licenseCoverage < minLicense) {
    addBlocker('license-coverage-below-threshold');
  }
  if (nodeCount < minNodes) addBlocker('too-few-nodes');

  const stale =
    nowMs - createdMs.get(targetAId)! > maxTargetAgeMs ||
    nowMs - createdMs.get(targetBId)! > maxTargetAgeMs;
  if (stale) addBlocker('stale-ancestry-target');

  let verdict: SourceAncestryVerdict;
  if (tamperedCount > 0) verdict = 'compromised';
  else if (cycleNodeIds.length > 0) verdict = 'cyclic';
  else if (orphanParentCount > 0) verdict = 'orphaned';
  else if (nodeCount < minNodes) verdict = 'insufficient-data';
  else if (stale) verdict = 'stale';
  else if (common.size === 0) verdict = 'unrelated';
  else if (
    missingOriginCount > 0 ||
    badDigestCount > 0 ||
    parentAfterChildCount > 0 ||
    (totalGenerations !== null && totalGenerations > maxGenerations) ||
    schemaCoverage < minSchema ||
    licenseCoverage < minLicense
  ) {
    verdict = 'incomplete';
  } else {
    verdict = 'related';
  }

  const requiresCommanderReview =
    verdict === 'compromised' || verdict === 'cyclic' || verdict === 'orphaned';
  if (requiresCommanderReview && !input.remediationPlanRef) {
    addBlocker('missing-remediation-plan');
  }

  const passed =
    enabled &&
    verdict === 'related' &&
    blockers.filter((b) => b !== 'disabled-fail-closed').length === 0;
  return {
    enabled,
    targetAId,
    targetBId,
    verdict,
    relation,
    fetchAllowed: passed,
    nodeCount,
    ancestorCountA: ancestorsA.size,
    ancestorCountB: ancestorsB.size,
    commonAncestorIds: [...common].sort(),
    commonAncestorCount: common.size,
    unionAncestorCount: union.size,
    ancestorOverlap,
    nearestCommonAncestorIds,
    generationsFromA,
    generationsFromB,
    totalGenerations,
    sharedParentCount,
    rootCountA: rootsA.length,
    rootCountB: rootsB.length,
    sharedRootIds,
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

export function assertSourceAncestryRelated(
  summary: SourceAncestrySummary,
  enabled = false,
): void {
  if (!enabled || !summary.enabled) {
    throw new Error(
      'source-ancestry: disabled fail-closed, relatedness not asserted',
    );
  }
  if (!summary.passed) {
    throw new Error(
      `source-ancestry: ${summary.targetAId}/${summary.targetBId} not related (${summary.verdict}): ${summary.blockers.join(', ')}`,
    );
  }
}

export function summarizeSourceAncestries(
  summaries: SourceAncestrySummary[],
  enabled = false,
): SourceAncestryBatchSummary {
  const pick = (v: SourceAncestryVerdict) =>
    summaries
      .filter((s) => s.verdict === v)
      .map((s) => `${s.targetAId}/${s.targetBId}`);
  return {
    enabled,
    total: summaries.length,
    relatedKeys: pick('related'),
    unrelatedKeys: pick('unrelated'),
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
