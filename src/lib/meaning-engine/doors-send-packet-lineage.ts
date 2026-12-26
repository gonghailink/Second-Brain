// 意义引擎释放包谱系口径 · 真接线新功能片 (liudi-new-s3w173-1225, 2026-12-25)
//
// 建在释放包指纹/戳记/归属/依赖片之上:指纹管内容算
// 出来是什么、戳记管谁何时盖戳、归属管责任归谁、
// 依赖管先做什么,本片管谱系本身——这一版包从哪些
// 父包派生、祖先集全不全、代次对不对、根是谁,
// 谱系齐不等于已真发出:
// - 派生类分账:original 代次 0、无父包、根是自己、
//   祖先集空;derived 恰一父;merged 至少两父;split
//   恰一父且带分片组/序号/总数;copy 恰一父、摘要须
//   与父全等、代次不推进、不得声称做过变换。关系类
//   须与派生类对版,未知派生/关系/变换类逐件点名。
// - 代次逐件重算:derived/merged/split 代次须恰为
//   父代次最大值+1,父代次缺失恒挡不猜;copy 代次须
//   与父全等。父代次不早于本代次(除 copy 全等)判
//   parent-generation-not-before,跳代/倒代逐件露出。
// - 祖先集逐件重算:每父须带其祖先集,本包祖先集须
//   恰为全部父包与其祖先集的并集,缺一件/多一件逐件
//   点名 ancestor-missing / ancestor-extra;祖先含
//   自己判 self-ancestor,父包是自己判 self-parent,
//   祖先重复/声明祖先数不符恒挡。断谱不许靠声称
//   完整冒充完整:claimedCompleteAncestry 而祖先集
//   对不上判 lineage-not-complete。批内父边成环逐件
//   点名 lineage-cycle,环上包不许互为祖先蒙混。
// - 根集逐件重算:每父须带其根集,本包根集须恰为
//   父根集并集;original 根集恰为自己。根集缺/多
//   逐件点名,merged 单根只警告不挡(同根合并合法
//   但须露出)。祖先数不得小于代次(每代至少一祖)。
// - 摘要与变换:父摘要须 64 位十六进制,父包不得
//   重复。derived/merged/split 须变换引用+变换类
//   白名单,且本包摘要须异于全部父摘要——摘要没变
//   判 transform-no-change,是 copy 就按 copy 登记
//   不许冒充派生;copy 摘要异于父判 copy-digest-
//   changed。谱系不是批准,声称已批准点名
//   lineage-not-approval;声称已发出/已送达直接抛。
// - 谱系校验值逐件重算:按包引用/派生类/代次/根集/
//   父边(引用+摘要+关系)/祖先集/本包摘要排序后做
//   FNV-1a 64,明标只是谱系对版校验、不冒充签名;
//   声明不符恒挡 lineage-check-mismatch,换父/删祖先/
//   改代次都会露出。标签冒充权限/credential 恒挡。
// - 门槛注入才判定:代次上限/父包数上限未注入恒
//   null 不判定,注入超限逐件点名,不垫默认门槛。
//   范围 lineageDoorCount 未注入恒挡、覆盖不足报差数;
//   只为 user-ai 登记谱系无 membership-delivery 点名
//   (同一会员开关)。
// - 来源分账:high/critical 核谱人独立于备包人。
//   partial 剩余如实报整批恒不通过;幂等唯一;同包
//   一笔未终态;过期恒挡,临近 dueSoon;生效未到
//   awaiting-effective,异议恒挡,取代/召回 moot,
//   空批不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着
//   判读照常、lineageClear 恒空、passed 恒 false、
//   断言抛。谱系齐 ≠ 已批准 ≠ 已真发出 ≠ 已送达
//   ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本模型在册谱系案 0 个,真数未翻。
// 本片只判读释放包谱系案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketLineagePriority = 'normal' | 'high' | 'critical';
export type SendPacketDerivationKind =
  | 'original' | 'derived' | 'merged' | 'split' | 'copy' | string;
export type SendPacketLineageRelation =
  | 'derived-from' | 'merged-from' | 'split-from' | 'copied-from' | string;
export type SendPacketTransformKind =
  | 'filter' | 'enrich' | 'redact' | 'repackage' | 'translate' | 'aggregate' | string;

export interface SendPacketLineageConfig {
  enabled: boolean;
  maxEntries: number;
  dueSoonHours: number;
}

export const DEFAULT_SEND_PACKET_LINEAGE_CONFIG: SendPacketLineageConfig = {
  enabled: false,
  maxEntries: 500,
  dueSoonHours: 2,
};

export const SEND_PACKET_LINEAGE_SNAPSHOT = {
  snapshotAt: '2026-12-25T19:35:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  lineageClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

const DERIVATION_KINDS = new Set(['original', 'derived', 'merged', 'split', 'copy']);
const RELATION_BY_KIND: Record<string, string> = {
  derived: 'derived-from',
  merged: 'merged-from',
  split: 'split-from',
  copy: 'copied-from',
};
const TRANSFORM_KINDS = new Set([
  'filter', 'enrich', 'redact', 'repackage', 'translate', 'aggregate',
]);
const FORBIDDEN_LABELS = ['permission', 'route', 'membership', 'sensitivity', 'audience'];
const FORBIDDEN_VALUES = ['credential', 'raw-secret', 'raw-user-data'];
const DIGEST_RE = /^[0-9a-f]{64}$/;

export interface SendPacketLineageParent {
  parentRef: string;
  parentDigest?: string | null;
  relation: SendPacketLineageRelation;
  parentGeneration?: number | null;
  /** 父包祖先集;缺失恒挡,不猜祖先。 */
  parentAncestorRefs?: string[] | null;
  /** 父包根集;缺失恒挡,不猜根。 */
  parentRootRefs?: string[] | null;
}

export interface SendPacketLineageCase {
  lineageCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  preparedBy: string;
  requestedBy: string;
  goDecisionRef?: string | null;
  lineageRef?: string | null;
  priority: SendPacketLineagePriority;
  derivationKind: SendPacketDerivationKind;
  generation: number;
  parents: SendPacketLineageParent[];
  ancestorRefs: string[];
  declaredAncestorCount?: number | null;
  rootRefs: string[];
  transformRef?: string | null;
  transformKind?: SendPacketTransformKind | null;
  splitGroupRef?: string | null;
  splitIndex?: number | null;
  splitCount?: number | null;
  /** 代次上限;未注入恒 null 不判定。 */
  maxGenerationAllowed?: number | null;
  /** 父包数上限;未注入恒 null 不判定。 */
  maxParentsAllowed?: number | null;
  declaredLineageCheck?: string | null;
  lineageLabel?: string | null;
  lineageDoorCount?: number | null;
  requiredDoorCount?: number | null;
  lineageFor?: string | null;
  membershipDeliveryRef?: string | null;
  evidenceRef?: string | null;
  reportExpiresAt: string;
  verifierId?: string | null;
  partial?: boolean;
  remainingCount?: number;
  effectiveAt?: string | null;
  objectionRef?: string | null;
  supersededByRef?: string | null;
  recalledRef?: string | null;
  idempotencyKey: string;
  claimedSent?: boolean;
  claimedDelivered?: boolean;
  claimedApproved?: boolean;
  claimedCompleteAncestry?: boolean;
}

export interface SendPacketLineageResult {
  lineageCaseId: string;
  packetRef: string;
  verdict: string;
  blockers: string[];
  warnings: string[];
  derivationKind: string;
  generation: number;
  parentCount: number;
  ancestorCount: number;
  rootCount: number;
  lineageCheck: string;
  scopeShortfall: number | null;
}

export interface SendPacketLineageSummary {
  results: SendPacketLineageResult[];
  lineageClear: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function parseTime(v: string, field: string): number {
  const t = Date.parse(v);
  if (Number.isNaN(t)) throw new Error(`bad time ${field}: ${v}`);
  return t;
}

/** FNV-1a 64 谱系对版校验:只对版谱系字段,不冒充签名。 */
export function computeSendPacketLineageCheck(c: {
  packetRef: string;
  derivationKind: string;
  generation: number;
  rootRefs: string[];
  parents: SendPacketLineageParent[];
  ancestorRefs: string[];
  packetDigest?: string | null;
}): string {
  const parentPart = c.parents
    .map((p) => `${p.parentRef}+${p.parentDigest ?? ''}+${p.relation}`)
    .sort()
    .join(',');
  const text = [
    c.packetRef, c.derivationKind, String(c.generation),
    [...c.rootRefs].sort().join(','), parentPart,
    [...c.ancestorRefs].sort().join(','), c.packetDigest ?? '',
  ].join(':');
  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= BigInt(text.charCodeAt(i) & 0xff);
    hash = (hash * prime) & mask;
  }
  return hash.toString(16).padStart(16, '0');
}

/** 批内父边成环检测:返回环上包引用集合。 */
function findCycleNodes(cases: SendPacketLineageCase[]): Set<string> {
  const refs = new Set(cases.map((c) => c.packetRef));
  const edges = new Map<string, string[]>();
  for (const c of cases) {
    edges.set(
      c.packetRef,
      c.parents.map((p) => p.parentRef).filter((r) => refs.has(r) && r !== c.packetRef),
    );
  }
  const inCycle = new Set<string>();
  const state = new Map<string, number>(); // 0 未访 1 在栈 2 完成
  const stack: string[] = [];
  const visit = (node: string): void => {
    state.set(node, 1);
    stack.push(node);
    for (const next of edges.get(node) ?? []) {
      const s = state.get(next) ?? 0;
      if (s === 0) visit(next);
      else if (s === 1) {
        const idx = stack.indexOf(next);
        for (const n of stack.slice(idx)) inCycle.add(n);
      }
    }
    stack.pop();
    state.set(node, 2);
  };
  for (const c of cases) {
    if ((state.get(c.packetRef) ?? 0) === 0) visit(c.packetRef);
  }
  return inCycle;
}

export function summarizeSendPacketLineage(
  cases: SendPacketLineageCase[],
  now: string,
  config: SendPacketLineageConfig = DEFAULT_SEND_PACKET_LINEAGE_CONFIG,
): SendPacketLineageSummary {
  const nowMs = parseTime(now, 'now');
  if (cases.length > config.maxEntries) throw new Error('too many lineage cases');
  const cycleNodes = findCycleNodes(cases);
  const seenIdem = new Set<string>();
  const seenPacket = new Set<string>();
  const results: SendPacketLineageResult[] = cases.map((c) => {
    if (c.claimedSent || c.claimedDelivered) {
      throw new Error(`lineage case ${c.lineageCaseId} claims sent/delivered`);
    }
    const blockers: string[] = [];
    const warnings: string[] = [];
    if (c.claimedApproved) blockers.push('lineage-not-approval');
    if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) {
      blockers.push('packet-digest-missing');
    }
    if (c.currentDigest !== c.packetDigest) blockers.push('digest-changed');
    if (!c.goDecisionRef) blockers.push('go-ref-missing');
    if (!c.lineageRef) blockers.push('lineage-ref-missing');
    if (!c.evidenceRef) blockers.push('evidence-missing');
    if (seenIdem.has(c.idempotencyKey)) blockers.push('idempotency-duplicate');
    seenIdem.add(c.idempotencyKey);
    if (seenPacket.has(c.packetRef)) blockers.push('packet-duplicate-open');
    seenPacket.add(c.packetRef);
    if (cycleNodes.has(c.packetRef)) blockers.push('lineage-cycle');

    const kind = c.derivationKind;
    if (!DERIVATION_KINDS.has(kind)) blockers.push(`unknown-derivation-kind:${kind}`);
    if (!Number.isInteger(c.generation) || c.generation < 0) {
      blockers.push(`bad-generation:${c.generation}`);
    }
    const parents = c.parents ?? [];
    if (kind === 'original') {
      if (c.generation !== 0) blockers.push('original-generation-not-zero');
      if (parents.length > 0) blockers.push('original-has-parents');
      if (c.ancestorRefs.length > 0) blockers.push('original-has-ancestors');
      if (c.rootRefs.length !== 1 || c.rootRefs[0] !== c.packetRef) {
        blockers.push('original-root-not-self');
      }
    } else if (DERIVATION_KINDS.has(kind)) {
      if (kind !== 'copy' && c.generation < 1) {
        blockers.push('derived-generation-too-low');
      }
      if ((kind === 'derived' || kind === 'split' || kind === 'copy') &&
          parents.length !== 1) {
        blockers.push(`${kind}-parent-count:${parents.length}`);
      }
      if (kind === 'merged' && parents.length < 2) {
        blockers.push(`merged-parent-count:${parents.length}`);
      }
    }

    const seenParents = new Set<string>();
    const expectedAncestors = new Set<string>();
    const expectedRoots = new Set<string>();
    let maxParentGeneration: number | null = null;
    for (const p of parents) {
      if (!p.parentRef) blockers.push('parent-ref-missing');
      if (p.parentRef === c.packetRef) blockers.push('self-parent');
      if (seenParents.has(p.parentRef)) blockers.push(`parent-duplicate:${p.parentRef}`);
      seenParents.add(p.parentRef);
      if (!p.parentDigest || !DIGEST_RE.test(p.parentDigest)) {
        blockers.push(`parent-digest-missing:${p.parentRef}`);
      }
      const wantRelation = RELATION_BY_KIND[kind];
      if (wantRelation && p.relation !== wantRelation) {
        blockers.push(`relation-mismatch:${p.parentRef}:${p.relation}`);
      }
      if (p.parentGeneration == null || !Number.isInteger(p.parentGeneration) ||
          p.parentGeneration < 0) {
        blockers.push(`parent-generation-missing:${p.parentRef}`);
      } else {
        maxParentGeneration = maxParentGeneration == null
          ? p.parentGeneration
          : Math.max(maxParentGeneration, p.parentGeneration);
        if (kind === 'copy') {
          if (p.parentGeneration !== c.generation) {
            blockers.push(`copy-generation-advanced:${p.parentRef}`);
          }
        } else if (p.parentGeneration >= c.generation) {
          blockers.push(`parent-generation-not-before:${p.parentRef}`);
        }
      }
      if (p.parentAncestorRefs == null) {
        blockers.push(`parent-ancestors-missing:${p.parentRef}`);
      } else {
        expectedAncestors.add(p.parentRef);
        for (const a of p.parentAncestorRefs) expectedAncestors.add(a);
      }
      if (p.parentRootRefs == null || p.parentRootRefs.length === 0) {
        blockers.push(`parent-roots-missing:${p.parentRef}`);
      } else {
        for (const r of p.parentRootRefs) expectedRoots.add(r);
      }
      if (kind === 'copy' && p.parentDigest && c.packetDigest &&
          p.parentDigest !== c.packetDigest) {
        blockers.push(`copy-digest-changed:${p.parentRef}`);
      }
      if ((kind === 'derived' || kind === 'merged' || kind === 'split') &&
          p.parentDigest && c.packetDigest && p.parentDigest === c.packetDigest) {
        blockers.push(`transform-no-change:${p.parentRef}`);
      }
    }
    if ((kind === 'derived' || kind === 'merged' || kind === 'split') &&
        maxParentGeneration != null && c.generation !== maxParentGeneration + 1) {
      blockers.push(`generation-mismatch:${maxParentGeneration}->${c.generation}`);
    }

    if (kind === 'derived' || kind === 'merged' || kind === 'split') {
      if (!c.transformRef) blockers.push('transform-ref-missing');
      if (!c.transformKind) blockers.push('transform-kind-missing');
      else if (!TRANSFORM_KINDS.has(c.transformKind)) {
        blockers.push(`unknown-transform-kind:${c.transformKind}`);
      }
    }
    if (kind === 'copy' && (c.transformRef || c.transformKind)) {
      blockers.push('copy-claims-transform');
    }
    if (kind === 'split') {
      if (!c.splitGroupRef) blockers.push('split-group-missing');
      if (c.splitCount == null || !Number.isInteger(c.splitCount) || c.splitCount < 2) {
        blockers.push(`bad-split-count:${c.splitCount ?? 'null'}`);
      } else if (c.splitIndex == null || !Number.isInteger(c.splitIndex) ||
                 c.splitIndex < 0 || c.splitIndex >= c.splitCount) {
        blockers.push(`bad-split-index:${c.splitIndex ?? 'null'}`);
      }
    }

    const ancestorSet = new Set(c.ancestorRefs);
    if (ancestorSet.size !== c.ancestorRefs.length) blockers.push('ancestor-duplicate');
    if (ancestorSet.has(c.packetRef)) blockers.push('self-ancestor');
    if (c.declaredAncestorCount == null) blockers.push('ancestor-count-not-declared');
    else if (c.declaredAncestorCount !== c.ancestorRefs.length) {
      blockers.push(
        `ancestor-count-mismatch:${c.declaredAncestorCount}!=${c.ancestorRefs.length}`);
    }
    let ancestryMismatch = false;
    if (kind !== 'original' && parents.length > 0) {
      for (const a of expectedAncestors) {
        if (!ancestorSet.has(a)) {
          blockers.push(`ancestor-missing:${a}`);
          ancestryMismatch = true;
        }
      }
      for (const a of ancestorSet) {
        if (!expectedAncestors.has(a)) {
          blockers.push(`ancestor-extra:${a}`);
          ancestryMismatch = true;
        }
      }
      const rootSet = new Set(c.rootRefs);
      if (rootSet.size !== c.rootRefs.length) blockers.push('root-duplicate');
      for (const r of expectedRoots) {
        if (!rootSet.has(r)) blockers.push(`root-missing:${r}`);
      }
      for (const r of rootSet) {
        if (!expectedRoots.has(r)) blockers.push(`root-extra:${r}`);
      }
      if (kind === 'merged' && rootSet.size === 1) warnings.push('merged-single-root');
    }
    if (c.claimedCompleteAncestry && ancestryMismatch) {
      blockers.push('lineage-not-complete');
    }
    if (c.ancestorRefs.length < c.generation) {
      blockers.push('ancestor-count-below-depth');
    }
    if (c.maxGenerationAllowed != null && c.generation > c.maxGenerationAllowed) {
      blockers.push(`generation-cap-exceeded:${c.generation}>${c.maxGenerationAllowed}`);
    }
    if (c.maxParentsAllowed != null && parents.length > c.maxParentsAllowed) {
      blockers.push(`parent-cap-exceeded:${parents.length}>${c.maxParentsAllowed}`);
    }

    const lineageCheck = computeSendPacketLineageCheck(c);
    if (c.declaredLineageCheck != null && c.declaredLineageCheck !== lineageCheck) {
      blockers.push('lineage-check-mismatch');
    }
    const label = (c.lineageLabel ?? '').toLowerCase();
    if (FORBIDDEN_LABELS.some((f) => label.includes(f)) ||
        FORBIDDEN_VALUES.some((f) => label.includes(f))) {
      blockers.push('label-forbidden');
    }

    let scopeShortfall: number | null = null;
    if (c.lineageDoorCount == null) blockers.push('lineage-scope-not-injected');
    else if (!Number.isInteger(c.lineageDoorCount) || c.lineageDoorCount < 0) {
      blockers.push(`bad-lineage-door-count:${c.lineageDoorCount}`);
    } else if (c.requiredDoorCount != null &&
               c.lineageDoorCount < c.requiredDoorCount) {
      scopeShortfall = c.requiredDoorCount - c.lineageDoorCount;
      blockers.push(`lineage-scope-exceeded:shortfall-${scopeShortfall}`);
    }
    if (c.lineageFor === 'user-ai' && !c.membershipDeliveryRef) {
      blockers.push('user-ai-lineage-without-membership-delivery');
    }
    if ((c.priority === 'high' || c.priority === 'critical') &&
        (!c.verifierId || c.verifierId === c.preparedBy)) {
      blockers.push('verifier-not-independent');
    }
    const expMs = parseTime(c.reportExpiresAt, 'reportExpiresAt');
    if (expMs <= nowMs) blockers.push('lineage-expired');
    else if (expMs - nowMs <= config.dueSoonHours * 3600_000) warnings.push('due-soon');
    if (c.partial) blockers.push(`partial-remaining:${c.remainingCount ?? 'unknown'}`);
    if (c.effectiveAt && parseTime(c.effectiveAt, 'effectiveAt') > nowMs) {
      blockers.push('awaiting-effective');
    }
    if (c.objectionRef) blockers.push('objection-open');
    let verdict = 'lineage-ready';
    if (c.supersededByRef || c.recalledRef) verdict = 'moot';
    else if (blockers.length > 0) verdict = 'lineage-blocked';
    if (verdict === 'moot') blockers.push('moot');
    return {
      lineageCaseId: c.lineageCaseId,
      packetRef: c.packetRef,
      verdict,
      blockers,
      warnings,
      derivationKind: kind,
      generation: c.generation,
      parentCount: parents.length,
      ancestorCount: c.ancestorRefs.length,
      rootCount: c.rootRefs.length,
      lineageCheck,
      scopeShortfall,
    };
  });
  if (cases.length === 0) {
    return {
      results, lineageClear: [], passed: false,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }
  const clear = config.enabled
    ? results.filter((r) => r.verdict === 'lineage-ready').map((r) => r.lineageCaseId)
    : [];
  return {
    results,
    lineageClear: clear,
    passed: clear.length === results.length,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketLineageClear(summary: SendPacketLineageSummary): void {
  if (!summary.passed) throw new Error('send packet lineage not clear');
}
