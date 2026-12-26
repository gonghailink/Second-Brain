// 意义引擎源后代口径 · 真接线新功能片 (liudi-new-s2w125-1225, 2026-12-25)
//
// 管"单个目标源的后代繁衍得成不成立":与谱系/祖先/亲缘/
// 血缘片分工——谱系管向上逐代祖先位,祖先管两目标共同祖先,
// 亲缘管一组源沾亲网,血缘管祖先图,本片管向下后代:
// 目标源派生出多少后代、传了几代、每代分支多少、多少支
// 断绝成叶、是不是全挤在一条单链或一个子支上。
// - 节点登记:nodeId/sourceId/parentNodeIds/createdAt/digest,
//   可带 observedDigest/schemaRef/licenseRef。后代关系由
//   parentNodeIds 反转得子关系;自父/重复 nodeId/重复父/
//   目标不在图/未来时刻直接抛。每节点至多两父,超两父抛。
// - 逐代后代:自目标向下 BFS 按最短代距分代,逐代列后代数、
//   累计后代数、分支比(本代/上代,分母零恒 null 不垫)。
//   要求深度可配(默认 3 代),实际最大深度不足判 incomplete,
//   没传下去不冒充已繁衍;超要求深度的后代单列 deeperCount。
// - 断绝与叶:无子节点的后代为叶(该支到此为止),叶率=
//   叶子/后代总数,分母零恒 null;叶率超上限(默认 1 不挡)
//   可配判 extinct-prone。叶不等于失败,只说这些支没再派生。
// - 单链与集中:某代只有 1 个后代记 narrowGenerations,
//   连续单链最长段如实报;最大子支后代占比超上限(默认
//   0.9)判 concentrated——后代全挤一个子支,独立性打折。
//   目标只有一个子节点时集中度恒 1,如实报不洗。
// - 覆盖分账:schemaRef/licenseRef 覆盖(目标+后代)低于
//   门槛挡 established;摘要 64 位,实查不符 compromised
//   优先一切;父晚于子、环、孤儿父逐件点名,孤儿不冒充根。
// - 时序:目标太旧 stale;后代太少 insufficient-data。
//   门槛全可配,坏配置抛。
// - 判定分开:compromised > cyclic > orphaned >
//   insufficient-data > stale > concentrated > extinct-prone >
//   incomplete > established。established 只表示后代传够
//   深度且不单链不集中,不等于内容已核验。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读
//   照常但 fetchAllowed/passed 恒 false、断言恒抛。
// - 本片只判读后代不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进后代账。

export interface SourceDescentNode {
  nodeId: string;
  sourceId: string;
  parentNodeIds: string[];
  createdAt: string;
  digest: string;
  observedDigest?: string | null;
  schemaRef?: string | null;
  licenseRef?: string | null;
}

export interface SourceDescentInput {
  targetId: string;
  nodes: SourceDescentNode[];
  remediationPlanRef?: string | null;
  now: string;
}

export interface SourceDescentConfig {
  requiredDepth?: number;
  minDescendants?: number;
  maxLeafRate?: number;
  maxConcentration?: number;
  minSchemaCoverage?: number;
  minLicenseCoverage?: number;
  maxTargetAgeMs?: number;
}

export type SourceDescentVerdict =
  | 'established'
  | 'incomplete'
  | 'concentrated'
  | 'extinct-prone'
  | 'cyclic'
  | 'orphaned'
  | 'stale'
  | 'compromised'
  | 'insufficient-data';

export interface SourceDescentGeneration {
  generation: number;
  descendantCount: number;
  cumulativeCount: number;
  branchingRatio: number | null;
  descendantIds: string[];
}

export interface SourceDescentSummary {
  enabled: boolean;
  targetId: string;
  verdict: SourceDescentVerdict;
  fetchAllowed: boolean;
  passed: boolean;
  nodeCount: number;
  descendantCount: number;
  childCount: number;
  maxDepth: number;
  deeperCount: number;
  generations: SourceDescentGeneration[];
  leafCount: number;
  leafIds: string[];
  leafRate: number | null;
  narrowGenerations: number[];
  longestSingleChain: number;
  largestChildSubtreeShare: number | null;
  largestChildId: string | null;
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

export const SOURCE_DESCENT_SNAPSHOT = {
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
  if (!Number.isFinite(t)) throw new Error(`source-descent: bad ${label}`);
  return t;
}

function ratio(num: number, den: number): number | null {
  return den === 0 ? null : num / den;
}

export function evaluateSourceDescent(
  input: SourceDescentInput,
  config: SourceDescentConfig = {},
  enabled = false,
): SourceDescentSummary {
  const requiredDepth = config.requiredDepth ?? 3;
  const minDescendants = config.minDescendants ?? 2;
  const maxLeafRate = config.maxLeafRate ?? 1;
  const maxConcentration = config.maxConcentration ?? 0.9;
  const minSchema = config.minSchemaCoverage ?? 1;
  const minLicense = config.minLicenseCoverage ?? 1;
  const maxAge = config.maxTargetAgeMs ?? 30 * DAY_MS;
  for (const [k, v] of Object.entries({
    requiredDepth, minDescendants, maxLeafRate, maxConcentration,
    minSchema, minLicense, maxAge,
  })) {
    if (!Number.isFinite(v) || v < 0) throw new Error(`source-descent: bad config ${k}`);
  }
  if (!Number.isInteger(requiredDepth) || requiredDepth < 1 || requiredDepth > 64) {
    throw new Error('source-descent: requiredDepth must be integer 1..64');
  }
  for (const [k, v] of Object.entries({ maxLeafRate, maxConcentration, minSchema, minLicense })) {
    if (v > 1) throw new Error(`source-descent: config ${k} over 1`);
  }
  const now = parseTime(input.now, 'now');
  if (!input.targetId) throw new Error('source-descent: empty targetId');
  const byId = new Map<string, SourceDescentNode>();
  for (const n of input.nodes) {
    if (!n.nodeId || !n.sourceId) throw new Error('source-descent: empty node id');
    if (byId.has(n.nodeId)) throw new Error(`source-descent: duplicate node ${n.nodeId}`);
    if (n.parentNodeIds.length > 2) throw new Error(`source-descent: over two parents ${n.nodeId}`);
    if (new Set(n.parentNodeIds).size !== n.parentNodeIds.length) {
      throw new Error(`source-descent: duplicate parent ${n.nodeId}`);
    }
    if (n.parentNodeIds.includes(n.nodeId)) throw new Error(`source-descent: self parent ${n.nodeId}`);
    if (parseTime(n.createdAt, 'createdAt') > now) throw new Error(`source-descent: future node ${n.nodeId}`);
    byId.set(n.nodeId, n);
  }
  const target = byId.get(input.targetId);
  if (!target) throw new Error('source-descent: target not in graph');

  // 子关系反转。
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

  // 后代 BFS:最短代距,全深度(要求深度外单列 deeper)。
  const dist = new Map<string, number>([[input.targetId, 0]]);
  let frontier: string[] = [input.targetId];
  let maxDepth = 0;
  for (let g = 1; frontier.length; g++) {
    const next: string[] = [];
    for (const id of frontier) {
      for (const c of children.get(id) ?? []) {
        if (!dist.has(c)) { dist.set(c, g); next.push(c); }
      }
    }
    if (next.length) maxDepth = g;
    frontier = next;
  }
  const descendantIds = [...dist.keys()].filter((id) => id !== input.targetId);
  const deeperCount = descendantIds.filter((id) => (dist.get(id) as number) > requiredDepth).length;
  if (deeperCount) issues.push('deeper-than-required');

  // 环检测:后代沿子链能回到自己。
  const cyclic = new Set<string>();
  for (const id of dist.keys()) {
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
  if (cyclicNodeIds.length) issues.push('cyclic-descent');

  const generations: SourceDescentGeneration[] = [];
  let cumulative = 0;
  let prevCount = 1;
  const narrowGenerations: number[] = [];
  for (let g = 1; g <= requiredDepth; g++) {
    const ids = descendantIds.filter((id) => dist.get(id) === g).sort();
    cumulative += ids.length;
    if (ids.length === 1) narrowGenerations.push(g);
    generations.push({
      generation: g,
      descendantCount: ids.length,
      cumulativeCount: cumulative,
      branchingRatio: ratio(ids.length, prevCount),
      descendantIds: ids,
    });
    prevCount = ids.length;
  }
  if (narrowGenerations.length) issues.push('narrow-generation');
  let longestSingleChain = 0;
  let run = 0;
  for (const gen of generations) {
    run = gen.descendantCount === 1 ? run + 1 : 0;
    longestSingleChain = Math.max(longestSingleChain, run);
  }

  const leafIds = descendantIds.filter((id) => (children.get(id) ?? []).length === 0).sort();
  const leafRate = ratio(leafIds.length, descendantIds.length);
  if (leafRate !== null && leafRate > maxLeafRate) issues.push('leaf-rate-over-limit');

  // 最大子支集中度:目标每个子节点的子树后代占比。
  const childIds = children.get(input.targetId) ?? [];
  let largestChildId: string | null = null;
  let largestChildSubtreeShare: number | null = null;
  if (childIds.length && descendantIds.length) {
    let best = -1;
    for (const c of childIds) {
      const seen = new Set<string>([c]);
      const stack = [c];
      while (stack.length) {
        const cur = stack.pop() as string;
        for (const k of children.get(cur) ?? []) {
          if (!seen.has(k) && dist.has(k)) { seen.add(k); stack.push(k); }
        }
      }
      if (seen.size > best) { best = seen.size; largestChildId = c; }
    }
    largestChildSubtreeShare = ratio(best, descendantIds.length);
  }
  if (largestChildSubtreeShare !== null && largestChildSubtreeShare > maxConcentration) {
    issues.push('concentration-over-limit');
  }

  const relevant = [target, ...descendantIds.map((id) => byId.get(id) as SourceDescentNode)];
  const schemaCoverage = ratio(relevant.filter((n) => n.schemaRef).length, relevant.length);
  const licenseCoverage = ratio(relevant.filter((n) => n.licenseRef).length, relevant.length);
  if ((schemaCoverage ?? 0) < minSchema) issues.push('schema-coverage-low');
  if ((licenseCoverage ?? 0) < minLicense) issues.push('license-coverage-low');
  if (maxDepth < requiredDepth) issues.push('depth-incomplete');

  const stale = now - parseTime(target.createdAt, 'createdAt') > maxAge;
  let verdict: SourceDescentVerdict;
  if (compromisedNodeIds.length) verdict = 'compromised';
  else if (cyclicNodeIds.length) verdict = 'cyclic';
  else if (orphanParentRefs.length) verdict = 'orphaned';
  else if (descendantIds.length < minDescendants) verdict = 'insufficient-data';
  else if (stale) verdict = 'stale';
  else if (largestChildSubtreeShare !== null && largestChildSubtreeShare > maxConcentration) verdict = 'concentrated';
  else if (leafRate !== null && leafRate > maxLeafRate) verdict = 'extinct-prone';
  else if (
    maxDepth < requiredDepth ||
    parentAfterChildIds.length > 0 ||
    (schemaCoverage ?? 0) < minSchema ||
    (licenseCoverage ?? 0) < minLicense
  ) verdict = 'incomplete';
  else verdict = 'established';

  const passed = enabled && verdict === 'established';
  return {
    enabled,
    targetId: input.targetId,
    verdict,
    fetchAllowed: passed,
    passed,
    nodeCount: input.nodes.length,
    descendantCount: descendantIds.length,
    childCount: childIds.length,
    maxDepth,
    deeperCount,
    generations,
    leafCount: leafIds.length,
    leafIds,
    leafRate,
    narrowGenerations,
    longestSingleChain,
    largestChildSubtreeShare,
    largestChildId,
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

export function assertSourceDescentEstablished(
  input: SourceDescentInput,
  config: SourceDescentConfig = {},
  enabled = false,
): SourceDescentSummary {
  if (!enabled) throw new Error('source-descent: disabled fail-closed, descent not asserted');
  const s = evaluateSourceDescent(input, config, enabled);
  if (!s.passed) throw new Error(`source-descent: not established (${s.verdict})`);
  return s;
}

export function summarizeSourceDescents(
  inputs: SourceDescentInput[],
  config: SourceDescentConfig = {},
  enabled = false,
): { total: number; established: number; verdicts: Record<string, number>; passed: boolean } {
  if (inputs.length === 0) throw new Error('source-descent: empty batch');
  const verdicts: Record<string, number> = {};
  let established = 0;
  for (const input of inputs) {
    const s = evaluateSourceDescent(input, config, enabled);
    verdicts[s.verdict] = (verdicts[s.verdict] ?? 0) + 1;
    if (s.verdict === 'established') established++;
  }
  return { total: inputs.length, established, verdicts, passed: enabled && established === inputs.length };
}
