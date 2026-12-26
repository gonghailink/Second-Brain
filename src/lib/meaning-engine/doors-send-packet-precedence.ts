// 意义引擎释放包优先序口径 · 真接线新功能片 (liudi-new-s3w149-1225, 2026-12-25)
//
// 建在释放包实到顺序(ordering)/屏障(barrier)片之旁:顺序管
// 声明名次与实到次序对不对版,屏障管一代人到齐没到齐,本片
// 管优先序约束本身——谁必须在谁之前释放、依赖图有没有环、
// 已释放集合违没违反约束、下一批谁就绪谁被堵:
// - 约束图判读:dependsOn 逐边核,自依赖/未知依赖/重复边逐件
//   点名;环检测逐件点名 cycle-member,成环整案恒不通过,
//   不许靠声明拓扑序冒充无环。
// - 释放合规:已释放包的每个前置必须已释放且释放次序在前,
//   前置未释放判 released-before-prerequisite、前置次序在后
//   判 precedence-violated,逐边点名;释放次序须为 1..M 完整
//   置换(M=已释放数),重位/缺位逐件点名,未释放恒 null。
// - 就绪与被堵:未释放且前置全已释放者为 ready(可下一批),
//   前置未齐者 blocked 并报缺几个前置;就绪数/被堵数重算,
//   声明就绪集逐件对版,多报少报逐件点名不采信自报。
// - 层级与关键路径:无前置为第 0 层,层级=前置最大层+1 逐件
//   重算(成环恒 null 不垫);关键路径长=最大层+1,同层件数
//   如实报;maxDepth/maxFanIn 未注入恒 null 不判定,注入超限
//   逐件点名;声明层级/关键路径逐数对版。
// - 时刻分账:释放时刻不得未来、不得早于备包、不得早于任一
//   前置的释放时刻(早于前置判 released-before-prereq-time);
//   未释放却有释放时刻/已释放无时刻逐件点名。
// - 观察独立:观察人不得是备包人,证据/go 引用齐,摘要 64 位
//   十六进制、门数 1..上限;空批恒不通过,packetRef 重复抛,
//   单批超上限整批恒挡分批;声称已发出/已送达直接抛。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读
//   照常,precedenceClear 恒空、passed 恒 false、断言抛。
//   优先序判读 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本优先序模型内在册案 0 个,真数未翻。
// 本片只判读释放包优先序,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export interface SendPacketPrecedenceConfig {
  enabled: boolean;
  maxDoorCount: number;
  maxBatchPackets: number;
  /** 层级上限,未注入恒 null 不判定。 */
  maxDepth: number | null;
  /** 单件前置数上限,未注入恒 null 不判定。 */
  maxFanIn: number | null;
}

export const DEFAULT_SEND_PACKET_PRECEDENCE_CONFIG: SendPacketPrecedenceConfig = {
  enabled: false,
  maxDoorCount: 208,
  maxBatchPackets: 500,
  maxDepth: null,
  maxFanIn: null,
};

export const SEND_PACKET_PRECEDENCE_SNAPSHOT = {
  snapshotAt: '2026-12-25T19:02:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  delivered: 0,
  chainClosed: 0,
  deliveredFlag: false,
  accepted: false,
  price: null,
} as const;

export interface SendPacketPrecedencePacket {
  packetRef: string;
  packetDigest: string;
  doorCount: number;
  /** 必须先于本包释放的前置包引用。 */
  dependsOn: string[];
  /** 释放次序 1..M;未释放恒 null,不垫位。 */
  releasePosition: number | null;
  preparedAt: string;
  releasedAt: string | null;
}

export interface SendPacketPrecedenceCase {
  precedenceCaseId: string;
  preparedBy: string;
  observedBy: string;
  observedAt: string;
  evidenceRef: string;
  goDecisionRef: string;
  packets: SendPacketPrecedencePacket[];
  claimedReady: string[] | null;
  claimedCriticalPath: number | null;
  claimedLevels: Record<string, number> | null;
  claimedAcyclic: boolean;
  claimedSent: boolean;
  claimedDelivered: boolean;
}

export interface SendPacketPrecedenceFinding {
  code: string;
  packetRef: string | null;
  detail: string;
}

export interface SendPacketPrecedenceResult {
  precedenceCaseId: string;
  packetCount: number;
  releasedCount: number;
  edgeCount: number;
  cyclic: boolean;
  cycleMembers: string[];
  ready: string[];
  blocked: { packetRef: string; missingPrerequisites: number }[];
  levels: Record<string, number | null>;
  criticalPath: number | null;
  maxLevelWidth: number | null;
  findings: SendPacketPrecedenceFinding[];
  clear: boolean;
}

export interface SendPacketPrecedenceSummary {
  results: SendPacketPrecedenceResult[];
  precedenceClear: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/;

function parseTime(v: string | null): number | null {
  if (v === null) return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : null;
}

export function evaluateSendPacketPrecedence(
  c: SendPacketPrecedenceCase,
  now: string,
  config: SendPacketPrecedenceConfig = DEFAULT_SEND_PACKET_PRECEDENCE_CONFIG,
): SendPacketPrecedenceResult {
  if (c.claimedSent || c.claimedDelivered) {
    throw new Error('precedence judgement is not sent/delivered');
  }
  const findings: SendPacketPrecedenceFinding[] = [];
  const add = (code: string, packetRef: string | null, detail: string) =>
    findings.push({ code, packetRef, detail });
  const nowMs = parseTime(now);
  if (nowMs === null) throw new Error('bad now');
  const packets = c.packets;
  const n = packets.length;
  const byRef = new Map<string, SendPacketPrecedencePacket>();
  for (const p of packets) {
    if (byRef.has(p.packetRef)) throw new Error(`duplicate packetRef ${p.packetRef}`);
    byRef.set(p.packetRef, p);
  }
  if (n === 0) add('empty-batch', null, '空批恒不通过');
  if (n > config.maxBatchPackets) add('batch-too-large', null, `单批 ${n} 超上限 ${config.maxBatchPackets} 须分批`);
  if (!c.evidenceRef) add('missing-evidence', null, '观察证据缺失');
  if (!c.goDecisionRef) add('missing-go-ref', null, '上游 go 引用缺失');
  if (c.observedBy === c.preparedBy) add('self-observed', null, '观察人不得是备包人');
  const observedMs = parseTime(c.observedAt);
  if (observedMs === null || observedMs > nowMs) add('bad-observed-at', null, '观察时刻坏或在未来');

  // 边核查:自依赖/未知/重复逐件点名,合法边入图
  const deps = new Map<string, string[]>();
  let edgeCount = 0;
  for (const p of packets) {
    if (!DIGEST_RE.test(p.packetDigest)) add('bad-digest', p.packetRef, '摘要须 64 位十六进制');
    if (!Number.isInteger(p.doorCount) || p.doorCount < 1 || p.doorCount > config.maxDoorCount) {
      add('bad-door-count', p.packetRef, `门数 ${p.doorCount} 越界`);
    }
    const seen = new Set<string>();
    const legal: string[] = [];
    for (const d of p.dependsOn) {
      if (d === p.packetRef) { add('self-dependency', p.packetRef, '不得依赖自己'); continue; }
      if (!byRef.has(d)) { add('unknown-prerequisite', p.packetRef, `前置 ${d} 不在本批`); continue; }
      if (seen.has(d)) { add('duplicate-edge', p.packetRef, `前置 ${d} 重复登记`); continue; }
      seen.add(d);
      legal.push(d);
    }
    deps.set(p.packetRef, legal);
    edgeCount += legal.length;
    if (config.maxFanIn !== null && legal.length > config.maxFanIn) {
      add('fan-in-excess', p.packetRef, `前置 ${legal.length} 超上限 ${config.maxFanIn}`);
    }
  }

  // 环检测(Kahn):剥不掉者为环成员
  const indeg = new Map<string, number>();
  const dependents = new Map<string, string[]>();
  for (const p of packets) { indeg.set(p.packetRef, (deps.get(p.packetRef) ?? []).length); dependents.set(p.packetRef, []); }
  for (const p of packets) for (const d of deps.get(p.packetRef) ?? []) dependents.get(d)?.push(p.packetRef);
  const queue = packets.filter((p) => indeg.get(p.packetRef) === 0).map((p) => p.packetRef);
  const topo: string[] = [];
  while (queue.length) {
    const ref = queue.shift() as string;
    topo.push(ref);
    for (const dep of dependents.get(ref) ?? []) {
      indeg.set(dep, (indeg.get(dep) as number) - 1);
      if (indeg.get(dep) === 0) queue.push(dep);
    }
  }
  const cycleMembers = packets.map((p) => p.packetRef).filter((r) => !topo.includes(r)).sort();
  const cyclic = cycleMembers.length > 0;
  for (const ref of cycleMembers) add('cycle-member', ref, '在依赖环内,优先序无解');
  if (c.claimedAcyclic && cyclic) throw new Error('claimed acyclic but cycle exists');

  // 层级与关键路径(成环恒 null)
  const levels: Record<string, number | null> = {};
  let criticalPath: number | null = null;
  let maxLevelWidth: number | null = null;
  if (!cyclic && n > 0) {
    for (const ref of topo) {
      const ds = deps.get(ref) ?? [];
      levels[ref] = ds.length === 0 ? 0 : Math.max(...ds.map((d) => levels[d] as number)) + 1;
    }
    criticalPath = Math.max(...Object.values(levels).map((v) => v as number)) + 1;
    const width = new Map<number, number>();
    for (const v of Object.values(levels)) width.set(v as number, (width.get(v as number) ?? 0) + 1);
    maxLevelWidth = Math.max(...width.values());
    if (config.maxDepth !== null) {
      for (const p of packets) {
        if ((levels[p.packetRef] as number) > config.maxDepth) {
          add('depth-excess', p.packetRef, `层级 ${levels[p.packetRef]} 超上限 ${config.maxDepth}`);
        }
      }
    }
  } else {
    for (const p of packets) levels[p.packetRef] = null;
  }

  // 释放次序置换 + 时刻 + 约束合规
  const released = packets.filter((p) => p.releasePosition !== null);
  const m = released.length;
  const posSeen = new Map<number, string>();
  for (const p of packets) {
    const preparedMs = parseTime(p.preparedAt);
    if (preparedMs === null || preparedMs > nowMs) add('bad-prepared-at', p.packetRef, '备包时刻坏或在未来');
    if (p.releasePosition === null) {
      if (p.releasedAt !== null) add('release-time-without-position', p.packetRef, '有释放时刻却无释放次序');
      continue;
    }
    if (!Number.isInteger(p.releasePosition) || p.releasePosition < 1 || p.releasePosition > m) {
      add('position-out-of-range', p.packetRef, `释放次序 ${p.releasePosition} 不在 1..${m}`);
    } else if (posSeen.has(p.releasePosition)) {
      add('duplicate-position', p.packetRef, `释放次序 ${p.releasePosition} 与 ${posSeen.get(p.releasePosition)} 重位`);
    } else posSeen.set(p.releasePosition, p.packetRef);
    const releasedMs = parseTime(p.releasedAt);
    if (releasedMs === null) add('missing-released-at', p.packetRef, '已释放却无释放时刻');
    else {
      if (releasedMs > nowMs) add('released-in-future', p.packetRef, '释放时刻在未来');
      if (preparedMs !== null && releasedMs < preparedMs) add('released-before-prepared', p.packetRef, '释放早于备包');
    }
    for (const d of deps.get(p.packetRef) ?? []) {
      const pre = byRef.get(d) as SendPacketPrecedencePacket;
      if (pre.releasePosition === null) {
        add('released-before-prerequisite', p.packetRef, `前置 ${d} 未释放本包已释放`);
      } else if (pre.releasePosition > p.releasePosition) {
        add('precedence-violated', p.packetRef, `前置 ${d} 次序 ${pre.releasePosition} 在本包 ${p.releasePosition} 之后`);
      }
      const preMs = parseTime(pre.releasedAt);
      if (releasedMs !== null && preMs !== null && releasedMs < preMs) {
        add('released-before-prereq-time', p.packetRef, `释放时刻早于前置 ${d}`);
      }
    }
  }
  for (let pos = 1; pos <= m; pos++) {
    if (!posSeen.has(pos)) add('missing-position', null, `释放次序 ${pos} 缺位`);
  }

  // 就绪与被堵重算
  const ready: string[] = [];
  const blocked: { packetRef: string; missingPrerequisites: number }[] = [];
  for (const p of packets) {
    if (p.releasePosition !== null) continue;
    const missing = (deps.get(p.packetRef) ?? [])
      .filter((d) => (byRef.get(d) as SendPacketPrecedencePacket).releasePosition === null).length;
    if (missing === 0) ready.push(p.packetRef);
    else blocked.push({ packetRef: p.packetRef, missingPrerequisites: missing });
  }
  ready.sort();
  blocked.sort((a, b) => a.packetRef.localeCompare(b.packetRef));

  // 声明对版
  if (c.claimedReady !== null) {
    const claimed = new Set(c.claimedReady);
    for (const r of ready) if (!claimed.has(r)) add('claimed-ready-missing', r, '实算就绪声明漏报');
    for (const r of claimed) if (!ready.includes(r)) add('claimed-ready-extra', r, '声明就绪实算不就绪');
  }
  if (c.claimedCriticalPath !== null && c.claimedCriticalPath !== criticalPath) {
    add('claimed-critical-path-mismatch', null, `声明关键路径 ${c.claimedCriticalPath} 实算 ${criticalPath}`);
  }
  if (c.claimedLevels !== null) {
    for (const [ref, lv] of Object.entries(c.claimedLevels)) {
      if (!(ref in levels)) add('claimed-level-unknown', ref, '声明层级引用不在本批');
      else if (levels[ref] !== lv) add('claimed-level-mismatch', ref, `声明层级 ${lv} 实算 ${levels[ref]}`);
    }
  }

  return {
    precedenceCaseId: c.precedenceCaseId,
    packetCount: n,
    releasedCount: m,
    edgeCount,
    cyclic,
    cycleMembers,
    ready,
    blocked,
    levels,
    criticalPath,
    maxLevelWidth,
    findings,
    clear: findings.length === 0,
  };
}

export function summarizeSendPacketPrecedence(
  cases: SendPacketPrecedenceCase[],
  now: string,
  config: SendPacketPrecedenceConfig = DEFAULT_SEND_PACKET_PRECEDENCE_CONFIG,
): SendPacketPrecedenceSummary {
  const results = cases.map((c) => evaluateSendPacketPrecedence(c, now, config));
  if (!config.enabled || cases.length === 0) {
    return {
      results, precedenceClear: [], passed: false,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }
  const clear = results.filter((r) => r.clear).map((r) => r.precedenceCaseId);
  return {
    results,
    precedenceClear: clear,
    passed: clear.length === results.length,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSendPacketPrecedenceClear(
  summary: SendPacketPrecedenceSummary,
): void {
  if (!summary.passed) throw new Error('send packet precedence not clear');
}
