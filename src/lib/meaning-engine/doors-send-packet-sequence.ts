// 意义引擎释放包序号口径 · 真接线新功能片 (liudi-new-s3w104-1225, 2026-12-25)
//
// 建在释放包防重/批准片之旁:防重管同内容同键不重复进队,批准管
// 谁能放行;本片管同一释放流内包的序号秩序——序号是下游按序消费、
// 缺包点名与续传定位的锚,不许重号、跳号、乱序冒充齐整:
// - 同流连续:每条 streamRef 内 sequence 须从基线下一号起逐一连续
//   (基线为已提交末号,未注入默认 0 即从 1 起);缺号逐号点名
//   missingSequences,缺口之后的包判 sequence-gap 恒挡,不许下游
//   跳过缺包先消费后面的包。基线之前的旧号判 stale-sequence 恒挡,
//   不拿重放旧包冒充新包。
// - 重号恒挡:同流同号出现两包,按备包时刻最早者为正本,其余判
//   duplicate-sequence 逐件点名;同号同摘要也不放行(重放走防重
//   幂等账,不在本片洗白)。
// - 时序同序:序号大者备包时刻不得早于序号小者,倒置判
//   out-of-order 逐件点名——序号与生成顺序对不上说明编号环节已乱,
//   不许只看号齐就放行。
// - 前驱链对版:非流首包须声明 predecessorPacketRef 指向同流紧邻
//   前一号的包,且 predecessorDigest 与前包摘要全等;指向错包、
//   跨流、摘要对不上、缺声明逐件点名恒挡。流首包(基线下一号)
//   不得声明前驱,声明了判 unexpected-predecessor。
// - 包形对版:摘要 64 位十六进制、门数 1..上限(可配)、备包人不缺、
//   备包时刻不在未来、有效期晚于备包;坏形逐件点名。自报已按序
//   (claimedInOrder)而实判非 in-order 直接抛,不采信自报。
// - 逐流汇总:包数/首末号/缺号清单/下一期望号(从基线起连续推进
//   到的下一号)/是否连续,一处可查;空批恒不通过,packetRef 重复
//   直接抛不双计,单批超上限(可配)整批恒挡分批。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读照常
//   出数,sequencedPackets 恒空、passed 恒 false、断言抛。
//   序号判读 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本序号模型内在册包 0 个,真数未翻。
// 本片只判读释放包序号,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export interface SendPacketSequenceConfig {
  /** 释放包序号开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 单包门数上限,可配。 */
  maxDoorCount: number;
  /** 单批包数上限,可配;超限整批恒挡分批。 */
  maxBatchPackets: number;
}

export const DEFAULT_SEND_PACKET_SEQUENCE_CONFIG: SendPacketSequenceConfig = {
  enabled: false,
  maxDoorCount: 208,
  maxBatchPackets: 500,
};

/** 释放包序号快照(2026-12-25 17:33 CST):208 门 ready,在册包 0 个,真数未翻。 */
export const SEND_PACKET_SEQUENCE_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:33:00+08:00',
  readyDoors: 208,
  registeredPackets: 0,
  sequencedPackets: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export interface SendPacketSequenceEntry {
  /** 包引用;批内唯一,重复直接抛。 */
  packetRef: string;
  /** 释放流引用;序号只在同流内判读,跨流互不影响。 */
  streamRef: string;
  /** 流内序号;正整数,从基线下一号起连续。 */
  sequence: number;
  /** 包摘要;64 位十六进制。 */
  packetDigest: string;
  /** 门数;1..上限。 */
  doorCount: number;
  /** 备包人;必填。 */
  preparedBy: string;
  /** 备包时刻 ISO;不得在未来,且须与序号同序。 */
  preparedAt: string;
  /** 包有效期 ISO;须晚于备包时刻。 */
  packetExpiresAt: string;
  /** 前驱包引用;非流首包须指向同流紧邻前一号的包。 */
  predecessorPacketRef?: string | null;
  /** 前驱包摘要;须与前驱包摘要全等。 */
  predecessorDigest?: string | null;
  /** 自报已按序;实判非 in-order 时直接抛,不采信自报。 */
  claimedInOrder?: boolean;
}

export type SendPacketSequenceState =
  | 'in-order'
  | 'duplicate-sequence'
  | 'sequence-gap'
  | 'stale-sequence'
  | 'out-of-order'
  | 'predecessor-mismatch'
  | 'invalid';

export interface SendPacketSequenceItem {
  packetRef: string;
  streamRef: string;
  sequence: number;
  state: SendPacketSequenceState;
  blockers: string[];
}

export interface SendPacketSequenceStreamSummary {
  streamRef: string;
  /** 已提交基线末号;未注入为 0。 */
  baselineSequence: number;
  packetCount: number;
  firstSequence: number | null;
  lastSequence: number | null;
  /** 基线之后到末号之间的缺号,逐号点名。 */
  missingSequences: number[];
  /** 从基线起连续推进后下一期望号;缺口处停住不跳。 */
  nextExpectedSequence: number;
  contiguous: boolean;
}

export interface SendPacketSequenceVerdict {
  items: SendPacketSequenceItem[];
  streams: SendPacketSequenceStreamSummary[];
  /** 开关开且全批按序无挡时才列包;关着恒空。 */
  sequencedPackets: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/i;

function parseTime(value: string, field: string): number {
  const t = Date.parse(value);
  if (Number.isNaN(t)) throw new Error(`invalid ${field}: ${value}`);
  return t;
}

export function evaluateSendPacketSequence(
  entries: SendPacketSequenceEntry[],
  nowIso: string,
  config: SendPacketSequenceConfig = DEFAULT_SEND_PACKET_SEQUENCE_CONFIG,
  baselines: Record<string, number> = {},
): SendPacketSequenceVerdict {
  const now = parseTime(nowIso, 'now');
  if (!Array.isArray(entries)) throw new Error('entries must be an array');
  for (const [stream, base] of Object.entries(baselines)) {
    if (!Number.isInteger(base) || base < 0) {
      throw new Error(`invalid baseline for ${stream}: ${base}`);
    }
  }
  const seenRefs = new Set<string>();
  for (const e of entries) {
    if (!e.packetRef) throw new Error('packetRef required');
    if (seenRefs.has(e.packetRef)) throw new Error(`duplicate packetRef: ${e.packetRef}`);
    seenRefs.add(e.packetRef);
  }
  const byRef = new Map(entries.map((e) => [e.packetRef, e]));

  const blockers = new Map<string, string[]>();
  const states = new Map<string, SendPacketSequenceState>();
  const add = (ref: string, b: string) => {
    const list = blockers.get(ref) ?? [];
    if (!list.includes(b)) list.push(b);
    blockers.set(ref, list);
  };
  for (const e of entries) {
    states.set(e.packetRef, 'in-order');
    blockers.set(e.packetRef, []);
  }
  const demote = (ref: string, state: SendPacketSequenceState) => {
    if (states.get(ref) === 'in-order') states.set(ref, state);
  };

  if (entries.length > config.maxBatchPackets) {
    for (const e of entries) add(e.packetRef, 'batch-over-limit');
  }

  // 包形对版
  const preparedMs = new Map<string, number>();
  for (const e of entries) {
    const prepared = parseTime(e.preparedAt, 'preparedAt');
    const expires = parseTime(e.packetExpiresAt, 'packetExpiresAt');
    preparedMs.set(e.packetRef, prepared);
    if (!e.streamRef) add(e.packetRef, 'missing-stream');
    if (!Number.isInteger(e.sequence) || e.sequence < 1) add(e.packetRef, 'bad-sequence');
    if (!DIGEST_RE.test(e.packetDigest ?? '')) add(e.packetRef, 'bad-digest');
    if (!e.preparedBy) add(e.packetRef, 'missing-preparer');
    if (!Number.isInteger(e.doorCount) || e.doorCount < 1 || e.doorCount > config.maxDoorCount) {
      add(e.packetRef, 'bad-door-count');
    }
    if (prepared > now) add(e.packetRef, 'prepared-in-future');
    if (expires <= prepared) add(e.packetRef, 'expiry-not-after-prepared');
  }

  // 逐流判读
  const streams: SendPacketSequenceStreamSummary[] = [];
  const byStream = new Map<string, SendPacketSequenceEntry[]>();
  for (const e of entries) {
    if (!e.streamRef) continue;
    const list = byStream.get(e.streamRef) ?? [];
    list.push(e);
    byStream.set(e.streamRef, list);
  }

  for (const [streamRef, list] of byStream) {
    const baseline = baselines[streamRef] ?? 0;
    const valid = list.filter((e) => Number.isInteger(e.sequence) && e.sequence >= 1);
    const sorted = [...valid].sort(
      (a, b) =>
        a.sequence - b.sequence ||
        (preparedMs.get(a.packetRef) ?? 0) - (preparedMs.get(b.packetRef) ?? 0),
    );

    // 旧号重放
    for (const e of sorted) {
      if (e.sequence <= baseline) {
        demote(e.packetRef, 'stale-sequence');
        add(e.packetRef, 'sequence-not-after-baseline');
      }
    }

    // 重号:同号最早备包者为正本,其余 duplicate-sequence
    const bySeq = new Map<number, SendPacketSequenceEntry[]>();
    for (const e of sorted) {
      const group = bySeq.get(e.sequence) ?? [];
      group.push(e);
      bySeq.set(e.sequence, group);
    }
    for (const group of bySeq.values()) {
      for (const e of group.slice(1)) {
        demote(e.packetRef, 'duplicate-sequence');
        add(e.packetRef, 'duplicate-sequence');
      }
    }

    // 缺号与连续推进
    const present = new Set(
      sorted.filter((e) => e.sequence > baseline).map((e) => e.sequence),
    );
    const lastSequence = present.size > 0 ? Math.max(...present) : null;
    const missingSequences: number[] = [];
    if (lastSequence != null) {
      for (let s = baseline + 1; s <= lastSequence; s++) {
        if (!present.has(s)) missingSequences.push(s);
      }
    }
    let nextExpectedSequence = baseline + 1;
    while (present.has(nextExpectedSequence)) nextExpectedSequence++;
    const firstMissing = missingSequences[0];
    if (firstMissing != null) {
      for (const e of sorted) {
        if (e.sequence > firstMissing) {
          demote(e.packetRef, 'sequence-gap');
          add(e.packetRef, `sequence-gap-before:${firstMissing}`);
        }
      }
    }

    // 时序同序:正本链上备包时刻不得倒置
    const canonicalChain = [...bySeq.values()].map((g) => g[0]).sort((a, b) => a.sequence - b.sequence);
    for (let i = 1; i < canonicalChain.length; i++) {
      const prev = canonicalChain[i - 1];
      const cur = canonicalChain[i];
      if ((preparedMs.get(cur.packetRef) ?? 0) < (preparedMs.get(prev.packetRef) ?? 0)) {
        demote(cur.packetRef, 'out-of-order');
        add(cur.packetRef, 'prepared-before-predecessor-sequence');
      }
    }

    // 前驱链对版
    for (const e of sorted) {
      if (!Number.isInteger(e.sequence) || e.sequence < 1) continue;
      if (e.sequence === baseline + 1) {
        if (e.predecessorPacketRef != null || e.predecessorDigest != null) {
          demote(e.packetRef, 'predecessor-mismatch');
          add(e.packetRef, 'unexpected-predecessor');
        }
        continue;
      }
      if (e.sequence <= baseline) continue;
      const prevGroup = bySeq.get(e.sequence - 1);
      if (!prevGroup) continue; // 缺口已由 sequence-gap 点名,不重复归因
      const prev = prevGroup[0];
      if (!e.predecessorPacketRef) {
        demote(e.packetRef, 'predecessor-mismatch');
        add(e.packetRef, 'missing-predecessor');
      } else if (e.predecessorPacketRef !== prev.packetRef) {
        demote(e.packetRef, 'predecessor-mismatch');
        const declared = byRef.get(e.predecessorPacketRef);
        add(
          e.packetRef,
          declared && declared.streamRef !== streamRef
            ? 'predecessor-cross-stream'
            : 'predecessor-not-immediate-prior',
        );
      } else if ((e.predecessorDigest ?? '').toLowerCase() !== prev.packetDigest.toLowerCase()) {
        demote(e.packetRef, 'predecessor-mismatch');
        add(e.packetRef, 'predecessor-digest-mismatch');
      }
    }

    const seqs = sorted.map((e) => e.sequence);
    streams.push({
      streamRef,
      baselineSequence: baseline,
      packetCount: list.length,
      firstSequence: seqs.length > 0 ? Math.min(...seqs) : null,
      lastSequence: seqs.length > 0 ? Math.max(...seqs) : null,
      missingSequences,
      nextExpectedSequence,
      contiguous: missingSequences.length === 0 && present.size > 0,
    });
  }
  streams.sort((a, b) => a.streamRef.localeCompare(b.streamRef));

  // 包形挡因落 invalid(序号类具体判读保留)
  for (const e of entries) {
    const list = blockers.get(e.packetRef) ?? [];
    const shapeBlockers = list.filter(
      (b) =>
        !b.startsWith('sequence-gap-before:') &&
        ![
          'duplicate-sequence',
          'sequence-not-after-baseline',
          'prepared-before-predecessor-sequence',
          'unexpected-predecessor',
          'missing-predecessor',
          'predecessor-cross-stream',
          'predecessor-not-immediate-prior',
          'predecessor-digest-mismatch',
        ].includes(b),
    );
    if (shapeBlockers.length > 0 && states.get(e.packetRef) === 'in-order') {
      states.set(e.packetRef, 'invalid');
    }
    if (e.claimedInOrder && states.get(e.packetRef) !== 'in-order') {
      throw new Error(`claimedInOrder but judged ${states.get(e.packetRef)}: ${e.packetRef}`);
    }
  }

  const items: SendPacketSequenceItem[] = entries.map((e) => ({
    packetRef: e.packetRef,
    streamRef: e.streamRef,
    sequence: e.sequence,
    state: states.get(e.packetRef) ?? 'invalid',
    blockers: blockers.get(e.packetRef) ?? [],
  }));
  const allInOrder =
    items.length > 0 && items.every((i) => i.state === 'in-order' && i.blockers.length === 0);
  const passed = config.enabled && allInOrder;
  return {
    items,
    streams,
    sequencedPackets: passed ? items.map((i) => i.packetRef) : [],
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketSequenceInOrder(
  entries: SendPacketSequenceEntry[],
  nowIso: string,
  config: SendPacketSequenceConfig = DEFAULT_SEND_PACKET_SEQUENCE_CONFIG,
  baselines: Record<string, number> = {},
): SendPacketSequenceVerdict {
  const verdict = evaluateSendPacketSequence(entries, nowIso, config, baselines);
  if (!verdict.passed) {
    const blocked = verdict.items
      .filter((i) => i.state !== 'in-order' || i.blockers.length > 0)
      .map((i) => `${i.packetRef}:${i.state}[${i.blockers.join(',')}]`)
      .join(' ');
    throw new Error(`send packet sequence not in order: ${blocked || 'empty batch or disabled'}`);
  }
  return verdict;
}
