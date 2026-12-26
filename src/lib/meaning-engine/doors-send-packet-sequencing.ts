// 意义引擎释放包排序口径 · 真接线新功能片 (liudi-new-s3w122-1225, 2026-12-25)
//
// 建在释放包序号/调度/路由片之旁:序号管同流编号秩序,调度管
// 时隙容量,本片管排序本身——一批包凭什么排这个先后、依赖
// 拓扑成不成立、优先级有没有插队、排序是否确定可复现:
// - 排序绑死包:每件须 sequencingCaseId+packetRef+packetDigest
//   (64 位十六进制)+doorCount+备包人+申请人+上游 go 引用;
//   摘要坏逐件点名,排序后摘要变了恒挡须重新排序。声称已
//   发出/已送达直接抛:排序只定先后,不等于已发出。
// - 排序键写死确定:依赖拓扑层级→优先级(critical>high>
//   normal>low)→deadline→备包时刻→packetRef,同输入恒同
//   输出;声明顺序(declaredRank)与实算不一致逐件点名
//   rank-mismatch,不挑好看的报。人工置顶(pin)只许指挥官
//   带理由+证据,非指挥官置顶恒挡,置顶不得越依赖。
// - 依赖拓扑:dependsOn 须全在批内,缺依赖逐件点名恒挡;
//   依赖成环逐件点名 cycle 恒挡;依赖层级按最长链算,被依赖
//   者恒排在依赖者之前,声明顺序违反依赖判 dependency-order。
// - 公平防饿死:同优先级按备包时刻先到先排;等待超饥饿线
//   (可配)逐件点名 starved 须提升或说明;低优先被高优先
//   连续越过超上限(可配)点名 overtaken,不无限期饿死。
// - 范围分账:full 门数须等于 doorCount,partial 未排序门数
//   如实报 remainingDoorCount 但整批恒不通过;单批超上限
//   (可配)整批恒挡分批;packetRef 重复直接抛不双计。
// - 排序人独立:排序人不得是备包人,排序须时刻+证据、不得
//   在未来;生效未到 awaiting-effective,异议未消恒挡,
//   取代/召回 moot,空批恒不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读
//   照常,sequencingClear 恒空、passed 恒 false、断言抛。
//   排序判读 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本排序模型内在册案 0 个,真数未翻。
// 本片只判读释放包排序,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketPriority = "critical" | "high" | "normal" | "low";

export interface SendPacketSequencingConfig {
  enabled: boolean;
  maxDoorCount: number;
  maxBatchPackets: number;
  /** 等待饥饿线(小时),可配。 */
  starvationHours: number;
  /** 低优先被越过上限,可配。 */
  maxOvertakes: number;
}

export const DEFAULT_SEND_PACKET_SEQUENCING_CONFIG: SendPacketSequencingConfig = {
  enabled: false,
  maxDoorCount: 208,
  maxBatchPackets: 500,
  starvationHours: 72,
  maxOvertakes: 20,
};

export const SEND_PACKET_SEQUENCING_SNAPSHOT = {
  readyDoors: 208,
  delivered: 0,
  chainClosed: 0,
  registeredCases: 0,
  deliveredFlag: false,
  accepted: false,
  price: null,
} as const;

export interface SendPacketSequencingCase {
  sequencingCaseId: string;
  packetRef: string;
  packetDigest: string;
  currentDigest?: string;
  doorCount: number;
  scope: "full" | "partial";
  sequencedDoorCount: number;
  preparedBy: string;
  applicant: string;
  goDecisionRef?: string;
  priority: SendPacketPriority;
  deadlineAt: string;
  preparedAt: string;
  dependsOn: string[];
  declaredRank: number;
  pinned?: boolean;
  pinBy?: string;
  pinReason?: string;
  pinEvidenceRef?: string;
  sequencedBy: string;
  sequencedAt: string;
  sequencingEvidenceRef?: string;
  effectiveAt?: string;
  objectionOpen?: boolean;
  superseded?: boolean;
  recalled?: boolean;
  claimedSent?: boolean;
  claimedDelivered?: boolean;
}

export type SendPacketSequencingVerdict =
  | "sequencing-clear"
  | "awaiting-effective"
  | "objection-open"
  | "moot"
  | "blocked";

export interface SendPacketSequencingResult {
  sequencingCaseId: string;
  packetRef: string;
  verdict: SendPacketSequencingVerdict;
  computedRank: number | null;
  dependencyLevel: number | null;
  remainingDoorCount: number;
  blockers: string[];
}

export interface SendPacketSequencingSummary {
  total: number;
  clear: number;
  blocked: number;
  orderedPacketRefs: string[];
  sequencingClear: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/;
const PRIORITY_WEIGHT: Record<SendPacketPriority, number> = {
  critical: 0,
  high: 1,
  normal: 2,
  low: 3,
};

function parseTime(v: string, field: string): number {
  const t = Date.parse(v);
  if (Number.isNaN(t)) throw new Error(`bad time ${field}: ${v}`);
  return t;
}

export function evaluateSendPacketSequencing(
  cases: SendPacketSequencingCase[],
  config: SendPacketSequencingConfig = DEFAULT_SEND_PACKET_SEQUENCING_CONFIG,
  now: string = new Date().toISOString(),
): { results: SendPacketSequencingResult[]; summary: SendPacketSequencingSummary } {
  if (config.maxDoorCount <= 0 || config.maxBatchPackets <= 0 || config.starvationHours <= 0 || config.maxOvertakes < 0)
    throw new Error("bad sequencing config");
  const nowMs = parseTime(now, "now");
  const seen = new Set<string>();
  for (const c of cases) {
    if (seen.has(c.packetRef)) throw new Error(`duplicate packetRef ${c.packetRef}`);
    seen.add(c.packetRef);
    if (c.claimedSent || c.claimedDelivered)
      throw new Error("sequencing is not sending: claimed sent/delivered");
  }
  const byRef = new Map(cases.map((c) => [c.packetRef, c]));

  // 依赖层级与环检测(DFS)
  const level = new Map<string, number>();
  const inCycle = new Set<string>();
  const state = new Map<string, number>(); // 1=visiting 2=done
  const visit = (ref: string, stack: string[]): number => {
    const s = state.get(ref);
    if (s === 2) return level.get(ref) ?? 0;
    if (s === 1) {
      for (const r of stack.slice(stack.indexOf(ref))) inCycle.add(r);
      return 0;
    }
    state.set(ref, 1);
    const c = byRef.get(ref)!;
    let lv = 0;
    for (const dep of c.dependsOn) {
      if (byRef.has(dep)) lv = Math.max(lv, visit(dep, [...stack, ref]) + 1);
    }
    state.set(ref, 2);
    level.set(ref, lv);
    return lv;
  };
  for (const c of cases) visit(c.packetRef, []);

  // 确定性排序:层级→优先级→deadline→备包→ref;置顶(合法)同层内提前
  const pinLegal = (c: SendPacketSequencingCase) =>
    !!c.pinned && c.pinBy === "commander" && !!c.pinReason && !!c.pinEvidenceRef;
  const sorted = [...cases].sort((a, b) => {
    const la = level.get(a.packetRef) ?? 0;
    const lb = level.get(b.packetRef) ?? 0;
    if (la !== lb) return la - lb;
    const pa = pinLegal(a) ? 0 : 1;
    const pb = pinLegal(b) ? 0 : 1;
    if (pa !== pb) return pa - pb;
    const w = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
    if (w !== 0) return w;
    const d = parseTime(a.deadlineAt, "deadlineAt") - parseTime(b.deadlineAt, "deadlineAt");
    if (d !== 0) return d;
    const p = parseTime(a.preparedAt, "preparedAt") - parseTime(b.preparedAt, "preparedAt");
    if (p !== 0) return p;
    return a.packetRef < b.packetRef ? -1 : 1;
  });
  const rank = new Map(sorted.map((c, i) => [c.packetRef, i + 1]));

  // 越过计数:排在前面且备包更晚、优先级更高者
  const overtakes = new Map<string, number>();
  for (const c of cases) {
    let n = 0;
    for (const o of cases) {
      if (o === c) continue;
      if ((rank.get(o.packetRef) ?? 0) < (rank.get(c.packetRef) ?? 0)
        && parseTime(o.preparedAt, "preparedAt") > parseTime(c.preparedAt, "preparedAt")
        && PRIORITY_WEIGHT[o.priority] < PRIORITY_WEIGHT[c.priority]) n++;
    }
    overtakes.set(c.packetRef, n);
  }

  const overBatch = cases.length > config.maxBatchPackets;
  const results: SendPacketSequencingResult[] = cases.map((c) => {
    const blockers: string[] = [];
    if (!DIGEST_RE.test(c.packetDigest)) blockers.push("bad-digest");
    if (c.currentDigest !== undefined && c.currentDigest !== c.packetDigest)
      blockers.push("digest-changed-resequence");
    if (!c.goDecisionRef) blockers.push("missing-go-decision");
    if (c.doorCount <= 0 || c.doorCount > config.maxDoorCount) blockers.push("door-count-out-of-range");
    if (c.scope === "full" && c.sequencedDoorCount !== c.doorCount) blockers.push("full-scope-mismatch");
    if (c.scope === "partial") blockers.push("partial-scope");
    if (overBatch) blockers.push("batch-too-large-split");
    for (const dep of c.dependsOn) {
      if (!byRef.has(dep)) blockers.push(`missing-dependency:${dep}`);
      else if ((rank.get(dep) ?? 0) > (rank.get(c.packetRef) ?? 0))
        blockers.push(`dependency-order:${dep}`);
      else if (c.declaredRank <= (byRef.get(dep)?.declaredRank ?? 0))
        blockers.push(`declared-dependency-order:${dep}`);
    }
    if (inCycle.has(c.packetRef)) blockers.push("dependency-cycle");
    if (c.declaredRank !== rank.get(c.packetRef)) blockers.push("rank-mismatch");
    if (c.pinned && !pinLegal(c)) blockers.push("pin-not-commander-or-no-evidence");
    const waitHours = (nowMs - parseTime(c.preparedAt, "preparedAt")) / 3600000;
    if (waitHours > config.starvationHours && c.priority !== "critical") blockers.push("starved");
    if ((overtakes.get(c.packetRef) ?? 0) > config.maxOvertakes) blockers.push("overtaken");
    if (c.sequencedBy === c.preparedBy) blockers.push("self-sequencing");
    if (!c.sequencingEvidenceRef) blockers.push("missing-sequencing-evidence");
    if (parseTime(c.sequencedAt, "sequencedAt") > nowMs) blockers.push("sequenced-in-future");
    if (parseTime(c.preparedAt, "preparedAt") > nowMs) blockers.push("prepared-in-future");

    let verdict: SendPacketSequencingVerdict;
    if (c.superseded || c.recalled) verdict = "moot";
    else if (blockers.length > 0) verdict = "blocked";
    else if (c.objectionOpen) verdict = "objection-open";
    else if (c.effectiveAt && parseTime(c.effectiveAt, "effectiveAt") > nowMs) verdict = "awaiting-effective";
    else verdict = "sequencing-clear";
    return {
      sequencingCaseId: c.sequencingCaseId,
      packetRef: c.packetRef,
      verdict,
      computedRank: rank.get(c.packetRef) ?? null,
      dependencyLevel: level.get(c.packetRef) ?? null,
      remainingDoorCount: Math.max(0, c.doorCount - c.sequencedDoorCount),
      blockers,
    };
  });

  const clearRefs = results.filter((r) => r.verdict === "sequencing-clear").map((r) => r.packetRef);
  const summary: SendPacketSequencingSummary = {
    total: cases.length,
    clear: clearRefs.length,
    blocked: results.filter((r) => r.verdict === "blocked").length,
    orderedPacketRefs: sorted.map((c) => c.packetRef),
    sequencingClear: config.enabled ? clearRefs : [],
    passed: config.enabled && cases.length > 0 && results.every((r) => r.verdict === "sequencing-clear"),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
  return { results, summary };
}

export function assertSendPacketSequencingPassed(
  summary: SendPacketSequencingSummary,
  config: SendPacketSequencingConfig = DEFAULT_SEND_PACKET_SEQUENCING_CONFIG,
): void {
  if (!config.enabled) throw new Error("send packet sequencing disabled (fail-closed)");
  if (!summary.passed) throw new Error("send packet sequencing not passed");
}
