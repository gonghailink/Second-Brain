// 意义引擎总览供数契约 · 新功能片(停轮刷快照,改建契约口径)
// (liudi-new-s4w90-1225 · 2026-12-25)
//
// 背景:208 门全接后,总览(doors-overview)是下游供数的唯一形状来源,
// 供数片 doors-bus-membership-overview-supply 管逐用户清单对账供数;
// 本片管契约本身——总览供出去的形状必须长什么样、208 门一门不少
// 一门不多、15 门别名逐门对上,形状坏了逐件点名,不许下游靠猜兜底。
// 本片只判读契约,不改总览、不真发出、不碰 D1、不推仓:
// 修形状仍回总览施工,销偏差仍待指挥官逐项验收。
//
// 口径:
// - 钉数:总览门数恒 208(true-chain import 208 + send-judge-only 0,
//   未接 0,2026-12-25 实盘),别名恒 15 门(注册表 id 与总览 source
//   异名,别名表复用供数片 REGISTRY_ID_TO_OVERVIEW_SOURCE,不重造
//   第二份表防两表漂移);钉数变了须先改契约再供数,不静默放宽。
// - 期望门集由调用方传入(注册表已接集 id),本片不读注册表本体、
//   不冒充实查;期望集空恒不过(空对空≠契约成立)。
// - 缺门点名:期望 id 经别名表映射后在总览找不到,逐门列入
//   missingDoors 并点名期望的 overviewSource;别名门只认别名目标,
//   总览里挂注册表原名不算供上(同时记 missing + extra)。
// - 多门点名:总览里有、期望集外(含重复 source 第二件起)逐件列入
//   extraDoors,不进供数、不去重掩盖。
// - 形状逐门校验:source 非空、door 恒 official-open-api、
//   sha256 为 null 或 64 位十六进制、bytes/totalResults/
//   queryScopedCount 为 null 或非负整数、sampleCount 非负整数、
//   entryKeys 非空无重复、catalogState/sendJudge/baweiVerdict/
//   trueReadback 在枚举内、delivered/chainClosed 恒 false
//   (真数未翻,翻了即契约破裂点名,不当喜讯放行)。
// - 总数口径:totals.doors 须等于 doors 实长且等于钉数 208,
//   totals.delivered/chainClosed 恒 0,accepted 恒 false、
//   price 恒 null;对不上逐项点名,不改数凑平。
// - 默认关 fail-closed:enabled 默认 false,关着判读/断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null
//   chainClosed=false,契约通过≠已送达 gw/阿拉丁≠闭环≠验收。

import { REGISTRY_ID_TO_OVERVIEW_SOURCE } from './doors-bus-membership-overview-supply';
import type { DoorOverview, DoorsOverview } from './doors-overview';

/** 契约钉数(2026-12-25 实盘:总览 208 门全接、别名 15 门)。 */
export const OVERVIEW_SUPPLY_CONTRACT_PIN = {
  expectedOverviewDoors: 208,
  expectedAliasDoors: 15,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export type OverviewSupplyViolationKind =
  | 'missing-door'
  | 'extra-door'
  | 'duplicate-source'
  | 'duplicate-expected'
  | 'count-mismatch'
  | 'totals-mismatch'
  | 'alias-count-mismatch'
  | 'shape'
  | 'true-number-flipped'
  | 'empty-expected';

export interface OverviewSupplyViolation {
  kind: OverviewSupplyViolationKind;
  /** 点名对象:门 id / overview source / 字段名。 */
  subject: string;
  detail: string;
}

export interface OverviewSupplyContract {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface OverviewSupplyContractVerdict {
  /** 208 门齐、别名对、形状全合、真数未翻才 true;空期望恒 false。 */
  passed: boolean;
  expectedCount: number;
  overviewCount: number;
  aliasDoorsInExpected: number;
  /** 期望集内总览缺供的门(注册表 id),逐门点名。 */
  missingDoors: string[];
  /** 总览内期望集外的 source,逐件点名。 */
  extraDoors: string[];
  violations: OverviewSupplyViolation[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 建契约判读器:默认关 fail-closed,开闸须显式传 enabled:true。 */
export function createOverviewSupplyContract(
  options: { enabled?: boolean } = {},
): OverviewSupplyContract {
  return {
    enabled: options.enabled === true,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

const SHA256_RE = /^[0-9a-f]{64}$/;
const CATALOG_STATES = new Set(['registered', 'draft-not-sent', 'recon-in-progress']);
const SEND_JUDGE = new Set(['ready', 'pending']);
const BAWEI = new Set(['pass', 'pending', 'fail']);
const READBACK = new Set(['done', 'pending']);

function isNonNegIntOrNull(v: unknown): boolean {
  return v === null || (typeof v === 'number' && Number.isInteger(v) && v >= 0);
}

function shapeViolations(door: DoorOverview): OverviewSupplyViolation[] {
  const out: OverviewSupplyViolation[] = [];
  const d = door as unknown as Record<string, unknown>;
  const subject = typeof d.source === 'string' && d.source ? d.source : '(no-source)';
  const bad = (field: string, detail: string) =>
    out.push({ kind: 'shape', subject, detail: `${field}: ${detail}` });

  if (typeof d.source !== 'string' || d.source.length === 0) bad('source', '须非空字符串');
  if (d.door !== 'official-open-api') bad('door', `恒 official-open-api,实为 ${String(d.door)}`);
  if (d.endpoint !== null && typeof d.endpoint !== 'string') bad('endpoint', '须 string 或 null');
  if (typeof d.catalogState !== 'string' || !CATALOG_STATES.has(d.catalogState)) {
    bad('catalogState', `枚举外:${String(d.catalogState)}`);
  }
  if (d.sha256 !== null && (typeof d.sha256 !== 'string' || !SHA256_RE.test(d.sha256))) {
    bad('sha256', '须 null 或 64 位小写十六进制');
  }
  if (!isNonNegIntOrNull(d.bytes)) bad('bytes', '须 null 或非负整数');
  if (!isNonNegIntOrNull(d.totalResults)) bad('totalResults', '须 null 或非负整数,不垫数');
  if (d.queryScopedCount !== undefined && !isNonNegIntOrNull(d.queryScopedCount)) {
    bad('queryScopedCount', '须 null 或非负整数,与真总数分列不混加');
  }
  if (!(typeof d.sampleCount === 'number' && Number.isInteger(d.sampleCount) && d.sampleCount >= 0)) {
    bad('sampleCount', '须非负整数');
  }
  if (!Array.isArray(d.entryKeys) || d.entryKeys.length === 0) {
    bad('entryKeys', '须非空数组');
  } else if (new Set(d.entryKeys).size !== d.entryKeys.length) {
    bad('entryKeys', '有重复键');
  }
  if (typeof d.sendJudge !== 'string' || !SEND_JUDGE.has(d.sendJudge)) {
    bad('sendJudge', `枚举外:${String(d.sendJudge)}`);
  }
  if (typeof d.baweiVerdict !== 'string' || !BAWEI.has(d.baweiVerdict)) {
    bad('baweiVerdict', `枚举外:${String(d.baweiVerdict)}`);
  }
  if (typeof d.trueReadback !== 'string' || !READBACK.has(d.trueReadback)) {
    bad('trueReadback', `枚举外:${String(d.trueReadback)}`);
  }
  if (!Array.isArray(d.pendingItems)) bad('pendingItems', '须数组');
  if (d.delivered !== false) {
    out.push({
      kind: 'true-number-flipped',
      subject,
      detail: 'delivered 恒 false,翻 true 即契约破裂,须回执对账翻牌不许总览自翻',
    });
  }
  if (d.chainClosed !== false) {
    out.push({
      kind: 'true-number-flipped',
      subject,
      detail: 'chainClosed 恒 false,双确认齐才翻,不许总览自翻',
    });
  }
  return out;
}

/**
 * 总览供数契约判读:期望门集(注册表 id)经别名表映射与总览
 * 逐门对账,缺门/多门/形状坏/真数翻逐件点名。
 * 默认关:contract.enabled 非 true 直接抛,不出半份判定。
 */
export function validateOverviewSupplyContract(
  contract: OverviewSupplyContract,
  overview: DoorsOverview,
  expectedDoorIds: readonly string[],
): OverviewSupplyContractVerdict {
  if (!contract.enabled) {
    throw new Error('overview supply contract disabled (default-off fail-closed)');
  }
  const violations: OverviewSupplyViolation[] = [];
  const pin = OVERVIEW_SUPPLY_CONTRACT_PIN;

  const aliasCount = Object.keys(REGISTRY_ID_TO_OVERVIEW_SOURCE).length;
  if (aliasCount !== pin.expectedAliasDoors) {
    violations.push({
      kind: 'alias-count-mismatch',
      subject: 'REGISTRY_ID_TO_OVERVIEW_SOURCE',
      detail: `别名表 ${aliasCount} 门,契约钉数 ${pin.expectedAliasDoors} 门,改表须先改契约`,
    });
  }

  if (expectedDoorIds.length === 0) {
    violations.push({
      kind: 'empty-expected',
      subject: 'expectedDoorIds',
      detail: '期望门集为空,空对空≠契约成立',
    });
  }
  const seenExpected = new Set<string>();
  for (const id of expectedDoorIds) {
    if (seenExpected.has(id)) {
      violations.push({ kind: 'duplicate-expected', subject: id, detail: '期望集重复登记,不双计' });
    }
    seenExpected.add(id);
  }

  const bySource = new Map<string, DoorOverview>();
  const extraDoors: string[] = [];
  for (const door of overview.doors) {
    if (bySource.has(door.source)) {
      violations.push({
        kind: 'duplicate-source',
        subject: door.source,
        detail: '总览同 source 重复供数,第二件起不进供数',
      });
      extraDoors.push(door.source);
      continue;
    }
    bySource.set(door.source, door);
    violations.push(...shapeViolations(door));
  }

  const missingDoors: string[] = [];
  const expectedSources = new Set<string>();
  let aliasDoorsInExpected = 0;
  for (const id of seenExpected) {
    const source = REGISTRY_ID_TO_OVERVIEW_SOURCE[id] ?? id;
    if (source !== id) aliasDoorsInExpected += 1;
    expectedSources.add(source);
    if (!bySource.has(source)) {
      missingDoors.push(id);
      violations.push({
        kind: 'missing-door',
        subject: id,
        detail:
          source === id
            ? `总览缺门 source=${source},不垫数不冒充有数`
            : `别名门总览缺门:注册表 ${id} 须供 source=${source},挂原名不算供上`,
      });
    }
  }
  for (const source of bySource.keys()) {
    if (!expectedSources.has(source)) {
      extraDoors.push(source);
      violations.push({
        kind: 'extra-door',
        subject: source,
        detail: '总览有、期望集外,不进供数(未接/重复/pending/别名原名)',
      });
    }
  }

  if (overview.doors.length !== pin.expectedOverviewDoors) {
    violations.push({
      kind: 'count-mismatch',
      subject: 'overview.doors',
      detail: `总览实长 ${overview.doors.length} 门,契约钉数 ${pin.expectedOverviewDoors} 门`,
    });
  }
  if (overview.totals.doors !== overview.doors.length) {
    violations.push({
      kind: 'totals-mismatch',
      subject: 'totals.doors',
      detail: `totals.doors=${overview.totals.doors} 与 doors 实长 ${overview.doors.length} 对不上,不凑平`,
    });
  }
  if (overview.totals.delivered !== 0 || overview.totals.chainClosed !== 0) {
    violations.push({
      kind: 'true-number-flipped',
      subject: 'totals',
      detail: `totals.delivered=${overview.totals.delivered} chainClosed=${overview.totals.chainClosed},恒 0`,
    });
  }
  if (overview.accepted !== false || overview.price !== null) {
    violations.push({
      kind: 'true-number-flipped',
      subject: 'overview',
      detail: 'accepted 恒 false、price 恒 null,验收与定价不归总览自翻',
    });
  }

  missingDoors.sort();
  extraDoors.sort();
  return {
    passed: violations.length === 0,
    expectedCount: seenExpected.size,
    overviewCount: overview.doors.length,
    aliasDoorsInExpected,
    missingDoors,
    extraDoors,
    violations,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 契约断言:不过直接抛并点名首件违规,不发出不垫数。 */
export function assertOverviewSupplyContract(
  contract: OverviewSupplyContract,
  overview: DoorsOverview,
  expectedDoorIds: readonly string[],
): OverviewSupplyContractVerdict {
  const verdict = validateOverviewSupplyContract(contract, overview, expectedDoorIds);
  if (!verdict.passed) {
    const first = verdict.violations[0];
    throw new Error(
      `overview supply contract broken: ${verdict.violations.length} violations, ` +
        `first ${first.kind} ${first.subject} (${first.detail}); ` +
        `missing=${verdict.missingDoors.length} extra=${verdict.extraDoors.length}`,
    );
  }
  return verdict;
}
