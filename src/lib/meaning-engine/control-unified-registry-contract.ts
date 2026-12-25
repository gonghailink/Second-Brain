// 控制模块统一登记契约 · 电脑(Freefall)+手机(DroidPod)统一登记模型
// (掌舵人2026-12-25定版:手脚器官装用户自己设备,同模块面接 gw 总线,
//  会员系统同一开关管用户与用户AI权限 · CMD308/CMD309 · liudi-real-s3w13-1225)
//
// 本片只立统一登记契约(纯类型+判定函数),不真连接设备、不真执行、不碰 D1:
// - 16 工具面口径照 CMD309「电脑+手机统一登记 16/16」:电脑面 7 工具
//   + 手机面 9 工具,面限定 id(face:tool)逐件登记,不重不漏才算登记齐。
//   本片为登记模型,未与私仓 nexus-freefall-modules 逐件对版,待指挥官验收,
//   不冒充已对版/已运用。
// - 两面同一章法:装用户自己设备,母体云端不远程控制;默认 guide/dry-run,
//   drive 须用户当次授权;不可逆/登录/付款/签名永远问,确认只对当次有效。
// - 屏幕帧与凭证永不进总线:总线只发任务、收状态与脱敏摘要。
// - 会员同一开关:用户权限=用户AI权限,同一套权限同一个开关,默认关
//   fail-closed;会员系统经总线接口唯一控制面,MCP/API 只是接口面。
// - stop 两面常驻:开关关时仍可达(急停不设门),其余工具开关关一律挡。
// - 本地真数 delivered=false accepted=false price=null,不冒充已建成/已验收。

export type ControlFace = 'desktop-freefall' | 'phone-droidpod';

export type ControlMode = 'dry-run' | 'guide' | 'drive';

export const CONTROL_DEFAULT_MODE: ControlMode = 'guide';

export interface ControlToolRegistration {
  /** 面限定唯一 id,如 desktop-freefall:observe。 */
  id: string;
  face: ControlFace;
  tool: string;
  /** 工具类别:观察/任务/动作/控制。 */
  kind: 'observe' | 'task' | 'act' | 'control';
  /** 模式上限:观察类最高 guide,动作类才许 drive(仍须当次授权)。 */
  modeCeiling: ControlMode;
  /** 开关默认关 fail-closed(stop 例外常驻,见 stopAlwaysReachable)。 */
  switchDefaultOn: false;
  /** 急停常驻:开关关时仍可达。 */
  stopAlwaysReachable: boolean;
  irreversibleAlwaysAsk: true;
  screenFramesToBus: false;
  credentialsToBus: false;
}

function reg(
  face: ControlFace, tool: string,
  kind: ControlToolRegistration['kind'], modeCeiling: ControlMode,
): ControlToolRegistration {
  return {
    id: `${face}:${tool}`,
    face, tool, kind, modeCeiling,
    switchDefaultOn: false,
    stopAlwaysReachable: tool === 'stop',
    irreversibleAlwaysAsk: true,
    screenFramesToBus: false,
    credentialsToBus: false,
  };
}

/** 电脑面 7 工具(Freefall 手脚器官)。 */
export const DESKTOP_TOOL_REGISTRATIONS: readonly ControlToolRegistration[] = [
  reg('desktop-freefall', 'observe', 'observe', 'guide'),
  reg('desktop-freefall', 'run_task', 'task', 'drive'),
  reg('desktop-freefall', 'task_status', 'task', 'guide'),
  reg('desktop-freefall', 'act', 'act', 'drive'),
  reg('desktop-freefall', 'point', 'act', 'guide'),
  reg('desktop-freefall', 'stop', 'control', 'guide'),
  reg('desktop-freefall', 'set_mode', 'control', 'guide'),
] as const;

/** 手机面 9 工具(DroidPod 手机 MCP 面+无障碍)。 */
export const PHONE_TOOL_REGISTRATIONS: readonly ControlToolRegistration[] = [
  reg('phone-droidpod', 'phone_observe', 'observe', 'guide'),
  reg('phone-droidpod', 'run_task', 'task', 'drive'),
  reg('phone-droidpod', 'task_status', 'task', 'guide'),
  reg('phone-droidpod', 'tap', 'act', 'drive'),
  reg('phone-droidpod', 'type', 'act', 'drive'),
  reg('phone-droidpod', 'scroll', 'act', 'drive'),
  reg('phone-droidpod', 'swipe', 'act', 'drive'),
  reg('phone-droidpod', 'stop', 'control', 'guide'),
  reg('phone-droidpod', 'set_mode', 'control', 'guide'),
] as const;

/** 统一登记表:电脑 7 + 手机 9 = 16 工具面。 */
export const CONTROL_UNIFIED_REGISTRY: readonly ControlToolRegistration[] = [
  ...DESKTOP_TOOL_REGISTRATIONS,
  ...PHONE_TOOL_REGISTRATIONS,
] as const;

export interface ControlUnifiedRegistryContract {
  faces: readonly ControlFace[];
  /** 登记口径:16 工具面(电脑7+手机9),照 CMD309,未与私仓逐件对版。 */
  expectedToolFaces: 16;
  defaultMode: ControlMode;
  switchDefaultOn: false;
  permissionModel: 'user-equals-user-ai-single-membership-switch';
  controlPlane: 'membership-via-bus';
  busCarries: 'task-and-status-only';
  screenFramesToBus: false;
  credentialsToBus: false;
  irreversibleAlwaysAsk: true;
  delivered: false;
  accepted: false;
  price: null;
}

export const CONTROL_UNIFIED_REGISTRY_CONTRACT: ControlUnifiedRegistryContract = {
  faces: ['desktop-freefall', 'phone-droidpod'],
  expectedToolFaces: 16,
  defaultMode: CONTROL_DEFAULT_MODE,
  switchDefaultOn: false,
  permissionModel: 'user-equals-user-ai-single-membership-switch',
  controlPlane: 'membership-via-bus',
  busCarries: 'task-and-status-only',
  screenFramesToBus: false,
  credentialsToBus: false,
  irreversibleAlwaysAsk: true,
  delivered: false,
  accepted: false,
  price: null,
};

export interface RegistryAudit {
  total: number;
  desktop: number;
  phone: number;
  uniqueIds: number;
  duplicateIds: string[];
  /** 登记齐判定:总数=16、唯一=16、两面 7/9 对版。 */
  complete16: boolean;
}

/** 登记对账:重登/漏登明标,不凑平。 */
export function auditUnifiedRegistry(
  registry: readonly ControlToolRegistration[] = CONTROL_UNIFIED_REGISTRY,
): RegistryAudit {
  const seen = new Set<string>();
  const duplicateIds: string[] = [];
  for (const entry of registry) {
    if (seen.has(entry.id)) duplicateIds.push(entry.id);
    seen.add(entry.id);
  }
  const desktop = registry.filter((e) => e.face === 'desktop-freefall').length;
  const phone = registry.filter((e) => e.face === 'phone-droidpod').length;
  return {
    total: registry.length,
    desktop, phone,
    uniqueIds: seen.size,
    duplicateIds,
    complete16: registry.length === 16 && seen.size === 16
      && desktop === 7 && phone === 9 && duplicateIds.length === 0,
  };
}

export function findToolRegistration(id: string): ControlToolRegistration | null {
  return CONTROL_UNIFIED_REGISTRY.find((e) => e.id === id) ?? null;
}

const MODE_RANK: Record<ControlMode, number> = {
  'dry-run': 0, guide: 1, drive: 2,
};

export interface ControlToolRequest {
  /** 面限定 id,如 phone-droidpod:tap。 */
  id: string;
  mode: ControlMode;
  membershipSwitchOn: boolean;
  userAuthorizedThisTime: boolean;
  /** 本次动作是否不可逆/登录/付款/签名类(永远问)。 */
  irreversible?: boolean;
  irreversibleConfirmedThisTime?: boolean;
}

export type ControlToolVerdict =
  | { allowed: true; effectiveMode: ControlMode }
  | { allowed: false; reason: string };

/**
 * 统一判定 fail-closed(两面同一章法):
 * - 未登记工具一律挡;模式超工具上限挡,不静默降级。
 * - stop 常驻:开关关仍可达;其余工具开关未开通一律挡。
 * - 不可逆永远问:无当次确认任何模式/档位都挡。
 * - drive 须用户当次授权。
 */
export function judgeControlTool(req: ControlToolRequest): ControlToolVerdict {
  const entry = findToolRegistration(req.id);
  if (!entry) return { allowed: false, reason: `unregistered-tool:${req.id}` };
  if (!(req.mode in MODE_RANK)) {
    return { allowed: false, reason: `unknown-mode:${req.mode}` };
  }
  if (MODE_RANK[req.mode] > MODE_RANK[entry.modeCeiling]) {
    return { allowed: false, reason: `mode-above-ceiling:${entry.id}:${entry.modeCeiling}` };
  }
  if (!req.membershipSwitchOn && !entry.stopAlwaysReachable) {
    return { allowed: false, reason: 'membership-switch-off' };
  }
  if (req.irreversible && !req.irreversibleConfirmedThisTime) {
    return { allowed: false, reason: 'irreversible-always-ask' };
  }
  if (req.mode === 'drive' && !req.userAuthorizedThisTime) {
    return { allowed: false, reason: 'drive-needs-user-authorization-this-time' };
  }
  return { allowed: true, effectiveMode: req.mode };
}
