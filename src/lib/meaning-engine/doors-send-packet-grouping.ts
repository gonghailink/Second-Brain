// 意义引擎释放包分组口径 · 真接线新功能片 (liudi-new-s3w133-1225, 2026-12-25)
//
// 建在释放包分面/过滤/排序/检索片之上:分面管每面每值挂
// 几扇门,本片管分组本身——门按什么键切成哪几组、每门进
// 哪组、有没有漏门重门、组大小失不失衡,分完不等于已真
// 发出:
// - 分组绑死包:每案须 groupingCaseId+packetRef+packetDigest
//   (64 位)+currentDigest 全等+doorCount+备包人+申请人+上游
//   go 引用+分面引用;摘要变恒挡须重分组,无分面引用恒挡不
//   许凭空分组。声称已发出/已送达直接抛。
// - 分组键有账:键只认 domain/region/language/format/source/
//   quality/freshness-band 七类,至少一键、至多 maxKeys 键,
//   重复键逐件点名;permission/route/membership/sensitivity/
//   audience 键冒充权限恒挡——分组不放行,权限走会员系统接
//   总线接口;credential/raw-secret/raw-user-data 值恒挡。
//   键值词表未注入恒挡不垫判定,未注册键值逐件点名。
// - 切分逐门重算对账:按每门键值元组重算应入组,声明组员
//   与重算不符/漏门/组外门/跨组重复门/空组/重复组逐件点
//   名;组键元组重复(两组同键)恒挡不许一键两组。缺任一键
//   值的门单列未分组数,声明未分组不符点名,不许把缺键门
//   塞进任一组凑平;未分组占比上限配置注入、未注入恒 null
//   不垫判定,超限恒挡。组数/已分组门数声明逐数对版。
// - 组大小与均衡有账:每组声明数/占比按门数分母重算对版,
//   容忍可配;组序写死组员数降序、同数键元组升序决胜,乱
//   序点名。最小/最大组大小、最大最小比(均衡)门槛配置注入、
//   未注入恒 null 不垫判定,超限逐组点名;单门组个数与占比
//   如实报,占比上限未注入不判定。空分组恒挡。
// - 来源分账:分组人不得是备包人,须时刻+证据不得未来;
//   high/critical 核组人独立。结果有效期必填,过期
//   grouping-expired 恒挡须重分组,临近 dueSoon。重分组有
//   界:须上一分组引用+成因,次数封顶可配。partial 剩余如
//   实报整批恒不通过;幂等唯一、同包一笔未终态;生效未到
//   awaiting-effective,异议恒挡,取代/召回 moot,空批不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着判读照常、
//   groupingClear 恒空、passed 恒 false、断言抛。分组 ≠
//   已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本模型在册分组案 0 个,真数未翻。
// 本片只判读释放包分组案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketGroupingPriority = 'normal' | 'high' | 'critical';
export type SendPacketGroupKey =
  | 'domain' | 'region' | 'language' | 'format' | 'source' | 'quality' | 'freshness-band';
export type SendPacketRegroupCause =
  | 'key-change'
  | 'vocabulary-change'
  | 'content-change'
  | 'commander-order';

export interface SendPacketGroupingConfig {
  enabled: boolean;
  maxEntries: number;
  maxKeys: number;
  maxGroups: number;
  maxRegroups: number;
  dueSoonHours: number;
  shareTolerance: number;
}

export const DEFAULT_SEND_PACKET_GROUPING_CONFIG: SendPacketGroupingConfig = {
  enabled: false,
  maxEntries: 500,
  maxKeys: 3,
  maxGroups: 64,
  maxRegroups: 3,
  dueSoonHours: 2,
  shareTolerance: 1e-9,
};

export const SEND_PACKET_GROUPING_SNAPSHOT = {
  snapshotAt: '2026-12-25T18:25:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  groupingClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export const GROUP_KEY_NAMES: SendPacketGroupKey[] = [
  'domain', 'region', 'language', 'format', 'source', 'quality', 'freshness-band',
];

const FORBIDDEN_KEYS = ['permission', 'route', 'membership', 'sensitivity', 'audience'];
const FORBIDDEN_VALUES = ['credential', 'raw-secret', 'raw-user-data'];
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DIGEST_RE = /^[0-9a-f]{64}$/;

export interface SendPacketGroup {
  groupId: string;
  /** 与 groupingKeys 同序的键值元组。 */
  keyValues: string[];
  doorRefs: string[];
  declaredCount: number;
  /** 声明占比=组员数/门数;未声明不判。 */
  declaredShare?: number | null;
}

export interface SendPacketGroupingEntry {
  doorRef: string;
  keyValues: Partial<Record<SendPacketGroupKey, string>> & Record<string, string | undefined>;
}

export interface SendPacketGroupingCase {
  groupingCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  doorCount: number;
  groupingDoorCount: number;
  scope: 'full' | 'partial';
  preparedBy: string;
  requestedBy: string;
  goDecisionRef?: string | null;
  facetingRef?: string | null;
  priority: SendPacketGroupingPriority;
  groupingKeys: string[];
  groups: SendPacketGroup[];
  entries: SendPacketGroupingEntry[];
  expectedDoorRefs?: string[] | null;
  /** 键值词表 key -> 注册值集;未注入恒挡不垫判定。 */
  keyVocabulary?: Partial<Record<SendPacketGroupKey, string[]>> | null;
  declaredGroupCount: number;
  declaredGroupedCount: number;
  declaredUngroupedCount: number;
  /** 未分组占比上限;未注入恒 null 不垫判定。 */
  maxUngroupedShare?: number | null;
  /** 组大小/均衡/单门组占比门槛;未注入恒 null 不垫判定。 */
  minGroupSize?: number | null;
  maxGroupSize?: number | null;
  maxBalanceRatio?: number | null;
  maxSingletonShare?: number | null;
  groupedBy?: string | null;
  groupedAt?: string | null;
  groupingEvidenceRef?: string | null;
  verifiedBy?: string | null;
  verifyEvidenceRef?: string | null;
  regroupCount?: number;
  previousGroupingRef?: string | null;
  regroupCause?: SendPacketRegroupCause | null;
  groupingExpiresAt?: string | null;
  effectiveAt?: string | null;
  objectionOpen?: boolean;
  superseded?: boolean;
  recalled?: boolean;
  claimedSent?: boolean;
  claimedDelivered?: boolean;
  idempotencyKey: string;
}

export type SendPacketGroupingVerdict =
  | 'grouping-ready'
  | 'blocked'
  | 'awaiting-effective'
  | 'grouping-expired'
  | 'moot';

export interface SendPacketGroupingResult {
  groupingCaseId: string;
  packetRef: string;
  verdict: SendPacketGroupingVerdict;
  blockers: string[];
  remainingDoorCount: number;
  dueSoon: boolean;
  groupCount: number;
  groupedCount: number;
  ungroupedCount: number;
  /** 未分组占比;空案恒 null。 */
  ungroupedShare: number | null;
  singletonGroupCount: number;
  /** 单门组占比(分母组数);无组恒 null。 */
  singletonShare: number | null;
  /** 最大组/最小组;无组恒 null。 */
  balanceRatio: number | null;
}

export interface SendPacketGroupingSummary {
  enabled: boolean;
  results: SendPacketGroupingResult[];
  groupingClear: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function parseTime(v: string | null | undefined): number | null {
  if (!v) return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}

function validateConfig(c: SendPacketGroupingConfig): void {
  if (!Number.isInteger(c.maxEntries) || c.maxEntries < 1) throw new Error('maxEntries must be a positive integer');
  if (!Number.isInteger(c.maxKeys) || c.maxKeys < 1) throw new Error('maxKeys must be a positive integer');
  if (!Number.isInteger(c.maxGroups) || c.maxGroups < 1) throw new Error('maxGroups must be a positive integer');
  if (!Number.isInteger(c.maxRegroups) || c.maxRegroups < 0) throw new Error('maxRegroups must be a non-negative integer');
  if (!(c.dueSoonHours >= 0)) throw new Error('dueSoonHours must be >= 0');
  if (!(c.shareTolerance >= 0)) throw new Error('shareTolerance must be >= 0');
}

function tupleKey(values: string[]): string {
  return values.join(' ');
}

function judgeCase(c: SendPacketGroupingCase, nowMs: number, config: SendPacketGroupingConfig): SendPacketGroupingResult {
  if (c.claimedSent || c.claimedDelivered) throw new Error(`grouping case ${c.groupingCaseId} claims sent/delivered`);
  const blockers: string[] = [];
  const remainingDoorCount = Math.max(0, c.doorCount - c.groupingDoorCount);

  if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) blockers.push('bad-packet-digest');
  if (!c.currentDigest || c.currentDigest !== c.packetDigest) blockers.push('digest-changed-regroup');
  if (!c.goDecisionRef) blockers.push('missing-go-decision');
  if (!c.facetingRef) blockers.push('missing-faceting-ref');
  if (c.scope === 'full' && c.groupingDoorCount !== c.doorCount) blockers.push('full-scope-door-mismatch');
  if (c.scope === 'partial') blockers.push('partial-scope');
  if (c.entries.length === 0) blockers.push('empty-grouping');
  if (c.entries.length > config.maxEntries) blockers.push('too-many-entries');
  if (c.groups.length === 0) blockers.push('empty-groups');
  if (c.groups.length > config.maxGroups) blockers.push('too-many-groups');

  // 分组键治理
  const keys: SendPacketGroupKey[] = [];
  if (c.groupingKeys.length === 0) blockers.push('empty-grouping-keys');
  if (c.groupingKeys.length > config.maxKeys) blockers.push('too-many-grouping-keys');
  const seenKeys = new Set<string>();
  for (const k of c.groupingKeys) {
    if (seenKeys.has(k)) blockers.push(`duplicate-grouping-key:${k}`);
    seenKeys.add(k);
    if (FORBIDDEN_KEYS.includes(k)) blockers.push(`grouping-key-impersonates-permission:${k}`);
    else if (!GROUP_KEY_NAMES.includes(k as SendPacketGroupKey)) blockers.push(`unknown-grouping-key:${k}`);
    else keys.push(k as SendPacketGroupKey);
  }

  const universe = c.expectedDoorRefs ? new Set(c.expectedDoorRefs) : null;
  if (universe === null) blockers.push('door-universe-missing');
  else if (universe.size !== c.doorCount) blockers.push('door-universe-count-mismatch');

  const vocab = c.keyVocabulary ?? null;
  if (vocab === null) blockers.push('key-vocabulary-missing');

  // 逐门重算应入元组;缺键值单列未分组
  const expectedTupleByDoor = new Map<string, string>();
  let ungroupedCount = 0;
  const seenDoors = new Set<string>();
  for (const e of c.entries) {
    if (seenDoors.has(e.doorRef)) blockers.push(`duplicate-entry-door:${e.doorRef}`);
    seenDoors.add(e.doorRef);
    if (universe !== null && !universe.has(e.doorRef)) blockers.push(`entry-outside-universe:${e.doorRef}`);
    for (const key of Object.keys(e.keyValues)) {
      if (FORBIDDEN_KEYS.includes(key)) blockers.push(`entry-key-impersonates-permission:${e.doorRef}:${key}`);
      else if (!GROUP_KEY_NAMES.includes(key as SendPacketGroupKey)) blockers.push(`unknown-entry-key:${e.doorRef}:${key}`);
    }
    const values: string[] = [];
    let missing = false;
    for (const k of keys) {
      const v = e.keyValues[k];
      if (v == null || v === '') { missing = true; continue; }
      if (FORBIDDEN_VALUES.includes(v)) blockers.push(`forbidden-key-value:${e.doorRef}:${k}:${v}`);
      else if (!SLUG_RE.test(v)) blockers.push(`bad-key-value:${e.doorRef}:${k}:${v}`);
      else if (vocab !== null && !(vocab[k] ?? []).includes(v)) {
        blockers.push(`unregistered-key-value:${e.doorRef}:${k}:${v}`);
      }
      values.push(v);
    }
    if (missing || keys.length === 0) ungroupedCount += 1;
    else expectedTupleByDoor.set(e.doorRef, tupleKey(values));
  }
  if (universe !== null) {
    for (const ref of universe) if (!seenDoors.has(ref)) blockers.push(`ungrouped-entry-door:${ref}`);
  }

  // 声明组对账:组号唯一、键元组唯一、组员恰为重算集
  const expectedDoorsByTuple = new Map<string, string[]>();
  for (const [door, tuple] of expectedTupleByDoor) {
    const arr = expectedDoorsByTuple.get(tuple) ?? [];
    arr.push(door);
    expectedDoorsByTuple.set(tuple, arr);
  }
  const seenGroupIds = new Set<string>();
  const seenTuples = new Set<string>();
  const assignedDoorGroup = new Map<string, string>();
  for (const g of c.groups) {
    if (seenGroupIds.has(g.groupId)) blockers.push(`duplicate-group-id:${g.groupId}`);
    seenGroupIds.add(g.groupId);
    if (!SLUG_RE.test(g.groupId)) blockers.push(`bad-group-id:${g.groupId}`);
    if (g.keyValues.length !== keys.length) blockers.push(`group-key-arity-mismatch:${g.groupId}`);
    for (const v of g.keyValues) {
      if (FORBIDDEN_VALUES.includes(v)) blockers.push(`forbidden-group-key-value:${g.groupId}:${v}`);
    }
    const tuple = tupleKey(g.keyValues);
    if (seenTuples.has(tuple)) blockers.push(`duplicate-group-key-tuple:${g.groupId}`);
    seenTuples.add(tuple);
    if (g.doorRefs.length === 0) blockers.push(`empty-group:${g.groupId}`);
    if (g.declaredCount !== g.doorRefs.length) blockers.push(`declared-group-count-mismatch:${g.groupId}`);
    if (g.declaredShare != null && c.entries.length > 0) {
      const share = g.doorRefs.length / c.entries.length;
      if (Math.abs(share - g.declaredShare) > config.shareTolerance) {
        blockers.push(`group-share-mismatch:${g.groupId}`);
      }
    }
    const expectedDoors = new Set(expectedDoorsByTuple.get(tuple) ?? []);
    if (expectedDoors.size === 0 && g.doorRefs.length > 0) blockers.push(`extra-group:${g.groupId}`);
    for (const door of g.doorRefs) {
      const prev = assignedDoorGroup.get(door);
      if (prev !== undefined) blockers.push(`door-in-multiple-groups:${door}:${prev}:${g.groupId}`);
      assignedDoorGroup.set(door, g.groupId);
      if (universe !== null && !universe.has(door)) blockers.push(`group-door-outside-universe:${g.groupId}:${door}`);
      else if (!expectedDoors.has(door)) blockers.push(`door-in-wrong-group:${door}:${g.groupId}`);
    }
    for (const door of expectedDoors) {
      if (!g.doorRefs.includes(door)) blockers.push(`door-missing-from-group:${door}:${g.groupId}`);
    }
  }
  for (const tuple of expectedDoorsByTuple.keys()) {
    if (!seenTuples.has(tuple)) blockers.push(`missing-group:${tuple.split(' ').join('/')}`);
  }

  // 组序:组员数降序、同数键元组升序
  const expectedOrder = [...c.groups]
    .sort((a, b) => b.doorRefs.length - a.doorRefs.length
      || (tupleKey(a.keyValues) < tupleKey(b.keyValues) ? -1 : 1))
    .map((g) => g.groupId);
  const declaredOrder = c.groups.map((g) => g.groupId);
  if (declaredOrder.some((v, i) => v !== expectedOrder[i])) blockers.push('group-order-mismatch');

  const groupedCount = expectedTupleByDoor.size;
  if (c.declaredGroupCount !== c.groups.length) blockers.push('declared-group-count-mismatch');
  if (c.declaredGroupedCount !== groupedCount) blockers.push('declared-grouped-count-mismatch');
  if (c.declaredUngroupedCount !== ungroupedCount) blockers.push('declared-ungrouped-count-mismatch');
  if (groupedCount + ungroupedCount !== c.entries.length) blockers.push('grouped-ungrouped-sum-mismatch');

  const ungroupedShare = c.entries.length > 0 ? ungroupedCount / c.entries.length : null;
  if (ungroupedShare !== null && c.maxUngroupedShare != null && ungroupedShare > c.maxUngroupedShare) {
    blockers.push('ungrouped-share-excess');
  }

  const sizes = c.groups.map((g) => g.doorRefs.length).filter((n) => n > 0);
  const singletonGroupCount = sizes.filter((n) => n === 1).length;
  const singletonShare = c.groups.length > 0 ? singletonGroupCount / c.groups.length : null;
  if (singletonShare !== null && c.maxSingletonShare != null && singletonShare > c.maxSingletonShare) {
    blockers.push('singleton-share-excess');
  }
  const balanceRatio = sizes.length > 0 ? Math.max(...sizes) / Math.min(...sizes) : null;
  if (balanceRatio !== null && c.maxBalanceRatio != null && balanceRatio > c.maxBalanceRatio) {
    blockers.push('balance-ratio-excess');
  }
  for (const g of c.groups) {
    if (c.minGroupSize != null && g.doorRefs.length > 0 && g.doorRefs.length < c.minGroupSize) {
      blockers.push(`group-too-small:${g.groupId}`);
    }
    if (c.maxGroupSize != null && g.doorRefs.length > c.maxGroupSize) {
      blockers.push(`group-too-large:${g.groupId}`);
    }
  }

  if (!c.groupedBy) blockers.push('missing-grouper');
  else if (c.groupedBy === c.preparedBy) blockers.push('self-grouping');
  const groupedAt = parseTime(c.groupedAt);
  if (groupedAt === null) blockers.push('missing-grouped-at');
  else if (groupedAt > nowMs) blockers.push('grouped-in-future');
  if (!c.groupingEvidenceRef) blockers.push('missing-grouping-evidence');
  if (c.priority === 'high' || c.priority === 'critical') {
    if (!c.verifiedBy || !c.verifyEvidenceRef) blockers.push('missing-grouping-verifier');
    else if (c.verifiedBy === c.preparedBy || c.verifiedBy === c.groupedBy) blockers.push('verifier-not-independent');
  }

  const regroups = c.regroupCount ?? 0;
  if (!Number.isInteger(regroups) || regroups < 0) blockers.push('bad-regroup-count');
  else {
    if (regroups > config.maxRegroups) blockers.push('regroup-cap-exceeded');
    if (regroups > 0 && (!c.previousGroupingRef || !c.regroupCause)) blockers.push('regroup-missing-previous-or-cause');
  }

  const expiresAt = parseTime(c.groupingExpiresAt);
  let dueSoon = false; let expired = false;
  if (expiresAt === null) blockers.push('missing-grouping-expiry');
  else if (expiresAt <= nowMs) expired = true;
  else if (expiresAt - nowMs <= config.dueSoonHours * 3600_000) dueSoon = true;

  if (c.objectionOpen) blockers.push('objection-open');

  let verdict: SendPacketGroupingVerdict;
  if (c.superseded || c.recalled) verdict = 'moot';
  else if (expired) verdict = 'grouping-expired';
  else if (blockers.length > 0) verdict = 'blocked';
  else {
    const eff = parseTime(c.effectiveAt);
    verdict = eff !== null && eff > nowMs ? 'awaiting-effective' : 'grouping-ready';
  }
  if (expired && verdict === 'grouping-expired') blockers.push('grouping-expired');

  return {
    groupingCaseId: c.groupingCaseId,
    packetRef: c.packetRef,
    verdict,
    blockers,
    remainingDoorCount,
    dueSoon,
    groupCount: c.groups.length,
    groupedCount,
    ungroupedCount,
    ungroupedShare,
    singletonGroupCount,
    singletonShare,
    balanceRatio,
  };
}

export function summarizeSendPacketGrouping(
  cases: SendPacketGroupingCase[],
  now: string,
  config: SendPacketGroupingConfig = DEFAULT_SEND_PACKET_GROUPING_CONFIG,
): SendPacketGroupingSummary {
  validateConfig(config);
  const nowMs = parseTime(now);
  if (nowMs === null) throw new Error('now must be a valid timestamp');
  const seenKeys = new Set<string>();
  const activePackets = new Set<string>();
  const results = cases.map((c) => {
    const r = judgeCase(c, nowMs, config);
    if (seenKeys.has(c.idempotencyKey)) r.blockers.push('duplicate-idempotency-key');
    seenKeys.add(c.idempotencyKey);
    if (r.verdict !== 'moot') {
      if (activePackets.has(c.packetRef)) r.blockers.push('duplicate-active-grouping');
      activePackets.add(c.packetRef);
    }
    if (r.blockers.length > 0 && r.verdict === 'grouping-ready') r.verdict = 'blocked';
    return r;
  });
  const groupingClear = config.enabled && cases.length > 0
    ? results.filter((r) => r.verdict === 'grouping-ready').map((r) => r.groupingCaseId)
    : [];
  return {
    enabled: config.enabled,
    results,
    groupingClear,
    passed: config.enabled && cases.length > 0 && results.every((r) => r.verdict === 'grouping-ready'),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketGroupingClear(
  cases: SendPacketGroupingCase[],
  now: string,
  config: SendPacketGroupingConfig = DEFAULT_SEND_PACKET_GROUPING_CONFIG,
): void {
  const s = summarizeSendPacketGrouping(cases, now, config);
  if (!s.passed) throw new Error('send packet grouping not clear');
}
