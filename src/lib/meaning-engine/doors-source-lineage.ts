// 意义引擎源血缘口径 · 真接线新功能片 (liudi-new-s2w121-1225, 2026-12-25)
//
// 管"一个数据集/一扇门的数据祖宗是谁、从哪几路汇来、图成不成立":
// 与溯源/证据片分工——溯源管单链七阶段摘要衔接,证据管支撑件本身,
// 本片管血缘图(DAG)本身:祖先可达、根、环、孤儿、合并分叉、深度。
// 画了图不算数:父节点须在图内且生于子之前,环上节点没有祖宗,
// 孤儿父引用不冒充根,合并须多父齐备,派生须变换引用,
// 根须出处引用,模式/许可覆盖缺失逐件点名不垫。
// - 节点五类登记:root/derived/merged/split/published;类外抛。
//   root 须无父且带 originRef;derived/split/published 须恰一父,
//   merged 须至少两父;父数与种类不符逐件点名。
//   derived/merged/split 须 transformRef 说明怎么派生/合并/拆分。
// - 图完整性:自父抛、重复 nodeId 抛、父不在图内判 orphaned,
//   环判 cyclic(环上节点逐件点名),父晚于子出生逐件点名,
//   目标节点不在图内抛。祖先集只数可达节点,不双计。
// - 根与深度:根数/最长深度/祖先数/不同源数如实报;
//   requireSingleRoot 时多根逐件点名;深度超上限逐件点名。
// - 覆盖分账:每节点 schemaRef/licenseRef 覆盖率如实报,
//   低于门槛挡 complete;摘要 64 位,实查不符判 compromised 优先。
// - 时序:节点时刻不在未来(抛);目标太旧判 stale——
//   旧血缘不撑今天的结论。节点太少判 insufficient-data。
// - 判定分开:篡改 compromised > 环 cyclic > 孤儿 orphaned >
//   节点不足 insufficient-data > 太旧 stale > 缺件/覆盖/根数/
//   深度 incomplete > 全过 complete。门槛全可配,坏配置抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常但
//   fetchAllowed 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读血缘图不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进血缘账。

export type SourceLineageKind =
  | 'root'
  | 'derived'
  | 'merged'
  | 'split'
  | 'published';

export interface SourceLineageNode {
  nodeId: string;
  sourceId: string;
  kind: SourceLineageKind;
  parentNodeIds: string[];
  createdAt: string;
  digest: string;
  observedDigest?: string | null;
  originRef?: string | null;
  transformRef?: string | null;
  schemaRef?: string | null;
  licenseRef?: string | null;
}

export interface SourceLineageInput {
  targetNodeId: string;
  nodes: SourceLineageNode[];
  remediationPlanRef?: string | null;
  now: string;
}

export interface SourceLineageConfig {
  minNodes?: number;
  maxDepth?: number;
  requireSingleRoot?: boolean;
  minSchemaCoverage?: number;
  minLicenseCoverage?: number;
  maxTargetAgeMs?: number;
}

export type SourceLineageVerdict =
  | 'complete'
  | 'incomplete'
  | 'cyclic'
  | 'orphaned'
  | 'stale'
  | 'compromised'
  | 'insufficient-data';

export interface SourceLineageSummary {
  enabled: boolean;
  targetNodeId: string;
  verdict: SourceLineageVerdict;
  fetchAllowed: boolean;
  nodeCount: number;
  ancestorCount: number;
  rootCount: number;
  rootNodeIds: string[];
  maxDepthObserved: number;
  distinctSourceCount: number;
  mergeCount: number;
  splitCount: number;
  orphanParentCount: number;
  cycleNodeIds: string[];
  parentAfterChildCount: number;
  kindParentMismatchCount: number;
  missingOriginCount: number;
  missingTransformCount: number;
  badDigestCount: number;
  tamperedCount: number;
  schemaCoverage: number;
  licenseCoverage: number;
  targetAgeMs: number | null;
  stale: boolean;
  requiresCommanderReview: boolean;
  blockers: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface SourceLineageBatchSummary {
  enabled: boolean;
  total: number;
  completeKeys: string[];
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

export const SOURCE_LINEAGE_KINDS: readonly SourceLineageKind[] = [
  'root',
  'derived',
  'merged',
  'split',
  'published',
];

export const SOURCE_LINEAGE_SNAPSHOT = {
  defaultEnabled: false,
  verdicts: [
    'complete',
    'incomplete',
    'cyclic',
    'orphaned',
    'stale',
    'compromised',
    'insufficient-data',
  ],
  kinds: SOURCE_LINEAGE_KINDS,
  rootMustHaveOrigin: true,
  mergedNeedsTwoParents: true,
  derivedNeedsTransform: true,
  cycleHasNoAncestor: true,
  orphanNotCountedAsRoot: true,
  tamperedOverridesAll: true,
  defaultMinNodes: 3,
  defaultMaxDepth: 16,
  defaultRequireSingleRoot: false,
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
    throw new Error(`source-lineage: invalid ${name} ${value}`);
  }
  return value;
}
function unitInterval(value: number, name: string): number {
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new Error(`source-lineage: invalid ${name} ${value}`);
  }
  return value;
}
function nonEmpty(value: unknown, name: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`source-lineage: ${name} is required`);
  }
  return value;
}
function parseTime(value: string, name: string): number {
  const ms = Date.parse(nonEmpty(value, name));
  if (!Number.isFinite(ms)) {
    throw new Error(`source-lineage: invalid ${name} ${value}`);
  }
  return ms;
}
const normDigest = (v: unknown): string =>
  typeof v === 'string' ? v.trim().toLowerCase() : '';

export function evaluateSourceLineage(
  input: SourceLineageInput,
  config: SourceLineageConfig = {},
  enabled = false,
): SourceLineageSummary {
  const minNodes = positiveInt(
    config.minNodes ?? SOURCE_LINEAGE_SNAPSHOT.defaultMinNodes,
    'minNodes',
  );
  const maxDepth = positiveInt(
    config.maxDepth ?? SOURCE_LINEAGE_SNAPSHOT.defaultMaxDepth,
    'maxDepth',
  );
  const requireSingleRoot =
    config.requireSingleRoot ??
    SOURCE_LINEAGE_SNAPSHOT.defaultRequireSingleRoot;
  const minSchema = unitInterval(
    config.minSchemaCoverage ??
      SOURCE_LINEAGE_SNAPSHOT.defaultMinSchemaCoverage,
    'minSchemaCoverage',
  );
  const minLicense = unitInterval(
    config.minLicenseCoverage ??
      SOURCE_LINEAGE_SNAPSHOT.defaultMinLicenseCoverage,
    'minLicenseCoverage',
  );
  const maxTargetAgeMs = positiveInt(
    config.maxTargetAgeMs ?? SOURCE_LINEAGE_SNAPSHOT.defaultMaxTargetAgeMs,
    'maxTargetAgeMs',
  );

  const targetNodeId = nonEmpty(input.targetNodeId, 'targetNodeId');
  const nowMs = parseTime(input.now, 'now');
  if (!Array.isArray(input.nodes)) {
    throw new Error('source-lineage: nodes must be an array');
  }

  const blockers: string[] = [];
  if (!enabled) blockers.push('disabled-fail-closed');
  const addBlocker = (b: string) => {
    if (!blockers.includes(b)) blockers.push(b);
  };

  const byId = new Map<string, SourceLineageNode>();
  const createdMs = new Map<string, number>();
  for (const node of input.nodes) {
    const nodeId = nonEmpty(node.nodeId, 'nodeId');
    if (byId.has(nodeId)) {
      throw new Error(`source-lineage: duplicate nodeId ${nodeId}`);
    }
    nonEmpty(node.sourceId, 'sourceId');
    if (!SOURCE_LINEAGE_KINDS.includes(node.kind)) {
      throw new Error(
        `source-lineage: node ${nodeId} kind not registered: ${node.kind}`,
      );
    }
    if (!Array.isArray(node.parentNodeIds)) {
      throw new Error(`source-lineage: node ${nodeId} parentNodeIds must be array`);
    }
    if (node.parentNodeIds.includes(nodeId)) {
      throw new Error(`source-lineage: node ${nodeId} parent is itself`);
    }
    if (new Set(node.parentNodeIds).size !== node.parentNodeIds.length) {
      throw new Error(`source-lineage: node ${nodeId} duplicate parent`);
    }
    const ms = parseTime(node.createdAt, 'createdAt');
    if (ms > nowMs) {
      throw new Error(`source-lineage: node ${nodeId} created in the future`);
    }
    byId.set(nodeId, node);
    createdMs.set(nodeId, ms);
  }
  if (!byId.has(targetNodeId)) {
    throw new Error(`source-lineage: target node ${targetNodeId} not in graph`);
  }

  let orphanParentCount = 0;
  let parentAfterChildCount = 0;
  let kindParentMismatchCount = 0;
  let missingOriginCount = 0;
  let missingTransformCount = 0;
  let badDigestCount = 0;
  let tamperedCount = 0;
  let mergeCount = 0;
  let splitCount = 0;
  let schemaCount = 0;
  let licenseCount = 0;

  for (const node of input.nodes) {
    const parents = node.parentNodeIds;
    const expectedOk =
      node.kind === 'root'
        ? parents.length === 0
        : node.kind === 'merged'
          ? parents.length >= 2
          : parents.length === 1;
    if (!expectedOk) {
      kindParentMismatchCount += 1;
      addBlocker('kind-parent-count-mismatch');
    }
    if (node.kind === 'root' && !node.originRef) {
      missingOriginCount += 1;
      addBlocker('root-without-origin-reference');
    }
    if (
      (node.kind === 'derived' ||
        node.kind === 'merged' ||
        node.kind === 'split') &&
      !node.transformRef
    ) {
      missingTransformCount += 1;
      addBlocker('derived-without-transform-reference');
    }
    if (node.kind === 'merged') mergeCount += 1;
    if (node.kind === 'split') splitCount += 1;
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
    for (const parentId of parents) {
      const parent = byId.get(parentId);
      if (!parent) {
        orphanParentCount += 1;
        addBlocker('orphan-parent-reference');
      } else if (createdMs.get(parentId)! > createdMs.get(node.nodeId)!) {
        parentAfterChildCount += 1;
        addBlocker('parent-created-after-child');
      }
    }
  }

  // Ancestor traversal from target with cycle detection (DFS colors).
  const ancestors = new Set<string>();
  const cycleNodeIds: string[] = [];
  const depthMemo = new Map<string, number>();
  const visiting = new Set<string>();
  const visit = (nodeId: string): number => {
    if (depthMemo.has(nodeId)) return depthMemo.get(nodeId)!;
    if (visiting.has(nodeId)) {
      if (!cycleNodeIds.includes(nodeId)) cycleNodeIds.push(nodeId);
      addBlocker('lineage-cycle');
      return 0;
    }
    const node = byId.get(nodeId);
    if (!node) return 0;
    visiting.add(nodeId);
    let depth = 0;
    for (const parentId of node.parentNodeIds) {
      if (!byId.has(parentId)) continue;
      ancestors.add(parentId);
      depth = Math.max(depth, visit(parentId) + 1);
    }
    visiting.delete(nodeId);
    depthMemo.set(nodeId, depth);
    return depth;
  };
  const maxDepthObserved = visit(targetNodeId);
  if (maxDepthObserved > maxDepth) addBlocker('lineage-depth-exceeds-limit');

  const reachable = new Set<string>([targetNodeId, ...ancestors]);
  const rootNodeIds = [...reachable].filter(
    (id) => byId.get(id)!.kind === 'root',
  );
  if (rootNodeIds.length === 0 && cycleNodeIds.length === 0) {
    addBlocker('no-root-reachable');
  }
  if (requireSingleRoot && rootNodeIds.length > 1) {
    addBlocker('multiple-roots-not-allowed');
  }
  const distinctSourceCount = new Set(
    [...reachable].map((id) => byId.get(id)!.sourceId),
  ).size;

  const nodeCount = input.nodes.length;
  const schemaCoverage = nodeCount > 0 ? schemaCount / nodeCount : 0;
  const licenseCoverage = nodeCount > 0 ? licenseCount / nodeCount : 0;
  if (schemaCoverage < minSchema) addBlocker('schema-coverage-below-threshold');
  if (licenseCoverage < minLicense) {
    addBlocker('license-coverage-below-threshold');
  }
  if (nodeCount < minNodes) addBlocker('too-few-nodes');

  const targetAgeMs = nowMs - createdMs.get(targetNodeId)!;
  const stale = targetAgeMs > maxTargetAgeMs;
  if (stale) addBlocker('stale-lineage-target');

  let verdict: SourceLineageVerdict;
  if (tamperedCount > 0) verdict = 'compromised';
  else if (cycleNodeIds.length > 0) verdict = 'cyclic';
  else if (orphanParentCount > 0) verdict = 'orphaned';
  else if (nodeCount < minNodes) verdict = 'insufficient-data';
  else if (stale) verdict = 'stale';
  else if (
    kindParentMismatchCount > 0 ||
    missingOriginCount > 0 ||
    missingTransformCount > 0 ||
    badDigestCount > 0 ||
    parentAfterChildCount > 0 ||
    rootNodeIds.length === 0 ||
    (requireSingleRoot && rootNodeIds.length > 1) ||
    maxDepthObserved > maxDepth ||
    schemaCoverage < minSchema ||
    licenseCoverage < minLicense
  ) {
    verdict = 'incomplete';
  } else {
    verdict = 'complete';
  }

  const requiresCommanderReview =
    verdict === 'compromised' || verdict === 'cyclic' || verdict === 'orphaned';
  if (requiresCommanderReview && !input.remediationPlanRef) {
    addBlocker('missing-remediation-plan');
  }

  const passed =
    enabled &&
    verdict === 'complete' &&
    blockers.filter((b) => b !== 'disabled-fail-closed').length === 0;
  return {
    enabled,
    targetNodeId,
    verdict,
    fetchAllowed: passed,
    nodeCount,
    ancestorCount: ancestors.size,
    rootCount: rootNodeIds.length,
    rootNodeIds,
    maxDepthObserved,
    distinctSourceCount,
    mergeCount,
    splitCount,
    orphanParentCount,
    cycleNodeIds,
    parentAfterChildCount,
    kindParentMismatchCount,
    missingOriginCount,
    missingTransformCount,
    badDigestCount,
    tamperedCount,
    schemaCoverage,
    licenseCoverage,
    targetAgeMs,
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

export function assertSourceLineageComplete(
  summary: SourceLineageSummary,
  enabled = false,
): void {
  if (!enabled || !summary.enabled) {
    throw new Error('source-lineage: disabled fail-closed, completeness not asserted');
  }
  if (!summary.passed) {
    throw new Error(
      `source-lineage: ${summary.targetNodeId} lineage not complete (${summary.verdict}): ${summary.blockers.join(', ')}`,
    );
  }
}

export function summarizeSourceLineages(
  summaries: SourceLineageSummary[],
  enabled = false,
): SourceLineageBatchSummary {
  const pick = (v: SourceLineageVerdict) =>
    summaries.filter((s) => s.verdict === v).map((s) => s.targetNodeId);
  return {
    enabled,
    total: summaries.length,
    completeKeys: pick('complete'),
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
