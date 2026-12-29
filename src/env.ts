// Bindings come from the generated Cloudflare.Env (see `wrangler types`);
// VECTORIZE_GRACE_MS is widened from its generated literal default so tests
// and per-deploy vars can override it.
export interface Env extends Omit<Cloudflare.Env, "VECTORIZE_GRACE_MS" | "AUTH_RATE_LIMITER" | "ASSETS" | "EMBEDDING_API_KEY" | "CHAT_API_KEY" | "MESH_ANNOUNCE_TOKEN" | "CAPABILITY_TICKET_SECRET" | "STRIPE_WEBHOOK_SECRET"> {
  VECTORIZE_GRACE_MS?: string;
  ASSETS?: Fetcher;
  CAPABILITY_TICKET_SECRET?: string;
  GW_ENGINES_BASE?: string;
  PAYMENT_CHANNELS_ENABLED?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  // Fork patch #3: bearer key for the external embeddings endpoint named by
  // config EMBEDDING_API_BASE, used only when EMBEDDING_PROVIDER is "external".
  // A Worker secret, never a wrangler var — it stays out of the repo.
  EMBEDDING_API_KEY?: string;
  // Fork patch #4: bearer key for the external chat endpoint named by
  // config CHAT_API_BASE, used only when CHAT_PROVIDER is "external".
  // Optional even then: chatComplete falls back to EMBEDDING_API_KEY, which
  // carries the same gw client key, so a deployment that already runs patch
  // #3 needs no second secret. A Worker secret, never a wrangler var.
  CHAT_API_KEY?: string;
  // Fork patch #7: the brain-activity announcer member's own token, used by
  // POST /internal/announce to publish digests to the team mesh. A Worker
  // secret, never a wrangler var. The member is an ordinary team member
  // (大脑播报员), so this is a member credential, not a master key.
  MESH_ANNOUNCE_TOKEN?: string;
  /** Optional: a Worker deployed without the `ratelimits` binding still runs. */
  AUTH_RATE_LIMITER?: RateLimit;}

// Worker version, echoed by GET /health and by MCP initialize (`serverInfo.version`).
// The desktop app compares this against the version it bundles to offer a one-click
// "update your Second Brain", and the app version files carry this same number.
// Bump (semver) when the Worker changes; see installer/README "Worker versioning".
export const SB_VERSION = "4.2.7";
