// 数据源自动化获取目录卡读回批量入仓口径 · 自动化获取升级第九片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收,增源只改队列不再逐源手工派单,
//  指挥官只验收偏差;16:14 订正:不是新起炉灶,是现役农场加引擎管线升级成
//  总线触发、会员开关、偏差验收 · liudi-auto-s1w26-1225)
//
// 本片只建目录卡读回批量入仓口径模型(纯内存状态机),不真入仓、不碰 D1、不推仓:
// - 对版才入仓:读回须与事先登记的期望对版——门已登记、目录卡引用一致、
//   版本与期望版本全等、sha256 为 64 位 hex、读回时刻不旧于上次入仓,
//   五件齐才记入仓;登记期望本身不等于已获取/已入仓/已验收。
// - 错版进偏差:未登记门/引用错版/版本错版/sha 坏/读回过旧/同批重门,
//   逐项进偏差清单并点名原因,不静默丢弃、不垫数、不冒充入仓;
//   偏差验收仍归偏差台账逐项销,本片只登记不销账。
// - 批量部分成功分账:一批可部分成功,结果三账对平
//   total = ingested + deviationCount + duplicateCount;
//   同门同 sha 重复读回记 duplicate 不重复入仓、不算偏差、不刷入仓数;
//   空批不算成功直接抛,同 batchId 重投直接抛防重复记账。
// - 默认关 fail-closed(enabled 默认 false):关着时期望登记/批量入仓/真入仓
//   断言直接抛,不因读回到达自动真入仓;本片不提供真入仓函数。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type CatalogReadbackDeviationKind =
  | 'unregistered-door'
  | 'card-ref-mismatch'
  | 'version-mismatch'
  | 'bad-sha256'
  | 'stale-readback'
  | 'duplicate-door-in-batch';

export interface CatalogExpectationInput {
  doorId: string;
  /** 期望的目录卡引用;读回引用须与此全等。 */
  catalogCardRef: string;
  /** 期望的目录卡版本;读回版本须与此全等,不猜新旧兼容。 */
  expectedVersion: string;
}

export interface CatalogExpectation extends CatalogExpectationInput {
  registeredAt: string;
  ingestedCount: number;
  lastIngestedSha256: string | null;
  lastIngestedVersion: string | null;
  lastIngestedAt: string | null;
}

export interface CatalogReadbackItem {
  doorId: string;
  catalogCardRef: string;
  version: string;
  sha256: string;
  readbackAt: string;
}

export type CatalogReadbackVerdict =
  | { doorId: string; outcome: 'ingested'; sha256: string; version: string }
  | { doorId: string; outcome: 'duplicate'; sha256: string; detail: string }
  | { doorId: string; outcome: 'deviation'; kind: CatalogReadbackDeviationKind; detail: string };

export interface CatalogReadbackDeviation {
  batchId: string;
  doorId: string;
  kind: CatalogReadbackDeviationKind;
  detail: string;
  at: string;
}

export interface CatalogReadbackBatchResult {
  batchId: string;
  evidenceRef: string;
  total: number;
  ingested: number;
  deviationCount: number;
  duplicateCount: number;
  /** 部分成功:有入仓也有偏差/重复;全对版或全错版都不算部分成功。 */
  partial: boolean;
  allIngested: boolean;
  verdicts: CatalogReadbackVerdict[];
}

export interface AutoAcquireCatalogReadbackStore {
  enabled: boolean;
  expectations: Map<string, CatalogExpectation>;
  deviations: CatalogReadbackDeviation[];
  batches: Map<string, CatalogReadbackBatchResult>;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const SHA256_HEX = /^[0-9a-f]{64}$/;

export function createAutoAcquireCatalogReadbackStore(
  enabled = false,
): AutoAcquireCatalogReadbackStore {
  return {
    enabled,
    expectations: new Map(),
    deviations: [],
    batches: new Map(),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 真入仓前断言:开关关直接抛,本片不提供真入仓函数。 */
export function assertAutoAcquireCatalogReadbackAllowed(
  store: AutoAcquireCatalogReadbackStore,
): void {
  if (!store.enabled) {
    throw new Error('auto-acquire-catalog-readback: store disabled (fail-closed), no ingest');
  }
}

/**
 * 登记目录卡期望:对版的基准。重门/空引用/空版本直接抛;
 * 登记不抓取、不入仓,版本变更须新登记口径,不在本片静默改期望。
 */
export function registerCatalogExpectation(
  store: AutoAcquireCatalogReadbackStore,
  input: CatalogExpectationInput,
  registeredAt: string,
): CatalogExpectation {
  assertAutoAcquireCatalogReadbackAllowed(store);
  if (!input.doorId.trim()) {
    throw new Error('auto-acquire-catalog-readback: doorId required');
  }
  if (!input.catalogCardRef.trim() || !input.expectedVersion.trim()) {
    throw new Error(
      `auto-acquire-catalog-readback: catalogCardRef and expectedVersion required for ${input.doorId}`,
    );
  }
  if (store.expectations.has(input.doorId)) {
    throw new Error(`auto-acquire-catalog-readback: duplicate expectation ${input.doorId}`);
  }
  const expectation: CatalogExpectation = {
    ...input,
    registeredAt,
    ingestedCount: 0,
    lastIngestedSha256: null,
    lastIngestedVersion: null,
    lastIngestedAt: null,
  };
  store.expectations.set(expectation.doorId, expectation);
  return expectation;
}

function judgeItem(
  store: AutoAcquireCatalogReadbackStore,
  item: CatalogReadbackItem,
  seenInBatch: Set<string>,
): CatalogReadbackVerdict {
  if (seenInBatch.has(item.doorId)) {
    return {
      doorId: item.doorId, outcome: 'deviation', kind: 'duplicate-door-in-batch',
      detail: '同批同门重复读回,只认首项,其余进偏差不重复入仓',
    };
  }
  seenInBatch.add(item.doorId);
  const expectation = store.expectations.get(item.doorId);
  if (!expectation) {
    return {
      doorId: item.doorId, outcome: 'deviation', kind: 'unregistered-door',
      detail: '读回门未登记目录卡期望,无处对版不入仓',
    };
  }
  if (item.catalogCardRef !== expectation.catalogCardRef) {
    return {
      doorId: item.doorId, outcome: 'deviation', kind: 'card-ref-mismatch',
      detail: '目录卡引用错版,与登记期望不一致不入仓',
    };
  }
  if (item.version !== expectation.expectedVersion) {
    return {
      doorId: item.doorId, outcome: 'deviation', kind: 'version-mismatch',
      detail: '目录卡版本错版,与期望版本不全等不入仓,不猜兼容',
    };
  }
  if (!SHA256_HEX.test(item.sha256)) {
    return {
      doorId: item.doorId, outcome: 'deviation', kind: 'bad-sha256',
      detail: 'sha256 不是 64 位 hex,读回完整性无据不入仓',
    };
  }
  if (item.sha256 === expectation.lastIngestedSha256) {
    return {
      doorId: item.doorId, outcome: 'duplicate', sha256: item.sha256,
      detail: '同门同 sha 已入仓,重复读回不重复记账',
    };
  }
  if (expectation.lastIngestedAt !== null
    && Date.parse(item.readbackAt) <= Date.parse(expectation.lastIngestedAt)) {
    return {
      doorId: item.doorId, outcome: 'deviation', kind: 'stale-readback',
      detail: '读回时刻不新于上次入仓,旧读回不覆盖新账',
    };
  }
  expectation.ingestedCount += 1;
  expectation.lastIngestedSha256 = item.sha256;
  expectation.lastIngestedVersion = item.version;
  expectation.lastIngestedAt = item.readbackAt;
  return {
    doorId: item.doorId, outcome: 'ingested',
    sha256: item.sha256, version: item.version,
  };
}

/**
 * 目录卡读回批量入仓:逐项对版判定,部分成功如实分账。
 * 每批必须带 evidenceRef;空批/同 batchId 重投直接抛,不垫成功数。
 */
export function ingestCatalogReadbackBatch(
  store: AutoAcquireCatalogReadbackStore,
  batchId: string,
  items: readonly CatalogReadbackItem[],
  evidenceRef: string,
): CatalogReadbackBatchResult {
  assertAutoAcquireCatalogReadbackAllowed(store);
  if (!batchId.trim()) {
    throw new Error('auto-acquire-catalog-readback: batchId required');
  }
  if (!evidenceRef.trim()) {
    throw new Error('auto-acquire-catalog-readback: evidenceRef required');
  }
  if (items.length === 0) {
    throw new Error('auto-acquire-catalog-readback: empty batch is not a success');
  }
  if (store.batches.has(batchId)) {
    throw new Error(`auto-acquire-catalog-readback: duplicate batch ${batchId}`);
  }
  const seenInBatch = new Set<string>();
  const verdicts = items.map((item) => judgeItem(store, item, seenInBatch));
  let ingested = 0;
  let deviationCount = 0;
  let duplicateCount = 0;
  verdicts.forEach((verdict, index) => {
    if (verdict.outcome === 'ingested') ingested += 1;
    else if (verdict.outcome === 'duplicate') duplicateCount += 1;
    else {
      deviationCount += 1;
      store.deviations.push({
        batchId,
        doorId: verdict.doorId,
        kind: verdict.kind,
        detail: verdict.detail,
        at: items[index].readbackAt,
      });
    }
  });
  const result: CatalogReadbackBatchResult = {
    batchId,
    evidenceRef,
    total: items.length,
    ingested,
    deviationCount,
    duplicateCount,
    partial: ingested > 0 && ingested < items.length,
    allIngested: ingested === items.length,
    verdicts,
  };
  store.batches.set(batchId, result);
  return result;
}

/** 偏差清单:验收只看这张清单逐项销;返回副本防外部改账。 */
export function catalogReadbackDeviations(
  store: AutoAcquireCatalogReadbackStore,
): readonly CatalogReadbackDeviation[] {
  return store.deviations.map((d) => ({ ...d }));
}

/** 全仓分账汇总:批次数与三账合计一处可查,不冒充已验收。 */
export function catalogReadbackSummary(store: AutoAcquireCatalogReadbackStore): {
  expectations: number;
  batches: number;
  total: number;
  ingested: number;
  deviationCount: number;
  duplicateCount: number;
} {
  let total = 0;
  let ingested = 0;
  let deviationCount = 0;
  let duplicateCount = 0;
  for (const batch of store.batches.values()) {
    total += batch.total;
    ingested += batch.ingested;
    deviationCount += batch.deviationCount;
    duplicateCount += batch.duplicateCount;
  }
  return {
    expectations: store.expectations.size,
    batches: store.batches.size,
    total,
    ingested,
    deviationCount,
    duplicateCount,
  };
}

export const AUTO_ACQUIRE_CATALOG_READBACK_SNAPSHOT = {
  ingestRule: 'exact-match-only-registered-door+card-ref+version+sha256+fresh-readback',
  mismatchRule: 'every-mismatch-to-deviation-list-named-no-silent-drop',
  batchRule: 'partial-success-three-ledger-total=ingested+deviations+duplicates',
  duplicateRule: 'same-door-same-sha-counted-duplicate-not-reingested',
  defaultEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;
