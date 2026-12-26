// 意义引擎释放包溯源口径 · 真接线新功能片 (liudi-new-s3w174-1225, 2026-12-25)
//
// 建在释放包谱系/指纹/保管/归属片之上:谱系管这一版包
// 从哪些父包派生、指纹管内容算出来是什么、保管管包在
// 谁手里、归属管责任归谁,本片管溯源本身——包里每一件
// 组件最初从哪来、哪次采集拿到的、经过哪些步变成现在
// 的摘要,溯源齐不等于已真发出:
// - 组件全覆盖逐件重算:包声明组件集与溯源登记组件集
//   须全等,缺一件判 component-without-provenance(孤儿
//   组件不许混进包),多一件判 provenance-extra-component,
//   组件重复/声明组件数不符恒挡。声称溯源完整而对不上
//   判 provenance-not-complete,不许靠声称完整冒充完整。
// - 源头逐件登记:originKind 白名单(official-api/
//   official-file/registry/feed/manual-entry/derived),
//   未知类与 unknown 源头逐件点名 origin-unknown;外部
//   源须 originRef+acquisitionRef+acquiredAt+originDigest
//   (64 位)+licenseRef,缺一逐件点名;manual-entry 须
//   attestationRef 作证,不许匿名塞数据;derived 须
//   derivedFromRefs 非空、只指向包内组件、不指自己、
//   包内派生不成环(derived-cycle),派生件不许冒充
//   外部采集。采集时刻不得在未来,源头摘要不得为空壳。
// - 链步逐件重算:每组件 steps 序号须 0..n-1 连续,
//   首步须 acquire 且输出摘要恰为 originDigest;每步
//   输入摘要须恰为上一步输出(chain-break 逐件点名);
//   transform 步摘要须改变(transform-no-change,是原样
//   就别登记变换),verify/package 步摘要须不变
//   (verify-changed-digest);末步输出须恰为组件当前
//   摘要(component-digest-mismatch,链尾对不上等于
//   来历不明);步时刻单调不减、不在未来,每步须 actor
//   +evidenceRef,未知步类逐件点名。无步组件恒挡
//   chain-empty,不许只登记源头不登记过程。
// - 溯源校验值逐件重算:按包引用/组件(引用+源头类+
//   源头引用+采集引用+源头摘要+组件摘要+链步摘要序)
//   排序后做 FNV-1a 64,明标只是溯源对版校验、不冒充
//   签名;声明不符恒挡 provenance-check-mismatch,换源/
//   删步/改摘要都会露出。标签冒充权限/credential 恒挡。
// - 门槛注入才判定:链长上限/采集时效上限(小时)未
//   注入恒 null 不判定,注入超限逐件点名,不垫默认门槛。
//   范围 provenanceDoorCount 未注入恒挡、覆盖不足报差
//   数;只为 user-ai 登记溯源无 membership-delivery
//   点名(同一会员开关)。溯源不是批准也不是所有权:
//   声称已批准点名 provenance-not-approval,声称已拥有
//   点名 provenance-not-ownership;声称已发出/已送达
//   直接抛。
// - 来源分账:high/critical 核源人独立于备包人。
//   partial 剩余如实报整批恒不通过;幂等唯一;同包
//   一笔未终态;过期恒挡,临近 dueSoon;生效未到
//   awaiting-effective,异议恒挡,取代/召回 moot,
//   空批不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着
//   判读照常、provenanceClear 恒空、passed 恒 false、
//   断言抛。溯源齐 ≠ 已批准 ≠ 已拥有 ≠ 已真发出
//   ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本模型在册溯源案 0 个,真数未翻。
// 本片只判读释放包溯源案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketProvenancePriority = 'normal' | 'high' | 'critical';
export type SendPacketOriginKind =
  | 'official-api' | 'official-file' | 'registry' | 'feed'
  | 'manual-entry' | 'derived' | string;
export type SendPacketProvenanceStepKind =
  | 'acquire' | 'transform' | 'verify' | 'package' | string;

export interface SendPacketProvenanceConfig {
  enabled: boolean;
  maxEntries: number;
  dueSoonHours: number;
}

export const DEFAULT_SEND_PACKET_PROVENANCE_CONFIG: SendPacketProvenanceConfig = {
  enabled: false,
  maxEntries: 500,
  dueSoonHours: 2,
};

export const SEND_PACKET_PROVENANCE_SNAPSHOT = {
  snapshotAt: '2026-12-25T19:36:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  provenanceClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

const ORIGIN_KINDS = new Set([
  'official-api', 'official-file', 'registry', 'feed', 'manual-entry', 'derived',
]);
const EXTERNAL_ORIGINS = new Set(['official-api', 'official-file', 'registry', 'feed']);
const STEP_KINDS = new Set(['acquire', 'transform', 'verify', 'package']);
const FORBIDDEN_LABELS = ['permission', 'route', 'membership', 'sensitivity', 'audience'];
const FORBIDDEN_VALUES = ['credential', 'raw-secret', 'raw-user-data'];
const DIGEST_RE = /^[0-9a-f]{64}$/;

export interface SendPacketProvenanceStep {
  seq: number;
  kind: SendPacketProvenanceStepKind;
  actor?: string | null;
  at: string;
  inputDigest?: string | null;
  outputDigest?: string | null;
  evidenceRef?: string | null;
}

export interface SendPacketProvenanceComponent {
  componentRef: string;
  componentDigest?: string | null;
  originKind: SendPacketOriginKind;
  originRef?: string | null;
  acquisitionRef?: string | null;
  acquiredAt?: string | null;
  originDigest?: string | null;
  licenseRef?: string | null;
  attestationRef?: string | null;
  derivedFromRefs?: string[] | null;
  steps: SendPacketProvenanceStep[];
}

export interface SendPacketProvenanceCase {
  provenanceCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  preparedBy: string;
  requestedBy: string;
  goDecisionRef?: string | null;
  provenanceRef?: string | null;
  priority: SendPacketProvenancePriority;
  /** 包声明的组件集;与溯源登记集须全等。 */
  declaredComponentRefs: string[];
  declaredComponentCount?: number | null;
  components: SendPacketProvenanceComponent[];
  /** 链长上限;未注入恒 null 不判定。 */
  maxChainLengthAllowed?: number | null;
  /** 采集时效上限(小时);未注入恒 null 不判定。 */
  maxAcquisitionAgeHours?: number | null;
  declaredProvenanceCheck?: string | null;
  provenanceLabel?: string | null;
  provenanceDoorCount?: number | null;
  requiredDoorCount?: number | null;
  provenanceFor?: string | null;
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
  claimedOwnership?: boolean;
  claimedCompleteProvenance?: boolean;
}

export interface SendPacketProvenanceResult {
  provenanceCaseId: string;
  packetRef: string;
  verdict: string;
  blockers: string[];
  warnings: string[];
  componentCount: number;
  externalOriginCount: number;
  derivedCount: number;
  maxChainLength: number;
  provenanceCheck: string;
  scopeShortfall: number | null;
}

export interface SendPacketProvenanceSummary {
  results: SendPacketProvenanceResult[];
  provenanceClear: string[];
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

/** FNV-1a 64 溯源对版校验:只对版溯源字段,不冒充签名。 */
export function computeSendPacketProvenanceCheck(c: {
  packetRef: string;
  components: SendPacketProvenanceComponent[];
  packetDigest?: string | null;
}): string {
  const compPart = c.components
    .map((k) => [
      k.componentRef, k.originKind, k.originRef ?? '',
      k.acquisitionRef ?? '', k.originDigest ?? '',
      k.componentDigest ?? '',
      [...(k.derivedFromRefs ?? [])].sort().join(','),
      k.steps.map((s) => `${s.seq}+${s.kind}+${s.inputDigest ?? ''}+${s.outputDigest ?? ''}`).join(','),
    ].join('+'))
    .sort()
    .join(';');
  const text = [c.packetRef, compPart, c.packetDigest ?? ''].join(':');
  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= BigInt(text.charCodeAt(i) & 0xff);
    hash = (hash * prime) & mask;
  }
  return hash.toString(16).padStart(16, '0');
}

/** 包内派生边成环检测:返回环上组件引用集合。 */
function findDerivedCycleNodes(
  components: SendPacketProvenanceComponent[],
): Set<string> {
  const refs = new Set(components.map((k) => k.componentRef));
  const edges = new Map<string, string[]>();
  for (const k of components) {
    edges.set(
      k.componentRef,
      (k.derivedFromRefs ?? []).filter((r) => refs.has(r) && r !== k.componentRef),
    );
  }
  const inCycle = new Set<string>();
  const state = new Map<string, number>();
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
  for (const k of components) {
    if ((state.get(k.componentRef) ?? 0) === 0) visit(k.componentRef);
  }
  return inCycle;
}

export function summarizeSendPacketProvenance(
  cases: SendPacketProvenanceCase[],
  now: string,
  config: SendPacketProvenanceConfig = DEFAULT_SEND_PACKET_PROVENANCE_CONFIG,
): SendPacketProvenanceSummary {
  const nowMs = parseTime(now, 'now');
  if (cases.length > config.maxEntries) throw new Error('too many provenance cases');
  const seenIdem = new Set<string>();
  const seenPacket = new Set<string>();
  const results: SendPacketProvenanceResult[] = cases.map((c) => {
    if (c.claimedSent || c.claimedDelivered) {
      throw new Error(`provenance case ${c.provenanceCaseId} claims sent/delivered`);
    }
    const blockers: string[] = [];
    const warnings: string[] = [];
    if (c.claimedApproved) blockers.push('provenance-not-approval');
    if (c.claimedOwnership) blockers.push('provenance-not-ownership');
    if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) {
      blockers.push('packet-digest-missing');
    }
    if (c.currentDigest !== c.packetDigest) blockers.push('digest-changed');
    if (!c.goDecisionRef) blockers.push('go-ref-missing');
    if (!c.provenanceRef) blockers.push('provenance-ref-missing');
    if (!c.evidenceRef) blockers.push('evidence-missing');
    if (seenIdem.has(c.idempotencyKey)) blockers.push('idempotency-duplicate');
    seenIdem.add(c.idempotencyKey);
    if (seenPacket.has(c.packetRef)) blockers.push('packet-duplicate-open');
    seenPacket.add(c.packetRef);

    const components = c.components ?? [];
    const declaredSet = new Set(c.declaredComponentRefs);
    if (declaredSet.size !== c.declaredComponentRefs.length) {
      blockers.push('declared-component-duplicate');
    }
    if (c.declaredComponentCount == null) {
      blockers.push('component-count-not-declared');
    } else if (c.declaredComponentCount !== c.declaredComponentRefs.length) {
      blockers.push(
        `component-count-mismatch:${c.declaredComponentCount}!=${c.declaredComponentRefs.length}`);
    }
    if (components.length === 0) blockers.push('provenance-empty');
    const registeredSet = new Set<string>();
    for (const k of components) {
      if (registeredSet.has(k.componentRef)) {
        blockers.push(`component-duplicate:${k.componentRef}`);
      }
      registeredSet.add(k.componentRef);
    }
    let coverageMismatch = false;
    for (const ref of declaredSet) {
      if (!registeredSet.has(ref)) {
        blockers.push(`component-without-provenance:${ref}`);
        coverageMismatch = true;
      }
    }
    for (const ref of registeredSet) {
      if (!declaredSet.has(ref)) {
        blockers.push(`provenance-extra-component:${ref}`);
        coverageMismatch = true;
      }
    }
    if (c.claimedCompleteProvenance && coverageMismatch) {
      blockers.push('provenance-not-complete');
    }
    const cycleNodes = findDerivedCycleNodes(components);
    let externalOriginCount = 0;
    let derivedCount = 0;
    let maxChainLength = 0;

    for (const k of components) {
      const ref = k.componentRef;
      if (!k.componentDigest || !DIGEST_RE.test(k.componentDigest)) {
        blockers.push(`component-digest-missing:${ref}`);
      }
      if (!ORIGIN_KINDS.has(k.originKind)) {
        blockers.push(`origin-unknown:${ref}:${k.originKind}`);
      }
      if (EXTERNAL_ORIGINS.has(k.originKind)) {
        externalOriginCount += 1;
        if (!k.originRef) blockers.push(`origin-ref-missing:${ref}`);
        if (!k.acquisitionRef) blockers.push(`acquisition-ref-missing:${ref}`);
        if (!k.licenseRef) blockers.push(`license-ref-missing:${ref}`);
        if (k.derivedFromRefs && k.derivedFromRefs.length > 0) {
          blockers.push(`external-claims-derived:${ref}`);
        }
      }
      if (k.originKind === 'manual-entry') {
        if (!k.attestationRef) blockers.push(`attestation-missing:${ref}`);
        if (!k.originRef) blockers.push(`origin-ref-missing:${ref}`);
      }
      if (k.originKind === 'derived') {
        derivedCount += 1;
        const from = k.derivedFromRefs ?? [];
        if (from.length === 0) blockers.push(`derived-from-missing:${ref}`);
        for (const f of from) {
          if (f === ref) blockers.push(`derived-from-self:${ref}`);
          else if (!declaredSet.has(f)) {
            blockers.push(`derived-from-outside-packet:${ref}:${f}`);
          }
        }
        if (cycleNodes.has(ref)) blockers.push(`derived-cycle:${ref}`);
        if (k.acquisitionRef) blockers.push(`derived-claims-acquisition:${ref}`);
      }
      if (k.originKind !== 'derived') {
        if (!k.originDigest || !DIGEST_RE.test(k.originDigest)) {
          blockers.push(`origin-digest-missing:${ref}`);
        }
        if (!k.acquiredAt) {
          blockers.push(`acquired-at-missing:${ref}`);
        } else {
          const atMs = parseTime(k.acquiredAt, `acquiredAt:${ref}`);
          if (atMs > nowMs) blockers.push(`acquired-in-future:${ref}`);
          else if (c.maxAcquisitionAgeHours != null &&
                   nowMs - atMs > c.maxAcquisitionAgeHours * 3600_000) {
            blockers.push(`acquisition-stale:${ref}`);
          }
        }
      }

      const steps = k.steps ?? [];
      maxChainLength = Math.max(maxChainLength, steps.length);
      if (steps.length === 0) {
        blockers.push(`chain-empty:${ref}`);
        continue;
      }
      if (c.maxChainLengthAllowed != null && steps.length > c.maxChainLengthAllowed) {
        blockers.push(
          `chain-length-exceeded:${ref}:${steps.length}>${c.maxChainLengthAllowed}`);
      }
      let prevOutput: string | null = null;
      let prevAtMs: number | null = null;
      steps.forEach((s, i) => {
        if (s.seq !== i) blockers.push(`step-seq-gap:${ref}:${i}!=${s.seq}`);
        if (!STEP_KINDS.has(s.kind)) {
          blockers.push(`unknown-step-kind:${ref}:${s.kind}`);
        }
        if (!s.actor) blockers.push(`step-actor-missing:${ref}:${s.seq}`);
        if (!s.evidenceRef) blockers.push(`step-evidence-missing:${ref}:${s.seq}`);
        if (!s.outputDigest || !DIGEST_RE.test(s.outputDigest)) {
          blockers.push(`step-output-digest-missing:${ref}:${s.seq}`);
        }
        const atMs = parseTime(s.at, `stepAt:${ref}:${s.seq}`);
        if (atMs > nowMs) blockers.push(`step-in-future:${ref}:${s.seq}`);
        if (prevAtMs != null && atMs < prevAtMs) {
          blockers.push(`step-time-backwards:${ref}:${s.seq}`);
        }
        prevAtMs = atMs;
        if (i === 0) {
          if (s.kind !== 'acquire') blockers.push(`chain-first-not-acquire:${ref}`);
          if (k.originKind !== 'derived' && k.originDigest &&
              s.outputDigest !== k.originDigest) {
            blockers.push(`chain-head-not-origin:${ref}`);
          }
        } else {
          if (!s.inputDigest || !DIGEST_RE.test(s.inputDigest)) {
            blockers.push(`step-input-digest-missing:${ref}:${s.seq}`);
          } else if (prevOutput != null && s.inputDigest !== prevOutput) {
            blockers.push(`chain-break:${ref}:${s.seq}`);
          }
          if (s.kind === 'transform' && s.inputDigest &&
              s.outputDigest === s.inputDigest) {
            blockers.push(`transform-no-change:${ref}:${s.seq}`);
          }
          if ((s.kind === 'verify' || s.kind === 'package') && s.inputDigest &&
              s.outputDigest !== s.inputDigest) {
            blockers.push(`${s.kind}-changed-digest:${ref}:${s.seq}`);
          }
          if (s.kind === 'acquire') {
            blockers.push(`chain-acquire-not-first:${ref}:${s.seq}`);
          }
        }
        prevOutput = s.outputDigest ?? null;
      });
      const last = steps[steps.length - 1];
      if (k.componentDigest && last.outputDigest !== k.componentDigest) {
        blockers.push(`component-digest-mismatch:${ref}`);
      }
    }

    const provenanceCheck = computeSendPacketProvenanceCheck(c);
    if (c.declaredProvenanceCheck != null &&
        c.declaredProvenanceCheck !== provenanceCheck) {
      blockers.push('provenance-check-mismatch');
    }
    const label = (c.provenanceLabel ?? '').toLowerCase();
    if (FORBIDDEN_LABELS.some((f) => label.includes(f)) ||
        FORBIDDEN_VALUES.some((f) => label.includes(f))) {
      blockers.push('label-forbidden');
    }

    let scopeShortfall: number | null = null;
    if (c.provenanceDoorCount == null) blockers.push('provenance-scope-not-injected');
    else if (!Number.isInteger(c.provenanceDoorCount) || c.provenanceDoorCount < 0) {
      blockers.push(`bad-provenance-door-count:${c.provenanceDoorCount}`);
    } else if (c.requiredDoorCount != null &&
               c.provenanceDoorCount < c.requiredDoorCount) {
      scopeShortfall = c.requiredDoorCount - c.provenanceDoorCount;
      blockers.push(`provenance-scope-exceeded:shortfall-${scopeShortfall}`);
    }
    if (c.provenanceFor === 'user-ai' && !c.membershipDeliveryRef) {
      blockers.push('user-ai-provenance-without-membership-delivery');
    }
    if ((c.priority === 'high' || c.priority === 'critical') &&
        (!c.verifierId || c.verifierId === c.preparedBy)) {
      blockers.push('verifier-not-independent');
    }
    const expMs = parseTime(c.reportExpiresAt, 'reportExpiresAt');
    if (expMs <= nowMs) blockers.push('provenance-expired');
    else if (expMs - nowMs <= config.dueSoonHours * 3600_000) warnings.push('due-soon');
    if (c.partial) blockers.push(`partial-remaining:${c.remainingCount ?? 'unknown'}`);
    if (c.effectiveAt && parseTime(c.effectiveAt, 'effectiveAt') > nowMs) {
      blockers.push('awaiting-effective');
    }
    if (c.objectionRef) blockers.push('objection-open');
    let verdict = 'provenance-ready';
    if (c.supersededByRef || c.recalledRef) verdict = 'moot';
    else if (blockers.length > 0) verdict = 'provenance-blocked';
    if (verdict === 'moot') blockers.push('moot');
    return {
      provenanceCaseId: c.provenanceCaseId,
      packetRef: c.packetRef,
      verdict,
      blockers,
      warnings,
      componentCount: components.length,
      externalOriginCount,
      derivedCount,
      maxChainLength,
      provenanceCheck,
      scopeShortfall,
    };
  });
  if (cases.length === 0) {
    return {
      results, provenanceClear: [], passed: false,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }
  const clear = config.enabled
    ? results.filter((r) => r.verdict === 'provenance-ready')
        .map((r) => r.provenanceCaseId)
    : [];
  return {
    results,
    provenanceClear: clear,
    passed: clear.length === results.length,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketProvenanceClear(
  summary: SendPacketProvenanceSummary,
): void {
  if (!summary.passed) throw new Error('send packet provenance not clear');
}
