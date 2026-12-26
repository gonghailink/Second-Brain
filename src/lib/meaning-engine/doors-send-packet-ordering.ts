// 意义引擎释放包实到顺序口径 · 真接线新功能片 (liudi-new-s3w148-1225, 2026-12-25)
//
// 建在释放包排序(sequencing)/序号(sequence)片之旁:排序管
// 一批包凭什么排这个先后,序号管同流编号连续,本片管实到
// 顺序本身——声明名次与实际到达次序对不对版、倒置多少、
// 队头堵没堵、可按序释放的前缀到哪:
// - 置换对版:declaredRank 须为 1..N 的完整置换,重号/缺号/
//   越界逐件点名;observedPosition(实到次序)须为 1..M 完整
//   置换(M=已到数),重位/缺位逐件点名,未到恒 null 不垫位。
// - 倒置重算:逆序对逐对计数(inversions),参与倒置的包逐件
//   点名 out-of-order;位移 |实到-声明| 逐件重算,最大/平均
//   位移如实报;倒置率分母为可比对数,不足两件恒 null。
// - 队头阻塞:最小声明名次未到而其后已到者判 head-of-line-
//   blocked 并报被堵件数;可按序释放前缀(releasablePrefix)
//   只算从名次 1 起连续已到的段,前缀之后的已到不许跳放。
// - 迟到分账:deadlineAt 注入才判 late 并报迟到秒数,未注入
//   恒 null 不判定;到达时刻不得未来、不得早于备包时刻。
// - 门槛注入才判:maxInversions/maxDisplacement 未注入恒 null
//   不垫判定,注入后超限逐项点名;声明倒置数/最大位移/前缀
//   逐数对版,不符点名;自报 claimedInOrder 而实判有倒置
//   直接抛,不采信自报。声称已发出/已送达直接抛。
// - 观察独立:观察人不得是备包人,观察须时刻+证据、不得
//   未来;摘要 64 位十六进制、门数 1..上限;空批恒不通过,
//   packetRef 重复直接抛,单批超上限整批恒挡分批。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读
//   照常,orderingClear 恒空、passed 恒 false、断言抛。
//   顺序判读 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本顺序模型内在册案 0 个,真数未翻。
// 本片只判读释放包实到顺序,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export interface SendPacketOrderingConfig {
  enabled: boolean;
  maxDoorCount: number;
  maxBatchPackets: number;
  /** 倒置对上限,未注入恒 null 不判定。 */
  maxInversions: number | null;
  /** 单件位移上限,未注入恒 null 不判定。 */
  maxDisplacement: number | null;
}

export const DEFAULT_SEND_PACKET_ORDERING_CONFIG: SendPacketOrderingConfig = {
  enabled: false,
  maxDoorCount: 208,
  maxBatchPackets: 500,
  maxInversions: null,
  maxDisplacement: null,
};

export const SEND_PACKET_ORDERING_SNAPSHOT = {
  snapshotAt: '2026-12-25T19:01:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  delivered: 0,
  chainClosed: 0,
  deliveredFlag: false,
  accepted: false,
  price: null,
} as const;

export interface SendPacketOrderingPacket {
  packetRef: string;
  packetDigest: string;
  doorCount: number;
  declaredRank: number;
  /** 实到次序 1..M;未到恒 null,不垫位。 */
  observedPosition: number | null;
  preparedAt: string;
  arrivedAt: string | null;
  deadlineAt: string | null;
}

export interface SendPacketOrderingCase {
  orderingCaseId: string;
  preparedBy: string;
  observedBy: string;
  observedAt: string;
  evidenceRef: string;
  goDecisionRef: string;
  packets: SendPacketOrderingPacket[];
  claimedInversions: number | null;
  claimedMaxDisplacement: number | null;
  claimedReleasablePrefix: number | null;
  claimedInOrder: boolean;
  claimedSent: boolean;
  claimedDelivered: boolean;
}

export interface SendPacketOrderingFinding {
  code: string;
  packetRef: string | null;
  detail: string;
}

export interface SendPacketOrderingResult {
  orderingCaseId: string;
  packetCount: number;
  arrivedCount: number;
  inversions: number;
  inversionRate: number | null;
  maxDisplacement: number | null;
  meanDisplacement: number | null;
  releasablePrefix: number;
  blockedBehindHead: number;
  lateCount: number | null;
  maxLateSeconds: number | null;
  findings: SendPacketOrderingFinding[];
  clear: boolean;
}

export interface SendPacketOrderingSummary {
  results: SendPacketOrderingResult[];
  orderingClear: string[];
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

export function evaluateSendPacketOrdering(
  c: SendPacketOrderingCase,
  now: string,
  config: SendPacketOrderingConfig = DEFAULT_SEND_PACKET_ORDERING_CONFIG,
): SendPacketOrderingResult {
  if (c.claimedSent || c.claimedDelivered) {
    throw new Error('ordering judgement is not sent/delivered');
  }
  const findings: SendPacketOrderingFinding[] = [];
  const add = (code: string, packetRef: string | null, detail: string) =>
    findings.push({ code, packetRef, detail });
  const nowMs = parseTime(now);
  if (nowMs === null) throw new Error('bad now');
  const packets = c.packets;
  const n = packets.length;

  const refs = new Set<string>();
  for (const p of packets) {
    if (refs.has(p.packetRef)) throw new Error(`duplicate packetRef ${p.packetRef}`);
    refs.add(p.packetRef);
  }
  if (n === 0) add('empty-batch', null, '空批恒不通过');
  if (n > config.maxBatchPackets) add('batch-too-large', null, `单批 ${n} 超上限 ${config.maxBatchPackets} 须分批`);
  if (!c.evidenceRef) add('missing-evidence', null, '观察证据缺失');
  if (!c.goDecisionRef) add('missing-go-ref', null, '上游 go 引用缺失');
  if (c.observedBy === c.preparedBy) add('self-observed', null, '观察人不得是备包人');
  const observedMs = parseTime(c.observedAt);
  if (observedMs === null || observedMs > nowMs) add('bad-observed-at', null, '观察时刻坏或在未来');

  // 声明名次置换对版
  const rankSeen = new Map<number, string>();
  for (const p of packets) {
    if (!DIGEST_RE.test(p.packetDigest)) add('bad-digest', p.packetRef, '摘要须 64 位十六进制');
    if (!Number.isInteger(p.doorCount) || p.doorCount < 1 || p.doorCount > config.maxDoorCount) {
      add('bad-door-count', p.packetRef, `门数 ${p.doorCount} 越界`);
    }
    if (!Number.isInteger(p.declaredRank) || p.declaredRank < 1 || p.declaredRank > n) {
      add('rank-out-of-range', p.packetRef, `声明名次 ${p.declaredRank} 不在 1..${n}`);
    } else if (rankSeen.has(p.declaredRank)) {
      add('duplicate-rank', p.packetRef, `声明名次 ${p.declaredRank} 与 ${rankSeen.get(p.declaredRank)} 重号`);
    } else {
      rankSeen.set(p.declaredRank, p.packetRef);
    }
  }
  for (let r = 1; r <= n; r++) {
    if (!rankSeen.has(r)) add('missing-rank', null, `声明名次 ${r} 缺号`);
  }

  // 实到次序置换对版 + 时刻
  const arrived = packets.filter((p) => p.observedPosition !== null);
  const m = arrived.length;
  const posSeen = new Map<number, string>();
  for (const p of packets) {
    const preparedMs = parseTime(p.preparedAt);
    if (preparedMs === null || preparedMs > nowMs) add('bad-prepared-at', p.packetRef, '备包时刻坏或在未来');
    if (p.observedPosition === null) {
      if (p.arrivedAt !== null) add('arrival-without-position', p.packetRef, '有到达时刻却无实到次序');
      continue;
    }
    if (!Number.isInteger(p.observedPosition) || p.observedPosition < 1 || p.observedPosition > m) {
      add('position-out-of-range', p.packetRef, `实到次序 ${p.observedPosition} 不在 1..${m}`);
    } else if (posSeen.has(p.observedPosition)) {
      add('duplicate-position', p.packetRef, `实到次序 ${p.observedPosition} 与 ${posSeen.get(p.observedPosition)} 重位`);
    } else {
      posSeen.set(p.observedPosition, p.packetRef);
    }
    const arrivedMs = parseTime(p.arrivedAt);
    if (arrivedMs === null) add('missing-arrived-at', p.packetRef, '已到却无到达时刻');
    else {
      if (arrivedMs > nowMs) add('arrived-in-future', p.packetRef, '到达时刻在未来');
      if (preparedMs !== null && arrivedMs < preparedMs) add('arrived-before-prepared', p.packetRef, '到达早于备包');
    }
  }
  for (let pos = 1; pos <= m; pos++) {
    if (!posSeen.has(pos)) add('missing-position', null, `实到次序 ${pos} 缺位`);
  }

  // 倒置与位移重算(只算已到且名次合法者)
  const comparable = arrived.filter(
    (p) => Number.isInteger(p.declaredRank) && p.declaredRank >= 1 && p.declaredRank <= n
      && p.observedPosition !== null && p.observedPosition >= 1 && p.observedPosition <= m,
  );
  let inversions = 0;
  const inInversion = new Set<string>();
  for (let i = 0; i < comparable.length; i++) {
    for (let j = i + 1; j < comparable.length; j++) {
      const a = comparable[i];
      const b = comparable[j];
      const rankOrder = Math.sign(a.declaredRank - b.declaredRank);
      const posOrder = Math.sign((a.observedPosition as number) - (b.observedPosition as number));
      if (rankOrder !== 0 && posOrder !== 0 && rankOrder !== posOrder) {
        inversions++;
        inInversion.add(a.packetRef);
        inInversion.add(b.packetRef);
      }
    }
  }
  for (const ref of [...inInversion].sort()) {
    add('out-of-order', ref, '参与倒置对,实到次序与声明名次相反');
  }
  const pairs = (comparable.length * (comparable.length - 1)) / 2;
  const inversionRate = pairs > 0 ? inversions / pairs : null;
  const displacements = comparable.map((p) => Math.abs((p.observedPosition as number) - p.declaredRank));
  const maxDisplacement = displacements.length ? Math.max(...displacements) : null;
  const meanDisplacement = displacements.length
    ? displacements.reduce((s, d) => s + d, 0) / displacements.length
    : null;

  // 可按序释放前缀与队头阻塞
  const arrivedRanks = new Set(comparable.map((p) => p.declaredRank));
  let releasablePrefix = 0;
  while (arrivedRanks.has(releasablePrefix + 1)) releasablePrefix++;
  const blockedBehindHead = comparable.filter((p) => p.declaredRank > releasablePrefix).length;
  if (blockedBehindHead > 0 && releasablePrefix < n) {
    add('head-of-line-blocked', null,
      `名次 ${releasablePrefix + 1} 未到,其后已到 ${blockedBehindHead} 件被堵不许跳放`);
  }

  // 迟到分账:deadline 注入才判
  let lateCount: number | null = null;
  let maxLateSeconds: number | null = null;
  const withDeadline = arrived.filter((p) => p.deadlineAt !== null);
  if (withDeadline.length > 0) {
    lateCount = 0;
    maxLateSeconds = 0;
    for (const p of withDeadline) {
      const dl = parseTime(p.deadlineAt);
      const ar = parseTime(p.arrivedAt);
      if (dl === null) { add('bad-deadline', p.packetRef, '截止时刻坏'); continue; }
      if (ar !== null && ar > dl) {
        lateCount++;
        maxLateSeconds = Math.max(maxLateSeconds, Math.round((ar - dl) / 1000));
        add('late', p.packetRef, `迟到 ${Math.round((ar - dl) / 1000)}s`);
      }
    }
  }

  // 门槛注入才判
  if (config.maxInversions !== null && inversions > config.maxInversions) {
    add('inversions-excess', null, `倒置 ${inversions} 超上限 ${config.maxInversions}`);
  }
  if (config.maxDisplacement !== null && maxDisplacement !== null && maxDisplacement > config.maxDisplacement) {
    for (const p of comparable) {
      const d = Math.abs((p.observedPosition as number) - p.declaredRank);
      if (d > config.maxDisplacement) add('displacement-excess', p.packetRef, `位移 ${d} 超上限 ${config.maxDisplacement}`);
    }
  }

  // 声明对版
  if (c.claimedInversions !== null && c.claimedInversions !== inversions) {
    add('claimed-inversions-mismatch', null, `声明倒置 ${c.claimedInversions} 实算 ${inversions}`);
  }
  if (c.claimedMaxDisplacement !== null && c.claimedMaxDisplacement !== maxDisplacement) {
    add('claimed-displacement-mismatch', null, `声明最大位移 ${c.claimedMaxDisplacement} 实算 ${maxDisplacement}`);
  }
  if (c.claimedReleasablePrefix !== null && c.claimedReleasablePrefix !== releasablePrefix) {
    add('claimed-prefix-mismatch', null, `声明前缀 ${c.claimedReleasablePrefix} 实算 ${releasablePrefix}`);
  }
  if (c.claimedInOrder && inversions > 0) {
    throw new Error('claimed in-order but inversions exist');
  }

  return {
    orderingCaseId: c.orderingCaseId,
    packetCount: n,
    arrivedCount: m,
    inversions,
    inversionRate,
    maxDisplacement,
    meanDisplacement,
    releasablePrefix,
    blockedBehindHead,
    lateCount,
    maxLateSeconds,
    findings,
    clear: findings.length === 0,
  };
}

export function summarizeSendPacketOrdering(
  cases: SendPacketOrderingCase[],
  now: string,
  config: SendPacketOrderingConfig = DEFAULT_SEND_PACKET_ORDERING_CONFIG,
): SendPacketOrderingSummary {
  const results = cases.map((c) => evaluateSendPacketOrdering(c, now, config));
  if (!config.enabled || cases.length === 0) {
    return {
      results, orderingClear: [], passed: false,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }
  const clear = results.filter((r) => r.clear).map((r) => r.orderingCaseId);
  return {
    results,
    orderingClear: clear,
    passed: clear.length === results.length,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSendPacketOrderingClear(
  summary: SendPacketOrderingSummary,
): void {
  if (!summary.passed) throw new Error('send packet ordering not clear');
}
