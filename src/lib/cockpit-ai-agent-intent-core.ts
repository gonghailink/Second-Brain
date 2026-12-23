// AI-agent intent face (AI智能体意图 2026-12-23): a
// third-party AI the user brings (own key, user-layer only)
// plugs into the unified intent bus (EVOLUTION_INTENTS) as
// the ai_agent channel. It is labelled, scoped to the
// knowledge the user划定, rate-limited, removable, and every
// intent it emits produces an audit record. It never sees
// the bus itself or any bus credential: descriptors carrying
// credential fields are refused by name, and the backend
// only serves this catalog plus gate decisions — it never
// receives the user's third-party key. price=null.
import { EVOLUTION_INTENTS, type EvolutionIntent }
  from "./cockpit-evolution-interface-core";

export const AI_AGENT_INTENTS = [
  "select", "confirm", "cancel", "navigate", "query",
] as const satisfies readonly EvolutionIntent[];

// Visible scopes the user may划定 for a third-party AI.
// Read-only by construction: no write/admin/billing scope
// exists in this vocabulary, so none can be granted.
export const AI_AGENT_SCOPES = [
  { id: "knowledge_read", label_zh: "读划定知识库" },
  { id: "works_read", label_zh: "读作品架" },
  { id: "task_read", label_zh: "读任务状态" },
  { id: "starmap_read", label_zh: "读知识星图" },
] as const;
export type AiAgentScope = (typeof AI_AGENT_SCOPES)[number]["id"];

export const AI_AGENT_RATE_LIMIT_PER_MIN = 30;

const INTENT_SET = new Set<string>(AI_AGENT_INTENTS);
const SCOPE_SET = new Set<string>(AI_AGENT_SCOPES.map((s) => s.id));
// Any of these keys in a descriptor means someone tried to
// hand a credential through this face — refused outright.
const CREDENTIAL_KEYS = [
  "api_key", "apikey", "token", "secret", "password",
  "credential", "credentials", "authorization", "bus_key",
  "gw_key", "ticket",
];

type Fail = { ok: false; reason: string; price: null };
const fail = (reason: string): Fail =>
  ({ ok: false, reason, price: null });

export interface AiAgentRegistration {
  ok: true; channel: "ai_agent"; agent_id: string;
  identity_label_zh: string; provider_zh: string;
  intents: EvolutionIntent[]; scopes: AiAgentScope[];
  rate_limit_per_min: number;
  credential_scope: "none"; sees_bus: false;
  removable: true; auditable: true; price: null;
}

// Register gate: identity must be labelled, user grant must
// be explicit, intents/scopes must stay inside the受限
// vocabulary, and no credential may ride along.
export function decideAiAgentRegister(
  desc: unknown,
): AiAgentRegistration | Fail {
  if (!desc || typeof desc !== "object")
    return fail("agent_descriptor_required");
  const d = desc as Record<string, unknown>;
  for (const k of Object.keys(d))
    if (CREDENTIAL_KEYS.includes(k.toLowerCase()))
      return fail("credential_field_forbidden");
  if (d.credential_scope !== undefined &&
      d.credential_scope !== "none")
    return fail("credential_scope_forbidden");
  if (typeof d.id !== "string" ||
      !/^[a-z][a-z0-9_-]{2,47}$/.test(d.id))
    return fail("agent_id_invalid");
  if (typeof d.identity_label_zh !== "string" ||
      d.identity_label_zh.trim().length < 2)
    return fail("identity_label_required");
  if (typeof d.provider_zh !== "string" ||
      d.provider_zh.trim().length < 2)
    return fail("provider_required");
  if (d.user_granted !== true)
    return fail("user_grant_required");
  if (!Array.isArray(d.intents) || d.intents.length === 0 ||
      !d.intents.every((i) => typeof i === "string" &&
        INTENT_SET.has(i)))
    return fail("intent_not_in_ai_agent_channel");
  if (!Array.isArray(d.scopes) || d.scopes.length === 0 ||
      !d.scopes.every((s) => typeof s === "string" &&
        SCOPE_SET.has(s)))
    return fail("scope_not_grantable");
  return {
    ok: true, channel: "ai_agent", agent_id: d.id,
    identity_label_zh: d.identity_label_zh.trim(),
    provider_zh: d.provider_zh.trim(),
    intents: [...new Set(d.intents as EvolutionIntent[])],
    scopes: [...new Set(d.scopes as AiAgentScope[])],
    rate_limit_per_min: AI_AGENT_RATE_LIMIT_PER_MIN,
    credential_scope: "none", sees_bus: false,
    removable: true, auditable: true, price: null,
  };
}

export interface AiAgentIntentEnvelope {
  ok: true; channel: "ai_agent"; agent_id: string;
  identity_label_zh: string; intent: EvolutionIntent;
  target: string; requires_confirm: boolean;
  audit: {
    event: "ai_agent_intent"; agent_id: string;
    intent: EvolutionIntent; target: string;
    identity_label_zh: string;
  };
  sees_bus: false; price: null;
}

// Intent gate: a registered, still-granted agent may emit
// only its registered intents; confirm always needs the
// user on screen; every accepted intent carries its audit
// record so the ledger write is never optional.
export function decideAiAgentIntent(
  agent: unknown,
  intent: unknown,
  opts: { target?: unknown; granted?: unknown;
    removed?: unknown; emittedLastMin?: unknown } = {},
): AiAgentIntentEnvelope | Fail {
  if (!agent || typeof agent !== "object")
    return fail("agent_not_registered");
  const a = agent as Record<string, unknown>;
  if (a.ok !== true || a.channel !== "ai_agent" ||
      typeof a.agent_id !== "string" ||
      !Array.isArray(a.intents))
    return fail("agent_not_registered");
  if (opts.removed === true) return fail("agent_removed");
  if (opts.granted !== true) return fail("user_grant_required");
  if (typeof intent !== "string" || !INTENT_SET.has(intent))
    return fail("intent_not_in_ai_agent_channel");
  if (!(a.intents as string[]).includes(intent))
    return fail("intent_not_registered_for_agent");
  const emitted = opts.emittedLastMin === undefined
    ? 0 : opts.emittedLastMin;
  if (typeof emitted !== "number" || !Number.isFinite(emitted) ||
      emitted < 0)
    return fail("rate_window_invalid");
  if (emitted >= AI_AGENT_RATE_LIMIT_PER_MIN)
    return fail("agent_rate_limited");
  const target = typeof opts.target === "string"
    ? opts.target.trim().slice(0, 128) : "";
  const label = typeof a.identity_label_zh === "string"
    ? a.identity_label_zh : "";
  const evIntent = intent as EvolutionIntent;
  if (!EVOLUTION_INTENTS.includes(evIntent))
    return fail("unknown_intent");
  return {
    ok: true, channel: "ai_agent", agent_id: a.agent_id,
    identity_label_zh: label, intent: evIntent, target,
    requires_confirm: evIntent === "confirm",
    audit: {
      event: "ai_agent_intent", agent_id: a.agent_id,
      intent: evIntent, target, identity_label_zh: label,
    },
    sees_bus: false, price: null,
  };
}

// Removal is always allowed by the user and immediate:
// after removal the intent gate refuses by name.
export function decideAiAgentRemove(agent: unknown) {
  if (!agent || typeof agent !== "object")
    return fail("agent_not_registered");
  const a = agent as Record<string, unknown>;
  if (a.channel !== "ai_agent" ||
      typeof a.agent_id !== "string")
    return fail("agent_not_registered");
  return {
    ok: true as const, agent_id: a.agent_id,
    removed: true as const,
    audit: { event: "ai_agent_removed" as const,
      agent_id: a.agent_id },
    price: null,
  };
}

export function planCockpitAiAgentIntentFace() {
  return {
    ok: true as const,
    channel: "ai_agent",
    intent_bus: [...EVOLUTION_INTENTS],
    agent_intents: [...AI_AGENT_INTENTS],
    scopes: AI_AGENT_SCOPES.map((s) => ({ ...s })),
    scope_count: AI_AGENT_SCOPES.length,
    rate_limit_per_min: AI_AGENT_RATE_LIMIT_PER_MIN,
    credential_scope: "none" as const,
    sees_bus: false as const,
    identity_zh: "第三方AI必须标明身份，界面上永远带着它的名字，不冒充母舰",
    scope_zh: "只能读你划定的知识范围，没有写入/管理/付费权限可给",
    credential_zh: "你的Key只存你自己那层，不进总线；第三方AI不见总线与凭证",
    audit_zh: "它发的每个意图都进审计账本，可查可移除，移除立即生效",
    confirm_zh: "确认类意图必须你在屏幕上再确认一次，AI单独不执行后果动作",
    summary_zh: `AI智能体意图 · 受限可审计 · ${AI_AGENT_INTENTS.length} 种意图 · 统一意图总线`,
    price: null, purchasable: false,
  };
}
