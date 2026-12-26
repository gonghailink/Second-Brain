// 意义引擎源谱系口径 · 真接线新功能片 (liudi-new-s2w124-1225, 2026-12-25)
//
// 管"单个目标源的谱系本身完不完整、塌不塌陷":与祖先/亲缘/
// 血缘片分工——祖先管两目标共同祖先,亲缘管一组源沾亲网,
// 血缘管祖先图成不成立,本片管单目标逐代谱系:第 g 代应有
// 2^g 个祖先位,实际填了几个、缺几个、同一祖先重复占几个位
// (谱系塌陷),以及双亲沾亲带来的近交系数。
// - 节点登记:nodeId/sourceId/parentNodeIds/createdAt/digest,
//   可带 observedDigest/originRef/schemaRef/licenseRef。
//   自父/重复 nodeId/重复父/目标不在图/未来时刻直接抛;
//   每节点至多两父,超两父抛(谱系位只有双亲两格)。
// - 逐代完整度:自目标向上 BFS 按最短代距分代,第 g 代
//   期望位 2^g、实填位(计重复占位)、唯一祖先数、缺位
//   逐代列;完整度=实填/期望,分母零恒 null 不垫。
//   要求代数可配(默认 3 代),完整度低于门槛(默认 1)
//   判 incomplete,缺位不冒充无祖先。
// - 谱系塌陷:同一祖先在多代/多位重复出现逐件点名,
//   塌陷率=1-唯一祖先/实填位,分母零恒 null;塌陷率超
//   上限(默认 0)判 collapsed。塌陷不等于造假,只说这条
//   谱系的独立祖先比位子少,独立性打折如实报。
// - 近交系数:目标双亲共同祖先按 Wright 路径
//   sum (1/2)^(代距父A+代距父B+1) 求和封顶 1;单亲/无亲
//   系数恒 null 不垫(算不出不冒充 0)。超上限(默认 0)
//   判 inbred。始祖(无父节点)须 originRef,始祖数如实报。
// - 覆盖分账:schemaRef/licenseRef 覆盖低于门槛挡 complete;
//   摘要 64 位,实查不符 compromised 优先一切;父晚于子、
//   环、孤儿父逐件点名,孤儿不冒充始祖。
// - 时序:目标太旧 stale;祖先太少 insufficient-data。
//   门槛全可配,坏配置抛。
// - 判定分开:compromised > cyclic > orphaned >
//   insufficient-data > stale > inbred > collapsed >
//   incomplete > complete。complete 只表示谱系逐代填满
//   且不塌不近交,不等于内容已核验。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读
//   照常但 fetchAllowed/passed 恒 false、断言恒抛。
// - 本片只判读谱系不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进谱系账。

export interface SourcePedigreeNode {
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

export interface SourcePedigreeInput {
  targetId: string;
  nodes: SourcePedigreeNode[];
  remediationPlanRef?: string | null;
  now: string;
}

export interface SourcePedigreeConfig {
  requiredGenerations?: number;
  minCompleteness?: number;
  maxCollapseRate?: number;
  maxInbreedingCoefficient?: number;
  minAncestors?: number;
  minSchemaCoverage?: number;
  minLicenseCoverage?: number;
  maxTargetAgeMs?: number;
}

export type SourcePedigreeVerdict =
  | 'complete'
  | 'incomplete'
  | 'collapsed'
  | 'inbred'
  | 'cyclic'
  | 'orphaned'
  | 'stale'
  | 'compromised'
  | 'insufficient-data';

export interface SourcePedigreeGeneration {
  generation: number;
  expectedSlots: number;
  filledSlots: number;
  uniqueAncestorCount: number;
  missingSlots: number;
  completeness: number | null;
  ancestorIds: string[];
}

export interface SourcePedigreeSummary {
  enabled: boolean;
  targetId: string;
  verdict: SourcePedigreeVerdict;
  fetchAllowed: boolean;
  passed: boolean;
  nodeCount: number;
  ancestorCount: number;
  founderCount: number;
  founderIds: string[];
  generations: SourcePedigreeGeneration[];
  totalExpectedSlots: number;
  totalFilledSlots: number;
  totalMissingSlots: number;
  overallCompleteness: number | null;
  uniqueAncestorCount: number;
  collapseRate: number | null;
  repeatedAncestorIds: string[];
  inbreedingCoefficient: number | null;
  parentCommonAncestorIds: string[];
  schemaCoverage: number | null;
  licenseCoverage: number | null;
  compromisedNodeIds: string[];
  cyclicNodeIds: string[];
  orphanParentRefs: string[];
  parentAfterChildIds: string[];
  founderMissingOriginIds: string[];
  issues: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const SOURCE_PEDIGREE_SNAPSHOT = {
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
  if (!Number.isFinite(t)) throw new Error(`source-pedigree: bad ${label}`);
  return t;
}

function ratio(num: number, den: number): number | null {
  return den === 0 ? null : num / den;
}

export function evaluateSourcePedigree(
  input: SourcePedigreeInput,
  config: SourcePedigreeConfig = {},
  enabled = false,
): SourcePedigreeSummary {
  const requiredGenerations = config.requiredGenerations ?? 3;
  const minCompleteness = config.minCompleteness ?? 1;
  const maxCollapseRate = config.maxCollapseRate ?? 0;
  const maxInbreeding = config.maxInbreedingCoefficient ?? 0;
  const minAncestors = config.minAncestors ?? 2;
  const minSchema = config.minSchemaCoverage ?? 1;
  const minLicense = config.minLicenseCoverage ?? 1;
  const maxAge = config.maxTargetAgeMs ?? 30 * DAY_MS;
  for (const [k, v] of Object.entries({
    requiredGenerations, minCompleteness, maxCollapseRate, maxInbreeding,
    minAncestors, minSchema, minLicense, maxAge,
  })) {
    if (!Number.isFinite(v) || v < 0) throw new Error(`source-pedigree: bad config ${k}`);
  }
  if (!Number.isInteger(requiredGenerations) || requiredGenerations < 1 || requiredGenerations > 16) {
    throw new Error('source-pedigree: requiredGenerations must be integer 1..16');
  }
  for (const [k, v] of Object.entries({ minCompleteness, maxCollapseRate, maxInbreeding, minSchema, minLicense })) {
    if (v > 1) throw new Error(`source-pedigree: config ${k} over 1`);
  }
  const now = parseTime(input.now, 'now');
  if (!input.targetId) throw new Error('source-pedigree: empty targetId');
  const byId = new Map<string, SourcePedigreeNode>();
  for (const n of input.nodes) {
    if (!n.nodeId || !n.sourceId) throw new Error('source-pedigree: empty node id');
    if (byId.has(n.nodeId)) throw new Error(`source-pedigree: duplicate node ${n.nodeId}`);
    if (n.parentNodeIds.length > 2) throw new Error(`source-pedigree: over two parents ${n.nodeId}`);
    if (new Set(n.parentNodeIds).size !== n.parentNodeIds.length) {
      throw new Error(`source-pedigree: duplicate parent ${n.nodeId}`);
    }
    if (n.parentNodeIds.includes(n.nodeId)) throw new Error(`source-pedigree: self parent ${n.nodeId}`);
    if (parseTime(n.createdAt, 'createdAt') > now) throw new Error(`source-pedigree: future node ${n.nodeId}`);
    byId.set(n.nodeId, n);
  }
  const target = byId.get(input.targetId);
  if (!target) throw new Error('source-pedigree: target not in graph');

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

  // 祖先 BFS:最短代距 + 逐代占位(计重复)。
  const dist = new Map<string, number>([[input.targetId, 0]]);
  const slotCounts = new Map<string, number>();
  let frontier: string[] = [input.targetId];
  const cyclic = new Set<string>();
  for (let g = 1; g <= requiredGenerations; g++) {
    const next: string[] = [];
    for (const id of frontier) {
      for (const p of byId.get(id)?.parentNodeIds ?? []) {
        if (!byId.has(p)) continue;
        slotCounts.set(p, (slotCounts.get(p) ?? 0) + 1);
        if (!dist.has(p)) { dist.set(p, g); next.push(p); }
        else if (p === input.targetId) cyclic.add(p);
      }
    }
    frontier = next;
  }
  // 环检测:祖先沿父链能回到目标或自环路径。
  for (const id of dist.keys()) {
    const seen = new Set<string>();
    const stack = [...(byId.get(id)?.parentNodeIds ?? [])];
    while (stack.length) {
      const cur = stack.pop() as string;
      if (cur === id) { cyclic.add(id); break; }
      if (seen.has(cur) || !byId.has(cur)) continue;
      seen.add(cur);
      stack.push(...(byId.get(cur)?.parentNodeIds ?? []));
    }
  }
  const cyclicNodeIds = [...cyclic].sort();
  if (cyclicNodeIds.length) issues.push('cyclic-pedigree');

  const generations: SourcePedigreeGeneration[] = [];
  let totalExpected = 0, totalFilled = 0;
  for (let g = 1; g <= requiredGenerations; g++) {
    const expected = 2 ** g;
    // 实填位:该代占位总数(含重复),由逐层展开重算。
    let level: string[] = [input.targetId];
    for (let step = 0; step < g; step++) {
      const nxt: string[] = [];
      for (const id of level) {
        for (const p of byId.get(id)?.parentNodeIds ?? []) if (byId.has(p)) nxt.push(p);
      }
      level = nxt;
    }
    const filled = Math.min(level.length, expected);
    totalExpected += expected;
    totalFilled += filled;
    generations.push({
      generation: g,
      expectedSlots: expected,
      filledSlots: filled,
      uniqueAncestorCount: new Set(level).size,
      missingSlots: expected - filled,
      completeness: ratio(filled, expected),
      ancestorIds: [...new Set(level)].sort(),
    });
  }
  const ancestorIds = [...dist.keys()].filter((id) => id !== input.targetId);
  const repeatedAncestorIds = ancestorIds.filter((id) => (slotCounts.get(id) ?? 0) > 1).sort();
  const collapseRate = totalFilled === 0 ? null : 1 - ancestorIds.length / totalFilled;
  if (repeatedAncestorIds.length) issues.push('pedigree-collapse');

  const founderIds = ancestorIds.filter((id) => (byId.get(id)?.parentNodeIds.length ?? 0) === 0).sort();
  const founderMissingOriginIds = founderIds.filter((id) => !byId.get(id)?.originRef);
  if (founderMissingOriginIds.length) issues.push('founder-missing-origin');

  // 近交系数:双亲共同祖先 Wright 路径。
  let inbreedingCoefficient: number | null = null;
  let parentCommonAncestorIds: string[] = [];
  if (target.parentNodeIds.length === 2 && target.parentNodeIds.every((p) => byId.has(p))) {
    const ancDist = (start: string) => {
      const d = new Map<string, number>([[start, 0]]);
      let f = [start];
      for (let g = 1; f.length; g++) {
        const nxt: string[] = [];
        for (const id of f) for (const p of byId.get(id)?.parentNodeIds ?? []) {
          if (byId.has(p) && !d.has(p)) { d.set(p, g); nxt.push(p); }
        }
        f = nxt;
      }
      return d;
    };
    const da = ancDist(target.parentNodeIds[0]);
    const db = ancDist(target.parentNodeIds[1]);
    parentCommonAncestorIds = [...da.keys()].filter((id) => db.has(id)).sort();
    let sum = 0;
    for (const id of parentCommonAncestorIds) {
      sum += (1 / 2) ** ((da.get(id) as number) + (db.get(id) as number) + 1);
    }
    inbreedingCoefficient = Math.min(1, sum);
    if (inbreedingCoefficient > maxInbreeding) issues.push('inbreeding-over-limit');
  } else {
    issues.push('inbreeding-not-computable');
  }

  const relevant = [target, ...ancestorIds.map((id) => byId.get(id) as SourcePedigreeNode)];
  const schemaCoverage = ratio(relevant.filter((n) => n.schemaRef).length, relevant.length);
  const licenseCoverage = ratio(relevant.filter((n) => n.licenseRef).length, relevant.length);
  if ((schemaCoverage ?? 0) < minSchema) issues.push('schema-coverage-low');
  if ((licenseCoverage ?? 0) < minLicense) issues.push('license-coverage-low');
  const overallCompleteness = ratio(totalFilled, totalExpected);
  if ((overallCompleteness ?? 0) < minCompleteness) issues.push('pedigree-incomplete');
  if (collapseRate !== null && collapseRate > maxCollapseRate) issues.push('collapse-over-limit');

  const stale = now - parseTime(target.createdAt, 'createdAt') > maxAge;
  let verdict: SourcePedigreeVerdict;
  if (compromisedNodeIds.length) verdict = 'compromised';
  else if (cyclicNodeIds.length) verdict = 'cyclic';
  else if (orphanParentRefs.length) verdict = 'orphaned';
  else if (ancestorIds.length < minAncestors) verdict = 'insufficient-data';
  else if (stale) verdict = 'stale';
  else if (inbreedingCoefficient !== null && inbreedingCoefficient > maxInbreeding) verdict = 'inbred';
  else if (collapseRate !== null && collapseRate > maxCollapseRate) verdict = 'collapsed';
  else if (
    (overallCompleteness ?? 0) < minCompleteness ||
    founderMissingOriginIds.length > 0 ||
    parentAfterChildIds.length > 0 ||
    (schemaCoverage ?? 0) < minSchema ||
    (licenseCoverage ?? 0) < minLicense
  ) verdict = 'incomplete';
  else verdict = 'complete';

  const passed = enabled && verdict === 'complete';
  return {
    enabled,
    targetId: input.targetId,
    verdict,
    fetchAllowed: passed,
    passed,
    nodeCount: input.nodes.length,
    ancestorCount: ancestorIds.length,
    founderCount: founderIds.length,
    founderIds,
    generations,
    totalExpectedSlots: totalExpected,
    totalFilledSlots: totalFilled,
    totalMissingSlots: totalExpected - totalFilled,
    overallCompleteness,
    uniqueAncestorCount: ancestorIds.length,
    collapseRate,
    repeatedAncestorIds,
    inbreedingCoefficient,
    parentCommonAncestorIds,
    schemaCoverage,
    licenseCoverage,
    compromisedNodeIds: compromisedNodeIds.sort(),
    cyclicNodeIds,
    orphanParentRefs: orphanParentRefs.sort(),
    parentAfterChildIds: parentAfterChildIds.sort(),
    founderMissingOriginIds,
    issues,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourcePedigreeComplete(
  input: SourcePedigreeInput,
  config: SourcePedigreeConfig = {},
  enabled = false,
): SourcePedigreeSummary {
  if (!enabled) throw new Error('source-pedigree: disabled fail-closed, pedigree not asserted');
  const s = evaluateSourcePedigree(input, config, enabled);
  if (!s.passed) throw new Error(`source-pedigree: not complete (${s.verdict})`);
  return s;
}

export function summarizeSourcePedigrees(
  inputs: SourcePedigreeInput[],
  config: SourcePedigreeConfig = {},
  enabled = false,
): { total: number; complete: number; verdicts: Record<string, number>; passed: boolean } {
  if (inputs.length === 0) throw new Error('source-pedigree: empty batch');
  const verdicts: Record<string, number> = {};
  let complete = 0;
  for (const input of inputs) {
    const s = evaluateSourcePedigree(input, config, enabled);
    verdicts[s.verdict] = (verdicts[s.verdict] ?? 0) + 1;
    if (s.verdict === 'complete') complete++;
  }
  return { total: inputs.length, complete, verdicts, passed: enabled && complete === inputs.length };
}
