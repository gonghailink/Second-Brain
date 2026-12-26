// 意义引擎源去重口径 · 真接线新功能片 (liudi-new-s2w137-1225, 2026-12-25)
//
// 管"一个源的记录去重判定本身凭什么成立、判出的重复件
// 怎样处置、处置后还剩多少真记录":与离群分工——离群管
// 数值偏不偏,本片管两件是不是同一件;与插补分工——插补
// 管缺失怎么填,本片管多出来的副本怎么退;与抽样分工——
// 抽样管样本怎么抽,本片管抽回来的记录有没有重复计数。
// 不拿去重冒充删数据许可,更不拿删后干净冒充真覆盖。
// - 方法先行:method 只认 exact-key(去重键摘要全等)/
//   fuzzy(近似匹配),unknown 直接抛。fuzzy 必须注入
//   similarityThreshold(0..1),未注入判 insufficient-data
//   不垫判定——没门槛的"近似重复"是凭感觉删记录。
// - 分组重算对版:按 keyDigest(64 位)分组,组内 >1 件
//   即重复组;声称 claimedDuplicate 与重算不符逐件点名
//   claim-mismatch(漏判/误判分开数)。fuzzy 下被退件
//   须带 similarityToSurvivor(0..1),低于门槛逐件点名
//   weak-match(不够像不许按重复退),缺分数点名
//   similarity-missing 不垫。
// - 处置有账:disposition 只认 kept/removed/merged/
//   flagged。重复组恰留一件 kept(存活件):多留逐件
//   点名 duplicate-kept(重复计数没清干净恒挡),一件
//   不留点名 all-removed(整组删光是丢数据恒挡)。
//   被退件 removed 须 removalRef、merged 须 mergeRef
//   且 survivorRef 须指向同组存活件,无指针/指错组
//   直接抛或点名 survivor-mismatch;单件组被 removed
//   点名 removed-unique(拿去重名义删唯一记录恒挡)。
//   flagged 重复件无 investigateRef 点名
//   unhandled-duplicate——判出重复装没看见恒挡。
// - 规模如实报:重复组数/重复件数/被退件数/去重后
//   剩余件数分开报;重复占比超 maxDuplicateRatio
//   (可配)判 duplicate-excess——大面积重复多半是
//   采集口径/重放出了问题,不是逐件坏数据;未注入
//   不判定。最大重复组如实点名 largestGroupKey,
//   无重复组恒 null。
// - 摘要实查:每件 keyDigest/contentDigest 须 64 位
//   十六进制,坏形直接抛;observedContentDigest 注入
//   且不符判 compromised 优先一切。detectedAt 未来
//   时刻直接抛;最新判定距 now 超 staleMs(可配)判
//   stale。单位数低于 minUnits(可配)或空批判
//   insufficient-data。异源混入/重复 unitId 直接抛。
//   声明单位数/重复件数注入时逐数对版,不等点名
//   total-mismatch,未注入恒 null。
// - 默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常(分组/处置/规模照常点名)但
//   fetchAllowed 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读去重不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数
//   未翻。220/221/222 为指挥官报数,明标未独立核验,
//   不进去重账冒充实测。

export type SourceDedupMethod = 'exact-key' | 'fuzzy';
export type SourceDedupDisposition = 'kept' | 'removed' | 'merged' | 'flagged';

export interface SourceDedupUnit {
  unitId: string;
  sourceId: string;
  /** 去重键摘要,同键同组。 */
  keyDigest: string;
  contentDigest: string;
  observedContentDigest?: string;
  /** 声称是否重复件;与重算对版。 */
  claimedDuplicate: boolean;
  disposition: SourceDedupDisposition;
  /** 被退件指向的同组存活件。 */
  survivorRef?: string;
  /** removed 必填留痕指针。 */
  removalRef?: string;
  /** merged 必填合并指针。 */
  mergeRef?: string;
  /** flagged 重复件必填调查指针。 */
  investigateRef?: string;
  /** fuzzy 被退件与存活件相似度 0..1。 */
  similarityToSurvivor?: number;
  detectedAt: string;
  evidenceRef: string;
}

export interface SourceDedupInput {
  sourceId: string;
  units: SourceDedupUnit[];
  method: SourceDedupMethod;
  /** fuzzy 相似度门槛 0..1;未注入不判定。 */
  similarityThreshold?: number;
  declaredUnitTotal?: number;
  declaredDuplicateTotal?: number;
  now: string;
}

export interface SourceDedupConfig {
  /** 重复件占比上限 0..1,可配;未注入不判定。 */
  maxDuplicateRatio?: number;
  /** 最新判定陈旧线 ms,可配;未注入不判定 stale。 */
  staleMs?: number;
  /** 最少单位数,可配;默认 2。 */
  minUnits?: number;
  enabled?: boolean;
}

export type SourceDedupVerdict =
  | 'compromised'
  | 'insufficient-data'
  | 'claim-mismatch'
  | 'duplicate-kept'
  | 'all-removed'
  | 'removed-unique'
  | 'unhandled-duplicate'
  | 'weak-match'
  | 'survivor-mismatch'
  | 'duplicate-excess'
  | 'total-mismatch'
  | 'stale'
  | 'clean';

export interface SourceDedupUnitFinding {
  unitId: string;
  groupSize: number;
  recomputedDuplicate: boolean;
  issues: string[];
}

export interface SourceDedupReport {
  sourceId: string;
  method: SourceDedupMethod;
  verdict: SourceDedupVerdict;
  unitCount: number;
  groupCount: number;
  duplicateGroupCount: number;
  duplicateCount: number;
  duplicateRatio: number | null;
  retiredCount: number;
  remainingCount: number;
  missedCount: number;
  falseAlarmCount: number;
  largestGroupKey: string | null;
  largestGroupSize: number;
  findings: SourceDedupUnitFinding[];
  declaredUnitTotalMatches: boolean | null;
  declaredDuplicateTotalMatches: boolean | null;
  fetchAllowed: false;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/i;
const METHODS: SourceDedupMethod[] = ['exact-key', 'fuzzy'];
const DISPOSITIONS: SourceDedupDisposition[] = ['kept', 'removed', 'merged', 'flagged'];

export function assessSourceDedup(
  input: SourceDedupInput,
  config: SourceDedupConfig = {},
): SourceDedupReport {
  if (!METHODS.includes(input.method)) throw new Error(`unknown dedup method: ${input.method}`);
  if (
    input.similarityThreshold !== undefined &&
    !(input.similarityThreshold > 0 && input.similarityThreshold <= 1)
  ) {
    throw new Error('similarityThreshold must be in (0,1]');
  }
  if (
    config.maxDuplicateRatio !== undefined &&
    !(config.maxDuplicateRatio >= 0 && config.maxDuplicateRatio <= 1)
  ) {
    throw new Error('maxDuplicateRatio must be in [0,1]');
  }
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) throw new Error('now must be a valid timestamp');
  const seen = new Set<string>();
  let compromised = false;
  let latestMs = -Infinity;
  for (const u of input.units) {
    if (u.sourceId !== input.sourceId) throw new Error(`foreign source unit: ${u.unitId}`);
    if (seen.has(u.unitId)) throw new Error(`duplicate unitId: ${u.unitId}`);
    seen.add(u.unitId);
    if (!DIGEST_RE.test(u.keyDigest) || !DIGEST_RE.test(u.contentDigest)) {
      throw new Error(`bad digest shape: ${u.unitId}`);
    }
    if (u.observedContentDigest !== undefined) {
      if (!DIGEST_RE.test(u.observedContentDigest)) throw new Error(`bad observed digest: ${u.unitId}`);
      if (u.observedContentDigest.toLowerCase() !== u.contentDigest.toLowerCase()) compromised = true;
    }
    if (!DISPOSITIONS.includes(u.disposition)) throw new Error(`unknown disposition: ${u.unitId}`);
    if (u.disposition === 'removed' && !u.removalRef) throw new Error(`removed without removalRef: ${u.unitId}`);
    if (u.disposition === 'merged' && !u.mergeRef) throw new Error(`merged without mergeRef: ${u.unitId}`);
    if (
      u.similarityToSurvivor !== undefined &&
      !(u.similarityToSurvivor >= 0 && u.similarityToSurvivor <= 1)
    ) {
      throw new Error(`similarity out of range: ${u.unitId}`);
    }
    const t = Date.parse(u.detectedAt);
    if (!Number.isFinite(t)) throw new Error(`bad detectedAt: ${u.unitId}`);
    if (t > nowMs) throw new Error(`detectedAt in future: ${u.unitId}`);
    if (t > latestMs) latestMs = t;
  }

  const groups = new Map<string, SourceDedupUnit[]>();
  for (const u of input.units) {
    const key = u.keyDigest.toLowerCase();
    const g = groups.get(key) ?? [];
    g.push(u);
    groups.set(key, g);
  }
  const byId = new Map(input.units.map((u) => [u.unitId, u]));

  let duplicateGroupCount = 0;
  let duplicateCount = 0;
  let retiredCount = 0;
  let missedCount = 0;
  let falseAlarmCount = 0;
  let largestGroupKey: string | null = null;
  let largestGroupSize = 0;
  const flags = {
    claimMismatch: false,
    duplicateKept: false,
    allRemoved: false,
    removedUnique: false,
    unhandled: false,
    weakMatch: false,
    survivorMismatch: false,
  };
  const findings: SourceDedupUnitFinding[] = [];

  for (const [key, group] of groups) {
    const isDupGroup = group.length > 1;
    if (isDupGroup) {
      duplicateGroupCount += 1;
      duplicateCount += group.length - 1;
      if (group.length > largestGroupSize) {
        largestGroupSize = group.length;
        largestGroupKey = key;
      }
    }
    const kept = group.filter((u) => u.disposition === 'kept');
    for (const u of group) {
      const issues: string[] = [];
      const recomputedDuplicate = isDupGroup;
      if (u.claimedDuplicate !== recomputedDuplicate) {
        issues.push('claim-mismatch');
        flags.claimMismatch = true;
        if (recomputedDuplicate) missedCount += 1;
        else falseAlarmCount += 1;
      }
      if (u.disposition === 'removed' || u.disposition === 'merged') {
        retiredCount += 1;
        if (!isDupGroup) {
          issues.push('removed-unique');
          flags.removedUnique = true;
        } else {
          const survivor = u.survivorRef ? byId.get(u.survivorRef) : undefined;
          if (
            !survivor ||
            survivor.keyDigest.toLowerCase() !== key ||
            survivor.disposition !== 'kept' ||
            survivor.unitId === u.unitId
          ) {
            issues.push('survivor-mismatch');
            flags.survivorMismatch = true;
          }
          if (input.method === 'fuzzy' && input.similarityThreshold !== undefined) {
            if (u.similarityToSurvivor === undefined) {
              issues.push('similarity-missing');
              flags.weakMatch = true;
            } else if (u.similarityToSurvivor < input.similarityThreshold) {
              issues.push('weak-match');
              flags.weakMatch = true;
            }
          }
        }
      }
      if (isDupGroup && u.disposition === 'kept' && kept.length > 1) {
        issues.push('duplicate-kept');
        flags.duplicateKept = true;
      }
      if (isDupGroup && kept.length === 0 && u.disposition !== 'flagged') {
        issues.push('all-removed');
        flags.allRemoved = true;
      }
      if (isDupGroup && u.disposition === 'flagged' && !u.investigateRef) {
        issues.push('unhandled-duplicate');
        flags.unhandled = true;
      }
      findings.push({ unitId: u.unitId, groupSize: group.length, recomputedDuplicate, issues });
    }
  }

  const unitCount = input.units.length;
  const duplicateRatio = unitCount === 0 ? null : duplicateCount / unitCount;
  const declaredUnitTotalMatches =
    input.declaredUnitTotal === undefined ? null : input.declaredUnitTotal === unitCount;
  const declaredDuplicateTotalMatches =
    input.declaredDuplicateTotal === undefined
      ? null
      : input.declaredDuplicateTotal === duplicateCount;
  const minUnits = config.minUnits ?? 2;
  const insufficient =
    unitCount < minUnits || (input.method === 'fuzzy' && input.similarityThreshold === undefined);
  const excess =
    config.maxDuplicateRatio !== undefined &&
    duplicateRatio !== null &&
    duplicateRatio > config.maxDuplicateRatio;
  const stale =
    config.staleMs !== undefined && unitCount > 0 && nowMs - latestMs > config.staleMs;

  let verdict: SourceDedupVerdict = 'clean';
  if (compromised) verdict = 'compromised';
  else if (insufficient) verdict = 'insufficient-data';
  else if (flags.claimMismatch) verdict = 'claim-mismatch';
  else if (flags.duplicateKept) verdict = 'duplicate-kept';
  else if (flags.allRemoved) verdict = 'all-removed';
  else if (flags.removedUnique) verdict = 'removed-unique';
  else if (flags.unhandled) verdict = 'unhandled-duplicate';
  else if (flags.weakMatch) verdict = 'weak-match';
  else if (flags.survivorMismatch) verdict = 'survivor-mismatch';
  else if (excess) verdict = 'duplicate-excess';
  else if (declaredUnitTotalMatches === false || declaredDuplicateTotalMatches === false) {
    verdict = 'total-mismatch';
  } else if (stale) verdict = 'stale';

  const enabled = config.enabled === true;
  return {
    sourceId: input.sourceId,
    method: input.method,
    verdict,
    unitCount,
    groupCount: groups.size,
    duplicateGroupCount,
    duplicateCount,
    duplicateRatio,
    retiredCount,
    remainingCount: unitCount - retiredCount,
    missedCount,
    falseAlarmCount,
    largestGroupKey,
    largestGroupSize,
    findings,
    declaredUnitTotalMatches,
    declaredDuplicateTotalMatches,
    fetchAllowed: false,
    passed: enabled && verdict === 'clean',
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceDedupClean(report: SourceDedupReport): void {
  if (!report.passed) throw new Error(`source dedup not clean: ${report.verdict}`);
}
