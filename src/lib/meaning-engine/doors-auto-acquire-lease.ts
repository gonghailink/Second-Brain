// 数据源自动化获取租约口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收 · liudi-new-s5w171-1225)
//
// 与续跑片(resume)/并发片(concurrency)/队列片(queue)的分工:续跑管中断后
// 续跑治理(内含单次尝试的租约),并发管在飞名额,队列管谁先谁后;本片管
// 资源级独占租约本身——同一源/同一轮次同一时刻只许一个持有者,防两席/两轮
// 同时抓同一源双写双发。持有租约≠已抓取≠已送达:
// - 独占硬门:资源有未过期 active 租约时他人 acquire 恒抛并点名持有者;
//   同持有者重复 acquire 也抛(续租走 renew,不许叠租约刷期限)。
// - 栅栏令牌只进不退:每资源 fencingToken 逐次递增永不复用;过期租约被
//   新持有者接管后,旧持有者拿旧 token 续租/释放一律抛,防僵尸持有者
//   回来写坏新一轮。令牌是本账内序号,不冒充分布式共识。
// - 期限有界不写死:ttlMinutes 调用方注入,须落在可配上下限内(默认
//   5..240 分钟只是口径起点);无期限租约不开,超长租约不开。
// - 续租有上限:只许持有者带当前 token 在过期前续租,过期后不可续
//   (须重新 acquire 拿新 token);续租次数与累计总时长双封顶(可配),
//   防一席长期占源不放。续租从续租时刻起算,不从旧到期叠加偷时长。
// - 释放/撤销分开:释放只许持有者带 token+证据;撤销只许 commander
//   带理由+证据(持有者自撤走释放),撤销留痕不删账。终态
//   (released/revoked/expired)不可再续再放。
// - 过期如实报不自动判死:汇总逐项点名 expired(过期未释放)与
//   expiringSoon(临期窗可配),过期租约不算持有、他人可接管,但旧账
//   留痕;passed 恒要求无过期未清租约,不拿过期当正常关闭。
// - 证据必填:acquire/renew/release/revoke 每笔须证据指针,无证据不采信;
//   时刻不得倒退(续租/释放/撤销早于取得时刻抛),未来时刻抛(以汇总/
//   操作注入的 now 为准时另行核对,本账只核相对顺序)。
// - 覆盖对账:调用方注入应有租约资源清单,未登记者逐项点名 uncovered,
//   分母未注入/为零覆盖率恒 null;空账恒不通过。
// - 默认关 fail-closed:enabled 默认 false,关着 acquire/renew/release/
//   revoke 直接抛,汇总只读出数但 passed 恒 false。
//   本片纯内存口径模型,不真跑、不真抓、不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。
//   220/221/222 为指挥官报数,本席未独立核验,不进租约判定。

export type AutoAcquireLeaseState = 'active' | 'released' | 'revoked' | 'expired';

export interface AutoAcquireLease {
  leaseId: string;
  resourceId: string;
  holder: string;
  fencingToken: number;
  state: AutoAcquireLeaseState;
  acquiredAt: string;
  expiresAt: string;
  ttlMinutes: number;
  renewCount: number;
  /** 累计持有时长上限核对用:首次取得时刻起算的总封顶到期。 */
  hardExpiresAt: string;
  evidenceRef: string;
  lastRenewedAt: string | null;
  closedAt: string | null;
  closedBy: string | null;
  closeReason: string | null;
  closeEvidenceRef: string | null;
}

export interface AutoAcquireLeaseBook {
  enabled: boolean;
  leases: Map<string, AutoAcquireLease>;
  /** 每资源下一个栅栏令牌(只进不退,永不复用)。 */
  nextTokenByResource: Map<string, number>;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireLeaseOptions {
  minTtlMinutes?: number;
  maxTtlMinutes?: number;
  maxRenewals?: number;
  maxTotalMinutes?: number;
  expiringSoonMinutes?: number;
}

export interface AutoAcquireLeaseSummary {
  totalLeases: number;
  byState: Record<AutoAcquireLeaseState, number>;
  active: { leaseId: string; resourceId: string; holder: string; expiresAt: string }[];
  /** 过期未释放逐项点名(不自动判死,但 passed 恒 false)。 */
  expiredUnreleased: { leaseId: string; resourceId: string; holder: string; expiresAt: string }[];
  expiringSoon: { leaseId: string; resourceId: string; holder: string; expiresAt: string }[];
  uncovered: string[];
  coverageRate: number | null;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DEFAULTS = {
  minTtlMinutes: 5,
  maxTtlMinutes: 240,
  maxRenewals: 6,
  maxTotalMinutes: 720,
  expiringSoonMinutes: 10,
};

function opts(o?: AutoAcquireLeaseOptions) {
  const merged = { ...DEFAULTS, ...(o ?? {}) };
  for (const [k, v] of Object.entries(merged)) {
    if (!Number.isFinite(v) || v <= 0) throw new Error(`bad lease option ${k}`);
  }
  if (merged.minTtlMinutes > merged.maxTtlMinutes) throw new Error('minTtl > maxTtl');
  return merged;
}

function requireEnabled(book: AutoAcquireLeaseBook) {
  if (!book.enabled) throw new Error('auto-acquire lease book disabled (default off)');
}

function parseTime(iso: string, field: string): number {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) throw new Error(`bad time ${field}: ${iso}`);
  return t;
}

function requireText(v: string, field: string) {
  if (!v || !v.trim()) throw new Error(`missing ${field}`);
}

export function createAutoAcquireLeaseBook(enabled = false): AutoAcquireLeaseBook {
  return {
    enabled,
    leases: new Map(),
    nextTokenByResource: new Map(),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 惰性过期:汇总/接管判读时把已过期 active 标 expired 留痕。 */
function sweepExpired(book: AutoAcquireLeaseBook, nowMs: number) {
  for (const lease of book.leases.values()) {
    if (lease.state === 'active' && Date.parse(lease.expiresAt) <= nowMs) {
      lease.state = 'expired';
    }
  }
}

export function acquireLease(
  book: AutoAcquireLeaseBook,
  input: {
    leaseId: string; resourceId: string; holder: string;
    ttlMinutes: number; acquiredAt: string; evidenceRef: string;
  },
  options?: AutoAcquireLeaseOptions,
): AutoAcquireLease {
  requireEnabled(book);
  const o = opts(options);
  requireText(input.leaseId, 'leaseId');
  requireText(input.resourceId, 'resourceId');
  requireText(input.holder, 'holder');
  requireText(input.evidenceRef, 'evidenceRef');
  if (book.leases.has(input.leaseId)) throw new Error(`duplicate leaseId ${input.leaseId}`);
  if (!Number.isInteger(input.ttlMinutes)
    || input.ttlMinutes < o.minTtlMinutes || input.ttlMinutes > o.maxTtlMinutes) {
    throw new Error(`ttlMinutes ${input.ttlMinutes} outside ${o.minTtlMinutes}..${o.maxTtlMinutes}`);
  }
  const acquiredMs = parseTime(input.acquiredAt, 'acquiredAt');
  sweepExpired(book, acquiredMs);
  for (const lease of book.leases.values()) {
    if (lease.resourceId === input.resourceId && lease.state === 'active') {
      throw new Error(
        lease.holder === input.holder
          ? `holder ${input.holder} already holds ${input.resourceId} (renew instead)`
          : `resource ${input.resourceId} held by ${lease.holder} until ${lease.expiresAt}`,
      );
    }
  }
  const token = book.nextTokenByResource.get(input.resourceId) ?? 1;
  book.nextTokenByResource.set(input.resourceId, token + 1);
  const lease: AutoAcquireLease = {
    leaseId: input.leaseId,
    resourceId: input.resourceId,
    holder: input.holder,
    fencingToken: token,
    state: 'active',
    acquiredAt: input.acquiredAt,
    expiresAt: new Date(acquiredMs + input.ttlMinutes * 60_000).toISOString(),
    ttlMinutes: input.ttlMinutes,
    renewCount: 0,
    hardExpiresAt: new Date(acquiredMs + o.maxTotalMinutes * 60_000).toISOString(),
    evidenceRef: input.evidenceRef,
    lastRenewedAt: null,
    closedAt: null,
    closedBy: null,
    closeReason: null,
    closeEvidenceRef: null,
  };
  book.leases.set(lease.leaseId, lease);
  return lease;
}

function getActiveLease(
  book: AutoAcquireLeaseBook, leaseId: string, holder: string,
  fencingToken: number, atIso: string,
): { lease: AutoAcquireLease; atMs: number } {
  const lease = book.leases.get(leaseId);
  if (!lease) throw new Error(`unknown lease ${leaseId}`);
  const atMs = parseTime(atIso, 'at');
  if (atMs < Date.parse(lease.acquiredAt)) throw new Error('operation time before acquiredAt');
  sweepExpired(book, atMs);
  if (lease.state !== 'active') throw new Error(`lease ${leaseId} is ${lease.state}, not active`);
  if (lease.holder !== holder) throw new Error(`lease ${leaseId} held by ${lease.holder}, not ${holder}`);
  if (lease.fencingToken !== fencingToken) {
    throw new Error(`stale fencingToken ${fencingToken} for lease ${leaseId}`);
  }
  return { lease, atMs };
}

export function renewLease(
  book: AutoAcquireLeaseBook,
  leaseId: string, holder: string, fencingToken: number,
  extendMinutes: number, renewedAt: string, evidenceRef: string,
  options?: AutoAcquireLeaseOptions,
): AutoAcquireLease {
  requireEnabled(book);
  const o = opts(options);
  requireText(evidenceRef, 'evidenceRef');
  if (!Number.isInteger(extendMinutes)
    || extendMinutes < o.minTtlMinutes || extendMinutes > o.maxTtlMinutes) {
    throw new Error(`extendMinutes ${extendMinutes} outside ${o.minTtlMinutes}..${o.maxTtlMinutes}`);
  }
  const { lease, atMs } = getActiveLease(book, leaseId, holder, fencingToken, renewedAt);
  if (lease.renewCount >= o.maxRenewals) {
    throw new Error(`lease ${leaseId} renewals exhausted (${o.maxRenewals})`);
  }
  const newExpiryMs = atMs + extendMinutes * 60_000;
  if (newExpiryMs > Date.parse(lease.hardExpiresAt)) {
    throw new Error(`lease ${leaseId} renewal exceeds max total duration`);
  }
  lease.expiresAt = new Date(newExpiryMs).toISOString();
  lease.renewCount += 1;
  lease.lastRenewedAt = renewedAt;
  lease.evidenceRef = evidenceRef;
  return lease;
}

export function releaseLease(
  book: AutoAcquireLeaseBook,
  leaseId: string, holder: string, fencingToken: number,
  releasedAt: string, evidenceRef: string,
): AutoAcquireLease {
  requireEnabled(book);
  requireText(evidenceRef, 'evidenceRef');
  const { lease } = getActiveLease(book, leaseId, holder, fencingToken, releasedAt);
  lease.state = 'released';
  lease.closedAt = releasedAt;
  lease.closedBy = holder;
  lease.closeEvidenceRef = evidenceRef;
  return lease;
}

export function revokeLease(
  book: AutoAcquireLeaseBook,
  leaseId: string, revokedBy: string, reason: string,
  revokedAt: string, evidenceRef: string,
): AutoAcquireLease {
  requireEnabled(book);
  requireText(reason, 'reason');
  requireText(evidenceRef, 'evidenceRef');
  if (revokedBy !== 'commander') throw new Error('only commander may revoke a lease');
  const lease = book.leases.get(leaseId);
  if (!lease) throw new Error(`unknown lease ${leaseId}`);
  const atMs = parseTime(revokedAt, 'revokedAt');
  if (atMs < Date.parse(lease.acquiredAt)) throw new Error('revoke time before acquiredAt');
  sweepExpired(book, atMs);
  if (lease.state !== 'active') throw new Error(`lease ${leaseId} is ${lease.state}, not active`);
  lease.state = 'revoked';
  lease.closedAt = revokedAt;
  lease.closedBy = revokedBy;
  lease.closeReason = reason;
  lease.closeEvidenceRef = evidenceRef;
  return lease;
}

/** 只读判读:此刻该资源是否被有效持有、持有者与令牌。 */
export function checkLease(
  book: AutoAcquireLeaseBook, resourceId: string, nowIso: string,
): { held: boolean; holder: string | null; fencingToken: number | null; expiresAt: string | null } {
  const nowMs = parseTime(nowIso, 'now');
  sweepExpired(book, nowMs);
  for (const lease of book.leases.values()) {
    if (lease.resourceId === resourceId && lease.state === 'active') {
      return {
        held: true, holder: lease.holder,
        fencingToken: lease.fencingToken, expiresAt: lease.expiresAt,
      };
    }
  }
  return { held: false, holder: null, fencingToken: null, expiresAt: null };
}

export function summarizeLease(
  book: AutoAcquireLeaseBook, nowIso: string,
  expectedResources?: string[], options?: AutoAcquireLeaseOptions,
): AutoAcquireLeaseSummary {
  const o = opts(options);
  const nowMs = parseTime(nowIso, 'now');
  sweepExpired(book, nowMs);
  const byState: Record<AutoAcquireLeaseState, number> = {
    active: 0, released: 0, revoked: 0, expired: 0,
  };
  const active: AutoAcquireLeaseSummary['active'] = [];
  const expiredUnreleased: AutoAcquireLeaseSummary['expiredUnreleased'] = [];
  const expiringSoon: AutoAcquireLeaseSummary['expiringSoon'] = [];
  const seenResources = new Set<string>();
  for (const lease of book.leases.values()) {
    byState[lease.state] += 1;
    seenResources.add(lease.resourceId);
    const row = {
      leaseId: lease.leaseId, resourceId: lease.resourceId,
      holder: lease.holder, expiresAt: lease.expiresAt,
    };
    if (lease.state === 'active') {
      active.push(row);
      if (Date.parse(lease.expiresAt) - nowMs <= o.expiringSoonMinutes * 60_000) {
        expiringSoon.push(row);
      }
    }
    if (lease.state === 'expired') expiredUnreleased.push(row);
  }
  const expected = expectedResources ?? [];
  const uncovered = expected.filter((r) => !seenResources.has(r));
  const coverageRate = expected.length === 0
    ? null
    : (expected.length - uncovered.length) / expected.length;
  const passed = book.enabled
    && book.leases.size > 0
    && expiredUnreleased.length === 0
    && uncovered.length === 0;
  return {
    totalLeases: book.leases.size,
    byState,
    active,
    expiredUnreleased,
    expiringSoon,
    uncovered,
    coverageRate,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertLeasePassed(
  book: AutoAcquireLeaseBook, nowIso: string,
  expectedResources?: string[], options?: AutoAcquireLeaseOptions,
): AutoAcquireLeaseSummary {
  const s = summarizeLease(book, nowIso, expectedResources, options);
  if (!s.passed) {
    throw new Error(
      `lease book not passed: total=${s.totalLeases} `
      + `expiredUnreleased=${s.expiredUnreleased.map((r) => r.leaseId).join(',')} `
      + `uncovered=${s.uncovered.join(',')}`,
    );
  }
  return s;
}
