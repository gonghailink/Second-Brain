// 意义引擎源分支口径 · 真接线新功能片 (liudi-new-s2w126-1225, 2026-12-25)
//
// 管"单个目标源向下分支的结构成不成立":与后代/谱系/祖先/
// 亲缘/血缘片分工——后代管传了几代多少支断绝,谱系管向上
// 祖先位,祖先管两目标共同祖先,亲缘管沾亲网,血缘管祖先图,
// 本片管分支形状本身:每个节点分出几支、分叉点在哪、分支
// 因子分布、单链段多长、主支与侧支是否失衡、侧支是否全是
// 一代即断的短枝。
// - 节点登记:nodeId/sourceId/parentNodeIds/createdAt/digest,
//   可带 observedDigest/schemaRef/licenseRef。子关系由
//   parentNodeIds 反转;自父/重复 nodeId/重复父/目标不在图/
//   未来时刻直接抛。每节点至多两父,超两父抛。
// - 分支因子:目标+后代逐节点数子数。分叉点=子数>=2 的
//   节点逐件列;单链节点=子数恰 1;叶=子数 0。因子均值/
//   中位/最大如实报,分母零恒 null 不垫。分叉点率=分叉点/
//   非叶节点,分母零 null;低于下限(默认 0 不挡)可配判
//   unbranched——全是单链没真正分过叉,不冒充已分支。
// - 单链段:自目标向下最长连续单链节点数如实报,超上限
//   (默认 64 不挡)可配判 chain-heavy。单链不等于失败,
//   只说这段没分叉、独立性没长出来。
// - 主侧失衡:目标各子支子树大小逐支列,最大支占比超上限
//   (默认 0.9)判 lopsided;目标只有一个子支时占比恒 1
//   如实报不洗。侧支(非最大支)全为一代短枝(子树大小 1)
//   单列 shortSideBranches,不拿短枝充数凑分支。
// - 爆发分支:单节点子数超上限(默认 64 不挡)可配判
//   explosive 并逐件点名——一次分太多支须核是不是批量
//   复制冒充分支。
// - 覆盖分账:schemaRef/licenseRef 覆盖(目标+后代)低于
//   门槛挡 branched;摘要 64 位,实查不符 compromised
//   优先一切;父晚于子、环、孤儿父逐件点名,孤儿不冒充根。
// - 时序:目标太旧 stale;后代太少 insufficient-data。
//   门槛全可配,坏配置抛。
// - 判定分开:compromised > cyclic > orphaned >
//   insufficient-data > stale > explosive > lopsided >
//   chain-heavy > unbranched > incomplete > branched。
//   branched 只表示分支形状成立,不等于内容已核验。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读
//   照常但 fetchAllowed/passed 恒 false、断言恒抛。
// - 本片只判读分支不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进分支账。

export interface SourceBranchingNode {
  nodeId: string;
  sourceId: string;
  parentNodeIds: string[];
  createdAt: string;
  digest: string;
  observedDigest?: string | null;
  schemaRef?: string | null;
  licenseRef?: string | null;
}

export interface SourceBranchingInput {
  targetId: string;
  nodes: SourceBranchingNode[];
  remediationPlanRef?: string | null;
  now: string;
}

export interface SourceBranchingConfig {
  minDescendants?: number;
  minForkRate?: number;
  maxSingleChainRun?: number;
  maxLargestBranchShare?: number;
  maxChildrenPerNode?: number;
  minSchemaCoverage?: number;
  minLicenseCoverage?: number;
  maxTargetAgeMs?: number;
}

export type SourceBranchingVerdict =
  | 'branched'
  | 'incomplete'
  | 'unbranched'
  | 'chain-heavy'
  | 'lopsided'
  | 'explosive'
  | 'cyclic'
  | 'orphaned'
  | 'stale'
  | 'compromised'
  | 'insufficient-data';

export interface SourceBranchingBranch {
  childId: string;
  subtreeSize: number;
  share: number | null;
  isShortSideBranch: boolean;
}

export interface SourceBranchingSummary {
  enabled: boolean;
  targetId: string;
  verdict: SourceBranchingVerdict;
  fetchAllowed: boolean;
  passed: boolean;
  nodeCount: number;
  descendantCount: number;
  childCount: number;
  forkNodeIds: string[];
  singleChainNodeIds: string[];
  leafIds: string[];
  forkRate: number | null;
  branchingFactorMean: number | null;
  branchingFactorMedian: number | null;
  branchingFactorMax: number | null;
  childCountDistribution: Record<string, number>;
  longestSingleChainRun: number;
  branches: SourceBranchingBranch[];
  largestBranchShare: number | null;
  largestBranchChildId: string | null;
  shortSideBranchIds: string[];
  explosiveNodeIds: string[];
  schemaCoverage: number | null;
  licenseCoverage: number | null;
  compromisedNodeIds: string[];
  cyclicNodeIds: string[];
  orphanParentRefs: string[];
  parentAfterChildIds: string[];
  issues: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const SOURCE_BRANCHING_SNAPSHOT = {
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
  commanderReportedUnverified: [220, 221, 222],
} as const;

const DIGEST_RE = /^[0-9a-f]{64}$/i;
const DAY_MS = 24 * 60 * 60_000;

function parseTime(v: string, label: string): number {
  const t = Date.parse(v);
  if (!Number.isFinite(t)) throw new Error(`source-branching: bad ${label}`);
  return t;
}

function ratio(num: number, den: number): number | null {
  return den === 0 ? null : num / den;
}

export function evaluateSourceBranching(
  input: SourceBranchingInput,
  config: SourceBranchingConfig = {},
  enabled = false,
): SourceBranchingSummary {
  const minDescendants = config.minDescendants ?? 2;
  const minForkRate = config.minForkRate ?? 0;
  const maxSingleChainRun = config.maxSingleChainRun ?? 64;
  const maxLargestBranchShare = config.maxLargestBranchShare ?? 0.9;
  const maxChildrenPerNode = config.maxChildrenPerNode ?? 64;
  const minSchema = config.minSchemaCoverage ?? 1;
  const minLicense = config.minLicenseCoverage ?? 1;
  const maxAge = config.maxTargetAgeMs ?? 30 * DAY_MS;
  for (const [k, v] of Object.entries({
    minDescendants, minForkRate, maxSingleChainRun, maxLargestBranchShare,
    maxChildrenPerNode, minSchema, minLicense, maxAge,
  })) {
    if (!Number.isFinite(v) || v < 0) throw new Error(`source-branching: bad config ${k}`);
  }
  for (const [k, v] of Object.entries({ minForkRate, maxLargestBranchShare, minSchema, minLicense })) {
    if (v > 1) throw new Error(`source-branching: config ${k} over 1`);
  }
  if (!Number.isInteger(maxChildrenPerNode) || maxChildrenPerNode < 1) {
    throw new Error('source-branching: maxChildrenPerNode must be positive integer');
  }
  const now = parseTime(input.now, 'now');
  if (!input.targetId) throw new Error('source-branching: empty targetId');
  const byId = new Map<string, SourceBranchingNode>();
  for (const n of input.nodes) {
    if (!n.nodeId || !n.sourceId) throw new Error('source-branching: empty node id');
    if (byId.has(n.nodeId)) throw new Error(`source-branching: duplicate node ${n.nodeId}`);
    if (n.parentNodeIds.length > 2) throw new Error(`source-branching: over two parents ${n.nodeId}`);
    if (new Set(n.parentNodeIds).size !== n.parentNodeIds.length) {
      throw new Error(`source-branching: duplicate parent ${n.nodeId}`);
    }
    if (n.parentNodeIds.includes(n.nodeId)) throw new Error(`source-branching: self parent ${n.nodeId}`);
    if (parseTime(n.createdAt, 'createdAt') > now) throw new Error(`source-branching: future node ${n.nodeId}`);
    byId.set(n.nodeId, n);
  }
  const target = byId.get(input.targetId);
  if (!target) throw new Error('source-branching: target not in graph');

  const children = new Map<string, string[]>();
  for (const n of input.nodes) {
    for (const p of n.parentNodeIds) {
      if (!byId.has(p)) continue;
      const arr = children.get(p) ?? [];
      arr.push(n.nodeId);
      children.set(p, arr);
    }
  }

  const issues: string[] = [];
  const compromisedNodeIds: string[] = [];
  const orphanParentRefs: string[] = [];
  const parentAfterChildIds: string[] = [];
  for (const n of input.nodes) {
    if (!DIGEST_RE.test(n.digest)) compromisedNodeIds.push(n.nodeId);
    else if (n.observedDigest != null && n.observedDigest.toLowerCase() !== n.digest.toLowerCase()) {
      compromisedNodeIds.push(n.nodeId);
    }
    for (const p of n.parentNodeIds) {
      const parent = byId.get(p);
      if (!parent) orphanParentRefs.push(`${n.nodeId}->${p}`);
      else if (parseTime(parent.createdAt, 'createdAt') > parseTime(n.createdAt, 'createdAt')) {
        parentAfterChildIds.push(`${n.nodeId}->${p}`);
      }
    }
  }
  if (compromisedNodeIds.length) issues.push('compromised-digest');
  if (orphanParentRefs.length) issues.push('orphan-parent');
  if (parentAfterChildIds.length) issues.push('parent-after-child');
  if (compromisedNodeIds.length && !input.remediationPlanRef) issues.push('missing-remediation-plan');

  // 后代集合 BFS(环内节点也只计一次)。
  const reachable = new Set<string>([input.targetId]);
  let frontier: string[] = [input.targetId];
  while (frontier.length) {
    const next: string[] = [];
    for (const id of frontier) {
      for (const c of children.get(id) ?? []) {
        if (!reachable.has(c)) { reachable.add(c); next.push(c); }
      }
    }
    frontier = next;
  }
  const descendantIds = [...reachable].filter((id) => id !== input.targetId);
  const scopeIds = [input.targetId, ...descendantIds];

  // 环检测:节点沿子链能回到自己。
  const cyclic = new Set<string>();
  for (const id of reachable) {
    const seen = new Set<string>();
    const stack = [...(children.get(id) ?? [])];
    while (stack.length) {
      const cur = stack.pop() as string;
      if (cur === id) { cyclic.add(id); break; }
      if (seen.has(cur)) continue;
      seen.add(cur);
      stack.push(...(children.get(cur) ?? []));
    }
  }
  const cyclicNodeIds = [...cyclic].sort();
  if (cyclicNodeIds.length) issues.push('cyclic-branching');

  // 分支因子分布:只数范围内子节点。
  const childCounts = scopeIds.map((id) =>
    (children.get(id) ?? []).filter((c) => reachable.has(c)).length);
  const forkNodeIds = scopeIds.filter((_, i) => childCounts[i] >= 2).sort();
  const singleChainNodeIds = scopeIds.filter((_, i) => childCounts[i] === 1).sort();
  const leafIds = scopeIds.filter((id, i) => id !== input.targetId && childCounts[i] === 0).sort();
  const nonLeafCount = childCounts.filter((c) => c >= 1).length;
  const forkRate = ratio(forkNodeIds.length, nonLeafCount);
  const sortedCounts = [...childCounts].sort((a, b) => a - b);
  const branchingFactorMean = ratio(childCounts.reduce((a, b) => a + b, 0), childCounts.length);
  const branchingFactorMedian = sortedCounts.length === 0 ? null
    : sortedCounts.length % 2 === 1
      ? sortedCounts[(sortedCounts.length - 1) / 2]
      : (sortedCounts[sortedCounts.length / 2 - 1] + sortedCounts[sortedCounts.length / 2]) / 2;
  const branchingFactorMax = sortedCounts.length ? sortedCounts[sortedCounts.length - 1] : null;
  const childCountDistribution: Record<string, number> = {};
  for (const c of childCounts) childCountDistribution[String(c)] = (childCountDistribution[String(c)] ?? 0) + 1;
  const explosiveNodeIds = scopeIds.filter((_, i) => childCounts[i] > maxChildrenPerNode).sort();
  if (explosiveNodeIds.length) issues.push('explosive-branching');
  if (forkRate !== null && forkRate < minForkRate) issues.push('fork-rate-below-min');

  // 最长连续单链段:沿唯一子链走,环内截断不无限走。
  let longestSingleChainRun = 0;
  for (const start of scopeIds) {
    let run = 0;
    let cur: string | null = start;
    const seen = new Set<string>();
    while (cur !== null && !seen.has(cur)) {
      seen.add(cur);
      const kids: string[] = (children.get(cur) ?? []).filter((c) => reachable.has(c));
      if (kids.length !== 1) break;
      run++;
      cur = kids[0];
    }
    if (run > longestSingleChainRun) longestSingleChainRun = run;
  }
  if (longestSingleChainRun > maxSingleChainRun) issues.push('single-chain-run-over-max');

  // 目标各子支子树大小(支内去重,共享后代各支都计并如实报)。
  const targetChildren = (children.get(input.targetId) ?? []).filter((c) => reachable.has(c));
  const subtreeSize = (root: string): number => {
    const seen = new Set<string>();
    const stack = [root];
    while (stack.length) {
      const cur = stack.pop() as string;
      if (seen.has(cur) || cur === input.targetId) continue;
      seen.add(cur);
      stack.push(...(children.get(cur) ?? []));
    }
    return seen.size;
  };
  const rawBranches = targetChildren.map((childId) => ({ childId, size: subtreeSize(childId) }));
  const largest = rawBranches.reduce<{ childId: string; size: number } | null>(
    (best, b) => (best === null || b.size > best.size ? b : best), null);
  const branches: SourceBranchingBranch[] = rawBranches
    .map((b) => ({
      childId: b.childId,
      subtreeSize: b.size,
      share: ratio(b.size, descendantIds.length),
      isShortSideBranch: largest !== null && b.childId !== largest.childId && b.size === 1,
    }))
    .sort((a, b) => b.subtreeSize - a.subtreeSize || a.childId.localeCompare(b.childId));
  const shortSideBranchIds = branches.filter((b) => b.isShortSideBranch).map((b) => b.childId).sort();
  if (shortSideBranchIds.length) issues.push('short-side-branches');
  const largestBranchShare = largest ? ratio(largest.size, descendantIds.length) : null;
  if (largestBranchShare !== null && largestBranchShare > maxLargestBranchShare) {
    issues.push('largest-branch-over-max');
  }

  const schemaCoverage = ratio(
    scopeIds.filter((id) => byId.get(id)?.schemaRef).length, scopeIds.length);
  const licenseCoverage = ratio(
    scopeIds.filter((id) => byId.get(id)?.licenseRef).length, scopeIds.length);
  if ((schemaCoverage ?? 0) < minSchema) issues.push('schema-coverage-below-min');
  if ((licenseCoverage ?? 0) < minLicense) issues.push('license-coverage-below-min');

  const targetAge = now - parseTime(target.createdAt, 'createdAt');
  let verdict: SourceBranchingVerdict;
  if (compromisedNodeIds.length) verdict = 'compromised';
  else if (cyclicNodeIds.length) verdict = 'cyclic';
  else if (orphanParentRefs.length || parentAfterChildIds.length) verdict = 'orphaned';
  else if (descendantIds.length < minDescendants) verdict = 'insufficient-data';
  else if (targetAge > maxAge) verdict = 'stale';
  else if (explosiveNodeIds.length) verdict = 'explosive';
  else if (largestBranchShare !== null && largestBranchShare > maxLargestBranchShare) verdict = 'lopsided';
  else if (longestSingleChainRun > maxSingleChainRun) verdict = 'chain-heavy';
  else if (forkRate !== null && forkRate < minForkRate) verdict = 'unbranched';
  else if ((schemaCoverage ?? 0) < minSchema || (licenseCoverage ?? 0) < minLicense) verdict = 'incomplete';
  else verdict = 'branched';

  return {
    enabled,
    targetId: input.targetId,
    verdict,
    fetchAllowed: false,
    passed: enabled && verdict === 'branched',
    nodeCount: input.nodes.length,
    descendantCount: descendantIds.length,
    childCount: targetChildren.length,
    forkNodeIds,
    singleChainNodeIds,
    leafIds,
    forkRate,
    branchingFactorMean,
    branchingFactorMedian,
    branchingFactorMax,
    childCountDistribution,
    longestSingleChainRun,
    branches,
    largestBranchShare,
    largestBranchChildId: largest?.childId ?? null,
    shortSideBranchIds,
    explosiveNodeIds,
    schemaCoverage,
    licenseCoverage,
    compromisedNodeIds: compromisedNodeIds.sort(),
    cyclicNodeIds,
    orphanParentRefs: orphanParentRefs.sort(),
    parentAfterChildIds: parentAfterChildIds.sort(),
    issues,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceBranchingUsable(summary: SourceBranchingSummary): void {
  if (!summary.enabled) throw new Error('source-branching: disabled fail-closed');
  if (summary.verdict !== 'branched') {
    throw new Error(`source-branching: verdict ${summary.verdict} not branched`);
  }
}

export function summarizeSourceBranchingBatch(
  summaries: SourceBranchingSummary[],
): { total: number; byVerdict: Record<string, number>; passedCount: number } {
  const byVerdict: Record<string, number> = {};
  let passedCount = 0;
  for (const s of summaries) {
    byVerdict[s.verdict] = (byVerdict[s.verdict] ?? 0) + 1;
    if (s.passed) passedCount++;
  }
  return { total: summaries.length, byVerdict, passedCount };
}
