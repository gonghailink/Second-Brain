// Bindings come from the generated Cloudflare.Env (see `wrangler types`);
// VECTORIZE_GRACE_MS is widened from its generated literal default so tests
// and per-deploy vars can override it.
export interface Env extends Omit<Cloudflare.Env, "VECTORIZE_GRACE_MS"> {
  VECTORIZE_GRACE_MS?: string;
  // Fork patch #3: bearer key for the external embeddings endpoint named by
  // config EMBEDDING_API_BASE, used only when EMBEDDING_PROVIDER is "external".
  // A Worker secret, never a wrangler var — it stays out of the repo.
  EMBEDDING_API_KEY?: string;
}

// Worker version, echoed by GET /health. The desktop app compares this against
// the version it bundles to offer a one-click "update your Second Brain".
// Bump (semver) when the Worker changes; see installer/README "Worker versioning".
export const SB_VERSION = "4.0.3";
