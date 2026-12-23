// Payment hot-plug registry (CMD135/136/140). Env vars switch channels;
// membership logic only sees the order state machine. No secret values here:
// adapters receive a secret *reference name*, values stay in env/secret binding.
// Live payment / pricing remain retained domain: price stays null, mock first.
export const CONTRACT = ["create_order", "verify_webhook", "refund", "query"];
export const ORDER_STATES = ["pending", "paid", "refunded", "failed", "closed"];
const TRANSITIONS = { pending: ["paid", "failed", "closed"], paid: ["refunded"], refunded: [], failed: [], closed: [] };

export function transition(order, next) {
  if (!TRANSITIONS[order.status]?.includes(next))
    throw new Error(`illegal order transition ${order.status} -> ${next}`);
  return { ...order, status: next };
}

const truthy = (v) => ["1", "true", "yes", "on"].includes(String(v).toLowerCase());

export function createRegistry() {
  const adapters = new Map();
  return {
    register(name, adapter) {
      const key = String(name).toLowerCase();
      for (const fn of CONTRACT)
        if (typeof adapter?.[fn] !== "function") throw new Error(`adapter ${key} missing ${fn}`);
      if (adapters.has(key)) throw new Error(`adapter ${key} already registered`);
      adapters.set(key, adapter);
      return key;
    },
    names: () => [...adapters.keys()],
    // PAYMENT_PROVIDERS=stripe,mock (allow-list; empty = all registered)
    // PAYMENT_<X>_ENABLED / PAYMENT_CHANNEL_<X>_ENABLED=false hot-unplugs X.
    enabled(env = {}) {
      const allow = (env.PAYMENT_PROVIDERS || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
      return [...adapters.keys()].filter((key) => {
        if (allow.length && !allow.includes(key)) return false;
        const up = key.toUpperCase();
        for (const k of [`PAYMENT_${up}_ENABLED`, `PAYMENT_CHANNEL_${up}_ENABLED`])
          if (k in env && !truthy(env[k])) return false;
        return true;
      });
    },
    // PAYMENT_DEFAULT picks the channel; a disabled default falls back to
    // the first enabled channel so unplugging never breaks checkout routing.
    resolve(env = {}, requested) {
      const on = this.enabled(env);
      const want = (requested || env.PAYMENT_DEFAULT || "").toLowerCase();
      const pick = on.includes(want) ? want : on[0];
      if (!pick) throw new Error("no payment provider enabled");
      return { name: pick, adapter: adapters.get(pick), fellBack: Boolean(want) && pick !== want };
    },
    // Panel-safe view: channel names + on/off + mode only, never secret values.
    panelView(env = {}) {
      const on = new Set(this.enabled(env));
      return [...adapters.keys()].map((name) => ({
        name, enabled: on.has(name),
        mode: env[`PAYMENT_CHANNEL_${name.toUpperCase()}_MODE`] || "mock",
        secretRef: env[`PAYMENT_CHANNEL_${name.toUpperCase()}_SECRET_REF`] || null,
      }));
    },
  };
}
