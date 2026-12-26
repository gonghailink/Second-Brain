// 数据源自动化获取队列登记模型 · 自动化获取设计律落地第一片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收,增源只改队列不再逐源手工派单,
//  指挥官只验收偏差 · liudi-auto-s1w18-1225)
//
// 本片只建队列登记模型(纯内存状态机),不真抓取、不碰 D1、不推仓:
// - 增源只改队列:新数据源唯一入口是 registerAutoAcquireDoor 登记一条队列项,
//   不再逐源手工派单;登记本身不等于已抓取/已入仓/已验收。
// - 合法门优先:official > licensed > public 排序先跑;unknown 门形不跑,
//   license 未核不跑,两者都进偏差清单等维护队列解析器/门形识别,不硬抓。
// - 闹钟定时跑口径:每项登记 intervalMinutes;dueAutoAcquireDoors 只算到期名单,
//   默认关 fail-closed(enabled 默认 false),关着时到期名单恒空、真跑断言直接抛。
// - 目录卡读回批量入仓:ingestCatalogReadbacks 批量收读回结果,目录卡引用对版
//   + sha256 为 64 位 hex 才记入仓;对不上进偏差清单,不垫数不冒充入仓。
// - 偏差清单:unknown-gate / license-unchecked / missing-catalog-card /
//   readback-mismatch / disconnected 五类,验收只看偏差清单逐项销。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type AutoAcquireGateKind = 'official' | 'licensed' | 'public' | 'unknown';

export type AutoAcquireDeviationKind =
  | 'unknown-gate'
  | 'license-unchecked'
  | 'missing-catalog-card'
  | 'readback-mismatch'
  | 'disconnected';

export interface AutoAcquireDoorInput {
  doorId: string;
  sourceName: string;
  gateKind: AutoAcquireGateKind;
  licenseChecked: boolean;
  /** 闹钟间隔(分钟);必须为正整数。 */
  intervalMinutes: number;
  /** 目录卡引用;null 表示目录卡未立,进偏差清单。 */
  catalogCardRef: string | null;
  /** 同门形内优先级,小者先跑;默认 100。 */
  priority?: number;
}

export interface AutoAcquireDoor extends Required<Omit<AutoAcquireDoorInput, 'priority'>> {
  priority: number;
  registeredAt: string;
  lastRunAt: string | null;
  lastIngestedSha256: string | null;
  ingestedCount: number;
}

export interface AutoAcquireDeviation {
  doorId: string;
  kind: AutoAcquireDeviationKind;
  detail: string;
  at: string;
}

export interface CatalogReadback {
  doorId: string;
  catalogCardRef: string;
  sha256: string;
  readbackAt: string;
}

export interface AutoAcquireQueue {
  enabled: boolean;
  doors: Map<string, AutoAcquireDoor>;
  deviations: AutoAcquireDeviation[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const GATE_RANK: Record<AutoAcquireGateKind, number> = {
  official: 0,
  licensed: 1,
  public: 2,
  unknown: 3,
};

const SHA256_HEX = /^[0-9a-f]{64}$/;

export function createAutoAcquireQueue(enabled = false): AutoAcquireQueue {
  return {
    enabled,
    doors: new Map(),
    deviations: [],
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 增源只改队列:唯一登记入口。登记不抓取、不入仓。 */
export function registerAutoAcquireDoor(
  queue: AutoAcquireQueue,
  input: AutoAcquireDoorInput,
  registeredAt: string,
): AutoAcquireDoor {
  if (!input.doorId.trim()) throw new Error('auto-acquire: doorId required');
  if (queue.doors.has(input.doorId)) {
    throw new Error(`auto-acquire: duplicate door ${input.doorId}`);
  }
  if (!Number.isInteger(input.intervalMinutes) || input.intervalMinutes <= 0) {
    throw new Error(`auto-acquire: intervalMinutes must be positive integer for ${input.doorId}`);
  }
  const door: AutoAcquireDoor = {
    doorId: input.doorId,
    sourceName: input.sourceName,
    gateKind: input.gateKind,
    licenseChecked: input.licenseChecked,
    intervalMinutes: input.intervalMinutes,
    catalogCardRef: input.catalogCardRef,
    priority: input.priority ?? 100,
    registeredAt,
    lastRunAt: null,
    lastIngestedSha256: null,
    ingestedCount: 0,
  };
  queue.doors.set(door.doorId, door);
  if (door.gateKind === 'unknown') {
    queue.deviations.push({
      doorId: door.doorId, kind: 'unknown-gate', at: registeredAt,
      detail: '门形未识别,等增强门形识别,不硬抓',
    });
  }
  if (!door.licenseChecked) {
    queue.deviations.push({
      doorId: door.doorId, kind: 'license-unchecked', at: registeredAt,
      detail: '许可未核,合法门优先口径下不跑',
    });
  }
  if (door.catalogCardRef === null) {
    queue.deviations.push({
      doorId: door.doorId, kind: 'missing-catalog-card', at: registeredAt,
      detail: '目录卡未立,读回无处对版',
    });
  }
  return door;
}

/** 合法门优先:可跑项按 official>licensed>public、priority、doorId 排序。 */
export function runnableAutoAcquireDoors(queue: AutoAcquireQueue): AutoAcquireDoor[] {
  return [...queue.doors.values()]
    .filter((d) => d.gateKind !== 'unknown' && d.licenseChecked && d.catalogCardRef !== null)
    .sort((a, b) =>
      GATE_RANK[a.gateKind] - GATE_RANK[b.gateKind]
      || a.priority - b.priority
      || a.doorId.localeCompare(b.doorId));
}

/** 闹钟口径:下一次到期时刻;从未跑过以登记时刻为基。 */
export function nextAutoAcquireRunAt(door: AutoAcquireDoor): string {
  const base = Date.parse(door.lastRunAt ?? door.registeredAt);
  return new Date(base + door.intervalMinutes * 60_000).toISOString();
}

/** 到期名单:默认关时恒空(fail-closed),不因到期自动真跑。 */
export function dueAutoAcquireDoors(queue: AutoAcquireQueue, nowIso: string): AutoAcquireDoor[] {
  if (!queue.enabled) return [];
  const now = Date.parse(nowIso);
  return runnableAutoAcquireDoors(queue)
    .filter((d) => Date.parse(nextAutoAcquireRunAt(d)) <= now);
}

/** 真跑前断言:开关关直接抛,本片不提供真抓取函数。 */
export function assertAutoAcquireAllowed(queue: AutoAcquireQueue): void {
  if (!queue.enabled) {
    throw new Error('auto-acquire: queue disabled (fail-closed), no fetch');
  }
}

/**
 * 目录卡读回批量入仓:引用对版 + sha 合法才记入仓;
 * 未登记门/引用对不上/sha 坏一律进偏差清单,返回本批入仓数。
 */
export function ingestCatalogReadbacks(
  queue: AutoAcquireQueue,
  readbacks: readonly CatalogReadback[],
): number {
  let ingested = 0;
  for (const rb of readbacks) {
    const door = queue.doors.get(rb.doorId);
    if (!door || door.catalogCardRef === null || door.catalogCardRef !== rb.catalogCardRef
      || !SHA256_HEX.test(rb.sha256)) {
      queue.deviations.push({
        doorId: rb.doorId, kind: 'readback-mismatch', at: rb.readbackAt,
        detail: !door ? '读回门未登记' : '目录卡引用或 sha256 对不上,不入仓',
      });
      continue;
    }
    door.lastRunAt = rb.readbackAt;
    door.lastIngestedSha256 = rb.sha256;
    door.ingestedCount += 1;
    ingested += 1;
  }
  return ingested;
}

/** 断连登记:源断连进偏差清单待补,不删队列项、不冒充已获取。 */
export function markAutoAcquireDisconnected(
  queue: AutoAcquireQueue,
  doorId: string,
  detail: string,
  at: string,
): void {
  if (!queue.doors.has(doorId)) {
    throw new Error(`auto-acquire: disconnected door not registered ${doorId}`);
  }
  queue.deviations.push({ doorId, kind: 'disconnected', detail, at });
}

/** 偏差清单:验收只看这张清单逐项销;返回副本防外部改账。 */
export function autoAcquireDeviations(
  queue: AutoAcquireQueue,
): readonly AutoAcquireDeviation[] {
  return queue.deviations.map((d) => ({ ...d }));
}

export const AUTO_ACQUIRE_SNAPSHOT = {
  designLaw: 'queue-register+alarm-schedule+legal-gate-first+catalog-readback-batch-ingest+deviation-list',
  addSourceRule: 'register-queue-only-no-manual-per-source-dispatch',
  maintainerRole: 'maintain-queue-parser+enhance-gate-recognition+acquire-capability',
  defaultEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;
