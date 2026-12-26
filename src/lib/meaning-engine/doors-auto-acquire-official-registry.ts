// 数据源自动化获取 · 官方门登记口径模型 · 自动化获取升级第二十三片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官16:14 订正:自动化获取不是
//  新起炉灶,是把现役农场加引擎管线升级成总线触发、会员开关、偏差验收;
//  偏差三处之一「官方门登记」未闭合,本片只钉登记口径 · liudi-auto-s1w40-1225)
//
// 本片只建「官方门登记」口径模型(纯内存状态机),不真登记、不碰 D1、不推仓:
// - 四件齐才算官方门登记:官方身份凭据(official-credential)、注册表行
//   (registry-row)、目录卡(catalog-card)、许可(license)逐件记账;四件全齐
//   状态才翻 official-registered,缺任一件恒 pending-official-registry 并逐项
//   点名缺哪件,不垫数、不冒充已登记;登记不等于已点火/已抓取/已入仓/已验收。
// - 官方身份不靠自称:身份凭据须带 publisherRef 且 officialPublisher=true,
//   非官方发布者凭据直接抛,不许把 licensed/public 门冒充 official 登记;
//   门形判定归 gate-shape 片,本片只认凭据证据不重新分类。
// - 许可未核不算齐:许可件须带 licenseRef 且 licenseChecked=true,未核许可
//   (unchecked)直接抛不记账,商用/署名口径归 legal-gate 片另账,本片不判商用。
// - 每件证据必填:每件须带 evidenceRef 与 recordedAt,无证据直接抛不记账;
//   同一件重复记账直接抛防刷账(同证据同件也不重复计),改件须新登记另账。
// - 顺序不写死、齐全才算:四件可任意序到达,但状态只认齐全;半登记门
//   单列 pending 名单供偏差验收(official-gate-registry 偏差),不混入已登记
//   名单、不双计;偏差销账归 deviation-accept 片,本片不自销。
// - 默认关 fail-closed:enabled 默认 false;关着时四件记账照常(登记是维护动作,
//   不点火不真登记),但可跑断言直接抛、可跑名单恒空。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type OfficialRegistryPieceKind =
  | 'official-credential'
  | 'registry-row'
  | 'catalog-card'
  | 'license';

export const OFFICIAL_REGISTRY_PIECE_KINDS: readonly OfficialRegistryPieceKind[] = [
  'official-credential',
  'registry-row',
  'catalog-card',
  'license',
] as const;

export type OfficialRegistryStatus = 'pending-official-registry' | 'official-registered';

export interface OfficialRegistryPieceRecord {
  kind: OfficialRegistryPieceKind;
  /** 该件证据引用(凭据回读/注册表行/目录卡/许可文本),无证据不记账。 */
  evidenceRef: string;
  recordedAt: string;
  /** 仅 official-credential 件:官方发布者引用(机构/官方域名),必填。 */
  publisherRef?: string;
  /** 仅 official-credential 件:须为 true,非官方凭据不许冒充官方门。 */
  officialPublisher?: boolean;
  /** 仅 registry-row 件:注册表行引用,必填。 */
  registryRowRef?: string;
  /** 仅 catalog-card 件:目录卡引用,必填。 */
  catalogCardRef?: string;
  /** 仅 license 件:许可引用,必填。 */
  licenseRef?: string;
  /** 仅 license 件:须为 true,未核许可不算齐。 */
  licenseChecked?: boolean;
}

export interface OfficialRegistryEntry {
  doorId: string;
  sourceName: string;
  pieces: Partial<Record<OfficialRegistryPieceKind, OfficialRegistryPieceRecord>>;
  status: OfficialRegistryStatus;
  /** 四件齐的时刻;未齐恒 null,不垫数。 */
  registeredAt: string | null;
  /** 登记不点火:恒 false,点火归总线触发/闹钟例程另账。 */
  ignited: false;
}

export interface OfficialRegistry {
  enabled: boolean;
  entries: Map<string, OfficialRegistryEntry>;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export function createOfficialRegistry(enabled = false): OfficialRegistry {
  return {
    enabled,
    entries: new Map(),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 缺件点名:按四件固定序逐项列缺,齐全恒空数组。 */
export function officialRegistryMissing(
  entry: OfficialRegistryEntry,
): OfficialRegistryPieceKind[] {
  return OFFICIAL_REGISTRY_PIECE_KINDS.filter((kind) => !entry.pieces[kind]);
}

function refreshStatus(entry: OfficialRegistryEntry, at: string): void {
  if (officialRegistryMissing(entry).length === 0) {
    entry.status = 'official-registered';
    entry.registeredAt = at;
  } else {
    entry.status = 'pending-official-registry';
    entry.registeredAt = null;
  }
}

/**
 * 开官方门登记:新门先开一行待四件,重复 doorId 直接抛不覆盖。
 * 开行不等于已登记,四件齐才翻 official-registered。
 */
export function openOfficialRegistryEntry(
  registry: OfficialRegistry,
  doorId: string,
  sourceName: string,
): OfficialRegistryEntry {
  if (!doorId.trim()) throw new Error('official-registry: doorId required');
  if (!sourceName.trim()) {
    throw new Error(`official-registry: sourceName required for ${doorId}`);
  }
  if (registry.entries.has(doorId)) {
    throw new Error(`official-registry: duplicate door ${doorId} (重复开行拒绝,不覆盖)`);
  }
  const entry: OfficialRegistryEntry = {
    doorId,
    sourceName,
    pieces: {},
    status: 'pending-official-registry',
    registeredAt: null,
    ignited: false,
  };
  registry.entries.set(doorId, entry);
  return entry;
}

function validatePiece(doorId: string, record: OfficialRegistryPieceRecord): void {
  if (!OFFICIAL_REGISTRY_PIECE_KINDS.includes(record.kind)) {
    throw new Error(
      `official-registry: unknown piece kind ${String(record.kind)} for ${doorId}`,
    );
  }
  if (!record.evidenceRef.trim()) {
    throw new Error(
      `official-registry: evidenceRef required for ${doorId} ${record.kind} (无证据不记账)`,
    );
  }
  if (!record.recordedAt.trim()) {
    throw new Error(`official-registry: recordedAt required for ${doorId} ${record.kind}`);
  }
  switch (record.kind) {
    case 'official-credential':
      if (!record.publisherRef?.trim()) {
        throw new Error(
          `official-registry: publisherRef required for ${doorId} (官方身份凭据缺发布者引用)`,
        );
      }
      if (record.officialPublisher !== true) {
        throw new Error(
          `official-registry: ${doorId} credential is not an official publisher (非官方凭据不许冒充官方门)`,
        );
      }
      break;
    case 'registry-row':
      if (!record.registryRowRef?.trim()) {
        throw new Error(
          `official-registry: registryRowRef required for ${doorId} (注册表行缺引用)`,
        );
      }
      break;
    case 'catalog-card':
      if (!record.catalogCardRef?.trim()) {
        throw new Error(
          `official-registry: catalogCardRef required for ${doorId} (目录卡缺引用)`,
        );
      }
      break;
    case 'license':
      if (!record.licenseRef?.trim()) {
        throw new Error(`official-registry: licenseRef required for ${doorId} (许可缺引用)`);
      }
      if (record.licenseChecked !== true) {
        throw new Error(
          `official-registry: license unchecked for ${doorId} (许可未核不算齐,不记账)`,
        );
      }
      break;
  }
}

/**
 * 记一件:证据与该件专属引用必填,同一件重复记账直接抛防刷账;
 * 第四件落账当刻状态翻 official-registered 并记 registeredAt。
 * 本函数只记口径账,不真登记/不写注册表/不碰 D1。
 */
export function recordOfficialRegistryPiece(
  registry: OfficialRegistry,
  doorId: string,
  record: OfficialRegistryPieceRecord,
): OfficialRegistryEntry {
  const entry = registry.entries.get(doorId);
  if (!entry) {
    throw new Error(`official-registry: unknown door ${doorId} (未开行不记件)`);
  }
  validatePiece(doorId, record);
  if (entry.pieces[record.kind]) {
    throw new Error(
      `official-registry: ${record.kind} already recorded for ${doorId} (同件重复记账拒绝防刷账)`,
    );
  }
  entry.pieces[record.kind] = { ...record };
  refreshStatus(entry, record.recordedAt);
  return entry;
}

/** 已登记名单:只列四件齐的官方门,半登记不混入。 */
export function officialRegistryRegisteredDoorIds(registry: OfficialRegistry): string[] {
  return [...registry.entries.values()]
    .filter((e) => e.status === 'official-registered')
    .map((e) => e.doorId)
    .sort();
}

/**
 * 半登记名单:逐门点名缺哪件,供偏差验收(official-gate-registry 偏差),
 * 不双计;本片只列偏差不自销,销账归 deviation-accept 片。
 */
export function officialRegistryPending(
  registry: OfficialRegistry,
): { doorId: string; deviationKind: 'official-gate-registry'; missing: OfficialRegistryPieceKind[] }[] {
  return [...registry.entries.values()]
    .filter((e) => e.status === 'pending-official-registry')
    .map((e) => ({
      doorId: e.doorId,
      deviationKind: 'official-gate-registry' as const,
      missing: officialRegistryMissing(e),
    }))
    .sort((a, b) => a.doorId.localeCompare(b.doorId));
}

/**
 * 可跑前断言:默认关直接抛;四件未齐直接抛并逐项点名缺件;
 * 未知门直接抛不垫结果。本片不提供真点火/真抓取函数。
 */
export function assertOfficialDoorRunnable(
  registry: OfficialRegistry,
  doorId: string,
): void {
  if (!registry.enabled) {
    throw new Error('official-registry: registry disabled (fail-closed), no run');
  }
  const entry = registry.entries.get(doorId);
  if (!entry) {
    throw new Error(`official-registry: unknown door ${doorId} (未登记不可跑)`);
  }
  const missing = officialRegistryMissing(entry);
  if (missing.length > 0) {
    throw new Error(
      `official-registry: ${doorId} missing ${missing.join(',')} (四件未齐不算官方门登记,不可跑)`,
    );
  }
}

/** 可跑名单:默认关恒空;开闸也只列四件齐已登记官方门,真跑归闹钟/总线触发。 */
export function officialRegistryRunnableDoorIds(registry: OfficialRegistry): string[] {
  if (!registry.enabled) return [];
  return officialRegistryRegisteredDoorIds(registry);
}

export interface OfficialRegistrySummary {
  opened: number;
  registered: number;
  pending: number;
  missingByKind: Record<OfficialRegistryPieceKind, number>;
  ignited: 0;
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 汇总一处可查:开行/已登记/半登记/缺件分账,真数未翻。 */
export function officialRegistrySummary(
  registry: OfficialRegistry,
): OfficialRegistrySummary {
  const missingByKind: Record<OfficialRegistryPieceKind, number> = {
    'official-credential': 0,
    'registry-row': 0,
    'catalog-card': 0,
    license: 0,
  };
  let registered = 0;
  for (const entry of registry.entries.values()) {
    if (entry.status === 'official-registered') registered += 1;
    for (const kind of officialRegistryMissing(entry)) missingByKind[kind] += 1;
  }
  return {
    opened: registry.entries.size,
    registered,
    pending: registry.entries.size - registered,
    missingByKind,
    ignited: 0,
    enabled: registry.enabled,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export const OFFICIAL_REGISTRY_SNAPSHOT = {
  pieces: 'official-credential+registry-row+catalog-card+license',
  registrationRule: 'all-four-pieces-required-missing-named-not-registered',
  credentialRule: 'official-publisher-evidence-required-no-impersonation',
  licenseRule: 'license-checked-required-unchecked-not-counted',
  orderRule: 'any-order-completeness-only',
  deviationKind: 'official-gate-registry',
  evidenceRule: 'evidence-required-per-piece-duplicate-piece-rejected',
  defaultEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;
