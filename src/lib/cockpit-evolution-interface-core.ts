// Evolution interface （演进接口 2026-12-23, CMD074): the
// holographic control layer is pluggable — touch drives it
// today; gesture / voice / eye / AI-agent adapters plug into
// the same intent bus later without changing the body. Every
// channel emits the same intent vocabulary; the cockpit only
// ever consumes intents, never raw device signals. Reserved
// channels are declared, not enabled: no camera/mic/eye
// capture exists until an adapter is registered and the user
// grants its permission. price=null, sellable=0, not deployed.
export const EVOLUTION_INTENTS = [
  "select", "drag", "zoom", "confirm", "cancel", "navigate", "query",
] as const;
export type EvolutionIntent = (typeof EVOLUTION_INTENTS)[number];

export interface EvolutionChannel {
  id: string; label_zh: string;
  status: "active" | "reserved";
  intents: EvolutionIntent[];
  requires_zh: string; privacy_zh: string;
  default_enabled: boolean;
}

export const EVOLUTION_CHANNELS: EvolutionChannel[] = [
  {
    id: "touch", label_zh: "触摸", status: "active",
    intents: ["select", "drag", "zoom", "confirm", "cancel", "navigate"],
    requires_zh: "触摸屏或鼠标", privacy_zh: "不采集任何数据",
    default_enabled: true,
  },
  {
    id: "gesture", label_zh: "手势", status: "reserved",
    intents: ["select", "drag", "zoom", "confirm", "cancel", "navigate"],
    requires_zh: "摄像头+用户授权", privacy_zh: "画面只在本机识别手势，不上传不保存",
    default_enabled: false,
  },
  {
    id: "voice", label_zh: "语音", status: "reserved",
    intents: ["select", "confirm", "cancel", "navigate", "query"],
    requires_zh: "麦克风+用户授权", privacy_zh: "只在按下说话时收音，可随时关",
    default_enabled: false,
  },
  {
    id: "eye", label_zh: "眼动", status: "reserved",
    intents: ["select", "navigate", "confirm"],
    requires_zh: "前置摄像头+用户授权", privacy_zh: "视线只在本机计算落点，不上传不保存",
    default_enabled: false,
  },
  {
    id: "ai_agent", label_zh: "AI代理", status: "reserved",
    intents: ["select", "confirm", "cancel", "navigate", "query"],
    requires_zh: "用户自带Key+划定可见范围",
    privacy_zh: "第三方AI标明身份、受限可审计可移除，不见总线与凭证",
    default_enabled: false,
  },
];

const CHANNEL_IDS = new Set(EVOLUTION_CHANNELS.map((c) => c.id));
const INTENT_SET = new Set<string>(EVOLUTION_INTENTS);

// Own-face snapshot: only own enumerable data descriptors count;
// inherited/hidden fields read absent (never impersonate a
// declared setting), accessors never invoked, ghost/hidden/
// symbol keys reject the whole input by name.
type OwnSnap = { ok: true; fields: Map<string, unknown> } | { ok: false };
function ownSnapshot(input: unknown, allowed: ReadonlySet<string>): OwnSnap {
  if (typeof input !== "object" || input === null || Array.isArray(input))
    return { ok: false };
  const fields = new Map<string, unknown>();
  for (const k of Reflect.ownKeys(input)) {
    if (typeof k !== "string" || !allowed.has(k)) return { ok: false };
    const d = Object.getOwnPropertyDescriptor(input, k);
    if (!d || !d.enumerable || !("value" in d)) return { ok: false };
    fields.set(k, d.value);
  }
  return { ok: true, fields };
}

// Adapter registration gate: a future channel implementation
// registers a descriptor before it may emit intents. Unknown
// channel/intent, missing permission declaration, or any
// credential scope is refused by name (fail-closed).
export function decideEvolutionAdapterRegister(desc: unknown) {
  const fail = (reason: string) => ({
    ok: false as const, reason, price: null,
    sellable: 0 as const, purchasable: false as const,
  });
  if (!desc || typeof desc !== "object") return fail("adapter_descriptor_required");
  const snap = ownSnapshot(desc, new Set([
    "id", "channel", "intents", "permission_zh", "credential_scope", "version",
  ]));
  if (!snap.ok) return fail("invalid_evolution_adapter_input");
  const d = Object.fromEntries(snap.fields) as Record<string, unknown>;
  if (typeof d.id !== "string" || !/^[a-z][a-z0-9_-]{2,47}$/.test(d.id))
    return fail("adapter_id_invalid");
  if (typeof d.channel !== "string" || !CHANNEL_IDS.has(d.channel))
    return fail("unknown_channel");
  if (!Array.isArray(d.intents) || d.intents.length === 0 ||
      !d.intents.every((i) => typeof i === "string" && INTENT_SET.has(i)))
    return fail("unknown_intent");
  const channel = EVOLUTION_CHANNELS.find((c) => c.id === d.channel)!;
  if (!(d.intents as string[]).every((i) => channel.intents.includes(i as EvolutionIntent)))
    return fail("intent_not_in_channel");
  if (channel.status === "reserved" &&
      (typeof d.permission_zh !== "string" || d.permission_zh.trim().length < 4))
    return fail("permission_declaration_required");
  if (d.credential_scope !== undefined && d.credential_scope !== "none")
    return fail("credential_scope_forbidden");
  if (typeof d.version !== "string" || !/^\d+\.\d+\.\d+$/.test(d.version))
    return fail("adapter_version_invalid");
  return {
    ok: true as const, adapter_id: d.id, channel: d.channel,
    intents: [...new Set(d.intents as string[])],
    status: channel.status, price: null,
    sellable: 0 as const, purchasable: false as const,
  };
}

export function planCockpitEvolutionInterface(opts: {
  enableReserved?: boolean;
} = {}) {
  const snap = ownSnapshot(opts, new Set(["enableReserved"]));
  if (!snap.ok)
    return {
      ok: false as const, reason: "invalid_evolution_interface_input",
      price: null, sellable: 0 as const, purchasable: false as const,
    };
  const enableReserved = snap.fields.get("enableReserved");
  if (enableReserved !== undefined && typeof enableReserved !== "boolean")
    return {
      ok: false as const, reason: "enable_reserved_must_be_boolean",
      price: null, sellable: 0 as const, purchasable: false as const,
    };
  // Reserved channels never self-enable from a plan request;
  // they light up only via registered adapter + user grant.
  const channels = EVOLUTION_CHANNELS.map((c) => ({
    ...c, intents: [...c.intents],
    enabled: c.status === "active" && c.default_enabled,
    enable_blocked_reason: c.status === "reserved"
      ? "adapter_and_user_grant_required" : null,
  }));
  return {
    ok: true as const,
    channels,
    channel_count: channels.length,
    active_count: channels.filter((c) => c.status === "active").length,
    reserved_count: channels.filter((c) => c.status === "reserved").length,
    intent_bus: [...EVOLUTION_INTENTS],
    contract_zh: "所有通道只发统一意图（选/拖/缩放/确认/取消/导航/查询），驾驶舱本体不改；新通道注册适配器+用户授权后插进来",
    summary_zh: `演进接口 · 触摸在用 · 手势/语音/眼动/AI代理预留 · 统一意图 ${EVOLUTION_INTENTS.length} 种`,
    price: null, sellable: 0 as const, purchasable: false as const,
  };
}
