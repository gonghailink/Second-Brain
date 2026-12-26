// 意义引擎释放包打包口径 · 真接线新功能片 (liudi-new-s3w124-1225, 2026-12-25)
//
// 建在释放包分批/调度/路由/派发/决策片之上:分批管门怎样
// 切批,调度管什么时候发,路由管走哪条道,本片管打包本身——
// 包里装了什么、按什么顺序装、字节对不对得上、封没封口,
// 打好包不等于已真发出:
// - 打包绑死包:每案须 packingCaseId+packetRef+packetDigest
//   (64 位十六进制)+doorCount+备包人+申请人+上游 go 决策
//   引用;摘要坏逐件点名恒挡。打包后包摘要变了
//   (currentDigest 不全等)恒挡须重新打包,不拿旧包单罩
//   新包。声称已发出/已送达直接抛:打包只装箱,不等于发出。
// - 内容清单逐件对账:items 每件须 itemRef+doorRef+kind+
//   digest(64 位)+bytes>0;清单门集须恰覆盖 declaredDoorRefs
//   全集,缺门 missing、清单外门 extra、同门重复 duplicate
//   恒挡;声明件数与清单件数对版,空清单恒挡。kind 只认
//   catalog-card/evidence/manifest-note 三类,credential/
//   raw-secret/raw-user-data 恒挡不许装进释放包,未知 kind
//   逐件点名。
// - 分节顺序写死:sections 须恰为 header→manifest→payload→
//   footer 四节有序不缺不重,每节须 digest+bytes>0,乱序/
//   缺节/重复节逐节点名;payload 节字节须等于 items 字节
//   合计,全包声明字节须等于四节合计,对不上逐数点名,
//   不四舍五入凑平。
// - 容量与读量分账:单件字节上限可配,超上限恒挡须拆件;
//   全包字节上限可配,超上限恒挡须拆包;预估 D1 读量如实
//   登记,预算未注入恒 null 不垫判定并挡就绪,超预算恒挡。
//   high/critical 案须封口引用 sealRef+封口证据,无封口
//   恒挡;封口人不得是备包人。
// - 重打包有界:repackCount>0 须上一打包引用+成因登记,
//   重打包次数封顶可配;打包人不得是备包人,打包须时刻+
//   证据、不得在未来。范围 full 须覆盖全部 doorCount,
//   partial 未打包门数如实报 remainingDoorCount 但整批
//   恒不通过;幂等键批内唯一、同包只许一笔未终态打包,
//   防双打包。生效未到 awaiting-effective,异议未消恒挡,
//   取代/召回 moot,空批(案)恒不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读
//   照常出数,packingClear 恒空、passed 恒 false、断言抛。
//   打包 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本打包模型内在册打包案 0 个,真数未翻。
// 本片只判读释放包打包案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketPackingPriority = 'normal' | 'high' | 'critical';
export type SendPacketPackItemKind =
  | 'catalog-card'
  | 'evidence'
  | 'manifest-note'
  | 'credential'
  | 'raw-secret'
  | 'raw-user-data';
export type SendPacketRepackCause =
  | 'content-changed'
  | 'section-order-fixed'
  | 'seal-renewed'
  | 'commander-order';

export interface SendPacketPackingConfig {
  enabled: boolean;
  maxItemBytes: number;
  maxPacketBytes: number;
  estimatedReadBudget: number | null;
  maxRepacks: number;
}

export const DEFAULT_SEND_PACKET_PACKING_CONFIG: SendPacketPackingConfig = {
  enabled: false,
  maxItemBytes: 1_000_000,
  maxPacketBytes: 10_000_000,
  estimatedReadBudget: null,
  maxRepacks: 3,
};

export const SEND_PACKET_PACKING_SNAPSHOT = {
  snapshotAt: '2026-12-25T18:13:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  packingClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export const SEND_PACKET_PACK_SECTIONS = ['header', 'manifest', 'payload', 'footer'] as const;
export type SendPacketPackSectionName = (typeof SEND_PACKET_PACK_SECTIONS)[number];

export interface SendPacketPackItem {
  itemRef: string;
  doorRef: string;
  kind: SendPacketPackItemKind | string;
  digest?: string | null;
  bytes: number;
}

export interface SendPacketPackSection {
  name: SendPacketPackSectionName | string;
  digest?: string | null;
  bytes: number;
}

export interface SendPacketPackingCase {
  packingCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  doorCount: number;
  declaredDoorRefs: string[];
  declaredItemCount: number;
  items: SendPacketPackItem[];
  sections: SendPacketPackSection[];
  declaredPacketBytes: number;
  estimatedReads: number;
  scope: 'full' | 'partial';
  preparedBy: string;
  requestedBy: string;
  goDecisionRef?: string | null;
  priority: SendPacketPackingPriority;
  packedBy?: string | null;
  packedAt?: string | null;
  packingEvidenceRef?: string | null;
  sealRef?: string | null;
  sealEvidenceRef?: string | null;
  sealedBy?: string | null;
  repackCount?: number;
  previousPackingRef?: string | null;
  repackCause?: SendPacketRepackCause | null;
  idempotencyKey: string;
  effectiveAt?: string | null;
  objectionOpen?: boolean;
  superseded?: boolean;
  recalled?: boolean;
  claimedSent?: boolean;
  claimedDelivered?: boolean;
}

export type SendPacketPackingStatus =
  | 'clear'
  | 'blocked'
  | 'awaiting-effective'
  | 'moot';

export interface SendPacketPackingVerdict {
  packingCaseId: string;
  status: SendPacketPackingStatus;
  reasons: string[];
  missingDoorRefs: string[];
  extraDoorRefs: string[];
  duplicateDoorRefs: string[];
  packedDoorCount: number;
  remainingDoorCount: number;
  totalItemBytes: number;
  totalSectionBytes: number;
  budgetInjected: boolean;
}

export interface SendPacketPackingSummary {
  total: number;
  clear: number;
  blocked: number;
  awaitingEffective: number;
  moot: number;
  packingClear: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/;
const ALLOWED_KINDS = new Set(['catalog-card', 'evidence', 'manifest-note']);
const FORBIDDEN_KINDS = new Set(['credential', 'raw-secret', 'raw-user-data']);

function parseTime(v: string | null | undefined, field: string): number | null {
  if (v == null) return null;
  const t = Date.parse(v);
  if (Number.isNaN(t)) throw new Error(`invalid time ${field}: ${v}`);
  return t;
}

export function evaluateSendPacketPacking(
  cases: SendPacketPackingCase[],
  config: SendPacketPackingConfig = DEFAULT_SEND_PACKET_PACKING_CONFIG,
  nowIso = '2026-12-25T18:13:00+08:00',
): { verdicts: SendPacketPackingVerdict[]; summary: SendPacketPackingSummary } {
  if (!Number.isInteger(config.maxItemBytes) || config.maxItemBytes < 1) throw new Error('maxItemBytes must be positive integer');
  if (!Number.isInteger(config.maxPacketBytes) || config.maxPacketBytes < config.maxItemBytes) throw new Error('maxPacketBytes invalid');
  if (config.estimatedReadBudget != null && config.estimatedReadBudget < 0) throw new Error('budget invalid');
  const now = parseTime(nowIso, 'now')!;
  const seenKeys = new Map<string, string>();
  const activePackets = new Map<string, string>();

  const verdicts = cases.map((c): SendPacketPackingVerdict => {
    if (!c.packingCaseId || !c.packetRef || !c.idempotencyKey) throw new Error('case id/packetRef/idempotencyKey required');
    if (c.claimedSent || c.claimedDelivered) throw new Error(`packing is not sent/delivered: ${c.packingCaseId}`);
    if (!Number.isInteger(c.doorCount) || c.doorCount < 0) throw new Error('doorCount invalid');
    if (!Number.isFinite(c.estimatedReads) || c.estimatedReads < 0) throw new Error('estimatedReads invalid');
    const reasons: string[] = [];
    if (c.superseded || c.recalled) {
      return { packingCaseId: c.packingCaseId, status: 'moot', reasons: ['moot'], missingDoorRefs: [], extraDoorRefs: [], duplicateDoorRefs: [], packedDoorCount: 0, remainingDoorCount: c.doorCount, totalItemBytes: 0, totalSectionBytes: 0, budgetInjected: config.estimatedReadBudget != null };
    }
    if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) reasons.push('packet-digest-invalid');
    if (c.currentDigest != null && c.packetDigest != null && c.currentDigest !== c.packetDigest) reasons.push('packet-digest-changed-repack-required');
    if (!c.goDecisionRef) reasons.push('go-decision-missing');
    if (c.declaredDoorRefs.length !== c.doorCount) reasons.push('declared-door-count-mismatch');
    if (new Set(c.declaredDoorRefs).size !== c.declaredDoorRefs.length) reasons.push('declared-door-duplicate');
    if (c.items.length !== c.declaredItemCount) reasons.push('declared-item-count-mismatch');
    if (c.items.length === 0) reasons.push('no-items');

    const declared = new Set(c.declaredDoorRefs);
    const seen = new Set<string>();
    const duplicates = new Set<string>();
    const extra = new Set<string>();
    const itemRefs = new Set<string>();
    let totalItemBytes = 0;
    for (const item of c.items) {
      if (!item.itemRef || !item.doorRef) throw new Error('itemRef/doorRef required');
      if (itemRefs.has(item.itemRef)) reasons.push(`duplicate-item-${item.itemRef}`);
      itemRefs.add(item.itemRef);
      if (!item.digest || !DIGEST_RE.test(item.digest)) reasons.push(`item-digest-invalid-${item.itemRef}`);
      if (!Number.isInteger(item.bytes) || item.bytes < 1) reasons.push(`item-bytes-invalid-${item.itemRef}`);
      else {
        totalItemBytes += item.bytes;
        if (item.bytes > config.maxItemBytes) reasons.push(`item-too-large-${item.itemRef}`);
      }
      if (FORBIDDEN_KINDS.has(item.kind)) reasons.push(`forbidden-kind-${item.itemRef}`);
      else if (!ALLOWED_KINDS.has(item.kind)) reasons.push(`unknown-kind-${item.itemRef}`);
      if (seen.has(item.doorRef)) duplicates.add(item.doorRef);
      seen.add(item.doorRef);
      if (!declared.has(item.doorRef)) extra.add(item.doorRef);
    }
    const missing = c.declaredDoorRefs.filter((r) => !seen.has(r));
    if (missing.length) reasons.push('missing-doors');
    if (extra.size) reasons.push('extra-doors');
    if (duplicates.size) reasons.push('duplicate-doors-in-items');

    // 分节顺序写死 header→manifest→payload→footer
    let totalSectionBytes = 0;
    const sectionNames = c.sections.map((s) => s.name);
    SEND_PACKET_PACK_SECTIONS.forEach((name, i) => {
      if (sectionNames[i] !== name) reasons.push(`section-order-${name}`);
    });
    if (c.sections.length !== SEND_PACKET_PACK_SECTIONS.length) reasons.push('section-count-mismatch');
    for (const s of c.sections) {
      if (!s.digest || !DIGEST_RE.test(s.digest)) reasons.push(`section-digest-invalid-${s.name}`);
      if (!Number.isInteger(s.bytes) || s.bytes < 1) reasons.push(`section-bytes-invalid-${s.name}`);
      else totalSectionBytes += s.bytes;
    }
    const payload = c.sections.find((s) => s.name === 'payload');
    if (payload && payload.bytes !== totalItemBytes) reasons.push('payload-bytes-mismatch-items');
    if (c.declaredPacketBytes !== totalSectionBytes) reasons.push('declared-packet-bytes-mismatch');
    if (totalSectionBytes > config.maxPacketBytes) reasons.push('packet-too-large');

    if (config.estimatedReadBudget == null) reasons.push('read-budget-not-injected');
    else if (c.estimatedReads > config.estimatedReadBudget) reasons.push('read-budget-exceeded');

    if (c.priority === 'high' || c.priority === 'critical') {
      if (!c.sealRef || !c.sealEvidenceRef || !c.sealedBy) reasons.push('seal-missing-high-priority');
      if (c.sealedBy && c.sealedBy === c.preparedBy) reasons.push('self-sealing-not-trusted');
    }
    if (!c.packedBy || !c.packedAt || !c.packingEvidenceRef) reasons.push('packing-actor-evidence-missing');
    if (c.packedBy && c.packedBy === c.preparedBy) reasons.push('self-packing-not-trusted');
    const packedAt = parseTime(c.packedAt, 'packedAt');
    if (packedAt != null && packedAt > now) reasons.push('packed-at-in-future');
    const repack = c.repackCount ?? 0;
    if (repack > config.maxRepacks) reasons.push('repack-limit-exceeded');
    if (repack > 0 && (!c.previousPackingRef || !c.repackCause)) reasons.push('repack-ref-cause-missing');
    if (c.objectionOpen) reasons.push('objection-open');
    if (seenKeys.has(c.idempotencyKey)) reasons.push('idempotency-key-duplicate');
    seenKeys.set(c.idempotencyKey, c.packingCaseId);
    if (activePackets.has(c.packetRef)) reasons.push('packet-already-has-active-packing');
    activePackets.set(c.packetRef, c.packingCaseId);

    const packedDoorCount = [...seen].filter((r) => declared.has(r)).length;
    const remainingDoorCount = Math.max(0, c.doorCount - packedDoorCount);
    if (c.scope === 'partial') reasons.push('partial-scope-not-clear');
    if (c.scope === 'full' && remainingDoorCount > 0) reasons.push('full-scope-incomplete');

    const effectiveAt = parseTime(c.effectiveAt, 'effectiveAt');
    let status: SendPacketPackingStatus = reasons.length ? 'blocked' : 'clear';
    if (!reasons.length && effectiveAt != null && effectiveAt > now) status = 'awaiting-effective';
    return {
      packingCaseId: c.packingCaseId,
      status,
      reasons: [...new Set(reasons)],
      missingDoorRefs: missing,
      extraDoorRefs: [...extra],
      duplicateDoorRefs: [...duplicates],
      packedDoorCount,
      remainingDoorCount,
      totalItemBytes,
      totalSectionBytes,
      budgetInjected: config.estimatedReadBudget != null,
    };
  });

  const order = { critical: 0, high: 1, normal: 2 } as const;
  const byId = new Map(cases.map((c) => [c.packingCaseId, c]));
  const clearIds = verdicts.filter((v) => v.status === 'clear')
    .sort((a, b) => order[byId.get(a.packingCaseId)!.priority] - order[byId.get(b.packingCaseId)!.priority]
      || byId.get(a.packingCaseId)!.doorCount - byId.get(b.packingCaseId)!.doorCount
      || a.packingCaseId.localeCompare(b.packingCaseId))
    .map((v) => v.packingCaseId);

  const summary: SendPacketPackingSummary = {
    total: verdicts.length,
    clear: verdicts.filter((v) => v.status === 'clear').length,
    blocked: verdicts.filter((v) => v.status === 'blocked').length,
    awaitingEffective: verdicts.filter((v) => v.status === 'awaiting-effective').length,
    moot: verdicts.filter((v) => v.status === 'moot').length,
    packingClear: config.enabled ? clearIds : [],
    passed: config.enabled && verdicts.length > 0 && verdicts.every((v) => v.status === 'clear'),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
  return { verdicts, summary };
}

export function assertSendPacketPackingClear(
  cases: SendPacketPackingCase[],
  config: SendPacketPackingConfig = DEFAULT_SEND_PACKET_PACKING_CONFIG,
  nowIso?: string,
): void {
  const { summary } = evaluateSendPacketPacking(cases, config, nowIso);
  if (!summary.passed) throw new Error('send packet packing not clear (default-off or blocked)');
}
