// 意义引擎释放包防重口径 · 真接线新功能片 (liudi-new-s3w103-1225, 2026-12-25)
//
// 建在释放包批准/撤销/召回片之旁:那些管批准、撤下与召回;本片管
// 释放包进队前防重——同一内容、同一幂等键、同一范围的包不许重复
// 进队重复发出:
// - 内容防重:packetDigest(64 位十六进制)相同即同内容,按备包时刻
//   最早者为正本,其余逐件点名 duplicate-content 恒挡,不拿换个
//   packetRef 冒充新包。
// - 幂等键防重:idempotencyKey 必填;同键同摘要判 duplicate-submission
//   (重试重放),只留正本;同键异摘要判 key-conflict,同键全部恒挡,
//   不许一键两包。
// - 范围防重:同一 scopeRef 在防重窗(可配)内出现异摘要包,且未声明
//   supersedesPacketRef 指向先前包,判 scope-conflict 逐件点名恒挡;
//   声明替代且指向存在的先前包才放行,自替代/指向不存在恒挡。
// - 包形对版:门数 1..上限(可配),doorRefs 若给须与 doorCount 全等
//   且不重复;备包时刻不得在未来,包有效期须晚于备包;摘要坏/键缺/
//   范围缺逐件点名恒挡。声称已唯一(claimedUnique)而实判重复直接抛,
//   不拿自报代替判读。
// - 批量逐态计数+正本/重复/冲突逐件点名,空批恒不通过,packetRef
//   重复直接抛不双计。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读照常
//   出数,uniquePackets 恒空、passed 恒 false、断言抛。
//   防重判读 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本防重模型内在册包 0 个,真数未翻。
// 本片只判读释放包防重,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export interface SendPacketDedupConfig {
  /** 释放包防重开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 同范围异摘要防重窗(小时),可配。 */
  dedupWindowHours: number;
  /** 单包门数上限,可配。 */
  maxDoorCount: number;
  /** 单批包数上限,可配;超限整批恒挡分批。 */
  maxBatchPackets: number;
}

export const DEFAULT_SEND_PACKET_DEDUP_CONFIG: SendPacketDedupConfig = {
  enabled: false,
  dedupWindowHours: 72,
  maxDoorCount: 208,
  maxBatchPackets: 500,
};

/** 释放包防重快照(2026-12-25 17:31 CST):208 门 ready,在册包 0 个,真数未翻。 */
export const SEND_PACKET_DEDUP_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:31:00+08:00',
  readyDoors: 208,
  registeredPackets: 0,
  uniquePackets: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export interface SendPacketDedupEntry {
  /** 包引用;批内唯一,重复直接抛。 */
  packetRef: string;
  /** 包摘要;64 位十六进制,同摘要即同内容。 */
  packetDigest: string;
  /** 范围引用;同范围防重判读键。 */
  scopeRef: string;
  /** 门数;1..上限。 */
  doorCount: number;
  /** 门清单;若给须与 doorCount 全等且不重复。 */
  doorRefs?: string[] | null;
  /** 幂等键;必填,同键只许一包。 */
  idempotencyKey?: string | null;
  /** 备包人;必填。 */
  preparedBy: string;
  /** 备包时刻 ISO;不得在未来。 */
  preparedAt: string;
  /** 包有效期 ISO;须晚于备包时刻。 */
  packetExpiresAt: string;
  /** 声明替代的先前包引用;同范围异摘要放行须指向存在的先前包。 */
  supersedesPacketRef?: string | null;
  /** 自报已唯一;实判重复时直接抛,不采信自报。 */
  claimedUnique?: boolean;
}

export type SendPacketDedupState =
  | 'unique'
  | 'duplicate-content'
  | 'duplicate-submission'
  | 'key-conflict'
  | 'scope-conflict'
  | 'invalid';

export interface SendPacketDedupItem {
  packetRef: string;
  state: SendPacketDedupState;
  /** 正本包引用;重复/冲突时指向正本,正本自身为自身。 */
  canonicalPacketRef: string | null;
  blockers: string[];
}

export interface SendPacketDedupVerdict {
  items: SendPacketDedupItem[];
  /** 开关开且全批唯一无挡时才列正本包;关着恒空。 */
  uniquePackets: string[];
  duplicatePackets: string[];
  conflictPackets: string[];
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

export function evaluateSendPacketDedup(
  entries: SendPacketDedupEntry[],
  nowIso: string,
  config: SendPacketDedupConfig = DEFAULT_SEND_PACKET_DEDUP_CONFIG,
): SendPacketDedupVerdict {
  const now = parseTime(nowIso, 'now');
  if (!Array.isArray(entries)) throw new Error('entries must be an array');
  const seenRefs = new Set<string>();
  for (const e of entries) {
    if (!e.packetRef) throw new Error('packetRef required');
    if (seenRefs.has(e.packetRef)) throw new Error(`duplicate packetRef: ${e.packetRef}`);
    seenRefs.add(e.packetRef);
  }

  const blockers = new Map<string, string[]>();
  const states = new Map<string, SendPacketDedupState>();
  const canonical = new Map<string, string | null>();
  const add = (ref: string, b: string) => {
    const list = blockers.get(ref) ?? [];
    if (!list.includes(b)) list.push(b);
    blockers.set(ref, list);
  };
  for (const e of entries) {
    states.set(e.packetRef, 'unique');
    canonical.set(e.packetRef, e.packetRef);
    blockers.set(e.packetRef, []);
  }

  if (entries.length > config.maxBatchPackets) {
    for (const e of entries) add(e.packetRef, 'batch-over-limit');
  }

  // 包形对版
  const preparedMs = new Map<string, number>();
  for (const e of entries) {
    const prepared = parseTime(e.preparedAt, 'preparedAt');
    const expires = parseTime(e.packetExpiresAt, 'packetExpiresAt');
    preparedMs.set(e.packetRef, prepared);
    if (!DIGEST_RE.test(e.packetDigest ?? '')) add(e.packetRef, 'bad-digest');
    if (!e.scopeRef) add(e.packetRef, 'missing-scope');
    if (!e.idempotencyKey) add(e.packetRef, 'missing-idempotency-key');
    if (!e.preparedBy) add(e.packetRef, 'missing-preparer');
    if (!Number.isInteger(e.doorCount) || e.doorCount < 1 || e.doorCount > config.maxDoorCount) {
      add(e.packetRef, 'bad-door-count');
    }
    if (e.doorRefs != null) {
      if (e.doorRefs.length !== e.doorCount) add(e.packetRef, 'door-refs-count-mismatch');
      if (new Set(e.doorRefs).size !== e.doorRefs.length) add(e.packetRef, 'door-refs-duplicate');
    }
    if (prepared > now) add(e.packetRef, 'prepared-in-future');
    if (expires <= prepared) add(e.packetRef, 'expiry-not-after-prepared');
    if (e.supersedesPacketRef != null) {
      if (e.supersedesPacketRef === e.packetRef) add(e.packetRef, 'self-supersede');
      else if (!seenRefs.has(e.supersedesPacketRef)) add(e.packetRef, 'supersedes-unknown-packet');
    }
  }

  const byPrepared = [...entries].sort(
    (a, b) => (preparedMs.get(a.packetRef) ?? 0) - (preparedMs.get(b.packetRef) ?? 0),
  );

  // 幂等键:同键异摘要全挡;同键同摘要后到者 duplicate-submission
  const byKey = new Map<string, SendPacketDedupEntry[]>();
  for (const e of byPrepared) {
    if (!e.idempotencyKey) continue;
    const list = byKey.get(e.idempotencyKey) ?? [];
    list.push(e);
    byKey.set(e.idempotencyKey, list);
  }
  for (const list of byKey.values()) {
    if (list.length < 2) continue;
    const digests = new Set(list.map((e) => e.packetDigest.toLowerCase()));
    if (digests.size > 1) {
      for (const e of list) {
        states.set(e.packetRef, 'key-conflict');
        canonical.set(e.packetRef, list[0].packetRef);
        add(e.packetRef, 'idempotency-key-conflict');
      }
    } else {
      for (const e of list.slice(1)) {
        if (states.get(e.packetRef) === 'unique') states.set(e.packetRef, 'duplicate-submission');
        canonical.set(e.packetRef, list[0].packetRef);
        add(e.packetRef, 'duplicate-submission');
      }
    }
  }

  // 内容:同摘要后到者 duplicate-content(键冲突态不覆盖)
  const byDigest = new Map<string, SendPacketDedupEntry[]>();
  for (const e of byPrepared) {
    if (!DIGEST_RE.test(e.packetDigest ?? '')) continue;
    const key = e.packetDigest.toLowerCase();
    const list = byDigest.get(key) ?? [];
    list.push(e);
    byDigest.set(key, list);
  }
  for (const list of byDigest.values()) {
    for (const e of list.slice(1)) {
      if (states.get(e.packetRef) === 'unique') states.set(e.packetRef, 'duplicate-content');
      if (canonical.get(e.packetRef) === e.packetRef) canonical.set(e.packetRef, list[0].packetRef);
      add(e.packetRef, 'duplicate-content');
    }
  }

  // 范围:防重窗内同范围异摘要且未声明替代先前包 -> scope-conflict
  const windowMs = config.dedupWindowHours * 3600_000;
  for (let i = 0; i < byPrepared.length; i++) {
    const e = byPrepared[i];
    if (!e.scopeRef) continue;
    for (let j = 0; j < i; j++) {
      const prior = byPrepared[j];
      if (prior.scopeRef !== e.scopeRef) continue;
      if (prior.packetDigest.toLowerCase() === e.packetDigest.toLowerCase()) continue;
      const gap = (preparedMs.get(e.packetRef) ?? 0) - (preparedMs.get(prior.packetRef) ?? 0);
      if (gap > windowMs) continue;
      if (e.supersedesPacketRef === prior.packetRef) continue;
      if (states.get(e.packetRef) === 'unique') states.set(e.packetRef, 'scope-conflict');
      if (canonical.get(e.packetRef) === e.packetRef) canonical.set(e.packetRef, prior.packetRef);
      add(e.packetRef, 'scope-conflict-without-supersede');
      break;
    }
  }

  // 包形挡因落 invalid(重复/冲突态保留更具体判读)
  for (const e of entries) {
    const list = blockers.get(e.packetRef) ?? [];
    const shapeBlockers = list.filter(
      (b) => !['duplicate-content', 'duplicate-submission', 'idempotency-key-conflict', 'scope-conflict-without-supersede'].includes(b),
    );
    if (shapeBlockers.length > 0 && states.get(e.packetRef) === 'unique') {
      states.set(e.packetRef, 'invalid');
    }
    if (e.claimedUnique && states.get(e.packetRef) !== 'unique') {
      throw new Error(`claimedUnique but judged ${states.get(e.packetRef)}: ${e.packetRef}`);
    }
  }

  const items: SendPacketDedupItem[] = entries.map((e) => ({
    packetRef: e.packetRef,
    state: states.get(e.packetRef) ?? 'invalid',
    canonicalPacketRef: canonical.get(e.packetRef) ?? null,
    blockers: blockers.get(e.packetRef) ?? [],
  }));
  const allUnique = items.length > 0 && items.every((i) => i.state === 'unique' && i.blockers.length === 0);
  const passed = config.enabled && allUnique;
  return {
    items,
    uniquePackets: passed ? items.map((i) => i.packetRef) : [],
    duplicatePackets: items
      .filter((i) => i.state === 'duplicate-content' || i.state === 'duplicate-submission')
      .map((i) => i.packetRef),
    conflictPackets: items
      .filter((i) => i.state === 'key-conflict' || i.state === 'scope-conflict')
      .map((i) => i.packetRef),
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketDedupUnique(
  entries: SendPacketDedupEntry[],
  nowIso: string,
  config: SendPacketDedupConfig = DEFAULT_SEND_PACKET_DEDUP_CONFIG,
): SendPacketDedupVerdict {
  const verdict = evaluateSendPacketDedup(entries, nowIso, config);
  if (!verdict.passed) {
    const blocked = verdict.items
      .filter((i) => i.state !== 'unique' || i.blockers.length > 0)
      .map((i) => `${i.packetRef}:${i.state}[${i.blockers.join(',')}]`)
      .join(' ');
    throw new Error(`send packet dedup not unique: ${blocked || 'empty batch or disabled'}`);
  }
  return verdict;
}
