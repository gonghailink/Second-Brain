// 意义引擎释放包同步口径 · 真接线新功能片 (liudi-new-s3w141-1225, 2026-12-25)
//
// 建在释放包复制/镜像片之上:复制管增量日志应用到哪、
// 镜像管全量逐门全等,本片管端点间同步本身——谁是源、
// 各端版本走到哪、落后几版、同版摘要冲不冲突、双向都
// 改了谁裁、同步水位退没退、待同步积压多少,同步完不
// 等于已真发出:
// - 同步绑死包:每案须 syncCaseId+packetRef+packetDigest
//   (64 位)+currentDigest 全等+doorCount+备包人+申请人
//   +上游 go 引用+复制引用;摘要变恒挡须重同步,无复制
//   引用恒挡不许凭空同步。声称已发出/已送达直接抛。
// - 端点与方向先行:endpointCount 必须注入且 >=2——单
//   端点不是同步是自言自语,未注入/不足恒挡不垫判定;
//   声明数与实数不符点名。方向必须注入:one-way 恰一源
//   其余 target,two-way 恰一源其余 peer,无源/双源逐件
//   点名;源端版本即权威头版本。
// - 落后逐端重算:behind=源版本-端版本,声明落后不符
//   点名;端版本越界(超源/负/非整数)恒挡——目标比源
//   还新是未登记的私改。maxBehindVersions 未注入恒
//   null 不垫判定,超限逐端点名 stale-endpoint。追平端
//   摘要须等于包摘要,不同即 diverged-endpoint;落后端
//   摘要等于包摘要判 digest-ahead-mismatch(声称追平
//   却报落后)。
// - 冲突不静默覆盖:同版本摘要互异判 version-conflict
//   逐组点名;双向同步两端都越过水位且摘要互异判
//   concurrent-edit——两边都改了不许悄悄选边。冲突无
//   resolutionRef 恒挡 unhandled-conflict,有引用仍报
//   conflict-open 不冒充已裁。冲突策略必须注入,未注入
//   恒挡;last-writer-wins 是静默覆盖,无指挥官引用恒
//   挡 lww-without-commander,有引用明标警告露出。
// - 水位与积压:同步水位 syncWatermarkVersion 不得超源
//   版本,不得低于上一水位——水位回退 watermark-
//   regressed 恒挡,退水位等于重放旧账。待同步积压逐端
//   outbound+inbound 合计重算对版,未声明恒 null;有积
//   压须 syncRef 在途引用,无引用 unhandled-pending 恒
//   挡,有引用明标 sync-pending 不冒充已同步完。
//   maxPendingEntries 未注入恒 null,超限 pending-excess
//   点名。墓碑(删除标记)逐端合计对版,有墓碑须
//   tombstoneRef 留存引用,无引用恒挡——删了不留痕等于
//   复活风险。端点标签冒充权限恒挡——同步不放行,权限
//   走会员系统接总线接口;credential/raw-secret/
//   raw-user-data 标签恒挡。
// - 新鲜度:lastSyncAt 不得未来;maxSyncAgeSeconds 注入
//   才判 sync-stale,未注入恒 null 不垫判定。来源分账:
//   同步人不得是备包人,须时刻+证据不得未来;high/
//   critical 核同步人独立。结果有效期必填,过期
//   sync-expired 恒挡须重同步,临近 dueSoon。重同步有
//   界:须上一同步引用+成因,次数封顶可配。partial 剩
//   余如实报整批恒不通过;幂等唯一、同包一笔未终态;
//   生效未到 awaiting-effective,异议恒挡,取代/召回
//   moot,空批不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着判读
//   照常、syncClear 恒空、passed 恒 false、断言抛。
//   同步 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本模型在册同步案 0 个,真数未翻。
// 本片只判读释放包同步案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketSyncPriority = 'normal' | 'high' | 'critical';
export type SendPacketResyncCause =
  | 'endpoint-count-change'
  | 'content-change'
  | 'conflict-resolution'
  | 'commander-order';
export type SendPacketEndpointRole = 'source' | 'target' | 'peer';
export type SendPacketSyncDirection = 'one-way' | 'two-way';
export type SendPacketConflictPolicy =
  | 'manual'
  | 'source-wins'
  | 'target-wins'
  | 'last-writer-wins';

export interface SendPacketSyncConfig {
  enabled: boolean;
  maxEntries: number;
  maxEndpoints: number;
  maxResyncs: number;
  dueSoonHours: number;
}

export const DEFAULT_SEND_PACKET_SYNC_CONFIG: SendPacketSyncConfig = {
  enabled: false,
  maxEntries: 500,
  maxEndpoints: 32,
  maxResyncs: 3,
  dueSoonHours: 2,
};

export const SEND_PACKET_SYNC_SNAPSHOT = {
  snapshotAt: '2026-12-25T18:45:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  syncClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

const FORBIDDEN_LABELS = ['permission', 'route', 'membership', 'sensitivity', 'audience'];
const FORBIDDEN_VALUES = ['credential', 'raw-secret', 'raw-user-data'];
const DIGEST_RE = /^[0-9a-f]{64}$/;

export interface SendPacketSyncEndpoint {
  endpointId: string;
  /** 端点号,从 0 起连续。 */
  index: number;
  role: SendPacketEndpointRole;
  /** 本端已同步到的包版本;源端版本即权威头。 */
  version: number;
  /** 声明落后版数;未声明不判。 */
  declaredBehindVersions?: number | null;
  /** 本端内容摘要;追平须等于包摘要。 */
  digest?: string | null;
  /** 待发出/待接收条数;积压合计重算。 */
  pendingOutbound?: number;
  pendingInbound?: number;
  /** 删除墓碑数;有墓碑须留存引用。 */
  tombstoneCount?: number;
  /** 上次同步时刻;不得未来。 */
  lastSyncAt?: string | null;
  /** 端点标签;冒充权限/凭证恒挡。 */
  endpointLabel?: string | null;
  /** 冲突裁定引用;冲突端无此引用恒挡。 */
  resolutionRef?: string | null;
}

export interface SendPacketSyncCase {
  syncCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  doorCount: number;
  preparedBy: string;
  requestedBy: string;
  goDecisionRef?: string | null;
  replicationRef?: string | null;
  priority: SendPacketSyncPriority;
  /** 同步方向;未注入恒挡不垫。 */
  direction?: SendPacketSyncDirection | null;
  /** 冲突策略;未注入恒挡,LWW 须指挥官引用。 */
  conflictPolicy?: SendPacketConflictPolicy | null;
  commanderRef?: string | null;
  /** 声明端点数;未注入恒挡。 */
  endpointCount?: number | null;
  endpoints: SendPacketSyncEndpoint[];
  /** 同步水位版本;不得超源、不得回退。 */
  syncWatermarkVersion?: number | null;
  previousWatermarkVersion?: number | null;
  /** 落后上限(版);未注入恒 null 不判定。 */
  maxBehindVersions?: number | null;
  /** 积压上限(条);未注入恒 null。 */
  maxPendingEntries?: number | null;
  /** 同步新鲜度上限(秒);未注入恒 null。 */
  maxSyncAgeSeconds?: number | null;
  /** 在途同步引用;有积压时必填。 */
  syncRef?: string | null;
  /** 墓碑留存引用;有墓碑时必填。 */
  tombstoneRef?: string | null;
  /** 声明积压合计;未声明恒 null。 */
  declaredPendingEntries?: number | null;
  /** 声明墓碑合计;未声明恒 null。 */
  declaredTombstones?: number | null;
  syncedBy: string;
  syncedAt: string;
  syncEvidenceRef?: string | null;
  syncExpiresAt: string;
  verifierId?: string | null;
  resyncCount?: number;
  previousSyncRef?: string | null;
  resyncCause?: SendPacketResyncCause | null;
  partial?: boolean;
  remainingCount?: number;
  effectiveAt?: string | null;
  objectionRef?: string | null;
  supersededByRef?: string | null;
  recalledRef?: string | null;
  idempotencyKey: string;
  claimedSent?: boolean;
  claimedDelivered?: boolean;
}

export interface SendPacketSyncResult {
  syncCaseId: string;
  packetRef: string;
  verdict: string;
  blockers: string[];
  warnings: string[];
  sourceEndpointId: string | null;
  sourceVersion: number | null;
  caughtUpEndpointCount: number;
  behindEndpointIds: string[];
  conflictedEndpointIds: string[];
  totalPendingEntries: number;
  totalTombstones: number;
  maxBehindVersions: number | null;
}

export interface SendPacketSyncSummary {
  results: SendPacketSyncResult[];
  syncClear: string[];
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

export function summarizeSendPacketSync(
  cases: SendPacketSyncCase[],
  now: string,
  config: SendPacketSyncConfig = DEFAULT_SEND_PACKET_SYNC_CONFIG,
): SendPacketSyncSummary {
  const nowMs = parseTime(now, 'now');
  if (cases.length > config.maxEntries) throw new Error('too many sync cases');
  const seenIdem = new Set<string>();
  const seenPacket = new Set<string>();
  const results: SendPacketSyncResult[] = cases.map((c) => {
    if (c.claimedSent || c.claimedDelivered) {
      throw new Error(`sync case ${c.syncCaseId} claims sent/delivered`);
    }
    const blockers: string[] = [];
    const warnings: string[] = [];
    if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) blockers.push('packet-digest-missing');
    if (c.currentDigest !== c.packetDigest) blockers.push('digest-changed');
    if (!c.goDecisionRef) blockers.push('go-ref-missing');
    if (!c.replicationRef) blockers.push('replication-ref-missing');
    if (!c.direction) blockers.push('direction-not-injected');
    if (!c.conflictPolicy) blockers.push('conflict-policy-not-injected');
    if (c.conflictPolicy === 'last-writer-wins') {
      if (!c.commanderRef) blockers.push('lww-without-commander');
      else warnings.push('lww-silent-overwrite-exposed');
    }
    if (c.endpointCount == null) blockers.push('endpoint-count-not-injected');
    else if (c.endpointCount < 2) blockers.push('endpoint-count-too-few');
    else if (c.endpointCount !== c.endpoints.length) blockers.push('endpoint-count-mismatch');
    if (c.endpoints.length > config.maxEndpoints) blockers.push('too-many-endpoints');
    if (seenIdem.has(c.idempotencyKey)) blockers.push('idempotency-duplicate');
    seenIdem.add(c.idempotencyKey);
    if (seenPacket.has(c.packetRef)) blockers.push('packet-duplicate-open');
    seenPacket.add(c.packetRef);

    const sources = c.endpoints.filter((e) => e.role === 'source');
    if (sources.length === 0) blockers.push('source-missing');
    if (sources.length > 1) blockers.push(`source-multiple:${sources.map((e) => e.endpointId).join(',')}`);
    const source = sources.length === 1 ? sources[0] : null;
    const sourceVersion = source && Number.isInteger(source.version) ? source.version : null;
    if (c.direction === 'one-way' && c.endpoints.some((e) => e.role === 'peer')) {
      blockers.push('peer-in-one-way');
    }
    if (c.direction === 'two-way' && c.endpoints.some((e) => e.role === 'target')) {
      blockers.push('target-in-two-way');
    }

    const indices = c.endpoints.map((e) => e.index).sort((a, b) => a - b);
    indices.forEach((v, i) => { if (v !== i) blockers.push(`endpoint-index-gap:${i}`); });
    const ids = new Set<string>();
    for (const e of c.endpoints) {
      if (ids.has(e.endpointId)) blockers.push(`endpoint-duplicate:${e.endpointId}`);
      ids.add(e.endpointId);
      const label = (e.endpointLabel ?? '').toLowerCase();
      if (FORBIDDEN_LABELS.some((f) => label.includes(f)) || FORBIDDEN_VALUES.some((f) => label.includes(f))) {
        blockers.push(`label-forbidden:${e.endpointId}`);
      }
    }

    // 冲突:同版本摘要互异
    const conflicted = new Set<string>();
    const byVersion = new Map<number, SendPacketSyncEndpoint[]>();
    for (const e of c.endpoints) {
      const g = byVersion.get(e.version) ?? [];
      g.push(e); byVersion.set(e.version, g);
    }
    for (const [version, g] of byVersion) {
      const digests = new Set(g.map((e) => e.digest).filter(Boolean));
      if (digests.size > 1) {
        g.forEach((e) => conflicted.add(e.endpointId));
        blockers.push(`version-conflict:v${version}:${g.map((e) => e.endpointId).join(',')}`);
      }
    }
    // 双向并发编辑:两端都越过水位且摘要互异
    if (c.direction === 'two-way' && c.syncWatermarkVersion != null) {
      const advanced = c.endpoints.filter(
        (e) => e.role !== 'source' && e.version > (c.syncWatermarkVersion as number) &&
          e.digest && e.digest !== c.packetDigest,
      );
      for (const e of advanced) {
        if (!conflicted.has(e.endpointId)) {
          conflicted.add(e.endpointId);
          blockers.push(`concurrent-edit:${e.endpointId}`);
        }
      }
    }

    const behind: string[] = [];
    let caughtUp = 0;
    let totalPending = 0;
    let totalTombstones = 0;
    for (const e of c.endpoints) {
      let ok = true;
      if (!Number.isInteger(e.version) || e.version < 0 ||
          (sourceVersion != null && e.version > sourceVersion)) {
        blockers.push(`version-out-of-range:${e.endpointId}`); ok = false;
      }
      const behindBy = sourceVersion != null ? sourceVersion - e.version : 0;
      if (behindBy > 0) behind.push(e.endpointId);
      if (e.declaredBehindVersions != null && e.declaredBehindVersions !== behindBy) {
        blockers.push(`declared-behind-mismatch:${e.endpointId}`); ok = false;
      }
      if (c.maxBehindVersions != null && behindBy > c.maxBehindVersions) {
        blockers.push(`stale-endpoint:${e.endpointId}`); ok = false;
      }
      if (!e.digest || !DIGEST_RE.test(e.digest)) {
        blockers.push(`digest-missing:${e.endpointId}`); ok = false;
      } else if (behindBy === 0 && e.digest !== c.packetDigest) {
        if (!conflicted.has(e.endpointId)) blockers.push(`diverged-endpoint:${e.endpointId}`);
        ok = false;
      } else if (behindBy > 0 && e.digest === c.packetDigest) {
        blockers.push(`digest-ahead-mismatch:${e.endpointId}`); ok = false;
      }
      const pending = (e.pendingOutbound ?? 0) + (e.pendingInbound ?? 0);
      if (pending < 0 || !Number.isInteger(pending)) {
        blockers.push(`pending-bad:${e.endpointId}`); ok = false;
      } else totalPending += pending;
      const tomb = e.tombstoneCount ?? 0;
      if (tomb < 0 || !Number.isInteger(tomb)) {
        blockers.push(`tombstone-bad:${e.endpointId}`); ok = false;
      } else totalTombstones += tomb;
      if (e.lastSyncAt) {
        const t = parseTime(e.lastSyncAt, 'lastSyncAt');
        if (t > nowMs) { blockers.push(`last-sync-in-future:${e.endpointId}`); ok = false; }
        else if (c.maxSyncAgeSeconds != null && (nowMs - t) / 1000 > c.maxSyncAgeSeconds) {
          blockers.push(`sync-stale:${e.endpointId}`); ok = false;
        }
      }
      if (conflicted.has(e.endpointId)) {
        ok = false;
        if (!e.resolutionRef) blockers.push(`unhandled-conflict:${e.endpointId}`);
        else warnings.push(`conflict-open:${e.endpointId}`);
      }
      if (ok && behindBy === 0) caughtUp += 1;
    }
    if (behind.length > 0) warnings.push(`behind:${behind.join(',')}`);
    if (c.syncWatermarkVersion != null) {
      if (sourceVersion != null && c.syncWatermarkVersion > sourceVersion) {
        blockers.push('watermark-beyond-source');
      }
      if (c.previousWatermarkVersion != null &&
          c.syncWatermarkVersion < c.previousWatermarkVersion) {
        blockers.push('watermark-regressed');
      }
    }
    if (totalPending > 0) {
      if (!c.syncRef) blockers.push('unhandled-pending');
      else warnings.push(`sync-pending:${totalPending}`);
    }
    if (c.maxPendingEntries != null && totalPending > c.maxPendingEntries) {
      blockers.push('pending-excess');
    }
    if (c.declaredPendingEntries != null && c.declaredPendingEntries !== totalPending) {
      blockers.push('declared-pending-mismatch');
    }
    if (totalTombstones > 0 && !c.tombstoneRef) blockers.push('tombstone-ref-missing');
    if (c.declaredTombstones != null && c.declaredTombstones !== totalTombstones) {
      blockers.push('declared-tombstones-mismatch');
    }
    if (c.syncedBy === c.preparedBy) blockers.push('self-sync');
    if (!c.syncEvidenceRef) blockers.push('evidence-missing');
    if (parseTime(c.syncedAt, 'syncedAt') > nowMs) blockers.push('synced-in-future');
    if ((c.priority === 'high' || c.priority === 'critical') &&
        (!c.verifierId || c.verifierId === c.syncedBy || c.verifierId === c.preparedBy)) {
      blockers.push('verifier-not-independent');
    }
    const expMs = parseTime(c.syncExpiresAt, 'syncExpiresAt');
    if (expMs <= nowMs) blockers.push('sync-expired');
    else if (expMs - nowMs <= config.dueSoonHours * 3600_000) warnings.push('due-soon');
    const reCount = c.resyncCount ?? 0;
    if (reCount > config.maxResyncs) blockers.push('resync-cap-exceeded');
    if (reCount > 0 && (!c.previousSyncRef || !c.resyncCause)) {
      blockers.push('resync-ref-or-cause-missing');
    }
    if (c.partial) blockers.push(`partial-remaining:${c.remainingCount ?? 'unknown'}`);
    if (c.effectiveAt && parseTime(c.effectiveAt, 'effectiveAt') > nowMs) blockers.push('awaiting-effective');
    if (c.objectionRef) blockers.push('objection-open');
    let verdict = 'sync-ready';
    if (c.supersededByRef || c.recalledRef) verdict = 'moot';
    else if (blockers.length > 0) verdict = 'sync-blocked';
    if (verdict === 'moot') blockers.push('moot');
    return {
      syncCaseId: c.syncCaseId,
      packetRef: c.packetRef,
      verdict,
      blockers,
      warnings,
      sourceEndpointId: source ? source.endpointId : null,
      sourceVersion,
      caughtUpEndpointCount: caughtUp,
      behindEndpointIds: behind,
      conflictedEndpointIds: [...conflicted],
      totalPendingEntries: totalPending,
      totalTombstones,
      maxBehindVersions: c.maxBehindVersions ?? null,
    };
  });
  if (cases.length === 0) {
    return { results, syncClear: [], passed: false, delivered: false, accepted: false, price: null, chainClosed: false };
  }
  const clear = config.enabled
    ? results.filter((r) => r.verdict === 'sync-ready').map((r) => r.syncCaseId)
    : [];
  return {
    results,
    syncClear: clear,
    passed: config.enabled && results.every((r) => r.verdict === 'sync-ready'),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketSyncClear(
  cases: SendPacketSyncCase[],
  now: string,
  config: SendPacketSyncConfig = DEFAULT_SEND_PACKET_SYNC_CONFIG,
): void {
  const s = summarizeSendPacketSync(cases, now, config);
  if (!s.passed) throw new Error('send packet sync not clear (default-off or blocked)');
}
