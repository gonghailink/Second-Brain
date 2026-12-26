// 意义引擎释放包权限口径 · 真接线新功能片 (liudi-new-s3w158-1225, 2026-12-25)
//
// 建在释放包许可/权益片之旁:许可管授权范围与用途,权益管
// 谁有权接收使用,本片管权限本身——谁能对这包做哪个动作
// (查验/批准/释放/发出/撤销/审计)、权限谁授的、范围多大、
// 还活着没,不拿有包冒充有权操作:
// - 授权方铁律:grantor 必须是 membership(会员系统接总线
//   接口管开关/权限,总线只验票不自授权限);bus 作授权方
//   判 bus-cannot-grant,自授判 self-grant,grantRef 缺失判
//   ungranted-permission,无授予引用不冒充已授权。
// - 动作白名单六类 inspect/approve/release/send/revoke/
//   audit,未知动作点名,通配 '*' 判 wildcard-denied 恒挡,
//   不拿全权冒充逐项授权。主体白名单 bus/membership/user/
//   user-ai/commander,通配主体同样恒挡。
// - 特权动作 approve/release/revoke 只许 membership 或
//   commander 主体,user/user-ai/bus 持有判
//   privileged-action-misheld;send 只许 membership(总线
//   接会员系统给用户使用,发出经会员开关),其余主体持有
//   判 send-not-membership。user-ai 须带 ownerRef 且动作
//   须在 ownerActions 内,宽于用户判
//   user-ai-action-exceeds-owner(用户权限就是用户AI权限,
//   同一开关不另设更宽一套);缺 owner/缺用户动作表分别
//   点名不垫判定。
// - 职责分离:每包须有现行有效的 approve 与 release 授权,
//   缺一判 missing-required-permission;批准人与释放人
//   同体判 separation-of-duties 恒挡;批准人或释放人是
//   备包人判 self-approval/self-release,自己备自己批
//   不采信。
// - 范围逐件重算:scopeDoorCount 未注入(null)判
//   permission-scope-uninjected 恒挡,不拿无限范围冒充
//   已授;覆盖不足判 permission-scope-exceeded 并报差数。
// - 转授:delegatedFrom 在册须 delegationApprovalRef 且
//   须有 expiresAt,缺一判 invalid-delegation;转授深度
//   超 1 判 delegation-chain-too-deep,转手不冒充新授。
// - 时效撤销:生效在未来判 permission-not-yet-effective,
//   过期判 permission-expired,revokedRef 在册判
//   permission-revoked 恒挡;现行有效逐件重算,声明
//   claimedActive 与重算不符判 claimed-active-mismatch,
//   撤销后仍声称有效直接抛。
// - 覆盖声明:包数/授权数/现行有效数逐数重算,声明有效
//   数对版;有效率分母零恒 null;观察独立、证据/go 齐、
//   摘要 64 位十六进制、门数界、空批不通过、packetRef/
//   grantId 重复抛、超批恒挡;声称已发出/已送达抛——
//   有权限不冒充已发出更不冒充送达。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常,permissionClear 恒空、passed 恒 false、
//   断言抛。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本权限模型内在册案 0 个,真数未翻。
// 本片只判读释放包权限,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export interface SendPacketPermissionConfig {
  enabled: boolean;
  maxDoorCount: number;
  maxBatchPackets: number;
}

export const DEFAULT_SEND_PACKET_PERMISSION_CONFIG: SendPacketPermissionConfig = {
  enabled: false,
  maxDoorCount: 208,
  maxBatchPackets: 500,
};

export const SEND_PACKET_PERMISSION_SNAPSHOT = {
  snapshotAt: '2026-12-25T19:15:05+08:00',
  readyDoors: 208,
  registeredCases: 0,
  delivered: 0,
  chainClosed: 0,
  deliveredFlag: false,
  accepted: false,
  price: null,
} as const;

export type SendPacketPermissionAction =
  | 'inspect' | 'approve' | 'release' | 'send' | 'revoke' | 'audit';

const KNOWN_ACTIONS: ReadonlySet<string> = new Set([
  'inspect', 'approve', 'release', 'send', 'revoke', 'audit',
]);
const KNOWN_SUBJECTS: ReadonlySet<string> = new Set([
  'bus', 'membership', 'user', 'user-ai', 'commander',
]);
const PRIVILEGED_ACTIONS: ReadonlySet<string> = new Set(['approve', 'release', 'revoke']);

export interface SendPacketPermissionGrant {
  grantId: string;
  subject: string;
  subjectRef: string;
  action: string;
  grantor: string;
  grantRef: string | null;
  scopeDoorCount: number | null;
  ownerRef: string | null;
  ownerActions: string[] | null;
  delegatedFrom: string | null;
  delegationApprovalRef: string | null;
  delegationDepth: number;
  effectiveAt: string;
  expiresAt: string | null;
  revokedRef: string | null;
  claimedActive: boolean;
}

export interface SendPacketPermissionPacket {
  packetRef: string;
  packetDigest: string;
  doorCount: number;
  preparedAt: string;
  grants: SendPacketPermissionGrant[];
}

export interface SendPacketPermissionCase {
  permissionCaseId: string;
  preparedBy: string;
  observedBy: string;
  observedAt: string;
  evidenceRef: string;
  goDecisionRef: string;
  packets: SendPacketPermissionPacket[];
  claimedActiveCount: number | null;
  claimedAllActive: boolean;
  claimedSent: boolean;
  claimedDelivered: boolean;
}

export interface SendPacketPermissionFinding {
  code: string;
  packetRef: string | null;
  grantId: string | null;
  detail: string;
}

export interface SendPacketPermissionResult {
  permissionCaseId: string;
  packetCount: number;
  grantCount: number;
  activeCount: number;
  inactiveCount: number;
  activeRatio: number | null;
  activeGrants: { packetRef: string; grantId: string; subject: string; action: string }[];
  inactiveGrants: { packetRef: string; grantId: string; subject: string; action: string }[];
  findings: SendPacketPermissionFinding[];
  clear: boolean;
}

export interface SendPacketPermissionSummary {
  results: SendPacketPermissionResult[];
  permissionClear: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/;

function parseTime(v: string | null): number | null {
  if (v === null) return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : null;
}

export function evaluateSendPacketPermission(
  c: SendPacketPermissionCase,
  now: string,
  config: SendPacketPermissionConfig = DEFAULT_SEND_PACKET_PERMISSION_CONFIG,
): SendPacketPermissionResult {
  if (c.claimedSent || c.claimedDelivered) {
    throw new Error('permission judgement is not sent/delivered');
  }
  const findings: SendPacketPermissionFinding[] = [];
  const add = (code: string, packetRef: string | null, grantId: string | null, detail: string) =>
    findings.push({ code, packetRef, grantId, detail });
  const nowMs = parseTime(now);
  if (nowMs === null) throw new Error('bad now');
  const packets = c.packets;
  const n = packets.length;
  const seenPacket = new Set<string>();
  for (const p of packets) {
    if (seenPacket.has(p.packetRef)) throw new Error(`duplicate packetRef ${p.packetRef}`);
    seenPacket.add(p.packetRef);
  }
  if (n === 0) add('empty-batch', null, null, '空批恒不通过');
  if (n > config.maxBatchPackets) add('batch-too-large', null, null, `单批 ${n} 超上限 ${config.maxBatchPackets} 须分批`);
  if (!c.evidenceRef) add('missing-evidence', null, null, '观察证据缺失');
  if (!c.goDecisionRef) add('missing-go-ref', null, null, '上游 go 引用缺失');
  if (c.observedBy === c.preparedBy) add('self-observed', null, null, '观察人不得是备包人');
  const observedMs = parseTime(c.observedAt);
  if (observedMs === null || observedMs > nowMs) add('bad-observed-at', null, null, '观察时刻坏或在未来');

  let grantCount = 0;
  const activeGrants: SendPacketPermissionResult['activeGrants'] = [];
  const inactiveGrants: SendPacketPermissionResult['inactiveGrants'] = [];

  for (const p of packets) {
    if (!DIGEST_RE.test(p.packetDigest)) add('bad-digest', p.packetRef, null, '摘要须 64 位十六进制');
    if (!Number.isInteger(p.doorCount) || p.doorCount < 1 || p.doorCount > config.maxDoorCount) {
      add('bad-door-count', p.packetRef, null, `门数 ${p.doorCount} 越界`);
    }
    const preparedMs = parseTime(p.preparedAt);
    if (preparedMs === null || preparedMs > nowMs) add('bad-prepared-at', p.packetRef, null, '备包时刻坏或在未来');
    if (p.grants.length === 0) add('no-permission-grant', p.packetRef, null, '授权表空,无权限不冒充可操作');

    const seenGrant = new Set<string>();
    const activeHere: SendPacketPermissionGrant[] = [];
    for (const g of p.grants) {
      grantCount++;
      if (seenGrant.has(g.grantId)) throw new Error(`duplicate grantId ${g.grantId}`);
      seenGrant.add(g.grantId);
      let active = true;
      if (g.action === '*' || g.subject === '*') {
        add('wildcard-denied', p.packetRef, g.grantId, '通配权限恒挡,不拿全权冒充逐项授权');
        active = false;
      } else {
        if (!KNOWN_ACTIONS.has(g.action)) { add('unknown-action', p.packetRef, g.grantId, `动作 ${g.action} 不在白名单`); active = false; }
        if (!KNOWN_SUBJECTS.has(g.subject)) { add('unknown-subject', p.packetRef, g.grantId, `主体 ${g.subject} 不在白名单`); active = false; }
      }
      if (g.grantor === 'bus') {
        add('bus-cannot-grant', p.packetRef, g.grantId, '总线只验票不自授权限,授权方须会员系统');
        active = false;
      } else if (g.grantor !== 'membership') {
        add('grantor-not-membership', p.packetRef, g.grantId, `授权方须 membership,实为 ${g.grantor}`);
        active = false;
      }
      if (g.subjectRef === g.grantor && g.subject !== 'membership') {
        add('self-grant', p.packetRef, g.grantId, '自授权限不采信');
        active = false;
      }
      if (!g.grantRef) { add('ungranted-permission', p.packetRef, g.grantId, '授予引用缺失,无授予不冒充已授权'); active = false; }
      if (PRIVILEGED_ACTIONS.has(g.action) && g.subject !== 'membership' && g.subject !== 'commander') {
        add('privileged-action-misheld', p.packetRef, g.grantId,
          `特权动作 ${g.action} 只许 membership/commander,实为 ${g.subject}`);
        active = false;
      }
      if (g.action === 'send' && g.subject !== 'membership') {
        add('send-not-membership', p.packetRef, g.grantId, '发出只许 membership 经会员开关,其余主体恒挡');
        active = false;
      }
      if (g.subject === 'user-ai') {
        if (!g.ownerRef) {
          add('user-ai-without-owner', p.packetRef, g.grantId, 'user-ai 须带 ownerRef,不垫判定');
          active = false;
        } else if (g.ownerActions === null) {
          add('user-ai-owner-actions-uninjected', p.packetRef, g.grantId, '用户动作表未注入,不垫判定');
          active = false;
        } else if (!g.ownerActions.includes(g.action)) {
          add('user-ai-action-exceeds-owner', p.packetRef, g.grantId,
            `user-ai 动作 ${g.action} 宽于用户动作表,同一开关不另设更宽一套`);
          active = false;
        }
      }
      if (g.scopeDoorCount === null) {
        add('permission-scope-uninjected', p.packetRef, g.grantId, '权限范围门数未注入恒挡,不拿无限范围冒充已授');
        active = false;
      } else if (!Number.isInteger(g.scopeDoorCount) || g.scopeDoorCount < 0) {
        add('bad-scope-door-count', p.packetRef, g.grantId, `范围门数 ${g.scopeDoorCount} 须非负整数`);
        active = false;
      } else if (g.scopeDoorCount < p.doorCount) {
        add('permission-scope-exceeded', p.packetRef, g.grantId,
          `权限覆盖 ${g.scopeDoorCount} 门,包内 ${p.doorCount} 门,差 ${p.doorCount - g.scopeDoorCount} 门未授`);
        active = false;
      }
      if (g.delegatedFrom !== null) {
        if (!g.delegationApprovalRef || g.expiresAt === null) {
          add('invalid-delegation', p.packetRef, g.grantId, '转授须批准引用且须有过期时刻,缺一不成立');
          active = false;
        }
        if (!Number.isInteger(g.delegationDepth) || g.delegationDepth < 1) {
          add('bad-delegation-depth', p.packetRef, g.grantId, `转授深度 ${g.delegationDepth} 须正整数`);
          active = false;
        } else if (g.delegationDepth > 1) {
          add('delegation-chain-too-deep', p.packetRef, g.grantId, '转授链超一层恒挡,转手不冒充新授');
          active = false;
        }
      } else if (g.delegationDepth !== 0) {
        add('delegation-depth-without-delegation', p.packetRef, g.grantId, '非转授带转授深度,账目不清逐件点名');
        active = false;
      }
      const effectiveMs = parseTime(g.effectiveAt);
      if (effectiveMs === null) { add('bad-effective-at', p.packetRef, g.grantId, '生效时刻坏'); active = false; }
      else if (effectiveMs > nowMs) { add('permission-not-yet-effective', p.packetRef, g.grantId, '权限尚未生效'); active = false; }
      const expiresMs = parseTime(g.expiresAt);
      if (g.expiresAt !== null && expiresMs === null) { add('bad-expires-at', p.packetRef, g.grantId, '过期时刻坏'); active = false; }
      else if (expiresMs !== null && expiresMs <= nowMs) {
        add('permission-expired', p.packetRef, g.grantId, '权限已过期,过期授权不冒充现行权限');
        active = false;
      }
      if (g.revokedRef !== null) {
        if (g.claimedActive) throw new Error('claimed active but permission revoked');
        add('permission-revoked', p.packetRef, g.grantId, '权限已撤销恒挡');
        active = false;
      }
      if (g.claimedActive !== active) {
        add('claimed-active-mismatch', p.packetRef, g.grantId, `声明有效=${g.claimedActive} 重算=${active}`);
      }
      if (active) {
        activeHere.push(g);
        activeGrants.push({ packetRef: p.packetRef, grantId: g.grantId, subject: g.subject, action: g.action });
      } else {
        inactiveGrants.push({ packetRef: p.packetRef, grantId: g.grantId, subject: g.subject, action: g.action });
      }
    }

    const approvers = activeHere.filter((g) => g.action === 'approve');
    const releasers = activeHere.filter((g) => g.action === 'release');
    if (approvers.length === 0) {
      add('missing-required-permission', p.packetRef, null, '缺现行有效 approve 授权,无批准不冒充可释放');
    }
    if (releasers.length === 0) {
      add('missing-required-permission', p.packetRef, null, '缺现行有效 release 授权,无释放权不冒充可发出');
    }
    for (const a of approvers) {
      if (a.subjectRef === c.preparedBy) {
        add('self-approval', p.packetRef, a.grantId, '批准人是备包人,自己备自己批不采信');
      }
      for (const r of releasers) {
        if (a.subjectRef === r.subjectRef) {
          add('separation-of-duties', p.packetRef, a.grantId, '批准人与释放人同体恒挡,职责须分离');
        }
      }
    }
    for (const r of releasers) {
      if (r.subjectRef === c.preparedBy) {
        add('self-release', p.packetRef, r.grantId, '释放人是备包人,自己备自己放不采信');
      }
    }
  }

  if (c.claimedAllActive && inactiveGrants.length > 0) {
    throw new Error('claimed all active but inactive grants exist');
  }
  if (c.claimedActiveCount !== null && c.claimedActiveCount !== activeGrants.length) {
    add('claimed-active-count-mismatch', null, null,
      `声明有效数 ${c.claimedActiveCount} 实算 ${activeGrants.length}`);
  }

  return {
    permissionCaseId: c.permissionCaseId,
    packetCount: n,
    grantCount,
    activeCount: activeGrants.length,
    inactiveCount: inactiveGrants.length,
    activeRatio: grantCount === 0 ? null : activeGrants.length / grantCount,
    activeGrants,
    inactiveGrants,
    findings,
    clear: findings.length === 0,
  };
}

export function summarizeSendPacketPermission(
  cases: SendPacketPermissionCase[],
  now: string,
  config: SendPacketPermissionConfig = DEFAULT_SEND_PACKET_PERMISSION_CONFIG,
): SendPacketPermissionSummary {
  const results = cases.map((c) => evaluateSendPacketPermission(c, now, config));
  if (!config.enabled || cases.length === 0) {
    return {
      results, permissionClear: [], passed: false,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }
  const clear = results.filter((r) => r.clear).map((r) => r.permissionCaseId);
  return {
    results,
    permissionClear: clear,
    passed: clear.length === results.length,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSendPacketPermissionClear(
  summary: SendPacketPermissionSummary,
): void {
  if (!summary.passed) throw new Error('send packet permission not clear');
}
