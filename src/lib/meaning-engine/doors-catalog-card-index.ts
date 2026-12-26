// 意义引擎目录卡索引口径 · 新功能片(liudi-new-s4w92-1225 · 2026-12-25)
//
// 背景:208 门各有目录卡(catalog-card:source/door/endpoint/sha256/
// 样本条目),但卡片散在各门文件里,没有统一索引口径:哪门缺卡、
// 卡到第几版、登记 sha 与卡面 sha 对不对得上,全靠逐件翻文件。
// 本片建目录卡索引口径:卡片登记/版本/sha/缺卡点名,只判读点名,
// 不真入仓、不读文件系统冒充实查、不碰 D1、不推仓。登记≠入仓,
// 索引齐≠已送达 gw/阿拉丁≠闭环≠验收。
//
// 口径:
// - 卡片登记:doorId+version(正整数)+sha256(64 位小写十六进制)+
//   evidenceRef+registeredAt 五件齐才入索引;缺件/坏形直接抛点名,
//   不垫版本不垫 sha。
// - 版本账:同门可登记多版,当前版=最高版;同门同版重复登记抛
//   (不覆盖旧账);同门同版 sha 不同抛 sha-conflict(同版两卡);
//   新版 sha 与旧版全同抛 sha-unchanged(换版没换卡,防刷版)。
// - 缺卡点名:期望门集(调用方传入注册表/总览实查结果)逐门对
//   索引,无卡逐件列入 missingCards;索引有、期望集外的列入
//   extraCards;期望最低版给定时,当前版低于最低版逐件列入
//   staleCards(doorId/当前版/期望版),不混称缺卡。
// - 空不通过:期望门集为空恒不通过(空≠全有卡,防实查失败读成
//   零缺卡);索引为空而期望非空,全门缺卡逐件点名。
// - 默认关 fail-closed:enabled 默认 false,关着登记/判读直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export interface CatalogCardEntry {
  doorId: string;
  /** 目录卡版本,正整数,同门递增。 */
  version: number;
  /** 卡面 sha256,64 位小写十六进制。 */
  sha256: string;
  evidenceRef: string;
  registeredAt: string;
}

export interface StaleCard {
  doorId: string;
  currentVersion: number;
  expectedMinVersion: number;
}

export interface CatalogCardIndexVerdict {
  /** 期望非空且缺卡/多卡/陈卡全零才 true。 */
  complete: boolean;
  expectedDoors: number;
  indexedDoors: number;
  missingCards: string[];
  extraCards: string[];
  staleCards: StaleCard[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface CatalogCardIndex {
  enabled: boolean;
  entries: CatalogCardEntry[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 建片时实盘锚点(208 门全接;仅作锚点,不冒充目录卡已逐门实查)。 */
export const CATALOG_CARD_INDEX_SNAPSHOT = {
  at: '2026-12-25T17:04:00+08:00',
  overviewDoors: 208,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

const SHA256_RE = /^[0-9a-f]{64}$/;

export function createCatalogCardIndex(enabled = false): CatalogCardIndex {
  return { enabled, entries: [], delivered: false, accepted: false, price: null, chainClosed: false };
}

function assertEnabled(index: CatalogCardIndex): void {
  if (!index.enabled) {
    throw new Error('doors-catalog-card-index-disabled');
  }
}

function validateEntry(entry: CatalogCardEntry): void {
  if (!entry.doorId.trim()) throw new Error('doors-catalog-card-index-empty-door');
  if (!Number.isInteger(entry.version) || entry.version < 1) {
    throw new Error(`doors-catalog-card-index-bad-version:${entry.doorId}:${entry.version}`);
  }
  if (!SHA256_RE.test(entry.sha256)) {
    throw new Error(`doors-catalog-card-index-bad-sha256:${entry.doorId}`);
  }
  if (!entry.evidenceRef.trim()) {
    throw new Error(`doors-catalog-card-index-missing-evidence:${entry.doorId}`);
  }
  if (!entry.registeredAt.trim() || Number.isNaN(Date.parse(entry.registeredAt))) {
    throw new Error(`doors-catalog-card-index-bad-registered-at:${entry.doorId}`);
  }
}

/**
 * 登记一张目录卡:五件齐、形正才入索引。
 * 同门同版重复抛;同门同版 sha 不同抛 sha-conflict;
 * 新版 sha 与该门任一旧版全同抛 sha-unchanged。
 * 返回新索引,原索引不可变。
 */
export function registerCatalogCard(
  index: CatalogCardIndex,
  entry: CatalogCardEntry,
): CatalogCardIndex {
  assertEnabled(index);
  validateEntry(entry);
  const sameDoor = index.entries.filter((e) => e.doorId === entry.doorId);
  const sameVersion = sameDoor.find((e) => e.version === entry.version);
  if (sameVersion) {
    if (sameVersion.sha256 !== entry.sha256) {
      throw new Error(
        `doors-catalog-card-index-sha-conflict:${entry.doorId}:v${entry.version}`,
      );
    }
    throw new Error(`doors-catalog-card-index-duplicate:${entry.doorId}:v${entry.version}`);
  }
  if (sameDoor.some((e) => e.sha256 === entry.sha256)) {
    throw new Error(`doors-catalog-card-index-sha-unchanged:${entry.doorId}:v${entry.version}`);
  }
  return { ...index, entries: [...index.entries, { ...entry }] };
}

/** 某门当前版(最高版)条目;无卡恒 null,不垫数。 */
export function currentCatalogCard(
  index: CatalogCardIndex,
  doorId: string,
): CatalogCardEntry | null {
  assertEnabled(index);
  const sameDoor = index.entries.filter((e) => e.doorId === doorId);
  if (sameDoor.length === 0) return null;
  return sameDoor.reduce((a, b) => (b.version > a.version ? b : a));
}

/**
 * 索引对期望门集判读:缺卡/多卡/陈卡逐件点名分列。
 * expectedMinVersions 给定时查陈卡;期望集为空恒不通过;
 * 期望集重复登记直接抛,不双计。
 */
export function auditCatalogCardIndex(
  index: CatalogCardIndex,
  expectedDoors: readonly string[],
  expectedMinVersions?: Readonly<Record<string, number>>,
): CatalogCardIndexVerdict {
  assertEnabled(index);
  const expected = new Set<string>();
  for (const doorId of expectedDoors) {
    if (!doorId.trim()) throw new Error('doors-catalog-card-index-empty-expected-door');
    if (expected.has(doorId)) {
      throw new Error(`doors-catalog-card-index-duplicate-expected:${doorId}`);
    }
    expected.add(doorId);
  }
  const indexed = new Set(index.entries.map((e) => e.doorId));
  const missingCards = [...expected].filter((d) => !indexed.has(d)).sort();
  const extraCards = [...indexed].filter((d) => !expected.has(d)).sort();
  const staleCards: StaleCard[] = [];
  if (expectedMinVersions) {
    for (const [doorId, minVersion] of Object.entries(expectedMinVersions)) {
      if (!Number.isInteger(minVersion) || minVersion < 1) {
        throw new Error(`doors-catalog-card-index-bad-min-version:${doorId}:${minVersion}`);
      }
      const current = currentCatalogCard(index, doorId);
      if (current && current.version < minVersion) {
        staleCards.push({ doorId, currentVersion: current.version, expectedMinVersion: minVersion });
      }
    }
    staleCards.sort((a, b) => a.doorId.localeCompare(b.doorId));
  }
  const complete =
    expected.size > 0 &&
    missingCards.length === 0 &&
    extraCards.length === 0 &&
    staleCards.length === 0;
  return {
    complete,
    expectedDoors: expected.size,
    indexedDoors: indexed.size,
    missingCards,
    extraCards,
    staleCards,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
