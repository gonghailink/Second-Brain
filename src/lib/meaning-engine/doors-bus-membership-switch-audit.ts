// 意义引擎总线会员开关审计片 · 新功能(停轮刷快照 · liudi-new-s6w73-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 线是总线接会员系统给用户使用;会员系统是唯一控制面,经总线接口管
//   用户与用户 AI 的权限和接口开关,不另开权限体系(见 doors-bus-membership-gate)。
// - 用户的权限就是用户 AI 的权限:同一套权限、同一个开关,只是多了
//   MCP 和 API 接口面;用户没开的,用户 AI 也调不动,AI 不得自开/自关开关。
// - 默认关 fail-closed:开关生来关着,只有用户本人(或会员系统凭用户同意
//   证据代办)能开;越权变更一律拒,且拒也要留痕,不静默吞。
// - 开关变更全留痕:每次尝试(成/拒)都 append 一条审计记录,序号单调、
//   哈希链相扣,改一条旧账链就断;审计账只追加不改写。
// - 本片只定审计口径模型,不真开通、不碰 D1、不部署、不售卖;
//   delivered=false accepted=false price=null chainClosed=false 真数未翻。

/** 开关变更发起方。用户 AI 与用户同开关,但无权变更开关本身。 */
export type SwitchActor = 'user' | 'user-ai' | 'membership-system' | 'other';

export type SwitchAction = 'enable' | 'disable';

/** 用户唯一开关状态:用户与用户 AI 共用同一个 switchId,默认关。 */
export interface AuditedUserSwitch {
  switchId: string;
  userId: string;
  /** 默认 false;只有审计通过的 enable 才能翻 true。 */
  enabled: boolean;
  /** 已生效变更次数(拒/无变化不涨)。 */
  version: number;
}

export interface SwitchChangeRequest {
  switchId: string;
  /** 发起方声称的开关主人;与开关登记主人对不上即越权。 */
  userId: string;
  actor: SwitchActor;
  action: SwitchAction;
  /** 变更时刻(注入,不取系统钟冒充)。 */
  at: string;
  /** 变更原因(必填,留痕用;空原因拒)。 */
  reason: string;
  /**
   * 同意证据引用(只登记引用,不含凭证值):
   * 会员系统代办 enable 必须带用户同意证据;用户本人操作可空。
   */
  consentEvidenceRef?: string;
}

export type SwitchRejectReason =
  | 'switch-not-found'
  | 'not-switch-owner'
  | 'user-ai-cannot-change-own-switch'
  | 'actor-not-authorized'
  | 'membership-enable-needs-user-consent'
  | 'missing-reason'
  | 'invalid-time'
  | 'no-change';

/** 一条开关审计记录:成/拒都留痕,只追加不改写。 */
export interface SwitchAuditEntry {
  seq: number;
  switchId: string;
  userId: string;
  actor: SwitchActor;
  action: SwitchAction;
  fromEnabled: boolean | null;
  toEnabled: boolean | null;
  applied: boolean;
  rejectReason: SwitchRejectReason | null;
  reason: string;
  consentEvidenceRef: string | null;
  at: string;
  /** 哈希链:本条哈希含上一条哈希,改旧账即断链。 */
  prevHash: string;
  hash: string;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface SwitchChangeResult {
  applied: boolean;
  rejectReason: SwitchRejectReason | null;
  entry: SwitchAuditEntry;
  /** 变更后开关状态(拒/无变化时原样返回;开关不存在时 null)。 */
  state: AuditedUserSwitch | null;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const GENESIS_HASH = 'genesis';

/** 确定性轻哈希(FNV-1a 32 位 hex):只为审计链防改,不冒充密码学签名。 */
function auditHash(payload: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < payload.length; i++) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

function entryHash(e: Omit<SwitchAuditEntry, 'hash'>): string {
  return auditHash(
    [
      e.seq, e.switchId, e.userId, e.actor, e.action,
      String(e.fromEnabled), String(e.toEnabled), String(e.applied),
      e.rejectReason ?? '', e.reason, e.consentEvidenceRef ?? '',
      e.at, e.prevHash,
    ].join('|'),
  );
}

/**
 * 会员开关审计账:登记开关(默认关)+ 变更判定 + 全留痕。
 * 纯内存口径模型,不落 D1、不真开通;真账落点归会员系统经总线接口施工。
 */
export class SwitchAuditLedger {
  private readonly switches = new Map<string, AuditedUserSwitch>();
  private readonly entries: SwitchAuditEntry[] = [];

  /** 登记用户唯一开关:生来关着(fail-closed),重复登记直接抛,不覆盖。 */
  registerSwitch(switchId: string, userId: string): AuditedUserSwitch {
    if (!switchId || !userId) throw new Error('switch audit: switchId/userId required');
    if (this.switches.has(switchId)) {
      throw new Error(`switch audit: switch already registered ${switchId}`);
    }
    const state: AuditedUserSwitch = { switchId, userId, enabled: false, version: 0 };
    this.switches.set(switchId, state);
    return { ...state };
  }

  getSwitch(switchId: string): AuditedUserSwitch | null {
    const s = this.switches.get(switchId);
    return s ? { ...s } : null;
  }

  /**
   * 开关变更判定:越权/无证据/无变化一律拒,成拒都 append 留痕。
   * - 用户本人:可开可关(须是开关主人)。
   * - 用户 AI:同开关使用,但变更开关本身=越权拒(AI 不得自开)。
   * - 会员系统:代办 enable 须带用户同意证据;disable(到期/风控)须带原因。
   * - 其他发起方:一律拒。
   */
  applyChange(req: SwitchChangeRequest): SwitchChangeResult {
    const state = this.switches.get(req.switchId) ?? null;
    const target = req.action === 'enable';
    let reject: SwitchRejectReason | null = null;

    if (!state) reject = 'switch-not-found';
    else if (req.userId !== state.userId) reject = 'not-switch-owner';
    else if (req.actor === 'user-ai') reject = 'user-ai-cannot-change-own-switch';
    else if (req.actor === 'other') reject = 'actor-not-authorized';
    else if (
      req.actor === 'membership-system' && target && !req.consentEvidenceRef?.trim()
    ) reject = 'membership-enable-needs-user-consent';
    else if (!req.reason?.trim()) reject = 'missing-reason';
    else if (!Number.isFinite(Date.parse(req.at))) reject = 'invalid-time';
    else if (state.enabled === target) reject = 'no-change';

    const applied = reject === null;
    const fromEnabled = state ? state.enabled : null;
    if (applied && state) {
      state.enabled = target;
      state.version += 1;
    }

    const prevHash = this.entries.length
      ? this.entries[this.entries.length - 1].hash
      : GENESIS_HASH;
    const draft: Omit<SwitchAuditEntry, 'hash'> = {
      seq: this.entries.length + 1,
      switchId: req.switchId,
      userId: req.userId,
      actor: req.actor,
      action: req.action,
      fromEnabled,
      toEnabled: state ? state.enabled : null,
      applied,
      rejectReason: reject,
      reason: req.reason ?? '',
      consentEvidenceRef: req.consentEvidenceRef?.trim() || null,
      at: req.at,
      prevHash,
      delivered: false,
      accepted: false,
      price: null,
      chainClosed: false,
    };
    const entry: SwitchAuditEntry = Object.freeze({ ...draft, hash: entryHash(draft) });
    this.entries.push(entry);

    return {
      applied,
      rejectReason: reject,
      entry,
      state: state ? { ...state } : null,
      delivered: false,
      accepted: false,
      price: null,
      chainClosed: false,
    };
  }

  /** 某开关的完整审计轨(成拒都在,按序号)。 */
  auditTrailFor(switchId: string): SwitchAuditEntry[] {
    return this.entries.filter((e) => e.switchId === switchId);
  }

  /** 全账副本(只追加;外部改副本不影响账内)。 */
  allEntries(): SwitchAuditEntry[] {
    return [...this.entries];
  }

  summary(): {
    switches: number;
    enabledSwitches: number;
    entries: number;
    applied: number;
    rejected: number;
    chainIntact: boolean;
    delivered: false;
    accepted: false;
    price: null;
    chainClosed: false;
  } {
    return {
      switches: this.switches.size,
      enabledSwitches: [...this.switches.values()].filter((s) => s.enabled).length,
      entries: this.entries.length,
      applied: this.entries.filter((e) => e.applied).length,
      rejected: this.entries.filter((e) => !e.applied).length,
      chainIntact: verifySwitchAuditChain(this.entries),
      delivered: false,
      accepted: false,
      price: null,
      chainClosed: false,
    };
  }
}

/**
 * 审计链核验:序号从 1 单调、prevHash 相扣、每条 hash 重算对版。
 * 空账不算通过(无留痕≠审计合格),任一对不上即 false。
 */
export function verifySwitchAuditChain(entries: readonly SwitchAuditEntry[]): boolean {
  if (entries.length === 0) return false;
  let prevHash = GENESIS_HASH;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (e.seq !== i + 1) return false;
    if (e.prevHash !== prevHash) return false;
    const { hash, ...rest } = e;
    if (entryHash(rest) !== hash) return false;
    prevHash = hash;
  }
  return true;
}

export type SwitchUseDenyReason =
  | 'switch-not-found'
  | 'switch-id-mismatch'
  | 'switch-default-off';

export interface SwitchUseDecision {
  allowed: boolean;
  actor: 'user' | 'user-ai';
  switchId: string;
  reasons: SwitchUseDenyReason[];
  /** 用户与用户 AI 同一开关同一权限,接口面只是 MCP/API。 */
  sameSwitchForUserAndAi: true;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/**
 * 开关使用判定(与验票片同口径):用户/用户 AI 带同一 switchId,
 * 开关开着才许用;默认关、开关对不上、开关不存在一律拒。
 */
export function evaluateSwitchUse(
  state: AuditedUserSwitch | null,
  actor: 'user' | 'user-ai',
  switchId: string,
): SwitchUseDecision {
  const reasons: SwitchUseDenyReason[] = [];
  if (!state) reasons.push('switch-not-found');
  else {
    if (state.switchId !== switchId) reasons.push('switch-id-mismatch');
    if (state.enabled !== true) reasons.push('switch-default-off');
  }
  return {
    allowed: reasons.length === 0,
    actor,
    switchId,
    reasons,
    sameSwitchForUserAndAi: true,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
