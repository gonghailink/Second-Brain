// 控制模块手机面契约 · DroidPod 手机 MCP 面 + 无障碍
// (掌舵人2026-12-25定版:手脚器官装用户自己设备,总线只发任务收状态;
//  用户权限=用户AI权限,同一会员开关,会员系统经总线接口唯一控制面 · liudi-real-s3w12-1225)
//
// 本片只立契约(纯类型+判定函数),不真连接手机、不真执行动作、不碰 D1:
// - 手机面 = DroidPod 手机 MCP 面 + 无障碍服务(Accessibility)双通道,
//   装在用户自己手机上;母体云端不做远程控制,不汇总屏幕/凭证。
// - 默认模式 guide/dry-run:只观察、只指导、只演练,不真动手;
//   drive(真动手)须用户当次授权 + 会员开关开通,缺一 fail-closed。
// - 不可逆动作(删除/付款/发送/授权/改系统设置等)永远问用户,
//   任何模式、任何会员档位都不许跳过确认;确认只对当次动作有效。
// - 屏幕帧与凭证永不进总线:帧只留用户设备层/用户自选模型,
//   总线只收任务状态与脱敏结果摘要;凭证值不进聊天/文件/日志/总线。
// - 会员同一开关:用户与用户AI共用一套权限与同一个会员开关,
//   MCP/API 只是多两个接口面;开关默认关,会员系统是唯一控制面。
// - 本地真数 delivered=false accepted=false price=null,不冒充已建成/已验收。

export type PhoneFaceMode = 'dry-run' | 'guide' | 'drive';

export const PHONE_FACE_MODES: readonly PhoneFaceMode[] = [
  'dry-run', 'guide', 'drive',
] as const;

/** 默认模式:guide/dry-run 起步,drive 永不作默认。 */
export const PHONE_FACE_DEFAULT_MODE: PhoneFaceMode = 'guide';

export type PhoneFaceChannel = 'droidpod-mcp' | 'accessibility';

export const PHONE_FACE_CHANNELS: readonly PhoneFaceChannel[] = [
  'droidpod-mcp', 'accessibility',
] as const;

/** 不可逆动作类:永远问用户,无例外。 */
export type IrreversibleActionKind =
  | 'delete' | 'payment' | 'send-message' | 'grant-permission'
  | 'change-system-setting' | 'install-app' | 'uninstall-app';

export const IRREVERSIBLE_ACTION_KINDS: readonly IrreversibleActionKind[] = [
  'delete', 'payment', 'send-message', 'grant-permission',
  'change-system-setting', 'install-app', 'uninstall-app',
] as const;

export interface PhoneFaceContract {
  /** 手机面标识:用户自己设备上的手脚器官,非母体云端远程控制。 */
  face: 'droidpod-phone';
  channels: readonly PhoneFaceChannel[];
  defaultMode: PhoneFaceMode;
  /** 开关默认关 fail-closed;开通走会员系统同一开关。 */
  switchDefaultOn: false;
  /** 用户权限=用户AI权限,同一套权限、同一个会员开关。 */
  permissionModel: 'user-equals-user-ai-single-membership-switch';
  /** 会员系统经总线接口唯一控制面;MCP/API 只是接口面。 */
  controlPlane: 'membership-via-bus';
  /** 总线只发任务、收状态;屏幕帧与凭证不进总线。 */
  busCarries: 'task-and-status-only';
  screenFramesToBus: false;
  credentialsToBus: false;
  irreversibleAlwaysAsk: true;
  delivered: false;
  accepted: false;
  price: null;
}

export const CONTROL_PHONE_FACE_CONTRACT: PhoneFaceContract = {
  face: 'droidpod-phone',
  channels: PHONE_FACE_CHANNELS,
  defaultMode: PHONE_FACE_DEFAULT_MODE,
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

export interface PhoneActionRequest {
  kind: string;
  mode: PhoneFaceMode;
  /** 会员同一开关是否已开通(用户与用户AI共用)。 */
  membershipSwitchOn: boolean;
  /** 用户当次授权(drive 必备;不可逆动作另须当次确认)。 */
  userAuthorizedThisTime: boolean;
  /** 不可逆动作当次确认;只对当次动作有效,不许复用。 */
  irreversibleConfirmedThisTime?: boolean;
}

export type PhoneActionVerdict =
  | { allowed: true; effectiveMode: PhoneFaceMode }
  | { allowed: false; reason: string };

export function isIrreversibleAction(kind: string): kind is IrreversibleActionKind {
  return (IRREVERSIBLE_ACTION_KINDS as readonly string[]).includes(kind);
}

/**
 * 动作判定 fail-closed:
 * - 开关未开通:一律不许(含 guide/dry-run 的真连接;契约判定本身不连接)。
 * - 不可逆:永远问——无当次确认一律挡下,任何模式/档位不例外。
 * - drive:须用户当次授权;无授权降级不许,明标挡下不静默改模式。
 * - guide/dry-run:开关开通即可(只观察/指导/演练,不真动手)。
 */
export function judgePhoneAction(req: PhoneActionRequest): PhoneActionVerdict {
  if (!PHONE_FACE_MODES.includes(req.mode)) {
    return { allowed: false, reason: `unknown-mode:${req.mode}` };
  }
  if (!req.membershipSwitchOn) {
    return { allowed: false, reason: 'membership-switch-off' };
  }
  if (isIrreversibleAction(req.kind) && !req.irreversibleConfirmedThisTime) {
    return { allowed: false, reason: 'irreversible-always-ask' };
  }
  if (req.mode === 'drive' && !req.userAuthorizedThisTime) {
    return { allowed: false, reason: 'drive-needs-user-authorization-this-time' };
  }
  return { allowed: true, effectiveMode: req.mode };
}

/** 总线载荷守卫:屏幕帧/凭证字段出现即抛,永不进总线。 */
const FORBIDDEN_BUS_FIELDS = [
  'screenFrame', 'screenshot', 'frameBase64', 'password', 'token',
  'credential', 'apiKey', 'secret',
] as const;

export function assertBusPayloadClean(payload: Record<string, unknown>): void {
  for (const field of FORBIDDEN_BUS_FIELDS) {
    if (field in payload && payload[field] != null) {
      throw new Error(`phone-face bus payload forbidden field: ${field}`);
    }
  }
}
