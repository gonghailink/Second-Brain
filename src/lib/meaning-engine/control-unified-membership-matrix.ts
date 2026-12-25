// 控制模块统一会员矩阵契约 · 电脑(Freefall)+手机(DroidPod)双面档位矩阵
// (掌舵人2026-12-25定版:线是总线接会员系统给用户使用的;用户权限=用户AI
//  权限,同一套权限同一个开关,会员管资格、总线管验票 · CMD308/CMD309
//  「统一会员矩阵」· liudi-real-s3w14-1225)
//
// 本片只立矩阵契约(纯类型+判定函数),不真连接设备、不真执行、不碰 D1:
// - 矩阵 = 四档(free/entry/mid/high) × 双面 16 工具面(电脑7+手机9,
//   照统一登记契约),每格给该档对该工具的模式上限;64 格逐格登记,
//   不重不漏才算矩阵齐。档位数值/价格不写死(price=null,限额走会员
//   系统灵活配置),本片只定模式上限与双面同开资格的形状。
// - 档位形状(待指挥官验收,未与私仓 nexus-freefall-modules 逐格对版,
//   不冒充已对版/已上线):free 只 dry-run 观察类、动作类不开;
//   entry guide 上限(只观察/指导/演练);mid drive 可开(单面);
//   high drive 可开且双面可同开。stop 四档常驻可达(急停不设门)。
// - 同一章法不因档位打折:开关默认关 fail-closed;不可逆/登录/付款/
//   签名永远问,确认只对当次有效;drive 须用户当次授权;屏幕帧与凭证
//   永不进总线,总线只发任务收状态。档位只放宽模式上限,不豁免安全闸。
// - 本地真数 delivered=false accepted=false price=null,不冒充已建成/已验收。

import {
  CONTROL_UNIFIED_REGISTRY,
  findToolRegistration,
  judgeControlTool,
  type ControlFace,
  type ControlMode,
} from './control-unified-registry-contract';

export type ControlMembershipTier = 'free' | 'entry' | 'mid' | 'high';

export const CONTROL_MEMBERSHIP_TIERS: readonly ControlMembershipTier[] = [
  'free', 'entry', 'mid', 'high',
] as const;

export interface ControlTierShape {
  tier: ControlMembershipTier;
  /** 该档模式天花板(工具自身上限再取小)。 */
  modeCeiling: ControlMode;
  /** 动作/任务类工具是否对该档开放(free 不开,只观察演练)。 */
  actToolsOpen: boolean;
  /** 双面(电脑+手机)是否可同时开通。 */
  dualFaceSimultaneous: boolean;
  /** 设备/群组等限额走会员系统灵活配置,不写死;null=未定版待配置。 */
  deviceLimit: null;
  price: null;
}

export const CONTROL_TIER_SHAPES: readonly ControlTierShape[] = [
  { tier: 'free', modeCeiling: 'dry-run', actToolsOpen: false, dualFaceSimultaneous: false, deviceLimit: null, price: null },
  { tier: 'entry', modeCeiling: 'guide', actToolsOpen: true, dualFaceSimultaneous: false, deviceLimit: null, price: null },
  { tier: 'mid', modeCeiling: 'drive', actToolsOpen: true, dualFaceSimultaneous: false, deviceLimit: null, price: null },
  { tier: 'high', modeCeiling: 'drive', actToolsOpen: true, dualFaceSimultaneous: true, deviceLimit: null, price: null },
] as const;

export interface ControlMatrixCell {
  tier: ControlMembershipTier;
  /** 面限定工具 id,如 phone-droidpod:tap。 */
  toolId: string;
  face: ControlFace;
  /** 该档对该工具的模式上限;null=该档不开此工具(stop 除外常驻)。 */
  maxMode: ControlMode | null;
  stopAlwaysReachable: boolean;
}

const MODE_RANK: Record<ControlMode, number> = {
  'dry-run': 0, guide: 1, drive: 2,
};

function minMode(a: ControlMode, b: ControlMode): ControlMode {
  return MODE_RANK[a] <= MODE_RANK[b] ? a : b;
}

/** 生成统一会员矩阵:四档 × 16 工具面 = 64 格,逐格登记。 */
export function buildControlMembershipMatrix(): ControlMatrixCell[] {
  const cells: ControlMatrixCell[] = [];
  for (const shape of CONTROL_TIER_SHAPES) {
    for (const tool of CONTROL_UNIFIED_REGISTRY) {
      let maxMode: ControlMode | null;
      if (tool.stopAlwaysReachable) {
        maxMode = tool.modeCeiling;
      } else if (!shape.actToolsOpen && (tool.kind === 'act' || tool.kind === 'task')) {
        maxMode = null;
      } else {
        maxMode = minMode(shape.modeCeiling, tool.modeCeiling);
      }
      cells.push({
        tier: shape.tier,
        toolId: tool.id,
        face: tool.face,
        maxMode,
        stopAlwaysReachable: tool.stopAlwaysReachable,
      });
    }
  }
  return cells;
}

export const CONTROL_UNIFIED_MEMBERSHIP_MATRIX: readonly ControlMatrixCell[] =
  buildControlMembershipMatrix();

export interface ControlUnifiedMembershipMatrixContract {
  tiers: readonly ControlMembershipTier[];
  faces: readonly ControlFace[];
  /** 矩阵口径:四档 × 16 工具面 = 64 格,未与私仓逐格对版。 */
  expectedCells: 64;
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

export const CONTROL_UNIFIED_MEMBERSHIP_MATRIX_CONTRACT:
  ControlUnifiedMembershipMatrixContract = {
  tiers: CONTROL_MEMBERSHIP_TIERS,
  faces: ['desktop-freefall', 'phone-droidpod'],
  expectedCells: 64,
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

export interface MatrixAudit {
  totalCells: number;
  uniqueCells: number;
  duplicateCells: string[];
  perTier: Record<ControlMembershipTier, number>;
  /** 矩阵齐判定:64 格、64 唯一、每档 16 格。 */
  complete64: boolean;
}

/** 矩阵对账:重格/漏格明标,不凑平。 */
export function auditControlMembershipMatrix(
  matrix: readonly ControlMatrixCell[] = CONTROL_UNIFIED_MEMBERSHIP_MATRIX,
): MatrixAudit {
  const seen = new Set<string>();
  const duplicateCells: string[] = [];
  const perTier: Record<ControlMembershipTier, number> = {
    free: 0, entry: 0, mid: 0, high: 0,
  };
  for (const cell of matrix) {
    const key = `${cell.tier}|${cell.toolId}`;
    if (seen.has(key)) duplicateCells.push(key);
    seen.add(key);
    if (cell.tier in perTier) perTier[cell.tier] += 1;
  }
  return {
    totalCells: matrix.length,
    uniqueCells: seen.size,
    duplicateCells,
    perTier,
    complete64: matrix.length === 64 && seen.size === 64
      && duplicateCells.length === 0
      && CONTROL_MEMBERSHIP_TIERS.every((t) => perTier[t] === 16),
  };
}

export function findMatrixCell(
  tier: ControlMembershipTier, toolId: string,
): ControlMatrixCell | null {
  return CONTROL_UNIFIED_MEMBERSHIP_MATRIX.find(
    (c) => c.tier === tier && c.toolId === toolId,
  ) ?? null;
}

export interface ControlMatrixRequest {
  tier: ControlMembershipTier;
  toolId: string;
  mode: ControlMode;
  membershipSwitchOn: boolean;
  userAuthorizedThisTime: boolean;
  irreversible?: boolean;
  irreversibleConfirmedThisTime?: boolean;
}

export type ControlMatrixVerdict =
  | { allowed: true; effectiveMode: ControlMode }
  | { allowed: false; reason: string };

/**
 * 矩阵判定 fail-closed:先过档位格(该档不开/超档上限挡,不静默降级),
 * 再过统一登记判定(开关/不可逆永远问/drive 当次授权),档位不豁免安全闸。
 * stop 常驻:四档、开关关仍可达。
 */
export function judgeControlMatrix(req: ControlMatrixRequest): ControlMatrixVerdict {
  if (!CONTROL_MEMBERSHIP_TIERS.includes(req.tier)) {
    return { allowed: false, reason: `unknown-tier:${req.tier}` };
  }
  if (!findToolRegistration(req.toolId)) {
    return { allowed: false, reason: `unregistered-tool:${req.toolId}` };
  }
  const cell = findMatrixCell(req.tier, req.toolId);
  if (!cell) return { allowed: false, reason: `missing-matrix-cell:${req.tier}|${req.toolId}` };
  if (cell.maxMode === null) {
    return { allowed: false, reason: `tier-tool-closed:${req.tier}|${req.toolId}` };
  }
  if (!(req.mode in MODE_RANK)) {
    return { allowed: false, reason: `unknown-mode:${req.mode}` };
  }
  if (MODE_RANK[req.mode] > MODE_RANK[cell.maxMode]) {
    return { allowed: false, reason: `mode-above-tier-ceiling:${req.tier}|${req.toolId}:${cell.maxMode}` };
  }
  return judgeControlTool({
    id: req.toolId,
    mode: req.mode,
    membershipSwitchOn: req.membershipSwitchOn,
    userAuthorizedThisTime: req.userAuthorizedThisTime,
    irreversible: req.irreversible,
    irreversibleConfirmedThisTime: req.irreversibleConfirmedThisTime,
  });
}
