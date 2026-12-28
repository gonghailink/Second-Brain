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
import { hasLoneSurrogate, sliceWholeChars }
  from "../text/chunk";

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

// Own-face snapshot: only own enumerable data descriptors are
// read, once. Inherited/hidden fields read absent (an inherited
// user_granted:true or ok:true must not impersonate a grant or a
// registration nobody made) and accessors are never invoked (a
// flipping getter must not pass one gate and vanish at dispatch).
function ownSnapshot(
  obj: object, fields: readonly string[],
): Record<string, unknown> {
  const out: Record<string, unknown> = Object.create(null);
  for (const f of fields) {
    const d = Object.getOwnPropertyDescriptor(obj, f);
    if (d && d.enumerable && "value" in d) out[f] = d.value;
  }
  return out;
}
// Dense own-index list snapshot; holes/inherited slots/accessors
// make the whole list unverifiable (null).
function ownList(v: unknown): unknown[] | null {
  if (!Array.isArray(v) || v.length > 64) return null;
  const out: unknown[] = [];
  for (let i = 0; i < v.length; i++) {
    const d = Object.getOwnPropertyDescriptor(v, i);
    if (!d || !d.enumerable || !("value" in d)) return null;
    out.push(d.value);
  }
  return out;
}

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
  if (!desc || typeof desc !== "object" || Array.isArray(desc))
    return fail("agent_descriptor_required");
  // Credential keys refuse even hidden: Object.keys alone would
  // let a non-enumerable api_key ride past the named refusal.
  for (const k of Object.getOwnPropertyNames(desc))
    if (CREDENTIAL_KEYS.includes(k.toLowerCase()))
      return fail("credential_field_forbidden");
  const d = ownSnapshot(desc, [
    "credential_scope", "id", "identity_label_zh",
    "provider_zh", "user_granted", "intents", "scopes",
  ]);
  d.intents = ownList(d.intents) ?? undefined;
  d.scopes = ownList(d.scopes) ?? undefined;
  if (d.credential_scope !== undefined &&
      d.credential_scope !== "none")
    return fail("credential_scope_forbidden");
  if (typeof d.id !== "string" ||
      !/^[a-z][a-z0-9_-]{2,47}$/.test(d.id))
    return fail("agent_id_invalid");
  // Identity/provider labels are displayed and audited as
  // authored: a lone surrogate (JSON "\ud800" escape) would be
  // silently rewritten to U+FFFD at the first UTF-8 encode, and
  // an unbounded label rides into every audit record. Refuse
  // both shapes instead of registering a mangled identity.
  if (typeof d.identity_label_zh !== "string" ||
      d.identity_label_zh.trim().length < 2)
    return fail("identity_label_required");
  if (d.identity_label_zh.trim().length > 128 ||
      hasLoneSurrogate(d.identity_label_zh))
    return fail("identity_label_invalid");
  if (typeof d.provider_zh !== "string" ||
      d.provider_zh.trim().length < 2)
    return fail("provider_required");
  if (d.provider_zh.trim().length > 128 ||
      hasLoneSurrogate(d.provider_zh))
    return fail("provider_invalid");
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
  if (!agent || typeof agent !== "object" || Array.isArray(agent))
    return fail("agent_not_registered");
  const a = ownSnapshot(agent, [
    "ok", "channel", "agent_id", "intents", "identity_label_zh",
  ]);
  a.intents = ownList(a.intents) ?? undefined;
  const o = (opts && typeof opts === "object" && !Array.isArray(opts))
    ? ownSnapshot(opts, ["target", "granted", "removed",
        "emittedLastMin"])
    : {} as Record<string, unknown>;
  // Stored registration is re-read, not trusted: an agent_id
  // outside the register shape (oversized, lone surrogate)
  // would ride into the audit record and collapse onto the
  // replacement-char id at UTF-8 encode.
  if (a.ok !== true || a.channel !== "ai_agent" ||
      typeof a.agent_id !== "string" ||
      !/^[a-z][a-z0-9_-]{2,47}$/.test(a.agent_id) ||
      !Array.isArray(a.intents))
    return fail("agent_not_registered");
  if (o.removed === true) return fail("agent_removed");
  if (o.granted !== true) return fail("user_grant_required");
  if (typeof intent !== "string" || !INTENT_SET.has(intent))
    return fail("intent_not_in_ai_agent_channel");
  if (!(a.intents as string[]).includes(intent))
    return fail("intent_not_registered_for_agent");
  const emitted = o.emittedLastMin === undefined
    ? 0 : o.emittedLastMin;
  if (typeof emitted !== "number" || !Number.isFinite(emitted) ||
      emitted < 0)
    return fail("rate_window_invalid");
  if (emitted >= AI_AGENT_RATE_LIMIT_PER_MIN)
    return fail("agent_rate_limited");
  if (typeof o.target === "string" &&
      hasLoneSurrogate(o.target))
    return fail("target_invalid");
  // Whole-char cut: a raw slice(0, 128) splits an astral pair
  // straddling the cap into a lone high surrogate, and the
  // audit ledger then stores text the agent never sent.
  const target = typeof o.target === "string"
    ? sliceWholeChars(o.target.trim(), 128) : "";
  const label = typeof a.identity_label_zh === "string"
    ? a.identity_label_zh : "";
  if (label.length > 128 || hasLoneSurrogate(label))
    return fail("agent_not_registered");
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
  if (!agent || typeof agent !== "object" || Array.isArray(agent))
    return fail("agent_not_registered");
  const a = ownSnapshot(agent, ["channel", "agent_id"]);
  if (a.channel !== "ai_agent" ||
      typeof a.agent_id !== "string" ||
      !/^[a-z][a-z0-9_-]{2,47}$/.test(a.agent_id))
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

// ---- merged increment (liudi-merge-push2-1224): strict-validation core appended, origin implementation above preserved ----
// Cockpit AI agent intent core — pure logic, no bindings.
// Strict fail-closed validation of an intent payload coming from the
// cockpit AI agent face before any downstream dispatch: exact key set,
// strict types (no coercion), enum allowlists, length caps, and
// rejection of control / zero-width / homoglyph-confusable keys and
// prototype-pollution keys. Anything not exactly well-formed is
// refused with named defects; nothing is silently repaired.
export const AGENT_INTENT_KINDS = [
  "chat",
  "query",
  "navigate",
  "action",
] as const;
export type AgentIntentKind = (typeof AGENT_INTENT_KINDS)[number];

export const AGENT_INTENT_MAX_TEXT_CHARS = 4000;
export const AGENT_INTENT_MAX_TARGET_CHARS = 128;
export const AGENT_INTENT_MAX_PARAM_KEYS = 16;
export const AGENT_INTENT_MAX_PARAM_VALUE_CHARS = 512;
export const AGENT_INTENT_MAX_DEPTH = 4;

const TARGET_PATTERN = /^[a-z][a-z0-9_-]*$/;
const PARAM_KEY_PATTERN = /^[a-z][a-z0-9_]*$/;
// Zero-width, bidi controls and other invisible format characters.
const INVISIBLE_PATTERN = /[\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/;
// C0/C1 control characters except tab/newline/carriage-return in text.
const CONTROL_PATTERN = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/;
const POLLUTION_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export interface AgentIntent {
  kind: AgentIntentKind;
  text: string;
  target: string | null;
  params: Record<string, string>;
}

export type AgentIntentParse =
  | { ok: true; value: AgentIntent }
  | { ok: false; defects: string[] };

function isPlainObject(v: unknown): v is Record<string, unknown> {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

function hasInvisibleOrControl(s: string, allowWhitespace: boolean): boolean {
  if (INVISIBLE_PATTERN.test(s)) return true;
  if (CONTROL_PATTERN.test(s)) return true;
  if (!allowWhitespace && /[\t\n\r]/.test(s)) return true;
  return false;
}

/** Depth/node-budget scan: rejects cycles, over-deep nesting and
 *  pollution keys anywhere in the payload, before field checks. */
function scanStructure(
  v: unknown,
  depth: number,
  seen: Set<object>,
  defects: string[],
): void {
  if (depth > AGENT_INTENT_MAX_DEPTH) {
    defects.push("too-deep");
    return;
  }
  if (typeof v !== "object" || v === null) return;
  if (seen.has(v)) {
    defects.push("cycle");
    return;
  }
  seen.add(v);
  if (Array.isArray(v)) {
    for (const item of v) scanStructure(item, depth + 1, seen, defects);
  } else {
    for (const key of Object.keys(v)) {
      if (POLLUTION_KEYS.has(key)) defects.push(`pollution-key:${key}`);
      if (hasInvisibleOrControl(key, false)) {
        defects.push("invisible-or-control-key");
      }
      scanStructure(
        (v as Record<string, unknown>)[key],
        depth + 1,
        seen,
        defects,
      );
    }
  }
  seen.delete(v);
}

const ALLOWED_KEYS = new Set(["kind", "text", "target", "params"]);

/** Parse and strictly validate one agent intent payload.
 *  Fail-closed: any defect => ok:false with every defect named. */
export function parseAgentIntent(input: unknown): AgentIntentParse {
  const defects: string[] = [];
  scanStructure(input, 0, new Set(), defects);
  if (!isPlainObject(input)) {
    defects.push("not-plain-object");
    return { ok: false, defects: [...new Set(defects)] };
  }
  for (const key of Object.keys(input)) {
    // Echo only bounded plain keys: a caller key can be
    // arbitrarily long or carry a lone surrogate, and the
    // defect list must not amplify or mangle it back.
    if (!ALLOWED_KEYS.has(key))
      defects.push(/^[a-z][a-z0-9_]{0,63}$/.test(key)
        ? `unknown-key:${key}` : "unknown-key");
  }

  let kind: AgentIntentKind | null = null;
  if (
    typeof input.kind === "string" &&
    (AGENT_INTENT_KINDS as readonly string[]).includes(input.kind)
  ) {
    kind = input.kind as AgentIntentKind;
  } else {
    defects.push("kind-not-allowed");
  }

  let text: string | null = null;
  if (typeof input.text !== "string") {
    defects.push("text-not-string");
  } else if (input.text.length === 0) {
    defects.push("text-empty");
  } else if (input.text.length > AGENT_INTENT_MAX_TEXT_CHARS) {
    defects.push("text-too-long");
  } else if (hasLoneSurrogate(input.text)) {
    defects.push("text-lone-surrogate");
  } else if (hasInvisibleOrControl(input.text, true)) {
    defects.push("text-invisible-or-control");
  } else if (input.text.trim() !== input.text) {
    defects.push("text-untrimmed");
  } else {
    text = input.text;
  }

  let target: string | null = null;
  if (input.target === undefined || input.target === null) {
    target = null;
  } else if (typeof input.target !== "string") {
    defects.push("target-not-string");
  } else if (input.target.length > AGENT_INTENT_MAX_TARGET_CHARS) {
    defects.push("target-too-long");
  } else if (!TARGET_PATTERN.test(input.target)) {
    defects.push("target-pattern");
  } else {
    target = input.target;
  }
  // navigate/action intents must name where they go; chat/query must not.
  if (kind === "navigate" || kind === "action") {
    if (target === null && !defects.some((d) => d.startsWith("target-"))) {
      defects.push("target-required");
    }
  } else if (kind !== null && target !== null) {
    defects.push("target-not-allowed-for-kind");
  }

  const params: Record<string, string> = {};
  if (input.params !== undefined) {
    if (!isPlainObject(input.params)) {
      defects.push("params-not-plain-object");
    } else {
      const keys = Object.keys(input.params);
      if (keys.length > AGENT_INTENT_MAX_PARAM_KEYS) {
        defects.push("params-too-many-keys");
      }
      for (const key of keys) {
        if (key.length > 64 || !PARAM_KEY_PATTERN.test(key)) {
          defects.push(/^[a-z][a-z0-9_]{0,63}$/.test(key)
            ? `param-key-pattern:${key}` : "param-key-pattern");
          continue;
        }
        const value = input.params[key];
        if (typeof value !== "string") {
          defects.push(`param-value-not-string:${key}`);
        } else if (value.length > AGENT_INTENT_MAX_PARAM_VALUE_CHARS) {
          defects.push(`param-value-too-long:${key}`);
        } else if (hasLoneSurrogate(value)) {
          defects.push(`param-value-lone-surrogate:${key}`);
        } else if (hasInvisibleOrControl(value, false)) {
          defects.push(`param-value-invisible-or-control:${key}`);
        } else {
          params[key] = value;
        }
      }
    }
  }

  if (defects.length > 0 || kind === null || text === null) {
    return { ok: false, defects: [...new Set(defects)] };
  }
  return { ok: true, value: { kind, text, target, params } };
}

export function isAgentIntentKind(v: unknown): v is AgentIntentKind {
  return (
    typeof v === "string" &&
    (AGENT_INTENT_KINDS as readonly string[]).includes(v)
  );
}
