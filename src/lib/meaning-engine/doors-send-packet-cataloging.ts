// 意义引擎释放包编目口径 · 真接线新功能片 (liudi-new-s3w127-1225, 2026-12-25)
//
// 建在释放包标记/标注/路由/派发/决策片之上:标记管自由
// 发现词(namespace:value)贴对没有,标注管必备五键,本片
// 管编目本身——释放包进目录时主标目立没立、分类号挂在
// 哪棵类目树上、主题标目认不认、参见(see/see-also)指
// 不指得到、重编凭什么,编好目不等于已真发出:
// - 编目绑死包:每案须 catalogingCaseId+packetRef+
//   packetDigest(64 位十六进制)+doorCount+备包人+申请人
//   +上游 go 决策引用;摘要坏逐件点名恒挡。编目后包摘要
//   变了(currentDigest 不全等)恒挡须重新编目,不拿旧目录
//   条目罩新包。声称已发出/已送达直接抛:编目只立条目,
//   不等于已发出。编目不许冒充权限:permission/route/
//   membership/sensitivity 类目恒挡——权限走会员系统接
//   总线接口,不靠目录放行;credential/raw-secret/
//   raw-user-data 标目恒挡不许编进目录。
// - 条目形制:条目四类 primary(主标目)/subject(主题标目)
//   /series(丛编标目)/cross-ref(参见)。主标目恰一个,
//   无主/多主恒挡;标目形写死小写 slug,坏形逐件点名。
//   规范控制:primary/subject/series 标目须 authorityRef
//   (规范档引用)且在注入规范表(registeredHeadings)内,
//   未注册恒挡,规范表未注入恒挡不垫判定;别名须经
//   aliasMap 归一到正名,编别名未归一判
//   alias-not-canonical 恒挡,归一后重复逐件点名不双计。
//   废弃标目(deprecatedHeadings)恒挡须换正名。声明条目
//   数与实际对版,空条目恒挡,单案条目数上限可配超限拆案。
// - 分类号:primary 条目须 classificationCode,形为
//   a/b/c 层级 slug,深度上限可配;分类表注入
//   (registeredClasses),分类号须在表内或为表内类目的
//   祖先前缀已登记——未登记分类恒挡,分类表未注入恒挡
//   不垫判定。分类号不得与标目同名冒充,同一分类号挂
//   多个主标目逐件点名。
// - 参见链:cross-ref 条目须 seeFrom/seeTo,seeTo 须指向
//   本案已有正名标目或规范表内标目,指空恒挡;自指恒挡;
//   参见成环(A→B→A)逐件点名恒挡;参见链深度上限可配,
//   超深恒挡须直指正名。see-also 只许指向 subject/series
//   标目,指向 cross-ref 恒挡防链式转引。
// - 来源分账:编目人不得是备包人(自备自编不采信),编目
//   须时刻+证据、不得在未来;high/critical 须核编人且
//   核编人不得是备包人/编目人。目录有效期必填,过期
//   catalog-expired 恒挡须重新编目,临近到期 dueSoon。
// - 重编有界:recatalogCount>0 须上一编目引用+成因登记,
//   重编次数封顶可配,防无理由反复改目。范围 full 须覆盖
//   全部 doorCount,partial 未编门数如实报
//   remainingDoorCount 但整批恒不通过;幂等键批内唯一、
//   同包只许一笔未终态编目,防双编目。生效未到
//   awaiting-effective,异议未消恒挡,取代/召回 moot,
//   空批(案)恒不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常出数,catalogingClear 恒空、passed 恒 false、
//   断言抛。编目 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本编目模型内在册编目案 0 个,真数未翻。
// 本片只判读释放包编目案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketCatalogingPriority = 'normal' | 'high' | 'critical';
export type SendPacketCatalogEntryType = 'primary' | 'subject' | 'series' | 'cross-ref';
export type SendPacketRecatalogCause =
  | 'heading-error'
  | 'classification-change'
  | 'content-change'
  | 'commander-order';

export interface SendPacketCatalogingConfig {
  /** 释放包编目开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 单案条目数上限,可配;超上限恒挡须拆案。 */
  maxEntries: number;
  /** 重编次数封顶,可配。 */
  maxRecatalogs: number;
  /** 分类号层级深度上限,可配。 */
  maxClassDepth: number;
  /** 参见链深度上限,可配。 */
  maxCrossRefDepth: number;
  /** 临近目录到期提醒小时数,可配。 */
  dueSoonHours: number;
}

export const DEFAULT_SEND_PACKET_CATALOGING_CONFIG: SendPacketCatalogingConfig = {
  enabled: false,
  maxEntries: 30,
  maxRecatalogs: 3,
  maxClassDepth: 4,
  maxCrossRefDepth: 2,
  dueSoonHours: 2,
};

export const SEND_PACKET_CATALOGING_SNAPSHOT = {
  snapshotAt: '2026-12-25T18:16:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  catalogingClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export const CATALOG_ENTRY_TYPES: SendPacketCatalogEntryType[] = [
  'primary',
  'subject',
  'series',
  'cross-ref',
];

/** 编目不许冒充权限/路由/会员/敏感度:这些走标注与会员系统。 */
const FORBIDDEN_HEADINGS = ['permission', 'route', 'membership', 'sensitivity', 'audience'];
const FORBIDDEN_VALUES = ['credential', 'raw-secret', 'raw-user-data'];

export interface SendPacketCatalogEntry {
  entryId: string;
  entryType: SendPacketCatalogEntryType;
  /** 标目小写 slug;cross-ref 为 seeFrom 标目。 */
  heading: string;
  /** 规范档引用;primary/subject/series 必填。 */
  authorityRef?: string | null;
  /** 分类号 a/b/c;primary 必填。 */
  classificationCode?: string | null;
  /** cross-ref 指向标目;非 cross-ref 可空。 */
  seeTo?: string | null;
  /** cross-ref 种类:see 直指正名,see-also 相关标目。 */
  crossRefKind?: 'see' | 'see-also' | null;
  sourceRef?: string | null;
}

export interface SendPacketCatalogingCase {
  catalogingCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  doorCount: number;
  /** 本次编目门数;full 须等于 doorCount。 */
  catalogingDoorCount: number;
  scope: 'full' | 'partial';
  preparedBy: string;
  requestedBy: string;
  /** 上游 go 决策引用;必填,无 go 不许编目。 */
  goDecisionRef?: string | null;
  priority: SendPacketCatalogingPriority;
  entries: SendPacketCatalogEntry[];
  declaredEntryCount: number;
  /** 规范标目表(正名全集);未注入恒挡,不垫判定。 */
  registeredHeadings?: string[] | null;
  /** 分类表(已登记类目全集);未注入恒挡,不垫判定。 */
  registeredClasses?: string[] | null;
  /** 别名→正名映射;编别名未归一恒挡。 */
  aliasMap?: Record<string, string> | null;
  /** 废弃标目全集;编上恒挡须换正名。 */
  deprecatedHeadings?: string[] | null;
  catalogedBy?: string | null;
  catalogedAt?: string | null;
  catalogingEvidenceRef?: string | null;
  /** high/critical 核编人;不得是备包人/编目人。 */
  verifiedBy?: string | null;
  verifyEvidenceRef?: string | null;
  recatalogCount?: number;
  previousCatalogingRef?: string | null;
  recatalogCause?: SendPacketRecatalogCause | null;
  catalogExpiresAt?: string | null;
  effectiveAt?: string | null;
  objectionOpen?: boolean;
  superseded?: boolean;
  recalled?: boolean;
  claimedSent?: boolean;
  claimedDelivered?: boolean;
  idempotencyKey: string;
}

export type SendPacketCatalogingVerdict =
  | 'cataloging-ready'
  | 'blocked'
  | 'awaiting-effective'
  | 'catalog-expired'
  | 'moot';

export interface SendPacketCatalogingResult {
  catalogingCaseId: string;
  packetRef: string;
  verdict: SendPacketCatalogingVerdict;
  blockers: string[];
  remainingDoorCount: number;
  dueSoon: boolean;
  entryCount: number;
  /** 归一后正名标目集(去重排序),供对账。 */
  canonicalHeadings: string[];
  /** 主标目分类号;无主标目恒 null 不垫。 */
  primaryClassification: string | null;
}

export interface SendPacketCatalogingSummary {
  enabled: boolean;
  results: SendPacketCatalogingResult[];
  catalogingClear: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/;
const HEADING_RE = /^[a-z0-9][a-z0-9-]*$/;
const CLASS_RE = /^[a-z0-9][a-z0-9-]*(\/[a-z0-9][a-z0-9-]*)*$/;

function parseTime(v: string | null | undefined): number | null {
  if (!v) return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}

function validateConfig(c: SendPacketCatalogingConfig): void {
  if (!Number.isInteger(c.maxEntries) || c.maxEntries < 1) {
    throw new Error('maxEntries must be a positive integer');
  }
  if (!Number.isInteger(c.maxRecatalogs) || c.maxRecatalogs < 0) {
    throw new Error('maxRecatalogs must be a non-negative integer');
  }
  if (!Number.isInteger(c.maxClassDepth) || c.maxClassDepth < 1) {
    throw new Error('maxClassDepth must be a positive integer');
  }
  if (!Number.isInteger(c.maxCrossRefDepth) || c.maxCrossRefDepth < 0) {
    throw new Error('maxCrossRefDepth must be a non-negative integer');
  }
  if (!(c.dueSoonHours >= 0)) throw new Error('dueSoonHours must be >= 0');
}

function judgeCase(
  c: SendPacketCatalogingCase,
  nowMs: number,
  config: SendPacketCatalogingConfig,
): SendPacketCatalogingResult {
  if (c.claimedSent || c.claimedDelivered) {
    throw new Error(`cataloging case ${c.catalogingCaseId} claims sent/delivered`);
  }
  const blockers: string[] = [];
  const remainingDoorCount = Math.max(0, c.doorCount - c.catalogingDoorCount);

  if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) blockers.push('bad-packet-digest');
  if (!c.currentDigest || c.currentDigest !== c.packetDigest) {
    blockers.push('digest-changed-recatalog');
  }
  if (!c.goDecisionRef) blockers.push('missing-go-decision');
  if (c.scope === 'full' && c.catalogingDoorCount !== c.doorCount) {
    blockers.push('full-scope-door-mismatch');
  }
  if (c.scope === 'partial') blockers.push('partial-scope');
  if (c.declaredEntryCount !== c.entries.length) blockers.push('declared-entry-count-mismatch');
  if (c.entries.length === 0) blockers.push('empty-entries');
  if (c.entries.length > config.maxEntries) blockers.push('too-many-entries');

  const registered = c.registeredHeadings ? new Set(c.registeredHeadings) : null;
  if (registered === null) blockers.push('heading-registry-missing');
  const classes = c.registeredClasses ? new Set(c.registeredClasses) : null;
  if (classes === null) blockers.push('class-registry-missing');
  const deprecated = new Set(c.deprecatedHeadings ?? []);
  const aliasMap = c.aliasMap ?? {};

  const seenIds = new Set<string>();
  const canonical = new Map<string, string>(); // 正名 -> 首个 entryId
  const headingTypes = new Map<string, SendPacketCatalogEntryType>();
  const classOwners = new Map<string, string>(); // 分类号 -> 主标目
  let primaryCount = 0;
  let primaryClassification: string | null = null;
  const crossRefs: SendPacketCatalogEntry[] = [];

  for (const e of c.entries) {
    if (seenIds.has(e.entryId)) blockers.push(`duplicate-entry-id:${e.entryId}`);
    seenIds.add(e.entryId);
    if (!e.sourceRef) blockers.push(`missing-entry-source:${e.entryId}`);
    if (!CATALOG_ENTRY_TYPES.includes(e.entryType)) {
      blockers.push(`bad-entry-type:${e.entryId}`);
      continue;
    }
    if (!HEADING_RE.test(e.heading)) {
      blockers.push(`bad-heading-form:${e.entryId}`);
      continue;
    }
    if (FORBIDDEN_HEADINGS.includes(e.heading)) {
      blockers.push(`heading-impersonates-permission:${e.entryId}`);
      continue;
    }
    if (FORBIDDEN_VALUES.includes(e.heading)) {
      blockers.push(`forbidden-heading-value:${e.entryId}`);
    }
    if (deprecated.has(e.heading)) blockers.push(`deprecated-heading:${e.entryId}`);

    if (e.entryType === 'cross-ref') {
      crossRefs.push(e);
      continue;
    }

    if (!e.authorityRef) blockers.push(`missing-authority-ref:${e.entryId}`);
    let canon = e.heading;
    if (aliasMap[e.heading]) {
      blockers.push(`alias-not-canonical:${e.entryId}`);
      canon = aliasMap[e.heading];
    }
    if (registered !== null && !registered.has(canon)) {
      blockers.push(`unregistered-heading:${e.entryId}`);
    }
    if (canonical.has(canon)) blockers.push(`duplicate-heading:${canon}`);
    else {
      canonical.set(canon, e.entryId);
      headingTypes.set(canon, e.entryType);
    }

    if (e.entryType === 'primary') {
      primaryCount += 1;
      const code = e.classificationCode;
      if (!code || !CLASS_RE.test(code)) {
        blockers.push(`bad-classification-code:${e.entryId}`);
      } else {
        primaryClassification = code;
        if (code.split('/').length > config.maxClassDepth) {
          blockers.push(`class-too-deep:${e.entryId}`);
        }
        if (code === canon) blockers.push(`class-impersonates-heading:${e.entryId}`);
        if (classes !== null) {
          const parts = code.split('/');
          const prefixes = parts.map((_, i) => parts.slice(0, i + 1).join('/'));
          if (!prefixes.some((p) => classes.has(p))) {
            blockers.push(`unregistered-class:${e.entryId}`);
          }
        }
        if (classOwners.has(code) && classOwners.get(code) !== canon) {
          blockers.push(`class-shared-by-primaries:${code}`);
        } else classOwners.set(code, canon);
      }
    } else if (e.classificationCode) {
      blockers.push(`non-primary-with-class:${e.entryId}`);
    }
  }

  if (primaryCount === 0) blockers.push('missing-primary-heading');
  if (primaryCount > 1) blockers.push('multiple-primary-headings');

  // 参见链:指空/自指/成环/超深/see-also 链式转引逐件点名。
  const seeEdges = new Map<string, string>();
  for (const e of crossRefs) {
    if (!e.crossRefKind) blockers.push(`missing-cross-ref-kind:${e.entryId}`);
    if (!e.seeTo || !HEADING_RE.test(e.seeTo)) {
      blockers.push(`bad-see-to:${e.entryId}`);
      continue;
    }
    if (e.seeTo === e.heading) {
      blockers.push(`cross-ref-self:${e.entryId}`);
      continue;
    }
    const targetKnown =
      canonical.has(e.seeTo) || (registered !== null && registered.has(e.seeTo));
    if (!targetKnown) blockers.push(`cross-ref-dangling:${e.entryId}`);
    if (e.crossRefKind === 'see-also') {
      const t = headingTypes.get(e.seeTo);
      if (t !== undefined && t !== 'subject' && t !== 'series') {
        blockers.push(`see-also-not-subject-or-series:${e.entryId}`);
      }
    }
    if (seeEdges.has(e.heading)) blockers.push(`duplicate-cross-ref-from:${e.heading}`);
    else seeEdges.set(e.heading, e.seeTo);
  }
  for (const e of crossRefs) {
    if (!e.seeTo) continue;
    const visited = new Set<string>([e.heading]);
    let cur: string | undefined = e.seeTo;
    let depth = 1;
    let cyclic = false;
    while (cur !== undefined && seeEdges.has(cur)) {
      if (visited.has(cur)) {
        cyclic = true;
        break;
      }
      visited.add(cur);
      cur = seeEdges.get(cur);
      depth += 1;
    }
    if (cyclic) blockers.push(`cross-ref-cycle:${e.entryId}`);
    else if (depth > config.maxCrossRefDepth + 1) {
      blockers.push(`cross-ref-too-deep:${e.entryId}`);
    }
  }

  if (!c.catalogedBy) blockers.push('missing-cataloger');
  else if (c.catalogedBy === c.preparedBy) blockers.push('self-cataloging');
  const catalogedAt = parseTime(c.catalogedAt);
  if (catalogedAt === null) blockers.push('missing-cataloged-at');
  else if (catalogedAt > nowMs) blockers.push('cataloged-in-future');
  if (!c.catalogingEvidenceRef) blockers.push('missing-cataloging-evidence');
  if (c.priority === 'high' || c.priority === 'critical') {
    if (!c.verifiedBy || !c.verifyEvidenceRef) blockers.push('missing-catalog-verifier');
    else if (c.verifiedBy === c.preparedBy || c.verifiedBy === c.catalogedBy) {
      blockers.push('verifier-not-independent');
    }
  }

  const recatalogs = c.recatalogCount ?? 0;
  if (!Number.isInteger(recatalogs) || recatalogs < 0) blockers.push('bad-recatalog-count');
  else {
    if (recatalogs > config.maxRecatalogs) blockers.push('recatalog-cap-exceeded');
    if (recatalogs > 0 && (!c.previousCatalogingRef || !c.recatalogCause)) {
      blockers.push('recatalog-missing-previous-or-cause');
    }
  }

  const expiresAt = parseTime(c.catalogExpiresAt);
  let dueSoon = false;
  let expired = false;
  if (expiresAt === null) blockers.push('missing-catalog-expiry');
  else if (expiresAt <= nowMs) expired = true;
  else if (expiresAt - nowMs <= config.dueSoonHours * 3600_000) dueSoon = true;

  if (c.objectionOpen) blockers.push('objection-open');

  let verdict: SendPacketCatalogingVerdict;
  if (c.superseded || c.recalled) verdict = 'moot';
  else if (expired) verdict = 'catalog-expired';
  else if (blockers.length > 0) verdict = 'blocked';
  else {
    const eff = parseTime(c.effectiveAt);
    verdict = eff !== null && eff > nowMs ? 'awaiting-effective' : 'cataloging-ready';
  }
  if (expired && verdict === 'catalog-expired') blockers.push('catalog-expired');

  return {
    catalogingCaseId: c.catalogingCaseId,
    packetRef: c.packetRef,
    verdict,
    blockers,
    remainingDoorCount,
    dueSoon,
    entryCount: c.entries.length,
    canonicalHeadings: [...canonical.keys()].sort(),
    primaryClassification,
  };
}

export function summarizeSendPacketCataloging(
  cases: SendPacketCatalogingCase[],
  now: string,
  config: SendPacketCatalogingConfig = DEFAULT_SEND_PACKET_CATALOGING_CONFIG,
): SendPacketCatalogingSummary {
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
      if (activePackets.has(c.packetRef)) r.blockers.push('duplicate-active-cataloging');
      activePackets.add(c.packetRef);
    }
    if (r.blockers.length > 0 && r.verdict === 'cataloging-ready') r.verdict = 'blocked';
    return r;
  });
  const catalogingClear =
    config.enabled && cases.length > 0
      ? results.filter((r) => r.verdict === 'cataloging-ready').map((r) => r.catalogingCaseId)
      : [];
  return {
    enabled: config.enabled,
    results,
    catalogingClear,
    passed:
      config.enabled &&
      cases.length > 0 &&
      results.every((r) => r.verdict === 'cataloging-ready'),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketCatalogingClear(
  cases: SendPacketCatalogingCase[],
  now: string,
  config: SendPacketCatalogingConfig = DEFAULT_SEND_PACKET_CATALOGING_CONFIG,
): void {
  const s = summarizeSendPacketCataloging(cases, now, config);
  if (!s.passed) throw new Error('send packet cataloging not clear');
}
